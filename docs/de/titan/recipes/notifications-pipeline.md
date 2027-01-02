---
sidebar_position: 5
id: "de/titan/recipes/notifications-pipeline"
slug: "/de/docs/titan/recipes/notifications-pipeline"
title: "Benachrichtigungs-Pipeline"
description: "Lokale Kanalzustellung, Notification-Event-Worker und dauerhafte Mail-Outboxen voneinander abgrenzen."
locale: "de"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "26b65c1f0272e43c"
---

# Benachrichtigungs-Pipeline {#notifications-pipeline}

Das Paket stellt mehrere Benachrichtigungspfade mit unterschiedlichen Verträgen bereit. Wählen Sie einen davon explizit aus: `NotificationsService.send` kann direkt im Aufrufer zustellen, der Event-Worker persistiert und signalisiert Anwendungsdatensätze, und `titan-mailer` bietet einen separaten dauerhaften SMTP-Outbox-Worker. Es handelt sich dabei nicht um austauschbare Stufen einer automatisch zusammengesetzten Pipeline.

## Aufbau {#shape}

| Pfad | Eingabe | Ausgeführte Arbeit |
| --- | --- | --- |
| `NotificationsService.send` | Empfänger `{ id }`, Payload `{ type, title, message }`, Sendeoptionen | Optionale Rate-/Präferenz-/Router-Prüfungen, Transport-Veröffentlichung und lokale Kanalaufrufe |
| `NotificationPublisher` / Event-Worker | `NotificationEvent` mit Zielauswahl, `category`, `body`, `sourceApp` | Stream-Veröffentlichung; expliziter Worker löst Benutzer auf, persistiert und signalisiert |
| Mail-Outbox-Worker | Opake dauerhafte Zustellungs-ID | Beansprucht SQL-Datensatz, sendet über MailerService, protokolliert Ergebnis und Wiederholungsversuche |

Templates erfordern einen expliziten `TemplateEngine.render`-Aufruf. Der Event-Worker installiert keine SMTP-, SMS- oder Push-Anbieter.

## Architektur {#architecture}

```mermaid
flowchart LR
  Request[Request handler] --> Send[NotificationsService.send]
  Send --> Channel[Local channel delivery]
  Send --> Bus[Transport publication]
  Business[Business transaction] --> Outbox[(Mail outbox)]
  Outbox -- opaque IDs / reconciliation --> MailWorker[MailDeliveryWorker]
  MailWorker --> SMTP[MailerService / SMTP]
  MailWorker -- committed result --> Outbox
```

Der SMTP-Outbox-Pfad trennt die Zustellung von Anfragen und bewahrt die Atomizität des Geschäftszustands. SMTP-Annahme und SQL-Commit können dennoch keine einzige verteilte Transaktion bilden; die dokumentierte Zustellgarantie ist At-least-once bei Wiederherstellung.

## `AppModule` — Producer (API-Pod) {#appmodule--producer-api-pod}

Ein Modul für die direkte In-App-Zustellung:

```typescript
import { Module } from '@omnitron-dev/titan';
import { NotificationsModule } from '@omnitron-dev/titan-notifications';

@Module({
  imports: [NotificationsModule.forRoot({
    redis: process.env.REDIS_URL,
    enableInApp: true,
    enableWebhook: false,
    rateLimiterConfig: {
      defaultLimits: { perMinute: 10, perHour: 100 },
    },
    preferenceStoreConfig: {
      defaultPreferences: { channels: { inApp: { enabled: true } } },
    },
  })],
})
export class AppModule {}
```

Verwenden Sie die exakt registrierte Kanal-ID `inApp`. `NotificationsService.send` greift auf `defaultChannels` zurück, wenn `options.channels` weggelassen wird (oder übergeben Sie `channels` explizit beim Aufruf / stellen Sie einen Router bereit). Falls Transport-Consumer benötigt werden, registrieren Sie diese explizit und prüfen Sie die Veröffentlichungsbestätigungen.

## Producer-Seite — eine Benachrichtigung auslösen {#producer-side--emitting-a-notification}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { NOTIFICATIONS_SERVICE, type NotificationsService }
  from '@omnitron-dev/titan-notifications';

@Service({ name: 'welcome.notifications' })
class WelcomeNotifications {
  constructor(@Inject(NOTIFICATIONS_SERVICE) private readonly notify: NotificationsService) {}

  async sendWelcome(id: string, name: string) {
    return this.notify.send(
      { id },
      { type: 'announcement', title: 'Welcome', message: `Welcome, ${name}!` },
      { channels: ['inApp'] },
    );
  }
}
```

Dies wartet auf den Sendepfad, einschließlich aller lokalen Kanalaufrufe. Prüfen Sie den zurückgegebenen Status und die Ergebnisse pro Kanal; ein aufgelöstes Promise bedeutet noch keine Zustellung beim Empfänger. Registrieren Sie E-Mail-/SMS-/Push-Implementierungen, bevor Sie diese Kanal-IDs auswählen.

## Worker-Pod — konsumieren und zustellen {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler,
workerOptions })` weist Anwendungs-Provider-Tokens per Alias zu und registriert den Worker. Es startet weder den Worker noch konfiguriert es einen Messaging-Transport. Der Host ruft `start(rawRedis, options?)` auf; `stop()` wartet höchstens zehn Sekunden auf die Consume-Schleife und bricht keine noch laufende beliebige Anwendungsarbeit ab.

