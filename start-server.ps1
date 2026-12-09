param(
    [int]$Port = 8080
)

$ErrorActionPreference = 'Stop'

$rootDir = [System.IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\')
$rootPrefix = $rootDir + '\'

$mimeTypes = @{
    '.html' = 'text/html; charset=utf-8'
    '.css'  = 'text/css; charset=utf-8'
    '.js'   = 'application/javascript; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.svg'  = 'image/svg+xml; charset=utf-8'
    '.png'  = 'image/png'
    '.jpg'  = 'image/jpeg'
    '.jpeg' = 'image/jpeg'
    '.webp' = 'image/webp'
    '.ico'  = 'image/x-icon'
}

$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:$Port/"
$listener.Prefixes.Add($prefix)

try {
    $listener.Start()
    Write-Host "CalorieLens server running at $prefix" -ForegroundColor Green
    Write-Host "Serving directory: $rootDir" -ForegroundColor DarkGray
    Write-Host "Press Ctrl+C to stop." -ForegroundColor DarkGray

    $contextTask = $null

    while ($listener.IsListening) {
        if ($null -eq $contextTask) {
            $contextTask = $listener.GetContextAsync()
        }

        if (-not $contextTask.Wait(200)) {
            continue
        }

        $context = $contextTask.Result
        $contextTask = $null

        $request = $context.Request
        $response = $context.Response

        try {
            $rawPath = $request.Url.AbsolutePath
            $decodedPath = [System.Uri]::UnescapeDataString($rawPath)
            if ($decodedPath -eq '/' -or [string]::IsNullOrWhiteSpace($decodedPath)) {
                $decodedPath = '/index.html'
            }

            $relativePath = $decodedPath.TrimStart('/').Replace('/', '\')
            $candidatePath = [System.IO.Path]::GetFullPath((Join-Path $rootDir $relativePath))

            if (-not $candidatePath.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
                $response.StatusCode = 403
                $errBytes = [System.Text.Encoding]::UTF8.GetBytes('403 Forbidden')
                $response.ContentType = 'text/plain; charset=utf-8'
                $response.OutputStream.Write($errBytes, 0, $errBytes.Length)
                continue
            }

            if ((Test-Path -LiteralPath $candidatePath -PathType Container)) {
                $candidatePath = Join-Path $candidatePath 'index.html'
            }

            if (-not (Test-Path -LiteralPath $candidatePath -PathType Leaf)) {
                $response.StatusCode = 404
                $notFoundBytes = [System.Text.Encoding]::UTF8.GetBytes('404 Not Found')
                $response.ContentType = 'text/plain; charset=utf-8'
                $response.OutputStream.Write($notFoundBytes, 0, $notFoundBytes.Length)
                continue
            }

            $ext = [System.IO.Path]::GetExtension($candidatePath).ToLowerInvariant()
            $contentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { 'application/octet-stream' }

            $bytes = [System.IO.File]::ReadAllBytes($candidatePath)
            $response.StatusCode = 200
            $response.ContentType = $contentType
            $response.Headers['Cache-Control'] = 'no-cache'
            $response.ContentLength64 = $bytes.Length
            $response.OutputStream.Write($bytes, 0, $bytes.Length)
        }
        catch {
            try {
                $response.StatusCode = 500
                $msgBytes = [System.Text.Encoding]::UTF8.GetBytes('500 Internal Server Error')
                $response.ContentType = 'text/plain; charset=utf-8'
                $response.OutputStream.Write($msgBytes, 0, $msgBytes.Length)
            }
            catch {
                # Ignore secondary errors when writing error response
            }
        }
        finally {
            $response.OutputStream.Close()
        }
    }
}
finally {
    if ($listener.IsListening) {
        $listener.Stop()
    }
    $listener.Close()
    Write-Host "`nCalorieLens server stopped." -ForegroundColor Yellow
}
