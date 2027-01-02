// Pubblica un solo album al giorno dalla riserva; nessun servizio AI o credenziale esterna.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { validate, checkAlbum } from '../tests/validate.mjs';

const DIRECT = /^https:\/\/open\.spotify\.com\/album\/[A-Za-z0-9]{22}$/;
const COVER = /^https:\/\/(?:i\.scdn\.co|coverartarchive\.org)\/[^?#\s]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const FIELDS = ['id','artist','title','year','genre','spotify_url','cover_url','accent','review','curiosity'];
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const titleKey = s => norm(String(s).replace(/\s*\((?:[^)]*(?:remaster|deluxe|edition|expanded|anniversary)[^)]*)\)\s*$/i,''));
const pair = a => norm(a.artist)+'|'+titleKey(a.title);
const spotifyId = a => String(a.spotify_url ?? '').match(/\/album\/([a-zA-Z0-9]{22})(?:$|[?#/])/)?.[1];
const clash = (a,b) => a.id===b.id || pair(a)===pair(b) || (spotifyId(a) && spotifyId(a)===spotifyId(b));
const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);
const limit = (s,n) => s.length<=n ? s : (s.slice(0,n+1).replace(/\s+\S*$/,'').trim().slice(0,n)||s.slice(0,n));
const die = s => { throw new Error(s); };

export function romeDate(now = new Date()) {
  const part = Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(x=>[x.type,x.value]));
  return [part.year,part.month,part.day].join('-');
}

export function validateReserve(reserve) {
  if (reserve?.schema_version!==1 || !Array.isArray(reserve.entries)) die('Formato riserva non valido');
  const seen=[];
  for(const [i,entry] of reserve.entries.entries()) {
    const a=entry?.album, errors=[], warnings=[];
    const where='reserve.entries['+i+']';
    if (!a || Object.keys(a).length!==FIELDS.length || FIELDS.some(k=>!Object.hasOwn(a,k))) die(where+': campi album non validi');
    checkAlbum({...a,date:'2000-01-01'},where,errors,warnings);
    if(a.id!==slug(a.artist+'-'+a.title+'-'+a.year) || a.id.length>80) errors.push(where+': slug non canonico');
    if(!DIRECT.test(a.spotify_url)) errors.push(where+': link Spotify diretto richiesto');
    if(typeof a.cover_url!=='string' || !COVER.test(a.cover_url)) errors.push(where+': copertina obbligatoria');
    if(typeof entry.source_url!=='string' || !/^https:\/\/[^@\s]+$/.test(entry.source_url)) errors.push(where+': fonte https obbligatoria');
    if(typeof entry.motivation!=='string' || !entry.motivation.trim() || entry.motivation.length>300) errors.push(where+': motivazione non valida');
    if(Object.keys(entry).sort().join(',')!=='album,motivation,source_url') errors.push(where+': campi extra');
    if(seen.some(x=>clash(a,x))) errors.push(where+': duplicato in riserva');
    if(errors.length) die(errors.join('\n'));
    seen.push(a);
  }
  return reserve;
}
export function availableEntries(reserve, archive, current) {
  return reserve.entries.filter(e=>![...archive.albums,...current.friday_releases.items].some(x=>clash(e.album,x)));
}
function assertValid(current,archive) {
  const {errors}=validate(current,archive);
  if(errors.length) die(errors.join('\n'));
}
const header = '|---|---|---|---|---|';
function tableUpdate(markdown, album) {
  const row = '| '+[album.date,album.artist,album.title,album.year,album.genre].join(' | ')+' |';
  if ([album.artist,album.title,album.genre].some(x=>/[|\r\n]/.test(x))) die('Caratteri non validi per ARCHIVE.md');
  if(!markdown.includes(header+'\n')) die('Tabella ARCHIVE.md non riconosciuta');
  const dayRows=markdown.split('\n').filter(x=>x.startsWith('| '+album.date+' |'));
  if(dayRows.length>1 || (dayRows.length===1 && dayRows[0]!==row)) die('Riga storica in conflitto: '+album.date);
  return dayRows.length?markdown:markdown.replace(header+'\n',header+'\n'+row+'\n');
}
export function planPublication({current,archive,reserve,markdown}, {now=new Date(),date=romeDate(now)}={}) {
  if(!DATE.test(date)||isNaN(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date) die('Data non valida');
  validateReserve(reserve);
  assertValid(current,archive);
  if(current.album_of_the_day.date>date || archive.albums.some(a=>a.date>date)) die('Archivio o corrente contiene una data futura; non retrocedo');
  let nextArchive=archive, album=archive.albums.find(a=>a.date===date);
  let entry, available=availableEntries(reserve,archive,current);
  if(!album) {
    entry=available[0];
    if(!entry) die('Riserva esaurita: nessun album nuovo disponibile');
    const {id,...rest}=entry.album;
    album={id,date,...rest};
    nextArchive={...archive,albums:[...archive.albums,album]};
  } else {
    entry=reserve.entries.find(e=>e.album.id===album.id);
  }
  const recent=nextArchive.albums.filter(x=>x.date<date).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3).map(({id,date,artist,title,spotify_url})=>({id,date,artist:limit(artist,40),title:limit(title,50),spotify_url}));
  const nextMd=tableUpdate(markdown,album);
  const changed=nextArchive!==archive || !same(current.album_of_the_day,album) || !same(current.recent,recent) || nextMd!==markdown;
  const nextCurrent=changed?{...current,updated_at:now.toISOString(),album_of_the_day:album,recent}:current;
  assertValid(nextCurrent,nextArchive);
  if(!same(nextCurrent.friday_releases,current.friday_releases)) die('Modifica non consentita alle uscite del venerdì');
  const remaining=availableEntries(reserve,nextArchive,nextCurrent).length;
  return {changed,album,entry,remaining,current:nextCurrent,archive:nextArchive,markdown:nextMd};
}
const read = p => readFileSync(new URL('../'+p,import.meta.url),'utf8');
const write = (p,content) => writeFileSync(new URL('../'+p,import.meta.url),content);
const str = o=>JSON.stringify(o,null,2)+'\n';
if(process.argv[1]===fileURLToPath(import.meta.url)) {
  try {
    const args=process.argv.slice(2);
    if(args.length!==1 || !['--publish','--dry-run','--verify'].includes(args[0])) die('Uso: node scripts/publish-daily.mjs --publish|--dry-run|--verify');
    const input={current:JSON.parse(read('data/current.json')),archive:JSON.parse(read('data/archive.json')),reserve:JSON.parse(read('data/reserve.json')),markdown:read('ARCHIVE.md')};
    const plan=planPublication(input);
    if(args[0]==='--verify' && plan.changed) die('Pubblicazione di oggi non ancora allineata');
    if(args[0]==='--publish' && plan.changed) {
      // Git rende atomica la pubblicazione: i tre file sono validati prima della scrittura
      // e il workflow li include in un solo commit non forzato.
      write('data/current.json',str(plan.current));
      write('data/archive.json',str(plan.archive));
      write('ARCHIVE.md',plan.markdown);
    }
    console.log(JSON.stringify({date:plan.album.date,id:plan.album.id,changed:plan.changed,remaining:plan.remaining,mode:args[0]}));
    if(plan.remaining<7) console.warn('::warning::Riserva musicale sotto sette album: rifornire');
  } catch(e) { console.error(e.message); process.exitCode=1; }
}
