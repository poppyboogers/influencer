# Starts everything for a stream. Double-click one of the two .bat files beside this instead.
#   -Layout Landscape | Portrait   which OBS profile and scenes to open
#   -NoObs                         everything except OBS
param([ValidateSet('Landscape', 'Portrait')][string]$Layout = 'Landscape', [switch]$NoObs)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$settings = Get-Content "$PSScriptRoot\settings.json" -Raw | ConvertFrom-Json
$browserData = Join-Path $env:LOCALAPPDATA 'VanduudeStream'

function Test-Port([int]$port) { [bool](Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) }
function Wait-Port([int]$port, [string]$what) {
    for ($i = 0; $i -lt 60; $i++) { if (Test-Port $port) { return }; Start-Sleep -Milliseconds 500 }
    throw "$what did not start. Look in its window for the reason."
}

# The second monitor, if there is one: the TikTok page must stay visible there.
Add-Type -AssemblyName System.Windows.Forms
$screens = [System.Windows.Forms.Screen]::AllScreens
$side = $screens | Where-Object { -not $_.Primary } | Select-Object -First 1
if (-not $side) {
    $side = $screens[0]
    Write-Host 'Only one monitor found: TikTok hides new gifts from the reader while the game covers its page.' -ForegroundColor Yellow
}
$x = $side.Bounds.X; $y = $side.Bounds.Y

# 1. The avatar's page
if (Test-Port 5183) { Write-Host 'Avatar page: already running' } else {
    Start-Process cmd -ArgumentList '/k', 'title Avatar page && node node_modules\vite\bin\vite.js' -WorkingDirectory "$root\app" -WindowStyle Minimized
    Wait-Port 5183 'The avatar page'
    Write-Host 'Avatar page: started'
}

# 2. The TikTok gift reader
if (Test-Port 8787) { Write-Host 'Gift reader: already running' } else {
    Start-Process cmd -ArgumentList '/k', 'title TikTok gift reader && node receiver.mjs' -WorkingDirectory "$root\tiktok-reader" -WindowStyle Minimized
    Wait-Port 8787 'The gift reader'
    Write-Host 'Gift reader: started'
}

# 3. Voice commands
if (Get-CimInstance Win32_Process -Filter "Name='python.exe'" | Where-Object CommandLine -match 'voice_keys\.py') { Write-Host 'Voice commands: already running' } else {
    Start-Process cmd -ArgumentList '/k', 'title Voice commands && .venv\Scripts\python.exe voice_keys.py' -WorkingDirectory "$root\voice-keys" -WindowStyle Minimized
    Write-Host 'Voice commands: started'
}

# 4. Your TikTok LIVE page, which the gift reader reads. Muted, so the stream does not hear itself.
#    It has its own browser profile, so these switches take effect even while your normal Chrome is
#    open: they stop Chrome slowing the page down when it is not in front.
$awake = '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
         '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion'
$live = if ($settings.tiktok_name) { "https://www.tiktok.com/@$($settings.tiktok_name.TrimStart('@'))/live" } else { 'https://www.tiktok.com/live' }
Start-Process $settings.chrome -ArgumentList ($awake + "--user-data-dir=`"$browserData\tiktok`"", '--mute-audio',
    "--window-position=$x,$y", '--window-size=1060,1000', $live)
if (-not $settings.tiktok_name) { Write-Host 'No TikTok name in stream\settings.json yet: gifts will not arrive.' -ForegroundColor Yellow }

# 5. OBS, with Vanduude in a browser inside it. --enable-media-stream lets that browser use the webcam.
if (-not $NoObs) {
    if (Get-Process obs64 -ErrorAction SilentlyContinue) {
        Write-Host "OBS is already open. Close it and run this again: Vanduude only gets the webcam when OBS is started from here." -ForegroundColor Yellow
    } else {
        Start-Process $settings.obs -WorkingDirectory (Split-Path $settings.obs) -ArgumentList '--enable-media-stream', '--profile', "`"Vanduude $Layout`"", '--collection', "`"Vanduude $Layout`""
        Write-Host "OBS: started ($Layout)"
    }
}
Write-Host "`nTo calibrate: in OBS right-click Vanduude > Interact, click him, sit upright and press C. Then start the game."
Start-Sleep -Seconds 8
