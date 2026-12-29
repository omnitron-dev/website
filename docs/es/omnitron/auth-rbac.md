---
sidebar_position: 14
id: "es/omnitron/auth-rbac"
slug: "/es/docs/omnitron/auth-rbac"
title: "Autenticación y RBAC"
description: "Autenticación, sesiones, JWT, roles RBAC y propagación del contexto RLS."
locale: "es"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "f80ab69ed011be8f"
---

# Autenticación y RBAC {#auth-rbac}

:::info
Esta página cubre la superficie de autenticación **orientada al operador**
(CLI, aplicación web, MCP, servicio a servicio). Para consultar las
primitivas de autorización agnósticas del framework (gramática de permisos,
anulaciones por usuario, condiciones ABAC, puente RLS, registro de
auditoría), comienza en [Autenticación y Autorización](../auth/index.md).
:::

Omnitron autentica operadores humanos e identidades de máquina en el plano de control. [Acceso a Console](./access.md) documenta el flujo implementado de gestión de cuentas compartido por la aplicación web y la CLI. Los ejemplos sobre identidad de usuario final a continuación son patrones de integración de aplicaciones; no son métodos adicionales de inicio de sesión en Console.

## Tres superficies de identidad {#three-identity-surfaces}

| Superficie | Fuente de confianza | Flujo de autenticación |
| ---------- | ------------------- | ---------------------- |
| CLI local | Permisos de archivo a nivel de sistema operativo (socket Unix `0o600`) | Administrador implícito — no requiere JWT |
| Aplicación web / CLI remota | JWT emitido por `OmnitronAuth.signIn` | Par respaldado por token; la autoridad actual se verifica en cada invocación |
| Servicio a servicio (clúster, flota, sincronización) | Secreto de firma específico del nodo alcanzado a través de la conexión SSH registrada | JWT `service_role` de corta duración en un par autenticado |

Las aplicaciones de tu ecosistema añaden una **cuarta** superficie: usuarios
finales que se autentican contra una de tus aplicaciones. El patrón
recomendado (utilizado por la referencia de producción) es:

| Tu superficie | Fuente de confianza | Flujo de autenticación |
| ------------- | ------------------- | ---------------------- |
| Llamadas HTTP / WS de usuario final | JWT emitido por *tu* aplicación de identidad | El mismo JWT verificado por cada aplicación en el fan-out |

## Tres roles RBAC {#three-rbac-roles}

| Rol | Hereda | Lo que puede hacer |
| --- | ------ | ------------------ |
| `viewer` | — | Solo lectura: list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + ciclo de vida: start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + ejecución arbitraria, SSH, automatización, shutdown / reloadConfig / secrets / setMetricsEnabled |

La ingesta de replicación y las confirmaciones de outbox requieren autoridad de
administrador o de servicio. Los operadores pueden inspeccionar diagnósticos,
pero no pueden falsificar evidencia de persistencia ni liberar registros en cola.

Los métodos declaran listas de roles explícitas mediante `VIEWER_ROLES`, `OPERATOR_ROLES` y `ADMIN_ROLES`. La jerarquía compartida en `@omnitron-dev/access/roles` también admite comprobaciones de entidad principal en vivo en los límites de cuenta y terminal. Los roles desconocidos no reciben concesiones implícitas.

La validación de tokens humanos en el maestro lee el rol actual de la cuenta desde PostgreSQL. Una reclamación de rol en un JWT antiguo no puede conservar un rol degradado. `OmnitronAccess.describe()` deriva el catálogo de la interfaz de usuario a partir de los decoradores de los servicios en ejecución y las reglas de autorización de Titan. Consulta el [comportamiento de revocación](./access.md#change-roles-and-revoke-sessions).

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: CONTROL_PLANE_READ_ROLES } }) // ['admin','operator','viewer','service_role']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ Consulta [Daemon / superficie RPC](./daemon.md#rpc-surface--omnitrondaemon-service)
para ver el mapa completo de roles método por método.

