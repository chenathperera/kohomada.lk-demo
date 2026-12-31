# Masked entry of Cloudinary credentials. Values go to a local script through stdin and are never printed.
#   no switch       saves the website's own key in .env.local and .env.production.local
#   -FolderAccess   uses a Master Admin key once, to give the website's key access to its image folders
#   -SelfTest       tries the dialog with dummy values and changes nothing
param([switch]$SelfTest, [switch]$FolderAccess)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
if ($FolderAccess) {
  $title = 'Kohomada.lk - give the website its image folders'
  $explanation = 'Enter a Master Admin key of this Cloudinary account. It is used once, to give the key kohomada-lk access to the folder kohomada/businesses only. It is not saved, and no other key, folder or image is changed. Do not paste credentials into chat.'
  $captions = @('Cloud name', 'Admin API key (masked)', 'Admin API secret (masked)')
  $action = 'Give folder access'
  $worker = 'scripts/cloudinary-folder.mjs'
  $statusName = 'cloudinary-folder'
} else {
  $title = 'Kohomada.lk - secure Cloudinary credentials'
  $explanation = 'Enter the dedicated kohomada-lk API key and secret. Both fields are masked. This saves only the three Cloudinary variables in .env.local and .env.production.local, preserving MongoDB, authentication and other values. Do not paste credentials into chat.'
  $captions = @('Cloud name', 'API key (masked)', 'API secret (masked)')
  $action = 'Save credentials securely'
  $worker = 'scripts/save-cloudinary-env.mjs'
  $statusName = 'cloudinary'
}
New-Item -ItemType Directory -Path '.backup' -Force | Out-Null
$suffix = if ($SelfTest) { 'dialog-selftest' } else { 'setup-status' }
$statusPath = Join-Path (Get-Location) ".backup\$statusName-$suffix.json"
function Set-SetupStatus($state, $stage = '', $errorType = '') {
  @{ state = $state; stage = $stage; errorType = $errorType; updatedAt = [DateTime]::UtcNow.ToString('o') } | ConvertTo-Json | Set-Content -LiteralPath $statusPath
}
Set-SetupStatus 'awaiting-local-input'
$workspacePath = (Get-Location).Path
$nodeExecutable = (Get-Command node.exe -ErrorAction Stop).Source
# Load commands and protect files before entering the WinForms callback. Module autoloading
# is unavailable in some nested UI callbacks; setup errors must precede credential entry.
if (!$FolderAccess) {
  foreach ($relative in @('.env.local', '.env.production.local')) {
    $target = (Resolve-Path -LiteralPath $relative).Path
    # Read and write only the DACL; Set-Acl on a new FileSecurity object can require
    # SeSecurityPrivilege under Windows PowerShell 5.1 even for an owned file.
    $acl = [System.IO.File]::GetAccessControl($target, [System.Security.AccessControl.AccessControlSections]::Access)
    $acl.SetAccessRuleProtection($true, $false)
    foreach ($rule in $acl.GetAccessRules($true, $false, [System.Security.Principal.SecurityIdentifier])) { $acl.RemoveAccessRuleSpecific($rule) }
    $acl.AddAccessRule((New-Object System.Security.AccessControl.FileSystemAccessRule([System.Security.Principal.WindowsIdentity]::GetCurrent().User, 'FullControl', 'Allow')))
    $acl.AddAccessRule((New-Object System.Security.AccessControl.FileSystemAccessRule((New-Object System.Security.Principal.SecurityIdentifier('S-1-5-18')), 'FullControl', 'Allow')))
    [System.IO.File]::SetAccessControl($target, $acl)
  }
}
$form = New-Object System.Windows.Forms.Form
$form.Text = $title
$form.ClientSize = New-Object System.Drawing.Size(600, 310)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.TopMost = $true
$note = New-Object System.Windows.Forms.Label
$note.Location = New-Object System.Drawing.Point(18, 15)
$note.Size = New-Object System.Drawing.Size(560, 66)
$note.Text = $explanation
$form.Controls.Add($note)
$boxes = @()
for ($i = 0; $i -lt 3; $i++) {
  $label = New-Object System.Windows.Forms.Label
  $label.Location = New-Object System.Drawing.Point(18, (94 + 43 * $i))
  $label.Size = New-Object System.Drawing.Size(155, 25)
  $label.Text = $captions[$i]
  $form.Controls.Add($label)
  $box = New-Object System.Windows.Forms.TextBox
  $box.Location = New-Object System.Drawing.Point(175, (91 + 43 * $i))
  $box.Size = New-Object System.Drawing.Size(400, 25)
  if ($i -eq 0) { $box.Text = 'dgyuyhmhc'; $box.ReadOnly = $true; $box.TabStop = $false }
  else { $box.UseSystemPasswordChar = $true }
  $form.Controls.Add($box)
  $boxes += $box
}
$save = New-Object System.Windows.Forms.Button
$save.Location = New-Object System.Drawing.Point(365, 242)
$save.Size = New-Object System.Drawing.Size(210, 34)
$save.Text = $action
$form.Controls.Add($save)
$form.AcceptButton = $save
$save.Add_Click({
  $child = $null
  $reason = ''
  $stage = 'validation'
  try {
    if ($boxes[1].Text.Trim() -notmatch '^\d{8,64}$' -or $boxes[2].Text.Trim() -notmatch '^[A-Za-z0-9_-]{8,512}$') {
      [void][System.Windows.Forms.MessageBox]::Show($form, 'Enter the numeric API key and the API secret from Cloudinary. Do not include quotes or spaces.'); return
    }
    $save.Enabled = $false
    $save.Text = 'Working...'
    $form.Refresh()
    $stage = 'process-preparation'
    $start = New-Object System.Diagnostics.ProcessStartInfo
    $start.FileName = $nodeExecutable
    $start.Arguments = $worker
    if ($SelfTest) { $start.Arguments += ' --check' }
    $start.WorkingDirectory = $workspacePath
    $start.UseShellExecute = $false
    $start.CreateNoWindow = $true
    $start.RedirectStandardInput = $true
    $start.RedirectStandardOutput = $true
    $start.RedirectStandardError = $true
    $child = New-Object System.Diagnostics.Process
    $child.StartInfo = $start
    $stage = 'process-start'
    [void]$child.Start()
    $stage = 'credential-transfer'
    $payload = @{ CLOUDINARY_CLOUD_NAME = 'dgyuyhmhc'; CLOUDINARY_API_KEY = $boxes[1].Text.Trim(); CLOUDINARY_API_SECRET = $boxes[2].Text.Trim() } | ConvertTo-Json -Compress
    $child.StandardInput.Write($payload)
    $child.StandardInput.Close()
    $payload = $null
    $boxes[1].Clear(); $boxes[2].Clear()
    # Both workers write one plain sentence without any credential in it, so it is safe to show.
    $output = $child.StandardOutput.ReadToEnd()
    $errors = $child.StandardError.ReadToEnd()
    $stage = 'writer-completion'
    $child.WaitForExit()
    if ($child.ExitCode -ne 0) { $reason = $errors.Trim(); throw 'The local script reported a problem.' }
    Set-SetupStatus 'completed'
    if (!$SelfTest) { [void][System.Windows.Forms.MessageBox]::Show($form, "Done. $($output.Trim())") }
    $form.Close()
  } catch {
    Set-SetupStatus 'failed' $stage $_.Exception.GetType().FullName
    if ($SelfTest) { $form.Close() }
    else { [void][System.Windows.Forms.MessageBox]::Show($form, "This did not finish. $reason`n`nNothing you typed was logged. You can try again here.") }
  } finally {
    if ($child) { $child.Dispose() }
    $save.Text = $action
    $save.Enabled = $true
  }
})
if ($SelfTest) {
  $form.Opacity = 0
  $form.ShowInTaskbar = $false
  $boxes[1].Text = '12345678901'
  $boxes[2].Text = 'unit_test_secret'
  $form.Add_Shown({ $save.PerformClick() })
}
$form.Add_FormClosed({
  $boxes[1].Clear(); $boxes[2].Clear()
  $status = Get-Content -LiteralPath $statusPath -Raw | ConvertFrom-Json
  if ($status.state -eq 'awaiting-local-input') { Set-SetupStatus 'cancelled' }
})
[void]$form.ShowDialog()
$form.Dispose()
