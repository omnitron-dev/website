---
sidebar_position: 3
id: "pl/titan/best-practices/observability"
slug: "/pl/docs/titan/best-practices/observability"
title: "Obserwowalność"
description: "Logi, metryki, ślady — trzy filary oraz jak korzystać z każdego z nich."
locale: "pl"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "fec1df0a1866c473"
---

# Obserwowalność {#observability}

Trzy filary, trzy zastosowania:

| Filar   | Odpowiada na pytanie                                       | Koszt na zdarzenie |
| ------- | ---------------------------------------------------------- | ------------------ |
| Logi    | „Co się stało?” — dokładny kontekst pojedynczego zdarzenia | Najwyższy          |
| Metryki | „Ile, jak często?” — agregacje po wielu zdarzeniach        | Najniższy          |
| Ślady   | „Jak przebiegała praca?” — relacje między zdarzeniami      | Średni             |

Każdy filar odpowiada na pytanie, na które pozostałe nie potrafią odpowiedzieć. Potrzebujesz wszystkich trzech.

## Logi {#logs}

Do każdego zdarzenia, które być może kiedyś trzeba będzie zbadać. Ustrukturyzowane, kontekstowe, z odpowiednim poziomem logowania.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

Czego unikać:

- Logowania w ciasnych pętlach bez próbkowania.
- Logowania sekretów (użyj `RedactionProcessor`).
- Logowania obiektów bez ograniczonego rozmiaru — potrafią osiągać megabajty długości.

→ Zobacz [Logowanie](../logging/overview.md).

## Metryki {#metrics}

Do każdej wielkości, którą chcesz przedstawić na wykresie, objąć alertem lub odpytywać w postaci zagregowanej.

```typescript
metrics.recordTyped('histogram', 'order_processing_ms', { tier: order.tier }, durationMs);
metrics.recordTyped('counter', 'order_created_total', { source: 'web' }, 1);
metrics.recordTyped('gauge', 'cache_size', {}, this.cache.size);
```

Trzy typy metryk:

- **Counter** — wartość rosnąca monotonicznie. Łączna liczba zdarzeń.
- **Gauge** — wartość w danym momencie. Bieżący rozmiar, aktualna liczba połączeń.
- **Histogram** — rozkład wartości. Opóźnienia, rozmiary.

Kardynalność ma znaczenie: każda unikalna kombinacja wartości etykiet tworzy osobny szereg czasowy. `tier=basic|pro|enterprise` jest w porządku (3 szeregi); `userId=…` już nie (miliony szeregów).

→ Zobacz [titan-metrics](../modules/metrics).

## Ślady {#traces}

Do ustalania, które wywołanie do której usługi spowodowało spowolnienie lub awarię. Jeden ślad na żądanie, spany dla podoperacji.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

Nie twórz spana dla każdego wywołania funkcji. Obejmuj spanami:

- Przychodzące wywołania RPC / HTTP (podłącz `extractTraceparent(req.headers)` + `withTrace` w swoim middleware wejściowym — Netron nie wyodrębnia automatycznie `traceparent` w wersji `v0.4.49`).
- Wychodzące wywołania HTTP / DB / RPC (wstrzykuj jawnie `formatTraceparent(currentTrace())`).
- Długie jednostki pracy, które mogą zakończyć się błędem.

→ Zobacz [Śledzenie](../tracing.md).

## Co instrumentować {#what-to-instrument}

Kanoniczna usługa udostępnia:

| Sygnał                                         | Typ       | Dlaczego                           |
| ---------------------------------------------- | --------- | ---------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | Przepustowość, współczynnik błędów |
| `rpc_request_duration_seconds{method}`         | Histogram | Rozkład opóźnień                   |
| `db.query.duration_ms{table}`                  | Histogram | Opóźnienia ogonowe bazy danych     |
| `outbound.duration_ms{provider}`               | Histogram | Wydajność usług zewnętrznych       |
| `cache.hit_rate{cache}`                        | Gauge     | Skuteczność pamięci podręcznej     |
| `app.active_connections{transport}`            | Gauge     | Wykorzystanie zasobów              |
| `lifecycle.boot_ms`                            | Histogram | SLA uruchamiania                   |

Para `rpc_requests_total` / `rpc_request_duration_seconds` jest emitowana przez `titan-metrics` dla metod udekorowanych za pomocą `@TrackMetrics` z pakietu `@omnitron-dev/titan-metrics` (nie dzieje się to automatycznie dla nieudekorowanych metod RPC; zwróć uwagę, że czasy trwania są wyrażone w **sekundach**, zgodnie z konwencją Prometheus). Pozostałe to przykładowe nazwy sygnałów, które konfigurujesz indywidualnie dla każdej usługi. Własne metryki służą do rejestrowania wielkości specyficznych dla domeny.

## Polityka alertowania {#alerting-policy}

Alertuj przy:

- **Wskaźnik błędów** — stosunek `rpc_requests_total{status=error}` do `rpc_requests_total` przekracza próg.
- **Opóźnienie** — `rpc_request_duration_seconds` p99 > SLO.
- **Wyczerpanie zasobów** — pełna pula połączeń, duża głębokość kolejki.
- **Stan zdrowia** — gotowość (readiness) przełączająca się na `unhealthy`.

Nie konfiguruj alertów na:

- Pojedyncze linie logów (używaj logów do analizy incydentów, a nie do alertowania).
- Zmiany tempa przyrostu liczników, które nie są błędami (zmiany na poziomie info nie powinny nikogo budzić).
- Kosmetyczne odchylenia (5-procentowy wzrost opóźnienia to normalny szum).

## Korelacja {#correlation}

Trzy filary są ze sobą powiązane poprzez wspólne identyfikatory:

- **`traceId`** — taki sam we wszystkich liniach logów i wszystkich spanach w ramach jednego śladu.
- **`service` / `method`** — etykiety w metrykach, pola w logach.
- **`userId` / `requestId`** — pola w logach i atrybuty spanów.

W praktyce: wolne żądanie widoczne na dashboardzie (metryka) ma swój `traceId`; pobierz ślad (spany), aby zobaczyć, gdzie został spędzony czas; pobierz logi po `traceId`, aby sprawdzić, co wydarzyło się w każdym spanie.

## Antywzorce {#anti-patterns}

- **Jeden filar.** Same logi: brak możliwości agregacji. Same metryki: brak możliwości szczegółowej analizy. Same ślady: brak możliwości ujęcia ilościowego. Używaj wszystkich trzech.
- **Logi jako metryki.** Zliczanie za pomocą `grep error /var/log/app.log` jest powolne, zawodne i stratne. Emituj licznik i konfiguruj alerty na jego podstawie.
- **Metryki jako logi.** Metryka z etykietą `userId` tworzy szereg czasowy o wysokiej kardynalności, który przeciąża backend metryk. Do danych per użytkownik używaj logów.
- **Śledzenie bez próbkowania.** Każdy span trafia do kolektora, co generuje realne koszty. W dużej skali stosuj próbkowanie (zajmuje się tym relay).
