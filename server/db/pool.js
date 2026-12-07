const mysql = require("mysql2/promise");
const config = require("../config");

const pool = mysql.createPool({
  ...config.db,
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true,
  dateStrings: true,
});

module.exports = pool;
