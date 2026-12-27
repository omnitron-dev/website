---
id: "pl/deployment/production-readiness"
slug: "/pl/docs/deployment/production-readiness"
title: "Gotowość produkcyjna"
description: "Praktyczna lista kontrolna akceptacji dla wdrożenia, obserwowalności, kontroli dostępu i odzyskiwania."
locale: "pl"
canonicalId: "deployment/production-readiness"
canonicalSha256: "982df57bb916b89a"
---

# Gotowość produkcyjna {#production-readiness}

Uruchomienie procesu to dopiero pierwszy krok weryfikacji. Zanim dopuścisz ruch
produkcyjny, zweryfikuj kontrakt aplikacji, jej zależności, artefakt
wdrożeniowy oraz ścieżkę odzyskiwania.

## Zdefiniuj kryteria gotowości {#define-what-is-ready}

| Bramka | Dowody do zebrania | Odniesienie |
| --- | --- | --- |
| Budowanie | Powtarzalny artefakt ze znanego commita i pliku blokady (lockfile) | [Wdrożenie](./index.md) |
| Konfiguracja | Wymagane wartości zwalidowane; sekrety dostarczane w czasie wykonywania | [Konfiguracja](../omnitron/configuration.md) |
| Dane | Migracje zakończone, a poświadczenia aplikacji przetestowane | [Baza danych](../titan/modules/database.mdx) |
| Aplikacja | Rzeczywiste wywołanie RPC kończy się powodzeniem z docelową tożsamością | [Netron](../titan/netron.md) |
| Gotowość | Wymagane zależności są osiągalne; awarie usuwają status gotowości | [Stan zdrowia](../titan/modules/health.mdx) |
| Obserwowalność | Błędy, wysycenie zasobów i awarie zależności są widoczne | [Obserwowalność](../omnitron/observability.md) |
| Odzyskiwanie | Istnieje poprzedni artefakt oraz przetestowana procedura przywracania danych | [Dokumentacja CLI](../omnitron/cli.md) |

Traktuj powyższe punkty jako kryteria akceptacji dla własnego obciążenia. Sama
obecność modułu nie potwierdza spełnienia żadnej bramki.

## Wyznacz granicę dostępu {#set-the-access-boundary}

Powiąż lokalne endpointy sterujące z interfejsem loopback lub odizolowaną
siecią. Tam, gdzie to właściwe, terminuj TLS na zaufanym serwerze proxy.
Skonfiguruj uwierzytelnianie oraz autoryzację na poziomie metod przed
opublikowaniem endpointów RPC.

Przetestuj dozwolone i zabronione operacje przy użyciu oddzielnych tożsamości.
Sprawdź, czy logi oraz błędy widoczne dla klienta nie ujawniają poświadczeń ani
szczegółów infrastruktury. Oddziel politykę pochodzenia w przeglądarce od
uwierzytelniania: CORS steruje zachowaniem przeglądarki, a nie dostępem
serwer–serwer.

Zobacz [bezpieczeństwo modułów](../titan/modules/security-checklist.mdx) oraz
[uwierzytelnianie operatorów](../omnitron/auth-rbac.md).

## Obserwuj właściwe sygnały {#observe-the-right-signals}

Śledź błędy żądań, opóźnienia, restarty procesów, wysycenie zasobów oraz
zależności wymagane przez każdą aplikację. Każdemu alertowi przypisz właściciela
i konkretne działanie naprawcze.

Nasłuchujący proces metryk demona udostępnia `/metrics` i `/healthz`. Moduł
kondycji Titan wystawia stan aplikacji przez RPC; jego zaimportowanie nie dodaje
tras HTTP do sprawdzania kondycji w samej aplikacji. Skonfiguruj sondy ingressu
lub platformy pod kątem endpointu, który rzeczywiście został zaimplementowany.

Sonda żywotności (liveness) odpowiada na pytanie, czy proces powinien zostać
zrestartowany. Sonda gotowości (readiness) określa, czy powinien on odbierać
ruch. Awaria zależności nie powinna automatycznie wywoływać niekończącej się
pętli restartów.

## Przećwicz wydanie {#rehearse-a-release}

1. Zbuduj artefakt z czystego repozytorium oraz zachowaj rewizję źródeł i sam artefakt.
2. Uruchom migracje bazy danych z docelowymi poświadczeniami i polityką blokowania.
3. Wdróż aplikację w środowisku przejściowym (staging) z reprezentatywną konfiguracją.
4. Wykonaj uwierzytelnione wywołanie RPC oraz kluczowe ścieżki użytkownika końcowego.
5. Przerwij połączenie z jedną z zależności i potwierdź działanie limitów czasu, alertów oraz odzyskiwania.
6. Wyślij sygnał SIGTERM pod obciążeniem i zweryfikuj zamknięcie aplikacji w określonym limicie czasu.
7. Przywróć poprzedni artefakt i zweryfikuj jego zgodność ze schematem bazy danych.

