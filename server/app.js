const path = require("path");
const fs = require("fs");
const os = require("os");
const { spawn } = require("child_process");
const express = require("express");
const multer = require("multer");
const { q, insert } = require("./db");
const CFG = require("./config");
const { ensureDb } = require("./init-db");
const { hashPassword, verifyPassword, createSession, destroySession, authRequired } = require("./auth");

const app = express();
const PORT = process.env.PORT || 3000;

// 跨域支持：供 uni-app 编译出的 H5 / APP WebView / 小程序开发期跨端访问。
// 未引入 cors 依赖，直接写响应头；OPTIONS 预检直接放行。生产可按域名白名单收窄。
app.use((req, res, next) => {
  const origin = req.headers.origin || "*";
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

app.use(express.json());
// 静态资源目录：部署包内 public 优先（云端），本地回退到项目根 public
const PUBLIC_DIR = fs.existsSync(path.join(__dirname, "public"))
  ? path.join(__dirname, "public")
  : path.join(__dirname, "..", "public");
app.use(express.static(PUBLIC_DIR));

// 根据请求来源拼接文件完整访问地址；相对路径在 APP / 小程序 WebView 下无法直接访问
function absoluteUrl(req, urlPath) {
  if (!urlPath) return "";
  if (/^https?:\/\//.test(urlPath)) return urlPath;
  const proto = req.headers["x-forwarded-proto"] || req.protocol || "http";
  const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost:" + PORT;
  return `${proto}://${host}${urlPath.startsWith("/") ? urlPath : "/" + urlPath}`;
}

// 写接口（非 GET）统一鉴权；公开白名单：登录 / 注册 / 验证码 / 退出
const PUBLIC_API = ["/login", "/auth/register", "/auth/send-code", "/logout", "/external/codes/import"];
app.use("/api", (req, res, next) => {
  if (req.method === "GET") return next();
  if (PUBLIC_API.includes(req.path)) return next();
  authRequired(req, res, next);
});

/* ============ 文件上传配置 ============ */
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(PUBLIC_DIR, "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const VIDEO_MIME = ["video/mp4", "video/webm", "video/quicktime", "video/ogg", "video/x-m4v", "video/x-matroska"];
const VIDEO_EXT = [".mp4", ".webm", ".mov", ".ogg", ".m4v", ".mkv"];
const IMAGE_MIME = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const IMAGE_EXT = [".jpg", ".jpeg", ".png", ".gif", ".webp"];
const DOC_MIME = ["application/pdf", "application/zip", "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "text/plain"];
const DOC_EXT = [".pdf", ".zip", ".doc", ".docx", ".ppt", ".pptx", ".xls", ".xlsx", ".txt"];
// 音频作业形式（mp3 / wav / m4a / aac，与图片文档同 20MB 限额）
const AUDIO_MIME = ["audio/mpeg", "audio/wav", "audio/x-wav", "audio/mp4", "audio/x-m4a", "audio/aac"];
const AUDIO_EXT = [".mp3", ".wav", ".m4a", ".aac"];
const VIDEO_LIMIT = 200 * 1024 * 1024; // 视频 200MB
const FILE_LIMIT = 20 * 1024 * 1024;    // 图片 / 文档 20MB

function makeStorage(extList) {
  return multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = extList.includes(ext) ? ext : extList[0];
      cb(null, "f" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + safeExt);
    }
  });
}

// 视频上传实例（课程课件 / 作业视频）
const upload = multer({
  storage: makeStorage(VIDEO_EXT),
  limits: { fileSize: VIDEO_LIMIT },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (VIDEO_MIME.includes(file.mimetype) && VIDEO_EXT.includes(ext)) cb(null, true);
    else cb(new Error("仅支持 mp4 / webm / mov / ogg / m4v / mkv 视频文件"));
  }
});

// 图片 / 文档 / 音频通用上传实例（作业多样化提交载体）
const uploadFile = multer({
  storage: makeStorage(IMAGE_EXT.concat(DOC_EXT, AUDIO_EXT)),
  limits: { fileSize: FILE_LIMIT },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const okMime = IMAGE_MIME.includes(file.mimetype) || DOC_MIME.includes(file.mimetype) || AUDIO_MIME.includes(file.mimetype);
    const okExt = IMAGE_EXT.includes(ext) || DOC_EXT.includes(ext) || AUDIO_EXT.includes(ext);
    if (okMime && okExt) cb(null, true);
    else cb(new Error("仅支持图片（jpg/png/gif/webp）、文档（pdf/zip/word/ppt/excel/txt）或音频（mp3/wav/m4a/aac）"));
  }
});

// 修复 multer 原始文件名的中文编码（latin1 -> utf8）
function decodeName(name) {
  try { return Buffer.from(name, "latin1").toString("utf8"); } catch (e) { return name; }
}

/* ============ 端（Portal）与角色映射 ============
 * admin      管理员端：系统管理员
 * home       家校端：教师 / 教秘 / 学生 / 家长
 * enterprise 企业端：企业导师 / 企业教秘 / 企业学员
 * guest      游客：免密只读
 */
const PORTAL_ROLES = {
  admin: ["管理员"],
  home: ["教师", "教秘", "学生", "家长"],
  enterprise: ["企业导师", "企业教秘", "企业学员"]
};
const ROLE_PORTAL = {};
for (const [portal, roles] of Object.entries(PORTAL_ROLES)) {
  roles.forEach(r => { ROLE_PORTAL[r] = portal; });
}
// 注册验证码内存存储（接入短信/邮件发送器后可改为 Redis 或数据库持久化）
const codeStore = new Map(); // contact -> { code, time }

// 各端可见的菜单 key（与前端 MENU 的 key 对应，后端仅做记录/参考，前端据此过滤）
const PORTAL_MENUS = {
  admin: ["dashboard", "account", "report-ops", "finance", "security"],
  home: {
    "教师": ["dashboard", "course", "report", "parent", "message", "grading", "score", "cert-issue", "exam-list", "exam-publish", "answer-list", "answer-detail", "class-list", "progress", "live", "products"],
    "教秘": ["dashboard", "course", "report", "parent", "message", "grading", "score", "cert-template", "cert-issue", "exam-list", "exam-publish", "answer-list", "answer-detail", "class-list", "class-new", "progress", "live", "products"],
    "学生": ["dashboard", "message", "report", "answer-submit", "answer-list", "answer-detail", "score", "progress", "class-list", "live", "products"],
    "家长": ["dashboard", "parent", "message", "report", "score"]
  },
  // 企业端与家校端同构：企业导师 = 教师（另加企业存档），企业学员 = 学生
  enterprise: {
    "企业导师": ["dashboard", "course", "report", "parent", "message", "grading", "score", "cert-issue", "exam-list", "exam-publish", "answer-list", "answer-detail", "class-list", "progress", "ent-archive", "live", "products"],
    "企业教秘": ["dashboard", "course", "report", "parent", "message", "grading", "score", "cert-template", "cert-issue", "exam-list", "exam-publish", "answer-list", "answer-detail", "class-list", "class-new", "progress", "live", "products"],
    "企业学员": ["dashboard", "message", "report", "answer-submit", "answer-list", "answer-detail", "score", "progress", "class-list", "live", "products"]
  }
};

