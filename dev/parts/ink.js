/* ================= éditeur ================= */
const PW = 794, PH = 1123, MM = PW / 210;
const PAPER = {
  light: {bg: '#fbfbf9', line: 'rgba(90,120,190,.28)', line2: 'rgba(120,90,190,.55)', margin: 'rgba(220,70,70,.55)', dot: 'rgba(60,60,75,.38)', pno: 'rgba(0,0,0,.3)'},
  dark: {bg: '#2a2b2f', line: 'rgba(255,255,255,.08)', line2: 'rgba(255,255,255,.18)', margin: 'rgba(240,110,110,.45)', dot: 'rgba(255,255,255,.22)', pno: 'rgba(255,255,255,.3)'},
};
const TEMPLATES = [['blank', 'Vierge'], ['lines', 'Lignes'], ['seyes', 'Seyès'], ['grid', 'Petits carreaux'], ['dots', 'Points']];
const PEN_COLORS = ['#1f2023', '#2563eb', '#dc2626', '#16a34a', '#9333ea', '#ea580c', '#0891b2', '#db2777', '#78716c', '#ececee'];
const HL_COLORS = ['#facc15', '#4ade80', '#f472b6', '#60a5fa', '#fb923c', '#c084fc', '#2dd4bf'];
const TOOLS = [['pen', 'pen-line', 'Stylo'], ['hl', 'highlighter', 'Surligneur'], ['eraser', 'eraser', 'Gomme'], ['lasso', 'lasso', 'Lasso (sélection)'], ['text', 'type', 'Texte'], ['shape', 'square', 'Formes'], ['image', 'image', 'Image'], ['hand', 'hand', 'Défiler']];
const SHAPES = [['line', 'minus'], ['arrow', 'move-up-right'], ['rect', 'square'], ['ellipse', 'circle']];
const tools = Object.assign({pen: {c: '#1f2023', w: 3}, hl: {c: '#facc15', w: 20}, eraser: {w: 18}, text: {c: '#1f2023', s: 22}, shape: {c: '#2563eb', w: 3, k: 'rect'}}, LS.get('tools', {}));
let stylusOnly = LS.get('stylusOnly', false);
const newNotePage = bg => ({bg, strokes: [], texts: [], imgs: []});
const pathCache = new WeakMap();
let E = null;

