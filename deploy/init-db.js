// 自动建库、建表并灌入种子数据（幂等：重复执行不会清空已有数据）
const mysql = require("mysql2/promise");
const cfg = require("./config");
const { hashPassword } = require("./auth");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users(
  account VARCHAR(64) PRIMARY KEY,
  pass VARCHAR(255) NOT NULL,
  name VARCHAR(64) NOT NULL,
  role VARCHAR(32), dept VARCHAR(128), status VARCHAR(16), last VARCHAR(32)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS courses(
  id VARCHAR(32) PRIMARY KEY,
  name VARCHAR(128), teacher VARCHAR(64), students INT, lessons INT, status VARCHAR(16),
  video_url VARCHAR(255) DEFAULT '', video_name VARCHAR(128) DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS exams(
  id VARCHAR(32) PRIMARY KEY,
  name VARCHAR(128), type VARCHAR(16), deadline VARCHAR(32),
  submit INT, total INT, status VARCHAR(16)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS answers(
  no VARCHAR(32) PRIMARY KEY,
  student VARCHAR(64), exam VARCHAR(128), time VARCHAR(32),
  objective INT, subjective INT, score INT, comment TEXT,
  status VARCHAR(16), publish TINYINT DEFAULT 0,
  video_url VARCHAR(255) DEFAULT '', video_name VARCHAR(128) DEFAULT '',
  content TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS answer_files(
  id INT AUTO_INCREMENT PRIMARY KEY,
  answer_no VARCHAR(32), url VARCHAR(255), name VARCHAR(128), kind VARCHAR(16)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS reports(
  id INT AUTO_INCREMENT PRIMARY KEY,
  student VARCHAR(64), course VARCHAR(128), progress INT, done VARCHAR(16), avg INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS classes(
  id VARCHAR(32) PRIMARY KEY,
  name VARCHAR(128), teacher VARCHAR(64), students INT, plan VARCHAR(16), progress INT, status VARCHAR(16)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS chats(
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(64), bind VARCHAR(64), last TEXT, unread INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS chat_messages(
  id INT AUTO_INCREMENT PRIMARY KEY,
  chat_id INT, \`from\` VARCHAR(16), text TEXT, time VARCHAR(32)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS messages(
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(128), target VARCHAR(64), body TEXT, time VARCHAR(32), status VARCHAR(16)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cert_tpl(
  id VARCHAR(32) PRIMARY KEY,
  name VARCHAR(128), color VARCHAR(16), def TINYINT DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS certs(
  no VARCHAR(32) PRIMARY KEY,
  student VARCHAR(64), type VARCHAR(128), time VARCHAR(32)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS logs(
  id INT AUTO_INCREMENT PRIMARY KEY,
  time VARCHAR(32), account VARCHAR(64), event TEXT, src VARCHAR(64), level VARCHAR(16)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS finance(
  id INT AUTO_INCREMENT PRIMARY KEY,
  type VARCHAR(16), category VARCHAR(32), item VARCHAR(128),
  amount DECIMAL(10,2), date VARCHAR(32), related VARCHAR(64), status VARCHAR(16)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS invite_code(
  id INT AUTO_INCREMENT PRIMARY KEY,
  role VARCHAR(32), code VARCHAR(32), remark VARCHAR(128)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS live_replay(
  id VARCHAR(32) PRIMARY KEY,
  title VARCHAR(64), teacher VARCHAR(32), time VARCHAR(32), duration VARCHAR(16),
  cover VARCHAR(255), frames LONGTEXT, viewers INT DEFAULT 0, viewer_names TEXT,
  video_url VARCHAR(255) DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS products(
  id VARCHAR(32) PRIMARY KEY,
  title VARCHAR(128), form VARCHAR(16), group_type VARCHAR(64),
  price DECIMAL(10,2) DEFAULT 0, status VARCHAR(16), start_time VARCHAR(32),
  video_url VARCHAR(255) DEFAULT '', video_name VARCHAR(128) DEFAULT '',
  replay_id VARCHAR(32) DEFAULT '', teacher VARCHAR(64), created VARCHAR(32),
  cover VARCHAR(255) DEFAULT '', duration VARCHAR(16) DEFAULT '',
  date_from VARCHAR(16) DEFAULT '', date_to VARCHAR(16) DEFAULT '', weekdays VARCHAR(16) DEFAULT '',
  time_from VARCHAR(8) DEFAULT '', time_to VARCHAR(8) DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS product_orders(
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id VARCHAR(32), student VARCHAR(64), time VARCHAR(32), price DECIMAL(10,2)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS class_members(
  id INT AUTO_INCREMENT PRIMARY KEY,
  class_name VARCHAR(128), student VARCHAR(64), teacher VARCHAR(64), created VARCHAR(32)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS coupon_codes(
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  product_id VARCHAR(32) DEFAULT '',
  status VARCHAR(16) DEFAULT '未使用',
  used_by VARCHAR(64) DEFAULT '',
  used_at VARCHAR(32) DEFAULT '',
  note VARCHAR(128) DEFAULT '',
  created VARCHAR(32) DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
`;

const SEED = {
  users: [
    ["admin","123456","系统管理员","管理员","信息中心","启用","2026-11-11 08:40"],
    ["wangh","123456","王老师","教师","Java 教研室","启用","2026-11-11 09:12"],
    ["cheny","123456","陈老师","教师","前端教研室","启用","2026-11-10 17:26"],
    ["sec","123456","教学秘书","教秘","教务办公室","启用","2026-11-11 10:05"],
    ["stu01","123456","李同学","学生","23 软件工程 1 班","启用","2026-11-11 19:20"],
    // 补齐演示数据中被引用但未建账号的学员/教师，保证物理外键可建立
    ["zhao01","123456","赵同学","学生","23 软件工程 1 班","启用","2026-11-12 09:10"],
    ["sun01","123456","孙同学","学生","23 软件工程 1 班","启用","2026-11-12 09:20"],
    ["zhou01","123456","周同学","学生","23 软件工程 1 班","启用","2026-11-12 09:25"],
    ["wu01","123456","吴同学","学生","23 软件工程 1 班","启用","2026-11-12 09:30"],
    ["feng01","123456","冯同学","学生","23 软件工程 1 班","启用","2026-11-12 09:35"],
    ["yey","123456","叶老师","教师","数据库教研室","启用","2026-11-11 09:40"],
    ["wuw","123456","吴老师","教师","软件测试教研室","启用","2026-11-11 09:45"],
    ["zhangw","123456","张老师","教师","Web 教研室","启用","2026-11-11 09:50"],
    ["parent01","123456","家长·李女士","家长","—","启用","2026-10-30 21:03"],
    ["mentor01","123456","企业·周导师","企业导师","企业合作部","启用","2026-11-11 15:10"],
    ["trainee01","123456","企业·赵学员","企业学员","企业定制一班","启用","2026-11-11 15:30"],
    ["entsec","123456","企业教务","企业教秘","企业培训部","启用","2026-11-11 15:40"]
  ],
  courses: [
    ["C1001","Java 企业级开发实战","王老师",128,32,"进行中"],
    ["C1002","前端 Vue 框架进阶","陈老师",96,24,"进行中"],
    ["C1003","数据库原理与 MySQL","叶老师",112,28,"已结课"],
    ["C1004","软件测试与质量保障","吴老师",84,18,"备课中"],
    ["C1005","Web 接口设计与规范","张老师",73,16,"进行中"]
  ],
  exams: [
    ["E2026-01","Java 第三章单元测验","测验","2026-11-15 20:00",121,128,"进行中"],
    ["E2026-02","Vue 阶段综合作业","作业","2026-11-18 23:59",78,96,"进行中"],
    ["E2026-03","MySQL 期末笔试","考试","2026-11-25 14:00",0,112,"未开始"],
    ["E2026-04","软件测试期中测验","测验","2026-11-08 18:00",84,84,"已结束"]
  ],
  answers: [
    ["A-001","李同学","Java 第三章单元测验","2026-11-11 19:20",30,28,88,"概念掌握扎实，建议补充访问修饰符示例。","已批改",1],
    ["A-002","赵同学","Java 第三章单元测验","2026-11-11 19:35",30,30,92,"完成质量优秀。","已批改",1],
    ["A-003","孙同学","Vue 阶段综合作业","2026-11-11 20:02",48,0,76,"","待批改",0],
    ["A-004","周同学","Vue 阶段综合作业","2026-11-11 20:11",52,0,84,"","待批改",0],
    ["A-005","吴同学","Java 第三章单元测验","2026-11-11 20:30",30,29,95,"","已批改",0]
  ],
  reports: [
    ["李同学","Java 企业级开发实战",86,"12/14",88],
    ["赵同学","Java 企业级开发实战",94,"14/14",92],
    ["孙同学","前端 Vue 框架进阶",58,"7/12",76],
    ["周同学","前端 Vue 框架进阶",72,"9/12",84],
    ["吴同学","Java 企业级开发实战",98,"14/14",95]
  ],
  classes: [
    ["TR-01","2026 秋季 Java 就业班","王老师",42,"16 周",62,"培训中"],
    ["TR-02","前端框架提升营","陈老师",36,"10 周",80,"培训中"],
    ["TR-03","数据库基础研修班","叶老师",28,"12 周",100,"已结课"],
    ["TR-04","测试工程师认证班","吴老师",30,"8 周",12,"报名中"]
  ],
  chats: [
    ["家长·李女士","李同学家长","老师您好，孩子最近 Java 作业进度如何？",2,[
      ["家长","老师您好，孩子最近 Java 作业进度如何？","19:05"],
      ["我","李同学当前进度 86%，作业完成 12/14，整体处于优良区间，请放心。","19:08"]
    ]],
    ["家长·赵先生","赵同学家长","收到，已督促孩子按时完成测验",0,[
      ["我","赵同学测验成绩已出，92 分，表现优秀。","昨天 16:10"],
      ["家长","收到，已督促孩子按时完成测验","昨天 16:40"]
    ]],
    ["家长·孙女士","孙同学家长","请问前端提升营下一次直播时间？",1,[
      ["家长","请问前端提升营下一次直播时间？","今天 18:30"]
    ]],
    ["家长·周女士","周同学家长","孩子反馈视频可正常播放",0,[
      ["家长","孩子反馈视频可正常播放","今天 12:02"]
    ]]
  ],
  messages: [
    ["作业提交提醒","全体学生","Java 第三章测验今晚 20:00 截止","2026-11-11 18:00","已送达"],
    ["成绩发布通知","Java 就业班学生","第三章单元测验成绩已公布","2026-11-11 12:30","已送达"],
    ["证书颁发公告","结业学员","本期结业证书已开放领取","2026-11-10 09:00","已送达"],
    ["直播调课通知","前端提升营","周四直播顺延至周五 19:30","2026-11-09 16:20","已撤回"]
  ],
  certTpl: [
    ["T1","结业证书·经典版","#1f6f8b",1],
    ["T2","结业证书·简约版","#3d7bc4",0],
    ["T3","技能认证证书","#2e8b6f",0],
    ["T4","培训学时证明","#c8862a",0]
  ],
  certs: [
    ["CERT-2026-001","孙同学","结业证书·经典版","2026-11-08 15:20"],
    ["CERT-2026-002","周同学","结业证书·经典版","2026-11-08 15:21"],
    ["CERT-2026-003","冯同学","技能认证证书","2026-11-05 10:44"]
  ],
  logs: [
    ["2026-11-11 08:40","admin","登录后台成功","192.168.1.10","信息"],
    ["2026-11-11 09:12","wangh","上传课程视频《Java 第 3 讲》","192.168.1.22","信息"],
    ["2026-11-11 09:35","unknown","连续 5 次密码错误，已拦截","203.0.113.8","告警"],
    ["2026-11-11 10:05","sec","发布成绩到成绩档案库","192.168.1.31","信息"],
    ["2026-11-11 10:48","stu07","触发切屏告警，账号临时锁定","192.168.1.55","告警"]
  ],
  finance: [
    ["收入","培训费","Java 就业班报名费（128 人）",153600.00,"2026-11-05","TR-01","已到账"],
    ["收入","课时费分成","Vue 提升营课时分成（36 人）",28800.00,"2026-11-06","TR-02","已到账"],
    ["收入","证书认证费","技能认证证书办理（3 份）",600.00,"2026-11-08","CERT","已到账"],
    ["收入","企业定制课","企业定制一班课程开发（1 期）",50000.00,"2026-11-10","企业合作部","已到账"],
    ["支出","平台支出","云服务器与带宽年费（1 年）",12000.00,"2026-11-01","运维","已支付"],
    ["支出","课时课酬","外聘讲师课酬（4 课时）",6400.00,"2026-11-07","教师","已支付"],
    ["支出","物料支出","教材与课件物料（一批）",3200.00,"2026-11-09","教务","已支付"]
  ],
  inviteCode: [
    ["管理员","88888888","管理员注册身份识别码"]
  ]
};

async function ensureDb() {
  // 1. 建库（先不指定数据库）
  const conn = await mysql.createConnection({
    host: cfg.host, port: cfg.port, user: cfg.user, password: cfg.password, charset: cfg.charset
  });
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${cfg.database}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`);
  await conn.end();
  console.log(`数据库 ${cfg.database} 已就绪`);

  const { q, insert } = require("./db");
  // 2. 建表（逐条执行）
  const stmts = SCHEMA.split(";").map(s => s.trim()).filter(Boolean);
  for (const s of stmts) await q(s);
  console.log("数据表已创建");

  // 2.1 兼容旧库：幂等补齐视频字段（已存在则跳过，不重建表）
  const COLUMNS = [
    ["courses", "video_url", "VARCHAR(255) DEFAULT ''"],
    ["courses", "video_name", "VARCHAR(128) DEFAULT ''"],
    ["answers", "video_url", "VARCHAR(255) DEFAULT ''"],
    ["answers", "video_name", "VARCHAR(128) DEFAULT ''"],
    // 作业提交：文字作答内容（TEXT 不设字面默认值，读取时按空串处理）
    ["answers", "content", "TEXT"],
    // 作业发布：题目说明与附件
    ["exams", "note", "VARCHAR(512) DEFAULT ''"],
    ["exams", "file_url", "VARCHAR(255) DEFAULT ''"],
    ["exams", "file_name", "VARCHAR(128) DEFAULT ''"],
    // 课程商品：海报封面与录播时长
    ["products", "cover", "VARCHAR(255) DEFAULT ''"],
    ["products", "duration", "VARCHAR(16) DEFAULT ''"],
    // 课程商品：上课安排（起止日期 / 上课日 / 每日时间段）
    ["products", "date_from", "VARCHAR(16) DEFAULT ''"],
    ["products", "date_to", "VARCHAR(16) DEFAULT ''"],
    ["products", "weekdays", "VARCHAR(16) DEFAULT ''"],
    ["products", "time_from", "VARCHAR(8) DEFAULT ''"],
    ["products", "time_to", "VARCHAR(8) DEFAULT ''"],
    // 班级成员：记录拉人操作者账号（可追溯）
    ["class_members", "teacher_account", "VARCHAR(64) DEFAULT ''"],
    // 直播回放合成 MP4 后的视频地址
    ["live_replay", "video_url", "VARCHAR(255) DEFAULT ''"],
    // 题目构成：纯客观题 / 客观+主观 / 纯主观题（决定提交后哪些题需要教师批改）
    ["exams", "paper", "VARCHAR(16) DEFAULT '客观+主观'"],
    // 家校沟通：群聊类型与成员（单聊保持默认值）
    ["chats", "kind", "VARCHAR(8) DEFAULT '单聊'"],
    ["chats", "members", "VARCHAR(512) DEFAULT ''"]
  ];
  for (const [table, col, def] of COLUMNS) {
    const exists = await q(
      "SELECT COUNT(*) AS cnt FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND COLUMN_NAME=?",
      [cfg.database, table, col]
    );
    if (!exists[0].cnt) {
      await q(`ALTER TABLE \`${table}\` ADD COLUMN \`${col}\` ${def}`);
      console.log(`已补齐字段 ${table}.${col}`);
    }
  }

  // 家长演示账号默认启用（旧库可能为停用状态）
  await q("UPDATE users SET status='启用' WHERE account='parent01'");

  // 兼容旧库：密码列扩容以存放散列值（salt:hash）
  await q("ALTER TABLE users MODIFY COLUMN pass VARCHAR(255) NOT NULL");

  // 3. 种子（仅当 users 为空）
  const cntRows = await q("SELECT COUNT(*) AS cnt FROM users");
  const cnt = cntRows[0].cnt;
  if (cnt > 0) {
    // 2.2 已存在的库：幂等补灌财务数据与缺失的种子账号
    await backfillSeed(q, insert);
    console.log("已有数据，跳过种子灌入");
    await ensureForeignKeys(q);
    return;
  }

  for (const r of SEED.users) {
    const [account, pass, name, role, dept, status, last] = r;
    await q("INSERT INTO users(account,pass,name,role,dept,status,last) VALUES(?,?,?,?,?,?,?)",
      [account, hashPassword(pass), name, role, dept, status, last]);
  }
  for (const r of SEED.courses) await q("INSERT INTO courses(id,name,teacher,students,lessons,status) VALUES(?,?,?,?,?,?)", r);
  for (const r of SEED.exams) await q("INSERT INTO exams(id,name,type,deadline,submit,total,status) VALUES(?,?,?,?,?,?,?)", r);
  for (const r of SEED.answers) await q("INSERT INTO answers(no,student,exam,time,objective,subjective,score,comment,status,publish) VALUES(?,?,?,?,?,?,?,?,?,?)", r);
  for (const r of SEED.reports) await q("INSERT INTO reports(student,course,progress,done,avg) VALUES(?,?,?,?,?)", r);
  for (const r of SEED.classes) await q("INSERT INTO classes(id,name,teacher,students,plan,progress,status) VALUES(?,?,?,?,?,?,?)", r);
  for (const c of SEED.chats) {
    const chatId = await insert("INSERT INTO chats(name,bind,last,unread) VALUES(?,?,?,?)", [c[0], c[1], c[2], c[3]]);
    for (const m of c[4]) await q("INSERT INTO chat_messages(chat_id,`from`,text,time) VALUES(?,?,?,?)", [chatId, m[0], m[1], m[2]]);
  }
  for (const r of SEED.messages) await q("INSERT INTO messages(title,target,body,time,status) VALUES(?,?,?,?,?)", r);
  for (const r of SEED.certTpl) await q("INSERT INTO cert_tpl(id,name,color,def) VALUES(?,?,?,?)", r);
  for (const r of SEED.certs) await q("INSERT INTO certs(no,student,type,time) VALUES(?,?,?,?)", r);
  for (const r of SEED.logs) await q("INSERT INTO logs(time,account,event,src,level) VALUES(?,?,?,?,?)", r);
  for (const r of SEED.finance) await q("INSERT INTO finance(type,category,item,amount,date,related,status) VALUES(?,?,?,?,?,?,?)", r);
  for (const r of SEED.inviteCode) await q("INSERT INTO invite_code(role,code,remark) VALUES(?,?,?)", r);

  console.log("种子数据灌入完成");
  await ensureForeignKeys(q);
}

// 物理外键：把逻辑关联约束下沉到数据库层（InnoDB 强约束）。
// 刻意保留逻辑关联的两处：
//   logs.account —— 安全日志需要记录“攻击者/未知账号”的失败登录，不能限定为已注册账号；
//   chats.bind   —— 会话展示名（如“李同学家长”“群成员 7 人”），不是用户主键。
async function ensureForeignKeys(q) {
  // 被引用列必须先有索引
  const PARENT_INDEXES = [
    ["users", "name", "idx_users_name"],
    ["exams", "name", "idx_exams_name"],
    ["cert_tpl", "name", "idx_cert_tpl_name"],
    ["courses", "name", "idx_courses_name"]
  ];
  for (const [table, col, idx] of PARENT_INDEXES) {
    const has = await q(
      "SELECT COUNT(*) AS cnt FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND INDEX_NAME=?",
      [cfg.database, table, idx]
    );
    if (!has[0].cnt) await q(`ALTER TABLE \`${table}\` ADD INDEX \`${idx}\` (\`${col}\`)`);
  }

  // 约束动作：删除用户/作业/课程时级联清理其从属记录；教师被课程/班级引用时禁止删除
  const FKS = [
    ["fk_answers_student", "answers", "student", "users", "name", "ON UPDATE CASCADE ON DELETE CASCADE"],
    ["fk_answers_exam", "answers", "exam", "exams", "name", "ON UPDATE CASCADE ON DELETE CASCADE"],
    ["fk_answer_files_answer", "answer_files", "answer_no", "answers", "no", "ON UPDATE CASCADE ON DELETE CASCADE"],
    ["fk_chat_messages_chat", "chat_messages", "chat_id", "chats", "id", "ON UPDATE CASCADE ON DELETE CASCADE"],
    ["fk_certs_type", "certs", "type", "cert_tpl", "name", "ON UPDATE CASCADE ON DELETE RESTRICT"],
    ["fk_certs_student", "certs", "student", "users", "name", "ON UPDATE CASCADE ON DELETE CASCADE"],
    ["fk_reports_student", "reports", "student", "users", "name", "ON UPDATE CASCADE ON DELETE CASCADE"],
    ["fk_reports_course", "reports", "course", "courses", "name", "ON UPDATE CASCADE ON DELETE CASCADE"],
    ["fk_courses_teacher", "courses", "teacher", "users", "name", "ON UPDATE CASCADE ON DELETE RESTRICT"],
    ["fk_classes_teacher", "classes", "teacher", "users", "name", "ON UPDATE CASCADE ON DELETE RESTRICT"]
  ];
  for (const [name, table, col, refTable, refCol, action] of FKS) {
    const has = await q(
      "SELECT COUNT(*) AS cnt FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=? AND TABLE_NAME=? AND CONSTRAINT_NAME=? AND CONSTRAINT_TYPE='FOREIGN KEY'",
      [cfg.database, table, name]
    );
    if (has[0].cnt) continue;
    try {
      await q(`ALTER TABLE \`${table}\` ADD CONSTRAINT \`${name}\` FOREIGN KEY (\`${col}\`) REFERENCES \`${refTable}\` (\`${refCol}\`) ${action}`);
      console.log(`已建立外键 ${name}`);
    } catch (e) {
      console.warn(`外键 ${name} 建立失败（请检查孤儿数据）：${e.message}`);
    }
  }
}

// 幂等补灌：财务表为空则补灌；种子账号在库中缺失则补插（兼容已有数据的旧库）
async function backfillSeed(q, insert) {
  const finCnt = await q("SELECT COUNT(*) AS cnt FROM finance");
  if (!finCnt[0].cnt) {
    for (const r of SEED.finance) await q("INSERT INTO finance(type,category,item,amount,date,related,status) VALUES(?,?,?,?,?,?,?)", r);
    console.log("财务演示数据已补齐");
  }
  for (const r of SEED.users) {
    const exist = await q("SELECT account FROM users WHERE account=?", [r[0]]);
    if (!exist.length) {
      const [account, pass, name, role, dept, status, last] = r;
      await q("INSERT INTO users(account,pass,name,role,dept,status,last) VALUES(?,?,?,?,?,?,?)",
        [account, hashPassword(pass), name, role, dept, status, last]);
    }
  }
  // 幂等补灌邀请码（兼容已有数据的旧库）
  for (const r of SEED.inviteCode) {
    const exist = await q("SELECT id FROM invite_code WHERE role=?", [r[0]]);
    if (!exist.length) await q("INSERT INTO invite_code(role,code,remark) VALUES(?,?,?)", r);
  }
}

module.exports = { ensureDb };

// 直接运行 `node init-db.js` 时执行初始化
if (require.main === module) {
  ensureDb().then(() => process.exit(0)).catch(e => { console.error("初始化失败：", e.message); process.exit(1); });
}
