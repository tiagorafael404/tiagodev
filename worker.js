const HTML = [
  '<!doctype html>',
  '<html lang="pt-BR">',
  '<head>',
  '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1">',
  '<title>tiagodev</title>',
  '<style>',
  ':root{color-scheme:dark}',
  '*{box-sizing:border-box}',
  'body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0d10;color:#e6e8eb;font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}',
  'main{max-width:640px;padding:48px 24px}',
  '.badge{display:inline-block;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#7dd3fc;border:1px solid #1e3a4c;background:#0e1a22;padding:6px 10px;border-radius:999px}',
  'h1{font-size:clamp(32px,6vw,52px);line-height:1.05;margin:20px 0 12px;letter-spacing:-.02em}',
  'p{color:#9aa4af;line-height:1.6;margin:0 0 28px}',
  'a.btn{display:inline-block;background:#e6e8eb;color:#0b0d10;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px}',
  'a.btn:hover{background:#fff}',
  'code{background:#12161b;border:1px solid #1f262e;padding:2px 6px;border-radius:6px;font-size:13px}',
  'footer{margin-top:40px;font-size:13px;color:#5f6b76}',
  '</style>',
  '</head>',
  '<body>',
  '<main>',
  '<span class="badge">Cloudflare Workers</span>',
  '<h1>tiagodev</h1>',
  '<p>Worker no ar com script próprio. O botão <strong>Edit code</strong> agora aparece no dashboard e este arquivo pode ser editado direto por lá.</p>',
  '<a class="btn" href="/api/hello">Testar a API</a>',
  '<footer>Rotas: <code>/</code> · <code>/api/hello</code> · <code>/health</code></footer>',
  '</main>',
  '</body>',
  '</html>'
].join('\n');

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === '/api/hello') {
      return Response.json({
        ok: true,
        message: 'Olá do Worker tiagodev',
        time: new Date().toISOString()
      });
    }

    if (url.pathname === '/health') {
      return new Response('ok', { headers: { 'content-type': 'text/plain;charset=UTF-8' } });
    }

    return new Response(HTML, {
      headers: { 'content-type': 'text/html;charset=UTF-8' }
    });
  }
};
