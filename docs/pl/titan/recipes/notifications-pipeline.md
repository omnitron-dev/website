---
sidebar_position: 5
id: "pl/titan/recipes/notifications-pipeline"
slug: "/pl/docs/titan/recipes/notifications-pipeline"
title: "Potok powiadomień"
description: "Rozróżnij lokalne dostarczanie przez kanały, workery zdarzeń powiadomień i trwałe skrzynki wychodzące poczty."
locale: "pl"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "2b04b38af95a3724"
---

# Potok powiadomień {#notifications-pipeline}

Pakiet udostępnia kilka ścieżek powiadomień o różnych kontraktach. Wybierz jedną świadomie: metoda `NotificationsService.send` może dostarczać powiadomienia bezpośrednio po stronie wywołującego, worker zdarzeń utrwala rekordy aplikacji i wysyła sygnały, a `titan-mailer` zapewnia oddzielnego, trwałego workera skrzynki wychodzącej SMTP (outbox). Nie są to zamienne etapy automatycznie składanego potoku.

## Struktura {#shape}

| Ścieżka | Dane wejściowe | Wykonywana praca |
| --- | --- | --- |
| `NotificationsService.send` | Odbiorca `{ id }`, ładunek `{ type, title, message }`, opcje wysyłki | Opcjonalne sprawdzanie limitów, preferencji i routera, publikacja w transporcie oraz lokalne wywołania kanałów |
| `NotificationPublisher` / worker zdarzeń | `NotificationEvent` z targetowaniem oraz `category`, `body`, `sourceApp` | Publikacja do strumienia; jawny worker ustala użytkowników, utrwala rekordy i wysyła sygnały |
| Worker skrzynki wychodzącej poczty | Nieprzezroczysty, trwały identyfikator dostarczenia | Przejmuje rekord SQL, wysyła przez MailerService, zapisuje wynik i ponawia próby |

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

Ścieżka skrzynki wychodzącej SMTP oddziela dostarczanie od obsługi żądań i zachowuje atomowość stanu biznesowego. Przyjęcie wiadomości przez SMTP oraz zatwierdzenie transakcji SQL nadal nie mogą tworzyć jednej transakcji rozproszonej; udokumentowana gwarancja dostarczania w przypadku odtwarzania po awarii to co najmniej raz (at-least-once).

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

Użyj dokładnie identyfikatora kanału z rejestru: `inApp`. Deklaracja opcji obejmuje `defaultChannels`, ale `send` nie korzysta z tego ustawienia — przekaż kanały w wywołaniu albo dostarcz router. Jeśli wymagani są konsumenci transportu, dodaj ich jawnie do rejestru i zweryfikuj potwierdzenia publikacji.

## Po stronie producenta — wysyłanie powiadomienia {#producer-side--emitting-a-notification}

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

To wywołanie czeka na zakończenie ścieżki wysyłki, w tym wszystkich lokalnych wywołań kanałów. Sprawdzaj zwrócony status oraz wyniki dla poszczególnych kanałów — rozwiązana obietnica (Promise) nie oznacza jeszcze dostarczenia do odbiorcy. Przed wyborem identyfikatorów kanałów e-mail/SMS/push dodaj ich implementacje do rejestru.

## Pod workera — konsumpcja i dostarczanie {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler, workerOptions })` tworzy aliasy tokenów dostawców aplikacji i rejestruje worker. Nie uruchamia on workera ani nie konfiguruje transportu komunikatów. Host wywołuje `start(rawRedis, options?)`; metoda `stop()` czeka co najwyżej dziesięć sekund na zakończenie pętli konsumpcji i nie anuluje dowolnych wciąż działających zadań aplikacji.

Worker oczekuje rekordów `NotificationEvent` i zapisuje je przez przekazany persister przed wysłaniem sygnału do klientów. Nie renderuje szablonów, nie wywołuje kanałów e-mail/SMS/push ani nie uruchamia polityk preferencji i limitów po stronie usługi producenta.

