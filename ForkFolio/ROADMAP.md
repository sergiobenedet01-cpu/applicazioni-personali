# ForkFolio · stato operativo

## Stato
App HTML/JS senza backend: profili Sergio e Francesca, modalità desktop/mobile, ricette e cucina modulare, calendario settimanale, liste e ricorrenti, backup JSON e settimane tipo. Fonte dati separata `forkfolio-data.js`. Ultimo intervento applicativo noto: commit `9924d86` (settimane tipo, recenti, ricerca spesa, promemoria backup). La storia completa è nel Git e nella chat; nessun archivio documentale precedente nel progetto è stato spostato.

## Prove
Ultimo controllo documentale: sintassi dei due script, ordine del collegamento dati, 94 ID ricetta univoci e impronte dei file applicativi invariate. Safari è stato aperto, ma la verifica dell'app non è stata completata; console e flussi non sono stati verificati in questa tappa. Le prove precedenti su `9924d86` riportavano salvataggio/applicazione di un modello, ricarica, ricerca spesa e viewport mobile 390 px; non equivalgono a una suite completa. Rivedi le verifiche effettive prima di dichiarare completezza.

## Prossima azione
1. Per ogni richiesta futura leggere `AGENTS.md` e la sezione pertinente di `README.md`; ispezionare solo codice e dati coinvolti.
2. Prima di cambiare persistenza o modelli, testare con dati fittizi import/export, profili, assegnazioni e ricarica; preservare dati esistenti.
3. Per modifiche UI verificare desktop e mobile, console e overflow; usare Safari quando disponibile.
