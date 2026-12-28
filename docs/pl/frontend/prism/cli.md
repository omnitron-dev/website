---
id: "pl/frontend/prism/cli"
slug: "/pl/docs/frontend/prism/cli"
title: "CLI komponentów"
description: "Inicjalizuj, przeglądaj, kopiuj i utrzymuj komponenty Prism za pomocą wbudowanego narzędzia CLI."
locale: "pl"
canonicalId: "frontend/prism/cli"
canonicalSha256: "36e3269fddadb972"
---

# CLI komponentów {#component-cli}

Plik wykonywalny `prism` jest dostarczany wraz z pakietem `@omnitron-dev/prism`. Używaj importów z pakietu dla komponentów, które chcesz aktualizować razem z biblioteką. Skorzystaj z CLI, gdy potrzebujesz lokalnej kopii, której kodem źródłowym zarządza Twoja aplikacja.

W projekcie z zainstalowanym pakietem Prism:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism doctor
```

Dostępne polecenia to `init`, `add`, `remove`, `list`, `diff`, `update` oraz `doctor`. Nazwy komponentów przekazuje się jako argumenty do `add`; `component` nie jest pośrednim podpoleceniem.

## Dokumentacja poleceń {#command-reference}

| Polecenie | Przeznaczenie | Przydatne opcje |
| --- | --- | --- |
| `init` | Inicjalizuje konfigurację projektu | `--defaults`, `--yes`, `--cwd` |
| `list` | Wyświetla dostępne elementy | `--components`, `--blocks`, `--category`, `--json` |
| `add [components...]` | Kopiuje wybrane elementy | `--all`, `--path`, `--install`, `--overwrite`, `-y, --yes`, `--cwd` |
| `diff [components...]` | Porównuje lokalne elementy z rejestrem | `--cwd` |
| `update [components...]` | Aktualizuje skopiowane elementy | `--all`, `--overwrite`, `--yes`, `--cwd` |
| `remove <components...>` | Usuwa zainstalowane elementy | `--force`, `--yes`, `--cwd` |
| `doctor` | Diagnozuje konfigurację projektu | `--cwd` |

Uruchom `pnpm exec prism <command> --help`, aby sprawdzić dokładne opcje dla wersji zainstalowanej w pliku blokady (lockfile).

## Praca z lokalnymi zmianami {#work-with-local-changes}

Zatwierdź w repozytorium lub w inny sposób zabezpiecz lokalne modyfikacje przed aktualizacją skopiowanych komponentów. Najpierw sprawdź `diff`. Flaga `--overwrite` zezwala na zastąpienie zmodyfikowanych plików, a `remove --force` umożliwia usunięcie nawet wtedy, gdy zainstalowany element został zmodyfikowany. Flagi te stanowią świadome decyzje dotyczące Twojego kodu źródłowego.

Opcja `add --install` instaluje również zależności npm wybranego elementu. Przejrzyj różnice w plikach pakietu i lockfile razem ze skopiowanym kodem źródłowym.

## Użycie programistyczne {#programmatic-use}

Moduł `@omnitron-dev/prism/cli` eksportuje `createCli`, `cli`, fabryki poleceń, `PRISM_VERSION`, `DEFAULT_CONFIG` oraz typy konfiguracyjne. Jest to punkt wejścia dla środowiska Node.js — nie dołączaj go do grafu importów aplikacji przeglądarkowej.

Informacje o API samych komponentów znajdziesz w [katalogu komponentów](./components.md), opisach [bloków](./blocks.md) oraz [układów](./layouts.md). [Indeks API](../../reference/api-index.mdx) zawiera listę zadeklarowanych punktów wejścia pakietu.
