$WSH = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcut = $WSH.CreateShortcut("$desktop\GitHub Uploader.lnk")
$shortcut.TargetPath = "cmd.exe"
$shortcut.Arguments = "/c cd /d `"$pwd`" && upload_to_github.bat"
$shortcut.WorkingDirectory = $pwd
$shortcut.Save()
Write-Host "Shortcut created on Desktop"