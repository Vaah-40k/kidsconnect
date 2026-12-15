import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.resolve(scriptDir, '..');
const distDir = path.join(clientDir, 'dist');
// Read only the non-secret SEO/build values from server/.env when not supplied by CI.
try {
  const serverEnv = await readFile(path.resolve(clientDir, '../server/.env'), 'utf8');
  for (const line of serverEnv.split(/\r?\n/)) {
    const match = line.match(/^\s*(PUBLIC_SITE_URL|PRERENDER_API_URL)\s*=\s*(.*?)\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
} catch { /* Optional for CI builds that provide variables directly. */ }

const apiOrigin = (process.env.PRERENDER_API_URL || 'http://127.0.0.1:40000').replace(/\/+$/, '');
const siteUrl = (process.env.PUBLIC_SITE_URL || process.env.VITE_SITE_URL || '').replace(/\/+$/, '');
const staticIndex = await readFile(path.join(distDir, 'index.html'), 'utf8');

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function upsertMeta(html, attribute, key, content) {
  const selector = new RegExp(`<meta(?=[^>]*\\b${attribute}=["']${key}["'])[^>]*>`, 'i');
  const tag = `<meta ${attribute}="${key}" content="${escapeHtml(content)}" />`;
  return selector.test(html) ? html.replace(selector, tag) : html.replace('</head>', `  ${tag}\n  </head>`);
}

function upsertCanonical(html, url) {
  if (!url) return html;
  const tag = `<link rel="canonical" href="${escapeHtml(url)}" />`;
  const selector = /<link(?=[^>]*\brel=["']canonical["'])[^>]*>/i;
  return selector.test(html) ? html.replace(selector, tag) : html.replace('</head>', `  ${tag}\n  </head>`);
}

function upsertTitle(html, title) {
  const tag = `<title>${escapeHtml(title)}</title>`;
  return /<title>.*?<\/title>/is.test(html)
    ? html.replace(/<title>.*?<\/title>/is, tag)
    : html.replace('</head>', `  ${tag}\n  </head>`);
}

function addStructuredData(html, data) {
  const safeJson = JSON.stringify(data).replace(/</g, '\\u003c');
  const script = `<script id="kidsconnect-prerender-jsonld" type="application/ld+json">${safeJson}</script>`;
  return html.replace('</head>', `  ${script}\n  </head>`);
}

function addFallback(html, body) {
  return html.replace(/<div id="app">[\s\S]*?<\/div>/, `<div id="app">${body}</div>`);
}

function buildCourseSchema(club, pageUrl, imageUrl) {
  const category = club.Category?.name || club.category?.name || 'Детский кружок';
  return {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: club.title,
    description: club.description,
    provider: {
      '@type': 'Organization',
      name: 'KidsConnect',
      ...(siteUrl ? { url: siteUrl } : {})
    },
    inLanguage: 'ru-RU',
    ...(club.level ? { educationalLevel: club.level } : {}),
    typicalAgeRange: `${club.ageFrom}-${club.ageTo}`,
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'onsite',
      location: {
        '@type': 'Place',
        name: club.title,
        address: {
          '@type': 'PostalAddress',
          streetAddress: club.address,
          addressLocality: club.city,
          addressCountry: 'RU'
        }
      },
      offers: {
        '@type': 'Offer',
        price: Number(club.price),
        priceCurrency: 'RUB',
        availability: 'https://schema.org/InStock',
        ...(siteUrl ? { url: new URL(pageUrl, siteUrl).href } : {})
      }
    },
    ...(imageUrl ? { image: imageUrl } : {}),
    category
  };
}

async function main() {
  try {
    const clubs = [];
    let page = 1;
    let pages = 1;
    do {
      const response = await fetch(`${apiOrigin}/api/clubs?page=${page}&limit=48`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(7000)
      });
      if (!response.ok) throw new Error(`API вернул HTTP ${response.status}`);
      const payload = await response.json();
      clubs.push(...(payload.items || []));
      pages = Number(payload.pages || 1);
      page += 1;
      if (page > 1000) throw new Error('Слишком много страниц каталога для prerender');
    } while (page <= pages);

    const homeUrl = siteUrl ? new URL('/', siteUrl).href : '';
    let homeHtml = staticIndex;
    homeHtml = upsertTitle(homeHtml, 'Детские кружки и секции — поиск по возрасту и интересам | KidsConnect');
    homeHtml = upsertMeta(homeHtml, 'name', 'description', 'Найдите детские кружки и секции по возрасту, интересам и расположению. Сравните направления и стоимость, выберите занятие для ребёнка.');
    homeHtml = upsertMeta(homeHtml, 'property', 'og:title', 'KidsConnect — детские кружки и секции');
    homeHtml = upsertMeta(homeHtml, 'property', 'og:description', 'Поиск занятий для детей по возрасту, интересам, направлению и городу.');
    if (siteUrl) {
      homeHtml = upsertCanonical(homeHtml, homeUrl);
      homeHtml = upsertMeta(homeHtml, 'property', 'og:url', homeUrl);
      homeHtml = upsertMeta(homeHtml, 'property', 'og:image', new URL('/og-cover.svg', siteUrl).href);
    }
    homeHtml = addStructuredData(homeHtml, {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'Organization', name: 'KidsConnect', ...(siteUrl ? { url: siteUrl } : {}) },
        { '@type': 'WebSite', name: 'KidsConnect', ...(siteUrl ? { url: siteUrl } : {}), inLanguage: 'ru-RU' }
      ]
    });
    homeHtml = addFallback(homeHtml, '<main class="seo-fallback"><h1>Детские кружки и секции</h1><p>KidsConnect помогает родителям подобрать занятия для детей по возрасту, интересам, направлению, городу и стоимости.</p><p>Изучите карточки кружков, сравните условия и отправьте заявку на запись.</p><a href="/">Перейти в каталог кружков</a></main>');
    await writeFile(path.join(distDir, 'index.html'), homeHtml);

    for (const club of clubs) {
      const category = club.Category?.name || club.category?.name || 'Детский кружок';
      const title = `${club.title} — ${category} для детей в ${club.city} | KidsConnect`;
      const description = `${club.title}. ${club.description}`.replace(/\s+/g, ' ').slice(0, 290);
      const routePath = `/clubs/${club.id}`;
      const imagePath = club.image || '/og-cover.svg';
      const absoluteImage = siteUrl ? new URL(imagePath, siteUrl).href : imagePath;
      const canonical = siteUrl ? new URL(routePath, siteUrl).href : '';
      let html = upsertTitle(staticIndex, title);
      html = upsertMeta(html, 'name', 'description', description);
      html = upsertMeta(html, 'name', 'robots', 'index, follow');
      html = upsertMeta(html, 'property', 'og:type', 'article');
      html = upsertMeta(html, 'property', 'og:site_name', 'KidsConnect');
      html = upsertMeta(html, 'property', 'og:title', title);
      html = upsertMeta(html, 'property', 'og:description', description);
      html = upsertMeta(html, 'property', 'og:image', absoluteImage);
      html = upsertMeta(html, 'name', 'twitter:card', 'summary_large_image');
      html = upsertMeta(html, 'name', 'twitter:title', title);
      html = upsertMeta(html, 'name', 'twitter:description', description);
      html = upsertMeta(html, 'name', 'twitter:image', absoluteImage);
      if (canonical) {
        html = upsertCanonical(html, canonical);
        html = upsertMeta(html, 'property', 'og:url', canonical);
      }
      html = addStructuredData(html, buildCourseSchema(club, routePath, absoluteImage));
      html = addFallback(html, `<main class="seo-fallback"><article><p>${escapeHtml(category)} · ${escapeHtml(club.city)}</p><h1>${escapeHtml(club.title)}</h1><p>${escapeHtml(club.description)}</p><p>Адрес: ${escapeHtml(club.address)}, ${escapeHtml(club.city)}</p><p>Возраст: ${escapeHtml(club.ageFrom)}–${escapeHtml(club.ageTo)} лет · Стоимость: ${escapeHtml(club.price)} ₽ в месяц</p><a href="/">Вернуться в каталог KidsConnect</a></article></main>`);
      const outputDir = path.join(distDir, 'clubs', String(club.id));
      await mkdir(outputDir, { recursive: true });
      await writeFile(path.join(outputDir, 'index.html'), html);
    }

    console.log(`SEO prerender: создана главная страница и ${clubs.length} страниц кружков.`);
    if (!siteUrl) console.warn('PUBLIC_SITE_URL не задан: перед production-сборкой укажите публичный домен для абсолютных canonical и Open Graph URL.');
  } catch (error) {
    console.warn(`SEO prerender пропущен: ${error.message}`);
    console.warn('Запустите backend перед сборкой, чтобы сгенерировать HTML-страницы кружков для поисковых роботов.');
  }
}

await main();
