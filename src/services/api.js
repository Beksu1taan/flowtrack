const BASE = (process.env.REACT_APP_API_URL || "http://localhost:5000/api").replace(/\/$/, "");

const getToken = () => {
  try {
    return localStorage.getItem("token");
  } catch {
    return null;
  }
};

async function request(path, { method = "GET", body, form } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: form || (body !== undefined ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new Error("Нет связи с сервером");
  }

  const data = await res.json().catch(() => null);
  if (token && (res.status === 401 || (res.status === 403 && data && /заблокирован/i.test(data.error || "")))) {
    window.dispatchEvent(new Event("auth:expired"));
  }
  if (!res.ok) {
    const err = new Error((data && data.error) || `Ошибка ${res.status}`);
    err.status = res.status;
    err.details = (data && data.details) || null;
    throw err;
  }
  return data;
}

export const loginUser = (data) => request("/login", { method: "POST", body: data });
export const registerUser = (data) => request("/register", { method: "POST", body: data });
export const getMe = () => request("/me");
export const updateMe = (data) => request("/me", { method: "PATCH", body: data });
export const deleteMe = (password) => request("/me", { method: "DELETE", body: { password } });
export const exportMe = () => request("/me/export");

export const getTransactions = () => request("/transactions");
export const addTransaction = (data) => request("/transactions", { method: "POST", body: data });
export const updateTransaction = (id, data) => request(`/transactions/${id}`, { method: "PATCH", body: data });
export const replaceTransaction = (id, data) => request(`/transactions/${id}`, { method: "PUT", body: data });
export const deleteTransaction = (id) => request(`/transactions/${id}`, { method: "DELETE" });
export const deleteAllTransactions = () => request("/transactions", { method: "DELETE" });

export const previewImport = (file) => {
  const form = new FormData();
  form.append("file", file);
  return request("/import/preview", { method: "POST", form });
};
export const commitImport = (data) => request("/import/commit", { method: "POST", body: data });

export const getRules = () => request("/rules");
export const deleteRule = (id) => request(`/rules/${id}`, { method: "DELETE" });

export const getGoal = () => request("/goal");
export const saveGoal = (data) => request("/goal", { method: "PUT", body: data });
export const deleteGoal = () => request("/goal", { method: "DELETE" });

export const getInsights = (lang = "ru") => request(`/insights?lang=${lang}`);
export const getHealth = () => request("/health");

export const askAssistant = (messages, lang) => request("/assistant/chat", { method: "POST", body: { messages, lang } });
export const findDeals = (body) => request("/assistant/deals", { method: "POST", body });

const qs = (params) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""));
  const str = q.toString();
  return str ? `?${str}` : "";
};
export const adminStats = () => request("/admin/stats");
export const adminUsers = (params = {}) => request(`/admin/users${qs(params)}`);
export const adminUpdateUser = (id, data) => request(`/admin/users/${id}`, { method: "PATCH", body: data });
export const adminDeleteUser = (id) => request(`/admin/users/${id}`, { method: "DELETE" });
export const adminMerchants = (params = {}) => request(`/admin/merchants${qs(params)}`);
export const adminAddMerchant = (data) => request("/admin/merchants", { method: "POST", body: data });
export const adminUpdateMerchant = (key, category) => request(`/admin/merchants/${encodeURIComponent(key)}`, { method: "PUT", body: { category } });
export const adminDeleteMerchant = (key) => request(`/admin/merchants/${encodeURIComponent(key)}`, { method: "DELETE" });
