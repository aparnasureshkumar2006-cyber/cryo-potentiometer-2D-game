$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$indexPath = Join-Path $root 'index.html'
$indexHtml = Get-Content -Raw $indexPath

# 1. Verify all linked assets exist
$assetMatches = [regex]::Matches($indexHtml, '(?:src|href)="([^"]+)"')
foreach ($m in $assetMatches) {
  $rel = $m.Groups[1].Value
  $full = Join-Path $root $rel
  if (-not (Test-Path $full)) {
    throw "Missing referenced asset: $rel"
  }
}
Write-Host "OK: All $($assetMatches.Count) HTML asset references exist."

# 2. Verify balanced delimiters in all JS files
$jsFiles = Get-ChildItem -Path (Join-Path $root 'js') -Filter '*.js'
foreach ($f in $jsFiles) {
  $text = Get-Content -Raw $f.FullName
  $counts = @{ '(' = 0; ')' = 0; '{' = 0; '}' = 0; '[' = 0; ']' = 0 }
  $inSingle = $false
  $inDouble = $false
  $escape = $false
  foreach ($ch in $text.ToCharArray()) {
    if ($escape) { $escape = $false; continue }
    if ($ch -eq '\') { $escape = $true; continue }
    if ($ch -eq "'" -and -not $inDouble) { $inSingle = -not $inSingle; continue }
    if ($ch -eq '"' -and -not $inSingle) { $inDouble = -not $inDouble; continue }
    if ($inSingle -or $inDouble) { continue }
    if ($counts.ContainsKey([string]$ch)) { $counts[[string]$ch]++ }
  }
  if ($counts['('] -ne $counts[')'] -or $counts['{'] -ne $counts['}'] -or $counts['['] -ne $counts[']']) {
    throw "Unbalanced delimiters in $($f.Name)"
  }
}
Write-Host "OK: Balanced delimiters across $($jsFiles.Count) JS files."

# 3. Verify levels.js structure & target clearance
$levelsRaw = Get-Content -Raw (Join-Path $root 'js\levels.js')
$jsonBody = $levelsRaw -replace "(?s)^.*window\.CRYO_LEVELS\s*=\s*", '' -replace ";\s*$", ''
$jsonBody = $jsonBody -replace "([\{,\s])([a-zA-Z_][a-zA-Z0-9_]*)\s*:", '$1"$2":'
$jsonBody = $jsonBody -replace "'([^']*)'", '"$1"'
$levels = $jsonBody | ConvertFrom-Json

if ($levels.Count -ne 5) {
  throw "Expected 5 levels, found $($levels.Count)"
}

foreach ($lvl in $levels) {
  if ($lvl.hold -le 0) { throw "Invalid hold time in $($lvl.name)" }
  foreach ($lane in $lvl.lanes) {
    if ($lane.start -lt 0 -or $lane.start -gt 1) { throw "Invalid start in $($lvl.name)" }
    if ($lane.target -lt 0 -or $lane.target -gt 1) { throw "Invalid target in $($lvl.name)" }
    foreach ($bar in $lane.bars) {
      $barHalf = $bar.w / 2.0 + 0.012
      if ([Math]::Abs($bar.p - $lane.target) -lt ($barHalf + $lane.tol)) {
        throw "Barrier overlaps target zone in $($lvl.name)"
      }
    }
    foreach ($cr in $lane.cr) {
      if ([Math]::Abs($cr.p - $lane.target) -lt (0.022 + $lane.tol)) {
        throw "Frost fracture overlaps target zone in $($lvl.name)"
      }
    }
  }
}
Write-Host "OK: Validated $($levels.Count) levels and target-zone clearances."
