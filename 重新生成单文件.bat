@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 未检测到 Node.js，无法重新生成单文件 HTML。
  pause
  exit /b 1
)
node 生成单文件HTML.mjs
if errorlevel 1 (
  echo 生成失败，请查看上面的错误信息。
  pause
  exit /b 1
)
echo.
echo 已生成：..\双人记账_一个时间真实顺序_单独使用.html
pause
