# Come funziona lo script

## Waterfall Architecture
Per ogni video nel feed lo script applica una catena di decisione in ordine di affidabilità:

1. **Paese dichiarato su `/about`** nella bio dell'account YouTube — fonte primaria: riconosce correttamente anche creator locali che pubblicano con titoli in inglese.
2. **Lingua della descrizione/bio del canale** — usata se il creator non ha impostato un paese su YouTube, oppure in modalità `Auto` quando bio e titolo coincidono con la lingua target.
3. **Lingua del titolo** — usata come fallback provvisorio mentre il canale è in attesa di verifica, oppure se `/about` non fornisce metadati utili.

## Zero liste fisse, *polite queue* e cache locale
Per ogni canale non ancora noto lo script esegue una `fetch()` *same-origin* verso `/@handle/about` (o `/channel/UC.../about`) senza problemi CORS ed estrae `aboutChannelViewModel` / `channelMetadataRenderer` dal JSON `ytInitialData`.

- **Polite queue**: le richieste passano in sequenza (1 richiesta ogni ~650 ms) con **backoff automatico di 60 s** in caso di HTTP `429`/`403` e sospensione automatica fuori da Homepage/Iscrizioni.
- **Cache locale (`localStorage`)**: i risultati vengono salvati con `TTL` di **30 giorni** per i dati validi (12 ore per gli errori) fino a **2.500 canali** con eviction FIFO dei più vecchi, rendendo istantanei i caricamenti successivi.

## Normalizzazione multi-lingua dei paesi
YouTube espone il campo `country` nella lingua dell'interfaccia utente (`Italia`, `Italy`, `Italien`, ecc.). Una tabella di alias normalizza automaticamente i nomi localizzati in codici **ISO 3166-1 alpha-2** (`IT`, `US`, `GB`, ecc.), rendendo lo script indipendente dalla lingua del browser o dell'account.

## Language detector *zero-dependency*
Nessuna libreria esterna né chiamate a servizi terzi:
- Riconoscimento diretto degli script non latini tramite range Unicode (giapponese Hiragana/Katakana e coreano Hangul).
- Motore a punteggio pesato per le lingue europee (stop-word forti/medie, contrazioni e caratteri diacritici) con soglia minima e margine di confidenza per ridurre i falsi positivi.

## Compatibilità SPA, *Trusted Types* e prestazioni
- **Navigazione SPA e scroll infinito**: intercetta `yt-navigate-finish` e osserva il DOM con un `MutationObserver` *debounced* (250 ms) scollegato durante le manipolazioni DOM per evitare feedback loop.
- **Trusted Types safe**: tutta la UI è costruita tramite `document.createElement` (zero `innerHTML`, 100% compatibile con le policy di sicurezza di YouTube).
- **Ottimizzazioni**: collassa automaticamente le righe vuote (`ytd-rich-grid-row`), esegue *lazy evaluation* del rilevamento lingua sui titoli e in modalità `All` bypassa completamente il motore di classificazione.
