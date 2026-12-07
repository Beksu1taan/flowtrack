const insightsService = require("../services/insightsService");
const { isDate, todayStr } = require("../utils/helpers");

async function get(req, res) {
  res.json(
    await insightsService.get(req.userId, {
      lang: req.query.lang === "en" ? "en" : "ru",
      today: isDate(req.query.today) ? req.query.today : todayStr(),
      useAiText: req.query.ai !== "0",
    })
  );
}

module.exports = { get };
