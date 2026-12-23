window.Native = {
  exportLibrary(json, share, kind) {
    this.kind = kind;
    this.file = json;
    this.shared = share;
  },
  openLibrary() {
    libraryFileReady();
  },
  takeLibrary() {
    return this.file;
  },
  musicName() {
    return this.filename || "";
  },
  chooseMusic() {
    this.filename = "Море & <Звёзды>.mp3";
    deviceMusicReady();
  },
  folderName() {
    return this.folder || "";
  },
  chooseFolder() {
    this.folder = "Лес & <Вода>";
    deviceMusicReady(true);
  },
  playMusic(level, resume, folder) {
    this.playing = { level, resume, folder };
  },
  stopMusic(remember) {
    this.playing = null;
    this.remember = remember;
  },
  load: () => "null",
  save: () => true,
  greet: () => false,
  list: () => '["ru1","ru2","ru-ru-x-ruf-local"]',
  automatic: () => false,
  reminderStatus: () => "Уведомления включены",
  exactAlarms: () => true,
  testReminder() {}, openNotifications() {}, openExact() {},
  alarms: {},
  alarmStart() {
    return day();
  },
  alarm(slot, time, days, plan, name) {
    this.alarms[slot] = { time, days, plan, name };
  },
  breathAwake(on) {
    this.breathActive = on;
  },
  awake(on, id, manual) {
    if (on) this.started = { id, manual };
  },
  voice(text, name, level, id, rate) {
    this.last = { text, name, level, id, rate };
  }
};
