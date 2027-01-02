---
sidebar_position: 4
id: "es/titan/application/health"
slug: "/es/docs/titan/application/health"
title: "Estado de salud"
description: "Supervivencia, preparación y agregación basada en indicadores."
locale: "es"
canonicalId: "titan/application/health"
canonicalSha256: "9c70ad52ba92683a"
---

# Estado de salud {#health}

Una aplicación Titan reporta tres señales independientes:

| Señal                         | Pregunta que responde                                                  | Qué significa un fallo                       |
| ----------------------------- | ---------------------------------------------------------------------- | -------------------------------------------- |
| **Supervivencia (Liveness)**  | ¿El proceso está vivo y responde?                                      | Reiniciarme                                  |
| **Preparación (Readiness)**   | ¿Debería el balanceador de carga enviarme tráfico en este momento?     | Sacarme de la rotación, dejarme en ejecución |
| **Saludable (Healthy)**       | ¿Están funcionando actualmente todas las dependencias de las que dependo? | Investigar; posiblemente servicio degradado  |

El kernel expone directamente un resumen agregado: `app.health()`
devuelve un `IHealthStatus` que combina el estado de salud de cada
módulo registrado, y `app.checkHealth(moduleName)` devuelve el estado de
un solo módulo. El registro de indicadores más completo y las sondas HTTP
provienen del módulo del ecosistema [`titan-health`](../modules/health).

## Lectura del estado de salud desde dentro de la aplicación {#reading-health-from-inside-the-app}

`titan-health` incluye un `HealthService` y registra indicadores con la
aplicación. Inyéctalo donde necesites consultar el estado de salud agregado:

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HEALTH_SERVICE_TOKEN, type HealthService }
  from '@omnitron-dev/titan-health';

@Service({ name: 'Admin' })
class AdminService {
  constructor(@Inject(HEALTH_SERVICE_TOKEN) private readonly health: HealthService) {}

  @Public()
  async status() {
    return this.health.check();
  }
}
```

La estructura exacta del valor de retorno y los nombres de los tokens se
encuentran en el paquete `titan-health` — consulta su código fuente para
conocer la API canónica.

## Indicadores {#indicators}

Un *indicador* responde a la pregunta «¿está saludable esta dependencia?».
El agregador recopila indicadores de las fuentes registradas y los combina
con una regla en la que prevalece el peor estado:

| Composición                            | Resultado   |
| -------------------------------------- | ----------- |
| Todos `healthy`                        | `healthy`   |
| Alguno `degraded`, ninguno `unhealthy` | `degraded`  |
| Alguno `unhealthy`                     | `unhealthy` |

`degraded` informa una advertencia; `unhealthy` informa una comprobación
fallida. La preparación (readiness) decide si la aplicación puede atender
una carga de trabajo en particular. Un fallo operativo no debe convertirse
en una advertencia solo porque otras comprobaciones pasen, y una
advertencia debe permanecer visible cuando la preparación permita el tráfico.

## Cómo agregar un indicador {#adding-an-indicator}

La interfaz del indicador y el asistente de registro viven en
`titan-health`. Por lo general:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator } from '@omnitron-dev/titan-health';

@Injectable()
export class StripeHealth implements IHealthIndicator {
  // Required. `registerIndicator` throws BadRequest without it —
  // it is also the key the indicator is reported under.
  readonly name = 'stripe';

  constructor(private readonly stripe: Stripe) {}

  async check() {
    try {
      await this.stripe.balance.retrieve();
      return { status: 'healthy' as const };
    } catch (e) {
      return {
        status:  'degraded' as const,
        details: { error: String(e) },
      };
    }
  }
}
```

Luego regístralo. Existen dos vías, y no son equivalentes:

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

El arreglo `indicators` construye las instancias **sin argumentos**
(`new IndicatorClass()`), por lo que `StripeHealth` registrado de esa manera
obtendría `stripe === undefined` y fallaría en su primera comprobación en
lugar de hacerlo al registrarse. Úsalo para indicadores que no necesiten
nada; resuelve los demás desde DI y entrega la instancia.

## Supervivencia frente a preparación {#liveness-vs-readiness}

El kernel separa estas señales de manera intencionada. Dos escenarios hacen
que esta distinción sea importante:

- **Inicio lento** — tu aplicación está viva (supervivencia ✓), pero aún
  está calentando las cachés y conectándose a las dependencias
  (preparación ✗). El orquestador debe mantener el proceso en ejecución,
  pero sin enviarle tráfico todavía.
