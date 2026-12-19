# Preparazione beta — FestApp

## Stato e criteri di ingresso

FestApp è un planner locale: gli RSVP sono registrati dall'organizzatore, non raccolti online. Quantità e prezzi sono stime modificabili. La beta non va presentata come gestionale per catering né come servizio di inviti online.

Prima di invitare utenti esterni verificare su dispositivi e browser reali: creazione evento, invitati e RSVP, profili, Food, Bar, spesa, budget, stampa, refresh, cambio evento, esportazione e importazione JSON, ripristino e perdita di accesso allo storage. Usare dati fittizi nei test. Verificare tastiera, lettore di schermo, zoom e assenza di overflow mobile. Risolvere problemi che causano perdita dati o impediscono il percorso principale.

Verificare licenze e disponibilità del nome; predisporre contatto assistenza, informativa privacy e condizioni coerenti con il trattamento effettivo, con consulenza appropriata prima di una vendita. Non raccogliere preferenze alimentari reali nei test senza informazioni e cautele adeguate. I dati nel browser possono essere cancellati: spiegare l'esportazione e il trasferimento tramite JSON.

## Prova con utenti

Invitare volontariamente circa 15–25 organizzatori a pianificare un evento, senza chiedere dati personali degli invitati. Osservare se riescono a creare il piano, trovare la spesa, comprendere le stime e recuperare un backup. Chiedere cosa hanno trovato confuso, se tornerebbero e quale miglioramento pagherebbero. Il campione è esplorativo, non rappresentativo.

### Traccia operativa per una sessione

1. Su un dispositivo di prova, creare due eventi con nomi e invitati fittizi distinti; cambiare evento, ricaricare e verificare che menu e ospiti non si mescolino. Usa, per esempio, Buffet A con caprese e vino già spuntato, e Serata B con guacamole e vino ancora da comprare. Spunta una fase diversa dei preparativi in ciascun evento. Dopo aver riaperto A e poi B, verifica anche il prodotto Bar, le spunte della spesa e la fase completata.
2. Nel primo evento aggiungere ospiti e preferenze fittizie, scegliere una proposta Food, modificarla e regolare una quantità. Nel Bar scegliere bevande e un cocktail, modificare una confezione e confrontare il risultato con la spesa.
3. Segnare e deselezionare una voce acquistata; controllare i prezzi mancanti, il budget parziale e il Piano. Stampare o esportare e confrontare le voci con quelle visualizzate.
4. Esportare l'evento e la libreria, importarli come copie e verificare nomi, ospiti, menu, quantità e preparativi senza alterare gli originali. Ripetere dopo ricarica. Usare un archivio di prova separato da quello personale. Verificare anche la finestra di anteprima e annullare una volta per confermare che non compaiano nuove copie.
5. Ripetere il percorso su schermo piccolo, con tastiera e zoom: annotare testo tagliato, passaggi poco chiari, errori e punti in cui serve aiuto. Controllare anche la posizione generica e l'apertura facoltativa della mappa.
6. Scegliere una tipologia stagionale o a tema e verificare gruppi, menu suggeriti e filtro delle ricette. Nel Bar confrontare un ospite «Solo analcolici» con un ospite che partecipa anche alla quota alcolica; variare la scorta analcolica e verificare che la ripartizione alcolica non cambi. Provare anche un vecchio backup di test, controllando esplicitamente le nuove stime prima e dopo il ripristino.
7. Se una bevanda è usata anche in un cocktail, verificare l'aggregazione quando nome, formato, prezzo e stato coincidono; provare anche casi con formato o prezzo diverso, che restano separati. Segnare e deselezionare la riga riunita e confrontare spesa ed esportazioni, senza assumere che un documento generato sia già stato verificato.
8. Nel Bar verificare i nuovi prodotti predefiniti e controllare che i distillati partano da 40 ml per porzione e 700 ml per confezione. Scegliere poi una bevanda pronta e adattare manualmente il formato prima di confrontare le confezioni stimate con la spesa.

Per ogni sessione annotare dispositivo e browser, data, percorso completato o interrotto, comportamento osservato e parole dell'utente. Non interpretare il completamento come prova di disponibilità a pagare. Non sono ancora disponibili risultati di queste sessioni.

Domande aperte: «Come organizzi oggi una festa?», «Quale passaggio ti ha fatto risparmiare tempo?», «Dove hai avuto dubbi?», «Cosa dovrebbe fare perché tu lo usi di nuovo?» e, solo dopo aver discusso il valore, «Per quali funzioni pagheresti, se ce ne sono?». Evitare di suggerire la risposta o chiedere agli utenti di inserire dati reali di salute.

## Ipotesi da validare

Possibile modello: pianificazione e backup gratuiti, acquisto una tantum per funzioni avanzate e template realmente utili. Un intervallo di 4,99–9,99 € è un'ipotesi di intervista, non un prezzo validato. Non attivare pagamenti finché valore, prezzo, assistenza, fiscalità e condizioni non siano stati definiti. Collaborazione, RSVP online e sincronizzazione richiedono infrastruttura e valutazioni privacy: prima verificarne la domanda.

## Stato verifiche

I test automatici esistenti coprono calcoli, migrazioni e RSVP; la verifica statica controlla sintassi e collegamenti. Non sostituiscono le prove browser, accessibilità e recupero dati descritte sopra. La compatibilità del collegamento storico e dei dati esistenti va verificata a ogni rilascio.
