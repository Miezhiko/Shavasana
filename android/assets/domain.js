const defaultSpeaker = "ru-ru-x-ruf-local";
const blocks = ["Разминка", "Основное", "Заминка"],
  focuses = [
    "Шея",
    "Руки",
    "Плечи",
    "Спина",
    "Ноги",
    "Растяжка",
    "Пресс",
    "Дыхание"
  ];
const uid = () =>
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
    let n = crypto.getRandomValues(new Uint8Array(1))[0] % 16;
    return (c === "x" ? n : (n & 3) | 8).toString(16);
  });
function initial() {
  let exercises = [
    [
      "Повороты головы",
      "Сидя, плавно поверните голову влево и вернитесь в центр. Без усилия.",
      "0",
      30,
      true
    ],
    [
      "Круги плечами",
      "Опустите руки и медленно опишите плечами маленькие круги назад.",
      "23",
      40
    ],
    [
      "Разогрев кистей",
      "Раскройте ладони, затем мягко соберите пальцы в кулак.",
      "1",
      10,
      false,
      true
    ],
    ["Перекаты стоп", "Сидя, попеременно поднимайте пятки и носки.", "4", 60],
    [
      "Спокойный вдох",
      "Сядьте удобно. Наблюдайте, как на вдохе расширяются рёбра.",
      "7",
      60
    ],
    [
      "Шаги сидя",
      "Слегка поднимайте колени по очереди. Держите спину ровно.",
      "46",
      40
    ],
    [
      "Сгибание рук",
      "Поднесите кисти к плечам и плавно опустите.",
      "12",
      10,
      false,
      true
    ],
    [
      "Движение лопаток",
      "Сидя, мягко сближайте лопатки и отпускайте.",
      "32",
      60
    ],
    [
      "Подъём колена",
      "Сидя, приподнимите левое колено и плавно опустите. Повторяйте без рывков.",
      "46",
      30,
      true
    ],
    [
      "Разгибание ноги",
      "Сидя, медленно выпрямляйте левую ногу и возвращайте стопу на пол.",
      "4",
      10,
      true,
      true
    ],
    [
      "Повороты корпуса",
      "Скрестите руки на груди. Слегка поверните корпус влево и вернитесь. Таз неподвижен.",
      "36",
      30,
      true
    ],
    [
      "Руки вперёд",
      "Поднимайте руки перед собой до комфортной высоты и опускайте.",
      "12",
      10,
      false,
      true
    ],
    [
      "Потягивание вверх",
      "Плавно тянитесь левой рукой вверх и возвращайтесь в исходное положение.",
      "135",
      30,
      true
    ],
    [
      "Высокая посадка",
      "Потянитесь макушкой вверх, расслабьте плечи. Сохраняйте ровное дыхание.",
      "307",
      60
    ],
    [
      "Подъём пяток",
      "Сидя, приподнимайте обе пятки и медленно опускайте.",
      "4",
      10,
      false,
      true
    ],
    [
      "Раскрытие груди",
      "Чуть отведите руки назад, приподнимите грудь и отпустите напряжение.",
      "235",
      60
    ],
    [
      "Отдых для рук",
      "Положите кисти на бёдра, расслабьте каждый палец.",
      "1",
      40
    ],
    [
      "Мягкий выдох",
      "Дышите свободно. С каждым выдохом отпускайте напряжение.",
      "7",
      60
    ],
    [
      "Вытяжение спины",
      "Сидя, мягко потянитесь руками вперёд и вернитесь.",
      "35",
      40
    ],
    [
      "Движение стопы",
      "Вытяните левую ногу, плавно направляйте носок от себя и к себе.",
      "45",
      30,
      true
    ],
    [
      "Плечи вниз",
      "На вдохе немного поднимите плечи, на выдохе отпустите.",
      "27",
      60
    ],
    [
      "Отдых для шеи",
      "Смотрите прямо. Расслабьте челюсть и отпустите плечи.",
      "02",
      40
    ],
    [
      "Ладони вверх",
      "Положите руки на колени. Плавно поворачивайте ладони вверх и вниз.",
      "1",
      60
    ],
    [
      "Пауза сидя",
      "Обопритесь спиной о спинку стула. Почувствуйте опору под стопами.",
      "37",
      60
    ]
  ].map(([name, description, f, v, both, reps], i) => ({
    id: uid(),
    name,
    description,
    f: [...f].map(Number),
    v,
    both: !!both,
    reps: !!reps,
    b: i >> 3,
    is_custom: false,
    blocked: false
  }));
  return {
    exercises,
    plans: [],
    history: [],
    goals: [],
    awards: {},
    types: [["Утренняя зарядка", -1], ["Спина после работы", 3]],
    voice: true,
    track: 0,
    speaker: defaultSpeaker,
    days: "",
    time: "08:00"
  };
}
const duration = e => e.v * (e.reps ? 4 : 1) * (e.both ? 2 : 1);
const total = (list, restMinutes = 2, gapSeconds = 0) =>
  restMinutes * 60 +
  Math.max(0, list.length - 1) * gapSeconds +
  list.reduce((n, e) => n + duration(e), 0);
