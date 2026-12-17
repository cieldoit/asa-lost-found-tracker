// Resolve the same trusted origin for CORS and all email links.
function configurePublicOrigin(env, production) {
  const configured = (env.FRONTEND_URL || '').trim();
  const renderUrl = env.RENDER === 'true' ? (env.RENDER_EXTERNAL_URL || '').trim() : '';
  const value = configured || renderUrl;
  if (!value) {
    if (production) throw new Error('Production requires FRONTEND_URL or Render RENDER_EXTERNAL_URL.');
    return undefined;
  }
  let url;
  try { url = new URL(value); } catch {
    throw new Error('FRONTEND_URL must be a valid public origin.');
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && local && !production)) ||
      (production && local)) {
    throw new Error('FRONTEND_URL must be an HTTPS origin in production.');
  }
  env.FRONTEND_URL = url.origin;
  return url.origin;
}

module.exports = { configurePublicOrigin };
