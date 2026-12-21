package ru.lfk.local;
import android.app.*;
import android.content.*;
import java.time.*;

public class Reminder extends BroadcastReceiver {
  static SharedPreferences prefs(Context c) {
    return c.getSharedPreferences("alarm", 0);
  }
  static void schedule(Context c) {
    AlarmManager a = c.getSystemService(AlarmManager.class);
    PendingIntent p = PendingIntent.getBroadcast(
        c, 1, new Intent(c, Reminder.class).setAction("ru.lfk.TICK"),
        PendingIntent.FLAG_IMMUTABLE);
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
  public void onReceive(Context c, Intent i) {
    schedule(c);
    if (!"ru.lfk.TICK".equals(i.getAction()) ||
        prefs(c).getString("days", "").isEmpty())
      return;
    NotificationManager n = c.getSystemService(NotificationManager.class);
    n.createNotificationChannel(
        new NotificationChannel("practice", "Практика", 4));
    PendingIntent open = PendingIntent.getActivity(
        c, 2, new Intent(c, Main.class).setAction("practice"),
        PendingIntent.FLAG_IMMUTABLE);
    n.notify(1, new Notification.Builder(c, "practice")
                    .setSmallIcon(android.R.drawable.ic_popup_reminder)
                    .setContentTitle("Пора делать практику")
                    .setContentText("Начнём вместе?")
                    .setAutoCancel(true)
                    .setContentIntent(open)
                    .build());
  }
}
