@echo off
setlocal
set "CACHED_GRADLE=%USERPROFILE%\.gradle\wrapper\dists\gradle-8.14.3-bin\cv11ve7ro1n3o1j4so8xd9n66\gradle-8.14.3\bin\gradle.bat"
if exist "%CACHED_GRADLE%" (
    call "%CACHED_GRADLE%" %*
    exit /b %ERRORLEVEL%
)
where gradle >nul 2>nul
if %ERRORLEVEL% equ 0 (
    call gradle %*
    exit /b %ERRORLEVEL%
)
echo Gradle 8.14.3 was not found in GRADLE_USER_HOME or PATH.
exit /b 1

