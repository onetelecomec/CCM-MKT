; Instalador por usuario (no pide permisos de administrador). Lo usa construir.js.
; Es pequeño: lleva solo la aplicación y descarga Electron, su motor, desde las publicaciones oficiales en GitHub.
; Si no hay cómo descargarlo, usa el .zip que esté junto al instalador. En ambos casos comprueba su huella SHA-256.
Unicode true
!include MUI2.nsh
!include WinVer.nsh
!include x64.nsh
!include StrFunc.nsh
${StrStr}
!define ZIP "electron-v${ELECTRON}-win32-x64.zip"
!define URL "https://github.com/electron/electron/releases/download/v${ELECTRON}/${ZIP}"
; Herramientas incluidas en Windows 10 y 11 (Sysnative: la carpeta de 64 bits vista desde un programa de 32).
; Van sin comillas porque su ruta no lleva espacios y cmd interpreta mal las comillas anidadas.
!define SIS "$WINDIR\Sysnative"
; Dentro del cmd de 64 bits esa carpeta especial no existe: ahí se usa System32.
!define S64 "$WINDIR\System32"
!define NOMBRE "Requerimientos de Marketing"
!define EXE "RequerimientosMKT.exe"
!define CLAVE "Software\Microsoft\Windows\CurrentVersion\Uninstall\RequerimientosMKT"
Name "${NOMBRE}"
OutFile "${SALIDA}"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\RequerimientosMKT"
SetCompressor /SOLID lzma
ShowInstDetails show
Var Motor
BrandingText "ONE Telecom"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=3082 "ProductName" "${NOMBRE}"
VIAddVersionKey /LANG=3082 "CompanyName" "ONE Telecom"
VIAddVersionKey /LANG=3082 "FileDescription" "Instalador de ${NOMBRE}"
VIAddVersionKey /LANG=3082 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=3082 "LegalCopyright" "ONE Telecom"
!define MUI_ICON "${ICONO}"
!define MUI_UNICON "${ICONO}"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${IMAGEN}"
!define MUI_FINISHPAGE_TITLE "La aplicación está lista"
!define MUI_FINISHPAGE_TEXT "Al abrirla, pega el enlace del sitio (termina en /exec), elige tu nombre y escribe tu clave.$\r$\n$\r$\nSe quedará junto al reloj y te avisará de cada requerimiento."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir ${NOMBRE}"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SpanishInternational"

!macro CERRAR
  nsExec::Exec 'taskkill /F /T /IM ${EXE}'
  Pop $0
  Sleep 800
!macroend

Function .onInit
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "Esta aplicación necesita Windows 10 u 11 de 64 bits." /SD IDOK
    Abort
  ${EndIf}
FunctionEnd

; Deja "si" en $0 si $Motor es el archivo oficial.
Function comprobar
  nsExec::ExecToStack '${SIS}\certutil.exe -hashfile "$Motor" SHA256'
  Pop $0
  Pop $1
  ${StrStr} $0 $1 "${HUELLA}"
  ${If} $0 != ""
    StrCpy $0 "si"
  ${EndIf}
FunctionEnd

Section
  InitPluginsDir
  StrCpy $Motor "$EXEDIR\${ZIP}"
  ${If} ${FileExists} "$Motor"
    DetailPrint "Comprobando el archivo que está junto al instalador…"
    Call comprobar
    StrCmp $0 "si" listo
  ${EndIf}
  StrCpy $Motor "$PLUGINSDIR\motor.zip"
  descargar:
    DetailPrint "Descargando el motor de la aplicación (unos 150 MB). Puede tardar varios minutos…"
    ExecWait '${SIS}\cmd.exe /c title Descargando, no cierres esta ventana & ${S64}\curl.exe -fL# --retry 3 -o "$Motor" ${URL}' $0
    StrCmp $0 "0" 0 fallo
    DetailPrint "Comprobando la descarga…"
    Call comprobar
    StrCmp $0 "si" listo
  fallo:
    Delete "$Motor"
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "No se pudo descargar el motor de la aplicación. Revisa tu conexión a internet e intenta otra vez.$\r$\n$\r$\nSi la red de la oficina lo bloquea, descarga este archivo desde otra red, ponlo junto al instalador y ábrelo de nuevo:$\r$\n${URL}" /SD IDCANCEL IDRETRY descargar
    SetErrorLevel 2
    Abort "No se instaló: faltó descargar el motor de la aplicación."
  listo:
  !insertmacro CERRAR
  RMDir /r "$INSTDIR"
  SetOutPath "$INSTDIR"
  DetailPrint "Instalando…"
  nsExec::Exec '${SIS}\tar.exe -xf "$Motor" -C "$INSTDIR"'
  Pop $0
  ${IfNot} ${FileExists} "$INSTDIR\electron.exe"
    SetErrorLevel 3
    Abort "No se instaló: no se pudieron copiar los archivos. Revisa que haya 500 MB libres en el disco."
  ${EndIf}
  Rename "$INSTDIR\electron.exe" "$INSTDIR\${EXE}"
  Delete "$INSTDIR\resources\default_app.asar"
  SetOutPath "$INSTDIR\resources\app"
  File ${ARCHIVOS}
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  CreateShortcut "$SMPROGRAMS\${NOMBRE}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\resources\app\icono.ico"
  CreateShortcut "$DESKTOP\${NOMBRE}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\resources\app\icono.ico"
  WriteRegStr HKCU "${CLAVE}" "DisplayName" "${NOMBRE}"
  WriteRegStr HKCU "${CLAVE}" "DisplayIcon" "$INSTDIR\resources\app\icono.ico"
  WriteRegStr HKCU "${CLAVE}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${CLAVE}" "Publisher" "ONE Telecom"
  WriteRegStr HKCU "${CLAVE}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegDWORD HKCU "${CLAVE}" "NoModify" 1
  WriteRegDWORD HKCU "${CLAVE}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  !insertmacro CERRAR
  Delete "$SMPROGRAMS\${NOMBRE}.lnk"
  Delete "$DESKTOP\${NOMBRE}.lnk"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "RequerimientosMKT"
  DeleteRegKey HKCU "${CLAVE}"
  RMDir /r "$APPDATA\Requerimientos de Marketing"
  RMDir /r "$INSTDIR"
SectionEnd
