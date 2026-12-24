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
- Lecție despre baie (I7, cap. 7.1) și una despre descărcătorul de supratensiune (I7, cap. 4.4). Textul e găsit, vezi mai jos.
- De hotărât: I7 art. 5.4.7 prevede 2 kW instalați pe un circuit de prize din locuințe și circuit separat pentru receptoare peste 2 kW. Lecțiile „Cât duce un circuit”, „Disjunctorul protejează cablul” și exercițiul cu bucătăria calculează doar limita disjunctorului (3680 W la 16 A).
- Un electrician autorizat să citească sfaturile practice înainte ca aplicația să ajungă la alții.

## Normativul I7
- Text consolidat, cu modificările din 2023 (Ordinul 959/2023): https://www.dioda.ro/blog/normativ-i7-text-integral
- Copie după portalul legislativ: https://www.arya.ro/legislatie/pdf.php?slug=normativ-i7-2011
- Verificate cu el (24.12.2026): curenții cablurilor (anexa 5.10, coloana A1), secțiunile minime 1,5 mm² la lumini și 2,5 mm² la prize (anexa 5.32), regula 1,45, întrerupătorul pe fază (5.4.22), diferențialul de 30 mA la prize până la 32 A și la luminile din locuințele unifamiliale (4.1.5.2.1).
- Copiile nu sunt surse oficiale; legislatie.just.ro nu a răspuns, deci nu am comparat cu el.

Progresul din lecții (bifele, circuitele) stă în browser și nu trece pe alt calculator.
