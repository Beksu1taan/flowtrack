const pool = require("../db/pool");

async function stats() {
  const [[users]] = await pool.query(
    `SELECT COUNT(*) AS total,
            SUM(created_at >= NOW() - INTERVAL 7 DAY) AS newWeek,
            SUM(blocked_at IS NOT NULL) AS blocked,
            SUM(ai_consent = 1) AS aiEnabled,
            SUM(role = 'admin') AS admins
     FROM users`
  );
  const [[tx]] = await pool.query(
    `SELECT COUNT(*) AS total,
            SUM(source = 'import') AS imported,
            SUM(created_at >= NOW() - INTERVAL 7 DAY) AS addedWeek
     FROM transactions`
  );
  const [[merchants]] = await pool.query("SELECT COUNT(*) AS total FROM merchant_cache");
  const n = (v) => Number(v) || 0;
  return {
    users: { total: n(users.total), newWeek: n(users.newWeek), blocked: n(users.blocked), aiEnabled: n(users.aiEnabled), admins: n(users.admins) },
    transactions: { total: n(tx.total), imported: n(tx.imported), addedWeek: n(tx.addedWeek) },
    merchants: { total: n(merchants.total) },
  };
}

const SORTS = { created: "u.created_at", name: "u.name", email: "u.email" };

async function listUsers({ search, role, status, sort, order, limit, offset }) {
  const where = [];
  const params = [];
  if (search) {
    where.push("(u.name LIKE ? OR u.email LIKE ?)");
    params.push(`%${search}%`, `%${search}%`);
  }
  if (role) {
    where.push("u.role = ?");
    params.push(role);
  }
  if (status === "blocked") where.push("u.blocked_at IS NOT NULL");
  if (status === "active") where.push("u.blocked_at IS NULL");
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const orderSql = `${SORTS[sort] || SORTS.created} ${order === "asc" ? "ASC" : "DESC"}, u.id DESC`;

  const [rows] = await pool.query(
    `SELECT u.id, u.name, u.email, u.role, u.blocked_at, u.ai_consent, u.created_at,
            (SELECT COUNT(*) FROM transactions t WHERE t.user_id = u.id) AS tx_count
     FROM users u ${whereSql}
     ORDER BY ${orderSql}
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM users u ${whereSql}`, params);
  return { rows, total: Number(total) };
}

async function findUserRow(id) {
  const [rows] = await pool.query(
    `SELECT u.id, u.name, u.email, u.role, u.blocked_at, u.ai_consent, u.created_at,
            (SELECT COUNT(*) FROM transactions t WHERE t.user_id = u.id) AS tx_count
     FROM users u WHERE u.id = ?`,
    [id]
  );
  return rows[0] || null;
}

async function findUser(id) {
  const [rows] = await pool.query("SELECT id, role, blocked_at FROM users WHERE id = ?", [id]);
  return rows[0] || null;
}

async function updateUser(id, { role, blocked }) {
  const sets = [];
  const params = [];
  if (role) {
    sets.push("role = ?");
    params.push(role);
  }
  if (blocked === true) sets.push("blocked_at = COALESCE(blocked_at, NOW())");
  if (blocked === false) sets.push("blocked_at = NULL");
  if (!sets.length) return;
  await pool.query(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`, [...params, id]);
}

async function countAdmins() {
  const [[{ n }]] = await pool.query("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND blocked_at IS NULL");
  return Number(n);
}

async function listMerchants({ search, category, limit, offset }) {
  const where = [];
  const params = [];
  if (search) {
    where.push("merchant_key LIKE ?");
    params.push(`%${search.toLowerCase()}%`);
  }
  if (category) {
    where.push("category = ?");
    params.push(category);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const [rows] = await pool.query(
    `SELECT merchant_key, category, created_at FROM merchant_cache ${whereSql} ORDER BY merchant_key LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM merchant_cache ${whereSql}`, params);
  return { rows, total: Number(total) };
}

async function upsertMerchant(key, category) {
  await pool.query(
    "INSERT INTO merchant_cache (merchant_key, category) VALUES (?, ?) ON DUPLICATE KEY UPDATE category = VALUES(category)",
    [key, category]
  );
}

async function updateMerchant(key, category) {
  const [result] = await pool.query("UPDATE merchant_cache SET category = ? WHERE merchant_key = ?", [category, key]);
  return result.affectedRows > 0;
}

async function removeMerchant(key) {
  const [result] = await pool.query("DELETE FROM merchant_cache WHERE merchant_key = ?", [key]);
  return result.affectedRows > 0;
}

module.exports = { stats, listUsers, findUserRow, findUser, updateUser, countAdmins, listMerchants, upsertMerchant, updateMerchant, removeMerchant };
