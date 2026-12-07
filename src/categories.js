export const CATEGORIES = {
  food: { ru: "Кафе и доставка", en: "Eating out", color: "#C98B5A", type: "expense" },
  groceries: { ru: "Продукты", en: "Groceries", color: "#7FA68A", type: "expense" },
  transport: { ru: "Транспорт", en: "Transport", color: "#6F8FB0", type: "expense" },
  shopping: { ru: "Покупки", en: "Shopping", color: "#A57CA8", type: "expense" },
  utilities: { ru: "Коммуналка и связь", en: "Bills", color: "#C2A46D", type: "expense" },
  health: { ru: "Здоровье", en: "Health", color: "#C4706A", type: "expense" },
  entertainment: { ru: "Развлечения", en: "Entertainment", color: "#B4789A", type: "expense" },
  education: { ru: "Образование", en: "Education", color: "#5E9C95", type: "expense" },
  beauty: { ru: "Красота", en: "Beauty", color: "#D29BA4", type: "expense" },
  transfers: { ru: "Переводы", en: "Transfers", color: "#8C9AA3", type: "expense" },
  cash: { ru: "Наличные", en: "Cash", color: "#A3A08A", type: "expense" },
  other: { ru: "Другое", en: "Other", color: "#7D857F", type: "expense" },
  salary: { ru: "Зарплата", en: "Salary", color: "#78B08F", type: "income" },
  transfer_in: { ru: "Входящие переводы", en: "Incoming transfers", color: "#7FA3BF", type: "income" },
  cashback: { ru: "Кэшбэк", en: "Cashback", color: "#D1B77A", type: "income" },
  other_income: { ru: "Другой доход", en: "Other income", color: "#6FA9A0", type: "income" },
};

export const EXPENSE_IDS = Object.keys(CATEGORIES).filter((k) => CATEGORIES[k].type === "expense");
export const INCOME_IDS = Object.keys(CATEGORIES).filter((k) => CATEGORIES[k].type === "income");
const FALLBACK_COLORS = ["#6F8FB0", "#A57CA8", "#C2A46D", "#7FA68A", "#C4706A", "#5E9C95"];
function hashColor(s) {
  let h = 0;
  for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return FALLBACK_COLORS[h % FALLBACK_COLORS.length];
}

export function catInfo(id, lang = "ru") {
  const c = CATEGORIES[id];
  if (c) return { id, label: c[lang] || c.ru, icon: id, color: c.color };
  return { id, label: id || "—", icon: "pin", color: hashColor(id) };
}
export function money(n, { sign = false } = {}) {
  const v = Math.round(Number(n) || 0);
  const digits = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  const prefix = v < 0 ? "−" : sign && v > 0 ? "+" : "";
  return `${prefix}${digits}\u00a0₸`;
}

const MONTHS = {
  ru: ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};
const MONTHS_FULL = {
  ru: ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

export function monthLabel(key, lang = "ru", full = false) {
  const [y, m] = key.split("-").map(Number);
  const names = (full ? MONTHS_FULL : MONTHS)[lang] || MONTHS.ru;
  return full ? `${names[m - 1]} ${y}` : `${names[m - 1]} ${String(y).slice(2)}`;
}
export function dateLabel(date, lang = "ru") {
  if (!date) return "";
  const [y, m, d] = date.split("-").map(Number);
  const names = MONTHS[lang] || MONTHS.ru;
  const thisYear = new Date().getFullYear();
  return `${d} ${names[m - 1]}${y !== thisYear ? ` ${y}` : ""}`;
}

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
