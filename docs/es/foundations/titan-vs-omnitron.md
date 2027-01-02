---
sidebar_position: 4
id: "es/foundations/titan-vs-omnitron"
slug: "/es/docs/foundations/titan-vs-omnitron"
title: "Titan frente a Omnitron"
description: "Titan se ejecuta de forma independiente. Omnitron es una plataforma opcional de nivel superior construida encima."
locale: "es"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "d88e485425a78122"
---

# Titan frente a Omnitron {#titan-vs-omnitron}

Estas son **dos capas distintas**. La mayoría de los proyectos utilizan **Titan
por sí solo**: es un framework de backend completo. **Omnitron es
opcional**: una plataforma de nivel superior que supervisa, despliega
y opera muchas aplicaciones Titan en conjunto.

Esta página traza la línea con precisión para que sepas qué instalar
y qué omitir.

## De un vistazo {#at-a-glance}

```mermaid
flowchart TB
  subgraph Titan["Titan — backend framework (always)"]
    direction LR
    App["Application.create(module)"]
    DI[Nexus DI container]
    Net[Netron RPC<br/>HTTP / WS / TCP / Unix]
    Lif[Lifecycle hooks]
    Mods[Modules: auth, cache, db, ...]
  end

  subgraph Omnitron["Omnitron — supervisor + control plane (opt-in)"]
    direction LR
    Daemon[Long-running daemon]
    CLI[75+ CLI commands]
    Console[Web console]
    Infra[Declarative infra provisioning]
    Cluster[Cluster + fleet]
    MCP[MCP server for AI agents]
  end

  Titan -. you can use this alone .-> Run1[node dist/index.js]
  Titan --> Omnitron
  Omnitron --> Run2[omnitron up — supervises N Titan apps]

  classDef titan fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  classDef omni fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  class Titan titan
  class Omnitron omni
```

**Titan = el entorno de ejecución.** Construye un backend, expón RPC y ejecútalo.

**Omnitron = el operador.** Supervisa muchos backends y proporciona
la interfaz de operador (UI / CLI / superficie para agentes).

## Titan por sí solo (sin Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` es **un framework de backend autónomo**.
Puedes construir un servicio completo en producción usando solo Titan +
los módulos que necesites. Sin daemon, sin entorno de ejecución adicional, sin sobrecarga
de operador: solo un proceso de Node.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanAuthModule }     from '@omnitron-dev/titan-auth';

@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { /* ... */ }
}

@Module({
  imports: [
    TitanDatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
  ],
  providers: [UsersService],
})
class AppModule {}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', {
  name: 'api',
  options: { host: '0.0.0.0', port: 3000 },
});

