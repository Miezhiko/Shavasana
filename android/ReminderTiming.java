package ru.lfk.local;

final class ReminderTiming {
  static final long TEN_MINUTES = 600_000L;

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
