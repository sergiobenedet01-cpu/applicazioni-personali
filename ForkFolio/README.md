# ForkFolio

App locale per pasti, ricette e spesa; due profili e modalità desktop/mobile condividono la stessa logica. Nessun backend. Aprire `ForkFolio.html` accanto a `forkfolio-data.js`; i font Google sono esterni e il browser usa fallback se offline.

## Mappa rapida

- `ForkFolio.html`: struttura, CSS e JavaScript inline; modalità, profili, pianificazione, calendario, ricette, ingredienti, spesa e backup.
- `forkfolio-data.js`: `STAPLES`, `INGREDIENTS`, `RECIPES`, `SHOP_CATS` esportati come `window.FORKFOLIO_DATA`; caricato prima dello script inline. Mantieni nomi e ID esistenti.
- Stato `ST`: `normalizeState`, `stateForStorage`, `saveState`, `restoreState`. `forkfolio-state-v1-<profilo>` separa i dati dei profili; il profilo Sergio legge anche la chiave legacy `forkfolio-state-v1`. Modalità e profilo hanno chiavi dedicate. Lo storage è locale all'origine/browser: file locale e GitHub Pages possono avere dati distinti; usa backup/import per trasferirli. Non c'è sincronizzazione tra dispositivi.
- `CALENDAR_TYPES`, `fixedCalendarRule`, `calendarGuidance`, `renderCalendarSummary`, `calendarSlotElement`, `renderCalendar`: le regole e le assegnazioni alimentano il riepilogo. Quando si aggiunge una tipologia controllare anche la validazione in `normalizeState`.
- `weekTemplates` salva modelli per profilo; applicarli sostituisce piano e assegnazioni previa conferma. `recentRecipeIds` memorizza le ricette recenti. Entrambi sono nel backup JSON versione 1; verifica compatibilità dei dati precedenti.
- `getStaples`, `buildShoppingGroups`, `renderShop`, `downloadShoppingList`: ricorrenti e ingredienti dei pasti confluiscono nella stessa lista. Le spunte sono indicizzate dal nome normalizzato.
- `renderAll` aggiorna riepilogo, tracker, spesa, home mobile e calendario. Evitare duplicazioni di business logic tra modalità.

## Verifiche

Non sono presenti test o build nel progetto. Controllo sintattico dei due script da questa cartella:

```sh
node --check forkfolio-data.js
node -e "const fs=require('fs'); const s=fs.readFileSync('ForkFolio.html','utf8'); for(const m of s.matchAll(/<script(?![^>]*src=)[^>]*>([\\s\\S]*?)<\\/script>/gi)) new Function(m[1]); console.log('Script inline: sintassi valida')"
```

Controlla caricamento della pagina, console e collegamento del file dati; usa un'origine/browser di prova isolata, senza sovrascrivere dati personali. In base alla modifica verifica profili, pasti, assegnazioni, lista, reset, ricarica, backup/import e viewport desktop/mobile. Segnala esplicitamente le prove non eseguite.

## Pubblicazione

Il repository Git è condiviso con altri progetti. Esamina prima lo stato e pubblica solo modifiche autorizzate in `ForkFolio/`. La versione [GitHub Pages](https://sergiobenedet01-cpu.github.io/applicazioni-personali/ForkFolio/ForkFolio.html) può aggiornarsi con ritardo. Non pubblicare dati utente, backup, URL privati o credenziali.
