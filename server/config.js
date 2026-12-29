// MySQL 连接配置：本地默认；云端部署时通过环境变量覆盖（Zeabur 等平台自动注入）
// 支持 MYSQL_URL / DATABASE_URL（mysql://user:pass@host:port/db）或 MYSQL_HOST/MYSQL_PORT/MYSQL_USER/MYSQL_PASSWORD/MYSQL_DATABASE
function parseDbUrl() {
  const url = process.env.MYSQL_URL || process.env.DATABASE_URL || "";
  if (!url) return null;
  try {
    const u = new URL(url);
    return {
      host: u.hostname,
      port: Number(u.port || 3306),
      user: decodeURIComponent(u.username || "root"),
      password: decodeURIComponent(u.password || ""),
      database: decodeURIComponent((u.pathname || "/").replace(/^\//, "")) || "elms_db"
    };
  } catch (e) {
    return null;
  }
}
const envDb = parseDbUrl();
// Railway 风格变量（MYSQLHOST / MYSQLPORT / MYSQLUSER / MYSQLPASSWORD / MYSQLDATABASE）
const railwayDb = process.env.MYSQLHOST ? {
  host: process.env.MYSQLHOST,
  port: Number(process.env.MYSQLPORT || 3306),
  user: process.env.MYSQLUSER || "root",
  password: process.env.MYSQLPASSWORD || "",
  database: process.env.MYSQLDATABASE || "railway"
} : null;

module.exports = {
  host: envDb ? envDb.host : railwayDb ? railwayDb.host : (process.env.MYSQL_HOST || "localhost"),
  port: envDb ? envDb.port : railwayDb ? railwayDb.port : Number(process.env.MYSQL_PORT || 3306),
  user: envDb ? envDb.user : railwayDb ? railwayDb.user : (process.env.MYSQL_USER || process.env.MYSQL_USERNAME || "root"),
  password: envDb ? envDb.password : railwayDb ? railwayDb.password : (process.env.MYSQL_PASSWORD || "123456"),
  database: envDb ? envDb.database : railwayDb ? railwayDb.database : (process.env.MYSQL_DATABASE || process.env.MYSQL_DB || "elms_db"),
  charset: "utf8mb4",
  // AI 辅助批改：兼容 OpenAI Chat Completions 协议的服务（DeepSeek / 通义 / Kimi / 本地 Ollama 等）。
  // apiKey 留空 → 后端使用本地规则生成建议分与评语（无需联网，答辩可演示）；
  // 填入 apiKey 后 → 调用真实大模型生成批改建议（baseURL / model 按服务商调整）。
  ai: {
    baseURL: "https://api.deepseek.com/v1",
    apiKey: "",
    model: "deepseek-chat"
  }
};
