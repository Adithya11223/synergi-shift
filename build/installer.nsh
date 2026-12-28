; Custom NSIS rules for SYNERGi Shift Windows Installer
; Allows local Wi-Fi phone pairing & transfers on TCP port 47820

!macro customInstall
  nsExec::ExecToLog '"$SYSDIR\netsh.exe" advfirewall firewall delete rule name="SYNERGi Shift LAN Sync"'
  nsExec::ExecToLog '"$SYSDIR\netsh.exe" advfirewall firewall add rule name="SYNERGi Shift LAN Sync" dir=in action=allow protocol=TCP localport=47820 profile=private'
!macroend

!macro customUnInstall
  nsExec::ExecToLog '"$SYSDIR\netsh.exe" advfirewall firewall delete rule name="SYNERGi Shift LAN Sync"'
!macroend