await app.start();
// Application.create() installs graceful SIGTERM/SIGINT shutdown handlers automatically
// (pass `processHandlers: false` only when a host manages signals itself).
```

Ejecuta con:

```bash
node dist/main.js
```

Obtienes **todo**:

| Característica | De dónde proviene |
| -------------- | ----------------- |
| Inyección de dependencias con decoradores | núcleo de Titan |
| **Netron RPC del lado del servidor** con los 4 transportes (HTTP/WS/TCP/Unix) | núcleo de Titan (exportaciones de subrutas: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Middleware de autenticación del lado del servidor (JWT, contexto RLS, límite de tasa) | núcleo de Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Enrutamiento multi-backend del lado del servidor | núcleo de Titan (`titan/netron/multi-backend`) |
| Sistema de módulos | núcleo de Titan |
| Hooks de ciclo de vida (`onInit` / `onStart` / `onStop` / `onDestroy`) | núcleo de Titan |
| Apagado elegante | núcleo de Titan |
| Validación | núcleo de Titan + zod |
| Errores tipados a través de la red | núcleo de Titan |
| Registro estructurado de logs | `LoggerModule` (integrado) |
| Configuración validada por esquema | `ConfigModule` (integrado) |
| Autenticación JWT + JWKS | `titan-auth` |
| Base de datos + RLS + migraciones | `titan-database` |
| Caché multinivel | `titan-cache` |
| Cron / intervalos / tiempos de espera | `titan-scheduler` |
| SONDAS de salud (health probes) para k8s | `titan-health` |
| Bloqueos distribuidos | `titan-lock` |
| Limitación de tasa (rate limiting) | `titan-ratelimit` |
| Pools de workers / gestión de procesos | `titan-pm` |
| Registro de métricas, historial y exportación de texto opcional | `titan-metrics` |
| Canales de notificación y contratos de extensión | `titan-notifications` |
| Descubrimiento de servicios | `titan-discovery` |
| Bus de eventos en proceso | `titan-events` |
| Cliente Redis administrado | `titan-redis` |
| Almacenamiento de objetos local y S3 | `titan-storage` |
| Servicio de correo SMTP y outbox SQL | `titan-mailer` |
| Servicios de documentos y adaptador MCP | `titan-lumen` |
| Retransmisor de telemetría respaldado por WAL | `titan-telemetry-relay` |
| Autenticación en navegador entre pestañas | `netron-browser` + `AuthenticationClient` |
| Hooks de React para RPC | `netron-react` |
| Sistema de diseño de interfaz | `prism` |

**Este es un stack completo.** Ejecútalo bajo cualquier supervisor
de procesos: PM2, systemd, Docker, Kubernetes, Fly, Railway,
Render; Titan es simplemente un proceso de Node.

## Qué añade Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` es **una plataforma opcional de nivel superior**
que **usa Titan internamente** (es en sí misma una aplicación Titan)
y **supervisa otras aplicaciones Titan**.

Añade, **sobre** lo que Titan ya te ofrece:

