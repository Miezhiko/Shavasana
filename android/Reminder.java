package ru.lfk.local;
import android.app.*;
import android.content.*;
import android.media.*;
import android.os.*;
import android.provider.Settings;
import java.time.*;
import java.util.*;

public class Reminder extends BroadcastReceiver {
  private static final String TICK = "ru.lfk.TICK", RETRY = "ru.lfk.RETRY",
                              DISMISS = "ru.lfk.DISMISS";
  // Slots 1 and 2 belong to the global schedules. Practice slots are never
  // reused.
  static int slot(Intent intent) {
    return Math.max(1, intent.getIntExtra("slot", 1));
  }
  static final String CHANNEL = "practice";
  static boolean unlocked(Context c) {
    return c.getSystemService(UserManager.class).isUserUnlocked();
  }
  static SharedPreferences prefs(Context c, int slot) {
    return c.createDeviceProtectedStorageContext().getSharedPreferences(
        "schedule" + slot, 0);
  }
  static SharedPreferences details(Context c, int slot) {
    return c.getSharedPreferences(slot == 1 ? "alarm" : "alarm" + slot, 0);
  }
  private static Set<String> practiceSlots(Context c) {
    return new HashSet<>(
        prefs(c, 1).getStringSet("practiceSlots", Collections.emptySet()));
  }
  static void register(Context c, int slot, boolean enabled) {
    if (slot <= 2)
      return;
    Set<String> ids = practiceSlots(c);
    if (enabled)
      ids.add(Integer.toString(slot));
    else
      ids.remove(Integer.toString(slot));
    prefs(c, 1).edit().putStringSet("practiceSlots", ids).apply();
  }
  private static List<Integer> slots(Context c) {
    List<Integer> result = new ArrayList<>(Arrays.asList(1, 2));
    for (String id : practiceSlots(c))
      result.add(Integer.parseInt(id));
    return result;
  }
  private static PendingIntent broadcast(Context c, String action, int slot) {
    return PendingIntent.getBroadcast(
        c, slot,
        new Intent(c, Reminder.class).setAction(action).putExtra("slot", slot),
        PendingIntent.FLAG_IMMUTABLE);
  }
  static void acknowledge(Context c, int slot) {
    c.getSystemService(AlarmManager.class).cancel(broadcast(c, RETRY, slot));
    prefs(c, slot).edit().remove("firstNotice").remove("retry").apply();
    c.getSystemService(NotificationManager.class).cancel(slot);
  }
  // Keep only timing information available before the first unlock.
  private static void migrate(Context c) {
    if (!unlocked(c) || prefs(c, 1).getBoolean("migrated", false))
      return;
    Set<String> old =
        details(c, 1).getStringSet("practiceSlots", Collections.emptySet());
    prefs(c, 1)
        .edit()
        .putStringSet("practiceSlots", new HashSet<>(old))
        .apply();
    for (int slot : slots(c)) {
      SharedPreferences source = details(c, slot);
      prefs(c, slot)
          .edit()
          .putString("time", source.getString("time", "08:00"))
          .putString("days", source.getString("days", ""))
          .putLong("start", source.getLong("start", 0))
          .apply();
    }
    prefs(c, 1).edit().putBoolean("migrated", true).apply();
  }

