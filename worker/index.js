import {normalize} from './normalize.js';
// ŚpiewniX API. Reading is public. A songbook is changed only with its edit key (stored as SHA-256).
// Songbooks without a key (tomek) are managed with wrangler only.
const MAX_BOOKS = 300, MAX_SONGS = 500, MAX_BODY = 400_000, NEW_PER_DAY = 5;
const HANDLE = /^[a-z0-9][a-z0-9-]{1,29}$/;
const RESERVED = ['api', 'index', 'new', 'admin', '404', 'docs', 'tomek'];
const H = {
  'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization,content-type',
  'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS', 'content-type': 'application/json; charset=utf-8', 'x-robots-tag': 'noindex'
};
const json = (d, status = 200) => new Response(JSON.stringify(d), {status, headers: H});
const fail = (status, error) => json({ok: false, error}, status);
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

function clean(list) {
  if (!Array.isArray(list)) return null;
  const out = [];
  for (const x of list) {
    const t = String(x?.title ?? '').trim(), b = String(x?.body ?? '').replace(/\r/g, '');
    if (!t || t.length > 200 || !b.trim() || b.length > 20000) return null;
    out.push({t, b: normalize(b), fav: x.fav ? 1 : 0});
  }
  return out;
}
const inserts = (env, h, songs, from) => songs.map((s, i) =>
  env.DB.prepare('INSERT INTO songs VALUES(?,?,?,?,?)').bind(h, from + i, s.t, s.b, s.fav));

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, {headers: H});
    const path = new URL(req.url).pathname;
    const m = path.match(/^\/api\/collections(?:\/([a-z0-9-]{1,40}))?(\/songs)?$/);
    if (!m) return fail(404, 'not found');
    const [, h, addSongs] = m;

    if (req.method === 'GET' && !addSongs) {
      if (!h) {
        const r = await env.DB.prepare('SELECT c.id,c.name,COUNT(s.pos) AS songs FROM collections c LEFT JOIN songs s ON s.collection=c.id GROUP BY c.id ORDER BY c.name').all();
        return json({ok: true, collections: r.results});
      }
      const c = await env.DB.prepare('SELECT id,name FROM collections WHERE id=?').bind(h).first();
      if (!c) return fail(404, 'not found');
      const r = await env.DB.prepare('SELECT title AS t,body AS b,fav FROM songs WHERE collection=? ORDER BY pos').bind(h).all();
      return json({ok: true, name: c.name, songs: r.results});
    }

    let data = {};
    if (req.method === 'POST') {
      const raw = await req.text();
      if (raw.length > MAX_BODY) return fail(413, 'too big');
      try { data = JSON.parse(raw); } catch { return fail(400, 'bad json'); }
    }

    if (req.method === 'POST' && !h) {
      const id = String(data.handle ?? ''), name = String(data.name ?? '').trim();
      const songs = clean(data.songs);
      if (!HANDLE.test(id) || RESERVED.includes(id)) return fail(422, 'bad handle');
      if (!name || name.length > 60 || !songs || !songs.length || songs.length > MAX_SONGS) return fail(422, 'bad songbook');
      if (await env.DB.prepare('SELECT 1 FROM collections WHERE id=?').bind(id).first()) return fail(409, 'handle taken');
      const ip = await sha('spiewnix:' + (req.headers.get('cf-connecting-ip') || '') + new Date().toISOString().slice(0, 10));
      const n = await env.DB.prepare('SELECT COUNT(*) AS all_, SUM(creator=?) AS mine FROM collections').bind(ip).first();
      if (n.all_ >= MAX_BOOKS) return fail(503, 'full');
      if ((n.mine || 0) >= NEW_PER_DAY) return fail(429, 'daily limit');
      const key = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
      await env.DB.batch([env.DB.prepare('INSERT INTO collections(id,name,key_hash,creator) VALUES(?,?,?,?)').bind(id, name, await sha(key), ip), ...inserts(env, id, songs, 0)]);
      return json({ok: true, handle: id, key}, 201);
    }

    if (!h) return fail(405, 'not allowed');
    const c = await env.DB.prepare('SELECT key_hash FROM collections WHERE id=?').bind(h).first();
    if (!c) return fail(404, 'not found');
    const key = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
    if (!c.key_hash || await sha(key) !== c.key_hash) return fail(403, 'wrong key');

    if (req.method === 'POST' && addSongs) {
      const songs = clean(data.songs);
      const n = await env.DB.prepare('SELECT COUNT(*) AS n, COALESCE(MAX(pos),-1) AS last FROM songs WHERE collection=?').bind(h).first();
      if (!songs || !songs.length || n.n + songs.length > MAX_SONGS) return fail(422, 'bad songs');
      await env.DB.batch(inserts(env, h, songs, n.last + 1));
      return json({ok: true, added: songs.length}, 201);
    }
    if (req.method === 'DELETE' && !addSongs) {
      await env.DB.batch([env.DB.prepare('DELETE FROM songs WHERE collection=?').bind(h), env.DB.prepare('DELETE FROM collections WHERE id=?').bind(h)]);
      return json({ok: true});
    }
    return fail(405, 'not allowed');
  }
};
