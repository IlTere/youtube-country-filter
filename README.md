# YouTube Homepage Universal Geo & Language Filter (w/ Tampermonkey)

Uno userscript per **Tampermonkey** che filtra la **Homepage** (`youtube.com/`) e il feed delle **Iscrizioni** (`youtube.com/feed/subscriptions`) per paese del creator e lingua dei contenuti, **senza alcuna lista hardcoded di canali** e senza API key.

---

## Lingue e paesi supportati

Il filtro supporta **8 lingue** (rilevamento automatico su titoli e bio) e **10 preset paese** selezionabili direttamente dal menu a tendina:

| Lingua | Codice | Paesi inclusi nel selettore |
| --- | --- | --- |
| **Italiano** | `it` | 🇮🇹 Italia (`IT`) |
| **Inglese** | `en` | 🇺🇸 USA (`US`), 🇬🇧 UK (`GB`) |
| **Spagnolo** | `es` | 🇪🇸 Spagna (`ES`) |
| **Francese** | `fr` | 🇫🇷 Francia (`FR`) |
| **Tedesco** | `de` | 🇩🇪 Germania (`DE`) |
| **Portoghese** | `pt` | 🇧🇷 Brasile (`BR`), 🇵🇹 Portogallo (`PT`) |
| **Giapponese** | `ja` | 🇯🇵 Giappone (`JP`) |
| **Coreano** | `ko` | 🇰🇷 Corea (`KR`) |

---

## Installazione passo per passo

