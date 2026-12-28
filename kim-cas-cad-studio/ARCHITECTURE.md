# KiM CAS & CAD Studio — architektura docelowa

## Decyzje zatwierdzone

- Sposób pracy: **jedno środowisko parametryczne w stylu Fusion 360** (szkic → operacja bryłowa → kolejne operacje → komponenty → złożenie).
- Zakres: **pełny CAD** obejmujący meble, budynki, architekturę i mechanikę.
- Aplikacja pozostaje oddzielnym projektem. Nie modyfikować głównego KiM CAD.
- OCCT jest źródłem prawdy dla geometrii B-Rep. Three.js służy do prezentacji, kamery, zaznaczania i interakcji — nie do zastępowania geometrii CAD.

## 1. Model pracy użytkownika

Główny dokument jest jednym projektem CAD. Użytkownik pracuje w kolejnych kontekstach, bez przechodzenia do osobnych, niepowiązanych aplikacji:

1. **Projekt** — pliki, komponenty, parametry globalne i ustawienia.
2. **Szkic** — wybór płaszczyzny lub ściany, geometria 2D, wymiary i więzy.
3. **Modelowanie** — operacje cech (features) tworzące i modyfikujące bryły.
4. **Złożenie** — komponenty, wiązania/joints, osie i ruch.
5. **Kontrola** — kolizje, przekroje, pomiary, analiza geometrii.
6. **Dokumentacja i eksport** — rysunki, widoki, zestawienia i formaty wymiany.

To są konteksty pracy w jednym środowisku, nie odrębne silniki ani osobne aplikacje.

## 2. Warstwy architektury

### A. Interfejs i interakcje
- Pasek poleceń kontekstowych, drzewo projektu, obszar 3D, panel właściwości i oś czasu.
- Tryby wyboru: wierzchołek, krawędź, ściana, bryła, komponent.
- Jednostki i skróty klawiaturowe konfigurowane centralnie.
- Interfejs KiM w granacie i jasnym obszarze roboczym.
- UI nie może zawierać atrap poleceń: niedostępne funkcje mają być wyraźnie oznaczone.

### B. Model danych projektu
- Dokument zawiera parametry, szkice, cechy, bryły, komponenty, złożenia i metadane.
- Każdy obiekt ma trwały identyfikator niezależny od indeksu w tablicy.
- Parametry i zależności zapisujemy jako dane, a nie tylko jako wynikową siatkę.
- Jednostki bazowe i konwersje są jawne; domyślna jednostka projektu: mm.
- Zapis projektu musi zachować historię i możliwość ponownego przeliczenia.

### C. Silnik parametryczny
- Graf zależności (DAG) pomiędzy parametrami, szkicami i cechami.
- Zmiana parametru unieważnia wyłącznie zależne elementy i uruchamia przeliczenie w poprawnej kolejności.
- Historia cech jest edytowalna: zmiana szkicu lub parametrów odtwarza dalsze cechy.
- Błędy przebudowy są przypisane do konkretnej cechy; nie mogą po cichu usuwać wcześniejszej geometrii.
- Obsługa cofania/ponawiania jako transakcji modelu.

### D. Szkicownik 2D
- Płaszczyzny XY, XZ, YZ, płaszczyzny konstrukcyjne i ściany brył.
- Linie, polilinie, prostokąty, okręgi, łuki, elipsy, splajny i profile.
- Wymiary liniowe, kątowe, promienie i średnice.
- Solver więzów geometrycznych: coincident, horizontal, vertical, parallel, perpendicular, tangent, equal, concentric, symmetry, fix.
- Stan szkicu: niedookreślony, w pełni określony lub sprzeczny.
- Profil do operacji bryłowej musi przejść walidację zamknięcia, samoprzecięć i poprawności topologicznej.

### E. Silnik geometrii
- OCCT odpowiada za krzywe, powierzchnie, topologię B-Rep, bryły i operacje boolowskie.
- Siatka renderująca jest generowana z B-Rep i może być odświeżana niezależnie.
- Operacje: Pad/Extrude, Pocket/Cut, Revolve, Groove, Sweep, Loft, Fillet, Chamfer, Shell, Draft, Pattern, Mirror, Boolean.
- Każda cecha ma walidację wyniku (null/shape validity, liczba brył, błędy OCCT).
- Selekcja ścian i krawędzi ma być mapowana na stabilne referencje topologiczne; nie opierać historii na przypadkowym numerze trójkąta siatki.
- Import/eksport geometrii przez OCCT: STEP jako podstawowy format wymiany, dodatkowo IGES, STL, BREP i GLB/GLTF do podglądu.

### F. Komponenty i złożenia
- Część (Part) może zawierać wiele cech i brył; komponent (Component) może być instancjonowany wielokrotnie.
- Złożenie przechowuje położenia komponentów oraz wiązania.
- Wiązania: Fixed, Revolute, Slider, Cylindrical, Pin-Slot, Planar, Ball i rigid group.
- Wiązanie definiuje układy lokalne, osie, limity i stopnie swobody.
- Mechanizmy mogą mieć napęd, zakres ruchu i animację testową.

### G. Analiza i kolizje
- Osobno: wykrywanie przecięcia brył oraz analiza ruchu mechanizmu.
- Kolizje liczone na dokładnej geometrii OCCT; broad-phase może używać bounding boxes.
- Wynik zawiera parę komponentów, stan kontaktu/przecięcia i geometrię obszaru kolizji, jeżeli jest dostępna.
- Analiza ruchu sprawdza cały zadany zakres, a nie tylko aktualne położenie.
- Możliwość definiowania stref zakazanych, ograniczników i minimalnych odstępów.

