import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { loginUser } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LanguageContext";
import AuthShell from "../components/AuthShell";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { login } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      login(await loginUser({ email, password }));
      navigate("/app");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="С возвращением" subtitle="Войди, чтобы увидеть свой бюджет и прогноз на месяц.">
      <form className="auth-form" onSubmit={handleLogin}>
        <label className="field">
          <span>{t("email")}</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label className="field">
          <span>{t("password")}</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </label>

        {error && <p className="form-error" role="alert">{error}</p>}

        <button type="submit" className="btn-lg" disabled={loading}>{loading ? t("loading") : t("login")}</button>

        <p className="auth-switch">
          {t("noAccount")} <Link to="/register">Создать аккаунт</Link>
        </p>
      </form>
    </AuthShell>
  );
}

export default Login;
