const pool = require("../db/pool");

const PUBLIC_FIELDS = "id, name, email, role, blocked_at, ai_consent, consent_at, privacy_version, created_at";

async function findById(id) {
  const [rows] = await pool.query(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ?`, [id]);
  return rows[0] || null;
}

async function findByEmailWithPassword(email) {
  const [rows] = await pool.query("SELECT * FROM users WHERE LOWER(email) = ?", [email]);
  return rows[0] || null;
}

async function findPasswordHash(id) {
  const [rows] = await pool.query("SELECT password FROM users WHERE id = ?", [id]);
  return rows[0] ? rows[0].password : null;
}

async function emailExists(email) {
  const [rows] = await pool.query("SELECT id FROM users WHERE email = ?", [email]);
  return rows.length > 0;
}

async function exists(id) {
  const [rows] = await pool.query("SELECT id FROM users WHERE id = ?", [id]);
  return rows.length > 0;
}

async function findAccess(id) {
  const [rows] = await pool.query("SELECT id, role, blocked_at FROM users WHERE id = ?", [id]);
  return rows[0] || null;
}

async function setRoleByEmail(email, role) {
  const [result] = await pool.query("UPDATE users SET role = ? WHERE LOWER(email) = ?", [role, email.toLowerCase()]);
  return result.affectedRows > 0;
}

async function create({ name, email, passwordHash, privacyVersion, aiConsent }) {
  const [result] = await pool.query(
    "INSERT INTO users (name, email, password, consent_at, privacy_version, ai_consent) VALUES (?, ?, ?, NOW(), ?, ?)",
    [name, email, passwordHash, privacyVersion, aiConsent ? 1 : 0]
  );
  return result.insertId;
}

async function updatePassword(id, passwordHash) {
  await pool.query("UPDATE users SET password = ? WHERE id = ?", [passwordHash, id]);
}

async function setAiConsent(id, value) {
  await pool.query("UPDATE users SET ai_consent = ? WHERE id = ?", [value ? 1 : 0, id]);
}

async function acceptPrivacy(id, version) {
  await pool.query("UPDATE users SET consent_at = NOW(), privacy_version = ? WHERE id = ?", [version, id]);
}

async function remove(id) {
  const [result] = await pool.query("DELETE FROM users WHERE id = ?", [id]);
  return result.affectedRows > 0;
}

module.exports = {
  findAccess,
  setRoleByEmail,
  findById,
  findByEmailWithPassword,
  findPasswordHash,
  emailExists,
  exists,
  create,
  updatePassword,
  setAiConsent,
  acceptPrivacy,
  remove,
};
