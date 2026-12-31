$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Path '.backup' -Force | Out-Null
$statusPath = Join-Path (Get-Location) '.backup\production-admin-status.json'
@{ state = 'awaiting-local-input'; updatedAt = [DateTime]::UtcNow.ToString('o') } | ConvertTo-Json | Set-Content -LiteralPath $statusPath
$form = New-Object System.Windows.Forms.Form
$form.Text = 'Kohomada.lk - secure production admin'
$form.ClientSize = New-Object System.Drawing.Size(560, 290)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.TopMost = $true
$note = New-Object System.Windows.Forms.Label
$note.Location = New-Object System.Drawing.Point(18, 15)
$note.Size = New-Object System.Drawing.Size(520, 52)
$note.Text = 'Create your permanent admin in the kohomada Atlas database. Passwords stay in memory and are hashed by the existing create-admin script. Enter 12 or more characters, at most 72 UTF-8 bytes.'
$form.Controls.Add($note)
$boxes = @()
$captions = @('Admin email', 'Password', 'Repeat password')
for ($i = 0; $i -lt 3; $i++) {
  $label = New-Object System.Windows.Forms.Label
  $label.Location = New-Object System.Drawing.Point(18, (82 + 43 * $i))
  $label.Size = New-Object System.Drawing.Size(145, 24)
  $label.Text = $captions[$i]
  $form.Controls.Add($label)
  $box = New-Object System.Windows.Forms.TextBox
  $box.Location = New-Object System.Drawing.Point(170, (79 + 43 * $i))
  $box.Size = New-Object System.Drawing.Size(365, 25)
  if ($i -gt 0) { $box.UseSystemPasswordChar = $true }
  $form.Controls.Add($box)
  $boxes += $box
}
$save = New-Object System.Windows.Forms.Button
$save.Location = New-Object System.Drawing.Point(355, 225)
$save.Size = New-Object System.Drawing.Size(180, 32)
$save.Text = 'Create production admin'
$form.Controls.Add($save)
$form.AcceptButton = $save
$save.Add_Click({
  $child = $null
  try {
    $email = $boxes[0].Text.Trim().ToLowerInvariant()
    $password = $boxes[1].Text
    if ($email -notmatch '^[^\s@]+@[^\s@]+\.[^\s@]+$') {
      [void][System.Windows.Forms.MessageBox]::Show('Enter a valid admin email.'); return
    }
    if ($password.Length -lt 12 -or [Text.Encoding]::UTF8.GetByteCount($password) -gt 72 -or $password -match '[\r\n]' -or $password -ne $boxes[2].Text) {
      [void][System.Windows.Forms.MessageBox]::Show('Passwords must match, contain at least 12 characters, and use no more than 72 UTF-8 bytes.'); return
    }
    $save.Enabled = $false
    $form.UseWaitCursor = $true
    $start = New-Object System.Diagnostics.ProcessStartInfo
    $start.FileName = (Get-Command node.exe -ErrorAction Stop).Source
    $start.Arguments = 'scripts/create-admin.mjs --env=.env.production.local'
    $start.WorkingDirectory = (Get-Location).Path
    $start.UseShellExecute = $false
    $start.CreateNoWindow = $true
    $start.RedirectStandardInput = $true
    $start.RedirectStandardOutput = $true
    $start.RedirectStandardError = $true
    $child = New-Object System.Diagnostics.Process
    $child.StartInfo = $start
    [void]$child.Start()
    $child.StandardInput.WriteLine($email)
    $child.StandardInput.WriteLine($password)
    $child.StandardInput.WriteLine($password)
    $child.StandardInput.Close()
    $password = $null; $email = $null
    $resultOutput = $child.StandardOutput.ReadToEnd()
    $resultError = $child.StandardError.ReadToEnd()
    $child.WaitForExit()
    $succeeded = $child.ExitCode -eq 0
    @{ state = $(if ($succeeded) { 'completed' } else { 'failed' }); exitCode = $child.ExitCode; updatedAt = [DateTime]::UtcNow.ToString('o') } | ConvertTo-Json | Set-Content -LiteralPath $statusPath
    $boxes[1].Clear(); $boxes[2].Clear()
    if ($succeeded) {
      [void][System.Windows.Forms.MessageBox]::Show('Production admin created successfully. Return to Codex. No credentials were saved locally or printed.')
      $form.Close()
    } elseif ($resultOutput.Contains('This admin already exists.')) {
      [void][System.Windows.Forms.MessageBox]::Show('An admin already exists with that email. Nothing was changed. Use a different email, or run create-admin:production locally if you intentionally want to reset its password.')
    } else {
      [void][System.Windows.Forms.MessageBox]::Show('Admin creation did not complete. No credentials were logged. Return to Codex to check the connection before retrying.')
    }
    $resultOutput = $null; $resultError = $null
  } catch {
    @{ state = 'failed'; updatedAt = [DateTime]::UtcNow.ToString('o') } | ConvertTo-Json | Set-Content -LiteralPath $statusPath
    [void][System.Windows.Forms.MessageBox]::Show('The local admin script could not complete. No credentials were logged. Return to Codex for help.')
  } finally {
    if ($child) { $child.Dispose() }
    $password = $null; $email = $null
    $save.Enabled = $true
    $form.UseWaitCursor = $false
  }
})
[void]$form.ShowDialog()
$form.Dispose()
