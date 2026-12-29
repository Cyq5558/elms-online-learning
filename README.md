# 在线学习平台（ELMS）

基于 **Express + MySQL + uni-app** 的在线学习管理系统，覆盖 **网页端、微信小程序、Android App、云端** 四端，支持管理员、教师、教秘、学生、家长、企业导师、企业教秘、企业学员、游客等多角色。

## 功能概览

- 账号与角色权限（四端统一账号，RBAC）
- 课程、作业发布（文字/图片/音频/视频附件）与提交、AI 辅助批改、流水线批改
- 成绩、证书、学习报告、培训班/班级管理
- 公告通知、家校/企业群聊、企业存档
- 直播课堂（WebRTC 实时播放 + 帧回传兜底）、直播回放（ffmpeg 合成 MP4）
- 课程商城（直播课/录播课购买、兑换码）、调课通知
- CSV 批量导入导出、安全日志、运营报表

## 技术栈

| 端 | 技术 |
| --- | --- |
| 服务端 | Node.js + Express 4 + MySQL 8（mysql2） |
| 网页端 | 原生 HTML/JS 单页（`public/index.html`） |
| 小程序 / App | uni-app（Vue 3） |
| 部署 | Docker（`deploy/Dockerfile`，node:20-alpine）+ Railway 云平台 + MySQL |

## 目录结构

```
server/          后端服务（app.js / init-db.js / config.js）
public/          网页端单页 index.html
uniapp-app/      uni-app 工程（小程序 / App / H5）
deploy/          云端部署包（Dockerfile + 服务端副本 + 静态资源）
数据库结构.sql    核心表结构 DDL（含 10 个外键；项目共 20 张表，其余由 init-db.js 启动时自动建）
数据库实体联系图.vsdx  数据库 E-R 图
在线学习平台项目交接说明.txt  完整交接文档（架构、接口清单、部署、排障）
```

> 以下内容不纳入版本库：`node_modules`、APK 安装包、签名证书、`tools/` 下的内网穿透工具、上传文件与日志（见 `.gitignore`）。

## 本地运行

1. 安装 MySQL 8，创建数据库 `elms_db`
2. 启动后端（首次启动自动建表并写入演示数据）：

```bash
cd server
npm install
npm start        # 默认端口 3000
```

3. 浏览器访问 `http://localhost:3000`

## 云端部署（Railway）

`deploy/` 目录为独立部署副本：

```bash
docker build -t elms ./deploy
docker run -p 8080:8080 -e MYSQL_URL="mysql://user:pass@host:3306/elms_db" elms
```

数据库连接兼容 `MYSQL_URL` / `DATABASE_URL` 或 Railway 注入的 `MYSQLHOST / MYSQLPORT / MYSQLUSER / MYSQLPASSWORD / MYSQLDATABASE` 环境变量；本地默认连接 `localhost:3306`。

## 演示账号

| 账号 | 角色 | 密码 |
| --- | --- | --- |
| admin | 管理员 | 123456 |
| wangh | 教师 | 123456 |
| sec | 教秘 | 123456 |
| stu01 | 学生 | 123456 |
| parent01 | 家长 | 123456 |
| mentor01 | 企业导师 | 123456 |
| entsec | 企业教秘 | 123456 |
| trainee01 | 企业学员 | 123456 |

更多细节（82 个接口清单、发版流程、常见问题）见 [在线学习平台项目交接说明.txt](在线学习平台项目交接说明.txt)。
