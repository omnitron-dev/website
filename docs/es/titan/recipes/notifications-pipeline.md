---
sidebar_position: 5
id: "es/titan/recipes/notifications-pipeline"
slug: "/es/docs/titan/recipes/notifications-pipeline"
title: "Pipeline de notificaciones"
description: "Distingue entre entrega por canal local, workers de eventos de notificación y bandejas de salida de correo durables."
locale: "es"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "26b65c1f0272e43c"
---

# Pipeline de notificaciones {#notifications-pipeline}

El paquete expone varias rutas de notificación con contratos diferentes. Elige
una de forma explícita: `NotificationsService.send` puede realizar la entrega en el
llamador, el worker de eventos persiste y señaliza registros de aplicación, y
`titan-mailer` proporciona un worker independiente de bandeja de salida SMTP
durable. No son etapas intercambiables de un pipeline ensamblado automáticamente.

## Estructura {#shape}

| Ruta | Entrada | Trabajo realizado |
| --- | --- | --- |
| `NotificationsService.send` | Destinatario `{ id }`, payload `{ type, title, message }`, opciones de envío | Comprobaciones opcionales de tasa/preferencias/enrutador, publicación en el transporte y llamadas a canales locales |
| `NotificationPublisher` / worker de eventos | `NotificationEvent` con segmentación, `category`, `body`, `sourceApp` | Publicación en stream; el worker explícito resuelve usuarios, persiste y señaliza |
| Worker de bandeja de salida de correo | ID de entrega durable opaco | Reclama el registro SQL, envía mediante MailerService, registra el resultado y reintenta |

Las plantillas requieren una llamada explícita a `TemplateEngine.render`. El worker
de eventos no instala proveedores SMTP, SMS ni push.

## Arquitectura {#architecture}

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

La ruta de bandeja de salida SMTP separa la entrega de las solicitudes y preserva
la atomicidad del estado de negocio. La aceptación SMTP y el commit SQL siguen sin
poder formar una única transacción distribuida; la garantía de entrega documentada
es de al menos una vez ante recuperación.

## `AppModule` — productor (pod de API) {#appmodule--producer-api-pod}

Un módulo para entrega directa dentro de la aplicación:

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

Usa el ID de canal registrado exacto `inApp`. `NotificationsService.send` recurre
a `defaultChannels` cuando se omite `options.channels` (o pasa `channels`
explícitamente en la llamada / proporciona un enrutador). Si se requieren
consumidores de transporte, regístralos explícitamente y verifica los acuses de
recibo de publicación.

## Lado del productor — emitir una notificación {#producer-side--emitting-a-notification}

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

Esto espera a la ruta de envío, incluidas las llamadas a canales locales.
Inspecciona el estado devuelto y los resultados por canal; una promesa resuelta
no equivale a la entrega al destinatario. Registra las implementaciones de correo
electrónico/SMS/push antes de seleccionar esos ID de canal.

## Pod del worker — consumir y entregar {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler,
workerOptions })` crea alias para los tokens de proveedor de la aplicación y
registra el worker. No inicia el worker ni configura un transporte de mensajería.
El host llama a `start(rawRedis, options?)`; `stop()` espera como máximo diez
segundos a que termine el bucle de consumo y no cancela el trabajo arbitrario de
la aplicación que siga ejecutándose.

El worker espera registros `NotificationEvent` y escribe a través del persister
proporcionado antes de señalizar a los clientes. No renderiza plantillas, no llama
a canales de correo electrónico/SMS/push ni invoca las políticas de preferencias o
límite de tasa del servicio productor.

También existe una brecha de arranque: el worker crea su stream/grupo, pero no
registra su patrón de stream en el registro de patrones activos de Rotif. El
publicador omite los patrones sin coincidencia y su envoltorio ignora ese
resultado. No consideres `forWorker` más `NotificationPublisher` como una
configuración de entrega completa en un servidor Redis vacío. Verifica el
enrutamiento, el grupo de consumidores, el registro almacenado y el
comportamiento de reintento a través de la ruta ordinaria de la aplicación.
Actualmente, el paquete no proporciona una única fábrica de módulos que
establezca todo este contrato.

## Un canal personalizado — p. ej., correo SMTP {#a-custom-channel--eg-smtp-email}

Para SMTP usa el paquete existente [titan-mailer](../modules/mailer.mdx).
`MailerEmailChannel` de `@omnitron-dev/titan-mailer/notifications` adapta un
`MailerService` al registro de canales. Para entrega durable diferida, usa su
`MailDeliveryWorker` con una bandeja de salida de aplicación o `PostgresMailOutbox`.

`AbstractEmailChannel`, `AbstractSMSChannel` y `AbstractPushChannel` del paquete
de notificaciones son puntos de extensión. Las dependencias pares opcionales de
la biblioteca no instalan proveedores para SendGrid, SES, Twilio, FCM ni APNS. Un
canal personalizado debe hacerse cargo de la inicialización de su transporte,
los errores y el apagado; el registro por sí solo no proporciona una transacción
de reintento durable.

## Notas de cableado entre módulos {#cross-module-wiring-notes}

| Aspecto | Responsable real |
| --- | --- |
| Comprobaciones de preferencias y tasa | Ruta `NotificationsService.send`; los puertos de aplicación del worker de eventos necesitan su propia política |
| Renderizado | El llamador invoca `TemplateEngine`; `send` recibe el payload renderizado |
| Entrega por canal | Canal registrado invocado en `send`; se requiere un consumidor o bandeja de salida independiente para trabajo diferido |
| Inicio/parada del worker | El host llama a métodos explícitos con un cliente Redis propiedad del llamador |
| Salud | Resuelve `NOTIFICATIONS_HEALTH` y regístralo explícitamente en HealthService |
| Tópicos de ciclo de vida | `titan-events` opcional; distinto de los tópicos de transporte de Rotif |
| Reintentos y DLQ | Específico del transporte; el worker de eventos confirma los mensajes venenosos tras `maxDeliveries` en lugar de compartir la política DLQ de Rotif |
| Programación | `RotifTransport` difiere el envío completo (incluidos los canales locales) mediante `scheduledDelivery`; los transportes sin `scheduledDelivery` rechazan los envíos programados futuros cuando hay canales locales configurados |

## Lista de verificación para producción {#production-checklist}

- Selecciona un contrato de mensajes y traza el productor, el enrutamiento, el consumidor y el resultado final.
- Haz pruebas con una instancia de Redis vacía para que los registros de patrones preexistentes no oculten una configuración faltante.
- Registra los ID de canal exactos y las implementaciones concretas necesarias.
- Mantén la política de preferencias y los reintentos durables en la capa que realmente realiza la entrega.
- Configura la retención para la ruta elegida: los valores predeterminados del worker de eventos difieren de los ajustes generales de Rotif/DLQ.
- Observa por separado los resultados pendientes, fallidos y aceptados; no consideres la aceptación del bróker como entrega en la bandeja de entrada.
- Detén la admisión y contabiliza el trabajo pendiente antes de cerrar las dependencias.

## Consulta también {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — referencia completa
- [`titan-events`](../modules/events.mdx) — eventos en proceso que emite el productor
- [`titan-ratelimit`](../modules/ratelimit.mdx) — respaldo alternativo para limitación de tasa
- [`titan-redis`](../modules/redis.mdx) — el transporte Rotif se ejecuta sobre esto
