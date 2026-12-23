try {
  function assert(value, message) {
    if (!value) throw Error(message);
  }
  function click(text) {
    const button = [...document.querySelectorAll("button")].find(
      b => b.textContent === text
    );
    if (!button) throw Error("Missing " + text);
    button.click();
  }
  function change(id, value) {
    const node = $("#" + id);
    node.value = value;
    node.dispatchEvent(new Event("change"));
  }
  function done() {
    speechDone(Native.last.id);
  }
  function expire() {
    run.end = 0;
    tick();
  }
  settings();
  assert(
    val("speaker") === "2" && data.speaker === "ru-ru-x-ruf-local",
    "default voice"
  );
  const customGreeting = "Доброе утро! <b>Начнём?</b> & ☀";
  $("#greeting").value = customGreeting;
  click("Прослушать");
  assert(
    Native.last.text === customGreeting && !data.greeting,
    "preview before save"
  );
  click("Сохранить приветствие");
  settings();
  assert($("#greeting").value === customGreeting, "stored greeting");
  click("Проверить приветствие");
  assert(
    $("h1").textContent === customGreeting &&
      Native.last.text === customGreeting,
    "escaped and spoken greeting"
  );
  settings();
  click("Вернуть стандартный текст");
  click("Сохранить приветствие");
  assert(data.greeting === defaultGreeting, "default greeting");
  const source = exercises[0];
  catalog();
  $(".exerciseMenu summary").click();
  click("Редактировать");
  click("Сохранить как своё");
  assert(exercises.length === 24, "require a new name");
  $("#name").value = "Личный вариант";
  click("Сохранить как своё");
  const ex = exercises[0];
  assert(
    ex.is_custom && ex.id !== source.id && source.name !== ex.name,
    "copy built-in"
  );
  plans.push({ id: uid(), name: "Проба", list: [{ ...ex, v: 17 }] });
  catalog();
  $(".exerciseMenu summary").click();
  click("Редактировать");
  $("#desc").value = "Проверка описания";
  $("#both").checked = false;
  click("Сохранить");
  const item = plans[0].list[0];
  assert(
    !item.both && item.v === 17 && item.description === "Проверка описания",
    "plan edit"
  );
  editor(JSON.parse(JSON.stringify(plans[0])));
  click("Изменить упражнение");
  $("#both").checked = true;
  click("Сохранить");
  assert(item.both && ex.both, "sides");
  settings();
  const beforeScroll = Native.last;
  for (const slider of [$("#balance"), $("#rate")]) {
    const value = slider.value;
    slider.dispatchEvent(new PointerEvent("pointerdown"));
    slider.value = 65;
    slider.dispatchEvent(new Event("input"));
    slider.dispatchEvent(new Event("change"));
    slider.dispatchEvent(new PointerEvent("pointercancel"));
    assert(slider.value === value, "scroll preserves slider value");
  }
  $("#soft").click();
  $("#soft").click();
  change("balance", 25);
  change("speaker", 1);
  assert(Native.last === beforeScroll, "settings do not start speech");
  click("Послушать голос");
  assert(
    Native.last.rate === 0.85 &&
      Native.last.level === 0.25 * 0.85 &&
      Native.last.name === "ru2",
    "voice preview"
  );
  change("rate", 75);
  assert(Native.last.rate === 0.85, "rate change is silent");
  click("Проба вместе");
  assert(Native.last.rate === 0.75, "slower preview");
  change("track", 1);
  assert(audio && previewing, "music preview");
  click("Стоп");
  assert(!audio && !previewing, "stop preview");
  change("track", 0);
  $("#metronome").checked = true;
  click("Сохранить звук");
  assert(data.metronome && data.balance === 25, "sound settings");
  assert(planned([item]) > 154, "estimated speech");
  start("Тест", [item]);
  assert(
    Native.last.text.endsWith("Проверка описания. Начали!") &&
      run.phase === "intro",
    "intro"
  );
  const old = Native.last.id;
  pause();
  speechDone(old);
  assert(run.paused && !audio && run.phase === "intro", "paused callback");
  pause();
  run.speakingSince -= 4000;
  done();
  assert(
    audio && run.phase === "timer" && run.left === 17000,
    "timer after speech"
  );
  run.end = performance.now() + 15500;
  tick();
  assert(run.seconds === 16, "metronome second");
  expire();
  assert(
    run.side === 1 && Native.last.text.includes("другую сторону"),
    "second side"
  );
  run.speakingSince -= 2000;
  done();
  expire();
  assert(Native.last.text === "Завершаем." && run.phase === "end", "outro");
  run.speakingSince -= 1000;
  done();
  assert(run.rest && !audio && run.phase === "timer", "silent rest");
  expire();
  assert(
    !run &&
      sessions[0].seconds === 161 &&
      sessions[0].speechSeconds === 7 &&
      planned([item]) === 161,
    "duration"
  );
  settings();
  change("gap", 12);
  click("Сохранить настройки практики");
  assert(data.rate === 75 && gap() === 12, "saved settings");
  data.voice = false;
  start("Перерыв", [item, item]);
  expire();
  assert(run.side === 1 && run.phase === "timer", "no gap between sides");
  expire();
  assert(run.phase === "gap" && run.left === 12000, "gap starts");
  pause();
  pause();
  expire();
  assert(run.i === 1 && run.phase === "timer", "gap ends");
  expire();
  expire();
  assert(run.rest && run.phase === "timer", "no gap before rest");
  expire();
  assert(
    sessions[1].seconds === 200 && sessions[1].breakSeconds === 12,
    "gap duration"
  );
  settings();
  change("shavasana", 0);
  click("Сохранить настройки практики");
  start("Без отдыха", [item, item]);
  for (let i = 0; i < 5; i++) expire();
  assert(
    !run && sessions[2].seconds === 80 && sessions[2].list.length === 2,
    "no rest, with gap"
  );
  editor({ name: "Своя Шавасана", list: [item] });
  change("shavasana", 5);
  click("Сохранить практику");
  start("Проверка", [item], false, null, -1, false, plans[1].shavasana);
  expire();
  expire();
  assert(run.rest && run.left === 300000, "custom rest");
  expire();
  assert(sessions[3].seconds === 334, "custom rest duration");
  generate();
  change("minutes", 5);
  change("shavasana", 0);
  click("Составить план");
  click("Начать тренировку");
  for (let i = 0; i < 100 && $(".clock"); i++) expire();
  click("Нет, завершить");
  assert(!run && !sessions[4].list.some(e => e.id === "rest"), "auto no rest");
  start("Без голоса", [item]);
  assert(run.phase === "timer", "voice off");
  cleanup();
  catalog();
  click("Поделиться библиотекой");
  click("Поделиться");
  assert(Native.shared && JSON.parse(Native.file).length === 25, "share");
  $("#mine").checked = true;
  click("Сохранить файл");
  assert(!Native.shared && JSON.parse(Native.file).length === 1, "mine only");
  click("Назад");
  click("Упражнения из файла");
  click("Выбрать файл");
  assert($("#summary").textContent.includes("уже есть") && !$("#addExercises").offsetHeight, "duplicate");
  $("#json").closest("details").open = true;
  Native.file = Native.file.replace("Проверка описания", "Другой текст");
  click("Выбрать файл");
  assert($("#summary").textContent.includes("Будет добавлено упражнений: 1") &&
    $("#addExercises").offsetHeight && !$("#json").checkVisibility(), "preview without raw file");
  click("Добавить в библиотеку");
  assert(
    exercises.length === 26 && exercises[0].description === "Другой текст",
    "import"
  );
  const imported = exercises[0];
  assert(imported.imported && !imported.is_custom, "from file");
  const draft = {
    name: "Моя практика",
    list: [{ ...imported, v: 12 }, { ...imported }]
  };
  editor(draft);
  click("Изменить упражнение");
  $("#name").value = "Мой вариант из файла";
  $("#desc").value = "Моя подсказка";
  $("#both").checked = false;
  click("Сохранить как своё");
  assert(
    draft.list[0].is_custom &&
      draft.list[0].id !== imported.id &&
      draft.list[0].description === "Моя подсказка" &&
      draft.list[0].v === 12 &&
      !draft.list[0].both &&
      draft.list[1].id === imported.id &&
      imported.description === "Другой текст",
    "copy one entry from plan"
  );
  const oldConfirm = window.confirm;
  window.confirm = () => true;
  const count = sessions.length;
  start("Половина", [item]);
  expire();
  pause();
  run.left = 17000;
  stop();
  assert(!run && sessions.length === count, "exactly half gets no credit");
  start("Больше половины", [item]);
  expire();
  pause();
  run.left = 16999;
  data.voice = true;
  stop();
  assert(
    !run && sessions.length === count + 1 && sessions[count].early,
    "strictly above half"
  );
  assert(
    Native.last.text.includes("засчитаю твоё стремление"),
    "early exit voice"
  );
  data.voice = false;
  const small = { ...item, both: false, v: 5 };
  start("Во время перерыва", [item, small]);
  expire();
  expire();
  pause();
  run.left = 9000;
  stop();
  assert(
    sessions[count + 1].seconds === 37 &&
      sessions[count + 1].breakSeconds === 3 &&
      sessions[count + 1].list.length === 1,
    "partial gap and no future exercises"
  );
  start("Шавасана", [item], false, null, -1, false, 1);
  expire();
  expire();
  pause();
  run.left = 40000;
  stop();
  assert(
    sessions[count + 2].seconds === 54 &&
      sessions[count + 2].list[1].seconds === 20,
    "partial rest"
  );
  window.confirm = oldConfirm;
  settings();
  let signals = 0;
  Native.testReminder = () => signals++;
  assert($("#reminderStatus").textContent && $(".exactAccess").style.display === "none", "alarm status");
  Native.exactAlarms = () => false;
  refreshReminderStatus();
  assert($(".exactAccess").style.display !== "none" && !signals, "alarm access without sound");
  click("Пробное уведомление");
  assert(signals === 1, "one test signal");
  Native.exactAlarms = () => true;
  assert(val("mode2") === "0", "second reminder disabled by default");
  change("time1", "07:15");
  change("mode1", 1);
  change("plan1", 1);
  click("Сохранить напоминание 1");
  change("time2", "20:30");
  change("mode2", 3);
  $("#d20").checked = true;
  $("#d22").checked = true;
  change("plan2", 2);
  click("Сохранить напоминание 2");
  settings();
  assert(
    val("time1") === "07:15" &&
      val("time2") === "20:30" &&
      val("plan1") === "1" &&
      val("plan2") === "2" &&
      $("#d22").checked,
    "independent fields"
  );
  assert(
    Native.alarms[1].days === "1234567" && Native.alarms[2].days === "13",
    "independent alarms"
  );
  for (const slot of [2, 1]) {
    invite(slot);
    click("Да, начинаем");
    assert(
      run.id === plans[slot - 1].id && !Native.started.manual,
      "start correct practice"
    );
    cleanup();
  }
  settings();
  change("mode2", 0);
  click("Сохранить напоминание 2");
  assert(
    !Native.alarms[2].days && Native.alarms[1].days === "1234567",
    "disable only second"
  );
  settings();
  change("balance", 30);
  click("Выбрать папку с музыкой");
  assert(
    val("track") === "5" && Native.playing.folder && !Native.filename,
    "folder without single file"
  );
  click("Сохранить звук");
  settings();
  assert(
    val("track") === "5" &&
      $("#track").selectedOptions[0].text.includes(Native.folder),
    "saved folder"
  );
  start("Папка", [small], false, null, -1, false, 1);
  assert(Native.playing.folder, "playlist started");
  pause();
  pause();
  assert(Native.playing.resume && Native.playing.folder, "playlist resume");
  expire();
  assert(run.rest && !Native.playing, "playlist stopped for rest");
  cleanup();
  settings();
  click("Выбрать один аудиофайл");
  assert(
    val("track") === "4" && Native.playing.level === 0.7,
    "device preview"
  );
  click("Сохранить звук");
  assert(!Native.playing && data.track === 4, "save device track");
  settings();
  assert(
    $("#track").selectedOptions[0].text === Native.filename,
    "device filename"
  );
  data.voice = false;
  start("Музыка", [small], false, null, -1, false, 1);
  assert(Native.playing && audio, "music with metronome");
  pause();
  assert(!Native.playing && Native.remember, "pause device track");
  pause();
  assert(Native.playing.resume, "resume device track");
  expire();
  assert(run.rest && !Native.playing && audio, "built-in rest music");
  expire();
  assert(!audio && !Native.playing, "stop all music");
  data.voice = true;
  catalog();
  $("#custom").click();
  $(".exerciseMenu summary").click();
  click("Редактировать");
  const hint = "Расслабьте плечи";
  $("#hint").value = hint;
  click("Прослушать подсказку");
  assert(Native.last.text === hint, "hint preview");
  click("Сохранить");
  const edited = exercises.find(e => e.hint === hint);
  assert(
    edited &&
      parseExercises(JSON.stringify([portable(edited)]))[0].hint === hint,
    "hint roundtrip"
  );
  start("Подсказка", [{ ...edited, both: true, reps: false, v: 15 }]);
  done();
  run.end = performance.now() + 11000;
  tick();
  assert(Native.last.text !== hint, "not before five seconds");
  pause();
  pause();
  const end = (run.end = performance.now() + 9900);
  tick();
  assert(
    Native.last.text === hint && run.end === end && run.phase === "timer",
    "hint without timer interruption"
  );
  done();
  pause();
  pause();
  tick();
  assert(Native.last.text !== hint, "no repeated hint after pause");
  expire();
  done();
  run.end = performance.now() + 9000;
  tick();
  assert(Native.last.text !== hint, "no repeated hint on second side");
  cleanup();
  const common = JSON.stringify([Native.alarms[1], Native.alarms[2]]);
  editor({ name: "Зарядка для глаз", list: [small] });
  assert(
    !$("#practiceAlarm").checked && $("#practiceSchedule").hidden,
    "off by default"
  );
  $("#practiceAlarm").click();
  assert(
    !$("#practiceSchedule").hidden && val("practiceTime") === "12:00",
    "noon"
  );
  $("#practiceTime").value = "13:15";
  $("#practiceTime").dispatchEvent(new Event("input"));
  click("Добавить упражнение");
  click("Вернуться к практике");
  assert(val("practiceTime") === "13:15", "time survives exercise picker");
  click("Сохранить практику");
  const eyes = plans[plans.length - 1],
    slot = eyes.reminderSlot;
  assert(
    slot > 2 &&
      Native.alarms[slot].name === eyes.name &&
      Native.alarms[slot].time === "13:15" &&
      Native.alarms[slot].days === "1234567",
    "daily named reminder"
  );
  invite(slot);
  assert(Native.last.text.includes(eyes.name), "spoken plan name");
  click("Да, начинаем");
  assert(run.id === eyes.id, "correct practice");
  cleanup();
  editor({ ...eyes, name: "Отдых для глаз" });
  click("Сохранить практику");
  assert(Native.alarms[slot].name === "Отдых для глаз", "rename");
  editor({ ...eyes });
  $("#practiceAlarm").click();
  click("Сохранить практику");
  assert(!Native.alarms[slot].days, "disable");
  editor({ ...eyes });
  click("Сохранить практику");
  assert(Native.alarms[slot].days === "1234567", "enable again");
  window.confirm = () => true;
  Array.from(document.querySelectorAll("button"))
    .filter(b => b.textContent === "Удалить")
    .pop()
    .click();
  window.confirm = oldConfirm;
  assert(
    !Native.alarms[slot].days && !plans.some(p => p.id === eyes.id),
    "remove"
  );
  assert(
    common === JSON.stringify([Native.alarms[1], Native.alarms[2]]),
    "common schedules unchanged"
  );
  settings();
  click("Перенос профиля и практик");
  click("Сохранить копию профиля");
  const profile = Native.file;
  assert(Native.kind === "profile", "profile type");
  const oldSize = plans.length;
  library();
  click("Поделиться практикой");
  click("Поделиться");
  assert(
    Native.kind === "practice" && !Native.file.includes("history"),
    "private practice"
  );
  const incoming = JSON.parse(Native.file);
  incoming.name = "Занятие из файла";
  Native.file = JSON.stringify(incoming);
  library();
  click("Практика из файла");
  click("Добавить практику");
  assert(plans.length === oldSize + 1, "practice imported");
  click("Практика из файла");
  assert(
    document.body.innerText.includes("уже сохранена"),
    "same plan ignored"
  );
  transferMenu();
  Native.file = "{}";
  click("Восстановить профиль");
  assert(
    plans.length === oldSize + 1 &&
      !document.body.innerText.includes("Заменить профиль"),
    "bad profile"
  );
  Native.file = profile;
  click("Выбрать файл");
  window.confirm = () => false;
  click("Заменить профиль");
  assert(plans.length === oldSize + 1, "cancel restore");
  window.confirm = () => true;
  click("Заменить профиль");
  window.confirm = oldConfirm;
  assert(
    plans.length === oldSize &&
      sessions.length === JSON.parse(profile).profile.history.length,
    "profile restored"
  );
  document.body.innerText = "SOUND_SUCCESS";
} catch (err) {
  document.body.innerText = "SOUND_FAILED " + err.stack;
}
