const native = window.Native,
  $ = s => document.querySelector(s),
  val = id => $("#" + id).value.trim();
const data =
  JSON.parse(native ? native.load() : localStorage.lfk || "null") || initial();
const { exercises, plans, history: sessions, goals, types } = data;
function save() {
  let json = JSON.stringify(data);
  if (native) {
    if (!native.save(json)) throw Error("Ошибка записи SQLite");
  } else localStorage.lfk = json;
}
save();
const esc = s =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const pad = n => String(n).padStart(2, "0"),
  fmt = n => Math.floor(n / 60) + ":" + pad(n % 60),
  time = n =>
    Math.floor(n / 60) + " мин" + (n % 60 ? " " + (n % 60) + " с" : "");
let actions = [],
  tab = 0,
  notice,
  previous;
function toast(s) {
  let a = $("aside");
  a.textContent = s;
  a.hidden = false;
  clearTimeout(notice);
  notice = setTimeout(() => (a.hidden = true), 4000);
}
function btn(label, action, c = "") {
  return (
    '<button class="' +
    c +
    '" onclick="actions[' +
    (actions.push(action) - 1) +
    ']()">' +
    label +
    "</button>"
  );
}
const primary = (s, a) => btn(s, a, "primary"),
  row = (...x) => '<div class="row">' + x.join("") + "</div>",
  card = s => "<section>" + s + "</section>",
  title = s => "<h2>" + s + "</h2>";
function select(id, list, index = 0) {
  return (
    '<select id="' +
    id +
    '" aria-label="' +
    ({
      block: "Блок",
      focus: "Акцент",
      type: "Тип практики",
      metric: "Метрика",
      speaker: "Голос",
      track: "Музыка",
      mode: "Повтор"
    }[id] || id) +
    '">' +
    list
      .map(
        (s, i) =>
          '<option value="' +
          i +
          '" ' +
          (i === index ? "selected" : "") +
          ">" +
          esc(s) +
          "</option>"
      )
      .join("") +
    "</select>"
  );
}
const field = (id, label, value = "", type = "text") =>
  "<label>" +
  label +
  '<input id="' +
  id +
  '" type="' +
  type +
  '" maxlength="90" value="' +
  esc(value) +
  '"></label>';
const check = (id, s, on) =>
  '<label><input type="checkbox" id="' +
  id +
  '" ' +
  (on ? "checked" : "") +
  "> " +
  s +
  "</label>";
