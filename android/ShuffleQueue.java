package ru.lfk.local;

import java.util.*;

// A full pass plays each available track once, including across pauses.
final class ShuffleQueue<T> {
  private final List<T> tracks;
  private final Deque<T> pending = new ArrayDeque<>();
  private T last;

  ShuffleQueue(Collection<T> items) {
    tracks = new ArrayList<>(new LinkedHashSet<>(items));
  }

  T next() {
    if (tracks.isEmpty())
      return null;
    if (pending.isEmpty()) {
      Collections.shuffle(tracks);
      if (tracks.size() > 1 && tracks.get(0).equals(last))
        Collections.swap(tracks, 0, 1);
      pending.addAll(tracks);
    }
    return last = pending.removeFirst();
  }

  void skipFailed() { tracks.remove(last); }
}
