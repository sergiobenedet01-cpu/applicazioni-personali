# FestApp
Lavora da FestApp. La radice Git contiene altri progetti. Usa git status --short -- . e git diff --stat -- . senza includere modifiche estranee.

Per riprendere leggi ROADMAP.md. Per interventi puntuali cerca direttamente con rg -n -m 8 --max-columns 180 in js, data, css o index.html e apri solo le righe pertinenti. README.md § Struttura mappa i moduli. Consulta lo storico solo per decisioni specifiche.

Preserva eventi indipendenti, backup e dati legacy. Per verifiche richieste usa node scripts/verify.mjs e node --test tests/calculations.test.mjs. Riporta totali ed errori pertinenti. Per la UI usa solo Safari con dati fittizi, osservazioni mirate e schermate quando serve il layout.

A fine tappa significativa aggiorna in posto Stato, Prove e Prossima azione nella roadmap (entro 2 KB). Registra decisioni durevoli nel README e scenari utente in BETA.md. Evita di replicare log o conversazioni.
