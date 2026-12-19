# FestApp · beta locale

## Stato
Percorso Evento → Food → Bar → Spesa → Piano. Dosi nelle rispettive sezioni. Libreria, gruppi, RSVP, esigenze alimentari, ricette e cocktail personali, timeline e backup JSON. Catalogo di 111 ricette in 13 categorie all’ultimo controllo funzionale.

## Prove
Safari privato, 14 dicembre 2026. Provati due ospiti e un gruppo, dosi Food e Bar, spesa e spunte, Piano, ricarica, duplicazione e riapertura, ripristino e importazione di evento e libreria come copie. Navigate cinque viste a 390×844 simulati. Verificati anteprima Maps, stampa su due pagine e download Word. Cambio fittizio 1,2 GBP/EUR nel Piano da 7,12 € a 8,54 £, poi rimosso e paese riportato a Italia. Tab dal paese al luogo riuscito. Ultimo controllo applicativo registrato nello storico con 129 test superati e 10 file verificati.

Beta locale Mac. Safari privato, copia isolata con accesso a IndexedDB e localStorage negato artificialmente. Avviso di esportazione presente e JSON troncato rifiutato con stato invariato. Barra corretta da 8 px di sforamento a zero nelle cinque viste (iframe 320 e 390 px). Zoom desktop 1487/1486 px. Tab e Maiusc+Tab verificati tra luogo e indirizzo.

## Prossima azione
1. Prova fisica iPhone, VoiceOver e percorso completo da tastiera. Verificare tabelle interne e zoom elevato. Sessioni con utenti secondo [BETA.md](BETA.md).
2. Valutare aggregazione Food/Bar e cocktail analcolici composti. Prezzi locali e cambio automatico assenti. Suggerimenti Google opzionali con chiave.

[Architettura](README.md) · [Storico](ROADMAP-2026-12-14.md)
