$ErrorActionPreference = 'Stop'

$headers = @{
    Authorization = "Bearer $env:REPOPILOT_CONTROL_TOKEN"
}
$body = [Console]::In.ReadToEnd()
$parameters = @{
    Uri = $env:REPOPILOT_REQUEST_URL
    Method = $env:REPOPILOT_REQUEST_METHOD
    Headers = $headers
    TimeoutSec = 30
}
if ($body.Length -gt 0) {
    $parameters.ContentType = 'application/json'
    $parameters.Body = $body
}

$response = Invoke-RestMethod @parameters
$response | ConvertTo-Json -Depth 30 -Compress
