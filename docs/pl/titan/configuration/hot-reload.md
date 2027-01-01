---
sidebar_position: 4
id: "pl/titan/configuration/hot-reload"
slug: "/pl/docs/titan/configuration/hot-reload"
title: "Hot reload konfiguracji"
description: "Zmiana konfiguracji bez restartu — kiedy warto, jak to działa i na co uważać."
locale: "pl"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "4860c704aec8f7c2"
---

# Hot reload konfiguracji {#configuration-hot-reload}

`ConfigWatcherService` monitoruje źródła plikowe pod kątem zmian. Po wykryciu zmiany wywołuje `ConfigService.reload()`, które ponownie wczytuje **wszystkie** źródła, opcjonalnie przeprowadza ponowną walidację względem schematu i powiadamia subskrybentów zarejestrowanych przez `ConfigService.onChange()`.

Ten model jest celowo prosty i warto poznać jego działanie, zanim zaczniesz na nim budować:

- Subskrypcja odbywa się poprzez callback `onChange(listener)` — przeładowania w `ConfigService` powiadamiają `onChange()` i **nie** emitują zdarzenia `ApplicationEvent.ConfigChanged` na magistrali aplikacji (`ApplicationEvent.ConfigChanged` jest emitowane wyłącznie przez `app.configure()` / `app.setConfig()`).
- Obserwator korzysta z `fs.watch` z Node.js; nie ma **żadnych** opcji odpytywania (polling) ani opóźnienia zbiorczego (debounce).
- Zmiana pliku przeładowuje i ponownie waliduje **całą** konfigurację oraz emituje **jedno** zdarzenie — nie ma wyliczania różnic na poziomie pojedynczych kluczy.

