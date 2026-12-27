---
sidebar_position: 3
id: "de/titan/modules-system/module-discovery"
slug: "/de/docs/titan/modules-system/module-discovery"
title: "Modulerkennung"
description: "Wie Module gefunden, geladen und geordnet werden."
locale: "de"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "eaa0af1eed0e4d59"
---

# Modulerkennung {#module-discovery}

Die Modulerkennung erfolgt **explizit**. Titan durchsucht beim Start
nicht das Dateisystem nach Modulen. Jedes Modul, das die Anwendung lädt,
ist über den `imports`-Graphen des Root-Moduls erreichbar.

## Der Erkennungsdurchlauf {#the-discovery-walk}

Wenn `Application.create(RootModule)` ausgeführt wird:

1. Das Root-Modul wird der Registry hinzugefügt.
2. Jeder `import` des Root-Moduls wird durchlaufen.
3. Für jedes importierte Modul werden dessen `import`-Einträge durchlaufen.
4. Die Erkennung wird per Breitensuche fortgesetzt, bis keine neuen Module mehr auftreten.
5. Jedes eindeutige Modul wird genau einmal registriert.

Das Ergebnis ist eine topologisch sortierte Modulliste. Provider werden
in dieser Reihenfolge beim Container registriert, sodass Abhängigkeiten
vor den von ihnen abhängigen Komponenten stehen.

## Warum dies explizit geschieht {#why-this-is-explicit}

Die Alternative – ein automatisches Scannen des Dateisystems – bringt drei
ernsthafte Probleme mit sich:

- **Überraschungen.** Das Hinzufügen einer Datei im falschen Verzeichnis lädt Code
  stillschweigend. Das Umbenennen einer Datei verändert die Runtime auf eine Weise,
  die `git diff` nicht anzeigt.
- **Fragilität von Tests.** Tests, die nur einen Teil der Module laden, weichen
  beim Start von der Produktionsumgebung ab.
- **Langsamer Start.** Dateisystem-Durchläufe skalieren schlecht; explizite Imports
  haben eine Komplexität von O(tatsächlich-geladene-Module) statt O(Repository-Größe).

Der explizite Graph bedeutet nur wenige zusätzliche Zeilen `imports: [...]` im
Austausch gegen eine Runtime, die exakt dem entspricht, was in Ihrem Code steht.

## Der registrierte Bestand {#the-registered-set}

Nach der Erkennung enthält die Registry:

| Eigenschaft                              | Typ           |
| ---------------------------------------- | ------------- |
| Referenz auf die Modulklasse             | `Function`    |
| Modulname (standardmäßig Klassenname)    | `string`      |
| Modulversion (optional)                  | `string`      |
| Flag für statisch oder dynamisch         | `boolean`     |
| Aufgelöste Imports (nach Deduplizierung) | `IModule[]`   |
| Aufgelöste Provider                      | `Provider[]`  |
| Aufgelöste Exports                       | `Token[]`     |

Sie können dies über das Event `module:registered` oder programmatisch über
`app.modules` inspizieren.

## Zyklen erkennen {#detecting-cycles}

Der Erkennungsdurchlauf erkennt Zyklen zwischen Modulen. Ein Zyklus löst beim
Start eine Exception mit dem vollständigen Zykluspfad aus:

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(Modul-Import-Zyklen treten als `TitanError` auf. Abhängigkeitszyklen auf
Provider-Ebene innerhalb des DI-Containers sind ein separater
`CircularDependencyError` aus Nexus.)

Die Lösung ist struktureller Natur – lagern Sie den gemeinsamen Teil in ein drittes
Modul aus oder kehren Sie eine der Abhängigkeiten um (oft über einen Callback oder ein
Interface). Siehe [Zirkuläre Abhängigkeiten](../di/circular-dependencies.md).

## Lazy Loading {#lazy-loading}

Manche Anwendungen möchten Module bei Bedarf laden (Admin-Funktionen, die
in Produktion ausgeliefert werden, aber nicht bei jedem Start laufen sollen, oder
optionale Integrationen, die per Feature-Flag aktiviert werden).

Titan verfügt über kein integriertes Lazy Loading von Modulen zur Runtime. Die
bevorzugten Muster sind:

- **Bedingte Imports.** Erstellen Sie das `imports`-Array des Root-Moduls
  beim Start bedingt:

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Bedingte Provider.** Registrieren Sie innerhalb eines Moduls Provider
  nur dann, wenn ein Konfigurations-Flag gesetzt ist, indem Sie den Typ
  `ConditionalProvider` aus Nexus verwenden:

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
  Bedingung falsch ist). Der Helper `createConditionalProvider` aus
  `@omnitron-dev/titan/nexus` erzeugt dieselbe Struktur.

Diese Entscheidungen werden zum Zeitpunkt von `Application.create` getroffen. Echtes
dynamisches Laden/Entladen zur Runtime betrifft Multi-App-Szenarien; verwenden Sie
dafür den Omnitron-Orchestrator.

Siehe [Dependency Injection](../di/overview.md) für die Registrierung und Auflösung von Providern.
