param([string]$Path, [string]$Out)
$xl = New-Object -ComObject Excel.Application
$xl.Visible = $false; $xl.DisplayAlerts = $false
try {
  $wb = $xl.Workbooks.Open($Path)
  $xl.CalculateFull()
  $ws = $wb.Worksheets.Item($wb.Worksheets.Count)
  $grid = @()
  foreach ($r in 1..45) {
    $line = @()
    foreach ($c in 1..19) { $line += , $ws.Cells.Item($r, $c).Value2 }
    $grid += , $line
  }
  $wb.Close($false)
  ConvertTo-Json -InputObject $grid -Depth 4 -Compress | Set-Content -Path $Out -Encoding UTF8
} finally { $xl.Quit() }
