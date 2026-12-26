<#
.SYNOPSIS
    Restore all Antigravity Blender skills from this repository to your local global
    Antigravity skills directory on any Windows PC — no manual re-downloading needed.
.USAGE
    powershell -ExecutionPolicy Bypass -File .\3d\scripts\restore_blender_env.ps1
#>

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$RepoSkills = Join-Path $RepoRoot ".agents\skills"
$GlobalSkills = Join-Path $env:USERPROFILE ".gemini\config\skills"

Write-Host "=== Acharya Dhungro Pasal — 3D & Antigravity Skills Restore ===" -ForegroundColor Cyan

if (-not (Test-Path $RepoSkills)) {
    Write-Error "Could not find .agents\skills inside $RepoRoot"
    exit 1
}

New-Item -ItemType Directory -Force -Path $GlobalSkills | Out-Null

$blenderSkills = Get-ChildItem -Path $RepoSkills -Directory | Where-Object {
    $_.Name -like "blender-*" -or $_.Name -eq "awesome-blender" -or $_.Name -eq "hyperrealistic-blender-modeler"
}

$copied = 0
foreach ($sk in $blenderSkills) {
    $dest = Join-Path $GlobalSkills $sk.Name
    Copy-Item -Path $sk.FullName -Destination $dest -Recurse -Force
    $copied++
}

Write-Host "[OK] Restored $copied Blender/3D Antigravity skills to: $GlobalSkills" -ForegroundColor Green

# Check Blender installation
$blenderExe = @(
    "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe",
    "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe",
    "C:\Program Files\Blender Foundation\Blender 5.0\blender.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1

if ($blenderExe) {
    Write-Host "[OK] Found Blender: $blenderExe" -ForegroundColor Green
} else {
    Write-Host "[INFO] Blender 5.3 not found at default path. Install Blender 5.3 from https://www.blender.org/download/" -ForegroundColor Yellow
}

$masterBlend = Join-Path $RepoRoot "3d\corn_puff_extruder\dhungro_extruder_master.blend"
if (Test-Path $masterBlend) {
    Write-Host "[OK] Master 3D scene ready: $masterBlend" -ForegroundColor Green
}
Write-Host "Done! Open this repo in Antigravity and all workspace + global skills will be ready immediately." -ForegroundColor Cyan