function drawTemplate(ctx, kind, w, h, pp) {
  ctx.fillStyle = pp.bg; ctx.fillRect(0, 0, w, h);
  ctx.lineWidth = 1;
  if (kind === 'lines') {
    ctx.strokeStyle = pp.line; ctx.beginPath();
    for (let y = 120; y < h - 40; y += 32) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke(); ctx.strokeStyle = pp.margin; ctx.beginPath(); ctx.moveTo(90, 0); ctx.lineTo(90, h); ctx.stroke();
  } else if (kind === 'grid') {
    const s = 5 * MM; ctx.strokeStyle = pp.line; ctx.lineWidth = .8; ctx.beginPath();
    for (let x = s; x < w; x += s) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = s; y < h; y += s) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  } else if (kind === 'dots') {
    ctx.fillStyle = pp.dot; const s = 6 * MM;
    for (let x = s; x < w; x += s) for (let y = s; y < h; y += s) { ctx.beginPath(); ctx.arc(x, y, 1.4, 0, 6.283); ctx.fill(); }
  } else if (kind === 'seyes') {
    const sm = 2 * MM, big = 8 * MM, y0 = 22 * MM, mx = 32 * MM;
    for (let i = 0, y = y0; y < h - 8 * MM; i++, y += sm) {
      ctx.strokeStyle = i % 4 === 0 ? pp.line2 : pp.line; ctx.lineWidth = i % 4 === 0 ? 1 : .7;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.strokeStyle = pp.line2; ctx.lineWidth = .7; ctx.beginPath();
    for (let x = mx + big; x < w; x += big) { ctx.moveTo(x, y0); ctx.lineTo(x, h - 8 * MM - sm); }
    ctx.stroke(); ctx.strokeStyle = pp.margin; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(mx, 0); ctx.lineTo(mx, h); ctx.stroke();
  }
}
function outlineToPath(o) {
  if (!o.length) return new Path2D();
  let d = `M${o[0][0].toFixed(2)},${o[0][1].toFixed(2)}Q`;
  for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length]; d += `${a[0].toFixed(2)},${a[1].toFixed(2)} ${((a[0] + b[0]) / 2).toFixed(2)},${((a[1] + b[1]) / 2).toFixed(2)} `; }
  return new Path2D(d + 'Z');
}
function penOutline(s, last) {
  const pts = []; const a = s.p; for (let i = 0; i < a.length; i += 3) pts.push([a[i], a[i + 1], a[i + 2]]);
  return getStroke(pts, {size: s.w, thinning: s.pr ? .6 : .5, smoothing: .55, streamline: .42, simulatePressure: !s.pr, last, start: {cap: true}, end: {cap: true}});
}
function polyPath(s) {
  const P = new Path2D(), a = s.p;
  P.moveTo(a[0], a[1]);
  if (a.length <= 3) { P.lineTo(a[0] + .1, a[1]); return P; }
  for (let i = 3; i < a.length - 3; i += 3) P.quadraticCurveTo(a[i], a[i + 1], (a[i] + a[i + 3]) / 2, (a[i + 1] + a[i + 4]) / 2);
  P.lineTo(a[a.length - 3], a[a.length - 2]); return P;
}
function shapePath(s) {
  const P = new Path2D(), {x1, y1, x2, y2} = s;
  if (s.k === 'line' || s.k === 'arrow') {
    P.moveTo(x1, y1); P.lineTo(x2, y2);
    if (s.k === 'arrow') { const a = Math.atan2(y2 - y1, x2 - x1), L = Math.max(12, s.w * 4.5); P.moveTo(x2 - L * Math.cos(a - .42), y2 - L * Math.sin(a - .42)); P.lineTo(x2, y2); P.lineTo(x2 - L * Math.cos(a + .42), y2 - L * Math.sin(a + .42)); }
  } else if (s.k === 'rect') P.rect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
  else P.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, Math.PI * 2);
  return P;
}
function drawStroke(ctx, s, live) {
  if (s.t === 'hl') { ctx.save(); ctx.globalAlpha = .36; ctx.strokeStyle = s.c; ctx.lineWidth = s.w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(polyPath(s)); ctx.restore(); return; }
  if (s.t === 'shape') { ctx.save(); ctx.strokeStyle = s.c; ctx.lineWidth = s.w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(shapePath(s)); ctx.restore(); return; }
  let P = live ? null : pathCache.get(s);
  if (!P) { P = outlineToPath(penOutline(s, !live)); if (!live) pathCache.set(s, P); }
  ctx.fillStyle = s.c; ctx.fill(P);
}
function strokePts(s) {
  if (s.t !== 'shape') { const o = []; for (let i = 0; i < s.p.length; i += 3) o.push(s.p[i], s.p[i + 1]); return o; }
  const {x1, y1, x2, y2} = s, o = [];
  if (s.k === 'ellipse') { for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; o.push((x1 + x2) / 2 + Math.cos(a) * Math.abs(x2 - x1) / 2, (y1 + y2) / 2 + Math.sin(a) * Math.abs(y2 - y1) / 2); } }
  else if (s.k === 'rect') { const c = [[x1, y1], [x2, y1], [x2, y2], [x1, y2], [x1, y1]]; for (let k = 0; k < 4; k++) for (let i = 0; i < 10; i++) { const t = i / 10; o.push(c[k][0] + (c[k + 1][0] - c[k][0]) * t, c[k][1] + (c[k + 1][1] - c[k][1]) * t); } }
  else for (let i = 0; i <= 20; i++) o.push(x1 + (x2 - x1) * i / 20, y1 + (y2 - y1) * i / 20);
  return o;
}
function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = clamp(t, 0, 1); return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
function hitStroke(s, x, y, r) {
  const p = strokePts(s), rr = r + (s.w || 2) / 2;
  if (p.length === 2) return Math.hypot(p[0] - x, p[1] - y) < rr;
  for (let i = 0; i < p.length - 2; i += 2) if (segDist(x, y, p[i], p[i + 1], p[i + 2], p[i + 3]) < rr) return true;
  return false;
}
function pip(x, y, poly) { let c = false; for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) { const xi = poly[i], yi = poly[i + 1], xj = poly[j], yj = poly[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
function moveStroke(s, dx, dy) {
  if (s.t === 'shape') { s.x1 += dx; s.x2 += dx; s.y1 += dy; s.y2 += dy; }
  else for (let i = 0; i < s.p.length; i += 3) { s.p[i] = r2(s.p[i] + dx); s.p[i + 1] = r2(s.p[i + 1] + dy); }
  pathCache.delete(s);
}

async function loadInk(it) {
  const kind = it.type === 'note' ? 'note' : 'pdf';
  let doc = await DB.get('docs', it.id), pdf = null, sizes = [], u = 1;
  if (kind === 'pdf') {
    const blob = await DB.get('blobs', it.id);
    pdf = await pdfjsLib.getDocument({data: new Uint8Array(await blob.arrayBuffer())}).promise;
    const vps = await Promise.all(Array.from({length: pdf.numPages}, (_, i) => pdf.getPage(i + 1).then(p => p.getViewport({scale: 1}))));
    u = PW / vps[0].width; sizes = vps.map(v => ({w: v.width * u, h: v.height * u}));
    if (!doc) doc = {pages: []};
    for (let i = 0; i < pdf.numPages; i++) doc.pages[i] = doc.pages[i] || {strokes: [], texts: [], imgs: []};
  } else {
    if (!doc) doc = {paper: 'light', pages: [newNotePage('seyes')]};
    sizes = doc.pages.map(() => ({w: PW, h: PH}));
  }
  return {it, doc, kind, pdf, u, sizes, pages: sizes.map((z, i) => ({w: z.w, h: z.h, data: doc.pages[i]}))};
}
async function openInk(it) {
  $('#main').innerHTML = `<div class="ed"><div class="loading"><div><div class="spin"></div>Ouverture…</div></div></div>`;
  let ctx;
  try { ctx = await loadInk(it); } catch (e) { console.error(e); toast('Impossible d\'ouvrir ce fichier'); $('#main').innerHTML = ''; return; }
  E = {...ctx, pages: [], zoom: 1, K: 1, undo: [], redo: [], tool: LS.get('tool', 'pen'), sel: null, urls: new Map(), visible: new Set()};
  if (E.tool === 'image') E.tool = 'pen';
  E.col = LS.get('tbCol_' + E.kind, E.kind === 'pdf'); if (E.col) E.tool = 'hand';
  buildEditor();
}
function buildEditor() {
  const ed = h(`<div class="ed" id="ed">
    <div id="scroller"><div id="pages"></div></div>
    <header class="ed-head glass">
      <button class="ibtn" data-a="back">${ic('panel-left')}</button>
      <input class="ed-title" value="${esc(E.it.name)}" enterkeyhint="done">
      <button class="ibtn" data-a="undo">${ic('undo-2')}</button>
      <button class="ibtn" data-a="redo">${ic('redo-2')}</button>
      ${E.kind === 'note' ? `<button class="ibtn" data-a="addpage" title="Ajouter une page">${ic('file-plus')}</button>` : ''}
      ${E.kind === 'pdf' ? `<button class="ibtn edai" data-a="ai" title="Assistant IA">${ic('sparkles')}</button>` : ''}
      <button class="ibtn" data-a="more">${ic('ellipsis-vertical')}</button>
    </header>
    <div class="toolbar glass"></div>
    <div class="zoom-ind glass"></div>
    <div class="selbar glass hidden">
      <button data-s="dup">${ic('copy')}Dupliquer</button>
      <button data-s="color">${ic('palette')}Recolorer</button>
      <button data-s="del" class="danger">${ic('trash-2')}Supprimer</button>
    </div>
  </div>`);
  $('#main').innerHTML = ''; $('#main').appendChild(ed);
  const title = ed.querySelector('.ed-title');
  title.onchange = async () => { const n = title.value.trim(); if (n) { E.it.name = n; await saveItem(E.it); } else title.value = E.it.name; };
  title.onkeydown = e => { if (e.key === 'Enter') title.blur(); };
  ed.addEventListener('click', e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'back') return toggleSide();
    if (a === 'undo') return undo();
    if (a === 'redo') return redo();
    if (a === 'addpage') return addPage();
    if (a === 'more') return editorMenu();
    if (a === 'ai') return openPdfAI();
    if (a === 'tbcol') return setCol(true);
    if (a === 'tbexp') return setCol(false);
    if (a === 'opts') return toolOpts();
    const t = e.target.closest('[data-tool]')?.dataset.tool;
    if (t) { if (t === E.tool && ['pen', 'hl', 'eraser', 'text', 'shape'].includes(t)) return toolOpts(); return setTool(t); }
    const c = e.target.closest('[data-c]')?.dataset.c;
    if (c && e.target.closest('.toolbar')) { tools[E.tool].c = c; saveTools(); renderToolbar(); return; }
    const sk = e.target.closest('[data-shape]')?.dataset.shape;
    if (sk) { tools.shape.k = sk; saveTools(); renderToolbar(); return; }
    const s = e.target.closest('[data-s]')?.dataset.s;
    if (s) selAction(s);
  });
  renderToolbar(); updUndo(); buildPages();
  const sc = $('#scroller');
  sc.addEventListener('pointerdown', onDown);
  sc.addEventListener('pointermove', onMove);
  sc.addEventListener('pointerup', onUp);
  sc.addEventListener('pointercancel', onUp);
  sc.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); zoomAt(E.zoom * Math.exp(-e.deltaY / 250), e.clientX, e.clientY); scheduleRender(); } }, {passive: false});
}
function saveTools() { LS.set('tools', tools); }
function setCol(v) { clearSel(); E.col = v; LS.set('tbCol_' + E.kind, v); E.tool = v ? 'hand' : (LS.get('tool', 'pen') === 'hand' ? 'pen' : LS.get('tool', 'pen')); renderToolbar(); }
const pdfDark = () => LS.get('pdfDark', true);
function setTool(t) {
  clearSel(); document.activeElement?.blur?.();
  E.tool = t; if (t !== 'image') LS.set('tool', t); renderToolbar();
  if (t === 'image') toast('Touche la page à l\'endroit où placer l\'image');
}
function renderToolbar() {
  const t = E.tool, o = tools[t], tb = $('.toolbar');
  $('#ed').className = 'ed mode-' + t + (E.kind === 'pdf' && pdfDark() ? ' pdfdark' : '') + (E.col ? ' tbcol' : '');
  if (E.col) { tb.innerHTML = `<button class="tbopen" data-a="tbexp">${ic('pen-line')}<span>Annoter</span></button>`; return; }
  let html = TOOLS.map(([k, i, l]) => `<button class="ibtn ${t === k ? 'on' : ''}" data-tool="${k}" title="${l}">${ic(i)}</button>`).join('');
  if (['pen', 'hl', 'text', 'shape'].includes(t)) {
    html += '<span class="div"></span>';
    if (t === 'shape') html += SHAPES.map(([k, i]) => `<button class="ibtn ${o.k === k ? 'on' : ''}" data-shape="${k}">${ic(i)}</button>`).join('') + '<span class="div"></span>';
    const pal = t === 'hl' ? HL_COLORS : PEN_COLORS;
    let shown = pal.slice(0, 4); if (!shown.includes(o.c)) shown = [o.c, ...shown.slice(0, -1)];
    html += shown.map(c => `<button class="sw ${o.c === c ? 'on' : ''}" data-c="${c}" style="background:${c}"></button>`).join('');
  }
  if (o && (o.w || o.s)) {
    const d = clamp(o.w * (t === 'hl' ? .4 : t === 'eraser' ? .35 : 1.1), 3, 18);
    const inner = t === 'text' ? `<span class="wtxt">${o.s}</span>` : `<span class="wdot" style="width:${d}px;height:${d}px;color:${o.c || '#cfcfd3'}"></span>`;
    html += `<button class="wbtn" data-a="opts" title="Réglages">${inner}</button>`;
  }
  html += `<span class="div"></span><button class="ibtn" data-a="tbcol" title="Ranger les outils">${ic('chevron-down')}</button>`;
  tb.innerHTML = html;
}
function toolOpts() {
  const t = E.tool, o = tools[t]; if (!o) return;
  const range = {pen: [1, 24], hl: [8, 60], eraser: [6, 90], shape: [1, 20], text: [10, 72]}[t];
  const key = t === 'text' ? 's' : 'w';
  const pal = t === 'hl' ? HL_COLORS : PEN_COLORS;
  const name = {pen: 'Stylo', hl: 'Surligneur', eraser: 'Gomme', shape: 'Formes', text: 'Texte'}[t];
  const el = h(`<div class="dlg"><h3>${name}</h3>
    <div class="lbl"><span>${t === 'text' ? 'Taille du texte' : 'Épaisseur'}</span><span class="val">${o[key]}</span></div>
    <input type="range" min="${range[0]}" max="${range[1]}" step="1" value="${o[key]}">
    ${o.c ? `<div class="lbl"><span>Couleur</span></div><div class="colors">${pal.map(c => `<button class="cdot ${o.c === c ? 'on' : ''}" data-c="${c}" style="background:${c}"></button>`).join('')}<label class="cdot cpick"><input type="color" value="${o.c}"></label></div>` : ''}
  </div>`);
  const rg = el.querySelector('input[type=range]');
  rg.oninput = () => { o[key] = +rg.value; el.querySelector('.val').textContent = rg.value; saveTools(); renderToolbar(); };
  el.onclick = e => { const c = e.target.closest('[data-c]')?.dataset.c; if (c) { o.c = c; el.querySelectorAll('.cdot').forEach(x => x.classList.toggle('on', x.dataset.c === c)); saveTools(); renderToolbar(); } };
  const cp = el.querySelector('input[type=color]'); if (cp) cp.oninput = () => { o.c = cp.value; saveTools(); renderToolbar(); };
  Modal.open(el, {sheet: true});
}
function buildPages() {
  E.io?.disconnect();
  const box = $('#pages'); box.innerHTML = ''; E.pages = []; E.visible.clear();
  E.doc.pages.forEach((data, i) => {
    const el = h(`<div class="page" data-i="${i}"><canvas class="bg"></canvas><div class="layer"></div><canvas class="ink"></canvas><canvas class="live"></canvas><div class="pno">${i + 1}${E.doc.pages.length > 1 ? ' / ' + E.doc.pages.length : ''}</div></div>`);
    const sz = E.sizes[i] || {w: PW, h: PH};
    const p = {i, el, data, w: sz.w, h: sz.h, bg: el.querySelector('.bg'), ink: el.querySelector('.ink'), live: el.querySelector('.live'), layer: el.querySelector('.layer'), sc: 0, rK: 0};
    el.style.background = E.kind === 'note' ? PAPER[E.doc.paper || 'light'].bg : '#fff';
    el.querySelector('.pno').style.color = E.kind === 'note' ? PAPER[E.doc.paper || 'light'].pno : 'rgba(0,0,0,.3)';
    box.appendChild(el); E.pages.push(p); buildLayer(p);
  });
  applyK();
  const sc = $('#scroller');
  E.io = new IntersectionObserver(ents => {
    for (const en of ents) {
      const i = +en.target.dataset.i;
      if (en.isIntersecting) E.visible.add(i);
      else { E.visible.delete(i); const p = E.pages[i]; if (p && E.kind === 'pdf' && E.pages.length > 6 && p.sc) { p.task?.cancel(); [p.bg, p.ink, p.live].forEach(c => { c.width = 0; c.height = 0; }); p.sc = 0; p.rK = 0; } }
    }
    scheduleRender(30);
  }, {root: sc, rootMargin: '700px 0px'});
  E.pages.forEach(p => E.io.observe(p.el));
}
const fitW = () => Math.min($('#scroller').clientWidth - 32, 1000);
function applyK() {
  E.K = fitW() / PW * E.zoom;
  for (const p of E.pages) { p.el.style.width = p.w * E.K + 'px'; p.el.style.height = p.h * E.K + 'px'; layoutLayer(p); }
}
function scheduleRender(ms = 160) { clearTimeout(E.rt); E.rt = setTimeout(renderVisible, ms); }
async function renderVisible() {
  if (!E) return; if (E.rendering) { E.again = true; return; }
  E.rendering = true;
  for (const i of [...E.visible].sort((a, b) => a - b)) { const p = E.pages[i]; if (p && p.rK !== E.K) { try { await renderPage(p); } catch (e) { console.warn(e); } } if (!E) return; }
  E.rendering = false; if (E.again) { E.again = false; renderVisible(); }
}
async function renderPage(p) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  let sc = E.K * dpr; const maxPx = 4800; if (p.w * sc > maxPx) sc = maxPx / p.w; if (p.h * sc > maxPx * 1.5) sc = maxPx * 1.5 / p.h;
  const W = Math.round(p.w * sc), H = Math.round(p.h * sc);
  p.task?.cancel();
  const K = E.K;
  if (E.kind === 'pdf') {
    // rendu hors écran pour éviter le flash
    const off = document.createElement('canvas'); off.width = W; off.height = H;
    const octx = off.getContext('2d'); octx.fillStyle = '#fff'; octx.fillRect(0, 0, W, H);
    const pg = await E.pdf.getPage(p.i + 1);
    p.task = pg.render({canvasContext: octx, viewport: pg.getViewport({scale: E.u * sc})});
    try { await p.task.promise; } catch { return; }
    if (!E || E.K !== K) return;
    p.bg.width = W; p.bg.height = H; p.bg.getContext('2d').drawImage(off, 0, 0);
  } else {
    p.bg.width = W; p.bg.height = H;
    const ctx = p.bg.getContext('2d'); ctx.setTransform(sc, 0, 0, sc, 0, 0); drawTemplate(ctx, p.data.bg, p.w, p.h, PAPER[E.doc.paper || 'light']);
  }
  p.ink.width = W; p.ink.height = H; p.live.width = W; p.live.height = H;
  p.sc = sc; p.rK = K; drawInk(p); if (E.sel && E.sel.p === p) drawSel();
}
function drawInk(p, excl) {
  const c = p.ink, ctx = c.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height);
  if (!p.sc) return; ctx.setTransform(p.sc, 0, 0, p.sc, 0, 0);
  for (const s of p.data.strokes) if (s.t === 'hl' && !(excl && excl.has(s))) drawStroke(ctx, s);
  for (const s of p.data.strokes) if (s.t !== 'hl' && !(excl && excl.has(s))) drawStroke(ctx, s);
}
function liveCtx(p) { const ctx = p.live.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, p.live.width, p.live.height); ctx.setTransform(p.sc, 0, 0, p.sc, 0, 0); return ctx; }
function clearLive(p) { if (p) { const ctx = p.live.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, p.live.width, p.live.height); } }