  static boolean exact(Context c) {
    return Build.VERSION.SDK_INT < 31 ||
        c.getSystemService(AlarmManager.class).canScheduleExactAlarms();
  }
  private static void arm(Context c, long at, PendingIntent intent) {
    AlarmManager a = c.getSystemService(AlarmManager.class);
    if (exact(c)) {
      try {
        a.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent);
        return;
      } catch (SecurityException revoked) { /* Access can change at any time. */
      }
    }
    a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent);
  }
  static void schedule(Context c, int slot) {
    schedule(c, slot, ZonedDateTime.now());
  }
  private static void schedule(Context c, int slot, ZonedDateTime now) {
    PendingIntent p = broadcast(c, TICK, slot);
    SharedPreferences s = prefs(c, slot);
    long next = ReminderTiming.occurrence(now, s.getString("days", ""),
                                          s.getString("time", "08:00"),
                                          s.getLong("start", 0), false);
    s.edit().putLong("due", next).apply();
    if (next == 0)
      c.getSystemService(AlarmManager.class).cancel(p);
    else
      arm(c, next, p);
  }

  static void restore(Context c, boolean clockChanged) {
    migrate(c);
    ZonedDateTime now = ZonedDateTime.now();
    long ms = now.toInstant().toEpochMilli();
    for (int slot : slots(c)) {
      SharedPreferences s = prefs(c, slot);
      long due = s.getLong("due", 0);
      if (!clockChanged && due > 0 && due <= ms) {
        deliverDue(c, slot, now);
      } else {
        schedule(c, slot, now);
        long retry = s.getLong("retry", 0);
        if (retry > ms &&
            visible(c.getSystemService(NotificationManager.class), slot))
          arm(c, retry, broadcast(c, RETRY, slot));
      }
    }
  }

  private static void deliverDue(Context c, int slot, ZonedDateTime now) {
    SharedPreferences s = prefs(c, slot);
    long due = s.getLong("due", 0);
    long ms = now.toInstant().toEpochMilli();
    if (due > ms)
      return; // A queued broadcast may arrive after recovery.
    String days = s.getString("days", "");
    long prev = ReminderTiming.occurrence(
        now, days, s.getString("time", "08:00"), s.getLong("start", 0), true);
    boolean recent = ReminderTiming.missed(due, prev, ms);
    if (recent && !enabled(c)) {
      // Preserve the missed slot until permission is granted.
      long next =
          ReminderTiming.occurrence(now, days, s.getString("time", "08:00"),
                                    s.getLong("start", 0), false);
      if (next > 0)
        arm(c, next, broadcast(c, TICK, slot));
      return;
    }
    schedule(c, slot, now);
    if (recent) {
      acknowledge(c, slot);
      show(c, slot, false);
    }
  }
  static NotificationChannel channel(Context c) {
    NotificationManager n = c.getSystemService(NotificationManager.class);
    NotificationChannel ch = n.getNotificationChannel(CHANNEL);
    if (ch != null)
      return ch;
    ch = new NotificationChannel(CHANNEL, "Напоминания о практике",
                                 NotificationManager.IMPORTANCE_HIGH);
    ch.setSound(Settings.System.DEFAULT_NOTIFICATION_URI,
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build());
    ch.enableVibration(true);
    ch.setVibrationPattern(new long[] {0, 300, 180, 350});
    n.createNotificationChannel(ch);
    return n.getNotificationChannel(CHANNEL);
  }
  static boolean enabled(Context c) {
    return c.getSystemService(NotificationManager.class)
               .areNotificationsEnabled() &&
        channel(c).getImportance() != NotificationManager.IMPORTANCE_NONE;
  }
  static String status(Context c) {
    NotificationChannel ch = channel(c);
    AudioManager a = c.getSystemService(AudioManager.class);
    if (!enabled(c))
      return "Уведомления выключены в Android.";
    if (ch.getSound() == null ||
        (Settings.System.DEFAULT_NOTIFICATION_URI.equals(ch.getSound()) &&
         RingtoneManager.getActualDefaultRingtoneUri(
             c, RingtoneManager.TYPE_NOTIFICATION) == null) ||
        ch.getImportance() < NotificationManager.IMPORTANCE_DEFAULT)
      return "Канал напоминаний работает без звука. Выберите звук в Android.";
    if (a.getRingerMode() != AudioManager.RINGER_MODE_NORMAL ||
        a.getStreamVolume(AudioManager.STREAM_NOTIFICATION) == 0)
      return "Проверьте беззвучный режим и громкость уведомлений телефона.";
    if (c.getSystemService(NotificationManager.class)
            .getCurrentInterruptionFilter() !=
        NotificationManager.INTERRUPTION_FILTER_ALL)
      return "Режим «Не беспокоить» может заглушить напоминания.";
    if (ch.getImportance() < NotificationManager.IMPORTANCE_HIGH)
      return "Для всплывающих уведомлений повысьте важность канала в Android.";
    if (!ch.shouldVibrate())
      return "Вибрация канала выключена. Её можно включить в Android.";
    return "Уведомления включены. Проверьте звук пробным сигналом.";
  }
  static void test(Context c) {
    c.getSystemService(NotificationManager.class)
        .notify(0, builder(c)
                       .setContentTitle("Пробное напоминание")
                       .setContentText("Проверка звука и вибрации")
                       .setTimeoutAfter(30000)
                       .build());
  }
  private static Notification.Builder builder(Context c) {
    channel(c);
    return new Notification.Builder(c, CHANNEL)
        .setCategory(Notification.CATEGORY_REMINDER)
        .setSmallIcon(android.R.drawable.ic_popup_reminder)
        .setAutoCancel(true);
  }
  private static boolean visible(NotificationManager n, int slot) {
    for (android.service.notification.StatusBarNotification current :
         n.getActiveNotifications())
      if (current.getId() == slot)
        return true;
    return false;
  }
  static void acknowledgeManual(Context c, String plan) {
    NotificationManager n = c.getSystemService(NotificationManager.class);
    int generic = 0;
    boolean matched = false;
    for (int slot : slots(c)) {
      String target = details(c, slot).getString("plan", "");
      if (!visible(n, slot))
        continue;
      if (target.isEmpty()) {
        if (generic == 0)
          generic = slot;
      } else if (target.equals(plan)) {
        acknowledge(c, slot);
        matched = true;
      }
    }
    if (!matched && generic != 0)
      acknowledge(c, generic);
  }
  public void onReceive(Context c, Intent i) {
    String action = i.getAction();
    int slot = slot(i);
    if (DISMISS.equals(action))
      acknowledge(c, slot);
    else if (TICK.equals(action))
      deliverDue(c, slot, ZonedDateTime.now());
    else if (RETRY.equals(action))
      show(c, slot, true);
    else
      restore(c, Intent.ACTION_TIME_CHANGED.equals(action) ||
                     Intent.ACTION_TIMEZONE_CHANGED.equals(action));
  }
  private static void show(Context c, int slot, boolean repeat) {
    NotificationManager n = c.getSystemService(NotificationManager.class);
    SharedPreferences s = prefs(c, slot);
    if (s.getString("days", "").isEmpty() || !enabled(c))
      return;
    long now = System.currentTimeMillis();
    long first = repeat ? s.getLong("firstNotice", 0) : now;
    if (repeat && (!visible(n, slot) || !ReminderTiming.valid(first, now)))
      return;
    PendingIntent open = PendingIntent.getActivity(
        c, slot + 1,
        new Intent(c, Main.class).setAction("practice").putExtra("slot", slot),
        PendingIntent.FLAG_IMMUTABLE);
    String name = unlocked(c) ? details(c, slot).getString("name", "") : "";
    String title = name.isEmpty() ? "Пора делать практику"
                                  : "Время практики «" + name + "»";
    String body = repeat ? "Напоминание о занятии. Начнём?" : "Начнём вместе?";
    n.notify(slot, builder(c)
                       .setContentTitle(title)
                       .setContentText(body)
                       .setDeleteIntent(broadcast(c, DISMISS, slot))
                       .setContentIntent(open)
                       .build());
    long next = ReminderTiming.next(first, now);
    if (next > 0) {
      s.edit().putLong("firstNotice", first).putLong("retry", next).apply();
      arm(c, next, broadcast(c, RETRY, slot));
    } else
      s.edit().remove("firstNotice").remove("retry").apply();
  }
}