## JWT compartido entre aplicaciones fan-out {#shared-jwt-across-fan-out-apps}

Un propietario de identidad emite los tokens de usuario; cada backend verifica
su firma y consulta al propietario sobre la sesión y las concesiones actuales.
La validez de la firma por sí sola no establece la autoridad actual. Mantén las
credenciales humanas y de servicio bajo el control explícito del emisor, y aísla
las credenciales de firma por límite de confianza.

```mermaid
sequenceDiagram
  participant U as User
  participant App as Application backend
  participant Auth as Session authority
  participant DB as Canonical database
  U->>App: Request with access token
  App->>App: Verify signature, issuer and expiry
  App->>Auth: Authenticated session and subject lookup
  Auth->>DB: One consistent session, account and grants snapshot
  DB-->>Auth: Current authority
  Auth-->>App: Live session and permissions
  App->>App: Enforce role, permission and resource policy
  App-->>U: Response
```

## Patrón de fábrica de autenticación compartida {#shared-auth-factory-pattern}

Utiliza el [ajuste preestablecido shared-session](../titan/modules/shared-session.md)
incluido y proporciona un adaptador `sessionAuthority(sessionId, userId)`
propiedad de la aplicación. El propietario lee su base de datos directamente;
otros backends llaman al servicio protegido `SessionAuthority`. Comparte el
cableado de arranque en un paquete del espacio de trabajo, manteniendo las
definiciones de políticas en la capa Access compatible con el navegador.

El modo de compatibilidad del registro admite `sessionRedis` y `sessionLookup`,
pero nunca restaura entradas de caché automáticamente. La restauración de caché
y la revocación deben compartir un protocolo de serialización. Un acierto en
Redis no demuestra que se haya propagado una revocación o edición de permisos
más reciente en la base de datos.

## Autoridad de aplicación sin motores de políticas duplicados {#application-authority-without-duplicate-policy-engines}

Mantén separadas tres responsabilidades:

- **Access** evalúa las claves de permiso, la jerarquía de roles del sistema y las políticas de sesión.
- **Titan / Titan Auth** validan credenciales, resuelven la autoridad actual,
  aíslan el contexto de invocación y aplican la admisión de transporte/método.
- **La aplicación** es propietaria de sus registros de cuenta, asignación y
  recursos. Su adaptador canónico lee una instantánea consistente de la base de
  datos y utiliza los predicados compartidos; los controles de CLI y navegador
  consumen esta autoridad.

Un rol de permisos reutilizable de la aplicación debe hacer referencia a una
definición, no copiar sus concesiones en cada cuenta. Mantén el rango del sistema
separado de dichas definiciones: renombrar un rol personalizado no debe crear
una identidad de servicio ni un nivel administrativo. Realiza la unión de las
concesiones aplicables, pero exige **todas** las políticas de sesión aplicables.
Las definiciones asignadas faltantes deben denegar el acceso en lugar de
eliminar restricciones silenciosamente.

Serializa los cambios de asignación sensibles con el actor actual, el objetivo y
las definiciones de rol. Verifica el límite de delegación y confirma el registro
de auditoría en la misma [transacción de base de datos de Titan](../titan/modules/database.mdx).
Un formulario debe llevar la versión o las asignaciones que editó, de modo que
los cambios concurrentes devuelvan un conflicto en lugar de sobrescribir el
trabajo de otro administrador.

La rotación de tokens de actualización, la extensión de sesiones y la emisión de
tokens de acceso también pertenecen a una misma transacción. Un fallo de firma o
del almacén de autoridad debe preservar la credencial de actualización presentada.
Los repositorios se unen al contexto de transacción de Titan, que delega el
comportamiento de transacción/punto de guardado a Kysera; no deben iniciar una
transacción independiente dentro de la operación. Actualiza las cachés de
compatibilidad después de la confirmación y mantenlas fuera de las decisiones
de autorización.

