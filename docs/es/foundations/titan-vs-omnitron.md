---
sidebar_position: 4
id: "es/foundations/titan-vs-omnitron"
slug: "/es/docs/foundations/titan-vs-omnitron"
title: "Titan frente a Omnitron"
description: "Titan se ejecuta de forma independiente. Omnitron es una plataforma opcional de nivel superior construida encima."
locale: "es"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "a3a58e575a3462c3"
---

# Titan frente a Omnitron {#titan-vs-omnitron}

Estas son **dos capas distintas**. La mayoría de los proyectos utilizan **Titan
en solitario**: es un framework de backend completo. **Omnitron es
opcional**: una plataforma de nivel superior que supervisa, despliega
y opera muchas aplicaciones de Titan juntas.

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
la interfaz de usuario, la CLI y la superficie para agentes del operador.

## Titan en solitario (sin Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` es **un framework de backend autónomo**.
Puedes construir un servicio completo en producción solo con Titan y
los módulos que necesites. Sin demonio, sin entorno de ejecución adicional, sin sobrecarga
operativa: simplemente un proceso de Node.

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
process.on('SIGTERM', () => app.stop());
```

Ejecuta con:

```bash
node dist/main.js
```

Obtienes **todo**:

| Característica | De dónde proviene |
| -------------- | ----------------- |
| Inyección de dependencias mediante decoradores | núcleo de Titan |
| **Netron RPC del lado del servidor** con los 4 transportes (HTTP/WS/TCP/Unix) | núcleo de Titan (exportaciones de subruta: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Middleware de autenticación del lado del servidor (JWT, contexto RLS, limitación de tasa) | núcleo de Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Enrutamiento del lado del servidor multibackend | núcleo de Titan (`titan/netron/multi-backend`) |
| Sistema de módulos | núcleo de Titan |
| Hooks de ciclo de vida (`onInit` / `onStart` / `onStop` / `onDestroy`) | núcleo de Titan |
| Apagado elegante | núcleo de Titan |
| Validación | núcleo de Titan + zod |
| Errores tipados a través de la red | núcleo de Titan |
| Registro estructurado | `LoggerModule` (integrado) |
| Configuración validada por esquema | `ConfigModule` (integrado) |
| Autenticación JWT + JWKS | `titan-auth` |
| Base de datos + RLS + migraciones | `titan-database` |
| Caché multinivel | `titan-cache` |
| Cron / intervalos / tiempos de espera | `titan-scheduler` |
| Sondas de salud para k8s | `titan-health` |
| Bloqueos distribuidos | `titan-lock` |
| Limitación de tasa | `titan-ratelimit` |
| Grupos de workers / gestión de procesos | `titan-pm` |
| Registro de métricas, historial y exportación de texto opcional | `titan-metrics` |
| Canales de notificación y contratos de extensión | `titan-notifications` |
| Descubrimiento de servicios | `titan-discovery` |
| Bus de eventos en proceso | `titan-events` |
| Autenticación en navegador entre pestañas | `netron-browser` + `AuthenticationClient` |
| Hooks de React para RPC | `netron-react` |
| Sistema de diseño de interfaz de usuario | `prism` |

**Este es un stack completo.** Ejecútalo bajo cualquier supervisor
de procesos: PM2, systemd, Docker, Kubernetes, Fly, Railway,
Render; Titan es simplemente un proceso de Node.

## Qué añade Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` es **una plataforma opcional de nivel
superior** que **utiliza Titan internamente** (es en sí misma una aplicación
de Titan) y **supervisa otras aplicaciones de Titan**.

Añade, **encima de** lo que Titan ya te ofrece:

