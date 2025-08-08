@echo off
setlocal

echo Cleaning up...

:: Step 1 - Remove folders if they exist
for %%F in (.tmp dist node_modules) do (
    if exist "%%F" (
        echo Deleting folder: %%F
        rmdir /s /q "%%F"
    ) else (
        echo Folder not found: %%F
    )
)

:: Step 2 - Delete specific files if they exist
for %%F in (package-lock.json webpack.statistics.prod.html) do (
    if exist "%%F" (
        echo Deleting file: %%F
        del /f /q "%%F"
    ) else (
        echo File not found: %%F
    )
)

:: Step 3 - Run npm install with --force
echo Running npm install --force...
call npm install --force 
if errorlevel 1 (
    echo npm install failed!
    exit /b 1
)

:: Step 4 - Run pbiviz package --verbose
echo Running pbiviz package --verbose...
call pbiviz package --verbose
if errorlevel 1 (
    echo pbiviz package failed!
    exit /b 1
)

echo Done!
endlocal