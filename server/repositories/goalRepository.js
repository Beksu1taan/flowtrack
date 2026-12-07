const pool = require("../db/pool");

async function findByUser(userId) {
  const [rows] = await pool.query(
    "SELECT id, title, target_amount, start_amount, DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date, DATE_FORMAT(deadline, '%Y-%m-%d') AS deadline FROM goals WHERE user_id = ?",
    [userId]
  );
  return rows[0] || null;
}

async function upsert(userId, { title, targetAmount, startAmount, startDate, deadline }) {
  await pool.query(
    `INSERT INTO goals (user_id, title, target_amount, start_amount, start_date, deadline) VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE title = VALUES(title), target_amount = VALUES(target_amount),
       start_amount = VALUES(start_amount), start_date = VALUES(start_date), deadline = VALUES(deadline)`,
    [userId, title, targetAmount, startAmount, startDate, deadline]
  );
}

async function remove(userId) {
  const [result] = await pool.query("DELETE FROM goals WHERE user_id = ?", [userId]);
  return result.affectedRows > 0;
}

module.exports = { findByUser, upsert, remove };
