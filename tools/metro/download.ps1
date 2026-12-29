$ErrorActionPreference = 'Stop'
$cache = Join-Path $PSScriptRoot '../../node_modules/.cache/metro-prices'
New-Item -Path $cache -ItemType Directory -Force | Out-Null

$archive = 'Naptie/openmetro/contents/data/cn-shanghai'
$revision = 'a25b71f8a1e815b3c37aaed82e5ad561a6544006'
$shmetro = 'icewithcola/shmetro/contents'
$pathRevision = '9142d10c1652b9068ac46ce15c38a98431abed98'
$sources = [ordered]@{
    'old.json' = "$archive/fares.json?ref=$revision"
    'names.json' = "$archive/stations.json?ref=$revision"
    'transfers.json' = "$archive/transfers.json?ref=$revision"
    'trips.json' = "$shmetro/fare/fares.json?ref=$pathRevision"
    'timetable.json' = "$shmetro/time/timetable.json?ref=$pathRevision"
    'current.json' = 'SteveTDX/shanghai-metro-fare-map/contents/work/map_data.json?ref=d10baa2db78c72a61df8edb6b7c401b4dfa1a7d0'
    'network.json' = 'cshiaa/shanghai-metro-commute-calculator/contents/data/shanghai-metro.json?ref=88a69e72f8e5201b27ccdf14b6a1d5cf6e07442c'
}

$files = foreach ($file in $sources.Keys) {
    '--output'
    Join-Path $cache $file
    "https://api.github.com/repos/$($sources[$file])"
}

curl.exe --silent --show-error --fail --fail-early --location --connect-timeout 15 --max-time 120 `
    --header 'Accept: application/vnd.github.raw+json' @files
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
