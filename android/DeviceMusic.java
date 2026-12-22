package ru.lfk.local;

import android.app.Activity;
import android.content.*;
import android.database.Cursor;
import android.media.MediaPlayer;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import android.provider.OpenableColumns;
import android.widget.Toast;
import java.io.*;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.*;

final class DeviceMusic {
  static final int PICK = 63, FOLDER = 64;
  private final Main app;
  private final File file;
  private MediaPlayer player;
  private boolean ready, foreground, importing;
  private int position;

  DeviceMusic(Main app) {
    this.app = app;
    prefs = app.getSharedPreferences("music", 0);
    file = new File(app.getFilesDir(), "background.audio");
  }

  private void message(String text) {
    Toast.makeText(app, text, Toast.LENGTH_LONG).show();
  }

  private final SharedPreferences prefs;
  private ShuffleQueue<Uri> playlist;
  private Uri current;
  private int generation;

  String folderName() { return prefs.getString("folderName", ""); }

  void chooseFolder() {
    if (importing) {
      message("Дождитесь окончания загрузки");
      return;
    }
    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
                        .putExtra(Intent.EXTRA_LOCAL_ONLY, true)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION |
                                  Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
    try {
      app.startActivityForResult(intent, FOLDER);
    } catch (ActivityNotFoundException e) {
      message("Не найдено приложение для выбора папки");
    }
  }

  private List<Uri> tracks(Uri tree) {
    String root = DocumentsContract.getTreeDocumentId(tree);
    Uri children =
        DocumentsContract.buildChildDocumentsUriUsingTree(tree, root);
    List<Uri> result = new ArrayList<>();
    try (Cursor c = app.getContentResolver().query(
             children,
             new String[] {Document.COLUMN_DOCUMENT_ID,
                           Document.COLUMN_MIME_TYPE,
                           Document.COLUMN_DISPLAY_NAME},
             null, null, null)) {
      if (c == null)
        throw new IllegalStateException();
      while (c.moveToNext()) {
        String mime = c.getString(1), name = c.getString(2);
        if (Document.MIME_TYPE_DIR.equals(mime))
          continue;
        if ((mime != null && mime.startsWith("audio/")) ||
            (name != null &&
             name.matches(
                 "(?i).+\\.(mp3|m4a|aac|flac|ogg|oga|wav|opus|mid|amr)")))
          result.add(DocumentsContract.buildDocumentUriUsingTree(
              tree, c.getString(0)));
      }
    }
    return result;
  }

  private void releaseGrant(String tree) {
    if (tree.isEmpty())
      return;
    try {
      app.getContentResolver().releasePersistableUriPermission(
          Uri.parse(tree), Intent.FLAG_GRANT_READ_URI_PERMISSION);
    } catch (SecurityException ignored) {
    }
  }

