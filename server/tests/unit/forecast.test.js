const test = require("node:test");
const assert = require("node:assert");
const { computeInsights, templateMessage } = require("../../lib/forecast");

const pad = (n) => String(n).padStart(2, "0");
const tx = (date, amount, type, category, description) => ({ date, amount, type, category, description });

function month(y, m, days, { daily = 10000, salary = 650000, rent = 180000, phone = 7990, upTo = days } = {}) {
  const out = [];
  const p = `${y}-${pad(m)}`;
  if (upTo >= 1) out.push(tx(`${p}-01`, rent, "expense", "transfers", "Сауле К."));
  if (upTo >= 5) out.push(tx(`${p}-05`, salary, "income", "salary", "ТОО Data Solutions зарплата"));
  if (upTo >= 10) out.push(tx(`${p}-10`, phone, "expense", "utilities", "Beeline KZ"));
  for (let d = 1; d <= Math.min(days, upTo); d++) {
    out.push(tx(`${p}-${pad(d)}`, daily * 0.6, "expense", "food", "GLOVO ALMATY"));
    out.push(tx(`${p}-${pad(d)}`, daily * 0.4, "expense", "transport", "Yandex.Go"));
  }
  return out;
}

const history = [...month(2026, 9, 30), ...month(2026, 10, 31), ...month(2026, 11, 30)];

test("Аренда и связь не растягиваются на весь месяц", () => {
  const data = [...history, ...month(2026, 12, 31, { upTo: 7 })];
  const s = computeInsights(data, null, "2026-12-07");
  assert.strictEqual(s.historyMonths, 3);
  assert.strictEqual(s.confidence, "high");
  assert.strictEqual(s.dailyRate, 10000);
  assert.deepStrictEqual(s.upcomingExpenses.map((r) => [r.name, r.amount, r.day]), [["Beeline KZ", 7990, 10]]);
  assert.strictEqual(s.spentMTD, 180000 + 70000);
  assert.strictEqual(s.projectedSpend, 180000 + 310000 + 7990);
  assert.strictEqual(s.expectedIncome, 650000);
  assert.strictEqual(s.projectedLeftover, 650000 - 497990);
  assert.strictEqual(s.changePct, 0);
});

test("Зарплата ещё не пришла — учитывается как ожидаемый доход", () => {
  const data = [...history, ...month(2026, 12, 31, { upTo: 3 })];
  const s = computeInsights(data, null, "2026-12-03");
  assert.strictEqual(s.incomeMTD, 0);
  assert.strictEqual(s.upcomingIncomeTotal, 650000);
  assert.strictEqual(s.expectedIncome, 650000);
  assert.strictEqual(s.projectedLeftover, 650000 - (210000 + 280000 + 7990));
});

test("Темп трат вырос — прогноз смешивает текущий темп и историю", () => {
  const data = [...history, ...month(2026, 12, 31, { upTo: 7, daily: 15000 })];
  const s = computeInsights(data, null, "2026-12-07");
  assert.strictEqual(s.changePct, 50);
  const w = 7 / 31;
  assert.strictEqual(s.dailyRate, Math.round(w * 15000 + (1 - w) * 10000));
  assert.strictEqual(s.status, "at_risk");
});

test("Разовая крупная покупка не умножается на оставшиеся дни", () => {
  const data = [...history, ...month(2026, 12, 31, { upTo: 7 }), tx("2026-12-06", 600000, "expense", "shopping", "Technodom")];
  const s = computeInsights(data, null, "2026-12-07");
  assert.strictEqual(s.oneOffMTD, 600000);
  assert.strictEqual(s.dailyRate, 10000);
  assert.strictEqual(s.projectedSpend, 250000 + 600000 + 240000 + 7990);
});

test("Цель: дата достижения и честная оценка, без отрицательных накоплений", () => {
  const data = [...history, ...month(2026, 12, 31, { upTo: 7 })];
  const goal = { title: "MacBook", target_amount: 1200000, start_amount: 0, start_date: "2026-12-07", deadline: "2027-03-01" };
  const s = computeInsights(data, goal, "2026-12-07");
  const g = s.goal;
  assert.ok(g.monthlySavings > 150000 && g.monthlySavings < 160000, String(g.monthlySavings));
  assert.ok(g.projectedAtDeadline >= g.saved);
  assert.strictEqual(g.reachable, false);
  assert.ok(g.etaDate > "2027-03-01", g.etaDate);
  assert.ok(g.etaDate < "2027-09-01", g.etaDate);
  const msg = templateMessage(s, "ru");
  assert.match(msg, /позже срока/);
  assert.doesNotMatch(msg, /NaN|undefined|Infinity/);
});

test("Цель реальна — в срок", () => {
  const data = [...history, ...month(2026, 12, 31, { upTo: 7 })];
  const goal = { title: "Отпуск", target_amount: 800000, start_amount: 0, start_date: "2026-12-01", deadline: "2027-06-30" };
  const s = computeInsights(data, goal, "2026-12-07");
  assert.strictEqual(s.goal.reachable, true);
  assert.strictEqual(s.goal.status, "on_track");
  assert.match(templateMessage(s, "ru"), /в срок/);
});

test("Нет истории — работает и честно помечает низкую точность", () => {
  const s = computeInsights(month(2026, 12, 31, { upTo: 7 }), null, "2026-12-07");
  assert.strictEqual(s.confidence, "low");
  assert.ok(Number.isFinite(s.projectedLeftover));
  assert.doesNotMatch(templateMessage(s, "ru"), /NaN|undefined/);
});

test("Нет данных", () => {
  const s = computeInsights([], null, "2026-12-07");
  assert.strictEqual(s.hasData, false);
  assert.match(templateMessage(s, "ru"), /Загрузи выписку/);
});

test("Последний день месяца", () => {
  const data = [...history, ...month(2026, 12, 31)];
  const s = computeInsights(data, null, "2026-12-31");
  assert.strictEqual(s.daysLeft, 0);
  assert.strictEqual(s.projectedSpend, s.spentMTD);
  assert.strictEqual(s.projectedLeftover, s.incomeMTD - s.spentMTD);
});
