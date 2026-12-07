const { cleanStr } = require("../utils/helpers");

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function register(body, errors) {
  const name = cleanStr(body.name, 100);
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");

  if (!name) errors.name = "Укажи имя";
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) errors.email = "Неверный email";
  if (password.length < 8 || !/[a-zA-Zа-яА-Я]/.test(password) || !/\d/.test(password)) {
    errors.password = "Пароль: минимум 8 символов, буквы и цифры";
  } else if (Buffer.byteLength(password) > 72) {
    errors.password = "Пароль слишком длинный";
  }
  if (body.consent !== true) errors.consent = "Нужно согласие на обработку персональных данных";

  return { name, email, password, aiConsent: body.aiConsent === true };
}

function login(body, errors) {
  const email = String(body.email || "").trim().toLowerCase().slice(0, 254);
  const password = String(body.password || "").slice(0, 200);
  if (!email) errors.email = "Укажи email";
  if (!password) errors.password = "Укажи пароль";
  return { email, password };
}

function deleteAccount(body, errors) {
  const password = String(body.password || "").slice(0, 200);
  if (!password) errors.password = "Введи пароль для подтверждения";
  return { password };
}

function updateMe(body) {
  return {
    aiConsent: typeof body.aiConsent === "boolean" ? body.aiConsent : undefined,
    consent: body.consent === true,
  };
}

module.exports = { register, login, deleteAccount, updateMe };
