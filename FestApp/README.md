# FestApp — Party Planner

Planner statico per organizzare eventi: invitati, profili Food e Bevande, menu modulare, cocktail, budget e lista della spesa. Non richiede account, build o backend. Le mappe e i servizi di ricerca di luoghi richiedono rete e possono richiedere configurazione esterna.

## Cosa include

- Tipi evento raggruppati: grigliata e buffet, pranzi e cene anche stagionali, apericena e festa drink, spiaggia e serate a tema messicano o orientale.
- Categorie Food selezionabili e accordion; le ricette già scelte restano salvate quando cambia il tipo di evento.
- Catalogo ricette ricercabile, con categoria, tag, compatibilità evento e ingredienti.
- Profili Food modificabili: impatto sulle quantità ed esclusioni per categoria. Sono inclusi anche profili vegetariano e vegano. Le preferenze e gli allergeni sono promemoria: alcuni nomi di ingredienti producono avvisi indicativi, ma le ricette non sono verificate per allergeni o contaminazioni.
- Profili Bevande modificabili: il totale per persona e le preferenze riguardano le bevande alcoliche; «Solo analcolici» non contribuisce a tale totale.
- Mixer Bevande: ripartisce al 100% birra, vino, cocktail e altre bevande. In aggiunta propone inizialmente due porzioni analcoliche per ogni partecipante al Bar, inclusi gli ospiti «Solo analcolici»; porzioni e confezioni sono modificabili e la categoria va selezionata per comparire nella spesa. I vecchi pesi alcolici vengono ricalcolati proporzionalmente: quantità e costi stimati degli eventi esistenti possono cambiare.
- I cocktail personali rientrano nella quota cocktail alcolica; le ricette analcoliche composte da più ingredienti non sono ancora gestite separatamente. Una bevanda analcolica può essere inserita nella categoria Analcolici.
- Lista base barbecue conservata integralmente; gli ingredienti delle ricette sono righe derivate e aggregate, senza duplicare o alterare i prodotti originali.
- Quantità e prezzi delle ricette modificabili nel Food e nella spesa; ricette e cocktail personali sono conservati nell'evento. Nel Bar si possono regolare formati, quantità e prezzi delle confezioni.
- Backup JSON per evento o intera libreria, importazione come nuove copie, ripristino dell’ultimo backup disponibile ed esportazione Word.
- Scheda evento locale con nome, data, luogo, note, budget obiettivo e costo stimato per ospite.
- Più eventi indipendenti: creali dalla home, passa da uno all'altro e ritrovali nella libreria locale. Ogni evento conserva le proprie scelte.
- RSVP per invitato (confermato, forse, invitato, assente), gruppi facoltativi creabili e rinominabili, e scelta esplicita se includere i “forse” nei calcoli. Rimuovere un gruppo richiede conferma e conserva gli ospiti senza assegnazione.
- Controllo di completezza, spesa sul campo mobile-first, fogli operativi stampabili, piano avanzi e libreria locale di eventi/template.
- La lista delle voci ancora da acquistare può essere copiata per condividerla in chat, se il browser consente l'accesso agli appunti.
- La spesa può essere esportata anche in CSV con quantità, prezzi disponibili, stato e indicazione delle stime parziali. Il file usa separatore `;`, decimale con virgola e UTF-8; include anche le voci già acquistate con quantità positiva.
- Una bevanda presente anche negli ingredienti cocktail è riunita in una riga quando nome, formato, prezzo e stato d'acquisto coincidono; le confezioni già arrotondate vengono sommate. Se entrambe le quantità sono automatiche, la spesa può segnalare quante confezioni basterebbero riunendo i volumi: è solo un suggerimento e non cambia la lista o il budget. Negli altri casi le righe restano separate, con un avviso. Le regolazioni originali restano conservate.

