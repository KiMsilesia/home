# KiM STUDIO — historia wersji

## BETA 0.4.0 · POPRAWKA 002 · 2026-12-28
- Zmieniono nazwę produktu na KiM STUDIO.
- Rozpoczęto przebudowę w kierunku edytora szkiców 2D.
- Dodano edytowalne obiekty: linia, prostokąt, okrąg, łuk, krzywa i polilinia.
- Dodano zaznaczanie, przesuwanie, kopiowanie, wklejanie, duplikowanie, grupowanie, odbicie lustrzane i zamykanie polilinii.
- Dodano przyciąganie do siatki i punktów, wymiary opisowe, edycję parametrów, undo/redo oraz zapis/odczyt JSON.
- Zachowano oddzielną gałąź roboczą; nie zmieniano głównego KiM CAD.

> Status: kod źródłowy zapisany w gałęzi roboczej. Build i testy przeglądarkowe nie zostały jeszcze wykonane. Gizmo 3D, solver więzów i silnik OCCT pozostają kolejnymi etapami — nie są oznaczone jako gotowe.

- Dodano automatyczny pipeline GitHub Actions do uruchamiania testów rdzenia szkicu i kompilacji Vite.
- Skorygowano konfigurację pipeline'u dla repozytorium bez pliku package-lock.
