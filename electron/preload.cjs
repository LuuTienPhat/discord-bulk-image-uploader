const { contextBridge, ipcRenderer } = require("electron");

const meta = ipcRenderer.sendSync("app:get-meta") || {
  version: "1.0.0",
  canAutoInstall: false,
};

contextBridge.exposeInMainWorld("desktopApp", {
  isElectron: true,
  platform: process.platform,
  version: meta.version,
  canAutoInstall: Boolean(meta.canAutoInstall),
  openDataDir: () => ipcRenderer.invoke("app:open-data-dir"),
  setTitle: (title) => {
    if (typeof title === "string" && title.trim()) {
      ipcRenderer.send("app:set-title", title.trim());
    }
  },
  updater: {
    getState: () => ipcRenderer.invoke("updater:get-state"),
    syncPrefs: (prefs) => ipcRenderer.invoke("updater:sync-prefs", prefs),
    checkForUpdates: () => ipcRenderer.invoke("updater:check"),
    downloadUpdate: () => ipcRenderer.invoke("updater:download"),
    quitAndInstall: () => ipcRenderer.invoke("updater:quit-and-install"),
    onStateChange: (callback) => {
      const listener = (_event, state) => {
        callback(state);
      };
      ipcRenderer.on("updater:state", listener);
      return () => {
        ipcRenderer.removeListener("updater:state", listener);
      };
    },
  },
});
