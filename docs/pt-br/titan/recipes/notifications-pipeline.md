---
sidebar_position: 5
id: "pt-br/titan/recipes/notifications-pipeline"
slug: "/pt-br/docs/titan/recipes/notifications-pipeline"
title: "Pipeline de notificações"
description: "Distinga a entrega local por canal, workers de eventos de notificação e outboxes duráveis de e-mail."
locale: "pt-br"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "2b04b38af95a3724"
---

# Pipeline de notificações {#notifications-pipeline}

O pacote expõe vários caminhos de notificação com contratos diferentes. Escolha um explicitamente: `NotificationsService.send` pode entregar no chamador, o worker de eventos persiste e sinaliza registros da aplicação, e o `titan-mailer` fornece um worker separado de outbox SMTP durável. Eles não são estágios intercambiáveis de um pipeline montado automaticamente.

## Formato {#shape}

| Caminho | Entrada | Trabalho executado |
| --- | --- | --- |
| `NotificationsService.send` | Destinatário `{ id }`, payload `{ type, title, message }`, opções de envio | Verificações opcionais de taxa/preferências/roteador, publicação no transporte e chamadas locais de canal |
| `NotificationPublisher` / worker de eventos | `NotificationEvent` com direcionamento, `category`, `body`, `sourceApp` | Publicação em stream; o worker explícito resolve usuários, persiste e sinaliza |
| Worker de outbox de e-mail | ID opaco de entrega durável | Reivindica o registro SQL, envia via MailerService, registra o resultado e faz retentativas |

Os templates exigem uma chamada explícita a `TemplateEngine.render`. O worker de eventos não instala provedores de SMTP, SMS ou push.

## Arquitetura {#architecture}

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

O caminho de outbox SMTP separa a entrega das requisições e preserva a atomicidade do estado de negócio. A aceitação SMTP e o commit SQL ainda não conseguem formar uma única transação distribuída; a garantia de entrega documentada é de pelo menos uma vez (at-least-once) sob recuperação.

## `AppModule` — produtor (pod de API) {#appmodule--producer-api-pod}

Um módulo para entrega direta no aplicativo:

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

Use o ID exato de canal registrado `inApp`. `defaultChannels` é declarado nas opções, mas não é consumido por `send`; passe os canais na chamada ou forneça um roteador. Se consumidores de transporte forem necessários, registre-os explicitamente e verifique as confirmações de publicação.

## Lado do produtor — emitindo uma notificação {#producer-side--emitting-a-notification}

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

Isso aguarda o caminho de envio, incluindo quaisquer chamadas locais de canal. Inspecione o status retornado e os resultados por canal; uma promise resolvida não significa entrega ao destinatário. Registre as implementações de e-mail/SMS/push antes de selecionar esses IDs de canal.

## Pod do worker — consumindo e entregando {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler, workerOptions })` cria aliases para os tokens de provedor da aplicação e registra o worker. Ele não inicia o worker nem configura um transporte de mensageria. O host chama `start(rawRedis, options?)`; `stop()` aguarda no máximo dez segundos pelo loop de consumo e não cancela trabalho arbitrário da aplicação que ainda esteja em execução.

O worker espera registros `NotificationEvent` e grava por meio do persister fornecido antes de sinalizar os clientes. Ele não renderiza templates, não chama canais de e-mail/SMS/push nem invoca as políticas de preferências ou de limite de taxa do serviço produtor.

Há também uma lacuna na inicialização: o worker cria seu stream/grupo, mas não registra seu padrão de stream no registro de padrões ativos do Rotif. O publicador ignora padrões sem correspondência e seu wrapper descarta esse resultado. Não trate `forWorker` combinado com `NotificationPublisher` como uma configuração completa de entrega em um servidor Redis vazio. Verifique o roteamento, o grupo de consumidores, o registro armazenado e o comportamento de retentativa pelo caminho normal da aplicação. Atualmente, o pacote não fornece nenhuma fábrica de módulo única que estabeleça todo esse contrato.

## Um canal personalizado — ex.: e-mail SMTP {#a-custom-channel--eg-smtp-email}

Para SMTP, use o pacote existente [titan-mailer](../modules/mailer.mdx). `MailerEmailChannel` de `@omnitron-dev/titan-mailer/notifications` adapta um `MailerService` ao registro de canais. Para entrega durável adiada, use seu `MailDeliveryWorker` com uma outbox da aplicação ou `PostgresMailOutbox`.

As classes `AbstractEmailChannel`, `AbstractSMSChannel` e `AbstractPushChannel` do pacote de notificações são pontos de extensão. Dependências opcionais (peer dependencies) de bibliotecas não instalam provedores para SendGrid, SES, Twilio, FCM ou APNS. Um canal personalizado deve gerenciar sua própria inicialização de transporte, erros e encerramento; o registro por si só não fornece uma transação de retentativa durável.

## Notas de integração entre módulos {#cross-module-wiring-notes}

| Responsabilidade | Responsável real |
| --- | --- |
| Verificações de preferências e taxa | Caminho `NotificationsService.send`; as portas de aplicação do worker de eventos precisam de sua própria política |
| Renderização | O chamador invoca `TemplateEngine`; `send` recebe o payload renderizado |
| Entrega por canal | Canal registrado chamado em `send`; um consumidor/outbox separado é necessário para trabalho adiado |
| Início/parada do worker | O host chama métodos explícitos com um cliente Redis pertencente ao chamador |
| Saúde | Resolva `NOTIFICATIONS_HEALTH` e registre-o explicitamente no HealthService |
| Tópicos de ciclo de vida | `titan-events` opcional; distinto dos tópicos de transporte do Rotif |
| Retentativa e DLQ | Específico do transporte; o worker de eventos confirma mensagens problemáticas após `maxDeliveries` em vez de compartilhar a política de DLQ do Rotif |
| Agendamento | Atrasa a publicação no transporte; canais locais em `send` ainda são executados imediatamente |

## Lista de verificação de produção {#production-checklist}

- Selecione um contrato de mensagem e rastreie o produtor, o roteamento, o consumidor e o resultado final.
- Teste com uma instância vazia do Redis para que registros de padrões pré-existentes não ocultem configurações ausentes.
- Registre os IDs exatos dos canais e as implementações concretas necessárias.
- Mantenha a política de preferências e as retentativas duráveis na camada que realmente realiza a entrega.
- Defina a retenção para o caminho escolhido: os padrões do worker de eventos diferem das configurações gerais de Rotif/DLQ.
- Observe separadamente os resultados pendentes, com falha e aceitos; não confunda a aceitação pelo broker com entrega na caixa de entrada.
- Interrompa a admissão e contabilize o trabalho pendente antes de encerrar as dependências.

## Veja também {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — referência completa
- [`titan-events`](../modules/events.mdx) — eventos em processo emitidos pelo produtor
- [`titan-ratelimit`](../modules/ratelimit.mdx) — suporte alternativo de limitação de taxa
- [`titan-redis`](../modules/redis.mdx) — o transporte do Rotif é executado sobre este pacote
