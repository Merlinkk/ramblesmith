import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// One order's folder. Each finished step is a file, so a crash picks up where it stopped.
export function openOrder(dir, now = () => Date.now()) {
  mkdirSync(join(dir, 'steps'), { recursive: true });
  const tape = join(dir, 'log.jsonl');

  const save = (path, text) => { writeFileSync(`${path}.part`, text); renameSync(`${path}.part`, path); };
  const read = () => existsSync(tape)
    ? readFileSync(tape, 'utf8').split('\n').filter(Boolean).flatMap(line => { try { return [JSON.parse(line)]; } catch { return []; } }) // a crash can cut the last line short
    : [];

  return {
    dir,
    read,
    save: (name, text) => save(join(dir, name), text),
    /** Adds one real moment to the log. The CCTV tape is drawn from these and nothing else. */
    mark(who, type, data = {}) {
      const event = { n: read().length, at: now(), who, type, ...data };
      appendFileSync(tape, `${JSON.stringify(event)}\n`);
      return event;
    },
    /** Runs a step once. After a restart, returns what it made the first time. */
    async step(name, make) {
      const path = join(dir, 'steps', `${name}.json`);
      if (existsSync(path)) return JSON.parse(readFileSync(path, 'utf8'));
      const made = await make();
      save(path, JSON.stringify(made, null, 2));
      return made;
    },
  };
}
