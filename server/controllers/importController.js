const importService = require("../services/importService");

async function preview(req, res) {
  res.json(await importService.preview(req.userId, req.file));
}

async function commit(req, res) {
  res.status(201).json(await importService.commit(req.userId, req.valid));
}

module.exports = { preview, commit };
