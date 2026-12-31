$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$form = New-Object System.Windows.Forms.Form
$form.Text = 'Kohomada.lk - secure Atlas setup'
$form.ClientSize = New-Object System.Drawing.Size(580, 270)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.TopMost = $true
$note = New-Object System.Windows.Forms.Label
$note.Location = New-Object System.Drawing.Point(18, 15)
$note.Size = New-Object System.Drawing.Size(540, 64)
$note.Text = 'In Atlas: Cluster0 > Connect > Drivers. Copy only the hostname between @ and / (for example cluster0.example.mongodb.net). Enter the password for kohomada_user below. Do not paste credentials into chat.'
$form.Controls.Add($note)
$hostLabel = New-Object System.Windows.Forms.Label
$hostLabel.Location = New-Object System.Drawing.Point(18, 88)
$hostLabel.Size = New-Object System.Drawing.Size(150, 22)
$hostLabel.Text = 'Cluster0 hostname'
$form.Controls.Add($hostLabel)
$hostBox = New-Object System.Windows.Forms.TextBox
$hostBox.Location = New-Object System.Drawing.Point(175, 85)
$hostBox.Size = New-Object System.Drawing.Size(380, 25)
$form.Controls.Add($hostBox)
$passwordLabel = New-Object System.Windows.Forms.Label
$passwordLabel.Location = New-Object System.Drawing.Point(18, 130)
$passwordLabel.Size = New-Object System.Drawing.Size(150, 22)
$passwordLabel.Text = 'kohomada_user password'
$form.Controls.Add($passwordLabel)
$passwordBox = New-Object System.Windows.Forms.TextBox
$passwordBox.Location = New-Object System.Drawing.Point(175, 127)
$passwordBox.Size = New-Object System.Drawing.Size(380, 25)
$passwordBox.UseSystemPasswordChar = $true
$form.Controls.Add($passwordBox)
$save = New-Object System.Windows.Forms.Button
$save.Text = 'Save securely'
$save.Location = New-Object System.Drawing.Point(405, 192)
$save.Size = New-Object System.Drawing.Size(150, 32)
$form.Controls.Add($save)
$form.AcceptButton = $save
$save.Add_Click({
  try {
    $atlasHost = $hostBox.Text.Trim().ToLowerInvariant()
    if ($atlasHost -notmatch '^[a-z0-9-]+\.[a-z0-9.-]+\.mongodb\.net$' -or !$passwordBox.Text.Length) {
      [System.Windows.Forms.MessageBox]::Show('Enter only the Atlas hostname and a nonempty database password.') | Out-Null
      return
    }
    $productionPath = Join-Path (Get-Location) '.env.production.local'
    if (!(Test-Path -LiteralPath $productionPath)) { throw 'Production env must be initialized first.' }
    $current = [System.IO.File]::ReadAllText($productionPath)
    $secretMatch = [regex]::Match($current, '(?m)^AUTH_SECRET=([a-f0-9]{96})\r?$')
    if (!$secretMatch.Success) { throw 'A generated production AUTH_SECRET is required.' }
    $encoded = [Uri]::EscapeDataString($passwordBox.Text)
    $connection = 'mongodb+srv://kohomada_user:' + $encoded + '@' + $atlasHost + '/kohomada?retryWrites=true&w=majority&authSource=admin&appName=Kohomada'
    # Preserve unrelated server configuration, including Cloudinary credentials.
    $preserved = [regex]::Replace($current, '(?m)^(MONGODB_URI|AUTH_SECRET)=[^\r\n]*(\r?\n|$)', '')
    $content = $preserved.TrimEnd() + "`nMONGODB_URI=$connection`nAUTH_SECRET=$($secretMatch.Groups[1].Value)`n"
    [System.IO.File]::WriteAllText($productionPath, $content, (New-Object System.Text.UTF8Encoding($false)))
    $passwordBox.Clear()
    $encoded = $null; $connection = $null; $content = $null; $current = $null
    [System.Windows.Forms.MessageBox]::Show('Saved .env.production.local. No credentials were printed. You can return to Codex.') | Out-Null
    $form.Close()
  } catch {
    [System.Windows.Forms.MessageBox]::Show('Could not save production configuration. Close this dialog and ask Codex to check the setup. No secrets were logged.') | Out-Null
  }
})
[void]$form.ShowDialog()
$form.Dispose()
