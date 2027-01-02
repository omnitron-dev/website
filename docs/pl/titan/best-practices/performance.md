---
sidebar_position: 4
id: "pl/titan/best-practices/performance"
slug: "/pl/docs/titan/best-practices/performance"
title: "Wydajność"
description: "Gdzie aplikacje Titan zyskują lub tracą na opóźnieniach i przepustowości."
locale: "pl"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "aa17cdc578ce6dee"
---

# Wydajność {#performance}

Narzut samego frameworka Titan jest niewielki. Większość problemów z wydajnością leży w Twoim kodzie lub w jego zależnościach. Ta strona opisuje, jaki narzut wprowadza framework — a co zależy od Ciebie.

## Na co framework poświęca czas {#where-the-framework-spends-time}

Przy każdym wywołaniu Netron framework dodaje:

| Etap                                       | Typowy koszt      |
| ------------------------------------------ | ----------------- |
| Odbiór z transportu + dekodowanie          | 5–15 µs           |
| Wyszukanie deskryptora usługi              | <1 µs             |
| Walidacja (typowy schemat)                 | 1–5 µs            |
| Wywołanie metody                           | <1 µs             |
| Kodowanie wyniku + wysyłka przez transport | 5–15 µs           |

Łączny narzut frameworka na wywołanie: około 15–40 µs.

W przypadku metody wykonującej pojedyncze zapytanie do bazy danych wąskim gardłem jest baza danych — narzut frameworka jest niezauważalny. W przypadku metody, która nic nie robi (np. health check), dominuje narzut frameworka. Nie optymalizuj niewłaściwej warstwy.

## Co zależy od Ciebie {#whats-on-you}

### Zapytania do bazy danych {#database-queries}

Najczęstszy problem wydajnościowy. Typowe przypadki:

- **N+1.** Pobieranie listy, a następnie osobnego zapytania dla każdego elementu. Używaj złączeń (JOIN) lub ładowania wsadowego.
- **Brakujące indeksy.** Wolne zapytania na dużych tabelach. Profiluj zapytania i dodawaj indeksy dla gorących ścieżek.
- **Nadmierne pobieranie danych (over-fetching).** Wykonywanie SELECT * na szerokiej tabeli, gdy potrzebujesz tylko trzech kolumn. Jawnie wskazuj zwracane kolumny.

Framework tu nie wyręczy programisty. `titan-database` udostępnia Kysely — pisz wydajne zapytania.

### Narzut walidacji {#validation-overhead}

Wstępnie skompilowane walidatory są szybkie (1–5 µs), ale nie darmowe. Na bardzo gorących ścieżkach:

- Utrzymuj małe schematy.
- Unikaj kosztownych reguł `refine` (`z.string().refine(asyncCheck)`).
- W przypadku zaufanych wywołań wewnętrznych pomijaj `@Validate` (TypeScript już wymusza typy).

### Logowanie {#logging}

Każda linia logu kosztuje:

- ~1 µs na formatowanie (z użyciem pino).
- ~5–10 µs na zapis do transportu.
- Więcej, jeśli uruchamiany jest procesor logów.

W ciasnej pętli 1000 linii logów na sekundę to nie problem; milion już tak. Przenieś logowanie w pętlach na poziom `trace` (wyłączony na produkcji) albo zastosuj próbkowanie.

### Cache {#cache}

Najlepszy pojedynczy zysk wydajnościowy dla usług z przewagą odczytów. `titan-cache` z warstwą LRU:

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` przyjmuje `ttl` w **sekundach** (nie milisekundach) oraz `keyGenerator` do budowania klucza cache. Współczynnik trafień na poziomie 95% zmniejsza obciążenie bazy danych 20-krotnie. Gra warta świeczki.

## Pomiary {#measuring}

Nie zoptymalizujesz tego, czego nie mierzysz.

### Opóźnienie poszczególnych metod {#per-method-latency}

Gdy metoda usługi jest oznaczona dekoratorem `@TrackMetrics` z pakietu `@omnitron-dev/titan-metrics`, `titan-metrics` emituje histogram `rpc_request_duration_seconds` (z etykietą `method`) wraz z licznikiem `rpc_requests_total`. Obserwuj percentyle p99 / p99.9 — średnie ukrywają zachowanie ogona rozkładu.

### Profilowanie pojedynczych wywołań {#per-call-profiling}

W przypadku konkretnej wolnej metody opakuj operacje podrzędne w spany potomne, aby kontekst śledzenia propagował się do każdej z nich:

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` zwraca potomny `TraceContext`; `withTrace` ustawia go na czas wykonywania opakowanego kodu. Warstwa śledzenia w Titan odpowiada wyłącznie za propagację — pomiar czasu trwania spanów i ich eksport zapewnia nałożona na wierzch warstwa telemetrii (moduł relay lub sink OTel), która pokazuje, na co faktycznie schodzi czas.

### Profilowanie na poziomie procesu {#process-level-profiling}

Node.js ma wbudowane profilowanie CPU:

```bash
node --prof src/main.js
```

Używaj go do znajdowania gorących funkcji w całej aplikacji. Połącz z flagą `--prof-process`, aby uzyskać czytelny dla człowieka wynik.

Do bezpiecznego profilowania na produkcji użyj `clinic.js` lub `0x`.

## Skalowanie pionowe a poziome {#scaling-vertically-vs-horizontally}

Pojedyncza aplikacja Titan bez problemu obsługuje kilka tysięcy wywołań na sekundę na skromnej maszynie. Gdy potrzebujesz więcej:

- **Pionowo.** Mocniejsza maszyna, więcej workerów przez `titan-pm`.
- **Poziomo.** Więcej instancji za load balancerem.

Oba podejścia sprawdzają się dobrze. Framework jest domyślnie bezstanowy (singletony przechowują infrastrukturę, a nie stan żądania); skalowanie poziome jest najprostszą ścieżką.

## Antywzorce {#anti-patterns}

- **Przedwczesna optymalizacja.** Nie dostrajaj tego, czego wcześniej nie zmierzyłeś.
- **Cache'owanie wszystkiego.** Zwiększa złożoność i generuje błędy związane z unieważnianiem cache. Cache'uj wyłącznie gorące ścieżki.
- **Wielowątkowość wewnątrz Node.** Do zadań faktycznie obciążających CPU używaj wątków roboczych przez `titan-pm`. Nie używaj bezpośrednio `Worker` w kodzie usług.
- **Jeden gigantyczny stan w singletonie.** Cache o rozmiarze 1 GB w singletonie to 1 GB na stercie. Użyj zewnętrznego cache (warstwa Redis) lub ograniczonego LRU.

## Zobacz też {#read-also}

- [titan-cache](../modules/cache) — strategie cache'owania.
- [titan-pm](../modules/pm) — pule workerów do zadań obciążających CPU.
- [Odporność / Limity czasu (Timeout)](../resilience/timeout.md) — ograniczanie czasu wywołań zewnętrznych.

Sekcja [Dobre praktyki](/pl/docs/titan/best-practices) grupuje poradniki dotyczące struktury usług, obsługi błędów, obserwowalności i wydajności.