W dalszej części tej strony omawiamy szczegółowo każdy z tych aspektów, wraz z odniesieniami do kodu źródłowego w [`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.46/packages/titan/src/modules/config).

## Kiedy hot reload jest właściwym narzędziem {#when-hot-reload-is-the-right-tool}

Pozwala zaoszczędzić cykl restartu. Przydaje się do:

- **Flag funkcji (feature flags).** Przełączanie funkcji bez ponownego wdrażania.
- **Progów limitowania zapytań.** Zaostrzanie lub poluzowywanie podczas incydentu.
- **Poziomów logowania.** Przełączenie na `debug`, aby zdiagnozować problem na żywo.
- **Czasów TTL pamięci podręcznej (cache).** Dostrajanie bez unieważniania zawartości.

Jest to **niewłaściwe** narzędzie w przypadku:

- **Ciągów połączeniowych do bazy danych.** Działającej puli połączeń nie da się podmienić bez zerwania trwających wywołań.
- **Tożsamości usług.** Zmiana nazwy `users@1.0.0` w trakcie działania zepsuje połączenie każdemu podpiętemu klientowi.
- **Zmian schematu.** Framework oczekuje, że schemat pozostanie niezmienny od uruchomienia do zamknięcia procesu.

W tych „niewłaściwych” przypadkach należy zrestartować proces.

## Włączanie {#enabling}

Monitorowanie plików jest **opcjonalne (opt-in)**. Włącz je za pomocą `watchForChanges`:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

Pomiń tę opcję (lub ustaw ją na `false`), aby wyłączyć monitorowanie. W `onInit` serwis `ConfigService` podłącza obserwatora tylko wtedy, gdy `watchForChanges` ma wartość prawdziwą i dostępny jest serwis obserwujący; to właśnie procedura obsługi zmian obserwatora wywołuje `reload()` (podłączenie obserwatora w `ConfigService.onInit` oraz `ConfigService.handleConfigChange`). Monitorowane są wyłącznie źródła typu `file` — `ConfigWatcherService` filtruje listę źródeł pod kątem `type === 'file'` i ignoruje pozostałe (`ConfigWatcherService.watch`).

## Subskrybowanie zmian {#subscribing-to-changes}

Zarejestruj nasłuchiwacz za pomocą `ConfigService.onChange()`. Dodaje on nasłuchiwacz do wewnętrznego obiektu `Set` i zwraca funkcję anulującą subskrypcję, która go usuwa (`ConfigService.onChange`) — wywołaj ją w `onDestroy`, aby uniknąć wycieków pamięci. `ConfigService` nie emituje `ApplicationEvent.ConfigChanged`, więc `onChange()` stanowi ścieżkę subskrypcji dla przeładowań plików oraz aktualizacji przez `config.set()`.

```typescript
import { Inject } from '@omnitron-dev/titan';
import { CONFIG_SERVICE_TOKEN, type ConfigService } from '@omnitron-dev/titan/module/config';

@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  // ConfigModule registers ConfigService under CONFIG_SERVICE_TOKEN (not by class token)
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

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

Nasłuchiwacz otrzymuje obiekt `IConfigChangeEvent`:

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

Zmiana pliku wyzwala pełne wywołanie `reload()`, które emituje **jedno** zdarzenie z `path: ''`, `source: 'reload'` oraz polami `oldValue` / `newValue` zawierającymi cały poprzedni / nowy obiekt konfiguracji — **nie** wylicza ono różnic i nie emituje zdarzeń dla pojedynczych kluczy końcowych (w `ConfigService.reload`). Drugą ścieżką emisji jest programowe wywołanie `config.set(path, value)`: generuje ono ukierunkowane zdarzenie dla tej konkretnej ścieżki `path` z `source: 'runtime'`, przenoszące starą i nową wartość pod tą ścieżką (`ConfigService.set`).

Wewnątrz procedury obsługi `onChange` należy zatem rozgałęzić logikę na podstawie `event.source` (lub `event.path === ''`) i ponownie odczytać konkretne, interesujące Cię klucze z `ConfigService`, zamiast polegać na danych dla pojedynczych kluczy z przeładowania pliku.

## Walidacja podczas przeładowania {#validation-on-reload}

`reload()` wykonuje ponowną walidację tylko wtedy, gdy ustawiono `validateOnStartup` oraz dostarczono schemat (`validateOnStartup` w `ConfigService`). W takim przypadku przeładowanie, które nie przejdzie walidacji, zostaje **odrzucone** — `reload()` przywraca poprzednią konfigurację i rzuca wyjątek, dzięki czemu działająca aplikacja zachowuje swoje ostatnie znane poprawne wartości (gałąź walidacji w `ConfigService.reload`). Przeładowanie jest wyzwalane z procedury obsługi zmian obserwatora (`handleConfigChange`), która oczekuje na `reload()` za pomocą `await` wewnątrz bloku `try/catch` i loguje niepowodzenie zamiast propagować błąd dalej (`ConfigService.handleConfigChange`).

Oznacza to, że literówka w pliku konfiguracyjnym nie powoduje awarii działającej aplikacji. Zobaczysz błąd w logach, poprawisz plik, a kolejna zmiana zostanie poprawnie zastosowana.

> Uwaga: jeśli opcja `validateOnStartup` **nie** jest włączona, przeładowanie podmienia nową konfigurację bezwarunkowo. Włącz `validateOnStartup`, jeśli chcesz, aby błędne przeładowania były odrzucane.

## Atomowość {#atomicity}

`reload()` ponownie wczytuje i scala *całą konfigurację*, przeprowadza walidację, a następnie atomowo podmienia wynik. Nie istnieje stan pośredni, w którym połowa kluczy jest zaktualizowana, a druga połowa nie. Po podmianie emitowane jest pojedyncze zdarzenie `onChange` dla całej konfiguracji.

## Mechanizm obserwacji {#watch-mechanism}

Obserwator rozwiązuje ścieżkę każdego źródła plikowego i uruchamia na niej `fs.watch` z Node.js, eliminując duplikaty już obserwowanych ścieżek (`ConfigWatcherService.watch`). Reaguje na zdarzenia `fs.watch`, których `eventType` ma wartość `'change'`, wywołując zwrotnie `ConfigService` w celu przeładowania. Nie ma opcji interwału odpytywania ani opóźnienia zbiorczego (debounce) — zdarzenie zmiany bezpośrednio wyzwala przeładowanie, więc szybka seria zapisów może wywołać kilka przeładowań. `unwatch()` zamyka każdy `FSWatcher` i czyści zbiór śledzonych obiektów (`ConfigWatcherService.unwatch`); `ConfigService` wywołuje tę metodę zarówno w `onStop`, jak i w `onDestroy`. W systemach plików, gdzie `fs.watch` działa zawodnie (niektóre montowania NFS), lepiej zastosować wdrożenie oparte na restarcie przy zmianie lub źródło typu `remote`.

## Kwestie wielopodowe (multi-pod) {#multi-pod-considerations}

Hot reload zmienia konfigurację **wyłącznie na tym podzie, na którym zmodyfikowano plik**. W przypadku wdrożeń wielopodowych:

- Użyj narzędzia konfiguracyjnego, które rozsyła zmiany do wszystkich podów (np. K8s ConfigMap + restart podów), lub połącz źródło `remote` z jawnym wywołaniem `config.reload()` uruchamianym harmonogramem albo webhookiem.
- Ewentualnie restartuj pody przy zmianie konfiguracji — tracąc korzyść z hot reloadu, ale zyskując spójność między podami.

Zwróć uwagę, że źródło typu `remote` pobiera dane raz na wywołanie `load()` / `reload()` (nie odpytuje automatycznie, a `ConfigWatcherService` ignoruje źródła inne niż `file`).

## Antywzorce {#anti-patterns}

- **Traktowanie callbacku `onChange` jako transakcyjnego.** Jeśli procedura obsługi zawiedzie w połowie działania, pozostaniesz z niespójnym stanem. Twórz idempotentne procedury obsługi.
- **Restartowanie puli przy każdym zdarzeniu przeładowania.** Przeładowanie pliku emituje zdarzenie dla całej konfiguracji nawet wtedy, gdy klucz, który Cię interesuje, nie uległ zmianie. Porównaj odczytaną wartość z bieżącą przed podjęciem działania.
- **Zmienne singletony odczytujące konfigurację na gorących ścieżkach.** Odczytaj wartość raz w `onInit` i aktualizuj ją wewnątrz `onChange`. Odczyt przy każdym wywołaniu oznacza ciągłe ponoszenie kosztu wyszukiwania.
- **Zapominanie o anulowaniu subskrypcji.** `onChange` zwraca funkcję zwalniającą; wywołaj ją w `onDestroy`.

→ Powrót do [Przeglądu konfiguracji](./overview.md).
