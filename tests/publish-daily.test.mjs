import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { romeDate, validateReserve, availableEntries, planPublication } from '../scripts/publish-daily.mjs';

const read = p => readFileSync(new URL('../'+p,import.meta.url),'utf8');
const fixture = () => ({current:JSON.parse(read('data/current.json')),archive:JSON.parse(read('data/archive.json')),reserve:JSON.parse(read('data/reserve.json')),markdown:read('ARCHIVE.md')});
const after = date => { const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d; };
test('data locale anche vicino a mezzanotte e in ora legale',()=>{
  assert.equal(romeDate(new Date('2027-01-02T23:15:00Z')),'2027-01-03');
  assert.equal(romeDate(new Date('2027-07-02T22:15:00Z')),'2027-07-03');
});
test('riserva: schema, copertina obbligatoria e duplicati',()=>{
  const {reserve}=fixture();
  assert.ok(validateReserve(reserve));
  const noCover=structuredClone(reserve);noCover.entries[0].album.cover_url=null;
  assert.throws(()=>validateReserve(noCover),/copertina/);
  const duplicate=structuredClone(reserve);duplicate.entries.push(duplicate.entries[0]);
  assert.throws(()=>validateReserve(duplicate),/duplicato/);
});
test('pubblicazione atomica logica e replay senza cambiamenti',()=>{
  const f=fixture(), before=structuredClone(f), available=availableEntries(f.reserve,f.archive,f.current);
  if(!available.length) return;
  const now=after(f.current.album_of_the_day.date), r=planPublication(f,{now});
  assert.equal(r.changed,true);
  assert.equal(r.album.id,available[0].album.id);
  assert.deepEqual(r.archive.albums.slice(0,-1),f.archive.albums);
  assert.deepEqual(r.archive.albums.at(-1),r.current.album_of_the_day);
  assert.deepEqual(r.current.friday_releases,f.current.friday_releases);
  assert.equal(r.current.recent[0].id,f.current.album_of_the_day.id);
  assert.equal(r.current.updated_at,now.toISOString());
  assert.equal(r.remaining,available.length-1);
  assert.deepEqual(f,before);
  const next=planPublication({...f,current:r.current,archive:r.archive,markdown:r.markdown},{now});
  assert.equal(next.changed,false);
  assert.equal(next.markdown,r.markdown);
  assert.deepEqual(next.current,r.current);
});
test('salta un album presente nel venerdì anche con id diverso',()=>{
  const f=fixture(), a=availableEntries(f.reserve,f.archive,f.current)[0]?.album;
  if(!a) return;
  f.current.friday_releases.items=[{id:'altro-id',artist:a.artist,title:a.title,spotify_url:a.spotify_url}];
  const r=availableEntries(f.reserve,f.archive,f.current);
  assert.ok(!r.some(e=>e.album.id===a.id));
});
test('riserva esaurita: non altera alcun dato',()=>{
  const f=fixture(), before=structuredClone(f);
  f.reserve.entries=[];
  assert.throws(()=>planPublication(f,{now:after(f.current.album_of_the_day.date)}),/esaurita/);
  assert.deepEqual(f.current,before.current);
  assert.deepEqual(f.archive,before.archive);
});
test('simula tutta la riserva senza ripetizioni, preservando venerdì e storico',()=>{
  let f=fixture();const initial=structuredClone(f), n=availableEntries(f.reserve,f.archive,f.current).length;
  let day=after(f.current.album_of_the_day.date);
  for(let i=0;i<n;i++) {
    const next=planPublication(f,{now:day});
    assert.equal(next.changed,true);
    assert.deepEqual(next.current.friday_releases,initial.current.friday_releases);
    assert.equal(next.current.album_of_the_day.date,romeDate(day));
    f={...f,...next};day=after(next.album.date);
  }
  assert.equal(f.archive.albums.length,initial.archive.albums.length+n);
  assert.deepEqual(f.archive.albums.slice(0,initial.archive.albums.length),initial.archive.albums);
  assert.equal(new Set(f.archive.albums.map(a=>a.id)).size,f.archive.albums.length);
  assert.equal(availableEntries(f.reserve,f.archive,f.current).length,0);
});
