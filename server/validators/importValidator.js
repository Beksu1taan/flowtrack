const { ALL_CATEGORIES } = require("../lib/categories");
const { cleanStr, isDate } = require("../utils/helpers");
const config = require("../config");

function commit(body, errors) {
  if (!Array.isArray(body.rows) || !body.rows.length) errors.rows = "Нет операций для сохранения";
  const rows = (Array.isArray(body.rows) ? body.rows : []).slice(0, config.upload.maxRows)
    .map((r) => ({
      amount: Math.abs(Number(r.amount)),
      type: r.type === "income" ? "income" : "expense",
      category: String(r.category || ""),
      date: r.date,
      description: cleanStr(r.description, 250),
      hash: String(r.hash || ""),
    }))
    .filter((r) => isDate(r.date) && r.amount && Number.isFinite(r.amount) && /^[a-f0-9]{40}$/.test(r.hash))
    .map((r) => ({
      ...r,
      category: ALL_CATEGORIES.includes(r.category) ? r.category : r.type === "income" ? "other_income" : "other",
    }));

  const rules = (Array.isArray(body.rules) ? body.rules : []).slice(0, 200).map((r) => ({
    description: cleanStr(r.description, 250),
    category: String(r.category || ""),
  }));
  const bank = String(body.bank || "import").replace(/[^a-z]/gi, "").slice(0, 20) || "import";
  return { rows, rules, bank };
}

module.exports = { commit };