Estos son requisitos de integración de la aplicación. El ajuste preestablecido
shared-session no crea el esquema de asignación de roles, el almacén de tokens
de actualización ni el editor de una aplicación.

## Activar una actualización de autorización {#activate-an-authorization-update}

Trata el controlador, el propietario de ejecución residente y los entornos de
ejecución de la aplicación como artefactos independientes. Un traspaso de backend
exitoso actualiza el controlador; no reemplaza el código ya cargado por el
propietario o por una aplicación. Inspecciona cada artefacto antes de declarar
completado un despliegue de seguridad. Reiniciar al propietario requiere una
ventana de mantenimiento de la aplicación; no deduzcas una actualización del
propietario sin pausas a partir de `handoffSupported`.

Para una autoridad de sesión compartida, aplica primero los cambios de esquema
aditivos compatibles, y luego actualiza la autoridad, sus consumidores y la
interfaz de usuario de gestión de cuentas. Configura explícitamente el punto
final de la autoridad. Asigna a los clientes de Netron simultáneos identidades
de enrutamiento únicas; una etiqueta de diagnóstico compartida no es una
identidad. Antes de iniciar un artefacto, verifica que su adaptador de arranque
y su aplicación resuelvan el mismo entorno de ejecución de Titan.

Compara `omnitron access show --json` con **Access** de Console, pero ten en
cuenta sus identidades: el socket local exclusivo del propietario otorga
autoridad administrativa local, mientras que el navegador tiene el rol de la
cuenta que inició sesión. Verifica un visor y un operador a través del
transporte real de tokens, incluidas llamadas directas a métodos denegados.
Ocultar un elemento de navegación por sí solo no es una comprobación de
permisos. Cambia el rol de la cuenta de prueba mientras está conectada y verifica
la revocación de la sesión; elimina la cuenta temporal y sus sesiones después de
la comprobación.

Conserva las columnas aditivas durante la reversión de código. Una vez que se
utilizan nuevas asignaciones de permisos o restricciones de sesión, un artefacto
anterior que las ignore no es un objetivo de reversión seguro aunque pueda leer
el esquema. Comprueba tanto la compatibilidad de datos como la semántica de
autorización antes de restaurarlo.

## Caché de tokens {#token-cache}

El ajuste preestablecido shared-session y el daemon de Omnitron desactivan el
almacenamiento en caché de resultados de autenticación. La verificación de firma
puede almacenarse en caché de forma independiente. Netron revalida los pares
persistentes respaldados por token antes de cada invocación, de modo que un
cambio de rol en vivo llega a la puerta del método sin reconectar. La expiración
también acota los resultados en caché cuando otra aplicación habilita
explícitamente el almacenamiento en caché.

Los fallos del almacén de autoridad siguen devolviendo 503. No permiten una
autorización obsoleta. Las operaciones en curso conservan el contexto con el que
fueron admitidas; las mutaciones críticas deben utilizar además comprobaciones
de propiedad y autoridad a nivel de transacción.

## Vinculación de tokens mediante `cnf.fp` {#token-binding-via-cnffp}

La autenticación JWT estándar tiene una debilidad: un token robado de corta
duración funciona hasta que expira. **`cnf.fp` vincula el JWT a una cadena de
actualización** — si la cadena rota o se revoca, el JWT queda invalidado de
inmediato incluso antes de expirar.

Cómo funciona:

1. La aplicación de identidad emite un token de actualización y registra su identificador `rtid`.
2. Al acuñar el JWT de acceso, estampa
   `cnf.fp = HMAC(secret, rtid)` en las reclamaciones del JWT.
3. Cada backend, tras verificar la firma + la sesión, también:
   a. Consulta el identificador de token de actualización **actualmente activo**
      de la sesión desde la instantánea de autoridad canónica.
   b. Calcula `HMAC(secret, currentRtid)`.
   c. Si `cnf.fp` no coincide → rechaza con 401.

