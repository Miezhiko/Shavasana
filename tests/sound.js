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
  const customGreeting = "Доброе утро! <b>Начнём?</b> & ☀";
  $("#greeting").value = customGreeting;
  click("Прослушать");
  assert(Native.last.text === customGreeting && !data.greeting, "preview before save");
  click("Сохранить приветствие");
  settings();
  assert($("#greeting").value === customGreeting, "stored greeting");
  click("Проверить приветствие");
  assert($("h1").textContent === customGreeting && Native.last.text === customGreeting, "escaped and spoken greeting");
  settings();
  click("Вернуть стандартный текст");
  click("Сохранить приветствие");
  assert(data.greeting === defaultGreeting,"default greeting");
  const source = exercises[0];
  catalog();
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
  change("balance", 25);
  change("speaker", 1);
  assert(
    Native.last.rate === 0.85 &&
      Native.last.level === 0.25 * 0.85 &&
      Native.last.name === "ru2",
    "voice preview"
  );
  change("rate", 75);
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
  click("Импорт JSON");
  click("Выбрать файл JSON");
  assert($("#summary").textContent.includes("Повторов · 1"), "duplicate");
  Native.file = Native.file.replace("Проверка описания", "Другой текст");
  click("Выбрать файл JSON");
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
  document.body.innerText = "SOUND_SUCCESS";
} catch (err) {
  document.body.innerText = "SOUND_FAILED " + err.stack;
}
