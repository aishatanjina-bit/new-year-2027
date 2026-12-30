export const GET = () => new Response(JSON.stringify({ now: Date.now() }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
