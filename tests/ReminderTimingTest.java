package ru.lfk.local;

public class ReminderTimingTest {
  public static void main(String[] args) {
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
