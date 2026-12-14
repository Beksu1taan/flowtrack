import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useLang } from "../context/LanguageContext";
import { askAssistant } from "../services/api";
import Icon from "../components/Icon";

const STORE = "assistantChat";

function loadChat() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function Assistant() {
  const { t, lang } = useLang();
  const [messages, setMessages] = useState(loadChat);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const listRef = useRef(null);
  const inputId = useId();

  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(messages.slice(-30)));
    } catch {}
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, busy]);

  const send = async (question) => {
    const q = question.trim();
    if (!q || busy) return;
    const next = [...messages, { role: "user", content: q }];
    setMessages(next);
    setText("");
    setError(null);
    setBusy(true);
    try {
      const res = await askAssistant(next.slice(-20), lang);
      setMessages([...next, { role: "assistant", content: res.reply }]);
    } catch (err) {
      setError({ message: err.message, status: err.status });
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    send(text);
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(text);
    }
  };

  const reset = () => {
    setMessages([]);
    setError(null);
  };

  const suggestions = [t("askSuggest1"), t("askSuggest2"), t("askSuggest3"), t("askSuggest4")];

  return (
    <div className="page assistant-page">
      <div className="page-head">
        <h1>{t("assistant")}</h1>
        {messages.length > 0 && (
          <button type="button" className="ghost" onClick={reset}>{t("newChat")}</button>
        )}
      </div>
      <p className="muted assistant-intro">{t("assistantIntro")}</p>

      <div className="chat" ref={listRef} aria-live="polite">
        {messages.length === 0 && (
          <div className="chat-empty">
            <Icon name="spark" size={28} />
            <p>{t("assistantEmpty")}</p>
            <div className="chat-suggest">
              {suggestions.map((s) => (
                <button key={s} type="button" className="ghost" onClick={() => send(s)} disabled={busy}>{s}</button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`bubble ${m.role}`}>
            {m.role === "assistant" && <span className="bubble-who"><Icon name="spark" size={14} /> FlowTrack AI</span>}
            <p>{m.content}</p>
          </div>
        ))}
        {busy && (
          <div className="bubble assistant pending">
            <span className="bubble-who"><Icon name="spark" size={14} /> FlowTrack AI</span>
            <p>{t("thinking")}</p>
          </div>
        )}
      </div>

      {error && (
        <div className="box alert small-box" role="alert">
          {error.message}
          {error.status === 403 && <> <Link to="/settings">{t("openSettings")}</Link></>}
        </div>
      )}

      <form className="chat-form" onSubmit={onSubmit}>
        <label htmlFor={inputId} className="sr-only">{t("askPlaceholder")}</label>
        <textarea
          id={inputId}
          rows={2}
          maxLength={2000}
          value={text}
          placeholder={t("askPlaceholder")}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <button type="submit" disabled={busy || !text.trim()}>
          <Icon name="arrow" size={16} /> {t("send")}
        </button>
      </form>
      <p className="muted small">{t("assistantNote")}</p>
    </div>
  );
}

export default Assistant;
