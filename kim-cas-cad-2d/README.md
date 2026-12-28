# KiM Draw 2D Studio

Nowy, niezależny moduł rysowania 2D. Nie nadpisuje głównego KiM CAD ani dotychczasowego prototypu.

## Założenia architektury
- Geometria 2D jest przechowywana jako dane wektorowe (punkty, typ krzywej, stan zamknięcia), a nie jako obraz.
- Three.js odpowiada za renderowanie, kamerę, wybór i manipulację.
- TransformControls zapewnia rzeczywiste gizmo przesuwania i obrotu w przestrzeni 3D; szkic pozostaje na płaszczyźnie XY.
- Plik JSON zapisuje dane geometrii, położenie i obrót obiektów.
- Open CASCADE nie jest ładowany w tym etapie. Nie blokuje uruchamiania edytora.

## Aktualny etap
Podstawowe narzędzia: linia, polilinia, prostokąt, okrąg, łuk 3-punktowy, krzywa Béziera, wymiar liniowy; zaznaczanie, kopiowanie, obrót 90°, grupowanie, rozgrupowanie, zamykanie polilinii, edycja współrzędnych punktów, wymiaru linii i promienia okręgu, cofanie/ponawianie, zapis/odczyt JSON.

## Kolejne etapy
1. Walidacja i testy interakcji na komputerze i telefonie.
2. Uchwyty węzłów i edycja punktów bezpośrednio na rysunku.
3. Więcej wymiarów i wiązań geometrycznych oraz precyzyjne wprowadzanie współrzędnych.
4. Trwałe grupy, warstwy, przyciąganie i łączenie końców z tolerancją.
5. Eksport SVG/DXF oraz możliwość wykorzystania zamkniętych profili w przyszłych operacjach 3D.

Nie deklarujemy pełnego CAD, dopóki geometria, zapis i edycja nie przejdą testów.