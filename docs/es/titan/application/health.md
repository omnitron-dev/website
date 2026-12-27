---
sidebar_position: 4
id: "es/titan/application/health"
slug: "/es/docs/titan/application/health"
title: "Estado de salud"
description: "Supervivencia, disponibilidad y agregación basada en indicadores."
locale: "es"
canonicalId: "titan/application/health"
canonicalSha256: "c5d16fd9d6df0f12"
---

# Estado de salud {#health}

Una aplicación Titan informa tres señales independientes:

| Señal                          | Pregunta que responde                                           | Qué significa un fallo                       |
| ------------------------------ | --------------------------------------------------------------- | -------------------------------------------- |
| **Supervivencia (Liveness)**   | ¿El proceso está vivo y responde?                               | Reiniciarme                                  |
| **Disponibilidad (Readiness)** | ¿Debería el balanceador de carga enviarme tráfico ahora mismo?  | Sacarme de la rotación, dejarme en ejecución |
| **Salud (Healthy)**            | ¿Funciona actualmente cada dependencia de la que dependo?       | Investigar; posible servicio degradado       |

El kernel expone directamente un resumen agregado: `app.health()`
devuelve un `IHealthStatus` que combina el estado de salud de cada
módulo registrado, y `app.checkHealth(moduleName)` devuelve el estado de
un módulo. El registro de indicadores más completo y las sondas HTTP
provienen del módulo del ecosistema
[`titan-health`](../modules/health).

## Leer el estado de salud desde dentro de la aplicación {#reading-health-from-inside-the-app}

`titan-health` incluye un `HealthService` y registra indicadores en la
aplicación. Inyéctalo donde necesites leer el estado de salud agregado:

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

La estructura exacta del valor devuelto y los nombres de los tokens se
encuentran en el paquete `titan-health`; consulta su código fuente para
conocer la API canónica.

## Indicadores {#indicators}

Un *indicador* responde a «¿está saludable esta dependencia?». El
agregador recopila indicadores de las fuentes registradas y los combina
con una regla donde prevalece el peor estado:

| Composición                            | Resultado   |
| -------------------------------------- | ----------- |
| Todos `healthy`                        | `healthy`   |
| Alguno `degraded`, ninguno `unhealthy` | `degraded`  |
| Alguno `unhealthy`                     | `unhealthy` |

`degraded` informa una advertencia; `unhealthy` informa una comprobación
fallida. La disponibilidad (readiness) decide si la aplicación puede
atender una carga de trabajo concreta. Un fallo operativo no debe
convertirse en una advertencia solo porque otras comprobaciones pasen, y
una advertencia debe seguir siendo visible cuando la disponibilidad
permite el tráfico.

## Añadir un indicador {#adding-an-indicator}

La interfaz del indicador y el helper de registro se encuentran en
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

Luego regístralo. Hay dos vías y no son equivalentes:

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

El arreglo `indicators` construye instancias **sin argumentos**
(`new IndicatorClass()`), por lo que `StripeHealth` registrado de esa
forma recibiría `stripe === undefined` y fallaría en su primera
comprobación en lugar de hacerlo al registrarse. Úsalo para indicadores
que no necesiten nada; resuelve los demás desde el contenedor de DI y
entrega la instancia.

## Supervivencia frente a disponibilidad {#liveness-vs-readiness}

El kernel separa estas señales de forma intencionada. Dos escenarios
hacen que la distinción sea importante:

- **Arranque lento**: tu aplicación está viva (supervivencia ✓), pero
  sigue calentando cachés y conectándose a las dependencias
  (disponibilidad ✗). El orquestador debe mantener el proceso en
  ejecución, pero aún no enviar tráfico.
- **Fallo transitorio de una dependencia**: tu aplicación está viva
  (supervivencia ✓) y podría servir respuestas en caché (disponibilidad
  ✓), pero Stripe está caído (salud ✗). El orquestador debe mantener el
  flujo de tráfico; el sistema de monitorización debe emitir una alerta.

Si colapsas estas señales en una sola, el orquestador reiniciará tu
aplicación (algo bueno → algo malo) cuando una dependencia tenga un
problema temporal.

## Origen de los datos durante el desarrollo {#data-origin-during-development}

La ejecución sobre el árbol de trabajo y una versión inmutable instalada
proporcionan evidencia de origen diferente. Un proceso en ejecución o una
sonda de salud exitosa no demuestra que los datos provengan de un
artefacto verificado. Informa el origen por separado de la disponibilidad
de la base de datos, el transporte y los workers.

Haz explícita la política de disponibilidad de la aplicación. Una carga
de trabajo que requiera productores verificados debe rechazar por
defecto la ausencia de evidencia de origen. Una pila de desarrollo local
puede permitir explícitamente la disponibilidad operativa mientras
conserva una advertencia de origen. Esa elección no debe cambiar la
procedencia persistida, reetiquetar registros antiguos ni admitir
observaciones no verificadas en consumidores que requieran datos
verificados. No infieras esta excepción únicamente a partir del nombre de
un proyecto o de la ausencia de una variable de entorno.

Conserva la gravedad de las comprobaciones en cada adaptador: una
advertencia sigue siendo una advertencia en la salud del proceso, la CLI
y Console; cualquier dependencia realmente fallida sigue siendo un fallo.
Documenta qué puede usar un operador ahora, qué evidencia falta y qué
haría desaparecer la advertencia. Prueba ambas políticas mediante el
cargador de configuración real y el adaptador compartido de salud del
proceso.

## Rutas de sondas {#probe-routes}

Cuando `titan-health` se carga con su soporte para sondas HTTP, expone
rutas que mapean a las tres señales (normalmente `/healthz`, `/readyz`,
además de una variante JSON detallada). Los nombres de ruta exactos y
los códigos de estado se configuran por proyecto; consulta
`titan-health`.

Para Kubernetes (ejemplo):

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

## Apagado programático cuando no está saludable {#programmatic-shutdown-on-unhealthy}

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
mismo: impulsa las comprobaciones de salud llamando a `app.health()`
(por ejemplo, desde una sonda de disponibilidad o un intervalo), no
suscribiéndote a él. Este patrón es poco frecuente —por lo general
querrás que la sonda de disponibilidad gestione esto de forma
transparente—, pero está disponible cuando lo necesitas.

## Antipatrones {#anti-patterns}

- **Trabajo pesado en los indicadores.** Los indicadores se llaman con
  frecuencia (cada pocos segundos para las sondas de disponibilidad).
  Deben ser comprobaciones ligeras, no pruebas de integración
  completas.
- **Tratar cada dependencia como crítica.** La mayoría de las
  dependencias deberían degradarse, no fallar. Que una caché esté caída
  no significa que no puedas atender peticiones; significa que las
  atiendes más lento.
- **Ignorar la supervivencia.** Un proceso que ha entrado en bloqueo
  mutuo (deadlock) pero sigue respondiendo a la sonda de supervivencia
  no se reiniciará. La sonda de supervivencia debe ejercitar suficiente
  parte de la ruta de petición como para detectar un bucle de eventos
  bloqueado.
