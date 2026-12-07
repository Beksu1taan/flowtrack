const config = require("../config");
const ai = require("../lib/ai");
const { encryptionEnabled } = require("../lib/privacy");
const { EXPENSE_CATEGORIES, INCOME_CATEGORIES } = require("../lib/categories");

function health(req, res) {
  res.json({ ok: true, ai: ai.isEnabled(), encryption: encryptionEnabled(), privacyVersion: config.privacyVersion });
}

function categories(req, res) {
  res.json({ expense: EXPENSE_CATEGORIES, income: INCOME_CATEGORIES });
}

module.exports = { health, categories };
