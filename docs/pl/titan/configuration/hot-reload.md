---
sidebar_position: 4
id: "pl/titan/configuration/hot-reload"
slug: "/pl/docs/titan/configuration/hot-reload"
title: "Przeładowanie konfiguracji na gorąco"
description: "Zmiana konfiguracji bez restartu — kiedy warto, jak to działa i na co uważać."
locale: "pl"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "0144213644872a7e"
---

# Przeładowanie konfiguracji na gorąco {#configuration-hot-reload}

Usługa `ConfigWatcherService` obserwuje źródła plikowe pod kątem zmian.
Po wykryciu zmiany wywołuje `ConfigService.reload()`, co powoduje ponowne
wczytanie **wszystkich** źródeł, opcjonalną ponowną walidację względem
schematu oraz powiadomienie subskrybentów zarejestrowanych przez
`ConfigService.onChange()`.

Model ten jest celowo prosty i warto poznać jego działanie, zanim
zaczniesz na nim budować:

- Subskrypcja odbywa się przez wywołanie zwrotne `onChange(listener)` —
  na szynie zdarzeń aplikacji **nie ma** zdarzenia `config:changed`.
- Mechanizm obserwujący korzysta z `fs.watch` z Node.js; **nie ma**
  opcji odpytywania (polling) ani wygładzania (debounce).
- Zmiana pliku przeładowuje i ponownie waliduje **całą** konfigurację
  oraz emituje **jedno** zdarzenie — nie ma porównywania różnic
  (diffing) na poziomie poszczególnych kluczy.

