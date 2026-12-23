package ru.lfk.local;

public class ReminderTimingTest {
  public static void main(String[] args) {
    java.time.ZonedDateTime wed = java.time.ZonedDateTime.parse("2026-12-23T08:00:00+04:00");
    long due = wed.toInstant().toEpochMilli();
    long day = 86400000L;
    long start = wed.toLocalDate().toEpochDay();
    assert ReminderTiming.occurrence(wed, "3", "08:00", start, true) == due;
    assert ReminderTiming.occurrence(wed, "3", "08:00", start, false) == due + 7 * day;
    assert ReminderTiming.occurrence(wed, "alt", "08:00", start, false) == due + 2 * day;
    assert ReminderTiming.occurrence(wed, "", "08:00", start, false) == 0;
    assert ReminderTiming.occurrence(wed.minusHours(8), "2", "23:50", start, true)
        == due - 8 * 3600000L - 600000L;
    assert ReminderTiming.missed(due, due, due + 3600000L);
    assert ReminderTiming.missed(due - day, due, due + 1);
    assert !ReminderTiming.missed(due, due, due + 3600001L);
    assert !ReminderTiming.missed(due + day, due, due + 1000);
    assert !ReminderTiming.missed(0, due, due);
    long first = 123456789L, minute = 60000L;
    long second = ReminderTiming.next(first, first);
    long third = ReminderTiming.next(first, second);
    assert second == first + 10 * minute;
    assert third == first + 20 * minute;
    assert ReminderTiming.next(first, third) == 0;
    assert ReminderTiming.next(first, second + minute) == third;
    assert ReminderTiming.next(first, third - 1) == 0;
    assert !ReminderTiming.valid(0, second);
    assert !ReminderTiming.valid(first, first + 31 * minute);
    System.out.println("PASS: reminder intervals, cancellation and delayed delivery");
  }
}
