try {
  function expect(ok) {
    if (!ok) throw Error(document.body.innerText.slice(0, 250));
  }
  function click(s) {
    let b = [...document.querySelectorAll("button")].find(
      x => x.textContent === s
    );
    if (!b) throw Error("Missing " + s);
    b.click();
  }
  function fill(id, v) {
    let x = $("#" + id);
    x.value = v;
    x.dispatchEvent(new Event("input"));
  }
  function nextStep() {
    run.end = 0;
    tick();
  }
  document.body.style.maxWidth = "360px";
  $("nav").style.maxWidth = "360px";
  expect(!document.body.innerText.includes("Библиотека упражнений"));
  if (document.documentElement.scrollHeight > innerHeight)
    throw Error(
      [
        innerWidth,
        innerHeight,
        document.documentElement.scrollHeight,
        $(".grid").getBoundingClientRect().bottom
      ].join(",")
    );
  expect(
    $(".grid").getBoundingClientRect().bottom <=
      $("nav").getBoundingClientRect().top
  );
  expect(
    $(".moon").getBoundingClientRect().bottom <=
      $("nav").getBoundingClientRect().top
  );
  expect(
    $(".breath").getBoundingClientRect().bottom <=
      $("nav").getBoundingClientRect().top
  );
  expect(!breathing);
  $(".breath").click();
  expect(breathing && $(".breath b").textContent === "Вдох");
  $(".breath").click();
  expect(!breathing);
  click("Настройки");
  fill("hold", 0);
  fill("cycles", 3);
  click("Сохранить ритм");
  click("Сегодня");
  expect(!breathing && $(".breath small").textContent.includes("0:30"));
  $(".breath").click();
  click("Выбрать практику");
  expect(!breathing);
  click("Создать практику");
  fill("name", "Тест");
  click("Добавить упражнение");
  fill("focus", 1);
  fill("block", 1);
  fill("search", "Повороты");
  click("Добавить");
  click("Добавить упражнение");
  expect(
    val("focus") === "1" && val("block") === "1" && val("search") === "Повороты"
  );
  click("Вернуться к практике");
  fill("n0", 15);
  click("Сохранить практику");
  expect(total(plans[0].list) === 150);
  click("Начать");
  click("Пауза");
  expect(run.paused);
  click("Продолжить");
  nextStep();
  expect(run.side === 1);
  nextStep();
  expect(run.rest);
  nextStep();
  click("Завершить");
  expect(sessions.length === 1 && sessions[0].seconds === 150);
  click("Добавить цель");
  fill("weeks", 1);
  fill("target", 1);
  click("Сохранить");
  expect(Object.keys(data.awards).length === 2);
  click("Сегодня");
  click("Начать тренировку");
  fill("minutes", 5);
  click("Составить план");
  click("Начать тренировку");
  while ($(".clock")) nextStep();
  click("Нет, к Шавасане");
  nextStep();
  expect(sessions[1].seconds === 420);
  click("Завершить");
  click("Настройки");
  click("Проверить приветствие");
  click("Нет, не сейчас");
  click("Да, покажи");
  while (run) nextStep();
  expect(sessions[2].seconds <= 60);
  click("Завершить");
  click("Практики");
  click("Упражнения · 24");
  click("Упражнения из файла");
  fill(
    "json",
    JSON.stringify([
      {
        name: "<Тест>",
        description: "Тест",
        block_type: "main",
        focus: ["neck"],
        metric_type: "reps",
        metric_value: 10,
        sides: "both_sides"
      }
    ])
  );
  click("Добавить в библиотеку");
  expect(exercises.length === 25 && duration(exercises[0]) === 80);
  click("Сегодня");
  click("Начать тренировку");
  fill("minutes", 15);
  click("Составить план");
  click("Переделать");
  click("Начать тренировку");
  for (let i = 0; i < 100 && run; i++) nextStep();
  expect(!run && sessions[3].seconds === 1020);
  home();
  click("Практики");
  click("Упражнения · 25");
  click("Новое упражнение");
  fill("name", "Мой поврот");
  fill("desc", "Поверните голву");
  $("#f0").click();
  click("Сохранить");
  const originalId = exercises[0].id;
  const count = exercises.length;
  $("#custom").click();
  const menu = () => $(".exerciseMenu summary").click();
  expect(!$("#results").innerText.includes("Добавлять всегда"));
  menu();
  expect($("#results").innerText.includes("Добавлять всегда"));
  click("Добавлять всегда");
  expect(JSON.parse(localStorage.lfk).exercises[0].required);
  expect($("#results").textContent.includes("★ Всегда"));
  menu();
  click("Исключить из подбора");
  expect(exercises[0].blocked && !exercises[0].required);
  menu();
  click("Добавлять всегда");
  expect(!exercises[0].blocked && exercises[0].required);
  menu();
  click("Редактировать");
  expect(!$("#copy").checked);
  fill("name", "Мой поворот");
  fill("desc", "Поверните голову");
  click("Сохранить");
  const saved = JSON.parse(localStorage.lfk).exercises;
  expect(saved.length === count && saved[0].id === originalId);
  expect(
    saved[0].name === "Мой поворот" &&
      saved[0].description === "Поверните голову"
  );
  expect(saved[0].required);
  generate();
  fill("minutes", 5);
  click("Составить план");
  click("Переделать");
  expect($("main").textContent.includes("★ Мой поворот"));
  document.body.innerText = "TEST_SUCCESS";
} catch (err) {
  document.body.innerText = "TEST_FAILED " + err.message + " " + err.stack;
}
