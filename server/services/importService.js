const crypto = require("crypto");
const transactionRepository = require("../repositories/transactionRepository");
const ruleRepository = require("../repositories/ruleRepository");
const merchantCache = require("../repositories/merchantCacheRepository");
const ruleService = require("./ruleService");
const userService = require("./userService");
const { parseStatement } = require("../lib/parsers");
const { categorizeRows } = require("../lib/categorize");
const { merchantKey } = require("../lib/categories");
const { encrypt, shortenPersonName } = require("../lib/privacy");
const ai = require("../lib/ai");
const AppError = require("../utils/AppError");

function txHash(userId, row, occurrence) {
  return crypto
    .createHash("sha1")
    .update([userId, row.date, Number(row.amount).toFixed(2), row.type, merchantKey(row.description), occurrence].join("|"))
    .digest("hex");
}

async function preview(userId, file) {
  let parsed;
  try {
    parsed = await parseStatement(file.buffer, file.originalname);
  } catch {
    throw AppError.unprocessable("Не получилось прочитать файл. Поддерживаются PDF, CSV и Excel (.xlsx).");
  }

  let { rows } = parsed;
  let aiUsed = false;
  const useAi = await userService.aiAllowed(userId);
  if (parsed.needsAi && useAi && parsed.text) {
    const aiRows = await ai.extractTransactions(parsed.text);
    if (aiRows && aiRows.length >= rows.length) {
      rows = aiRows;
      aiUsed = true;
    }
  }
  if (!rows.length) {
    throw AppError.unprocessable(
      useAi
        ? "В файле не нашлось операций. Проверь, что это выписка по счёту или карте."
        : "Формат этой выписки пока не поддерживается без AI. Kaspi PDF, CSV и Excel работают без AI; для других PDF включи AI-обработку в настройках."
    );
  }

  rows = rows.map((r) => ({ ...r, description: shortenPersonName(r.description) }));
  const rules = await ruleRepository.listByUser(userId);
  const categorized = await categorizeRows(rows, { rules, cache: merchantCache, useAi });
  if (categorized.some((r) => r.categorySource === "ai")) aiUsed = true;

  const seen = {};
  categorized.forEach((r) => {
    const base = [r.date, r.amount, r.type, merchantKey(r.description)].join("|");
    seen[base] = (seen[base] || 0) + 1;
    r.hash = txHash(userId, r, seen[base]);
  });
  const existing = await transactionRepository.existingHashes(userId, categorized.map((r) => r.hash));
  categorized.forEach((r) => {
    r.duplicate = existing.has(r.hash);
  });

  const dates = categorized.map((r) => r.date).sort();
  return {
    bank: parsed.bank,
    aiUsed,
    period: { from: dates[0], to: dates[dates.length - 1] },
    rows: categorized.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
  };
}

async function commit(userId, { rows, rules, bank }) {
  const values = rows.map((r) => [
    userId,
    r.amount,
    r.category,
    r.type,
    r.date,
    encrypt(shortenPersonName(r.description)),
    bank,
    r.hash,
  ]);
  const inserted = await transactionRepository.insertMany(values);
  let rulesSaved = 0;
  for (const r of rules) {
    if (await ruleService.save(userId, r.description, r.category)) rulesSaved++;
  }
  return { inserted, skipped: values.length - inserted, rulesSaved };
}

module.exports = { preview, commit, txHash };