const icons = [
  "M3 10L12 3 21 10V21H15V14H9V21H3Z",
  "M5 3H19V21H5ZM9 8H15M9 13H15",
  "M4 19V13M12 19V5M20 19V9",
  "M3 7H21M3 17H21M8 4V10M16 14V20"
];
function page(t, name, render, prev) {
  actions = [];
  tab = t;
  previous = prev;
  $("main").innerHTML =
    (name ? '<h1 tabindex="-1">' + name + "</h1>" : "") + render();
  $("nav").innerHTML =
    t < 0
      ? ""
      : ["Сегодня", "Практики", "Прогресс", "Настройки"]
          .map((n, i) =>
            btn(
              '<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="' +
                icons[i] +
                '"/></svg>' +
                n,
              [home, library, stats, settings][i],
              t === i ? "on" : ""
            )
          )
          .join("");
  scrollTo(0, 0);
  if ($("h1")) $("h1").focus();
}
function back() {
  if (previous) previous();
  else if (tab) home();
  else return false;
  return true;
}
const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
function calendar(start, count, offset = 0, mini = false) {
  let days = new Set(sessions.map(h => h.day)),
    html = "";
  for (let i = 0; i < 7; i++)
    html += "<span>" + weekdays[mini ? (start + i + 3) % 7 : i] + "</span>";
  html += "<span></span>".repeat(offset);
  for (let i = start; i < start + count; i++)
    html += btn(
      dateAt(i).getUTCDate() + (days.has(i) ? "<br>😊" : ""),
      () => stats(i),
      i === day() ? "on" : ""
    );
  return '<div class="grid">' + html + "</div>";
}
function home() {
  page(
    0,
    "ЛФК-Помощник",
    () =>
      "<small>" +
      new Date().toLocaleDateString("ru", {
        weekday: "long",
        day: "numeric",
        month: "long"
      }) +
      "</small>" +
      '<section class="hero"><svg preserveAspectRatio="none" viewBox="0 0 340 180"><circle cx="260" cy="75" r="43" fill="#ffdf99"/><path fill="#89bcb0" d="M95 180Q200 60 260 110T340 60V180"/><path fill="#388577" d="M130 180Q220 160 270 120T340 105V180"/><path fill="#205d55" d="M180 180Q280 130 340 145V180"/></svg><div>Ваша серия<strong class="big">' +
      streak(sessions) +
      "</strong>дней подряд</div></section>" +
      primary("Начать тренировку", generate) +
      btn("Выбрать практику", library) +
      card(title("Последние 7 дней") + calendar(day() - 6, 7, 0, true)) +
      goalCards(false) +
      btn("Библиотека упражнений", () => catalog())
  );
}
function library() {
  page(
    1,
    "Практики",
    () =>
      primary("Создать практику", () => editor({ name: "", list: [] })) +
      btn("Автогенерация", generate) +
      btn("Упражнения · " + exercises.length, () => catalog()) +
      (plans.length
        ? plans
            .map((p, i) =>
              card(
                title(esc(p.name)) +
                  "С Шавасаной · " +
                  time(total(p.list)) +
                  primary("Начать", () => start(p.name, p.list, false, p.id)) +
                  row(
                    btn("Изменить", () =>
                      editor(JSON.parse(JSON.stringify(p)))
                    ),
                    btn(
                      "Удалить",
                      () => {
                        if (confirm("Удалить практику?")) {
                          plans.splice(i, 1);
                          save();
                          library();
                        }
                      },
                      "warn"
                    )
                  )
              )
            )
            .join("")
        : card("Здесь появятся ваши сохранённые практики."))
  );
}
const metric = e => e.v + (e.reps ? " повт." : " с") + (e.both ? " × 2" : "");
const detail = e =>
  "<b>" +
  esc(e.name) +
  "</b><br><small>" +
  blocks[e.b] +
  " · " +
  e.f.map(i => focuses[i]).join(", ") +
  " · " +
  metric(e) +
  "</small><p>" +
  esc(e.description) +
  "</p>";
