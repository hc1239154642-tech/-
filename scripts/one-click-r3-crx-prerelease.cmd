@echo off
setlocal
chcp 65001 >nul
echo JingSou R3 DEV CRX3 Pre-release builder
echo Source SHA: 118f83ccf66aec8593a7fe555a523efabe763625
echo.
echo This will create a NEW TEST extension signing key and NEW extension ID.
echo The key stays in your Windows user profile and is NEVER uploaded to GitHub.
echo For existing extension ID use PowerShell -PrivateKeyPath instead.
echo.
echo The script runs source regression and build verification before publishing.
echo Press CTRL+C to cancel or
pause
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0publish-r3-crx-prerelease.ps1" -AllowNewKey -Publish
if errorlevel 1 (
 echo.
 echo FAILED. Nothing should be described as a verified Pre-release.
 echo Check the error above and any generated local out-r3-crx folder.
) else (
 echo.
 echo Build and GitHub Pre-release completed. Verify GitHub release assets and checksums.
)
pause
endlocal
