const adminService = require("../services/adminService");
const AppError = require("../utils/AppError");
const { toId } = require("../utils/helpers");

const idParam = (req) => {
  const id = toId(req.params.id);
  if (!id) throw AppError.badRequest("Некорректный id");
  return id;
};

const keyParam = (req) => {
  const key = String(req.params.key || "").trim().toLowerCase().slice(0, 120);
  if (!key) throw AppError.badRequest("Укажи магазин");
  return key;
};

async function stats(req, res) {
  res.json(await adminService.stats());
}

async function listUsers(req, res) {
  res.json(await adminService.listUsers(req.valid));
}

async function updateUser(req, res) {
  res.json(await adminService.updateUser(req.userId, idParam(req), req.valid));
}

async function removeUser(req, res) {
  await adminService.removeUser(req.userId, idParam(req));
  res.status(204).end();
}

async function listMerchants(req, res) {
  res.json(await adminService.listMerchants(req.valid));
}

async function createMerchant(req, res) {
  if (!req.valid.key) throw AppError.badRequest("Укажи название магазина", { key: "Укажи название магазина" });
  res.status(201).json(await adminService.saveMerchant(req.valid.key, req.valid.category));
}

async function updateMerchant(req, res) {
  res.json(await adminService.updateMerchant(keyParam(req), req.valid.category));
}

async function removeMerchant(req, res) {
  await adminService.removeMerchant(keyParam(req));
  res.status(204).end();
}

module.exports = { stats, listUsers, updateUser, removeUser, listMerchants, createMerchant, updateMerchant, removeMerchant };
