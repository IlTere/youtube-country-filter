// ==UserScript==
// @name         YouTube Homepage & Subscriptions - Universal Geo & Language Filter
// @namespace    http://tampermonkey.net/
// @version      3.0.1
// @description  Generalizable YouTube homepage & subscriptions filter by creator country (/about auto-fetch + cache) and content language
// @match        https://www.youtube.com/*
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    // 1. Target presets (estendibile facilmente a qualsiasi paese/lingua)
    const TARGETS = [
        { code: 'IT', flag: '🇮🇹', label: 'Italia',     lang: 'it' },
        { code: 'US', flag: '🇺🇸', label: 'USA',        lang: 'en' },
        { code: 'GB', flag: '🇬🇧', label: 'UK',         lang: 'en' },
        { code: 'ES', flag: '🇪🇸', label: 'Spagna',     lang: 'es' },
        { code: 'FR', flag: '🇫🇷', label: 'Francia',    lang: 'fr' },
        { code: 'DE', flag: '🇩🇪', label: 'Germania',   lang: 'de' },
        { code: 'BR', flag: '🇧🇷', label: 'Brasile',    lang: 'pt' },
        { code: 'PT', flag: '🇵🇹', label: 'Portogallo', lang: 'pt' },
        { code: 'JP', flag: '🇯🇵', label: 'Giappone',   lang: 'ja' },
        { code: 'KR', flag: '🇰🇷', label: 'Corea',      lang: 'ko' }
    ];
    const TARGET_MAP = Object.fromEntries(TARGETS.map(t => [t.code, t]));

    // Normalizzazione nomi paese localizzati (YouTube restituisce il paese nella lingua dell'interfaccia)
    const COUNTRY_ALIASES = {
        'italy': 'IT', 'italia': 'IT', 'italie': 'IT', 'italien': 'IT', 'itália': 'IT',
        'united states': 'US', 'stati uniti': 'US', 'estados unidos': 'US', 'états-unis': 'US', 'vereinigte staaten': 'US',
        'united kingdom': 'GB', 'regno unito': 'GB', 'reino unido': 'GB', 'royaume-uni': 'GB', 'vereinigtes königreich': 'GB',
        'spain': 'ES', 'spagna': 'ES', 'españa': 'ES', 'espagne': 'ES', 'spanien': 'ES', 'espanha': 'ES',
        'france': 'FR', 'francia': 'FR', 'frankreich': 'FR', 'frança': 'FR',
        'germany': 'DE', 'germania': 'DE', 'alemania': 'DE', 'allemagne': 'DE', 'deutschland': 'DE', 'alemanha': 'DE',
        'brazil': 'BR', 'brasile': 'BR', 'brasil': 'BR', 'brésil': 'BR', 'brasilien': 'BR',
        'portugal': 'PT', 'portogallo': 'PT',
        'japan': 'JP', 'giappone': 'JP', 'japón': 'JP', 'japon': 'JP', 'japão': 'JP',
        'south korea': 'KR', 'corea del sud': 'KR', 'corea del sur': 'KR', 'corée du sud': 'KR', 'südkorea': 'KR', 'coreia do sul': 'KR',
        'switzerland': 'CH', 'svizzera': 'CH', 'suiza': 'CH', 'suisse': 'CH', 'schweiz': 'CH',
        'canada': 'CA', 'kanada': 'CA', 'canadá': 'CA',
        'australia': 'AU', 'australie': 'AU', 'australien': 'AU', 'austrália': 'AU',
        'netherlands': 'NL', 'paesi bassi': 'NL', 'olanda': 'NL', 'países bajos': 'NL', 'pays-bas': 'NL', 'niederlande': 'NL',
        'ireland': 'IE', 'irlanda': 'IE', 'irlande': 'IE', 'irland': 'IE',
        'belgium': 'BE', 'belgio': 'BE', 'bélgica': 'BE', 'belgique': 'BE', 'belgien': 'BE',
        'austria': 'AT', 'österreich': 'AT', 'autriche': 'AT',
        'poland': 'PL', 'polonia': 'PL', 'pologne': 'PL', 'polen': 'PL', 'polônia': 'PL',
        'sweden': 'SE', 'svezia': 'SE', 'suecia': 'SE', 'suède': 'SE', 'schweden': 'SE',
        'mexico': 'MX', 'messico': 'MX', 'méxico': 'MX', 'mexique': 'MX', 'mexiko': 'MX',
        'argentina': 'AR', 'argentine': 'AR', 'argentinien': 'AR',
        'india': 'IN', 'inde': 'IN', 'indien': 'IN', 'índia': 'IN',
        'russia': 'RU', 'rusia': 'RU', 'russie': 'RU', 'russland': 'RU', 'rússia': 'RU',
        'ukraine': 'UA', 'ucraina': 'UA', 'ucrania': 'UA', 'ucrânia': 'UA',
        'turkey': 'TR', 'turchia': 'TR', 'turquía': 'TR', 'turquie': 'TR', 'türkei': 'TR', 'türkiye': 'TR'
    };

    function normalizeCountry(raw) {
        if (!raw || typeof raw !== 'string') return null;
        const clean = raw.replace(/\s+/g, ' ').trim();
        if (!clean) return null;
        const key = clean.toLowerCase();
        if (COUNTRY_ALIASES[key]) return COUNTRY_ALIASES[key];
        if (/^[A-Z]{2}$/.test(clean)) return clean;
        // Paese noto ma non nella tabella alias: lo marchiamo come "altro paese" valido
        return `OTHER:${clean}`;
    }

    // 2. Stato persistente e Cache canali (TTL 30 giorni, max 2500 canali)
    const STATE_KEY = 'yt_geo_filter_state_v3';
    const CACHE_KEY = 'yt_geo_filter_cache_v3';
    const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
    const ERROR_TTL_MS = 12 * 60 * 60 * 1000;
    const MAX_CACHE_ENTRIES = 2500;

    function loadState() {
        try {
            const raw = JSON.parse(localStorage.getItem(STATE_KEY) || '{}');
            return {
                target: TARGET_MAP[raw.target] ? raw.target : 'IT',
                mode: ['auto', 'country', 'off'].includes(raw.mode) ? raw.mode : 'auto',
                hideShorts: Boolean(raw.hideShorts),
                overrides: (raw.overrides && typeof raw.overrides === 'object') ? raw.overrides : {}
            };
        } catch {
            return { target: 'IT', mode: 'auto', hideShorts: false, overrides: {} };
        }
    }

    function loadCache() {
        try {
            const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
            return (raw && typeof raw === 'object') ? raw : {};
        } catch {
            return {};
        }
    }

    const state = loadState();
    let channelCache = loadCache();

    function saveState() {
        try {
            localStorage.setItem(STATE_KEY, JSON.stringify(state));
        } catch { /* ignore */ }
    }

    let cacheSaveTimer = null;
    function scheduleSaveCache() {
        if (cacheSaveTimer) return;
        cacheSaveTimer = setTimeout(() => {
            cacheSaveTimer = null;
            const keys = Object.keys(channelCache);
            if (keys.length > MAX_CACHE_ENTRIES) {
                keys.sort((a, b) => (channelCache[a].ts || 0) - (channelCache[b].ts || 0));
                const toRemove = keys.length - MAX_CACHE_ENTRIES;
                for (let i = 0; i < toRemove; i++) delete channelCache[keys[i]];
            }
            try {
                localStorage.setItem(CACHE_KEY, JSON.stringify(channelCache));
            } catch { /* ignore quota */ }
        }, 1200);
    }

    function getOverridesForTarget(code) {
        if (!state.overrides[code]) {
            state.overrides[code] = { allow: [], block: [] };
        }
        return state.overrides[code];
    }

    function getCacheEntry(channelKey) {
        const entry = channelCache[channelKey];
        if (!entry) return null;
        const ttl = entry.failed ? ERROR_TTL_MS : CACHE_TTL_MS;
        if (Date.now() - (entry.ts || 0) > ttl) {
            delete channelCache[channelKey];
            return null;
        }
        return entry;
    }

    // 3. Rilevatore lingua multi-lingua zero-dipendenze (per titoli e bio canale)
    const LANG_PROFILES = {
        it: {
            strong: /\b(gli|dello|della|dei|degli|delle|allo|alla|agli|alle|dallo|dalla|dagli|dalle|nello|nella|negli|nelle|sullo|sulla|sugli|sulle|perché|perchè|così|più|però|quindi|oppure|mentre|senza|sempre|tutto|tutti|tutte|questo|questa|questi|queste|quello|quella|quelli|quelle|essere|avere|fare|dire|andare|vedere|sapere|potere|volere|dovere|molto|proprio|ancora|anche|come|quando|dove|cosa|chi|quale|quali|quanto|quanta|quanti|quante)\b/gi,
            medium: /\b(il|di|da|non|tra|fra|uno|una|del|dal|nel|sul|le|ma|se|ci|vi|mi|ti|si|ne|è|ho|ha|sto|sta)\b/gi,
            markers: /\b(l'|un'|dell'|all'|dall'|nell'|sull'|c'è|c'era|quest'|quell')[a-zàèéìòù]/gi,
            chars: /[àèéìòù]/g
        },
        en: {
            strong: /\b(the|and|with|this|that|from|what|how|why|your|you|you're|don't|didn't|won't|can't|isn't|aren't|wasn't|weren't|shouldn't|wouldn't|couldn't)\b/gi,
            medium: /\b(you|for|are|but|not|all|can|his|her|was|one|our|out|who|get|new|now|way|may|two|day)\b/gi,
            markers: /\b(isn't|aren't|wasn't|weren't|doesn't|haven't|hasn't|wouldn't|couldn't|shouldn't)\b/gi,
            chars: null
        },
        es: {
            strong: /\b(los|las|una|unos|unas|para|pero|porque|porqué|qué|cómo|cuándo|dónde|quién|más|muy|está|están)\b/gi,
            medium: /\b(el|la|de|en|por|con|del|al|un|es|son|se|lo|le|su|sus|mi|tu|ya|si|no)\b/gi,
            markers: /[¿¡ñÑáéíóúÁÉÍÓÚ]/g,
            chars: null
        },
        fr: {
            strong: /\b(les|des|une|pour|avec|dans|sur|par|plus|moins|très|tout|tous|toute|toutes|mais|donc|alors|quand|comme|sans|aussi|encore|toujours|jamais|rien|être|avoir|faire|dire|voir|savoir|pouvoir|vouloir|devoir)\b/gi,
            medium: /\b(le|la|de|du|au|aux|un|en|et|ou|est|ce|se|ne|pas|je|tu|il|elle|nous|vous|ils|elles)\b/gi,
            markers: /\b(c'est|j'ai|n'est|qu'il|qu'on|d'un|d'une|l'on|aujourd'hui)\b|[çœêîôûëïüéèà]/gi,
            chars: null
        },
        de: {
            strong: /\b(der|die|das|den|dem|des|ein|eine|einer|eines|einem|einen|und|oder|aber|nicht|mit|auf|für|von|zu|ist|sind|war|waren|hat|haben|wird|werden|kann|können|muss|müssen|will|wollen|über|unter|zwischen|durch|gegen|ohne|nach|vor|seit|während|weil|dass|wenn|wie|was|wer|wo|warum)\b/gi,
            medium: /\b(zu|im|am|um|an|in|es|so|da|ja|ab|ob|zum|zur|vom|beim)\b/gi,
            markers: /[äöüßÄÖÜ]/g,
            chars: null
        },
        pt: {
            strong: /\b(não|nao|voce|você|vocês|para|com|por|mais|muito|muita|muitos|muitas|tudo|todos|todas|também)\b/gi,
            medium: /\b(os|as|um|uma|uns|umas|do|da|dos|das|no|na|nos|nas|ao|aos|pelo|pela|em|ou|se|mas|já|eu|ele|ela)\b/gi,
            markers: /[ãõçãéôáéíóúÃÕÇ]/g,
            chars: null
        }
    };

    function countMatches(text, regex) {
        if (!regex) return 0;
        const m = text.match(regex);
        return m ? m.length : 0;
    }

    function detectLanguage(text) {
        if (!text || text.length < 3) return { lang: null, score: 0, margin: 0 };

        // Script non-latini: riconoscimento istantaneo e ad altissima confidenza
        const jaCount = countMatches(text, /[\u3040-\u309F\u30A0-\u30FF]/g);
        if (jaCount >= 2) return { lang: 'ja', score: jaCount * 3, margin: jaCount * 3 };

        const koCount = countMatches(text, /[\uAC00-\uD7AF\u1100-\u11FF]/g);
        if (koCount >= 2) return { lang: 'ko', score: koCount * 3, margin: koCount * 3 };

        const scores = [];
        for (const [lang, profile] of Object.entries(LANG_PROFILES)) {
            let s = 0;
            s += countMatches(text, profile.strong) * 2.5;
            s += countMatches(text, profile.medium) * 0.7;
            s += countMatches(text, profile.markers) * 2.5;
            if (profile.chars) s += Math.min(countMatches(text, profile.chars), 2) * 0.8;
            scores.push({ lang, score: s });
        }

        scores.sort((a, b) => b.score - a.score);
        const top = scores[0];
        const second = scores[1] || { score: 0 };
        const margin = top.score - second.score;

        if (top.score >= 2.2 && margin >= 1.2) {
            return { lang: top.lang, score: top.score, margin };
        }
        return { lang: null, score: top.score, margin };
    }

    // 4. Parser JSON sicuro per ytInitialData dalla pagina /about
    function extractYtInitialData(html) {
        const markers = ['var ytInitialData = ', 'window["ytInitialData"] = ', "window['ytInitialData'] = "];
        let startIdx = -1;
        for (const marker of markers) {
            const idx = html.indexOf(marker);
            if (idx !== -1) {
                startIdx = html.indexOf('{', idx + marker.length);
                break;
            }
        }
        if (startIdx === -1) return null;

        let depth = 0;
        let inString = false;
        let escaped = false;
        for (let i = startIdx; i < html.length; i++) {
            const ch = html[i];
            if (inString) {
                if (escaped) {
                    escaped = false;
                } else if (ch === '\\') {
                    escaped = true;
                } else if (ch === '"') {
                    inString = false;
                }
            } else {
                if (ch === '"') {
                    inString = true;
                } else if (ch === '{') {
                    depth++;
                } else if (ch === '}') {
                    depth--;
                    if (depth === 0) {
                        try {
                            return JSON.parse(html.slice(startIdx, i + 1));
                        } catch {
                            return null;
                        }
                    }
                }
            }
        }
        return null;
    }

    function findKeyDeep(root, targetKey) {
        if (!root || typeof root !== 'object') return null;
        const stack = [root];
        let visited = 0;
        while (stack.length > 0 && visited < 15000) {
            const node = stack.pop();
            visited++;
            if (!node || typeof node !== 'object') continue;
            if (Object.prototype.hasOwnProperty.call(node, targetKey)) {
                return node[targetKey];
            }
            if (Array.isArray(node)) {
                for (let i = node.length - 1; i >= 0; i--) {
                    if (node[i] && typeof node[i] === 'object') stack.push(node[i]);
                }
            } else {
                const vals = Object.values(node);
                for (let i = vals.length - 1; i >= 0; i--) {
                    if (vals[i] && typeof vals[i] === 'object') stack.push(vals[i]);
                }
            }
        }
        return null;
    }

    function parseChannelAboutHtml(html) {
        let rawCountry = null;
        let description = '';
        let name = '';

        const data = extractYtInitialData(html);
        if (data) {
            const aboutVM = findKeyDeep(data, 'aboutChannelViewModel');
            if (aboutVM && typeof aboutVM === 'object') {
                if (typeof aboutVM.country === 'string' && aboutVM.country.trim()) {
                    rawCountry = aboutVM.country.trim();
                }
                if (typeof aboutVM.description === 'string') {
                    description = aboutVM.description.trim();
                }
            }

            if (!rawCountry) {
                const legacyAbout = findKeyDeep(data, 'channelAboutFullMetadataRenderer');
                if (legacyAbout?.country?.simpleText) {
                    rawCountry = legacyAbout.country.simpleText.trim();
                }
                if (!description && legacyAbout?.description?.simpleText) {
                    description = legacyAbout.description.simpleText.trim();
                }
            }

            const meta = findKeyDeep(data, 'channelMetadataRenderer');
            if (meta && typeof meta === 'object') {
                if (typeof meta.title === 'string') name = meta.title.trim();
                if (!description && typeof meta.description === 'string') {
                    description = meta.description.trim();
                }
                if (typeof meta.keywords === 'string' && meta.keywords.trim()) {
                    description = `${description} ${meta.keywords}`.trim();
                }
            }
        }

        // Fallback regex se ytInitialData cambia forma
        if (!rawCountry) {
            const m = html.match(/"aboutChannelViewModel"\s*:\s*\{[\s\S]{0,4000}?"country"\s*:\s*"([^"\\]+)"/);
            if (m && m[1]) rawCountry = m[1].trim();
        }

        const country = normalizeCountry(rawCountry);
        const descLang = description ? detectLanguage(description).lang : null;

        return {
            country,
            rawCountry: rawCountry || null,
            descLang,
            name: name || null,
            failed: false,
            ts: Date.now()
        };
    }

    // 5. Coda asincrona con rate-limiting e backoff su 429
    const fetchQueue = [];
    const queuedSet = new Set();
    let isWorkerRunning = false;
    let pausedUntil = 0;

    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    function isTargetPage() {
        const p = window.location.pathname;
        return p === '/' || p.startsWith('/feed/subscriptions');
    }

    function enqueueChannel(channelKey) {
        if (!channelKey || queuedSet.has(channelKey) || getCacheEntry(channelKey)) return;
        queuedSet.add(channelKey);
        fetchQueue.push(channelKey);
        updateQueueIndicator();
        if (!isWorkerRunning) processQueue();
    }

    async function processQueue() {
        isWorkerRunning = true;
        while (fetchQueue.length > 0) {
            if (!isTargetPage()) {
                await sleep(1500);
                continue;
            }

            const now = Date.now();
            if (now < pausedUntil) {
                const waitMs = Math.min(pausedUntil - now, 5000);
                updateQueueIndicator();
                await sleep(waitMs);
                continue;
            }

            const channelKey = fetchQueue.shift();
            queuedSet.delete(channelKey);
            if (!channelKey || getCacheEntry(channelKey)) {
                updateQueueIndicator();
                continue;
            }

            try {
                const resp = await fetch(`${channelKey}/about`, {
                    credentials: 'same-origin',
                    headers: { 'Accept': 'text/html' }
                });

                if (resp.status === 429 || resp.status === 403) {
                    pausedUntil = Date.now() + 60000;
                    fetchQueue.unshift(channelKey);
                    queuedSet.add(channelKey);
                    console.warn(`[YT-GeoFilter] Rate limit (${resp.status}), pausa coda per 60s.`);
                    updateQueueIndicator();
                    continue;
                }

                if (!resp.ok) {
                    channelCache[channelKey] = { country: null, rawCountry: null, descLang: null, failed: true, ts: Date.now() };
                } else {
                    const html = await resp.text();
                    channelCache[channelKey] = parseChannelAboutHtml(html);
                }
                scheduleSaveCache();
                filterFeed();
            } catch (err) {
                channelCache[channelKey] = { country: null, rawCountry: null, descLang: null, failed: true, ts: Date.now() };
                scheduleSaveCache();
            }

            updateQueueIndicator();
            // Pausa gentile tra le richieste per non sovraccaricare YouTube
            await sleep(650);
        }
        isWorkerRunning = false;
        updateQueueIndicator();
    }

    // 6. Estrazione dati dalle card
    const TITLE_SELECTORS = [
        '#video-title',
        'a.yt-lockup-metadata-view-model__title',
        'a.yt-lockup-metadata-view-model-wiz__title',
        'h3 a[title]',
        'h3 a',
        '.shortsLockupViewModelHostMetadataTitle'
    ];

    function normalizeChannelPath(href) {
        if (!href) return null;
        try {
            const url = new URL(href, location.origin);
            if (!url.hostname.includes('youtube.com')) return null;
            const m = url.pathname.match(/^\/(@[^/?#]+|channel\/UC[^/?#]+|c\/[^/?#]+|user\/[^/?#]+)/i);
            if (!m) return null;
            const matched = '/' + m[1];
            // Gli ID /channel/UC... sono case-sensitive, gli @handle no
            return /^\/channel\//i.test(matched) ? matched : matched.toLowerCase();
        } catch {
            return null;
        }
    }

    function extractCardData(card) {
        if (card.querySelector('ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer')) {
            return null;
        }

        let title = '';
        for (const sel of TITLE_SELECTORS) {
            const el = card.querySelector(sel);
            if (!el) continue;
            const txt = (el.textContent || el.getAttribute('title') || '').replace(/\s+/g, ' ').trim();
            if (txt) {
                title = txt;
                break;
            }
        }

        let channelKey = null;
        let channelLabel = '';
        const links = card.querySelectorAll('a[href]');
        for (const a of links) {
            const key = normalizeChannelPath(a.getAttribute('href'));
            if (key) {
                channelKey = key;
                const txt = (a.textContent || a.getAttribute('title') || a.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
                if (txt && !channelLabel) {
                    channelLabel = txt.replace(/^(vai al canale\s+|go to channel\s+)/i, '').trim();
                }
                if (a.textContent && a.textContent.trim()) break;
            }
        }

        if (!title && !channelKey) return null;
        return { title, channelKey, channelLabel: channelLabel || channelKey || '' };
    }

    // 7. Motore di decisione (Waterfall: Override -> Cache /about -> Lingua titolo -> Coda)
    function evaluateCard(card) {
        const info = extractCardData(card);
        if (!info) return { ready: false };

        const targetObj = TARGET_MAP[state.target];
        const ov = getOverridesForTarget(state.target);
        const key = info.channelKey;

        // Livello 0: Override manuale dell'utente
        if (key && ov.allow.includes(key)) {
            return { ready: true, show: true, badge: `${targetObj.code} • manuale`, key, label: info.channelLabel, isAllowed: true };
        }
        if (key && ov.block.includes(key)) {
            return { ready: true, show: false, badge: 'bloccato', key, label: info.channelLabel, isBlocked: true };
        }

        const cached = key ? getCacheEntry(key) : null;
        const titleDet = detectLanguage(info.title);

        // Livello 1: Canale presente in cache (già verificato su /about)
        if (cached) {
            if (cached.country === targetObj.code) {
                return { ready: true, show: true, badge: `${cached.country} • /about`, key, label: info.channelLabel };
            }

            if (state.mode === 'country') {
                const cLabel = cached.country ? cached.country.replace(/^OTHER:/, '') : 'no paese';
                return { ready: true, show: false, badge: `${cLabel} • /about`, key, label: info.channelLabel };
            }

            // Modalità Auto: se il canale dichiara un altro paese, passa solo se bio e titolo sono nella lingua target
            if (cached.country && cached.country !== targetObj.code) {
                const sameLangBio = cached.descLang === targetObj.lang && titleDet.lang === targetObj.lang;
                const cLabel = cached.country.replace(/^OTHER:/, '');
                return {
                    ready: true,
                    show: sameLangBio,
                    badge: sameLangBio ? `${cLabel} (${targetObj.lang})` : `${cLabel} • /about`,
                    key,
                    label: info.channelLabel
                };
            }

            // Paese non impostato dal creator su YouTube: usiamo lingua della bio, poi lingua del titolo
            if (cached.descLang) {
                const ok = cached.descLang === targetObj.lang;
                return { ready: true, show: ok, badge: `bio:${cached.descLang}`, key, label: info.channelLabel };
            }
            const okTitle = titleDet.lang === targetObj.lang;
            return {
                ready: true,
                show: okTitle,
                badge: titleDet.lang ? `titolo:${titleDet.lang}` : 'n/d',
                key,
                label: info.channelLabel
            };
        }

        // Livello 2: Canale sconosciuto -> accodiamo il fetch su /about e intanto decidiamo provvisoriamente dal titolo
        if (key && state.mode !== 'off') {
            enqueueChannel(key);
        }

        if (state.mode === 'country') {
            return { ready: true, show: false, badge: '⏳ verifica', key, label: info.channelLabel };
        }

        const provisionalShow = titleDet.lang === targetObj.lang;
        return {
            ready: true,
            show: provisionalShow,
            badge: provisionalShow ? `⏳ ${titleDet.lang}` : '⏳ verifica',
            key,
            label: info.channelLabel
        };
    }

    // 8. Override 1-clic per paese
    function setChannelOverride(channelKey, action) {
        if (!channelKey) return;
        const ov = getOverridesForTarget(state.target);
        ov.allow = ov.allow.filter(k => k !== channelKey);
        ov.block = ov.block.filter(k => k !== channelKey);
        if (action === 'allow') ov.allow.push(channelKey);
        if (action === 'block') ov.block.push(channelKey);
        saveState();
        filterFeed();
    }

    function attachCardOverlay(card, res) {
        if (!res.key) return;
        const sig = `${res.key}|${res.badge}|${Boolean(res.isAllowed)}|${Boolean(res.isBlocked)}|${state.target}`;
        let box = card.querySelector('.yt-it-card-actions');
        if (box && box.dataset.sig === sig) return;

        if (!box) {
            box = document.createElement('div');
            box.className = 'yt-it-card-actions';
            card.style.position = 'relative';
            card.appendChild(box);
        } else {
            box.replaceChildren();
        }
        box.dataset.sig = sig;

        const badge = document.createElement('span');
        badge.className = 'yt-it-card-badge';
        badge.textContent = res.badge;
        badge.title = `Canale: ${res.label} (${res.key})`;
        box.appendChild(badge);

        const targetObj = TARGET_MAP[state.target];
        if (!res.isAllowed) {
            const allowBtn = document.createElement('button');
            allowBtn.type = 'button';
            allowBtn.className = 'yt-it-card-btn';
            allowBtn.textContent = `+ ${targetObj.flag}`;
            allowBtn.title = `Consenti sempre "${res.label}" per ${targetObj.label}`;
            allowBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                setChannelOverride(res.key, 'allow');
            });
            box.appendChild(allowBtn);
        }

        if (!res.isBlocked) {
            const blockBtn = document.createElement('button');
            blockBtn.type = 'button';
            blockBtn.className = 'yt-it-card-btn';
            blockBtn.textContent = '✕';
            blockBtn.title = `Nascondi sempre "${res.label}" per ${targetObj.label}`;
            blockBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                setChannelOverride(res.key, 'block');
            });
            box.appendChild(blockBtn);
        }
    }

    // 9. UI flottante (100% Trusted Types safe, zero innerHTML)
    function injectStyles() {
        if (!document.head || document.getElementById('yt-geo-filter-style')) return;
        const style = document.createElement('style');
        style.id = 'yt-geo-filter-style';
        style.textContent = `
            .yt-geo-hidden { display: none !important; }
            #yt-geo-bar {
                position: fixed;
                bottom: 20px;
                right: 20px;
                z-index: 9999;
                display: flex;
                align-items: center;
                gap: 5px;
                padding: 6px 10px;
                border-radius: 999px;
                background: var(--yt-spec-raised-background, #212121);
                color: var(--yt-spec-text-primary, #f1f1f1);
                border: 1px solid var(--yt-spec-10-percent-layer, rgba(255,255,255,0.14));
                box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
                font-family: "Roboto", "Arial", sans-serif;
                font-size: 12px;
                user-select: none;
            }
            #yt-geo-bar select {
                background: var(--yt-spec-raised-background, #212121);
                color: var(--yt-spec-text-primary, #f1f1f1);
                border: 1px solid var(--yt-spec-10-percent-layer, rgba(255,255,255,0.18));
                border-radius: 999px;
                padding: 4px 8px;
                font-size: 12px;
                font-weight: 500;
                cursor: pointer;
                outline: none;
            }
            #yt-geo-bar select option {
                background: var(--yt-spec-raised-background, #212121);
                color: var(--yt-spec-text-primary, #f1f1f1);
            }
            #yt-geo-bar button {
                background: transparent;
                color: inherit;
                border: 1px solid transparent;
                border-radius: 999px;
                padding: 5px 9px;
                cursor: pointer;
                font-size: 12px;
                font-weight: 500;
                transition: background 0.15s ease;
            }
            #yt-geo-bar button:hover {
                background: var(--yt-spec-10-percent-layer, rgba(255,255,255,0.1));
            }
            #yt-geo-bar button.active {
                background: var(--yt-spec-text-primary, #f1f1f1);
                color: var(--yt-spec-base-background, #0f0f0f);
            }
            #yt-geo-bar .yt-geo-sep {
                width: 1px;
                height: 16px;
                background: var(--yt-spec-10-percent-layer, rgba(255,255,255,0.18));
            }
            #yt-geo-bar .yt-geo-meta {
                opacity: 0.78;
                font-variant-numeric: tabular-nums;
                padding: 0 3px;
                white-space: nowrap;
            }
            .yt-it-card-actions {
                position: absolute;
                top: 8px;
                right: 8px;
                z-index: 25;
                display: flex;
                align-items: center;
                gap: 4px;
                opacity: 0;
                transition: opacity 0.15s ease;
            }
            ytd-rich-item-renderer:hover .yt-it-card-actions,
            ytd-video-renderer:hover .yt-it-card-actions,
            ytd-grid-video-renderer:hover .yt-it-card-actions {
                opacity: 1;
            }
            .yt-it-card-badge {
                background: rgba(15, 15, 15, 0.85);
                color: #d4d4d4;
                border: 1px solid rgba(255, 255, 255, 0.18);
                border-radius: 999px;
                padding: 3px 8px;
                font-size: 10.5px;
                font-weight: 500;
            }
            .yt-it-card-btn {
                background: rgba(15, 15, 15, 0.9);
                color: #ffffff;
                border: 1px solid rgba(255, 255, 255, 0.25);
                border-radius: 999px;
                padding: 3px 8px;
                font-size: 11px;
                font-weight: 600;
                cursor: pointer;
                transition: transform 0.12s ease, background 0.12s ease;
            }
            .yt-it-card-btn:hover {
                transform: scale(1.06);
                background: #000000;
            }
        `;
        document.head.appendChild(style);
    }

    function createBarBtn(text, title, key, val) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = text;
        b.title = title;
        b.dataset[key] = val;
        return b;
    }

    function updateQueueIndicator() {
        const el = document.getElementById('yt-geo-queue');
        if (!el) return;
        const cachedCount = Object.keys(channelCache).length;
        if (Date.now() < pausedUntil) {
            el.textContent = '⏸ 429';
            el.title = 'In pausa temporanea per rate-limit YouTube';
        } else if (fetchQueue.length > 0 || isWorkerRunning) {
            el.textContent = `🔍 ${fetchQueue.length + (isWorkerRunning ? 1 : 0)}`;
            el.title = `Verifica /about in corso • ${cachedCount} canali in cache`;
        } else {
            el.textContent = `💾 ${cachedCount}`;
            el.title = `${cachedCount} canali salvati in cache locale`;
        }
    }

    function ensureControlBar() {
        let bar = document.getElementById('yt-geo-bar');
        const onTarget = isTargetPage();

        if (!onTarget) {
            if (bar) bar.classList.add('yt-geo-hidden');
            return null;
        }

        if (!bar && document.body) {
            bar = document.createElement('div');
            bar.id = 'yt-geo-bar';

            const select = document.createElement('select');
            select.id = 'yt-geo-target';
            select.title = 'Seleziona paese / lingua target';
            for (const t of TARGETS) {
                const opt = document.createElement('option');
                opt.value = t.code;
                opt.textContent = `${t.flag} ${t.label}`;
                select.appendChild(opt);
            }
            select.value = state.target;
            select.addEventListener('change', () => {
                state.target = select.value;
                saveState();
                filterFeed();
            });
            bar.appendChild(select);

            bar.appendChild(createBarBtn('Auto', 'Paese da /about + fallback lingua bio/titolo', 'mode', 'auto'));
            bar.appendChild(createBarBtn('Solo Paese', 'Solo canali che dichiarano il paese scelto su /about', 'mode', 'country'));
            bar.appendChild(createBarBtn('Tutti', 'Mostra tutto il feed', 'mode', 'off'));

            const sep = document.createElement('span');
            sep.className = 'yt-geo-sep';
            bar.appendChild(sep);

            bar.appendChild(createBarBtn('Shorts', 'Nascondi o mostra le sezioni Shorts', 'toggle', 'shorts'));
            bar.appendChild(createBarBtn('↓', 'Scorri in basso per caricare altri video', 'action', 'more'));

            const count = document.createElement('span');
            count.className = 'yt-geo-meta';
            count.id = 'yt-geo-count';
            count.textContent = '0/0';
            bar.appendChild(count);

            const queue = document.createElement('span');
            queue.className = 'yt-geo-meta';
            queue.id = 'yt-geo-queue';
            queue.textContent = '💾 0';
            bar.appendChild(queue);

            bar.addEventListener('click', (e) => {
                const btn = e.target.closest('button');
                if (!btn) return;
                if (btn.dataset.mode) {
                    state.mode = btn.dataset.mode;
                    saveState();
                    filterFeed();
                } else if (btn.dataset.toggle === 'shorts') {
                    state.hideShorts = !state.hideShorts;
                    saveState();
                    filterFeed();
                } else if (btn.dataset.action === 'more') {
                    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
                }
            });

            document.body.appendChild(bar);
        }

        if (!bar) return null;

        bar.classList.remove('yt-geo-hidden');
        const sel = bar.querySelector('#yt-geo-target');
        if (sel && sel.value !== state.target) sel.value = state.target;

        bar.querySelectorAll('button[data-mode]').forEach(b => {
            b.classList.toggle('active', b.dataset.mode === state.mode);
        });
        const shortsBtn = bar.querySelector('button[data-toggle="shorts"]');
        if (shortsBtn) {
            shortsBtn.classList.toggle('active', state.hideShorts);
            shortsBtn.textContent = state.hideShorts ? 'No Shorts' : 'Shorts';
        }
        updateQueueIndicator();
        return bar;
    }

    // 10. Loop di filtraggio (observer scollegato durante le modifiche DOM)
    let observer = null;

    function filterFeed() {
        if (observer) observer.disconnect();

        try {
            injectStyles();
            const bar = ensureControlBar();
            if (!isTargetPage()) return;

            const subtype = window.location.pathname.startsWith('/feed/subscriptions')
                ? 'subscriptions'
                : 'home';

            const feedContainer =
                document.querySelector(`ytd-browse[page-subtype="${subtype}"]:not([hidden])`) ||
                document.querySelector(`ytd-browse[page-subtype="${subtype}"]`) ||
                document;

            feedContainer.querySelectorAll('ytd-rich-section-renderer').forEach(section => {
                const isShorts = Boolean(
                    section.querySelector('ytd-rich-shelf-renderer[is-shorts], ytd-reel-shelf-renderer')
                );
                if (isShorts) {
                    section.classList.toggle('yt-geo-hidden', state.mode !== 'off' && state.hideShorts);
                }
            });

            const cards = feedContainer.querySelectorAll(
                'ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer'
            );
            let visibleCount = 0;
            let totalEvaluated = 0;

            cards.forEach(card => {
                if (card.closest('ytd-rich-shelf-renderer')) return;
                if (card.tagName !== 'YTD-RICH-ITEM-RENDERER' && card.closest('ytd-rich-item-renderer')) return;

                const res = evaluateCard(card);
                if (!res.ready) return;

                totalEvaluated++;
                attachCardOverlay(card, res);

                const shouldHide = state.mode !== 'off' && !res.show;
                card.classList.toggle('yt-geo-hidden', shouldHide);
                if (!shouldHide) visibleCount++;
            });

            feedContainer.querySelectorAll('ytd-rich-grid-row').forEach(row => {
                const items = row.querySelectorAll('ytd-rich-item-renderer');
                if (items.length === 0) return;
                const anyVisible = Array.from(items).some(i => !i.classList.contains('yt-geo-hidden'));
                row.classList.toggle('yt-geo-hidden', !anyVisible);
            });

            const countEl = bar && bar.querySelector('#yt-geo-count');
            const txt = `${visibleCount}/${totalEvaluated}`;
            if (countEl && countEl.textContent !== txt) countEl.textContent = txt;
        } catch (err) {
            console.error('[YT-GeoFilter v3.0] Errore:', err);
        } finally {
            if (observer && document.body) {
                observer.observe(document.body, { childList: true, subtree: true });
            }
        }
    }

    let debounceTimer;
    observer = new MutationObserver((mutations) => {
        const relevant = mutations.some(m => {
            const t = m.target;
            if (!(t instanceof Element)) return false;
            return !t.closest('#yt-geo-bar') && !t.closest('.yt-it-card-actions');
        });
        if (!relevant) return;
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(filterFeed, 250);
    });

    // Helper di ispezione da Console (window.ytGeoFilter)
    window.ytGeoFilter = {
        stats() {
            const entries = Object.values(channelCache);
            const byCountry = {};
            for (const e of entries) {
                const k = e.country || (e.descLang ? `bio:${e.descLang}` : 'unknown');
                byCountry[k] = (byCountry[k] || 0) + 1;
            }
            console.table(byCountry);
            return { cached: entries.length, queued: fetchQueue.length, byCountry };
        },
        inspect(handleOrKey) {
            return channelCache[handleOrKey] || channelCache[handleOrKey.toLowerCase()] || null;
        },
        clearCache() {
            channelCache = {};
            localStorage.removeItem(CACHE_KEY);
            console.log('[YT-GeoFilter] Cache svuotata.');
            filterFeed();
        }
    };

    console.log('[YT-GeoFilter v3.0] Avviato — usa ytGeoFilter.stats() in console per ispezionare la cache.');
    filterFeed();
    window.addEventListener('yt-navigate-finish', () => setTimeout(filterFeed, 250));
})();
