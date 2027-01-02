# Riserva e pubblicazione automatica

Il widget non cambia: legge `data/current.json` sul ramo main. La riserva è composta esclusivamente da dati musicali pubblici.

## Calendario (Europe/Rome)

- 07:15 — GitHub Actions tenta la pubblicazione.
- 07:45 e 10:15 — riprova, senza creare duplicati se il giorno è già allineato.
- 08:00 — ChatGPT legge il risultato, recupera il giorno con la stessa scheda se necessario e sincronizza la pagina Radar.
- Venerdì — la rubrica novità rimane separata e conserva l'album del giorno.
- Una volta alla settimana — ChatGPT rifornisce la riserva fino ad avere almeno 30 album disponibili, senza modificare quelli già archiviati.

GitHub Actions può eseguire in ritardo; il refresh effettivo del widget dipende da iOS. Nessuna chiave API, token personale o PC acceso è richiesto per la pubblicazione giornaliera.

## data/reserve.json

```json
{
  "schema_version": 1,
  "entries": [
    {
      "album": {
        "id": "artista-titolo-anno",
        "artist": "Artista",
        "title": "Titolo",
        "year": 2000,
        "genre": "Genere",
        "spotify_url": "https://open.spotify.com/album/ID_REALE",
        "cover_url": "https://i.scdn.co/image/ID_REALE",
        "accent": "#997755",
        "review": "Recensione entro 84 caratteri.",
        "curiosity": "Curiosità verificata entro 72 caratteri."
      },
      "source_url": "https://esempio.invalid/fonte",
      "motivation": "Motivazione editoriale in italiano."
    }
  ]
}
```

Gli URL sopra sono segnaposto illustrativi: non inserirli nei dati reali. Una scheda di riserva non ha una data: la assegna il pubblicatore. Mantieni i campi e le lunghezze dello schema 1; copertina obbligatoria e URL Spotify diretto, verificati dalla stessa entità album. Una fonte attendibile documenta anno e curiosità. Alterna rock, jazz, elettronica, ambient e ambient giapponese; evita duplicati anche nello storico della pagina, nella riserva e nelle uscite del venerdì.

La riserva è append-only: non rimuovere album consumati. Disponibili = voci non già pubblicate in archivio e non presenti nelle uscite del venerdì correnti, confrontando slug, coppia normalizzata e ID Spotify. La selezione è FIFO. Per rifornire, leggi la versione di main, aggiungi solo nuove voci, valida, pubblica solo `data/reserve.json` con un commit atomico non forzato e rileggi. Se main cambia, rileggi e ricostruisci la modifica. Non scrivere dati personali.

## Controlli

```sh
node --test tests/*.test.mjs
node tests/validate.mjs
node scripts/publish-daily.mjs --dry-run
node scripts/publish-daily.mjs --verify
```

`--dry-run` non scrive file e stampa l'album previsto e il numero di riserve residue. `--verify` fallisce se i dati di oggi non sono già allineati. Per una pubblicazione manuale su GitHub: Actions → Pubblica album del giorno → Run workflow, disattiva la simulazione solo se vuoi pubblicare il giorno effettivo. Il workflow con simulazione attiva non modifica main. Il workflow rilegge main in caso di push concorrente, senza force push, valida e verifica il risultato.

Il commit del giorno aggiorna esattamente i tre file storici; non modifica la riserva o le uscite del venerdì. Se non ci sono album disponibili, il processo si arresta segnalando un errore e conserva l'ultimo dato valido. Una copertina in riserva è un URL verificato in catalogo, non una garanzia che il dispositivo scarichi o visualizzi l'immagine.
