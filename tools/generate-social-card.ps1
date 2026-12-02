# Optional asset authoring utility. The PNG is committed; site builds need only Node.
Add-Type -AssemblyName System.Drawing
$destination = Join-Path $PSScriptRoot '../assets/img/social-card.png'
$bitmap = [System.Drawing.Bitmap]::new(1200,630)
$drawing = [System.Drawing.Graphics]::FromImage($bitmap)
$drawing.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$drawing.Clear([System.Drawing.ColorTranslator]::FromHtml('#101112'))
$light = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#f4f4f5'))
$gold = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#e5a653'))
$muted = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#b7b7bf'))
$brandFont = [System.Drawing.Font]::new('Georgia',86,[System.Drawing.FontStyle]::Bold,[System.Drawing.GraphicsUnit]::Pixel)
$headingFont = [System.Drawing.Font]::new('Segoe UI',58,[System.Drawing.FontStyle]::Bold,[System.Drawing.GraphicsUnit]::Pixel)
$bodyFont = [System.Drawing.Font]::new('Segoe UI',31,[System.Drawing.FontStyle]::Regular,[System.Drawing.GraphicsUnit]::Pixel)
$smallFont = [System.Drawing.Font]::new('Segoe UI',24,[System.Drawing.FontStyle]::Regular,[System.Drawing.GraphicsUnit]::Pixel)
try {
  $drawing.DrawString('CBE DEVS / INTELLIGENCE',$smallFont,$gold,80,54)
  $drawing.DrawString('THE VISSION.',$brandFont,$light,72,105)
  $drawing.FillRectangle($gold,80,220,1040,3)
  $drawing.DrawString('AI news for engineers.',$headingFont,$light,76,266)
  $drawing.DrawString('Models · Agents · Research · Developer tools',$bodyFont,$muted,80,355)
  $drawing.DrawString('Source-linked updates. Open feeds. Searchable archives.',$smallFont,$muted,80,501)
  $drawing.DrawString('jayaragul.github.io/THE_VISSION',$smallFont,$gold,80,553)
  $bitmap.Save($destination,[System.Drawing.Imaging.ImageFormat]::Png)
} finally {
  foreach($resource in @($smallFont,$bodyFont,$headingFont,$brandFont,$muted,$gold,$light,$drawing,$bitmap)){$resource.Dispose()}
}
Write-Output 'Generated 1200 x 630 social-card.png'
