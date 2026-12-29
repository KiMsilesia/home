## BETA 0.4.032
- Naprawiono edycję obiektu Punkt w panelu Właściwości.
- Współrzędne X/Y punktu można teraz zmieniać bez wymuszania szerokości, wysokości i kąta.
- Panel ukrywa parametry nieistotne dla punktu.

## BETA 0.4.031
- Poprawiono składnię testu zamykania polilinii, który blokował uruchomienie całego zestawu testów.
- Zachowano podgląd splajnu na żywo z wersji 0.4.030.

## BETA 0.4.029
- Zmieniono zamykanie polilinii: polecenie dodaje widoczny segment od ostatniego węzła do pierwszego, bez wypełniania wnętrza.
- Zamknięta polilinia pozostaje jednym obiektem z edytowalnymi punktami; wypełniony profil/powierzchnia będzie osobną operacją.
- Zachowano oznaczenie zamkniętego obrysu w danych projektu i jego zapis/odczyt.

## BETA 0.4.027
- Naprawiono zaznaczanie punktów odniesienia: większy obszar trafienia i czytelniejsze uchwyty.
- Po kliknięciu geometrii uchwyty edycji są odświeżane natychmiast, bez konieczności wcześniejszego poruszania kursorem.
- Usprawniono przejście od zaznaczenia elementu do jego przeciągania.

## BETA 0.4.026
- Dodano narzędzie splajnu: klikane punkty prowadzące tworzą gładką krzywą przechodzącą przez wskazane punkty.
- Splajn można zakończyć przyciskiem lub podwójnym kliknięciem; jego punkty można później przesuwać.
- Dodano wybór liczby boków wielokąta foremnego w zakresie 3–24.
- Rozszerzono zapis, transformacje, wymiary i testy dla splajnu.

## BETA 0.4.025
- Dodano narzędzie elipsy z niezależną szerokością i wysokością oraz edycją środka i obu półosi.
- Dodano wielokąt foremny (domyślnie sześciokąt), zapisywany jako zamknięta geometria z edytowalnymi wierzchołkami.
- Dodano punkt odniesienia jako osobny obiekt szkicu, możliwy do zaznaczania, przesuwania, kopiowania i zapisywania.
- Uzupełniono renderowanie, podgląd, uchwyty i operacje transformacji dla nowych typów.

## BETA 0.4.024
- Naprawiono przeciąganie punktów polilinii: podczas przesuwania wyłączane jest przyciąganie do punktów geometrii, które blokowało węzeł w jego pierwotnym położeniu. Przyciąganie do siatki pozostaje aktywne.

## BETA 0.4.023 — dodawanie i usuwanie punktów polilinii (2026-12-29)
- Dodano zaznaczanie pojedynczych punktów uchwytami; Shift+klik pozwala zaznaczyć wiele punktów.
- Dodano polecenie usuwania zaznaczonych punktów; polilinia zachowuje minimum dwa punkty.
- Dodano polecenie dodawania punktu: kliknięcie odcinka wstawia nowy punkt w najbliższym miejscu na tym odcinku.
- Operacje są uwzględnione w historii cofania i ponawiania.

## BETA 0.4.022 — szybkie przełączanie edycji wymiarów (2026-12-29)
- Kliknięcie innego wymiaru zamyka poprzednie pole bez wymagania Enter, jeśli jego wartość nie została zmieniona.
- Nowe pole wymiaru otwiera się od razu i otrzymuje fokus.
- Jeśli w poprzednim polu wpisano inną wartość, edytor nie odrzuca jej po cichu — prosi o zatwierdzenie Enterem lub anulowanie Escape.

## BETA 0.4.021 — dostępne pole wymiaru polilinii (2026-12-29)
- Po rozpoczęciu polilinii pole długości segmentu pojawia się w stałym pasku narzędzi, poza obszarem kursora.
- Pole automatycznie otrzymuje fokus, więc można od razu wpisać wartość z klawiatury bez trafiania w mały element przy geometrii.
- Powiększono pole i obszar klikania; wpisanie długości i Enter zatwierdza segment.
- Fokus pozostaje w polu podczas kolejnych segmentów polilinii.

## BETA 0.4.020 — dostępne pole długości polilinii (2026-12-29)
- Przeniesiono pole długości aktualnego segmentu polilinii z obszaru podążającego za kursorem do stałego paska narzędzi.
- Pole pozostaje widoczne i aktywne podczas wskazywania kolejnych kierunków; można je kliknąć bez gonienia kursora.
- Enter zatwierdza bieżący segment i czyści pole, pozostawiając narzędzie polilinii aktywne.
- Zakończenie lub anulowanie polilinii ukrywa pole długości.

