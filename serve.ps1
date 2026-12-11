<#
  serve.ps1 — server statis lokal untuk CSV Lab.

  Kenapa perlu ini?
  index.html memakai ES Modules (import/export). Browser memblokir modul
  lewat file://, jadi proyek HARUS diakses lewat http://.

  Cara pakai:
    powershell -ExecutionPolicy Bypass -File .\serve.ps1
    powershell -ExecutionPolicy Bypass -File .\serve.ps1 -Port 8080
    powershell -ExecutionPolicy Bypass -File .\serve.ps1 -NoOpen

  Hentikan dengan Ctrl+C.
#>
param(
  [int]$Port = 8123,
  [string]$Root = $PSScriptRoot,
  [switch]$NoOpen
)

if ([string]::IsNullOrWhiteSpace($Root)) { $Root = (Get-Location).Path }

$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add("http://localhost:$Port/")
try {
  $listener.Start()
} catch {
  Write-Host "GAGAL membuka port $Port. Mungkin sedang dipakai." -ForegroundColor Red
  Write-Host "Coba port lain, contoh: .\serve.ps1 -Port 8080" -ForegroundColor Yellow
  exit 1
}

Write-Host ""
Write-Host "  CSV Lab berjalan di: http://localhost:$Port/" -ForegroundColor Green
Write-Host "  Folder: $Root"
Write-Host "  Tekan Ctrl+C untuk menghentikan."
Write-Host ""

if (-not $NoOpen) { Start-Process "http://localhost:$Port/" | Out-Null }

$mime = @{
  '.html' = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'text/javascript; charset=utf-8'
  '.csv'  = 'text/csv; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.png'  = 'image/png'
  '.svg'  = 'image/svg+xml'
  '.ico'  = 'image/x-icon'
}

while ($listener.IsListening) {
  try {
    $ctx = $listener.GetContext()
    $res = $ctx.Response
    $rel = [System.Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
    if ($rel -eq '/') { $rel = '/index.html' }
    $full = Join-Path $Root ($rel.TrimStart('/').Replace('/', '\'))

    if (Test-Path -LiteralPath $full -PathType Leaf) {
      $ext = [System.IO.Path]::GetExtension($full).ToLower()
      $ct = $mime[$ext]; if (-not $ct) { $ct = 'application/octet-stream' }
      $bytes = [System.IO.File]::ReadAllBytes($full)
      $res.ContentType = $ct
      $res.ContentLength64 = $bytes.Length
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
    } else {
      $res.StatusCode = 404
      $msg = [System.Text.Encoding]::UTF8.GetBytes('404 Not Found')
      $res.OutputStream.Write($msg, 0, $msg.Length)
    }
    $res.OutputStream.Close()
  } catch {
    # terus melayani walau ada permintaan yang gagal
  }
}
