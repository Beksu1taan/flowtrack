const pool = require("./pool");

async function columnExists(table, column) {
  const [rows] = await pool.query(
    "SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?",
    [table, column]
  );
  return rows.length > 0;
}

async function indexExists(table, index) {
  const [rows] = await pool.query(
    "SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?",
    [table, index]
  );
  return rows.length > 0;
}

async function foreignKeyExists(table, name) {
  const [rows] = await pool.query(
    "SELECT 1 FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ? AND CONSTRAINT_TYPE = 'FOREIGN KEY'",
    [table, name]
  );
  return rows.length > 0;
}

async function addColumns(table, columns) {
  for (const [col, def] of Object.entries(columns)) {
    if (!(await columnExists(table, col))) {
      await pool.query(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
    }
  }
}

async function addForeignKey(table, name, column) {
  if (await foreignKeyExists(table, name)) return;
  await pool.query(`DELETE FROM ${table} WHERE ${column} IS NULL OR ${column} NOT IN (SELECT id FROM users)`);
  await pool.query(`ALTER TABLE ${table} MODIFY ${column} INT NOT NULL`);
  await pool.query(
    `ALTER TABLE ${table} ADD CONSTRAINT ${name} FOREIGN KEY (${column}) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE`
  );
}

async function initSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      password VARCHAR(255) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      amount DECIMAL(14,2) NOT NULL,
      category VARCHAR(50) NOT NULL,
      type VARCHAR(10) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await pool.query(`ALTER TABLE users MODIFY password VARCHAR(255) NOT NULL`);
  await addColumns("users", {
    created_at: "TIMESTAMP DEFAULT CURRENT_TIMESTAMP",
    consent_at: "TIMESTAMP NULL",
    privacy_version: "VARCHAR(20) NULL",
    ai_consent: "TINYINT(1) NOT NULL DEFAULT 0",
    role: "VARCHAR(10) NOT NULL DEFAULT 'user'",
    blocked_at: "TIMESTAMP NULL",
  });

  await addColumns("transactions", {
    date: "DATE NULL",
    description: "TEXT NULL",
    source: "VARCHAR(20) NOT NULL DEFAULT 'manual'",
    hash: "VARCHAR(64) NULL",
    created_at: "TIMESTAMP DEFAULT CURRENT_TIMESTAMP",
    updated_at: "TIMESTAMP NULL",
  });
  await pool.query(`UPDATE transactions SET date = DATE(created_at) WHERE date IS NULL`);
  await pool.query(`ALTER TABLE transactions MODIFY amount DECIMAL(14,2) NOT NULL`);
  await pool.query(`ALTER TABLE transactions MODIFY description TEXT NULL`);

  if (!(await indexExists("transactions", "uniq_user_hash"))) {
    await pool.query(`ALTER TABLE transactions ADD UNIQUE INDEX uniq_user_hash (user_id, hash)`);
  }
  if (!(await indexExists("transactions", "idx_user_date"))) {
    await pool.query(`ALTER TABLE transactions ADD INDEX idx_user_date (user_id, date)`);
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS goals (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL UNIQUE,
      title VARCHAR(120) NOT NULL,
      target_amount DECIMAL(14,2) NOT NULL,
      start_amount DECIMAL(14,2) NOT NULL DEFAULT 0,
      start_date DATE NOT NULL,
      deadline DATE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS category_rules (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      pattern VARCHAR(120) NOT NULL,
      category VARCHAR(50) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_user_pattern (user_id, pattern)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS merchant_cache (
      merchant_key VARCHAR(120) PRIMARY KEY,
      category VARCHAR(50) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await addForeignKey("transactions", "fk_transactions_user", "user_id");
  await addForeignKey("goals", "fk_goals_user", "user_id");
  await addForeignKey("category_rules", "fk_rules_user", "user_id");
}

async function encryptLegacyRows() {
  const { encrypt, encryptionEnabled, isEncrypted } = require("../lib/privacy");
  if (!encryptionEnabled()) return 0;
  const [rows] = await pool.query(
    "SELECT id, description FROM transactions WHERE description IS NOT NULL AND description <> '' AND description NOT LIKE 'enc:v1:%' LIMIT 5000"
  );
  for (const r of rows) {
    if (!isEncrypted(r.description)) {
      await pool.query("UPDATE transactions SET description = ? WHERE id = ?", [encrypt(r.description), r.id]);
    }
  }
  return rows.length;
}

module.exports = { initSchema, encryptLegacyRows };
