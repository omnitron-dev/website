---
sidebar_position: 5
id: "de/titan/recipes/notifications-pipeline"
slug: "/de/docs/titan/recipes/notifications-pipeline"
title: "Benachrichtigungs-Pipeline"
description: "Unterscheidung zwischen lokaler Kanalzustellung, Notification-Event-Workern und dauerhaften Mail-Outboxen."
locale: "de"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "2b04b38af95a3724"
---

# Benachrichtigungs-Pipeline {#notifications-pipeline}

Das Paket stellt mehrere Benachrichtigungspfade mit unterschiedlichen Verträgen bereit. Wählen Sie einen davon explizit aus: `NotificationsService.send` kann direkt im Aufrufer zustellen, der Event-Worker persistiert und signalisiert Anwendungsdatensätze, und `titan-mailer` bietet einen separaten, dauerhaften SMTP-Outbox-Worker. Es handelt sich dabei nicht um austauschbare Phasen einer automatisch zusammengesetzten Pipeline.

## Aufbau {#shape}

| Pfad | Eingabe | Ausgeführte Arbeit |
| --- | --- | --- |
| `NotificationsService.send` | Empfänger `{ id }`, Payload `{ type, title, message }`, Sendeoptionen | Optionale Rate-/Präferenz-/Router-Prüfungen, Transport-Veröffentlichung und lokale Kanalaufrufe |
| `NotificationPublisher` / Event-Worker | `NotificationEvent` mit Zielgruppensteuerung, `category`, `body`, `sourceApp` | Stream-Veröffentlichung; expliziter Worker löst Benutzer auf, persistiert und signalisiert |
| Mail-Outbox-Worker | Opake, dauerhafte Zustellungs-ID | Beansprucht SQL-Datensatz, sendet über MailerService, protokolliert Ergebnis und führt Wiederholungsversuche durch |

Templates erfordern einen expliziten Aufruf von `TemplateEngine.render`. Der Event-Worker installiert keine SMTP-, SMS- oder Push-Provider.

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

Der SMTP-Outbox-Pfad trennt die Zustellung von Requests und bewahrt die Atomarität des Geschäftsstatus. SMTP-Annahme und SQL-Commit können dennoch keine einzige verteilte Transaktion bilden; die dokumentierte Zustellungsgarantie ist „At-least-once“ bei Wiederherstellung.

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

Verwenden Sie die exakt registrierte Kanal-ID `inApp`. `defaultChannels` wird zwar in den Optionen deklariert, aber von `send` nicht ausgewertet; übergeben Sie die Kanäle beim Aufruf oder stellen Sie einen Router bereit. Falls Transport-Consumer benötigt werden, registrieren Sie diese explizit und überprüfen Sie die Veröffentlichungsbestätigungen.

## Producer-Seite — Eine Benachrichtigung emittieren {#producer-side--emitting-a-notification}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { NOTIFICATIONS_SERVICE, type NotificationsService }
  from '@omnitron-dev/titan-notifications';

@Service({ name: 'welcome-notifications' })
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

Dies wartet auf den Sendepfad, einschließlich aller lokalen Kanalaufrufe. Prüfen Sie den zurückgegebenen Status sowie die Ergebnisse pro Kanal; ein aufgelöstes Promise bedeutet noch keine Zustellung beim Empfänger. Registrieren Sie E-Mail-/SMS-/Push-Implementierungen, bevor Sie diese Kanal-IDs auswählen.

## Worker-Pod — Konsumieren und Zustellen {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler, workerOptions })` erstellt Aliase für Anwendungs-Provider-Tokens und registriert den Worker. Es startet weder den Worker noch konfiguriert es einen Messaging-Transport. Der Host ruft `start(rawRedis, options?)` auf; `stop()` wartet maximal zehn Sekunden auf die Consume-Schleife und bricht keine noch laufende beliebige Anwendungsarbeit ab.

Der Worker erwartet `NotificationEvent`-Datensätze und schreibt über den bereitgestellten Persister, bevor er Clients signalisiert. Er rendert keine Templates, ruft keine E-Mail-/SMS-/Push-Kanäle auf und wendet auch nicht die Präferenz- oder Rate-Limit-Richtlinien des Producer-Service an.