/* ---- calque texte & images ---- */
function buildLayer(p) {
  p.layer.innerHTML = '';
  for (const im of p.data.imgs || []) p.layer.appendChild(mkImg(p, im));
  for (const t of p.data.texts || []) p.layer.appendChild(mkText(p, t));
  layoutLayer(p);
}
function layoutLayer(p) {
  const K = E.K;
  for (const el of p.layer.children) {
    const o = el._o; el.style.left = o.x * K + 'px'; el.style.top = o.y * K + 'px'; el.style.width = o.w * K + 'px';
    if (el._t === 'text') el.style.fontSize = o.s * K + 'px'; else el.style.height = o.h * K + 'px';
  }
}
function dragHandle(node, p, onStart, onMove) {
  node.addEventListener('pointerdown', e => {
    e.stopPropagation(); e.preventDefault(); node.setPointerCapture(e.pointerId);
    const sx = e.clientX, sy = e.clientY; onStart && onStart();
    const mv = ev => { onMove((ev.clientX - sx) / E.K, (ev.clientY - sy) / E.K); layoutLayer(p); };
    const up = () => { node.removeEventListener('pointermove', mv); node.removeEventListener('pointerup', up); node.removeEventListener('pointercancel', up); save(); };
    node.addEventListener('pointermove', mv); node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
  });
}
function mkText(p, t) {
  const el = h(`<div class="tbox"><div class="tx" contenteditable="true" spellcheck="false"></div><div class="tgrip">${ic('hand')}</div><div class="tres"></div></div>`);
  el._o = t; el._t = 'text';
  const tx = el.querySelector('.tx'); tx.innerText = t.text; tx.style.color = t.c;
  tx.onfocus = () => { pushUndo(p); el.classList.add('on'); };
  tx.oninput = () => { t.text = tx.innerText.replace(/\n$/, ''); save(); };
  tx.onblur = () => { el.classList.remove('on'); if (!t.text.trim()) { p.data.texts = p.data.texts.filter(x => x !== t); el.remove(); save(); } };
  let o0;
  dragHandle(el.querySelector('.tgrip'), p, () => { o0 = {x: t.x, y: t.y}; }, (dx, dy) => { t.x = o0.x + dx; t.y = o0.y + dy; });
  dragHandle(el.querySelector('.tres'), p, () => { o0 = {w: t.w}; }, dx => { t.w = Math.max(40, o0.w + dx); });
  return el;
}
async function imgUrl(id) { if (E.urls.has(id)) return E.urls.get(id); const b = await DB.get('blobs', id); const u = b ? URL.createObjectURL(b) : ''; E.urls.set(id, u); return u; }
function mkImg(p, im) {
  const el = h(`<div class="imgbox"><img draggable="false"><button class="idel">${ic('x')}</button><div class="ires"></div></div>`);
  el._o = im; el._t = 'img';
  imgUrl(im.blob).then(u => el.querySelector('img').src = u);
  let o0;
  dragHandle(el, p, () => { pushUndo(p); o0 = {x: im.x, y: im.y}; }, (dx, dy) => { im.x = o0.x + dx; im.y = o0.y + dy; });
  dragHandle(el.querySelector('.ires'), p, () => { pushUndo(p); o0 = {w: im.w, r: im.h / im.w}; }, dx => { im.w = Math.max(30, o0.w + dx); im.h = im.w * o0.r; });
  el.querySelector('.idel').addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); pushUndo(p); p.data.imgs = p.data.imgs.filter(x => x !== im); el.remove(); save(); });
  return el;
}
function pickImage() { return new Promise(res => { const inp = $('#imgIn'); inp.value = ''; inp.onchange = () => res(inp.files[0] || null); inp.click(); }); }
async function placeImage(p, pt) {
  const f = await pickImage(); if (!f || !E) return;
  let blob = f, bw, bh;
  try {
    const b = await createImageBitmap(f); bw = b.width; bh = b.height;
    const m = Math.max(bw, bh); if (m > 2200 || f.size > 1.5e6) { const s = Math.min(1, 2200 / m); const c = document.createElement('canvas'); c.width = bw * s; c.height = bh * s; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .88)); }
  } catch { return toast('Image illisible'); }
  const id = uid(); await DB.put('blobs', blob, id);
  const w = Math.min(380, p.w * .6), hh = w * bh / bw;
  pushUndo(p);
  const im = {blob: id, x: clamp(pt.x - w / 2, 0, p.w - w), y: clamp(pt.y - hh / 2, 0, Math.max(0, p.h - hh)), w, h: hh};
  (p.data.imgs = p.data.imgs || []).push(im); p.layer.prepend(mkImg(p, im)); layoutLayer(p); save();
  setTool('lasso');
}
function createText(p, pt) {
  const o = tools.text;
  const t = {x: pt.x - 4, y: pt.y - o.s * .75, w: Math.max(120, Math.min(420, p.w - pt.x - 16)), s: o.s, c: o.c, text: ''};
  p.data.texts.push(t); const el = mkText(p, t); p.layer.appendChild(el); layoutLayer(p);
  el.querySelector('.tx').focus();
}

