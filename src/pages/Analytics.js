import { useMemo, useState, useEffect } from "react";
import { useTx } from "../context/TransactionsContext";
import { useLang } from "../context/LanguageContext";
import { catInfo, money, monthLabel } from "../categories";
import CatBadge from "../components/CatBadge";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

const short = (v) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : Math.abs(v) >= 1e3 ? `${Math.round(v / 1e3)}k` : v);

function Analytics() {
  const { transactions } = useTx();
  const { t, lang } = useLang();
  const [range, setRange] = useState(6);

  const allMonths = useMemo(
    () => [...new Set(transactions.map((tx) => tx.date && tx.date.slice(0, 7)).filter(Boolean))].sort(),
    [transactions]
  );
  const expenseMonths = useMemo(
    () => [...new Set(transactions.filter((tx) => tx.type === "expense" && tx.date).map((tx) => tx.date.slice(0, 7)))].sort(),
    [transactions]
  );
  const months = range ? allMonths.slice(-range) : allMonths;

  const [selMonth, setSelMonth] = useState(null);
  useEffect(() => {
    if (expenseMonths.length && (!selMonth || !expenseMonths.includes(selMonth))) setSelMonth(expenseMonths[expenseMonths.length - 1]);
  }, [expenseMonths, selMonth]);

  const monthly = useMemo(() => {
    const map = Object.fromEntries(months.map((m) => [m, { key: m, month: monthLabel(m, lang), income: 0, expense: 0 }]));
    transactions.forEach((tx) => {
      const m = tx.date && tx.date.slice(0, 7);
      if (map[m]) map[m][tx.type] += tx.amount;
    });
    return months.map((m) => map[m]);
  }, [transactions, months, lang]);

  const kpi = useMemo(() => {
    const n = monthly.length || 1;
    const inc = monthly.reduce((s, m) => s + m.income, 0);
    const exp = monthly.reduce((s, m) => s + m.expense, 0);
    return { avgIncome: inc / n, avgExpense: exp / n, saved: inc - exp, rate: inc > 0 ? ((inc - exp) / inc) * 100 : 0 };
  }, [monthly]);

  const prevMonth = selMonth ? expenseMonths[expenseMonths.indexOf(selMonth) - 1] : null;
  const categories = useMemo(() => {
    if (!selMonth) return [];
    const cur = {};
    const prev = {};
    transactions.forEach((tx) => {
      if (tx.type !== "expense" || !tx.date) return;
      if (tx.date.startsWith(selMonth)) cur[tx.category] = (cur[tx.category] || 0) + tx.amount;
      if (prevMonth && tx.date.startsWith(prevMonth)) prev[tx.category] = (prev[tx.category] || 0) + tx.amount;
    });
    const total = Object.values(cur).reduce((s, v) => s + v, 0) || 1;
    return Object.entries(cur)
      .map(([id, value]) => ({ id, ...catInfo(id, lang), value, share: (value / total) * 100, change: prev[id] ? ((value - prev[id]) / prev[id]) * 100 : null }))
      .sort((a, b) => b.value - a.value);
  }, [transactions, selMonth, prevMonth, lang]);
  const monthTotal = categories.reduce((s, c) => s + c.value, 0);

  const merchants = useMemo(() => {
    if (!selMonth) return [];
    const map = {};
    transactions.forEach((tx) => {
      if (tx.type !== "expense" || !tx.date || !tx.date.startsWith(selMonth) || !tx.description) return;
      const k = tx.description;
      if (!map[k]) map[k] = { name: k, sum: 0, count: 0, category: tx.category };
      map[k].sum += tx.amount;
      map[k].count += 1;
    });
    return Object.values(map).sort((a, b) => b.sum - a.sum).slice(0, 5);
  }, [transactions, selMonth]);

  const tooltipStyle = {
    contentStyle: { background: "var(--surface)", border: "1px solid var(--line-strong)", borderRadius: 10, color: "var(--text)" },
    cursor: { fill: "rgba(194,164,109,0.08)" },
  };

  if (!transactions.length) {
    return (
      <div className="page">
        <h1>{t("analyticsTitle")}</h1>
        <p className="muted">{t("noData")}</p>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1>{t("analyticsTitle")}</h1>
        <div className="segmented" role="group" aria-label={t("period")}>
          {[3, 6, 12, 0].map((r) => (
            <button key={r} aria-pressed={range === r} className={range === r ? "active" : ""} onClick={() => setRange(r)}>
              {r ? t("last" + r) : t("allTime")}
            </button>
          ))}
        </div>
      </div>

      <section className="pulse-panel analytics-pulse">
        <div className="pulse-main">
          <span className="pulse-label">{kpi.saved >= 0 ? t("savedInPeriod") : t("overspentInPeriod")}</span>
          <div className={`pulse-figure ${kpi.saved < 0 ? "is-negative" : ""}`}>{money(Math.abs(kpi.saved))}</div>
          <p className="pulse-note">{t("savingsRateLine", { n: Math.round(kpi.rate) })}</p>
        </div>
        <div className="pulse-side">
          <div>
            <span className="pulse-label">{t("avgIncome")}</span>
            <b className="green">{money(kpi.avgIncome)}</b>
          </div>
          <div>
            <span className="pulse-label">{t("avgExpense")}</span>
            <b>{money(kpi.avgExpense)}</b>
          </div>
        </div>
      </section>

      <div className="box">
        <h3>{t("incomeVsExpense")}</h3>
        <div className="legend-inline">
          <span><i style={{ background: "#7DC4A5" }} />{t("income")}</span>
          <span><i style={{ background: "#C2A46D" }} />{t("expense")}</span>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={monthly} barGap={6} barCategoryGap="28%">
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="month" stroke="var(--muted)" tickLine={false} axisLine={false} />
            <YAxis stroke="var(--muted)" tickLine={false} axisLine={false} tickFormatter={short} width={44} />
            <Tooltip formatter={(v) => money(v)} {...tooltipStyle} />
            <Bar dataKey="income" name={t("income")} fill="#7DC4A5" radius={[6, 6, 0, 0]} maxBarSize={34} />
            <Bar dataKey="expense" name={t("expense")} fill="#C2A46D" radius={[6, 6, 0, 0]} maxBarSize={34} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="box">
        <div className="split-head">
          <div>
            <h3>{t("whereMoneyWent")}</h3>
            {selMonth && <p className="muted small">{t("spentTotal", { sum: money(monthTotal) })}</p>}
          </div>
          {expenseMonths.length > 0 && (
            <select className="compact" aria-label={t("month")} value={selMonth || ""} onChange={(e) => setSelMonth(e.target.value)}>
              {[...expenseMonths].reverse().map((m) => (
                <option key={m} value={m}>{monthLabel(m, lang, true)}</option>
              ))}
            </select>
          )}
        </div>
        {!categories.length && <p className="muted">{t("noExpensesMonth")}</p>}
        <div className="spend-list">
          {categories.map((c) => (
            <div key={c.id} className="spend-row">
              <span className="with-badge"><CatBadge info={c} size={30} />{c.label}</span>
              <div className="spend-track" aria-hidden="true"><div style={{ width: `${c.share}%`, background: c.color }} /></div>
              <span className="spend-share">{Math.round(c.share)}%</span>
              <b className="spend-sum">{money(c.value)}</b>
              <span className={`spend-change ${c.change > 0 ? "red" : "green"}`}>
                {c.change === null || Math.abs(c.change) < 1 ? "" : `${c.change > 0 ? "↑" : "↓"} ${Math.abs(Math.round(c.change))}%`}
              </span>
            </div>
          ))}
        </div>
      </div>

      {merchants.length > 0 && (
        <div className="box">
          <h3>{t("topMerchants")}</h3>
          {merchants.map((m) => {
            const c = catInfo(m.category, lang);
            return (
              <div key={m.name} className="merchant">
                <span className="with-badge"><CatBadge info={c} size={28} />{m.name}</span>
                <span className="muted small">{m.count} {t("times")}</span>
                <b>{money(m.sum)}</b>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default Analytics;
