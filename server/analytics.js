import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';

const views = "'home','ticket','shelf'";
const actions = new Set(['record', 'opened', 'read30']);
const day = 86400000;

function source(req) {
  const host = URL.parse(req.headers.referer ?? '')?.hostname;
  if (!host || host === req.headers.host?.split(':')[0]) return 'Direct / internal';
  return ['github.com', 'google.com', 'x.com', 't.co', 'reddit.com', 'fly.io', 'linkedin.com', 'news.ycombinator.com']
    .find(site => host === site || host.endsWith('.' + site)) ?? 'Other';
}

export function analytics(path, now = Date.now) {
  const db = new DatabaseSync(path);
  db.exec(`CREATE TABLE IF NOT EXISTS events (
    at INTEGER, visitor TEXT, event TEXT, browser TEXT, device TEXT, ref TEXT, value INTEGER
  ); CREATE INDEX IF NOT EXISTS by_time ON events(at);
  CREATE TABLE IF NOT EXISTS lifetime (id INTEGER PRIMARY KEY, views INTEGER, cookies INTEGER);
  INSERT OR IGNORE INTO lifetime VALUES(1,0,0)`);
  const insert = db.prepare('INSERT INTO events VALUES (?,?,?,?,?,?,?)');
  let minute = -1, count = 0;
  function save(event, id = '', browser = '', device = '', ref = '', value = 0) {
    try {
      const time = now();
      if (minute !== Math.floor(time / 60000)) {
        minute = Math.floor(time / 60000);
        count = 0;
        db.prepare('DELETE FROM events WHERE at < ?').run(time - 90 * day);
      }
      if (++count <= 300) {
        insert.run(time, id, event, browser, device, ref, value);
        if (['home','ticket','shelf'].includes(event))
          db.prepare('UPDATE lifetime SET views=views+1,cookies=cookies+? WHERE id=1').run(value);
      }
    } catch { console.warn('Analytics write failed'); }
  }
  save('server start');
  function observe(req, res, route) {
    const ua = req.headers['user-agent'] ?? '';
    const optedOut = req.headers.dnt === '1' || req.headers['sec-gpc'] === '1' || /bot|crawler|spider|curl|wget/i.test(ua);
    let token = req.headers.cookie?.match(/(?:^|;\s*)rs_visit=([a-f0-9]{32})(?:;|$)/)?.[1];
    const fresh = !token;
    const page = /^\/(?:index\.html|(?:s|shelf)\/[\w-]+)?$/.test(route);
    if (!optedOut && page && req.method === 'GET' && !token) {
      token = randomBytes(16).toString('hex');
      res.setHeader('Set-Cookie', `rs_visit=${token}; Path=/; Max-Age=7776000; HttpOnly; SameSite=Lax${process.env.WEB_DIR ? '; Secure' : ''}`);
    }
    const id = !optedOut && token ? createHash('sha256').update(token).digest('hex').slice(0, 16) : '';
    const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Other';
    const device = /Mobile|Android|iPhone|iPad/i.test(ua) ? 'Mobile' : 'Desktop';
    const record = (event, value = 0) => save(event, id, id ? browser : '', id ? device : '', page && id ? source(req) : '', value);
    res.once('finish', () => {
      const code = res.statusCode;
      if (code >= 500) record('HTTP error', code);
      if (req.method === 'POST' && route === '/api/transcribe' && code !== 200) record('transcription rejected', code);
      if (code === 201 && route === '/api/orders') record('submitted');
      if (page && id && code === 200 && req.method === 'GET')
        record(route.startsWith('/s/') ? 'ticket' : route.startsWith('/shelf/') ? 'shelf' : 'home', Number(fresh));
    });
    return {
      record,
      action(event, seconds) {
        if (!id) return;
        if (event === 'visible' && Number.isInteger(seconds) && seconds > 0 && seconds <= 3600) record(event, seconds);
        else if (actions.has(event)) record(event);
      }
    };
  }
  function report() {
    const time = now(), today = Math.floor(time / day) * day;
    const query = (sql, ...args) => db.prepare(sql).all(...args);
    const periods = [today, today - 6 * day, time - 90 * day].map(start =>
      query(`SELECT count(*) views, count(distinct visitor) visitors FROM events WHERE event IN (${views}) AND at>=?`, start)[0]);
    const returning = query(`SELECT count(*) n FROM (SELECT visitor FROM events WHERE event IN (${views})
      GROUP BY visitor HAVING count(distinct at / 86400000)>1)`)[0].n;
    const series = (unit, n) => {
      const end = Math.floor(time / unit);
      const rows = query(`SELECT CAST(at / ? AS INTEGER) bucket,count(*) n FROM events WHERE event IN (${views}) AND at>=? GROUP BY bucket`, unit, (end-n+1)*unit);
      return Array.from({length:n}, (_,i) => {
        const bucket = end-n+1+i;
        return { at: bucket*unit, views: rows.find(r=>r.bucket===bucket)?.n ?? 0 };
      });
    };
    return { periods, returning, lifetime: query('SELECT views,cookies FROM lifetime')[0], daily: series(day,14), hourly: series(3600000,24),
      totals: query(`SELECT event,count(*) n,sum(value) amount,count(distinct nullif(visitor,'')) browsers FROM events GROUP BY event`),
      recent: query(`SELECT at,substr(visitor,1,8) visitor,event,browser,device,ref,value FROM events ORDER BY rowid DESC LIMIT 100`) };
  }
  return { observe, report, close: () => db.close() };
}