function catalog(draft) {
  let ret = draft ? () => editor(draft) : library;
  page(
    1,
    "Упражнения",
    () =>
      btn(draft ? "Вернуться к практике" : "К практикам", ret) +
      primary("Новое упражнение", () => createExercise(draft)) +
      btn("Импорт JSON", () => bulk(draft)) +
      field("search", "Поиск по названию") +
      row(
        select("block", ["Все блоки", ...blocks]),
        select("focus", ["Все акценты", ...focuses])
      ) +
      check("custom", "Только мои", false) +
      '<div id="results"></div>',
    ret
  );
  let base = actions.length;
  function filter() {
    actions.length = base;
    $("#results").innerHTML =
      exercises
        .filter(
          e =>
            e.name.toLowerCase().includes(val("search").toLowerCase()) &&
            (!+val("block") || e.b === val("block") - 1) &&
            (!+val("focus") || e.f.includes(val("focus") - 1)) &&
            (!$("#custom").checked || e.is_custom)
        )
        .map(e =>
          card(
            (e.is_custom ? "<small>Моё · </small>" : "") +
              detail(e) +
              (draft
                ? primary("Добавить", () => {
                    draft.list.push({ ...e });
                    editor(draft);
                  })
                : btn(
                    e.blocked ? "Вернуть в подбор" : "Исключить из подбора",
                    () => {
                      e.blocked = !e.blocked;
                      save();
                      filter();
                    }
                  ))
          )
        )
        .join("") || "Ничего не найдено";
  }
  document.querySelectorAll("input,select").forEach(x => (x.oninput = filter));
  filter();
}
const valid = n => Number.isInteger(n) && n > 0 && n <= 3600;
function createExercise(draft) {
  let ret = () => catalog(draft);
  page(
    1,
    "Новое упражнение",
    () =>
      field("name", "Название") +
      '<label>Описание<textarea id="desc" maxlength="600"></textarea></label>' +
      select("block", blocks) +
      title("Акценты") +
      focuses.map((s, i) => check("f" + i, s)).join("") +
      select("metric", ["Секунды", "Повторения · 4 с"]) +
      field("v", "Значение", 30, "number") +
      check("both", "На обе стороны") +
      primary("Сохранить", () => {
        let f = focuses.map((_, i) => i).filter(i => $("#f" + i).checked),
          name = val("name"),
          description = val("desc"),
          v = +val("v");
        if (!name || !description || !f.length || !valid(v))
          return toast("Заполните поля и акценты. Значение от 1 до 3600.");
        exercises.unshift({
          id: uid(),
          name,
          description,
          v,
          f,
          b: +val("block"),
          reps: !!+val("metric"),
          both: $("#both").checked,
          is_custom: true,
          blocked: false
        });
        save();
        ret();
      }) +
      btn("Отмена", ret),
    ret
  );
}
function editor(p) {
  let l = p.list;
  function move(i, j) {
    if (j >= 0 && j < l.length) {
      l.splice(j, 0, l.splice(i, 1)[0]);
      let y = scrollY;
      editor(p);
      scrollTo(0, y);
    }
  }
  page(
    1,
    "Конструктор",
    () =>
      field("name", "Название практики", p.name) +
      "<small>1 повтор ≈ 4 с. Перетащите за ☰ или используйте стрелки.</small>" +
      l
        .map(
          (e, i) =>
            '<section data-index="' +
            i +
            '">' +
            detail(e) +
            field("n" + i, e.reps ? "Повторений" : "Секунд", e.v, "number") +
            row(
              '<button aria-label="Перетащить" class="handle">☰</button>',
              btn("↑", () => move(i, i - 1)),
              btn("↓", () => move(i, i + 1)),
              btn(
                "Убрать",
                () => {
                  l.splice(i, 1);
                  editor(p);
                },
                "warn"
              )
            ) +
            "</section>"
        )
        .join("") +
      btn("Добавить упражнение", () => catalog(p)) +
      '<article id="sum"></article>' +
      primary("Сохранить практику", () => {
        if (!p.name || !l.length || l.some(e => !valid(e.v)))
          return toast("Нужны название, упражнения и целые значения 1–3600");
        let index = plans.findIndex(x => x.id === p.id);
        if (index < 0) {
          p.id = uid();
          p.created_at = Date.now();
          plans.push(p);
        } else plans[index] = p;
        p.updated_at = Date.now();
        save();
        library();
      }) +
      btn("Отмена", library),
    library
  );
  function update() {
    $("#sum").textContent = "С Шавасаной (+2 мин) · " + time(total(l));
  }
  update();
  $("#name").oninput = () => (p.name = val("name"));
  document.querySelectorAll(".handle").forEach((h, i) => {
    $("#n" + i).oninput = () => {
      l[i].v = +val("n" + i);
      update();
    };
    h.onpointerdown = e => {
      h.setPointerCapture(e.pointerId);
      h.closest("section").classList.add("drag");
    };
    h.onpointermove = e => {
      if (h.hasPointerCapture(e.pointerId)) {
        if (e.clientY < 70) scrollBy(0, -15);
        if (e.clientY > innerHeight - 100) scrollBy(0, 15);
      }
    };
    h.onlostpointercapture = () =>
      h.closest("section").classList.remove("drag");
    h.onpointerup = e => {
      let target = document.elementFromPoint(e.clientX, e.clientY);
      if (target && target.closest("section"))
        move(i, +target.closest("section").dataset.index);
    };
  });
}
let minutes = 15,
  kind = 0;
