#Requires -Version 5.1
<#
.SYNOPSIS
    Restricts a Hifz data directory and its sensitive files to one account on Windows.

.DESCRIPTION
    Windows chmod is a no-op, so this uses icacls. It removes inherited ACEs and
    grants the service account, SYSTEM, and local Administrators. Run it as the
    account that can change the ACL (an administrator or the owner).

    Without -Apply the script prints the commands it would run. Use -Apply to
    change the ACL. This is a deliberate action: back up first and make sure the
    app runs as the same account (or pass that account with -Account).

.PARAMETER DataDir
    The data directory, normally .../data.

.PARAMETER Account
    The account that runs the app. Default: the current user.

.EXAMPLE
    .\secure-data-perms.ps1 -DataDir C:\apps\hifz\data

.EXAMPLE
    .\secure-data-perms.ps1 -DataDir D:\hifz\data -Account "SVC\Hifz" -Apply
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [string]$DataDir = (Join-Path (Split-Path -Parent $PSScriptRoot) 'data'),
    [string]$Account = "$env:USERDOMAIN\$env:USERNAME",
    [switch]$Apply
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $DataDir -PathType Container)) {
    throw "Data directory not found: $DataDir"
}

$sidSystem = '*S-1-5-18'
$sidAdmins = '*S-1-5-32-544'
$targets = @(
    @{ Path = $DataDir; Inherit = $true },
    @{ Path = (Join-Path $DataDir 'db.json'); Inherit = $false },
    @{ Path = (Join-Path $DataDir 'secret.key'); Inherit = $false },
    @{ Path = (Join-Path $DataDir 'uploads'); Inherit = $true }
)

function Build-AclArgs([string]$path, [bool]$inherit) {
    $args = @('/inheritance:r', '/grant:r')
    if ($inherit) {
        $args += "$sidSystem:(OI)(CI)F"
        $args += "$sidAdmins:(OI)(CI)F"
        $args += "$Account:(OI)(CI)F"
    } else {
        $args += "$sidSystem:F"
        $args += "$sidAdmins:F"
        $args += "$Account:F"
    }
    return @($path) + $args
}

$missing = @($targets | Where-Object { -not (Test-Path -LiteralPath $_.Path) })
if ($missing.Count -gt 0) {
    Write-Warning ("Skipping missing path(s): " + (($missing | ForEach-Object { $_.Path }) -join ', '))
}

foreach ($t in $targets) {
    if (-not (Test-Path -LiteralPath $t.Path)) { continue }
    $aclArgs = Build-AclArgs $t.Path $t.Inherit
    $display = "icacls `"$($t.Path)`" " + ($aclArgs[1..($aclArgs.Count - 1)] -join ' ')
    if (-not $Apply) {
        Write-Host $display
        continue
    }
    if ($PSCmdlet.ShouldProcess($t.Path, 'Replace ACL with the service account, SYSTEM, and Administrators')) {
        & icacls @aclArgs
        if ($LASTEXITCODE -ne 0) { throw "icacls failed for $($t.Path)" }
        Write-Host "Updated $($t.Path)"
    }
}

if (-not $Apply) {
    Write-Host ''
    Write-Host 'Dry run. Re-run with -Apply to change the ACL.'
}