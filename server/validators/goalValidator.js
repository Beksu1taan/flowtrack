const { cleanStr, isDate, todayStr } = require("../utils/helpers");

function goal(body, errors) {
  const title = cleanStr(body.title, 120) || "Накопления";
  const targetAmount = Number(String(body.target_amount ?? "").replace(/\s/g, ""));
  const startAmount = Math.max(0, Number(String(body.start_amount ?? 0).replace(/\s/g, "")) || 0);
  const deadline = body.deadline;

  if (!targetAmount || targetAmount <= 0 || targetAmount > 1e12) errors.target_amount = "Укажи сумму цели";
  if (!isDate(deadline) || deadline <= todayStr()) errors.deadline = "Срок должен быть в будущем";

  return { title, targetAmount, startAmount, deadline, restart: body.restart === true };
}

module.exports = { goal };
