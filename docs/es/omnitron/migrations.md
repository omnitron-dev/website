---
id: "es/omnitron/migrations"
slug: "/es/docs/omnitron/migrations"
title: "Migraciones de bases de datos"
description: "Define, inspecciona y ejecuta migraciones de bases de datos a través de la API compartida y la CLI de Omnitron."
locale: "es"
canonicalId: "omnitron/migrations"
canonicalSha256: "2151783160b26999"
---

# Migraciones de bases de datos {#database-migrations}

Usa `@omnitron-dev/omnitron/migration` para la definición, ejecución e
inspección de migraciones. `omnitron migrate` utiliza esa misma API. Las
aplicaciones no necesitan una dependencia independiente de Kysera ni una segunda
CLI de migraciones.

## Comienza con una configuración {#start-with-one-configuration}

Instala Omnitron y el controlador que utilice tu aplicación. Este ejemplo de
PostgreSQL toma prestado un pool a través de un adaptador específico; no
inicializa Titan DI ni inicia el daemon.

```typescript title="omnitron.migrations.ts"
import { Pool } from 'pg';
import {
  defineMigrationConfig, defineSqlMigration, createPostgresMigrationDatabase,
} from '@omnitron-dev/omnitron/migration';
import { describeError } from '@omnitron-dev/omnitron/diagnostics';

export default defineMigrationConfig({
  name: 'application',
  migrations: [
    defineSqlMigration('001_widgets',
      'CREATE TABLE widgets (id integer PRIMARY KEY, label text NOT NULL)',
      'DROP TABLE widgets'),
  ],
  async connect() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1,
      connectionTimeoutMillis: 5_000 });
    pool.on('error', error => console.error(describeError(error)));
    const db = createPostgresMigrationDatabase(pool);
    return { db, close: async () => { try { await db.destroy(); } finally { await pool.end(); } } };
  },
});
```

```bash
omnitron migrate status
omnitron migrate up --dry-run
omnitron migrate up
omnitron --json migrate verify
omnitron migrate down --steps 1
```

`--config path/to/config.ts` selecciona otra configuración. El comando por
defecto es `status`; la inspección nunca aplica migraciones. `--daemon`
selecciona explícitamente el registro y la base de datos del daemon. No puede
combinarse con `--config`. `--to NAME` aplica un prefijo inclusivo; `--steps N`
solo es válido para `down`. Los argumentos inválidos o en conflicto fallan antes
de abrir una base de datos.

