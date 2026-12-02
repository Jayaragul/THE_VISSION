const ORIGIN = 'https://jayaragul.github.io';
const WINDOW = 90;
const MAX_SESSIONS = 10000;
function reply(body, status = 200) {
  return Response.json(body, { status, headers: {
    'Access-Control-Allow-Origin': ORIGIN,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
    'X-Content-Type-Options': 'nosniff',
  } });
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/') return reply({ service:'Vission active browser sessions', windowSeconds:WINDOW });
    if (url.pathname !== '/count') return reply({error:'Not found'},404);
    const origin = request.headers.get('Origin');
    if (origin && origin !== ORIGIN) return reply({error:'Origin not allowed'},403);
    if (request.method === 'OPTIONS') return reply({});
    if (!['GET','POST'].includes(request.method)) return reply({error:'Method not allowed'},405);
    if (!env.DB) return reply({error:'Counter temporarily unavailable'},503);
    try {
      const now = Date.now();
      const cutoff = now - WINDOW * 1000;
      let active;
      if (request.method === 'POST') {
        if (origin !== ORIGIN) return reply({error:'Origin required'},403);
        if (!request.headers.get('Content-Type')?.startsWith('application/json')) return reply({error:'JSON required'},415);
        const reader = request.body?.getReader();
        if (!reader) return reply({error:'Session required'},400);
        let bytes = 0;
        let text = '';
        const decoder = new TextDecoder();
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          bytes += chunk.value.byteLength;
          if (bytes > 256) { await reader.cancel(); return reply({error:'Request too large'},413); }
          text += decoder.decode(chunk.value,{stream:true});
        }
        text += decoder.decode();
        let body;
        try { body = JSON.parse(text); } catch { return reply({error:'Invalid JSON'},400); }
        if (!/^[a-f0-9]{32}$/.test(body?.id || '')) return reply({error:'Invalid session'},400);
        const result = await env.DB.batch([
          env.DB.prepare('DELETE FROM presence WHERE seen < ?').bind(cutoff),
          env.DB.prepare('INSERT INTO presence (id,seen) SELECT ?,? WHERE (SELECT COUNT(*) FROM presence) < ? OR EXISTS (SELECT 1 FROM presence WHERE id = ?) ON CONFLICT(id) DO UPDATE SET seen = excluded.seen').bind(body.id,now,MAX_SESSIONS,body.id),
          env.DB.prepare('SELECT COUNT(*) AS active FROM presence WHERE seen >= ?').bind(cutoff),
        ]);
        active = result[2].results[0].active;
      } else {
        active = (await env.DB.prepare('SELECT COUNT(*) AS active FROM presence WHERE seen >= ?').bind(cutoff).first()).active;
      }
      return reply({active,windowSeconds:WINDOW,updatedAt:new Date(now).toISOString()});
    } catch {
      return reply({error:'Counter temporarily unavailable'},503);
    }
  },
};
