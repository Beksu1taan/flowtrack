const pool = require("../db/pool");

async function get(keys) {
  if (!keys.length) return {};
  const [rows] = await pool.query("SELECT merchant_key, category FROM merchant_cache WHERE merchant_key IN (?)", [keys]);
  return Object.fromEntries(rows.map((r) => [r.merchant_key, r.category]));
}

async function set(map) {
  const values = Object.entries(map).map(([k, c]) => [k.slice(0, 120), c]);
  if (!values.length) return;
  await pool.query(
    "INSERT INTO merchant_cache (merchant_key, category) VALUES ? ON DUPLICATE KEY UPDATE category = VALUES(category)",
    [values]
  );
}

module.exports = { get, set };
