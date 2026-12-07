const crypto = require("crypto");
const transactionRepository = require("../repositories/transactionRepository");
const goalRepository = require("../repositories/goalRepository");
const userService = require("./userService");
const { computeInsights, templateMessage } = require("../lib/forecast");
const { decrypt } = require("../lib/privacy");
const ai = require("../lib/ai");

const CACHE_TTL = 6 * 3600000;
const AI_CALLS_PER_HOUR = 30;
const cache = new Map();
const calls = new Map();

function canCallAi(userId) {
  const now = Date.now();
  const recent = (calls.get(userId) || []).filter((t) => now - t < 3600000);
  if (recent.length >= AI_CALLS_PER_HOUR) return false;
  recent.push(now);
  calls.set(userId, recent);
  return true;
}

async function aiMessage(userId, stats, lang) {
  const { series, ...forAi } = stats;
  const key = `${userId}:${lang}:${crypto.createHash("sha1").update(JSON.stringify(forAi)).digest("hex")}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL) return hit.text;
  if (!canCallAi(userId)) return null;
  const text = await ai.coachMessage(forAi, lang);
  if (text) {
    if (cache.size > 1000) cache.clear();
    cache.set(key, { text, at: Date.now() });
  }
  return text;
}

async function get(userId, { lang, today, useAiText }) {
  const [raw, goal, useAi] = await Promise.all([
    transactionRepository.listForInsights(userId),
    goalRepository.findByUser(userId),
    userService.aiAllowed(userId),
  ]);
  const txs = raw.map((t) => ({ ...t, description: decrypt(t.description) }));
  const stats = computeInsights(txs, goal, today);
  const message = templateMessage(stats, lang);
  const text = useAiText && useAi && stats.hasData ? await aiMessage(userId, stats, lang) : null;
  return { stats, message, aiMessage: text, aiEnabled: useAi };
}

module.exports = { get };
