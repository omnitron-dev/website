---
sidebar_position: 1
id: "pl/titan/migrations/index"
slug: "/pl/docs/titan/migrations"
title: "Przewodniki migracji"
description: "Przenieś istniejący serwis na platformę Titan — krok po kroku, obszar po obszarze."
locale: "pl"
canonicalId: "titan/migrations/index"
canonicalSha256: "088d37878bc1b182"
---

# Przewodniki migracji {#migration-guides}

Przechodzisz z innego frameworka lub własnego stosu w Node? Te przewodniki omawiają najczęstsze punkty wyjścia i pokazują, jak wyglądają ich odpowiedniki w Titan.

Wspólna zasada dla wszystkich podejść: **migruj jeden obszar na raz**. Nie próbuj przepisywać całej bazy kodu na Titan w jednym PR. Zacznij od jednego z poniższych:

- Nowy moduł funkcjonalny — napisz go w stylu Titan; cała reszta pozostaje na swoim miejscu.
- Jeden istniejący obszar (uwierzytelnianie, metryki, harmonogramowanie) — podmień tylko ten element, pozostawiając logikę biznesową bez zmian.
- Warstwa startowa (bootstrap) — przenieś punkt wejścia aplikacji do `Application.create` z Titan; zachowaj istniejące serwisy jako providery `@Injectable`.

## Przewodniki {#guides}

| Źródło                                            | Co zachowujesz, a co zastępujesz                                |
| ------------------------------------------------- | --------------------------------------------------------------- |
| [Z NestJS](./from-nestjs.md)                      | Większość pojęć mapuje się 1:1; różnice to nazwy dekoratorów, `Netron` dla RPC oraz cykl życia |
| [Z czystego Express / Fastify](./from-express.md) | Dodajesz strukturę: system modułów, kontener DI, cykl życia, typowane RPC |
| [Z prom-client](./from-prom-client.md)            | Zastępujesz wyłącznie warstwę metryk — cała reszta pozostaje bez zmian |

## Wspólne wzorce niezależnie od źródła {#common-patterns-regardless-of-source}

### Wzorzec figowca dusiciela (strangler fig) — moduł po module {#strangler-fig--module-by-module}

Najbezpieczniejszą strategią migracji jest wzorzec **figowca dusiciela (strangler fig)**:

```mermaid
flowchart LR
  subgraph T0["Today"]
    Old1[Legacy: auth]
    Old2[Legacy: orders]
    Old3[Legacy: payments]
    Old4[Legacy: notifications]
  end

  subgraph W1["Week 1"]
    New1[Titan: auth]
    Old2b[Legacy: orders]
    Old3b[Legacy: payments]
    Old4b[Legacy: notifications]
  end

  subgraph W4["Week 4"]
    New1c[Titan: auth]
    New2c[Titan: orders]
    Old3c[Legacy: payments]
    Old4c[Legacy: notifications]
  end

  subgraph W12["Week 12"]
    New1d[Titan: auth]
    New2d[Titan: orders]
    New3d[Titan: payments]
    New4d[Titan: notifications]
  end

  T0 --> W1 --> W4 --> W12
```

Na każdym etapie kontrolnym aplikacja uruchamia się poprawnie, testy przechodzą, a produkcja działa bez zakłóceń.

### Łączenie na etapie uruchamiania {#boot-time-bridging}

Jeśli starsza aplikacja ma własny proces uruchamiania, opakuj go za pomocą `Application.create({ providers: [...] })` z Titan:

```typescript
import { Application } from '@omnitron-dev/titan';
import { existingService } from './legacy/services.js';

const app = await Application.create({
  providers: [
    [EXISTING_SERVICE_TOKEN, { useValue: existingService }],
  ],
  modules: [
    NewFeatureModule,                          // new code lives here
  ],
});

await app.start();
```

Istniejący kod nadal działa; nowe moduły Titan mogą używać `@Inject` do wstrzykiwania jego zależności; migrujesz we własnym tempie.

### Mosty dwukierunkowe {#two-way-bridges}

Serwis Titan może wywoływać starszą funkcję; starsza funkcja może wywoływać serwis Titan przez kontener. Użyj tego podejścia do stopniowej migracji bez duplikowania logiki.

```typescript
// In a Titan service:
constructor(@Inject(LEGACY_PAYMENT_TOKEN) private readonly pay: any) {}

// Or from legacy code:
const titanService = container.resolve(NewService);
await titanService.doSomething();
```

## Testowanie w trakcie migracji {#testing-during-migration}

Uruchamiaj nowy kod w ramach tych samych testów integracyjnych co starszy kod. Jeśli możesz podmieniać implementacje w DI, możesz:

1. Uruchomić testy dla starszej implementacji — wynik zielony.
2. Przełączyć powiązanie DI na implementację Titan — ponownie uruchomić testy — wynik zielony.
3. Usunąć starszy kod.

Pozwala to natychmiast wychwycić rozbieżności w zachowaniu.

## Zobacz także {#see-also}

- [Dobre praktyki / Strukturyzacja serwisów](../best-practices/structuring-services.md) — gdzie trafiają serwisy w stylu Titan
- [System modułów / Definiowanie modułów](../modules-system/defining-modules.md) — nowa jednostka kompozycji
- [Testowanie](../testing/overview.md) — jak zweryfikować migrację
