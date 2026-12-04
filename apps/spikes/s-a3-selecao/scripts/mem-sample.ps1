# Amostrador de memoria do spike S-A2 (PROTOCOLO §2).
# Soma o TOTAL PSS de todos os processos do app (principal, servicos e o processo
# do WebView, identificados pelo UID no `dumpsys activity oom`) a cada ~1 s.
param(
  [Parameter(Mandatory = $true)][string]$Package,
  [Parameter(Mandatory = $true)][int]$Seconds,
  [Parameter(Mandatory = $true)][string]$Out
)

function Get-AppPids {
  $pkgDump = (& adb shell dumpsys package $Package | Out-String)
  $m = [regex]::Match($pkgDump, "(?:userId|appId)=(\d+)")
  if (-not $m.Success) { throw "userId de $Package nao encontrado" }
  $uidStr = "u0a$([int]$m.Groups[1].Value - 10000)"
  $oom = (& adb shell dumpsys activity oom | Out-String)
  $rx = [regex]"\b(\d+):[^\s]+/$([regex]::Escape($uidStr))(i\d+)?\b"
  $pids = @()
  foreach ($mm in $rx.Matches($oom)) {
    $p = [int]$mm.Groups[1].Value
    if ($pids -notcontains $p) { $pids += $p }
  }
  return ,@($pids, $uidStr)
}

function Get-TotalPss([int]$ProcId) {
  $out = (& adb shell dumpsys meminfo $ProcId | Out-String)
  $m = [regex]::Match($out, "TOTAL PSS:\s+(\d+)")
  if ($m.Success) { return [int]$m.Groups[1].Value }
  return $null
}

$resolved = Get-AppPids
$pids = $resolved[0]
$uidStr = $resolved[1]
if ($pids.Count -eq 0) { throw "nenhum processo encontrado para $Package ($uidStr)" }

Set-Content -Path $Out -Value ("# package=$Package uid=$uidStr pids=" + ($pids -join ","))
$sw = [System.Diagnostics.Stopwatch]::StartNew()
while ($sw.Elapsed.TotalSeconds -lt $Seconds) {
  $parts = @()
  foreach ($p in $pids) {
    $kb = Get-TotalPss $p
    if ($null -ne $kb) { $parts += "$p=$kb" }
  }
  if ($parts.Count -eq 0) {
    $resolved = Get-AppPids
    $pids = $resolved[0]
    foreach ($p in $pids) {
      $kb = Get-TotalPss $p
      if ($null -ne $kb) { $parts += "$p=$kb" }
    }
  }
  $sum = 0
  foreach ($part in $parts) {
    $sum += [int](($part -split "=")[1])
  }
  $line = "{0}`t{1}`t{2}" -f [int]$sw.Elapsed.TotalMilliseconds, $sum, ($parts -join " ")
  Add-Content -Path $Out -Value $line
  Start-Sleep -Milliseconds 150
}
