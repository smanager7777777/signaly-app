/* СИГНАЛЫ — ЦУ-1: что странице можно от программы: найти центр, узнать версию и свёрнуто ли окно, положить файл игры в свою папку
   и открыть её (ЦУ-3). Больше ничего (сеть — обычный WebSocket страницы). */
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('sgDesk', {
  // ЦУ-2: окно свёрнуто (false) или снова на экране (true) — свёрнутое экраны телефонов не просит
  seen: (fn) => { ipcRenderer.on('seen', (e, v) => fn(v === true)); },
  find: (skip) => ipcRenderer.invoke('find', Array.isArray(skip) ? skip.map(String).slice(0, 20) : []),
  // ЦУ-3: журнал и состояние игры — в «Документы/СИГНАЛЫ Пульт»; kind 'copy' — копия по времени (хранятся последние)
  save: (name, text, kind) => ipcRenderer.invoke('save', String(name), String(text), String(kind || '')),
  folder: () => ipcRenderer.invoke('folder'),
  version: process.argv.filter((a) => a.startsWith('--sg-version=')).map((a) => a.slice(13))[0] || '',
});
