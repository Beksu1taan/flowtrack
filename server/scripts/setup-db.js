require("../config/env");

const mysql = require("mysql2/promise");
const config = require("../config");

async function main() {
  const conn = await mysql.createConnection({ ...config.db, database: undefined });
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${config.db.database}\` CHARACTER SET utf8mb4`);
  await conn.end();

  const { initSchema } = require("../db/schema");
  const pool = require("../db/pool");
  await initSchema();
  await pool.end();
  console.log(`✅ База ${config.db.database} готова`);
}

main().catch((err) => {
  console.error("❌", err.message);
  process.exit(1);
});
