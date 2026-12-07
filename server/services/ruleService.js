const ruleRepository = require("../repositories/ruleRepository");
const { ALL_CATEGORIES, merchantKey } = require("../lib/categories");
const AppError = require("../utils/AppError");

const list = (userId) => ruleRepository.listByUser(userId);

async function save(userId, description, category) {
  const pattern = merchantKey(description);
  if (!pattern || !ALL_CATEGORIES.includes(category)) return null;
  await ruleRepository.upsert(userId, pattern, category);
  return pattern;
}

async function remove(userId, id) {
  if (!(await ruleRepository.remove(id, userId))) throw AppError.notFound("Правило не найдено");
}

module.exports = { list, save, remove };