| Capacidad | Qué hace |
| --------- | -------- |
| **Supervisión** | En modo residente, el propietario gestiona las aplicaciones y el guardián supervisa el backend. [Límites de rol](../omnitron/architecture.md#component-map) |
| **Ciclo de vida multiaplicación** | `omnitron up` inicia una flota de aplicaciones de Titan con ordenamiento declarativo (`dependsOn`) |
| **Más de 75 subcomandos de CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` para cualquier aplicación |
| **Consola web (Omnitron Console)** | Interfaz de usuario con React + Vite + Prism: paneles, registros, métricas, trazas, vista de flota, MCP, en `http://localhost:9800` |
| **Más de 20 servicios RPC de gestión** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Infraestructura declarativa** | `omnitronConfig` por aplicación declara Postgres/Redis/S3/demonios personalizados; el conciliador aprovisiona mediante Docker (desarrollo) o hooks bare-metal (producción) |
| **Modelo de Proyecto + Stack** | Muchos proyectos × muchos entornos (desarrollo/staging/producción) supervisados en paralelo |
| **Modo clúster** | Multinodo con elección de líder Raft simplificada y replicación de estado |
| **Flota** | Inventario de demonios remotos y operaciones entre nodos |
| **Recarga en caliente en desarrollo** | El observador de archivos recompila y reinicia las aplicaciones al guardar |
| **Agregación de registros por aplicación** | Rotación, retención, consulta estructurada: `omnitron logs api -f -g error -l warn` |
| **Estado persistente** | Un lanzamiento seleccionado y las detenciones administrativas sobreviven al reinicio del demonio. [Gestión de stacks](../omnitron/cli.md#stack-management) |
| **Almacén de secretos cifrado** | `omnitron secret set/get/list/delete` con cifrado en reposo |
| **Servicio de copias de seguridad** | `omnitron backup create/restore` para bases de datos gestionadas |
| **Flujos de trabajo de despliegue** | [Previsualizar y verificar un lanzamiento](../deployment/index.md#preview-the-change) para un stack registrado |
| **Pipelines de CI/CD** | Definición y ejecución de pipelines de primera clase |
| **Integración con Kubernetes** | `omnitron k8s pods/deploy scale` desde la misma CLI |
| **Inventario de nodos + monitor de salud** | Comprobaciones de salud basadas en SSH y barras de tiempo de actividad de 90 días |
| **Servidor MCP para agentes de IA** | `omnitron kb mcp` expone 62 herramientas tipadas (51 herramientas del demonio + 11 herramientas de KB) para agentes |
| **Base de conocimiento** | Búsqueda híbrida de texto completo y semántica del código base |
| **Puerta de enlace API** | Puerta de enlace OpenResty opcional con modo de mantenimiento en Lua |
| **Servicios ocultos de Tor** | Exposición `.onion` opcional para superficies del operador |

No es "Titan con extras": es una plataforma independiente que
casualmente *usa* Titan como su sustrato de ejecución.

## Cuándo necesitas Omnitron {#when-you-need-omnitron}

Recurre a Omnitron cuando se cumpla **cualquiera** de estas condiciones:

- **≥ 2 aplicaciones de Titan** para iniciar, detener e inspeccionar juntas.
- **Multientorno**: stacks de desarrollo / staging / producción en el
  mismo host sin orquestación de contenedores.
- **Flota multinodo**: coordinar aplicaciones entre máquinas desde
  una única superficie de operador.
- **Consola web**: quieres una interfaz gráfica para operaciones, no solo una CLI.
- **Infraestructura declarativa**: `omnitronConfig: { database: true,
  redis: true, s3: true }` y despreocúpate del aprovisionamiento.
- **Integración con agentes de IA**: `omnitron kb mcp` para que los agentes
  operen la plataforma.
- **RBAC a nivel de operador**: tres roles (lector / operador /
  administrador) sobre la autenticación de usuarios de tu aplicación.

## Cuándo no lo necesitas {#when-you-dont}

Omnitron es **excesivo** para:

- **Una sola aplicación de Titan** ejecutándose en una máquina: `node dist/main.js`
  es suficiente.
- **Ya contenerizado**: si Docker Compose / Kubernetes /
  Fly es tu supervisor, la supervisión de Omnitron se solapa. Ejecuta
  las aplicaciones de Titan directamente en contenedores.
- **Edge / serverless**: Cloudflare Workers, Deno Deploy,
  AWS Lambda. El demonio de Omnitron asume Node y sockets Unix;
  no encaja con estos entornos de ejecución.
- **Microservicio de un solo propósito**: un equipo, un servicio, un
  despliegue. La sobrecarga del framework no compensa.
- **Proyectos más pequeños (≤ 2 aplicaciones, un solo equipo)**: Titan más tu
  gestor de procesos preferido es más sencillo.

## Rutas de migración {#migration-paths}

### Empezar solo con Titan {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Añadir Omnitron más adelante {#add-omnitron-later}

La misma aplicación de Titan **se ejecuta sin cambios** bajo Omnitron. Solo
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

El código fuente de la aplicación de Titan (`@Service`, `@Module`, `@Public`,
lógica de negocio, módulos) **no cambia**. Los mismos endpoints de Netron
siguen funcionando; los clientes continúan operando sin modificaciones.

### Dejar Omnitron más adelante {#drop-omnitron-later}

Igual de fácil a la inversa: reemplaza `omnitron up` por `node
dist/main.js` (usando el arranque original estilo `main.ts`) o por
tu orquestador de contenedores. Titan sigue ejecutándose.

## Comparación de costos {#cost-comparison}

| Aspecto | Titan en solitario | Titan + Omnitron |
| ------- | ------------------ | ---------------- |
| Tamaño del paquete en tiempo de ejecución | ~5–15 MB residentes por aplicación | + demonio ~50 MB |
| Tiempo de arranque | Segundos (depende de los módulos) | + demonio ~1–2 s |
| Curva de aprendizaje del operador | Leer la documentación de Titan | Leer Titan + CLI de Omnitron |
| Superficie de operaciones | Gestor de procesos + alojamiento de BD/Redis | Demonio + interfaz de operaciones |
| Recarga en caliente en desarrollo | `tsx watch` / `nodemon` | Integrado en `omnitron up` |
| Agregación de registros | stdout → recopilador de registros | Búfer circular y rotación integrados |
| Supervisión multiaplicación | Tu orquestador de contenedores | Integrada |
| Gestión de configuración | No se necesita `omnitron.config.ts` | `omnitron.config.ts` declara el ecosistema |

## Qué cubre la documentación para cada uno {#what-the-docs-cover-for-each}

| Sección | Capa |
| ------- | ---- |
| [Descripción general de Titan](../titan/overview.md) | Núcleo de Titan |
| [Módulos de Titan](../titan/modules) | Los paquetes de módulos oficiales: todos utilizables sin Omnitron |
| [Frontend / Netron](../frontend/netron) | Lado del navegador; funciona tanto si el backend es Titan en solitario como supervisado por Omnitron |
| [Descripción general de Omnitron](../omnitron/overview.md) | Específico de Omnitron |
| [CLI de Omnitron](../omnitron/cli.md) | Los más de 75 comandos: solo relevantes si usas Omnitron |
| [Guías de despliegue](../deployment) | Ambas capas: rutas de instalación para Titan en solitario y supervisado por Omnitron |
| [Tutorial](../tutorial) | Construye con Titan; el último paso añade Docker (sin Omnitron) |

## Cifras reales {#real-numbers}

Un proyecto pequeño (una aplicación de Titan, un único Postgres, dos
rutas HTTP):

| Configuración | RAM | Tiempo de arranque | Líneas de configuración |
| ------------- | --- | ------------------ | ----------------------- |
| Titan en solitario, `node dist/main.js` | ~80 MB | 1.5 s | ~15 líneas (`main.ts`) |
| Titan + demonio de Omnitron | ~130 MB (80 + 50 del demonio) | 2.5 s | + 20 líneas (`omnitron.config.ts` + `bootstrap.ts`) |

Para 1 aplicación: la proporción no es favorable. Para 5 aplicaciones: el mismo demonio, ~150 MB
en total frente a 5 × 80 = 400 MB si la supervisión de cada aplicación estuviera
duplicada.

## En resumen {#tldr}

**Titan es el framework. Probablemente lo necesitas.**

**Omnitron es la plataforma. Probablemente no la necesitas, hasta que sí la necesitas.**

| Qué tienes… | Usa |
| ----------- | --- |
| Una aplicación de Titan | Titan en solitario + tu gestor de procesos |
| 2–5 aplicaciones de Titan en un repositorio | Titan + (PM2 o Docker Compose u Omnitron) |
| Multientorno / multinodo | Omnitron |
| Necesitas interfaz de operaciones + CLI + MCP para agentes | Omnitron |
| Edge / serverless | Titan en solitario (Omnitron no encaja) |
| La mayor escala posible | Titan + Kubernetes (Omnitron es opcional dentro de k8s) |

## Véase también {#see-also}

- [Arquitectura](./architecture.md) — cómo se compone Titan
- [Principios](./principles.md) — las reglas detrás de ambas capas
- [Comparación](../comparison.md) — cómo se compara todo el stack frente a alternativas
- [Descripción general de Omnitron](../omnitron/overview.md) — si ya decidiste que quieres Omnitron
- [Despliegue](../deployment) — cómo desplegar de cualquiera de las dos formas
