---
sidebar_position: 1
id: "de/titan/migrations/index"
slug: "/de/docs/titan/migrations"
title: "Migrationsleitfäden"
description: "Überführen Sie einen bestehenden Service auf Titan — einen Bereich nach dem anderen."
locale: "de"
canonicalId: "titan/migrations/index"
canonicalSha256: "088d37878bc1b182"
---

# Migrationsleitfäden {#migration-guides}

Sie wechseln von einem anderen Framework oder einem selbst gebauten Node-Stack? Diese Leitfäden decken die häufigsten Ausgangspunkte ab und zeigen, wie das jeweilige Gegenstück in Titan aussieht.

Die Empfehlung gilt für alle Szenarien gleichermaßen: **Migrieren Sie einen Bereich nach dem anderen**. Versuchen Sie nicht, die gesamte Codebasis in einem einzigen PR auf Titan umzustellen. Beginnen Sie mit einem der folgenden Punkte:

- Ein neues Feature-Modul — schreiben Sie es im Titan-Stil; alles andere bleibt vorerst, wo es ist.
- Ein bestehender Querschnittsbereich (Auth, Metriken, Scheduling) — tauschen Sie nur diesen aus und lassen Sie die Geschäftslogik unangetastet.
- Die Bootstrap-Schicht — verlagern Sie den Einstiegspunkt der App in Titans `Application.create`; behalten Sie Ihre bestehenden Services als `@Injectable`-Provider bei.

## Leitfäden {#guides}

| Quelle                                            | Was Sie behalten, was Sie ersetzen                                                                                         |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| [Von NestJS](./from-nestjs.md)                    | Die meisten Konzepte lassen sich 1:1 abbilden; Unterschiede betreffen Decorator-Namen, `Netron` für RPC und den Lifecycle    |
| [Von reinem Express / Fastify](./from-express.md) | Struktur hinzufügen: Modulsystem, DI-Container, Lifecycle, typisiertes RPC                                                 |
| [Von prom-client](./from-prom-client.md)          | Nur die Metrik-Schicht ersetzen — alles andere bleibt bestehen                                                             |

## Gängige Muster unabhängig von der Quelle {#common-patterns-regardless-of-source}

### Strangler Fig — Modul für Modul {#strangler-fig--module-by-module}

Die sicherste Migrationsstrategie ist das **Strangler-Fig**-Muster:

```mermaid
flowchart LR
  subgraph T0["Today"]
    Old1[Legacy: auth]
    Old2[Legacy: orders]
    Old3[Legacy: payments]
    Old4[Legacy: notifications]
  end

  subgraph W1["Week 1"]
    New1[Titan: auth]
    Old2b[Legacy: orders]
    Old3b[Legacy: payments]
    Old4b[Legacy: notifications]
  end

  subgraph W4["Week 4"]
    New1c[Titan: auth]
    New2c[Titan: orders]
    Old3c[Legacy: payments]
    Old4c[Legacy: notifications]
  end

  subgraph W12["Week 12"]
    New1d[Titan: auth]
    New2d[Titan: orders]
    New3d[Titan: payments]
    New4d[Titan: notifications]
  end

  T0 --> W1 --> W4 --> W12
```

An jedem Kontrollpunkt startet die Anwendung, die Tests laufen erfolgreich durch und die Produktionsumgebung bleibt verfügbar.

### Bridging beim Startvorgang {#boot-time-bridging}

Wenn Ihre Legacy-App über einen eigenen Bootstrap verfügt, umschließen Sie ihn mit Titans `Application.create({ providers: [...] })`:

```typescript
import { Application } from '@omnitron-dev/titan';
import { existingService } from './legacy/services.js';

const app = await Application.create({
  providers: [
    [EXISTING_SERVICE_TOKEN, { useValue: existingService }],
  ],
  modules: [
    NewFeatureModule,                          // new code lives here
  ],
});

await app.start();
```

Der Legacy-Code funktioniert weiter; neue Titan-Module können über `@Inject` darauf zugreifen; Sie migrieren in Ihrem eigenen Tempo.

### Bidirektionale Brücken {#two-way-bridges}

Ein Titan-Service kann eine Legacy-Funktion aufrufen; eine Legacy-Funktion kann über den Container einen Titan-Service aufrufen. Nutzen Sie dies für eine schrittweise Migration, ohne Logik zu duplizieren.

```typescript
// In a Titan service:
constructor(@Inject(LEGACY_PAYMENT_TOKEN) private readonly pay: any) {}

// Or from legacy code:
const titanService = container.resolve(NewService);
await titanService.doSomething();
```

## Testen während der Migration {#testing-during-migration}

Führen Sie den neuen Code unter denselben Integrationstests wie den Legacy-Code aus. Wenn Sie Implementierungen per DI austauschen können, gehen Sie wie folgt vor:

1. Tests gegen die Legacy-Implementierung ausführen — grün.
2. Die DI-Bindung auf die Titan-Implementierung umstellen — Tests erneut ausführen — grün.
3. Den Legacy-Code löschen.

So erkennen Sie Verhaltensabweichungen sofort.

## Siehe auch {#see-also}

- [Best Practices / Services strukturieren](../best-practices/structuring-services.md) — wo Services im Titan-Stil ihren Platz finden
- [Modulsystem / Module definieren](../modules-system/defining-modules.md) — die neue Einheit für die Komposition
- [Testing](../testing/overview.md) — wie Sie die Migration verifizieren
