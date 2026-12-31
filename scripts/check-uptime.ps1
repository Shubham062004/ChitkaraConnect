# Run under the signed-in user's Windows PowerShell session.
[CmdletBinding()]
param([switch]$TestDelivery)

$ErrorActionPreference = 'Stop'
$uri = 'https://api.github.com/repos/Shubham062004/ChitkaraConnect/actions/workflows/uptime.yml/runs?branch=main&status=completed&per_page=1'
try {
    $result = Invoke-RestMethod -Uri $uri -TimeoutSec 25 -Headers @{ 'User-Agent' = 'ChitConnect-Uptime' }
    $latest = $result.workflow_runs | Select-Object -First 1
    if (-not $latest.id) { throw 'Missing workflow run' }
    $age = [DateTimeOffset]::UtcNow - [DateTimeOffset]::Parse($latest.updated_at)
    if ($latest.conclusion -ne 'success') {
        $message = 'The hosted uptime check failed. Inspect Production uptime in GitHub Actions.'
    } elseif ($age.TotalHours -gt 4) {
        $message = 'No completed uptime check in four hours. Check the GitHub Actions schedule.'
    } else {
        $message = ''
    }
} catch {
    if ($TestDelivery) { throw 'Could not verify the hosted uptime source.' }
    $message = 'Cannot retrieve the uptime check. Verify connectivity and GitHub Actions.'
}

if ($TestDelivery) {
    $message = 'Monitoring test only. The hosted check was retrieved. No action required.'
} elseif (-not $message) {
    Write-Output 'Hosted uptime check is healthy.'
    exit 0
}

$null = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
$null = [Windows.UI.Notifications.ToastNotification, Windows.UI.Notifications, ContentType = WindowsRuntime]
$null = [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime]
$null = [Windows.UI.Notifications.ToastNotificationHistory, Windows.UI.Notifications, ContentType = WindowsRuntime]
$null = [Windows.UI.Notifications.NotificationSetting, Windows.UI.Notifications, ContentType = WindowsRuntime]
$appId = (Get-StartApps | Where-Object Name -eq 'Windows PowerShell' | Select-Object -First 1).AppID
if (-not $appId) { throw 'No Windows PowerShell notification identity.' }
$xml = New-Object Windows.Data.Xml.Dom.XmlDocument
$xml.LoadXml("<toast><visual><binding template='ToastGeneric'><text>ChitConnect uptime</text><text>$message</text></binding></visual></toast>")
$toast = [Windows.UI.Notifications.ToastNotification]::new($xml)
$toast.Group = 'ChitConnect'
$toast.Tag = if ($TestDelivery) { [guid]::NewGuid().ToString('N').Substring(0, 16) } else { 'uptime' }
$sender = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($appId)
if ($null -ne $sender.Setting -and $sender.Setting.ToString() -ne 'Enabled') { throw 'Windows notifications are disabled.' }
$sender.Show($toast)
for ($attempt = 0; $attempt -lt 15; $attempt++) {
    Start-Sleep -Milliseconds 500
    $history = [Windows.UI.Notifications.ToastNotificationManager]::History.GetHistory($appId)
    if ($history | Where-Object { $_.Group -eq $toast.Group -and $_.Tag -eq $toast.Tag -and $_.Content.GetXml().Contains($message) }) {
        Write-Output 'Verified ChitConnect delivery in Windows notification history.'
        exit 0
    }
}
throw 'Windows did not confirm notification delivery.'
