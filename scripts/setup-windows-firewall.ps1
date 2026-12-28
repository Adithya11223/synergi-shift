# Allows SYNERGi Shift LAN Companion Server (TCP 47820) through Windows Defender Firewall (Private networks)
# Run in Administrator PowerShell if using the portable .exe build.

$RuleName = "SYNERGi Shift LAN Sync"
netsh advfirewall firewall delete rule name="$RuleName" | Out-Null
netsh advfirewall firewall add rule name="$RuleName" dir=in action=allow protocol=TCP localport=47820 profile=private
Write-Host "Firewall rule '$RuleName' enabled for TCP port 47820 (Private Wi-Fi)." -ForegroundColor Green
