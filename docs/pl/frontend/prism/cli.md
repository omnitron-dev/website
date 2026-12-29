---
id: "pl/frontend/prism/cli"
slug: "/pl/docs/frontend/prism/cli"
title: "CLI komponentów"
description: "Inicjalizuj, przeglądaj, kopiuj i utrzymuj komponenty Prism za pomocą dołączonego narzędzia CLI."
locale: "pl"
canonicalId: "frontend/prism/cli"
canonicalSha256: "8eefa4c909790b01"
---

# CLI komponentów {#component-cli}

Plik wykonywalny `prism` jest dostarczany z pakietem `@omnitron-dev/prism`. Używaj importów z pakietu dla komponentów, które chcesz aktualizować razem z biblioteką. Użyj CLI, gdy potrzebujesz lokalnej kopii, której kod źródłowy należy do Twojej aplikacji.

W projekcie z zainstalowanym pakietem Prism:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism add block:auth-forms
pnpm exec prism doctor
```

Dostępne polecenia to `init`, `add`, `remove`, `list`, `diff`, `update` oraz `doctor` (`-v, --version` wypisuje `PRISM_VERSION`). Nazwy elementów są argumentami pozycyjnymi dla `add`; `component` nie jest podpoleceniem pośrednim. Nazwy bloków poprzedzaj prefiksem `block:` (na przykład `block:auth-forms`) w poleceniach `add`, `diff`, `update` oraz `remove`. Polecenie `init` zapisuje plik `prism.config.json`, a `add` / `update` / `remove` śledzą zainstalowane wersje w pliku `prism.lock.json`.

## Spis poleceń {#command-reference}

| Polecenie | Przeznaczenie | Przydatne opcje |
| --- | --- | --- |
| `init` | Inicjalizuje `prism.config.json` | `-d, --defaults`, `-y, --yes`, `--cwd` |
| `list` | Przegląda dostępne elementy | `-c, --components`, `-b, --blocks`, `--category`, `--json` |
| `add [items...]` | Generuje lokalne pliki komponentów/bloków | `-a, --all`, `-p, --path`, `-i, --install`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `diff [items...]` | Porównuje wersje w pliku blokady oraz brakujące lub dodatkowe pliki | `--cwd` |
| `update [items...]` | Ponownie generuje zainstalowane elementy, których wersja uległa zmianie | `-a, --all`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `remove <items...>` | Usuwa zainstalowane elementy | `-f, --force`, `-y, --yes`, `--cwd` |
| `doctor` | Diagnozuje konfigurację projektu | `--cwd` |

Uruchom `pnpm exec prism <command> --help`, aby zobaczyć dokładne opcje dla wersji zainstalowanej w Twoim pliku blokady.

## Praca ze zmianami lokalnymi {#work-with-local-changes}

Zatwierdź lub w inny sposób zabezpiecz lokalne modyfikacje przed uruchomieniem `update` lub `remove`:

- **`add`** generuje początkowe pliki komponentu/bloku w projekcie i odmawia zastąpienia istniejącego katalogu, chyba że podano flagę `-o, --overwrite`. Podanie `-i, --install` lub `-y, --yes` automatycznie instaluje zależności npm wybranych elementów — przejrzyj zmiany w manifeście pakietu i pliku blokady razem z wygenerowanym kodem źródłowym.
- **`diff`** sprawdza wersje zapisane w `prism.lock.json` oraz brakujące lub dodatkowe pliki w katalogu każdego elementu (nie jest to porównanie zmian linia po linii).
- **`update`** ponownie generuje elementy, których wersja w pliku blokady różni się od rejestru CLI. Bez flagi `--overwrite` istniejące pliki są najpierw kopiowane do katalogu `.prism-backup/`; podanie `--overwrite` pomija tworzenie tej kopii zapasowej.
- **`remove`** bezwarunkowo usuwa docelowy katalog elementu — nawet bez `--force` czy `--yes` w wersji `v0.4.43` **nie** pyta o potwierdzenie ani nie sprawdza lokalnych modyfikacji.

## Użycie programistyczne {#programmatic-use}

`@omnitron-dev/prism/cli` eksportuje `createCli`, `cli`, poszczególne fabryki poleceń (`initCommand`, `addCommand`, `removeCommand`, `listCommand`, `diffCommand`, `updateCommand`, `doctorCommand`), `PRISM_VERSION`, `DEFAULT_CONFIG`, `PrismConfigSchema` oraz typy `PrismConfig`. Jest to punkt wejścia Node.js. Nie umieszczaj go w grafie importów aplikacji przeglądarkowej.

Aby poznać API samych komponentów, skorzystaj z [katalogu komponentów](./components.md), [bloków](./blocks.md) oraz [układów](./layouts.md). [Indeks API](../../reference/api-index.mdx) zawiera listę zadeklarowanych punktów wejścia pakietu.
