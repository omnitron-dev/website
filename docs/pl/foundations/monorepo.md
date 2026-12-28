---
sidebar_position: 3
id: "pl/foundations/monorepo"
slug: "/pl/docs/foundations/monorepo"
title: "Struktura monorepo"
description: "Znajdź nadzorcę, pakiety publiczne, zadania budowania i testy w repozytorium źródłowym Omnitron."
locale: "pl"
canonicalId: "foundations/monorepo"
canonicalSha256: "cc18448e529d02ce"
---

# Struktura monorepo {#monorepo-layout}

Drzewo źródeł Omnitron pod adresem <https://github.com/omnitron-dev/omni>.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — Nadzorca, CLI i płaszczyzna sterowania
    - `webapp/` — Console, zarejestrowana jako osobny obszar roboczy
- `packages/`
  - `titan/` — Cykl życia aplikacji, wstrzykiwanie zależności i rdzeń Netron
  - `titan-auth/` — Uwierzytelnianie
  - `titan-cache/` — Buforowanie
  - `titan-database/` — Integracja z Kysely i migracje
  - `titan-discovery/` — Odkrywanie usług
  - `titan-events/` — Szyna zdarzeń
  - `titan-health/` — Wskaźniki kondycji
  - `titan-lock/` — Blokady rozproszone
  - `titan-lumen/` — Autoryzowane usługi dokumentów i trwałe tworzenie treści
  - `titan-mailer/` — Wysyłka wiadomości e-mail
  - `titan-metrics/` — Zbieranie i utrwalanie metryk
  - `titan-notifications/` — Kanały powiadomień
  - `titan-pm/` — Zarządzanie procesami
  - `titan-ratelimit/` — Ograniczanie przepustowości
  - `titan-redis/` — Integracja z Redis
  - `titan-scheduler/` — Zadania cykliczne
  - `titan-storage/` — Kontrakty i adaptery pamięci masowej
  - `titan-telemetry-relay/` — Niezawodne dostarczanie telemetrii
  - `prism/` — Współdzielone komponenty React i system projektowania
  - `lumen/` — Budowanie dokumentacji, CLI i generowanie stron statycznych
  - `lumen-ast/` — Kompilator dokumentów oraz wyjście HTML, Markdown i Typst
  - `lumen-ui/` — Nawigacja dokumentacji i komponenty interaktywne
  - `lumen-migrate/` — Narzędzia migracji dokumentacji
  - `netron-browser/` — Klient RPC dla przeglądarki
  - `netron-http-core/` — Współdzielone kontrakty transportu HTTP
  - `netron-protocol/` — Współdzielony protokół komunikacyjny
  - `netron-react/` — Integracja RPC z Reactem
  - `access/` — Współdzielone prymitywy kontroli dostępu
  - `common/` — Współdzielone narzędzia pomocnicze
  - `cuid/` — Unikalne identyfikatory
  - `eventemitter/` — Zdarzenia synchroniczne i asynchroniczne
  - `msgpack/` — Serializacja MessagePack
  - `testing/` — Narzędzia pomocnicze do testów i adaptery środowiska uruchomieniowego
  - `kb/` — Narzędzia bazy wiedzy
- `tools/` — Wewnętrzne narzędzia repozytorium (takie jak `tools/lint`)
- `.xec/` — Polecenia repozytorium i wydań
- `pnpm-workspace.yaml` — Polityki obszarów roboczych i zależności
- `turbo.json` — Graf zadań i konfiguracja pamięci podręcznej
- `package.json` — Punkty wejścia repozytorium
:::

## Granice obszarów roboczych {#workspace-boundaries}

`pnpm-workspace.yaml` deklaruje cztery wzorce glob obszarów roboczych:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
  - tools/*
```

Konsola internetowa jest rejestrowana jawnie, ponieważ znajduje się wewnątrz drzewa aplikacji `omnitron`, ale stanowi osobny obszar roboczy.

## Orkiestracja budowania {#build-orchestration}

Xec orkiestruje kwalifikację repozytorium i wydania. Turbo dostarcza graf zadań pakietów oraz pamięć podręczną budowania zadeklarowaną w `turbo.json`. Skrypty pakietów pozostają dostępne do ukierunkowanego rozwoju:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Niezależność pakietów {#package-independence}

Każdy pakiet w `packages/` jest publikowany niezależnie. Odbiorca pobiera wyłącznie to, czego potrzebuje; nic w `@omnitron-dev/titan` nie importuje `@omnitron-dev/prism` ani odwrotnie.

Moduły Titan deklarują własne zależności oraz wymagania peer dependencies. Wybierz integracje potrzebne dla danej aplikacji; na przykład `titan-cache` nie wymaga `titan-database`. Dokładny kontrakt każdego pakietu znajduje się w jego manifeście.
