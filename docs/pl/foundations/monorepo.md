---
sidebar_position: 3
id: "pl/foundations/monorepo"
slug: "/pl/docs/foundations/monorepo"
title: "Struktura monorepo"
description: "Lokalizowanie nadzorcy, pakietów publicznych, zadań budowania oraz testów w repozytorium źródłowym Omnitron."
locale: "pl"
canonicalId: "foundations/monorepo"
canonicalSha256: "465ea11dada4d0c3"
---

# Struktura monorepo {#monorepo-layout}

Drzewo źródeł projektu Omnitron w <https://github.com/omnitron-dev/omni>.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — Nadzorca, CLI oraz płaszczyzna sterowania
    - `webapp/` — Konsola, zarejestrowana jako osobny obszar roboczy (workspace)
- `packages/`
  - `titan/` — Cykl życia aplikacji, wstrzykiwanie zależności oraz rdzeń Netron
  - `titan-auth/` — Uwierzytelnianie
  - `titan-cache/` — Buforowanie (cache)
  - `titan-database/` — Integracja z Kysely oraz migracje
  - `titan-discovery/` — Wykrywanie usług (service discovery)
  - `titan-events/` — Szyna zdarzeń
  - `titan-health/` — Wskaźniki kondycji (health indicators)
  - `titan-lock/` — Blokady rozproszone
  - `titan-lumen/` — Autoryzowane usługi dokumentów i trwałe tworzenie treści
  - `titan-mailer/` — Wysyłka wiadomości e-mail
  - `titan-metrics/` — Zbieranie i utrwalanie metryk
  - `titan-notifications/` — Kanały powiadomień
  - `titan-pm/` — Zarządzanie procesami
  - `titan-ratelimit/` — Ograniczanie szybkości żądań (rate limiting)
  - `titan-redis/` — Integracja z Redisem
  - `titan-scheduler/` — Zaplanowane zadania
  - `titan-storage/` — Kontrakty i adaptery pamięci masowej (storage)
  - `titan-telemetry-relay/` — Trwałe dostarczanie telemetrii
  - `prism/` — Współdzielone komponenty React oraz system projektowy
  - `lumen/` — Budowanie dokumentacji, CLI oraz generowanie stron statycznych
  - `lumen-ast/` — Kompilator dokumentów oraz wyjście HTML, Markdown i Typst
  - `lumen-ui/` — Nawigacja dokumentacji i komponenty interaktywne
  - `lumen-migrate/` — Narzędzia do migracji dokumentacji
  - `netron-browser/` — Przeglądarkowy klient RPC
  - `netron-http-core/` — Współdzielone kontrakty transportu HTTP
  - `netron-protocol/` — Współdzielony protokół sieciowy (wire protocol)
  - `netron-react/` — Integracja RPC dla Reacta
  - `access/` — Współdzielone prymitywy kontroli dostępu
  - `common/` — Współdzielone narzędzia pomocnicze
  - `cuid/` — Unikalne identyfikatory
  - `eventemitter/` — Zdarzenia synchroniczne i asynchroniczne
  - `msgpack/` — Serializacja MessagePack
  - `testing/` — Narzędzia pomocnicze do testów i adaptery środowiska uruchomieniowego
  - `kb/` — Narzędzia bazy wiedzy
- `.xec/` — Polecenia repozytorium i wydań
- `pnpm-workspace.yaml` — Konfiguracja obszarów roboczych i polityk zależności
- `turbo.json` — Graf zadań i konfiguracja pamięci podręcznej budowania
- `package.json` — Punkty wejścia repozytorium
:::

## Granice obszarów roboczych {#workspace-boundaries}

Plik `pnpm-workspace.yaml` deklaruje trzy wzorce obszarów roboczych:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
```

Konsola webowa jest zarejestrowana jawnie, ponieważ znajduje się wewnątrz
drzewa aplikacji `omnitron`, ale stanowi osobny obszar roboczy.

## Orkiestracja budowania {#build-orchestration}

Xec orkiestruje kwalifikację repozytorium oraz wydania. Turbo dostarcza
graf zadań pakietów i pamięć podręczną budowania zadeklarowane w `turbo.json`.
Skrypty pakietów pozostają dostępne na potrzeby ukierunkowanych prac programistycznych:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Niezależność pakietów {#package-independence}

Każdy pakiet w `packages/` jest publikowany niezależnie. Odbiorca pobiera
tylko to, czego potrzebuje; nic w `@omnitron-dev/titan` nie importuje
`@omnitron-dev/prism` ani odwrotnie.

Moduły Titan deklarują własne zależności oraz wymagania peer dependencies.
Wybierz integracje potrzebne Twojej aplikacji — na przykład `titan-cache` nie
wymaga `titan-database`. Szczegółowy kontrakt każdego pakietu znajdziesz w jego manifeście.
