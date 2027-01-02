---
sidebar_position: 5
id: "pl/titan/recipes/notifications-pipeline"
slug: "/pl/docs/titan/recipes/notifications-pipeline"
title: "Potok powiadomień"
description: "Rozróżnij lokalne dostarczanie kanałami, workery zdarzeń powiadomień oraz trwałe skrzynki wychodzące (outbox) dla poczty."
locale: "pl"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "26b65c1f0272e43c"
---

# Potok powiadomień {#notifications-pipeline}

Pakiet udostępnia kilka ścieżek powiadomień o różnych kontraktach. Wybierz jedną z nich jawnie: `NotificationsService.send` może dostarczać powiadomienia bezpośrednio po stronie wywołującego, worker zdarzeń zapisuje rekordy aplikacji i wysyła sygnały, a `titan-mailer` zapewnia osobnego, trwałego workera skrzynki wychodzącej (outbox) SMTP. Nie są to zamienne etapy jednego, automatycznie składanego potoku.

## Struktura {#shape}

| Ścieżka | Dane wejściowe | Wykonywana praca |
| --- | --- | --- |
| `NotificationsService.send` | Odbiorca `{ id }`, ładunek `{ type, title, message }`, opcje wysyłki | Opcjonalne sprawdzanie limitów, preferencji i routera, publikacja w transporcie oraz wywołania lokalnych kanałów |
| `NotificationPublisher` / worker zdarzeń | `NotificationEvent` z targetowaniem, `category`, `body`, `sourceApp` | Publikacja w strumieniu; jawnie uruchomiony worker rozwiązuje użytkowników, zapisuje dane i wysyła sygnały |
| Worker pocztowej skrzynki wychodzącej (outbox) | Nieprzezroczysty, trwały identyfikator dostarczenia | Rezerwuje rekord SQL, wysyła przez MailerService, zapisuje wynik i obsługuje ponowienia |

Szablony wymagają jawnego wywołania `TemplateEngine.render`. Worker zdarzeń nie instaluje dostawców SMTP, SMS ani push.

## Architektura {#architecture}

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

Ścieżka ze skrzynką wychodzącą (outbox) SMTP oddziela dostarczanie od żądań i zachowuje atomowość stanu biznesowego. Akceptacja przez serwer SMTP i zatwierdzenie transakcji SQL nadal nie mogą tworzyć jednej transakcji rozproszonej; udokumentowaną gwarancją dostarczania w warunkach odzyskiwania po awarii jest co najmniej jednokrotne dostarczenie (at-least-once).

## `AppModule` — producent (pod API) {#appmodule--producer-api-pod}

Moduł do bezpośredniego dostarczania w aplikacji (in-app):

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

Użyj dokładnego identyfikatora zarejestrowanego kanału `inApp`. Metoda `NotificationsService.send` używa domyślnie `defaultChannels`, gdy `options.channels` zostanie pominięte (możesz też przekazać `channels` jawnie w wywołaniu lub dostarczyć router). Jeśli wymagani są konsumenci transportu, zarejestruj ich jawnie i zweryfikuj potwierdzenia publikacji.

## Strona producenta — emitowanie powiadomienia {#producer-side--emitting-a-notification}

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

To wywołanie oczekuje na zakończenie ścieżki wysyłki, w tym wszystkich wywołań lokalnych kanałów. Sprawdź zwrócony status oraz wyniki dla poszczególnych kanałów; spełniona obietnica (resolved promise) nie oznacza dostarczenia do odbiorcy. Przed wybraniem identyfikatorów kanałów e-mail/SMS/push zarejestruj ich implementacje.

