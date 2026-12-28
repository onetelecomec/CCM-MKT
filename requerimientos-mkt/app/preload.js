const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('escritorio', {
  inicio: () => ipcRenderer.invoke('inicio'),
  usuarios: sitio => ipcRenderer.invoke('usuarios', sitio),
  entrar: d => ipcRenderer.invoke('entrar', d)
});
