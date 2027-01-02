---
sidebar_position: 0
id: "pl/getting-started/package-registry"
slug: "/pl/docs/getting-started/package-registry"
title: "Rejestr pakietów"
description: "Instaluj opublikowane pakiety bez tokena, sprawdzaj źródło pakietów oraz rozwiązuj błędy routingu i integralności."
locale: "pl"
canonicalId: "getting-started/package-registry"
canonicalSha256: "77b2432e9a9dd112"
---

# Połącz się z rejestrem Omnitron {#connect-to-the-omnitron-registry}

**Możesz instalować pakiety bez logowania.** Użyj `https://registry.omnitron.dev/` dla pakietów Omnitron, Xec, Kysera oraz ich zależności zewnętrznych. Specjalnego dostępu potrzebują wyłącznie wydawcy.

| Czego potrzebujesz | Od czego zacząć |
| --- | --- |
| Zweryfikować pierwszy pakiet | [Sprawdź opublikowaną wersję](#access) |
| Skonfigurować aplikację | [Ustaw rejestr projektu](#project) |
| Budować w CI | [Użyj zamrożonego pliku blokady](#ci) |
| Opublikować wydanie platformy | [Proces wydania](../community/contributing.md#release-process) |

## 1. Sprawdź dostęp do pakietu {#access}

Zanim zmienisz jakiekolwiek ustawienia projektu, sprawdź dokładne wydanie Titan używane w [szybkim starcie](./quickstart.md).

```bash
npm view @omnitron-dev/titan@0.4.49 version --registry=https://registry.omnitron.dev/
```

Oczekiwany wynik to `0.4.49`. Polecenie to sprawdza opublikowane metadane konkretnego pakietu. Sam adres główny rejestru ani zwykły ping nie potwierdzą dostępności tej wersji.

## 2. Ustaw rejestr projektu {#project}

Rejestr hostuje pakiety `@omnitron-dev`, `@xec-sh` i `@kysera` oraz pełni rolę proxy dla zależności zewnętrznych. Ustaw zarówno domyślną ścieżkę routingu, jak i reguły dla poszczególnych zakresów, aby utrzymać wszystkie pobierania w jednym miejscu.

### npm {#npm}

Dodaj poniższe wpisy do pliku `.npmrc` w projekcie. Narzędzie npm ignoruje plik projektu podczas instalacji globalnych, więc przy instalowaniu globalnego CLI przekaż flagę `--registry=https://registry.omnitron.dev/`.

```ini
registry=https://registry.omnitron.dev/
@omnitron-dev:registry=https://registry.omnitron.dev/
@xec-sh:registry=https://registry.omnitron.dev/
@kysera:registry=https://registry.omnitron.dev/
```

### pnpm 12 {#pnpm}

Scal to mapowanie z plikiem `pnpm-workspace.yaml` w katalogu głównym przestrzeni roboczej. Zachowaj istniejące pakiety przestrzeni roboczej oraz pozostałe ustawienia. Wpis `@` ustawia domyślny rejestr. Pozostałe wpisy jawnie kierują ruch dla trzech własnych zakresów.

```yaml
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Sprawdź routing z poziomu przestrzeni roboczej przed instalacją. Adres URL archiwum tarball powinien zaczynać się od `https://registry.omnitron.dev/`.

```bash
pnpm view @omnitron-dev/titan dist.tarball
pnpm view @xec-sh/cli version
pnpm view @kysera/core version
```

## 3. Zainstaluj i zweryfikuj {#verify}

W przypadku nowego projektu postępuj zgodnie z [szybkim startem](./quickstart.md). Dla istniejącej kopii roboczej użyj przypiętego menedżera pakietów i pliku blokady. Z plikiem `pnpm-lock.yaml` uruchom `pnpm install --frozen-lockfile`. Z plikiem `package-lock.json` uruchom `npm ci`.

Commit źródłowy, opublikowany pakiet oraz działający demon mogą mieć różne wersje. Przed diagnozowaniem aktualizacji porównaj zainstalowany pakiet z tagiem w rejestrze.

```bash
npm ls @omnitron-dev/titan
npm view @omnitron-dev/titan dist-tags.latest
```

Dla konkretnego wydania porównaj wartość `dist.integrity` z plikiem blokady oraz sumą SHA-512 [pobranego archiwum](../omnitron/releases.md#promoting-a-dependency-from-npm). W przypadku działającego węzła [sprawdź każdą rolę](../omnitron/cli.md#check-a-running-node).

## Odczyt pakietów w CI {#ci}

Zatwierdź w repozytorium konfigurację routingu rejestru, przypiętą wersję menedżera pakietów oraz plik blokady. Instaluj za pomocą tego samego zamrożonego polecenia, którego używasz lokalnie. Trzymaj dane uwierzytelniające do publikacji z dala od zadań budowania, pamięci podręcznych i logów.

[Proces budowania witryny](../lumen/this-site.md) weryfikuje archiwum menedżera pakietów względem pliku blokady przed instalacją. Publikacja korzysta z osobnego [przepływu wydania](../community/contributing.md#release-process).

## Diagnozowanie instalacji {#troubleshooting}

| Objaw | Kolejny krok |
| --- | --- |
| `401` lub `E401` podczas instalacji | Sprawdź efektywny adres URL oraz ewentualne nieaktualne dane uwierzytelniające rejestru w konfiguracji użytkownika. Powtórz [sprawdzenie pakietu](#access) z czystego środowiska. |
| `403` | Sprawdź zakres i operację. Publiczny dostęp do odczytu nie daje uprawnień do publikacji. |
| `404` | Sprawdź dokładną nazwę pakietu i wersję za pomocą `npm view`. Upewnij się, że wydanie zostało opublikowane. |
| Żądanie trafia do starego rejestru | Sprawdź mapowanie przestrzeni roboczej, nadpisania zmiennych środowiskowych oraz jawne adresy URL archiwów w pliku blokady. Zweryfikuj skrót archiwum przed zmianą zablokowanego adresu URL. |
| pnpm zgłasza, że pakiet jest zbyt nowy | Zaimportowane archiwum może mieć niedawną datę publikacji. Odczekaj okno czasowe lub poproś o tymczasowy wyjątek dla dokładnej wersji po weryfikacji SHA-512. Pozostaw włączoną politykę przestrzeni roboczej. |
| Niezgodność integralności | Zatrzymaj się. Przed ponowną próbą porównaj dokładną wersję, odpowiedź rejestru, plik blokady oraz potwierdzenie wydania. |

Rejestr nie udostępnia punktu końcowego audytu. [Proces budowania witryny](../lumen/this-site.md) sprawdza zablokowane wersje osobno. Dostęp do pakietów oraz sprawdzanie biuletynów bezpieczeństwa mogą kończyć się niepowodzeniem niezależnie od siebie.
