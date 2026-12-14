const transactionRepository = require("../repositories/transactionRepository");
const goalRepository = require("../repositories/goalRepository");
const userService = require("./userService");
const ai = require("../lib/ai");
const { decrypt } = require("../lib/privacy");
const { computeInsights } = require("../lib/forecast");
const { habitProfile } = require("../lib/habits");
const AppError = require("../utils/AppError");

const CACHE_TTL = 6 * 3600000;
const PER_DAY = 8;
const cache = new Map();
const calls = new Map();

function takeCall(userId) {
  const now = Date.now();
  const recent = (calls.get(userId) || []).filter((t) => now - t < 24 * 3600000);
  if (recent.length >= PER_DAY) return false;
  recent.push(now);
  calls.set(userId, recent);
  return true;
}

function budgetFacts(stats) {
  const g = stats.goal;
  return {
    today: stats.today,
    daysLeft: stats.daysLeft,
    spentThisMonth: stats.spentMTD,
    projectedLeftover: stats.projectedLeftover,
    dailyLimit: stats.dailyLimit,
    goal: g ? { title: g.title, remaining: g.remaining, status: g.status, requiredThisMonth: g.requiredThisMonth } : null,
  };
}

function prompt({ profile, budget, near, lang }) {
  return `Ты помощник по экономии в приложении FlowTrack (Алматы, валюта ₸).
Вот привычки пользователя за последние ${profile.days} дней и его бюджет (данные посчитаны сервером, им можно верить):
${JSON.stringify({ habits: profile, budget })}
${near ? `Пользователь сейчас примерно здесь: широта ${near.lat}, долгота ${near.lon} (Алматы). Предпочитай места поблизости.` : "Город: Алматы."}

Задача: найди в интернете 3 актуальные скидки, акции или промокоды, которые реально помогут ему сэкономить на том, на что он и так тратит (его любимые места и категории), или более дешёвую альтернативу рядом.
Делай не больше 3 поисков. Ищи по-русски, например «Magnum акции Алматы», «Glovo промокод Алматы».
Учитывай бюджет: если до конца месяца денег мало, предлагай то, что снижает траты, а не новые покупки.

Ответь ТОЛЬКО JSON без пояснений:
{"summary":"одно короткое предложение о бюджете на ${lang === "en" ? "английском" : "русском"}",
 "tips":[{"place":"название места","title":"суть скидки, до 8 слов","text":"одно предложение: почему это выгодно именно ему","saving":примерная экономия в тенге за месяц числом или null,"url":"ссылка на источник из поиска или null"}]}
Не выдумывай акции и ссылки: если в поиске ничего надёжного нет, дай совет по привычкам без url. Тексты на ${lang === "en" ? "английском" : "русском"}.`;
}

function collectUrls(content) {
  const urls = new Set();
  for (const b of content || []) {
    if (b.type === "web_search_tool_result" && Array.isArray(b.content)) {
      for (const r of b.content) if (r && r.url) urls.add(r.url);
    }
    if (b.type === "text" && Array.isArray(b.citations)) {
      for (const c of b.citations) if (c && c.url) urls.add(c.url);
    }
  }
  return urls;
}

function salvageTips(text) {
  const tips = [];
  const re = /\{\s*"place"/g;
  let m;
  while ((m = re.exec(text))) {
    let depth = 0;
    for (let i = m.index; i < text.length; i++) {
      if (text[i] === "{") depth++;
      else if (text[i] === "}" && --depth === 0) {
        try {
          tips.push(JSON.parse(text.slice(m.index, i + 1)));
        } catch {}
        break;
      }
    }
  }
  const summary = (text.match(/"summary"\s*:\s*"((?:[^"\\]|\\.)*)"/) || [])[1];
  return { summary: summary || null, tips };
}

function parseDeals(text) {
  const json = ai.extractJson(text);
  if (json && Array.isArray(json.tips) && json.tips.length) return json;
  return salvageTips(text || "");
}

async function formatAsJson(rawText, urls, lang) {
  const res = await ai.converse({
    system: "Ты превращаешь черновик советов в строгий JSON. Ничего не добавляй от себя, url бери только из списка.",
    messages: [
      {
        role: "user",
        content: `Черновик:\n${rawText.slice(0, 6000) || "(пусто)"}\n\nДопустимые ссылки:\n${[...urls].slice(0, 20).join("\n") || "(нет)"}\n\nВерни ТОЛЬКО JSON: {"summary":"...","tips":[{"place":"...","title":"...","text":"...","saving":число или null,"url":"... или null"}]}, не больше 3 советов, тексты на ${lang === "en" ? "английском" : "русском"}. Если черновик пустой, дай 3 совета по экономии на основе привычек без url.`,
      },
    ],
    tools: [],
    maxTokens: 1500,
  });
  const text = res ? res.content.filter((b) => b.type === "text").map((b) => b.text).join("") : "";
  return parseDeals(text);
}

