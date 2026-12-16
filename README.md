# Radar discografico

Archivio dati di un widget iPhone per la scoperta musicale. ChatGPT cura album del giorno e uscite del venerdì
e li scrive qui; il widget (creato nell'app Claude) legge `data/current.json` e funziona senza che il Mac o il PC siano accesi.

```
ChatGPT (automazioni) ──commit──▶ GitHub (questo repo, pubblico) ──https──▶ widget iPhone
                                   data/current.json  ← letto dal widget
                                   data/archive.json  ← archivio senza duplicati
                                   ARCHIVE.md         ← vista leggibile (link "Archivio")
```

## Perché questa architettura

| Opzione | Esito |
|---|---|
| Repo GitHub **privato** | Non praticabile: il widget dovrebbe contenere un token, e le credenziali non vanno mai nel codice. |
| Scriptable | Richiede l'app Scriptable e un token nello script o nel portachiavi; dal punto di vista della sicurezza non migliora. |
| App Swift + WidgetKit | Più potente (colori dalla copertina, cache immagini) ma serve un account sviluppatore (99 €/anno) e una build ogni 7 giorni con account gratuito. |
| **Repo GitHub pubblico + widget Claude** | Nessun costo, nessuna credenziale sul telefono, nessuna build. I dati sono solo consigli musicali. |

## Contenuto

- `data/current.json` — dati correnti. Schema: `schema/radar.schema.json`.
- `data/archive.json` — tutti gli album del giorno. Vincoli: id, data e coppia artista+titolo unici.
- `ARCHIVE.md` — tabella leggibile.
- `tests/` — validatore senza dipendenze (`node tests/validate.mjs`) e test (`node --test tests/validate.test.mjs`).
- `.github/workflows/validate.yml` — esegue i test a ogni commit.
- `docs/INSTALL.md`, `docs/CHATGPT.md` — installazione e istruzioni per ChatGPT.

## Schema in breve

```json
{
  "schema_version": 1,
  "updated_at": "2026-12-16T07:05:00Z",
  "album_of_the_day": {
    "id": "artista-titolo-1986", "date": "2026-12-16", "artist": "…", "title": "…", "year": 1986,
    "genre": "Ambient", "spotify_url": "https://open.spotify.com/album/…", "cover_url": null,
    "accent": "#5FAF6B", "review": "max 84 caratteri", "curiosity": "max 72 caratteri"
  },
  "friday_releases": { "week_of": "2026-12-11", "items": [
    { "id": "…", "artist": "…", "title": "…", "genre": "Jazz", "spotify_url": "https://open.spotify.com/album/…" } ] },
  "recent": [ { "id": "…", "date": "2026-12-15", "artist": "…", "title": "…", "spotify_url": "…" } ]
}
```

## Copertine

Il widget usa `cover_url` se presente (solo `i.scdn.co` o `coverartarchive.org`). Altrimenti, se `spotify_url` è un URL `/album/`,
chiede a Spotify la miniatura ufficiale (oEmbed, senza chiavi) e la tiene in cache. Senza copertina mostra un segnaposto con il colore d'accento.

## Privacy e sicurezza

Nessun dato personale nel repository né nel widget; nessun token, chiave o password in nessun file.

## Limiti noti

- Il colore d'accento non è calcolato dal widget: lo sceglie ChatGPT sulla copertina (iOS non permette al widget di leggere i pixel).
- Testi limitati (recensione 84, curiosità 72 caratteri) perché il widget grande li mostra su 2 righe.
- L'aggiornamento è circa orario, deciso da iOS; non è istantaneo.
- Il repository deve essere pubblico.
- Dati di esempio: `data/` contiene un solo album come segnaposto, che il primo aggiornamento di ChatGPT sostituisce.
