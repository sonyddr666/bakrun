Add-Type -AssemblyName System.Drawing

$srcDir = Join-Path (Get-Location) "referencias\imagine_images"
if (-not (Test-Path $srcDir)) { $srcDir = Join-Path (Get-Location) "imagine_images" }
$outDir = Join-Path (Get-Location) "assets\img"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

function Get-Slug([string]$name) {
    $base = [System.IO.Path]::GetFileNameWithoutExtension($name)
    # Normalize FormD and strip diacritics
    $norm = $base.Normalize([System.Text.NormalizationForm]::FormD)
    $sb = New-Object System.Text.StringBuilder
    foreach ($ch in $norm.ToCharArray()) {
        $cat = [System.Globalization.CharUnicodeInfo]::GetUnicodeCategory($ch)
        if ($cat -ne [System.Globalization.UnicodeCategory]::NonSpacingMark) {
            [void]$sb.Append($ch)
        }
    }
    $s = $sb.ToString().ToLowerInvariant()
    $s = $s -replace [char]0x2026, '_'
    $s = $s -replace '[^a-z0-9]+', '_'
    $s = $s.Trim('_')
    return $s
}

$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1
$encParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]80)

$files = Get-ChildItem -Path $srcDir -Filter "*.jpg" -File
$maxSide = 640
$count = 0
$seen = @{}

foreach ($f in $files) {
    $slug = Get-Slug $f.Name
    if ($seen.ContainsKey($slug)) {
        $seen[$slug]++
        $slug = "${slug}_$($seen[$slug])"
    } else {
        $seen[$slug] = 0
    }
    $outPath = Join-Path $outDir "$slug.jpg"

    $img = [System.Drawing.Image]::FromFile($f.FullName)
    try {
        $w = $img.Width
        $h = $img.Height
        if ($w -gt $maxSide -or $h -gt $maxSide) {
            if ($w -ge $h) {
                $nw = $maxSide
                $nh = [int][Math]::Round($h * ($maxSide / [double]$w))
            } else {
                $nh = $maxSide
                $nw = [int][Math]::Round($w * ($maxSide / [double]$h))
            }
        } else {
            $nw = $w
            $nh = $h
        }
        if ($nw -lt 1) { $nw = 1 }
        if ($nh -lt 1) { $nh = 1 }

        $bmp = New-Object System.Drawing.Bitmap($nw, $nh)
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        try {
            $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
            $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
            $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
            $g.DrawImage($img, 0, 0, $nw, $nh)
        } finally {
            $g.Dispose()
        }
        try {
            $bmp.Save($outPath, $jpegCodec, $encParams)
        } finally {
            $bmp.Dispose()
        }
    } finally {
        $img.Dispose()
    }
    $count++
}

$totalBytes = (Get-ChildItem -Path $outDir -Filter "*.jpg" | Measure-Object -Property Length -Sum).Sum
$totalMB = [Math]::Round($totalBytes / 1MB, 2)
Write-Host "Optimized $count images to $outDir ($totalMB MB total)"
