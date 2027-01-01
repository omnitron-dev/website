---
sidebar_position: 3
id: "pl/titan/modules-system/module-discovery"
slug: "/pl/docs/titan/modules-system/module-discovery"
title: "Wykrywanie modułów"
description: "Jak moduły są odnajdywane, ładowane i porządkowane."
locale: "pl"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "e7e1f87b73607e59"
---

# Wykrywanie modułów {#module-discovery}

Wykrywanie modułów w `Application.create(...)` jest **domyślnie jawne**.
Każdy moduł ładowany przez aplikację jest osiągalny z grafu `imports`
modułu głównego, chyba że włączysz wykrywanie w systemie plików za pomocą
`autoDiscovery: true` / `scanPaths` lub `app.discoverModules()` (zauważ, że
uproszczone API `titan()` domyślnie włącza `autoDiscovery: true`).

## Przechodzenie grafu wykrywania {#the-discovery-walk}

Gdy uruchamiane jest `Application.create(RootModule)`:

1. Moduł główny jest dodawany do rejestru.
2. Przechodzony jest każdy element `import` modułu głównego.
3. Dla każdego zaimportowanego modułu przechodzone są jego `import`y.
4. Wykrywanie przebiega wszerz (breadth-first), dopóki nie pojawiają się żadne nowe moduły.
5. Każdy unikalny moduł jest rejestrowany dokładnie raz.

Wynikiem jest lista modułów posortowana topologicznie. Dostawcy są
rejestrowani w kontenerze w tej kolejności, dzięki czemu zależności
poprzedzają elementy od nich zależne.

## Dlaczego wykrywanie jest jawne {#why-this-is-explicit}

Alternatywa — automatyczne skanowanie systemu plików — wiąże się z trzema
poważnymi problemami:

- **Zaskoczenie.** Dodanie pliku w niewłaściwym katalogu po cichu ładuje
  kod. Zmiana nazwy pliku zmienia działanie w czasie wykonania w sposób,
  którego `git diff` nie pokazuje.
- **Kruchość testów.** Testy ładujące częściowy zestaw modułów odbiegają
  przy starcie od środowiska produkcyjnego.
- **Wolny start.** Przechodzenie systemu plików źle się skaluje; jawne
  importy mają złożoność O(faktycznie-załadowane-moduły), a nie O(rozmiar-repozytorium).

Jawny graf to kilka dodatkowych wierszy `imports: [...]` w zamian za
środowisko uruchomieniowe, które działa dokładnie tak, jak wskazuje twój kod.

## Zarejestrowany zbiór {#the-registered-set}

Po zakończeniu wykrywania rejestr przechowuje:

| Właściwość                            | Typ                   |
| ------------------------------------- | --------------------- |
| Referencja do klasy modułu            | `Function`            |
| Nazwa modułu (domyślnie nazwa klasy)  | `string`              |
| Wersja modułu (opcjonalna)            | `string`              |
| Flaga statyczności lub dynamiczności  | `boolean`             |
| Rozwiązane importy (po deduplikacji)  | `IModule[]`           |
| Rozwiązani dostawcy                   | `Provider[]`          |
| Rozwiązane eksporty                   | `Token[]`             |

Możesz go podejrzeć poprzez zdarzenie `module:registered` lub programowo
za pomocą `app.modules`.

## Wykrywanie cykli {#detecting-cycles}

Przechodzenie grafu wykrywania wykrywa cykle między modułami. Cykl powoduje
rzucenie wyjątku przy starcie wraz z pełną ścieżką cyklu:

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(Cykle importów modułów pojawiają się jako `TitanError`. Cykle zależności
na poziomie dostawców w kontenerze DI są osobnym błędem
`CircularDependencyError` z Nexus.)

Rozwiązaniem jest zmiana strukturalna — wydzielenie współdzielonej części
do trzeciego modułu lub odwrócenie jednej z zależności (często przez
wywołanie zwrotne lub interfejs). Zobacz [Zależności cykliczne](../di/circular-dependencies.md).

## Leniwe ładowanie {#lazy-loading}

Niektóre aplikacje wymagają ładowania modułów na żądanie (funkcje
administracyjne wdrażane na produkcję, które nie powinny uruchamiać się przy
każdym starcie, opcjonalne integracje włączane przez flagę funkcji).

Do dynamicznej rejestracji modułów po starcie `Application` udostępnia
`app.registerDynamic(module)`. W przypadku wyboru w czasie startu preferowane
wzorce to:

- **Importy warunkowe.** Zbuduj tablicę `imports` modułu głównego
  warunkowo przy starcie:

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Dostawcy warunkowi.** Wewnątrz modułu rejestruj dostawców tylko wtedy,
  gdy ustawiona jest flaga konfiguracyjna, używając typu
  `ConditionalProvider` z Nexus:

  ```typescript
  @Module({
    providers: [
      {
        provide:   BillingService,
        useClass:  BillingService,
        condition: (ctx) => ctx.container.resolve(ConfigService).get('billing.enabled'),
        fallback:  { useClass: NoopBillingService },
      },
    ],
  })
  export class BillingModule {}
  ```

  Polami warunkowymi są `condition` (predykat na `ResolutionContext`)
  oraz `fallback` (dostawca używany, gdy warunek jest fałszywy). Funkcja
  pomocnicza `createConditionalProvider` z `@omnitron-dev/titan/nexus`
  tworzy taką samą strukturę.

Decyzje te zapadają w czasie wywołania `Application.create`. Prawdziwie
dynamiczne ładowanie i wyładowywanie w czasie wykonania jest zagadnieniem
wieloaplikacyjnym; użyj do tego orkiestratora Omnitron.

Zobacz [wstrzykiwanie zależności](../di/overview.md), aby dowiedzieć się więcej o rejestracji i rozwiązywaniu dostawców.
