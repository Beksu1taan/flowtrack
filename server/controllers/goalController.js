const goalService = require("../services/goalService");

async function get(req, res) {
  res.json(await goalService.get(req.userId));
}

async function save(req, res) {
  res.json(await goalService.save(req.userId, req.valid));
}

async function remove(req, res) {
  await goalService.remove(req.userId);
  res.json({ ok: true });
}

module.exports = { get, save, remove };
