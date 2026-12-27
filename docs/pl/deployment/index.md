---
sidebar_position: 1
id: "pl/deployment/index"
slug: "/pl/docs/deployment"
title: "Wdrażanie"
description: "Wyświetl podgląd zmiany stosu, zweryfikuj wydanie na każdym procesie i zaplanuj wycofanie zmian z zachowaniem nowych zapisów."
locale: "pl"
canonicalId: "deployment/index"
canonicalSha256: "04c0e47799acb818"
---

# Wdrażanie wydania {#deploy-a-release}

W przypadku istniejącego stosu Omnitron zidentyfikuj zainstalowane wydanie i sprawdź podgląd kolejnego, zanim cokolwiek zatrzymasz. Przy pierwszej instalacji [wybierz środowisko docelowe](#choose-your-path) oraz [zarejestruj projekt i stos](../omnitron/projects.md).

## Inspekcja istniejącego stosu {#inspect-a-stack}

W poniższych przykładach `example` oznacza projekt, a `test` to stos. Podstaw nazwy zarejestrowane na swoim kontrolerze. Polecenia te wyłącznie odczytują stan.

```bash
omnitron stack status example test
omnitron release status example
omnitron release list
```

| Dowód | Co oznacza | Kolejny krok weryfikacji |
| --- | --- | --- |
| Katalog wydań | Które kompilacje są dostępne | Otwórz manifest za pomocą `omnitron release show` i identyfikatora wydania |
| Wybrane wydanie | Którą kompilację kontroler zamierza uruchomić | Porównaj generacje węzła, manifestu oraz działających aplikacji |
| Stan procesów | Które zależności odpowiadają w tej chwili | Przetestuj trasę użytkownika przez standardową bramę |

Niekompletne wykonanie `release status` kończy się kodem wyjścia `2`. Uzupełnij brakujące dowody przed użyciem wyniku w automatyzacji. [Dokumentacja CLI](../omnitron/cli.md#releases) opisuje również inspekcję zainstalowanych archiwów.

## Podgląd zmiany {#preview-the-change}

Wybierz [zakwalifikowane wydanie](../omnitron/releases.md#deploy-a-qualified-release). Ustaw w powłoce zmienną `RELEASE_ID` na jego dokładny identyfikator w katalogu. Sam commit w Git nie identyfikuje docelowego środowiska uruchomieniowego, manifestu ani pomyślnych testów kompilacji.

```bash
omnitron release show "$RELEASE_ID"
omnitron stack check-release example test "$RELEASE_ID"
omnitron stack start example test --release "$RELEASE_ID" --dry-run
```

Jeśli kontroler musi pobrać archiwum, użyj przycisku **Fetch and verify** w Console lub polecenia `omnitron stack prepare-release` z tym samym projektem, stosem i identyfikatorem wydania. Przygotowanie może zapisać dane w katalogu. Po jego zakończeniu powtórz weryfikację.

Sprawdź odbiorcę, wydanie, infrastrukturę, historię migracji oraz ścieżkę powrotu. Tam, gdzie wymagany jest przegląd wdrożenia, użyj dokładnej akcji zwróconej przez kontroler. Przed zastosowaniem sprawdź ponownie zmieniony wybór lub wygasły przegląd. Zobacz [zasady uruchamiania i zatrzymywania](../omnitron/cli.md#stack-management).

## Monitorowanie uruchomienia {#follow-the-launch}

Otwórz widok **Deployments** projektu w Console i wybierz docelowy stos. Pozostaw tę samą aktywność otwartą podczas kolejnych prób. W terminalu sprawdzaj osobno transfer oraz uruchomione aplikacje.

```bash
omnitron stack progress example test
omnitron stack status example test
omnitron release status example
```

Jeśli połączenie zostanie przerwane, [sprawdź dowody po stronie odbiorcy](../omnitron/releases.md#remote-start-evidence) przed ponowieniem próby. Gdy każda planowana generacja już działa, zweryfikuj identyfikator wydania, manifest oraz gotowość na odbiorcy. Następnie przetestuj rzeczywiste żądanie przez bramę. Sam zakończony transfer potwierdza jedynie dostarczenie plików.

## Wybór ścieżki wdrożenia {#choose-your-path}

| Środowisko docelowe | Zacznij tutaj |
| --- | --- |
| Host z systemem Linux lub maszyna wirtualna | [Uruchamianie z systemd](./bare-metal.md) |
| Kontener na pojedynczym hoście | [Docker Compose](./docker.md) |
| Klaster z zewnętrznym harmonogramem | [Kubernetes](./kubernetes.md) |
| Zarządzana platforma aplikacyjna | [PaaS](./paas.md) |

Wybierz jednego właściciela dla każdego procesu. Jeśli zewnętrzna platforma bezpośrednio nadzoruje usługę, używaj jej mechanizmów wdrażania i wycofywania zmian dla tej usługi.

## Lista kontrolna operacji {#cross-cutting-concerns}

### Co dostarczasz w wydaniu {#what-you-ship}

Trzymaj zakwalifikowane archiwa, manifest, deklaracje projektu i zasoby statyczne razem. Zapisz commit źródłowy, platformę oraz środowisko uruchomieniowe. [Zweryfikuj docelową platformę budowania](../omnitron/releases.md#match-the-execution-target) przed przeniesieniem wydania.

### Co zapewnia środowisko docelowe {#what-you-provide-at-the-target}

Sprawdź [wersję Node.js](../getting-started/installation.md#prerequisites), dostępne miejsce na dysku oraz dostęp do każdej zadeklarowanej bazy danych, pamięci podręcznej i magazynu obiektów. Zapisz identyfikatory wolumenów trwałych przed podmianą jakiegokolwiek kontenera.

### Zmienne środowiskowe {#environment-variables--the-canonical-set}

| Ustawienie | Zakres |
| --- | --- |
| `OMNITRON_HOME` | Stan instancji. Używaj tego samego katalogu dla usługi oraz jej CLI. |
| `OMNITRON_RELEASES_DIR` | Istniejąca ścieżka bezwzględna do [katalogu przechowywania wydań](../omnitron/releases.md#choose-build-storage) |
| Zmienne aplikacji | Zdefiniowane przez źródła konfiguracji i prefiks zmiennych środowiskowych każdej usługi |

### Logi i metryki {#logs-and-metrics}

Użyj [statusu węzła](../omnitron/cli.md#check-a-running-node), aby dopasować kompilacje ról, procesy oraz czas ostatniej obserwacji. Porównaj logi aplikacji z etapem, który zakończył się niepowodzeniem, w ramach tej samej generacji. Sam poprawnie odpowiadający endpoint zarządzający nie potwierdza gotowości aplikacji.

### Sekrety {#secrets}

Nie umieszczaj danych uwierzytelniających w źródłach wydania, logach ani przykładach wdrożeniowych. Skonfiguruj dostawcę sekretów w środowisku docelowym i zweryfikuj dostęp z konta usługi.

### Migracje {#migrations}

Porównaj [historię migracji](../omnitron/releases.md#inspect-migration-provenance) z bieżącym schematem bazy. Przećwicz przerwanie operacji oraz powrót po wystąpieniu nowych zapisów. Uruchomienie z flagą `--infrastructure preserve` pomija konfigurację infrastruktury i migracje. Gdy wydanie wymaga któregokolwiek z nich, użyj sprawdzonego planu uzgadniania.

### Kopie zapasowe {#backups}

Sprawdź `omnitron backup list` oraz `omnitron backup schedules`. Zapisz bazę danych, właściciela, znacznik czasu i przetestowane miejsce docelowe odtwarzania. Bez podania argumentu bazy danych polecenie `omnitron backup create` obejmuje wszystkie lokalnie skonfigurowane bazy danych stosu. Zobacz [zakresy kopii zapasowych i testy odtwarzania](../omnitron/cli.md#backups).

### Dostępność podczas wydania {#zero-downtime-deploys}

Przeładowanie workera i wdrożenie stosu mają różne skutki. Gdy potrzebne jest zatrzymanie, wyświetl jego podgląd za pomocą `omnitron stack stop example test --dry-run`. Przejrzyj wszystkie aplikacje i kontenery, których dotyczy zmiana. Przed wyznaczeniem okna serwisowego uwzględnij czas na odzyskiwanie bazy danych, załadowanie pamięci podręcznej i sondy zależności.

### Środowisko wieloregionowe {#multi-region}

Zacznij od jednego środowiska docelowego. Zweryfikuj jego wydanie oraz standardową ścieżkę żądań przed wprowadzeniem zmian w kolejnym regionie. Udokumentuj sposób współdzielenia danych między regionami oraz wskaż kopię przyjmującą zapisy.

### Lista kontrolna obserwowalności {#observability-checklist}

- Porównaj wybrane i działające wydania dla każdej aplikacji.
- Potwierdź stabilne generacje procesów oraz liczbę restartów w wielu kolejnych sondach.
- Zweryfikuj zależności oraz żądanie użytkownika przez standardowy punkt wejścia (ingress).

### Lista kontrolna bezpieczeństwa {#security-checklist-deploy-time}

- Potwierdź tożsamość odbiorcy oraz zakres uprawnień dostępu dla operacji.
- Utrzymuj interfejsy administracyjne w przeznaczonej do tego sieci zarządzającej.
- Sprawdź sumę kontrolną wydania oraz źródło artefaktów odtwarzania.

### Wycofanie zmian {#rollback}

Wybierz ostatnie zakwalifikowane wydanie, które potrafi odczytać **bieżący** schemat oraz nowe rekordy. Powtórz [podgląd zmiany](#preview-the-change) z tym identyfikatorem wydania oraz bieżącym odbiorcą. Jeśli operacja odrzuciłaby zapisy, użyj przetestowanego kompatybilnego wydania naprawczego albo zatrzymaj procedurę i zweryfikuj plan odzyskiwania danych.

Zastosuj zweryfikowaną akcję i powtórz [weryfikację uruchomienia](#follow-the-launch). Starsze polecenia działające na pojedynczych aplikacjach odrzucają operacje wdrożenia i wycofania zmian. [Zobacz zachowanie CLI](../omnitron/cli.md#stack-deployment-and-rollback).

## Przydatne przewodniki {#read-the-per-target-guides}

[Linux](./bare-metal.md#updating) opisuje aktualizacje usług.
[Kubernetes](./kubernetes.md#topology) wyjaśnia, który kontroler zarządza poszczególnymi procesami.

## Zobacz także {#see-also}

- [Budowanie i inspekcja wydania](../omnitron/releases.md#build-and-inspect)
- [Architektura węzłów i floty](../omnitron/architecture.md)
- [Operacje na projektach i stosach](../omnitron/projects.md)
