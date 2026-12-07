import { useTx } from "../context/TransactionsContext";
import { useLang } from "../context/LanguageContext";
import { catInfo, money } from "../categories";
import CatBadge from "./CatBadge";

function UpcomingCard() {
  const { insights } = useTx();
  const { t, lang } = useLang();
  if (!insights || !insights.stats.hasData) return null;
  const s = insights.stats;
  const items = [...(s.upcomingExpenses || [])].sort((a, b) => a.day - b.day);

  return (
    <div className="box upcoming">
      <h3>{t("upcomingTitle")}</h3>
      {items.length === 0 && <p className="muted small">{t("upcomingEmpty")}</p>}
      {items.map((r) => {
        const c = catInfo(r.category, lang);
        return (
          <div key={r.name} className="merchant">
            <span className="with-badge">
              <CatBadge info={c} size={28} />
              {r.name}
            </span>
            <span className="muted small">{t("upcomingDay", { day: r.day })}</span>
            <b>{money(r.amount)}</b>
          </div>
        );
      })}
      <p className="basis">
        {s.historyMonths >= 1 ? t("forecastBasis", { n: s.historyMonths }) : t("forecastBasisLow")}
      </p>
    </div>
  );
}

export default UpcomingCard;
