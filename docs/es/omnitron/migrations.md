---
id: "es/omnitron/migrations"
slug: "/es/docs/omnitron/migrations"
title: "Migraciones de bases de datos"
description: "Define, inspecciona y ejecuta migraciones de bases de datos mediante la API y la CLI compartidas de Omnitron."
locale: "es"
canonicalId: "omnitron/migrations"
canonicalSha256: "99f600798d795dd6"
---

# Migraciones de bases de datos {#database-migrations}

Usa `@omnitron-dev/omnitron/migration` para la definición, ejecución e
inspección de migraciones. `omnitron migrate` utiliza esa misma API. Las aplicaciones no necesitan una
dependencia independiente de Kysera ni una segunda CLI de migraciones.

## Comienza con una sola configuración {#start-with-one-configuration}

Instala Omnitron y el controlador que utiliza tu aplicación. Este ejemplo de PostgreSQL
toma prestado un pool mediante un adaptador reducido; no inicializa la inyección de dependencias de Titan ni inicia
el demonio.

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

`--config path/to/config.ts` selecciona otra configuración. El comando predeterminado
es `status`; la inspección nunca aplica migraciones. `--daemon` selecciona explícitamente
el registro y la base de datos del demonio. No puede combinarse con `--config`.
`--to NAME` aplica un prefijo inclusivo; `--steps N` solo es válido para `down`.
Los argumentos inválidos o en conflicto fallan antes de abrir una base de datos.

