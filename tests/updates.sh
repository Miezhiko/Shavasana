#!/bin/bash
set -eu
d=$(mktemp -d)
trap 'rm -rf "$d"' EXIT
javac --release 17 -d "$d" android/{ReleaseVersion,UpdateSchedule,ReminderTiming}.java tests/{ReleaseVersion,UpdateSchedule,ReminderTiming}Test.java
java -cp "$d" ru.lfk.local.ReleaseVersionTest
java -cp "$d" ru.lfk.local.UpdateScheduleTest
java -ea -cp "$d" ru.lfk.local.ReminderTimingTest
