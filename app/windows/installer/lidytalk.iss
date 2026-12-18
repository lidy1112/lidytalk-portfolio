#ifndef AppVersion
  #define AppVersion "1.2.16"
#endif

[Setup]
AppId={{8D65E3F9-9E93-4F8B-A1A7-3E4E5A91C201}
AppName=LidyTalk
AppVersion={#AppVersion}
AppPublisher=com.lidy
AppPublisherURL=https://lidytalk.com
AppSupportURL=https://lidytalk.com
AppUpdatesURL=https://lidytalk.com
DefaultDirName={autopf}\LidyTalk
DefaultGroupName=LidyTalk
AllowNoIcons=yes
OutputDir=..\..\build\windows\installer
OutputBaseFilename=LidyTalk-Windows-Setup
SetupIconFile=..\runner\resources\app_icon.ico
UninstallDisplayIcon={app}\lidytalk.exe
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "..\..\build\windows\x64\runner\Release\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\LidyTalk"; Filename: "{app}\lidytalk.exe"
Name: "{group}\{cm:UninstallProgram,LidyTalk}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\LidyTalk"; Filename: "{app}\lidytalk.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\lidytalk.exe"; Description: "{cm:LaunchProgram,LidyTalk}"; Flags: nowait postinstall skipifsilent
