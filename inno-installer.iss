; Script generated for Inno Setup Compiler 6.x
; Builds a professional standalone Windows .EXE Setup Installer for Hesba POS Systems
; Architect: Eng. Mohamed Nabil (01151586158)

#define MyAppName "Hesba POS"
#define MyAppArabicName "منظومة حِسبة لإدارة نقاط البيع والأعمال"
#define MyAppVersion "2026.4"
#define MyAppPublisher "Hesba POS Systems - م. محمد نبيل"
#define MyAppURL "https://hesba-pos.com"
#define MyAppExeName "Hesba-POS-Portable-2026.exe"

[Setup]
AppId={{E72F18A9-9C33-4D88-B1F9-32A4616FD3EE}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL={#MyAppURL}
DefaultDirName={autopf}\HesbaPOS
DefaultGroupName={#MyAppArabicName}
DisableProgramGroupPage=yes
LicenseFile=public\privacy-policy.html
OutputDir=dist-installer
OutputBaseFilename=Hesba-POS-Setup-v2026
SetupIconFile=public\favicon.ico
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
ArchitecturesInstallIn64BitMode=x64
PrivilegesRequired=lowest
UninstallDisplayIcon={app}\{#MyAppExeName}
UninstallDisplayName={#MyAppArabicName}

[Languages]
Name: "arabic"; MessagesFile: "compiler:Languages\Arabic.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked
Name: "startupicon"; Description: "تشغيل النظام تلقائياً مع فتح الويندوز (أجهزة الكاشير)"; GroupDescription: "خيارات التشغيل:"

[Files]
Source: "dist-electron\Hesba-POS-Portable-2026.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "hesba-client-config.json"; DestDir: "{app}"; Flags: ignoreversion skipifsourcedoesntexist

[Icons]
Name: "{group}\{#MyAppArabicName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{group}\{cm:UninstallProgram,{#MyAppName}}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppArabicName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon
Name: "{userstartup}\{#MyAppArabicName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: startupicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent
