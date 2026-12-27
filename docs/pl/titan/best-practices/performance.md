---
sidebar_position: 4
id: "pl/titan/best-practices/performance"
slug: "/pl/docs/titan/best-practices/performance"
title: "Wydajność"
description: "Gdzie aplikacje Titan zyskują lub tracą na opóźnieniach i przepustowości."
locale: "pl"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "9e8bf9f14f02c829"
---

# Wydajność {#performance}

Narzut samego frameworka Titan jest niewielki. Większość problemów z wydajnością leży w Twoim kodzie lub w jego zależnościach. Ta strona opisuje, co wnosi framework — a co zależy od Ciebie.

## Na co framework poświęca czas {#where-the-framework-spends-time}

Na każde wywołanie Netron framework dodaje:

| Krok                          | Typowy koszt      |
| ----------------------------- | ----------------- |
| Odbiór z transportu + dekodowanie | 5–15 µs       |
| Wyszukanie deskryptora serwisu | <1 µs            |
| Walidacja (typowy schemat)    | 1–5 µs            |
| Przekazanie do metody         | <1 µs             |
| Kodowanie wyniku + wysyłka transportem | 5–15 µs  |

Łączny narzut frameworka na jedno wywołanie: około 15–40 µs.

W przypadku metody wykonującej pojedyncze zapytanie do bazy danych wąskim gardłem jest baza danych — narzut frameworka jest niezauważalny. W przypadku metody, która nic nie robi (np. health check), narzut frameworka dominuje. Nie optymalizuj niewłaściwej warstwy.

## Co zależy od Ciebie {#whats-on-you}

### Zapytania do bazy danych {#database-queries}

Najczęstszy problem wydajnościowy. Typowe wzorce:

- **N+1.** Pobieranie listy, a następnie wykonywanie osobnego zapytania dla każdego elementu. Używaj złączeń lub ładowania wsadowego.
- **Brakujące indeksy.** Wolne zapytania na dużych tabelach. Profiluj zapytania i dodawaj indeksy dla gorących ścieżek.
- **Nadmierne pobieranie danych.** SELECT * na szerokiej tabeli, gdy potrzebujesz tylko trzech kolumn. Jawnie wybieraj potrzebne kolumny.

Tutaj framework nie wyręczy Cię w optymalizacji. `titan-database` udostępnia Kysely — pisz wydajne zapytania.

### Narzut walidacji {#validation-overhead}

Prekompilowane walidatory są szybkie (1–5 µs), ale nie są darmowe. Na bardzo gorących ścieżkach:

- Utrzymuj małe schematy.
- Unikaj kosztownych walidacji niestandardowych (`z.string().refine(asyncCheck)`).
- W przypadku zaufanych wywołań wewnętrznych pomiń `@Validate` (TypeScript już wymusza typowanie).

### Logowanie {#logging}

Każda linia logu kosztuje:

- ~1 µs na formatowanie (z użyciem pino).
- ~5–10 µs na zapis do transportu.
- Więcej, jeśli uruchamiany jest procesor logów.

W ciasnej pętli 1000 linii logów na sekundę jest w porządku; 1 milion już nie. Przenieś logowanie w pętlach na poziom `trace` (wyłączony na produkcji) albo zastosuj próbkowanie.

### Cache {#cache}

Największy zysk wydajnościowy dla serwisów z przewagą odczytów. `titan-cache` z warstwą LRU:

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` przyjmuje `ttl` w **sekundach** (nie milisekundach) oraz `keyGenerator` dla klucza cache. Współczynnik trafień (cache hit rate) na poziomie 95% zmniejsza obciążenie bazy danych 20-krotnie. Warto ponieść ten drobny narzut.

## Pomiary {#measuring}

Nie zoptymalizujesz tego, czego nie mierzysz.

### Opóźnienie per metoda {#per-method-latency}

`titan-metrics` domyślnie emituje histogram `rpc_request_duration_seconds` dla każdej metody (oznaczony etykietą `method`). Zwracaj uwagę na percentyle p99 / p99.9 — średnie ukrywają zachowanie w ogonie rozkładu.

### Profilowanie pojedynczych wywołań {#per-call-profiling}

W przypadku konkretnej wolnej metody owiń podoperacje w spany podrzędne, aby kontekst śledzenia propagował się do każdej z nich:

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` zwraca podrzędny `TraceContext`; `withTrace` ustawia go dla opakowanego zadania. Warstwa śledzenia (tracing) w Titan zajmuje się wyłącznie propagacją — pomiar czasu spanów i ich eksport pochodzą z nałożonej na nią warstwy telemetrii (modułu relay lub sinka OTel), co pozwala zobaczyć, na co schodzi czas.

### Profilowanie na poziomie procesu {#process-level-profiling}

Node.js ma wbudowane profilowanie CPU:

```bash
node --prof src/main.js
```

Używaj go do znajdowania gorących funkcji w całej aplikacji. Połącz z `--prof-process`, aby uzyskać czytelny dla człowieka wynik.

Do bezpiecznego profilowania na produkcji użyj `clinic.js` lub `0x`.

## Skalowanie pionowe a poziome {#scaling-vertically-vs-horizontally}

Pojedyncza aplikacja Titan bez problemu obsługuje kilka tysięcy wywołań na sekundę na skromnej maszynie. Gdy potrzebujesz więcej:

- **Pionowo.** Większa maszyna, więcej workerów przez `titan-pm`.
- **Poziomo.** Więcej instancji za load balancerem.

Oba podejścia są dobre. Framework jest domyślnie bezstanowy (singletony przechowują infrastrukturę, a nie stan żądania); skalowanie poziome to prosta ścieżka.

## Antywzorce {#anti-patterns}

- **Przedwczesna optymalizacja.** Nie optymalizuj tego, czego nie zmierzyłeś.
- **Cachowanie wszystkiego.** Dodaje złożoności i prowadzi do błędów z unieważnianiem cache. Cachuj wyłącznie gorące ścieżki.
- **Tworzenie wątków bezpośrednio w Node.** Do zadań faktycznie obciążających CPU używaj wątków roboczych przez `titan-pm`. Nie używaj surowego `Worker` w kodzie serwisu.
- **Jeden gigantyczny stan w singletonie.** Cache o rozmiarze 1 GB w singletonie to 1 GB na stercie. Używaj zewnętrznego cache (warstwa Redis) lub ograniczonego rozmiarem LRU.

## Zobacz też {#read-also}

- [titan-cache](../modules/cache) — strategie cachowania.
- [titan-pm](../modules/pm) — pule workerów do zadań obciążających CPU.
- [Odporność / Limity czasu (Timeout)](../resilience/timeout.md) — ograniczanie czasowe wywołań zewnętrznych.

[Dobre praktyki](/pl/docs/titan/best-practices) gromadzą przewodniki dotyczące struktury serwisów, błędów, obserwowalności i wydajności.
