---
sidebar_position: 4
id: "pl/titan/application/health"
slug: "/pl/docs/titan/application/health"
title: "Kondycja"
description: "Żywotność (liveness), gotowość (readiness) i agregacja oparta na wskaźnikach."
locale: "pl"
canonicalId: "titan/application/health"
canonicalSha256: "c5d16fd9d6df0f12"
---

# Kondycja {#health}

Aplikacja Titan raportuje trzy niezależne sygnały:

| Sygnał | Pytanie, na które odpowiada | Znaczenie awarii |
| ------------ | ----------------------------------------------------------- | ------------------------------------------ |
| **Liveness** | Czy proces działa i odpowiada? | Zrestartuj mnie |
| **Readiness** | Czy load balancer powinien teraz kierować do mnie ruch? | Wyłącz mnie z rotacji, pozostaw uruchomiony |
| **Healthy** | Czy każda zależność, na której polegam, aktualnie działa? | Zbadaj problem; usługa może działać w trybie zdegradowanym |

Jądro udostępnia zbiorcze zestawienie bezpośrednio: `app.health()`
zwraca obiekt `IHealthStatus` łączący kondycję wszystkich podłączonych modułów,
a `app.checkHealth(moduleName)` zwraca status pojedynczego modułu. Rozbudowaną
obsługę wskaźników oraz sondy HTTP zapewnia moduł
ekosystemowy [`titan-health`](../modules/health).

## Odczyt kondycji z wnętrza aplikacji {#reading-health-from-inside-the-app}

Moduł `titan-health` dostarcza serwis `HealthService` i podłącza wskaźniki
do aplikacji. Wstrzyknij go tam, gdzie potrzebujesz odczytać zbiorczą kondycję:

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

Dokładna struktura zwracanej wartości oraz nazwy tokenów znajdują się w
pakiecie `titan-health` — zajrzyj do jego kodu źródłowego, aby poznać kanoniczne API.

## Wskaźniki {#indicators}

*Wskaźnik* odpowiada na pytanie „czy ta zależność działa prawidłowo?”. Agregator
zbiera wskaźniki ze skonfigurowanych źródeł i łączy je zgodnie z zasadą
wygrywania najgorszego statusu:

| Zestawienie | Wynik |
| ------------------------------ | ------------- |
| Wszystkie `healthy` | `healthy` |
| Dowolny `degraded`, brak `unhealthy` | `degraded` |
| Dowolny `unhealthy` | `unhealthy` |

Status `degraded` sygnalizuje ostrzeżenie, a `unhealthy` oznacza niepowodzenie testu.
Sygnał gotowości (readiness) decyduje o tym, czy aplikacja może obsługiwać określone
obciążenie. Awaria operacyjna nie może zostać zamieniona w ostrzeżenie tylko dlatego,
że inne kontrole zakończyły się pomyślnie, a ostrzeżenie musi pozostać widoczne,
gdy gotowość zezwala na przyjmowanie ruchu.

## Dodawanie wskaźnika {#adding-an-indicator}

Interfejs wskaźnika oraz funkcja pomocnicza do jego dodawania znajdują się w
pakiecie `titan-health`. Zazwyczaj wygląda to tak:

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

Kolejnym krokiem jest dodanie go do aplikacji. Dostępne są dwie ścieżki i nie są one równoważne:

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

Tablica `indicators` tworzy instancje **bez żadnych argumentów**
(`new IndicatorClass()`), więc `StripeHealth` dodany w ten sposób
otrzymałby `stripe === undefined` i zawiódł dopiero przy pierwszym sprawdzeniu
zamiast na etapie konfiguracji. Używaj tego mechanizmu w przypadku wskaźników
niewymagających zależności; pozostałe pobierz z kontenera DI i przekaż gotową instancję.

## Liveness a readiness {#liveness-vs-readiness}

Jądro rozdziela te sygnały celowo. Dwa scenariusze pokazują,
dlaczego to rozróżnienie jest ważne:

- **Powolny start** — aplikacja działa (liveness ✓), ale nadal rozgrzewa
  pamięci podręczne i nawiązuje połączenia z zależnościami (readiness ✗).
  Orkiestrator powinien utrzymać proces przy życiu, ale nie kierować
  jeszcze do niego ruchu.