Resultado: si la cadena de actualización rota (el usuario inició sesión en otro
lugar) o se revoca (el usuario cambió su contraseña), el JWT deja de funcionar
de inmediato sin esperar a `exp`.

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

El secreto HMAC es convencionalmente el mismo que la clave de firma del
JWT — una superficie de rotación gestionada mediante el mecanismo `kid`.

## Rotación de tokens de actualización {#refresh-token-rotation}

```mermaid
sequenceDiagram
  participant Client
  participant Auth as identity app

  Client->>Auth: POST /sign-in
  Auth-->>Client: { access: JWT(short), refresh: rtid_1 }
  Note over Client: rtid_1 stored in HttpOnly cookie

  loop access expires
    Client->>Auth: POST /refresh (rtid_1)
    Auth->>Auth: mark rtid_1 used<br/>create rtid_2
    Auth-->>Client: { access: JWT(cnf.fp = HMAC(rtid_2)), refresh: rtid_2 }
    Note over Client: rtid_1 now used<br/>only rtid_2 is presentable
  end

  Note over Client: token stolen and used after refresh
  Note over Auth: stolen JWT carries cnf.fp(rtid_1)<br/>session's<br/>currently-active is rtid_2 → mismatch → 401
```

Los tokens de actualización son de **un solo uso** — usar `rtid_N` lo invalida
y produce `rtid_N+1`. La reutilización de un token de actualización antiguo es
una señal clara de robo de token.

## Verificación JWT multiclave (rotación sin tiempo de inactividad) {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
JwtModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

Al emitir, establece `kid: 'k2025-04'` en el encabezado del JWT. Los
verificadores eligen la clave correspondiente según `kid`. Rota mediante:

1. Añade una nueva clave bajo un nuevo `kid`.
2. Comienza a firmar con el nuevo `kid` (en todas partes — despliegue coordinado).
3. Espera a que expiren (`exp`) todos los tokens de la clave antigua.
4. Elimina la clave antigua de `verificationKeys`.

Cero tiempo de inactividad, cero cierres de sesión forzados.

## Propagación del contexto RLS {#rls-context-propagation}

El gestor de autenticación de Netron rellena `authContext` en los metadatos de
invocación; el **envoltorio de invocación** lo mapea a un ámbito RLS de kysera
para que las políticas de Postgres vean las variables de sesión correctas.

```typescript
// Shared wrapper:
import { mapAuthToRLSContext } from '@omnitron-dev/titan/netron/auth';
import { rlsContext }          from '@omnitron-dev/titan-database/rls';

export function createRlsInvocationWrapper() {
  return async (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
    const authCtx = metadata.get('authContext') as AuthContext | undefined;
    if (authCtx) {
      const rlsCtx = mapAuthToRLSContext(authCtx);
      return rlsContext.runAsync(rlsCtx, fn);
    }
    return fn();
  };
}

// Supply this object as the auth option in the application's Netron configuration.
const auth = {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
};
```

Una invocación autenticada instala su contexto RLS durante la llamada. Los repositorios configurados con el complemento RLS de Kysera leen ese contexto. Este envoltorio deja pasar las llamadas sin contexto de autenticación hacia los métodos públicos de la aplicación y las políticas de base de datos.

:::note{title="Un envoltorio, dos lugares que lo aplican"}
`transport/http/server.ts` lo aplica por solicitud. Cada transporte por
socket — WebSocket, TCP, Unix — despacha a través de `remote-peer.ts`, que lo
aplica por invocación en la rama `CALL` y construye un mapa de metadatos de la
misma forma, por lo que un envoltorio escrito para HTTP funciona sin cambios.

