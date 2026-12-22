package ru.lfk.local;

import android.app.Activity;
import android.content.*;
import android.database.Cursor;
import android.media.MediaPlayer;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.widget.Toast;
import java.io.*;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;

final class DeviceMusic {
  static final int PICK = 63;
  private final Main app;
  private final File file;
  private MediaPlayer player;
  private boolean ready, foreground, importing;
  private int position;

  DeviceMusic(Main app) {
    this.app = app;
    file = new File(app.getFilesDir(), "background.audio");
  }

  private void message(String text) {
    Toast.makeText(app, text, Toast.LENGTH_LONG).show();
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
            message("Не удалось открыть аудиофайл. Проверьте формат и " +
                    "свободное место.");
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
    if (!remember)
      position = 0;
    if (player == null)
      return;
    if (remember && ready)
      position = player.getCurrentPosition();
    player.release();
    player = null;
    ready = false;
  }

  void play(float level, boolean resume) {
    stop(resume);
    if (!foreground || level <= 0)
      return;
    MediaPlayer p = new MediaPlayer();
    player = p;
    p.setOnErrorListener((failed, what, extra) -> {
      if (failed == player) {
        stop(false);
        message("Не удалось воспроизвести музыку");
      }
      return true;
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
      p.setDataSource(file.getAbsolutePath());
      p.setLooping(true);
      p.setVolume(level, level);
      p.prepareAsync();
    } catch (IOException | RuntimeException e) {
      stop(false);
      message("Выберите аудиофайл ещё раз");
    }
  }
}
