import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { getMe } from "../services/api";

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

function readSaved() {
  try {
    const token = localStorage.getItem("token");
    const user = JSON.parse(localStorage.getItem("user") || "null");
    return token && user ? user : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSaved);

  const login = ({ token, user: userData }) => {
    try {
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(userData));
    } catch {}
    setUser(userData);
  };

  const logout = useCallback(() => {
    try {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    } catch {}
    setUser(null);
  }, []);

  const loggedIn = Boolean(user);
  useEffect(() => {
    if (!loggedIn) return;
    let alive = true;
    getMe()
      .then((me) => {
        if (!alive || !me) return;
        const fresh = { id: me.id, name: me.name, email: me.email, role: me.role, aiConsent: me.aiConsent };
        try {
          localStorage.setItem("user", JSON.stringify(fresh));
        } catch {}
        setUser(fresh);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [loggedIn]);

  useEffect(() => {
    window.addEventListener("auth:expired", logout);
    return () => window.removeEventListener("auth:expired", logout);
  }, [logout]);

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