Le stime Food e Bevande sono uno strumento di organizzazione, non raccomandazioni nutrizionali o di consumo. Il paese dell'evento è selezionabile, ma non modifica i prezzi: gli importi inseriti, salvati ed esportati restano in euro. Si può scegliere di visualizzare nel piano un equivalente indicativo in sterline, franchi svizzeri o dollari USA, inserendo manualmente il tasso e, facoltativamente, la sua data. L'equivalente non è una stima dei prezzi locali e non aggiorna automaticamente il cambio. I prezzi iniziali sono indicativi e privi di rilevazione di mercato aggiornata; zero viene trattato come prezzo mancante. Il budget segnala le stime parziali. Inserimento dei prezzi in altre valute e prezzi locali non sono ancora disponibili.

L'elenco dei 14 gruppi di allergeni è ispirato alle indicazioni della [Commissione europea](https://food.ec.europa.eu/food-safety/campaign-2026/allergies_en). Il confronto automatico usa soltanto una lista parziale di nomi e può produrre sia segnalazioni imprecise sia omissioni: non individua ingredienti nascosti o contaminazioni. L'assenza di avvisi non è una garanzia; controllare ricette, etichette, preparazione e necessità degli ospiti.

Il lattosio è un promemoria aggiuntivo distinto dall'allergia al latte: l'intolleranza al lattosio non equivale a un'allergia alle proteine del latte. Il confronto basato sui nomi non stabilisce se un prodotto sia adatto; verificare etichetta e necessità dell'ospite. [Approfondimento NHS](https://www.nhs.uk/Live-well/eat-well/food-types/milk-and-dairy-nutrition/).

## Luoghi e suggerimenti

Il luogo indicativo e l'indirizzo si possono digitare senza configurazioni. Aprendo Google Maps o la mappa incorporata, l'indirizzo viene inviato a Google; la mappa incorporata attuale è un collegamento di ricerca e la sua disponibilità non è garantita. Il link condiviso contiene la ricerca testuale, quindi è opportuno controllare il risultato: non identifica necessariamente un punto univoco.

È predisposto un widget facoltativo di suggerimenti Google, disattivato di default. Per una futura configurazione, inserire una chiave browser nell'attributo `content` del meta `festapp-google-maps-key` in `index.html`; la chiave sarà visibile ai visitatori e va limitata a siti e API autorizzati. Il widget viene caricato solo dopo il pulsante esplicito, informa che le ricerche sono inviate a Google e conserva l'alternativa manuale. Richiede un progetto Google Maps Platform, API abilitate, chiave e fatturazione configurata: non sono stati creati o attivati. Le richieste possono generare costi secondo volume e modalità di sessione; verificare prezzi e termini attuali prima dell'attivazione. La selezione salva testo e indirizzo, non coordinate o identificativo univoco. La compatibilità del widget non è stata verificata con una chiave reale.

Riferimenti ufficiali: [widget Place Autocomplete](https://developers.google.com/maps/documentation/javascript/place-autocomplete-new), [uso e fatturazione Maps JavaScript](https://developers.google.com/maps/documentation/javascript/usage-and-billing), [prezzi delle sessioni](https://developers.google.com/maps/documentation/javascript/session-pricing) e [requisiti Maps Embed API](https://developers.google.com/maps/documentation/embed/quickstart). L'iframe di ricerca attuale non va confuso con un'integrazione verificata della Maps Embed API.

## Fonti d'ispirazione Food

Le schede sono composizioni e dosi indicative per la pianificazione, non riproduzioni delle istruzioni originali. Tra le fonti consultate: [farro e verdure speziate](https://www.cucchiaio.it/ricetta/insalata-di-farro-con-verdure-speziate/), [polpette di melanzane](https://www.cucchiaio.it/ricetta/ricetta-polpette-melanzane/), [idee falafel](https://www.bbcgoodfood.com/recipes/collection/falafel), [insalate di lenticchie](https://www.bbcgoodfood.com/recipes/collection/lentil-salad-recipes) e [idee vegetariane per una cena](https://www.bbcgoodfood.com/recipes/collection/vegetarian-dinner-party-recipes). Le nuove schede non hanno prezzi precompilati; le esigenze alimentari e le etichette vanno sempre controllate separatamente.

Altre ispirazioni: [pasta fredda con ceci e olive](https://blog.giallozafferano.it/incucinaconlucy/ricetta-pasta-fredda-con-ceci-pomodorini-e-olive/), [insalata di mais e fagioli neri](https://www.bbcgoodfood.com/recipes/corn-black-bean-salsa) e [carote con cumino e menta](https://www.bbcgoodfood.com/recipes/middle-eastern-carrot-salad). Gli ingredienti e le porzioni di FestApp sono adattati come stime modificabili.

Per il nuovo gruppo di proposte internazionali sono state consultate idee di [falafel e tabbouleh](https://www.bbcgoodfood.com/recipes/falafels-houmous-tabbouleh), [shakshuka](https://www.bbcgoodfood.com/us/recipes/shakshuka) e [tacos vegetariani con patate dolci](https://www.loveandlemons.com/sweet-potato-tacos/). Le schede FestApp sono composizioni indipendenti, con quantità indicative per persona e prezzi lasciati vuoti; non sono copie delle ricette fonte.

## Fonti d'ispirazione Bar

Le dosi dei cocktail aggiunti sono state elaborate consultando le schede ufficiali IBA di [Aviation](https://iba-world.com/iba-cocktail/aviation/), [Bee’s Knees](https://iba-world.com/iba-cocktail/bees-knees/), [Bellini](https://iba-world.com/iba-cocktail/bellini/), [Boulevardier](https://iba-world.com/iba-cocktail/boulevardier/) e [Bramble](https://iba-world.com/iba-cocktail/bramble/). Sono quantità per drink usate per stimare ingredienti e spesa; preparazione, dosi e servizio vanno adattati dall’organizzatore.

Per altre varianti: [spiedini di pollo e limone](https://www.bbcgoodfood.com/recipes/chicken-lemon-skewers), [anguria e feta](https://www.cucchiaio.it/ricetta/ricetta-insalta-danguria-greca/) e [crema di peperoni e noci](https://www.bbcgoodfood.com/recipes/7988/tangy-roast-pepper-and-walnut-dip). Le schede dell'app sono adattamenti con dosi indicative, senza prezzi precompilati.

## Avvio locale

Per una consultazione rapida si può aprire `index.html` direttamente in un browser moderno. Per usare IndexedDB e provare la stessa modalità prevista per una futura pubblicazione, avvia un normale server statico dalla cartella del progetto:

```sh
cd FestApp
python3 -m http.server 4173
```

Poi visita `http://127.0.0.1:4173`.

Non c’è una fase di build: questa stessa cartella è pronta per un hosting statico quando sarà il momento.

## Verifiche

Non sono necessari pacchetti aggiuntivi:

```sh
cd FestApp
node scripts/verify.mjs
node --test tests/calculations.test.mjs
```

La verifica statica controlla file collegati, percorsi relativi e sintassi. I test coprono anche migrazioni, calcoli, backup simulati e alcuni errori di transizione: non sostituiscono le prove in un browser reale, il ripristino IndexedDB, le esportazioni o i controlli mobile e di accessibilità. Lo stato delle prove è in `ROADMAP.md`.

## Struttura

```text
FestApp/
├── index.html                 # Pagina, navigazione e accessibilità di base
├── css/app.css                # Design condiviso e breakpoint responsive
├── data/
│   ├── defaults.js             # Lista base, cocktail, bottiglie e chiavi legacy
│   └── food-drinks.js          # Profili, tipi evento, categorie e catalogo ricette
├── js/
│   ├── formatters.js           # Numeri sicuri, valuta, escape HTML e ID
│   ├── state.js                # Stato iniziale e importazione legacy
│   ├── storage.js              # IndexedDB, JSON, backup e migrazioni
│   ├── calculations.js         # Quantità, budget, mix e ingredienti derivati
│   ├── render/ui.js            # Rendering delle tappe e del catalogo integrato
│   └── app.js                  # Azioni dell’interfaccia e navigazione
├── scripts/verify.mjs          # Controllo statico senza dipendenze
└── tests/calculations.test.mjs # Regressioni di calcolo e migrazione
```

Le cartelle per build, asset o dipendenze non sono state create perché non servono alla versione attuale.

## Dati locali e compatibilità

Lo stato dell’evento usa `EVENT_SCHEMA = 6`; gli store IndexedDB esistenti rimangono allo schema `3`, quindi non vengono ricreati né cancellati. Durante la migrazione dallo schema 5, il vecchio formato predefinito degli altri alcolici (200 ml per porzione / 1000 ml per confezione) diventa 40 / 700 ml. Altri formati salvati dall’utente vengono mantenuti. Restano supportate le chiavi `localStorage` esistenti:

- `party-planner-unified-v1`
- `grigliata-rauscedo-control-v1`
- `partyPlannerState`

La migrazione conserva partecipanti, prodotti manuali, quantità, acquisti, prezzi, bottiglie, cocktail e filtri. Gli invitati esistenti vengono mantenuti come **confermati**, così i risultati precedenti restano invariati; le nuove informazioni RSVP, scheda evento e piano avanzi sono opzionali. I vecchi pesi dei cocktail diventano percentuali; se erano presenti cocktail selezionati senza mixer, l’intenzione precedente viene mantenuta assegnando loro il 100% della sola quota cocktail. La stima alcolica deriva dai profili dei partecipanti pianificati; la scorta analcolica è aggiuntiva.

I dati del browser sono legati all’origine: un file locale, un indirizzo HTTP e un eventuale dominio futuro possono avere archivi separati. Per trasferirli usa **↓ Evento** o **↓ Libreria** sull'origine precedente e **↑ Importa** su quella nuova. Conserva il file JSON in un luogo sicuro: l'importazione aggiunge copie e non sostituisce gli eventi presenti.

Usa **↓ Evento** per esportare l'evento aperto oppure **↓ Libreria** per esportare tutti gli eventi e template. L'importazione di una libreria aggiunge nuove copie senza sovrascrivere gli eventi presenti. La libreria multi-evento richiede IndexedDB disponibile.
Se la libreria contiene record non leggibili, l'esportazione completa si interrompe con un avviso invece di produrre un backup incompleto; gli eventi accessibili possono essere esportati singolarmente.

## Pubblicazione futura

Il progetto è una web app statica. La pubblicazione richiede una scelta esplicita, verifica dei servizi esterni e prove su un'origine reale; non è stata effettuata.

## Sviluppo con Codex

Apri direttamente la cartella FestApp per includere AGENTS.md nelle nuove sessioni. Per riprendere basta la [roadmap](ROADMAP.md). Per cercare nello storico usa ad esempio `rg -n -m 3 'schema evento' ROADMAP-2026-12-14.md`.

Scegli un modello rapido con ragionamento basso per testi e ricerche, uno generalista con livello medio per modifiche circoscritte, uno avanzato con livello alto per migrazioni, concorrenza o regressioni fra moduli. Aumenta il livello se le prove si contraddicono. La scelta resta manuale.

### Decisioni di compatibilità

- Le importazioni aggiungono copie. I prodotti storici si conservano senza inserirli automaticamente in menu estranei.
- La scorta analcolica è separata dal mix alcolico. Le righe Bar si riuniscono solo con nome, formato, prezzo e stato compatibili.
- Gli importi restano in euro. Il cambio manuale serve al confronto. I suggerimenti Google sono facoltativi.

Per questo progetto bastano ricerca locale e Node. Nessun server aggiuntivo o pacchetto della repository è necessario per riprendere il lavoro.
