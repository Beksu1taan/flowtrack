import { NavLink, useNavigate } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";
import { useLang } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";
import Icon from "./Icon";
import Logo from "./Logo";

const NAV = [
  ["/app", "dashboard", "dashboard"],
  ["/import", "import", "import"],
  ["/transactions", "transactions", "transactions"],
  ["/analytics", "analytics", "analytics"],
  ["/forecast", "forecast", "forecast"],
  ["/assistant", "spark", "assistant"],
  ["/settings", "settings", "settings"],
];

function Header() {
  const { theme, toggleTheme } = useTheme();
  const { lang, setLang, t } = useLang();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const initials = (user?.name || "?").trim().slice(0, 1).toUpperCase();

  return (
    <aside className="sidebar">
      <Logo to="/app" />

      <nav className="nav" aria-label="Разделы">
        {NAV.map(([to, icon, key]) => (
          <NavLink key={to} to={to} end={to === "/app"}>
            <Icon name={icon} />
            <span className="nav-label">{t(key)}</span>
          </NavLink>
        ))}
        {user && user.role === "admin" && (
          <NavLink to="/admin">
            <Icon name="shield" />
            <span className="nav-label">{t("admin")}</span>
          </NavLink>
        )}
      </nav>

      <div className="sidebar-foot">
        {user && (
          <div className="user-box">
            <span className="avatar">{initials}</span>
            <span className="user-meta">
              <b>{user.name}</b>
              <small>{user.email}</small>
            </span>
          </div>
        )}
        <div className="controls">
          <button className="icon-btn" onClick={toggleTheme} aria-label={theme === "dark" ? t("themeLight") : t("themeDark")}>
            <Icon name={theme === "dark" ? "sun" : "moon"} />
          </button>
          <select className="compact" value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Язык">
            <option value="ru">RU</option>
            <option value="en">EN</option>
          </select>
          <button className="icon-btn" onClick={handleLogout} aria-label={t("logout")}>
            <Icon name="logout" />
          </button>
        </div>
      </div>
    </aside>
  );
}

export default Header;
