const pool = require("../db/pool");

async function listByUser(userId) {
  const [rows] = await pool.query(
    "SELECT id, pattern, category FROM category_rules WHERE user_id = ? ORDER BY pattern",
    [userId]
  );
  return rows;
}

async function listForExport(userId) {
  const [rows] = await pool.query("SELECT pattern, category, created_at FROM category_rules WHERE user_id = ?", [userId]);
  return rows;
}

async function upsert(userId, pattern, category) {
  await pool.query(
    "INSERT INTO category_rules (user_id, pattern, category) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE category = VALUES(category)",
    [userId, pattern, category]
  );
}

async function remove(id, userId) {
  const [result] = await pool.query("DELETE FROM category_rules WHERE id = ? AND user_id = ?", [id, userId]);
  return result.affectedRows > 0;
}

module.exports = { listByUser, listForExport, upsert, remove };
