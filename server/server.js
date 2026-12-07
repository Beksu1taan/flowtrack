require("./config/env");

const config = require("./config");
const app = require("./app");
const { initSchema, encryptLegacyRows } = require("./db/schema");
const { initEncryption } = require("./lib/privacy");

initEncryption();

initSchema()
  .then(encryptLegacyRows)
  .then((encrypted) => {
    console.log("✅ MySQL подключена, схема обновлена");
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
