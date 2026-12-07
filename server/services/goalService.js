const goalRepository = require("../repositories/goalRepository");
const { todayStr } = require("../utils/helpers");
const AppError = require("../utils/AppError");

const get = (userId) => goalRepository.findByUser(userId);

async function save(userId, { title, targetAmount, startAmount, deadline, restart }) {
  const existing = await goalRepository.findByUser(userId);
  const startDate = existing && !restart ? existing.start_date : todayStr();
  await goalRepository.upsert(userId, { title, targetAmount, startAmount, startDate, deadline });
  return goalRepository.findByUser(userId);
}

async function remove(userId) {
  if (!(await goalRepository.remove(userId))) throw AppError.notFound("Цель не найдена");
}

module.exports = { get, save, remove };
