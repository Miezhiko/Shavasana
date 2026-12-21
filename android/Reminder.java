package ru.lfk.local;
import android.app.*;
import android.content.*;
import java.time.*;

public class Reminder extends BroadcastReceiver {
  private static final String TICK = "ru.lfk.TICK", RETRY = "ru.lfk.RETRY",
                              DISMISS = "ru.lfk.DISMISS";
  private static final int NOTICE = 1;
  static SharedPreferences prefs(Context c) {
    return c.getSharedPreferences("alarm", 0);
  }
  private static PendingIntent broadcast(Context c, String action) {
    return PendingIntent.getBroadcast(
        c, 1, new Intent(c, Reminder.class).setAction(action),
        PendingIntent.FLAG_IMMUTABLE);
  }
  static void acknowledge(Context c) {
    c.getSystemService(AlarmManager.class).cancel(broadcast(c, RETRY));
    prefs(c).edit().remove("firstNotice").apply();
    c.getSystemService(NotificationManager.class).cancel(NOTICE);
  }
  static void schedule(Context c) {
    AlarmManager a = c.getSystemService(AlarmManager.class);
    PendingIntent p = broadcast(c, TICK);
    a.cancel(p);
    SharedPreferences s = prefs(c);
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
  private static boolean visible(NotificationManager n) {
    for (android.service.notification.StatusBarNotification current :
         n.getActiveNotifications())
      if (current.getId() == NOTICE)
        return true;
    return false;
  }
  public void onReceive(Context c, Intent i) {
    String action = i.getAction();
    if (DISMISS.equals(action)) {
      acknowledge(c);
      return;
    }
    boolean repeat = RETRY.equals(action);
    if (!repeat) {
      acknowledge(c);
      schedule(c);
      if (!TICK.equals(action))
        return;
    }
    NotificationManager n = c.getSystemService(NotificationManager.class);
    SharedPreferences s = prefs(c);
    if (s.getString("days", "").isEmpty() || !n.areNotificationsEnabled())
      return;
    long now = System.currentTimeMillis();
    long first = repeat ? s.getLong("firstNotice", 0) : now;
    if (repeat && (!visible(n) || !ReminderTiming.valid(first, now)))
      return;
    n.createNotificationChannel(
        new NotificationChannel("practice", "Практика", 4));
    PendingIntent open = PendingIntent.getActivity(
        c, 2, new Intent(c, Main.class).setAction("practice"),
        PendingIntent.FLAG_IMMUTABLE);
    n.notify(NOTICE,
             new Notification.Builder(c, "practice")
                 .setSmallIcon(android.R.drawable.ic_popup_reminder)
                 .setContentTitle("Пора делать практику")
                 .setContentText(repeat ? "Как насчёт короткой разминки?"
                                        : "Начнём вместе?")
                 .setAutoCancel(true)
                 .setDeleteIntent(broadcast(c, DISMISS))
                 .setContentIntent(open)
                 .build());
    long next = ReminderTiming.next(first, now);
    if (next > 0) {
      s.edit().putLong("firstNotice", first).apply();
      c.getSystemService(AlarmManager.class)
          .setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next,
                                broadcast(c, RETRY));
    } else
      s.edit().remove("firstNotice").apply();
  }
}
