# Preparazione beta — FestApp

## Stato e criteri di ingresso

FestApp è un planner locale: gli RSVP sono registrati dall'organizzatore, non raccolti online. Quantità e prezzi sono stime modificabili. La beta non va presentata come gestionale per catering né come servizio di inviti online.

Prima di invitare utenti esterni verificare su dispositivi e browser reali: creazione evento, invitati e RSVP, profili, Food, Bar, spesa, budget, stampa, refresh, cambio evento, esportazione e importazione JSON, ripristino e perdita di accesso allo storage. Usare dati fittizi nei test. Verificare tastiera, lettore di schermo, zoom e assenza di overflow mobile. Risolvere problemi che causano perdita dati o impediscono il percorso principale.

Verificare licenze e disponibilità del nome; predisporre contatto assistenza, informativa privacy e condizioni coerenti con il trattamento effettivo, con consulenza appropriata prima di una vendita. Non raccogliere preferenze alimentari reali nei test senza informazioni e cautele adeguate. I dati nel browser possono essere cancellati: spiegare l'esportazione e il trasferimento tramite JSON.

## Prova con utenti

Invitare volontariamente circa 15–25 organizzatori a pianificare un evento, senza chiedere dati personali degli invitati. Osservare se riescono a creare il piano, trovare la spesa, comprendere le stime e recuperare un backup. Chiedere cosa hanno trovato confuso, se tornerebbero e quale miglioramento pagherebbero. Il campione è esplorativo, non rappresentativo.

## Ipotesi da validare

Possibile modello: pianificazione e backup gratuiti, acquisto una tantum per funzioni avanzate e template realmente utili. Un intervallo di 4,99–9,99 € è un'ipotesi di intervista, non un prezzo validato. Non attivare pagamenti finché valore, prezzo, assistenza, fiscalità e condizioni non siano stati definiti. Collaborazione, RSVP online e sincronizzazione richiedono infrastruttura e valutazioni privacy: prima verificarne la domanda.

## Stato verifiche

I test automatici esistenti coprono calcoli, migrazioni e RSVP; la verifica statica controlla sintassi e collegamenti. Non sostituiscono le prove browser, accessibilità e recupero dati descritte sopra. La compatibilità del collegamento storico e dei dati esistenti va verificata a ogni rilascio.
