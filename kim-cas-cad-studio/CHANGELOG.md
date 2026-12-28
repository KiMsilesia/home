# KiM CAS & CAD Studio — historia wersji

## BETA 0.3.0 · POPRAWKA 001 · 2026-12-28
- Dodano widoczny identyfikator wersji beta i poprawki w nagłówku aplikacji.
- Zmieniono znacznik wersji modułu aplikacji, aby przeglądarka pobierała nową kompilację zamiast używać starego pliku z pamięci podręcznej.
- Ustalono zasadę: każda opublikowana poprawka otrzymuje kolejny numer POPRAWKA oraz wpis w tym pliku.

> Status: zapisano zmiany źródłowe w gałęzi roboczej. Kompilacja i test w przeglądarce wymagają uruchomienia pipeline'u publikacji; nie oznaczamy tej poprawki jako przetestowanej, dopóki test nie przejdzie.


## BETA 0.3.0 · POPRAWKA 002 · 2026-12-28
- Zmieniono nazwę modułu w interfejsie na KiM STUDIO CAD.
- Dodano osobny moduł edycji szkicu 2D: tryb zaznaczania, przesuwanie z przyciąganiem do siatki, kopiowanie, obrót co 15°, usuwanie oraz cofanie i ponawianie.
- Dodano obsługę skrótów klawiaturowych Delete, Ctrl/Cmd+Z, Ctrl/Cmd+Y i Ctrl/Cmd+Shift+Z.
- Przeniesienie i obrót konturu są uwzględniane przy budowaniu profilu do operacji CAD.
- Zmiany zapisano w gałęzi roboczej. Nie oznaczono jako przetestowanych ani opublikowanych — wymagają kompilacji Vite i testu w przeglądarce.
