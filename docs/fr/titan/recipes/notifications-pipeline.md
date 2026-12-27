---
sidebar_position: 5
id: "fr/titan/recipes/notifications-pipeline"
slug: "/fr/docs/titan/recipes/notifications-pipeline"
title: "Pipeline de notifications"
description: "Distinguez la livraison locale par canal, les workers d'événements de notification et les boîtes d'envoi e-mail durables."
locale: "fr"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "2b04b38af95a3724"
---

# Pipeline de notifications {#notifications-pipeline}

Le paquet expose plusieurs voies de notification dotées de contrats distincts. Choisissez-en
une explicitement : `NotificationsService.send` peut effectuer la livraison dans l'appelant,
le worker d'événements persiste et signale les enregistrements applicatifs, et `titan-mailer`
fournit un worker séparé de boîte d'envoi SMTP durable. Il ne s'agit pas d'étapes
interchangeables d'un pipeline assemblé automatiquement.

## Structure {#shape}

| Voie | Entrée | Travail effectué |
| --- | --- | --- |
| `NotificationsService.send` | Destinataire `{ id }`, charge utile `{ type, title, message }`, options d'envoi | Vérifications facultatives de débit/préférences/routeur, publication sur le transport et appels de canaux locaux |
| `NotificationPublisher` / worker d'événements | `NotificationEvent` avec ciblage, `category`, `body`, `sourceApp` | Publication sur le flux ; le worker explicite résout les utilisateurs, persiste et signale |
| Worker de boîte d'envoi e-mail | ID de livraison durable opaque | Réclame l'enregistrement SQL, envoie via MailerService, consigne le résultat et réessaie |

Les modèles nécessitent un appel explicite à `TemplateEngine.render`. Le worker d'événements
n'installe aucun fournisseur SMTP, SMS ou push.

## Architecture {#architecture}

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

La voie de boîte d'envoi SMTP sépare la livraison des requêtes et préserve l'atomicité de
l'état métier. L'acceptation SMTP et la validation SQL ne peuvent toutefois pas former une
transaction distribuée unique ; la garantie de livraison documentée est « au moins une fois »
en cas de reprise.

## `AppModule` — producteur (pod API) {#appmodule--producer-api-pod}

Un module pour la livraison directe in-app :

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

Utilisez l'ID de canal exactement enregistré `inApp`. `defaultChannels` est déclaré dans les
options mais n'est pas consommé par `send` ; passez les canaux lors de l'appel ou fournissez
un routeur. Si des consommateurs de transport sont requis, enregistrez-les explicitement et
vérifiez les accusés de publication.

## Côté producteur — émettre une notification {#producer-side--emitting-a-notification}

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

Cela attend l'exécution du chemin d'envoi, y compris les éventuels appels de canaux locaux.
Inspectez le statut retourné et les résultats par canal ; une promesse résolue ne garantit pas
la livraison au destinataire. Enregistrez les implémentations e-mail/SMS/push avant de
sélectionner ces ID de canaux.

## Pod worker — consommer et livrer {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler,
workerOptions })` crée des alias pour les jetons de fournisseurs applicatifs et enregistre le
worker. Il ne démarre pas le worker et ne configure pas de transport de messagerie. L'hôte
appelle `start(rawRedis, options?)` ; `stop()` attend au maximum dix secondes la fin de la
boucle de consommation et n'annule pas le travail applicatif arbitraire encore en cours.

Le worker attend des enregistrements `NotificationEvent` et écrit via le persister fourni
avant de signaler les clients. Il n'effectue pas le rendu des modèles, n'appelle pas les
canaux e-mail/SMS/push et n'invoque pas les politiques de préférences ou de limitation de
débit du service producteur.

Il existe également une lacune au démarrage : le worker crée son flux et son groupe, mais
n'enregistre pas son motif de flux dans le registre de motifs actifs de Rotif. Le publisher
ignore les motifs sans correspondance et son wrapper ignore ce résultat. Ne considérez pas
`forWorker` combiné à `NotificationPublisher` comme une configuration de livraison complète
sur un serveur Redis vide. Vérifiez le routage, le groupe de consommateurs, l'enregistrement
stocké et le comportement de nouvelle tentative via le chemin normal de l'application. Le paquet
ne fournit actuellement aucune fabrique de module unique établissant l'ensemble de ce contrat.

## Un canal personnalisé — ex. e-mail SMTP {#a-custom-channel--eg-smtp-email}

Pour SMTP, utilisez le paquet [titan-mailer](../modules/mailer.mdx) existant.
`MailerEmailChannel` de `@omnitron-dev/titan-mailer/notifications` adapte un `MailerService`
au registre des canaux. Pour une livraison durable différée, utilisez son `MailDeliveryWorker`
avec une boîte d'envoi applicative ou `PostgresMailOutbox`.

Les classes `AbstractEmailChannel`, `AbstractSMSChannel` et `AbstractPushChannel` du paquet de
notifications sont des points d'extension. Les dépendances paires facultatives de la
bibliothèque n'installent pas de fournisseurs pour SendGrid, SES, Twilio, FCM ou APNS. Un canal
personnalisé doit gérer sa propre initialisation du transport, ses erreurs et son arrêt ;
l'enregistrement seul ne fournit pas de transaction de nouvelle tentative durable.

## Notes de câblage inter-modules {#cross-module-wiring-notes}

| Sujet | Responsable réel |
| --- | --- |
| Préférences et contrôles de débit | Chemin `NotificationsService.send` ; les ports applicatifs du worker d'événements nécessitent leur propre politique |
| Rendu | L'appelant invoque `TemplateEngine` ; `send` reçoit la charge utile déjà rendue |
| Livraison par canal | Canal enregistré appelé dans `send` ; un consommateur ou une boîte d'envoi séparés sont requis pour le travail différé |
| Démarrage/arrêt du worker | L'hôte appelle les méthodes explicites avec un client Redis détenu par l'appelant |
| Santé | Résolvez `NOTIFICATIONS_HEALTH` et enregistrez-le explicitement auprès de HealthService |
| Sujets de cycle de vie | `titan-events` facultatif ; distinct des sujets de transport Rotif |
| Nouvelle tentative et DLQ | Spécifique au transport ; le worker d'événements acquitte les messages empoisonnés après `maxDeliveries` au lieu de partager la politique DLQ de Rotif |
| Planification | Retarde la publication sur le transport ; les canaux locaux dans `send` s'exécutent toujours immédiatement |

## Liste de contrôle pour la production {#production-checklist}

- Sélectionnez un contrat de message et tracez le producteur, le routage, le consommateur et le résultat final.
- Testez avec une instance Redis vide afin que des enregistrements de motifs préexistants ne masquent pas une configuration manquante.
- Enregistrez les ID de canaux exacts et les implémentations concrètes requises.
- Maintenez la politique de préférences et les nouvelles tentatives durables au niveau de la couche qui effectue réellement la livraison.
- Définissez la rétention pour la voie choisie : les valeurs par défaut du worker d'événements diffèrent des paramètres généraux de Rotif/DLQ.
- Observez séparément les résultats en attente, en échec et acceptés ; ne confondez pas l'acceptation par le courtier avec la livraison dans la boîte de réception.
- Arrêtez l'admission et tenez compte du travail en cours avant de fermer les dépendances.

## Voir aussi {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — référence complète
- [`titan-events`](../modules/events.mdx) — événements internes au processus émis par le producteur
- [`titan-ratelimit`](../modules/ratelimit.mdx) — moteur alternatif pour la limitation de débit
- [`titan-redis`](../modules/redis.mdx) — le transport Rotif s'appuie sur ce paquet
