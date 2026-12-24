# De unde continuăm (24.12.2026)

Aplicația e un singur fișier: `circuit-atlas-interactiv.html`. Testele: `node --test test/engine.test.mjs` (90, toate trec).

## Ce e gata
- 70 de lecții de electronică, 27 de electrician, 12 exerciții de laborator și antrenamentul de calcul, în română și engleză.
- Fișe rapide care se pot tipări, panoul de jos redimensionabil (tasta E), bifa care se poate scoate ca să reiei lecția.
- La fiecare lecție: „Ce e pe masă”. Sub fiecare formulă: ce înseamnă literele și de unde se iau (`LEGEND`, `TLEG`, `WHAT`).
- Suprasarcina: disjunctorul și cablul cedează după câteva secunde, cu „căldura” afișată lângă piesă. Scurtcircuitul sare pe loc. Obiectivele lecțiilor verifică starea finală (`settle` fără `heat`), masa folosește `warm`.
- Releul de impuls (`rel`) și senzorul de mișcare (`pir`), cu câte o lecție. Comută singure în `react`, chemat de `settle`; timpul senzorului curge în `ambient`.

## Cum se scriu lecțiile
Întâi o analogie și ceva ce se vede pe masă, apoi formula. Nicio literă și nicio piesă fără explicație (testele verifică).
Rescrise mai simplu până acum: condensatorul, τ, blitzul. Celelalte se rescriu pe rând, când una pare grea.

## Ce a rămas
- Baia și descărcătorul de supratensiune: e nevoie de textul normativului I7.
- Un electrician autorizat să citească valorile tehnice și sfaturile practice înainte ca aplicația să ajungă la alții. Valorile vin din surse publice, nu din textul integral al I7.

Progresul din lecții (bifele, circuitele) stă în browser și nu trece pe alt calculator.
