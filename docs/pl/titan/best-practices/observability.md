---
sidebar_position: 3
id: "pl/titan/best-practices/observability"
slug: "/pl/docs/titan/best-practices/observability"
title: "Obserwowalność"
description: "Logi, metryki, ślady — trzy filary i sposób użycia każdego z nich."
locale: "pl"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "95dce026dfa349d4"
---

# Obserwowalność {#observability}

Trzy filary, trzy cele:

| Filar   | Na co odpowiada                                            | Koszt na zdarzenie |
| ------- | ---------------------------------------------------------- | ------------------ |
| Logi    | „Co się stało?” — dokładny kontekst pojedynczego zdarzenia | Najwyższy          |
| Metryki | „Ile, jak często?” — agregacje wielu zdarzeń               | Najniższy          |
| Ślady   | „Jak przebiegała praca?” — relacje między zdarzeniami      | Średni             |

Każdy filar odpowiada na pytanie, na które pozostałe nie potrafią. Potrzebujesz wszystkich trzech.

## Logi {#logs}

Dla każdego zdarzenia, które może kiedyś wymagać analizy. Ustrukturyzowane,
kontekstowe, z odpowiednim poziomem logowania.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

Czego nie robić:

- Nie loguj w ciasnych pętlach bez próbkowania.
- Nie loguj sekretów (użyj `RedactionProcessor`).
- Nie loguj obiektów bez ograniczonego rozmiaru — kończą jako wpisy o długości wielu megabajtów.

→ Zobacz [Logowanie](../logging/overview.md).

## Metryki {#metrics}

Dla każdej wielkości, którą chcesz wizualizować na wykresach, dla której chcesz ustawiać alerty lub odpytywać ją w formie agregatów.

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

Trzy typy metryk:

- **Counter** — wartość rosnąca monotonicznie. Łączna liczba zdarzeń.
- **Gauge** — wartość w danym punkcie czasu. Bieżący rozmiar, aktualna liczba połączeń.
- **Histogram** — rozkład wartości. Opóźnienia, rozmiary.

Kardynalność ma znaczenie: każda unikalna kombinacja wartości etykiet
tworzy osobną serię czasową. `tier=basic|pro|enterprise` jest w porządku
(3 serie); `userId=…` już nie (miliony serii).

→ Zobacz [titan-metrics](../modules/metrics).

## Ślady {#traces}

Do ustalania, które wywołanie którego serwisu spowodowało spowolnienie lub
awarię. Jeden ślad na żądanie, spany dla podoperacji.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

Nie twórz spana dla każdego wywołania funkcji. Twórz spany dla:

- Przychodzących wywołań RPC / HTTP (podłącz `extractTraceparent(req.headers)` +
  `withTrace` w middleware wejściowym — Netron nie wyodrębnia automatycznie
  `traceparent` w `v0.4.46`).
- Wychodzących wywołań HTTP / DB / RPC (jawnie wstrzykuj `formatTraceparent(currentTrace())`).
- Długich jednostek pracy, które mogą zawieść.

→ Zobacz [Śledzenie](../tracing.md).

## Co opomiarować {#what-to-instrument}

Kanoniczny serwis udostępnia:

| Sygnał                                         | Typ       | Dlaczego                       |
| ---------------------------------------------- | --------- | ------------------------------ |
| `rpc_requests_total{method,status}`            | Counter   | Przepustowość, wskaźnik błędów |
| `rpc_request_duration_seconds{method}`         | Histogram | Rozkład opóźnień               |
| `db.query.duration_ms{table}`                  | Histogram | Opóźnienia ogonowe bazy danych |
| `outbound.duration_ms{provider}`               | Histogram | Wydajność usług zewnętrznych   |
| `cache.hit_rate{cache}`                        | Gauge     | Skuteczność pamięci podręcznej |
| `app.active_connections{transport}`            | Gauge     | Wykorzystanie zasobów          |
| `lifecycle.boot_ms`                            | Histogram | SLA uruchomienia               |

Para `rpc_requests_total` / `rpc_request_duration_seconds` jest
emitowana automatycznie przez `titan-metrics` (uwaga: czasy trwania są podawane w **sekundach**,
zgodnie z konwencją Prometheusa). Pozostałe to przykładowe nazwy
sygnałów, które konfigurujesz per serwis. Własne metryki służą do
wielkości specyficznych dla domeny.

## Polityka alertów {#alerting-policy}

Alerty na:

- **Wskaźnik błędów** — `rpc_requests_total{status=error}` podzielone przez
  `rpc_requests_total` przekracza próg.
- **Opóźnienia** — `rpc_request_duration_seconds` p99 > SLO.
- **Wyczerpanie zasobów** — pełna pula połączeń, wysoka głębokość kolejki.
- **Kondycja** — przejście gotowości w stan `unhealthy`.

Nie ustawiaj alertów na:

- Pojedyncze linie logów (używaj logów do diagnozy, nie do alertowania).
- Zmiany tempa przyrostu liczników, które nie są błędami (zmiany na poziomie info
  nikogo nie wzywają na dyżur).
- Kosmetyczne odchylenia (wzrost opóźnień o 5% to normalny szum).

## Korelacja {#correlation}

Trzy filary są skorelowane za pomocą wspólnych identyfikatorów:

- **`traceId`** — taki sam we wszystkich liniach logów i we wszystkich spanach w ramach jednego
  śladu.
- **`service` / `method`** — etykiety w metrykach, pola w logach.
- **`userId` / `requestId`** — pola w logach oraz atrybuty spanów.

W praktyce: wolne żądanie na dashboardzie (metryka) ma swój
`traceId`; pobierz ślad (spany), aby zobaczyć, gdzie spędzono czas; pobierz
logi po `traceId`, aby zobaczyć, co wydarzyło się w każdym spanie.

## Antywzorce {#anti-patterns}

- **Jeden filar.** Same logi: nie da się ich agregować. Same metryki:
  nie da się przeprowadzić dochodzenia. Same ślady: nie da się mierzyć ilościowo. Używaj wszystkich trzech.
- **Logi jako metryki.** Zliczanie za pomocą `grep error /var/log/app.log` jest
  wolne, kruche i stratne. Emituj licznik; ustawiaj alerty na licznik.
- **Metryki jako logi.** Metryka z etykietą `userId` to
  szereg czasowy o wysokiej kardynalności, który przeciąża backend metryk.
  Do danych per użytkownik używaj logów.
- **Śledzenie bez próbkowania.** Każdy span trafia do
  kolektora; koszt jest realny. Próbkuj w dużej skali (obsługuje to
  relay).
