const config = require("../config");

const todayStr = () => new Intl.DateTimeFormat("en-CA", { timeZone: config.appTz }).format(new Date());

const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));

const cleanStr = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);

const toId = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

module.exports = { todayStr, isDate, cleanStr, toId };
