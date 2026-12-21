package ru.lfk.local;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONObject;

/** Foreground-only native metadata checks; no APK downloads or WebView networking. */
final class UpdateChecker {
    private static final String ENDPOINT =
        "https://api.github.com/repos/Miezhiko/Shavasana/releases/latest";
    private static final long HOUR = UpdateSchedule.HOUR;
    private final Activity activity;
    private final SharedPreferences preferences;
    private final ConnectivityManager connectivity;
    private final String installedVersion;
    private final Handler timer = new Handler(Looper.getMainLooper());
    private final Runnable ticker = this::tick;
    private boolean active, checking, listening;
    private boolean manualRequested;
    private AlertDialog dialog;
    private Release pending;

    private static final class Release {
        final String version, url;
        Release(String version, String url) { this.version = version; this.url = url; }
    }

    UpdateChecker(Activity activity, SharedPreferences preferences) {
        this.activity = activity;
        this.preferences = preferences;
        connectivity = activity.getSystemService(ConnectivityManager.class);
        String version;
        try {
            version = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionName;
        } catch (android.content.pm.PackageManager.NameNotFoundException error) { version = ""; }
        installedVersion = version == null ? "" : version;
        String cachedVersion = preferences.getString("updateAvailableVersion", "");
        String cachedUrl = preferences.getString("updateAvailableUrl", "");
        if (ReleaseVersion.newer(cachedVersion, installedVersion)
                && cachedVersion.equals(ReleaseVersion.fromAsset("shavasana-" + cachedVersion + ".apk", cachedUrl)))
            pending = new Release(cachedVersion, cachedUrl);
    }

