// Builds crawlable pages for search engines from the site's public data:
//   /o/<slug>/            one page per organization (about, upcoming events, link to the full page)
//   /fundraisers/<town>/  one page per town
// and rewrites sitemap.xml. Run by .github/workflows/seo.yml every night. Usage: node scripts/build-seo.mjs [data.json]
import fs from 'node:fs';
const SITE = 'https://hometownmatch.org';
const cfg = fs.readFileSync('config.js', 'utf8');
const URL_ = cfg.match(/url:\s*"([^"]+)"/)[1], KEY = cfg.match(/key:\s*"([^"]+)"/)[1];
const get = async t => { const r = await fetch(`${URL_}/rest/v1/${t}`, { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } }); if (!r.ok) throw new Error(t + ' ' + r.status); return r.json(); };
let orgs, listings, businesses = [], pledges = [], confirmations = [];
if (process.argv[2]) ({ orgs, listings, businesses = [], pledges = [], confirmations = [] } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')));
else { orgs = await get('org_profiles?select=owner,slug,name,town,zip,about,logo_url,cover_url,website,facebook,instagram,updated_at&order=name'); listings = await get('listings?select=id,owner,kind,org,town,title,details,event_date,time,venue,status,etype,image_url&kind=eq.event&order=event_date');
  try { businesses = await get('business_profiles?select=owner,slug,name,town,zip,about,logo_url,address,phone,website,facebook,instagram,hours&page_public=eq.true&slug=not.is.null&order=name'); pledges = await get('pledges?select=id,owner,listing_id,item,manual&manual=eq.false&limit=5000'); confirmations = await get('confirmations?select=pledge_id&limit=5000'); } catch (e) { console.log('business pages skipped: ' + e.message) } }
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slug = t => String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const cap = t => String(t || '').replace(/\b\w/g, c => c.toUpperCase());
const today = new Date().toISOString().slice(0, 10);
const short = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t };
const fmt = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const tm = t => { const m = String(t || '').match(/^(\d{1,2}):(\d{2})$/); if (!m) return t || ''; const h = +m[1]; return (h % 12 || 12) + ':' + m[2] + (h < 12 ? ' AM' : ' PM') };
const ymd = s => /^\d{4}-\d{2}-\d{2}/.test(s || '') ? s.slice(0, 10) : '';
const upcoming = l => l.status !== 'done' && ymd(l.event_date) >= today;
const CSS = fs.readFileSync('privacy/index.html', 'utf8').match(/<style>[\s\S]*?<\/style>/)[0].replace('h1,h2,h3,h4,.hn{font-family:Poppins,Figtree,system-ui,sans-serif;font-weight:600}.hn{display:flex;flex-direction:column;line-height:1.05}.hn small{font:600 12px Inter,system-ui,sans-serif;opacity:.7;margin-top:3px}@media(max-width:600px){.hn small{font-size:10px}}</style>', '.ev{border:1px solid var(--rule);border-radius:14px;padding:14px 18px;margin:12px 0}.ev h3{margin:0 0 4px;font:700 19px Figtree,Inter,sans-serif}.btn{display:inline-block;background:#0a5cff;color:#fff!important;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:700;margin:8px 8px 8px 0}.logo{width:84px;height:84px;object-fit:contain;border:1px solid var(--rule);border-radius:16px;padding:6px;float:right;margin:0 0 12px 16px;background:#fff}</style>');
const page = ({ path, title, desc, body, ld, image }) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE}${path}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}${path}"><meta property="og:image" content="${esc(image || SITE + '/share.jpg')}">
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#0a5cff"><link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192"><link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Poppins:wght@600&family=Figtree:wght@700;800&family=Inter:wght@400;600&display=swap" rel="stylesheet">
${CSS}<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script></head><body>
<header><a href="/"><img src="/icon-192.png" width="34" height="34" alt=""><span class="hn">Hometown Match<small>Fundraising Powered by Your Community</small></span></a></header><main>${body}</main>
<footer>Hometown Match · People helping people through fundraising · <a href="/">Home</a> · <a href="/for-businesses/">For businesses</a></footer></body></html>`;
const write = (p, h) => { fs.mkdirSync(p.replace(/^\//, ''), { recursive: true }); fs.writeFileSync(p.replace(/^\//, '') + '/index.html', h) };
const evCard = l => `<div class="ev"><h3>${esc(l.title)}</h3><div>${esc(fmt(ymd(l.event_date)))}${l.time ? ' · ' + esc(tm(l.time)) : ''}${l.venue ? ' · ' + esc(l.venue) : ''}</div>${l.details ? `<p>${esc(short(l.details, 220))}</p>` : ''}<a href="/#l-${esc(l.id)}">See what they need and how to help →</a></div>`;
const evLd = (l, o) => ({ '@type': 'Event', name: l.title, startDate: ymd(l.event_date), eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', location: { '@type': 'Place', name: l.venue || l.town, address: { '@type': 'PostalAddress', addressLocality: cap(l.town), addressRegion: 'PA' } }, organizer: { '@type': 'Organization', name: o.name, url: `${SITE}/o/${o.slug}/` }, description: short(l.details || `${l.title}, a fundraiser for ${o.name}.`, 300), url: `${SITE}/#l-${l.id}`, ...(l.image_url ? { image: l.image_url } : {}) });
const urls = [['/', 1.0], ['/how-it-works/', .9], ['/for-businesses/', .8], ['/thank-you-cards/', .8], ['/privacy/', .3], ['/terms/', .3]];
const towns = new Map();
for (const o of orgs.filter(o => o.slug && o.name)) {
  const evs = listings.filter(l => l.owner === o.owner && upcoming(l)), town = cap(o.town), p = `/o/${o.slug}/`;
  const t = town ? `${town} fundraisers` : 'fundraisers';
  const desc = short(`${o.name}${town ? ' in ' + town + ', PA' : ''}. ${o.about || 'A local organization raising money with help from local businesses and volunteer families.'}`, 158);
  const body = `${o.logo_url ? `<img class="logo" src="${esc(o.logo_url)}" alt="${esc(o.name)} logo">` : ''}<h1>${esc(o.name)}</h1><p class="meta">${esc(town)}${o.zip ? ', PA ' + esc(o.zip) : ''} · Fundraising on Hometown Match</p>
${o.about ? o.about.split(/\n+/).filter(x => x.replace(/[\s\u200b]/g, '')).map(x => `<p>${esc(x)}</p>`).join('') : ''}
<h2>Upcoming ${esc(t)}</h2>${evs.length ? evs.map(evCard).join('') : `<p>No fundraisers are posted right now. Check back soon, or follow ${esc(o.name)} on Hometown Match.</p>`}
<h2>Help ${esc(o.name)}</h2><p>Local businesses can donate goods, prizes, services or sponsorship, and families can volunteer. Every gift is thanked publicly.</p>
<a class="btn" href="/#org-${esc(o.slug)}">Open ${esc(o.name)} on Hometown Match</a><a class="btn" style="background:#101828" href="/#signup-business">Business? Sign up free</a>
${[o.website && ['Website', o.website], o.facebook && ['Facebook', o.facebook], o.instagram && ['Instagram', o.instagram]].filter(Boolean).map(([n, u]) => `<p><a rel="noopener" href="${esc(u)}">${n}</a></p>`).join('')}`;
  const ld = { '@context': 'https://schema.org', '@graph': [{ '@type': 'Organization', name: o.name, url: SITE + p, ...(o.logo_url ? { logo: o.logo_url } : {}), ...(o.about ? { description: short(o.about, 300) } : {}), address: { '@type': 'PostalAddress', addressLocality: town, addressRegion: 'PA', postalCode: o.zip || undefined }, sameAs: [o.website, o.facebook, o.instagram].filter(Boolean) }, ...evs.map(l => evLd(l, o))] };
  write(p, page({ path: p, title: `${o.name}${town ? ' · ' + town + ', PA' : ''} | Hometown Match`, desc, body, ld, image: o.cover_url || o.logo_url }));
  urls.push([p, .7]);
  if (town) { const k = slug(town); if (!towns.has(k)) towns.set(k, { town, orgs: [], evs: [] }); const g = towns.get(k); g.orgs.push(o); g.evs.push(...evs.map(l => [l, o])) }
}
for (const [k, g] of towns) {
  const p = `/fundraisers/${k}/`;
  const body = `<h1>Fundraisers in ${esc(g.town)}, PA</h1><p class="meta">Schools, teams and clubs raising money with local businesses and volunteer families</p>
<h2>Organizations</h2><ul>${g.orgs.map(o => `<li><a href="/o/${esc(o.slug)}/">${esc(o.name)}</a></li>`).join('')}</ul>
<h2>Upcoming fundraisers</h2>${g.evs.length ? g.evs.map(([l, o]) => evCard(l).replace('</div>', ` · <a href="/o/${esc(o.slug)}/">${esc(o.name)}</a></div>`)).join('') : '<p>No fundraisers are posted right now.</p>'}
<h2>How it works</h2><p>Organizations post what they need. Local businesses pledge goods, prizes, services or sponsorship in a few taps, and families sign up to volunteer. Every gift is thanked publicly.</p>
<a class="btn" href="/">Open Hometown Match</a><a class="btn" style="background:#101828" href="/#signup-business">Business? Sign up free</a>`;
  const ld = { '@context': 'https://schema.org', '@graph': [{ '@type': 'ItemList', name: `Fundraisers in ${g.town}, PA`, itemListElement: g.orgs.map((o, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/o/${o.slug}/`, name: o.name })) }, ...g.evs.map(([l, o]) => evLd(l, o))] };
  write(p, page({ path: p, title: `Fundraisers in ${g.town}, PA | Hometown Match`, desc: short(`Upcoming fundraisers and local organizations in ${g.town}, PA: ${g.orgs.map(o => o.name).join(', ')}.`, 158), body, ld }));
  urls.push([p, .7]);
}
// One page per business that turned on "Show my page on the web": what they do and the causes they have helped.
const confirmed = new Set(confirmations.map(c => c.pledge_id)), lById = new Map(listings.map(l => [l.id, l]));
for (const b of businesses.filter(b => b.slug && b.name)) {
  const p = `/b/${b.slug}/`, town = cap(b.town);
  const gifts = pledges.filter(x => x.owner === b.owner && confirmed.has(x.id) && lById.has(x.listing_id)).map(x => ({ x, l: lById.get(x.listing_id) }));
  const causes = [...new Set(gifts.map(({ l }) => l.org))];
  const desc = short(`${b.name}${town ? ' in ' + town + ', PA' : ''}. ${b.about || 'A local business that gives back to the community.'}`, 158);
  const facts = [b.address && ['Address', esc(b.address) + (town ? ', ' + esc(town) : '')], b.phone && ['Phone', esc(b.phone)], b.hours && ['Hours', esc(b.hours)], b.website && ['Website', `<a rel="noopener" href="${esc(b.website)}">${esc(b.website.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a>`], b.facebook && ['Facebook', `<a rel="noopener" href="${esc(b.facebook)}">Facebook page</a>`], b.instagram && ['Instagram', `<a rel="noopener" href="${esc(b.instagram)}">Instagram</a>`]].filter(Boolean);
  const body = `${b.logo_url ? `<img class="logo" src="${esc(b.logo_url)}" alt="${esc(b.name)} logo">` : ''}<h1>${esc(b.name)}</h1><p class="meta">${esc(town)}${b.zip ? ', PA ' + esc(b.zip) : ''} · Local business giving back through Hometown Match</p>
${b.about ? b.about.split(/\n+/).filter(x => x.replace(/[\s\u200b]/g, '')).map(x => `<p>${esc(x)}</p>`).join('') : ''}
<h2>Causes supported</h2>${gifts.length ? `<ul>${gifts.map(({ x, l }) => `<li><b>${esc(l.title)}</b> · ${esc(l.org)}${x.item ? ' · ' + esc(x.item) : ''}</li>`).join('')}</ul>` : '<p>Gifts will be listed here as organizers confirm them.</p>'}
${facts.length ? `<h2>Visit</h2>${facts.map(([k, v]) => `<p><b>${k}:</b> ${v}</p>`).join('')}` : ''}
<a class="btn" href="/#biz-${esc(b.owner)}">See ${esc(b.name)} on Hometown Match</a><a class="btn" style="background:#101828" href="/#fundraisers">Local fundraisers</a>`;
  const ld = { '@context': 'https://schema.org', '@type': 'LocalBusiness', name: b.name, url: SITE + p, ...(b.logo_url ? { logo: b.logo_url, image: b.logo_url } : {}), ...(b.about ? { description: short(b.about, 300) } : {}), ...(b.phone ? { telephone: b.phone } : {}), address: { '@type': 'PostalAddress', ...(b.address ? { streetAddress: b.address } : {}), addressLocality: town, addressRegion: 'PA', postalCode: b.zip || undefined }, sameAs: [b.website, b.facebook, b.instagram].filter(Boolean) };
  write(p, page({ path: p, title: `${b.name}${town ? ' · ' + town + ', PA' : ''} | Hometown Match`, desc, body, ld, image: b.logo_url }));
  urls.push([p, .6]);
}
fs.writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, pr]) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod><priority>${pr}</priority></url>`).join('\n')}\n</urlset>\n`);
console.log(`built ${orgs.length} organization pages, ${towns.size} town pages, ${businesses.length} business pages`);
