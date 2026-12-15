const SITE_NAME = 'KidsConnect';
const DEFAULT_DESCRIPTION = 'Поиск детских кружков и секций по возрасту, интересам и расположению. Сравните направления и стоимость, выберите занятие для ребёнка.';

function ensureMeta(attribute, key, content) {
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function ensureLink(rel, href) {
  let element = document.head.querySelector(`link[rel="${rel}"]`);
  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', rel);
    document.head.appendChild(element);
  }
  element.setAttribute('href', href);
}

export function setSeo({
  title = `${SITE_NAME} — детские кружки`,
  description = DEFAULT_DESCRIPTION,
  path = '/',
  image = '/og-cover.svg',
  type = 'website',
  robots = 'index, follow',
  structuredData = null
} = {}) {
  if (typeof document === 'undefined') return;

  const normalizedDescription = String(description || DEFAULT_DESCRIPTION).replace(/\s+/g, ' ').trim().slice(0, 300);
  const canonicalUrl = new URL(path, window.location.origin).href;
  const imageUrl = new URL(image, window.location.origin).href;

  document.title = title;
  ensureMeta('name', 'description', normalizedDescription);
  ensureMeta('name', 'robots', robots);
  ensureMeta('property', 'og:type', type);
  ensureMeta('property', 'og:site_name', SITE_NAME);
  ensureMeta('property', 'og:title', title);
  ensureMeta('property', 'og:description', normalizedDescription);
  ensureMeta('property', 'og:url', canonicalUrl);
  ensureMeta('property', 'og:image', imageUrl);
  ensureMeta('name', 'twitter:card', 'summary_large_image');
  ensureMeta('name', 'twitter:title', title);
  ensureMeta('name', 'twitter:description', normalizedDescription);
  ensureMeta('name', 'twitter:image', imageUrl);
  ensureLink('canonical', canonicalUrl);

  document.querySelectorAll('#kidsconnect-jsonld, #kidsconnect-prerender-jsonld').forEach(element => element.remove());
  if (structuredData) {
    const script = document.createElement('script');
    script.id = 'kidsconnect-jsonld';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(structuredData);
    document.head.appendChild(script);
  }
}

export function organizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
    url: window.location.origin
  };
}
