require("../config/env");
const { initSchema } = require("../db/schema");
const pool = require("../db/pool");
const userRepository = require("../repositories/userRepository");

(async () => {
  const email = String(process.argv[2] || "").trim().toLowerCase();
  const role = process.argv[3] === "user" ? "user" : "admin";
  if (!email) {
    console.log("Использование: npm run admin -- email@example.com [user]");
    process.exit(1);
  }
  await initSchema();
  const ok = await userRepository.setRoleByEmail(email, role);
  console.log(ok ? `✅ ${email} теперь ${role}` : `❌ Пользователь ${email} не найден. Сначала зарегистрируйся на сайте`);
  await pool.end();
  process.exit(ok ? 0 : 1);
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