/* ---- annuler / rétablir ---- */
const snap = p => structuredClone({bg: p.data.bg, strokes: p.data.strokes, texts: p.data.texts, imgs: p.data.imgs || []});
function pushUndo(p) { E.undo.push({i: p.i, d: snap(p)}); if (E.undo.length > 100) E.undo.shift(); E.redo = []; updUndo(); }
function updUndo() { const u = $('[data-a=undo]'), r = $('[data-a=redo]'); if (u) u.disabled = !E.undo.length; if (r) r.disabled = !E.redo.length; }
function restore(from, to) {
  const x = from.pop(); if (!x) return; const p = E.pages[x.i]; if (!p) return;
  to.push({i: x.i, d: snap(p)}); const bgChanged = p.data.bg !== x.d.bg; Object.assign(p.data, x.d);
  clearSel(); buildLayer(p); drawInk(p); if (bgChanged) { p.rK = 0; scheduleRender(0); } save(); updUndo();
}
const undo = () => { document.activeElement?.blur?.(); restore(E.undo, E.redo); };
const redo = () => restore(E.redo, E.undo);

/* ---- sauvegarde ---- */
function save() { if (!E) return; E.dirty = true; clearTimeout(E.st); E.st = setTimeout(flush, 700); }
async function flush() {
  if (!E || !E.dirty) return; E.dirty = false; clearTimeout(E.st);
  try { await DB.put('docs', E.doc, E.it.id); E.it.updated = Date.now(); await saveItem(E.it); } catch (e) { toast('Erreur de sauvegarde'); console.error(e); }
}

