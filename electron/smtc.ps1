param(
  [string]$Action = "get",
  [double]$SeekSeconds = 0
)

$ErrorActionPreference = "SilentlyContinue"

Add-Type -AssemblyName System.Runtime.WindowsRuntime

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and
  $_.GetParameters().Count -eq 1 -and
  $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

function Await($WinRtTask, $ResultType) {
  $netTask = $asTaskGeneric.MakeGenericMethod($ResultType).Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  $netTask.Result
}

[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime] | Out-Null
[Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType=WindowsRuntime] | Out-Null

$manager = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
if ($null -eq $manager) {
  Write-Output '{"active":false}'
  exit 0
}

$session = $manager.GetCurrentSession()
if ($null -eq $session) {
  Write-Output '{"active":false}'
  exit 0
}

if ($Action -eq "playpause") {
  $null = $session.TryTogglePlayPauseAsync()
  Start-Sleep -Milliseconds 150
} elseif ($Action -eq "next") {
  $null = $session.TrySkipNextAsync()
  Start-Sleep -Milliseconds 150
} elseif ($Action -eq "prev") {
  $null = $session.TrySkipPreviousAsync()
  Start-Sleep -Milliseconds 150
} elseif ($Action -eq "seek") {
  $ticks = [long]($SeekSeconds * 10000000)
  $null = $session.TryChangePlaybackPositionAsync($ticks)
  Start-Sleep -Milliseconds 120
}

$props = Await ($session.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
$playback = $session.GetPlaybackInfo()
$timeline = $session.GetTimelineProperties()

$thumbBase64 = $null
if ($null -ne $props.Thumbnail) {
  try {
    $stream = Await ($props.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
    if ($null -ne $stream -and $stream.Size -gt 0 -and $stream.Size -lt 2097152) {
      $reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))
      $bytesLoaded = Await ($reader.LoadAsync([uint32]$stream.Size)) ([uint32])
      $bytes = New-Object byte[] $bytesLoaded
      $reader.ReadBytes($bytes)
      $contentType = if ($stream.ContentType) { $stream.ContentType } else { "image/png" }
      $thumbBase64 = "data:$contentType;base64," + [Convert]::ToBase64String($bytes)
      $reader.Dispose()
      $stream.Dispose()
    }
  } catch {
    $thumbBase64 = $null
  }
}

$status = if ($null -ne $playback) { $playback.PlaybackStatus.ToString() } else { "Closed" }
$posSec = if ($null -ne $timeline) { [Math]::Round($timeline.Position.TotalSeconds) } else { 0 }
$durSec = if ($null -ne $timeline) { [Math]::Round($timeline.EndTime.TotalSeconds) } else { 0 }

$result = [PSCustomObject]@{
  active    = $true
  title     = $props.Title
  artist    = $props.Artist
  album     = $props.AlbumTitle
  status    = $status
  position  = $posSec
  duration  = $durSec
  thumbnail = $thumbBase64
}

$result | ConvertTo-Json -Compress
