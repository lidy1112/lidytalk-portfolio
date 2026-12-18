$ErrorActionPreference = "Stop"

Write-Host "Building LidyTalk Windows Release..."
flutter pub get
flutter build windows --release

$iscc = Get-Command iscc -ErrorAction SilentlyContinue
if (-not $iscc) {
  $defaultPath = "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe"
  if (Test-Path $defaultPath) {
    $iscc = $defaultPath
  } else {
    throw "Inno Setup (ISCC.exe) not found. Install Inno Setup 6 and re-run."
  }
}

& $iscc "windows\installer\lidytalk.iss"
Write-Host "Created: build\windows\installer\LidyTalk-Windows-Setup.exe"