/* ---- gestes ---- */
const G = {ptrs: new Map(), mode: null, d: null, penDown: false, inertia: 0};
function toPage(e, p) { const r = p.el.getBoundingClientRect(); return {x: (e.clientX - r.left) / E.K, y: (e.clientY - r.top) / E.K}; }
const pressure = e => e.pointerType === 'pen' ? (e.pressure || .5) : .5;
function onDown(e) {
  if (Modal.stack.length) return;
  if (e.target.closest('.tbox,.imgbox')) return;
  const isTouch = e.pointerType === 'touch';
  if (isTouch && G.penDown) return; // anti-paume
  if (document.activeElement && document.activeElement.classList?.contains('tx') && E.tool !== 'text') document.activeElement.blur();
  G.ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY, type: e.pointerType});
  try { $('#scroller').setPointerCapture(e.pointerId); } catch {}
  cancelAnimationFrame(G.inertia);
  if (isTouch && G.ptrs.size >= 2) { if (G.mode && G.mode !== 'pan' && G.mode !== 'pinch') cancelDraw(); startPinch(); return; }
  const wantsDraw = e.pointerType === 'pen' || (e.pointerType === 'mouse' && e.button === 0) || (isTouch && !stylusOnly);
  const pageEl = document.elementFromPoint(e.clientX, e.clientY)?.closest('.page');
  if (E.tool === 'hand' || !wantsDraw || !pageEl) return startPan(e);
  if (e.pointerType === 'pen') G.penDown = true;
  startTool(e, E.pages[+pageEl.dataset.i]);
}
function startPan(e) { G.mode = 'pan'; G.d = {x: e.clientX, y: e.clientY, t: performance.now(), vx: 0, vy: 0, id: e.pointerId}; }
function startPinch() {
  const [a, b] = [...G.ptrs.values()];
  G.mode = 'pinch'; G.d = {d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: E.zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2};
}
function cancelDraw() { if (G.d?.p) { clearLive(G.d.p); if (G.mode === 'selmove') drawInk(G.d.p); } G.mode = null; G.d = null; }
function startTool(e, p) {
  if (!p.sc) { p.rK = 0; renderPage(p); }
  const pt = toPage(e, p);
  let tool = E.tool;
  if (e.pointerType === 'pen' && (e.buttons & 32 || e.buttons & 2)) tool = 'eraser'; // bouton du stylet = gomme
  const id = e.pointerId;
  if (tool === 'pen' || tool === 'hl') {
    const o = tools[tool]; G.mode = 'draw';
    G.d = {p, id, s: {t: tool, c: o.c, w: o.w, pr: e.pointerType === 'pen', p: [r2(pt.x), r2(pt.y), r2(pressure(e))]}};
    drawLive();
  } else if (tool === 'eraser') { G.mode = 'erase'; G.d = {p, id, pushed: false}; eraseAt(p, pt); }
  else if (tool === 'shape') { const o = tools.shape; G.mode = 'shape'; G.d = {p, id, s: {t: 'shape', k: o.k, c: o.c, w: o.w, x1: r2(pt.x), y1: r2(pt.y), x2: r2(pt.x), y2: r2(pt.y)}}; }
  else if (tool === 'lasso') {
    if (E.sel && E.sel.p === p && inBox(pt, E.sel.box)) { G.mode = 'selmove'; G.d = {p, id, sx: pt.x, sy: pt.y, dx: 0, dy: 0}; drawInk(p, E.sel.strokes); drawSelLive(0, 0); }
    else { clearSel(); G.mode = 'lasso'; G.d = {p, id, poly: [pt.x, pt.y]}; }
  } else if (tool === 'text') { G.mode = 'tap'; G.d = {p, id, pt, kind: 'text', x: e.clientX, y: e.clientY}; }
  else if (tool === 'image') { G.mode = 'tap'; G.d = {p, id, pt, kind: 'image', x: e.clientX, y: e.clientY}; }
}
function onMove(e) {
  const P = G.ptrs.get(e.pointerId); if (!P) return;
  P.x = e.clientX; P.y = e.clientY;
  if (!G.mode) return;
  const sc = $('#scroller');
  if (G.mode === 'pinch') {
    const v = [...G.ptrs.values()]; if (v.length < 2) return;
    const [a, b] = v, d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    sc.scrollLeft -= mx - G.d.mx; sc.scrollTop -= my - G.d.my; G.d.mx = mx; G.d.my = my;
    zoomAt(G.d.z0 * d / G.d.d0, mx, my); return;
  }
  if (G.mode === 'pan') {
    if (e.pointerId !== G.d.id) return;
    const now = performance.now(), dt = Math.max(1, now - G.d.t), dx = e.clientX - G.d.x, dy = e.clientY - G.d.y;
    sc.scrollLeft -= dx; sc.scrollTop -= dy;
    G.d.vx = .8 * (dx / dt) + .2 * G.d.vx; G.d.vy = .8 * (dy / dt) + .2 * G.d.vy; G.d.x = e.clientX; G.d.y = e.clientY; G.d.t = now; return;
  }
  if (e.pointerId !== G.d.id) return;
  const p = G.d.p, evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  if (G.mode === 'draw') {
    const a = G.d.s.p, min = .5 / E.K;
    for (const ev of evs.length ? evs : [e]) { const pt = toPage(ev, p); const lx = a[a.length - 3], ly = a[a.length - 2]; if (Math.hypot(pt.x - lx, pt.y - ly) < min) continue; a.push(r2(pt.x), r2(pt.y), r2(pressure(ev))); }
    drawLive();
  } else if (G.mode === 'erase') { for (const ev of evs.length ? evs : [e]) eraseAt(p, toPage(ev, p)); }
  else if (G.mode === 'shape') {
    const pt = toPage(e, p), s = G.d.s; s.x2 = r2(pt.x); s.y2 = r2(pt.y);
    if (e.shiftKey && (s.k === 'rect' || s.k === 'ellipse')) { const m = Math.max(Math.abs(s.x2 - s.x1), Math.abs(s.y2 - s.y1)); s.x2 = s.x1 + Math.sign(s.x2 - s.x1) * m; s.y2 = s.y1 + Math.sign(s.y2 - s.y1) * m; }
    const ctx = liveCtx(p); drawStroke(ctx, s);
  } else if (G.mode === 'lasso') {
    const pt = toPage(e, p); G.d.poly.push(pt.x, pt.y);
    const ctx = liveCtx(p), q = G.d.poly; ctx.beginPath(); ctx.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) ctx.lineTo(q[i], q[i + 1]);
    ctx.closePath(); ctx.fillStyle = 'rgba(91,124,250,.07)'; ctx.fill(); ctx.setLineDash([6, 5]); ctx.strokeStyle = '#5b7cfa'; ctx.lineWidth = 1.5 / E.K; ctx.stroke();
  } else if (G.mode === 'selmove') {
    const pt = toPage(e, p); G.d.dx = pt.x - G.d.sx; G.d.dy = pt.y - G.d.sy; drawSelLive(G.d.dx, G.d.dy);
  }
}
function onUp(e) {
  if (e.pointerType === 'pen') G.penDown = false;
  if (!G.ptrs.has(e.pointerId)) return;
  G.ptrs.delete(e.pointerId);
  const sc = $('#scroller');
  if (G.mode === 'pinch') { if (G.ptrs.size < 2) { G.mode = null; G.d = null; scheduleRender(); } return; }
  if (G.mode === 'pan') {
    if (e.pointerId !== G.d.id) return;
    let {vx, vy} = G.d; G.mode = null; G.d = null;
    if (performance.now() - (G.lastMoveT || 0) > 0 && Math.hypot(vx, vy) > .15) {
      let last = performance.now();
      const step = now => { const dt = now - last; last = now; sc.scrollLeft -= vx * dt; sc.scrollTop -= vy * dt; const f = Math.pow(.94, dt / 16); vx *= f; vy *= f; if (Math.hypot(vx, vy) > .02) G.inertia = requestAnimationFrame(step); };
      G.inertia = requestAnimationFrame(step);
    }
    return;
  }
  if (!G.mode || e.pointerId !== G.d.id) return;
  const p = G.d.p, mode = G.mode, d = G.d; G.mode = null; G.d = null;
  if (mode === 'draw') { pushUndo(p); p.data.strokes.push(d.s); clearLive(p); drawInk(p); save(); }
  else if (mode === 'erase') { clearLive(p); if (d.pushed) save(); }
  else if (mode === 'shape') { clearLive(p); const s = d.s; if (Math.hypot(s.x2 - s.x1, s.y2 - s.y1) > 3) { pushUndo(p); p.data.strokes.push(s); drawInk(p); save(); } }
  else if (mode === 'lasso') finishLasso(p, d.poly);
  else if (mode === 'selmove') {
    const {dx, dy} = d;
    if (Math.abs(dx) + Math.abs(dy) > .5) {
      pushUndo(p);
      E.sel.strokes.forEach(s => moveStroke(s, dx, dy));
      E.sel.objs.forEach(o => { o.x += dx; o.y += dy; });
      const b = E.sel.box; b.x1 += dx; b.x2 += dx; b.y1 += dy; b.y2 += dy; save();
    }
    p.layer.querySelectorAll('.tbox,.imgbox').forEach(el => el.style.transform = '');
    layoutLayer(p); drawInk(p); drawSel();
  } else if (mode === 'tap') {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) return;
    if (d.kind === 'text') createText(p, d.pt); else placeImage(p, d.pt);
  }
}
function zoomAt(z, cx, cy) {
  z = clamp(z, .4, 5); if (Math.abs(z - E.zoom) < 1e-4) return;
  const sc = $('#scroller'), r = sc.getBoundingClientRect(), px = cx - r.left, py = cy - r.top;
  const oldK = E.K, ccx = sc.scrollLeft + px, ccy = sc.scrollTop + py;
  E.zoom = z; applyK(); const ratio = E.K / oldK;
  sc.scrollLeft = ccx * ratio - px; sc.scrollTop = ccy * ratio - py;
  const zi = $('.zoom-ind'); zi.textContent = Math.round(z * 100) + ' %'; zi.classList.add('show'); clearTimeout(zi._t); zi._t = setTimeout(() => zi.classList.remove('show'), 900);
}
function drawLive() {
  const {p, s} = G.d; const ctx = liveCtx(p); drawStroke(ctx, s, true);
}
function eraseAt(p, pt) {
  const r = tools.eraser.w / 2, arr = p.data.strokes; let hit = false;
  for (let i = arr.length - 1; i >= 0; i--) if (hitStroke(arr[i], pt.x, pt.y, r)) { if (!G.d.pushed) { pushUndo(p); G.d.pushed = true; } arr.splice(i, 1); hit = true; }
  if (hit) drawInk(p);
  const ctx = liveCtx(p); ctx.beginPath(); ctx.arc(pt.x, pt.y, r, 0, 6.283); ctx.fillStyle = 'rgba(128,128,128,.15)'; ctx.fill(); ctx.strokeStyle = 'rgba(110,110,120,.8)'; ctx.lineWidth = 1 / E.K; ctx.stroke();
}