function pick(pool, b, seconds, focus) {
  const eligible = pool.filter(e => e.b === b && !e.blocked);
  const result = eligible.filter(e => e.required);
  seconds -= total(result, 0);
  if (seconds <= 0) return result;
  const all = eligible.filter(e => !e.required && duration(e) <= seconds);
  let reach = [true];
  for (let t = 1; t <= seconds; t++)
    reach[t] = all.some(e => reach[t - duration(e)]);
  while (seconds && !reach[seconds]) seconds--;
  const used = new Set();
  while (seconds) {
    let options = all.filter(e => reach[seconds - duration(e)]);
    let fresh = options.filter(e => !used.has(e));
    if (!fresh.length) {
      used.clear();
      fresh = options;
    }
    let preferred = fresh.filter(e => e.f.includes(focus));
    if (preferred.length) fresh = preferred;
    let e = fresh[Math.floor(Math.random() * fresh.length)];
    result.push(e);
    used.add(e);
    seconds -= duration(e);
  }
  return result;
}
function generateBlocks(pool, minutes, focus) {
  const full = minutes > 10;
  const required = pool.filter(e => e.required && !e.blocked);
  const reserved = blocks.map((_, b) =>
    total(required.filter(e => e.b === b), 0)
  );
  const budget = minutes * 60;
  // Keep mandatory exercises in their own block, borrowing time from other blocks.
  const spare = Math.max(0, budget - total(required, 0));
  const deficits = reserved.map(n => Math.max(0, budget / 3 - n));
  let remaining = spare,
    weight = deficits.reduce((a, b) => a + b, 0);
  return blocks.map((_, b) => {
    let extra = 0;
    if (full && weight) {
      extra = Math.round((remaining * deficits[b]) / weight);
      remaining -= extra;
      weight -= deficits[b];
    } else if (!full && b === 0) extra = spare;
    return pick(pool, b, reserved[b] + extra, focus);
  });
}
const day = (d = new Date()) =>
  Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
const dateAt = n => new Date(n * 86400000);
function streak(history, today = day()) {
  let days = new Set(history.map(h => h.day)),
    n = 0;
  if (!days.has(today)) today--;
  while (days.has(today--)) n++;
  return n;
}
function progress(g, h, today = day()) {
  let counts = Array(g.weeks).fill(0);
  for (let s of h) {
    let i = Math.floor((s.day - g.start) / 7);
    if (i >= 0 && i < counts.length) counts[i]++;
  }
  let week = Math.max(0, Math.floor((today - g.start) / 7));
  return {
    counts,
    week,
    done: counts.every(n => n >= g.target),
    failed: counts.slice(0, week).some(n => n < g.target)
  };
}

