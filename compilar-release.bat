@echo off
if not "%~1"=="log" (
  echo Compilation en cours... journal : compilar-release.log
  call "%~f0" log > "%~dp0compilar-release.log" 2>&1
  type "%~dp0compilar-release.log"
  pause
  exit /b
)
title Bogna Ni Karama - compilation release
cd /d "%~dp0"
if not defined JAVA_HOME if exist "C:\Program Files\Android\Android Studio\jbr\bin\java.exe" set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
echo JAVA_HOME=%JAVA_HOME%
echo.
echo === 1/3 Build web + sync Capacitor ===
call npm run cap:sync || goto :err
echo.
echo === 2/3 Gradle bundleRelease + assembleRelease ===
cd android
call gradlew.bat bundleRelease assembleRelease || goto :err
cd ..
echo.
echo === 3/3 Copie dans releases ===
copy /Y "android\app\build\outputs\bundle\release\app-release.aab" "releases\bogna-ni-karama-v1.1.aab" || goto :err
if exist "android\app\build\outputs\apk\release\app-release.apk" copy /Y "android\app\build\outputs\apk\release\app-release.apk" "releases\bogna-ni-karama-v1.1-test.apk"
echo.
echo ===== COMPILATION OK : releases\bogna-ni-karama-v1.1.aab =====
exit /b 0
:err
echo.
echo ===== ERREUR - copier le message ci-dessus =====
exit /b 1
