const fs = require("node:fs");
const path = require("node:path");

/**
 * JSON-file persistence. All writes go through a single promise chain and an
 * atomic rename, so concurrent admin saves cannot interleave or truncate the file.
 */
class Store {
  constructor({ dataDir, seedFile, uploadDir }) {
    this.file = path.join(dataDir, "store.json");
    this.seedFile = seedFile;
    this.uploadDir = uploadDir;
    this.queue = Promise.resolve();
    fs.mkdirSync(dataDir, { recursive: true });
    this.data = this.load();
  }

  load() {
    if (fs.existsSync(this.file)) {
      return JSON.parse(fs.readFileSync(this.file, "utf8"));
    }
    const seed = JSON.parse(fs.readFileSync(this.seedFile, "utf8"));
    this.copySeedUploads();
    fs.writeFileSync(this.file, JSON.stringify(seed, null, 2));
    return seed;
  }

  /** The seed's demo photos live next to it and are referenced as /uploads/<file>. */
  copySeedUploads() {
    const source = path.join(path.dirname(this.seedFile), "seed-uploads");
    if (!this.uploadDir || !fs.existsSync(source)) return;
    fs.mkdirSync(this.uploadDir, { recursive: true });
    for (const name of fs.readdirSync(source)) {
      const target = path.join(this.uploadDir, name);
      if (!fs.existsSync(target)) fs.copyFileSync(path.join(source, name), target);
    }
  }

  get settings() {
    return this.data.settings;
  }

  get products() {
    return this.data.products;
  }

  /** Apply `mutate` to a draft copy and persist it; the in-memory state only changes if the write succeeds. */
  update(mutate) {
    const run = this.queue.then(async () => {
      const draft = structuredClone(this.data);
      const result = await mutate(draft);
      const tmp = `${this.file}.tmp`;
      await fs.promises.writeFile(tmp, JSON.stringify(draft, null, 2));
      await fs.promises.rename(tmp, this.file);
      this.data = draft;
      return result;
    });
    this.queue = run.catch(() => {});
    return run;
  }
}

module.exports = { Store };
