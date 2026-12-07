const crypto = require("crypto");

const env = process.env;
const isProduction = env.NODE_ENV === "production";
const isTest = env.NODE_ENV === "test";

function resolveJwtSecret() {
  if (env.JWT_SECRET) {
    if (env.JWT_SECRET.length < 16) console.warn("⚠️  JWT_SECRET слишком короткий — используй строку от 32 символов.");
    return env.JWT_SECRET;
  }
  if (isProduction) throw new Error("JWT_SECRET обязателен в продакшене");
  if (!isTest) console.warn("⚠️  JWT_SECRET не задан — используется временный ключ (после перезапуска все выйдут из аккаунта).");
  return crypto.randomBytes(32).toString("hex");
}

module.exports = {
  port: Number(env.PORT) || 5000,
  isProduction,
  isTest,
  jwtSecret: resolveJwtSecret(),
  jwtExpires: env.JWT_EXPIRES || "1d",
  appTz: env.APP_TZ || "Asia/Almaty",
  corsOrigin: env.CORS_ORIGIN ? env.CORS_ORIGIN.split(",").map((s) => s.trim()) : true,
  privacyVersion: "2026-10-27",
  db: {
    host: env.MYSQLHOST || "localhost",
    user: env.MYSQLUSER || "root",
    password: env.MYSQLPASSWORD || "",
    database: env.MYSQLDATABASE || "flowtrack",
    port: Number(env.MYSQLPORT) || 3306,
  },
  upload: {
    maxBytes: 15 * 1024 * 1024,
    maxRows: 5000,
  },
};