W dalszej części tej strony omawiamy szczegółowo każdy z tych aspektów,
wraz z odniesieniami do kodu źródłowego w
[`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.43/packages/titan/src/modules/config).

## Kiedy przeładowanie na gorąco jest właściwym narzędziem {#when-hot-reload-is-the-right-tool}

Pozwala zaoszczędzić cykl restartu. Przydaje się do:

- **Flagi funkcji (feature flags).** Przełączanie funkcji bez ponownego
  wdrożenia.
- **Progi ograniczania przepustowości (rate limit).** Zaostrzanie lub
  luzowanie limitów w trakcie incydentu.
- **Poziomy logowania.** Przełączenie na `debug` w celu zbadania
  problemu na działającym środowisku.
- **Czasy TTL pamięci podręcznej.** Dostosowanie bez unieważniania
  cache.

Jest to **niewłaściwe** narzędzie do:

- **Parametrów połączenia z bazą danych (connection strings).**
  Działającej puli połączeń nie da się podmienić bez przerwania
  trwających zapytań.
- **Tożsamości usług.** Zmiana nazwy `users@1.0.0` w trakcie działania
  psuje połączenia wszystkich klientów.
- **Zmian schematu.** Framework oczekuje, że schemat pozostanie
  niezmienny od uruchomienia do zamknięcia aplikacji.

W przypadkach z kategorii „niewłaściwe narzędzie” należy zrestartować
proces.

## Włączanie {#enabling}

Obserwowanie plików jest funkcją **wymagającą jawnego włączenia
(opt-in)**. Włącz je za pomocą `watchForChanges`:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

Pomiń tę opcję (lub ustaw ją na `false`), aby wyłączyć obserwowanie. W
metodzie `onInit` usługa `ConfigService` podłącza mechanizm obserwujący
tylko wtedy, gdy wartość `watchForChanges` jest prawdziwa (truthy) i
dostępna jest usługa obserwująca; to procedura obsługi zmian w
mechanizmie obserwującym wywołuje `reload()` (podłączenie znajduje się w
`ConfigService.initialize`, a obsługa w
`ConfigService.handleConfigChange`). Obserwowane są wyłącznie źródła
typu `file` — `ConfigWatcherService` filtruje listę źródeł pod kątem
`type === 'file'` i ignoruje pozostałe (`ConfigWatcherService.watch`).

## Subskrybowanie zmian {#subscribing-to-changes}

Zarejestruj nasłuchiwacz za pomocą `ConfigService.onChange()`. Dodaje on
nasłuchiwacz do wewnętrznego zbioru `Set` i zwraca funkcję anulującą
subskrypcję, która go usuwa (`ConfigService.onChange`) — wywołaj ją w
`onDestroy`, aby uniknąć wycieków pamięci. Na szynie zdarzeń aplikacji
**nie ma** zdarzenia `config:changed`; wywołanie zwrotne jest jedyną
ścieżką subskrypcji.

```typescript
@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  constructor(private readonly config: ConfigService) {}

  async onInit() {
    this.applyTtl(this.config.get<number>('cache.ttlMs'));

    this.unsubscribe = this.config.onChange((event) => {
      // A file reload emits a single whole-config event
      // (event.path === ''); re-read the key you care about.
      this.applyTtl(this.config.get<number>('cache.ttlMs'));
    });
  }

  async onDestroy() {
    this.unsubscribe?.();
  }

  private applyTtl(ms: number) {
    this.cache.setDefaultTtl(ms);
  }
}
```

Nasłuchiwacz otrzymuje obiekt typu `IConfigChangeEvent`:

```typescript
interface IConfigChangeEvent {
  path:      string;   // dotted path; '' for a whole-config reload
  oldValue:  any;
  newValue:  any;
  source:    string;   // e.g. 'reload' or 'runtime'
  timestamp: Date;     // a Date, not epoch ms
}
```

## Co jest emitowane {#what-gets-emitted}

Zmiana pliku uruchamia pełne wywołanie `reload()`, które emituje
**jedno** zdarzenie z polami `path: ''`, `source: 'reload'` oraz
`oldValue` / `newValue` zawierającymi cały poprzedni / nowy obiekt
konfiguracji — mechanizm **nie** wylicza różnic i nie emituje zdarzeń
dla poszczególnych kluczy końcowych (w `ConfigService.reload`). Drugą
ścieżką emisji jest programowe wywołanie `config.set(path, value)`:
emituje ono celowane zdarzenie dla podanej ścieżki `path` ze źródłem
`source: 'runtime'`, zawierające starą i nową wartość pod tą ścieżką
(`ConfigService.set`).

Wewnątrz procedury obsługi `onChange` rozgałęziaj logikę na podstawie
`event.source` (lub `event.path === ''`) i ponownie odczytuj
interesujące Cię klucze z `ConfigService`, zamiast polegać na ładunku
zdarzenia dla pojedynczego klucza przy przeładowaniu pliku.

## Walidacja przy przeładowaniu {#validation-on-reload}

Metoda `reload()` przeprowadza ponowną walidację tylko wtedy, gdy
ustawiono `validateOnStartup` i zdefiniowano schemat
(`validateOnStartup` w `ConfigService`). W takim przypadku przeładowanie,
które nie przejdzie walidacji, zostaje **odrzucone** — `reload()`
przywraca poprzednią konfigurację i rzuca wyjątek, dzięki czemu
działająca aplikacja zachowuje ostatnie poprawne wartości (gałąź
walidacji w `ConfigService.reload`). Przeładowanie jest wyzwalane z
procedury obsługi zmian mechanizmu obserwującego
(`handleConfigChange`), która oczekuje na `reload()` (`await`) wewnątrz
bloku `try/catch` i loguje błąd zamiast propagować go dalej
(`ConfigService.handleConfigChange`).

Oznacza to, że literówka w pliku konfiguracyjnym nie powoduje awarii
działającej aplikacji. Zobaczysz błąd w logach, poprawisz plik, a
kolejna zmiana zostanie zastosowana.

> Uwaga: jeśli opcja `validateOnStartup` **nie** jest włączona,
> przeładowanie podmienia konfigurację na nową bezwarunkowo. Włącz
> `validateOnStartup`, jeśli chcesz, aby błędne przeładowania były
> odrzucane.

## Atomowość {#atomicity}

Metoda `reload()` ponownie wczytuje i scala *całą konfigurację*,
przeprowadza walidację, a następnie atomowo podmienia wynik. Nie
występuje żaden stan pośredni, w którym połowa kluczy jest
zaktualizowana, a druga połowa jeszcze nie. Po podmianie emitowane jest
pojedyncze zdarzenie `onChange` dla całej konfiguracji.

## Mechanizm obserwowania {#watch-mechanism}

Mechanizm obserwujący rozwiązuje ścieżkę każdego źródła plikowego i
otwiera na niej `fs.watch` z Node.js, deduplikując już obserwowane
ścieżki (`ConfigWatcherService.watch`). Reaguje na zdarzenia `fs.watch`,
których `eventType` ma wartość `'change'`, wywołując zwrotnie
`ConfigService` w celu przeładowania. Nie ma opcji interwału odpytywania
ani wygładzania (debounce) — zdarzenie zmiany uruchamia przeładowanie
bezpośrednio, więc szybka seria zapisów może wywołać kilka przeładowań.
Metoda `unwatch()` zamyka każdy obiekt `FSWatcher` i czyści zbiór
śledzonych ścieżek (`ConfigWatcherService.unwatch`); `ConfigService`
wywołuje ją zarówno w `onStop`, jak i w `onDestroy`. W systemach plików,
na których `fs.watch` działa zawodnie (niektóre montowania NFS), lepiej
zastosować wdrożenie z restartem przy zmianie lub źródło typu `remote`.

## Kwestie dotyczące wielu podów {#multi-pod-considerations}

Przeładowanie na gorąco zmienia konfigurację **tylko w tym podzie, w
którym zmodyfikowano plik**. W przypadku wdrożeń wielopodowych:

- Użyj narzędzia konfiguracyjnego, które rozsyła zmiany do wszystkich
  podów (np. K8s ConfigMap + restart podów albo zdalne źródło z
  odpytywaniem).
- Lub restartuj pody przy zmianie konfiguracji — tracąc korzyść z
  przeładowania na gorąco, ale zyskując spójność między podami.

Typ źródła `remote` (eksperymentalny) został stworzony z myślą o
propagacji do wszystkich podów; odpytuje on centralny serwer.

## Antywzorce {#anti-patterns}

- **Traktowanie wywołania zwrotnego `onChange` jako transakcyjnego.**
  Jeśli procedura obsługi zawiedzie w połowie wykonania, stan aplikacji
  stanie się niespójny. Twórz procedury idempotentne.
- **Restartowanie puli przy każdym zdarzeniu przeładowania.**
  Przeładowanie pliku emituje zdarzenie dla całej konfiguracji, nawet
  jeśli interesujący Cię klucz nie uległ zmianie. Przed podjęciem
  działania porównaj odczytaną wartość z bieżącą.
- **Mutowalne singletony odczytujące konfigurację w gorących ścieżkach
  (hot paths).** Odczytaj konfigurację raz w `onInit` i aktualizuj ją w
  `onChange`. Odczyt przy każdym wywołaniu stale obciąża wykonanie
  kosztem wyszukiwania.
- **Zapominanie o anulowaniu subskrypcji.** `onChange` zwraca funkcję
  zwalniającą (disposer); wywołaj ją w `onDestroy`.

→ Powrót do [Przeglądu konfiguracji](./overview.md).