function now() {
  const d = new Date(); const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
async function addLog(account, event, level) {
  await insert("INSERT INTO logs(time,account,event,src,level) VALUES(?,?,?,?,?)", [now(), account || "guest", event, "localhost", level || "信息"]);
}
function ok(res, data) { res.json({ code: 0, data }); }
function fail(res, msg, code) { res.status(code || 400).json({ code: code || 400, msg }); }

/* ============ 登录 ============ */
app.post("/api/login", async (req, res) => {
  const { account, pass, portal } = req.body || {};

  // 游客端：免密进入只读访客身份，记录所选浏览端（home / enterprise / admin）
  if (portal === "guest") {
    const gp = ["home", "enterprise"].includes(req.body.guestPortal) ? req.body.guestPortal : "home";
    return ok(res, { account: "guest", name: "游客", role: "游客", dept: "访客", status: "启用", portal: "guest", guestPortal: gp, mismatch: false, warning: "" });
  }

  if (!account || !pass) return fail(res, "请填写账号与密码", 400);
  const rows = await q("SELECT * FROM users WHERE account=?", [account]);
  const u = rows[0];
  if (!u || !verifyPassword(pass, u.pass)) { await addLog(account, "登录失败：账号或密码错误", "告警"); return fail(res, "账号或密码错误", 401); }
  if (u.status !== "启用") return fail(res, "账号已停用，请联系管理员", 403);

  const userPortal = ROLE_PORTAL[u.role] || "home";
  // 端与身份二次校验：选错端不阻断（容错进入真实身份），但给出提醒
  const mismatch = portal ? portal !== userPortal : false;
  const warning = mismatch ? `您选择的端与账号身份不符，已按「${u.role}」身份进入，请注意不要选错端` : "";

  await q("UPDATE users SET last=? WHERE account=?", [now(), account]);
  await addLog(account, `登录后台成功（${u.role}）`, "信息");
  const token = createSession(account);
  delete u.pass;
  ok(res, Object.assign(u, { portal: userPortal, mismatch, warning, token }));
});

// 退出登录：销毁会话
app.post("/api/logout", (req, res) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  destroySession(token);
  ok(res, true);
});

// 发送注册验证码。
// 【预留接入位】sendVerificationCode(contact, code)：在此调用短信 / 邮件服务商 SDK 把验证码下发到 contact；
// 接入后保留本接口的内存存码与校验逻辑，仅替换真实下发通道。
async function sendVerificationCode(contact, code) {
  // TODO: 接入短信 / 邮件服务商 SDK（如阿里云短信、邮件 SMTP 服务），把 code 下发给 contact
  return Promise.resolve(true);
}
app.post("/api/auth/send-code", async (req, res) => {
  const { contact } = req.body || {};
  if (!contact) return fail(res, "请填写手机号 / 邮箱");
  const code = String(Math.floor(100000 + Math.random() * 900000));
  codeStore.set(contact, { code, time: Date.now() });
  await sendVerificationCode(contact, code);
  addLog("guest", "请求注册验证码：" + contact, "信息");
  // debugCode 仅用于本地联调，不展示给前端界面；接入真实短信/邮件下发后移除该字段
  ok(res, { sent: true, debugCode: code });
});

// 企业端注册（企业导师 / 企业学员），用户信息落库 users。
app.post("/api/auth/register", async (req, res) => {
  const b = req.body || {};
  const account = (b.account || "").trim();
  const pass = b.pass || "";
  const name = (b.name || "").trim();
  const role = b.role || "企业学员";
  const contact = (b.contact || "").trim();
  const code = (b.code || "").trim();
  if (!account || !pass || !name) return fail(res, "请填写账号、密码与姓名");
  const ALL_ROLES = ["管理员", "教师", "教秘", "学生", "家长", "企业导师", "企业教秘", "企业学员"];
  if (!ALL_ROLES.includes(role)) return fail(res, "注册角色不合法");

  // 管理员注册必须校验身份识别码（邀请码存 invite_code 表）
  if (role === "管理员") {
    const inviteCode = (b.inviteCode || "").trim();
    if (!inviteCode) return fail(res, "请填写管理员身份识别码");
    const rows = await q("SELECT code FROM invite_code WHERE role=?", ["管理员"]);
    if (!rows.length || rows[0].code !== inviteCode) return fail(res, "身份识别码不正确");
  }

  // 验证码校验：必须命中已发送记录且在有效期内（10 分钟）
  if (!code) return fail(res, "请填写验证码");
  const saved = contact ? codeStore.get(contact) : null;
  if (!saved) return fail(res, "验证码已失效，请重新获取");
  if (saved.code !== code) return fail(res, "验证码不正确");
  if (Date.now() - saved.time > 10 * 60 * 1000) return fail(res, "验证码已过期，请重新获取");

  const dup = await q("SELECT account FROM users WHERE account=?", [account]);
  if (dup.length) return fail(res, "该账号已存在");
  const portalOf = ROLE_PORTAL[role] || "home";
  await insert(
    "INSERT INTO users(account,pass,name,role,dept,status,last) VALUES(?,?,?,?,?,?,?)",
    [account, hashPassword(pass), name, role, portalOf, "启用", now()]
  );
  await addLog(account, `注册成功（${role}）：` + name, "信息");
  ok(res, { account });
});

/* ============ App 版本检查（App 内更新） ============ */
app.get("/api/app/version", (req, res) => {
  let v = { versionName: "1.0.0", versionCode: 100, note: "", apkPath: "/apk/app.apk" };
  try {
    v = Object.assign(v, JSON.parse(fs.readFileSync(path.join(__dirname, "app-version.json"), "utf8")));
  } catch (e) {}
  ok(res, {
    versionName: v.versionName,
    versionCode: Number(v.versionCode) || 100,
    note: v.note || "",
    apkUrl: absoluteUrl(req, v.apkPath || "/apk/app.apk")
  });
});

/* ============ 概览统计 ============ */
app.get("/api/overview", async (req, res) => {
  const [courses] = [await q("SELECT * FROM courses")];
  const [answers] = [await q("SELECT * FROM answers")];
  const [certs] = [await q("SELECT * FROM certs")];
  const pending = answers.filter(a => a.status === "待批改").length;
  const openCourses = courses.filter(c => c.status !== "已结课").length;
  const students = courses.reduce((s, c) => s + c.students, 0);
  ok(res, { openCourses, totalCourses: courses.length, students, pending, certCount: certs.length });
});

/* ============ 视频文件上传 ============ */
app.post("/api/upload/video", upload.single("file"), (req, res) => {
  if (!req.file) return fail(res, "未选择视频文件");
  ok(res, { url: absoluteUrl(req, "/uploads/" + req.file.filename), name: decodeName(req.file.originalname), size: req.file.size, kind: "video" });
});

/* ============ 图片 / 文档 / 音频通用上传 ============ */
app.post("/api/upload/file", uploadFile.single("file"), (req, res) => {
  if (!req.file) return fail(res, "未选择文件");
  const ext = path.extname(req.file.originalname).toLowerCase();
  const kind = IMAGE_EXT.includes(ext) ? "image" : AUDIO_EXT.includes(ext) ? "audio" : "file";
  ok(res, { url: absoluteUrl(req, "/uploads/" + req.file.filename), name: decodeName(req.file.originalname), size: req.file.size, kind });
});

