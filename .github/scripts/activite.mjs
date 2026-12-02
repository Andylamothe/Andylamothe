// Dessine assets/activite-{dark,light}.svg : contributions par semaine sur un an.
// Usage : node .github/scripts/activite.mjs [utilisateur]   (aucune dépendance)
import { writeFileSync } from 'node:fs';

const USER = process.argv[2] ?? process.env.GITHUB_REPOSITORY_OWNER ?? 'Andylamothe';
const THEMES = {
  dark: { bar: '#5a98de', ink: '#f0f6fc', muted: '#9198a1', line: '#3d444d' },
  light: { bar: '#2f6fb5', ink: '#1f2328', muted: '#59636e', line: '#d1d9e0' },
};

// Le calendrier public suffit : pas de jeton à fournir.
const res = await fetch(`https://github.com/users/${USER}/contributions`, {
  headers: { 'User-Agent': 'profile-readme', 'Accept-Language': 'en' },
});
if (!res.ok) throw new Error(`Calendrier GitHub : HTTP ${res.status}`);
const html = await res.text();

const dates = new Map();
for (const [tag] of html.matchAll(/<td[^>]*data-date=[^>]*>/g)) {
  dates.set(tag.match(/\sid="([^"]+)"/)?.[1], tag.match(/data-date="([^"]+)"/)[1]);
}
const days = [];
for (const [, id, label] of html.matchAll(/<tool-tip[^>]*\sfor="([^"]+)"[^>]*>([^<]*)</g)) {
  if (!dates.has(id)) continue;
  const n = Number(label.match(/^\s*([\d,]+) contribution/)?.[1].replace(/,/g, '') ?? 0);
  days.push({ date: dates.get(id), n });
}
// Mieux vaut garder l'ancien graphique que d'en publier un vide.
if (days.length < 360) throw new Error(`Calendrier illisible : ${days.length} jours trouvés`);
days.sort((a, b) => a.date.localeCompare(b.date));

const weeks = [];
for (let i = 0; i < days.length; i += 7) {
  const w = days.slice(i, i + 7);
  weeks.push({ date: w[0].date, n: w.reduce((s, d) => s + d.n, 0) });
}
const total = weeks.reduce((s, w) => s + w.n, 0);
const max = Math.max(1, ...weeks.map((w) => w.n));
const peak = weeks.findIndex((w) => w.n === max);
const month = (d) => new Intl.DateTimeFormat('fr-CA', { month: 'short', timeZone: 'UTC' }).format(new Date(d));

const W = 1200, BASE = 310, PLOT = 170, step = W / weeks.length, bw = step - 5;
const title = `${total} contributions en un an`;
let last = '', lastX = -999;
const months = weeks.map((w, i) => {
  const m = w.date.slice(0, 7), x = i * step + 2.5;
  if (m === last) return '';
  last = m;
  if (x - lastX < 85 || x > W - 60) return '';
  lastX = x;
  return `<text x="${x.toFixed(1)}" y="346">${month(w.date)}</text>`;
}).join('');
const bars = weeks.map((w, i) => {
  const x = i * step + 2.5, h = (w.n / max) * PLOT, r = Math.min(4, h);
  return h ? `<path d="M${x.toFixed(1)} ${BASE}v${(r - h).toFixed(1)}q0 ${-r} ${r} ${-r}h${(bw - 2 * r).toFixed(1)}q${r} 0 ${r} ${r}V${BASE}z"/>` : '';
}).join('');
const px = peak * step + step / 2;
const anchor = px < 120 ? 'start' : px > W - 120 ? 'end' : 'middle';

for (const [name, t] of Object.entries(THEMES)) {
  writeFileSync(`assets/activite-${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 360" width="${W}" height="360" role="img" aria-label="${title}, semaine la plus active : ${max}" font-family="-apple-system,'Segoe UI',Helvetica,Arial,sans-serif">
<text x="2" y="38" font-size="36" font-weight="600" fill="${t.ink}">${title}</text>
<text x="2" y="76" font-size="26" fill="${t.muted}">Total par semaine</text>
<g fill="${t.bar}">${bars}</g>
<path d="M0 ${BASE + 0.5}H${W}" stroke="${t.line}"/>
<text x="${px.toFixed(1)}" y="${BASE - PLOT - 12}" font-size="26" font-weight="600" text-anchor="${anchor}" fill="${t.ink}">${max}</text>
<g font-size="24" fill="${t.muted}">${months}</g>
</svg>
`);
}
console.log(title, '| max', max, '| semaines', weeks.length);
