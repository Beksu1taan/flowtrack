const { EXPENSE_CATEGORIES, INCOME_CATEGORIES, merchantKey } = require("./categories");
const { computeInsights } = require("./forecast");
const { redactPII, shortenPersonName } = require("./privacy");

const ALL = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
const round = (n) => Math.round(Number(n) || 0);
const isDay = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

const period = {
  from: { type: "string", description: "Начало периода YYYY-MM-DD включительно" },
  to: { type: "string", description: "Конец периода YYYY-MM-DD включительно" },
};

const TOOLS = [
  {
    name: "get_summary",
    description: "Итоги за период: сумма доходов, расходов, разница и число операций. Без дат — за всё время.",
    input_schema: { type: "object", properties: { ...period } },
  },
  {
    name: "spending_by_category",
    description: "Суммы по категориям за период, от большей к меньшей.",
    input_schema: {
      type: "object",
      properties: { ...period, type: { type: "string", enum: ["expense", "income"], description: "По умолчанию expense" } },
    },
  },
  {
    name: "top_merchants",
    description: "Магазины и сервисы, на которые ушло больше всего денег за период.",
    input_schema: {
      type: "object",
      properties: { ...period, category: { type: "string", enum: ALL }, limit: { type: "integer", minimum: 1, maximum: 15 } },
    },
  },
  {
    name: "find_transactions",
    description: "Поиск операций по тексту описания, категории, типу и периоду. Возвращает до 30 последних операций и их сумму.",
    input_schema: {
      type: "object",
      properties: {
        ...period,
        query: { type: "string", description: "Часть названия магазина, например glovo" },
        category: { type: "string", enum: ALL },
        type: { type: "string", enum: ["expense", "income"] },
        limit: { type: "integer", minimum: 1, maximum: 30 },
      },
    },
  },
  {
    name: "monthly_totals",
    description: "Доходы и расходы по месяцам, чтобы сравнить месяцы между собой.",
    input_schema: { type: "object", properties: { months: { type: "integer", minimum: 1, maximum: 12 } } },
  },
  {
    name: "forecast_and_goal",
    description: "Прогноз до конца текущего месяца (траты, доход, остаток, дневной лимит, регулярные платежи) и прогресс цели накоплений.",
    input_schema: { type: "object", properties: {} },
  },
];

function inPeriod(list, { from, to } = {}) {
  return list.filter((t) => (!isDay(from) || t.date >= from) && (!isDay(to) || t.date <= to));
}

function safeDescription(text) {
  return redactPII(shortenPersonName(String(text || ""))).slice(0, 80);
}

const tools = {
  get_summary(txs, input) {
    const list = inPeriod(txs, input);
    const income = list.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
    const expense = list.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0);
    const dates = list.map((t) => t.date).sort();
    return {
      from: input.from || dates[0] || null,
      to: input.to || dates[dates.length - 1] || null,
      income: round(income),
      expense: round(expense),
      net: round(income - expense),
      count: list.length,
    };
  },

  spending_by_category(txs, input) {
    const type = input.type === "income" ? "income" : "expense";
    const totals = {};
    for (const t of inPeriod(txs, input)) {
      if (t.type !== type) continue;
      const c = totals[t.category] || (totals[t.category] = { category: t.category, total: 0, count: 0 });
      c.total += Number(t.amount);
      c.count += 1;
    }
    const rows = Object.values(totals).map((c) => ({ ...c, total: round(c.total) })).sort((a, b) => b.total - a.total);
    const sum = rows.reduce((s, r) => s + r.total, 0);
    return { type, total: sum, categories: rows.map((r) => ({ ...r, share: sum ? Math.round((r.total / sum) * 100) : 0 })) };
  },

  top_merchants(txs, input) {
    const limit = Math.min(Math.max(Number(input.limit) || 10, 1), 15);
    const groups = {};
    for (const t of inPeriod(txs, input)) {
      if (t.type !== "expense" || (input.category && t.category !== input.category)) continue;
      const key = merchantKey(t.description) || "other";
      const g = groups[key] || (groups[key] = { merchant: safeDescription(t.description), category: t.category, total: 0, count: 0 });
      g.total += Number(t.amount);
      g.count += 1;
    }
    return {
      merchants: Object.values(groups)
        .map((g) => ({ ...g, total: round(g.total) }))
        .sort((a, b) => b.total - a.total)
        .slice(0, limit),
    };
  },

  find_transactions(txs, input) {
    const limit = Math.min(Math.max(Number(input.limit) || 15, 1), 30);
    const q = String(input.query || "").trim().toLowerCase();
    const list = inPeriod(txs, input)
      .filter((t) => (!input.category || t.category === input.category) && (!input.type || t.type === input.type))
      .filter((t) => !q || String(t.description || "").toLowerCase().includes(q))
      .sort((a, b) => (a.date < b.date ? 1 : -1));
    return {
      found: list.length,
      total: round(list.reduce((s, t) => s + Number(t.amount), 0)),
      transactions: list.slice(0, limit).map((t) => ({
        date: t.date,
        amount: round(t.amount),
        type: t.type,
        category: t.category,
        description: safeDescription(t.description),
      })),
    };
  },

  monthly_totals(txs, input) {
    const months = Math.min(Math.max(Number(input.months) || 6, 1), 12);
    const by = {};
    for (const t of txs) {
      const m = String(t.date).slice(0, 7);
      const row = by[m] || (by[m] = { month: m, income: 0, expense: 0 });
      row[t.type === "income" ? "income" : "expense"] += Number(t.amount);
    }
    return {
      months: Object.values(by)
        .sort((a, b) => (a.month < b.month ? 1 : -1))
        .slice(0, months)
        .map((r) => ({ month: r.month, income: round(r.income), expense: round(r.expense), net: round(r.income - r.expense) })),
    };
  },

  forecast_and_goal(txs, input, ctx) {
    const s = computeInsights(txs, ctx.goal, ctx.today);
    const { series, categoryChanges, ...rest } = s;
    return {
      ...rest,
      upcomingExpenses: (rest.upcomingExpenses || []).map((u) => ({ ...u, name: safeDescription(u.name) })),
      upcomingIncome: (rest.upcomingIncome || []).map((u) => ({ ...u, name: safeDescription(u.name) })),
    };
  },
};

function runTool(name, input, txs, ctx) {
  const fn = tools[name];
  if (!fn) return { error: `Неизвестный инструмент ${name}` };
  try {
    return fn(txs, input && typeof input === "object" ? input : {}, ctx);
  } catch (err) {
    return { error: "Не удалось посчитать" };
  }
}

module.exports = { TOOLS, runTool };
