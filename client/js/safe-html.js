(function () {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  function image(value) {
    const s = String(value || '').trim();
    if (!s) return '';
    if (/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/]+=*$/i.test(s)) return escape(s);
    try {
      const url = new URL(s, location.origin);
      if (url.origin === location.origin && /^https?:$/.test(url.protocol) ||
          url.protocol === 'https:' && url.hostname === 'res.cloudinary.com') return escape(url.href);
    } catch {}
    return '';
  }
  function sanitize(markup) { return window.DOMPurify ? DOMPurify.sanitize(markup) : escape(markup); }
  function jsString(value) {
    return String(value ?? '').replace(/[^a-zA-Z0-9 _.,()-]/g, ch => String.fromCharCode(92) + 'u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
  }
  window.ASAHtml = { escape, image, sanitize, jsString };
})();
