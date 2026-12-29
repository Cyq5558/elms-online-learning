@echo off
chcp 65001 >nul
cd /d %~dp0
echo ============================================
echo   在线学习管理系统 - 一键启动
echo ============================================
echo [1/2] 初始化数据库（幂等，已有数据自动跳过）...
node init-db.js
if errorlevel 1 (
  echo 数据库初始化失败，请检查 MySQL 服务与 config.js 配置
  pause
  exit /b 1
)
echo [2/2] 启动后端服务（端口 3000）...
echo 启动后浏览器访问：http://localhost:3000
node app.js
pause