## BETA 0.4.019 — edycja geometrii przez kliknięcie wymiaru (2026-12-29)
- Kliknięcie etykiety wymiaru na szkicu otwiera pole edycji bezpośrednio w miejscu wymiaru.
- Zmiana długości linii zachowuje kierunek i punkt początkowy.
- Zmiana szerokości lub wysokości prostokąta aktualizuje odpowiedni parametr bez przesuwania przeciwległego punktu bazowego.
- Zmiana średnicy okręgu aktualizuje promień.
- Zmiana długości segmentu polilinii zachowuje jego kierunek.
- Enter zatwierdza zmianę, Escape anuluje; operacja jest objęta cofaniem i ponawianiem.

## BETA 0.4.018 — wycentrowany układ współrzędnych (2026-12-29)
- Początek układu współrzędnych znajduje się w geometrycznym środku pola rysowania: X=0, Y=0.
- Oś X: wartości ujemne po lewej, dodatnie po prawej.
- Oś Y: wartości dodatnie powyżej środka, ujemne poniżej.
- Przeliczanie pozycji kursora uwzględnia rzeczywistą transformację SVG i proporcje widoku.
- Zachowano możliwość otwierania starszych projektów z początkiem układu w lewym górnym rogu; geometria jest automatycznie przeliczana.
- Dodano testy osi, środka oraz migracji starszego projektu.

## BETA 0.4.017 — naprawa podglądu prostokąta (2026-12-29)
- Puste pola wymiarów nie są już interpretowane jako zero.
- Podgląd prostokąta korzysta z wymiarów kursora, gdy użytkownik nie wpisuje wartości liczbowych.
- Można podać tylko szerokość albo tylko wysokość; drugi wymiar wynika z przeciągania.
- Zachowano wpisywanie obu wymiarów oraz separator dziesiętny z przecinkiem lub kropką.
- Dodano testy dla pustych pól, pojedynczego wymiaru, przecinków dziesiętnych i przeciągania wstecz.

## BETA 0.4.016 — wysokość obszaru roboczego (2026-12-29)
- Dopasowano wysokość głównego obszaru rysowania do dostępnej wysokości monitora.
- Na komputerze obszar roboczy nie powinien wymuszać przewijania całej strony; panele zachowują własne przewijanie.
- Zachowano osobny, przewijalny układ na mniejszych ekranach.

## BETA 0.4.015 — naprawa uruchamiania edytora (2026-12-29)
- Usunięto odwołanie do nieistniejącego przycisku dynamicApply, które zatrzymywało inicjalizację całego edytora.
- Zweryfikowano zgodność odwołań do elementów interfejsu z identyfikatorami HTML.

## BETA 0.4.014 — poprawka pól wymiarowych szkicu (2026-12-29)
- Zachowanie fokusu edytowanego wymiaru podczas ruchu kursora.
- Inicjalizacja wartości wymiarów prostokąta i użycie podglądu jako wartości drugiego wymiaru.
- Poprawione zatwierdzanie prostokąta po wpisaniu tylko jednego wymiaru.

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

## BETA 0.4.0 · POPRAWKA 003 · 2026-12-28
- Dodano widoczne uchwyty edycji węzłów dla zaznaczonej geometrii.
- Umożliwiono przeciąganie punktów linii, łuku, krzywej, polilinii i narożników prostokąta; dla okręgu: środka i promienia.
- Obrót jest wykonywany na współrzędnych geometrii wokół środka zaznaczenia, a nie tylko jako efekt wizualny.
- Dodano testy edycji punktów, cofania zmian i obrotu o 90°.
- Zwiększono numer poprawki i odświeżono znacznik wersji aplikacji.

## BETA 0.4.0 · POPRAWKA 004 · 2026-12-28
- Usunięto błąd składni w obsłudze przeciągania uchwytów węzłów wykryty podczas kompilacji.
- Ujednolicono numer wersji pakietu z widocznym stemplem bety.

## BETA 0.4.0 · POPRAWKA 005 · 2026-12-28
- Naprawiono przeciąganie uchwytów końcowych linii i pozostałych punktów szkicu.
- Otwarte polilinie są rysowane bez wypełnienia; dodano podgląd odcinka do aktualnego położenia kursora podczas rysowania.
- Dodano numeryczną edycję linii: współrzędne X1/Y1/X2/Y2 oraz długość i kąt.
- Dodano opis długości i kąta zaznaczonej linii oraz testy precyzyjnego ustawiania.

## BETA 0.4.0 · POPRAWKA 006 · 2026-12-28
- Poprawiono błąd składni wykryty w kompilacji po dodaniu opisu długości i kąta linii.

