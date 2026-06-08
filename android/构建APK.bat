@echo off
echo ==========================================
echo 智能单词学习系统 APK 构建工具
echo ==========================================
echo.

cd /d "%~dp0"

if not exist "gradlew.bat" (
    echo [错误] 找不到 gradlew.bat
    echo 请先在 Android Studio 中打开项目一次
    echo 位置：D:\我的记词0.03\android
    echo.
    pause
    exit /b 1
)

echo [1/2] 正在清理旧的构建...
call gradlew.bat clean
if %errorlevel% neq 0 (
    echo [错误] 清理失败
    pause
    exit /b 1
)

echo.
echo [2/2] 正在构建 Debug APK...
call gradlew.bat assembleDebug
if %errorlevel% equ 0 (
    echo.
    echo ==========================================
    echo ✅ 构建成功！
    echo ==========================================
    echo APK 文件位置：
    echo %cd%\app\build\outputs\apk\debug\app-debug.apk
    echo.
) else (
    echo.
    echo ==========================================
    echo ❌ 构建失败
    echo ==========================================
    echo.
)

pause