## 3. Pełny zakres zastosowań

### Meble i wyposażenie
- Korpusy, fronty, półki, blaty, otwory, okucia i zawiasy.
- Parametry materiału, grubości płyt, obrzeża i wymiary produkcyjne.
- Zestawienia elementów i przygotowanie danych do produkcji jako późniejszy moduł domenowy.

### Architektura i budynki
- Poziomy, osie, ściany, stropy, otwory, schody, dachy i pomieszczenia.
- Modelowanie elementów budynku jako parametrycznych komponentów.
- Wymiary, powierzchnie, objętości i zestawienia.
- Geometria architektoniczna korzysta z tego samego modelu dokumentu i silnika OCCT.

### Mechanika
- Części, wały, tuleje, łożyska, przekładnie, zawiasy i mechanizmy.
- Złożenia, stopnie swobody, ograniczenia i analiza kolizji.
- Rysunki i eksport techniczny.

## 4. Struktura modułów kodu

Docelowo kod należy rozdzielić według odpowiedzialności, nie według branży:

- `core/document` — dokument, identyfikatory, jednostki, zapis.
- `core/parameters` — parametry i wyrażenia.
- `core/history` — graf cech, przebudowa, undo/redo.
- `sketch/geometry` — geometria szkicu.
- `sketch/solver` — więzy i solver.
- `features` — operacje modelowania.
- `kernel/occt` — adapter do Open CASCADE.
- `kernel/topology` — referencje ścian, krawędzi i wierzchołków.
- `assembly` — komponenty, wiązania i układy lokalne.
- `analysis/collision` — kolizje i odstępy.
- `viewport` — Three.js, wybór i podgląd.
- `io` — format projektu, STEP, STL, BREP, GLB.
- `ui` — panele, narzędzia, właściwości i polecenia.
- `domains/furniture`, `domains/architecture`, `domains/mechanical` — narzędzia branżowe oparte na wspólnym rdzeniu.

Obecny prototyp należy migrować stopniowo do tej struktury. Nie wykonywać jednorazowego przepisywania, które usuwa działające funkcje.

## 5. Kolejność wdrażania i kryteria odbioru

### Faza 1 — fundament dokumentu parametrycznego
- Wprowadzić trwałe ID obiektów, format dokumentu, parametry, historię cech i przebudowę.
- Test odbioru: prostokąt 600 × 400 mm → wyciągnięcie 120 mm; zmiana szerokości szkicu na 700 mm przebudowuje bryłę bez utraty historii.

### Faza 2 — pełny szkicownik
- Dodać solver więzów, wymiary, status określenia szkicu i wiarygodne profile.
- Test odbioru: szkic prostokąta z wymiarami i więzami pozostaje poprawny po zmianie wymiaru.

### Faza 3 — operacje cech OCCT
- Dodać wyciągnięcie, wycięcie, obrót, sweep/loft, fillet/chamfer i wzory.
- Test odbioru: szkic koła na ścianie bryły wycina otwór; zmiana średnicy i głębokości poprawnie przebudowuje otwór.

### Faza 4 — topologia i stabilne odniesienia
- Utrwalić odniesienia do ścian/krawędzi, aby kolejne cechy nie gubiły referencji po zmianie wcześniejszej geometrii.
- Test odbioru: zmiana wymiarów bryły nie powoduje losowego przeniesienia szkicu ściany na inną ścianę.

### Faza 5 — komponenty i złożenia
- Wprowadzić komponenty, instancje, wiązania i stopnie swobody.
- Test odbioru: dwa elementy połączone zawiasem obracają się wyłącznie wokół wskazanej osi i respektują limit kąta.

### Faza 6 — kolizje i analiza ruchu
- Wykrywać przecięcia i sprawdzać pełny zakres ruchu.
- Test odbioru: zawias zatrzymuje się na zadanym ograniczniku i raportuje kolizję elementów przed przekroczeniem limitu.

### Faza 7 — narzędzia domenowe i dokumentacja
- Rozbudować narzędzia meblowe, architektoniczne i mechaniczne oraz eksport STEP i rysunki.
- Test odbioru: projekt zawiera komponenty z różnych domen, które współdzielą jeden dokument, historię i silnik geometrii.

## 6. Zasady jakości

- Nie oznaczać funkcji jako gotowej, jeśli jest tylko kontrolką UI lub wizualną atrapą.
- Każda operacja ma test na rzeczywistym kształcie OCCT.
- Każda zmiana modelu ma być odwracalna i zapisywalna.
- Nie wolno używać siatki Three.js jako źródła geometrii produkcyjnej.
- Nie wolno naruszać głównej aplikacji KiM CAD.
- Po każdym etapie wykonać build, testy jednostkowe geometrii i test scenariusza użytkownika.
- W razie ograniczeń WebAssembly dopuszczalny jest lokalny/serwerowy adapter OCCT, ale interfejs i model dokumentu pozostają spójne.

## 7. Pierwszy scenariusz referencyjny

1. Utwórz nowy komponent „Płyta”.
2. Utwórz szkic na XY.
3. Narysuj prostokąt 600 × 400 mm.
4. Nałóż więzy i wymiary.
5. Wyciągnij na 18 mm.
6. Zaznacz górną ścianę i utwórz szkic okręgu Ø35 mm.
7. Wytnij otwór na wylot.
8. Zaokrąglij wybraną krawędź promieniem 2 mm.
9. Zmień szerokość płyty na 700 mm i sprawdź przebudowę.
10. Zapisz projekt, zamknij i otwórz ponownie; historia i edycja muszą pozostać dostępne.

Ten scenariusz jest wzorcem jakości dla kolejnych funkcji.