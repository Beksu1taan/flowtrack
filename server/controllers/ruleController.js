const ruleService = require("../services/ruleService");
const { toId } = require("../utils/helpers");
const AppError = require("../utils/AppError");

async function list(req, res) {
  res.json(await ruleService.list(req.userId));
}

async function remove(req, res) {
  const id = toId(req.params.id);
  if (!id) throw AppError.badRequest("Неверный id правила");
  await ruleService.remove(req.userId, id);
  res.json({ ok: true });
}

module.exports = { list, remove };
