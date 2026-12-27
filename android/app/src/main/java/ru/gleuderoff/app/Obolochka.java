package ru.gleuderoff.app;

import android.content.Context;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.ProcessedRoute;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * Обновляемая программа: скачанные файлы лежат в памяти приложения (app-update/номер), встроенные не меняются.
 * Если новая версия три раза не запустилась, приложение само возвращается к встроенной. Пара на ПК: src/main/shell.ts.
 */
@CapacitorPlugin(name = "Obolochka")
public class Obolochka extends Plugin {
    private static File active = null;

    private static File root(Context c) { return new File(c.getFilesDir(), "app-update"); }
    private static File folder(Context c, long build) { return new File(root(c), String.valueOf(build)); }
    private static boolean good(String p) { return p != null && !p.contains("..") && p.matches("index\\.html|build\\.json|assets/[\\w.-]+"); }

    private static byte[] all(InputStream in) throws IOException {
        try (InputStream s = in; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] b = new byte[65536];
            for (int n; (n = s.read(b)) > 0; ) out.write(b, 0, n);
            return out.toByteArray();
        }
    }
    private static void save(File f, byte[] data) throws IOException {
        File dir = f.getParentFile();
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("Нет места");
        File tmp = new File(f.getPath() + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) { out.write(data); out.getFD().sync(); }
        if (!tmp.renameTo(f)) throw new IOException("Нет места");
    }
    private static JSONObject state(Context c) {
        JSONObject s;
        try { s = new JSONObject(new String(all(new FileInputStream(new File(root(c), "state.json"))), StandardCharsets.UTF_8)); } catch (Exception e) { s = new JSONObject(); }
        try {
            if (!s.has("build")) s.put("build", 0);
            if (!s.has("tries")) s.put("tries", 0);
            if (!s.has("bad")) s.put("bad", new JSONArray());
        } catch (Exception ignored) { }
        return s;
    }
    private static void write(Context c, JSONObject s) throws IOException { save(new File(root(c), "state.json"), s.toString().getBytes(StandardCharsets.UTF_8)); }
    private static void remove(File f) {
        File[] list = f.listFiles();
        if (list != null) for (File x : list) remove(x);
        f.delete();
    }
    private static String sha(byte[] b) throws Exception {
        StringBuilder s = new StringBuilder();
        for (byte x : MessageDigest.getInstance("SHA-256").digest(b)) s.append(String.format("%02x", x));
        return s.toString();
    }

    /** Выбирает папку программы на этот запуск; вызывается до загрузки страницы */
    static void pick(Context c) {
        active = null;
        try {
            JSONObject s = state(c);
            long build = s.getLong("build");
            if (build == 0) return;
            long own = 0;
            try { own = new JSONObject(new String(all(c.getAssets().open("public/build.json")), StandardCharsets.UTF_8)).getLong("build"); } catch (Exception ignored) { }
            if (build <= own) { remove(root(c)); return; }
            File dir = folder(c, build);
            if (s.getInt("tries") >= 3 || !new File(dir, "index.html").isFile()) {
                remove(dir);
                s.getJSONArray("bad").put(build);
                s.put("build", 0).put("tries", 0);
                write(c, s);
                return;
            }
            s.put("tries", s.getInt("tries") + 1);
            write(c, s);
            active = dir;
        } catch (Exception ignored) { active = null; }
    }

    static ProcessedRoute route(String base, String path) {
        ProcessedRoute r = new ProcessedRoute();
        String p = path == null ? "" : path.startsWith("/") ? path.substring(1) : path;
        File f = active != null && good(p) ? new File(active, p) : null;
        boolean ours = f != null && f.isFile();
        r.setAsset(!ours);
        r.setPath(ours ? f.getPath() : base + path);
        return r;
    }

    /** откуда взять файл с нужным отпечатком: новая папка, встроенный, прежняя версия */
    private byte[] find(JSONObject f, long build, long old) throws Exception {
        String p = f.getString("p"), want = f.getString("sha");
        if (!good(p)) throw new IOException("Неверный путь");
        for (int i = 0; i < 3; i++) {
            try {
                if (i == 2 && old == 0) continue;
                byte[] b = i == 1 ? all(getContext().getAssets().open("public/" + p)) : all(new FileInputStream(new File(folder(getContext(), i == 0 ? build : old), p)));
                if (sha(b).equals(want)) return b;
            } catch (IOException ignored) { }
        }
        return null;
    }
    private static long build(PluginCall call) throws Exception {
        long n = call.getData().getLong("build");
        if (n <= 0) throw new IOException("Неверный номер");
        return n;
    }

    @PluginMethod
    public void missing(PluginCall call) {
        try {
            JSONArray in = new JSONArray(call.getString("files")), out = new JSONArray();
            long b = build(call), old = state(getContext()).getLong("build");
            for (int i = 0; i < in.length(); i++) if (find(in.getJSONObject(i), b, old) == null) out.put(in.getJSONObject(i));
            call.resolve(new JSObject().put("files", out.toString()));
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    @PluginMethod
    public void put(PluginCall call) {
        try {
            String p = call.getString("path");
            if (!good(p)) throw new IOException("Неверный путь");
            save(new File(folder(getContext(), build(call)), p), Base64.decode(call.getString("data"), Base64.DEFAULT));
            call.resolve();
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    @PluginMethod
    public void activate(PluginCall call) {
        try {
            Context c = getContext();
            JSONArray files = new JSONArray(call.getString("files"));
            JSONObject s = state(c);
            long b = build(call), old = s.getLong("build");
            boolean page = false;
            for (int i = 0; i < files.length(); i++) {
                JSONObject f = files.getJSONObject(i);
                byte[] data = find(f, b, old);
                if (data == null) throw new IOException("Нет файла " + f.getString("p"));
                File to = new File(folder(c, b), f.getString("p"));
                if (!to.isFile() || !sha(all(new FileInputStream(to))).equals(f.getString("sha"))) save(to, data);
                page |= f.getString("p").equals("index.html");
            }
            if (!page) throw new IOException("Нет страницы программы");
            s.put("build", b).put("tries", 0);
            write(c, s);
            File[] list = root(c).listFiles();
            if (list != null) for (File x : list) if (x.isDirectory() && !x.getName().equals(String.valueOf(b)) && !x.getName().equals(String.valueOf(old))) remove(x);
            call.resolve();
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    @PluginMethod
    public void ok(PluginCall call) {
        try {
            JSONObject s = state(getContext());
            if (s.getInt("tries") > 0) write(getContext(), s.put("tries", 0));
            call.resolve();
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    @PluginMethod
    public void bad(PluginCall call) {
        try { call.resolve(new JSObject().put("list", state(getContext()).getJSONArray("bad").toString())); } catch (Exception e) { call.reject(e.getMessage()); }
    }

    /** новая программа открывается сразу: страница перечитывается из новой папки */
    @PluginMethod
    public void restart(PluginCall call) {
        call.resolve();
        getActivity().runOnUiThread(() -> { pick(getContext()); getBridge().getWebView().reload(); });
    }
}
