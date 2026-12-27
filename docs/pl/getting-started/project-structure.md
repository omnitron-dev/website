---
sidebar_position: 3
id: "pl/getting-started/project-structure"
slug: "/pl/docs/getting-started/project-structure"
title: "Struktura projektu"
description: "Organizuj aplikację Titan, jej kontrakty usług, klientów i testy w przestrzeni roboczej projektu."
locale: "pl"
canonicalId: "getting-started/project-structure"
canonicalSha256: "67b8b9d66bdf7c27"
---

# Struktura projektu {#project-structure}

Referencyjny układ projektu opartego na Titan. Samo monorepo Omnitron ma
taką strukturę; projekty klienckie nie muszą być monorepo, aby stosować
te same konwencje.

## Układ pojedynczej aplikacji {#single-app-layout}

:::filetree{title="my-app/"}
- `src/`
  - `modules/`
    - `users/`
      - `users.service.ts`
      - `users.module.ts`
      - `users.types.ts`
    - `orders/`
  - `app.module.ts` — Moduł główny importujący pozostałe moduły
  - `main.ts` — Application.create + uruchomienie
- `tsconfig.json`
- `package.json`
:::

## Układ monorepo {#monorepo-layout}

W przypadku projektów wielousługowych odwzoruj strukturę monorepo Omnitron:

:::filetree{title="my-monorepo/"}
- `apps/`
  - `api/` — Usługa Titan wystawiona przez HTTP/WS
  - `worker/` — Usługa Titan wystawiona wyłącznie przez TCP
  - `web/` — Frontend React (Prism + netron-react)
- `packages/`
  - `shared-types/` — Interfejsy usług współdzielone przez wszystkie aplikacje
  - `shared-modules/` — Moduły Titan wielokrotnego użytku
- `pnpm-workspace.yaml`
- `turbo.json`
:::

### `pnpm-workspace.yaml` {#pnpm-workspaceyaml}

```yaml
packages:
  - apps/*
  - packages/*
```

### Współdzielenie typów usług {#sharing-service-types}

Interfejsy usług powinny znajdować się we współdzielonym pakiecie, aby zarówno
implementacja serwera, jak i wywołanie `queryInterface<T>()` po stronie klienta
widziały ten sam typ:

:::filetree{title="packages/shared-types/"}
- `src/`
  - `users.contract.ts` — `interface UsersContract { … }`
  - `orders.contract.ts`
- `package.json`
:::

Klasa serwera implementuje kontrakt; klient parametryzuje nim wywołanie
`queryInterface<UsersContract>()`.

## Konfiguracja {#configuration}

Moduł `ConfigModule` w Titan odczytuje dane z dowolnej kombinacji plików,
zmiennych środowiskowych oraz nadpisań walidowanych schematem. Typowy projekt:

:::filetree{title="my-app/"}
- `config/`
  - `default.yaml` — Wartości domyślne obowiązujące wszędzie
  - `development.yaml` — Nadpisania dla lokalnego środowiska deweloperskiego
  - `production.yaml` — Nadpisania produkcyjne
- `src/`
  - `app.module.ts` — Moduł główny i rejestracja konfiguracji
:::

Zobacz [ConfigModule](../titan/modules/config.mdx), aby poznać źródła konfiguracji, walidację oraz kolejność pierwszeństwa.

## Konwencje {#conventions}

- **Moduł na ograniczony kontekst (bounded context).** Grupuj usługi,
  repozytoria i schematy według domeny, a nie według warstw.
- **Kontrakty we współdzielonym pakiecie.** Utrzymuj pliki `*.contract.ts`
  wolne od importów czasu wykonania, aby paczka przeglądarkowa nie wciągała kodu serwera.
- **Jeden plik `main.ts` na aplikację.** Plik główny uruchamia `Application.create`;
  powinien to być jedyny punkt wejścia wykonujący efekty uboczne podczas importu.
