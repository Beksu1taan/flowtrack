const { ALL_CATEGORIES } = require("../lib/categories");
const { cleanStr } = require("../utils/helpers");

function page(q) {
  const p = Math.max(1, Math.min(1000, parseInt(q.page, 10) || 1));
  const limit = Math.max(1, Math.min(100, parseInt(q.limit, 10) || 20));
  return { page: p, limit, offset: (p - 1) * limit };
}

function userList(q, errors) {
  const role = q.role ? String(q.role) : null;
  const status = q.status ? String(q.status) : null;
  if (role && !["user", "admin"].includes(role)) errors.role = "Роль: user или admin";
  if (status && !["active", "blocked"].includes(status)) errors.status = "Статус: active или blocked";
  return {
    ...page(q),
    search: cleanStr(q.search, 100) || null,
    role,
    status,
    sort: ["created", "name", "email"].includes(q.sort) ? q.sort : "created",
    order: q.order === "asc" ? "asc" : "desc",
  };
}

function userUpdate(body, errors) {
  const out = {};
  if (body.role !== undefined) {
    if (!["user", "admin"].includes(body.role)) errors.role = "Роль: user или admin";
    else out.role = body.role;
  }
  if (body.blocked !== undefined) {
    if (typeof body.blocked !== "boolean") errors.blocked = "blocked должен быть true или false";
    else out.blocked = body.blocked;
  }
  if (!Object.keys(errors).length && !Object.keys(out).length) errors.body = "Укажи role или blocked";
  return out;
}

function merchantList(q, errors) {
  const category = q.category ? String(q.category) : null;
  if (category && !ALL_CATEGORIES.includes(category)) errors.category = "Неизвестная категория";
  return { ...page(q), search: cleanStr(q.search, 100) || null, category };
}

function merchant(body, errors) {
  const key = cleanStr(body.key, 120).toLowerCase();
  if (body.key !== undefined && !key) errors.key = "Укажи название магазина";
  if (!ALL_CATEGORIES.includes(body.category)) errors.category = "Неизвестная категория";
  return { key, category: body.category };
}

module.exports = { userList, userUpdate, merchantList, merchant };
