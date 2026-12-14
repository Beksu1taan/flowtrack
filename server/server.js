require("./config/env");

const config = require("./config");
const app = require("./app");
const { initSchema, encryptLegacyRows } = require("./db/schema");
const { initEncryption } = require("./lib/privacy");

initEncryption();

async function promoteAdmins() {
  const emails = String(process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const userRepository = require("./repositories/userRepository");
  for (const email of emails) await userRepository.setRoleByEmail(email, "admin");
  return emails.length;
}

initSchema()
  .then(encryptLegacyRows)
  .then(async (encrypted) => {
    const admins = await promoteAdmins();
    console.log("✅ MySQL подключена, схема обновлена");
    if (admins) console.log(`👑 Администраторов из ADMIN_EMAILS: ${admins}`);
    if (encrypted) console.log(`🔒 Зашифровано старых записей: ${encrypted}`);
    app.listen(config.port, () => {
      console.log(`🚀 Сервер запущен на порту ${config.port}`);
      console.log(`📘 Документация API: http://localhost:${config.port}/api/docs`);
    });
  })
  .catch((err) => {
    console.error("❌ Не удалось подключиться к БД:", err.message);
    process.exit(1);
  });
