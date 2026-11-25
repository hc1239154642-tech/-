# Strict local TEST-ONLY build fallback; never overrides CI or host acceptance.
# Usage: powershell -ExecutionPolicy Bypass -File scripts/build-m-node-windows.ps1 -Module M08 -SourceCommit <full-40-char-sha>
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)]
    [ValidatePattern('^M0[1-8]$')]
    [string]$Module,
    [Parameter(Mandatory=$true)]
    [ValidatePattern('^[a-fA-F0-9]{40}$')]
    [string]$SourceCommit,
    [string]$OutputDirectory = ''
)
$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $RepoRoot
try {
    foreach ($exe in @('git','node','python')) {
        if (-not (Get-Command $exe -ErrorAction SilentlyContinue)) {
            throw "Required command unavailable: $exe"
        }
    }
    $actual = (& git rev-parse HEAD).Trim()
    if ($LASTEXITCODE -ne 0 -or $actual.ToLowerInvariant() -ne $SourceCommit.ToLowerInvariant()) {
        throw "Source mismatch. Checkout exact commit $SourceCommit. Found: $actual"
    }
    # Source is immutable in the build even if the worktree has accidental edits.
    # Do not package untracked files. Tests run on worktree, therefore refuse dirty inputs.
    $dirty = & git status --porcelain
    if ($LASTEXITCODE -ne 0) { throw "Unable to inspect Git status" }
    if ($dirty) { throw "Dirty source workspace: commit/stash changes before running authoritative tests" }
    if (-not $OutputDirectory) { $OutputDirectory = Join-Path $RepoRoot "dist\test-$($Module.ToLowerInvariant())-$($actual.Substring(0,12))" }
    New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
    $env:EXPECTED_SOURCE_COMMIT = $actual
    $env:JINGSOU_RELEASE_CHANNEL = 'test'
    $env:JINGSOU_TEST_REPORT_DIR = (Join-Path $OutputDirectory 'regression-evidence')
    Write-Host "Testing $Module at $actual"
    & node (Join-Path $PSScriptRoot 'run-v1.21-full-regression.cjs')
    if ($LASTEXITCODE -ne 0) {
        throw "Regression blocked release candidate. Read $env:JINGSOU_TEST_REPORT_DIR\REGRESSION-RESULT.json"
    }
    & python (Join-Path $PSScriptRoot 'build-test-package.py') --output $OutputDirectory --name "jingsou-$($Module.ToLowerInvariant())" --module $Module
    if ($LASTEXITCODE -ne 0) { throw "Compact runtime builder failed; no verified deliverable" }
    $packages = @(Get-ChildItem -LiteralPath $OutputDirectory -Filter 'jingsou-*-test-source.zip' -File)
    if ($packages.Count -ne 1) { throw "Expected exactly one module runtime ZIP, got $($packages.Count)" }
    $reportPath = Join-Path $OutputDirectory 'BUILD-REPORT.json'
    if (-not (Test-Path -LiteralPath $reportPath)) { throw "Missing BUILD-REPORT.json" }
    $report = Get-Content -LiteralPath $reportPath -Raw -Encoding UTF8 | ConvertFrom-Json
    $hash = (Get-FileHash -LiteralPath $packages[0].FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($report.sha256.ToLowerInvariant() -ne $hash) { throw 'SHA256 report does not match ZIP bytes' }
    if ($report.source_commit -ne $actual -or $report.module -ne $Module -or $report.status -ne 'TEST-ONLY') {
        throw 'Module identity, commit or TEST-ONLY status mismatched'
    }
    "$hash *$($packages[0].Name)" | Out-File -LiteralPath (Join-Path $OutputDirectory 'SHA256SUMS') -Encoding ascii
    Write-Host "TEST-ONLY runtime candidate: $($packages[0].FullName)"
    Write-Host "SHA256: $hash"
    Write-Host 'Host acceptance and GitHub CI still require independent verification.'
}
finally {
    Pop-Location
}