    private final ConnectivityManager.NetworkCallback network = new ConnectivityManager.NetworkCallback() {
        @Override public void onCapabilitiesChanged(Network network, NetworkCapabilities capabilities) {
            if (capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET))
                activity.runOnUiThread(() -> {
                    offer(false);
                    check(false);
                });
        }
    };

    private boolean workout;
    void workout(boolean on) { workout = on; }

    boolean automatic() { return preferences.getBoolean("automatic", true); }

    void automatic(boolean on) {
        preferences.edit().putBoolean("automatic", on).apply();
        if (on && active) tick();
    }

    void resume() {
        active = true;
        if (connectivity != null && !listening) {
            try {
                connectivity.registerDefaultNetworkCallback(network);
                listening = true;
            } catch (RuntimeException ignored) { /* A resume-time check still works. */ }
        }
        offer(false);
        tick();
    }

    void pause() {
        active = false;
        timer.removeCallbacks(ticker);
        if (listening) {
            connectivity.unregisterNetworkCallback(network);
            listening = false;
        }
        if (dialog != null) { dialog.dismiss(); dialog = null; }
    }

    // Some networks reach GitHub before Android can validate its own probe.
    // Let the bounded HTTPS request establish reachability instead.
    private boolean online() {
        if (connectivity == null) return false;
        NetworkCapabilities caps = connectivity.getNetworkCapabilities(connectivity.getActiveNetwork());
        return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }

    private void tick() {
        timer.removeCallbacks(ticker);
        if (!active) return;
        offer(false);
        check(false);
        timer.postDelayed(ticker, UpdateSchedule.RETRY_INTERVAL);
    }

    void checkNow() { check(true); }

    private void check(boolean manual) {
        if (!active || (!manual && (!automatic() || workout))) return;
        if (!online()) {
            if (manual) message("Нет подключения к интернету");
            return;
        }
        if (manual) {
            manualRequested = true;
            message("Проверяю обновления…");
        }
        if (checking) return;
        long now = System.currentTimeMillis();
        long next = preferences.getLong("updateNextCheck", 0);
        if (!UpdateSchedule.due(installedVersion, preferences.getString("updateCheckedVersion", ""), now, next, manual)) return;
        checking = true;
        new Thread(() -> {
            Release result = null;
            boolean success = false;
            try {
                JSONObject release = fetch();
                boolean hasApk = false;
                if (!release.getBoolean("draft") && !release.getBoolean("prerelease")) {
                    JSONArray assets = release.getJSONArray("assets");
                    for (int i = 0; i < assets.length(); i++) {
                        JSONObject asset = assets.getJSONObject(i);
                        if (!"uploaded".equals(asset.optString("state"))) continue;
                        String url = asset.optString("browser_download_url");
                        String version = ReleaseVersion.fromAsset(asset.optString("name"), url);
                        if (version == null || !("v" + version).equals(release.optString("tag_name"))) continue;
                        hasApk = true;
                        if (ReleaseVersion.newer(version, installedVersion)
                                && (result == null || ReleaseVersion.newer(version, result.version)))
                            result = new Release(version, url);
                    }
                }
                if (!hasApk) throw new java.io.IOException("No compatible APK in release");
                success = true;
            } catch (Exception ignored) { /* Offline, rate-limited or invalid: stay silent. */ }
            SharedPreferences.Editor saved = preferences.edit()
                .putString("updateCheckedVersion", installedVersion)
                .putLong("updateNextCheck", System.currentTimeMillis()
                    + (success ? UpdateSchedule.CHECK_INTERVAL : UpdateSchedule.RETRY_INTERVAL));
            if (success) {
                if (result == null) saved.remove("updateAvailableVersion").remove("updateAvailableUrl");
                else saved.putString("updateAvailableVersion", result.version).putString("updateAvailableUrl", result.url);
            }
            saved.apply();
            final Release found = result;
            final boolean completed = success;
            activity.runOnUiThread(() -> {
                checking = false;
                boolean requested = manualRequested;
                manualRequested = false;
                if (completed) pending = found;
                if (!active) return;
                if (!completed) {
                    if (requested) message("Не удалось проверить обновления. Попробуйте позже.");
                } else if (pending != null) offer(requested);
                else if (requested) message("Установлена последняя опубликованная версия");
            });
        }, "shavasana-updates").start();
    }

    private static JSONObject fetch() throws Exception {
        HttpsURLConnection connection = (HttpsURLConnection) new URL(ENDPOINT).openConnection();
        connection.setUseCaches(false);
        connection.setRequestProperty("Cache-Control", "no-cache");
        connection.setConnectTimeout(5000);
        connection.setReadTimeout(8000);
        connection.setInstanceFollowRedirects(false);
        connection.setRequestProperty("Accept", "application/vnd.github+json");
        connection.setRequestProperty("User-Agent", "Shavasana-Android");
        connection.setRequestProperty("X-GitHub-Api-Version", "2022-11-28");
        try {
            if (connection.getResponseCode() != 200) throw new java.io.IOException("Release unavailable");
            try (InputStream input = connection.getInputStream();
                 ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[8192];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    if (output.size() + count > 1024 * 1024) throw new java.io.IOException("Release too large");
                    output.write(buffer, 0, count);
                }
                return new JSONObject(new String(output.toByteArray(), StandardCharsets.UTF_8));
            }
        } finally { connection.disconnect(); }
    }

    private void offer(boolean force) {
        if (workout || (!force && !automatic()) || !active || pending == null || dialog != null || activity.isFinishing() || activity.isDestroyed() || !online()) return;
        Release release = pending;
        long now = System.currentTimeMillis();
        long offered = preferences.getLong("updateOfferedAt", 0);
        if (!force && release.version.equals(preferences.getString("updateOfferedVersion", ""))
                && now >= offered && now - offered < 24 * HOUR) return;
        String title = "Доступно обновление";
        String body = "Shavasana " + release.version +
            "\nСкачайте APK через браузер и установите поверх текущего приложения. Практики и статистика сохранятся.";
        dialog = new AlertDialog.Builder(activity)
            .setTitle(title).setMessage(body)
            .setNegativeButton("Позже", (d, which) -> rememberOffer(release))
            .setPositiveButton("Скачать", (d, which) -> {
                try {
                    activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(release.url))
                        .addCategory(Intent.CATEGORY_BROWSABLE));
                    rememberOffer(release);
                } catch (ActivityNotFoundException error) {
                    Toast.makeText(activity, "Не найден браузер", Toast.LENGTH_LONG).show();
                }
            }).create();
        dialog.setOnDismissListener(d -> dialog = null);
        dialog.setOnCancelListener(d -> rememberOffer(release));
        dialog.show();
    }

    private void rememberOffer(Release release) {
        preferences.edit().putString("updateOfferedVersion", release.version)
            .putLong("updateOfferedAt", System.currentTimeMillis()).apply();
    }

    private void message(String text) {
        Toast.makeText(activity, text, Toast.LENGTH_LONG).show();
    }
}