Hasta hace poco solo existía la mitad HTTP, y una llamada que llegaba por
WebSocket se ejecutaba **sin contexto RLS**. Eso fallaba de forma cerrada en
lugar de abierta — kysera asigna a `SELECT` un predicado imposible y hace que
`UPDATE` / `DELETE` no toquen ninguna fila —, por lo que se manifestaba como
una página en tiempo real que simplemente aparecía vacía, motivo por el cual
perduró: la respuesta incorrecta parecía ausencia de datos en lugar de un error.
:::

## Patrones de jerarquía de roles para RBAC de usuario final {#role-hierarchy-patterns-for-end-user-rbac}

Para el sistema de roles propio de tu aplicación (independiente de los roles
de operador anteriores), declara una jerarquía y deja que las funciones de
la biblioteca gestionen la precedencia:

```typescript
// packages/auth-utils/src/role-hierarchy.ts
export const ROLE_PRIORITY = {
  guest:     0,
  user:      10,
  contributor: 20,
  moderator: 50,
  admin:     100,
} as const;

export type RoleName = keyof typeof ROLE_PRIORITY;

export function effectiveLevel(roles: readonly RoleName[]): number {
  return Math.max(0, ...roles.map(r => ROLE_PRIORITY[r] ?? 0));
}

export function canModerateUserWithRole(
  actor: readonly RoleName[],
  target: readonly RoleName[],
): boolean {
  return effectiveLevel(actor) > effectiveLevel(target);
}

export function visibleRolesFor(viewerRoles: readonly RoleName[]): RoleName[] {
  const cap = effectiveLevel(viewerRoles);
  return (Object.keys(ROLE_PRIORITY) as RoleName[]).filter(r => ROLE_PRIORITY[r] <= cap);
}
```

Jerarquía centralizada = sin comprobaciones ad hoc por funcionalidad. La
visibilidad por niveles (resultados de búsqueda, vistas de perfil) y la
moderación por niveles (quién puede expulsar a quién) se componen a partir de
estas primitivas.

## Endpoints anónimos y de servicio a servicio {#anonymous-and-service-to-service-endpoints}

Tres formas de autenticación por método:

```typescript
// 1. Public — anyone with socket access
@Public({ auth: { allowAnonymous: true } })
async ping() { /* ... */ }

// 2. Authenticated user — any logged-in user
@Public({ auth: { roles: ['user', 'admin'] } })
async getProfile() { /* ... */ }

// 3. Recipient protocol — authenticated machine only
@Public({ auth: { roles: ['service_role'] } })
async prepareNodeStackStop(data: NodeStackStopRequest) { /* ... */ }
```

La ruta de maestro a nodo está implementada en `cluster/mesh-link.ts` y `cluster/slave-connector.ts`. Utiliza la conexión SSH registrada del nodo para obtener el secreto de firma de ese nodo, emite un JWT HS256 con el emisor `omnitron` y el rol `service_role` (tiempo de vida predeterminado de cinco minutos), y luego autentica al par persistente. Cada RPC debe permitir explícitamente esa identidad. `CONTROL_PLANE_ROLES` y `CONTROL_PLANE_READ_ROLES` hacen que esta distinción sea reutilizable.

La identidad de máquina está fuera de la jerarquía de roles humanos. No otorga administración de cuentas ni SSH interactivo. No cree una cuenta humana con `service_role`, no reutilice una sesión de Console como credencial de máquina ni infiera el acceso de máquina a partir del rango de un rol.

## Patrón de clave de API (para integraciones headless) {#api-key-pattern-for-headless-integrations}

Para agentes de CI, integraciones de socios o clientes automatizados por scripts que no deberían pasar por un inicio de sesión interactivo:

