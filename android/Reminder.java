package ru.lfk.local;
import android.app.*;
import android.content.*;
import java.time.*;

public class Reminder extends BroadcastReceiver {
  private static final String TICK = "ru.lfk.TICK", RETRY = "ru.lfk.RETRY",
                              DISMISS = "ru.lfk.DISMISS";
  static int slot(Intent intent) {
    return intent.getIntExtra("slot", 1) == 2 ? 2 : 1;
  }
  static SharedPreferences prefs(Context c, int slot) {
    return c.getSharedPreferences(slot == 1 ? "alarm" : "alarm2", 0);
  }
  private static PendingIntent broadcast(Context c, String action, int slot) {
    return PendingIntent.getBroadcast(
        c, slot,
        new Intent(c, Reminder.class).setAction(action).putExtra("slot", slot),
        PendingIntent.FLAG_IMMUTABLE);
  }
  static void acknowledge(Context c, int slot) {
    c.getSystemService(AlarmManager.class).cancel(broadcast(c, RETRY, slot));
    prefs(c, slot).edit().remove("firstNotice").apply();
    c.getSystemService(NotificationManager.class).cancel(slot);
  }
  static void schedule(Context c, int slot) {
    AlarmManager a = c.getSystemService(AlarmManager.class);
    PendingIntent p = broadcast(c, TICK, slot);
    a.cancel(p);
    SharedPreferences s = prefs(c, slot);
    String days = s.getString("days", "");
    if (days.isEmpty())
      return;
    ZonedDateTime now = ZonedDateTime.now();
    for (int i = 0; i <= 7; i++) {
      LocalDate date = now.toLocalDate().plusDays(i);
      ZonedDateTime t =
          date.atTime(LocalTime.parse(s.getString("time", "08:00")))
              .atZone(now.getZone());
      if (t.isAfter(now) &&
          (days.equals("alt")
               ? (date.toEpochDay() - s.getLong("start", 0)) % 2 == 0
               : days.contains("" + date.getDayOfWeek().getValue()))) {
        a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,
                               t.toInstant().toEpochMilli(), p);
        break;
      }
    }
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
    for (int slot = 1; slot <= 2; slot++) {
      String target = prefs(c, slot).getString("plan", "");
      if (visible(n, slot) && (target.isEmpty() || target.equals(plan))) {
        acknowledge(c, slot);
        return;
      }
    }
  }
  public void onReceive(Context c, Intent i) {
    String action = i.getAction();
    if (!TICK.equals(action) && !RETRY.equals(action) &&
        !DISMISS.equals(action)) {
      for (int number = 1; number <= 2; number++) {
        acknowledge(c, number);
        schedule(c, number);
      }
      return;
    }
    int slot = slot(i);
    if (DISMISS.equals(action)) {
      acknowledge(c, slot);
      return;
    }
    boolean repeat = RETRY.equals(action);
    if (!repeat) {
      acknowledge(c, slot);
      schedule(c, slot);
    }
    NotificationManager n = c.getSystemService(NotificationManager.class);
    SharedPreferences s = prefs(c, slot);
    if (s.getString("days", "").isEmpty() || !n.areNotificationsEnabled())
      return;
    long now = System.currentTimeMillis();
    long first = repeat ? s.getLong("firstNotice", 0) : now;
    if (repeat && (!visible(n, slot) || !ReminderTiming.valid(first, now)))
      return;
    n.createNotificationChannel(
        new NotificationChannel("practice", "Практика", 4));
    PendingIntent open = PendingIntent.getActivity(
        c, slot + 1,
        new Intent(c, Main.class).setAction("practice").putExtra("slot", slot),
        PendingIntent.FLAG_IMMUTABLE);
    n.notify(slot, new Notification.Builder(c, "practice")
                       .setSmallIcon(android.R.drawable.ic_popup_reminder)
                       .setContentTitle("Практика " + slot + " · " +
                                        s.getString("time", "08:00"))
                       .setContentText(repeat ? "Как насчёт короткой разминки?"
                                              : "Начнём вместе?")
                       .setAutoCancel(true)
                       .setDeleteIntent(broadcast(c, DISMISS, slot))
                       .setContentIntent(open)
                       .build());
    long next = ReminderTiming.next(first, now);
    if (next > 0) {
      s.edit().putLong("firstNotice", first).apply();
      c.getSystemService(AlarmManager.class)
          .setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next,
                                broadcast(c, RETRY, slot));
    } else
      s.edit().remove("firstNotice").apply();
  }
}