## Pod workera — konsumowanie i dostarczanie {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler,
workerOptions })` tworzy aliasy dla tokenów providerów aplikacji i rejestruje workera. Nie uruchamia jednak workera ani nie konfiguruje transportu komunikatów. Host wywołuje `start(rawRedis, options?)`; metoda `stop()` czeka maksymalnie dziesięć sekund na zakończenie pętli konsumpcji i nie anuluje dowolnych zadań aplikacji, które nadal działają.

Worker oczekuje rekordów `NotificationEvent` i wykonuje zapis przez dostarczony persister przed wysłaniem sygnału do klientów. Nie renderuje szablonów, nie wywołuje kanałów e-mail/SMS/push ani nie uruchamia polityk preferencji czy limitów szybkości (rate-limit) z serwisu producenta.

Występuje też luka przy uruchamianiu: worker tworzy swój strumień i grupę, ale nie rejestruje swojego wzorca strumienia w rejestrze aktywnych wzorców Rotif. Wydawca pomija niedopasowane wzorce, a jego wrapper ignoruje ten wynik. Nie traktuj połączenia `forWorker` i `NotificationPublisher` jako kompletnej konfiguracji dostarczania na pustym serwerze Redis. Zweryfikuj routing, grupę konsumentów, zapisany rekord oraz zachowanie ponowień na standardowej ścieżce aplikacji. Pakiet nie udostępnia obecnie jednej fabryki modułu, która ustanawiałaby cały ten kontrakt.

## Niestandardowy kanał — np. e-mail SMTP {#a-custom-channel--eg-smtp-email}

Dla protokołu SMTP użyj istniejącego pakietu [titan-mailer](../modules/mailer.mdx). `MailerEmailChannel` z `@omnitron-dev/titan-mailer/notifications` dopasowuje `MailerService` do rejestru kanałów. Do odroczonego, trwałego dostarczania użyj jego `MailDeliveryWorker` wraz ze skrzynką wychodzącą (outbox) aplikacji lub `PostgresMailOutbox`.

Klasy `AbstractEmailChannel`, `AbstractSMSChannel` oraz `AbstractPushChannel` z pakietu powiadomień stanowią punkty rozszerzeń. Opcjonalne zależności równorzędne (peer dependencies) biblioteki nie instalują dostawców dla SendGrid, SES, Twilio, FCM ani APNS. Niestandardowy kanał musi samodzielnie zarządzać inicjalizacją swojego transportu, obsługą błędów i zamykaniem; sama rejestracja nie zapewnia trwałej transakcji ponowień.

## Uwagi dotyczące połączeń między modułami {#cross-module-wiring-notes}

| Obszar | Rzeczywisty właściciel |
| --- | --- |
| Sprawdzanie preferencji i limitów | Ścieżka `NotificationsService.send`; porty aplikacji workera zdarzeń wymagają własnej polityki |
| Renderowanie | Wywołujący uruchamia `TemplateEngine`; `send` przyjmuje już wyrenderowany ładunek |
| Dostarczanie kanałami | Zarejestrowany kanał wywoływany w `send`; do pracy odroczonej wymagany jest osobny konsument lub skrzynka wychodząca (outbox) |
| Start/stop workera | Host wywołuje jawne metody, przekazując klienta Redis będącego własnością wywołującego |
| Kontrola kondycji (Health) | Rozwiąż token `NOTIFICATIONS_HEALTH` i zarejestruj go jawnie w HealthService |
| Tematy cyklu życia | Opcjonalny `titan-events`; odrębne od tematów transportowych Rotif |
| Ponowienia i DLQ | Zależne od transportu; worker zdarzeń potwierdza zatrute wiadomości (poison messages) po osiągnięciu `maxDeliveries`, zamiast współdzielić politykę DLQ z Rotif |
| Planowanie (Scheduling) | `RotifTransport` odracza pełną wysyłkę (w tym lokalne kanały) za pomocą `scheduledDelivery`; transporty bez `scheduledDelivery` odrzucają przyszłe zaplanowane wysyłki, gdy skonfigurowane są kanały lokalne |

## Lista kontrolna przed wdrożeniem na produkcję {#production-checklist}

- Wybierz jeden kontrakt wiadomości i prześledź producenta, routing, konsumenta oraz wynik końcowy.
- Przetestuj działanie na pustej instancji Redis, aby wcześniejsze rejestracje wzorców nie maskowały braków w konfiguracji.
- Zarejestruj dokładne identyfikatory kanałów oraz wymagane konkretne implementacje.
- Utrzymuj politykę preferencji i trwałe ponowienia w warstwie, która faktycznie realizuje dostarczanie.
- Skonfiguruj retencję dla wybranej ścieżki: domyślne wartości workera zdarzeń różnią się od ogólnych ustawień Rotif/DLQ.
- Monitoruj oddzielnie wyniki oczekujące, zakończone niepowodzeniem i zaakceptowane; nie utożsamiaj akceptacji przez brokera z dostarczeniem do skrzynki odbiorczej.
- Zatrzymaj przyjmowanie nowych zadań i rozlicz bieżące prace przed zamknięciem zależności.

## Zobacz także {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — pełna dokumentacja referencyjna
- [`titan-events`](../modules/events.mdx) — zdarzenia wewnątrzprocesowe emitowane przez producenta
- [`titan-ratelimit`](../modules/ratelimit.mdx) — alternatywny backend limitowania szybkości (rate-limit)
- [`titan-redis`](../modules/redis.mdx) — warstwa, na której działa transport Rotif
