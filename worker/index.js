// Read-only songbook API. No write routes: collections are imported with wrangler.
export default {
  async fetch(req, env) {
    const h = {'access-control-allow-origin': '*', 'content-type': 'application/json; charset=utf-8', 'x-robots-tag': 'noindex'};
    const json = (d, status = 200) => new Response(JSON.stringify(d), {status, headers: h});
    if (req.method !== 'GET') return json({ok: false, error: 'read only'}, 405);
    const path = new URL(req.url).pathname;
    if (path === '/api/collections') {
      const r = await env.DB.prepare('SELECT c.id,c.name,COUNT(s.pos) AS songs FROM collections c LEFT JOIN songs s ON s.collection=c.id GROUP BY c.id ORDER BY c.name').all();
      return json({ok: true, collections: r.results});
    }
    const m = path.match(/^\/api\/collections\/([a-z0-9-]{1,40})$/);
    if (m) {
      const r = await env.DB.prepare('SELECT title AS t,body AS b,fav FROM songs WHERE collection=? ORDER BY pos').bind(m[1]).all();
      return r.results.length ? json({ok: true, songs: r.results}) : json({ok: false, error: 'not found'}, 404);
    }
    return json({ok: false, error: 'not found'}, 404);
  }
};
