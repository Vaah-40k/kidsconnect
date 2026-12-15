import { Router } from 'express';
import { Club } from '../models/index.js';

const router = Router();

function getSiteUrl(req) {
  const configured = process.env.PUBLIC_SITE_URL?.trim();
  const fallback = `${req.protocol}://${req.get('host')}`;
  return (configured || fallback).replace(/\/+$/, '');
}

function escapeXml(value) {
  return String(value).replace(/[<>&'"]/g, character => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;'
  })[character]);
}

router.get('/robots.txt', (req, res) => {
  const siteUrl = getSiteUrl(req);
  res.type('text/plain').set('Cache-Control', 'public, max-age=3600').send([
    'User-agent: *',
    'Allow: /',
    'Disallow: /account',
    'Disallow: /admin',
    'Disallow: /login',
    'Disallow: /register',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    ''
  ].join('\n'));
});

router.get('/sitemap.xml', async (req, res, next) => {
  try {
    const siteUrl = getSiteUrl(req);
    const clubs = await Club.findAll({
      where: { isActive: true },
      attributes: ['id', 'updatedAt'],
      order: [['updatedAt', 'DESC']]
    });
    const urls = [
      `<url><loc>${escapeXml(`${siteUrl}/`)}</loc><changefreq>daily</changefreq><priority>1.0</priority></url>`,
      ...clubs.map(club => {
        const lastmod = club.updatedAt ? new Date(club.updatedAt).toISOString() : null;
        return `<url><loc>${escapeXml(`${siteUrl}/clubs/${club.id}`)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}<changefreq>weekly</changefreq><priority>0.8</priority></url>`;
      })
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`;
    res.type('application/xml').set('Cache-Control', 'public, max-age=900').send(xml);
  } catch (error) { next(error); }
});

export default router;
