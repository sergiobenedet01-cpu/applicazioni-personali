# ForkFolio · stato operativo

## Stato
App HTML/JS senza backend: profili Sergio e Francesca, modalità desktop/mobile, ricette e cucina modulare, calendario settimanale, liste e ricorrenti, backup JSON e settimane tipo. Fonte dati separata `forkfolio-data.js`. Restyling desktop/mobile in ForkFolio.html con icone SVG native, temi per profilo, catalogo espandibile senza limite fisso e movimento ridotto. Nessuna nuova dipendenza applicativa.

## Prove
Chromium isolato a 320, 390, 768, 844 (orizzontale), 1024, 1280 e 1440 px. Controllati 94 elementi nel catalogo, ricerca, preferiti, aggiunta al piano, spunta spesa, ricarica, cambio modalità e profilo, apertura selettore calendario. Safari WebDriver non abilitato. Da verificare su iPhone fisico e con backup reali in ambiente isolato.

## Prossima azione
1. Per ogni richiesta futura leggere `AGENTS.md` e la sezione pertinente di `README.md`; ispezionare solo codice e dati coinvolti.
2. Prima di cambiare persistenza o modelli, testare con dati fittizi import/export, profili, assegnazioni e ricarica; preservare dati esistenti.
3. Per modifiche UI verificare desktop e mobile, console e overflow; usare Safari quando disponibile.
