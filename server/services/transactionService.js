const transactionRepository = require("../repositories/transactionRepository");
const ruleService = require("./ruleService");
const { merchantKey } = require("../lib/categories");
const { encrypt, decrypt } = require("../lib/privacy");
const AppError = require("../utils/AppError");

const present = (row) => ({ ...row, description: decrypt(row.description) });

async function list(userId) {
  const rows = await transactionRepository.listByUser(userId);
  return rows.map(present);
}

async function get(userId, id) {
  const row = await transactionRepository.findOwned(id, userId);
  if (!row) throw AppError.notFound("Операция не найдена");
  return present(row);
}

async function create(userId, data) {
  const id = await transactionRepository.create(userId, { ...data, description: encrypt(data.description) });
  return get(userId, id);
}

async function update(userId, id, data) {
  const ok = await transactionRepository.update(id, userId, { ...data, description: encrypt(data.description) });
  if (!ok) throw AppError.notFound("Операция не найдена");
  return get(userId, id);
}

async function changeCategory(userId, id, { category, remember }) {
  const tx = await transactionRepository.findOwned(id, userId);
  if (!tx) throw AppError.notFound("Операция не найдена");

  await transactionRepository.setCategory([tx.id], userId, category);
  let alsoUpdated = 0;
  const description = decrypt(tx.description);
  if (remember && description) {
    const pattern = await ruleService.save(userId, description, category);
    if (pattern) {
      const others = await transactionRepository.listDescriptionsByType(userId, tx.type, tx.id);
      const ids = others.filter((t) => merchantKey(decrypt(t.description)).includes(pattern)).map((t) => t.id);
      alsoUpdated = await transactionRepository.setCategory(ids, userId, category);
    }
  }
  return { ok: true, alsoUpdated };
}

async function remove(userId, id) {
  if (!(await transactionRepository.remove(id, userId))) throw AppError.notFound("Операция не найдена");
}

const removeAll = (userId) => transactionRepository.removeAll(userId);

module.exports = { list, get, create, update, changeCategory, remove, removeAll };