```typescript
// In your identity app:
async createApiKey(userId: string, scopes: string[], expiresAt?: Date) {
  const apiKey = `pk_${crypto.randomBytes(32).toString('base64url')}`;
  const hash   = await argon2.hash(apiKey);
  await db.insertInto('api_keys').values({ userId, hash, scopes, expiresAt }).execute();
  return apiKey;     // returned ONCE; not stored in plaintext anywhere
}

async verifyApiKey(presented: string): Promise<AuthContext | null> {
  // Look up by prefix (first 8 chars) for fast filter
  const candidates = await db.selectFrom('api_keys')
    .where('hashPrefix', '=', presented.slice(3, 11))
    .selectAll().execute();
  for (const row of candidates) {
    if (await argon2.verify(row.hash, presented)) {
      return buildAuthContext(row.userId, row.scopes);
    }
  }
  return null;
}
```

Luego, en su gestor de autenticación, acepte un JWT o una clave de API:

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

Las claves de API llevan su propia lista de alcances —más acotada que los roles de JWT—, de modo que una clave comprometida solo abre las puertas que usted le haya concedido.

## Segundo factor TOTP / WebAuthn {#totp--webauthn-second-factor}

Para usuarios humanos (especialmente administradores), exija un segundo factor al iniciar sesión:

```typescript
async signIn({ email, password, totpCode }) {
  const user = await this.users.verifyPassword(email, password);
  if (!user) throw Errors.unauthorized('invalid credentials');

  if (user.totpEnabled) {
    if (!totpCode) return { requires2fa: true };
    const ok = await verifyTotp(user.totpSecret, totpCode, /* window */ 1);
    if (!ok) throw Errors.unauthorized('invalid 2FA code');
  }

  return this.createSession(user);
}
```

WebAuthn / passkeys son más robustos; mantienen la misma estructura de flujo.

Actualmente, Console no dispone de un flujo de registro o verificación de MFA. Los campos almacenados `totpEnabled` / `pgpEnabled` no implementan uno. `requiresMfa` no es una opción de RPC de Titan exigida. Una futura puerta de segundo factor debe verificar la prueba en el servidor, vincularla a la sesión actual y hacerla cumplir en la ruta de autorización compartida antes de que una interfaz de usuario pueda anunciarla.

## Recuperar una cuenta emparejada como propietario de la instalación {#installation-owner-recovery}

*Protocolo v1 (Omnitron 0.4.17+).* Un propietario de instalación previamente registrado puede reemplazar la contraseña de una cuenta emparejada en una aplicación participante tras perder el acceso a la aplicación. A diferencia de los cambios de contraseña habituales, un rol del daemon o un socket Unix local por sí solos no pueden establecer esta identidad.

### Puesta en servicio de una instalación {#commissioning-owner-recovery}

