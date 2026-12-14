const adminRepository = require("../repositories/adminRepository");
const userRepository = require("../repositories/userRepository");
const AppError = require("../utils/AppError");

const publicRow = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role === "admin" ? "admin" : "user",
  blocked: Boolean(u.blocked_at),
  blockedAt: u.blocked_at || null,
  aiConsent: Boolean(u.ai_consent),
  createdAt: u.created_at,
  transactionsCount: Number(u.tx_count) || 0,
});

async function stats() {
  return adminRepository.stats();
}

async function listUsers(query) {
  const { rows, total } = await adminRepository.listUsers(query);
  return { items: rows.map(publicRow), total, page: query.page, limit: query.limit };
}

async function updateUser(adminId, id, changes) {
  if (id === adminId) throw AppError.badRequest("Нельзя менять роль или блокировать самого себя");
  const target = await adminRepository.findUser(id);
  if (!target) throw AppError.notFound("Пользователь не найден");
  const losesAdmin = target.role === "admin" && (changes.role === "user" || changes.blocked === true);
  if (losesAdmin && (await adminRepository.countAdmins()) <= 1) {
    throw AppError.conflict("Нельзя убрать последнего администратора");
  }
  await adminRepository.updateUser(id, changes);
  return publicRow(await adminRepository.findUserRow(id));
}

async function removeUser(adminId, id) {
  if (id === adminId) throw AppError.badRequest("Свой аккаунт удаляй в настройках");
  const target = await adminRepository.findUser(id);
  if (!target) throw AppError.notFound("Пользователь не найден");
  if (target.role === "admin" && (await adminRepository.countAdmins()) <= 1) {
    throw AppError.conflict("Нельзя удалить последнего администратора");
  }
  await userRepository.remove(id);
}

async function listMerchants(query) {
  const { rows, total } = await adminRepository.listMerchants(query);
  return {
    items: rows.map((r) => ({ key: r.merchant_key, category: r.category, createdAt: r.created_at })),
    total,
    page: query.page,
    limit: query.limit,
  };
}

async function saveMerchant(key, category) {
  await adminRepository.upsertMerchant(key, category);
  return { key, category };
}

async function updateMerchant(key, category) {
  if (!(await adminRepository.updateMerchant(key, category))) throw AppError.notFound("Магазин не найден в словаре");
  return { key, category };
}

async function removeMerchant(key) {
  if (!(await adminRepository.removeMerchant(key))) throw AppError.notFound("Магазин не найден в словаре");
}

module.exports = { stats, listUsers, updateUser, removeUser, listMerchants, saveMerchant, updateMerchant, removeMerchant, publicRow };