`verify` finaliza con código de salida 2 ante definiciones modificadas, archivos
faltantes **o sumas de verificación desconocidas**. Una operación exitosa
finaliza con 0; otros fallos usan un código de salida distinto de cero e
incluyen la causa y la guía de recuperación. La salida JSON usa el contrato
habitual de Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Las escrituras directas de migraciones por CLI requieren autoridad de ciclo de
vida independiente. En un controlador registrado, usa el [plan de esquema del backend](./cli.md#backend-replacement)
para los cambios de esquema del daemon. En un ecosistema independiente que
proporcione scripts de migración de paquetes, `omnitron infra migrate --dry-run`
lista los paquetes resueltos en orden de dependencias.

## Garantías y límites {#guarantees-and-limits}

| Mecanismo | Comportamiento |
| --- | --- |
| Ejecución | Kysera controla el único motor, incluidas la CLI y las APIs de compatibilidad de Titan |
| Bloqueo en PostgreSQL | Una conexión fijada mantiene el bloqueo consultivo y ejecuta las migraciones; un pool de una sola conexión funciona |
| Atomicidad por defecto | Cada cuerpo de migración, fila de historial y suma de verificación se confirman juntos |
| Atomicidad por lotes | `transactionMode: 'batch'` confirma toda la operación en conjunto; requiere transacciones y detenerse ante errores |
| Inspección | `status`, `inspect` y las ejecuciones de prueba (dry runs) no crean tablas ni adoptan historial |
| Integridad | Las definiciones SQL tienen resúmenes de contenido; los callbacks arbitrarios deben proporcionar un `checksum` estable |
| Reversión | Las definiciones faltantes o la ausencia de manejadores `down` rechazan todo el plan antes de cualquier reversión |
| Reintento | Sin reintentos a ciegas tras un fallo de conexión ambiguo; inspecciona primero el historial duradero |
| Limpieza | Los comandos cierran sus conexiones propias y preservan tanto los fallos de operación como los de limpieza |

Las nuevas ejecuciones de migración del daemon en PostgreSQL y SQLite local
registran sumas de verificación a través de ese mismo motor. Las definiciones
procedimentales más antiguas del daemon contienen resúmenes fuente SHA-256
declarados, verificados frente a sus archivos fuente inmutables en CI; las rutas
de transpilación e instalación no los modifican. Las nuevas definiciones SQL
usan `defineSqlMigration` para derivar su resumen directamente del SQL.

Una base de datos nueva debe superar `omnitron --json migrate up --daemon`
seguido de `omnitron --json migrate verify --daemon`. Las filas de registro más
antiguas sin sumas de verificación permanecen `unverified`: ni la inspección ni
otro `up` inventan una integridad histórica ni reemplazan los tiempos de
ejecución registrados. Los cuerpos de migración y el historial existentes no se
reescriben al agregar una declaración de suma de verificación. Actualizar un
daemon con estas declaraciones requiere un guardián que soporte la
[transición de metadatos verificados](./backend-handoff.md#checksum-metadata-on-existing-migrations).
La CLI candidata reporta un guardián más antiguo antes de cambiar el estado del
ciclo de vida; esto es independiente de aplicar una migración de esquema o
adoptar hashes históricos.

PostgreSQL y SQLite soportan cambios de esquema transaccionales. El DDL de MySQL
puede confirmarse implícitamente, por lo que el modo por lotes rechaza MySQL.
SQLite no tiene bloqueo consultivo entre procesos: los escritores concurrentes
pueden fallar con un error de ocupado. Serializa los despliegues y maneja ese
fallo explícitamente. Un proceso que posee un pool de controlador debe observar
sus eventos de error asíncronos así como las promesas de consulta rechazadas.

El modo por lotes recibe un identificador de base de datos raíz, no una
transacción propiedad del llamador. Los hooks de finalización de plugins se
ejecutan después de que el lote se confirma. `MigrationHookError.applied`
significa que el cambio en la base de datos se confirmó aunque su observador haya
fallado: no vuelvas a ejecutar el cuerpo de la migración para reparar un
observador.

## Adoptar una aplicación existente {#adopt-an-existing-application}

Preserva el registro desplegado, los nombres de versión, la codificación de la
suma de verificación y la identidad de bloqueo. No crees un segundo registro ni
infieras la ejecución a partir de tablas existentes.

```typescript
import { createMigrationRunner, createMigrationHistory } from '@omnitron-dev/omnitron/migration';

const runner = createMigrationRunner(db, migrations, {
  advisoryLockKey: 'application.schema',
  history: createMigrationHistory({
    tableName: 'schema_migrations', keyColumn: 'version', keyType: 'integer',
    executedAtColumn: 'applied_at', checksumTable: 'schema_migration_checksums',
  }),
});
```

Las identidades de bloqueo de texto usan `hashtext` de PostgreSQL, compatible con
aplicaciones que anteriormente usaban `pg_advisory_xact_lock(hashtext(...))`.
Mantén la identidad sin cambios durante un despliegue continuo. Las nuevas
aplicaciones usan una suma de verificación en línea y un `execution_order`
monótono; los registros existentes deben optar explícitamente por su diseño
real. El adaptador rechaza una columna de ordenamiento solicitada que no exista.
La búsqueda del historial en PostgreSQL sigue el `search_path` de la conexión;
un `schema` explícito fija el registro a ese esquema. Una tabla lateral de sumas
de verificación configurada se crea solo en escrituras; la inspección nunca la
crea. Los métodos personalizados de `MigrationHistory` soportan restricciones de
almacenamiento existentes sin reimplementar la ejecución, las transacciones ni el
bloqueo.

Una fila histórica sin suma de verificación está **sin verificar**, no es prueba
de un código fuente sin cambios. Tras revisar los artefactos aplicados, usa las
APIs explícitas `adoptChecksums()` o `baseline(names)` del ejecutor. Ambas toman
el bloqueo de migración; ninguna sobrescribe un resumen existente. Una línea
base registra la ejecución sin ejecutar el cuerpo de la migración, por lo que
requiere evidencia de que el esquema ya coincide.

`createHardenedRunner` y `runMigrationCli` preservan el formato anterior de
registro, bloqueo y suma de verificación del código fuente de función de Titan
para despliegues existentes. Su comportamiento de confianza en el primer uso y de
deriva en la reversión siguen siendo políticas de compatibilidad; las nuevas
aplicaciones deben usar `createMigrationRunner`. Los constructores de error
heredados se exportan como `LegacyMigrationLockError` y
`LegacyMigrationChecksumError`.

## Migraciones propiedad del stack {#stack-owned-migrations}

Una dependencia de base de datos no autoriza cambios de esquema. Declara un
propietario de migración mediante su alias de aplicación; el nombre de la base de
datos y el directorio del paquete pueden diferir:

```typescript
apps: [{ name: 'api-service', cwd: 'apps/api', bootstrap: 'src/bootstrap.ts' }],
infrastructure: {
  services: {
    postgres: {
      preset: 'postgres',
      config: {
        databases: {
          api: {
            migrate: [
              {
                app: 'api-service',
                config: 'src/database/portal.migrations.ts',
                releaseConfig: 'dist/database/portal.migrations.js',
              },
              {
                app: 'api-service',
                config: 'src/database/market.migrations.ts',
                releaseConfig: 'dist/database/market.migrations.js',
              },
            ],
          },
        },
      },
    },
  },
}
```

Un único enlace puede ser un objeto en lugar de un arreglo. El tipo
`MigrationBinding` se exporta desde `@omnitron-dev/omnitron`. Cada módulo exporta
la función `defineMigrationConfig` existente mostrada arriba. Su adaptador de
historial, codificación de suma de verificación y bloqueo permanecen
independientes; el arreglo especifica el orden de ejecución, no un registro
combinado.

`config` es relativo al `cwd` declarado de la aplicación. La compilación
ordinaria del paquete debe emitir `releaseConfig` dentro de su carga útil
compilada. Las versiones locales seleccionadas y los despliegues remotos usan
ese miembro exacto del artefacto verificado. Los miembros faltantes, modificados
o que escapen del límite rechazan la ejecución; un alias importado conserva el
paquete de su productor. No existe respaldo hacia una copia de código fuente ni
hacia otro migrador.

El mismo plan normalizado impulsa el inicio local, el despliegue remoto y el
diagnóstico. Antes del aprovisionamiento, el stack local valida la propiedad,
las rutas y los destinos de conexión resueltos. Antes de la primera conexión de
migración, cada configuración se importa y sus definiciones se resuelven en un
proceso hijo aislado. Las fábricas de definiciones deben cargar únicamente
definiciones; `connect()` controla la creación de conexiones. Luego, la
ejecución utiliza `executeMigrationOperation` del propio SDK de la aplicación.
Los callbacks de SQL y de conexión aún pueden fallar en tiempo de ejecución; la
verificación previa no es prueba de que una migración tendrá éxito.

Una configuración recibe la `DATABASE_URL` resuelta completa, incluidas las
opciones de TLS y de sesión. La ruta de la base de datos debe coincidir con la
base de datos declarada. Las opciones de consulta no pueden reemplazar el host,
puerto, base de datos ni las credenciales de la URL. Los propietarios en
conflicto para un mismo destino resuelto rechazan el plan. La resolución del
almacén gestionado sigue siendo parte del contrato de entorno existente del
stack; los secretos nunca viajan como argumentos de comando.

La preparación de migraciones valida `settings.appEnv` frente a cada aplicación
del stack antes de seleccionar propietarios de migración. Las aplicaciones que no
migran pueden tener sus propias anulaciones de entorno; un nombre de aplicación
desconocido aún rechaza el plan. Cada migrador seleccionado recibe únicamente su
propio entorno de aplicación resuelto, incluidos los secretos gestionados, en
lugar del entorno de otros miembros del stack.

Todos los programas solicitados se preparan antes de ejecutar cualquiera. Una
migración fallida bloquea la activación de la aplicación candidata, y una
migración interrumpida nunca se reintenta automáticamente. Los registros
confirmados previamente permanecen confirmados: no hay una transacción global
entre registros o bases de datos. Usa cambios de esquema compatibles, copias de
seguridad y `status`/`verify` antes de decidir cómo reanudar.

Los propietarios de migración explícitos en stacks remotos deben ocupar un único
nodo inequívoco, procesado antes que los consumidores. Varios propietarios
distribuidos en diferentes nodos se rechazan antes del aprovisionamiento: la ruta
de despliegue actual no tiene una barrera de migración global. Una aplicación
replicada no se reduce silenciosamente a un propietario de migración arbitrario.

### Scripts existentes {#existing-scripts}

`migrate: true` preserva el programa convencional `src/database/migrate.ts` →
`dist/database/migrate.js`, con el nombre de la base de datos como su alias de
aplicación. Para esta sintaxis de compatibilidad, un `cwd` omitido o raíz
conserva `apps/<database>`; otro `cwd` declarado tiene prioridad. El script
recibe `DATABASE_URL` y los campos de conexión con prefijo de aplicación del
productor original. Este contrato heredado no puede preservar opciones de
consulta de la URL y las rechaza en lugar de descartar ajustes de TLS o
enrutamiento. `migrationDir`, que nunca controló la ejecución, se rechaza con la
recomendación de declarar un enlace explícito.

La inclusión ausente o falsa significa que no hay migración. Los nodos remotos ya
no infieren permisos a partir de `DATABASE_URL` ni de la presencia de un script
convencional. Los enlaces booleanos heredados describen la base de datos local de
cada nodo; usa un propietario explícito para una base de datos compartida. Las
asignaciones de nodos no propietarios nunca aprovisionan ni migran los servicios
de su controlador.

### Vista previa y diagnóstico {#preview-and-diagnosis}

Para un stack registrado, las migraciones se ejecutan mediante el contrato de
revisión y ejecución de `OmnitronProject` del daemon (`reviewStackMigrations`,
`migrateStack`, `getStackMigration`):

```bash
# 1. Inspect resolved owners, migration bindings and review digest without DB writes:
omnitron --json infra migrate --stack sample/dev --dry-run

# 2. Stop applications while keeping database infrastructure online:
omnitron --json stack stop sample dev --keep-infrastructure --dry-run
omnitron --json stack stop sample dev --keep-infrastructure --review <stop-digest>

# 3. Execute that exact reviewed plan with a fresh operation UUID:
omnitron --json infra migrate --stack sample/dev \
  --review <migration-digest> \
  --request-id <operation-uuid>

# 4. Inspect an existing operation receipt without executing or releasing it:
omnitron --json infra migrate --stack sample/dev --status <operation-uuid>
```

Un `omnitron infra migrate --stack <project>/<stack>` sin `--dry-run`,
`--status`, o tanto `--review <sha256>` como `--request-id <uuid>` se rechaza
antes de abrir cualquier conexión a la base de datos. Reutilizar un
`--request-id` existente nunca vuelve a ejecutar una migración; en su lugar,
inspecciona su estado con `--status <uuid>`. El `[app]` opcional limita la
revisión o ejecución a un alias de aplicación. `--status` finaliza con código
distinto de cero siempre que el `state` del recibo no sea `succeeded`.

Sin `--stack`, en un ecosistema independiente sin una política de migración de
stack registrada, `omnitron infra migrate [app] [--dry-run]` resuelve los
paquetes del espacio de trabajo con un script `migrate` y ejecuta
`pnpm run migrate` una vez por paquete en orden de dependencias. Una política
explícita `migrate: false` nunca recurre a los scripts del espacio de trabajo.

El diagnóstico de stack en Console y la CLI muestra los propietarios y la
disponibilidad del programa sin ejecutar configuraciones ni abrir una conexión a
la base de datos. El acceso a la base de datos, la compatibilidad de esquema y
la finalización de la migración siguen siendo evidencias independientes. Los
workers en tiempo de ejecución deben inspeccionar su esquema requerido mediante
la API de solo lectura del ejecutor en lugar de aplicar DDL al iniciar.

## Comprueba una versión de retorno antes de la primera escritura {#post-write-recovery}

Supón que una nueva versión agrega una columna y comienza a escribir en ella. Es posible que la
aplicación que se ejecutaba anteriormente ya no comprenda las filas almacenadas. Revisa tres
versiones emitidas antes de programar un ensayo.

| Rol | Pregunta |
| --- | --- |
| `incumbent` | ¿Qué versión atiende el tráfico actualmente? |
| `candidate` | ¿Qué archivos de migración agrega la versión propuesta? |
| `recovery` | ¿Qué versión de retorno puede preservar ese historial después de que comiencen las escrituras? |

El punto de entrada del lado del servidor `@omnitron-dev/omnitron/recovery-review` lee
fuentes Git locales, manifiestos y archivos comprimidos. Este asistente devuelve las rutas de
migración que se deben examinar en QA.

```typescript
import {
  reviewPostWriteRecovery,
  type RecoveryReviewRequest,
} from '@omnitron-dev/omnitron/recovery-review';

export async function migrationsToRehearse(input: RecoveryReviewRequest) {
  const review = await reviewPostWriteRecovery(input);
  return review.addedMigrations;
}
```

Proporciona `registeredRoot` como el directorio físico absoluto de configuración
y `apps` como la lista completa de alias de artefactos, incluidas las cargas útiles estáticas.
Cada rol necesita sus propios `release`, `manifestSha256`, `storeRoot` y
`sourceRoot`. Usa los bytes del manifiesto emitido y un checkout limpio del código fuente
con el mismo prefijo de configuración que el proyecto registrado.

Una discrepancia puede identificar archivos no registrados, fuentes ausentes o sumas de verificación modificadas.
Conserva los inventarios originales e investiga el rol afectado.
`reviewHistoricalMigrationScope` puede explicar el límite histórico del productor
para un empaquetador compatible. No otorga permiso para desplegar.

El mismo punto de entrada `@omnitron-dev/omnitron/recovery-review` también exporta los
asistentes de recuperación de manejadores y verificación de transcripciones que se utilizan durante la
calificación sin conexión:

- `prepareHandlerRecovery(request)` y `stageHandlerRecoveryInputs(request, staging)`
  validan y preparan las entradas de cambio de manejadores entre los tres roles.
- `reviewHandlerRecovery(request, proof)` verifica el plan de recuperación preparado
  frente a la evidencia de reproducción capturada (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` valida las entradas fijadas del perfil de esbuild
  (`EsbuildProfile`, `EsbuildPins`) en todos los artefactos de la versión.
- `verifyRecoveryTranscript(input)` verifica una transcripción de recuperación registrada
  frente a los resultados esperados de la calificación (`RecoveryQualificationExpected`).

Una revisión exitosa del código fuente aún deja pendiente la compatibilidad de datos.
Ejecuta el Pipeline de calificación de recuperación en un entorno QA aislado, ejercita las nuevas
escrituras y comprueba la versión de retorno frente a esas filas. Conserva el ID de ejecución
exitoso y el commit de prueba. Consulta los
[requisitos de evidencia de versión](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/README.md#check-three-issued-releases-offline).

## Migraciones aditivas de PostgreSQL revisadas y propietario de datos {#reviewed-additive-postgres-migrations}

Las comprobaciones de despliegue ordinarias `preserve` y `seamless` rechazan las adiciones al
historial de migraciones. Para aplicar una migración aditiva de PostgreSQL revisada entre una
versión activa inmutable **A** (titular), una candidata preparada **B** y una
versión de retorno preparada distinta **C** (que comparte el historial de migraciones y los
archivos estáticos de B mientras puede servir datos escritos por B), usa `pnpm exec xec migrate-release`
junto con un propietario de datos PostgreSQL instalado de forma independiente en el destinatario.

### Requisitos previos {#reviewed-additive-prerequisites}

- Inicios de sesión de base de datos separados para la aplicación y la migración con control externo sobre
  todos los escritores.
- Un punto de restauración verificado y almacenamiento de auditoría en el controlador.
- Evidencia aislada de ensayos de QA completos e interrumpidos (incluida la reproducción) producida
  por una definición de Pipeline revisada y comprobada antes de la inscripción.
- Los despliegues existentes mantienen su política de migración actual hasta que se inscriben
  explícitamente; la CLI no puede registrar un propietario de datos en un host.

### Flujo de trabajo del operador {#reviewed-additive-workflow}

1. **Prepara una versión de retorno con el mismo SDK (cuando sea necesario):** usa
   `pnpm exec xec recovery-handlers --dry-run` (luego `--review <digest>`) para
   preparar reemplazos revisados de manejadores TypeScript sobre el commit B en una
   referencia Git privada (`refs/omnitron/recovery/handlers-<review>`), exportar con
   `xec recovery-export` y emitir con `xec recovery-issue`. Verifica los programas
   históricos de migración de la versión titular de forma independiente con `reviewRegistryCliRelease`
   de `@omnitron-dev/omnitron/recovery-review`.
2. **Califica el conjunto de versiones:** `pnpm exec xec migrate-release plan` escribe una
   definición manual de Pipeline para las versiones A, B y C y el commit de prueba del
   protocolo 3 (agrega `--approval` y `--approval-sha256` de forma coherente en `plan`,
   `enrollment`, `review` y `apply` cuando uses un delta de manejadores).
3. **Exporta y compara las entradas de inscripción:** después de que el Pipeline de QA tenga éxito,
   `pnpm exec xec migrate-release enrollment` exporta el resumen (digest) de calificación
   y la huella digital del propietario (`deploymentAuthorized: false`) antes de vincular el
   propietario de datos del host.
4. **Revisa y aplica:** ejecuta `pnpm exec xec migrate-release review`, inspecciona el
   `digest` devuelto y luego ejecuta `pnpm exec xec migrate-release apply` con
   `--review <digest>` y un nuevo `--operation-id <uuid>` en minúsculas.

| Disposición | Significado |
| --- | --- |
| `accepted` | La candidata B superó la verificación y la preparación estable (`3` ventanas saludables consecutivas). |
| `returned` | La titular A se reanudó en el esquema verificado original, o la versión de retorno C superó la verificación en el esquema avanzado. |
| `cancelled` | El bloqueo inicial de escritores fue rechazado con prueba de que no hubo cambios. |
| `held` | No existe una siguiente acción probada; conserva la reserva e inspecciona mediante `xec migrate-release status --operation-id <uuid>`. |

### API del propietario de datos — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` exporta las primitivas del propietario de datos
PostgreSQL en el lado del host usadas por los destinatarios inscritos (`OmnitronPreservedDataOwner` sobre
un socket Unix privado `0600` en `$OMNITRON_HOME/migration-owner/owner.sock`):

| Exportación | Responsabilidad |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Vincula un `MigrationContext` aprobado (`qualification`, `layout`), el UUID de operación, `MigrationDataHost` y `PostgresMigrationStore` al socket local autenticado del propietario de Netron |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Bloquea roles de escritura de PostgreSQL en todas las bases de datos y lee el estado de la barrera |
| `PostgresMigrationStore` / `observePostgresMigration` | Persiste recibos duraderos de comandos, verifica particiones mensuales y observa el estado físico del esquema y del historial |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Ejecuta transiciones revisadas de migración preservada y calcula resúmenes SHA-256 canónicos de revisión |
| `reviewRegistryCliRelease` | Verifica programas históricos de migración emitidos por el registro frente a las fijaciones de código fuente, SDK y archivo de bloqueo (`RegistryCliReleaseRequest`) |

Consulta el [contrato del propietario de datos instalado](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/PRESERVED-MIGRATIONS.md)
para conocer los modos de fallo, las reglas de conciliación y los límites de recuperación.

## Uso programático y límites de responsabilidad {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` es la capa de operación reutilizable de la CLI.
Se encarga de la limpieza de conexiones y devuelve información de integridad. Los ejecutores
directos exponen `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` y
`adoptChecksums`. `createMigrationRunnerWithPlugins` agrega hooks de ciclo de vida sin
cambiar el motor de ejecución. Usa `migrationSqlClient(db)` para SQL parametrizado
en la conexión actual del ejecutor. `loadMigrationFiles(directory)` comparte el
cargador de archivos de Node con la CLI de compatibilidad y preserva las sumas de verificación
exportadas explícitamente. `migrationLockKey(databaseName)` reproduce la identidad de bloqueo
histórica de esa CLI para los hooks de inicio; mantén la misma identidad en todos los puntos de entrada.

Kysera sigue siendo instalable de forma independiente y gestiona los mecanismos de persistencia.
Titan agrega DI, ciclo de vida de conexiones y contexto ambiental de transacciones. Omnitron
agrega valores predeterminados operativos, comandos y diagnósticos. Las aplicaciones son responsables
de los cambios de esquema y las transformaciones de datos específicas del dominio. La Console consume
resultados RPC; no tiene motor de migración y nunca posee credenciales de base de datos.

Para obtener información sobre recuperación y entrega de notificaciones, consulta [Diagnósticos operativos](diagnostics.md).
