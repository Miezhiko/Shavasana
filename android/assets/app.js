const native = window.Native,
  $ = s => document.querySelector(s),
  val = id => $("#" + id).value.trim();
let data =
  JSON.parse(native ? native.load() : localStorage.lfk || "null") || initial();
if (!data.speaker) data.speaker = defaultSpeaker;
let { exercises, plans, history: sessions, goals, types } = data;
if (!data.reminders)
  data.reminders = [
    { time: data.time || "08:00", days: data.days || "", plan: "" },
    { time: "18:00", days: "", plan: "" }
  ];
let invitedSlot = 0;
function save(state = data) {
  let json = JSON.stringify(state);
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
      shavasana: "Шавасана, минуты",
      block: "Блок",
      focus: "Акцент",
      type: "Тип практики",
      metric: "Метрика",
      speaker: "Голос",
      track: "Музыка",
      mode1: "Повтор первого напоминания",
      mode2: "Повтор второго напоминания",
      plan1: "Первая практика",
      plan2: "Вторая практика"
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
  stopBreath();
  stopPreview();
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
function moonRow() {
  const { name, waxing, fraction } = moonPhase();
  const radius = Math.abs(1 - 2 * fraction) * 14;
  const limb =
    "M16 2 A14 14 0 0 1 16 30 A" +
    radius +
    " 14 0 0 " +
    (fraction > 0.5 ? 1 : 0) +
    " 16 2Z";
  return (
    '<div class="moon"><svg aria-hidden="true" viewBox="0 0 32 32">' +
    '<circle cx="16" cy="16" r="15" fill="#204e4b"/>' +
    '<path fill="#ffdf99" transform="' +
    (waxing ? "" : "translate(32 0) scale(-1 1)") +
    '" d="' +
    limb +
    '"/></svg><b>' +
    name +
    "</b><span>Освещено " +
    Math.round(fraction * 100) +
    "%</span></div>"
  );
}
function refreshMoon() {
  const row = $(".moon");
  if (row && !document.hidden) row.outerHTML = moonRow();
}
document.addEventListener("visibilitychange", refreshMoon);
setInterval(refreshMoon, 600000);

let breathing = null;
function breathButton() {
  return btn(
    '<span class="bubble" aria-hidden="true"><i></i><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="28" pathLength="100"/></svg></span>' +
      '<span class="breathText"><b aria-live="polite"></b><small></small><span class="breathWave" aria-hidden="true"></span></span>' +
      '<span class="breathControl" aria-hidden="true"></span>',
    toggleBreath,
    "breath"
  );
}
function resetBreath(completed = false) {
  const el = $(".breath");
  if (!el) return;
  const b = data.breath || defaultBreath;
  el.classList.remove("running");
  el.style.removeProperty("--size");
  el.setAttribute("aria-label", "Начать дыхательное упражнение");
  el.querySelector("b").textContent = completed ? "Готово" : "Дыхание";
  el.querySelector("small").textContent = completed
    ? "Повторить"
    : "Начать · " + fmt((b.inhale + b.hold + b.exhale) * b.cycles);
}
function stopBreath(completed = false) {
  if (!breathing) return;
  cancelAnimationFrame(breathing.frame);
  breathing = null;
  if (native) native.breathAwake(false);
  resetBreath(completed);
}
function toggleBreath() {
  if (breathing) return stopBreath();
  const el = $(".breath"),
    b = data.breath || defaultBreath;
  const label = el.querySelector("b"),
    info = el.querySelector("small"),
    ring = el.querySelector("circle");
  const session = (breathing = { start: performance.now() });
  if (native) native.breathAwake(true);
  el.setAttribute("aria-label", "Остановить дыхательное упражнение");
  el.classList.add("running");
  function draw(now) {
    if (session !== breathing) return;
    const state = breathFrame(b, Math.max(0, now - session.start) / 1000);
    if (!state) return stopBreath(true);
    if (session.phase !== state.phase) {
      session.phase = state.phase;
      label.textContent = ["Вдох", "Задержка", "Выдох"][state.phase];
      info.textContent = "Цикл " + state.cycle + " из " + b.cycles;
    }
    el.style.setProperty("--size", state.size.toFixed(4));
    ring.style.strokeDashoffset = 100 * (1 - state.holdLeft);
    session.frame = requestAnimationFrame(draw);
  }
  draw(session.start);
}
function breathSettings() {
  const b = data.breath || defaultBreath;
  return card(
    title("Дыхательный таймер") +
      "<small>Задайте комфортный ритм в секундах. Для дыхания без задержки поставьте 0.</small>" +
      row(
        field("inhale", "Вдох", b.inhale, "number"),
        field("hold", "Задержка", b.hold, "number"),
        field("exhale", "Выдох", b.exhale, "number")
      ) +
      field("cycles", "Количество циклов", b.cycles, "number") +
      '<output id="breathTime"></output>' +
      primary("Сохранить ритм", () => {
        const rhythm = readRhythm();
        if (!rhythm)
          return toast(
            "Вдох и выдох 1–15 с, задержка 0–15 с, циклы 1–30. Введите целые числа."
          );
        data.breath = rhythm;
        save();
        toast("Ритм сохранён");
      })
  );
}
function readRhythm() {
  const b = {};
  for (const key of Object.keys(defaultBreath)) {
    if (!val(key)) return null;
    b[key] = +val(key);
  }
  return validBreath(b) ? b : null;
}
function showBreathTime() {
  const b = readRhythm();
  $("#breathTime").textContent = b
    ? "Всего · " + time((b.inhale + b.hold + b.exhale) * b.cycles)
    : "";
}

function home() {
  invitedSlot = 0;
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
      moonRow() +
      breathButton() +
      goalCards(false)
  );
  resetBreath();
}
function library() {
  page(
    1,
    "Практики",
    () =>
      primary("Создать практику", () => editor({ name: "", list: [] })) +
      btn("Автогенерация", generate) +
      (native ? btn("Практика из файла", () => openTransfer("practice")) : "") +
      btn("Упражнения · " + exercises.length, () => catalog()) +
      (plans.length
        ? plans
            .map((p, i) =>
              card(
                title(esc(p.name)) +
                  (p.reminderTime
                    ? "<p>Ежедневно в " + esc(p.reminderTime) + "</p>"
                    : "") +
                  summary(p.list, p.shavasana) +
                  primary("Начать", () =>
                    start(p.name, p.list, false, p.id, -1, false, p.shavasana)
                  ) +
                  (native
                    ? btn("Поделиться практикой", () => practiceExport(p))
                    : "") +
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
                          if (p.reminderTime) syncPracticeReminder(p, false);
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
const draftFilters = new WeakMap();
function catalog(draft) {
  const filters = draftFilters.get(draft) || {
    search: "",
    block: 0,
    focus: 0,
    custom: false
  };
  let ret = draft ? () => editor(draft) : library;
  page(
    1,
    "Упражнения",
    () =>
      btn(draft ? "Вернуться к практике" : "К практикам", ret) +
      primary("Новое упражнение", () => createExercise(draft)) +
      btn("Упражнения из файла", () => bulk(draft)) +
      (native ? btn("Поделиться библиотекой", () => exchange(draft)) : "") +
      field("search", "Поиск по названию", filters.search) +
      row(
        select("block", ["Все блоки", ...blocks], filters.block),
        select("focus", ["Все акценты", ...focuses], filters.focus)
      ) +
      check("custom", "Только мои", filters.custom) +
      "<small>⋮ — редактирование и правила автоподбора</small>" +
      '<div id="results"></div>',
    ret
  );
  let base = actions.length;
  function filter() {
    if (draft)
      draftFilters.set(draft, {
        search: $("#search").value,
        block: +val("block"),
        focus: +val("focus"),
        custom: $("#custom").checked
      });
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
        .map(e => {
          const state = e.blocked ? "Исключено" : e.required ? "★ Всегда" : "";
          function mode(required, blocked) {
            e.required = required;
            e.blocked = blocked;
            save();
            filter();
          }
          const menu =
            '<details class="exerciseMenu"><summary aria-label="Действия: ' +
            esc(e.name) +
            " " +
            state +
            '">⋮</summary>' +
            btn("Редактировать", () => createExercise(draft, e)) +
            "<small>Автоподбор</small>" +
            btn(
              "Обычный подбор",
              () => mode(false, false),
              !e.required && !e.blocked ? "on" : ""
            ) +
            btn(
              "Добавлять всегда",
              () => mode(true, false),
              e.required ? "on" : ""
            ) +
            btn(
              "Исключить из подбора",
              () => mode(false, true),
              e.blocked ? "on" : ""
            ) +
            "</details>";
          const origin = e.is_custom
            ? "Моё"
            : e.imported
            ? "Из файла"
            : "Встроенное";
          return card(
            menu +
              "<small>" +
              origin +
              "</small>" +
              (state ? '<strong class="rule">' + state + "</strong>" : "") +
              "<br>" +
              detail(e) +
              (draft
                ? primary("Добавить", () => {
                    draft.list.push({ ...e });
                    editor(draft);
                  })
                : "")
          );
        })
        .join("") || "Ничего не найдено";
  }
  document.querySelectorAll("input,select").forEach(x => (x.oninput = filter));
  filter();
}
const valid = n => Number.isInteger(n) && n > 0 && n <= 3600;
function createExercise(draft, original, index = -1) {
  const fromPlan = index >= 0;
  const copyRequired = original && !original.is_custom;
  let ret = () => (fromPlan ? editor(draft) : catalog(draft));
  const ex = original || { name: "", description: "", b: 0, f: [], v: 30 };
  page(
    1,
    original ? "Редактировать упражнение" : "Новое упражнение",
    () =>
      (copyRequired
        ? "<p>Укажите новое название. Оригинал останется в библиотеке." +
          (fromPlan
            ? " В этой практике копия заменит выбранное упражнение."
            : "") +
          "</p>"
        : original
        ? check("copy", "Сохранить копию под новым названием", false) +
          "<small>Без копии правки применятся ко всем практикам с этим упражнением.</small>"
        : "") +
      field("name", copyRequired ? "Новое название" : "Название", ex.name) +
      '<label>Описание для озвучивания<textarea rows="5" id="desc" maxlength="600">' +
      esc(ex.description) +
      "</textarea></label>" +
      btn("Прослушать описание", () =>
        audition(val("desc"), data.speaker, balance())
      ) +
      '<label>Подсказка во время упражнения (необязательно)<textarea id="hint" rows="3" maxlength="600" placeholder="Например, расслабьте плечи и дышите ровно.">' +
      esc(ex.hint || "") +
      "</textarea></label><small>Прозвучит один раз через 5 секунд движения. Таймер продолжит отсчёт.</small>" +
      btn("Прослушать подсказку", () => {
        if (!val("hint")) return toast("Сначала введите подсказку");
        audition(val("hint"), data.speaker, balance());
      }) +
      select("block", blocks, ex.b) +
      title("Акценты") +
      focuses.map((s, i) => check("f" + i, s, ex.f.includes(i))).join("") +
      select("metric", ["Секунды", "Повторения · 4 с"], ex.reps ? 1 : 0) +
      field(
        "v",
        "Значение",
        fromPlan && copyRequired ? draft.list[index].v : ex.v,
        "number"
      ) +
      check("both", "На обе стороны", ex.both) +
      primary(copyRequired ? "Сохранить как своё" : "Сохранить", () => {
        const copy = copyRequired || (original && $("#copy").checked);
        let f = focuses.map((_, i) => i).filter(i => $("#f" + i).checked),
          name = val("name"),
          description = val("desc"),
          v = +val("v");
        if (!name || !description || !f.length || !valid(v))
          return toast("Заполните поля и акценты. Значение от 1 до 3600.");
        const normalized = s =>
          s
            .trim()
            .replace(/\s+/g, " ")
            .toLowerCase();
        if (
          copy &&
          exercises.some(e => normalized(e.name) === normalized(name))
        ) {
          $("#name").focus();
          return toast("Для копии укажите новое, свободное название");
        }
        const edited = {
          id: copy ? uid() : ex.id || uid(),
          name,
          description,
          hint: val("hint"),
          v,
          f,
          b: +val("block"),
          reps: !!+val("metric"),
          both: $("#both").checked,
          is_custom: true,
          blocked: copy ? false : !!ex.blocked
        };
        if (copy) {
          exercises.unshift(edited);
          if (fromPlan) draft.list[index] = { ...edited };
        } else if (original) {
          for (const plan of draft ? [...plans, draft] : plans) {
            for (const item of plan.list) {
              if (item.id !== ex.id) continue;
              const custom = item.v !== ex.v && item.reps === edited.reps;
              Object.assign(item, edited, { v: custom ? item.v : edited.v });
              plan.updated_at = Date.now();
            }
          }
          Object.assign(original, edited);
        } else exercises.unshift(edited);
        save();
        ret();
        if (copy) toast("Копия сохранена в «Только мои»");
      }) +
      btn("Отмена", ret),
    ret
  );
}
function syncPracticeReminder(p, enabled) {
  if (!native || !p.reminderSlot) return;
  native.alarm(
    p.reminderSlot,
    p.reminderTime || "12:00",
    enabled ? "1234567" : "",
    p.id,
    p.name,
    day()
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
      check(
        "practiceAlarm",
        "Напоминать об этой практике",
        p.reminderTime !== undefined && p.reminderTime !== null
      ) +
      '<div id="practiceSchedule">' +
      field(
        "practiceTime",
        "Каждый день в",
        p.reminderTime || "12:00",
        "time"
      ) +
      "<small>Название практики появится в уведомлении. Это отдельное напоминание, помимо двух общих.</small></div>" +
      "<small>1 повтор ≈ 4 с. Перетащите за ☰ или используйте стрелки.</small>" +
      l
        .map(
          (e, i) =>
            '<section data-index="' +
            i +
            '">' +
            detail(e) +
            btn("Изменить упражнение", () =>
              createExercise(p, exercises.find(x => x.id === e.id), i)
            ) +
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
      restChoice(p.shavasana) +
      '<article id="sum"></article>' +
      primary("Сохранить практику", () => {
        if (!p.name || !l.length || l.some(e => !valid(e.v)))
          return toast("Нужны название, упражнения и целые значения 1–3600");
        const enabled = $("#practiceAlarm").checked;
        if (enabled && !val("practiceTime"))
          return toast("Укажите время напоминания");
        p.reminderTime = enabled ? val("practiceTime") : null;
        if (enabled && !p.reminderSlot) {
          p.reminderSlot = data.nextReminderSlot || 3;
          data.nextReminderSlot = p.reminderSlot + 1;
        }
        let index = plans.findIndex(x => x.id === p.id);
        const old = plans[index];
        const changed =
          !old || old.reminderTime !== p.reminderTime || old.name !== p.name;
        if (index < 0) {
          p.id = uid();
          p.created_at = Date.now();
          plans.push(p);
        } else plans[index] = p;
        p.updated_at = Date.now();
        save();
        if (changed) syncPracticeReminder(p, enabled);
        library();
      }) +
      btn("Отмена", library),
    library
  );
  function update() {
    $("#sum").innerHTML = summary(l, p.shavasana);
  }
  $("#shavasana").onchange = () => {
    p.shavasana = +val("shavasana");
    update();
  };
  update();
  $("#name").oninput = () => (p.name = val("name"));
  function updateReminder() {
    const on = $("#practiceAlarm").checked;
    $("#practiceSchedule").hidden = !on;
    p.reminderTime = on ? val("practiceTime") : null;
  }
  $("#practiceAlarm").onchange = updateReminder;
  $("#practiceTime").oninput = updateReminder;
  updateReminder();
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
let autoRest;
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
      field("minutes", "Минут движения (5–60)", minutes, "number") +
      restChoice(autoRest) +
      "<p>До 10 минут — разминка и обязательные упражнения. Подсказки, перерывы и Шавасана добавляются к времени движения.</p>" +
      primary("Составить план", () => {
        autoRest = +val("shavasana");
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
    groups = generateBlocks(exercises, minutes, f),
    short = minutes <= 10 && !groups[1].length && !groups[2].length,
    list = [].concat(...groups);
  if (!list.length) {
    generate();
    return toast(
      "Для занятия нет подходящих упражнений. Проверьте исключения."
    );
  }
  const excess = total(list, 0) - minutes * 60;
  page(
    1,
    "План занятия",
    () =>
      title(esc(name)) +
      summary(list, autoRest, short) +
      (excess > 0
        ? '<article class="warn">Обязательные упражнения превышают выбранное время на ' +
          time(excess) +
          ". Все они включены.</article>"
        : "") +
      (minutes > 10 && groups.some(g => !g.length)
        ? "<p>Не все блоки поместились в план. Проверьте время и исключения.</p>"
        : "") +
      (gap()
        ? "<p>Включены перерывы по " + time(gap()) + " между упражнениями.</p>"
        : "") +
      "<small>Занимайтесь на устойчивом стуле без колёс. Выбирайте согласованные со специалистом движения. При боли остановитесь.</small>" +
      primary("Начать тренировку", () =>
        start(name, list, short, null, f, false, autoRest)
      ) +
      row(btn("Переделать", preview), btn("Изменить", generate)) +
      groups
        .map((g, i) =>
          !g.length
            ? ""
            : card(
                title(blocks[i] + " · " + time(planned(g, 0, short))) +
                  g
                    .map(
                      e =>
                        "<details><summary>" +
                        (e.required ? "★ " : "") +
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
                        start(
                          name + " · " + blocks[i],
                          g,
                          false,
                          null,
                          f,
                          false,
                          autoRest
                        )
                      )
                    : "")
              )
        )
        .join("") +
      card(restLabel(autoRest)),
    generate
  );
}
const gap = () => data.gap || 0;
const defaultRest = () => (data.shavasana === undefined ? 2 : data.shavasana);
function restLabel(n = defaultRest()) {
  return n ? "Шавасана · " + n + " мин" : "Без Шавасаны";
}
function restChoice(n = defaultRest()) {
  return (
    "<label>Шавасана в конце практики" +
    select(
      "shavasana",
      Array.from({ length: 61 }, (_, i) => (i ? i + " мин" : "Без Шавасаны")),
      n
    ) +
    "</label>"
  );
}
function instruction(e, side, short) {
  const text = side
    ? "Теперь повторяем на другую сторону"
    : (short ? "Хорошо, начнем с разминки, а дальше видно будет. " : "") +
      e.name +
      ". " +
      (e.reps ? e.v + " повторений. " : "") +
      e.description;
  return text + ". Начали!";
}
const outro = "Завершаем.";
const speechKey = text => JSON.stringify([data.speaker, voiceRate(), text]);
const timings = new Map(data.timings || []);
function estimatedSpeech(list, short) {
  if (!native || !data.voice || !balance() || native.list() === "[]") return 0;
  const estimate = text =>
    timings.get(speechKey(text)) ||
    Math.max(800, (text.length * 75) / voiceRate());
  return Math.round(
    list.reduce(
      (ms, e, i) =>
        ms +
        estimate(instruction(e, false, short && !i)) +
        (e.both ? estimate(instruction(e, true, false)) : 0) +
        estimate(outro),
      0
    ) / 1000
  );
}
function planned(list, n = defaultRest(), short = false) {
  return total(list, n, gap()) + estimatedSpeech(list, short);
}
function summary(list, n = defaultRest(), short = false) {
  const speech = estimatedSpeech(list, short);
  return (
    "<strong>" +
    (speech ? "≈ " : "") +
    time(total(list, n, gap()) + speech) +
    "</strong><br><small>" +
    [
      "Движение · " + time(total(list, 0)),
      "Подсказки · " + time(speech),
      "Перерывы · " + time(Math.max(0, list.length - 1) * gap()),
      restLabel(n)
    ].join("<br>") +
    "</small>"
  );
}

const voiceRate = () => (data.rate || 85) / 100;
const balance = () => (data.balance === undefined ? 50 : data.balance);
let speechId = 0,
  onSpeechEnd,
  speechTimeout,
  previewTimer,
  previewing = false;
function speechDone(id) {
  if (id !== speechId) return;
  clearTimeout(speechTimeout);
  const next = onSpeechEnd;
  onSpeechEnd = null;
  if (next) next();
}
function speak(
  text = "",
  next = null,
  volume = data.voice ? balance() : 0,
  speaker = data.speaker,
  rate = voiceRate(),
  soft = data.soft !== false
) {
  clearTimeout(speechTimeout);
  const id = ++speechId;
  onSpeechEnd = next;
  if (native)
    native.voice(
      volume ? text : "",
      speaker,
      (volume / 100) * (soft ? 0.85 : 1),
      id,
      rate
    );
  if (!native || !volume || !text) return speechDone(id);
  // Some engines never report completion after a synthesis error.
  if (next)
    speechTimeout = setTimeout(
      () => speechDone(id),
      Math.max(9000, (text.length * 200) / rate + 4000)
    );
}
function stopPreview() {
  if (!previewing) return;
  previewing = false;
  clearTimeout(previewTimer);
  silence();
  speak();
}
function audition(text, speaker, level, track = 0) {
  stopPreview();
  previewing = true;
  if (track) music(false, track, level);
  const rate = $("#rate") ? +val("rate") / 100 : voiceRate();
  const soft = $("#soft") ? $("#soft").checked : data.soft !== false;
  if (text) speak(text, null, level, speaker, rate, soft);
  if (!native && text) toast("Озвучивание доступно в Android");
  else if (text && !level && !track) toast("Громкость голоса равна нулю");
  previewTimer = setTimeout(
    stopPreview,
    Math.max(7000, (text.length * 180) / rate)
  );
}
let audio,
  devicePlaying = false;
const DEVICE_TRACK = 4,
  FOLDER_TRACK = 5;
function deviceOptions(selected) {
  const track = $("#track");
  const file = native.musicName(),
    folder = native.folderName();
  track.options.length = 4;
  if (file) track.add(new Option(file, String(DEVICE_TRACK)));
  if (folder) track.add(new Option("Папка · " + folder, String(FOLDER_TRACK)));
  track.value = String(selected);
  if (track.selectedIndex < 0) track.value = "0";
}
function deviceMusicReady(folder = false) {
  const track = $("#track");
  if (!track || run) return;
  deviceOptions(folder ? FOLDER_TRACK : DEVICE_TRACK);
  if (!document.hidden) track.onchange();
  toast(
    (folder ? "Папка выбрана. " : "Файл скопирован. ") +
      "Нажмите «Сохранить звук»."
  );
}
function music(
  rest = false,
  track = data.track,
  level = balance(),
  resume = false
) {
  silence();
  if ((track === DEVICE_TRACK || track === FOLDER_TRACK) && !rest) {
    if (native && level < 100) {
      native.playMusic((100 - level) / 100, resume, track === FOLDER_TRACK);
      devicePlaying = true;
    }
    track = 0;
  }
  if (
    !window.AudioContext ||
    ((!track || level === 100) && (!run || rest || !data.metronome))
  )
    return;
  audio = new AudioContext();
  audio.resume();
  if (!track || level === 100) return;
  let master = audio.createGain();
  master.connect(audio.destination);
  master.gain.value = 0;
  master.gain.linearRampToValueAtTime(
    ((rest ? 0.034 : 0.066) * (100 - level)) / 100,
    audio.currentTime + 2
  );
  let notes = [
    [146.83, 220, 293.66],
    [196, 293.66, 392, 493.88],
    [164.81, 246.94, 329.63, 392],
    [174.61, 261.63, 349.23, 440]
  ][rest ? 0 : track];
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
function silence(remember = false) {
  if (devicePlaying) {
    native.stopMusic(remember);
    devicePlaying = false;
  }
  if (audio) {
    audio.close();
    audio = null;
  }
}
let run, interval;
function beat() {
  if (!audio || !data.metronome || run.rest) return;
  const t = audio.currentTime,
    wave = audio.createOscillator(),
    gain = audio.createGain();
  wave.frequency.value = 880;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.12, t + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  wave.connect(gain).connect(audio.destination);
  wave.start(t);
  wave.stop(t + 0.065);
}
const rest = {
  name: "Шавасана",
  description: "Отдыхайте в удобном положении.",
  v: 0,
  id: "rest",
  f: []
};
function start(
  name,
  list,
  short = false,
  id = null,
  f = -1,
  micro = false,
  restMinutes = defaultRest()
) {
  run = {
    name,
    restMinutes: micro ? 0 : restMinutes,
    plannedSeconds: planned(list, micro ? 0 : restMinutes, short),
    breakMs: 0,
    speechMs: 0,
    list: list.slice(),
    short,
    id,
    f,
    micro,
    i: 0,
    side: 0
  };
  if (native) native.awake(true, id || "", !invitedSlot);
  invitedSlot = 0;
  music();
  step();
}
function between() {
  if (!gap() || run.i >= run.list.length) return step();
  speak();
  run.phase = "gap";
  run.left = gap() * 1000;
  display();
  continuePhase();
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
            ? primary("Да · ещё " + time(planned(more, 0) + gap()), () => {
                r.plannedSeconds += planned(more, 0) + gap();
                r.list.push(...more);
                music();
                between();
              })
            : "Основной блок недоступен") +
          btn(r.restMinutes ? "Нет, к Шавасане" : "Нет, завершить", step),
        stop
      );
      return;
    }
    if (!r.restMinutes || r.rest) return finish();
    speak();
    r.list.push({ ...rest, v: r.restMinutes * 60 });
    music(true);
  }
  if (r.i >= r.list.length) return finish();
  let e = r.list[r.i];
  r.rest = e.id === rest.id;
  r.paused = false;
  r.left = e.v * (e.reps ? 4000 : 1000);
  r.warned = false;
  if (!r.side) r.hintPlayed = false;
  r.hintSpeaking = false;
  r.prompt = r.rest ? "" : instruction(e, r.side, r.short && !r.i);
  r.phase = r.rest ? "timer" : "intro";
  display();
  continuePhase();
}
// Count only speech that delays the timer, never the warning over movement.
function recordSpeech(r, text) {
  if (r.speakingSince === undefined) return;
  const ms = performance.now() - r.speakingSince;
  delete r.speakingSince;
  r.speechMs += ms;
  if (text && ms >= 200) {
    const key = speechKey(text);
    timings.delete(key);
    timings.set(key, Math.round(ms));
    if (timings.size > 300) timings.delete(timings.keys().next().value);
  }
}
function timedSpeech(r, text, next) {
  if (native && data.voice && balance()) r.speakingSince = performance.now();
  speak(text, () => {
    recordSpeech(r, text);
    next();
  });
}
function continuePhase() {
  const r = run;
  if (r.phase === "intro") {
    timedSpeech(r, r.prompt, () => {
      r.phase = "timer";
      $("#cue").textContent = "";
      continuePhase();
    });
  } else if (r.phase === "end") {
    timedSpeech(r, outro, () => {
      r.side = 0;
      r.i++;
      between();
    });
  } else {
    r.end = performance.now() + r.left;
    r.seconds = Math.ceil(r.left / 1000);
    interval = setInterval(tick, 50);
  }
}
function display() {
  if (run.phase === "gap") {
    page(
      -1,
      "",
      () =>
        '<div class="work center"><h1>Перерыв</h1><div class="clock">' +
        fmt(Math.ceil(run.left / 1000)) +
        "</div><p>Далее · " +
        esc(run.list[run.i].name) +
        '</p></div><div class="controls">' +
        primary(run.paused ? "Продолжить" : "Пауза", pause) +
        btn("Завершить досрочно", stop, "warn") +
        "</div>",
      stop
    );
    return;
  }
  let r = run,
    e = r.list[r.i];
  page(
    -1,
    "",
    () =>
      '<div class="work center" aria-live="polite">' +
      '<div id="cue">' +
      (r.phase === "intro" ? "Слушаем инструкцию" : "") +
      "</div>" +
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
  let seconds = Math.ceil(r.left / 1000);
  if (seconds !== r.seconds) {
    r.seconds = seconds;
    $(".clock").textContent = fmt(seconds);
    if (seconds && r.phase !== "gap") beat();
  }
  let e = r.list[r.i];
  if (!r.left) {
    clearInterval(interval);
    if (r.phase === "gap") {
      r.breakMs += gap() * 1000;
      return step();
    }
    if (r.rest) return finish();
    if (e.both && !r.side) {
      r.side = 1;
      return step();
    }
    r.phase = "end";
    continuePhase();
  } else if (r.phase === "timer" && !r.rest) {
    const sideSeconds = duration(e) / (e.both ? 2 : 1);
    const elapsed = (r.side + 1) * sideSeconds * 1000 - r.left;
    if (e.hint && !r.hintPlayed && elapsed >= 5000) {
      r.hintPlayed = true;
      r.hintSpeaking = true;
      speak(e.hint, () => {
        r.hintSpeaking = false;
      });
    }
    if (
      (!e.both || r.side) &&
      !r.warned &&
      r.left <= 10000 &&
      sideSeconds > 10
    ) {
      r.warned = true;
      if (!r.hintSpeaking && !(e.hint && !r.hintPlayed))
        speak("Заканчиваем, готовимся к следующему");
    }
  }
}
function pause() {
  let r = run;
  if (r.paused) {
    r.paused = false;
    music(r.rest, data.track, balance(), true);
    display();
    return continuePhase();
  } else {
    clearInterval(interval);
    if (r.phase === "timer" || r.phase === "gap")
      r.left = Math.max(0, r.end - performance.now());
    recordSpeech(r);
    r.hintSpeaking = false;
    silence(true);
    speak();
  }
  r.paused = !r.paused;
  display();
}
function suspendWorkout() {
  stopBreath();
  stopPreview();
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
  if (native) native.awake(false, "", false);
  run = null;
}
function workoutProgress(r) {
  const list = r.list.slice(0, r.i).map(e => ({
    id: e.id,
    name: e.name,
    f: e.f,
    seconds: duration(e)
  }));
  let breakMs = r.breakMs;
  let elapsedMs = r.speechMs + total(r.list.slice(0, r.i), 0) * 1000;
  const current = r.list[r.i];
  if (r.phase === "gap") {
    breakMs += gap() * 1000 - r.left;
  } else if (current) {
    const sideMs = (duration(current) * 1000) / (current.both ? 2 : 1);
    const activeMs =
      r.side * sideMs + (r.phase === "intro" ? 0 : sideMs - r.left);
    elapsedMs += activeMs;
    if (activeMs > 0)
      list.push({
        id: current.id,
        name: current.name,
        f: current.f,
        seconds: Math.round(activeMs / 1000)
      });
  }
  return { list, breakMs, elapsedMs: elapsedMs + breakMs };
}
function stop() {
  suspendWorkout();
  const progress = workoutProgress(run);
  const credit = progress.elapsedMs > run.plannedSeconds * 500;
  if (
    !confirm(
      credit
        ? "Завершить занятие? Пройдено больше половины. Практика будет засчитана."
        : "Прервать занятие без записи в статистику?"
    )
  )
    return;
  if (credit) return finish(true, progress);
  cleanup();
  home();
}
function finish(early = false, progress = workoutProgress(run)) {
  let r = run;
  cleanup();
  data.timings = Array.from(timings);
  sessions.push({
    id: uid(),
    day: day(),
    name: r.name,
    practice_id: r.id,
    early,
    seconds: Math.round(progress.elapsedMs / 1000),
    speechSeconds: Math.round(r.speechMs / 1000),
    breakSeconds: Math.round(progress.breakMs / 1000),
    list: progress.list
  });
  unlock();
  save();
  speak(
    early
      ? "Ничего, в следующий раз ты сделаешь больше. Но я добрый и засчитаю твоё стремление."
      : "Спасибо тебе за эту практику. Ты молодец, что заботишься о себе. Благодарим Вселенную за поддержку. Посылаем лучи счастья и здоровья всем близким."
  );
  page(
    -1,
    early ? "Практика засчитана!" : "Спасибо за практику!",
    () =>
      '<div class="orb"></div><p class="center">Занятие завершено · ' +
      time(sessions[sessions.length - 1].seconds) +
      "</p>" +
      primary("Завершить", () => stats(day())),
    () => stats(day())
  );
}
const defaultGreeting = "Привет! Пора делать практику. Готова?";
function invite(slot = 0) {
  if (run) return;
  invitedSlot = slot;
  const reminder = data.reminders[slot - 1];
  const plan =
    slot > 2
      ? plans.find(p => p.reminderSlot === slot && p.reminderTime)
      : reminder && plans.find(p => p.id === reminder.plan);
  stopPreview();
  const greeting = data.greeting || defaultGreeting;
  speak(
    slot > 2 && plan
      ? "Время практики «" + plan.name + "». " + greeting
      : greeting
  );
  page(
    -1,
    esc(greeting),
    () =>
      (plan
        ? card(title(esc(plan.name)) + summary(plan.list, plan.shavasana))
        : "") +
      primary(
        "Да, начинаем",
        plan
          ? () =>
              start(
                plan.name,
                plan.list,
                false,
                plan.id,
                -1,
                false,
                plan.shavasana
              )
          : library
      ) +
      (plan ? btn("Выбрать другую практику", library) : "") +
      btn("Нет, не сейчас", () => {
        let pool = exercises.filter(e => e.f.includes(0) && !e.blocked);
        if (!pool.length) {
          home();
          return toast("Для шеи нет доступных упражнений");
        }
        let e = pool[Math.floor(Math.random() * pool.length)],
          q =
            "Ну ладно, тогда хотя бы головой поверти! Показать одно упражнение на " +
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
                (h.early ? " · Досрочно" : "") +
                " · " +
                time(h.seconds) +
                "</summary>" +
                (h.speechSeconds
                  ? "Подсказки · " + time(h.speechSeconds) + "<br>"
                  : "") +
                (h.breakSeconds
                  ? "Перерывы · " + time(h.breakSeconds) + "<br>"
                  : "") +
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
function reminderCard(r, index) {
  const slot = index + 1;
  const mode = !r.days
    ? 0
    : r.days === "1234567"
    ? 1
    : r.days === "alt"
    ? 2
    : 3;
  const planIndex = plans.findIndex(p => p.id === r.plan) + 1;
  return card(
    title("Напоминание " + slot) +
      "<label>Практика" +
      select(
        "plan" + slot,
        ["Выбрать при открытии", ...plans.map(p => p.name)],
        planIndex
      ) +
      "</label>" +
      field("time" + slot, "Время", r.time, "time") +
      "<label>Повтор" +
      select(
        "mode" + slot,
        ["Выключено", "Каждый день", "Через день с сегодня", "По дням недели"],
        mode
      ) +
      "</label>" +
      '<div id="days' +
      slot +
      '">' +
      weekdays
        .map((s, i) => check("d" + slot + i, s, r.days.includes(String(i + 1))))
        .join("") +
      "</div>" +
      primary("Сохранить напоминание " + slot, () => {
        const selected = +val("mode" + slot);
        const days = [
          "",
          "1234567",
          "alt",
          weekdays
            .map((_, i) => ($("#d" + slot + i).checked ? i + 1 : ""))
            .join("")
        ][selected];
        const time = val("time" + slot);
        if (!time || (selected && !days)) return toast("Выберите время и дни");
        const plan = plans[+val("plan" + slot) - 1];
        Object.assign(r, { time, days, plan: plan ? plan.id : "" });
        save();
        if (native) native.alarm(slot, time, days, r.plan, "", day());
        toast("Напоминание " + slot + (days ? " сохранено" : " выключено"));
      })
  );
}
function refreshReminderStatus() {
  if (!native || !$("#reminderStatus")) return;
  $("#reminderStatus").textContent = native.reminderStatus();
  const exact = native.exactAlarms();
  $("#alarmAccuracy").textContent = exact
    ? "Точные напоминания разрешены."
    : "Без разрешения на точные напоминания Android может задержать сигнал.";
  $(".exactAccess").style.display = exact ? "none" : "";
}
function settings() {
  const tracks = ["Выключена", "Рассвет", "Роща", "Тихая вода"];

  let voices = native ? JSON.parse(native.list()) : [];
  const chosenVoice = () =>
    $("#speaker") ? voices[+val("speaker")] : data.speaker;
  const sample = "Приготовьтесь к упражнению. Начали!";
  const tryVoice = () => audition(sample, chosenVoice(), +val("balance"));
  const tryMusic = () =>
    audition("", chosenVoice(), +val("balance"), +val("track"));
  const tryTogether = () =>
    audition(
      $("#voice").checked ? sample : "",
      chosenVoice(),
      +val("balance"),
      +val("track")
    );
  page(
    3,
    "Настройки",
    () =>
      (native ? btn("Перенос профиля и практик", transferMenu) : "") +
      card(
        title("Настройки практики") +
          restChoice() +
          "<small>По умолчанию. В конструкторе и автоподборе можно выбрать другое время.</small>" +
          title("Отдых между упражнениями") +
          field("gap", "Секунды от 0 до 600", gap(), "number") +
          "<small>0 — без перерыва. Между сторонами и перед Шавасаной перерыва нет.</small>" +
          primary("Сохранить настройки практики", () => {
            const value = +val("gap");
            if (
              !val("gap") ||
              !Number.isInteger(value) ||
              value < 0 ||
              value > 600
            )
              return toast("Введите целое число от 0 до 600");
            data.shavasana = +val("shavasana");
            autoRest = undefined;
            data.gap = value;
            save();
            toast("Настройки практики сохранены");
          })
      ) +
      breathSettings() +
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
          '<label>Темп речи · <output id="rateLabel">' +
          Math.round(voiceRate() * 100) +
          '%</output><input id="rate" type="range" min="60" max="110" step="5" style="padding:0;accent-color:#146457" value="' +
          Math.round(voiceRate() * 100) +
          '"></label>' +
          check("soft", "Приглушить голос на 15%", data.soft !== false) +
          btn("Послушать голос", tryVoice) +
          title("Музыка") +
          select("track", tracks, data.track) +
          (native
            ? btn("Выбрать папку с музыкой", () => {
                stopPreview();
                native.chooseFolder();
              }) +
              "<small>Треки из папки играют в случайном порядке без копирования. Подпапки пропускаются.</small>" +
              btn("Выбрать один аудиофайл", () => {
                stopPreview();
                native.chooseMusic();
              }) +
              "<small>Одиночный файл копируется в приложение. Для Шавасаны используется тихая встроенная музыка.</small>"
            : "") +
          btn("Послушать музыку", tryMusic) +
          '<label>Баланс звука<div id="levels" class="row"></div><input style="padding:0;accent-color:#146457" id="balance" type="range" min="0" max="100" value="' +
          balance() +
          '"></label>' +
          row(btn("Проба вместе", tryTogether), btn("Стоп", stopPreview)) +
          check("metronome", "Метроном · один удар в секунду", data.metronome) +
          primary("Сохранить звук", () => {
            stopPreview();
            data.rate = +val("rate");
            data.soft = $("#soft").checked;
            data.balance = +val("balance");
            data.metronome = $("#metronome").checked;
            data.voice = $("#voice").checked;
            data.track = +val("track");
            if ($("#speaker")) data.speaker = voices[+val("speaker")];
            save();
            speak("Настройки сохранены");
            toast("Звук сохранён");
          })
      ) +
      title("Расписание практик") +
      "<small>Настройте одно или два занятия в день. Каждое уведомление повторяется через 10 и 20 минут, пока вы его не откроете или не смахнёте. Android может задержать доставку.</small>" +
      (native
        ? card(
            '<p id="reminderStatus"></p>' +
              btn("Пробное уведомление", () => native.testReminder()) +
              btn("Звук и вибрация в Android", () => native.openNotifications()) +
              '<p id="alarmAccuracy"></p>' +
              btn("Разрешить точные напоминания", () => native.openExact(), "exactAccess")
          )
        : "") +
      data.reminders.map(reminderCard).join("") +
      card(
        title("Приветствие при открытии напоминания") +
          '<label>Текст приветствия<textarea id="greeting" rows="4" maxlength="240">' +
          esc(data.greeting || defaultGreeting) +
          "</textarea></label>" +
          row(
            btn("Прослушать", () =>
              audition(
                val("greeting") || defaultGreeting,
                chosenVoice(),
                +val("balance")
              )
            ),
            btn("Остановить", stopPreview)
          ) +
          btn("Вернуть стандартный текст", () => {
            stopPreview();
            $("#greeting").value = defaultGreeting;
          }) +
          primary("Сохранить приветствие", () => {
            stopPreview();
            data.greeting = val("greeting") || defaultGreeting;
            save();
            $("#greeting").value = data.greeting;
            toast("Приветствие сохранено");
          }) +
          btn("Проверить приветствие", () => {
            if (
              (val("greeting") || defaultGreeting) !==
              (data.greeting || defaultGreeting)
            )
              return toast("Сначала сохраните приветствие");
            invite();
          })
      ) +
      (native
        ? card(
            title("Обновления") +
              check("automatic", "Проверять обновления", native.automatic()) +
              btn("Проверить обновления", () => native.checkUpdates())
          )
        : "")
  );
  for (const key of Object.keys(defaultBreath))
    $("#" + key).oninput = showBreathTime;
  showBreathTime();
  refreshReminderStatus();
  function showLevels() {
    let n = +val("balance");
    $("#levels").innerHTML =
      "<small>Музыка " +
      (100 - n) +
      "%</small><small style='text-align:right'>Голос " +
      n +
      "%</small>";
    $("#balance").setAttribute("aria-valuetext", $("#levels").innerText);
  }
  showLevels();
  $("#rate").oninput = () => ($("#rateLabel").textContent = val("rate") + "%");
  $("#balance").oninput = showLevels;
  // A range can jump on touch-down before Android recognises a vertical pan.
  for (const slider of [$("#rate"), $("#balance")]) {
    let previous;
    slider.onpointerdown = () => {
      previous = slider.value;
    };
    slider.onpointercancel = () => {
      if (previous === undefined) return;
      slider.value = previous;
      slider.oninput();
    };
  }
  if (native) deviceOptions(data.track);
  $("#track").onchange = tryMusic;
  if (native)
    $("#automatic").onchange = e => native.setAutomatic(e.target.checked);
  for (const slot of [1, 2]) {
    const mode = $("#mode" + slot);
    mode.onchange = () => ($("#days" + slot).hidden = mode.value !== "3");
    mode.onchange();
  }
}
const initialSlot = native && native.greet();
if (initialSlot) invite(initialSlot);
else home();

function exchange(draft) {
  const ret = () => catalog(draft);
  const mine = exercises.filter(e => e.is_custom);
  function send(share) {
    const list = $("#mine").checked ? mine : exercises;
    if (!list.length) return toast("Нет своих упражнений");
    if (list.length > 5000) return toast("Можно передать до 5000 упражнений");
    native.exportLibrary(
      JSON.stringify(list.map(portable)),
      share,
      "exercises"
    );
  }
  page(
    1,
    "Поделиться библиотекой",
    () =>
      card(
        "Вся библиотека · " +
          exercises.length +
          check("mine", "Только мои · " + mine.length, false) +
          "<p>Файл содержит названия, описания и параметры упражнений. Практики, история, исключения и настройки остаются на устройстве.</p>" +
          primary("Поделиться", () => send(true)) +
          btn("Сохранить файл", () => send(false))
      ) + btn("Назад", ret),
    ret
  );
}
function libraryFileReady() {
  const json = native.takeLibrary();
  if (json !== null && $("#transferFile")) {
    receiveTransfer(json, $("#transferFile").dataset.kind);
    return;
  }
  if (!$("#json") || json === null) return;
  $("#json").closest("details").open = false;
  $("#json").value = json.trim();
  $("#json").dispatchEvent(new Event("input"));
}
function bulk(draft) {
  let ret = () => catalog(draft);
  page(
    1,
    "Упражнения из файла",
    () =>
      (native
        ? "<p>Выберите файл с упражнениями, которым с вами поделились или который вы сохранили раньше. Ваши упражнения останутся в библиотеке.</p>" +
          primary("Выбрать файл", () => native.openLibrary())
        : "") +
      '<details' + (native ? "" : " open") + '><summary>Вставить данные вручную</summary>' +
      '<label>Скопируйте сюда содержимое файла с упражнениями<textarea rows="7" id="json" maxlength="8388608"></textarea></label></details>' +
      '<div id="summary" role="status"></div><div id="addExercises" style="display:none">' +
      primary("Добавить в библиотеку", () => {
        let rows;
        try {
          rows = additions(exercises, parseExercises(val("json")));
        } catch (e) {
          return toast(
            e instanceof SyntaxError ? "Не удалось прочитать упражнения. Выберите другой файл." : e.message
          );
        }
        if (!rows.length) return toast("Все упражнения уже есть в библиотеке");
        exercises.unshift(...rows);
        save();
        ret();
        toast("Добавлено упражнений: " + rows.length);
      }) +
      "</div>" +
      btn("Отмена", ret),
    ret
  );
  $("#json").oninput = () => {
    const summary = $("#summary");
    $("#addExercises").style.display = "none";
    summary.textContent = "";
    if (!val("json")) return;
    try {
      const rows = parseExercises(val("json"));
      const added = additions(exercises, rows);
      if (!added.length) {
        summary.textContent = "Все упражнения из файла уже есть в библиотеке.";
        return;
      }
      summary.textContent = "Будет добавлено упражнений: " + added.length +
        ". Повторов пропущено: " + (rows.length - added.length) + ".";
      const preview = document.createElement("p");
      preview.textContent = added.slice(0, 5).map(e => e.name).join(", ") +
        (added.length > 5 ? "…" : "");
      summary.append(preview);
      $("#addExercises").style.display = "";
    } catch (e) {
      summary.textContent = e instanceof SyntaxError
        ? "Не удалось прочитать упражнения. Выберите другой файл."
        : e.message;
    }
  };
}

function practiceExport(p) {
  function send(share) {
    const file = practiceFile(p, exercises, defaultRest());
    native.exportLibrary(JSON.stringify(file), share, "practice");
  }
  page(
    1,
    "Поделиться практикой",
    () =>
      card(
        title(esc(p.name)) +
          "<p>В файле будут упражнения с описаниями и подсказками, их порядок, длительность, повторения и Шавасана. Получатель использует свои интервалы отдыха.</p>" +
          "<p>Личные настройки, напоминания и история останутся на устройстве.</p>" +
          primary("Поделиться", () => send(true)) +
          btn("Сохранить файл", () => send(false))
      ) + btn("Назад", library),
    library
  );
}

function exportProfile(share) {
  if (
    share &&
    !confirm(
      "Файл содержит историю занятий, цели, приветствие и расписание. Передать личный профиль?"
    )
  )
    return;
  const file = profileFile(data);
  file.profile.reminders = data.reminders.map((r, i) => ({
    ...r,
    start: native.alarmStart(i + 1)
  }));
  native.exportLibrary(JSON.stringify(file), share, "profile");
}
function transferMenu() {
  page(
    3,
    "Перенос профиля и практик",
    () =>
      card(
        title("Мой профиль") +
          "<p>Сохраните файл на этом устройстве, перенесите его на другой телефон и выберите «Восстановить профиль».</p>" +
          "<p>Копия содержит упражнения, практики, историю, достижения, цели, расписания и настройки занятий. Файл не зашифрован. Храните его в надёжном месте.</p>" +
          "<small>До 8 МБ. Музыку с устройства и системный голос при необходимости выберите заново.</small>" +
          primary("Сохранить копию профиля", () => exportProfile(false)) +
          btn("Передать профиль", () => exportProfile(true)) +
          btn("Восстановить профиль", () => openTransfer("profile"))
      ) +
      card(
        title("Отдельная практика") +
          "<p>Чтобы отправить только занятие, откройте «Практики» и нажмите «Поделиться практикой».</p>" +
          btn("Выбрать практику", library) +
          btn("Практика из файла", () => openTransfer("practice"))
      ) +
      btn("Назад", settings),
    settings
  );
}

function openTransfer(kind) {
  const profile = kind === "profile",
    back = profile ? transferMenu : library;
  page(
    profile ? 3 : 1,
    profile ? "Восстановить профиль" : "Практика из файла",
    () =>
      '<div id="transferFile" data-kind="' +
      kind +
      '">' +
      (profile
        ? "Выберите копию профиля Shavasana. Перед заменой данных вы увидите её содержимое."
        : "Выберите файл практики Shavasana. Текущие занятия сохранятся.") +
      "</div>" +
      primary("Выбрать файл", () => native.openLibrary()) +
      btn("Назад", back),
    back
  );
  native.openLibrary();
}

function receiveTransfer(json, kind) {
  try {
    const file = JSON.parse(json.trim());
    if (kind === "practice") {
      const { plan, added } = readPractice(file, exercises);
      const duplicate = plans.some(
        p =>
          JSON.stringify(practiceFile(p, exercises, defaultRest())) ===
          JSON.stringify(
            practiceFile(plan, exercises.concat(added), defaultRest())
          )
      );
      page(
        1,
        "Практика из файла",
        () =>
          card(
            title(esc(plan.name)) +
              summary(plan.list, plan.shavasana) +
              "<p>Новых упражнений · " +
              added.length +
              "</p>" +
              plan.list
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
              (duplicate
                ? "<p>Такая практика уже сохранена.</p>"
                : primary("Добавить практику", () => {
                    try {
                      save({
                        ...data,
                        plans: [...plans, plan],
                        exercises: [...added, ...exercises]
                      });
                    } catch (e) {
                      return toast("Не удалось сохранить практику");
                    }
                    exercises.unshift(...added);
                    plans.push(plan);
                    library();
                    toast("Практика добавлена");
                  }))
          ) + btn("Назад", library),
        library
      );
      return;
    }
    const p = readProfile(file);
    const counts = x =>
      "Практик · " +
      x.plans.length +
      "<br>Упражнений · " +
      x.exercises.length +
      "<br>Занятий · " +
      x.history.length +
      "<br>Целей · " +
      x.goals.length;
    page(
      3,
      "Восстановить профиль",
      () =>
        card(title("На устройстве") + counts(data)) +
        card(
          title("В файле") +
            counts(p) +
            "<p>Данные на устройстве и расписание будут заменены. Восстанавливайте только собственную копию.</p>" +
            btn("Сохранить текущий профиль", () => exportProfile(false)) +
            btn(
              "Заменить профиль",
              () => {
                if (!confirm("Заменить все текущие данные профилем из файла?"))
                  return;
                restoreProfile(p);
              },
              "warn"
            )
        ) +
        btn("Отмена", transferMenu),
      transferMenu
    );
  } catch (error) {
    toast(
      "Не удалось прочитать " +
        (kind === "profile" ? "профиль" : "практику") +
        ". Проверьте тип файла и его содержимое."
    );
  }
}
function restoreProfile(p) {
  const previousPlans = plans;
  try {
    save(p);
  } catch (error) {
    return toast("Ошибка записи. Текущий профиль сохранён.");
  }
  data = p;
  ({ exercises, plans, history: sessions, goals, types } = data);
  timings.clear();
  kind = 0;
  autoRest = undefined;
  for (const plan of previousPlans)
    if (plan.reminderTime) syncPracticeReminder(plan, false);
  data.reminders.forEach((r, i) =>
    native.alarm(
      i + 1,
      r.time,
      r.days,
      r.plan || "",
      "",
      r.start === undefined ? day() : r.start
    )
  );
  for (const plan of plans)
    if (plan.reminderTime) syncPracticeReminder(plan, true);
  home();
  toast("Профиль восстановлен");
}
