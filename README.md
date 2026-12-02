# YouTube Homepage Universal Geo & Language Filter

Uno userscript per **Tampermonkey** che filtra la **Homepage** (`youtube.com/`) e il feed delle **Iscrizioni** (`youtube.com/feed/subscriptions`) per paese del creator e lingua dei contenuti, **senza alcuna lista hardcoded di canali** e senza API key.

---

## Funzionalità principali

- **Zero liste fisse**: identifica automaticamente ogni canale leggendo in background la pagina `/about` (`ytInitialData` sullo stesso dominio, senza problemi CORS) e salvando i risultati in cache locale (`localStorage`, TTL 30 giorni, max 2.500 canali).
- **Multi-paese e multi-lingua**: selettore integrato nella barra flottante per **Italia, USA, UK, Spagna, Francia, Germania, Brasile, Portogallo, Giappone e Corea**.
- **3 modalità di filtro**:
  - **Auto**: mostra i canali del paese selezionato (anche se usano titoli in inglese) e usa il rilevamento lingua su bio/titolo quando il creator non ha impostato il paese su YouTube.
  - **Solo Paese**: mostra esclusivamente i canali che dichiarano il paese scelto nella propria pagina `/about`.
  - **Tutti**: disattiva temporaneamente il filtro continuando a mostrare i badge informativi sulle card.
- **Override 1-clic**: passando il mouse su qualsiasi video puoi vedere il motivo della classificazione (es. `IT • /about`, `bio:it`, `⏳ it`) e forzare **Consenti sempre (`+`)** o **Nascondi sempre (`✕`)** per quel canale.
- **Compatibile con Homepage e Iscrizioni**: funziona sia su `youtube.com/` sia su `youtube.com/feed/subscriptions` (vista griglia e lista), con toggle dedicato per gli **Shorts** e pulsante `↓` per caricare altri video.
- **Trusted Types safe**: compatibile con le policy di sicurezza di YouTube (nessun `innerHTML`) e privo di loop sul `MutationObserver`.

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

### Passo 2 — Abilita l'esecuzione degli script utente (solo Chrome / Brave / Edge)
Nelle versioni recenti dei browser basati su Chromium, Tampermonkey non può eseguire script finché non attivi il permesso manuale:
1. Vai alla pagina delle estensioni del tuo browser:
   - `chrome://extensions` (Chrome)
   - `brave://extensions` (Brave)
   - `edge://extensions` (Edge)
2. Trova la scheda **Tampermonkey** e clicca su **Dettagli**.
3. Attiva l'interruttore **Consenti script utente** (oppure attiva la **Modalità sviluppatore** in alto a destra nella pagina delle estensioni).

### Passo 3 — Installa lo script
1. Apri il file [`youtube-geo-language-filter.user.js`](./youtube-geo-language-filter.user.js) in questo repository e copia tutto il contenuto (puoi cliccare su **Raw** su GitHub e poi `Ctrl + A` / `Ctrl + C`).
2. Clicca sull'icona di **Tampermonkey** nella barra del browser e seleziona **Crea un nuovo script** (oppure apri la **Dashboard** → `+`).
4. **Incolla** il codice copiato (`Ctrl + V` / `Cmd + V`).
5. Salva con **`Ctrl + S`** (o **`Cmd + S`** su Mac).

---

## Come farlo funzionare e usarlo

1. Apri o ricarica **`https://www.youtube.com/`** oppure **`https://www.youtube.com/feed/subscriptions`**.
2. In basso a destra comparirà la **barra flottante** con:
   - Il menu a tendina per scegliere il **paese/lingua target** (default: `🇮🇹 Italia`).
   - I pulsanti **`Auto`**, **`Solo Paese`**, **`Tutti`**.
   - Il toggle **`Shorts` / `No Shorts`** per nascondere le sezioni Shorts.
   - Il pulsante **`↓`** per scorrere e caricare nuovi video quando il filtro ne nasconde molti.
   - Il contatore **`visibili/valutati`** (es. `12/48`).
   - L'indicatore della cache **`🔍 N`** (mentre verifica i canali nuovi su `/about` in background) che diventa **`💾 N`** a scansione completata.
3. Nei primi **10–15 secondi** lo script interroga in coda (1 richiesta ogni ~650 ms per evitare rate-limit) i canali non ancora noti; dai caricamenti successivi la cache locale rende il filtraggio istantaneo.
4. **Personalizzazione rapida**: passa il mouse su qualsiasi card video per vedere il badge di origine e cliccare `+` (consenti sempre) o `✕` (blocca sempre).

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

