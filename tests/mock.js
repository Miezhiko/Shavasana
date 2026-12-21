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
  list: () => '["ru1","ru2"]',
  automatic: () => false,
  enabled: () => true,
  awake() {},
  voice(text, name, level, id, rate) {
    this.last = { text, name, level, id, rate };
  }
};
