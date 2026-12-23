package ru.lfk.local;
import android.app.*;
import android.provider.Settings;
import android.content.*;
import android.database.sqlite.*;
import android.os.*;
import android.speech.tts.*;
import android.webkit.*;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.widget.FrameLayout;
import java.util.*;
import org.json.JSONArray;

public class Main extends Activity {
  WebView web;
  DeviceMusic deviceMusic;
  UpdateChecker updates;
  SQLiteDatabase db;
  TextToSpeech speech;
  final Map<String, Voice> voices = new TreeMap<>();
  String pending, selected;
  float volume, speechRate;
  int utterance;
  void completed(String id) {
    runOnUiThread(() -> {
      if (!isDestroyed() && Integer.toString(utterance).equals(id))
        js("speechDone(" + utterance + ")");
    });
  }
  volatile boolean ready;
  volatile int greeting;
  public void onCreate(Bundle b) {
    super.onCreate(b);
    deviceMusic = new DeviceMusic(this);
    db = openOrCreateDatabase("practice.db", 0, null);
    db.execSQL(
        "CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY,data TEXT)");
    if ("practice".equals(getIntent().getAction())) {
      greeting=Reminder.slot(getIntent());
      Reminder.acknowledge(this,greeting);
    }
    speech =
        new TextToSpeech(this, status -> runOnUiThread(() -> {
                           if (status == 0 && speech.getVoices() != null)
                             for (Voice v : speech.getVoices())
                               if ("ru".equals(v.getLocale().getLanguage()) &&
                                   !v.isNetworkConnectionRequired() &&
                                   !v.getFeatures().contains("notInstalled"))
                                 voices.put(v.getName(), v);
                           ready = true;
                           if (pending != null)
                             say(pending, selected, volume, utterance, speechRate);
                         }));
    speech.setOnUtteranceProgressListener(new UtteranceProgressListener() {
      public void onStart(String id) {}
      public void onDone(String id) { completed(id); }
      public void onError(String id) { completed(id); }
    });
    updates = new UpdateChecker(this, getSharedPreferences("updates", 0));
    web = new WebView(this);
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
        if (!"file:///android_asset/index.html".equals(url)) return false;
        if (isFinishing() || isDestroyed()) {
          result.cancel();
          return true;
        }
        new AlertDialog.Builder(Main.this)
            .setTitle(getTitle())
            .setMessage(message)
            .setPositiveButton("Да", (dialog, which) -> result.confirm())
            .setNegativeButton("Отмена", (dialog, which) -> result.cancel())
            .setOnCancelListener(dialog -> result.cancel())
            .show();
        return true;
      }
    });
    // Resize the WebView viewport so fixed HTML controls stay inside system bars.
    FrameLayout root = new FrameLayout(this);
    root.setBackgroundColor(0xfff6f6ee);
    root.addView(web, new FrameLayout.LayoutParams(-1, -1));
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      root.setOnApplyWindowInsetsListener((v, w) -> {
        android.graphics.Insets safe = w.getInsets(
            WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()
            | WindowInsets.Type.ime());
        v.setPadding(safe.left, safe.top, safe.right, safe.bottom);
        return WindowInsets.CONSUMED;
      });
    }
    web.getSettings().setJavaScriptEnabled(true);
    web.getSettings().setAllowFileAccess(false);
    web.getSettings().setAllowContentAccess(false);
    web.getSettings().setBlockNetworkLoads(true);
    web.setWebViewClient(new WebViewClient() {
      public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        return true;
      }
    });
    web.addJavascriptInterface(new Bridge(), "Native");
    setContentView(root);
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setStatusBarColor(android.graphics.Color.TRANSPARENT);
      getWindow().setNavigationBarColor(android.graphics.Color.TRANSPARENT);
      int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
          | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
      getWindow().getInsetsController().setSystemBarsAppearance(light, light);
      root.requestApplyInsets();
    }
    web.loadUrl("file:///android_asset/index.html");
  }
  void say(String text, String name, float level, int token, float rate) {
    pending = text;
    selected = name;
    volume = level;
    speechRate = rate;
    utterance = token;
    if (!ready) return;
    speech.stop();
    if (text.isEmpty()) return;
    speech.setSpeechRate(rate);
    String id = Integer.toString(token);
    Voice v = voices.get(name);
    Bundle options = new Bundle();
    options.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, level);
    if (voices.isEmpty() ||
        speech.setVoice(v == null ? voices.values().iterator().next() : v) != TextToSpeech.SUCCESS ||
        speech.speak(text, TextToSpeech.QUEUE_FLUSH, options, id) != TextToSpeech.SUCCESS)
      completed(id);
  }
  private final LibraryFiles.Exchange files = new LibraryFiles.Exchange(this);
  @Override protected void onActivityResult(int request, int status, Intent data) {
    super.onActivityResult(request,status,data);
    if (request == DeviceMusic.PICK) deviceMusic.result(status,data);
    else if(request==DeviceMusic.FOLDER) deviceMusic.folderResult(status,data);
    else files.result(request,status,data);
  }
  public class Bridge {
    @JavascriptInterface public void chooseFolder() { runOnUiThread(deviceMusic::chooseFolder); }
    @JavascriptInterface public String folderName() { return deviceMusic.folderName(); }
    @JavascriptInterface public void chooseMusic() { runOnUiThread(deviceMusic::choose); }
    @JavascriptInterface public String musicName() { return deviceMusic.name(); }
    @JavascriptInterface public void playMusic(float level,boolean resume,boolean folder) {
      runOnUiThread(() -> deviceMusic.play(level,resume,folder));
    }
    @JavascriptInterface public void stopMusic(boolean remember) {
      runOnUiThread(() -> deviceMusic.stop(remember));
    }
    @JavascriptInterface public void exportLibrary(String json, boolean share,String kind) { files.export(json, share,kind); }
    @JavascriptInterface public void openLibrary() { files.open(); }
    @JavascriptInterface public String takeLibrary() { return files.take(); }
    @JavascriptInterface public void checkUpdates() { runOnUiThread(updates::checkNow); }
    @JavascriptInterface public boolean automatic() { return updates.automatic(); }
    @JavascriptInterface public void setAutomatic(boolean on) {
      runOnUiThread(() -> updates.automatic(on));
    }
    @JavascriptInterface
    public void exitApp() {
      runOnUiThread(() -> moveTaskToBack(true));
    }
    @JavascriptInterface
    public String load() {
      // Keep each row below Android's CursorWindow limit for long histories.
      try (android.database.Cursor c = db.rawQuery(
          "WITH RECURSIVE chunks(pos) AS (SELECT 1 UNION ALL SELECT pos+64000 FROM chunks WHERE pos+64000 <= (SELECT length(data) FROM state WHERE id=1)) SELECT substr(data,pos,64000) FROM state,chunks WHERE id=1 ORDER BY pos", null)) {
        StringBuilder result = new StringBuilder();
        while (c.moveToNext()) result.append(c.getString(0));
        return result.length()==0 ? "null" : result.toString();
      }
    }
    @JavascriptInterface
    public boolean save(String json) {
      try {
        db.execSQL("INSERT OR REPLACE INTO state VALUES(1,?)",
                   new Object[] {json});
        return true;
      } catch (SQLiteException e) {
        return false;
      }
    }
    @JavascriptInterface
    public String list() {
      return ready ? new JSONArray(voices.keySet()).toString() : "null";
    }
    @JavascriptInterface
    public void voice(String t, String n, float level, int token, float rate) {
      runOnUiThread(() -> say(t, n, level, token, rate));
    }
    @JavascriptInterface
    public void breathAwake(boolean on) {
      runOnUiThread(() -> { updates.workout(on); web.setKeepScreenOn(on); });
    }
    @JavascriptInterface
    public void awake(boolean on,String plan,boolean manual) {
      runOnUiThread(() -> { if (on && manual) Reminder.acknowledgeManual(Main.this,plan); updates.workout(on); web.setKeepScreenOn(on); });
    }
    @JavascriptInterface
    public int greet() {
      int g = greeting;
      greeting = 0;
      return g;
    }
    @JavascriptInterface
    public String reminderStatus() { return Reminder.status(Main.this); }
    @JavascriptInterface
    public boolean exactAlarms() { return Reminder.exact(Main.this); }
    @JavascriptInterface
    public void openExact() {
      runOnUiThread(() -> openSetting(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
          android.net.Uri.parse("package:"+getPackageName()))));
    }
    @JavascriptInterface
    public void openNotifications() {
      runOnUiThread(() -> {
        boolean app = getSystemService(NotificationManager.class).areNotificationsEnabled();
        Intent i = new Intent(app ? Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS :
            Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName());
        if(app)i.putExtra(Settings.EXTRA_CHANNEL_ID,Reminder.channel(Main.this).getId());
        openSetting(i);
      });
    }
    @JavascriptInterface
    public void testReminder() {
      runOnUiThread(() -> {
        if(Reminder.enabled(Main.this)) Reminder.test(Main.this);
        else openNotifications();
      });
    }
    @JavascriptInterface
    public int alarmStart(int slot) {
      return (int)Reminder.prefs(Main.this,slot).getLong("start",java.time.LocalDate.now().toEpochDay());
    }
    @JavascriptInterface
    public void alarm(int slot,String time, String days,String plan,String name,int start) {
      runOnUiThread(() -> {
        if (!days.isEmpty() && Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != 0 && !askingNotifications)
          {
            askingNotifications=true;
            requestPermissions(new String[] {"android.permission.POST_NOTIFICATIONS"}, 1);
          }
        Reminder.register(Main.this,slot,!days.isEmpty());
        Reminder.details(Main.this,slot).edit().putString("name",name).putString("plan",plan).apply();
        Reminder.prefs(Main.this,slot).edit()
            .putString("time", time)
            .putString("days", days)
            .putLong("start",start)
            .apply();
        Reminder.acknowledge(Main.this,slot);
        Reminder.schedule(Main.this,slot);
        if(slot>2 && days.isEmpty()){
          deleteSharedPreferences("alarm"+slot);
          createDeviceProtectedStorageContext().deleteSharedPreferences("schedule"+slot);
        }
      });
    }
  }
  private void openSetting(Intent intent) {
    try { startActivity(intent); }
    catch(ActivityNotFoundException e) {
      startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
          android.net.Uri.parse("package:"+getPackageName())));
    }
  }
  private void refreshReminders() {
    Reminder.restore(this,false);
    js("window.refreshReminderStatus && refreshReminderStatus()");
  }
  private boolean askingNotifications;
  @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results) {
    super.onRequestPermissionsResult(code,permissions,results);
    if(code==1){ askingNotifications=false; refreshReminders(); }
  }
  void js(String code) { web.evaluateJavascript(code, null); }
  public void onNewIntent(Intent i) {
    super.onNewIntent(i);
    if ("practice".equals(i.getAction())) {
      int slot=Reminder.slot(i);
      Reminder.acknowledge(this,slot);
      js("window.invite && invite("+slot+")");
    }
  }
  public void onBackPressed() {
    js("if(!window.back || !back()) Native.exitApp()");
  }
  public void onResume() {
    super.onResume();
    refreshReminders();
    deviceMusic.foreground(true);
    updates.resume();
  }
  public void onPause() {
    deviceMusic.foreground(false);
    updates.pause();
    js("window.suspendWorkout && suspendWorkout()");
    speech.stop();
    super.onPause();
  }
  public void onDestroy() {
    deviceMusic.stop(false);
    speech.shutdown();
    web.destroy();
    db.close();
    super.onDestroy();
  }
}
