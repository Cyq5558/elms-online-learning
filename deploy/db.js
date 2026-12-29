const mysql = require("mysql2");
const cfg = require("./config");

const pool = mysql.createPool({
  host: cfg.host,
  port: cfg.port,
  user: cfg.user,
  password: cfg.password,
  database: cfg.database,
  charset: cfg.charset,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

function q(sql, params) {
  return pool.promise().query(sql, params || []).then(([rows]) => rows);
}

async function insert(sql, params) {
  const [result] = await pool.promise().query(sql, params || []);
  return result.insertId;
}

module.exports = { pool, q, insert };
