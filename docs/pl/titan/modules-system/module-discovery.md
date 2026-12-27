---
sidebar_position: 3
id: "pl/titan/modules-system/module-discovery"
slug: "/pl/docs/titan/modules-system/module-discovery"
title: "Wykrywanie modułów"
description: "Jak moduły są wyszukiwane, ładowane i porządkowane."
locale: "pl"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "eaa0af1eed0e4d59"
---

# Wykrywanie modułów {#module-discovery}

Wykrywanie modułów jest **jawne**. Titan nie skanuje systemu plików
w poszukiwaniu modułów podczas uruchamiania. Każdy moduł ładowany przez
aplikację jest osiągalny z grafu `imports` modułu głównego.

## Przebieg wykrywania {#the-discovery-walk}

Gdy wywoływane jest `Application.create(RootModule)`:

1. Moduł główny jest dodawany do rejestru.
2. Analizowany jest każdy `import` modułu głównego.
3. Dla każdego zaimportowanego modułu analizowane są jego `import`y.
4. Wykrywanie przebiega wszerz (breadth-first), dopóki nie pojawiają się żadne nowe moduły.
5. Każdy unikalny moduł jest rejestrowany dokładnie raz.

Rezultatem jest topologicznie posortowana lista modułów. Providery są
rejestrowane w kontenerze w tej kolejności, dzięki czemu zależności
poprzedzają elementy od nich zależne.

## Dlaczego wykrywanie jest jawne {#why-this-is-explicit}

Alternatywa — automatyczne skanowanie systemu plików — wiąże się z trzema
poważnymi problemami:

- **Niespodzianki.** Dodanie pliku w niewłaściwym katalogu powoduje ciche
  załadowanie kodu. Zmiana nazwy pliku modyfikuje środowisko uruchomieniowe
  w sposób, którego nie widać w `git diff`.
- **Kruchość testów.** Testy ładujące częściowy zestaw modułów rozbiegają
  się z produkcją już na etapie uruchamiania.
- **Wolne uruchamianie.** Przeszukiwanie systemu plików źle się skaluje;
  jawne importy mają złożoność O(faktycznie-załadowane-moduły), a nie
  O(rozmiar-repozytorium).

Jawny graf to kilka dodatkowych linii z `imports: [...]` w zamian za
środowisko uruchomieniowe działające dokładnie tak, jak wynika to z Twojego kodu.

## Zarejestrowany zestaw {#the-registered-set}

Po zakończeniu wykrywania rejestr przechowuje:

| Właściwość                                | Typ          |
| ----------------------------------------- | ------------ |
| Referencja do klasy modułu                | `Function`   |
| Nazwa modułu (domyślnie nazwa klasy)      | `string`     |
| Wersja modułu (opcjonalna)                | `string`     |
| Flaga modułu statycznego lub dynamicznego | `boolean`    |
| Rozwiązane importy (po deduplikacji)      | `IModule[]`  |
| Rozwiązane providery                      | `Provider[]` |
| Rozwiązane eksporty                       | `Token[]`    |

Możesz go podejrzeć za pomocą zdarzenia `module:registered` lub
programowo poprzez `app.modules`.

## Wykrywanie cykli {#detecting-cycles}

Podczas wykrywania identyfikowane są cykle między modułami. Wykrycie
cyklu powoduje rzucenie błędu przy uruchamianiu wraz z pełną ścieżką cyklu:

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(Cykle importów modułów są zgłaszane jako `TitanError`. Cykle zależności
na poziomie providerów wewnątrz kontenera DI to osobny błąd
`CircularDependencyError` z Nexus.)

Rozwiązanie ma charakter strukturalny — wydziel wspólną część do trzeciego
modułu albo odwróć jedną z zależności (często za pomocą wywołania zwrotnego
lub interfejsu). Zobacz [Zależności cykliczne](../di/circular-dependencies.md).

## Leniwe ładowanie {#lazy-loading}

Niektóre aplikacje wymagają ładowania modułów na żądanie (np. funkcje
administracyjne wdrażane na produkcję, które nie powinny uruchamiać się
przy każdym starcie, czy opcjonalne integracje włączane przez flagę funkcji).

Titan nie ma wbudowanego leniwego ładowania modułów w czasie wykonania.
Preferowane wzorce to:

- **Importy warunkowe.** Warunkowe budowanie tablicy `imports` modułu
  głównego podczas uruchamiania:

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Providery warunkowe.** Wewnątrz modułu rejestruj providery tylko wtedy,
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

  Pola warunkowe to `condition` (predykat działający na
  `ResolutionContext`) oraz `fallback` (provider używany, gdy warunek
  ma wartość false). Funkcja pomocnicza `createConditionalProvider` z
  `@omnitron-dev/titan/nexus` tworzy taką samą strukturę.

Decyzje te zapadają w momencie wywołania `Application.create`. Prawdziwie
dynamiczne ładowanie i wyładowywanie w czasie wykonania dotyczy architektury
wieloaplikacyjnej — w takim przypadku użyj orkiestratora Omnitron.

Zobacz [wstrzykiwanie zależności](../di/overview.md), aby dowiedzieć się więcej o rejestracji i rozwiązywaniu providerów.
