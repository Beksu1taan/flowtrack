const assistantService = require("../services/assistantService");
const savingsService = require("../services/savingsService");
const { todayStr } = require("../utils/helpers");

async function chat(req, res) {
  res.json(await assistantService.chat(req.userId, { ...req.valid, today: todayStr() }));
}

async function deals(req, res) {
  res.json(await savingsService.find(req.userId, { ...req.valid, today: todayStr() }));
}

module.exports = { chat, deals };
