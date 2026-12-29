# KiM STUDIO — architektura i kolejność rozwoju

## Aktualny kierunek

KiM STUDIO rozwijamy jako samodzielne środowisko projektowe, oddzielone od głównej aplikacji KiM CAD. Nie modyfikujemy głównego KiM CAD.

Najpierw powstaje precyzyjny edytor szkiców 2D. Dopiero po ustabilizowaniu geometrii, edycji i zapisu dojdą narzędzia manipulacji 3D, więzy parametryczne i silnik Open CASCADE.

## Zasady

- Geometria szkicu jest przechowywana jako obiekty i parametry, nie jako bitmapa.
- Każdy obiekt ma trwałe ID i może być edytowany po narysowaniu.
- Jednostką bazową jest milimetr.
- Operacje edycyjne muszą obsługiwać cofanie i ponawianie.
- Zapis projektu zachowuje geometrię, parametry i strukturę dokumentu.
- Three.js może odpowiadać za widok i manipulatory, ale nie może zastępować dokładnej geometrii CAD.
- Open CASCADE pozostaje docelowym źródłem prawdy dla brył B-Rep.

## Etapy

### 1. Szkicownik 2D — etap bieżący
- Linie, prostokąty, okręgi, łuki, krzywe i polilinie.
- Zaznaczanie pojedyncze i wielokrotne.
- Przesuwanie, kopiowanie, wklejanie, duplikowanie, obracanie i odbicie.
- Grupowanie, rozgrupowanie i zamykanie obwodów.
- Przyciąganie do siatki, końców i punktów geometrii.
- Wymiary i edycja parametrów.
- Undo/redo, zapis i ponowne otwarcie.

### 2. Manipulator przestrzenny
- Prawdziwe gizmo 3D dla osi X/Y/Z i płaszczyzn.
- Przesuwanie, obrót i skalowanie z dokładnym wpisywaniem wartości.
- Tryb 2D i widok przestrzenny tej samej geometrii.

### 3. Więzy i solver szkicu
- Poziomo, pionowo, równolegle, prostopadle, stycznie, współśrodkowo, równość, symetria, pokrywanie i blokada.
- Wymiary liniowe, kątowe, promienie i średnice.
- Status szkicu: niedookreślony, w pełni określony lub sprzeczny.

### 4. Modelowanie 3D
- Adapter Open CASCADE.
- Extrude, Revolve, Sweep, Loft, operacje boolowskie i modyfikacje brył.
- Historia parametryczna z przebudową zależnych operacji.

### 5. Zespoły i mechanika
- Komponenty, wiązania, stopnie swobody, ograniczniki ruchu i kolizje rzeczywistych brył.
- KiM Motion: sterowanie kamerą telefonem.
- KiM Hologram AR: prezentacja modeli w otoczeniu.

## Kryteria jakości

Nie nazywamy funkcji gotową, jeśli jest tylko kontrolką. Każdy etap ma mieć testy jednostkowe oraz test scenariusza użytkownika. Nie oznaczamy kompilacji jako sprawdzonej, dopóki build i test nie zostaną uruchomione i potwierdzone.
