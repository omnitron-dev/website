---
sidebar_position: 3
id: "pl/titan/best-practices/observability"
slug: "/pl/docs/titan/best-practices/observability"
title: "Obserwowalność"
description: "Logi, metryki, ślady — trzy filary i sposób użycia każdego z nich."
locale: "pl"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "3aaf409da85e542b"
---

# Obserwowalność {#observability}

Trzy filary, trzy zastosowania:

| Filar   | Odpowiedź na pytanie                                       | Koszt na zdarzenie |
| ------- | ---------------------------------------------------------- | ------------------ |
| Logi    | „Co się stało?” — dokładny kontekst pojedynczego zdarzenia | Najwyższy          |
| Metryki | „Ile, jak często?” — agregaty z wielu zdarzeń              | Najniższy          |
| Ślady   | „Jak przebiegała praca?” — zależności między zdarzeniami   | Średni             |

Każdy filar odpowiada na pytanie, na które pozostałe nie potrafią odpowiedzieć. Potrzebujesz wszystkich trzech.

## Logi {#logs}

Dla każdego zdarzenia, które możesz kiedyś potrzebować zbadać. Ustrukturyzowane,
kontekstowe, z odpowiednim poziomem logowania.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

Nie rób tego:

- Nie loguj w ciasnych pętlach bez próbkowania.
- Nie loguj sekretów (użyj `RedactionProcessor`).
- Nie loguj obiektów bez ograniczenia rozmiaru — kończy się to wpisami o długości liczonej w megabajtach.

→ Zobacz [Logowanie](../logging/overview.md).

## Metryki {#metrics}

Dla każdej wielkości, którą chcesz przedstawiać na wykresach, na której podstawie chcesz uruchamiać alerty lub którą chcesz odpytywać w postaci zagregowanej.

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

Trzy typy metryk:

- **Counter** (licznik) — wartość rosnąca monotonicznie. Łączna liczba zdarzeń.
- **Gauge** (miernik) — wartość w danym momencie. Bieżący rozmiar, bieżąca liczba połączeń.
- **Histogram** — rozkład wartości. Opóźnienia, rozmiary.

Kardynalność ma znaczenie: każda unikalna kombinacja wartości etykiet
tworzy osobny szereg czasowy. `tier=basic|pro|enterprise` jest w porządku
(3 szeregi); `userId=…` już nie (miliony szeregów).

→ Zobacz [titan-metrics](../modules/metrics).

## Ślady {#traces}

Do ustalenia, które wywołanie i której usługi spowodowało spowolnienie lub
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

Nie twórz spanów dla każdego wywołania funkcji. Twórz je dla:

- Przychodzących wywołań RPC (Netron robi to automatycznie).
- Wychodzących wywołań HTTP / bazy danych (to Twoja odpowiedzialność).
- Długich jednostek pracy, które mogą zakończyć się błędem.

→ Zobacz [Śledzenie](../tracing.md).

## Co instrumentować {#what-to-instrument}

Kanoniczna usługa udostępnia:

| Sygnał                                         | Typ       | Cel                                   |
| ---------------------------------------------- | --------- | ------------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | Przepustowość, wskaźnik błędów        |
| `rpc_request_duration_seconds{method}`         | Histogram | Rozkład opóźnień                      |
| `db.query.duration_ms{table}`                  | Histogram | Opóźnienia ogonowe bazy danych        |
| `outbound.duration_ms{provider}`               | Histogram | Wydajność usług zewnętrznych          |
| `cache.hit_rate{cache}`                        | Gauge     | Skuteczność pamięci podręcznej        |
| `app.active_connections{transport}`            | Gauge     | Wykorzystanie zasobów                 |
| `lifecycle.boot_ms`                            | Histogram | SLA uruchamiania                      |

Para `rpc_requests_total` / `rpc_request_duration_seconds` jest
emitowana automatycznie przez `titan-metrics` (uwaga: czasy trwania są podawane w **sekundach**,
zgodnie z konwencją Prometheusa). Pozostałe to przykładowe nazwy
sygnałów, które konfigurujesz dla danej usługi. Niestandardowe metryki służą
do pomiaru wielkości specyficznych dla domeny.

## Polityka alertowania {#alerting-policy}

Ustawiaj alerty dla:

- **Wskaźnik błędów** — `rpc_requests_total{status=error}` podzielone przez
  `rpc_requests_total` przekracza próg.
- **Opóźnienie** — p99 metryki `rpc_request_duration_seconds` > SLO.
- **Wyczerpanie zasobów** — pełna pula połączeń, wysoka głębokość kolejki.
- **Stan zdrowia** — gotowość (readiness) przechodzi w stan `unhealthy`.

Nie ustawiaj alertów dla:

- Pojedynczych linii logów (używaj logów do analizy przyczyn, nie do alertowania).
- Zmian tempa przyrostu liczników, które nie są błędami (zmiany na poziomie informacyjnym
  nikogo nie powinny budzić).
- Kosmetycznych odchyleń (5% wzrost opóźnienia to zwykły szum).

## Korelacja {#correlation}

Trzy filary korelują ze sobą poprzez wspólne identyfikatory:

- **`traceId`** — taki sam w każdej linii logu i każdym spanie w ramach jednego
  śladu.
- **`service` / `method`** — etykiety w metrykach, pola w logach.
- **`userId` / `requestId`** — pola w logach oraz atrybuty spanów.

W praktyce: wolne żądanie na pulpicie (metryka) ma przypisane
`traceId`; pobierasz ślad (spany), aby zobaczyć, gdzie został zużyty czas; pobierasz
logi po `traceId`, aby sprawdzić, co wydarzyło się w każdym spanie.

## Antywzorce {#anti-patterns}

- **Jeden filar.** Same logi: brak możliwości agregacji. Same metryki:
  brak możliwości szczegółowej analizy. Same ślady: brak możliwości ujęcia ilościowego. Używaj wszystkich trzech.
- **Logi jako metryki.** Zliczanie przez `grep error /var/log/app.log` jest
  powolne, kruche i stratne. Emituj licznik i ustawiaj alerty na jego podstawie.
- **Metryki jako logi.** Metryka z etykietą `userId` to
  szereg czasowy o wysokiej kardynalności, który przeciąża backend metryk.
  Do danych per użytkownik używaj logów.
- **Śledzenie bez próbkowania.** Każdy span trafia do
  kolektora; koszt jest realny. Przy dużej skali stosuj próbkowanie (zajmuje się tym
  relay).
