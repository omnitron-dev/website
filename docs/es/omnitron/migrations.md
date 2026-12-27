---
id: "es/omnitron/migrations"
slug: "/es/docs/omnitron/migrations"
title: "Migraciones de bases de datos"
description: "Defina, inspeccione y ejecute migraciones de bases de datos mediante la API y la CLI compartidas de Omnitron."
locale: "es"
canonicalId: "omnitron/migrations"
canonicalSha256: "762a339a356e5260"
---

# Migraciones de bases de datos {#database-migrations}

Usa `@omnitron-dev/omnitron/migration` para definir, ejecutar e inspeccionar
migraciones. `omnitron migrate` utiliza esa misma API. Las aplicaciones no
necesitan una dependencia independiente de Kysera ni una segunda CLI de
migraciones.

## Comienza con una sola configuración {#start-with-one-configuration}

Instala Omnitron y el controlador que utilice tu aplicación. Este ejemplo de
PostgreSQL toma prestado un pool mediante un adaptador específico; no inicializa
Titan DI ni inicia el daemon.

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

`--config path/to/config.ts` selecciona otra configuración. El comando
predeterminado es `status`; la inspección nunca aplica migraciones. `--daemon`
selecciona explícitamente el registro y la base de datos del daemon. No se
puede combinar con `--config`. `--to NAME` aplica un prefijo inclusivo;
`--steps N` solo es válido para `down`. Los argumentos no válidos o en conflicto
fallan antes de abrir una base de datos.

`verify` finaliza con 2 ante definiciones modificadas, archivos faltantes **o
sumas de comprobación desconocidas**. Una operación exitosa finaliza con 0; otros
fallos usan un código de salida distinto de cero e incluyen la causa y la guía
de recuperación. La salida JSON sigue el contrato habitual de Omnitron
`{ ok, data }` / `{ ok: false, error, diagnostic }`.

