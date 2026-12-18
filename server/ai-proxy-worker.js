/**
 * Optional AI proxy for "מסע" — a Cloudflare Worker (free tier) that keeps the Anthropic API key server-side.
 * NOT deployed automatically. To use:
 *   1. Create a free Cloudflare account, `npm create cloudflare@latest` (or paste this into the dashboard editor).
 *   2. Add secret ANTHROPIC_API_KEY (Settings → Variables → Secret). Never commit it.
 *   3. Set ALLOWED_ORIGIN to https://yaaralerner3-debug.github.io
 *   4. Build the app with VITE_AI_PROXY=https://<your-worker>.workers.dev
 * Token usage is billed to the Anthropic API account (a Claude Pro subscription does not include API usage).
 */
export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') ?? '';
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN,
      'Access-Control-Allow-Headers': 'content-type, anthropic-version, anthropic-beta, x-stainless-arch, x-stainless-lang, x-stainless-os, x-stainless-package-version, x-stainless-retry-count, x-stainless-runtime, x-stainless-runtime-version, x-stainless-timeout, anthropic-dangerous-direct-browser-access',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (origin !== env.ALLOWED_ORIGIN) return new Response('forbidden', { status: 403 });
    const url = new URL(req.url);
    if (req.method !== 'POST' || !url.pathname.startsWith('/v1/messages')) return new Response('not found', { status: 404 });
    const headers = new Headers();
    for (const h of ['content-type', 'anthropic-version', 'anthropic-beta']) { const v = req.headers.get(h); if (v) headers.set(h, v); }
    headers.set('x-api-key', env.ANTHROPIC_API_KEY);
    const upstream = await fetch('https://api.anthropic.com' + url.pathname + url.search, { method: 'POST', headers, body: req.body });
    const out = new Response(upstream.body, upstream);
    for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
    return out;
  },
};