/* ============ 课程 ============ */
app.get("/api/courses", async (req, res) => ok(res, await q("SELECT * FROM courses ORDER BY id")));
app.post("/api/courses", async (req, res) => {
  const b = req.body; if (!b.name) return fail(res, "请填写课程名称");
  const id = "C" + String(Date.now()).slice(-6);
  await insert("INSERT INTO courses(id,name,teacher,students,lessons,status,video_url,video_name) VALUES(?,?,?,?,?,?,?,?)",
    [id, b.name, b.teacher || "待定", +b.students || 0, +b.lessons || 0, b.status || "备课中", b.video_url || "", b.video_name || ""]);
  await addLog("admin", "新建课程 " + b.name);
  ok(res, { id });
});
app.put("/api/courses/:id", async (req, res) => {
  const b = req.body;
  await q("UPDATE courses SET name=?,teacher=?,students=?,lessons=?,status=?,video_url=?,video_name=? WHERE id=?",
    [b.name, b.teacher, +b.students || 0, +b.lessons || 0, b.status, b.video_url || "", b.video_name || "", req.params.id]);
  await addLog("admin", "编辑课程 " + b.name);
  ok(res, true);
});
app.delete("/api/courses/:id", async (req, res) => {
  await q("DELETE FROM courses WHERE id=?", [req.params.id]);
  ok(res, true);
});

/* ============ 作业考试 ============ */
const PAPER_TYPES = ["纯客观题", "客观+主观", "纯主观题"];
app.get("/api/exams", async (req, res) => ok(res, await q("SELECT * FROM exams ORDER BY id")));
app.post("/api/exams", async (req, res) => {
  const b = req.body; if (!b.name) return fail(res, "请填写任务名称");
  const id = "E2026-" + String(Date.now()).slice(-6);
  // 题目构成决定提交后的批改方式：纯客观题自动评分，混合卷只批主观题
  const paper = PAPER_TYPES.includes(b.paper) ? b.paper : "客观+主观";
  await insert("INSERT INTO exams(id,name,type,deadline,submit,total,status,note,file_url,file_name,paper) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
    [id, b.name, b.type || "作业", b.deadline || "", 0, +b.total || 120, "未开始", b.note || "", b.file_url || "", b.file_name || "", paper]);
  await addLog(req.sessionAccount || "teacher", "发布作业考试 " + b.name);
  ok(res, { id, paper });
});
app.delete("/api/exams/:id", async (req, res) => { await q("DELETE FROM exams WHERE id=?", [req.params.id]); ok(res, true); });

/* ============ 答卷 / 成绩 ============ */
app.get("/api/answers", async (req, res) => {
  const answers = await q("SELECT * FROM answers ORDER BY no");
  // 每份答卷附带多附件列表（文字作答在 content 字段）
  for (const a of answers) a.files = await q("SELECT url,name,kind FROM answer_files WHERE answer_no=? ORDER BY id", [a.no]);
  ok(res, answers);
});
// 客观题自动判分（演示规则）：按提交完整性折算 40-60 分。
// 系统未内置在线题库，暂按作答完整度判分；接入题库后改为按标准答案逐题比对。
function autoObjectiveScore(content, files) {
  const textLen = String(content || "").length;
  const n = Array.isArray(files) ? files.length : 0;
  let base = 40;
  if (textLen >= 200) base += 6;
  if (textLen >= 800) base += 4;
  if (n >= 1) base += 6;
  if (n >= 3) base += 4;
  return Math.min(60, base);
}
app.post("/api/answers/submit", async (req, res) => {
  const b = req.body;
  if (!b.student) return fail(res, "请填写学员姓名");
  if (!b.exam) return fail(res, "请选择所属作业 / 考试");
  const content = String(b.content || "").trim().slice(0, 5000);
  const files = Array.isArray(b.files) ? b.files.filter(f => f && f.url).slice(0, 6).map(f => ({
    url: String(f.url).slice(0, 255), name: String(f.name || "附件").slice(0, 128), kind: String(f.kind || "file").slice(0, 16)
  })) : [];
  if (!content && !files.length && !b.video_url) return fail(res, "请填写文字作答或上传附件");
  const no = "A-" + String(Date.now()).slice(-6);
  const first = files[0] || {};
  // 按作业的题目构成分流：纯客观题提交即自动批完，混合卷只把主观题留给教师
  const examRows = await q("SELECT paper FROM exams WHERE name=?", [b.exam]);
  const paper = (examRows[0] && examRows[0].paper) || "客观+主观";
  let objective = 0, status = "待批改", comment = "";
  if (paper === "纯客观题" || paper === "客观+主观") {
    objective = autoObjectiveScore(content, files);
  }
  if (paper === "纯客观题") {
    status = "已批改";
    comment = "系统自动批改（纯客观题）";
  }
  const score = status === "已批改" ? objective : 0;
  await insert("INSERT INTO answers(no,student,exam,time,objective,subjective,score,comment,status,publish,video_url,video_name,content) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
    [no, b.student, b.exam, now(), objective, 0, score, comment, status, 0, b.video_url || first.url || "", b.video_name || first.name || "", content]);
  for (const f of files) await insert("INSERT INTO answer_files(answer_no,url,name,kind) VALUES(?,?,?,?)", [no, f.url, f.name, f.kind]);
  await addLog(b.student, "提交作业：" + b.exam + (files.length ? `（附件 ${files.length} 个）` : "（纯文字作答）") + (status === "已批改" ? "｜纯客观题已自动评分" : ""));
  ok(res, { no, paper, auto: status === "已批改", objective, status });
});
app.put("/api/answers/:no", async (req, res) => {
  const b = req.body;
  const obj = Math.max(0, +b.objective || 0), sub = Math.max(0, +b.subjective || 0);
  await q("UPDATE answers SET objective=?,subjective=?,score=?,comment=?,status='已批改',publish=0 WHERE no=?",
    [obj, sub, obj + sub, b.comment || "", req.params.no]);
  await addLog("admin", "批改答卷 " + req.params.no);
  ok(res, true);
});
app.put("/api/answers/:no/publish", async (req, res) => {
  const rows = await q("SELECT publish FROM answers WHERE no=?", [req.params.no]);
  await q("UPDATE answers SET publish=? WHERE no=?", [rows[0].publish ? 0 : 1, req.params.no]);
  ok(res, true);
});

/* ============ 学习报告 / 进度 ============ */
app.get("/api/reports", async (req, res) => ok(res, await q("SELECT * FROM reports ORDER BY id")));

/* ============ 财务报表 ============ */
app.get("/api/finance", async (req, res) => ok(res, await q("SELECT * FROM finance ORDER BY date DESC, id DESC")));
app.get("/api/finance/summary", async (req, res) => {
  const rows = await q("SELECT type, amount FROM finance");
  let income = 0, expense = 0;
  rows.forEach(r => { const a = Number(r.amount) || 0; if (r.type === "收入") income += a; else expense += a; });
  const r2 = v => Math.round(v * 100) / 100;
  ok(res, { income: r2(income), expense: r2(expense), balance: r2(income - expense), count: rows.length });
});

