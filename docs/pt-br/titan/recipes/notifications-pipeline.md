---
sidebar_position: 5
id: "pt-br/titan/recipes/notifications-pipeline"
slug: "/pt-br/docs/titan/recipes/notifications-pipeline"
title: "Pipeline de notificações"
description: "Diferencie a entrega por canal local, os workers de eventos de notificação e as caixas de saída duráveis de e-mail."
locale: "pt-br"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "26b65c1f0272e43c"
---

# Pipeline de notificações {#notifications-pipeline}

O pacote expõe vários caminhos de notificação com contratos diferentes. Escolha um explicitamente: `NotificationsService.send` pode fazer a entrega diretamente no chamador, o worker de eventos persiste e sinaliza registros da aplicação, e o `titan-mailer` fornece um worker separado de caixa de saída SMTP durável. Eles não são estágios intercambiáveis de um pipeline montado automaticamente.

## Estrutura {#shape}

| Caminho | Entrada | Trabalho realizado |
| --- | --- | --- |
| `NotificationsService.send` | Destinatário `{ id }`, payload `{ type, title, message }`, opções de envio | Verificações opcionais de taxa/preferências/roteador, publicação no transporte e chamadas de canais locais |
| `NotificationPublisher` / worker de eventos | `NotificationEvent` com direcionamento, `category`, `body`, `sourceApp` | Publicação em stream; o worker explícito resolve usuários, persiste e sinaliza |
| Worker de caixa de saída de e-mail | ID opaco de entrega durável | Reivindica o registro SQL, envia via MailerService, registra o resultado e realiza novas tentativas |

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

O caminho de caixa de saída SMTP separa a entrega das requisições e preserva a atomicidade do estado de negócio. A aceitação SMTP e o commit SQL ainda não conseguem formar uma única transação distribuída; a garantia de entrega documentada é de pelo menos uma vez (at-least-once) sob recuperação.

## `AppModule` — produtor (pod de API) {#appmodule--producer-api-pod}

Um módulo para entrega direta no aplicativo (in-app):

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

Use o ID de canal registrado exato `inApp`. `NotificationsService.send` recorre a `defaultChannels` quando `options.channels` é omitido (ou passe `channels` explicitamente na chamada / forneça um roteador). Se consumidores de transporte forem necessários, registre-os explicitamente e verifique as confirmações de publicação.

## Lado do produtor — emitindo uma notificação {#producer-side--emitting-a-notification}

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

Isso aguarda o caminho de envio, incluindo quaisquer chamadas de canais locais. Inspecione o status retornado e os resultados por canal; uma promise resolvida não significa entrega ao destinatário. Registre as implementações de e-mail/SMS/push antes de selecionar esses IDs de canal.

## Pod do worker — consumindo e entregando {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler, workerOptions })` cria aliases para os tokens de provedores da aplicação e registra o worker. Ele não inicia o worker nem configura um transporte de mensageria. O host chama `start(rawRedis, options?)`; `stop()` aguarda no máximo dez segundos pelo loop de consumo e não cancela trabalhos arbitrários da aplicação que ainda estejam em execução.

O worker espera registros `NotificationEvent` e grava por meio do persister fornecido antes de sinalizar os clientes. Ele não renderiza templates, não chama canais de e-mail/SMS/push nem invoca as políticas de preferências ou limite de taxa (rate-limit) do serviço produtor.

Há também uma lacuna na inicialização: o worker cria seu stream/grupo, mas não registra seu padrão de stream no registro de padrões ativos do Rotif. O publicador ignora padrões sem correspondência e seu wrapper descarta esse resultado. Não trate `forWorker` combinado com `NotificationPublisher` como uma configuração de entrega completa em um servidor Redis vazio. Verifique o roteamento, o grupo de consumidores, o registro armazenado e o comportamento de novas tentativas pelo caminho normal da aplicação. Atualmente, o pacote não fornece nenhuma fábrica de módulo única que estabeleça todo esse contrato.

## Um canal personalizado — ex.: e-mail SMTP {#a-custom-channel--eg-smtp-email}

Para SMTP, use o pacote existente [titan-mailer](../modules/mailer.mdx). `MailerEmailChannel` de `@omnitron-dev/titan-mailer/notifications` adapta um `MailerService` ao registro de canais. Para entrega durável diferida, use o `MailDeliveryWorker` dele com uma caixa de saída da aplicação ou `PostgresMailOutbox`.

`AbstractEmailChannel`, `AbstractSMSChannel` e `AbstractPushChannel` do pacote de notificações são pontos de extensão. Dependências opcionais (peer dependencies) da biblioteca não instalam provedores para SendGrid, SES, Twilio, FCM ou APNS. Um canal personalizado deve ser responsável pela inicialização do seu transporte, tratamento de erros e encerramento; o registro por si só não fornece uma transação durável de novas tentativas.

## Notas de integração entre módulos {#cross-module-wiring-notes}

| Responsabilidade | Responsável efetivo |
| --- | --- |
| Verificações de preferências e taxa | Caminho `NotificationsService.send`; as portas da aplicação do worker de eventos precisam de sua própria política |
| Renderização | O chamador invoca `TemplateEngine`; `send` recebe o payload renderizado |
| Entrega por canal | O canal registrado é chamado em `send`; um consumidor/caixa de saída separado é necessário para trabalho diferido |
| Início/parada do worker | O host chama métodos explícitos com um cliente Redis pertencente ao chamador |
| Saúde (Health) | Resolva `NOTIFICATIONS_HEALTH` e registre-o explicitamente no HealthService |
| Tópicos de ciclo de vida | `titan-events` opcional; distinto dos tópicos de transporte do Rotif |
| Novas tentativas e DLQ | Específico do transporte; o worker de eventos confirma mensagens problemáticas (poison messages) após `maxDeliveries` em vez de compartilhar a política de DLQ do Rotif |
| Agendamento | `RotifTransport` adia o despacho completo (incluindo canais locais) via `scheduledDelivery`; transportes sem `scheduledDelivery` rejeitam envios agendados para o futuro quando canais locais estão configurados |

## Checklist de produção {#production-checklist}

- Selecione um contrato de mensagem e rastreie o produtor, o roteamento, o consumidor e o resultado final.
- Teste com uma instância vazia do Redis para que registros de padrões pré-existentes não ocultem configurações ausentes.
- Registre os IDs de canal exatos e as implementações concretas necessárias.
- Mantenha a política de preferências e as novas tentativas duráveis na camada que realmente executa a entrega.
- Defina a retenção para o caminho escolhido: os padrões do worker de eventos diferem das configurações gerais de Rotif/DLQ.
- Observe resultados pendentes, com falha e aceitos separadamente; não confunda a aceitação pelo broker com entrega na caixa de entrada.
- Interrompa a admissão e aguarde a conclusão dos trabalhos pendentes antes de fechar as dependências.

## Veja também {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — referência completa
- [`titan-events`](../modules/events.mdx) — eventos em processo que o produtor emite
- [`titan-ratelimit`](../modules/ratelimit.mdx) — alternativa de armazenamento para limite de taxa
- [`titan-redis`](../modules/redis.mdx) — base sobre a qual o transporte Rotif é executado
