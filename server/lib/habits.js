const { merchantKey } = require("./categories");
const { redactPII, shortenPersonName, looksLikePerson } = require("./privacy");

const DAY = 86400000;
const round = (n) => Math.round(Number(n) || 0);
const WEEKDAYS = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];

function habitProfile(transactions, today, days = 60) {
  const from = new Date(Date.parse(today) - days * DAY).toISOString().slice(0, 10);
  const recent = transactions.filter((t) => t.type === "expense" && t.date >= from && t.date <= today);
  const total = recent.reduce((s, t) => s + Number(t.amount), 0);

  const groups = {};
  const weekday = [0, 0, 0, 0, 0, 0, 0];
  for (const t of recent) {
    weekday[new Date(`${t.date}T00:00:00Z`).getUTCDay()] += 1;
    if (t.category === "transfers" || t.category === "cash" || looksLikePerson(t.description)) continue;
    const key = merchantKey(t.description) || "other";
    const g = groups[key] || (groups[key] = { name: redactPII(shortenPersonName(t.description)).slice(0, 50), category: t.category, count: 0, total: 0 });
    g.count += 1;
    g.total += Number(t.amount);
  }

  const favorites = Object.values(groups)
    .map((g) => ({ ...g, total: round(g.total), avgCheck: round(g.total / g.count), perMonth: Math.round((g.count / days) * 30 * 10) / 10 }))
    .sort((a, b) => b.count * 2 + b.total / 10000 - (a.count * 2 + a.total / 10000))
    .slice(0, 6);

  const cats = {};
  for (const t of recent) cats[t.category] = (cats[t.category] || 0) + Number(t.amount);
  const topCategories = Object.entries(cats)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([category, sum]) => ({ category, total: round(sum), share: total ? Math.round((sum / total) * 100) : 0 }));

  const busiest = weekday
    .map((n, i) => [WEEKDAYS[i], n])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .filter(([, n]) => n > 0)
    .map(([d]) => d);

  return { days, expenseTotal: round(total), favorites, topCategories, busiestDays: busiest };
}

module.exports = { habitProfile };
