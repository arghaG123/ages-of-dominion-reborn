[CmdletBinding()]
param([switch]$Apply, [switch]$ResumeExisting)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
if ($root -ne 'C:\dev\ages-of-dominion-reborn') { throw "Unexpected project root: $root" }
$archive = 'E:\ages-of-dominion-reborn-archive\2026-12-27'
$dep = & node (Join-Path $root 'scripts\asset-dependencies.mjs') | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or $null -eq $dep -or @($dep.missing).Count -or @($dep.unresolvedTemplates).Count) { throw 'Asset closure is not valid; nothing removed.' }
$keep = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
foreach ($file in $dep.files) { [void]$keep.Add($file) }

function Get-ArchiveCandidates([string]$subdir) {
    $base = Join-Path $root $subdir
    if (-not (Test-Path -LiteralPath $base -PathType Container)) { throw "Missing directory: $base" }
    if ((Get-Item -LiteralPath $base).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Reparse point: $base" }
    $entries = @(Get-ChildItem -LiteralPath $base -Recurse -Force)
    if ($entries | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint }) { throw "Reparse point below $base; manual review required." }
    foreach ($entry in $entries) {
        if ($entry.PSIsContainer) { continue }
        $relative = $entry.FullName.Substring($root.Length + 1).Replace('\','/')
        if ($subdir -eq 'assets' -and $keep.Contains($relative)) { continue }
        [pscustomobject]@{ relative = $relative; bytes = $entry.Length }
    }
}

$rows = @(Get-ArchiveCandidates 'assets')
$bytes = ($rows | Measure-Object -Property bytes -Sum).Sum
Write-Host "Required runtime assets retained: $($keep.Count)"
Write-Host "Archive candidates: $($rows.Count); bytes: $bytes; destination: $archive"
if (-not $Apply) { Write-Host 'Dry run only. No files changed. Add -Apply to copy, hash-verify, then remove the archived source files.'; return }

if (-not (Test-Path -LiteralPath 'E:\' -PathType Container)) { throw 'Drive E: unavailable.' }
foreach ($parent in @('E:\ages-of-dominion-reborn-archive', $archive)) {
    if (Test-Path -LiteralPath $parent) {
        if ((Get-Item -LiteralPath $parent).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Archive reparse point: $parent" }
    } else {
        if ($ResumeExisting) { throw "Cannot resume; missing directory: $parent" }
        [void](New-Item -ItemType Directory -Path $parent)
    }
}
$manifestPath = Join-Path $archive 'archive-manifest.json'
if (-not $ResumeExisting) {
    if ((Get-PSDrive E).Free -lt $bytes) { throw 'Insufficient free space on E:.' }
    if (@(Get-ChildItem -LiteralPath $archive -Force).Count -ne 0) { throw "Archive already contains files; use -ResumeExisting only for a complete manifest: $archive" }
    # Copy and compare every byte by SHA-256 before removing anything from C:.
    $manifest = [System.Collections.Generic.List[object]]::new()
    foreach ($row in $rows) {
        $source = Join-Path $root $row.relative
        $target = Join-Path $archive $row.relative
        $parent = Split-Path -Parent $target
        [void](New-Item -Path $parent -ItemType Directory -Force)
        $sha = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash
        Copy-Item -LiteralPath $source -Destination $target -ErrorAction Stop
        if ((Get-Item -LiteralPath $target).Length -ne $row.bytes -or (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -ne $sha) { throw "Archive verification failed: $($row.relative)" }
        $manifest.Add([pscustomobject]@{ relative = $row.relative; bytes = $row.bytes; sha256 = $sha })
    }
    $manifest | ConvertTo-Json -Depth 3 | Set-Content -LiteralPath $manifestPath -Encoding UTF8
}

# Windows PowerShell 5.1 emits a JSON array as one pipeline object. Assign first,
# then access the array's Count, rather than using @(pipeline).Count.
if (Get-ChildItem -LiteralPath $archive -Recurse -Force -Attributes ReparsePoint) { throw 'Archive contains a reparse point.' }
$saved = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
if ($null -eq $saved -or $saved.Count -ne $rows.Count) { throw 'Manifest readback failed.' }
$byPath = [System.Collections.Generic.Dictionary[string,object]]::new([StringComparer]::OrdinalIgnoreCase)
foreach ($item in $saved) {
    if ($item.sha256 -notmatch '^[0-9a-fA-F]{64}$' -or $byPath.ContainsKey($item.relative)) { throw 'Invalid or duplicate manifest entry.' }
    $byPath.Add($item.relative, $item)
}
$archiveFiles = @(Get-ChildItem -LiteralPath (Join-Path $archive 'assets') -Recurse -Force -File)
if ($archiveFiles.Count -ne $rows.Count) { throw 'Archive file count differs from expected candidate set.' }
foreach ($row in $rows) {
    if (-not $byPath.ContainsKey($row.relative)) { throw "Missing manifest entry: $($row.relative)" }
    $item = $byPath[$row.relative]
    if ($item.relative -cne $row.relative -or $item.bytes -ne $row.bytes) { throw "Manifest mismatch: $($row.relative)" }
    $source = Join-Path $root $row.relative
    $target = Join-Path $archive $row.relative
    if ((Get-Item -LiteralPath $target).Length -ne $row.bytes -or (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -ne $item.sha256 -or (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne $item.sha256) { throw "Archive or source hash mismatch: $($row.relative)" }
}
Write-Host "Verified all $($rows.Count) source/archive pairs; removing only archived source files."
foreach ($row in $rows) { Remove-Item -LiteralPath (Join-Path $root $row.relative) -Force -ErrorAction Stop }

$after = & node (Join-Path $root 'scripts\asset-dependencies.mjs') | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or @($after.missing).Count -or @($after.unresolvedTemplates).Count -or (Compare-Object @($dep.files) @($after.files))) { throw 'Post-move asset closure differs; restore from archive manifest before building.' }
Write-Host "Verified archive: $manifestPath. Required build assets remain unchanged. No build run."