  void folderResult(int status, Intent data) {
    if (status != Activity.RESULT_OK || data == null || data.getData() == null)
      return;
    Uri tree = data.getData();
    if (!"content".equals(tree.getScheme()))
      return;
    importing = true;
    new Thread(() -> {
      try {
        if (tracks(tree).isEmpty()) {
          app.runOnUiThread(() -> {
            importing = false;
            message("В папке нет музыки. Выберите папку с аудиофайлами.");
          });
          return;
        }
        Uri root = DocumentsContract.buildDocumentUriUsingTree(
            tree, DocumentsContract.getTreeDocumentId(tree));
        String label = "Музыка";
        try (Cursor c = app.getContentResolver().query(
                 root, new String[] {Document.COLUMN_DISPLAY_NAME}, null, null,
                 null)) {
          if (c != null && c.moveToFirst() && !c.isNull(0))
            label = c.getString(0);
        }
        String display = label;
        app.runOnUiThread(() -> {
          importing = false;
          if (app.isDestroyed())
            return;
          try {
            app.getContentResolver().takePersistableUriPermission(
                tree, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            String old = prefs.getString("tree", "");
            prefs.edit()
                .putString("tree", tree.toString())
                .putString("folderName", display)
                .apply();
            if (!old.equals(tree.toString()))
              releaseGrant(old);
            app.js("deviceMusicReady(true)");
          } catch (SecurityException e) {
            message("Не удалось сохранить доступ к папке");
          }
        });
      } catch (RuntimeException e) {
        app.runOnUiThread(() -> {
          importing = false;
          message("Не удалось открыть папку");
        });
      }
    }, "music-folder").start();
  }

  void choose() {
    if (importing) {
      message("Дождитесь загрузки трека");
      return;
    }
    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("audio/*")
                        .putExtra(Intent.EXTRA_LOCAL_ONLY, true);
    try {
      app.startActivityForResult(intent, PICK);
    } catch (ActivityNotFoundException e) {
      message("Не найдено приложение для выбора файла");
    }
  }

  void result(int status, Intent data) {
    if (status != Activity.RESULT_OK || data == null)
      return;
    Uri uri = data.getData();
    if (uri == null || !"content".equals(uri.getScheme()))
      return;
    importing = true;
    message("Копируем музыку…");
    new Thread(() -> {
      File tmp = null;
      try {
        ContentResolver resolver = app.getContentResolver();
        String name = "Моя музыка";
        try (Cursor c = resolver.query(
                 uri, new String[] {OpenableColumns.DISPLAY_NAME}, null, null,
                 null)) {
          if (c != null && c.moveToFirst() && !c.isNull(0))
            name = c.getString(0);
        }
        tmp = File.createTempFile("track", ".tmp", app.getCacheDir());
        try (InputStream in = resolver.openInputStream(uri);
             OutputStream out = new FileOutputStream(tmp)) {
          byte[] buf = new byte[65536];
          int n;
          while ((n = in.read(buf)) != -1) {
            if (Thread.currentThread().isInterrupted() || app.isDestroyed())
              return;
            out.write(buf, 0, n);
          }
        }
        // Validate before replacing the previous, playable track.
        MediaPlayer probe = new MediaPlayer();
        try {
          probe.setDataSource(tmp.getAbsolutePath());
          probe.prepare();
          if (probe.getDuration() <= 0)
            throw new IOException();
        } finally {
          probe.release();
        }
        final String display = name;
        final File source = tmp;
        app.runOnUiThread(() -> {
          importing = false;
          try {
            if (app.isDestroyed())
              return;
            Files.move(source.toPath(), file.toPath(),
                       StandardCopyOption.ATOMIC_MOVE,
                       StandardCopyOption.REPLACE_EXISTING);
            app.getSharedPreferences("music", 0)
                .edit()
                .putString("name", display)
                .apply();
            app.js("deviceMusicReady()");
          } catch (IOException e) {
            message("Не удалось сохранить музыку");
          } finally {
            source.delete();
          }
        });
        tmp = null;
      } catch (IOException | RuntimeException e) {
        app.runOnUiThread(() -> {
          importing = false;
          if (!app.isDestroyed())
            message("Не удалось открыть аудиофайл. Проверьте формат и "
                    + "свободное место.");
        });
      } finally {
        if (tmp != null)
          tmp.delete();
      }
    }, "import-audio").start();
  }

  String name() {
    return file.exists()
        ? app.getSharedPreferences("music", 0).getString("name", "Моя музыка")
        : "";
  }

  void foreground(boolean active) {
    foreground = active;
    if (!active)
      stop(true);
  }

  void stop(boolean remember) {
    generation++;
    if (!remember) {
      position = 0;
      playlist = null;
      current = null;
    }
    if (player == null)
      return;
    if (remember && ready)
      position = player.getCurrentPosition();
    player.release();
    player = null;
    ready = false;
  }

  void play(float level, boolean resume, boolean folder) {
    stop(resume);
    if (!foreground || level <= 0)
      return;
    if (!folder) {
      prepare(level, null);
      return;
    }
    if (current != null && playlist != null) {
      prepare(level, current);
      return;
    }
    int request = generation;
    Uri tree = Uri.parse(prefs.getString("tree", ""));
    new Thread(() -> {
      try {
        List<Uri> found = tracks(tree);
        app.runOnUiThread(() -> {
          if (request != generation || !foreground)
            return;
          playlist = new ShuffleQueue<>(found);
          advance(level, false);
        });
      } catch (RuntimeException e) {
        app.runOnUiThread(() -> {
          if (request == generation)
            message("Нет доступа к музыке. Выберите папку заново.");
        });
      }
    }, "scan-playlist").start();
  }

  private void advance(float level, boolean failed) {
    if (player != null)
      player.release();
    player = null;
    ready = false;
    position = 0;
    if (failed)
      playlist.skipFailed();
    current = playlist.next();
    if (current == null) {
      message("Нет доступных треков. Проверьте папку и формат файлов.");
      return;
    }
    prepare(level, current);
  }

  private void prepare(float level, Uri track) {
    MediaPlayer p = new MediaPlayer();
    player = p;
    p.setOnErrorListener((failed, what, extra) -> {
      if (failed == player) {
        if (track != null)
          advance(level, true);
        else {
          stop(false);
          message("Не удалось воспроизвести музыку");
        }
      }
      return true;
    });
    p.setOnCompletionListener(done -> {
      if (done == player && track != null && foreground)
        advance(level, false);
    });
    p.setOnPreparedListener(prepared -> {
      if (prepared != player || !foreground)
        return;
      ready = true;
      if (position > 0)
        prepared.seekTo(position);
      prepared.start();
    });
    try {
      if (track == null)
        p.setDataSource(file.getAbsolutePath());
      else
        p.setDataSource(app, track);
      p.setLooping(track == null);
      p.setVolume(level, level);
      p.prepareAsync();
    } catch (IOException | RuntimeException e) {
      if (track == null) {
        stop(false);
        message("Выберите аудиофайл ещё раз");
      } else {
        // Avoid recursive retries when a storage device is disconnected.
        app.getWindow().getDecorView().post(() -> {
          if (player == p)
            advance(level, true);
        });
      }
    }
  }
}