- **Przejściowa awaria zależności** — aplikacja działa (liveness ✓)
  i mogłaby zwracać odpowiedzi z pamięci podręcznej (readiness ✓), ale Stripe jest niedostępny
  (healthy ✗). Orkiestrator powinien utrzymać przepływ ruchu, a system
  monitoringu powinien wyzwolić alert.

Jeśli połączysz te sygnały w jeden, orkiestrator zrestartuje Twoją
aplikację (co zamieni dobrą sytuację w złą) przy każdym chwilowym problemie z zależnością.

## Pochodzenie danych podczas prac deweloperskich {#data-origin-during-development}

Uruchomienie z drzewa roboczego oraz zainstalowane niezmienne wydanie dostarczają
różnych dowodów pochodzenia danych. Działający proces ani pomyślny wynik sondy kondycji
nie dowodzą, że dane pochodzą ze zweryfikowanego artefaktu. Raportuj pochodzenie
niezależnie od dostępności bazy danych, warstwy transportu oraz workerów.

Zdefiniuj jawnie politykę gotowości (readiness) aplikacji. Obciążenie wymagające
zweryfikowanych producentów powinno domyślnie odrzucać brak dowodu pochodzenia.
Lokalny stos deweloperski może jawnie zezwalać na gotowość operacyjną, zachowując
przy tym ostrzeżenie o pochodzeniu. Taki wybór nie może zmieniać utrwalonej proweniencji,
nadawać nowych etykiet starym rekordom ani dopuszczać niezweryfikowanych obserwacji
do konsumentów wymagających zweryfikowanych danych. Nie wnioskuj takiego wyjątku
wyłącznie na podstawie nazwy projektu lub brakującej zmiennej środowiskowej.

Zachowaj poziom ważności każdego sprawdzenia we wszystkich adapterach: ostrzeżenie
pozostaje ostrzeżeniem w kondycji procesu, w CLI oraz w Console, a każda rzeczywista
awaria zależności pozostaje błędem. Udokumentuj, z czego operator może korzystać teraz,
jakich dowodów brakuje oraz co sprawiłoby, że ostrzeżenie zniknie. Przetestuj obie
polityki za pomocą rzeczywistego mechanizmu ładowania konfiguracji oraz współdzielonego
adaptera kondycji procesu.

## Ścieżki sond {#probe-routes}

Gdy moduł `titan-health` jest załadowany wraz z obsługą sond HTTP,
udostępnia trasy mapowane na trzy sygnały (zazwyczaj `/healthz`,
`/readyz` oraz wariant szczegółowy w formacie JSON). Dokładne nazwy ścieżek
i kody statusu konfiguruje się dla każdego projektu osobno — sprawdź dokumentację pakietu `titan-health`.

Dla środowiska Kubernetes (przykład):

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

## Programowe zamykanie aplikacji przy stanie unhealthy {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

Metoda `app.health()` zwraca zbiorczy obiekt `IHealthStatus`
(`{ status, message?, modules?, details? }`); `app.checkHealth(name)`
zwraca status pojedynczego modułu. Zwróć uwagę, że `HealthCheck`
(`'health:check'`) to zdarzenie zarezerwowane, którego jądro nie emituje
samodzielnie — uruchamiaj sprawdzanie kondycji, wywołując `app.health()`
(np. z poziomu sondy readiness lub interwału), a nie poprzez subskrybowanie tego zdarzenia.
Ten wzorzec stosuje się rzadko — zazwyczaj lepiej pozwolić sondzie readiness
obsługiwać to w sposób przezroczysty — ale jest dostępny, gdy go potrzebujesz.

## Antywzorce {#anti-patterns}

- **Ciężkie operacje we wskaźnikach.** Wskaźniki są wywoływane często
  (co kilka sekund w przypadku sond readiness). Powinny być lekkimi
  operacjami typu ping, a nie pełnymi testami integracyjnymi.
- **Traktowanie każdej zależności jako krytycznej.** Większość zależności
  powinna prowadzić do stanu degraded, a nie awarii. Niedostępność pamięci
  podręcznej nie oznacza, że nie możesz obsługiwać żądań — oznacza jedynie,
  że obsługujesz je wolniej.
- **Ignorowanie sygnału liveness.** Proces, który uległ zakleszczeniu,
  ale nadal odpowiada na sondę liveness, nie zostanie zrestartowany.
  Sonda liveness powinna angażować wystarczającą część ścieżki przetwarzania
  żądań, aby wykryć zablokowaną pętlę zdarzeń.
