
/* ================= démarrage ================= */
let rzT;
window.appBack = () => {
  if (Modal.close()) return true;
  if (closeReview()) return true;
  if (AIP) { closeAI(); return true; }
  if (DP) { closeDrawPad(); return true; }
  if (BM) { hideBM(); return true; }
  if (FB) { hideFB(); getSelection().removeAllRanges(); return true; }
  if ($('#ws')) {
    if (narrow() && S.side) { toggleSide(false); return true; }
    if (E && E.sel) { clearSel(); return true; }
    goHome(); return true;
  }
  if (S.query) { S.query = ''; const si = $('#lib .search input'); if (si) { si.value = ''; si.blur(); } renderRows(); return true; }
  if (S.cwd !== ROOT) { goFolder(S.items.get(S.cwd)?.parentId || ROOT); return true; }
  return false;
};
window.appFlush = () => { flush(); rflush(); };
document.addEventListener('contextmenu', e => { if (!e.target.closest('input,.tx,textarea,pre,[contenteditable]')) e.preventDefault(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { flush(); rflush(); } });
document.addEventListener('keydown', e => {
  if (!E || e.target.closest('input,.tx,[contenteditable]')) return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  if ((e.ctrlKey || e.metaKey) && e.key === 'y') { e.preventDefault(); redo(); }
  if ((e.key === 'Delete' || e.key === 'Backspace') && E.sel) selAction('del');
});
window.addEventListener('resize', () => { if (narrow() && S.side && $('#ws') && !$('#ws').classList.contains('side-open')) S.side = false; placeFB(); });

(async function boot() {
  try {
    await DB.open();
    (await DB.all('items')).forEach(i => S.items.set(i.id, i));
    navigator.storage?.persist?.();
  } catch (e) { document.body.innerHTML = '<p style="padding:30px">Erreur de stockage : ' + esc(e.message) + '</p>'; return; }
  renderLib();
  buildIndex().then(() => { if (S.query) renderRows(); });
  setTimeout(autoBackupCheck, 6000);
  setTimeout(() => checkUpdate(false), 4000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => checkUpdate(false), 1500); });
})();