function generate() {
  page(
    1,
    "Тренировка",
    () =>
      select("type", types.map(x => x[0]), kind) +
      btn("Добавить тип практики", () => {
        page(
          1,
          "Тип практики",
          () =>
            field("name", "Название") +
            select("focus", ["Любой акцент", ...focuses]) +
            primary("Добавить", () => {
              if (val("name")) {
                kind = types.push([val("name"), val("focus") - 1]) - 1;
                save();
                generate();
              }
            }) +
            btn("Назад", generate),
          generate
        );
      }) +
      field("minutes", "Сколько минут есть? (5–60)", minutes, "number") +
      "<p>До 10 минут включительно начнём с разминки. В конце добавим 2 минуты Шавасаны.</p>" +
      primary("Составить план", () => {
        minutes = +val("minutes");
        kind = +val("type");
        if (!Number.isInteger(minutes) || minutes < 5 || minutes > 60)
          return toast("Введите от 5 до 60 целых минут");
        preview();
      }),
    home
  );
}
function preview() {
  let [name, f] = types[kind],
    short = minutes <= 10,
    groups = (short ? [0] : [0, 1, 2]).map(b =>
      pick(exercises, b, minutes * (short ? 60 : 20), f)
    ),
    list = [].concat(...groups);
  if (groups.some(g => !g.length)) {
    generate();
    return toast("Для блока нет подходящих упражнений. Проверьте исключения.");
  }
  page(
    1,
    "План занятия",
    () =>
      title(esc(name) + " · " + time(total(list))) +
      "<small>Занимайтесь на устойчивом стуле без колёс. Выбирайте согласованные со специалистом движения. При боли остановитесь.</small>" +
      primary("Начать тренировку", () => start(name, list, short, null, f)) +
      row(btn("Перегенерировать", preview), btn("Изменить", generate)) +
      groups
        .map((g, i) =>
          card(
            title(blocks[i] + " · " + time(total(g) - 120)) +
              g
                .map(
                  e =>
                    "<details><summary>" +
                    esc(e.name) +
                    " · " +
                    metric(e) +
                    "</summary>" +
                    esc(e.description) +
                    "</details>"
                )
                .join("") +
              (!short
                ? btn("Только этот блок", () =>
                    start(name + " · " + blocks[i], g)
                  )
                : "")
          )
        )
        .join("") +
      card("Шавасана · 2 мин"),
    generate
  );
}
function speak(text = "") {
  if (native) native.voice(data.voice ? text : "", data.speaker);
}
let audio;
function music(rest = false) {
  silence();
  if (!data.track || !window.AudioContext) return;
  audio = new AudioContext();
  let master = audio.createGain();
  master.connect(audio.destination);
  master.gain.value = 0;
  master.gain.linearRampToValueAtTime(
    rest ? 0.017 : 0.033,
    audio.currentTime + 2
  );
  let notes = [
    [146.83, 220, 293.66],
    [196, 293.66, 392, 493.88],
    [164.81, 246.94, 329.63, 392],
    [174.61, 261.63, 349.23, 440]
  ][rest ? 0 : data.track];
  notes.forEach((freq, i) => {
    let wave = audio.createOscillator(),
      gain = audio.createGain(),
      mod = audio.createOscillator(),
      depth = audio.createGain();
    wave.frequency.value = freq;
    gain.gain.value = 0.48;
    depth.gain.value = 0.43;
    mod.frequency.value = 0.047 + 0.021 * i;
    mod.connect(depth).connect(gain.gain);
    wave.connect(gain).connect(master);
    mod.start();
    wave.start();
  });
}
function silence() {
  if (audio) {
    audio.close();
    audio = null;
  }
}
let run, interval;
const rest = {
  name: "Шавасана",
  description: "Отдыхайте в удобном положении.",
  v: 120,
  id: "rest",
  f: []
};
function start(name, list, short = false, id = null, f = -1, micro = false) {
  run = { name, list: list.slice(), short, id, f, micro, i: 0, side: 0 };
  if (native) native.awake(true);
  music();
  step();
}
function step() {
  let r = run;
  if (r.i === r.list.length) {
    if (r.short) {
      r.short = false;
      silence();
      let question = "Есть ли желание продолжить?",
        more = pick(exercises, 1, minutes * 20, r.f);
      speak(question);
      page(
        -1,
        question,
        () =>
          (more.length
            ? primary("Да · ещё " + time(total(more) - 120), () => {
                r.list.push(...more);
                music();
                step();
              })
            : "Основной блок недоступен") + btn("Нет, к Шавасане", step),
        stop
      );
      return;
    }
    if (r.micro || r.rest) return finish();
    r.list.push(rest);
    music(true);
  }
  if (r.i >= r.list.length) return finish();
  let e = r.list[r.i];
  r.rest = e === rest;
  r.paused = false;
  r.left = e.v * (e.reps ? 4000 : 1000);
  r.warned = false;
  r.prompt = r.rest
    ? ""
    : r.side
    ? "Теперь повторяем на другую сторону"
    : (r.short && !r.i
        ? "Хорошо, начнем с разминки, а дальше видно будет. "
        : "") +
      e.name +
      ". " +
      (e.reps ? e.v + " повторений. " : "") +
      e.description;
  speak(r.prompt);
  r.end = performance.now() + r.left;
  display();
  interval = setInterval(tick, 200);
}
function display() {
  let r = run,
    e = r.list[r.i];
  page(
    -1,
    "",
    () =>
      '<div class="work center" aria-live="polite">' +
      (r.rest ? "Отдых" : "Упражнение " + (r.i + 1) + " из " + r.list.length) +
      '<progress value="' +
      (r.i + 1) +
      '" max="' +
      r.list.length +
      '"></progress><h1>' +
      esc(e.name) +
      "</h1>" +
      (e.both ? "Сторона " + (r.side + 1) + " из 2" : "") +
      (e.reps ? " · " + metric(e) : "") +
      '<div class="clock" aria-live="off">' +
      fmt(Math.ceil(r.left / 1000)) +
      "</div><p>" +
      esc(e.description) +
      "</p>" +
      (r.rest ? '<div class="orb"></div>' : "") +
      '</div><div class="controls">' +
      primary(r.paused ? "Продолжить" : "Пауза", pause) +
      btn("Завершить досрочно", stop, "warn") +
      "</div>",
    stop
  );
}
function tick() {
  let r = run;
  r.left = Math.max(0, r.end - performance.now());
  $(".clock").textContent = fmt(Math.ceil(r.left / 1000));
  let e = r.list[r.i];
  if (!r.left) {
    clearInterval(interval);
    if (e.both && !r.side) r.side = 1;
    else {
      r.side = 0;
      r.i++;
    }
    step();
  } else if (
    !r.rest &&
    (!e.both || r.side) &&
    !r.warned &&
    r.left <= 10000 &&
    duration(e) / (e.both ? 2 : 1) > 10
  ) {
    r.warned = true;
    speak("Заканчиваем, готовимся к следующему");
  }
}
function pause() {
  let r = run;
  if (r.paused) {
    r.end = performance.now() + r.left;
    music(r.rest);
    if (!r.warned) speak(r.prompt);
    interval = setInterval(tick, 200);
  } else {
    clearInterval(interval);
    silence();
    speak();
  }
  r.paused = !r.paused;
  display();
}
function suspendWorkout() {
  if (run && !run.paused && $(".clock")) pause();
  else {
    silence();
    speak();
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) suspendWorkout();
});
function cleanup() {
  clearInterval(interval);
  silence();
  speak();
  if (native) native.awake(false);
  run = null;
}
function stop() {
  suspendWorkout();
  if (confirm("Прервать занятие без записи в статистику?")) {
    cleanup();
    home();
  }
}
function finish() {
  let r = run;
  cleanup();
  sessions.push({
    id: uid(),
    day: day(),
    name: r.name,
    practice_id: r.id,
    seconds: r.list.reduce((n, e) => n + duration(e), 0),
    list: r.list.map(e => ({
      id: e.id,
      name: e.name,
      f: e.f,
      seconds: duration(e)
    }))
  });
  unlock();
  save();
  speak(
    "Спасибо тебе за эту практику. Ты молодец, что заботишься о себе. Благодарим Вселенную за поддержку. Посылаем лучи счастья и здоровья всем близким."
  );
  page(
    -1,
    "Спасибо за практику!",
    () =>
      '<div class="orb"></div><p class="center">Занятие завершено · ' +
      time(sessions[sessions.length - 1].seconds) +
      "</p>" +
      primary("Завершить", () => stats(day())),
    () => stats(day())
  );
}
function invite() {
  if (run) return;
  let s = "Привет! Пора делать практику. Готов?";
  speak(s);
  page(
    -1,
    s,
    () =>
      primary("Да, начинаем", library) +
      btn("Нет, не сейчас", () => {
        let pool = exercises.filter(e => e.f.includes(0) && !e.blocked);
        if (!pool.length) {
          home();
          return toast("Для шеи нет доступных упражнений");
        }
        let e = pool[Math.floor(Math.random() * pool.length)],
          q =
            "Ну ладно, тогда хотя бы шейкой поверти! Показать одно упражнение на " +
            (e.both ? 60 : 30) +
            " секунд?";
        speak(q);
        page(
          -1,
          q,
          () =>
            primary("Да, покажи", () =>
              start(
                "Минутка для шеи",
                [{ ...e, v: 30, reps: false }],
                false,
                null,
                0,
                true
              )
            ) + btn("Нет, спасибо", home),
          home
        );
      }),
    home
  );
}
const sum = items => items.reduce((n, h) => n + h.seconds, 0);
function medals() {
  let n = streak(sessions);
  return [
    ["Первые шаги", "Завершить одно занятие", sessions.length > 0],
    ["Неделя заботы", "7 дней подряд", n >= 7],
    ["Месяц силы", "30 дней подряд", n >= 30],
    ["100 минут", "100 минут занятий", sum(sessions) >= 6000],
    [
      "Мастер растяжки",
      "10 практик с растяжкой",
      sessions.filter(h => h.list.some(e => e.f.includes(5))).length >= 10
    ],
    [
      "Цель достигнута",
      "Выполнить недельные нормы всей цели",
      goals.some(g => progress(g, sessions).done)
    ]
  ];
}
function unlock() {
  let names = [];
  for (let [name, , ok] of medals())
    if (ok && !data.awards[name]) {
      names.push(name);
      data.awards[name] = Date.now();
    }
  if (names.length) toast("🏅 Поздравляем! " + names.join(" · "));
}
function stats(d = day()) {
  let date = dateAt(d),
    y = date.getUTCFullYear(),
    m = date.getUTCMonth(),
    first = Date.UTC(y, m, 1) / 86400000,
    next = Date.UTC(y, m + 1, 1) / 86400000;
  let counts = focuses.map(() => 0);
  for (let h of sessions) for (let e of h.list) for (let f of e.f) counts[f]++;
  let all = counts.reduce((a, b) => a + b, 0),
    monday = day() - ((day() + 3) % 7);
  page(
    2,
    "Прогресс",
    () =>
      card(
        row(
          btn("‹", () => stats(first - 1)),
          '<b class="center">' +
            date.toLocaleDateString("ru", {
              month: "long",
              year: "numeric",
              timeZone: "UTC"
            }) +
            "</b>",
          btn("›", () => stats(next))
        ) +
          calendar(first, next - first, (first + 3) % 7) +
          "<hr>" +
          title(date.toLocaleDateString("ru", { timeZone: "UTC" })) +
          (sessions
            .filter(h => h.day === d)
            .map(
              h =>
                "<details open><summary>" +
                esc(h.name) +
                " · " +
                time(h.seconds) +
                "</summary>" +
                h.list
                  .map(e => esc(e.name) + " · " + fmt(e.seconds))
                  .join("<br>") +
                "</details>"
            )
            .join("") || "Нет занятий")
      ) +
      card(
        title("Серия · " + streak(sessions) + " дн.") +
          "Текущая неделя · " +
          time(sum(sessions.filter(h => h.day >= monday))) +
          "<br>Выбранный месяц · " +
          time(sum(sessions.filter(h => h.day >= first && h.day < next))) +
          "<br>Всего · " +
          time(sum(sessions))
      ) +
      btn(
        "Достижения · " +
          Object.keys(data.awards).length +
          "/" +
          medals().length,
        () =>
          page(
            2,
            "Достижения",
            () =>
              medals()
                .map(([name, desc]) =>
                  card(
                    title((data.awards[name] ? "🏅 " : "○ ") + name) +
                      desc +
                      (data.awards[name]
                        ? "<br>" +
                          new Date(data.awards[name]).toLocaleDateString("ru")
                        : "")
                  )
                )
                .join("") + btn("Назад", stats),
            stats
          )
      ) +
      goalCards(true) +
      btn("Добавить цель", () => goalForm()) +
      card(
        title("Акценты за всё время") +
          focuses
            .map(
              (s, i) =>
                s +
                " · " +
                Math.round((counts[i] * 100) / (all || 1)) +
                '%<progress max="' +
                (all || 1) +
                '" value="' +
                counts[i] +
                '"></progress>'
            )
            .join("")
      )
  );
}
function goalCards(edit) {
  return goals
    .map((g, i) => {
      let { counts, week, failed, done } = progress(g, sessions),
        n = counts[week] || 0;
      return card(
        title(esc(g.name)) +
          (done
            ? "🏅 Цель достигнута"
            : failed
            ? "Пропущена недельная норма"
            : "На этой неделе " +
              n +
              " из " +
              g.target +
              " · осталось " +
              Math.max(0, g.target - n) +
              '<progress value="' +
              n +
              '" max="' +
              g.target +
              '"></progress>Недель осталось с текущей · ' +
              (g.weeks - week)) +
          (edit
            ? row(
                btn("Изменить", () => goalForm(g)),
                btn(
                  "Удалить",
                  () => {
                    if (confirm("Удалить цель?")) {
                      goals.splice(i, 1);
                      save();
                      stats();
                    }
                  },
                  "warn"
                )
              )
            : "")
      );
    })
    .join("");
}
function goalForm(g) {
  page(
    2,
    "Цель",
    () =>
      field("name", "Название", g ? g.name : "Регулярность") +
      field("target", "Занятий в неделю", g ? g.target : 4, "number") +
      field("weeks", "Недель", g ? g.weeks : 3, "number") +
      "Недели по 7 дней с " +
      dateAt(g ? g.start : day()).toLocaleDateString("ru", {
        timeZone: "UTC"
      }) +
      primary("Сохранить", () => {
        let name = val("name"),
          target = +val("target"),
          weeks = +val("weeks");
        if (!name || ![weeks, target].every(n => valid(n) && n <= 100))
          return toast("Введите название и числа от 1 до 100");
        if (!g) {
          g = { id: uid(), start: day() };
          goals.push(g);
        }
        Object.assign(g, { name, target, weeks });
        unlock();
        save();
        stats();
      }) +
      btn("Назад", stats),
    stats
  );
}
function settings() {
  let voices = native ? JSON.parse(native.list()) : [];
  let mode = !data.days
    ? 0
    : data.days === "1234567"
    ? 1
    : data.days === "alt"
    ? 2
    : 3;
  page(
    3,
    "Настройки",
    () =>
      card(
        title("Озвучивание") +
          check("voice", "Голос тренера", data.voice) +
          (voices && voices.length
            ? select(
                "speaker",
                voices,
                Math.max(0, voices.indexOf(data.speaker))
              )
            : voices
            ? "<small>Нет русского офлайн-голоса. Установите его в настройках синтеза речи Android.</small>"
            : "Голоса загружаются…") +
          title("Музыка") +
          select(
            "track",
            ["Выключена", "Рассвет", "Роща", "Тихая вода"],
            data.track
          ) +
          primary("Сохранить звук", () => {
            data.voice = $("#voice").checked;
            data.track = +val("track");
            data.speaker = $("#speaker") ? voices[+val("speaker")] : "";
            save();
            speak("Настройки сохранены");
            toast("Звук сохранён");
          })
      ) +
      card(
        title("Напоминание") +
          field("time", "Время", data.time, "time") +
          select(
            "mode",
            [
              "Выключено",
              "Каждый день",
              "Через день с сегодня",
              "По дням недели"
            ],
            mode
          ) +
          '<div id="days">' +
          weekdays
            .map((s, i) => check("d" + i, s, data.days.includes(String(i + 1))))
            .join("") +
          "</div><small>Android может задержать уведомление в режиме экономии энергии.</small>" +
          primary("Сохранить расписание", () => {
            let mode = +val("mode"),
              days = [
                "",
                "1234567",
                "alt",
                weekdays
                  .map((_, i) => ($("#d" + i).checked ? i + 1 : ""))
                  .join("")
              ][mode];
            if (!val("time") || (mode && !days))
              return toast("Выберите время и дни");
            data.time = val("time");
            data.days = days;
            save();
            if (native) native.alarm(data.time, days);
            toast("Расписание сохранено");
          }) +
          (native && !native.enabled()
            ? "Разрешите уведомления в Android."
            : "") +
          btn("Проверить приветствие", invite)
      ) +
      btn("Упражнения", () => catalog()) +
      btn("Практики", library) +
      btn("Цели", stats) +
      (native ? card(title("Обновления") +
        check("automatic", "Проверять обновления на GitHub", native.automatic()) +
        btn("Проверить обновления", () => native.checkUpdates())) : "")
  );
  if (native) $("#automatic").onchange = e => native.setAutomatic(e.target.checked);
  $("#mode").onchange = () => ($("#days").hidden = val("mode") !== "3");
  $("#mode").onchange();
}
if (native && native.greet()) invite();
else home();

function bulk(draft) {
  let ret = () => catalog(draft);
  page(
    1,
    "Импорт JSON",
    () =>
      '<label>Вставьте массив упражнений<textarea rows="7" id="json" maxlength="400000"></textarea></label><details><summary>Пример</summary><p>{"name":"Отдых","description":"Расслабьте плечи.","block_type":"cooldown","focus":["shoulders"],"metric_type":"time","metric_value":30,"sides":"one_side"}</p>Оберните объекты в [ ] и разделите запятыми.</details>' +
      primary("Добавить в библиотеку", () => {
        let rows;
        try {
          rows = parseExercises(val("json"));
        } catch (e) {
          return toast(
            e instanceof SyntaxError ? "Ошибка формата JSON" : e.message
          );
        }
        exercises.unshift(...rows);
        save();
        ret();
        toast("Добавлено упражнений: " + rows.length);
      }) +
      btn("Отмена", ret),
    ret
  );
}
