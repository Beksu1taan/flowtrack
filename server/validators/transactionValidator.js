const { ALL_CATEGORIES, EXPENSE_CATEGORIES, INCOME_CATEGORIES } = require("../lib/categories");
const { cleanStr, isDate, todayStr } = require("../utils/helpers");

const MAX_AMOUNT = 1e12;

function transaction(body, errors) {
  const amount = Math.abs(Number(String(body.amount ?? "").replace(/\s/g, "").replace(",", ".")));
  const type = body.type === "income" ? "income" : body.type === "expense" ? "expense" : null;
  const category = String(body.category || "");
  const date = body.date === undefined || body.date === "" ? todayStr() : body.date;
  const description = cleanStr(body.description, 250) || null;

  if (!amount || !Number.isFinite(amount) || amount > MAX_AMOUNT) errors.amount = "Укажи сумму больше нуля";
  if (!type) errors.type = "Тип должен быть income или expense";
  if (!ALL_CATEGORIES.includes(category)) {
    errors.category = "Неизвестная категория";
  } else if (type) {
    const allowed = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!allowed.includes(category)) errors.category = "Категория не подходит к типу операции";
  }
  if (!isDate(date)) errors.date = "Дата в формате ГГГГ-ММ-ДД";
  else if (date > todayStr()) errors.date = "Дата не может быть в будущем";

  return { amount, type, category, date, description };
}

function categoryChange(body, errors) {
  const category = String(body.category || "");
  if (!ALL_CATEGORIES.includes(category)) errors.category = "Неизвестная категория";
  return { category, remember: body.remember === true };
}

module.exports = { transaction, categoryChange };
