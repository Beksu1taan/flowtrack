import { useCallback, useEffect, useId, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LanguageContext";
import { CATEGORIES, catInfo, dateLabel } from "../categories";
import {
  adminStats,
  adminUsers,
  adminUpdateUser,
  adminDeleteUser,
  adminMerchants,
  adminAddMerchant,
  adminUpdateMerchant,
  adminDeleteMerchant,
} from "../services/api";
import Icon from "../components/Icon";

const LIMIT = 10;

function Pager({ page, total, onPage, t }) {
  const pages = Math.max(1, Math.ceil(total / LIMIT));
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label={t("pagination")}>
      <button type="button" className="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>{t("prev")}</button>
      <span className="muted small">{t("pageOf", { page, pages })}</span>
      <button type="button" className="ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>{t("next")}</button>
    </nav>
  );
}

function Overview({ t }) {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    adminStats().then(setStats).catch((e) => setError(e.message));
  }, []);
  if (error) return <div className="box alert small-box" role="alert">{error}</div>;
  if (!stats) return <p className="muted">{t("loading")}</p>;
  const cards = [
    [t("adminUsersTotal"), stats.users.total],
    [t("adminNewWeek"), stats.users.newWeek],
    [t("adminAiUsers"), stats.users.aiEnabled],
    [t("adminBlocked"), stats.users.blocked],
    [t("adminTxTotal"), stats.transactions.total],
    [t("adminImported"), stats.transactions.imported],
    [t("adminMerchants"), stats.merchants.total],
    [t("adminAdmins"), stats.users.admins],
  ];
  return (
    <>
      <div className="admin-stats">
        {cards.map(([label, value]) => (
          <div key={label} className="admin-stat">
            <span className="muted small">{label}</span>
            <b>{value.toLocaleString("ru-RU")}</b>
          </div>
        ))}
      </div>
      <p className="muted small admin-note"><Icon name="lock" size={14} /> {t("adminPrivacyNote")}</p>
    </>
  );
}

