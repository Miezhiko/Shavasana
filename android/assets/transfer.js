// Practice files contain portable exercises only. A profile is a separate,
// versioned full replacement and must never be used for a practice share.
function checkFile(ok) {
  if (!ok) throw Error("Неверный формат файла или повреждённые данные");
}
const integer = (n, min, max) =>
  Number.isSafeInteger(n) && n >= min && n <= max;
const textValue = (s, max) => typeof s === "string" && s.length <= max;
const titleValue = s => textValue(s, 90) && !!s.trim();
const clockValue = s =>
  typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const idValue = s => typeof s === "string" && /^[a-f0-9-]{36}$/.test(s);

function practiceFile(plan, pool, rest) {
  const byId = new Map(pool.map(e => [e.id, e]));
  return {
    format: "shavasana-practice",
    version: 1,
    name: plan.name,
    shavasana: plan.shavasana === undefined ? rest : plan.shavasana,
    list: plan.list.map(e => ({
      exercise: portable(byId.get(e.id) || e),
      value: e.v
    }))
  };
}
function readPractice(file, pool) {
  checkFile(
    file &&
      file.format === "shavasana-practice" &&
      file.version === 1 &&
      titleValue(file.name) &&
      integer(file.shavasana, 0, 60) &&
      Array.isArray(file.list) &&
      file.list.length > 0
  );
  const rows = parseExercises(JSON.stringify(file.list.map(x => x.exercise)));
  const key = e => JSON.stringify(portable(e));
  const known = new Map(pool.map(e => [key(e), e]));
  const added = [];
  const list = rows.map((row, i) => {
    const v = file.list[i].value;
    checkFile(integer(v, 1, 3600));
    const k = key(row);
    if (!known.has(k)) {
      known.set(k, row);
      added.push(row);
    }
    return { ...known.get(k), v };
  });
  const now = Date.now();
  return {
    added,
    plan: {
      id: uid(),
      name: file.name.trim(),
      shavasana: file.shavasana,
      list,
      created_at: now,
      updated_at: now
    }
  };
}

function profileFile(data) {
  // Speech timing estimates belong to the source device's TTS engine.
  const { timings, ...profile } = data;
  return {
    format: "shavasana-profile",
    version: 1,
    created: new Date().toISOString(),
    profile
  };
}

function readProfile(file) {
  checkFile(
    file &&
      file.format === "shavasana-profile" &&
      file.version === 1 &&
      file.profile
  );
  const p = file.profile;
  const seen = new Set();
  function unique(x) {
    checkFile(x && idValue(x.id) && !seen.has(x.id));
    seen.add(x.id);
  }
  function focus(f) {
    return Array.isArray(f) && f.length <= 8 && f.every(i => integer(i, 0, 7));
  }
  function exercise(e) {
    checkFile(
      e &&
        titleValue(e.name) &&
        textValue(e.description, 600) &&
        (e.hint === undefined || textValue(e.hint, 600)) &&
        focus(e.f) &&
        e.f.length &&
        integer(e.b, 0, 2) &&
        integer(e.v, 1, 3600) &&
        typeof e.both === "boolean" &&
        typeof e.reps === "boolean"
    );
    for (const k of ["required", "blocked", "is_custom", "imported"])
      checkFile(e[k] === undefined || typeof e[k] === "boolean");
    checkFile(!e.required || !e.blocked);
  }
  for (const k of [
    "exercises",
    "plans",
    "history",
    "goals",
    "types",
    "reminders"
  ])
    checkFile(Array.isArray(p[k]));
  checkFile(p.exercises.length && p.types.length && p.reminders.length === 2);
  for (const e of p.exercises) {
    unique(e);
    exercise(e);
  }
  const pool = new Set(seen);
  const slots = new Set();
  for (const plan of p.plans) {
    unique(plan);
    checkFile(
      titleValue(plan.name) &&
        Array.isArray(plan.list) &&
        plan.list.length &&
        (plan.shavasana === undefined || integer(plan.shavasana, 0, 60))
    );
    for (const e of plan.list) {
      exercise(e);
      checkFile(pool.has(e.id));
    }
    if (plan.reminderSlot !== undefined) {
      checkFile(
        integer(plan.reminderSlot, 3, 2147483645) &&
          !slots.has(plan.reminderSlot)
      );
      slots.add(plan.reminderSlot);
    }
    if (plan.reminderTime != null)
      checkFile(clockValue(plan.reminderTime) && plan.reminderSlot);
  }
  p.nextReminderSlot = 3;
  for (const slot of slots)
    p.nextReminderSlot = Math.max(p.nextReminderSlot, slot + 1);
  for (const r of p.reminders) {
    checkFile(
      r &&
        clockValue(r.time) &&
        typeof r.days === "string" &&
        /^(alt|[1-7]{0,7})$/.test(r.days) &&
        (!r.plan || idValue(r.plan))
    );
    if (r.start !== undefined) checkFile(integer(r.start, 0, 1000000));
  }
  for (const h of p.history) {
    unique(h);
    checkFile(
      textValue(h.name, 240) &&
        integer(h.day, 0, 1000000) &&
        integer(h.seconds, 0, Number.MAX_SAFE_INTEGER) &&
        Array.isArray(h.list)
    );
    for (const k of ["breakSeconds", "speechSeconds"])
      checkFile(
        h[k] === undefined || integer(h[k], 0, Number.MAX_SAFE_INTEGER)
      );
    for (const e of h.list)
      checkFile(
        e &&
          textValue(e.name, 90) &&
          focus(e.f) &&
          integer(e.seconds, 0, Number.MAX_SAFE_INTEGER)
      );
  }
  for (const g of p.goals) {
    unique(g);
    checkFile(
      titleValue(g.name) &&
        integer(g.start, 0, 1000000) &&
        integer(g.target, 1, 100) &&
        integer(g.weeks, 1, 100)
    );
  }
  for (const t of p.types)
    checkFile(Array.isArray(t) && titleValue(t[0]) && integer(t[1], -1, 7));
  checkFile(
    p.awards &&
      typeof p.awards === "object" &&
      !Array.isArray(p.awards) &&
      Object.values(p.awards).every(t => integer(t, 0, 8640000000000000))
  );
  for (const [k, min, max] of [
    ["balance", 0, 100],
    ["gap", 0, 600],
    ["shavasana", 0, 60],
    ["rate", 60, 110]
  ])
    checkFile(p[k] === undefined || integer(p[k], min, max));
  checkFile(
    integer(p.track, 0, 5) &&
      textValue(p.speaker, 512) &&
      typeof p.voice === "boolean"
  );
  for (const k of ["soft", "metronome"])
    checkFile(p[k] === undefined || typeof p[k] === "boolean");
  checkFile(p.greeting === undefined || textValue(p.greeting, 240));
  checkFile(p.breath===undefined || validBreath(p.breath));
  delete p.timings;
  if (p.track >= 4) p.track = 0;
  return p;
}
