# Installazione

## A. Repository (una volta, 5 minuti, dal computer o dal telefono)

1. Su GitHub crea un repository **pubblico** chiamato `radar-discografico` (consigliato: `IdeaRurale/radar-discografico`, perché è quello scritto nel widget).
   Pubblico significa che il file JSON è leggibile da chiunque: contiene solo consigli musicali, nessun dato personale.
2. Carica tutto il contenuto di questa cartella (anche `.github/`) sul ramo `main`.
3. Scheda *Actions*: abilita i workflow se richiesto; il primo run di "Valida i dati" deve essere verde.
4. Controlla che questo indirizzo mostri il JSON (sostituisci `IdeaRurale` se usi un altro proprietario):
   `https://raw.githubusercontent.com/IdeaRurale/radar-discografico/main/data/current.json`

Se il repository ha un altro nome o proprietario, dillo a Claude: il widget cambia in una riga (`OWNER_REPO`).

## B. Widget su iPhone

Serve iOS 26.4 o successivo e l'app Claude aggiornata. Fai questo **dopo** il punto A: all'installazione il widget scarica il JSON e senza repository non parte.

1. Apri questa chat nell'app Claude sull'iPhone e tocca la scheda "Radar discografico"; se mostra Allow, consenti i servizi esterni (raw.githubusercontent.com, open.spotify.com, i.scdn.co, coverartarchive.org).
2. Schermata Home: tieni premuto su uno spazio vuoto → **+** → **Claude** → scegli Widgets → aggiungi (piccolo, medio o grande) → tieni premuto sul widget → *Modifica widget* → scegli "Radar discografico".
3. Schermata di blocco (facoltativo): tieni premuto → Personalizza → aggiungi *Widgets* di Claude e scegli il widget.

Comportamento:
- Si aggiorna circa ogni ora, anche con Claude chiuso; iOS decide l'orario esatto. Il tasto con la freccia circolare forza l'aggiornamento.
- Senza rete mostra l'ultimo album scaricato.
- Piccolo: copertina, artista, titolo. Medio: più anno, genere e collegamento a Spotify. Grande: recensione, curiosità, uscite del venerdì, archivio.

## C. ChatGPT

1. Collega il connettore GitHub di ChatGPT al repository `radar-discografico` con permesso di scrittura (se il tuo piano lo consente).
2. Incolla le istruzioni di `docs/CHATGPT.md` nelle istruzioni del progetto e nelle due automazioni esistenti (album del giorno alle 08:00, nuove uscite il venerdì).
3. Esegui l'automazione una volta a mano e controlla che compaia il commit e che il widget si aggiorni.

## Test locali

```
node --test tests/validate.test.mjs
node tests/validate.mjs
```
