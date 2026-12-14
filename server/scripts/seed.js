require("../config/env");
const bcrypt = require("bcryptjs");
const config = require("../config");
const pool = require("../db/pool");
const { initSchema } = require("../db/schema");
const { initEncryption, encrypt } = require("../lib/privacy");
const { todayStr } = require("../utils/helpers");

const PASSWORD = "Demo12345";
const ACCOUNTS = [
  { name: "Admin FlowTrack", email: "admin@flowtrack.kz", role: "admin", ai: true },
  { name: "Aigerim Demo", email: "user@flowtrack.kz", role: "user", ai: true },
];

const MERCHANTS = {
  "glovo almaty": "food",
  "coffee boom": "food",
  "magnum cash carry": "groceries",
  "small": "groceries",
  "yandex go": "transport",
  "beeline kz": "utilities",
  "technodom": "shopping",
  "europharma": "health",
};

const pad = (n) => String(n).padStart(2, "0");

function monthsBack(today, n) {
  const [y, m] = today.split("-").map(Number);
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    out.push([d.getUTCFullYear(), d.getUTCMonth() + 1]);
  }
  return out;
}

function demoTransactions(today) {
  const rows = [];
  const add = (date, amount, type, category, description) => {
    if (date <= today) rows.push({ date, amount, type, category, description });
  };
  for (const [y, m] of monthsBack(today, 3)) {
    const p = `${y}-${pad(m)}`;
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    add(`${p}-01`, 180000, "expense", "transfers", "Аренда квартиры");
    add(`${p}-05`, 650000, "income", "salary", "ТОО Data Solutions зарплата");
    add(`${p}-10`, 7990, "expense", "utilities", "Beeline KZ");
    add(`${p}-15`, 2500, "income", "cashback", "Кешбэк");
    for (let d = 2; d <= last; d += 3) {
      add(`${p}-${pad(d)}`, 3800 + (d % 5) * 450, "expense", "food", "GLOVO ALMATY");
      if (d + 1 <= last) add(`${p}-${pad(d + 1)}`, 9000 + (d % 4) * 1600, "expense", "groceries", "Magnum Cash&Carry");
    }
    for (const d of [4, 11, 18, 25]) add(`${p}-${pad(d)}`, 1600 + d * 20, "expense", "transport", "Yandex Go");
    for (const d of [7, 21]) add(`${p}-${pad(d)}`, 2200, "expense", "food", "Coffee Boom");
    add(`${p}-20`, 5400, "expense", "health", "Europharma");
  }
  return rows;
}

(async () => {
  initEncryption();
  await initSchema();
  const today = todayStr();
  const hash = await bcrypt.hash(PASSWORD, 10);

  for (const a of ACCOUNTS) {
    await pool.query("DELETE FROM users WHERE email = ?", [a.email]);
    const [res] = await pool.query(
      "INSERT INTO users (name, email, password, role, ai_consent, consent_at, privacy_version) VALUES (?, ?, ?, ?, ?, NOW(), ?)",
      [a.name, a.email, hash, a.role, a.ai ? 1 : 0, config.privacyVersion]
    );
    a.id = res.insertId;
  }

  const user = ACCOUNTS.find((a) => a.role === "user");
  const txs = demoTransactions(today);
  for (const t of txs) {
    await pool.query(
      "INSERT INTO transactions (user_id, amount, category, type, date, description, source) VALUES (?, ?, ?, ?, ?, ?, 'seed')",
      [user.id, t.amount, t.category, t.type, t.date, encrypt(t.description)]
    );
  }

  const [y, m] = today.split("-").map(Number);
  const deadline = new Date(Date.UTC(y, m + 2, 15)).toISOString().slice(0, 10);
  await pool.query(
    "INSERT INTO goals (user_id, title, target_amount, start_amount, start_date, deadline) VALUES (?, ?, ?, ?, ?, ?)",
    [user.id, "MacBook", 650000, 120000, `${today.slice(0, 7)}-01`, deadline]
  );

  const values = Object.entries(MERCHANTS);
  await pool.query("INSERT INTO merchant_cache (merchant_key, category) VALUES ? ON DUPLICATE KEY UPDATE category = VALUES(category)", [values]);

  console.log("✅ Seed done");
  console.log(`   admin@flowtrack.kz / ${PASSWORD}  (admin)`);
  console.log(`   user@flowtrack.kz  / ${PASSWORD}  (user, ${txs.length} transactions, goal MacBook)`);
  await pool.end();
})().catch(async (err) => {
  console.error("❌ Seed failed:", err.message);
  process.exit(1);
});