### Passo 1 — Installa Tampermonkey
1. Apri il tuo browser (Chrome, Brave, Edge o Firefox).
2. Installa l'estensione **Tampermonkey** dal relativo store:
   - Chrome / Brave / Edge: [Chrome Web Store - Tampermonkey](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)
   - Firefox: [Firefox Add-ons - Tampermonkey](https://addons.mozilla.org/firefox/addon/tampermonkey/)

### Passo 2 — Abilita "Allow User Scripts" / "Consenti script utente" (Chrome / Brave / Edge / Opera)
Nelle versioni recenti dei browser basati su Chromium (Manifest V3), Tampermonkey **non può eseguire alcuno script** finché non abiliti esplicitamente il permesso dalle impostazioni delle estensioni del browser:

1. Apri la pagina delle estensioni digitando nella barra degli indirizzi:
   - **Chrome**: `chrome://extensions`
   - **Brave**: `brave://extensions`
   - **Edge**: `edge://extensions`
   - **Opera**: `opera://extensions`
2. Individua la scheda di **Tampermonkey** e clicca su **Details** (**Dettagli**).
3. Scorri verso il basso e attiva l'interruttore **Allow User Scripts** (**Consenti script utente**).
   - *(Su versioni meno recenti di Chromium dove l'opzione non è presente nella scheda Dettagli, torna alla pagina delle estensioni e attiva **Developer mode** / **Modalità sviluppatore** in alto a destra).*
4. Ricarica la scheda di YouTube (o riavvia il browser) affinché il permesso abbia effetto.

> **Nota per Firefox**: su Firefox questo passaggio non è necessario, Tampermonkey funziona subito dopo l'installazione.

### Passo 3 — Installa lo script
1. Apri il file [`youtube-geo-language-filter.user.js`](./youtube-geo-language-filter.user.js) in questo repository e copia tutto il contenuto (puoi cliccare su **Raw** su GitHub e poi `Ctrl + A` / `Ctrl + C`).
2. Clicca sull'icona di **Tampermonkey** nella barra del browser e seleziona **Crea un nuovo script** (oppure apri la **Dashboard** → `+`).
3. Elimina il codice di esempio presente nell'editor (`Ctrl + A` → `Canc`) e **incolla** il codice copiato (`Ctrl + V` / `Cmd + V`).
4. Salva con **`Ctrl + S`** (o **`Cmd + S`** su Mac).

---

## Funzionalità e guida all'uso

>[!NOTE]
>Con lo script abilitato su Tampermonkey, apri o ricarica **`https://www.youtube.com/`** (Homepage) oppure **`https://www.youtube.com/feed/subscriptions`** (Iscrizioni, vista griglia o lista): in basso a destra comparirà la **barra flottante** con tutti i controlli:
>
>- **Selettore paese/lingua** (default: `🇮🇹 Italy`): menu a tendina per cambiare al volo il target tra gli 8 idiomi e i 10 paesi supportati.
>
> **3 modalità di filtro**:
  >- **`Auto`**: mostra i canali del paese selezionato (anche se usano titoli in inglese) e usa il rilevamento lingua su bio/titolo quando il creator non ha impostato il paese su YouTube.
  >- **`Country Only`**: mostra esclusivamente i canali che dichiarano il paese scelto nella propria pagina `/about`.
  >- **`All`**: disattiva temporaneamente il filtro mostrando tutti i video del feed.
>
>**`Shorts` / `No Shorts`**: nasconde o mostra le sezioni Shorts.
>
>**`↓`**: scorre in basso per caricare altri video dal feed quando il filtro ne nasconde molti.
>
>**Contatore `visibili/valutati`** (es. `12/48`) e **indicatore cache**: mostra **`🔍 N`** mentre verifica i canali nuovi in background e diventa **`💾 N`** a scansione completata.
---
###  **Come funziona lo script (technical):**
>[!TIP]
>**Waterfall Architecture**: per ogni video lo script applica una catena di decisione in ordine di affidabilità:
>1. **Paese dichiarato su `/about`** (fonte primaria: riconosce correttamente anche creator locali che pubblicano con titoli in inglese);
  >2. **Lingua della descrizione/bio del canale** (se il creator non ha impostato un paese su YouTube, oppure in modalità `Auto` se bio e titolo coincidono con la lingua target);
  >3. **Lingua del titolo** (usata come fallback provvisorio mentre il canale è in attesa di verifica, o se `/about` non fornisce metadati utili).
>  **Zero liste fisse, *polite queue* e cache locale**: per ogni canale non ancora noto esegue una `fetch()` *same-origin* verso `/@handle/about` (o `/channel/UC.../about`) senza problemi CORS ed estrae `aboutChannelViewModel` / `channelMetadataRenderer` dal JSON `ytInitialData`. Le richieste passano da una **polite queue** sequenziale (1 richiesta ogni ~650 ms) con **backoff automatico di 60 s** in caso di HTTP `429`/`403` e sospensione automatica fuori da Homepage/Iscrizioni. I risultati vengono salvati in `localStorage` (`TTL` 30 giorni per i dati validi, 12 ore per gli errori, fino a 2.500 canali con eviction FIFO dei più vecchi), rendendo istantanei i caricamenti successivi.
- **Normalizzazione multi-lingua dei paesi**: YouTube espone il campo `country` nella lingua dell'interfaccia utente (`Italia`, `Italy`, `Italien`, ecc.); una tabella di alias normalizza automaticamente i nomi localizzati in codici ISO 3166-1 alpha-2 (`IT`, `US`, `GB`, ecc.), rendendo lo script indipendente dalla lingua del browser o dell'account.
- **Language detector *zero-dependency***: nessuna libreria esterna né chiamate a servizi terzi. Riconosce direttamente gli script non latini tramite range Unicode (giapponese Hiragana/Katakana e coreano Hangul) e applica un motore a punteggio pesato (stop-word forti/medie, contrazioni e caratteri diacritici) con soglia minima e margine di confidenza per ridurre i falsi positivi.
- **Compatibilità SPA, *Trusted Types* e prestazioni**: gestisce la navigazione *Single Page Application* di YouTube tramite `yt-navigate-finish` e lo scroll infinito con un `MutationObserver` *debounced* (250 ms) che viene scollegato durante le manipolazioni DOM per evitare feedback loop. Tutta la UI è costruita via `document.createElement` (zero `innerHTML`, 100% compatibile con la policy *Trusted Types* di YouTube), collassa automaticamente le righe vuote (`ytd-rich-grid-row`), esegue *lazy evaluation* del rilevamento lingua sui titoli e in modalità `All` bypassa completamente il motore di classificazione.

---

## Debug e comandi Console (opzionale)

Puoi aprire la Console del browser (`Ctrl + Shift + J` su Windows/Linux, `Cmd + Option + J` su Mac) e usare:

- `ytGeoFilter.stats()` — mostra la tabella dei canali salvati in cache raggruppati per paese/lingua.
- `ytGeoFilter.inspect('/@nomecanale')` — mostra i dati in cache per un singolo canale.
- `ytGeoFilter.clearCache()` — svuota la cache locale e riesegue l'analisi da zero.

---

## Privacy, Licenza Open Source e Crediti

- **Privacy Policy**: questo script è **100% locale** (nessun server esterno, nessuna telemetria, nessuna raccolta di dati personali; cache e preferenze restano solo nel `localStorage` del tuo browser). Leggi tutti i dettagli in [PRIVACY.md](./PRIVACY.md).
- **Licenza**: distribuito come software open source sotto licenza **MIT** — vedi [LICENSE](./LICENSE).
- **Crediti**: vedi [credits.md](./credits.md).

