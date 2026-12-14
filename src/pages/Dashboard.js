import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTx } from "../context/TransactionsContext";
import { useLang } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";
import { catInfo, money, monthLabel, todayISO } from "../categories";
import QuickAdd from "../components/QuickAdd";
import TxRow from "../components/TxRow";
import CatBadge from "../components/CatBadge";
import Icon from "../components/Icon";
import SavingsCard from "../components/SavingsCard";

function Dashboard() {
  const { transactions, loading, deleteTx, insights } = useTx();
  const { t, lang } = useLang();
  const { user } = useAuth();
  const [adding, setAdding] = useState(false);

  const s = insights && insights.stats;
  const month = (s && s.month) || todayISO().slice(0, 7);

  const byCategory = useMemo(() => {
    const map = {};
    transactions
      .filter((tx) => tx.type === "expense" && tx.date && tx.date.startsWith(month))
      .forEach((tx) => (map[tx.category] = (map[tx.category] || 0) + tx.amount));
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [transactions, month]);
  const catTotal = byCategory.reduce((sum, [, v]) => sum + v, 0) || 1;

  if (!loading && transactions.length === 0) {
    return (
      <div className="page">
        <h1>{t("welcome", { name: user.name })}</h1>
        <div className="box empty-state">
          <div className="empty-icon"><Icon name="file" size={30} /></div>
          <h2>{t("emptyTitle")}</h2>
          <p className="muted">{t("emptyText")}</p>
          <Link className="btn" to="/import">{t("uploadStatement")}</Link>
        </div>
        <QuickAdd />
      </div>
    );
  }

  const goal = s && s.goal;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{t("welcome", { name: user.name })}</h1>
          <span className="muted">{monthLabel(month, lang, true)}</span>
        </div>
        <button type="button" className="ghost" aria-expanded={adding} onClick={() => setAdding((v) => !v)}>
          <Icon name={adding ? "close" : "plus"} size={16} /> {t("addTx")}
        </button>
      </div>

      {adding && <QuickAdd />}

      <section className="pulse-panel">
        <div className="pulse-main">
          <span className="pulse-label">{t("projectedLeft")}</span>
          <div className={`pulse-figure ${s && s.projectedLeftover < 0 ? "is-negative" : ""}`}>
            {s ? money(s.projectedLeftover) : "…"}
          </div>
          {s && (
            <p className="pulse-note">
              {t("spentSoFar", { sum: money(s.spentMTD) })}
              {s.changePct !== null && s.changePct !== undefined && Math.abs(s.changePct) >= 1 && (
                <span className={s.changePct > 0 ? "red" : "green"}>
                  {" "}{t(s.changePct > 0 ? "moreThanLast" : "lessThanLast", { n: Math.abs(s.changePct) })}
                </span>
              )}
            </p>
          )}
        </div>
        <div className="pulse-side">
          <div>
            <span className="pulse-label">{t("dailyLimit")}</span>
            <b>{s ? (s.dailyLimit > 0 ? money(s.dailyLimit) : t("limitUsed")) : "…"}</b>
            <small>{t("daysLeftN", { n: s ? s.daysLeft : "…" })}</small>
          </div>
          <div>
            <span className="pulse-label">{goal ? goal.title : t("goal")}</span>
            {goal ? (
              <>
                <b>{Math.round(goal.progressPct)}%</b>
                <div className="pulse-track" aria-hidden="true"><div style={{ width: `${goal.progressPct}%` }} /></div>
                <small className={["at_risk", "off_track", "overdue"].includes(goal.status) ? "red" : "green"}>
                  {t(`goalShort_${goal.status}`)}
                </small>
              </>
            ) : (
              <Link to="/forecast" className="small">{t("setGoal")}</Link>
            )}
          </div>
        </div>
      </section>

      <SavingsCard />

      <div className="grid2">
        <div className="box">
          <div className="coach-head">
            <h3>{t("whereMoneyGoes")}</h3>
            <Link className="link" to="/analytics">{t("more")}</Link>
          </div>
          {byCategory.length === 0 && <p className="muted">{t("noExpensesMonth")}</p>}
          <div className="cat-bars">
            {byCategory.slice(0, 5).map(([id, sum]) => {
              const c = catInfo(id, lang);
              return (
                <div key={id} className="cat-bar">
                  <div className="cat-bar-label">
                    <span className="with-badge"><CatBadge info={c} size={26} />{c.label}</span>
                    <b>{money(sum)} <span className="muted small">{Math.round((sum / catTotal) * 100)}%</span></b>
                  </div>
                  <div className="cat-bar-track">
                    <div style={{ width: `${(sum / byCategory[0][1]) * 100}%`, background: c.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="box">
          <div className="coach-head">
            <h3>{t("recent")}</h3>
            <Link className="link" to="/transactions">{t("showAll")}</Link>
          </div>
          {transactions.slice(0, 5).map((tx) => (
            <TxRow key={tx.id} tx={tx} onDelete={deleteTx} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