/* ============ 培训班 ============ */
app.get("/api/classes", async (req, res) => ok(res, await q("SELECT * FROM classes ORDER BY id")));
app.post("/api/classes", async (req, res) => {
  const b = req.body; if (!b.name) return fail(res, "请填写培训班名称");
  const id = "TR-" + String(Date.now()).slice(-6);
  await insert("INSERT INTO classes(id,name,teacher,students,plan,progress,status) VALUES(?,?,?,?,?,?,?)",
    [id, b.name, b.teacher, +b.students || 0, (b.weeks || 10) + " 周", 0, "报名中"]);
  await addLog("admin", "新建培训班 " + b.name);
  ok(res, { id });
});
/* 班级成员：教师可直接把学生拉进班级（无需购买课程，便于线下/其他渠道招生） */
app.get("/api/class-members", async (req, res) => {
  const student = String(req.query.student || "").trim();
  const cls = String(req.query.class || "").trim();
  if (student) return ok(res, await q("SELECT * FROM class_members WHERE student=? ORDER BY id DESC", [student]));
  if (cls) return ok(res, await q("SELECT * FROM class_members WHERE class_name=? ORDER BY id DESC", [cls]));
  ok(res, await q("SELECT * FROM class_members ORDER BY id DESC"));
});
app.post("/api/class-members", async (req, res) => {
  const b = req.body || {};
  const className = String(b.class_name || "").trim().slice(0, 128);
  const student = String(b.student || "").trim().slice(0, 64);
  if (!className || !student) return fail(res, "请选择班级与学生");
  const dup = await q("SELECT id FROM class_members WHERE class_name=? AND student=?", [className, student]);
  if (dup.length) return fail(res, "该学生已在该班级");
  // 记录拉人者：优先用登录会话账号对应的姓名（防止前端伪造），同时保留操作账号
  const account = String(req.sessionAccount || "");
  let teacherName = String(b.teacher || "教师").slice(0, 64);
  if (account) {
    const rows = await q("SELECT name FROM users WHERE account=?", [account]);
    if (rows.length && rows[0].name) teacherName = String(rows[0].name).slice(0, 64);
  }
  await insert("INSERT INTO class_members(class_name,student,teacher,teacher_account,created) VALUES(?,?,?,?,?)",
    [className, student, teacherName, account.slice(0, 64), now()]);
  await addLog(account || "teacher", `拉学生进班：${student} → ${className}（操作人：${teacherName}）`);
  ok(res, true);
});
app.delete("/api/class-members/:id", async (req, res) => {
  await q("DELETE FROM class_members WHERE id=?", [req.params.id]);
  ok(res, true);
});

/* ============ 消息推送 ============ */
app.get("/api/messages", async (req, res) => ok(res, await q("SELECT * FROM messages ORDER BY id DESC")));
app.post("/api/messages", async (req, res) => {
  const b = req.body; if (!b.title) return fail(res, "请填写标题");
  const id = await insert("INSERT INTO messages(title,target,body,time,status) VALUES(?,?,?,?,?)",
    [b.title, b.target || "全体学生", b.body || "（无正文）", now(), "已送达"]);
  await addLog("admin", "推送消息：" + b.title);
  ok(res, { id });
});
app.delete("/api/messages/:id", async (req, res) => { await q("DELETE FROM messages WHERE id=?", [req.params.id]); ok(res, true); });

/* ============ 家校沟通 ============ */
app.get("/api/chats", async (req, res) => {
  const chats = await q("SELECT * FROM chats ORDER BY id");
  for (const c of chats) c.msgs = await q("SELECT `from`,text,time FROM chat_messages WHERE chat_id=? ORDER BY id", [c.id]);
  ok(res, chats);
});
// 新建群聊：教师 / 教秘拉学生、家长入群（演示级：成员存姓名，逗号分隔）
app.post("/api/chats", async (req, res) => {
  const b = req.body || {};
  const name = (b.name || "").trim();
  const members = Array.isArray(b.members) ? [...new Set(b.members.map(m => String(m).trim()).filter(Boolean))].slice(0, 50) : [];
  if (!name) return fail(res, "请填写群聊名称");
  if (!members.length) return fail(res, "请至少选择 1 名成员");
  const id = await insert("INSERT INTO chats(name,bind,last,unread,kind,members) VALUES(?,?,?,?,?,?)",
    [name, "群成员 " + members.length + " 人", "群聊已创建", 0, "群聊", members.join(",")]);
  await addLog(req.sessionAccount || "teacher", "创建群聊 " + name);
  ok(res, { id });
});
// 邀请成员加入已有群聊：合并成员（姓名去重，最多 50 人）
app.put("/api/chats/:id/members", async (req, res) => {
  const b = req.body || {};
  const add = Array.isArray(b.members) ? [...new Set(b.members.map(m => String(m).trim()).filter(Boolean))] : [];
  if (!add.length) return fail(res, "请选择成员");
  const rows = await q("SELECT members FROM chats WHERE id=?", [req.params.id]);
  if (!rows.length) return fail(res, "群聊不存在");
  const cur = String(rows[0].members || "").split(",").map(s => s.trim()).filter(Boolean);
  const merged = [...new Set([...cur, ...add])].slice(0, 50);
  await q("UPDATE chats SET members=?, bind=? WHERE id=?", [merged.join(","), "群成员 " + merged.length + " 人", req.params.id]);
  await addLog(req.sessionAccount || "teacher", "邀请成员加入群聊 #" + req.params.id);
  ok(res, { members: merged });
});
app.post("/api/chats/:id/messages", async (req, res) => {
  const b = req.body; if (!b.text) return fail(res, "请输入内容");
  // 群聊消息带发送者姓名（前端传 from），单聊沿用“我”表示当前用户
  const fromName = String(b.from || "").trim().slice(0, 16) || "我";
  await insert("INSERT INTO chat_messages(chat_id,`from`,text,time) VALUES(?,?,?,?)", [req.params.id, fromName, b.text, now().slice(11)]);
  await q("UPDATE chats SET last=?,unread=0 WHERE id=?", [b.text, req.params.id]);
  ok(res, true);
});

/* ============ 账号权限 ============ */
app.get("/api/users", async (req, res) => { const rows = await q("SELECT account,name,role,dept,status,last FROM users ORDER BY account"); ok(res, rows); });
app.post("/api/users", async (req, res) => {
  const b = req.body; if (!b.name) return fail(res, "请填写姓名");
  const account = b.account || ("stu" + Date.now().toString().slice(-4));
  await insert("INSERT INTO users(account,pass,name,role,dept,status,last) VALUES(?,?,?,?,?,?,?)",
    [account, hashPassword("123456"), b.name, b.role || "学生", b.dept || "", "启用", now()]);
  await addLog("admin", "新建账号 " + b.name);
  ok(res, { account });
});
app.put("/api/users/:account", async (req, res) => {
  const b = req.body;
  await q("UPDATE users SET name=?,role=?,dept=? WHERE account=?", [b.name, b.role, b.dept || "", req.params.account]);
  ok(res, true);
});
app.put("/api/users/:account/toggle", async (req, res) => {
  const rows = await q("SELECT status FROM users WHERE account=?", [req.params.account]);
  await q("UPDATE users SET status=? WHERE account=?", [rows[0].status === "启用" ? "停用" : "启用", req.params.account]);
  ok(res, true);
});
app.put("/api/users/:account/reset-pass", async (req, res) => { await q("UPDATE users SET pass=? WHERE account=?", [hashPassword("123456"), req.params.account]); ok(res, true); });

