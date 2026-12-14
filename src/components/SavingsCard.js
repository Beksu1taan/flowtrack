import { useState } from "react";
import { Link } from "react-router-dom";
import { useLang } from "../context/LanguageContext";
import { findDeals } from "../services/api";
import { catInfo, money } from "../categories";
import CatBadge from "./CatBadge";
import Icon from "./Icon";

const STORE = "dealsResult";

function loadSaved() {
  try {
    return JSON.parse(sessionStorage.getItem(STORE) || "null");
  } catch {
    return null;
  }
}

function getPosition() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => resolve(null),
      { timeout: 6000, maximumAge: 600000 }
    );
  });
}

function SavingsCard() {
  const { t, lang } = useLang();
  const [data, setData] = useState(loadSaved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const run = async (refresh = false) => {
    setBusy(true);
    setError(null);
    try {
      const pos = await getPosition();
      const res = await findDeals({ ...(pos || {}), lang, refresh });
      setData(res);
      try {
        sessionStorage.setItem(STORE, JSON.stringify(res));
      } catch {}
    } catch (err) {
      setError({ message: err.message, status: err.status });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="box savings">
      <div className="savings-head">
        <div>
          <h3><Icon name="spark" /> {t("savingsTitle")}</h3>
          <p className="muted small">{data && data.summary ? data.summary : t("savingsLead")}</p>
        </div>
        {!busy && (
          <button type="button" className={data ? "ghost" : ""} onClick={() => run(Boolean(data))}>
            <Icon name="pin" size={16} /> {data ? t("savingsRefresh") : t("savingsFind")}
          </button>
        )}
      </div>

      {busy && (
        <div className="savings-busy" role="status">
          <span className="pulse" />
          {t("savingsBusy")}
        </div>
      )}

      {error && (
        <p className="red small" role="alert">
          {error.message}
          {error.status === 403 && <> <Link to="/settings">{t("openSettings")}</Link></>}
        </p>
      )}

      {data && !busy && (
        <>
          {data.favorites && data.favorites.length > 0 && (
            <div className="habits" aria-label={t("habitsTitle")}>
              <span className="muted small">{t("habitsTitle")}</span>
              {data.favorites.map((f) => (
                <span key={f.name} className="habit">
                  <CatBadge info={catInfo(f.category, lang)} size={22} />
                  <b>{f.name}</b>
                  <span className="muted">{t("habitFreq", { n: f.perMonth, check: money(f.avgCheck) })}</span>
                </span>
              ))}
            </div>
          )}
          <div className="tips">
            {data.tips.map((tip, i) => (
              <article key={i} className="tip">
                <span className="tip-place">{tip.place}</span>
                <h4>{tip.title}</h4>
                <p>{tip.text}</p>
                <div className="tip-foot">
                  {tip.saving ? <b className="green">−{money(tip.saving)} {t("perMonth")}</b> : <span />}
                  {tip.url && (
                    <a href={tip.url} target="_blank" rel="noopener noreferrer">{t("dealSource")}</a>
                  )}
                </div>
              </article>
            ))}
          </div>
          {!data.web && <p className="muted small">{t("savingsNoWeb")}</p>}
        </>
      )}
    </section>
  );
}

export default SavingsCard;
