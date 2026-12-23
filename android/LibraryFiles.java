package ru.lfk.local;

import android.app.Activity;
import android.content.*;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.UUID;

// Only random, read-only snapshots can be granted to another application.
public final class LibraryFiles extends ContentProvider {
  private static final String AUTHORITY = "ru.lfk.local.library";
  private static final String MIME = "application/json";
  private static String filename(String kind) {
    return "shavasana-" + kind + ".json";
  }
  private static final int OPEN = 51, SAVE = 52, LIMIT = 8 * 1024 * 1024;
  private static final String PREFIX = "exercises-";

  private static File snapshot(Context context, String token) {
    return new File(context.getCacheDir(), PREFIX + token + ".json");
  }

  private File resolve(Uri uri) {
    String id = uri.getLastPathSegment();
    if (id == null || !id.matches("(practice|exercises|profile)_[a-f0-9-]{36}"))
      throw new IllegalArgumentException();
    return snapshot(getContext(), id);
  }

  public boolean onCreate() { return true; }
  public String getType(Uri uri) { return MIME; }
  public ParcelFileDescriptor openFile(Uri uri, String mode)
      throws FileNotFoundException {
    if (!"r".equals(mode))
      throw new FileNotFoundException();
    return ParcelFileDescriptor.open(resolve(uri),
                                     ParcelFileDescriptor.MODE_READ_ONLY);
  }
  public Cursor query(Uri uri, String[] columns, String where, String[] args,
                      String order) {
    if (columns == null)
      columns =
          new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
    MatrixCursor result = new MatrixCursor(columns);
    MatrixCursor.RowBuilder row = result.newRow();
    for (String col : columns) {
      if (OpenableColumns.DISPLAY_NAME.equals(col))
        row.add(filename(uri.getLastPathSegment().split("_")[0]));
      else if (OpenableColumns.SIZE.equals(col))
        row.add(resolve(uri).length());
      else
        row.add(null);
    }
    return result;
  }
  public Uri insert(Uri uri, ContentValues values) {
    throw new UnsupportedOperationException();
  }
  public int delete(Uri uri, String where, String[] args) {
    throw new UnsupportedOperationException();
  }
  public int update(Uri uri, ContentValues values, String where,
                    String[] args) {
    throw new UnsupportedOperationException();
  }

  static final class Exchange {
    private final Main app;
    private byte[] pending;
    private volatile String imported;

    Exchange(Main app) { this.app = app; }

    private void notifyUser(String text) {
      app.runOnUiThread(
          () -> Toast.makeText(app, text, Toast.LENGTH_LONG).show());
    }

    void export(String json, boolean share,String kind) {
      if(!kind.matches("practice|exercises|profile"))return;
      String name=filename(kind);
      byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
      if (bytes.length > LIMIT) {
        notifyUser("Файл больше 8 МБ");
        return;
      }
      if (!share) {
        pending = bytes;
        launch(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                   .addCategory(Intent.CATEGORY_OPENABLE)
                   .setType(MIME)
                   .putExtra(Intent.EXTRA_TITLE, name),
               SAVE);
        return;
      }
      try {
        File[] old = app.getCacheDir().listFiles(
            (dir, entry) -> entry.startsWith(PREFIX) && entry.endsWith(".json"));
        if (old != null)
          for (File f : old)
            if (System.currentTimeMillis() - f.lastModified() > 86400000L)
              f.delete();
        String token = kind+"_"+UUID.randomUUID().toString();
        Files.write(snapshot(app, token).toPath(), bytes);
        Uri uri = Uri.parse("content://" + AUTHORITY + "/" + token);
        Intent send = new Intent(Intent.ACTION_SEND)
                          .setType(MIME)
                          .putExtra(Intent.EXTRA_STREAM, uri)
                          .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        send.setClipData(ClipData.newUri(app.getContentResolver(), name, uri));
        launch(Intent.createChooser(send, "Поделиться файлом"), -1);
      } catch (IOException e) {
        notifyUser("Не удалось подготовить файл");
      }
    }

    void open() {
      launch(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                 .addCategory(Intent.CATEGORY_OPENABLE)
                 .setType("*/*"),
             OPEN);
    }

    private void launch(Intent intent, int request) {
      app.runOnUiThread(() -> {
        try {
          app.startActivityForResult(intent, request);
        } catch (ActivityNotFoundException e) {
          notifyUser("Нет приложения для работы с файлом");
        }
      });
    }

    String take() {
      String text = imported;
      imported = null;
      return text;
    }

    void result(int request, int status, Intent data) {
      if (request != SAVE && request != OPEN)
        return;
      byte[] bytes = pending;
      pending = null;
      if (status != Activity.RESULT_OK || data == null)
        return;
      Uri uri = data.getData();
      if (uri == null || !"content".equals(uri.getScheme()))
        return;
      new Thread(() -> {
        try {
          if (request == SAVE) {
            if (bytes == null) {
              notifyUser("Повторите сохранение");
              return;
            }
            try (OutputStream out =
                     app.getContentResolver().openOutputStream(uri, "wt")) {
              out.write(bytes);
            }
            notifyUser("Файл сохранён");
            return;
          }
          try (InputStream in = app.getContentResolver().openInputStream(uri);
               ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) != -1) {
              if (out.size() + n > LIMIT) {
                notifyUser("Файл больше 8 МБ");
                return;
              }
              out.write(buf, 0, n);
            }
            imported = StandardCharsets.UTF_8.newDecoder()
                           .decode(java.nio.ByteBuffer.wrap(out.toByteArray()))
                           .toString();
            app.runOnUiThread(() -> {
              if (!app.isDestroyed())
                app.js("libraryFileReady()");
            });
          }
        } catch (IOException | RuntimeException e) {
          notifyUser("Не удалось прочитать файл. Попробуйте выбрать другой.");
        }
      }, "library-file").start();
    }
  }
}