Występuje też luka startowa: worker tworzy swój strumień i grupę, ale nie zapisuje wzorca strumienia w rejestrze aktywnych wzorców Rotif. Wydawca pomija niedopasowane wzorce, a jego wrapper ignoruje ten wynik. Nie traktuj połączenia `forWorker` i `NotificationPublisher` jako kompletnej konfiguracji dostarczania na pustym serwerze Redis. Zweryfikuj routing, grupę konsumentów, zapisany rekord oraz zachowanie podczas ponawiania, przechodząc przez standardową ścieżkę aplikacji. Pakiet nie udostępnia obecnie pojedynczej fabryki modułu, która ustanawiałaby cały ten kontrakt.

## Własny kanał — np. e-mail SMTP {#a-custom-channel--eg-smtp-email}

Do obsługi SMTP użyj istniejącego pakietu [titan-mailer](../modules/mailer.mdx). Klasa `MailerEmailChannel` z `@omnitron-dev/titan-mailer/notifications` dostosowuje `MailerService` do rejestru kanałów. Aby uzyskać odroczone, trwałe dostarczanie, użyj jej workera `MailDeliveryWorker` ze skrzynką wychodzącą aplikacji lub z `PostgresMailOutbox`.

Klasy `AbstractEmailChannel`, `AbstractSMSChannel` oraz `AbstractPushChannel` z pakietu powiadomień to punkty rozszerzeń. Opcjonalne zależności równorzędne (peer dependencies) nie instalują dostawców dla usług SendGrid, SES, Twilio, FCM ani APNS. Własny kanał musi samodzielnie zarządzać inicjalizacją transportu, obsługą błędów i zamykaniem; sama rejestracja nie zapewnia trwałej transakcji ponawiania.

## Uwagi dotyczące łączenia modułów {#cross-module-wiring-notes}

| Obszar | Rzeczywisty właściciel |
| --- | --- |
| Preferencje i kontrola limitów | Ścieżka `NotificationsService.send`; porty aplikacji po stronie workera zdarzeń wymagają własnej polityki |
| Renderowanie | Wywołujący uruchamia `TemplateEngine`; `send` przyjmuje już wyrenderowany ładunek |
| Dostarczanie przez kanały | Kanał z rejestru wywoływany w `send`; praca odroczona wymaga osobnego konsumenta lub skrzynki wychodzącej |
| Uruchamianie i zatrzymywanie workera | Host wywołuje jawne metody z klientem Redis należącym do wywołującego |
| Kontrola sprawności (health) | Rozwiąż `NOTIFICATIONS_HEALTH` i jawnie dodaj go do rejestru w HealthService |
| Tematy cyklu życia | Opcjonalny `titan-events`; odrębny od tematów transportowych Rotif |
| Ponawianie i DLQ | Zależy od transportu; worker zdarzeń potwierdza wadliwe komunikaty (poison messages) po `maxDeliveries`, zamiast współdzielić politykę DLQ Rotif |
| Planowanie (scheduling) | Opóźnia publikację w transporcie; lokalne kanały w `send` nadal uruchamiają się natychmiast |

## Lista kontrolna dla produkcji {#production-checklist}

- Wybierz jeden kontrakt komunikatów i prześledź producenta, routing, konsumenta oraz wynik końcowy.
- Testuj na pustej instancji Redis, aby wcześniejsze wpisy wzorców w rejestrze nie ukryły brakującej konfiguracji.
- Wpisz do rejestru dokładne identyfikatory kanałów i wymagane konkretne implementacje.
- Utrzymuj politykę preferencji oraz trwałe ponawianie w tej warstwie, która faktycznie realizuje dostarczanie.
- Ustaw retencję dla wybranej ścieżki: domyślne wartości workera zdarzeń różnią się od ogólnych ustawień Rotif i DLQ.
- Monitoruj osobno wyniki oczekujące, nieudane oraz zaakceptowane; nie nazywaj przyjęcia komunikatu przez broker dostarczeniem do skrzynki odbiorczej.
- Zatrzymaj przyjmowanie nowych zadań i rozlicz niezakończone zadania przed zamknięciem zależności.

## Zobacz także {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — pełna dokumentacja referencyjna
- [`titan-events`](../modules/events.mdx) — zdarzenia wewnątrzprocesowe emitowane przez producenta
- [`titan-ratelimit`](../modules/ratelimit.mdx) — alternatywne zaplecze limitowania (rate limiting)
- [`titan-redis`](../modules/redis.mdx) — na nim działa transport Rotif
