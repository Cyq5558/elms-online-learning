// 安全工具：密码散列（scrypt + 随机盐）与会话 token 管理
const crypto = require("crypto");

/** 散列密码，返回 `salt:hash` 字符串 */
function hashPassword(pass) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(pass), salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

/** 校验密码；兼容历史明文存储（未含冒号的记录按明文比对） */
function verifyPassword(pass, stored) {
  if (!stored) return false;
  if (!String(stored).includes(":")) return stored === pass;
  const [salt, hash] = String(stored).split(":");
  const check = crypto.scryptSync(String(pass), salt, 64).toString("hex");
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(check, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* ============ 会话 token（内存态；生产可替换为 Redis 会话存储） ============ */
const sessions = new Map(); // token -> account

function createSession(account) {
  const token = crypto.randomBytes(24).toString("hex");
  sessions.set(token, account);
  return token;
}

function getSessionAccount(token) {
  return sessions.get(token) || null;
}

function destroySession(token) {
  if (token) sessions.delete(token);
}

/** Express 中间件：要求已登录，否则返回 401 */
function authRequired(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const account = getSessionAccount(token);
  if (!account) return res.status(401).json({ code: 401, msg: "登录已失效，请重新登录" });
  req.sessionAccount = account;
  next();
}

module.exports = { hashPassword, verifyPassword, createSession, destroySession, authRequired };
