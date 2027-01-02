---
sidebar_position: 4
id: "pl/titan/application/health"
slug: "/pl/docs/titan/application/health"
title: "Stan zdrowia"
description: "Żywotność, gotowość i agregacja oparta na wskaźnikach."
locale: "pl"
canonicalId: "titan/application/health"
canonicalSha256: "9c70ad52ba92683a"
---

# Stan zdrowia {#health}

Aplikacja Titan raportuje trzy niezależne sygnały:

| Sygnał | Pytanie, na które odpowiada | Co oznacza niepowodzenie |
| --- | --- | --- |
| **Żywotność (Liveness)** | Czy proces działa i odpowiada na żądania? | Uruchom mnie ponownie |
| **Gotowość (Readiness)** | Czy load balancer powinien teraz kierować do mnie ruch? | Wyklucz mnie z rotacji, ale zostaw mnie uruchomionego |
| **Zdrowie (Healthy)** | Czy każda zależność, na której polegam, obecnie działa? | Zbadaj przyczynę; możliwa degradacja usługi |

Jądro udostępnia zbiorcze podsumowanie bezpośrednio: `app.health()` zwraca obiekt `IHealthStatus` łączący stan wszystkich zarejestrowanych modułów, a `app.checkHealth(moduleName)` zwraca status pojedynczego modułu. Rozbudowaną rejestrację wskaźników oraz sondy HTTP zapewnia moduł ekosystemowy [`titan-health`](../modules/health).

## Odczyt stanu zdrowia wewnątrz aplikacji {#reading-health-from-inside-the-app}

Pakiet `titan-health` dostarcza usługę `HealthService` i rejestruje wskaźniki w aplikacji. Wstrzyknij ją tam, gdzie potrzebujesz odczytać zbiorczy stan zdrowia:

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HEALTH_SERVICE_TOKEN, type HealthService }
  from '@omnitron-dev/titan-health';

@Service({ name: 'Admin' })
class AdminService {
  constructor(@Inject(HEALTH_SERVICE_TOKEN) private readonly health: HealthService) {}

  @Public()
  async status() {
    return this.health.check();
  }
}
```

Dokładna struktura zwracanej wartości oraz nazwy tokenów znajdują się w pakiecie `titan-health` — kanoniczne API sprawdzisz w jego kodzie źródłowym.

## Wskaźniki {#indicators}

*Wskaźnik* (indicator) odpowiada na pytanie: „czy ta zależność działa prawidłowo?”. Agregator zbiera wskaźniki z zarejestrowanych źródeł i łączy je według zasady „najgorszy status wygrywa”:

| Kombinacja | Wynik |
| --- | --- |
| Wszystkie `healthy` | `healthy` |
| Co najmniej jeden `degraded`, brak `unhealthy` | `degraded` |
| Co najmniej jeden `unhealthy` | `unhealthy` |

Status `degraded` sygnalizuje ostrzeżenie, a `unhealthy` — niepowodzenie kontroli. Gotowość decyduje o tym, czy aplikacja może obsługiwać konkretne obciążenie. Awaria operacyjna nie może zostać zdegradowana do ostrzeżenia tylko dlatego, że pozostałe kontrole zakończyły się pomyślnie, a ostrzeżenie musi pozostać widoczne, gdy gotowość zezwala na przyjmowanie ruchu.

## Dodawanie wskaźnika {#adding-an-indicator}

Interfejs wskaźnika oraz funkcja pomocnicza do rejestracji znajdują się w pakiecie `titan-health`. Zwykle wygląda to tak:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator } from '@omnitron-dev/titan-health';

@Injectable()
export class StripeHealth implements IHealthIndicator {
  // Required. `registerIndicator` throws BadRequest without it —
  // it is also the key the indicator is reported under.
  readonly name = 'stripe';

  constructor(private readonly stripe: Stripe) {}

  async check() {
    try {
      await this.stripe.balance.retrieve();
      return { status: 'healthy' as const };
    } catch (e) {
      return {
        status:  'degraded' as const,
        details: { error: String(e) },
      };
    }
  }
}
```

Następnie dodaj wskaźnik do rejestru. Dostępne są dwie ścieżki i nie są one równoważne:

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

Tablica `indicators` tworzy instancje **bez żadnych argumentów** (`new IndicatorClass()`), więc `StripeHealth` zarejestrowany w ten sposób otrzymałby `stripe === undefined` i zakończyłby się błędem dopiero przy pierwszej kontroli, a nie podczas rejestracji. Używaj jej dla wskaźników, które niczego nie potrzebują; pozostałe rozwiązuj z kontenera DI i przekazuj gotową instancję.

## Żywotność a gotowość {#liveness-vs-readiness}

Jądro rozdziela te sygnały celowo. Dwa scenariusze pokazują, dlaczego to rozróżnienie ma znaczenie:

