@echo off
chcp 65001 >nul
title elms_db - mysql
echo ==========================================
echo  elms_db database (root / 123456)
echo  try:  SHOW TABLES;   or   DESC answers;
echo ==========================================
"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -uroot -p123456 --default-character-set=utf8mb4 elms_db
echo.
pause
