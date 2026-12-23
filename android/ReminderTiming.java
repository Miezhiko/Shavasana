package ru.lfk.local;

import java.time.*;

final class ReminderTiming {
  static final long TEN_MINUTES = 600_000L;

  static long occurrence(ZonedDateTime now, String days, String time,
                         long start, boolean previous) {
    LocalTime localTime = LocalTime.parse(time);
    for (int i = 0; i <= 7; i++) {
      LocalDate date = now.toLocalDate().plusDays(previous ? -i : i);
      ZonedDateTime t = date.atTime(localTime).atZone(now.getZone());
      if (t.isAfter(now) == previous)
        continue;
      if (days.equals("alt")
              ? (date.toEpochDay() - start) % 2 == 0
              : days.contains(String.valueOf(date.getDayOfWeek().getValue())))
        return t.toInstant().toEpochMilli();
    }
    return 0;
  }

  static boolean missed(long due, long previous, long now) {
    return due > 0 && due <= previous && previous <= now &&
        now - previous <= 6 * TEN_MINUTES;
  }

  static boolean valid(long first, long now) {
    return first > 0 && now >= first + TEN_MINUTES &&
        now < first + 3 * TEN_MINUTES;
  }

  // Skip missed slots after Doze instead of delivering a burst of alerts.
  static long next(long first, long now) {
    if (first == now)
      return first + TEN_MINUTES;
    long last = first + 2 * TEN_MINUTES;
    return valid(first, now) && last - now >= 60_000L ? last : 0;
  }
}