`verify` finaliza con código 2 ante definiciones modificadas, archivos faltantes **o sumas de comprobación
desconocidas**. Una operación exitosa finaliza con 0; otros fallos utilizan un código de
salida distinto de cero e incluyen la causa y una guía de recuperación. La salida JSON usa el
contrato habitual de Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Las escrituras directas de migraciones desde la CLI requieren autoridad de ciclo de vida independiente. En un controlador inscrito, utiliza el [plan de esquema del backend](./cli.md#backend-replacement) para los cambios de esquema del demonio. Para un ecosistema independiente que proporcione scripts de migración de paquetes, `omnitron infra migrate --dry-run` enumera los paquetes resueltos en orden de dependencias.

## Garantías y límites {#guarantees-and-limits}

| Mecanismo | Comportamiento |
| --- | --- |
| Ejecución | Kysera es propietario del motor único, incluidas la CLI y las API de compatibilidad de Titan |
| Bloqueo en PostgreSQL | Una única conexión fijada mantiene el bloqueo consultivo y ejecuta las migraciones; funciona un pool de una sola conexión |
| Atomicidad predeterminada | El cuerpo de cada migración, la fila de historial y la suma de comprobación se confirman juntos |
| Atomicidad por lotes | `transactionMode: 'batch'` confirma toda la operación de forma conjunta; requiere transacciones y detenerse ante errores |
| Inspección | `status`, `inspect` y las ejecuciones en seco no crean tablas ni adoptan historial |
| Integridad | Las definiciones SQL tienen resúmenes de contenido; los callbacks arbitrarios deben proporcionar un `checksum` estable |
| Reversión | Las definiciones faltantes o la ausencia de manejadores `down` rechazan todo el plan antes de cualquier reversión |
| Reintento | No se realizan reintentos ciegos tras un fallo de conexión ambiguo; inspecciona primero el historial duradero |
| Limpieza | Los comandos cierran sus conexiones propias y preservan tanto los fallos de operación como los de limpieza |

Las nuevas ejecuciones de migración en PostgreSQL del demonio y en SQLite local registran sumas de comprobación a través de
ese mismo motor. Las definiciones procedimentales anteriores del demonio llevan resúmenes de origen SHA-256
declarados, verificados frente a sus archivos de origen inmutables en CI; las rutas de transpilación
e instalación no los alteran. Las nuevas definiciones SQL utilizan
`defineSqlMigration` para derivar su resumen directamente del SQL.

Una base de datos nueva debe superar `omnitron --json migrate up --daemon` seguido de
`omnitron --json migrate verify --daemon`. Las filas más antiguas del diario sin sumas de comprobación
permanecen como `unverified`: ni la inspección ni otro `up` inventan integridad
histórica ni reemplazan los tiempos de ejecución registrados. Los cuerpos de migración y el historial
existentes no se reescriben al añadir una declaración de suma de comprobación. Actualizar un demonio
con estas declaraciones requiere un guardián que admita la
[transición verificada de metadatos](./backend-handoff.md#checksum-metadata-on-existing-migrations).
La CLI candidata informa si el guardián es anterior antes de cambiar el estado del ciclo de vida;
esto es independiente de aplicar una migración de esquema o adoptar hashes históricos.

PostgreSQL y SQLite admiten cambios de esquema transaccionales. El DDL de MySQL puede confirmar
de forma implícita, por lo que el modo por lotes rechaza MySQL. SQLite no tiene un bloqueo consultivo
entre procesos: los escritores concurrentes pueden fallar con un error de ocupado. Serializa los despliegues y
maneja ese fallo explícitamente. Un proceso propietario de un pool de controlador debe observar
sus eventos de error asíncronos, así como las promesas de consulta rechazadas.

El modo por lotes recibe un identificador raíz de base de datos, no una transacción propiedad del invocador. Los hooks
de finalización de complementos se ejecutan después de que se confirme el lote. `MigrationHookError.applied` significa que
el cambio en la base de datos se confirmó aunque su observador haya fallado: no vuelvas a ejecutar el
cuerpo de la migración para reparar un observador.

## Adopta una aplicación existente {#adopt-an-existing-application}

Conserva el diario desplegado, los nombres de versión, la codificación de sumas de comprobación y la identidad
de bloqueo. No crees un segundo diario ni infieras la ejecución a partir de tablas existentes.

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

Las identidades de bloqueo de texto utilizan `hashtext` de PostgreSQL, compatibles con aplicaciones
que anteriormente usaban `pg_advisory_xact_lock(hashtext(...))`. Mantén la identidad
sin cambios durante un despliegue continuo. Las aplicaciones nuevas usan una suma de comprobación en línea
y un `execution_order` monótono; los diarios existentes deben optar explícitamente por su diseño
real. El adaptador rechaza una columna de ordenación solicitada que no exista.
La búsqueda del historial en PostgreSQL sigue el `search_path` de la conexión; un
`schema` explícito fija el diario a ese esquema. Un sidecar de suma de comprobación configurado se crea
únicamente en las escrituras; la inspección nunca lo crea. Los métodos personalizados de `MigrationHistory` admiten restricciones de almacenamiento existentes sin
reimplementar la ejecución, las transacciones ni el bloqueo.

Una fila histórica sin suma de comprobación está **sin verificar**, no constituye prueba de código fuente sin cambios.
Después de revisar los artefactos aplicados, utiliza las API explícitas del ejecutor
`adoptChecksums()` o `baseline(names)`. Ambas adquieren el bloqueo de migración;
ninguna sobrescribe un resumen existente. Una línea base registra la ejecución sin
ejecutar el cuerpo de la migración, por lo que requiere evidencia de que el esquema ya
coincide.

`createHardenedRunner` y `runMigrationCli` conservan el formato anterior del diario de Titan,
de bloqueo y de suma de comprobación del código fuente de funciones para los despliegues existentes. Su
comportamiento de confianza en el primer uso y deriva en la reversión siguen siendo políticas de compatibilidad;
las aplicaciones nuevas deben usar `createMigrationRunner`. Los constructores de error heredados
se exportan como `LegacyMigrationLockError` y `LegacyMigrationChecksumError`.

## Migraciones propiedad del stack {#stack-owned-migrations}

Una dependencia de base de datos no autoriza cambios de esquema. Declara un único propietario de migraciones
mediante su alias de aplicación; el nombre de la base de datos y el directorio del paquete pueden diferir:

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

Una sola vinculación puede ser un objeto en lugar de un arreglo. El tipo `MigrationBinding`
se exporta desde `@omnitron-dev/omnitron`. Cada módulo exporta el
`defineMigrationConfig` existente mostrado anteriormente. Su adaptador de historial, codificación de suma de comprobación y
bloqueo permanecen independientes; el arreglo especifica el orden de ejecución, no un diario fusionado.

`config` es relativo al `cwd` declarado de la aplicación. La compilación normal del paquete
debe emitir `releaseConfig` dentro de su carga útil compilada. Las versiones locales seleccionadas
y los despliegues remotos utilizan ese miembro exacto del artefacto verificado. Los miembros faltantes,
modificados o que escapen de la ruta rechazan la ejecución; un alias importado conserva el paquete de su productor.
No existe respaldo hacia un checkout de código fuente ni hacia otro migrador.

El mismo plan normalizado dirige el inicio local, el despliegue remoto y el diagnóstico.
Antes del aprovisionamiento, el stack local valida la propiedad, las rutas y los destinos de conexión
resueltos. Antes de la primera conexión de migración, cada configuración se
importa y sus definiciones se resuelven en un proceso hijo aislado. Las fábricas de definiciones
solo deben cargar definiciones; `connect()` es responsable de crear la conexión. A continuación, la ejecución utiliza
`executeMigrationOperation` del propio SDK de la aplicación. Los callbacks SQL y de conexión
aún pueden fallar en tiempo de ejecución; la verificación previa no es prueba de que una migración vaya a
tener éxito.

Una configuración recibe la `DATABASE_URL` resuelta completa, incluidas las opciones de TLS y de sesión.
La ruta de la base de datos debe coincidir con la base de datos declarada. Las opciones de consulta no pueden
reemplazar el host, el puerto, la base de datos ni las credenciales de la URL. Los propietarios en conflicto del mismo
destino resuelto rechazan el plan. La resolución de bóveda administrada sigue formando parte del
contrato de entorno existente del stack; los secretos nunca viajan como argumentos de comando.

La preparación de migraciones valida `settings.appEnv` frente a cada aplicación del
stack antes de seleccionar a los propietarios de migraciones. Las aplicaciones que no migran pueden tener sus
propias sobrescrituras de entorno; un nombre de aplicación desconocido sigue rechazando el plan.
Cada migrador seleccionado recibe únicamente su propio entorno de aplicación resuelto,
incluidos los secretos administrados, en lugar del entorno de otros miembros del stack.

Todos los programas solicitados se preparan antes de ejecutar cualquiera de ellos. Una migración fallida bloquea
la activación de la aplicación candidata, y una migración interrumpida nunca se reintenta
automáticamente. Los registros confirmados previamente permanecen confirmados: no existe una transacción global
entre registros ni entre bases de datos. Utiliza cambios de esquema compatibles, copias de seguridad
y `status`/`verify` antes de decidir cómo reanudar.

Los propietarios de migraciones explícitos en stacks remotos deben ocupar un único nodo inequívoco, procesado
antes que los consumidores. Varios propietarios distribuidos en nodos distintos se rechazan antes del
aprovisionamiento: la ruta de despliegue actual no dispone de una barrera de migración global. Una aplicación
replicada no se reduce silenciosamente a un propietario de migración arbitrario.

### Scripts existentes {#existing-scripts}

`migrate: true` conserva el programa convencional `src/database/migrate.ts` →
`dist/database/migrate.js`, con el nombre de la base de datos como su alias de aplicación.
Para esta sintaxis de compatibilidad, un `cwd` omitido o raíz mantiene `apps/<database>`;
otro `cwd` declarado tiene prioridad. El script recibe `DATABASE_URL` y los
campos de conexión con prefijo de aplicación del productor original. Este contrato heredado no puede
conservar opciones de consulta de la URL y las rechaza en lugar de descartar la configuración de TLS o de enrutamiento.
`migrationDir`, que nunca controló la ejecución, se rechaza indicando como solución
declarar una vinculación explícita.

La ausencia de activación o su valor en falso significa que no hay migración. Los nodos remotos ya no infieren permisos
a partir de `DATABASE_URL` ni de la presencia de un script convencional. Las vinculaciones booleanas heredadas
describen la base de datos local de cada nodo; utiliza un propietario explícito para una base de datos compartida.
Las asignaciones de nodos que no son propietarios nunca aprovisionan ni migran los servicios de su controlador.

### Vista previa y diagnóstico {#preview-and-diagnosis}

Para un stack registrado, las migraciones se ejecutan mediante el contrato de revisión y ejecución
de `OmnitronProject` del demonio (`reviewStackMigrations`, `migrateStack`,
`getStackMigration`):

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

# 5. Review and execute prepared local release migrations with a per-program ledger:
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json --dry-run
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json \
  --review <migration-digest> --request-id <operation-uuid>
```

Añadir `--release <id> --ledger <file>` (un arreglo JSON ordenado de hasta 512 KiB por
programa de migración) enruta a través de `OmnitronProject.reviewReleaseMigrations` y
`migrateRelease`, validando el libro mayor de cada programa frente a las vinculaciones de PostgreSQL
retenidas, revisando como máximo un cambio de montaje de puerta de enlace de solo lectura
(`gatewayTransition`, `activationAuthorized: false`), informando los conflictos de recursos activos
*antes* del apagado de la aplicación (y volviendo a comprobarlos inmediatamente antes de la
ejecución), y admitiendo la omisión revisada de volcados desconocidos únicamente en un contenedor
PostgreSQL demostrablemente retirado (`retiredBackup`).

Un comando `omnitron infra migrate --stack <project>/<stack>` sin `--dry-run`,
`--status`, ni ambos `--review <sha256>` y `--request-id <uuid>` es rechazado
antes de abrir ninguna conexión a la base de datos. Reutilizar un `--request-id` existente nunca
vuelve a ejecutar una migración; en su lugar, inspecciona su estado con `--status <uuid>`. El argumento opcional
`[app]` limita la revisión o ejecución a un alias de aplicación. `--status`
finaliza con código distinto de cero siempre que el `state` del recibo no sea `succeeded`.

Sin `--stack`, en un ecosistema independiente sin una política de migración de stack
registrada, `omnitron infra migrate [app] [--dry-run]` resuelve los paquetes del espacio de trabajo
con un script `migrate` y ejecuta `pnpm run migrate` una vez por paquete en
orden de dependencias. Una política explícita `migrate: false` nunca recurre a los
scripts del espacio de trabajo.

El diagnóstico del stack en la Consola y la CLI muestra los propietarios y la disponibilidad de programas sin ejecutar
configuraciones ni abrir una conexión a la base de datos. El acceso a la base de datos, la compatibilidad del esquema y la
finalización de la migración siguen siendo evidencias separadas. Los workers en tiempo de ejecución deben inspeccionar su
esquema requerido mediante la API de solo lectura del ejecutor en lugar de aplicar DDL al iniciar.

## Comprobar una versión de retorno antes de la primera escritura {#post-write-recovery}

Suponga que una nueva versión añade una columna y comienza a escribir en ella. Es posible que la aplicación que estaba en ejecución anteriormente ya no comprenda las filas almacenadas. Revise tres versiones emitidas antes de programar un ensayo.

| Rol | Pregunta |
| --- | --- |
| `incumbent` | ¿Qué versión atiende el tráfico actualmente? |
| `candidate` | ¿Qué archivos de migración añade la versión propuesta? |
| `recovery` | ¿Qué versión de retorno puede preservar ese historial después de que comiencen las escrituras? |

El punto de entrada del lado del servidor `@omnitron-dev/omnitron/recovery-review` lee fuentes de Git locales, manifiestos y archivos empaquetados. Esta función auxiliar devuelve las rutas de migración que deben examinarse en QA.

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

Proporcione `registeredRoot` como el directorio de configuración físico absoluto y `apps` como la lista completa de alias de artefactos, incluidas las cargas útiles estáticas. Cada rol necesita sus propios `release`, `manifestSha256`, `storeRoot` y `sourceRoot`. Utilice los bytes del manifiesto emitido y una copia limpia del código fuente con el mismo prefijo de configuración que el proyecto registrado.

Una discrepancia puede identificar archivos no registrados, fuentes ausentes o sumas de verificación modificadas. Conserve los inventarios originales e investigue el rol afectado. `reviewHistoricalMigrationScope` puede explicar el límite histórico del productor para un empaquetador compatible. No otorga permiso para desplegar.

El mismo punto de entrada `@omnitron-dev/omnitron/recovery-review` también exporta las funciones auxiliares de recuperación de manejadores y verificación de transcripciones utilizadas durante la calificación sin conexión:

- `prepareHandlerRecovery(request)` y `stageHandlerRecoveryInputs(request, staging)` validan y preparan las entradas de cambio de manejadores en los tres roles.
- `reviewHandlerRecovery(request, proof)` comprueba el plan de recuperación preparado frente a la evidencia de reproducción capturada (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` valida las entradas fijadas del perfil de esbuild (`EsbuildProfile`, `EsbuildPins`) en los artefactos de la versión.
- `verifyRecoveryTranscript(input)` verifica una transcripción de recuperación registrada frente a los resultados de calificación esperados (`RecoveryQualificationExpected`).

Una revisión de código fuente exitosa aún deja abierta una cuestión de compatibilidad de datos. Ejecute el Pipeline de calificación de recuperación en un entorno de QA aislado, pruebe las nuevas escrituras y compruebe la versión de retorno frente a esas filas. Conserve el ID de ejecución exitosa y el commit de prueba (`probeCommit` acepta OID de Git completos en minúsculas de 40 caracteres SHA-1 o 64 caracteres SHA-256 tanto en Console como en `reviewedDeploymentRecovery`). Consulte los [requisitos de evidencia de la versión](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/README.md#check-three-issued-releases-offline).

## Migraciones aditivas de PostgreSQL revisadas y propietario de datos {#reviewed-additive-postgres-migrations}

Las comprobaciones de despliegue habituales `preserve` y `seamless` rechazan las adiciones al historial de migraciones. Para aplicar una migración aditiva de PostgreSQL revisada entre una versión activa inmutable **A** (titular), una candidata preparada **B** y una versión de retorno preparada distinta **C** (que comparte el historial de migraciones y los archivos estáticos de B, siendo capaz de servir datos escritos por B), utilice `pnpm exec xec migrate-release` junto con un propietario de datos de PostgreSQL instalado de forma independiente en el destinatario.

### Requisitos previos {#reviewed-additive-prerequisites}

- Credenciales de base de datos separadas para la aplicación y para las migraciones, con control externo sobre todos los escritores.
- Un punto de restauración verificado y almacenamiento de auditoría en el controlador.
- Evidencia de ensayo en QA aislado, tanto completo como interrumpido (incluida la reproducción), producida por una definición de Pipeline revisada y verificada antes de la inscripción.
- Los despliegues existentes mantienen su política de migraciones actual hasta que se inscriben explícitamente; la CLI no puede registrar un propietario de datos en un host.

### Flujo de trabajo del operador {#reviewed-additive-workflow}

1. **Preparar una versión de retorno con el mismo SDK (cuando sea necesario):** utilice `pnpm exec xec recovery-handlers --dry-run` (y luego `--review <digest>`) para preparar los reemplazos revisados de manejadores TypeScript sobre el commit B en una referencia Git privada (`refs/omnitron/recovery/handlers-<review>`), exporte con `xec recovery-export` y emita con `xec recovery-issue`. Verifique de forma independiente los programas de migración históricos de la versión titular con `reviewRegistryCliRelease` desde `@omnitron-dev/omnitron/recovery-review`.
2. **Calificar el conjunto de versiones:** `pnpm exec xec migrate-release plan` escribe una definición de Pipeline manual para las versiones A, B y C y el commit de prueba del protocolo 3 (añada `--approval` y `--approval-sha256` de forma coherente en `plan`, `enrollment`, `review` y `apply` cuando utilice un delta de manejadores).
3. **Exportar y comparar las entradas de inscripción:** después de que el Pipeline de QA finalice con éxito, `pnpm exec xec migrate-release enrollment` exporta el resumen criptográfico (digest) de calificación y la huella digital del propietario (`deploymentAuthorized: false`) antes de vincular al propietario de datos del host.
4. **Revisar y aplicar:** ejecute `pnpm exec xec migrate-release review`, inspeccione el `digest` devuelto y luego ejecute `pnpm exec xec migrate-release apply` con `--review <digest>` y un nuevo `--operation-id <uuid>` en minúsculas.

| Disposición | Significado |
| --- | --- |
| `accepted` | La candidata B superó la verificación y la disponibilidad estable (`3` ventanas saludables consecutivas). |
| `returned` | La titular A se reanudó sobre el esquema verificado original, o la versión de retorno C superó la verificación sobre el esquema avanzado. |
| `cancelled` | La barrera inicial de escritores fue rechazada con prueba de que no hubo cambios. |
| `held` | No existe una siguiente acción demostrada; conserve la reserva e inspeccione mediante `xec migrate-release status --operation-id <uuid>`. |

### API del propietario de datos — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` exporta las primitivas del propietario de datos de PostgreSQL en el lado del host utilizadas por los destinatarios inscritos (`OmnitronPreservedDataOwner` sobre un socket Unix privado `0600` en `$OMNITRON_HOME/migration-owner/owner.sock`):

| Exportación | Responsabilidad |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Vincula un `MigrationContext` aprobado (`qualification`, `layout`), el UUID de operación, `MigrationDataHost` y `PostgresMigrationStore` al socket local autenticado del propietario de Netron |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Aísla los roles de escritura de PostgreSQL entre bases de datos y lee el estado de la barrera |
| `PostgresMigrationStore` / `observePostgresMigration` | Persiste recibos de comandos duraderos, verifica particiones mensuales y observa el estado físico del esquema y del historial |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Ejecuta transiciones revisadas de migración preservada y calcula resúmenes canónicos SHA-256 de revisión |
| `reviewRegistryCliRelease` | Verifica programas históricos de migración emitidos por el registro frente al código fuente, el SDK y las versiones fijadas del archivo de bloqueo (`RegistryCliReleaseRequest`) |

Consulte el [contrato del propietario de datos instalado](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/PRESERVED-MIGRATIONS.md) para conocer los modos de fallo, las reglas de conciliación y los límites de recuperación.

## Uso programático y límites de responsabilidad {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` es la capa de operación reutilizable de la CLI. Se encarga de la limpieza de conexiones y devuelve información de integridad. Los ejecutores directos exponen `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` y `adoptChecksums`. `createMigrationRunnerWithPlugins` añade hooks de ciclo de vida sin cambiar el motor de ejecución. Utilice `migrationSqlClient(db)` para SQL parametrizado en la conexión actual del ejecutor. `loadMigrationFiles(directory)` comparte el cargador de archivos de Node con la CLI de compatibilidad y conserva las sumas de verificación exportadas explícitamente. `migrationLockKey(databaseName)` reproduce la identidad histórica de bloqueo de esa CLI para los hooks de inicio; mantenga la misma identidad en todos los puntos de entrada.

Kysera sigue siendo instalable de forma independiente y gestiona los mecanismos de persistencia. Titan añade inyección de dependencias (DI), ciclo de vida de conexiones y contexto ambiental de transacciones. Omnitron aporta valores predeterminados operativos, comandos y diagnósticos. Las aplicaciones son responsables de los cambios de esquema y de las transformaciones de datos específicas del dominio. Console consume los resultados de RPC; no dispone de un motor de migración ni posee nunca credenciales de base de datos.

Para obtener información sobre recuperación y entrega de notificaciones, consulte [Diagnósticos operativos](diagnostics.md).
