package ru.lfk.local;
import android.app.*;
import android.content.*;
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
  static SharedPreferences prefs(Context c, int slot) {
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
    int generic = 0;
    boolean matched = false;
    for (int slot : slots(c)) {
      String target = prefs(c, slot).getString("plan", "");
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
    if (!TICK.equals(action) && !RETRY.equals(action) &&
        !DISMISS.equals(action)) {
      for (int number : slots(c)) {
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
    String name = s.getString("name", "");
    String title = name.isEmpty() ? "Практика " + slot + " · " +
                                        s.getString("time", "08:00")
                                  : "Время практики «" + name + "»";
    String body = repeat && name.isEmpty() ? "Как насчёт короткой разминки?"
                                           : "Начнём вместе?";
    n.notify(slot, new Notification.Builder(c, "practice")
                       .setSmallIcon(android.R.drawable.ic_popup_reminder)
                       .setContentTitle(title)
                       .setContentText(body)
                       .setStyle(new Notification.BigTextStyle().bigText(
                           title + "\n" + body))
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