| Capacidad | Qué hace |
| --------- | -------- |
| **Supervisión** | En modo residente, el propietario gestiona las aplicaciones y el guardián supervisa el backend. [Límites de rol](../omnitron/architecture.md#component-map) |
| **Ciclo de vida multi-aplicación** | `omnitron up` inicia una flota de aplicaciones Titan con ordenamiento declarativo (`dependsOn`) |
| **Más de 75 subcomandos CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` para cualquier aplicación |
| **Consola web (Omnitron Console)** | UI en React + Vite + Prism: paneles, logs, métricas, trazas, vista de flota, Agent Studio, flujos, despliegues y copias de seguridad — en `http://localhost:9800` |
| **Más de 20 servicios RPC de gestión** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Infraestructura declarativa** | `omnitronConfig` por aplicación declara Postgres/Redis/S3/daemons personalizados; el reconciliador aprovisiona mediante Docker (desarrollo) o hooks en bare-metal (producción) |
| **Modelo Proyecto + Stack** | Múltiples proyectos × múltiples entornos (dev/staging/prod) supervisados en paralelo |
| **Modo clúster** | Multinodo con elección de líder basada en arrendamientos de PostgreSQL (`leaseTtlMs` 15 s, `heartbeatInterval` 2 s) + replicación de estado |
| **Flota** | Inventario de daemons remotos + operaciones entre nodos |
| **Recarga en caliente en desarrollo** | El observador de archivos recompila y reinicia las aplicaciones al guardar |
| **Agregación de logs por aplicación** | Rotación, retención y consulta estructurada — `omnitron logs api -f -g error -l warn` |
| **Estado persistente** | Una versión seleccionada y las detenciones administrativas sobreviven al reinicio del daemon. [Gestión de stacks](../omnitron/cli.md#stack-management) |
| **Almacén de secretos cifrado** | `omnitron secret set/get/list/delete` con cifrado en reposo |
| **Servicio de copias de seguridad** | `omnitron backup create/restore` para bases de datos administradas |
| **Flujos de despliegue** | [Previsualiza y verifica una versión](../deployment/index.md#preview-the-change) para un stack registrado |
| **Pipelines de CI/CD** | Definición y ejecución de pipelines de primera clase |
| **Integración con Kubernetes** | `omnitron k8s pods/deploy scale` desde la misma CLI |
| **Inventario de nodos + monitor de salud** | Comprobaciones de salud por SSH y barras de tiempo de actividad de 90 días |
| **Servidor MCP para agentes de IA** | `omnitron kb mcp` expone 62 herramientas tipadas (51 herramientas del daemon + 11 de KB) a los agentes |
| **Base de conocimiento** | Búsqueda híbrida de texto completo + semántica en el código base |
| **API gateway** | Gateway opcional basado en OpenResty con modo de mantenimiento en Lua |
| **Servicios ocultos Tor** | Exposición opcional `.onion` para superficies de operador |

No es «Titan con extras»; es una plataforma independiente que
casualmente *utiliza* Titan como sustrato de ejecución.

## Cuándo necesitas Omnitron {#when-you-need-omnitron}

Elige Omnitron cuando se cumpla **cualquiera** de estas condiciones:

- **≥ 2 aplicaciones Titan** que iniciar, detener e inspeccionar juntas.
- **Multientorno** — stacks de dev / staging / prod en el
  mismo host sin orquestación de contenedores.
- **Flota multinodo** — coordinar aplicaciones entre máquinas desde
  una sola superficie de operador.
- **Consola web** — quieres una interfaz gráfica para operaciones, no solo una CLI.
- **Infraestructura declarativa** — `omnitronConfig: { database: true,
  redis: true, s3: true }` y despreocúpate del aprovisionamiento.
- **Integración de agentes de IA** — `omnitron kb mcp` para que los agentes
  operen la plataforma.
- **RBAC a nivel de operador** — tres roles (viewer / operator /
  admin) sobre la autenticación de usuarios de tu aplicación.

## Cuándo no lo necesitas {#when-you-dont}

Omnitron es **excesivo** para:

- **Una sola aplicación Titan** ejecutándose en una máquina — `node dist/main.js`
  es suficiente.
- **Ya contenedorizado** — si Docker Compose / Kubernetes /
  Fly es tu supervisor, la supervisión de Omnitron se solapa. Ejecuta
  las aplicaciones Titan directamente en contenedores.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy,
  AWS Lambda. El daemon de Omnitron asume Node + sockets Unix;
  no encaja en estos entornos de ejecución.
- **Microservicio de propósito único** — un equipo, un servicio, un
  despliegue. La sobrecarga del framework no compensa.
- **Proyectos más pequeños (≤ 2 aplicaciones, un solo equipo)** — Titan + tu
  gestor de procesos preferido es más sencillo.

## Rutas de migración {#migration-paths}

### Empezar solo con Titan {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Añadir Omnitron más adelante {#add-omnitron-later}

La misma aplicación Titan **se ejecuta sin cambios** bajo Omnitron. Solo
añade la configuración del ecosistema:

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

Convierte `main.ts` en `bootstrap.ts`:

```typescript
// apps/api/src/bootstrap.ts — was main.ts
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './app.module.js',
      transports: { http: { port: 3000 } },
    },
  ],
});
```

Ejecuta:

```bash
omnitron up                      # starts daemon + api
```

El código fuente de la aplicación Titan — `@Service`, `@Module`, `@Public`,
lógica de negocio, módulos — **no cambia**. Los mismos endpoints de Netron
funcionan; los clientes siguen funcionando sin modificaciones.

### Prescindir de Omnitron más adelante {#drop-omnitron-later}

Igual de fácil a la inversa: reemplaza `omnitron up` por `node
dist/main.js` (usando el arranque original estilo `main.ts`) o por
tu orquestador de contenedores. Titan sigue ejecutándose.

## Comparación de costos {#cost-comparison}

| Aspecto | Titan por sí solo | Titan + Omnitron |
| ------- | ----------------- | ---------------- |
| Tamaño del paquete en ejecución | ~5–15 MB residentes por aplicación | + daemon ~50 MB |
| Tiempo de arranque | Segundos (depende de los módulos) | + daemon ~1–2 s |
| Curva de aprendizaje del operador | Leer la documentación de Titan | Leer la documentación de Titan + CLI de Omnitron |
| Superficie de operaciones | Gestor de procesos + alojamiento de BD/Redis | Daemon + UI de operaciones |
| Recarga en caliente en desarrollo | `tsx watch` / `nodemon` | Integrada en `omnitron up` |
| Agregación de logs | stdout → recolector de logs | Buffer circular integrado + rotación |
| Supervisión multi-aplicación | Tu orquestador de contenedores | Integrada |
| Gestión de configuración | No se necesita `omnitron.config.ts` | `omnitron.config.ts` declara el ecosistema |

## Qué cubre la documentación para cada uno {#what-the-docs-cover-for-each}

| Sección | Capa |
| ------- | ---- |
| [Descripción general de Titan](../titan/overview.md) | Núcleo de Titan |
| [Módulos de Titan](../titan/modules) | Los paquetes de módulos oficiales — todos utilizables sin Omnitron |
| [Frontend / Netron](../frontend/netron) | Lado del navegador; funciona tanto si el backend es Titan por sí solo como si está supervisado por Omnitron |
| [Descripción general de Omnitron](../omnitron/overview.md) | Específico de Omnitron |
| [CLI de Omnitron](../omnitron/cli.md) | Los más de 75 comandos — solo relevantes si usas Omnitron |
| [Guías de despliegue](../deployment) | Ambas capas — rutas de instalación para Titan por sí solo y supervisado por Omnitron |
| [Tutorial](../tutorial) | Construye con Titan; el último paso despliega con Docker Compose y usa `@omnitron-dev/omnitron/migration` para migraciones independientes (sin daemon de Omnitron) |

## Cifras reales {#real-numbers}

Línea base ilustrativa para un proyecto pequeño (una aplicación Titan, un Postgres único, dos
rutas HTTP — mide tu propia carga de trabajo y hardware antes de dimensionar):

| Configuración | RAM orientativa | Tiempo de arranque orientativo | Líneas de configuración |
| ------------- | --------------- | ------------------------------ | ----------------------- |
| Titan por sí solo, `node dist/main.js` | ~80 MB | ~1.5 s | ~15 líneas (`main.ts`) |
| Titan + daemon de Omnitron | ~130 MB (aplicación + daemon) | ~2.5 s | + 20 líneas (`omnitron.config.ts` + `bootstrap.ts`) |

Para una sola aplicación, la sobrecarga del daemon es notable; en múltiples aplicaciones en
un mismo host, un único daemon supervisa todas las aplicaciones juntas en lugar de duplicar
la supervisión por cada servicio.

## En resumen {#tldr}

**Titan es el framework. Probablemente lo necesitas.**

**Omnitron es la plataforma. Probablemente no la necesitas — hasta que la necesitas.**

| Tienes… | Usa |
| ------- | --- |
| Una aplicación Titan | Titan por sí solo + tu gestor de procesos |
| 2–5 aplicaciones Titan en un repositorio | Titan + (PM2 o Docker Compose u Omnitron) |
| Multientorno / multinodo | Omnitron |
| Necesitas UI de operaciones + CLI + MCP para agentes | Omnitron |
| Edge / serverless | Titan por sí solo (Omnitron no encaja) |
| Mayor escala posible | Titan + Kubernetes (Omnitron opcional dentro de k8s) |

## Véase también {#see-also}

- [Arquitectura](./architecture.md) — cómo se compone Titan
- [Principios](./principles.md) — las reglas detrás de ambas capas
- [Comparación](../comparison.md) — cómo se compara todo el stack con alternativas
- [Descripción general de Omnitron](../omnitron/overview.md) — si has decidido que quieres Omnitron
- [Despliegue](../deployment) — cómo entregar de cualquier manera
