const path = require("path");

process.env.NODE_ENV = "test";
process.env.MYSQLDATABASE = process.env.MYSQLDATABASE_TEST || "flowtrack_test";
process.env.REGISTER_LIMIT = "10000";
require("../../config/env");
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-0123456789abcdef";
process.env.DATA_KEY = process.env.DATA_KEY || "ab".repeat(32);

const mysql = require("mysql2/promise");
const request = require("supertest");
const config = require("../../config");

let app;
let pool;

async function setup() {
  const conn = await mysql.createConnection({ ...config.db, database: undefined });
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${config.db.database}\` CHARACTER SET utf8mb4`);
  await conn.end();

  require("../../lib/privacy").initEncryption();
  await require("../../db/schema").initSchema();
  pool = require("../../db/pool");
  app = require("../../app");
  await reset();
}

async function reset() {
  await pool.query("DELETE FROM users");
  await pool.query("DELETE FROM merchant_cache");
}

async function teardown() {
  if (pool) await pool.end();
}

let counter = 0;
async function createUser(overrides = {}) {
  counter += 1;
  const body = {
    name: "Тест",
    email: `user${Date.now()}_${counter}@test.kz`,
    password: "secret123",
    consent: true,
    ...overrides,
  };
  const res = await request(app).post("/api/register").send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { ...res.body, email: body.email, password: body.password, auth: { Authorization: `Bearer ${res.body.token}` } };
}

const api = () => request(app);
const db = () => pool;
const fixture = (name) => path.join(__dirname, "fixtures", name);

module.exports = { setup, teardown, reset, createUser, api, db, fixture };
