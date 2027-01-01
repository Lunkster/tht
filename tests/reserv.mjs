// Reservläget (reserv.js): adressfrågan, rätt server, spärr mot skrivning och vägen tillbaka.
// Fungerar även mot systerapparna: APP=filmstatistik|darttranare|ordgruvan PORT=… node reserv.mjs
import { chromium } from 'playwright';
const APP = process.env.APP ?? 'tht', URL0 = `http://localhost:${process.env.PORT ?? 8765}/`;
const HOST = 'https://server.exempel.ts.net:1234';
let fel = 0; const koll = (n, ok, x = '') => { if (!ok) fel++; console.log(ok ? 'ok ' : 'FEL', n, ok ? '' : x); };
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', deviceScaleFactor: 2 });
const jwt = (x) => 'a.' + Buffer.from(JSON.stringify(x)).toString('base64url') + '.c';
let lage = 'ok'; const anrop = [];
await c.route((u) => !u.href.startsWith(URL0), async (r) => {
  const q = r.request(), u = new URL(q.url());
  if (!/supabase|ts\.net/.test(u.hostname)) return r.abort();
  anrop.push([q.method(), u.origin, u.pathname + u.search]);
  if (lage === 'nere') return r.abort();
  if (lage === 'hang') return;   // aldrig svar
  const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: h });
  let d = [];
  if (u.pathname.includes('/auth/')) d = { access_token: jwt({ sub: 'x', app_metadata: { roll: 'admin' } }), refresh_token: 'r', expires_at: 4e9 };
  else if (/anvandare$/.test(u.pathname)) d = [{ namn: 'Henrik' }];
  else if (/spelare$/.test(u.pathname)) d = [{ id: 1, namn: 'Anna', ordning: 1, anvandare: 'x' }, { id: 2, namn: 'Bo', ordning: 2, anvandare: null }];
  else if (/v_topplista$/.test(u.pathname)) d = [{ spelare_id: 1, namn: 'Anna', planer: 2, totalpoang: 80, snitt: 40, basta_runda: 50, flest_ord: 9, langsta_ord: 'grunka' }];
  else if (/kolla_pin$/.test(u.pathname)) d = true;
  return r.fulfill({ status: 200, headers: h, contentType: 'application/json', body: JSON.stringify(d) });
});
const p = await c.newPage(); const sidfel = [];
p.on('pageerror', (e) => sidfel.push(e.message));
const vila = (ms = 500) => p.waitForTimeout(ms);
// vanligt läge
await p.goto(URL0); await vila();
koll('vanligt läge: ingen rad', await p.locator('.reserv').count() === 0);
koll('vanligt läge: aldrig reserven', anrop.every((a) => a[1].includes('supabase.co')));
// utan adress
anrop.length = 0;
await p.goto(URL0 + '?reserv=1'); await vila();
koll('frågar efter adressen', await p.locator('#reservadress').isVisible());
koll('inga anrop utan adress', anrop.length === 0, JSON.stringify(anrop));
koll('appen väntar', !await p.locator('main').isVisible());
await p.screenshot({ path: `${APP}-fraga.png` });
for (const fult of ['https://ond.example.com', 'http://server.exempel.ts.net', 'https://a:b@server.exempel.ts.net']) {
  await p.fill('#reservadress', fult); await p.press('#reservadress', 'Enter'); await vila(100);
  koll(`nekar ${fult}`, await p.evaluate(() => localStorage.getItem('reserv-adress')) === null);
}
await p.fill('#reservadress', HOST.slice(8)); await p.press('#reservadress', 'Enter'); await vila(900);
koll('sparar adressen', await p.evaluate(() => localStorage.getItem('reserv-adress')) === HOST);
koll('raden syns', await p.locator('.reserv').isVisible()); koll('formuläret borta', !await p.locator('#reservadress').isVisible());
// inloggning
if (APP === 'filmstatistik') { await p.fill('#kod', 'x'); await p.click('#login button'); }
if (APP === 'darttranare') { await p.fill('#epost', 'a@exempel.se'); await p.fill('#kod', 'x'); await p.click('#loginform button'); }
if (APP === 'ordgruvan') { await p.click('#plList button'); await p.fill('#pin', '1234'); await p.click('#loginBtn'); }
if (APP === 'tht') { await p.evaluate(() => { location.hash = '#/mata'; }); await p.waitForSelector('#kod'); await p.fill('#kod', 'x'); await p.click('#login button'); }
await vila(900);
if (APP === 'tht') { await p.evaluate(() => { location.hash = '#/nyheter'; }); await vila(); }
koll('alla anrop till reserven', anrop.length > 0 && anrop.every((a) => a[1] === HOST), JSON.stringify(anrop.filter((a) => a[1] !== HOST)));
const nycklar = await p.evaluate(() => Object.keys(localStorage));
if (APP !== 'ordgruvan') koll('egen inloggning', nycklar.some((k) => k.endsWith('-session-reserv')) && !nycklar.some((k) => k.endsWith('-session')), nycklar.join());
await p.screenshot({ path: `${APP}-reserv.png` });
koll('ingen sidledsscroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
// skrivning stoppas i appen
anrop.length = 0;
if (APP === 'ordgruvan') {
  koll('spela är avstängt', await p.locator('#play').isDisabled());
  await p.click('#byt'); await p.fill('#newName', 'Ny'); await p.fill('#newPin', '1234'); await p.click('#newBtn'); await vila(200);
  koll('ny spelare nekas', (await p.locator('#newErr').innerText()).includes('går bara att läsa'));
} else {
  const f = await p.evaluate(async (app) => {
    const l = await import(performance.getEntriesByType('resource').map((x) => x.name).find((x) => /\/lib\.js/.test(x))), ut = [];
    const t = async (g) => { try { await g(); ut.push('gick'); } catch (e) { ut.push(e.message); } };
    if (l.write) await t(() => l.write('POST', 'x', {}));
    await t(() => l.rpc('spara_spel', {}));
    if (l.lagring) { await t(() => l.lagring('POST', 'x', '')); }
    return ut;
  }, APP);
  koll('skrivning nekas', f.every((x) => x.includes('går bara att läsa')), f.join());
  if (APP === 'darttranare') {
    const k = await p.evaluate(async () => { const l = await import(performance.getEntriesByType('resource').map((x) => x.name).find((x) => /\/lib\.js/.test(x))); l.laggIKo({ id: 'spel1' }); await l.skickaKo(); return l.ko().length; });
    koll('färdigt spel ligger kvar i kön', k === 1);
  }
}
koll('inget skrivet', !anrop.some((a) => a[0] !== 'GET' && !/auth|kolla_pin|LASER/.test(a[2])), JSON.stringify(anrop));
// servern svarar inte
lage = 'nere'; await p.reload(); await vila(900);
if (APP === 'filmstatistik' || APP === 'darttranare') { /* inloggad: sidan hämtar själv */ }
if (APP === 'tht') { await p.evaluate(() => { location.hash = '#/ar'; }); await vila(); }
koll('säger att reserven inte nås', (await p.locator('.reserv-status').innerText()).startsWith('Når inte reserven'));
await p.screenshot({ path: `${APP}-nere.png` });
lage = 'hang'; await p.reload(); await vila(4600);
koll('säger att den väntar', (await p.locator('.reserv-status').innerText()).startsWith('Väntar på reserven'));
// tillbaka
lage = 'ok'; anrop.length = 0;
await p.click('.reserv-knappar a'); await vila(900);
koll('tillbaka: raden borta', await p.locator('.reserv').count() === 0);
koll('tillbaka: vanliga databasen', anrop.every((a) => a[1].includes('supabase.co')));
await p.goto(URL0); await vila(); koll('fortsatt vanligt läge', await p.locator('.reserv').count() === 0);
koll('inga sidfel', sidfel.length === 0, sidfel.join(' | '));
console.log(APP, 'fel:', fel); await b.close();