/* ============ 证书模板 ============ */
app.get("/api/cert-tpl", async (req, res) => ok(res, await q("SELECT * FROM cert_tpl ORDER BY id")));
app.post("/api/cert-tpl", async (req, res) => {
  const b = req.body; if (!b.name) return fail(res, "请填写模板名称");
  const id = "T" + String(Date.now()).slice(-6);
  await insert("INSERT INTO cert_tpl(id,name,color,def) VALUES(?,?,?,0)", [id, b.name, b.color || "#1f6f8b"]);
  ok(res, { id });
});
app.put("/api/cert-tpl/:id", async (req, res) => { const b = req.body; await q("UPDATE cert_tpl SET name=?,color=? WHERE id=?", [b.name, b.color, req.params.id]); ok(res, true); });
app.put("/api/cert-tpl/:id/default", async (req, res) => { await q("UPDATE cert_tpl SET def=0"); await q("UPDATE cert_tpl SET def=1 WHERE id=?", [req.params.id]); ok(res, true); });
app.delete("/api/cert-tpl/:id", async (req, res) => { await q("DELETE FROM cert_tpl WHERE id=?", [req.params.id]); ok(res, true); });

/* ============ 颁发证书 ============ */
app.get("/api/certs", async (req, res) => ok(res, await q("SELECT * FROM certs ORDER BY no")));
app.post("/api/certs", async (req, res) => {
  const b = req.body; if (!b.student) return fail(res, "缺少学员");
  const dup = await q("SELECT no FROM certs WHERE student=?", [b.student]);
  if (dup.length) return fail(res, "该学员已颁发证书");
  const no = "CERT-" + String(Date.now()).slice(-6);
  await insert("INSERT INTO certs(no,student,type,time) VALUES(?,?,?,?)", [no, b.student, b.type || "结业证书·经典版", now()]);
  await addLog("admin", "颁发证书 " + b.student);
  ok(res, { no });
});

/* ============ 日志 / 安全 ============ */
app.get("/api/logs", async (req, res) => ok(res, await q("SELECT * FROM logs ORDER BY id DESC")));
app.post("/api/logs", async (req, res) => { const b = req.body; await addLog(b.account, b.event, b.level); ok(res, true); });

/* ============ AI 辅助批改 ============ */
// 兼容 OpenAI Chat Completions 协议的模型服务；config.ai.apiKey 为空时用本地规则生成建议（演示模式，零依赖可离线）
const AI_CFG = CFG.ai || {};
function clampScore(v, min, max, def) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : def;
}
app.post("/api/ai/grade", async (req, res) => {
  const b = req.body || {};
  const rows = b.no ? await q("SELECT * FROM answers WHERE no=?", [b.no]) : [];
  const a = rows[0] || { no: b.no || "", student: b.student || "学员", exam: b.exam || "作业", objective: +b.objective || 0 };
  const obj = clampScore(a.objective, 0, 60, 0);
  let result = null;

  // ① 配置了 apiKey → 调用真实大模型
  if (AI_CFG.apiKey) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      const resp = await fetch(String(AI_CFG.baseURL || "https://api.deepseek.com/v1").replace(/\/+$/, "") + "/chat/completions", {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + AI_CFG.apiKey },
        body: JSON.stringify({
          model: AI_CFG.model || "deepseek-chat",
          temperature: 0.4,
          messages: [
            { role: "system", content: "你是课程助教，负责给学员作业写批改建议。只输出一个 JSON 对象，不要输出其他文字，格式：{\"subjective\": 整数0-40, \"comment\": \"60字以内的中文评语\"}" },
            { role: "user", content: `任务：${a.exam}\n学员：${a.student}\n客观题得分：${obj}/60（满分60）\n学员文字作答（节选）：${String(a.content || "").slice(0, 500) || "（未填写文字作答）"}\n请结合作答内容，给出主观题建议得分（满分40）与一句鼓励性、可执行的评语。` }
          ]
        })
      });
      clearTimeout(timer);
      const j = await resp.json();
      const txt = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
      const m = txt.match(/\{[\s\S]*\}/);
      if (m) {
        const p = JSON.parse(m[0]);
        result = { objective: obj, subjective: clampScore(p.subjective, 0, 40, 20), comment: String(p.comment || "").slice(0, 200), mode: "ai" };
      }
    } catch (e) {
      // 网络 / 解析失败 → 降级到本地规则
    }
  }

  // ② 未配置或调用失败 → 本地规则建议（按客观分比例推主观分 + 分档评语）
  if (!result) {
    const ratio = obj > 0 ? obj / 60 : 0.75;
    const subjective = Math.round(ratio * 40);
    const total = obj + subjective;
    const tier = total >= 90 ? "完成质量优秀，思路清晰、要点完整，继续保持。"
      : total >= 80 ? "整体完成良好，个别细节可再打磨，建议对照评分要点自查。"
      : total >= 60 ? "基本达到要求，重点知识点掌握还需加强，建议复习相关章节后重做错题。"
      : "完成度偏低，建议回顾课程核心内容，按评分要点逐条补齐后重新提交。";
    result = { objective: obj, subjective, comment: `${tier}（客观题 ${obj}/60，主观题建议 ${subjective}/40）`, mode: "demo" };
  }

  await addLog(req.sessionAccount || "teacher", `AI 辅助批改答卷 ${a.no || ""}（${result.mode === "ai" ? "大模型" : "演示规则"}）`, "信息");
  ok(res, result);
});

