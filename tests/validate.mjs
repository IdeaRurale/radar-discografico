// Validatore senza dipendenze di data/current.json e data/archive.json.
// Uso: node tests/validate.mjs        (esce con codice 1 se ci sono errori)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/, DATE = /^\d{4}-\d{2}-\d{2}$/, ACCENT = /^#[0-9A-Fa-f]{6}$/;
const SPOTIFY = /^https:\/\/open\.spotify\.com\/(album|search)\/.+/, COVER = /^https:\/\/(i\.scdn\.co|coverartarchive\.org)\/.+/;
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/, PHONE = /\+?\d[\d\s().-]{8,}\d/;

const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const validDate = s => DATE.test(s) && !isNaN(Date.parse(s + "T00:00:00Z")) && new Date(s + "T00:00:00Z").toISOString().startsWith(s);

function checkText(errors, where, v, max, required = true) {
  if (v == null || v === "") { if (required) errors.push(`${where}: obbligatorio`); return; }
  if (typeof v !== "string") return errors.push(`${where}: deve essere testo`);
  if (v.length > max) errors.push(`${where}: ${v.length} caratteri, massimo ${max}`);
  if (EMAIL.test(v) || PHONE.test(v)) errors.push(`${where}: sembra contenere un dato personale (email o telefono)`);
}

export function checkAlbum(a, where, errors, warnings) {
  if (!a || typeof a !== "object") return errors.push(`${where}: manca`);
  if (!ID.test(a.id || "")) errors.push(`${where}.id: slug minuscolo con trattini`);
  if (!validDate(a.date || "")) errors.push(`${where}.date: data YYYY-MM-DD valida`);
  checkText(errors, `${where}.artist`, a.artist, 60); checkText(errors, `${where}.title`, a.title, 80);
  checkText(errors, `${where}.genre`, a.genre, 40); checkText(errors, `${where}.review`, a.review, 84); checkText(errors, `${where}.curiosity`, a.curiosity, 72);
  if (!Number.isInteger(a.year) || a.year < 1900 || a.year > 2100) errors.push(`${where}.year: intero tra 1900 e 2100`);
  if (!ACCENT.test(a.accent || "")) errors.push(`${where}.accent: colore #RRGGBB`);
  if (!SPOTIFY.test(a.spotify_url || "")) errors.push(`${where}.spotify_url: URL open.spotify.com/album/... (o /search/...)`);
  else if (/\/search\//.test(a.spotify_url)) warnings.push(`${where}.spotify_url: e una ricerca; con un URL /album/ il widget trova da solo la copertina`);
  if (a.cover_url != null && !COVER.test(a.cover_url)) errors.push(`${where}.cover_url: null oppure https://i.scdn.co/... o https://coverartarchive.org/...`);
  const extra = Object.keys(a).filter(k => !["id", "date", "artist", "title", "year", "genre", "spotify_url", "cover_url", "accent", "review", "curiosity"].includes(k));
  if (extra.length) errors.push(`${where}: campi non previsti: ${extra.join(", ")}`);
}

export function validate(current, archive) {
  const errors = [], warnings = [];
  if (current.schema_version !== 1) errors.push("current.schema_version deve essere 1");
  if (isNaN(Date.parse(current.updated_at))) errors.push("current.updated_at: data-ora ISO 8601");
  checkAlbum(current.album_of_the_day, "album_of_the_day", errors, warnings);
  const f = current.friday_releases || {};
  if (!validDate(f.week_of || "")) errors.push("friday_releases.week_of: data valida");
  else if (new Date(f.week_of + "T00:00:00Z").getUTCDay() !== 5) warnings.push("friday_releases.week_of non e un venerdi");
  const items = Array.isArray(f.items) ? f.items : (errors.push("friday_releases.items: deve essere una lista"), []);
  if (items.length > 8) errors.push("friday_releases.items: massimo 8");
  const seen = new Set();
  items.forEach((x, i) => {
    const w = `friday_releases.items[${i}]`;
    if (!ID.test(x.id || "")) errors.push(`${w}.id: slug`);
    checkText(errors, `${w}.artist`, x.artist, 40); checkText(errors, `${w}.title`, x.title, 50); checkText(errors, `${w}.genre`, x.genre, 40, false);
    if (!SPOTIFY.test(x.spotify_url || "")) errors.push(`${w}.spotify_url non valido`);
    const k = norm(x.artist) + "|" + norm(x.title);
    if (seen.has(k) || seen.has(x.id)) errors.push(`${w}: duplicato nella stessa selezione`);
    seen.add(k); seen.add(x.id);
  });
  const recent = Array.isArray(current.recent) ? current.recent : (errors.push("recent: deve essere una lista"), []);
  if (recent.length > 3) errors.push("recent: massimo 3");
  recent.forEach((x, i) => {
    const w = `recent[${i}]`;
    if (!ID.test(x.id || "")) errors.push(`${w}.id: slug`);
    if (!validDate(x.date || "")) errors.push(`${w}.date: data valida`);
    checkText(errors, `${w}.artist`, x.artist, 40); checkText(errors, `${w}.title`, x.title, 50);
    if (!SPOTIFY.test(x.spotify_url || "")) errors.push(`${w}.spotify_url non valido`);
  });
  // archivio: nessun duplicato
  if (archive.schema_version !== 1) errors.push("archive.schema_version deve essere 1");
  const albums = Array.isArray(archive.albums) ? archive.albums : (errors.push("archive.albums: deve essere una lista"), []);
  const ids = new Map(), pairs = new Map(), dates = new Map();
  albums.forEach((a, i) => {
    checkAlbum(a, `archive.albums[${i}]`, errors, warnings);
    const p = norm(a.artist) + "|" + norm(a.title);
    for (const [m, k, label] of [[ids, a.id, "id"], [pairs, p, "artista+titolo"], [dates, a.date, "data"]]) {
      if (m.has(k)) errors.push(`archive.albums[${i}]: ${label} duplicato con albums[${m.get(k)}] (${k})`); else m.set(k, i);
    }
  });
  const cur = current.album_of_the_day;
  if (cur && !ids.has(cur.id)) errors.push("l'album del giorno non e presente in archive.json");
  else if (cur) { const a = albums[ids.get(cur.id)]; if (JSON.stringify(a) !== JSON.stringify(cur)) errors.push("l'album del giorno differisce dalla voce in archive.json"); }
  recent.forEach((x, i) => { if (!ids.has(x.id)) errors.push(`recent[${i}]: ${x.id} non e in archive.json`); if (cur && x.id === cur.id) errors.push(`recent[${i}]: e l'album di oggi`); });
  return { errors, warnings };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const read = p => JSON.parse(readFileSync(new URL("../data/" + p, import.meta.url), "utf8"));
  let result;
  try { result = validate(read("current.json"), read("archive.json")); } catch (e) { result = { errors: ["JSON non valido: " + e.message], warnings: [] }; }
  result.warnings.forEach(w => console.log("avviso:", w));
  result.errors.forEach(e => console.error("errore:", e));
  console.log(result.errors.length ? `${result.errors.length} errori` : "OK: dati validi");
  process.exit(result.errors.length ? 1 : 0);
}