## BETA 0.4.0 · POPRAWKA 007 · 2026-12-28
- Poprawiono obsługę zdarzeń uchwytów linii i przeciągania punktów.
- Dodano podgląd odcinka polilinii od ostatniego zatwierdzonego punktu do kursora.
- Naprawiono błąd składni ujawniony podczas kompilacji poprzedniej poprawki.


## BETA 0.4.0 · POPRAWKA 008 · 2026-12-29
- Po zakończeniu rysowania linii, prostokąta, okręgu, łuku lub krzywej aplikacja automatycznie wraca do trybu „Zaznacz”.
- Zakończenie polilinii również przywraca tryb zaznaczania.
- Kliknięcie istniejącego obiektu przełącza na „Zaznacz” i pozwala od razu go przesuwać oraz edytować uchwyty i właściwości, nawet jeśli wcześniej aktywne było inne narzędzie rysunkowe.
- Kliknięcie pustego obszaru nadal uruchamia aktualnie wybrane narzędzie rysowania.


## BETA 0.4.0 · POPRAWKA 009 · 2026-12-29
- Dodano techniczne linie wymiarowe z liniami pomocniczymi i opisem wartości.
- Automatycznie wymiarowane są linie, oba boki prostokątów, średnice okręgów oraz każdy odcinek otwartej i zamkniętej polilinii.
- Dodano szacowanie długości łuków i krzywych oraz ich opis wymiarowy.


## BETA 0.4.010 · 2026-12-29
- Dodano dynamiczne wprowadzanie długości odcinka podczas rysowania linii i polilinii.
- Kierunek wskazujesz kursorem; po wpisaniu długości i naciśnięciu Enter powstaje dokładny odcinek o zadanej długości.
- Kierunki pionowy i poziomy są automatycznie wyrównywane, gdy kursor znajduje się blisko osi.
- W polilinii Enter zatwierdza kolejny odcinek i pozwala kontynuować rysowanie bez przerywania narzędzia.
- Zachowano zwykłe rysowanie myszą oraz dotychczasowe wymiary, edycję i historię.


## BETA 0.4.011 · 2026-12-29
- Dodano numeryczną edycję szerokości, wysokości i położenia z wyborem punktu bazowego: narożniki lub środek. Wymiary są stosowane do geometrii, a wybrany punkt bazowy wyznacza położenie po zmianie rozmiaru.
- Dodano wyrównywanie do lewej, prawej, góry, dołu oraz środka w poziomie i pionie.
- Przy zaznaczeniu co najmniej dwóch obiektów pierwszy zaznaczony jest obiektem odniesienia; pozostałe są przesuwane bez zmiany rozmiarów.
- Przy jednym zaznaczonym obiekcie wyrównywanie odbywa się do numerycznego punktu X/Y.
- Dodano testy wyrównywania geometrii względem obiektu i punktu.


## BETA 0.4.012 · 2026-12-29
- Naprawiono grupowanie: kliknięcie dowolnego elementu grupy zaznacza wszystkie jej elementy.
- Shift+klik dodaje lub usuwa całą grupę z bieżącego zaznaczenia.
- Przesuwanie, kopiowanie, duplikowanie, obracanie, odbijanie, wyrównywanie i usuwanie działają na wszystkich członkach zaznaczonej grupy.
- Rozgrupowanie usuwa relację ze wszystkich członków grupy, a nie tylko z aktualnie wskazanego elementu.
- Wklejanie grupy nadaje jej nowy identyfikator, dzięki czemu kopia nie łączy się z oryginałem.
- Dodano testy grupowania, zaznaczania, przesuwania, rozgrupowania, zapisu i cofania operacji.

## BETA 0.4.013 · 2026-12-29
- Zastąpiono osobne pole długości linii edytowalnym polem wymiarowym umieszczonym bezpośrednio przy wymiarze na szkicu.
- Podczas rysowania prostokąta pojawiają się dwa edytowalne wymiary: szerokość i wysokość; Tab przełącza między polami.
- Wpisane wymiary są stosowane do geometrii podczas podglądu i zatwierdzane Enterem; Enter poza polem również zatwierdza.
- Pola liczbowe przyjmują przecinek lub kropkę jako separator dziesiętny.
- Escape anuluje bieżące rysowanie.


## BETA 0.4.028
- Naprawiono wybieranie węzłów polilinii przez dodatkowe wykrywanie najbliższego punktu, niezależne od tego, który element SVG przechwycił kliknięcie.
- Pierwsze kliknięcie w pobliżu węzła zaznacza go i pozwala od razu rozpocząć przeciąganie.
- Przeciąganie punktu nie jest blokowane przez przyciąganie do siatki ani do samego siebie.
- Powiększono uchwyty węzłów, aby łatwiej było je trafiać.