function Users({ t, lang, me }) {
  const searchId = useId();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("created");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    adminUsers({ search: query, role, status, sort, order: sort === "created" ? "desc" : "asc", page, limit: LIMIT })
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [query, role, status, sort, page]);

  useEffect(load, [load]);

  const act = async (fn, okText) => {
    setNotice(null);
    setError(null);
    try {
      await fn();
      setNotice(okText);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const onSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setQuery(search.trim());
  };

  return (
    <>
      <form className="admin-filters" onSubmit={onSearch}>
        <label htmlFor={searchId} className="sr-only">{t("adminSearchUsers")}</label>
        <input id={searchId} type="search" placeholder={t("adminSearchUsers")} value={search} onChange={(e) => setSearch(e.target.value)} />
        <select aria-label={t("adminRole")} value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
          <option value="">{t("adminAllRoles")}</option>
          <option value="user">User</option>
          <option value="admin">Admin</option>
        </select>
        <select aria-label={t("adminStatus")} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">{t("adminAllStatuses")}</option>
          <option value="active">{t("adminActive")}</option>
          <option value="blocked">{t("adminBlockedOne")}</option>
        </select>
        <select aria-label={t("sort")} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="created">{t("adminSortNew")}</option>
          <option value="name">{t("adminSortName")}</option>
          <option value="email">Email</option>
        </select>
        <button type="submit"><Icon name="arrow" size={16} /> {t("find")}</button>
      </form>

      {notice && <p className="green small" role="status">{notice}</p>}
      {error && <div className="box alert small-box" role="alert">{error}</div>}
      {loading && !data && <p className="muted">{t("loading")}</p>}
      {data && data.items.length === 0 && <p className="muted">{t("adminNoUsers")}</p>}

      {data && data.items.length > 0 && (
        <div className="table-wrap">
          <table className="tx-table admin-table">
            <thead>
              <tr>
                <th>{t("adminUser")}</th>
                <th>{t("adminRole")}</th>
                <th>{t("adminStatus")}</th>
                <th className="num">{t("adminTxCount")}</th>
                <th>{t("adminSince")}</th>
                <th><span className="sr-only">{t("actions")}</span></th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((u) => {
                const self = u.id === me.id;
                return (
                  <tr key={u.id} className={u.blocked ? "is-blocked" : ""}>
                    <td>
                      <b>{u.name}</b>{self && <span className="chip chip-ai">{t("adminYou")}</span>}
                      <div className="muted small">{u.email}</div>
                    </td>
                    <td>
                      <select
                        className="compact"
                        aria-label={`${t("adminRole")}: ${u.name}`}
                        value={u.role}
                        disabled={self}
                        onChange={(e) => act(() => adminUpdateUser(u.id, { role: e.target.value }), t("adminRoleSaved", { name: u.name }))}
                      >
                        <option value="user">User</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td>
                      <span className={`chip ${u.blocked ? "chip-bad" : "chip-good"}`}>{u.blocked ? t("adminBlockedOne") : t("adminActive")}</span>
                      {u.aiConsent && <span className="chip chip-ai">AI</span>}
                    </td>
                    <td className="num">{u.transactionsCount}</td>
                    <td className="nowrap">{dateLabel(String(u.createdAt).slice(0, 10), lang)}</td>
                    <td className="admin-actions">
                      {!self && (
                        <>
                          <button
                            type="button"
                            className="ghost"
                            onClick={() => act(() => adminUpdateUser(u.id, { blocked: !u.blocked }), u.blocked ? t("adminUnblocked", { name: u.name }) : t("adminBlockedDone", { name: u.name }))}
                          >
                            {u.blocked ? t("adminUnblock") : t("adminBlock")}
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={t("adminDeleteUser", { name: u.name })}
                            onClick={() => window.confirm(t("adminConfirmDelete", { name: u.name })) && act(() => adminDeleteUser(u.id), t("adminDeleted", { name: u.name }))}
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pager page={page} total={data.total} onPage={setPage} t={t} />}
    </>
  );
}

function Merchants({ t, lang }) {
  const searchId = useId();
  const keyId = useId();
  const catId = useId();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [form, setForm] = useState({ key: "", category: "food" });
  const [formError, setFormError] = useState(null);

  const load = useCallback(() => {
    setError(null);
    adminMerchants({ search: query, page, limit: LIMIT }).then(setData).catch((e) => setError(e.message));
  }, [query, page]);
  useEffect(load, [load]);

  const act = async (fn, okText) => {
    setNotice(null);
    setError(null);
    try {
      await fn();
      setNotice(okText);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const add = async (e) => {
    e.preventDefault();
    const key = form.key.trim();
    if (key.length < 2) return setFormError(t("adminMerchantShort"));
    setFormError(null);
    await act(() => adminAddMerchant({ key, category: form.category }), t("adminMerchantSaved", { name: key.toLowerCase() }));
    setForm({ ...form, key: "" });
  };

  const options = Object.keys(CATEGORIES).map((id) => (
    <option key={id} value={id}>{catInfo(id, lang).label}</option>
  ));

  return (
    <>
      <p className="muted small">{t("adminMerchantsLead")}</p>
      <form className="admin-filters" onSubmit={add} noValidate>
        <div className="field-inline">
          <label htmlFor={keyId} className="sr-only">{t("adminMerchantName")}</label>
          <input
            id={keyId}
            placeholder={t("adminMerchantName")}
            value={form.key}
            aria-invalid={Boolean(formError)}
            aria-describedby={formError ? `${keyId}-err` : undefined}
            onChange={(e) => setForm({ ...form, key: e.target.value })}
          />
          {formError && <span id={`${keyId}-err`} className="field-error">{formError}</span>}
        </div>
        <label htmlFor={catId} className="sr-only">{t("category")}</label>
        <select id={catId} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{options}</select>
        <button type="submit"><Icon name="plus" size={16} /> {t("add")}</button>
      </form>

      <form className="admin-filters" onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()); }}>
        <label htmlFor={searchId} className="sr-only">{t("adminSearchMerchants")}</label>
        <input id={searchId} type="search" placeholder={t("adminSearchMerchants")} value={search} onChange={(e) => setSearch(e.target.value)} />
        <button type="submit" className="ghost">{t("find")}</button>
      </form>

      {notice && <p className="green small" role="status">{notice}</p>}
      {error && <div className="box alert small-box" role="alert">{error}</div>}
      {!data && !error && <p className="muted">{t("loading")}</p>}
      {data && data.items.length === 0 && <p className="muted">{t("adminNoMerchants")}</p>}
      {data && data.items.length > 0 && (
        <div className="table-wrap">
          <table className="tx-table admin-table">
            <thead>
              <tr>
                <th>{t("adminMerchant")}</th>
                <th>{t("category")}</th>
                <th><span className="sr-only">{t("actions")}</span></th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((m) => (
                <tr key={m.key}>
                  <td><b>{m.key}</b></td>
                  <td>
                    <select
                      className="compact"
                      aria-label={`${t("category")}: ${m.key}`}
                      value={m.category}
                      onChange={(e) => act(() => adminUpdateMerchant(m.key, e.target.value), t("adminMerchantSaved", { name: m.key }))}
                    >
                      {options}
                    </select>
                  </td>
                  <td className="admin-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={t("adminDeleteMerchant", { name: m.key })}
                      onClick={() => act(() => adminDeleteMerchant(m.key), t("adminMerchantDeleted", { name: m.key }))}
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pager page={page} total={data.total} onPage={setPage} t={t} />}
    </>
  );
}

function Admin() {
  const { user } = useAuth();
  const { t, lang } = useLang();
  const [tab, setTab] = useState("overview");

  if (!user || user.role !== "admin") return <Navigate to="/app" replace />;

  const tabs = [
    ["overview", t("adminOverview")],
    ["users", t("adminUsersTab")],
    ["merchants", t("adminMerchantsTab")],
  ];

  return (
    <div className="page">
      <div className="page-head">
        <h1>{t("admin")}</h1>
        <div className="segmented" role="tablist" aria-label={t("admin")}>
          {tabs.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="box" role="tabpanel">
        {tab === "overview" && <Overview t={t} />}
        {tab === "users" && <Users t={t} lang={lang} me={user} />}
        {tab === "merchants" && <Merchants t={t} lang={lang} />}
      </div>
    </div>
  );
}

export default Admin;
