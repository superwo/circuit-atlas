# De unde continuăm (26.12.2026)

Aplicația e un singur fișier: `circuit-atlas-interactiv.html`. Testele: `node --test test/engine.test.mjs` (106, toate trec).

## Ce e gata
- 71 de lecții de electronică, 29 de electrician, 12 exerciții de laborator și antrenamentul de calcul, în română și engleză.
- Fișe rapide care se pot tipări, panoul de jos redimensionabil (tasta E), bifa care se poate scoate ca să reiei lecția.
- La fiecare lecție: „Ce e pe masă”. Sub fiecare formulă: ce înseamnă literele și de unde se iau (`LEGEND`, `TLEG`, `WHAT`).
- Suprasarcina: disjunctorul și cablul cedează după câteva secunde, cu „căldura” afișată lângă piesă. Scurtcircuitul sare pe loc. Obiectivele lecțiilor verifică starea finală (`settle` fără `heat`), masa folosește `warm`.
- Releul de impuls (`rel`) și senzorul de mișcare (`pir`), cu câte o lecție. Comută singure în `react`, chemat de `settle`; timpul senzorului curge în `ambient`.
- Baia (`baie`) și descărcătorul (`descarcator`, piesa `spd`). Supratensiunea nu trece prin `settle`: `Engine.surge` o rezolvă separat, iar butonul din panoul rețelei arde aparatele care primesc peste 2500 V.
- Regula de 2 kW din I7 apare în „Cât duce un circuit”, „Disjunctorul protejează cablul” și în exercițiul cu bucătăria. Obiectivele lor verifică în continuare doar limita disjunctorului.
- Diferențele dintre România și Moldova: fișa rapidă `tari` și textele de la plită, diferențial, baie și descărcător.
- Idei luate din simulatorul Falstad (doar ideile; codul lui e GPL, deci nu se copiază):
  - Glisoare la îndemână (📌): rândul de sub masă, cel mult 4 (`Engine.PINS`). Stau în circuit, în `c.pins`; în notația lecțiilor sunt a patra parte, `| C1.C`. Le au deja fixate lecțiile de curent alternativ în care se reglează o valoare.
  - Căutarea pieselor (tasta A sau „+ Piesă”). O piesă nouă are nevoie și de un rând în `ALIAS`. Tasta `/` merge și ea, dar unele extensii de browser o ocupă.
  - Meniul de la click dreapta (`ctxMenu`), valoarea schimbată cu Alt sau Shift + rotița (`nudge`), linkul cu circuitul după `#c=` (`pack`, `unpack`) și imaginea PNG (`picture`).
  - Butonul „Valori” trece prin valori, putere și nimic. La „Putere”, verde dă, roșu consumă. Clemele defecte nu se dau de gol.
- Transformatorul (`tr`, elementul `W` din motor), cu lecția `transformator`. În timp e o pereche de bobine cuplate; într-un circuit cu rețeaua de 230 V e ideal, în valori eficace, fără curent de mers în gol.
- Generatorul are și undă triunghiulară și dinte de fierăstrău (`WAVES`).

## Cum se scriu lecțiile
Întâi o analogie și ceva ce se vede pe masă, apoi formula. Nicio literă și nicio piesă fără explicație (testele verifică).
Rescrise mai simplu până acum: condensatorul, τ, blitzul, lumina care se stinge, condensatoarele în paralel, bobina, scânteia, curentul alternativ, reactanța, filtrele, rezonanța, diodele, tranzistoarele, amplificatoarele, logica, memoria și 555. La electrician: 13 lecții (`faza`, `masoara230`, `soc`, `trifazat`, `disjunctor`, `incarcare`, `cablu`, `pamantare`, `diferential`, `pefaza`, `capscara`, `capcruce`, `nulrupt`); celelalte 16 au fost recitite și lăsate cum erau, fiindcă erau deja clare. Cifrele din lecțiile rescrise sunt verificate de șase teste. Din lecțiile de la început: toate, în afară de `schema`, `siguranta` și `defecte`, care erau deja clare. Rescrierea e deci terminată; de acum se schimbă doar o lecție care pare grea.

Rețeta folosită la rescriere:
- Se schimbă doar textul `th` (engleză și română). Formulele, circuitele, obiectivele și indiciile rămân, ca progresul să fie valabil.
- Textul spune și ce nu merge pe masă la pornire, cu cifre scoase din motor, nu din cap. Cifrele se adaugă la testele „cifrele din lecțiile despre…”.
- Comparația din text trebuie să se potrivească și cu legenda (`LEGEND`).
- Fără tabele în `th`: coloana e prea îngustă. Liste.
- Unele lecții pornesc cu încetinitorul („1 s = 100 ms” lângă „Viteză”), altele în timp real. De verificat în browser înainte să scrii cât de des clipește ceva. Viteza se poate schimba și în timpul lecției: la `stingere`, cu condensatorul pus și K1 închis, e „1 s = 20 ms”, iar după ce se deschide K1 trece în timp real.

Comparații folosite la electrician, de păstrat aceleași: PE = sifonul din podea, disjunctorul = indicatorul de greutate din fața podului (cablul), diferențialul = portarul care numără, cap-scară = două linii de tren cu macaz.

Comparații folosite la început: tensiunea = înălțimea apei, rezistența = țeava îngustă; serie = uși una după alta, paralel = uși una lângă alta; divizorul = palierul de pe scară (la `pot` lift, la `punte` două scări); LED-ul = ușa cu arc.

## Ce a rămas
- Un electrician autorizat să citească sfaturile practice înainte ca aplicația să ajungă la alții.