/* ---- sélection lasso ---- */
const inBox = (pt, b) => pt.x >= b.x1 - 10 && pt.x <= b.x2 + 10 && pt.y >= b.y1 - 10 && pt.y <= b.y2 + 10;
function objH(p, o) { if (o.h) return o.h; const el = [...p.layer.children].find(x => x._o === o); return el ? el.offsetHeight / E.K : o.s * 1.5; }
function finishLasso(p, poly) {
  clearLive(p);
  if (poly.length < 8) return;
  const strokes = new Set(), objs = [];
  for (const s of p.data.strokes) { const q = strokePts(s); let n = 0, k = 0; for (let i = 0; i < q.length; i += 2) { n++; if (pip(q[i], q[i + 1], poly)) k++; } if (n && k / n > .5) strokes.add(s); }
  for (const o of [...(p.data.imgs || []), ...p.data.texts]) { const cx = o.x + o.w / 2, cy = o.y + objH(p, o) / 2; if (pip(cx, cy, poly)) objs.push(o); }
  if (!strokes.size && !objs.length) return;
  E.sel = {p, strokes, objs, box: null}; computeBox(); drawSel(); $('.selbar').classList.remove('hidden');
}
function computeBox() {
  const {p, strokes, objs} = E.sel; let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
  for (const s of strokes) { const q = strokePts(s), w = (s.w || 2) / 2; for (let i = 0; i < q.length; i += 2) { x1 = Math.min(x1, q[i] - w); x2 = Math.max(x2, q[i] + w); y1 = Math.min(y1, q[i + 1] - w); y2 = Math.max(y2, q[i + 1] + w); } }
  for (const o of objs) { x1 = Math.min(x1, o.x); y1 = Math.min(y1, o.y); x2 = Math.max(x2, o.x + o.w); y2 = Math.max(y2, o.y + objH(p, o)); }
  E.sel.box = {x1, y1, x2, y2};
}
function drawBox(ctx, b, dx, dy) {
  ctx.save(); ctx.setLineDash([7, 5]); ctx.strokeStyle = '#5b7cfa'; ctx.lineWidth = 1.6 / E.K; ctx.fillStyle = 'rgba(91,124,250,.06)';
  ctx.beginPath(); ctx.rect(b.x1 - 8 + dx, b.y1 - 8 + dy, b.x2 - b.x1 + 16, b.y2 - b.y1 + 16); ctx.fill(); ctx.stroke(); ctx.restore();
}
function drawSel() { if (!E.sel) return; const ctx = liveCtx(E.sel.p); drawBox(ctx, E.sel.box, 0, 0); }
function drawSelLive(dx, dy) {
  const {p, strokes, objs, box} = E.sel; const ctx = liveCtx(p);
  ctx.save(); ctx.translate(dx, dy); for (const s of strokes) drawStroke(ctx, s); ctx.restore(); drawBox(ctx, box, dx, dy);
  p.layer.querySelectorAll('.tbox,.imgbox').forEach(el => { if (objs.includes(el._o)) el.style.transform = `translate(${dx * E.K}px,${dy * E.K}px)`; });
}
function clearSel() { if (!E || !E.sel) return; clearLive(E.sel.p); E.sel = null; $('.selbar')?.classList.add('hidden'); }
function selAction(a) {
  if (!E.sel) return; const {p} = E.sel; pushUndo(p);
  if (a === 'del') {
    p.data.strokes = p.data.strokes.filter(s => !E.sel.strokes.has(s));
    p.data.texts = p.data.texts.filter(o => !E.sel.objs.includes(o)); p.data.imgs = (p.data.imgs || []).filter(o => !E.sel.objs.includes(o));
    clearSel(); buildLayer(p); drawInk(p); save(); return;
  }
  if (a === 'color') {
    E.sel.strokes.forEach(s => { if (s.t !== 'hl') { s.c = tools.pen.c; } });
    E.sel.objs.forEach(o => { if (o.text !== undefined) o.c = tools.pen.c; });
    buildLayer(p); drawInk(p); drawSel(); save(); toast('Couleur du stylo appliquée'); return;
  }
  if (a === 'dup') {
    const ns = new Set(), no = [];
    E.sel.strokes.forEach(s => { const c = structuredClone(s); moveStroke(c, 24, 24); p.data.strokes.push(c); ns.add(c); });
    E.sel.objs.forEach(o => { const c = {...o, x: o.x + 24, y: o.y + 24}; (o.text !== undefined ? p.data.texts : p.data.imgs).push(c); no.push(c); });
    E.sel.strokes = ns; E.sel.objs = no; computeBox(); buildLayer(p); drawInk(p); drawSel(); save();
  }
}

