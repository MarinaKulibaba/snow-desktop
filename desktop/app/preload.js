const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('snowAPI', {
  onDesktop: (cb) => ipcRenderer.on('desktop', (_e, d) => cb(d)),
  onCmd: (cb) => ipcRenderer.on('cmd', (_e, c, a) => cb(c, a)),
  setInteractive: (b) => ipcRenderer.send('interactive', b),
  setMode: (m) => ipcRenderer.send('mode', m),
});