- **Powolny start** — aplikacja żyje (żywotność ✓), ale nadal rozgrzewa pamięć podręczną i nawiązuje połączenia z zależnościami (gotowość ✗). Orkiestrator powinien utrzymać proces uruchomiony, ale nie kierować do niego jeszcze ruchu.
- **Przejściowa awaria zależności** — aplikacja żyje (żywotność ✓) i może obsługiwać odpowiedzi z pamięci podręcznej (gotowość ✓), ale usługa Stripe nie działa (zdrowie ✗). Orkiestrator powinien utrzymać przepływ ruchu, a system monitorowania powinien wygenerować alert.

Jeśli połączysz te sygnały w jeden, orkiestrator zrestartuje aplikację (dobra sytuacja → zła sytuacja) przy chwilowym problemie z zależnością.

## Pochodzenie danych podczas pracy rozwojowej {#data-origin-during-development}

Uruchomienie z drzewa roboczego oraz zainstalowane, niezmienne wydanie dostarczają różnych dowodów pochodzenia. Działający proces lub pomyślna sonda zdrowia nie dowodzą, że dane pochodzą ze zweryfikowanego artefaktu. Raportuj pochodzenie oddzielnie od dostępności bazy danych, warstwy transportowej i workerów.

Zadbaj o to, aby polityka gotowości aplikacji była jawna. Obciążenie wymagające zweryfikowanych producentów powinno domyślnie odrzucać brak dowodu pochodzenia. Lokalny stos deweloperski może jawnie zezwolić na gotowość operacyjną przy zachowaniu ostrzeżenia o pochodzeniu. Taki wybór nie może modyfikować utrwalonego pochodzenia, zmieniać etykiet starszych rekordów ani dopuszczać niezweryfikowanych obserwacji do konsumentów wymagających zweryfikowanych danych. Nie wywodź tego wyjątku wyłącznie z nazwy projektu ani z braku zmiennej środowiskowej.

Zachowuj poziom istotności kontroli w każdym adapterze: ostrzeżenie pozostaje ostrzeżeniem w stanie zdrowia procesu, w CLI oraz w Console, a każda rzeczywista awaria zależności pozostaje awarią. Udokumentuj, z czego operator może korzystać teraz, jakich dowodów brakuje oraz co sprawi, że ostrzeżenie zniknie. Przetestuj obie polityki za pomocą rzeczywistego loadera konfiguracji oraz współdzielonego adaptera stanu zdrowia procesu.

## Trasy sond {#probe-routes}

Pakiet `@omnitron-dev/titan-health` **nie** montuje samodzielnie tras HTTP `/healthz` ani `/readyz` — udostępnia usługę Netron RPC `Health@1.0.0` (`live()`, `ready()`, `check()` itp.). Transport HTTP w Netron oddzielnie udostępnia wbudowany punkt końcowy `GET /health`. Aby wystawić sondy HTTP dla Kubernetes pod ścieżkami `/healthz` i `/readyz`, zamontuj należące do hosta trasy HTTP delegujące wywołania do `HealthService` (`healthService.live()` oraz `healthService.ready()`) i mapujące wynikowy status na kody HTTP `200` / `503`.

Przykład dla Kubernetes (gdy host udostępnia już te trasy):

```yaml
livenessProbe:
  httpGet: { path: /healthz, port: 3000 }
  initialDelaySeconds: 5
  periodSeconds: 10

readinessProbe:
  httpGet: { path: /readyz, port: 3000 }
  initialDelaySeconds: 0
  periodSeconds: 3
```

## Programowe zamykanie przy stanie unhealthy {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

Metoda `app.health()` zwraca zbiorczy obiekt `IHealthStatus` (`{ status, message?, modules?, details? }`), a `app.checkHealth(name)` zwraca status pojedynczego modułu. Zwróć uwagę, że `HealthCheck` (`'health:check'`) jest zdarzeniem zarezerwowanym, którego jądro nie emituje samodzielnie — wyzwalaj kontrole stanu zdrowia, wywołując `app.health()` (np. z poziomu sondy gotowości lub cyklicznie w interwale), a nie subskrybując to zdarzenie. Ten wzorzec stosuje się rzadko — zwykle lepiej, aby sonda gotowości obsługiwała to w sposób przezroczysty — jest on jednak dostępny, gdy go potrzebujesz.

## Antywzorce {#anti-patterns}

- **Ciężkie operacje we wskaźnikach.** Wskaźniki są wywoływane często (co kilka sekund w przypadku sond gotowości). Powinny to być lekkie sprawdzenia typu ping, a nie pełne testy integracyjne.
- **Traktowanie każdej zależności jako krytycznej.** Większość zależności powinna powodować degradację, a nie awarię. Niedostępność pamięci podręcznej nie oznacza, że aplikacja nie może obsługiwać żądań — oznacza jedynie, że obsługuje je wolniej.
- **Ignorowanie żywotności.** Proces, który uległ zakleszczeniu, ale nadal odpowiada na sondę żywotności, nie zostanie zrestartowany. Kontrola żywotności powinna obejmować wystarczającą część ścieżki obsługi żądania, aby wykryć zablokowaną pętlę zdarzeń.
