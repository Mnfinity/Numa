package com.matthieu.cours;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.os.Build;
import android.os.CancellationSignal;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintDocumentInfo;
import android.print.PrintManager;
import android.provider.MediaStore;
import java.io.OutputStream;
import java.io.ByteArrayOutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Iterator;
import java.net.InetAddress;
import java.net.Socket;
import java.net.UnknownHostException;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SNIHostName;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;
import org.json.JSONArray;
import android.content.Intent;
import android.provider.Settings;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.content.pm.PackageManager;
import android.view.WindowManager;
import android.database.Cursor;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import android.view.textservice.SentenceSuggestionsInfo;
import android.view.textservice.SpellCheckerSession;
import android.view.textservice.SuggestionsInfo;
import android.view.textservice.TextInfo;
import android.view.textservice.TextServicesManager;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayDeque;
import java.util.Locale;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final int REQ_FILE = 42;
    private static final int REQ_SAVE = 43;
    private byte[] pendingSave;
    private SpellCheckerSession spell;
    private PermissionRequest pendingPerm;
    private Uri camUri;
    private static final int REQ_CAM = 44, REQ_MIC = 45;
    private final ArrayDeque<Integer> spellIds = new ArrayDeque<>();
    private final ArrayDeque<String> spellTexts = new ArrayDeque<>();
    private WebView web;
    private ValueCallback<Uri[]> fileCb;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        web.setBackgroundColor(0xFF18191C);
        web.setLongClickable(false);
        web.setOnLongClickListener(v -> true);
        web.setHapticFeedbackEnabled(false);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                String path = u.getPath();
                if (path == null || path.equals("/")) path = "/index.html";
                try {
                    InputStream in = getAssets().open("www" + path);
                    WebResourceResponse r = new WebResourceResponse(mime(path), "utf-8", in);
                    Map<String, String> hd = new HashMap<>();
                    hd.put("Access-Control-Allow-Origin", "*");
                    hd.put("Cache-Control", "no-cache");
                    r.setResponseHeaders(hd);
                    return r;
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest req) {
                runOnUiThread(() -> {
                    boolean audio = false;
                    for (String r : req.getResources()) if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) audio = true;
                    if (!audio) { req.deny(); return; }
                    if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) req.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                    else { pendingPerm = req; requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO}, REQ_MIC); }
                });
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                if (p.isCaptureEnabled()) {
                    try {
                        File dir = new File(getCacheDir(), "camera"); dir.mkdirs();
                        File[] old = dir.listFiles(); long lim = System.currentTimeMillis() - 86400000L; if (old != null) for (File f : old) if (f.lastModified() < lim) f.delete();
                        String n = "photo_" + System.currentTimeMillis() + ".jpg";
                        new File(dir, n).createNewFile();
                        camUri = Uri.parse("content://com.matthieu.cours.files/cam/" + n);
                        Intent ci = new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE);
                        ci.putExtra(android.provider.MediaStore.EXTRA_OUTPUT, camUri);
                        ci.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        ci.setClipData(ClipData.newRawUri("photo", camUri));
                        startActivityForResult(ci, REQ_CAM);
                        return true;
                    } catch (Exception e) { camUri = null; }
                }
                String type = "*/*";
                String[] acc = p.getAcceptTypes();
                if (acc != null && acc.length > 0 && acc[0] != null && !acc[0].isEmpty()) type = acc[0];
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(type);
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                try {
                    startActivityForResult(i, REQ_FILE);
                } catch (ActivityNotFoundException e) {
                    fileCb = null;
                    return false;
                }
                return true;
            }
        });

        try {
            TextServicesManager tsm = (TextServicesManager) getSystemService(TEXT_SERVICES_MANAGER_SERVICE);
            if (tsm != null) spell = tsm.newSpellCheckerSession(null, Locale.FRANCE, new SpellCheckerSession.SpellCheckerSessionListener() {
                @Override public void onGetSuggestions(SuggestionsInfo[] r) { deliver(r, 0); }
                @Override public void onGetSentenceSuggestions(SentenceSuggestionsInfo[] r) {
                    for (SentenceSuggestionsInfo ss : r) {
                        if (ss == null) { deliver(new SuggestionsInfo[0], 1); continue; }
                        SuggestionsInfo[] a = new SuggestionsInfo[ss.getSuggestionsCount()];
                        int[] offs = new int[a.length], lens = new int[a.length];
                        for (int i = 0; i < a.length; i++) { a[i] = ss.getSuggestionsInfoAt(i); offs[i] = ss.getOffsetAt(i); lens[i] = ss.getLengthAt(i); }
                        deliverSentence(a, offs, lens);
                    }
                }
            }, false);
        } catch (Exception ignored) { spell = null; }
        web.addJavascriptInterface(new Bridge(), "Android");
        if (b != null) web.restoreState(b);
        else web.loadUrl("https://" + HOST + "/index.html");
    }

    private static String mime(String p) {
        p = p.toLowerCase();
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".json")) return "application/json";
        return "application/octet-stream";
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] perms, int[] res) {
        if (req == REQ_MIC && pendingPerm != null) {
            if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) pendingPerm.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else { pendingPerm.deny(); toast("Autorise le micro dans les réglages pour enregistrer"); }
            pendingPerm = null;
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == REQ_CAM) {
            if (fileCb != null) fileCb.onReceiveValue(res == RESULT_OK && camUri != null ? new Uri[]{camUri} : null);
            fileCb = null; camUri = null; return;
        }
        if (req == REQ_SAVE) {
            if (res == RESULT_OK && data != null && data.getData() != null && pendingSave != null) {
                try (OutputStream o = getContentResolver().openOutputStream(data.getData())) { o.write(pendingSave); toast("Fichier enregistré"); }
                catch (Exception e) { toast("Erreur : " + e.getMessage()); }
            }
            pendingSave = null; return;
        }
        if (req != REQ_FILE || fileCb == null) { super.onActivityResult(req, res, data); return; }
        Uri[] out = null;
        if (res == RESULT_OK && data != null) {
            ClipData cd = data.getClipData();
            if (cd != null) {
                out = new Uri[cd.getItemCount()];
                for (int i = 0; i < cd.getItemCount(); i++) out[i] = cd.getItemAt(i).getUri();
            } else if (data.getData() != null) out = new Uri[]{data.getData()};
        }
        fileCb.onReceiveValue(out);
        fileCb = null;
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.appBack && window.appBack()) ? 'y' : 'n'", v -> {
            if (v == null || !v.contains("y")) MainActivity.super.onBackPressed();
        });
    }

    @Override
    protected void onPause() {
        web.evaluateJavascript("window.appFlush && window.appFlush()", null);
        super.onPause();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    private JSONObject sugJson(SuggestionsInfo si, int off, int len) throws Exception {
        int at = si.getSuggestionsAttributes();
        JSONObject o = new JSONObject();
        o.put("o", off); o.put("l", len);
        o.put("typo", (at & SuggestionsInfo.RESULT_ATTR_LOOKS_LIKE_TYPO) != 0 && (at & SuggestionsInfo.RESULT_ATTR_IN_THE_DICTIONARY) == 0);
        o.put("rec", (at & SuggestionsInfo.RESULT_ATTR_HAS_RECOMMENDED_SUGGESTIONS) != 0);
        JSONArray sg = new JSONArray();
        for (int k = 0; k < Math.max(0, si.getSuggestionsCount()); k++) sg.put(si.getSuggestionAt(k));
        o.put("s", sg);
        return o;
    }
    private void sendSpell(int id, JSONArray arr) {
        web.post(() -> web.evaluateJavascript("window.onSpell&&window.onSpell(" + id + "," + JSONObject.quote(arr.toString()) + ")", null));
    }
    private void deliverSentence(SuggestionsInfo[] a, int[] offs, int[] lens) {
        Integer id = spellIds.poll(); spellTexts.poll(); if (id == null) return;
        JSONArray arr = new JSONArray();
        try { for (int i = 0; i < a.length; i++) if (a[i] != null && lens[i] > 0) arr.put(sugJson(a[i], offs[i], lens[i])); } catch (Exception ignored) {}
        sendSpell(id, arr);
    }
    private void deliver(SuggestionsInfo[] a, int mode) {
        Integer id = spellIds.poll(); String text = spellTexts.poll(); if (id == null) return;
        JSONArray arr = new JSONArray();
        try { if (a.length > 0 && a[0] != null && text != null) arr.put(sugJson(a[0], 0, text.length())); } catch (Exception ignored) {}
        sendSpell(id, arr);
    }

    private boolean pendingInstall = false;
    private void startInstall() {
        File f = new File(new File(getCacheDir(), "update"), "Numa-update.apk");
        if (!f.exists()) { toast("Mise à jour introuvable, recommence"); return; }
        if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
            pendingInstall = true;
            toast("Autorise Numa à installer des applis, puis reviens");
            try { startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()))); } catch (Exception e) { pendingInstall = false; toast("Impossible d'ouvrir les réglages"); }
            return;
        }
        pendingInstall = false;
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(Uri.parse("content://com.matthieu.cours.files/upd/Numa-update.apk"), "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        try { startActivity(i); } catch (Exception e) { toast("Installation impossible : " + e.getMessage()); }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (pendingInstall && (Build.VERSION.SDK_INT < 26 || getPackageManager().canRequestPackageInstalls())) startInstall();
    }

    @Override
    protected void onDestroy() { if (spell != null) spell.close(); super.onDestroy(); }

    private void toast(String t) { runOnUiThread(() -> Toast.makeText(this, t, Toast.LENGTH_SHORT).show()); }

    private class Bridge {
        @JavascriptInterface
        public boolean spellAvailable() { return spell != null; }

        @JavascriptInterface
        public int sdkInt() { return Build.VERSION.SDK_INT; }

        @JavascriptInterface
        public String appVersion() {
            try { PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0); return pi.versionName; } catch (Exception e) { return ""; }
        }

        @JavascriptInterface
        public void downloadUpdate(String url) {
            new Thread(() -> {
                boolean ok = false; String msg = "";
                try {
                    File dir = new File(getCacheDir(), "update"); dir.mkdirs();
                    File[] old = dir.listFiles(); if (old != null) for (File f : old) f.delete();
                    File out = new File(dir, "Numa-update.apk");
                    HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                    c.setInstanceFollowRedirects(true); c.setConnectTimeout(20000); c.setReadTimeout(60000);
                    c.setRequestProperty("Accept", "application/octet-stream");
                    int code = c.getResponseCode();
                    if (code >= 300 && code < 400) { String loc = c.getHeaderField("Location"); c.disconnect(); c = (HttpURLConnection) new URL(loc).openConnection(); c.setConnectTimeout(20000); c.setReadTimeout(60000); code = c.getResponseCode(); }
                    if (code != 200) throw new Exception("HTTP " + code);
                    long total = c.getContentLengthLong(), done = 0; int last = -1;
                    try (InputStream in = c.getInputStream(); FileOutputStream fo = new FileOutputStream(out)) {
                        byte[] buf = new byte[65536]; int n;
                        while ((n = in.read(buf)) > 0) {
                            fo.write(buf, 0, n); done += n;
                            int pct = total > 0 ? (int) (done * 100 / total) : -1;
                            if (pct != last) { last = pct; final int fp = pct; web.post(() -> web.evaluateJavascript("window.onUpd&&window.onUpd(" + fp + ")", null)); }
                        }
                    }
                    c.disconnect();
                    if (out.length() < 100000) throw new Exception("fichier incomplet");
                    ok = true;
                } catch (Exception e) { msg = String.valueOf(e.getMessage()); }
                final boolean fok = ok; final String fm = msg;
                web.post(() -> web.evaluateJavascript("window.onUpdDone&&window.onUpdDone(" + fok + "," + JSONObject.quote(fm) + ")", null));
            }).start();
        }

        @JavascriptInterface
        public void installUpdate() { runOnUiThread(MainActivity.this::startInstall); }

        @JavascriptInterface
        public void http(int id, String method, String url, String headersJson, String body) {
            new Thread(() -> {
                int code; String out;
                try {
                    String[] r;
                    try { r = doReq(method, new URL(url), null, headersJson, body); }
                    catch (UnknownHostException uh) {
                        URL u = new URL(url); String ip = doh(u.getHost());
                        if (ip == null) throw uh;
                        r = doReq(method, u, ip, headersJson, body);
                    }
                    code = Integer.parseInt(r[0]); out = r[1];
                } catch (Exception e) { code = 0; out = e.getClass().getSimpleName() + ": " + e.getMessage(); }
                final int fc = code; final String fo = out;
                web.post(() -> web.evaluateJavascript("window.onHttp&&window.onHttp(" + id + "," + fc + "," + JSONObject.quote(fo) + ")", null));
            }).start();
        }

        @JavascriptInterface
        public void openUrl(String u) {
            runOnUiThread(() -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(u)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
                catch (Exception e) { toast("Impossible d'ouvrir le lien"); }
            });
        }

        @JavascriptInterface
        public void keepAwake(boolean on) {
            runOnUiThread(() -> { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
        }

        @JavascriptInterface
        public void saveFileOverwrite(String b64, String name, String mime) {
            if (Build.VERSION.SDK_INT < 29) return;
            byte[] data = Base64.decode(b64, Base64.DEFAULT);
            try {
                Uri col = MediaStore.Downloads.EXTERNAL_CONTENT_URI, u = null;
                String rel = Environment.DIRECTORY_DOWNLOADS + "/Numa/";
                try (Cursor c = getContentResolver().query(col, new String[]{MediaStore.MediaColumns._ID}, MediaStore.MediaColumns.DISPLAY_NAME + "=? AND " + MediaStore.MediaColumns.RELATIVE_PATH + "=?", new String[]{name, rel}, null)) {
                    if (c != null && c.moveToFirst()) u = android.content.ContentUris.withAppendedId(col, c.getLong(0));
                }
                if (u == null) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.MediaColumns.DISPLAY_NAME, name); v.put(MediaStore.MediaColumns.MIME_TYPE, mime); v.put(MediaStore.MediaColumns.RELATIVE_PATH, rel);
                    u = getContentResolver().insert(col, v);
                }
                try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) { o.write(data); }
            } catch (Exception e) { toast("Sauvegarde auto impossible : " + e.getMessage()); }
        }

        @JavascriptInterface
        public void spellCheck(int id, String text) {
            runOnUiThread(() -> {
                if (spell == null) { sendSpell(id, new JSONArray()); return; }
                spellIds.add(id); spellTexts.add(text);
                try { spell.getSentenceSuggestions(new TextInfo[]{new TextInfo(text, id, id)}, 5); }
                catch (Exception e) { spellIds.removeLastOccurrence(id); spellTexts.removeLastOccurrence(text); sendSpell(id, new JSONArray()); }
            });
        }

        @JavascriptInterface
        public void printFile(String b64, String name) {
            final byte[] data = Base64.decode(b64, Base64.DEFAULT);
            runOnUiThread(() -> {
                PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
                pm.print(name, new PrintDocumentAdapter() {
                    @Override public void onLayout(PrintAttributes o, PrintAttributes n, CancellationSignal c, LayoutResultCallback cb, Bundle x) {
                        if (c.isCanceled()) { cb.onLayoutCancelled(); return; }
                        cb.onLayoutFinished(new PrintDocumentInfo.Builder(name).setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT).build(), true);
                    }
                    @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor dest, CancellationSignal c, WriteResultCallback cb) {
                        try (FileOutputStream o = new FileOutputStream(dest.getFileDescriptor())) { o.write(data); cb.onWriteFinished(new PageRange[]{PageRange.ALL_PAGES}); }
                        catch (Exception e) { cb.onWriteFailed(e.getMessage()); }
                    }
                }, null);
            });
        }

        @JavascriptInterface
        public void saveFile(String b64, String name, String mime) {
            byte[] data = Base64.decode(b64, Base64.DEFAULT);
            String safe = name.replaceAll("[\\\\/:*?\"<>|]", "_");
            if (Build.VERSION.SDK_INT >= 29) {
                try {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.MediaColumns.DISPLAY_NAME, safe);
                    v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Numa");
                    Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(data); }
                    toast("Enregistré dans Téléchargements/Numa");
                } catch (Exception e) { toast("Erreur : " + e.getMessage()); }
            } else {
                pendingSave = data;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE); i.setType(mime); i.putExtra(Intent.EXTRA_TITLE, safe);
                runOnUiThread(() -> startActivityForResult(i, REQ_SAVE));
            }
        }

        @JavascriptInterface
        public void openFile(String b64, String name, String mime) { send(b64, name, mime, false); }

        @JavascriptInterface
        public void shareFile(String b64, String name, String mime) { send(b64, name, mime, true); }

        private void send(String b64, String name, String mime, boolean share) {
            try {
                File dir = new File(getCacheDir(), "share");
                dir.mkdirs();
                File[] old = dir.listFiles();
                if (old != null) for (File f : old) f.delete();
                String safe = name.replaceAll("[\\\\/:*?\"<>|]", "_");
                File f = new File(dir, safe);
                try (FileOutputStream fo = new FileOutputStream(f)) { fo.write(Base64.decode(b64, Base64.DEFAULT)); }
                Uri uri = Uri.parse("content://com.matthieu.cours.files/" + Uri.encode(safe));
                Intent i;
                if (share) {
                    i = new Intent(Intent.ACTION_SEND);
                    i.setType(mime);
                    i.putExtra(Intent.EXTRA_STREAM, uri);
                } else {
                    i = new Intent(Intent.ACTION_VIEW);
                    i.setDataAndType(uri, mime);
                }
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                Intent ch = Intent.createChooser(i, share ? "Partager" : "Ouvrir avec");
                ch.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> {
                    try { startActivity(ch); }
                    catch (ActivityNotFoundException e) { Toast.makeText(MainActivity.this, "Aucune app pour ouvrir ce fichier", Toast.LENGTH_SHORT).show(); }
                });
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Erreur : " + e.getMessage(), Toast.LENGTH_SHORT).show());
            }
        }
    }

    static String[] doReq(String method, URL u, String ip, String headersJson, String body) throws Exception {
        URL target = ip == null ? u : new URL(u.getProtocol(), ip, u.getPort(), u.getFile());
        HttpURLConnection c = (HttpURLConnection) target.openConnection();
        if (ip != null && c instanceof HttpsURLConnection) {
            final String host = u.getHost(); HttpsURLConnection hc = (HttpsURLConnection) c;
            hc.setSSLSocketFactory(new SniFactory((SSLSocketFactory) SSLSocketFactory.getDefault(), host));
            hc.setHostnameVerifier((h, ses) -> HttpsURLConnection.getDefaultHostnameVerifier().verify(host, ses));
            c.setRequestProperty("Host", host);
        }
        c.setRequestMethod(method); c.setConnectTimeout(20000); c.setReadTimeout(240000);
        JSONObject hd = new JSONObject(headersJson == null || headersJson.isEmpty() ? "{}" : headersJson);
        Iterator<String> it = hd.keys(); while (it.hasNext()) { String k = it.next(); c.setRequestProperty(k, hd.getString(k)); }
        if (body != null && !body.isEmpty()) { c.setDoOutput(true); try (OutputStream o = c.getOutputStream()) { o.write(body.getBytes("UTF-8")); } }
        int code = c.getResponseCode();
        InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        if (in != null) { byte[] buf = new byte[16384]; int n; while ((n = in.read(buf)) > 0) bo.write(buf, 0, n); in.close(); }
        String out = bo.toString("UTF-8"); c.disconnect();
        return new String[]{String.valueOf(code), out};
    }

    static String doh(String host) {
        String[] urls = {"https://1.1.1.1/dns-query?type=A&name=", "https://8.8.8.8/resolve?type=A&name=", "https://1.0.0.1/dns-query?type=A&name="};
        for (String b : urls) {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(b + host).openConnection();
                c.setRequestProperty("Accept", "application/dns-json"); c.setConnectTimeout(8000); c.setReadTimeout(8000);
                InputStream in = c.getInputStream(); ByteArrayOutputStream bo = new ByteArrayOutputStream();
                byte[] buf = new byte[4096]; int n; while ((n = in.read(buf)) > 0) bo.write(buf, 0, n); in.close(); c.disconnect();
                JSONArray a = new JSONObject(bo.toString("UTF-8")).optJSONArray("Answer");
                if (a != null) for (int i = 0; i < a.length(); i++) { JSONObject o = a.getJSONObject(i); if (o.optInt("type") == 1) return o.getString("data"); }
            } catch (Exception ignored) {}
        }
        return null;
    }

    static class SniFactory extends SSLSocketFactory {
        final SSLSocketFactory d; final String host;
        SniFactory(SSLSocketFactory d, String host) { this.d = d; this.host = host; }
        Socket fix(Socket s) {
            if (s instanceof SSLSocket) {
                SSLSocket ss = (SSLSocket) s;
                try { SSLParameters p = ss.getSSLParameters(); p.setServerNames(java.util.Collections.singletonList(new SNIHostName(host))); ss.setSSLParameters(p); } catch (Exception ignored) {}
                try { ss.getClass().getMethod("setHostname", String.class).invoke(ss, host); } catch (Exception ignored) {}
            }
            return s;
        }
        @Override public String[] getDefaultCipherSuites() { return d.getDefaultCipherSuites(); }
        @Override public String[] getSupportedCipherSuites() { return d.getSupportedCipherSuites(); }
        @Override public Socket createSocket(Socket s, String h, int p, boolean ac) throws IOException { return fix(d.createSocket(s, host, p, ac)); }
        @Override public Socket createSocket(String h, int p) throws IOException { return fix(d.createSocket(h, p)); }
        @Override public Socket createSocket(String h, int p, InetAddress la, int lp) throws IOException { return fix(d.createSocket(h, p, la, lp)); }
        @Override public Socket createSocket(InetAddress h, int p) throws IOException { return fix(d.createSocket(h, p)); }
        @Override public Socket createSocket(InetAddress h, int p, InetAddress la, int lp) throws IOException { return fix(d.createSocket(h, p, la, lp)); }
    }
}