const blockCodes = ["warmup", "main", "cooldown"];
const focusCodes = [
  "neck",
  "arms",
  "shoulders",
  "back",
  "legs",
  "stretch",
  "abs",
  "breathing"
];
function portable(e) {
  return {
    name: e.name,
    description: e.description,
    hint: e.hint || "",
    block_type: blockCodes[e.b],
    focus: e.f.map(i => focusCodes[i]).sort(),
    metric_type: e.reps ? "reps" : "time",
    metric_value: e.v,
    sides: e.both ? "both_sides" : "one_side"
  };
}
function additions(existing, rows) {
  const key = e => JSON.stringify(portable(e));
  const seen = new Set(existing.map(key));
  return rows.filter(e => {
    const id = key(e);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
function parseExercises(json) {
  let rows = JSON.parse(json);
  if (!Array.isArray(rows) || !rows.length || rows.length > 5000)
    throw Error("Выберите файл библиотеки, в котором от 1 до 5000 упражнений.");
  return rows.map((x, i) => {
    let error = () => {
      throw Error("Проверьте данные упражнения № " + (i + 1));
    };
    if (!x || !Array.isArray(x.focus) || !x.focus.length) error();
    let { name, description = "", hint = "", metric_value: v } = x,
      b = blockCodes.indexOf(x.block_type);
    let f = [...new Set(x.focus.map(a => focusCodes.indexOf(a)))];
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 90 ||
      typeof description !== "string" ||
      description.length > 600 ||
      typeof hint !== "string" ||
      hint.length > 600 ||
      b < 0 ||
      f.includes(-1) ||
      !Number.isInteger(v) ||
      v < 1 ||
      v > 3600 ||
      !["time", "reps"].includes(x.metric_type) ||
      !["one_side", "both_sides"].includes(x.sides)
    )
      error();
    return {
      id: uid(),
      name: name.trim(),
      description: description.trim(),
      hint: hint.trim(),
      v,
      b,
      f,
      reps: x.metric_type === "reps",
      both: x.sides === "both_sides",
      blocked: false,
      imported: true,
      is_custom: false
    };
  });
}

// Approximate elongation from the main lunar and solar orbital terms, days from J2000.
function moonPhase(now = Date.now()) {
  const days = (now - Date.UTC(2000, 0, 1, 12)) / 86400000;
  const rad = Math.PI / 180;
  const sin = angle => Math.sin(angle * rad);
  const d = 297.8502 + 12.19074912 * days;
  const m = 357.5291 + 0.98560028 * days;
  const l = 134.9634 + 13.06499295 * days;
  const angle =
    d +
    6.289 * sin(l) -
    2.1 * sin(m) +
    1.274 * sin(2 * d - l) +
    0.658 * sin(2 * d) +
    0.214 * sin(2 * l) +
    0.11 * sin(d);
  const phase = ((angle % 360) + 360) % 360;
  const distance = Math.abs(phase - 180);
  const name =
    distance > 174
      ? "Новолуние"
      : distance < 6
      ? "Полнолуние"
      : Math.abs(phase - 90) < 6
      ? "Первая четверть"
      : Math.abs(phase - 270) < 6
      ? "Последняя четверть"
      : phase < 180
      ? "Растущая Луна"
      : "Убывающая Луна";
  return {
    name,
    waxing: phase < 180,
    fraction: (1 - Math.cos(phase * rad)) / 2
  };
}

const defaultBreath = { inhale: 4, hold: 2, exhale: 6, cycles: 5 };
function validBreath(b) {
  return (
    !!b &&
    ["inhale", "hold", "exhale", "cycles"].every(
      k =>
        Number.isInteger(b[k]) &&
        b[k] >= (k === "hold" ? 0 : 1) &&
        b[k] <= (k === "cycles" ? 30 : 15)
    )
  );
}
function breathFrame(b, elapsed) {
  const length = b.inhale + b.hold + b.exhale;
  const cycle = Math.floor(elapsed / length);
  if (cycle >= b.cycles) return null;
  const t = elapsed - cycle * length;
  const phase = t < b.inhale ? 0 : t < b.inhale + b.hold ? 1 : 2;
  const fraction =
    phase === 0 ? t / b.inhale : phase === 1 ? 1 : (length - t) / b.exhale;
  return {
    cycle: cycle + 1,
    phase,
    size: (1 - Math.cos(Math.PI * fraction)) / 2,
    holdLeft: phase === 1 ? (b.inhale + b.hold - t) / b.hold : 0
  };
}