function cleanTips(json, urls, web) {
  const tips = Array.isArray(json && json.tips) ? json.tips : [];
  return tips.slice(0, 3).map((t) => {
    const url = typeof t.url === "string" && /^https?:\/\//.test(t.url) && (!web || urls.has(t.url)) ? t.url : null;
    const saving = Number(t.saving);
    return {
      place: String(t.place || "").slice(0, 60),
      title: String(t.title || "").slice(0, 90),
      text: String(t.text || "").slice(0, 240),
      saving: Number.isFinite(saving) && saving > 0 ? Math.round(saving) : null,
      url: web ? url : null,
    };
  }).filter((t) => t.title);
}

async function searchOnce(messages) {
  try {
    return await ai.search({ messages });
  } catch (err) {
    if (err && err.status === 400) return ai.search({ messages, localized: false });
    throw err;
  }
}

async function runSearch(content) {
  const messages = [{ role: "user", content }];
  const all = [];
  for (let i = 0; i < 3; i++) {
    const res = await searchOnce(messages);
    all.push(...res.content);
    if (res.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: res.content });
  }
  return all;
}

async function find(userId, { lang, today, near, refresh }) {
  if (!ai.isEnabled()) throw new AppError(503, "AI не настроен на сервере");
  if (!(await userService.aiAllowed(userId))) throw new AppError(403, "Включи AI-функции в настройках");

  const key = `${userId}:${lang}:${today}:${near ? `${near.lat},${near.lon}` : "city"}`;
  const hit = cache.get(key);
  if (hit && !refresh && Date.now() - hit.at < CACHE_TTL) return { ...hit.data, cached: true };

  const [raw, goal] = await Promise.all([transactionRepository.listForInsights(userId), goalRepository.findByUser(userId)]);
  const txs = raw.map((t) => ({ ...t, description: decrypt(t.description) }));
  if (!txs.some((t) => t.type === "expense")) throw AppError.unprocessable("Сначала загрузи выписку: без трат не на что искать скидки");
  if (!takeCall(userId)) throw new AppError(429, "Поиск скидок — до 8 раз в день, попробуй завтра");

  const stats = computeInsights(txs, goal, today);
  const profile = habitProfile(txs, today);
  const budget = budgetFacts(stats);
  const text = prompt({ profile, budget, near, lang });

  let content;
  let web = true;
  try {
    content = await runSearch(text);
  } catch (err) {
    console.error("AI deals search error:", err.message);
    web = false;
    try {
      const res = await ai.converse({ system: "Ты помощник по экономии. Поиска в интернете сейчас нет: давай советы только по привычкам, url всегда null.", messages: [{ role: "user", content: text }], tools: [], maxTokens: 1500 });
      content = res ? res.content : [];
    } catch (err2) {
      console.error("AI deals fallback error:", err2.message);
      throw new AppError(502, "AI сейчас недоступен, попробуй позже");
    }
  }

  const finalText = content.filter((b) => b.type === "text").map((b) => b.text).join("");
  const urls = collectUrls(content);
  let json = parseDeals(finalText);
  if (!json.tips || !json.tips.length) {
    try {
      json = await formatAsJson(`${finalText}\n\nПривычки и бюджет: ${JSON.stringify({ profile, budget })}`, urls, lang);
    } catch (err) {
      console.error("AI deals format error:", err.message);
    }
  }
  const data = {
    summary: typeof json.summary === "string" ? json.summary.slice(0, 220) : null,
    tips: cleanTips(json, urls, web),
    budget,
    favorites: profile.favorites.slice(0, 4).map((f) => ({ name: f.name, category: f.category, perMonth: f.perMonth, avgCheck: f.avgCheck })),
    web,
    at: new Date().toISOString(),
  };
  if (!data.tips.length) {
    console.error("AI deals: no tips parsed from:", finalText.slice(0, 500));
    throw new AppError(502, "Не получилось подобрать советы, попробуй ещё раз");
  }
  if (cache.size > 500) cache.clear();
  cache.set(key, { at: Date.now(), data });
  return { ...data, cached: false };
}

module.exports = { find, cleanTips, collectUrls, parseDeals };
