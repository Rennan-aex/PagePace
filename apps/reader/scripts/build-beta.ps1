# Builds the signed beta APK (A-104). Run from the repository root:
#   powershell -ExecutionPolicy Bypass -File apps\reader\scripts\build-beta.ps1
# The release key stays outside the repository (default: pagepace-release.jks in the
# user folder). The password is asked here, lives only in this process and is never saved.
param(
  [string]$Keystore = (Join-Path $env:USERPROFILE "pagepace-release.jks"),
  [string]$Alias = "pagepace"
)
$ErrorActionPreference = "Stop"

if (-not (Test-Path $Keystore)) {
  Write-Error "Release key not found: $Keystore"
}

$secure = Read-Host "Key password" -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $env:PAGEPACE_KEYSTORE = $Keystore
  $env:PAGEPACE_KEY_ALIAS = $Alias
  $env:PAGEPACE_KEYSTORE_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)

  $reader = Join-Path $PSScriptRoot ".."
  Push-Location $reader
  try {
    pnpm android:sync
    if ($LASTEXITCODE -ne 0) { throw "android:sync failed" }
    Push-Location android
    try {
      .\gradlew.bat assembleRelease
      if ($LASTEXITCODE -ne 0) { throw "assembleRelease failed" }
    } finally {
      Pop-Location
    }
  } finally {
    Pop-Location
  }

  $apk = Join-Path $reader "android\app\build\outputs\apk\release\app-release.apk"
  if (-not (Test-Path $apk)) { throw "Signed APK not found; check that the key password is right" }
  Write-Host ""
  Write-Host "Signed beta APK: $((Resolve-Path $apk).Path)"
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  Remove-Item Env:PAGEPACE_KEYSTORE_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:PAGEPACE_KEYSTORE -ErrorAction SilentlyContinue
  Remove-Item Env:PAGEPACE_KEY_ALIAS -ErrorAction SilentlyContinue
}
