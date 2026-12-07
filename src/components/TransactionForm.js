import { useId, useState } from "react";
import { useLang } from "../context/LanguageContext";
import CategorySelect from "./CategorySelect";
import { CATEGORIES, todayISO } from "../categories";

const emptyForm = { type: "expense", amount: "", category: "food", date: todayISO(), description: "" };

export function validateTransaction(form) {
  const errors = {};
  const amount = Number(String(form.amount).replace(/\s/g, "").replace(",", "."));
  if (!amount || amount <= 0) errors.amount = "Укажи сумму больше нуля";
  if (!form.date) errors.date = "Укажи дату";
  else if (form.date > todayISO()) errors.date = "Дата не может быть в будущем";
  const cat = CATEGORIES[form.category];
  if (!cat || cat.type !== form.type) errors.category = "Выбери категорию из списка";
  if (form.description && form.description.length > 250) errors.description = "Не длиннее 250 символов";
  return { errors, value: { ...form, amount } };
}

function TransactionForm({ initial, submitLabel, onSubmit, onCancel, compact = false }) {
  const { t } = useLang();
  const uid = useId();
  const [form, setForm] = useState({ ...emptyForm, ...initial });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setSaved(false);
  };

  const changeType = (type) => set({ type, category: type === "income" ? "salary" : "food" });

  const submit = async (e) => {
    e.preventDefault();
    setFormError("");
    const { errors: found, value } = validateTransaction(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await onSubmit({ ...value, description: value.description.trim() });
      setSaved(true);
      if (!initial) setForm((f) => ({ ...f, amount: "", description: "" }));
    } catch (err) {
      setErrors(err.details || {});
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const fieldError = (name) =>
    errors[name] ? (
      <span className="field-error" id={`${uid}-${name}-err`} role="alert">
        {errors[name]}
      </span>
    ) : null;
  const describedBy = (name) => (errors[name] ? `${uid}-${name}-err` : undefined);

  return (
    <form className={`tx-form ${compact ? "compact-form" : ""}`} onSubmit={submit} noValidate>
      <fieldset className="segmented" aria-label={t("type")}>
        <button type="button" aria-pressed={form.type === "expense"} className={form.type === "expense" ? "active" : ""} onClick={() => changeType("expense")}>
          {t("expense")}
        </button>
        <button type="button" aria-pressed={form.type === "income"} className={form.type === "income" ? "active" : ""} onClick={() => changeType("income")}>
          {t("income")}
        </button>
      </fieldset>

      <div className="row2">
        <label className="field" htmlFor={`${uid}-amount`}>
          <span>{t("amount")}, ₸</span>
          <input
            id={`${uid}-amount`}
            inputMode="decimal"
            value={form.amount}
            onChange={(e) => set({ amount: e.target.value })}
            aria-invalid={Boolean(errors.amount)}
            aria-describedby={describedBy("amount")}
            required
          />
          {fieldError("amount")}
        </label>
        <label className="field" htmlFor={`${uid}-date`}>
          <span>{t("date")}</span>
          <input
            id={`${uid}-date`}
            type="date"
            max={todayISO()}
            value={form.date}
            onChange={(e) => set({ date: e.target.value })}
            aria-invalid={Boolean(errors.date)}
            aria-describedby={describedBy("date")}
            required
          />
          {fieldError("date")}
        </label>
      </div>

      <label className="field" htmlFor={`${uid}-category`}>
        <span>{t("category")}</span>
        <CategorySelect
          id={`${uid}-category`}
          type={form.type}
          value={form.category}
          onChange={(category) => set({ category })}
          aria-invalid={Boolean(errors.category)}
          aria-describedby={describedBy("category")}
        />
        {fieldError("category")}
      </label>

      <label className="field" htmlFor={`${uid}-description`}>
        <span>{t("description")}</span>
        <input
          id={`${uid}-description`}
          value={form.description || ""}
          maxLength={250}
          placeholder={t("descriptionPlaceholder")}
          onChange={(e) => set({ description: e.target.value })}
          aria-invalid={Boolean(errors.description)}
          aria-describedby={describedBy("description")}
        />
        {fieldError("description")}
      </label>

      {formError && <p className="form-error" role="alert">{formError}</p>}
      {saved && !formError && <p className="form-success" role="status">{t("saved")}</p>}

      <div className="btn-row">
        <button type="submit" disabled={busy}>{busy ? t("loading") : submitLabel}</button>
        {onCancel && (
          <button type="button" className="ghost" onClick={onCancel}>
            {t("cancel")}
          </button>
        )}
      </div>
    </form>
  );
}

export default TransactionForm;
