// Cloudflare Pages (espejo transpgso.pages.dev y market.transpgso.cl).
// 12-12-2026: cuando la página se abre desde market.transpgso.cl, se ajustan título y etiquetas de
// vista previa (WhatsApp, Instagram, Google) para que el enlace muestre la tienda Pgso Market y no el
// sistema interno. Para cualquier otro dominio no toca nada. GitHub Pages ignora esta carpeta.
const TIT = 'Pgso Market · Alimentos frescos a domicilio';
const DES = 'Verduras, frutas y productos para el hogar con despacho a domicilio en Santiago. Tienda online de TransPgso.';
export async function onRequest(ctx) {
  const res = await ctx.next();
  try {
    const url = new URL(ctx.request.url);
    if (!/^market\./i.test(url.hostname)) return res;
    if (!(res.headers.get('content-type') || '').includes('text/html')) return res;
    const img = url.origin + '/logo.jpg';
    const tags = '<meta property="og:type" content="website">' +
      '<meta property="og:site_name" content="Pgso Market">' +
      '<meta property="og:title" content="' + TIT + '">' +
      '<meta property="og:description" content="' + DES + '">' +
      '<meta property="og:url" content="' + url.origin + '/">' +
      '<meta property="og:image" content="' + img + '">' +
      '<meta property="og:image:width" content="1080"><meta property="og:image:height" content="1080">' +
      '<meta name="twitter:card" content="summary">' +
      '<link rel="canonical" href="' + url.origin + '/">';
    return new HTMLRewriter()
      .on('title', { element(e) { e.setInnerContent(TIT); } })
      .on('meta[name="description"]', { element(e) { e.setAttribute('content', DES); } })
      .on('link[rel="manifest"]', { element(e) { e.remove(); } })
      .on('head', { element(e) { e.append(tags, { html: true }); } })
      .transform(res);
  } catch (e) { return res; }
}
