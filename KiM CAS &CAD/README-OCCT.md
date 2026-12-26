# KiM CAS &CAD — kopia robocza

To jest niezależna kopia katalogu `kim apka draw` z gałęzi `main` repozytorium `KiMsilesia/home`, przygotowana w gałęzi `kim-cas-cad`. Oryginalny katalog i gałąź `main` nie są modyfikowane.

## Punkt wyjścia

- Źródło: `kim apka draw` (KiMapka Draw beta 0.3).
- Kopia robocza: `KiM CAS &CAD/`.
- Kopiowanie wykonano przez ponowne użycie istniejących obiektów Git (bez zmiany plików źródłowych).
- Ustawienia Supabase w `dist/config.js` pozostają puste; nie dodano kluczy ani sekretów.
- Dane pomiarowe użytkowników nie są częścią repozytorium i nie należy ich tu dodawać.

## Kierunek rozwoju

Docelowo aplikacja ma być hybrydowym CAD 2D/3D z silnikiem geometrii Open CASCADE Technology (OCCT):

1. **KiM UI** — zachowanie istniejącego interfejsu i przepływów pracy jako punktu wyjścia.
2. **Model parametryczny** — obiekty pomieszczeń, ścian, otworów, kondygnacji, instalacji i mebli; parametry, ograniczenia i historia operacji.
3. **OCCT / WebAssembly** — dokładna geometria B-Rep, operacje Boolean, zaokrąglenia, pomiary i późniejszy eksport STEP/IGES.
4. **Three.js** — wyświetlanie sceny i interakcje; nie zastępuje modelu geometrii OCCT.
5. **Zapis lokalny** — JSON dla parametrów projektu oraz format geometrii odpowiedni dla prototypu; synchronizacja/chmura pozostaje opcjonalna.

## Etapy — bez ryzyka dla kopii bazowej

### 0. Audyt i testy bazowe
- Uruchomić `npm ci`, `npm run build`, `npm test` w tym katalogu.
- Zapisać wyniki i ustalić punkt odniesienia przed zmianami.

### 1. Prototyp OCCT 0.1 (osobny moduł)
- Dodać OCCT/WASM jako osobny moduł, nie zastępując obecnej geometrii.
- Utworzyć prostopadłościan, wykonać otwór Boolean, obliczyć wymiary/pole/objętość.
- Przekazać wynik do Three.js.
- Sprawdzić zapis i odczyt modelu oraz możliwość eksportu STEP.
- Dodać testy i pomiar czasu ładowania.

### 2. Integracja kontrolowana
- Dopiero po pozytywnych testach połączyć wybrane operacje OCCT z modelem pomieszczeń.
- Zachować import/eksport JSON i dotychczasowe funkcje KiMapka Draw.
- Każda większa zmiana w osobnym commicie; brak zmian w `main`.

## Ważne

Ta gałąź znajduje się w tym samym repozytorium GitHub co strona `home`, ale jest odizolowaną gałęzią roboczą. Nie jest to jeszcze osobne repozytorium ani osobna publikacja GitHub Pages. Gdy będzie dostępna operacja utworzenia repozytorium, kopię można przenieść bez naruszania oryginału.
