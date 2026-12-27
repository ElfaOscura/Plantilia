package app.plantilia;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.UriPermission;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import android.provider.Settings;

import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Copia visible mediante SAF y envío de fotos a Google Lens. */
@CapacitorPlugin(name = "PlantiliaNative")
public class PlantiliaNativePlugin extends Plugin {

    private static final String PREFS = "plantilia";
    private static final String KEY_TREE = "tree";
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void pickFolder(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        startActivityForResult(call, intent, "folderPicked");
    }

    @ActivityCallback
    private void folderPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.reject("cancelled");
            return;
        }
        Uri tree = data.getData();
        getContext().getContentResolver().takePersistableUriPermission(tree,
                Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit().putString(KEY_TREE, tree.toString()).apply();
        call.resolve(folderInfo(tree));
    }

    @PluginMethod
    public void getFolder(PluginCall call) {
        call.resolve(folderInfo(savedTree()));
    }

    private JSObject folderInfo(Uri tree) {
        JSObject out = new JSObject();
        out.put("name", tree == null ? "" : DocumentsContract.getTreeDocumentId(tree));
        return out;
    }

    /** Devuelve la carpeta guardada solo si el permiso sigue vigente. */
    private Uri savedTree() {
        String saved = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_TREE, null);
        if (saved == null) return null;
        for (UriPermission p : getContext().getContentResolver().getPersistedUriPermissions()) {
            if (p.getUri().toString().equals(saved) && p.isWritePermission()) return p.getUri();
        }
        return null;
    }

    /** Copia unidireccional teléfono -> carpeta elegida. Nunca borra nada en el destino. */
    @PluginMethod
    public void syncFolder(PluginCall call) {
        Uri tree = savedTree();
        if (tree == null) {
            call.reject("Elige primero una carpeta.");
            return;
        }
        worker.execute(() -> {
            try {
                File source = new File(getContext().getFilesDir(), "Plantilia");
                Uri root = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree));
                Map<String, Entry> top = list(tree, root);
                Uri target = directory(root, top, "Plantilia");
                int[] counts = new int[2];
                copyDir(tree, source, target, counts);
                JSObject out = new JSObject();
                out.put("copied", counts[0]);
                out.put("unchanged", counts[1]);
                call.resolve(out);
            } catch (Exception e) {
                call.reject("No se pudo sincronizar: " + e.getMessage(), e);
            }
        });
    }

    private static class Entry {
        Uri uri;
        boolean isDirectory;
        long size;
        long modified;
    }

    private Map<String, Entry> list(Uri tree, Uri dir) throws IOException {
        Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, DocumentsContract.getDocumentId(dir));
        String[] columns = {Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE,
                Document.COLUMN_SIZE, Document.COLUMN_LAST_MODIFIED};
        Map<String, Entry> out = new HashMap<>();
        try (Cursor c = getContext().getContentResolver().query(children, columns, null, null, null)) {
            if (c == null) throw new IOException("la carpeta no responde");
            while (c.moveToNext()) {
                Entry e = new Entry();
                e.uri = DocumentsContract.buildDocumentUriUsingTree(tree, c.getString(0));
                e.isDirectory = Document.MIME_TYPE_DIR.equals(c.getString(2));
                e.size = c.getLong(3);
                e.modified = c.getLong(4);
                out.put(c.getString(1), e);
            }
        }
        return out;
    }

    private Uri directory(Uri parent, Map<String, Entry> siblings, String name) throws IOException {
        Entry found = siblings.get(name);
        if (found != null && found.isDirectory) return found.uri;
        Uri made = DocumentsContract.createDocument(getContext().getContentResolver(), parent, Document.MIME_TYPE_DIR, name);
        if (made == null) throw new IOException("no se pudo crear " + name);
        return made;
    }

    private void copyDir(Uri tree, File source, Uri target, int[] counts) throws IOException {
        File[] files = source.listFiles();
        if (files == null) return;
        Map<String, Entry> existing = list(tree, target);
        ContentResolver resolver = getContext().getContentResolver();
        for (File file : files) {
            if (file.isDirectory()) {
                copyDir(tree, file, directory(target, existing, file.getName()), counts);
                continue;
            }
            Entry old = existing.get(file.getName());
            boolean json = file.getName().endsWith(".json") || file.getName().endsWith(".bak");
            // Los JSON se copian siempre; las fotos y ZIP solo si cambiaron.
            if (!json && old != null && old.size == file.length() && old.modified >= file.lastModified()) {
                counts[1]++;
                continue;
            }
            Uri doc = old != null ? old.uri
                    : DocumentsContract.createDocument(resolver, target, "application/octet-stream", file.getName());
            if (doc == null) throw new IOException("no se pudo crear " + file.getName());
            try (InputStream in = new FileInputStream(file); OutputStream out = resolver.openOutputStream(doc, "wt")) {
                if (out == null) throw new IOException("no se pudo escribir " + file.getName());
                byte[] buffer = new byte[65536];
                int n;
                while ((n = in.read(buffer)) > 0) out.write(buffer, 0, n);
            }
            counts[0]++;
        }
    }

    /** Abre los ajustes de ubicación del teléfono o los permisos de la app. */
    @PluginMethod
    public void openSettings(PluginCall call) {
        Intent intent = "app".equals(call.getString("target"))
                ? new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null))
                : new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
        try {
            getActivity().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("No se pudieron abrir los ajustes.");
        }
    }

    /** Envía un ZIP a la app de nube elegida, o abre el menú Compartir. */
    @PluginMethod
    public void shareZip(PluginCall call) {
        File file = new File(getContext().getCacheDir(), new File(call.getString("fileName", "")).getName());
        if (!file.isFile()) {
            call.reject("No se encontró el respaldo.");
            return;
        }
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType("application/zip");
        send.putExtra(Intent.EXTRA_STREAM, uri);
        send.putExtra(Intent.EXTRA_TITLE, file.getName());
        send.setClipData(ClipData.newRawUri(file.getName(), uri));
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

        String pkg = call.getString("packageName", "");
        try {
            getActivity().startActivity(pkg.isEmpty() ? Intent.createChooser(send, "Guardar respaldo en…") : send.setPackage(pkg));
            call.resolve();
        } catch (ActivityNotFoundException | SecurityException e) {
            call.reject("Esa app no está instalada. Instálala o usa \"Otra app\".");
        }
    }

    /** Intenta Google Lens, luego la app de Google y por último el menú Compartir. */
    @PluginMethod
    public void openLens(PluginCall call) {
        String name = call.getString("fileName", "");
        File file = new File(getContext().getCacheDir(), new File(name).getName());
        if (!file.isFile()) {
            call.reject("No se encontró la foto.");
            return;
        }
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType("image/jpeg");
        send.putExtra(Intent.EXTRA_STREAM, uri);
        send.setClipData(ClipData.newRawUri("planta", uri));
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

        JSObject out = new JSObject();
        for (String pkg : new String[]{"com.google.ar.lens", "com.google.android.googlequicksearchbox"}) {
            try {
                getActivity().startActivity(new Intent(send).setPackage(pkg));
                out.put("target", "lens");
                call.resolve(out);
                return;
            } catch (ActivityNotFoundException | SecurityException ignored) {
                // Se prueba la siguiente opción.
            }
        }
        getActivity().startActivity(Intent.createChooser(send, "Identificar con…"));
        out.put("target", "chooser");
        call.resolve(out);
    }
}
