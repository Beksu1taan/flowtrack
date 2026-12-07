import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { registerUser } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LanguageContext";
import AuthShell from "../components/AuthShell";

function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { login } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 8 || !/[a-zA-Zа-яА-Я]/.test(password) || !/\d/.test(password)) {
      setError("Пароль: минимум 8 символов, буквы и цифры");
      return;
    }
    if (!consent) {
      setError("Нужно согласие на обработку персональных данных");
      return;
    }
    setLoading(true);
    try {
      login(await registerUser({ name, email, password, consent, aiConsent }));
      navigate("/import");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Создать аккаунт" subtitle="Бесплатно. Первая выписка разбирается меньше чем за минуту.">
      <form className="auth-form" onSubmit={handleRegister}>
        <label className="field">
          <span>{t("name")}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
        </label>
        <label className="field">
          <span>{t("email")}</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label className="field">
          <span>{t("password")}</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" minLength={8} />
          <small>Минимум 8 символов, буквы и цифры</small>
        </label>

        <label className="consent">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            Согласен(на) на обработку персональных данных по{" "}
            <Link to="/privacy" target="_blank">Политике конфиденциальности</Link>
          </span>
        </label>
        <label className="consent">
          <input type="checkbox" checked={aiConsent} onChange={(e) => setAiConsent(e.target.checked)} />
          <span>
            Разрешаю AI-обработку через Claude (Anthropic, США): передаются только названия магазинов и суммы, без ФИО, ИИН и номеров карт. Можно включить позже.
          </span>
        </label>

        {error && <p className="form-error" role="alert">{error}</p>}

        <button type="submit" className="btn-lg" disabled={loading || !consent}>{loading ? t("loading") : "Создать аккаунт"}</button>

        <p className="auth-switch">
          {t("haveAccount")} <Link to="/login">{t("login")}</Link>
        </p>
      </form>
    </AuthShell>
  );
}

export default Register;
