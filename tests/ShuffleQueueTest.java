package ru.lfk.local;
import java.util.*;

public class ShuffleQueueTest {
  public static void main(String[] args) {
    List<Integer> songs = Arrays.asList(1, 2, 3, 4);
    ShuffleQueue<Integer> q = new ShuffleQueue<>(songs);
    Integer last = null;
    for (int i = 0; i < 100; i++) {
      Set<Integer> seen = new HashSet<>();
      for (int j = 0; j < songs.size(); j++) {
        Integer next = q.next();
        assert !next.equals(last);
        assert seen.add(next);
        last = next;
      }
      assert seen.containsAll(songs);
    }
    q.skipFailed();
    for (int i = 0; i < 20; i++)
      assert !last.equals(q.next());
    ShuffleQueue<Integer> single = new ShuffleQueue<>(Arrays.asList(1, 1));
    assert single.next() == 1 && single.next() == 1;
    single.skipFailed();
    assert single.next() == null;
    assert new ShuffleQueue<>(Collections.emptyList()).next() == null;
    System.out.println(
        "PASS: shuffle cycles, boundary repeats, missing and single tracks");
  }
}
