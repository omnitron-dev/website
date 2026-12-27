---
sidebar_position: 5
id: "it/titan/recipes/notifications-pipeline"
slug: "/it/docs/titan/recipes/notifications-pipeline"
title: "Pipeline delle notifiche"
description: "Distinguere la consegna locale sui canali, i worker degli eventi di notifica e le outbox mail durevoli."
locale: "it"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "2b04b38af95a3724"
---

# Pipeline delle notifiche {#notifications-pipeline}

Il pacchetto espone diversi percorsi di notifica con contratti differenti. Scegline
uno in modo esplicito: `NotificationsService.send` può effettuare la consegna
direttamente nel chiamante, il worker degli eventi persiste e segnala i record
dell'applicazione e `titan-mailer` fornisce un worker separato per l'outbox SMTP
durevole. Non sono fasi intercambiabili di una pipeline assemblata
automaticamente.

## Struttura {#shape}

| Percorso | Input | Lavoro eseguito |
| --- | --- | --- |
| `NotificationsService.send` | Destinatario `{ id }`, payload `{ type, title, message }`, opzioni di invio | Controlli opzionali di rate/preferenze/router, pubblicazione sul trasporto e chiamate ai canali locali |
| `NotificationPublisher` / worker degli eventi | `NotificationEvent` con targeting, `category`, `body`, `sourceApp` | Pubblicazione su stream; il worker esplicito risolve gli utenti, persiste e segnala |
| Worker dell'outbox mail | ID opaco di consegna durevole | Acquisisce il record SQL, invia tramite MailerService, registra l'esito e gestisce i tentativi |

I template richiedono una chiamata esplicita a `TemplateEngine.render`. Il worker
degli eventi non installa provider SMTP, SMS o push.

## Architettura {#architecture}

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

Il percorso dell'outbox SMTP separa la consegna dalle richieste e preserva
l'atomicità dello stato di business. L'accettazione SMTP e il commit SQL non
possono comunque formare un'unica transazione distribuita; la garanzia di consegna
documentata è at-least-once in caso di ripristino.

## `AppModule` — producer (pod API) {#appmodule--producer-api-pod}

Un modulo per la consegna diretta in-app:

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

Usa esattamente l'ID canale registrato `inApp`. `defaultChannels` è dichiarato
nelle opzioni ma non viene utilizzato da `send`; passa i canali nella chiamata o
fornisci un router. Se sono necessari consumer di trasporto, registrali
esplicitamente e verifica le conferme di pubblicazione.

## Lato producer — emissione di una notifica {#producer-side--emitting-a-notification}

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

Questa chiamata attende il completamento del percorso di invio, incluse eventuali
chiamate ai canali locali. Ispeziona lo stato restituito e gli esiti per singolo
canale; una promise risolta non equivale alla consegna al destinatario. Registra
le implementazioni email/SMS/push prima di selezionare tali ID di canale.

## Pod worker — consumo e consegna {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler,
workerOptions })` crea gli alias per i token dei provider applicativi e registra
il worker. Non avvia il worker né configura un trasporto di messaggistica. L'host
chiama `start(rawRedis, options?)`; `stop()` attende al massimo dieci secondi il
ciclo di consumo e non annulla eventuali operazioni applicative arbitrarie ancora
in esecuzione.

Il worker si aspetta record `NotificationEvent` e scrive tramite il persister
fornito prima di segnalare ai client. Non esegue il rendering dei template, non
chiama canali email/SMS/push e non invoca le policy di preferenze o rate-limit
del servizio producer.

Esiste inoltre una lacuna all'avvio: il worker crea il proprio stream e consumer
group, ma non registra il proprio pattern di stream nel registro dei pattern
attivi di Rotif. Il publisher salta i pattern non corrispondenti e il suo
wrapper ignora tale risultato. Non considerare `forWorker` insieme a
`NotificationPublisher` come una configurazione di consegna completa su un
server Redis vuoto. Verifica il routing, il consumer group, il record salvato e
il comportamento dei retry attraverso il percorso ordinario dell'applicazione. Al
momento il pacchetto non fornisce un'unica factory di modulo che stabilisca
l'intero contratto.

## Un canale personalizzato — es. email SMTP {#a-custom-channel--eg-smtp-email}

Per SMTP usa il pacchetto esistente [titan-mailer](../modules/mailer.mdx).
`MailerEmailChannel` da `@omnitron-dev/titan-mailer/notifications` adatta un
`MailerService` al registro dei canali. Per una consegna durevole differita, usa
il relativo `MailDeliveryWorker` con un'outbox applicativa o `PostgresMailOutbox`.

`AbstractEmailChannel`, `AbstractSMSChannel` e `AbstractPushChannel` del
pacchetto di notifica sono punti di estensione. Le peer dependency opzionali
della libreria non installano provider per SendGrid, SES, Twilio, FCM o APNS. Un
canale personalizzato deve gestire autonomamente l'inizializzazione del trasporto,
gli errori e lo shutdown; la sola registrazione non fornisce una transazione di
retry durevole.

## Note sul cablaggio cross-modulo {#cross-module-wiring-notes}

| Aspetto | Responsabile effettivo |
| --- | --- |
| Preferenze e controlli di rate | Percorso `NotificationsService.send`; le porte applicative del worker degli eventi necessitano di una propria policy |
| Rendering | Il chiamante invoca `TemplateEngine`; `send` riceve il payload già renderizzato |
| Consegna sui canali | Canale registrato chiamato in `send`; è necessario un consumer/outbox separato per il lavoro differito |
| Avvio/arresto del worker | L'host chiama metodi espliciti con un client Redis gestito dal chiamante |
| Stato di salute | Risolvi `NOTIFICATIONS_HEALTH` e registralo esplicitamente con HealthService |
| Topic del ciclo di vita | `titan-events` opzionale; distinto dai topic di trasporto Rotif |
| Retry e DLQ | Dipendenti dal trasporto; il worker degli eventi conferma i poison message dopo `maxDeliveries` anziché condividere la policy DLQ di Rotif |
| Pianificazione | Ritarda la pubblicazione sul trasporto; i canali locali in `send` vengono comunque eseguiti immediatamente |

## Checklist di produzione {#production-checklist}

- Seleziona un contratto di messaggio e traccia producer, routing, consumer e risultato finale.
- Esegui test con un'istanza Redis vuota in modo che registrazioni di pattern preesistenti non possano nascondere configurazioni mancanti.
- Registra gli ID di canale esatti e le implementazioni concrete richieste.
- Mantieni la policy delle preferenze e i retry durevoli al livello che esegue effettivamente la consegna.
- Imposta la retention per il percorso scelto: i valori predefiniti del worker degli eventi differiscono dalle impostazioni generali di Rotif/DLQ.
- Osserva separatamente gli esiti in sospeso, falliti e accettati; non confondere l'accettazione da parte del broker con la consegna nella casella di posta.
- Interrompi l'ammissione e attendi il completamento del lavoro in corso prima di chiudere le dipendenze.

## Vedi anche {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — riferimento completo
- [`titan-events`](../modules/events.mdx) — eventi in-process emessi dal producer
- [`titan-ratelimit`](../modules/ratelimit.mdx) — backend alternativo per il rate-limit
- [`titan-redis`](../modules/redis.mdx) — base su cui viene eseguito il trasporto Rotif
