import { Link } from "react-router-dom";
import { useLang } from "../context/LanguageContext";
import { catInfo, money, dateLabel } from "../categories";
import CatBadge from "./CatBadge";
import Icon from "./Icon";

function TxRow({ tx, onDelete, children }) {
  const { lang, t } = useLang();
  const c = catInfo(tx.category, lang);
  const title = tx.description || c.label;

  return (
    <div className="tx-row">
      <Link to={`/transaction/${tx.id}`} className="tx-link">
        <CatBadge info={c} />
        <span className="tx-main">
          <b>{title}</b>
          <span>
            {dateLabel(tx.date, lang)} · {c.label}
          </span>
        </span>
        <span className={`tx-amount ${tx.type === "income" ? "green" : ""}`}>
          {money(tx.type === "income" ? tx.amount : -tx.amount, { sign: true })}
        </span>
      </Link>
      {children && <div className="tx-extra">{children}</div>}
      {onDelete && (
        <button className="icon-btn" aria-label={`${t("delete")}: ${title}`} title={t("delete")} onClick={() => onDelete(tx.id)}>
          <Icon name="close" size={14} />
        </button>
      )}
    </div>
  );
}

export default TxRow;
