const transactionRepository = require("../repositories/transactionRepository");
const goalRepository = require("../repositories/goalRepository");
const userService = require("./userService");
const ai = require("../lib/ai");
const { decrypt } = require("../lib/privacy");
const { TOOLS, runTool } = require("../lib/assistantTools");
const AppError = require("../utils/AppError");

const MAX_STEPS = 6;
const CALLS_PER_HOUR = 40;
const calls = new Map();

const CATEGORY_NAMES =
  "food — кафе и доставка еды, groceries — продукты, transport — транспорт и такси, shopping — покупки, utilities — связь и коммуналка, health — здоровье, entertainment — развлечения и подписки, education — обучение, beauty — красота, transfers — переводы людям, cash — снятие наличных, other — прочее; доходы: salary — зарплата, transfer_in — входящие переводы, cashback — кешбэк, other_income — прочий доход";

function systemPrompt(today, lang) {
  return `Ты — финансовый помощник в приложении FlowTrack, трекере личного бюджета в Казахстане.
Сегодня ${today}. Валюта — тенге (₸).
Категории: ${CATEGORY_NAMES}.

Правила:
- Любые цифры о деньгах пользователя бери только из инструментов. Ничего не придумывай. Если данных нет, так и скажи и предложи загрузить выписку.
- Для вопросов про «этот месяц», «прошлый месяц», «неделю» сам посчитай даты от сегодняшней и передай from и to.
- Отвечай коротко и по делу: 2–6 предложений или короткий список. Суммы пиши с пробелами между тысячами и знаком ₸.
- Давай конкретные советы по бюджету: какую категорию урезать, сколько можно тратить в день, успевает ли пользователь к цели.
- Не давай инвестиционных советов и не советуй конкретные банки, кредиты или ценные бумаги.
- Если вопрос не про личные финансы и бюджет, вежливо скажи, что помогаешь только с бюджетом в FlowTrack.
- Названия категорий пиши по-человечески, а не кодами.
- Отвечай на языке пользователя${lang === "en" ? ", по умолчанию на английском" : ", по умолчанию на русском"}.`;
}

function takeCall(userId) {
  const now = Date.now();
  const recent = (calls.get(userId) || []).filter((t) => now - t < 3600000);
  if (recent.length >= CALLS_PER_HOUR) return false;
  recent.push(now);
  calls.set(userId, recent);
  return true;
}

async function chat(userId, { messages, today, lang }) {
  if (!ai.isEnabled()) throw new AppError(503, "AI-помощник не настроен на сервере");
  if (!(await userService.aiAllowed(userId))) {
    throw new AppError(403, "Включи AI-функции в настройках, чтобы пользоваться помощником");
  }
  if (!takeCall(userId)) throw new AppError(429, "Слишком много вопросов за час, попробуй позже");

  const [raw, goal] = await Promise.all([
    transactionRepository.listForInsights(userId),
    goalRepository.findByUser(userId),
  ]);
  const txs = raw.map((t) => ({ ...t, description: decrypt(t.description) }));
  const ctx = { goal, today };
  const system = systemPrompt(today, lang);
  const convo = messages.map((m) => ({ role: m.role, content: m.content }));
  const used = [];

  for (let step = 0; step < MAX_STEPS; step++) {
    let res;
    try {
      res = await ai.converse({ system, messages: convo, tools: TOOLS });
    } catch (err) {
      console.error("AI assistant error:", err.message);
      throw new AppError(502, "AI-помощник сейчас недоступен, попробуй ещё раз");
    }
    if (!res) throw new AppError(503, "AI-помощник не настроен на сервере");

    const toolCalls = res.content.filter((b) => b.type === "tool_use");
    if (res.stop_reason !== "tool_use" || !toolCalls.length) {
      const reply = res.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
      return { reply: reply || "Не получилось ответить, переформулируй вопрос.", tools: used };
    }

    convo.push({ role: "assistant", content: res.content });
    convo.push({
      role: "user",
      content: toolCalls.map((c) => {
        used.push(c.name);
        return { type: "tool_result", tool_use_id: c.id, content: JSON.stringify(runTool(c.name, c.input, txs, ctx)) };
      }),
    });
  }
  return { reply: "Вопрос получился слишком сложным, попробуй разбить его на части.", tools: used };
}

module.exports = { chat, systemPrompt };
