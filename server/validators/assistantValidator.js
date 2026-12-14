function chat(body, errors) {
  const list = Array.isArray(body.messages) ? body.messages : [];
  const messages = list
    .slice(-20)
    .map((m) => ({
      role: m && m.role === "assistant" ? "assistant" : "user",
      content: String((m && m.content) || "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").trim().slice(0, 2000),
    }))
    .filter((m) => m.content);

  while (messages.length && messages[0].role !== "user") messages.shift();

  if (!messages.length) errors.messages = "Напиши вопрос";
  else if (messages[messages.length - 1].role !== "user") errors.messages = "Последнее сообщение должно быть от пользователя";

  return { messages, lang: body.lang === "en" ? "en" : "ru" };
}

function deals(body) {
  const lat = Number(body.lat);
  const lon = Number(body.lon);
  const valid = Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0);
  return {
    near: valid ? { lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100 } : null,
    lang: body.lang === "en" ? "en" : "ru",
    refresh: body.refresh === true,
  };
}

module.exports = { chat, deals };