/* ---- pages & menu ---- */
function curPage() {
  const sc = $('#scroller'), r = sc.getBoundingClientRect(), mid = r.top + r.height / 2; let best = 0, bd = 1e9;
  E.pages.forEach((p, i) => { const q = p.el.getBoundingClientRect(); const d = mid < q.top ? q.top - mid : mid > q.bottom ? mid - q.bottom : 0; if (d < bd) { bd = d; best = i; } });
  return best;
}
function scrollToPage(i) { const p = E.pages[i]; if (!p) return; const sc = $('#scroller'); sc.scrollTop = p.el.offsetTop - 130; }
function addPage(at) {
  if (E.kind !== 'note') return;
  const i = at ?? curPage(); const bg = E.doc.pages[i]?.bg || 'seyes';
  E.doc.pages.splice(i + 1, 0, newNotePage(bg)); E.sizes.splice(i + 1, 0, {w: PW, h: PH});
  E.undo = []; E.redo = []; updUndo(); clearSel(); buildPages(); save(); scrollToPage(i + 1); toast(`Page ${i + 2} ajoutée`);
}
async function delPage() {
  if (E.doc.pages.length <= 1) return toast('Impossible : c\'est la seule page');
  const i = curPage(); if (!await confirmDlg(`Supprimer la page ${i + 1} ?`, 'Son contenu sera perdu.', 'Supprimer')) return;
  for (const im of E.doc.pages[i].imgs || []) DB.del('blobs', im.blob);
  E.doc.pages.splice(i, 1); E.sizes.splice(i, 1); E.undo = []; E.redo = []; updUndo(); clearSel(); buildPages(); save(); scrollToPage(Math.max(0, i - 1));
}
function templatePicker() {
  const i = curPage(); let all = false; const pp = PAPER[E.doc.paper || 'light'];
  const el = h(`<div class="dlg"><h3>Modèle de page</h3>
    <div class="seg"><button class="on" data-m="one">Cette page (${i + 1})</button><button data-m="all">Toutes les pages</button></div>
    <div class="tpl">${TEMPLATES.map(([k, l]) => `<button data-t="${k}" class="${E.doc.pages[i].bg === k ? 'on' : ''}"><canvas width="144" height="200"></canvas>${l}</button>`).join('')}</div>
    <div class="lbl"><span>Papier</span></div>
    <div class="seg"><button data-p="light" class="${(E.doc.paper || 'light') === 'light' ? 'on' : ''}">Clair</button><button data-p="dark" class="${E.doc.paper === 'dark' ? 'on' : ''}">Sombre</button></div>
  </div>`);
  el.querySelectorAll('.tpl canvas').forEach((c, k) => { const ctx = c.getContext('2d'); const s = 144 / PW; ctx.scale(s, s); drawTemplate(ctx, TEMPLATES[k][0], PW, PH, pp); });
  el.onclick = e => {
    const m = e.target.closest('[data-m]'); if (m) { all = m.dataset.m === 'all'; el.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x === m)); return; }
    const t = e.target.closest('[data-t]')?.dataset.t;
    if (t) { if (all) { E.doc.pages.forEach(pg => pg.bg = t); E.undo = []; E.redo = []; updUndo(); } else { pushUndo(E.pages[i]); E.doc.pages[i].bg = t; } LS.set('tpl', t); E.pages.forEach(p => p.rK = 0); scheduleRender(0); save(); Modal.close(); return; }
    const pa = e.target.closest('[data-p]')?.dataset.p;
    if (pa) {
      E.doc.paper = pa; LS.set('paper', pa);
      const dflt = pa === 'dark' ? '#ececee' : '#1f2023'; if (['#1f2023', '#ececee'].includes(tools.pen.c)) { tools.pen.c = dflt; tools.text.c = dflt; saveTools(); renderToolbar(); }
      buildPages(); scheduleRender(0); save(); Modal.close();
    }
  };
  Modal.open(el, {sheet: true});
}
function editorMenu() {
  const note = E.kind === 'note';
  menuSheet(E.it.name, [
    {icon: 'pencil', label: 'Stylet uniquement (le doigt fait défiler)', toggle: stylusOnly, fn: v => { stylusOnly = v; LS.set('stylusOnly', v); }},
    note ? {icon: 'layout-grid', label: 'Modèle de page & papier', fn: templatePicker} : null,
    note ? {icon: 'file-plus', label: 'Ajouter une page après celle-ci', fn: () => addPage()} : null,
    note ? {icon: 'trash-2', label: 'Supprimer cette page', fn: delPage} : null,
    {icon: 'zoom-in', label: 'Réinitialiser le zoom', fn: () => { const sc = $('#scroller'), r = sc.getBoundingClientRect(); zoomAt(1, r.left + r.width / 2, r.top + r.height / 2); scheduleRender(0); }},
    {icon: 'send', label: 'Envoyer en PDF', fn: exportPDF},
    {icon: 'printer', label: 'Imprimer', fn: async () => { await flush(); doExport(E.it, 'print'); }},
    {icon: 'download', label: 'Télécharger en PDF', fn: async () => { await flush(); doExport(E.it, 'save'); }},
    !note ? {icon: 'palette', label: 'Fond noir (mode sombre)', toggle: pdfDark(), fn: v => { LS.set('pdfDark', v); renderToolbar(); }} : null,
    !note ? {icon: 'share-2', label: 'Ouvrir l\'original avec…', fn: async () => output(await DB.get('blobs', E.it.id), E.it.name, E.it.mime, 'view')} : null,
  ]);
}
async function paintPage(E, i, sc, extras = true) {
  const p = E.pages[i], c = document.createElement('canvas'); c.width = Math.round(p.w * sc); c.height = Math.round(p.h * sc);
  const ctx = c.getContext('2d');
  if (E.kind === 'note') { ctx.setTransform(sc, 0, 0, sc, 0, 0); drawTemplate(ctx, p.data.bg, p.w, p.h, PAPER[E.doc.paper || 'light']); }
  else { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); const pg = await E.pdf.getPage(i + 1); await pg.render({canvasContext: ctx, viewport: pg.getViewport({scale: E.u * sc})}).promise; }
  ctx.setTransform(sc, 0, 0, sc, 0, 0);
  if (extras) for (const im of p.data.imgs || []) { try { const b = await createImageBitmap(await DB.get('blobs', im.blob)); ctx.drawImage(b, im.x, im.y, im.w, im.h); } catch {} }
  if (extras) for (const t of p.data.texts) drawTextBox(ctx, t);
  for (const s of p.data.strokes) if (s.t === 'hl') drawStroke(ctx, s);
  for (const s of p.data.strokes) if (s.t !== 'hl') drawStroke(ctx, s);
  return c;
}
function drawTextBox(ctx, t) {
  ctx.fillStyle = t.c; ctx.font = `${t.s}px Inter, sans-serif`; ctx.textBaseline = 'top';
  const lh = t.s * 1.35, px = t.s * .25, maxW = t.w - px * 2; let y = t.y + t.s * .15 + (lh - t.s) / 2;
  for (const para of t.text.split('\n')) {
    let line = '';
    for (const w of para.split(/(\s+)/)) { const test = line + w; if (ctx.measureText(test).width > maxW && line.trim()) { ctx.fillText(line, t.x + px, y); y += lh; line = w.trimStart(); } else line = test; }
    ctx.fillText(line, t.x + px, y); y += lh;
  }
}
async function inkPdfBlob(E) {
  const {jsPDF} = window.jspdf; let pdf;
  for (let i = 0; i < E.pages.length; i++) {
    const p = E.pages[i], c = await paintPage(E, i, 2), W = p.w * .75, H = p.h * .75, o = W > H ? 'l' : 'p';
    if (!pdf) pdf = new jsPDF({orientation: o, unit: 'pt', format: [W, H], compress: true}); else pdf.addPage([W, H], o);
    pdf.addImage(c.toDataURL('image/jpeg', .9), 'JPEG', 0, 0, W, H);
  }
  return pdf.output('blob');
}
async function exportPDF() { await flush(); doExport(E.it, 'send'); }
async function closeInk() {
  if (!E) return; document.activeElement?.blur?.(); await new Promise(r => setTimeout(r, 0));
  await flush();
  if (E.kind === 'note') { try { const c = await paintPage(E, 0, 300 / PW, false); E.it.thumb = c.toDataURL('image/jpeg', .75); await saveItem(E.it); } catch {} }
  E.io?.disconnect(); E.pdf?.destroy(); E.urls.forEach(u => u && URL.revokeObjectURL(u));
  closeAI(); E = null; G.ptrs.clear(); G.mode = null;
}
