/**
 * Cloudflare Pages middleware for /assets/*
 * Prevents SPA fallback (200 text/html) from ever being returned or cached as immutable
 * if a hashed JS/CSS asset is missing or still propagating during deployment.
 */
export async function onRequest(context) {
  const res = await context.next();
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/html')) {
    return new Response('Asset not found', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  }
  return res;
}