Es gibt außerdem eine Lücke beim Start: Der Worker erstellt seinen Stream und seine Consumer-Gruppe, registriert sein Stream-Muster jedoch nicht in der Active-Pattern-Registry von Rotif. Der Publisher überspringt nicht passende Muster, und sein Wrapper ignoriert dieses Ergebnis. Betrachten Sie `forWorker` zusammen mit `NotificationPublisher` auf einem leeren Redis-Server nicht als vollständiges Zustellungs-Setup. Überprüfen Sie Routing, Consumer-Gruppe, gespeicherte Datensätze und Retry-Verhalten über den regulären Pfad der Anwendung. Das Paket stellt derzeit keine einzelne Modul-Factory bereit, die diesen gesamten Vertrag abdeckt.

## Ein benutzerdefinierter Kanal — z. B. SMTP-E-Mail {#a-custom-channel--eg-smtp-email}

Verwenden Sie für SMTP das bestehende Paket [titan-mailer](../modules/mailer.mdx). `MailerEmailChannel` aus `@omnitron-dev/titan-mailer/notifications` passt einen `MailerService` an die Kanal-Registry an. Für eine verzögerte, dauerhafte Zustellung verwenden Sie dessen `MailDeliveryWorker` zusammen mit einer Anwendungs-Outbox oder `PostgresMailOutbox`.

`AbstractEmailChannel`, `AbstractSMSChannel` und `AbstractPushChannel` des Benachrichtigungspakets sind Erweiterungspunkte. Optionale Library-Peer-Abhängigkeiten installieren keine Provider für SendGrid, SES, Twilio, FCM oder APNS. Ein benutzerdefinierter Kanal muss seine Transport-Initialisierung, Fehlerbehandlung und sein Herunterfahren selbst verwalten; die Registrierung allein stellt keine dauerhafte Retry-Transaktion bereit.

## Hinweise zur modulübergreifenden Verdrahtung {#cross-module-wiring-notes}

| Aspekt | Tatsächlicher Verantwortlicher |
| --- | --- |
| Präferenzen und Rate-Prüfungen | `NotificationsService.send`-Pfad; Anwendungs-Ports des Event-Workers benötigen eine eigene Richtlinie |
| Rendering | Aufrufer ruft `TemplateEngine` auf; `send` übernimmt die gerenderte Payload |
| Kanalzustellung | Registrierter Kanal wird in `send` aufgerufen; für verzögerte Verarbeitung ist ein separater Consumer bzw. eine Outbox erforderlich |
| Worker-Start/-Stopp | Host ruft explizite Methoden mit einem vom Aufrufer verwalteten Redis-Client auf |
| Health | `NOTIFICATIONS_HEALTH` auflösen und explizit beim HealthService registrieren |
| Lifecycle-Topics | Optionales `titan-events`; getrennt von Rotif-Transport-Topics |
| Retry und DLQ | Transportspezifisch; der Event-Worker quittiert Poison Messages nach `maxDeliveries`, statt die Rotif-DLQ-Richtlinie zu teilen |
| Zeitplanung | Verzögert die Transport-Veröffentlichung; lokale Kanäle in `send` laufen weiterhin sofort |

## Produktions-Checkliste {#production-checklist}

- Wählen Sie einen Nachrichtenvertrag aus und verfolgen Sie Producer, Routing, Consumer und Endergebnis durchgängig nach.
- Testen Sie mit einer leeren Redis-Instanz, damit bereits vorhandene Musterregistrierungen kein fehlendes Setup verdecken können.
- Registrieren Sie die exakten Kanal-IDs und erforderlichen konkreten Implementierungen.
- Belassen Sie Präferenzrichtlinien und dauerhafte Wiederholungsversuche auf der Ebene, die die Zustellung tatsächlich durchführt.
- Konfigurieren Sie die Aufbewahrungsdauer (Retention) für den gewählten Pfad: Die Standardwerte des Event-Workers unterscheiden sich von den allgemeinen Rotif-/DLQ-Einstellungen.
- Überwachen Sie ausstehende, fehlgeschlagene und akzeptierte Ergebnisse getrennt; setzen Sie eine Annahme durch den Broker nicht mit der Zustellung im Posteingang gleich.
- Stoppen Sie die Annahme neuer Aufgaben und berücksichtigen Sie ausstehende Arbeiten, bevor Sie Abhängigkeiten schließen.

## Siehe auch {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — vollständige Referenz
- [`titan-events`](../modules/events.mdx) — In-Process-Events, die der Producer emittiert
- [`titan-ratelimit`](../modules/ratelimit.mdx) — alternatives Rate-Limit-Backend
- [`titan-redis`](../modules/redis.mdx) — der Rotif-Transport läuft darauf
