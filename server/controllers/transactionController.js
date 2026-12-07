const transactionService = require("../services/transactionService");
const { toId } = require("../utils/helpers");
const AppError = require("../utils/AppError");

function idParam(req) {
  const id = toId(req.params.id);
  if (!id) throw AppError.badRequest("Неверный id операции");
  return id;
}

async function list(req, res) {
  res.json(await transactionService.list(req.userId));
}

async function get(req, res) {
  res.json(await transactionService.get(req.userId, idParam(req)));
}

async function create(req, res) {
  res.status(201).json(await transactionService.create(req.userId, req.valid));
}

async function update(req, res) {
  res.json(await transactionService.update(req.userId, idParam(req), req.valid));
}

async function changeCategory(req, res) {
  res.json(await transactionService.changeCategory(req.userId, idParam(req), req.valid));
}

async function remove(req, res) {
  await transactionService.remove(req.userId, idParam(req));
  res.json({ ok: true });
}

async function removeAll(req, res) {
  res.json({ deleted: await transactionService.removeAll(req.userId) });
}

module.exports = { list, get, create, update, changeCategory, remove, removeAll };
