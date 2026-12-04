import {ICONS} from './icons.js';
import {getStroke} from './lib/freehand.mjs';
import * as pdfjsLib from './lib/pdf.min.mjs';
pdfjsLib.GlobalWorkerOptions.workerSrc = './lib/pdf.worker.min.mjs';

/* ================= utils ================= */
const $ = (s, r = document) => r.querySelector(s);
const h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ''}</svg>`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = v => Math.round(v * 100) / 100;
const fmtDate = t => new Date(t).toLocaleDateString(LANG === 'en' ? 'en-GB' : 'fr-FR', {day:'numeric', month:'short', year:'numeric'});
const fmtSize = b => b < 1024 ? b + ' o' : b < 1048576 ? Math.round(b / 1024) + ' Ko' : (b / 1048576).toFixed(1) + ' Mo';
const extOf = n => ((n.match(/\.([a-z0-9]+)$/i) || [])[1] || '').toLowerCase();
const MIME = {pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',heic:'image/heic',txt:'text/plain',md:'text/markdown',csv:'text/csv',json:'application/json',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',ppt:'application/vnd.ms-powerpoint',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',xls:'application/vnd.ms-excel',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',odt:'application/vnd.oasis.opendocument.text',odp:'application/vnd.oasis.opendocument.presentation',mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav',ogg:'audio/ogg',mp4:'video/mp4',webm:'video/webm',zip:'application/zip'};
const LS = {get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }};
let toastT;
function toast(msg, ms = 2200) {
  let t = $('.toast'); if (!t) { t = h('<div class="toast glass"></div>'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}

/* ================= base de données ================= */
const DB = {
  db: null,
  open() { return new Promise((res, rej) => { const r = indexedDB.open('cours', 1); r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('items', {keyPath:'id'}); d.createObjectStore('blobs'); d.createObjectStore('docs'); }; r.onsuccess = () => { this.db = r.result; res(); }; r.onerror = () => rej(r.error); }); },
  tx(store, mode, fn) { return new Promise((res, rej) => { const t = this.db.transaction(store, mode); const r = fn(t.objectStore(store)); let out; if (r) r.onsuccess = () => out = r.result; t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); },
  get(s, k) { return this.tx(s, 'readonly', o => o.get(k)); },
  put(s, v, k) { return this.tx(s, 'readwrite', o => k === undefined ? o.put(v) : o.put(v, k)); },
  del(s, k) { return this.tx(s, 'readwrite', o => o.delete(k)); },
  all(s) { return this.tx(s, 'readonly', o => o.getAll()); },
};

/* ================= modales ================= */
const Modal = {
  stack: [],
  open(el, {sheet = false, onClose} = {}) {
    const wrap = h(`<div class="modal-wrap ${sheet ? 'sheet' : ''}"><div class="modal-bg"></div></div>`);
    el.classList.add('modal', 'glass'); wrap.appendChild(el); $('#overlay').appendChild(wrap);
    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('show')));
    wrap.querySelector('.modal-bg').onclick = () => this.close();
    const m = {wrap, onClose}; this.stack.push(m); return m;
  },
  close() {
    const m = this.stack.pop(); if (!m) return false;
    m.wrap.classList.remove('show'); setTimeout(() => m.wrap.remove(), 220); m.onClose && m.onClose(); return true;
  },
};
function promptDlg(title, value = '', ok = 'OK') {
  return new Promise(res => {
    const el = h(`<div class="dlg"><h3>${esc(title)}</h3><input class="inp" value="${esc(value)}"><div class="row"><button class="btn ghost" data-a="c">Annuler</button><button class="btn pri" data-a="o">${esc(ok)}</button></div></div>`);
    let done = false; Modal.open(el, {onClose: () => { if (!done) res(null); }});
    const inp = el.querySelector('input'); setTimeout(() => { inp.focus(); inp.select(); }, 80);
    const fin = () => { done = true; res(inp.value.trim() || null); Modal.close(); };
    el.querySelector('[data-a=c]').onclick = () => Modal.close();
    el.querySelector('[data-a=o]').onclick = fin;
    inp.onkeydown = e => { if (e.key === 'Enter') fin(); };
  });
}
function confirmDlg(title, text, ok = 'Confirmer', danger = true) {
  return new Promise(res => {
    const el = h(`<div class="dlg"><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="row"><button class="btn ghost" data-a="c">Annuler</button><button class="btn ${danger ? 'danger' : 'pri'}" data-a="o">${esc(ok)}</button></div></div>`);
    let done = false; Modal.open(el, {onClose: () => { if (!done) res(false); }});
    el.querySelector('[data-a=c]').onclick = () => Modal.close();
    el.querySelector('[data-a=o]').onclick = () => { done = true; res(true); Modal.close(); };
  });
}
// acts: [{icon,label,fn,danger,toggle}]
function menuSheet(title, acts) {
  const el = h(`<div class="dlg">${title ? `<div class="sheet-title">${esc(title)}</div>` : ''}</div>`);
  acts.forEach(a => {
    if (!a) return;
    const b = h(`<button class="mi ${a.danger ? 'danger' : ''}">${ic(a.icon)}<span>${esc(a.label)}</span>${a.toggle !== undefined ? `<span class="tog ${a.toggle ? 'on' : ''}"></span>` : ''}</button>`);
    b.onclick = () => { if (a.toggle !== undefined) { a.toggle = !a.toggle; b.querySelector('.tog').classList.toggle('on', a.toggle); a.fn(a.toggle); return; } Modal.close(); setTimeout(() => a.fn(), 10); };
    el.appendChild(b);
  });
  Modal.open(el, {sheet: true});
}

