# Copies fleet's worker templates into hc's templates folder, where they are
# this machine's to edit, such as a command: line naming its models. Rerun
# after the repo's templates change: a copy you have not edited is replaced,
# and one you have gets the repo's changes merged in (git merge-file), against
# the version this install last copied, kept in .fleet\. Also installs the
# Fleet decisions panel when the Herdr app is here. install.sh is the
# macOS/Linux version.
$ErrorActionPreference = "Stop"

$repo = Join-Path $PSScriptRoot "herdr-core/templates"
$path = Join-Path $env:APPDATA "herdr-core/templates"
$base = Join-Path $path ".fleet"

function Same($a, $b) {
    (Test-Path -LiteralPath $a) -and (Test-Path -LiteralPath $b) -and
        ((Get-FileHash -LiteralPath $a).Hash -eq (Get-FileHash -LiteralPath $b).Hash)
}

# An earlier install linked the whole folder to the repo. Delete() removes
# only the link.
$item = Get-Item -LiteralPath $path -Force -ErrorAction SilentlyContinue
if ($item -and $item.LinkType) { $item.Delete(); $item = $null }
if ($item -and -not (Test-Path -LiteralPath $base)) {
    throw "$path exists and was not written by fleet; move it aside and rerun."
}
New-Item -ItemType Directory -Path $base -Force | Out-Null

$conflicts = 0
foreach ($src in Get-ChildItem -LiteralPath $repo -Filter *.md -File) {
    $dest = Join-Path $path $src.Name
    $old = Join-Path $base $src.Name
    if (-not (Test-Path -LiteralPath $dest) -or -not (Test-Path -LiteralPath $old)) {
        Copy-Item -LiteralPath $src.FullName -Destination $dest -Force
        Write-Host "added    $dest"
    } elseif (Same $src.FullName $old) {
        Write-Host "ok       $dest"
        continue
    } elseif (Same $dest $old) {
        Copy-Item -LiteralPath $src.FullName -Destination $dest -Force
        Write-Host "updated  $dest"
    } else {
        git merge-file -L "this machine" -L "last install" -L "repo" $dest $old $src.FullName
        if ($LASTEXITCODE -eq 0) {
            Write-Host "merged   $dest"
        } else {
            Write-Warning "CONFLICT ${dest}: resolve the <<<<<<< markers by hand"
            $conflicts = 1
        }
    }
    Copy-Item -LiteralPath $src.FullName -Destination $old -Force
}

# Templates the repo no longer has.
foreach ($old in Get-ChildItem -LiteralPath $base -Filter *.md -File) {
    if (Test-Path -LiteralPath (Join-Path $repo $old.Name)) { continue }
    $dest = Join-Path $path $old.Name
    if (Same $dest $old.FullName) {
        Remove-Item -LiteralPath $dest
        Write-Host "removed  $dest"
    } elseif (Test-Path -LiteralPath $dest) {
        Write-Host "kept     ${dest}: the repo dropped it, but it was edited here; delete it if unneeded"
    }
    Remove-Item -LiteralPath $old.FullName
}

# The Fleet decisions panel, when the Herdr app is installed: fleet's own mod,
# replaced whole on every install, with a config.json saying where fleet is.
# fleet runs in Git Bash; the panel names it, since the bash first on PATH can
# be WSL's.
$app = if ($env:HERDR_APP_HOME) { $env:HERDR_APP_HOME } else { Join-Path $HOME ".config/herdr-app" }
if (Test-Path -LiteralPath $app) {
    $mod = Join-Path $app "mods/fleet-decisions"
    New-Item -ItemType Directory -Path $mod -Force | Out-Null
    foreach ($file in "main.js", "mod.json") {
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot "herdr-app/mods/fleet-decisions/$file") -Destination $mod -Force
    }
    $bash = Join-Path (Split-Path (Split-Path (Get-Command git).Source)) "bin/bash.exe"
    if (-not (Test-Path -LiteralPath $bash)) { throw "Git Bash not found at $bash; fleet needs Git for Windows." }
    $fleetHome = if ($env:FLEET_HOME) { $env:FLEET_HOME } else { Join-Path $HOME ".fleet" }
    $config = [ordered]@{
        bash  = $bash -replace '\\', '/'
        fleet = (Join-Path $PSScriptRoot "bin/fleet") -replace '\\', '/'
        home  = $fleetHome -replace '\\', '/'
    } | ConvertTo-Json
    # Without a byte-order mark, which the panel's JSON.parse rejects.
    [IO.File]::WriteAllText((Join-Path $mod "config.json"), $config)
    Write-Host "panel    $mod"
} else {
    Write-Host "skipped  the Fleet decisions panel: no Herdr app at $app"
}
exit $conflicts
