---
sidebar_position: 3
id: "de/titan/modules-system/module-discovery"
slug: "/de/docs/titan/modules-system/module-discovery"
title: "Modulerkennung"
description: "Wie Module gefunden, geladen und sortiert werden."
locale: "de"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "e7e1f87b73607e59"
---

# Modulerkennung {#module-discovery}

Die Modulerkennung erfolgt in `Application.create(...)` **standardmäßig explizit**.
Jedes Modul, das die Anwendung lädt, ist über den `imports`-Graphen des Root-Moduls
erreichbar, es sei denn, Sie aktivieren die Dateisystem-Erkennung über
`autoDiscovery: true` / `scanPaths` oder `app.discoverModules()` (beachten Sie,
dass die einfache `titan()`-API `autoDiscovery: true` standardmäßig aktiviert).

## Der Erkennungsdurchlauf {#the-discovery-walk}

Wenn `Application.create(RootModule)` ausgeführt wird:

1. Das Root-Modul wird der Registry hinzugefügt.
2. Jeder `import` des Root-Moduls wird durchlaufen.
3. Für jedes importierte Modul werden dessen `import`s durchlaufen.
4. Die Erkennung wird in der Breite (Breadth-First) fortgesetzt, bis keine neuen Module mehr auftreten.
5. Jedes eindeutige Modul wird genau einmal registriert.

Das Ergebnis ist eine topologisch sortierte Modulliste. Provider werden
in dieser Reihenfolge im Container registriert, sodass Abhängigkeiten
vor den abhängigen Komponenten stehen.

## Warum dies explizit ist {#why-this-is-explicit}

Die Alternative – das automatische Scannen des Dateisystems – bringt drei
ernsthafte Probleme mit sich:

- **Überraschungen.** Das Hinzufügen einer Datei im falschen Verzeichnis lädt Code
  stillschweigend. Das Umbenennen einer Datei verändert die Runtime auf eine Weise,
  die `git diff` nicht anzeigt.
- **Fragilität von Tests.** Tests, die nur eine Teilmenge der Module laden,
  weichen beim Start von der Produktionsumgebung ab.
- **Langsamer Start.** Dateisystem-Durchläufe skalieren schlecht; explizite Imports
  haben eine Komplexität von O(tatsächlich-geladene-Module), nicht O(Repository-Größe).

Der explizite Graph erfordert ein paar zusätzliche Zeilen `imports: [...]`, bietet
dafür aber eine Runtime, die exakt dem entspricht, was in Ihrem Code steht.

## Die registrierte Modulmenge {#the-registered-set}

Nach der Erkennung enthält die Registry:

| Eigenschaft                                      | Typ                   |
| ------------------------------------------------ | --------------------- |
| Referenz auf die Modulklasse                     | `Function`            |
| Modulname (standardmäßig der Klassenname)        | `string`              |
| Modulversion (optional)                          | `string`              |
| Flag für statisch oder dynamisch                 | `boolean`             |
| Aufgelöste Imports (nach Deduplizierung)         | `IModule[]`           |
| Aufgelöste Provider                              | `Provider[]`          |
| Aufgelöste Exports                               | `Token[]`             |

Sie können dies über das Event `module:registered` oder programmatisch über
`app.modules` einsehen.

## Zyklen erkennen {#detecting-cycles}

Der Erkennungsdurchlauf erkennt Zyklen zwischen Modulen. Ein Zyklus löst beim
Start einen Fehler mit dem vollständigen Zykluspfad aus:

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(Modul-Import-Zyklen treten als `TitanError` auf. Abhängigkeitszyklen auf
Provider-Ebene innerhalb des DI-Containers sind ein separater
`CircularDependencyError` von Nexus.)

Die Lösung ist struktureller Natur – lagern Sie den gemeinsamen Teil in ein
drittes Modul aus oder kehren Sie eine der Abhängigkeiten um (oft über einen
Callback oder ein Interface). Siehe [Zirkuläre Abhängigkeiten](../di/circular-dependencies.md).

## Lazy Loading {#lazy-loading}

Manche Anwendungen möchten Module bei Bedarf laden (Admin-Funktionen, die zwar
in der Produktion ausgeliefert werden, aber nicht bei jedem Start ausgeführt
werden sollen, oder optionale Integrationen, die per Feature-Flag aktiviert werden).

Für eine dynamische Modulregistrierung nach dem Start stellt `Application` die
Methode `app.registerDynamic(module)` bereit. Für die Auswahl beim Start sind
folgende Muster vorzuziehen:

- **Bedingte Imports.** Bauen Sie das `imports`-Array des Root-Moduls beim Start
  bedingt auf:

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Bedingte Provider.** Registrieren Sie Provider innerhalb eines Moduls nur dann,
  wenn ein Konfigurations-Flag gesetzt ist, indem Sie den Typ `ConditionalProvider`
  von Nexus verwenden:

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

  Die bedingten Felder sind `condition` (ein Prädikat über den
  `ResolutionContext`) und `fallback` (ein Provider, der verwendet wird, wenn die
  Bedingung falsch ist). Die Hilfsfunktion `createConditionalProvider` aus
  `@omnitron-dev/titan/nexus` erzeugt dieselbe Struktur.

Diese Entscheidungen werden zum Zeitpunkt von `Application.create` getroffen. Ein
echtes dynamisches Laden und Entladen zur Laufzeit betrifft mehrere Anwendungen;
verwenden Sie dafür den Omnitron-Orchestrator.

Informationen zur Registrierung und Auflösung von Providern finden Sie unter [Dependency Injection](../di/overview.md).
