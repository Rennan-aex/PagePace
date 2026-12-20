# Installs (or updates) the PO's main PagePace on this PC, keeps one desktop shortcut and
# copies the current test checklist to the desktop. The library in %APPDATA% is kept.
param([string]$Checklist = "")
$ErrorActionPreference = "Stop"
$repo = Resolve-Path "$PSScriptRoot\..\..\.."
$setup = Get-ChildItem "$repo\apps\desktop\src-tauri\target\release\bundle\nsis\*-setup.exe" |
  Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $setup) { throw "Installer not found: run pnpm --filter @pagepace/desktop build" }
$running = Get-Process -Name "pagepace-desktop" -ErrorAction SilentlyContinue |
  Where-Object { $_.Path -like "$env:LOCALAPPDATA\PagePace\*" }
if ($running) { throw "Close PagePace before updating." }
Start-Process -FilePath $setup.FullName -ArgumentList "/S" -Wait
$exe = "$env:LOCALAPPDATA\PagePace\pagepace-desktop.exe"
if (-not (Test-Path $exe)) { throw "PagePace was not installed at $exe" }
$desktop = [Environment]::GetFolderPath("Desktop")
$shell = New-Object -ComObject WScript.Shell
$link = $shell.CreateShortcut("$desktop\PagePace.lnk")
$link.TargetPath = $exe
$link.WorkingDirectory = Split-Path $exe
$link.IconLocation = "$exe,0"
$link.Save()
if ($Checklist) {
  Copy-Item "$repo\$Checklist" "$desktop\PagePace - checklist de teste.txt" -Force
}
$version = (Get-Item $exe).VersionInfo.ProductVersion
Write-Output "OK: PagePace $version installed, shortcut on the desktop."
