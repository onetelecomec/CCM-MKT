; Instalador por usuario (no pide permisos de administrador). Lo usa construir.js.
Unicode true
!include MUI2.nsh
!define NOMBRE "Requerimientos de Marketing"
!define EXE "RequerimientosMKT.exe"
!define CLAVE "Software\Microsoft\Windows\CurrentVersion\Uninstall\RequerimientosMKT"
Name "${NOMBRE}"
OutFile "${SALIDA}"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\RequerimientosMKT"
SetCompressor /SOLID lzma
SetCompressorDictSize 64
BrandingText "ONE Telecom"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=3082 "ProductName" "${NOMBRE}"
VIAddVersionKey /LANG=3082 "CompanyName" "ONE Telecom"
VIAddVersionKey /LANG=3082 "FileDescription" "Instalador de ${NOMBRE}"
VIAddVersionKey /LANG=3082 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=3082 "LegalCopyright" "ONE Telecom"
!define MUI_ICON "${ICONO}"
!define MUI_UNICON "${ICONO}"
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

Section
  !insertmacro CERRAR
  RMDir /r "$INSTDIR"
  SetOutPath "$INSTDIR"
  File /r "${ORIGEN}/*"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  CreateShortcut "$SMPROGRAMS\${NOMBRE}.lnk" "$INSTDIR\${EXE}"
  CreateShortcut "$DESKTOP\${NOMBRE}.lnk" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${CLAVE}" "DisplayName" "${NOMBRE}"
  WriteRegStr HKCU "${CLAVE}" "DisplayIcon" "$INSTDIR\${EXE}"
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
