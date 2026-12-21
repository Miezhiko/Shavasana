#!/bin/bash
set -eu
d=$(mktemp -d)
trap 'rm -rf "$d"' EXIT
javac --release 17 -d "$d" android/{ReleaseVersion,UpdateSchedule}.java tests/{ReleaseVersion,UpdateSchedule}Test.java
java -cp "$d" ru.lfk.local.ReleaseVersionTest
java -cp "$d" ru.lfk.local.UpdateScheduleTest
