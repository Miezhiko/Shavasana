window.Native = {
  exportLibrary(json, share) {
    this.file = json;
    this.shared = share;
  },
  openLibrary() {
    libraryFileReady();
  },
  takeLibrary() {
    return this.file;
  },
  load: () => "null",
  save: () => true,
  greet: () => false,
  list: () => '["ru1","ru2","ru-ru-x-ruf-local"]',
  automatic: () => false,
  enabled: () => true,
  alarms: {},
  alarm(slot, time, days, plan) {
    this.alarms[slot] = { time, days, plan };
  },
  awake(on, id, manual) {
    if (on) this.started = { id, manual };
  },
  voice(text, name, level, id, rate) {
    this.last = { text, name, level, id, rate };
  }
};