Las escrituras directas de migración mediante la CLI requieren autoridad de ciclo de vida independiente. En un controlador inscrito, usa el [plan de esquema del backend](./cli.md#backend-replacement) para los cambios de esquema del daemon. Para un ecosistema independiente que proporcione scripts de migración de paquetes, `omnitron infra migrate --dry-run` enumera los paquetes resueltos en orden de dependencias.

## Garantías y límites {#guarantees-and-limits}

| Mecanismo | Comportamiento |
| --- | --- |
| Ejecución | Kysera es el propietario del motor único, incluidas las API de la CLI y de compatibilidad con Titan |
| Bloqueo en PostgreSQL | Una única conexión fijada mantiene el bloqueo consultivo y ejecuta las migraciones; un pool de una sola conexión funciona |
| Atomicidad predeterminada | El cuerpo de cada migración, la fila del historial y la suma de comprobación se confirman juntos |
| Atomicidad por lotes | `transactionMode: 'batch'` confirma toda la operación en conjunto; requiere transacciones y detenerse ante errores |
| Inspección | `status`, `inspect` y las ejecuciones en seco no crean tablas ni adoptan historial |
| Integridad | Las definiciones SQL tienen resúmenes de contenido; los callbacks arbitrarios deben proporcionar un `checksum` estable |
| Reversión | Las definiciones faltantes o la ausencia de manejadores `down` rechazan todo el plan antes de cualquier reversión |
| Reintento | Sin reintentos a ciegas tras un fallo de conexión ambiguo; inspecciona primero el historial duradero |
| Limpieza | Los comandos cierran las conexiones de su propiedad y conservan tanto los fallos de la operación como los de limpieza |

Las nuevas ejecuciones de migración en PostgreSQL del daemon y en SQLite local
registran sumas de comprobación a través de ese mismo motor. Las definiciones
procedurales más antiguas del daemon incluyen resúmenes de origen SHA-256
declarados, verificados contra sus archivos fuente inmutables en CI; las rutas
de transpilación e instalación no los alteran. Las nuevas definiciones SQL usan
`defineSqlMigration` para derivar su resumen directamente del SQL.

Una base de datos nueva debe superar `omnitron --json migrate up --daemon`
seguido de `omnitron --json migrate verify --daemon`. Las filas antiguas del
registro sin sumas de comprobación permanecen como `unverified`: ni la
inspección ni otro `up` inventan integridad histórica ni reemplazan los tiempos
de ejecución registrados. Los cuerpos de migración existentes y el historial no
se reescriben al añadir una declaración de suma de comprobación. Actualizar un
daemon con estas declaraciones requiere un guardian compatible con la
[transición de metadatos verificada](./backend-handoff.md#checksum-metadata-on-existing-migrations).
La CLI candidata informa de un guardian más antiguo antes de cambiar el estado
del ciclo de vida; esto es independiente de aplicar una migración de esquema o
adoptar hashes históricos.

PostgreSQL y SQLite admiten cambios de esquema transaccionales. El DDL de MySQL
puede confirmar transacciones de forma implícita, por lo que el modo por lotes
rechaza MySQL. SQLite no tiene bloqueo consultivo entre procesos: los escritores
concurrentes pueden fallar con un error de ocupado. Serializa los despliegues y
gestiona ese fallo explícitamente. Un proceso que sea propietario de un pool de
controlador debe observar sus eventos de error asíncronos, así como las promesas
de consulta rechazadas.

El modo por lotes recibe un identificador raíz de base de datos, no una
transacción propiedad del invocador. Los hooks de finalización de plugins se
ejecutan después de que se confirme el lote. `MigrationHookError.applied`
significa que el cambio en la base de datos se confirmó aunque su observador
fallara: no vuelvas a ejecutar el cuerpo de la migración para reparar un
observador.

## Adopta una aplicación existente {#adopt-an-existing-application}

Conserva el registro desplegado, los nombres de versión, la codificación de
sumas de comprobación y la identidad de bloqueo. No crees un segundo registro ni
infieras la ejecución a partir de la existencia de tablas.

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

Las identidades de bloqueo de texto usan `hashtext` de PostgreSQL, compatible
con las aplicaciones que anteriormente usaban
`pg_advisory_xact_lock(hashtext(...))`. Mantén la identidad sin cambios durante
un despliegue continuo. Las nuevas aplicaciones usan una suma de comprobación en
línea y un `execution_order` monótono; los registros existentes deben optar por
su disposición real. El adaptador rechaza una columna de ordenación solicitada
que no exista. La búsqueda del historial en PostgreSQL sigue el `search_path` de
la conexión; un `schema` explícito fija el registro a ese esquema. Un sidecar de
suma de comprobación configurado solo se crea en escrituras; la inspección nunca
lo crea. Los métodos personalizados de `MigrationHistory` permiten cumplir con las restricciones de almacenamiento existentes sin reimplementar la ejecución, las transacciones ni el bloqueo.

Una fila histórica sin suma de comprobación está **sin verificar**, no es prueba
de que el código fuente no haya cambiado. Tras revisar los artefactos aplicados,
usa las API explícitas `adoptChecksums()` o `baseline(names)` del ejecutor.
Ambas toman el bloqueo de migración; ninguna sobrescribe un resumen existente.
Una línea base registra la ejecución sin ejecutar el cuerpo de la migración,
por lo que requiere evidencia de que el esquema ya coincide.

`createHardenedRunner` y `runMigrationCli` conservan el formato anterior de
registro, bloqueo y suma de comprobación del código fuente de funciones de Titan
para los despliegues existentes. Su comportamiento de confianza en el primer uso
y deriva en reversiones sigue siendo una política de compatibilidad; las nuevas
aplicaciones deben usar `createMigrationRunner`. Los constructores de error
heredados se exportan como `LegacyMigrationLockError` y
`LegacyMigrationChecksumError`.

## Migraciones propiedad del stack {#stack-owned-migrations}

Una dependencia de base de datos no autoriza cambios de esquema. Declara un
propietario de migración mediante su alias de aplicación; el nombre de la base
de datos y el directorio del paquete pueden diferir:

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

Una única vinculación puede ser un objeto en lugar de un arreglo. El tipo
`MigrationBinding` se exporta desde `@omnitron-dev/omnitron`. Cada módulo
exporta el `defineMigrationConfig` existente mostrado arriba. Su adaptador de
historial, codificación de suma de comprobación y bloqueo permanecen
independientes; el arreglo especifica el orden de ejecución, no un registro
combinado.

`config` es relativo al `cwd` declarado de la aplicación. La compilación
ordinaria del paquete debe emitir `releaseConfig` dentro de su carga útil
compilada. Las versiones locales seleccionadas y los despliegues remotos usan
ese miembro exacto del artefacto verificado. Los miembros faltantes, modificados
o que escapen de su ámbito rechazan la ejecución; un alias importado conserva el
paquete de su productor. No hay respaldo a una copia del código fuente ni a otro
migrador.

El mismo plan normalizado dirige el arranque local, el despliegue remoto y el
diagnóstico. Antes del aprovisionamiento, el stack local valida la propiedad,
las rutas y los destinos de conexión resueltos. Antes de la primera conexión de
migración, cada configuración se importa y sus definiciones se resuelven en un
proceso hijo aislado. Las factorías de definiciones solo deben cargar
definiciones; `connect()` es responsable de crear la conexión. A continuación, la
ejecución usa `executeMigrationOperation` del propio SDK de la aplicación. Los
callbacks de SQL y de conexión aún pueden fallar en tiempo de ejecución; la
verificación previa no es garantía de que una migración tendrá éxito.

Una configuración recibe la `DATABASE_URL` resuelta completa, incluidas las
opciones de TLS y de sesión. La ruta de la base de datos debe coincidir con la
base de datos declarada. Las opciones de consulta no pueden reemplazar el host,
el puerto, la base de datos ni las credenciales de la URL. Los propietarios en
conflicto para el mismo destino resuelto rechazan el plan. La resolución del
almacén de secretos gestionado sigue formando parte del contrato de entorno
existente del stack; los secretos nunca viajan como argumentos de comando.

La preparación de migraciones valida `settings.appEnv` frente a cada aplicación
del stack antes de seleccionar a los propietarios de migración. Las aplicaciones
que no migran pueden tener sus propias anulaciones de entorno; un nombre de
aplicación desconocido sigue rechazando el plan. Cada migrador seleccionado
recibe únicamente su propio entorno de aplicación resuelto, incluidos los
secretos gestionados, en lugar del entorno de otros miembros del stack.

Todos los programas solicitados se preparan antes de ejecutar ninguno. Una
migración fallida bloquea la activación de la aplicación candidata, y una
migración interrumpida nunca se reintenta automáticamente. Los registros
confirmados previamente permanecen confirmados: no existe una transacción
global entre registros o bases de datos. Usa cambios de esquema compatibles,
copias de seguridad y `status`/`verify` antes de decidir cómo reanudar.

Los propietarios explícitos de migración en stacks remotos deben ocupar un único
nodo inequívoco, procesado antes que los consumidores. Varios propietarios
repartidos entre distintos nodos se rechazan antes del aprovisionamiento: la
ruta de despliegue actual no tiene una barrera global de migración. Una
aplicación replicada no se reduce silenciosamente a un propietario de migración
arbitrario.

### Scripts existentes {#existing-scripts}

`migrate: true` conserva el programa convencional `src/database/migrate.ts` →
`dist/database/migrate.js`, con el nombre de la base de datos como su alias de
aplicación. Para esta sintaxis de compatibilidad, un `cwd` omitido o raíz
conserva `apps/<database>`; otro `cwd` declarado tiene prioridad. El script
recibe `DATABASE_URL` y los campos de conexión con prefijo de aplicación del
productor original. Este contrato heredado no puede conservar las opciones de
consulta de la URL y las rechaza en lugar de descartar la configuración de TLS o
de enrutamiento. `migrationDir`, que nunca controló la ejecución, se rechaza con
la indicación de declarar una vinculación explícita.

La ausencia de habilitación o un valor false significa que no hay migración. Los
nodos remotos ya no infieren permiso a partir de `DATABASE_URL` ni de la
presencia de un script convencional. Las vinculaciones booleanas heredadas
describen la base de datos local de cada nodo; usa un propietario explícito para
una base de datos compartida. Las asignaciones de nodos que no son propietarios
nunca aprovisionan ni migran los servicios de su controlador.

### Vista previa y diagnóstico {#preview-and-diagnosis}

Para un stack registrado, las migraciones se ejecutan mediante el contrato de
revisión y ejecución `OmnitronProject` del daemon (`reviewStackMigrations`,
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

Un comando `omnitron infra migrate --stack <project>/<stack>` sin `--dry-run`,
`--status`, o sin ambos `--review <sha256>` y `--request-id <uuid>`, se rechaza
antes de abrir cualquier conexión a la base de datos. Reutilizar un
`--request-id` existente nunca vuelve a ejecutar una migración; en su lugar,
inspecciona su estado con `--status <uuid>`. El argumento opcional `[app]`
restringe la revisión o ejecución a un alias de aplicación. `--status` finaliza
con un código distinto de cero siempre que el `state` del recibo no sea
`succeeded`.

Sin `--stack`, en un ecosistema independiente sin una política de migración de
stack registrada, `omnitron infra migrate [app] [--dry-run]` resuelve los
paquetes del espacio de trabajo con un script `migrate` y ejecuta
`pnpm run migrate` una vez por paquete en orden de dependencias. Una política
explícita `migrate: false` nunca recurre a los scripts del espacio de trabajo.

El diagnóstico del stack en la Console y la CLI muestra los propietarios y la
disponibilidad de los programas sin ejecutar configuraciones ni abrir una
conexión a la base de datos. El acceso a la base de datos, la compatibilidad del
esquema y la finalización de la migración siguen siendo evidencias
independientes. Los workers en tiempo de ejecución deben inspeccionar su esquema
requerido mediante la API de solo lectura del ejecutor en lugar de aplicar DDL
al iniciar.

## Verificar una versión de retorno antes de la primera escritura {#post-write-recovery}

Suponga que una nueva versión añade una columna y comienza a escribir en ella. Es posible que la aplicación que se ejecutaba anteriormente ya no comprenda las filas almacenadas. Revise tres versiones emitidas antes de programar un ensayo.

| Rol | Pregunta |
| --- | --- |
| `incumbent` | ¿Qué versión sirve tráfico actualmente? |
| `candidate` | ¿Qué archivos de migración añade la versión propuesta? |
| `recovery` | ¿Qué versión de retorno puede preservar ese historial después de que comiencen las escrituras? |

El punto de entrada del lado del servidor `@omnitron-dev/omnitron/recovery-review` lee
fuentes locales de Git, manifiestos y archivos empaquetados. Este asistente devuelve las rutas de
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

Proporcione `registeredRoot` como el directorio físico absoluto de configuración
y `apps` como la lista completa de alias de artefactos, incluidas las cargas estáticas.
Cada rol necesita su propio `release`, `manifestSha256`, `storeRoot` y
`sourceRoot`. Utilice los bytes del manifiesto emitido y un checkout limpio de las fuentes
con el mismo prefijo de configuración que el proyecto registrado.

Una discrepancia puede identificar archivos no registrados, fuentes ausentes o sumas de comprobación modificadas.
Conserve los inventarios originales e investigue el rol afectado.
`reviewHistoricalMigrationScope` puede explicar el límite histórico del productor
para un empaquetador compatible. No otorga permiso para desplegar.

El mismo punto de entrada `@omnitron-dev/omnitron/recovery-review` también exporta los
asistentes de recuperación de manejadores y verificación de transcripciones utilizados durante la
calificación sin conexión:

- `prepareHandlerRecovery(request)` y `stageHandlerRecoveryInputs(request, staging)`
  validan y preparan las entradas de cambio de manejadores entre los tres roles.
- `reviewHandlerRecovery(request, proof)` comprueba el plan de recuperación preparado
  frente a la evidencia de reproducción capturada (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` valida las entradas fijadas de perfiles de esbuild
  (`EsbuildProfile`, `EsbuildPins`) entre los artefactos de la versión.
- `verifyRecoveryTranscript(input)` verifica una transcripción de recuperación grabada
  frente a los resultados de calificación esperados (`RecoveryQualificationExpected`).

Una revisión de fuentes exitosa aún deja abierta una cuestión de compatibilidad de datos.
Ejecute el pipeline de calificación de recuperación en un entorno de QA aislado, ejercite las nuevas
escrituras y compruebe la versión de retorno frente a esas filas. Conserve el ID de ejecución exitoso
y el commit de prueba. Consulte los
[requisitos de evidencia de versión](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline).

## Uso programático y límites de responsabilidad {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` es la capa de operación reutilizable de la CLI.
Se encarga de la limpieza de conexiones y devuelve información de integridad. Los ejecutores
directos exponen `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` y
`adoptChecksums`. `createMigrationRunnerWithPlugins` añade hooks de ciclo de vida sin
cambiar el motor de ejecución. Utilice `migrationSqlClient(db)` para SQL parametrizado
en la conexión actual del ejecutor. `loadMigrationFiles(directory)` comparte el
cargador de archivos de Node con la CLI de compatibilidad y preserva las sumas de comprobación exportadas explícitamente.
`migrationLockKey(databaseName)` reproduce la identidad de bloqueo histórica de esa CLI para los hooks de inicio;
mantenga la misma identidad en todos los puntos de entrada.

Kysera sigue siendo instalable de forma independiente y posee los mecanismos de persistencia.
Titan añade DI, ciclo de vida de conexiones y contexto ambiental de transacciones. Omnitron
añade valores operativos predeterminados, comandos y diagnósticos. Las aplicaciones son propietarias de los cambios de esquema
y de las transformaciones de datos específicas del dominio. Console consume los resultados de RPC;
no tiene motor de migración y nunca posee credenciales de base de datos.

Para la recuperación y entrega de notificaciones, consulte [Diagnósticos operativos](diagnostics.md).
