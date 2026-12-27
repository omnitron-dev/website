---
id: "es/omnitron/migrations"
slug: "/es/docs/omnitron/migrations"
title: "Migraciones de base de datos"
description: "Define, inspecciona y ejecuta migraciones de base de datos mediante la API compartida y la CLI de Omnitron."
locale: "es"
canonicalId: "omnitron/migrations"
canonicalSha256: "33568be0a7751c7b"
---

# Migraciones de base de datos {#database-migrations}

Usa `@omnitron-dev/omnitron/migration` para definir, ejecutar e inspeccionar
migraciones. `omnitron migrate` utiliza esa misma API. Las aplicaciones no
necesitan una dependencia separada de Kysera ni una segunda CLI de migraciones.

## Comienza con una configuración {#start-with-one-configuration}

Instala Omnitron y el controlador que utilice tu aplicación. Este ejemplo de
PostgreSQL toma prestado un pool a través de un adaptador acotado; no inicializa
Titan DI ni inicia el demonio.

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
selecciona explícitamente el registro y la base de datos del demonio. No puede
combinarse con `--config`. `--to NAME` aplica un prefijo inclusivo; `--steps N`
solo es válido para `down`. Los argumentos no válidos o conflictivos fallan
antes de abrir una base de datos.

`verify` termina con código de salida 2 ante definiciones modificadas, archivos
faltantes **o sumas de verificación desconocidas**. Una operación exitosa
termina con código 0; otros fallos usan un código de salida distinto de cero e
incluyen la causa y una guía de recuperación. La salida JSON usa el contrato
habitual de Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Las escrituras directas de migración mediante la CLI requieren autoridad de ciclo de vida independiente. En un controlador inscrito, usa el [plan de esquema del backend](./cli.md#backend-replacement) para los cambios de esquema del demonio. Para un ecosistema independiente que proporcione scripts de migración de paquetes, `omnitron infra migrate --dry-run` enumera los paquetes resueltos en orden de dependencias.

## Garantías y límites {#guarantees-and-limits}

| Mecanismo | Comportamiento |
| --- | --- |
| Ejecución | Kysera posee el único motor, incluidas la CLI y las API de compatibilidad de Titan |
| Bloqueo en PostgreSQL | Una conexión fijada mantiene el bloqueo consultivo y ejecuta las migraciones; un pool de una conexión funciona |
| Atomicidad predeterminada | Cada cuerpo de migración, fila de historial y suma de verificación se confirman juntos |
| Atomicidad por lotes | `transactionMode: 'batch'` confirma toda la operación junta; requiere transacciones y detenerse ante errores |
| Inspección | `status`, `inspect` y las ejecuciones en seco no crean tablas ni adoptan historial |
| Integridad | Las definiciones SQL tienen resúmenes de contenido; los callbacks arbitrarios deben proporcionar un `checksum` estable |
| Reversión | Las definiciones faltantes o los manejadores `down` faltantes rechazan todo el plan antes de cualquier reversión |
| Reintento | Sin reintento ciego tras un fallo de conexión ambiguo; inspecciona primero el historial duradero |
| Limpieza | Los comandos cierran las conexiones que poseen y conservan tanto los fallos de operación como los de limpieza |

Las nuevas ejecuciones de migración de PostgreSQL del demonio y de SQLite local
registran sumas de verificación mediante ese mismo motor. Las definiciones
procedimentales más antiguas del demonio llevan declarados resúmenes fuente
SHA-256, comprobados en CI frente a sus archivos fuente inmutables; la
transpilación y las rutas de instalación no los alteran. Las nuevas definiciones
SQL usan `defineSqlMigration` para derivar su resumen directamente del SQL.

Una base de datos nueva debe superar `omnitron --json migrate up --daemon` seguido
de `omnitron --json migrate verify --daemon`. Las filas de diario más antiguas
sin sumas de verificación permanecen como `unverified`: ni la inspección ni otro
`up` inventan integridad histórica ni reemplazan los tiempos de ejecución
registrados. Los cuerpos de migración y el historial existentes no se reescriben
al añadir una declaración de suma de verificación. Actualizar un demonio con
estas declaraciones requiere un guardián que admita la
[transición de metadatos verificados](./backend-handoff.md#checksum-metadata-on-existing-migrations).
La CLI candidata informa de un guardián más antiguo antes de cambiar el estado
del ciclo de vida; esto es independiente de aplicar una migración de esquema o
adoptar hashes históricos.

PostgreSQL y SQLite admiten cambios de esquema transaccionales. El DDL de MySQL
puede confirmarse implícitamente, por lo que el modo por lotes rechaza MySQL.
SQLite no tiene bloqueo consultivo entre procesos: los escritores concurrentes
pueden fallar con un error de ocupado. Serializa los despliegues y gestiona ese
fallo explícitamente. Un proceso que posea un pool de controlador debe observar
sus eventos de error asíncronos además de las promesas de consulta rechazadas.

El modo por lotes recibe un identificador raíz de base de datos, no una
transacción propiedad del llamador. Los hooks de finalización de plugins se
ejecutan después de confirmarse el lote. `MigrationHookError.applied` significa
que el cambio de base de datos se confirmó aunque su observador falló: no
vuelvas a ejecutar el cuerpo de la migración para reparar un observador.

## Adopta una aplicación existente {#adopt-an-existing-application}

Conserva el diario desplegado, los nombres de versión, la codificación de sumas de
verificación y la identidad de bloqueo. No crees un segundo diario ni infieras la
ejecución a partir de tablas existentes.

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
con aplicaciones que antes usaban `pg_advisory_xact_lock(hashtext(...))`. Mantén
la identidad sin cambios durante un despliegue progresivo. Las aplicaciones nuevas
usan una suma de verificación en línea y un `execution_order` monótono; los
diarios existentes deben optar explícitamente por su disposición real. El
adaptador rechaza una columna de ordenación solicitada que no exista. La
búsqueda del historial en PostgreSQL sigue el `search_path` de la conexión; un
`schema` explícito fija el diario a ese esquema. Un sidecar de sumas de
verificación configurado se crea únicamente en escrituras; la inspección nunca
lo crea. Los métodos personalizados de `MigrationHistory` permiten adaptar
restricciones de almacenamiento existentes sin reimplementar la ejecución, las
transacciones ni el bloqueo.

Una fila histórica sin suma de verificación es **unverified**, no una prueba de
fuente sin cambios. Tras revisar los artefactos aplicados, usa las API explícitas
del ejecutor `adoptChecksums()` o `baseline(names)`. Ambas toman el bloqueo de
migración; ninguna sobrescribe un resumen existente. Una línea base registra la
ejecución sin ejecutar el cuerpo de la migración, por lo que requiere evidencia
de que el esquema ya coincide.

`createHardenedRunner` y `runMigrationCli` conservan el formato anterior de
diario, bloqueo y suma de verificación del código fuente de funciones de Titan
para despliegues existentes. Su comportamiento de confianza en el primer uso y
deriva en reversiones sigue siendo una política de compatibilidad; las
aplicaciones nuevas deben usar `createMigrationRunner`. Los constructores de
errores heredados se exportan como `LegacyMigrationLockError` y
`LegacyMigrationChecksumError`.

## Migraciones propiedad del stack {#stack-owned-migrations}

Una dependencia de base de datos no autoriza cambios de esquema. Declara un único
propietario de migraciones mediante su alias de aplicación; el nombre de la base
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

Un enlace individual puede ser un objeto en lugar de un arreglo. El tipo
`MigrationBinding` se exporta desde `@omnitron-dev/omnitron`. Cada módulo exporta
el `defineMigrationConfig` existente mostrado arriba. Su adaptador de historial,
codificación de sumas de verificación y bloqueo siguen siendo independientes; el
arreglo especifica el orden de ejecución, no un diario fusionado.

`config` es relativo al `cwd` declarado de la aplicación. La compilación
ordinaria del paquete debe emitir `releaseConfig` dentro de su carga útil
compilada. Las versiones locales seleccionadas y los despliegues remotos usan
ese miembro exacto del artefacto verificado. Los miembros faltantes, modificados o
que escapan del ámbito rechazan la ejecución; un alias importado conserva el
paquete de su productor. No hay respaldo a una copia de código fuente ni a otro
migrador.

El mismo plan normalizado dirige el arranque local, el despliegue remoto y el
diagnóstico. Antes del aprovisionamiento, el stack local valida la propiedad,
las rutas y los destinos de conexión resueltos. Antes de la primera conexión de
migración, cada configuración se importa y sus definiciones se resuelven en un
proceso hijo aislado. Las factorías de definiciones solo deben cargar
definiciones; `connect()` posee la creación de la conexión. La ejecución usa
entonces `executeMigrationOperation` del propio SDK de la aplicación. Los
callbacks de SQL y conexión aún pueden fallar en tiempo de ejecución; la
comprobación previa no es prueba de que una migración vaya a tener éxito.

Una configuración recibe la `DATABASE_URL` completa resuelta, incluidas las
opciones de TLS y sesión. La ruta de la base de datos debe coincidir con la base
de datos declarada. Las opciones de consulta no pueden reemplazar el host,
puerto, base de datos ni credenciales de la URL. Propietarios en conflicto de un
mismo destino resuelto rechazan el plan. La resolución de bóveda gestionada
sigue formando parte del contrato de entorno existente del stack; los secretos
nunca viajan como argumentos de comando.

La preparación de migraciones valida `settings.appEnv` frente a cada aplicación
del stack antes de seleccionar propietarios de migraciones. Las aplicaciones que
no migran pueden tener sus propias anulaciones de entorno; un nombre de
aplicación desconocido sigue rechazando el plan. Cada migrador seleccionado recibe
únicamente su propio entorno de aplicación resuelto, incluidos los secretos
gestionados, en lugar del entorno de otros miembros del stack.

Todos los programas solicitados se preparan antes de ejecutar ninguno. Una
migración fallida bloquea la activación de la aplicación candidata, y una
migración interrumpida nunca se reintenta automáticamente. Los registros
confirmados previamente permanecen confirmados: no existe una transacción global
entre registros o bases de datos. Usa cambios de esquema compatibles, copias de
seguridad y `status`/`verify` antes de decidir cómo reanudar.

Los propietarios explícitos de migraciones en stacks remotos deben ocupar un
nodo inequívoco, procesado antes que los consumidores. Varios propietarios
repartidos en distintos nodos se rechazan antes del aprovisionamiento: la ruta
de despliegue actual no tiene barrera global de migraciones. Una aplicación
replicada no se reduce silenciosamente a un propietario de migraciones
arbitrario.

### Scripts existentes {#existing-scripts}

`migrate: true` conserva el programa convencional `src/database/migrate.ts` →
`dist/database/migrate.js`, con el nombre de la base de datos como su alias de
aplicación. Para esta grafía de compatibilidad, un `cwd` omitido o raíz conserva
`apps/<database>`; otro `cwd` declarado tiene prioridad. El script recibe
`DATABASE_URL` y los campos de conexión con prefijo de aplicación del productor
original. Este contrato heredado no puede conservar opciones de consulta de URL y
las rechaza en lugar de descartar ajustes de TLS o enrutamiento.
`migrationDir`, que nunca controló la ejecución, se rechaza con la indicación de
declarar un enlace explícito.

La inclusión ausente o falsa significa sin migración. Los nodos remotos ya no
infieren permiso a partir de `DATABASE_URL` ni de la presencia de un script
convencional. Los enlaces booleanos heredados describen la base de datos local de
cada nodo; usa un propietario explícito para una base de datos compartida. Las
asignaciones de nodos no propietarios nunca aprovisionan ni migran sus
servicios del controlador.

### Vista previa y diagnóstico {#preview-and-diagnosis}

```bash
omnitron infra migrate --stack dev --dry-run
omnitron infra migrate --stack dev
```

El comando independiente usa los mismos destinos declarados y configuraciones
ordenadas. Lee el entorno explícito de la aplicación y del stack, o el entorno
invocador; no inventa valores predeterminados de conexión ni recupera una bóveda
gestionada. Un stack inscrito o remoto requiere el controlador elegido. Si no
existe ninguna política de migración de base de datos, la ruta más antigua
invocada explícitamente `infra migrate` sigue ejecutando los scripts `migrate` de
los paquetes del espacio de trabajo en orden de dependencias. Una política falsa
explícita nunca recurre a esos scripts.

En Omnitron 0.4.12 y 0.4.13, seleccionar un stack declarado no pone el entorno de
aplicación resuelto del propietario a disposición de este comando
independiente. Si la URL de la base de datos existe únicamente en ese entorno
gestionado, la planificación falla antes de que se ejecute cualquier SQL de
migración. El propietario de migraciones declarado y la capacidad de la CLI para
resolver su conexión son comprobaciones independientes.

El diagnóstico del stack en la consola y en la CLI muestra los propietarios y la
disponibilidad de programas sin ejecutar configuraciones ni abrir una conexión a
la base de datos. El acceso a la base de datos, la compatibilidad del esquema y
la finalización de la migración siguen siendo evidencias independientes. Los
trabajadores en tiempo de ejecución deben inspeccionar su esquema requerido
mediante la API de solo lectura del ejecutor en lugar de aplicar DDL en el
arranque.

## Verificar una versión de retorno antes de la primera escritura {#post-write-recovery}

Supongamos que una nueva versión añade una columna y comienza a escribir en ella. Es posible que la aplicación que estaba ejecutándose previamente ya no comprenda las filas almacenadas. Revise tres versiones emitidas antes de programar un ensayo.

| Rol | Pregunta |
| --- | --- |
| `incumbent` | ¿Qué versión atiende actualmente el tráfico? |
| `candidate` | ¿Qué archivos de migración añade la versión propuesta? |
| `recovery` | ¿Qué versión de retorno puede preservar ese historial después de que comiencen las escrituras? |

El punto de entrada del lado del servidor `@omnitron-dev/omnitron/recovery-review` lee fuentes locales de Git, manifiestos y archivos comprimidos. Esta función auxiliar devuelve las rutas de migración que deben examinarse en QA.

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

Proporcione `registeredRoot` como el directorio de configuración físico absoluto y `apps` como la lista completa de alias de artefactos, incluidas las cargas útiles estáticas. Cada rol necesita sus propios `release`, `manifestSha256`, `storeRoot` y `sourceRoot`. Utilice los bytes del manifiesto emitido y un checkout limpio del código fuente con el mismo prefijo de configuración que el proyecto registrado.

Una discrepancia puede identificar archivos no registrados, fuentes ausentes o sumas de comprobación modificadas. Conserve los inventarios originales e investigue el rol afectado. `reviewHistoricalMigrationScope` puede explicar el límite histórico del productor para un empaquetador compatible. No otorga permiso para desplegar.

Una revisión exitosa del código fuente aún deja pendiente una cuestión de compatibilidad de datos. Ejecute el Pipeline de calificación de recuperación en un entorno de QA aislado, ejercite las nuevas escrituras y compruebe la versión de retorno frente a esas filas. Conserve el ID de ejecución exitosa y el commit de prueba. Consulte los [requisitos de evidencia de versión](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/README.md#check-three-issued-releases-offline).

## Uso programático y límites de responsabilidad {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` es la capa de operación reutilizable de la CLI. Se encarga de limpiar la conexión y devuelve información de integridad. Los ejecutores directos exponen `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` y `adoptChecksums`. `createMigrationRunnerWithPlugins` añade hooks de ciclo de vida sin cambiar el motor de ejecución. Utilice `migrationSqlClient(db)` para SQL parametrizado en la conexión actual del ejecutor. `loadMigrationFiles(directory)` comparte el cargador de archivos de Node con la CLI de compatibilidad y preserva las sumas de comprobación exportadas explícitamente. `migrationLockKey(databaseName)` reproduce la identidad de bloqueo histórica de esa CLI para los hooks de inicio; mantenga la misma identidad en todos los puntos de entrada.

Kysera sigue siendo instalable de forma independiente y es responsable de los mecanismos de persistencia. Titan añade inyección de dependencias (DI), ciclo de vida de conexiones y contexto ambiental de transacciones. Omnitron añade valores predeterminados operativos, comandos y diagnósticos. Las aplicaciones son responsables de los cambios de esquema y las transformaciones de datos específicas del dominio. La Console consume los resultados de RPC; no tiene motor de migración y nunca posee credenciales de base de datos.

Para recuperación y entrega de notificaciones, consulte [Diagnósticos operativos](diagnostics.md).
