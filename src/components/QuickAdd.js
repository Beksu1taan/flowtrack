import { useTx } from "../context/TransactionsContext";
import { useLang } from "../context/LanguageContext";
import TransactionForm from "./TransactionForm";

function QuickAdd() {
  const { createTx } = useTx();
  const { t } = useLang();

  return (
    <section className="box quick-add" aria-labelledby="quick-add-title">
      <h3 id="quick-add-title">{t("addTransaction")}</h3>
      <TransactionForm submitLabel={t("add")} onSubmit={createTx} />
    </section>
  );
}

export default QuickAdd;