/* ============ 预留接入位（接入外部服务后启用） ============ */
// WebRTC 实时音视频信令接入位：生产环境在此转发 SDP/ICE 信令给对端与媒体服务（STUN/TURN）。
/* ============ 直播课堂 ============ */
// 演示级直播：教师开播后定时上传画面帧（PC 摄像头截帧 / 小程序拍照），学生轮询拉取最新帧；
// 结束后可保存回放（帧序列 + 观看名单）到 live_replay 表，学生可点播并记录观看人。
let liveState = null;
let lastLive = null;
function liveInfo() {
  if (!liveState) return null;
  return {
    id: liveState.id, title: liveState.title, teacher: liveState.teacher,
    startAt: liveState.startAt, viewers: liveState.viewerNames.length,
    viewerNames: liveState.viewerNames,
    frame: liveState.frame, frameAt: liveState.frameAt, frames: liveState.frames.length
  };
}
app.get("/api/live", (req, res) => ok(res, liveInfo()));
app.post("/api/live/start", async (req, res) => {
  const b = req.body || {};
  liveState = {
    id: "L-" + String(Date.now()).slice(-6),
    title: String(b.title || "直播课堂").trim().slice(0, 60) || "直播课堂",
    teacher: String(b.teacher || "教师").trim().slice(0, 32),
    startAt: now(), startMs: Date.now(), viewerNames: [], frames: [], frame: "", frameAt: ""
  };
  await addLog(req.sessionAccount || "teacher", "开启直播：" + liveState.title);
  ok(res, liveInfo());
});
// 回放视频合成：用 ffmpeg 把帧图片序列压成 MP4，供播放器（<video>）使用
function findFfmpeg() {
  const cands = [
    process.env.FFMPEG_PATH,
    path.join(process.env.LOCALAPPDATA || "", "Microsoft", "WinGet", "Links", "ffmpeg.exe"),
    "C:\\ffmpeg\\bin\\ffmpeg.exe",
    "C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe",
    path.join(__dirname, "tools", "ffmpeg.exe")
  ].filter(Boolean);
  for (const c of cands) { try { if (fs.existsSync(c)) return c; } catch (e) {} }
  try {
    const base = path.join(process.env.LOCALAPPDATA || "", "Microsoft", "WinGet", "Packages");
    if (fs.existsSync(base)) {
      for (const d of fs.readdirSync(base)) {
        if (!/Gyan\.FFmpeg/i.test(d)) continue;
        const sub = path.join(base, d);
        for (const v of fs.readdirSync(sub)) {
          const exe = path.join(sub, v, "bin", "ffmpeg.exe");
          if (fs.existsSync(exe)) return exe;
        }
      }
    }
  } catch (e) {}
  return "ffmpeg";
}
function framePathFromUrl(u) {
  const s = String(u || "");
  const idx = s.indexOf("/uploads/");
  if (idx < 0) return "";
  return path.join(UPLOAD_DIR, s.slice(idx + "/uploads/".length).split("?")[0]);
}
async function composeReplayVideo(replayId, frames) {
  const ff = findFfmpeg();
  try {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "elms-replay-"));
    let n = 0;
    let ext = ".jpg";
    for (const f of frames) {
      const p = framePathFromUrl(f);
      if (!p || !fs.existsSync(p)) continue;
      if (!n) ext = path.extname(p).toLowerCase() || ".jpg";
      n++;
      fs.copyFileSync(p, path.join(tmp, "seq_" + String(n).padStart(4, "0") + ext));
    }
    if (!n) { fs.rmSync(tmp, { recursive: true, force: true }); return ""; }
    const out = path.join(tmp, "out.mp4");
    const args = ["-y", "-framerate", "0.5", "-i", path.join(tmp, "seq_%04d" + ext), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out];
    await new Promise((resolve, reject) => {
      const p = spawn(ff, args, { windowsHide: true });
      let err = "";
      p.stderr.on("data", (d) => { err += d.toString(); });
      p.on("error", reject);
      p.on("close", (code) => (code === 0 ? resolve() : reject(new Error("ffmpeg 退出码 " + code + " " + err.slice(-300)))));
    });
    const dir = path.join(UPLOAD_DIR, "replays");
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(out, path.join(dir, replayId + ".mp4"));
    fs.rmSync(tmp, { recursive: true, force: true });
    return "/uploads/replays/" + replayId + ".mp4";
  } catch (e) {
    console.warn("回放视频合成失败（将使用帧播放兜底）:", e.message);
    return "";
  }
}
// 从直播状态生成回放记录（返回回放 id；无画面帧则不保存）
async function saveReplayFrom(src, account) {
  const frames = (src.frames || []).filter(Boolean);
  if (!frames.length) return "";
  const id = "R-" + String(Date.now()).slice(-6);
  const mins = src.startMs ? Math.max(1, Math.round((Date.now() - src.startMs) / 60000)) : 1;
  await insert("INSERT INTO live_replay(id,title,teacher,time,duration,cover,frames,viewers,viewer_names) VALUES(?,?,?,?,?,?,?,?,?)",
    [id, String(src.title || "直播回放").slice(0, 60), src.teacher || "教师", src.startAt || now(), mins + " 分钟", frames[frames.length - 1], JSON.stringify(frames), (src.viewerNames || []).length, (src.viewerNames || []).join(",")]);
  await addLog(account || "teacher", "保存直播回放：" + (src.title || "直播回放"));
  // 异步合成 MP4（ffmpeg 可用时），完成后回填 video_url；失败则前端用帧播放兜底
  composeReplayVideo(id, frames).then(async (url) => {
    if (!url) return;
    try { await q("UPDATE live_replay SET video_url=? WHERE id=?", [url, id]); } catch (e) {}
  });
  return id;
}
app.post("/api/live/stop", async (req, res) => {
  let replayId = "";
  if (liveState) {
    lastLive = {
      title: liveState.title, teacher: liveState.teacher, startAt: liveState.startAt,
      startMs: liveState.startMs, frames: liveState.frames.slice(), viewerNames: liveState.viewerNames.slice()
    };
    // 直播结束自动保存回放（有画面帧时）
    try { replayId = await saveReplayFrom(liveState, req.sessionAccount); } catch (e) { console.warn("自动保存回放失败:", e.message); }
    await addLog(req.sessionAccount || "teacher", "结束直播：" + liveState.title);
    liveState = null;
  }
  ok(res, { replayId });
});
app.post("/api/live/frame", (req, res) => {
  if (!liveState) return fail(res, "当前没有直播");
  const b = req.body || {};
  if (!b.url) return fail(res, "缺少画面地址");
  liveState.frame = String(b.url).slice(0, 255);
  liveState.frameAt = now();
  if (liveState.frames.length < 900) liveState.frames.push(liveState.frame);
  ok(res, true);
});
app.post("/api/live/join", (req, res) => {
  if (!liveState) return ok(res, liveInfo());
  const name = String((req.body && req.body.name) || "").trim().slice(0, 32);
  if (name && !liveState.viewerNames.includes(name)) liveState.viewerNames.push(name);
  ok(res, liveInfo());
});
app.post("/api/live/leave", (req, res) => ok(res, true));
// 保存回放（手动，直播中保存当前进度或结束后补存）：把帧序列与观看名单写入数据库
app.post("/api/live/save-replay", async (req, res) => {
  const src = liveState || lastLive;
  if (!src) return fail(res, "暂无可保存的直播");
  const frames = (src.frames || []).filter(Boolean);
  if (!frames.length) return fail(res, "尚未采集到直播画面");
  const b = req.body || {};
  const title = String(b.title || src.title || "直播回放").trim().slice(0, 60);
  const id = await saveReplayFrom(Object.assign({}, src, { title }), req.sessionAccount);
  ok(res, { id });
});
app.get("/api/live/replays", async (req, res) => ok(res, await q("SELECT id,title,teacher,time,duration,cover,viewers,viewer_names FROM live_replay ORDER BY id DESC")));
app.get("/api/live/replays/:id", async (req, res) => {
  const rows = await q("SELECT * FROM live_replay WHERE id=?", [req.params.id]);
  if (!rows.length) return fail(res, "回放不存在", 404);
  const r = rows[0];
  let frames = [];
  try { frames = JSON.parse(r.frames || "[]"); } catch (e) {}
  ok(res, Object.assign({}, r, { frames }));
});
app.post("/api/live/replays/:id/view", async (req, res) => {
  const rows = await q("SELECT viewer_names FROM live_replay WHERE id=?", [req.params.id]);
  if (!rows.length) return fail(res, "回放不存在", 404);
  const name = String((req.body && req.body.name) || "").trim().slice(0, 32);
  if (!name) return ok(res, true);
  const cur = String(rows[0].viewer_names || "").split(",").map(s => s.trim()).filter(Boolean);
  if (!cur.includes(name)) cur.push(name);
  await q("UPDATE live_replay SET viewers=?, viewer_names=? WHERE id=?", [cur.length, cur.join(","), req.params.id]);
  ok(res, { viewers: cur.length });
});
/* ============ 课程商品（购买观看） ============ */
// 教师上架直播课 / 录播课（按班次或类型归类），学生购买后可观看
app.get("/api/products/bought", async (req, res) => {
  const name = String(req.query.name || "").trim();
  if (!name) return ok(res, []);
  ok(res, await q("SELECT p.*, o.time AS bought_time FROM products p JOIN product_orders o ON p.id=o.product_id WHERE o.student=? ORDER BY o.id DESC", [name]));
});
app.get("/api/products", async (req, res) => {
  ok(res, await q("SELECT p.*, (SELECT COUNT(*) FROM product_orders o WHERE o.product_id=p.id) AS buyers FROM products p ORDER BY p.created DESC, p.id DESC"));
});
app.post("/api/products", async (req, res) => {
  const b = req.body || {};
  if (!b.title) return fail(res, "请填写商品名称");
  const id = "P-" + String(Date.now()).slice(-6);
  await insert("INSERT INTO products(id,title,form,group_type,price,status,start_time,video_url,video_name,replay_id,teacher,created,cover,duration,date_from,date_to,weekdays,time_from,time_to) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    [id, String(b.title).trim().slice(0, 128), b.form === "录播课" ? "录播课" : "直播课", String(b.group_type || "").trim().slice(0, 64), +b.price || 0, String(b.status || "未开始").slice(0, 16), String(b.start_time || "").slice(0, 32), String(b.video_url || "").slice(0, 255), String(b.video_name || "").slice(0, 128), String(b.replay_id || "").slice(0, 32), String(b.teacher || "教师").slice(0, 64), now(), String(b.cover || "").slice(0, 255), String(b.duration || "").slice(0, 16), String(b.date_from || "").slice(0, 16), String(b.date_to || "").slice(0, 16), String(b.weekdays || "").slice(0, 16), String(b.time_from || "").slice(0, 8), String(b.time_to || "").slice(0, 8)]);
  await addLog(req.sessionAccount || "teacher", "上架课程商品：" + b.title);
  ok(res, { id });
});
// 编辑课程商品（含调课）：时间变化时自动发公告通知学生
app.put("/api/products/:id", async (req, res) => {
  const b = req.body || {};
  const rows = await q("SELECT * FROM products WHERE id=?", [req.params.id]);
  if (!rows.length) return fail(res, "商品不存在", 404);
  const p = rows[0];
  const pick = (k) => (b[k] !== undefined ? String(b[k]).slice(0, 64) : (p[k] || ""));
  const date_from = b.date_from !== undefined ? String(b.date_from).slice(0, 16) : (p.date_from || "");
  const date_to = b.date_to !== undefined ? String(b.date_to).slice(0, 16) : (p.date_to || "");
  const weekdays = b.weekdays !== undefined ? String(b.weekdays).slice(0, 16) : (p.weekdays || "");
  const time_from = b.time_from !== undefined ? String(b.time_from).slice(0, 8) : (p.time_from || "");
  const time_to = b.time_to !== undefined ? String(b.time_to).slice(0, 8) : (p.time_to || "");
  await q("UPDATE products SET date_from=?,date_to=?,weekdays=?,time_from=?,time_to=? WHERE id=?",
    [date_from, date_to, weekdays, time_from, time_to, req.params.id]);
  const changed = date_from !== (p.date_from || "") || date_to !== (p.date_to || "") || weekdays !== (p.weekdays || "") || time_from !== (p.time_from || "") || time_to !== (p.time_to || "");
  if (changed) {
    const when = `上课安排：${date_from || "待定"} 至 ${date_to || "待定"}，${weekdays || "每周"}，每天 ${time_from || "待定"}-${time_to || "待定"}`;
    await insert("INSERT INTO messages(title,target,body,time,status) VALUES(?,?,?,?,?)",
      [`课程调整通知：${p.title}`, p.group_type || "全体学生", `《${p.title}》${when}。请留意上课安排，如有疑问请联系任课教师。`, now(), "已送达"]);
    await addLog(req.sessionAccount || "teacher", "课程调课：" + p.title);
  }
  ok(res, { changed });
});
// 组织成员：组织（培训班/课程班次）下的成员（班级成员 + 已报名学生）；不传组织则返回全部学员
app.get("/api/org-members", async (req, res) => {
  const org = String(req.query.org || "").trim();
  const map = new Map();
  const add = (name, source) => { if (name && !map.has(name)) map.set(name, { name: String(name), source: String(source || "") }); };
  if (!org || org === "全体学生") {
    const users = await q("SELECT name, role FROM users WHERE role IN ('学生','企业学员') AND (status IS NULL OR status<>'停用')");
    users.forEach((u) => add(u.name, u.role));
  } else {
    const cm = await q("SELECT student FROM class_members WHERE class_name=?", [org]);
    cm.forEach((m) => add(m.student, "班级成员"));
    const prods = await q("SELECT id FROM products WHERE group_type=?", [org]);
    if (prods.length) {
      const ids = prods.map((p) => p.id);
      const ph = ids.map(() => "?").join(",");
      const orders = await q(`SELECT DISTINCT student FROM product_orders WHERE product_id IN (${ph})`, ids);
      orders.forEach((o) => add(o.student, "已报名"));
    }
  }
  ok(res, [...map.values()]);
});
app.get("/api/products/:id", async (req, res) => {
  const rows = await q("SELECT p.*, (SELECT COUNT(*) FROM product_orders o WHERE o.product_id=p.id) AS buyers FROM products p WHERE p.id=?", [req.params.id]);
  if (!rows.length) return fail(res, "商品不存在", 404);
  ok(res, rows[0]);
});
app.delete("/api/products/:id", async (req, res) => {
  await q("DELETE FROM products WHERE id=?", [req.params.id]);
  await q("DELETE FROM product_orders WHERE product_id=?", [req.params.id]);
  ok(res, true);
});
app.post("/api/products/:id/buy", async (req, res) => {
  const b = req.body || {};
  const name = String(b.student || "").trim().slice(0, 64);
  if (!name) return fail(res, "请先登录");
  const rows = await q("SELECT * FROM products WHERE id=?", [req.params.id]);
  if (!rows.length) return fail(res, "商品不存在", 404);
  const dup = await q("SELECT id FROM product_orders WHERE product_id=? AND student=?", [req.params.id, name]);
  if (dup.length) return fail(res, "已购买过该课程");
  await insert("INSERT INTO product_orders(product_id,student,time,price) VALUES(?,?,?,?)", [req.params.id, name, now(), rows[0].price]);
  await addLog(name, "购买课程：" + rows[0].title);
  ok(res, { ok: true });
});
app.get("/api/products/:id/buyers", async (req, res) => {
  ok(res, await q("SELECT student,time,price FROM product_orders WHERE product_id=? ORDER BY id", [req.params.id]));
});
// WebRTC 信令中继（演示级内存队列）：教师 offer → 学生 answer，双方交换 ICE
let rtcStore = { offer: null, answer: null, tCandidates: [], sCandidates: [] };
/* ============ 兑换码（购买 / 外部平台对接） ============ */
function genCouponCode(prefix) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 10; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return prefix + "-" + s;
}
// 生成兑换码（教师/管理员）
app.post("/api/codes/generate", async (req, res) => {
  const b = req.body || {};
  const product_id = String(b.product_id || "").trim();
  if (!product_id) return fail(res, "请选择课程");
  const count = Math.max(1, Math.min(200, +b.count || 1));
  const prefix = String(b.prefix || "ELMS").toUpperCase().slice(0, 8);
  const codes = [];
  for (let i = 0; i < count; i++) {
    let code = genCouponCode(prefix);
    for (let t = 0; t < 5; t++) {
      const dup = await q("SELECT id FROM coupon_codes WHERE code=?", [code]);
      if (!dup.length) break;
      code = genCouponCode(prefix);
    }
    await insert("INSERT INTO coupon_codes(code,product_id,status,note,created) VALUES(?,?,?,?,?)", [code, product_id, "未使用", String(b.note || "").slice(0, 128), now()]);
    codes.push(code);
  }
  await addLog(req.sessionAccount || "teacher", `生成兑换码 ${count} 个`);
  ok(res, { codes });
});
// 兑换码核销购买（学生端）
app.post("/api/codes/redeem", async (req, res) => {
  const b = req.body || {};
  const code = String(b.code || "").trim().toUpperCase();
  const student = String(b.student || "").trim().slice(0, 64);
  if (!code || !student) return fail(res, "请填写兑换码与学员");
  const rows = await q("SELECT * FROM coupon_codes WHERE code=?", [code]);
  if (!rows.length) return fail(res, "兑换码不存在", 404);
  const c = rows[0];
  if (c.status === "已使用") return fail(res, "该兑换码已被使用");
  if (c.product_id) {
    const prod = await q("SELECT * FROM products WHERE id=?", [c.product_id]);
    if (!prod.length) return fail(res, "兑换码绑定的课程不存在", 404);
    const dup = await q("SELECT id FROM product_orders WHERE product_id=? AND student=?", [c.product_id, student]);
    if (dup.length) return fail(res, "您已拥有该课程");
    await insert("INSERT INTO product_orders(product_id,student,time,price) VALUES(?,?,?,?)", [c.product_id, student, now(), prod[0].price]);
  }
  await q("UPDATE coupon_codes SET status='已使用', used_by=?, used_at=? WHERE id=?", [student, now(), c.id]);
  await addLog(student, "兑换码购买课程：" + (c.product_id || code));
  ok(res, { product_id: c.product_id });
});
// 外部平台导入兑换码（预留对接，需 secret；secret 可用环境变量 CODE_IMPORT_SECRET 覆盖，默认 elms-demo-secret）
app.post("/api/external/codes/import", async (req, res) => {
  const b = req.body || {};
  const secret = String(b.secret || "");
  const expected = process.env.CODE_IMPORT_SECRET || "elms-demo-secret";
  if (secret !== expected) return fail(res, "密钥错误", 401);
  const list = Array.isArray(b.codes) ? b.codes.slice(0, 500) : [];
  if (!list.length) return fail(res, "codes 不能为空");
  let okCount = 0, failCount = 0;
  for (const item of list) {
    const code = String(item.code || "").toUpperCase().slice(0, 32);
    if (!code) { failCount++; continue; }
    const dup = await q("SELECT id FROM coupon_codes WHERE code=?", [code]);
    if (dup.length) { failCount++; continue; }
    await insert("INSERT INTO coupon_codes(code,product_id,status,note,created) VALUES(?,?,?,?,?)", [code, String(item.product_id || "").slice(0, 32), "未使用", String(item.note || "外部导入").slice(0, 128), now()]);
    okCount++;
  }
  await addLog("external", `外部平台导入兑换码 ${okCount} 个`);
  ok(res, { ok: okCount, failed: failCount });
});
// 外部平台查询兑换码核销状态（预留对接）
app.get("/api/external/codes/status", async (req, res) => {
  const code = String(req.query.code || "").toUpperCase();
  if (!code) return fail(res, "缺少 code");
  const rows = await q("SELECT code,product_id,status,used_by,used_at FROM coupon_codes WHERE code=?", [code]);
  if (!rows.length) return fail(res, "兑换码不存在", 404);
  ok(res, rows[0]);
});
// 兑换码列表（教师/管理员）
app.get("/api/codes", async (req, res) => {
  ok(res, await q("SELECT * FROM coupon_codes ORDER BY id DESC LIMIT 200"));
});
/* ============ 支付（演示：预留微信/支付宝/银行卡下单与回调） ============ */
app.post("/api/pay/create", async (req, res) => {
  const b = req.body || {};
  const product_id = String(b.product_id || "").trim();
  const student = String(b.student || "").trim().slice(0, 64);
  const channel = ["微信支付", "支付宝", "银行卡"].includes(b.channel) ? b.channel : "微信支付";
  if (!product_id || !student) return fail(res, "参数不完整");
  const rows = await q("SELECT * FROM products WHERE id=?", [product_id]);
  if (!rows.length) return fail(res, "商品不存在", 404);
  const p = rows[0];
  // 演示环境：未配置商户号时直接模拟支付成功；真实接入时在此创建预支付单并返回支付参数，
  // 支付回调 /api/pay/notify 校验签名后再写 product_orders。
  const orderId = "PAY-" + String(Date.now()).slice(-8);
  await addLog(student, `支付下单（${channel}）：${p.title} ¥${p.price} ${orderId}`);
  ok(res, { orderId, channel, amount: p.price, mode: "demo", message: "演示环境已模拟支付成功" });
});
// 支付回调预留位（真实接入后校验签名并写入订单）
app.post("/api/pay/notify", (req, res) => {
  ok(res, { received: true });
});
app.post("/api/rtc/signal", (req, res) => {
  const b = req.body || {};
  if (b.type === "offer") { rtcStore.offer = b.data || null; rtcStore.answer = null; rtcStore.tCandidates = []; rtcStore.sCandidates = []; }
  else if (b.type === "answer") rtcStore.answer = b.data || null;
  else if (b.type === "candidate") {
    if (b.from === "teacher") { rtcStore.tCandidates.push(b.data); if (rtcStore.tCandidates.length > 200) rtcStore.tCandidates.shift(); }
    else { rtcStore.sCandidates.push(b.data); if (rtcStore.sCandidates.length > 200) rtcStore.sCandidates.shift(); }
  }
  ok(res, { accepted: true });
});
app.get("/api/rtc/signal", (req, res) => {
  if (req.query.from === "student") return ok(res, { offer: rtcStore.offer, candidates: rtcStore.sCandidates });
  ok(res, { answer: rtcStore.answer, candidates: rtcStore.tCandidates });
});
// 监考事件上报接入位：接入真实防作弊后在此落库切屏、离座、异常抓拍等事件。
app.post("/api/proctor/event", async (req, res) => {
  const b = req.body || {};
  await addLog(b.account || "student", `监考事件：${b.type || "未知"}`, "告警");
  ok(res, true);
});

app.use((err, req, res, next) => {
  console.error(err);
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") return res.status(400).json({ code: 400, msg: "文件大小超出限制（视频 ≤200MB，图片/文档 ≤20MB）" });
    return res.status(400).json({ code: 400, msg: "上传失败：" + err.message });
  }
  res.status(400).json({ code: 400, msg: err.message || "服务器错误" });
});

ensureDb()
  .then(() => app.listen(PORT, () => console.log(`服务已启动：http://localhost:${PORT}`)))
  .catch(e => { console.error("数据库初始化失败，请检查 MySQL 服务是否运行、config.js 账号密码是否正确：", e.message); process.exit(1); });