## Pentru sesiunea următoare, pe orice calculator
- `git pull`, apoi citește fișierul acesta. Memoria lui Claude nu trece pe alt calculator, deci ce contează e scris aici.
- Radu învață din aplicație: explicații simple, în română, cu exerciții.
- Orice regulă nouă din normativ se verifică pentru România și pentru Moldova și se scrie unde diferă.
- Gata: rescrierea lecțiilor, verificarea băii, laboratorul recitit (lăsat cum era), comparațiile din teorie potrivite cu lecțiile (verificate prin căutare, nu rând cu rând).
- Gata: dosarul pentru electrician, `dosar-electrician.html` (se deschide în browser și se tipărește). Punctele stau în `DOSAR`, cu sursa pentru România, sursa pentru Moldova, felul sursei și lecțiile în care apar. Un test verifică sursele și titlurile lecțiilor. Când se schimbă o regulă într-o lecție, se schimbă și acolo.
- Pasul următor: Radu îi dă dosarul unui electrician autorizat, apoi observațiile lui intră în lecții.
- De hotărât: dacă intră în lecții regulile găsite în normative, dar care lipsesc din aplicație (ultima secțiune cu surse din dosar): protecția la arc electric AFDD în spațiile de dormit (I7 4.2.2.10), prizele cu obturatoare (NCM 15.44), întrerupătoarele în afara băii (NCM 11.2), faza la contactul din interiorul duliei (I7 5.4.19), 3 kW pe un circuit de lumini (I7 5.4.5). Lipsesc și câteva cifre: căderea de tensiune de 3% și 5% (I7 5.2.5.1), 0,2 s în rețelele TT (I7 tabelul 4.1), cârligul lustrei (I7 5.4.21), izolația de 1 MΩ (I7 tabelul 8.1).
- Propuse lui Radu pe 26.12.2026, încă neconfirmate, în ordinea aceasta:
  1. Lecția „De la priză la 5 V”: transformator, punte de diode, condensator, stabilizare. Pornește de la un generator de joasă tensiune, pentru că rețeaua de 230 V nu se combină în motor cu piese electronice.
  2. Exerciții de laborator pentru tranzistoare, 555 și transformator (nu au niciunul).
  3. Aplicația online, ca linkurile `#c=` să meargă de oriunde. Abia după ce o vede electricianul.
- Regulile lipsă de mai sus: propunerea e să intre toate, scurt, în lecțiile existente; întâi dulia și întrerupătorul din afara băii. Radu hotărăște.
- De întrebat: ce lecții i se par grele lui Radu.

## Normativul I7
- Text consolidat, cu modificările din 2023 (Ordinul 959/2023): https://www.dioda.ro/blog/normativ-i7-text-integral
- Copie după portalul legislativ: https://www.arya.ro/legislatie/pdf.php?slug=normativ-i7-2011
- Verificate cu el (24.12.2026): curenții cablurilor (anexa 5.10, coloana A1), secțiunile minime 1,5 mm² la lumini și 2,5 mm² la prize (anexa 5.32), regula 1,45, întrerupătorul pe fază (5.4.22), diferențialul de 30 mA la prize până la 32 A și la luminile din locuințele unifamiliale (4.1.5.2.1).
- Copiile nu sunt surse oficiale; legislatie.just.ro nu a răspuns, deci nu am comparat cu el.

## Republica Moldova
- NCM G.01.02:2025, instalații electrice în clădiri: https://ednc.gov.md/wp-content/uploads/2026/03/NCM-G.01.02-2025-2.pdf
- Folosite: 10.1–10.2 (linii de grup, 16 A, plita cu cel puțin 40 A și 6 mm²), 10.4 (întrerupătorul pe fază), 15.49 (prize în baie doar în zona 3), 18.27 (limitatoare de supratensiune, după NCM G.02.02), anexa F (diferențialul).
- Nu am găsit în el o regulă ca cea de 2 kW pe circuit din România.
- Normativul ANRE, Cartea I (hotărârea 783/2025), dă alți curenți pentru cabluri decât tabelul românesc A1 (de exemplu 25 A la 2,5 mm², cablu cu două conductoare în țeavă). Aplicația folosește valorile românești, mai prudente. Nu am verificat data intrării lui în vigoare.
- NCM G.02.02:2018, protecția la trăsnet (ediția afișată pe e-DNC): https://zandz.com/files/uploads/information_13401/ncm-g-02022018-organizaciya-molniezashchity-zdaniy-i-sooruzheniy.pdf (copie, nu sursa oficială). Citite doar părțile despre supratensiuni: 9.4.1, 9.6 și 9.7.2 (descărcătorul la intrarea în clădire, legături scurte, nivel sub cât suportă aparatele). Nu dă o lungime în centimetri pentru legături.
- Băi, HD 60364-7-701:2024 (o înlocuiește pe cea din 2007): se bazează pe IEC 60364-7-701:2019. Citită mostra gratuită a ediției IEC, cu aproape tot textul: https://cdn.standards.iteh.ai/samples/23637/b686a82d669541109302676be8ecd23b/IEC-60364-7-701-2019.pdf. Prefața ei dă ca schimbări față de 2006 doar domeniul de aplicare, descrierea mai clară a zonelor și definițiile. Zonele (225 cm, 60 cm, 120 cm la dușul fără cădiță), prizele, IP-urile și diferențialul de 30 mA se potrivesc cu I7 7.1 și cu lecția.
- Necitit la băi: modificările europene din HD 60364-7-701:2024 și amendamentul A11:2024 (cu plată). Neverificat: dacă România și Moldova au preluat ediția din 2024.

Progresul din lecții (bifele, circuitele) stă în browser. Pe alt calculator se mută cu „Exportă / importă progresul”, sub bara de progres (`Engine.readProgress`, `Engine.mergeProgress`).