Korzystając z nadzorcy (supervisor), postępuj zgodnie z dokumentacją jego
[orkiestratora](../omnitron/orchestrator.md) oraz
[praktykami operacyjnymi](../omnitron/best-practices.md). Przy bezpośrednim
uruchamianiu Titan polityką restartów i wdrożeń zarządza Twój menedżer procesów.

## Koordynuj niezależnie nadzorowane procesy {#coordinate-independently-supervised-processes}

Zapisuj oddzielnie artefakty backendu, guardiana i właściciela wykonania
(execution owner) wraz z inwentarzem aplikacji, włączonymi stosami, stanem
obserwacji (watch) oraz natywnymi definicjami usług. Przekazanie kontroli między
kontrolerami powinno zachować tożsamość właściciela oraz procesy aplikacji; po
przekazaniu zweryfikuj ponowne nawiązanie połączeń RPC oraz niezawodne
dostarczanie logów i kolejki outbox. Zmiana PID kontrolera jest oczekiwana,
natomiast restart aplikacji wymaga wyjaśnienia.

Jeśli właściciel wymaga wymiany, przed jego zatrzymaniem przygotuj ograniczone
czasowo okno serwisowe oraz poprzednie artefakty. Wymagaj potwierdzenia czystego
zamknięcia właściciela i upewnij się, że jego procesy potomne zakończyły
działanie przed uruchomieniem zamiennika. Nie usuwaj punktu kontrolnego
własności, aby ominąć niepewne zamknięcie. Przywróć włączone stosy i obserwację
na podstawie zadeklarowanej intencji, a przed przejściem do kolejnego hosta
sprawdź zarówno obecność procesów, jak i gotowość domenową.

Tam, gdzie to możliwe, przechowuj prywatną zawartość kopii zapasowych i
konfiguracji na hoście będącym ich właścicielem; plan przeglądu może zawierać
ścieżki, sumy kontrolne oraz wyniki weryfikacji. Waliduj kopie zapasowe SQLite
wykonywane online za pomocą interfejsu backup API biblioteki SQLite oraz
sprawdzeń integralności. Pomyślny odczyt zrzutu bazy danych dowodzi jedynie
czytelności archiwum, a nie skutecznego przywrócenia bazy danych; zapisz, która
weryfikacja faktycznie została wykonana.

## Oddziel wycofanie wersji od przywracania danych {#keep-rollback-and-restore-separate}

Wycofanie kodu nie cofa zmian schematu ani danych. Gdy stara i nowa wersja muszą
współistnieć, preferuj migracje addytywne. Wykonuj kopie zapasowe odpowiednie dla
używanego magazynu danych i weryfikuj ich przywracanie w odizolowanym środowisku.

Zapisz akceptowalny punkt odzyskiwania (RPO) oraz czas, jaki faktycznie zajmuje
przywrócenie danych. Przechowuj poświadczenia kopii zapasowych oddzielnie od
poświadczeń aplikacji. Unikaj sytuacji, w której dopiero w trakcie incydentu
okazuje się, że kopia zapasowa zależy od tego samego uszkodzonego hosta.

## Diagnozowanie awarii {#diagnose-a-failure}

| Objaw | Pierwsze kroki diagnostyczne |
| --- | --- |
| Listener odrzuca połączenia | Stan procesu, powiązany adres, port oraz cel proxy |
| Brakuje usługi RPC | Dokładny identyfikator usługi, rejestracja dostawcy oraz logi wystawiania usług |
| Uwierzytelnianie działa, ale wywołania zawodzą | Lista ról metody, odbiorca (audience) tokena oraz tożsamość wywołującego |
| Zatrzymany kontener pojawia się ponownie | [Rekoncyliacja infrastruktury](../omnitron/infrastructure.md); zmień zadeklarowaną intencję przez nadzorcę |
| Wydanie się uruchamia, ale ruch kończy się błędem | Migracje, konfiguracja czasu wykonywania, łączność z zależnościami i gotowość |
| Zamykanie przekracza budżet czasu | Oczekujące żądania, otwarte zasoby i terminy wykonania hooków cyklu życia |

Prowadź notatki z incydentów zawierające rewizję aplikacji, zmiany konfiguracji,
oś czasu oraz zaobserwowane dowody. W przypadku objawów specyficznych dla
poszczególnych pakietów przejdź do sekcji
[Rozwiązywanie problemów](../troubleshooting.md).
