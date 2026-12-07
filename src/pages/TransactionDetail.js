import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useTx } from "../context/TransactionsContext";
import { useLang } from "../context/LanguageContext";
import { catInfo, money, dateLabel } from "../categories";
import CatBadge from "../components/CatBadge";
import TransactionForm from "../components/TransactionForm";

function TransactionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { transactions, deleteTx, editTx, loading } = useTx();
  const { t, lang } = useLang();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const tx = transactions.find((x) => x.id === Number(id));

  if (!tx) {
    return (
      <div className="page">
        <h1>{t("transactions")}</h1>
        <p className="muted">{loading ? t("loading") : t("txNotFound")}</p>
        <Link className="btn" to="/transactions">{t("transactions")}</Link>
      </div>
    );
  }

  const c = catInfo(tx.category, lang);
  const same = tx.description ? transactions.filter((x) => x.description === tx.description && x.type === tx.type) : [tx];
  const sameTotal = same.reduce((s, x) => s + x.amount, 0);

  const remove = async () => {
    await deleteTx(tx.id);
    navigate("/transactions");
  };

  return (
    <div className="page narrow">
      <h1 className="with-badge">
        <CatBadge info={c} size={44} /> {tx.description || c.label}
      </h1>

      {editing ? (
        <section className="box" aria-labelledby="edit-title">
          <h3 id="edit-title">{t("editTransaction")}</h3>
          <TransactionForm
            initial={{ type: tx.type, amount: String(tx.amount), category: tx.category, date: tx.date, description: tx.description || "" }}
            submitLabel={t("save")}
            onSubmit={async (data) => {
              await editTx(tx.id, data);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        </section>
      ) : (
        <dl className="box detail">
          <div><dt>{t("amount")}</dt><dd className={tx.type === "income" ? "green" : "red"}>{money(tx.type === "income" ? tx.amount : -tx.amount, { sign: true })}</dd></div>
          <div><dt>{t("date")}</dt><dd>{dateLabel(tx.date, lang)}</dd></div>
          <div><dt>{t("category")}</dt><dd>{c.label}</dd></div>
          <div><dt>{t("source")}</dt><dd>{tx.source === "manual" ? t("source_manual") : tx.source}</dd></div>
          {same.length > 1 && (
            <div><dt>{t("total")} ({same.length} {t("times")})</dt><dd>{money(sameTotal)}</dd></div>
          )}
        </dl>
      )}

      {!editing && (
        <div className="btn-row">
          <button onClick={() => setEditing(true)}>{t("edit")}</button>
          {confirming ? (
            <>
              <button className="danger-btn" onClick={remove}>{t("confirmDelete")}</button>
              <button className="ghost" onClick={() => setConfirming(false)}>{t("cancel")}</button>
            </>
          ) : (
            <button className="ghost danger" onClick={() => setConfirming(true)}>{t("delete")}</button>
          )}
          <Link className="btn ghost-btn" to="/transactions">{t("back")}</Link>
        </div>
      )}
    </div>
  );
}

export default TransactionDetail;
