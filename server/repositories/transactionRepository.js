const pool = require("../db/pool");

const FIELDS = "id, amount, category, type, date, description, source";

async function listByUser(userId) {
  const [rows] = await pool.query(
    `SELECT ${FIELDS} FROM transactions WHERE user_id = ? ORDER BY date DESC, id DESC`,
    [userId]
  );
  return rows;
}

async function listForInsights(userId) {
  const [rows] = await pool.query(
    "SELECT amount, category, type, date, description FROM transactions WHERE user_id = ?",
    [userId]
  );
  return rows;
}

async function listForExport(userId) {
  const [rows] = await pool.query(
    "SELECT date, type, amount, category, description, source, created_at FROM transactions WHERE user_id = ? ORDER BY date",
    [userId]
  );
  return rows;
}

async function findOwned(id, userId) {
  const [rows] = await pool.query(`SELECT ${FIELDS} FROM transactions WHERE id = ? AND user_id = ?`, [id, userId]);
  return rows[0] || null;
}

async function create(userId, { amount, category, type, date, description, source = "manual" }) {
  const [result] = await pool.query(
    "INSERT INTO transactions (user_id, amount, category, type, date, description, source) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [userId, amount, category, type, date, description, source]
  );
  return result.insertId;
}

async function update(id, userId, { amount, category, type, date, description }) {
  const [result] = await pool.query(
    "UPDATE transactions SET amount = ?, category = ?, type = ?, date = ?, description = ?, hash = NULL, updated_at = NOW() WHERE id = ? AND user_id = ?",
    [amount, category, type, date, description, id, userId]
  );
  return result.affectedRows > 0;
}

async function setCategory(ids, userId, category) {
  if (!ids.length) return 0;
  const [result] = await pool.query(
    "UPDATE transactions SET category = ?, updated_at = NOW() WHERE user_id = ? AND id IN (?)",
    [category, userId, ids]
  );
  return result.affectedRows;
}

async function listDescriptionsByType(userId, type, excludeId) {
  const [rows] = await pool.query(
    "SELECT id, description FROM transactions WHERE user_id = ? AND type = ? AND id <> ? AND description IS NOT NULL",
    [userId, type, excludeId]
  );
  return rows;
}

async function remove(id, userId) {
  const [result] = await pool.query("DELETE FROM transactions WHERE id = ? AND user_id = ?", [id, userId]);
  return result.affectedRows > 0;
}

async function removeAll(userId) {
  const [result] = await pool.query("DELETE FROM transactions WHERE user_id = ?", [userId]);
  return result.affectedRows;
}

async function existingHashes(userId, hashes) {
  if (!hashes.length) return new Set();
  const [rows] = await pool.query("SELECT hash FROM transactions WHERE user_id = ? AND hash IN (?)", [userId, hashes]);
  return new Set(rows.map((r) => r.hash));
}

async function insertMany(values) {
  if (!values.length) return 0;
  const [result] = await pool.query(
    "INSERT IGNORE INTO transactions (user_id, amount, category, type, date, description, source, hash) VALUES ?",
    [values]
  );
  return result.affectedRows;
}

module.exports = {
  listByUser,
  listForInsights,
  listForExport,
  findOwned,
  create,
  update,
  setCategory,
  listDescriptionsByType,
  remove,
  removeAll,
  existingHashes,
  insertMany,
};
