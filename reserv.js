// Reserv om Supabase ligger nere: en skrivskyddad kopia av databasen som bara nås via Tailscale.
// ?reserv=1 i webbadressen slår på den, ?reserv=0 stänger av. Valet gäller bara den här appen på den här enheten.
// Reservens adress ska ALDRIG stå i repot: appen frågar efter den och sparar den på enheten. Den läses aldrig
// ur en länk, annars skulle en länk kunna skicka koden till någon annans server.
// Filen är likadan i flera appar på lunkster.github.io – bara APP och INFO skiljer.
const APP = 'tht';
const INFO = 'Inget går att spara.';
const ORDINARIE = 'https://nlvgisjssbjethumvgdz.supabase.co';
const ADRESS_KEY = 'reserv-adress';   // delas av alla appar på lunkster.github.io

const las = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const spara = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true; } catch { return false; } };

export const reserv = (() => {
  const v = new URLSearchParams(location.search).get('reserv');
  if (v === '1') spara(`${APP}-reserv`, '1');
  if (v === '0') spara(`${APP}-reserv`, null);
  return v === '1' || (v !== '0' && las(`${APP}-reserv`) === '1');
})();
const adress = reserv ? las(ADRESS_KEY) : null;
export const saknarAdress = reserv && !adress;   // appen väntar med att starta tills adressen är angiven
export const SUPABASE_URL = reserv ? adress : ORDINARIE;
export const sessionsnyckel = (namn) => (reserv ? `${namn}-reserv` : namn);   // egen inloggning i reserven

const NAR_INTE = 'Når inte reserven. Kontrollera att Tailscale är på och att webbläsaren får använda det lokala nätverket.';
const VANTAR = 'Väntar på reserven. Tillåt åtkomst till lokalt nätverk om webbläsaren frågar, och kontrollera att Tailscale är på.';

// fetch mot databasen. I reservläge syns det i raden överst när servern inte svarar.
export async function hamta(url, val) {
  if (!reserv) return fetch(url, val);
  const t = setTimeout(() => status(VANTAR), 4000);
  try {
    const svar = await fetch(url, val);
    status('');
    return svar;
  } catch {
    status(NAR_INTE);
    throw Object.assign(new TypeError(NAR_INTE), { natfel: true });
  } finally { clearTimeout(t); }
}
// Anropas först i allt som skriver: stoppar i appen i stället för att servern nekar.
export function stoppaSkrivning() {
  if (reserv) throw Object.assign(new Error('Reserven går bara att läsa. Inget sparades.'), { reserv: true });
}
export const loginFel = () => (reserv ? NAR_INTE : 'Når inte databasen – försök igen om en stund.');

function sattAdress(txt) {
  let u;
  try { u = new URL(/^[a-z]+:\/\//i.test(txt.trim()) ? txt.trim() : `https://${txt.trim()}`); } catch { return false; }
  if (u.protocol !== 'https:' || !u.hostname.endsWith('.ts.net') || u.username || u.password) return false;
  if (u.origin !== adress) spara(`${APP}-session-reserv`, null);   // annan server – logga in på nytt
  return spara(ADRESS_KEY, u.origin);
}

// ---------- raden överst ----------
let rad = null;
function status(txt) { const s = rad.querySelector('.reserv-status'); s.textContent = txt; s.hidden = !txt; }
if (reserv) {
  rad = document.createElement('section');
  rad.className = 'reserv';
  rad.setAttribute('aria-label', 'Reservläge');
  rad.innerHTML = `
    <p><strong>Reserv.</strong> Du ser en kopia som kan vara upp till en vecka gammal. ${INFO}</p>
    <p class="reserv-status" role="status" hidden></p>
    <form class="reserv-form" hidden>
      <label for="reservadress">Reservens adress</label>
      <input id="reservadress" type="text" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" placeholder="https://….ts.net:port" required>
      <button type="submit">Spara adressen</button>
      <small>Adressen sparas bara på den här enheten.</small>
    </form>
    <p class="reserv-knappar"><a href="?reserv=0">Tillbaka till vanliga</a><button type="button">Byt adress</button></p>`;
  const main = document.querySelector('main');
  main.before(rad);
  const form = rad.querySelector('form'), falt = form.querySelector('input'), byt = rad.querySelector('.reserv-knappar button');
  const visa = () => { form.hidden = false; byt.hidden = true; falt.value = adress ?? ''; };
  byt.onclick = () => { visa(); falt.focus(); };
  form.onsubmit = (e) => {
    e.preventDefault();
    if (sattAdress(falt.value)) location.reload();
    else status('Adressen ska börja med https:// och sluta med .ts.net, eventuellt följt av ett portnummer.');
  };
  if (saknarAdress) { visa(); main.hidden = true; main.style.display = 'none'; }
}
