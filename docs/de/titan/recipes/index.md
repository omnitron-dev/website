---
sidebar_position: 1
id: "de/titan/recipes/index"
slug: "/de/docs/titan/recipes"
title: "Rezepte"
description: "Durchgängige Multi-Modul-Kompositionen für gängige Backends."
locale: "de"
canonicalId: "titan/recipes/index"
canonicalSha256: "b202da88fce0e083"
---

# Rezepte {#recipes}

Die einzelnen Modulseiten beschreiben, was jedes Modul leistet. Dieser
Abschnitt zeigt, wie sie **zusammenspielen** — praxisnahe Stacks für die
gängigsten Backend-Architekturen, mit vollständigen `forRoot`-Konfigurationen
und der modulübergreifenden Verdrahtung, die sie zusammenarbeiten lässt.

Jedes Rezept wird von oben nach unten gelesen: Wählen Sie das zu Ihrer
Workload passende Rezept aus, kopieren Sie das `AppModule`, ersetzen Sie die
Umgebungswerte und liefern Sie aus.

## Rezepte {#recipes-1}

| Rezept | Anwendungsfall |
| --- | --- |
| [API-Service-Stack](./api-service.md) | Öffentliche HTTP- / WS-API: Auth, Datenbank, Cache, Rate-Limiting, Health, Metriken |
| [Worker-Fleet](./worker-fleet.md) | Hintergrundjobs über Pods hinweg: Process-Manager, verteilter Lock, Scheduler, Metriken |
| [Observability-Stack](./observability-stack.md) | Logs / Metriken / Traces / Health, über das Relay versendet |
| [Benachrichtigungs-Pipeline](./notifications-pipeline.md) | Producer → Queue → Worker → Kanäle, mit Rate-Limit + Präferenzen |
| [Mandantenfähiges SaaS](./multi-tenant-saas.md) | RLS-isolierte Datenbank, kontextuelle Injection, Tenant-bezogene Rate-Limits |

## Wie man ein Rezept liest {#how-to-read-a-recipe}

Jedes Rezept folgt derselben Struktur:

1. **Architekturform** — um welche Art von Backend es sich handelt und wann Sie
   darauf zurückgreifen sollten.
2. **Architekturdiagramm** — die beteiligten Module und wie sie Daten
   weiterleiten.
3. **`AppModule`** — das kanonische Root-Modul mit jedem benötigten `forRoot`.
4. **Hinweise zur modulübergreifenden Verdrahtung** — die nicht offensichtlichen
   Details: welches Token von Modul A von Modul B konsumiert wird, welche
   Reihenfolge wichtig ist und welche Konfigurationswerte übereinstimmen müssen.
5. **Produktions-Checkliste** — was vor dem Deployment überprüft werden muss.

## Modul-Abhängigkeitskarte {#module-dependency-map}

```mermaid
flowchart LR
  subgraph Foundation
    Redis[titan-redis]
    Logger[LoggerModule built-in]
    Config[ConfigModule built-in]
  end

  subgraph Storage
    DB[titan-database]
    Cache[titan-cache]
  end

  subgraph Coordination
    Lock[titan-lock]
    Discovery[titan-discovery]
    Scheduler[titan-scheduler]
  end

  subgraph Edge
    Auth[titan-auth]
    RateLimit[titan-ratelimit]
  end

  subgraph Workflows
    Events[titan-events]
    Notify[titan-notifications]
    PM[titan-pm]
  end

  subgraph Observability
    Health[titan-health]
    Metrics[titan-metrics]
    Relay[titan-telemetry-relay]
  end

  Cache -.L2.-> Redis
  Lock --> Redis
  Discovery --> Redis
  RateLimit -.optional.-> Redis
  Notify --> Redis
  Notify --> Events
  Scheduler -.distributed.-> Lock
  Health -.indicator.-> DB
  Health -.indicator.-> Redis
  Metrics -.ships via.-> Relay
```

Verwenden Sie diese Karte, um Ihren Stack zu planen: Beginnen Sie bei der
Workload (API / Worker / Benachrichtigungen) und verfolgen Sie die
Abhängigkeiten.
