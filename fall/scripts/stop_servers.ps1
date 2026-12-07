$ports = @(8000, 8001, 8002, 8003, 8010)
foreach ($port in $ports) {
  try {
    Invoke-WebRequest -UseBasicParsing -Method POST "http://127.0.0.1:$port/api/stop" | Out-Null
    Write-Host "Stopped monitor pipeline on port $port"
  } catch {
    Write-Host "No monitor API on port $port"
  }
}
