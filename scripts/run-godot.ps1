param(
    [switch]$Test,
    [switch]$Editor
)
$ErrorActionPreference = 'Stop'
$workspace = Split-Path -Parent $PSScriptRoot
$project = Join-Path $workspace 'godot'
$executable = 'C:\Godot\Godot_v4.8-stable_win64_console.exe'
if (-not (Test-Path -LiteralPath $executable)) {
    throw "Godot não encontrado em $executable"
}
$runtime = if ($Test) { '.runtime-test' } else { '.runtime' }
$env:APPDATA = Join-Path $project $runtime
$env:LOCALAPPDATA = $env:APPDATA
New-Item -ItemType Directory -Force -Path $env:APPDATA | Out-Null
if ($Test) {
    $importOutput = & $executable --headless --path $project --editor --import --quit 2>&1
    $importOutput | Write-Output
    if ($LASTEXITCODE -ne 0 -or ($importOutput -join "`n") -match 'SCRIPT ERROR:|Parse Error:|ERROR:') { exit 1 }
    foreach ($testName in @('smoke','colony','wildlife_smoke','presentation')) {
        $output = & $executable --headless --path $project --script "res://tests/$testName.gd" 2>&1
        $output | Write-Output
        if ($LASTEXITCODE -ne 0 -or ($output -join "`n") -cmatch 'SCRIPT ERROR:|Parse Error:|ERROR:|\bFAIL\b') { exit 1 }
    }
} elseif ($Editor) {
    & $executable --editor --path $project
} else {
    & $executable --path $project
}
exit $LASTEXITCODE