1. **Cree la passkey del propietario:** abra `/auth/owner-recovery/enroll` en el origen HTTPS de Console para crear una passkey ES256 con verificación de usuario y exporte `id`, `publicKey` (SPKI PEM) y `userHandle`. Conserve la clave de puesta en servicio Ed25519 sin conexión en el host de aprovisionamiento.
2. **Firme el manifiesto sin conexión:** establezca identificadores inmutables de instalación/propietario/sujeto, generaciones positivas, orígenes HTTPS exactos, claves públicas del controlador y del destinatario, el descriptor de la passkey exportada y `enrollmentTokenHash` (SHA-256 en minúsculas de un token de registro base64url aleatorio de 32 bytes entregado de forma privada al propietario):

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Aprovisione almacenes duales independientes:** cree dos archivos regulares vacíos con permisos `0600` propiedad del daemon (`databasePath` y `continuityPath`) en directorios `0700` separados con políticas independientes de copia de seguridad y restauración. SQLite utiliza un super-journal de reversión entre ambos archivos para detectar la reversión mediante instantáneas de un solo almacén.
4. **Configure el controlador:** escriba un JSON de autoridad con permisos `0600` propiedad del daemon que contenga `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM), `databasePath`, `continuityPath` y `commission` (el manifiesto firmado), y establezca `ownerRecovery.authorityFile` en el archivo `~/.omnitron/config.json` del maestro. Los esclavos nunca exponen el servicio de autoridad.
5. **Empareje mientras la sesión siga abierta:** el propietario inicia el emparejamiento desde su sesión activa de la aplicación, envía el token de registro en Console y verifica la passkey. `OmnitronOwnerRecovery.enroll` devuelve **8 códigos de recuperación sin conexión de 128 bits de un solo uso** una única vez; guárdelos por separado del autenticador. La autoridad limita las revisiones pendientes a `64` y restringe los intentos de códigos sin conexión a `8` cada 5 minutos.

### Protocolo de recuperación en tiempo de ejecución en cinco pasos {#owner-recovery-runtime-protocol}

1. **Inicio (Begin):** el backend de la aplicación llama a `OmnitronOwnerRecovery@1.0.0.begin` a través de Netron autenticado, vinculando un resumen de intención y un plazo de 5 minutos a una sesión privada de navegador con expiración.
2. **Aprobación (Approve):** en el origen HTTPS registrado del controlador (`/auth/owner-recovery`), el propietario verifica la aserción WebAuthn y envía un código sin conexión a `approve`, consumiendo el código de forma atómica y adquiriendo el bloqueo del sujeto.
3. **Retorno (Return):** el controlador entrega una continuación de corta duración y de un solo uso únicamente al navegador que realizó la prueba, el cual realiza un POST de vuelta al callback HTTPS registrado de la aplicación con su comprobación de sesión del mismo navegador.
4. **Reclamación y aplicación (Claim & apply):** el propietario introduce la nueva contraseña en el origen de la aplicación; la aplicación llama a `claim` para obtener una concesión separada por dominio y ejecuta `ApplicationOwnerRecovery@1.replaceOwnPassword`, actualizando el verificador de contraseña, avanzando la época de revocación de sesión y escribiendo un recibo firmado en una sola transacción.
5. **Confirmación / conciliación (Acknowledge / reconcile):** la aplicación entrega el recibo firmado a `OmnitronOwnerRecovery.acknowledge`. Si se pierde una respuesta después de `claim`, `OmnitronOwnerRecovery.status` y `cancel` devuelven autorizaciones firmadas `receipt-query` / `fence` que la aplicación ejecuta contra su propio servicio `ApplicationOwnerRecovery@1` (`cancel` solo cierra operaciones no reclamadas; reintentar no puede volver a emitir autoridad únicamente a partir de un ID de operación).

[Integración de aplicaciones](../titan/modules/auth.mdx#owner-recovery-protocol) · [Protocolo de puesta en servicio y recuperación](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## Autenticación en WebSockets {#auth-in-websockets}

La autenticación de WS se verifica únicamente en la **solicitud de actualización (upgrade)**:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Tras la actualización, Netron conserva la credencial de forma privada y revalida su autoridad antes de cada invocación. Los cambios de rol llegan a la puerta del método; las credenciales revocadas o expiradas son rechazadas. Las credenciales de autenticación nunca se exponen en el contexto serializado.

Para la rotación de tokens mientras un socket está abierto: el cliente recibe un mensaje push `token.expiring-soon`, renueva el token mediante HTTP y vuelve a conectar el WS. La aplicación también puede utilizar una tarea de autenticación habilitada explícitamente; las aplicaciones basadas únicamente en cookies HTTP deben mantener su flujo de renovación establecido.

## Almacenamiento privado en tiempo de ejecución {#private-runtime-storage}

En sistemas POSIX, los directorios de tiempo de ejecución se sellan a `0700` y los archivos de estado, copia de seguridad y journal a `0600`. El sellado abre el destino sin seguir un enlace simbólico hoja, comprueba su tipo y propietario, cambia los permisos en ese archivo abierto y verifica el resultado. Se rechazan los archivos compartidos con enlaces duros y los propietarios incompatibles. Un cambio de permisos fallido constituye un fallo de la operación, no una copia de seguridad insegura exitosa.

El archivo principal debe existir. Se permite que falten los archivos complementarios opcionales de SQLite `-wal`/`-shm`; otros errores de acceso se propagan. No utilice enlaces simbólicos como sustitutos de los archivos privados de tiempo de ejecución. Estas comprobaciones son específicas de POSIX; los despliegues en Windows necesitan una política de ACL equivalente exclusiva para el propietario. No convierten un directorio padre escribible en un entorno aislado (sandbox) frente a un proceso local privilegiado.

## Registro de auditoría {#audit-logging}

El daemon almacena eventos del plano de control a través de `AuditService`. Los campos actuales en el cable son `action`, `resourceType`, `resourceId` y `details`; la identidad del actor proviene del contexto de la solicitud. Consulte los eventos a través de la página **Audit** de Console o mediante `omnitron audit`.

La creación de cuentas, los cambios de rol y la revocación de sesiones escriben sus filas de auditoría en la misma transacción de PostgreSQL que la mutación. Un fallo de auditoría revierte la transacción. El SSH interactivo requiere una escritura de auditoría exitosa antes de realizar cambios de confianza del host o abrir la sesión; la finalización del ciclo de vida se realiza bajo el principio de mejor esfuerzo (best effort). Muchas rutas operativas más antiguas siguen utilizando auditoría de mejor esfuerzo para preservar la disponibilidad. Estas garantías difieren y no deben presentarse como una política universal de auditoría fail-closed.

Los tokens, contraseñas, claves SSH, comandos y transcripciones de terminal quedan excluidos de los nuevos detalles de auditoría de cuentas y terminales. El rastro en la base de datos no es un archivo externo a prueba de manipulaciones; los despliegues que requieran esa propiedad necesitan un receptor (sink) de auditoría controlado por separado.

## Antipatrones {#anti-patterns}

- **Comprobación de autenticación en rutas HTTP personalizadas más débil que en la superficie RPC.** Llame siempre al mismo predicado de acceso (`assertAccess`, `requireRole`) desde ambas rutas.
- **Tokens en las URL.** Aparecen en los registros de proxy, el historial del navegador y las cabeceras referer. Utilice siempre `Authorization: Bearer`.
- **Ausencia de `cnf.fp` en operaciones de alto valor.** Un JWT de 15 minutos es adecuado para APIs de lectura; para acciones destructivas, prefiera la vinculación de token para que la rotación lo invalide de inmediato.
- **Omitir RLS para servicios "internos".** Los llamadores internos llevan su propio AuthContext; incluso las propias consultas de la aplicación de identidad se benefician de RLS como defensa en profundidad.
- **Claves de API sin alcances.** Una clave de API sin alcances es una credencial con plenos poderes encubierta. Exija siempre una lista de alcances.
- **Una sola clave para todo.** Separe las claves por integración para que la rotación y la revocación sean granulares.
- **Registrar tokens en los logs.** Incluso a nivel de depuración, los JWT en los registros permiten que cualquiera con acceso a los logs suplante a los usuarios. Registre `kid` + `code` ante fallos, nunca el token completo.
- **`allowAnonymous: true` en un endpoint que realiza mutaciones.** Sea explícito; el autodescubrimiento de solo lectura es aceptable, pero cualquier operación que escriba estado debe requerir autenticación.

## Véase también {#see-also}

- [Daemon / Flujo de autenticación](./daemon.md#auth-flow) — la autenticación propia del daemon
- [Acceso a Console](./access.md) — gestión de cuentas y permisos efectivos
- [Espacio de trabajo SSH](./terminal.md) — terminales fijados y propiedad
- [Referencia de servicios](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` y métodos de terminal
- [Buenas prácticas / Autenticación compartida](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — referencia del módulo JWT
- [`titan-database`](../titan/modules/database.mdx) — plugin de RLS
