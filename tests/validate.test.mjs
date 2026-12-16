import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validate } from "./validate.mjs";

const load = p => JSON.parse(readFileSync(new URL("../data/" + p, import.meta.url), "utf8"));
const fresh = () => ({ current: load("current.json"), archive: load("archive.json") });
const run = ({ current, archive }) => validate(current, archive);

test("i dati del repository sono validi", () => assert.deepEqual(run(fresh()).errors, []));

test("rifiuta un duplicato per artista e titolo con id diverso", () => {
  const d = fresh(); d.archive.albums.push({ ...d.archive.albums[0], id: "altro-id", date: "2026-12-17", artist: "HIROSHI  yoshimura" });
  assert.ok(run(d).errors.some(e => e.includes("artista+titolo duplicato")));
});

test("rifiuta due album nello stesso giorno e id ripetuti", () => {
  const d = fresh(); d.archive.albums.push({ ...d.archive.albums[0] });
  const e = run(d).errors.join("\n"); assert.match(e, /id duplicato/); assert.match(e, /data duplicato/);
});

test("rifiuta testi troppo lunghi per il widget", () => {
  const d = fresh(); d.current.album_of_the_day.review = "x".repeat(85);
  assert.ok(run(d).errors.some(e => e.includes("review")));
});

test("rifiuta copertine da host non autorizzati", () => {
  const d = fresh(); d.current.album_of_the_day.cover_url = "https://example.com/a.jpg";
  assert.ok(run(d).errors.some(e => e.includes("cover_url")));
});

test("rifiuta email e telefoni nei testi", () => {
  const d = fresh(); d.current.album_of_the_day.curiosity = "scrivimi a mario@example.com";
  assert.ok(run(d).errors.some(e => e.includes("dato personale")));
});

test("l'album di oggi deve stare in archivio ed essere identico", () => {
  const d = fresh(); d.current.album_of_the_day.title = "Altro";
  assert.ok(run(d).errors.some(e => e.includes("differisce")));
  d.archive.albums = []; assert.ok(run(d).errors.some(e => e.includes("non e presente")));
});

test("accetta una selezione del venerdi e rifiuta duplicati al suo interno", () => {
  const d = fresh(); const r = { id: "a-b-2026", artist: "A", title: "B", genre: "Jazz", spotify_url: "https://open.spotify.com/album/abc123" };
  d.current.friday_releases = { week_of: "2026-12-11", items: [r] }; assert.deepEqual(run(d).errors, []);
  d.current.friday_releases.items.push({ ...r }); assert.ok(run(d).errors.some(e => e.includes("duplicato")));
});
