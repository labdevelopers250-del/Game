@echo off
call npm run build
if errorlevel 1 exit /b 1
if exist "android\app\src\main\assets\www" rmdir /s /q "android\app\src\main\assets\www"
mkdir "android\app\src\main\assets\www"
xcopy /e /i /y "dist\*" "android\app\src\main\assets\www\"
echo Synced fresh dist\ build into android\app\src\main\assets\www\
pause
