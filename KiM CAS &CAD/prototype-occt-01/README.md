# KiM CAS &CAD — prototyp interfejsu 0.1

Granatowo-niebieski prototyp KiM z edycją parametrów prostopadłościanu i otworu przelotowego oraz obracanym podglądem 3D.

## Uruchomienie
Otwórz `index.html` przez lokalny serwer HTTP (moduły ES i Three.js wymagają serwera), np.:

```sh
python3 -m http.server 4173
```

Następnie wejdź na `http://localhost:4173/KiM%20CAS%20%26CAD/prototype-occt-01/` z katalogu głównego repozytorium.

## Ważne ograniczenie
W tej iteracji podgląd bryły jest generowany przez Three.js. To prototyp interfejsu i przepływu parametrów, a nie precyzyjny model B-Rep. Open CASCADE / WebAssembly nie jest jeszcze załadowany, a operacja otworu jest wyłącznie geometrią podglądową. Następny etap to podłączenie OCCT, wykonanie rzeczywistej operacji Boolean Cut, walidacja bryły oraz eksport STEP.

Three.js jest ładowany z CDN, więc do działania potrzebny jest internet. Nie dodano żadnych kluczy ani usług płatnych.