Der Worker erwartet `NotificationEvent`-Datensätze und schreibt über den bereitgestellten Persister, bevor er Clients signalisiert. Er rendert keine Templates, ruft keine E-Mail-/SMS-/Push-Kanäle auf und wendet keine Präferenz- oder Rate-Limit-Richtlinien des Producer-Service an.

Außerdem gibt es eine Start-Lücke: Der Worker erstellt seinen Stream/seine Gruppe, registriert sein Stream-Muster jedoch nicht in der Active-Pattern-Registry von Rotif. Der Publisher überspringt nicht übereinstimmende Muster und sein Wrapper ignoriert dieses Ergebnis. Betrachten Sie `forWorker` plus `NotificationPublisher` auf einem leeren Redis-Server nicht als vollständiges Zustellungs-Setup. Überprüfen Sie Routing, Consumer-Gruppe, gespeicherte Datensätze und Retry-Verhalten über den regulären Pfad der Anwendung. Das Paket bietet derzeit keine einzelne Modul-Factory, die diesen gesamten Vertrag einrichtet.

## Ein benutzerdefinierter Kanal — z. B. SMTP-E-Mail {#a-custom-channel--eg-smtp-email}

Für SMTP verwenden Sie das vorhandene Paket [titan-mailer](../modules/mailer.mdx).
`MailerEmailChannel` aus `@omnitron-dev/titan-mailer/notifications` adaptiert einen
`MailerService` an die Kanal-Registry. Für eine verzögerte dauerhafte Zustellung verwenden Sie dessen
`MailDeliveryWorker` mit einer Anwendungs-Outbox oder `PostgresMailOutbox`.

`AbstractEmailChannel`, `AbstractSMSChannel` und `AbstractPushChannel` des Benachrichtigungspakets sind Erweiterungspunkte. Optionale Library-Peers installieren keine Anbieter für SendGrid, SES, Twilio, FCM oder APNS. Ein benutzerdefinierter Kanal muss seine Transport-Initialisierung, Fehler und das Herunterfahren selbst verantworten; die Registrierung allein bietet keine dauerhafte Retry-Transaktion.

## Hinweise zur modulübergreifenden Verdrahtung {#cross-module-wiring-notes}

| Aspekt | Tatsächlicher Verantwortlicher |
| --- | --- |
| Präferenzen und Rate-Prüfungen | `NotificationsService.send`-Pfad; Anwendungs-Ports des Event-Workers benötigen eine eigene Richtlinie |
| Rendering | Aufrufer ruft `TemplateEngine` auf; `send` übernimmt die gerenderte Payload |
| Kanalzustellung | Registrierter Kanal wird in `send` aufgerufen; für verzögerte Arbeit sind ein separater Consumer/eine Outbox erforderlich |
| Worker-Start/-Stopp | Host ruft explizite Methoden mit einem vom Aufrufer verwalteten Redis-Client auf |
| Health | `NOTIFICATIONS_HEALTH` auflösen und explizit beim HealthService registrieren |
| Lifecycle-Topics | Optionales `titan-events`; getrennt von Rotif-Transport-Topics |
| Retry und DLQ | Transportspezifisch; der Event-Worker bestätigt Poison-Messages nach `maxDeliveries`, statt die Rotif-DLQ-Richtlinie zu teilen |
| Zeitplanung | `RotifTransport` verzögert den vollständigen Versand (einschließlich lokaler Kanäle) über `scheduledDelivery`; Transporte ohne `scheduledDelivery` lehnen zukünftige geplante Sendevorgänge ab, wenn lokale Kanäle konfiguriert sind |

## Produktions-Checkliste {#production-checklist}

- Wählen Sie einen Nachrichtenvertrag aus und verfolgen Sie Producer, Routing, Consumer und Endergebnis.
- Testen Sie mit einer leeren Redis-Instanz, damit vorab vorhandene Musterregistrierungen keine fehlende Einrichtung verdecken können.
- Registrieren Sie die exakten Kanal-IDs und die erforderlichen konkreten Implementierungen.
- Belassen Sie Präferenzrichtlinien und dauerhafte Wiederholungsversuche auf der Ebene, die die Zustellung tatsächlich ausführt.
- Legen Sie die Retention für den gewählten Pfad fest: Die Standardwerte des Event-Workers unterscheiden sich von allgemeinen Rotif-/DLQ-Einstellungen.
- Beobachten Sie ausstehende, fehlgeschlagene und akzeptierte Ergebnisse getrennt; bezeichnen Sie eine Broker-Annahme nicht als Posteingangszustellung.
- Stoppen Sie die Annahme und berücksichtigen Sie ausstehende Arbeit, bevor Sie Abhängigkeiten schließen.

## Siehe auch {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — vollständige Referenz
- [`titan-events`](../modules/events.mdx) — In-Process-Events, die der Producer auslöst
- [`titan-ratelimit`](../modules/ratelimit.mdx) — alternative Rate-Limit-Unterstützung
- [`titan-redis`](../modules/redis.mdx) — Rotif-Transport läuft darauf
