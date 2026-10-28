' ==============================================================================
' Hesba POS Silent Background Launcher (VBScript)
' Runs the cashier kiosk without showing any ugly black command prompt window!
' Place in Windows Startup folder (shell:startup) for automatic launch on boot.
' ==============================================================================

Set WshShell = CreateObject("WScript.Shell")
strPath = WshShell.CurrentDirectory & "\scripts\run-kiosk.bat"

If Not CreateObject("Scripting.FileSystemObject").FileExists(strPath) Then
    strPath = "run-kiosk.bat"
End If

' 0 = Hide window completely, False = Do not wait for script to terminate
WshShell.Run """" & strPath & """", 0, False
Set WshShell = Nothing