- **Fallo transitorio de una dependencia** — tu aplicación está viva
  (supervivencia ✓) y podría servir respuestas en caché (preparación ✓),
  pero Stripe está caído (saludable ✗). El orquestador debe mantener el
  flujo de tráfico; el sistema de monitoreo debe emitir una alerta.

Si fusionas estas señales en una sola, el orquestador reiniciará tu
aplicación (algo bueno → algo malo) cada vez que una dependencia tenga una
interrupción breve.

## Origen de los datos durante el desarrollo {#data-origin-during-development}

La ejecución desde el árbol de trabajo y una versión inmutable instalada
proporcionan evidencias de origen diferentes. Un proceso en ejecución o
una sonda de salud exitosa no demuestran que los datos provengan de un
artefacto verificado. Informa el origen por separado de la disponibilidad
de la base de datos, el transporte y los workers.

Haz explícita la política de preparación de la aplicación. Una carga de
trabajo que requiera productores verificados debe rechazar de forma
predeterminada la falta de evidencia de origen. Un stack de desarrollo
local puede permitir explícitamente la preparación operativa mientras
conserva una advertencia de origen. Esa decisión no debe alterar la
procedencia persistida, reetiquetar registros antiguos ni admitir
observaciones no verificadas para consumidores que requieran datos
verificados. No infieras esta excepción únicamente a partir del nombre de
un proyecto o de una variable de entorno faltante.

Preserva la severidad de las comprobaciones en todos los adaptadores: una
advertencia sigue siendo una advertencia en la salud del proceso, la CLI y
Console; cualquier dependencia que realmente haya fallado sigue siendo un
fallo. Documenta qué puede usar un operador en ese momento, qué evidencia
falta y qué resolvería la advertencia. Prueba ambas políticas mediante el
cargador de configuración real y el adaptador compartido de salud del
proceso.

## Rutas de sonda {#probe-routes}

`@omnitron-dev/titan-health` **no** monta por sí mismo rutas HTTP
`/healthz` o `/readyz` — expone el servicio Netron RPC `Health@1.0.0`
(`live()`, `ready()`, `check()`, etc.). El transporte HTTP de Netron
expone por separado un endpoint integrado `GET /health`. Para exponer
sondas HTTP de Kubernetes en `/healthz` y `/readyz`, monta rutas HTTP
propias del host que deleguen en `HealthService` (`healthService.live()`
y `healthService.ready()`) y mapeen el estado a HTTP `200` / `503`.

Para Kubernetes (ejemplo una vez que tu host expone esas rutas):

```yaml
livenessProbe:
  httpGet: { path: /healthz, port: 3000 }
  initialDelaySeconds: 5
  periodSeconds: 10

readinessProbe:
  httpGet: { path: /readyz, port: 3000 }
  initialDelaySeconds: 0
  periodSeconds: 3
```

## Apagado programático en estado no saludable {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()` devuelve el `IHealthStatus` agregado
(`{ status, message?, modules?, details? }`); `app.checkHealth(name)`
devuelve el estado de un único módulo. Ten en cuenta que `HealthCheck`
(`'health:check'`) es un evento reservado que el kernel no emite por sí
solo — ejecuta las comprobaciones de salud llamando a `app.health()`
(por ejemplo, desde una sonda de preparación o un intervalo), y no
suscribiéndote a él. Este patrón es poco frecuente — por lo general
querrás que la sonda de preparación gestione esto de forma transparente —,
pero está disponible cuando lo necesites.

## Antipatrones {#anti-patterns}

- **Trabajo pesado en los indicadores.** Los indicadores se invocan con
  frecuencia (cada pocos segundos para las sondas de preparación). Deben
  ser comprobaciones ligeras, no pruebas de integración completas.
- **Tratar cada dependencia como crítica.** La mayoría de las
  dependencias deben degradar el servicio, no provocar un fallo. Que una
  caché esté caída no significa que no puedas atender solicitudes;
  significa que las atiendes más lento.
- **Ignorar la supervivencia (liveness).** Un proceso que ha entrado en
  interbloqueo (deadlock) pero sigue respondiendo a la comprobación de
  supervivencia no será reiniciado. La comprobación de supervivencia debe
  ejercitar una parte suficiente de la ruta de solicitudes como para
  detectar un bucle de eventos bloqueado.
