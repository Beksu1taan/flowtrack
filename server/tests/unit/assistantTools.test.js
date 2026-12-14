const test = require("node:test");
const assert = require("node:assert");
const { TOOLS, runTool } = require("../../lib/assistantTools");

const tx = (date, amount, type, category, description) => ({ date, amount, type, category, description });
const txs = [
  tx("2026-11-03", 650000, "income", "salary", "ТОО Data Solutions зарплата"),
  tx("2026-11-04", 4500, "expense", "food", "GLOVO ALMATY"),
  tx("2026-11-10", 2500, "expense", "transport", "Yandex Go"),
  tx("2026-12-02", 6000, "expense", "food", "GLOVO ALMATY"),
  tx("2026-12-05", 12000, "expense", "groceries", "Magnum Cash&Carry"),
  tx("2026-12-06", 30000, "expense", "transfers", "Иванов Сергей Петрович"),
  tx("2026-12-08", 3000, "expense", "food", "Wolt"),
];
const ctx = { goal: null, today: "2026-12-14" };

test("у каждого инструмента есть описание и схема", () => {
  assert.strictEqual(TOOLS.length, 6);
  for (const t of TOOLS) {
    assert.ok(t.name && t.description);
    assert.strictEqual(t.input_schema.type, "object");
  }
});

test("get_summary считает доходы и расходы за период", () => {
  const all = runTool("get_summary", {}, txs, ctx);
  assert.strictEqual(all.income, 650000);
  assert.strictEqual(all.expense, 58000);
  assert.strictEqual(all.count, 7);
  const dec = runTool("get_summary", { from: "2026-12-01", to: "2026-12-31" }, txs, ctx);
  assert.strictEqual(dec.expense, 51000);
  assert.strictEqual(dec.income, 0);
  assert.strictEqual(dec.net, -51000);
});

test("spending_by_category сортирует категории и считает доли", () => {
  const r = runTool("spending_by_category", { from: "2026-12-01", to: "2026-12-31" }, txs, ctx);
  assert.deepStrictEqual(r.categories.map((c) => c.category), ["transfers", "groceries", "food"]);
  assert.strictEqual(r.categories[2].total, 9000);
  assert.strictEqual(r.total, 51000);
});

test("find_transactions ищет по тексту и не отдаёт полное ФИО", () => {
  const glovo = runTool("find_transactions", { query: "glovo" }, txs, ctx);
  assert.strictEqual(glovo.found, 2);
  assert.strictEqual(glovo.total, 10500);
  assert.strictEqual(glovo.transactions[0].date, "2026-12-02");
  const transfers = runTool("find_transactions", { category: "transfers" }, txs, ctx);
  assert.ok(!transfers.transactions[0].description.includes("Иванов"));
});

test("top_merchants группирует одинаковые магазины", () => {
  const r = runTool("top_merchants", { category: "food" }, txs, ctx);
  assert.strictEqual(r.merchants[0].total, 10500);
  assert.strictEqual(r.merchants[0].count, 2);
});

test("monthly_totals идёт от нового месяца к старому", () => {
  const r = runTool("monthly_totals", { months: 2 }, txs, ctx);
  assert.deepStrictEqual(r.months.map((m) => m.month), ["2026-12", "2026-11"]);
  assert.strictEqual(r.months[1].income, 650000);
});

test("forecast_and_goal не отдаёт ряд по дням", () => {
  const r = runTool("forecast_and_goal", {}, txs, ctx);
  assert.strictEqual(r.series, undefined);
  assert.strictEqual(r.month, "2026-12");
  assert.strictEqual(typeof r.projectedSpend, "number");
});

test("неизвестный инструмент возвращает ошибку, а не падает", () => {
  assert.ok(runTool("drop_database", {}, txs, ctx).error);
});

const { habitProfile } = require("../../lib/habits");
const { cleanTips, collectUrls } = require("../../services/savingsService");

test("habitProfile находит любимые места и не берёт переводы людям", () => {
  const p = habitProfile(txs, "2026-12-14");
  assert.strictEqual(p.favorites[0].count, 2);
  assert.ok(p.favorites.every((f) => f.category !== "transfers"));
  assert.ok(p.favorites.every((f) => !f.name.includes("Иванов")));
  assert.strictEqual(p.topCategories[0].category, "transfers");
});

test("cleanTips отбрасывает ссылки, которых не было в поиске", () => {
  const content = [
    { type: "web_search_tool_result", content: [{ url: "https://magnum.kz/promo" }] },
    { type: "text", text: "{}", citations: [{ url: "https://glovo.kz/x" }] },
  ];
  const urls = collectUrls(content);
  const tips = cleanTips(
    { tips: [
      { place: "Magnum", title: "Скидка", text: "t", saving: 5000, url: "https://magnum.kz/promo" },
      { place: "X", title: "Выдумка", text: "t", saving: "abc", url: "https://fake.kz" },
      { place: "Y", title: "", text: "t" },
    ] },
    urls,
    true
  );
  assert.strictEqual(tips.length, 2);
  assert.strictEqual(tips[0].url, "https://magnum.kz/promo");
  assert.strictEqual(tips[1].url, null);
  assert.strictEqual(tips[1].saving, null);
});

test("обрезанный ответ AI всё равно даёт целые советы", () => {
  const { parseDeals } = require("../../services/savingsService");
  const cut = '{"summary":"Бюджет в порядке","tips":[{"place":"Magnum","title":"Скидка","text":"т","saving":5000,"url":null},{"place":"Glovo","title":"Пром';
  const r = parseDeals(cut);
  assert.strictEqual(r.summary, "Бюджет в порядке");
  assert.strictEqual(r.tips.length, 1);
  assert.strictEqual(r.tips[0].place, "Magnum");
});
