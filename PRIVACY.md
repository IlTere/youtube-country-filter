# Privacy Policy (Open Source)

**YouTube Universal Geo & Language Filter** è un progetto **open source** rilasciato sotto licenza [MIT](./LICENSE), progettato per funzionare interamente in locale nel tuo browser.

## Nessuna raccolta dati o telemetria

- **Zero server esterni**: lo script non invia alcun dato a server di terze parti, backend proprietari o servizi di analytics/tracking.
- **Zero dati personali raccolti**: non vengono letti né memorizzati dati del tuo account Google/YouTube (email, cronologia, iscrizioni o identificativi personali).

## Come funziona in locale

- **Richieste di rete**: lo script effettua esclusivamente richieste `fetch()` *same-origin* verso le pagine pubbliche `/about` dei canali YouTube che appaiono nel tuo feed (`https://www.youtube.com/@handle/about`), al solo scopo di leggere il paese dichiarato dal creator e la lingua della descrizione del canale.
- **Archiviazione locale (`localStorage`)**: le preferenze (paese selezionato, modalità di filtro, toggle Shorts, override manuali consenti/blocca) e la cache dei canali analizzati vengono salvate **esclusivamente nel `localStorage` del tuo browser** (`yt_geo_filter_state_v3` e `yt_geo_filter_cache_v3`).

## Controllo e cancellazione dei dati

Puoi ispezionare o eliminare in qualsiasi momento tutti i dati salvati in locale:
- Eseguendo `ytGeoFilter.clearCache()` nella Console del browser;
- Oppure cancellando i dati del sito (`localStorage`) per `youtube.com` dalle impostazioni del browser.

## Trasparenza

L'intero codice sorgente è pubblico e verificabile in [`youtube-geo-language-filter.user.js`](./youtube-geo-language-filter.user.js).
