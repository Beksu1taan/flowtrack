const userService = require("../services/userService");

async function getMe(req, res) {
  res.json(await userService.getProfile(req.userId));
}

async function updateMe(req, res) {
  res.json(await userService.updateConsents(req.userId, req.valid));
}

async function exportMe(req, res) {
  res.setHeader("Content-Disposition", 'attachment; filename="flowtrack-my-data.json"');
  res.json(await userService.exportData(req.userId));
}

async function deleteMe(req, res) {
  await userService.deleteAccount(req.userId, req.valid.password);
  res.json({ ok: true });
}

module.exports = { getMe, updateMe, exportMe, deleteMe };
