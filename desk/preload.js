/* СИГНАЛЫ — ЦУ-1: что странице можно от программы: найти центр и узнать версию. Больше ничего (сеть — обычный WebSocket страницы). */
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('sgDesk', {
  find: (skip) => ipcRenderer.invoke('find', Array.isArray(skip) ? skip.map(String).slice(0, 20) : []),
  version: process.argv.filter((a) => a.startsWith('--sg-version=')).map((a) => a.slice(13))[0] || '',
});
