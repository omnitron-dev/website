---
sidebar_position: 14
id: "es/omnitron/auth-rbac"
slug: "/es/docs/omnitron/auth-rbac"
title: "Autenticación y RBAC"
description: "Autenticación, sesiones, JWT, roles RBAC y propagación de contexto RLS."
locale: "es"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "d8ef9c175d1aee3d"
---

# Autenticación y RBAC {#auth-rbac}

:::info
Esta página cubre la superficie de autenticación **orientada a operadores**
(CLI, aplicación web, MCP, servicio a servicio). Para las primitivas de
autorización agnósticas al framework (gramática de permisos, anulaciones por
usuario, condiciones ABAC, puente RLS, registro de auditoría), comienza en
[Autenticación y autorización](../auth/index.md).
:::

Omnitron autentica operadores humanos e identidades de máquina en el plano de control. [Acceso a Console](./access.md) documenta el flujo implementado de gestión de cuentas compartido por la aplicación web y la CLI. Los ejemplos sobre identidad de usuario final a continuación son patrones de integración de aplicaciones; no son métodos adicionales de inicio de sesión en Console.

## Tres superficies de identidad {#three-identity-surfaces}

| Superficie | Fuente de confianza | Flujo de autenticación |
| ---------- | ------------------- | ---------------------- |
| CLI local | Permiso de archivo a nivel de sistema operativo (socket Unix `0o600`) | Administrador implícito — no se necesita JWT |
| Aplicación web / CLI remota | JWT emitido por `OmnitronAuth.signIn` | Par respaldado por token; la autoridad actual se verifica en cada invocación |
| Servicio a servicio (clúster, flota, sincronización) | Secreto de firma específico del nodo alcanzado a través de la conexión SSH registrada | JWT `service_role` de corta duración en un par autenticado |

Las aplicaciones de tu ecosistema añaden una **cuarta** superficie: usuarios
finales que se autentican contra una de tus aplicaciones. El patrón recomendado
(utilizado por la referencia de producción) es:

| Tu superficie | Fuente de confianza | Flujo de autenticación |
| ------------- | ------------------- | ---------------------- |
| Llamadas HTTP / WS de usuario final | JWT emitido por *tu* aplicación de identidad | El mismo JWT verificado por cada aplicación en el fan-out |

## Tres roles RBAC {#three-rbac-roles}

| Rol | Hereda | Qué puede hacer |
| --- | ------ | --------------- |
| `viewer` | — | Solo lectura: list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + ciclo de vida: start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + ejecución arbitraria, SSH, automatización, shutdown / reloadConfig / secrets / setMetricsEnabled |

La ingesta de replicación y las confirmaciones del outbox requieren autoridad
de administrador o de servicio. Los operadores pueden inspeccionar diagnósticos,
pero no pueden falsificar evidencia de persistencia ni liberar registros en cola.

Los métodos declaran listas de roles explícitas mediante `VIEWER_ROLES`, `OPERATOR_ROLES` y `ADMIN_ROLES`. La jerarquía compartida en `@omnitron-dev/access/roles` también admite comprobaciones de entidad principal en tiempo real en los límites de cuenta y terminal. Los roles desconocidos no reciben concesiones implícitas.

La validación de tokens humanos en el maestro lee el rol actual de la cuenta desde PostgreSQL. Un reclamo de rol en un JWT antiguo no puede conservar un rol degradado. `OmnitronAccess.describe()` deriva el catálogo de la interfaz de usuario a partir de los decoradores de los servicios en ejecución y las reglas de autorización de Titan. Consulta el [comportamiento de revocación](./access.md#change-roles-and-revoke-sessions).

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: VIEWER_ROLES } })   // ['admin','operator','viewer']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ Consulta [Superficie del daemon / RPC](./daemon.md#rpc-surface--omnitrondaemon-service)
para ver el mapa completo de roles método por método.

## JWT compartido entre aplicaciones en fan-out {#shared-jwt-across-fan-out-apps}

Un propietario de identidad emite tokens de usuario; cada backend verifica su
firma y consulta al propietario por la sesión y las concesiones actuales. La
validez de la firma por sí sola no establece la autoridad actual. Mantén las
credenciales humanas y de servicio bajo control explícito del emisor, y aísla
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

Utiliza el [preset shared-session](../titan/modules/shared-session.md) incluido
y proporciona un adaptador `sessionAuthority(sessionId, userId)` propiedad de
la aplicación. El propietario lee su base de datos directamente; otros backends
llaman al servicio protegido `SessionAuthority`. Comparte el cableado de
arranque en un paquete del espacio de trabajo, manteniendo las definiciones de
políticas en la capa Access segura para el navegador.

El modo de compatibilidad del registro admite `sessionRedis` y `sessionLookup`,
pero nunca restaura entradas de caché automáticamente. La restauración y
revocación de caché deben compartir un protocolo de serialización. Un acierto en
Redis no demuestra que se haya propagado una revocación de base de datos o una
edición de permisos más reciente.

## Autoridad de aplicación sin motores de políticas duplicados {#application-authority-without-duplicate-policy-engines}

Mantén tres responsabilidades separadas:

- **Access** evalúa claves de permisos, jerarquía de roles del sistema y políticas de sesión.
- **Titan / Titan Auth** validan credenciales, resuelven la autoridad actual,
  aíslan el contexto de invocación y aplican la admisión de transporte/métodos.
- **La aplicación** es propietaria de sus registros de cuenta, asignación y
  recursos. Su adaptador canónico lee una instantánea consistente de la base de
  datos y utiliza los predicados compartidos; los controles de CLI y navegador
  consumen esta autoridad.

Un rol de permisos de aplicación reutilizable debe referenciar una definición,
no copiar sus concesiones en cada cuenta. Mantén el rango del sistema separado
de dichas definiciones: renombrar un rol personalizado no debe crear una
identidad de servicio ni un nivel administrativo. Une las concesiones aplicables,
pero exige **todas** las políticas de sesión aplicables. Las definiciones
asignadas faltantes deben denegar el acceso en lugar de eliminar restricciones
silenciosamente.

Serializa los cambios de asignación sensibles con las definiciones actuales del
actor, el objetivo y el rol. Verifica el límite de delegación y confirma el
registro de auditoría en la misma [transacción de base de datos de Titan](../titan/modules/database.mdx).
Un formulario debe transportar la versión o las asignaciones que editó, de modo
que los cambios concurrentes devuelvan un conflicto en lugar de sobrescribir el
trabajo de otro administrador.

La rotación de tokens de actualización, la extensión de sesión y la emisión de
tokens de acceso también pertenecen a una sola transacción. Un fallo en la firma
o en el almacén de autoridad debe preservar la credencial de actualización
presentada. Los repositorios se unen al contexto de transacción de Titan, el
cual delega el comportamiento de transacción/punto de guardado a Kysera; no deben
iniciar una transacción independiente dentro de la operación. Actualiza las
cachés de compatibilidad después de la confirmación y mantenlas fuera de las
decisiones de autorización.

Estos son requisitos de integración de aplicaciones. El preset shared-session
no crea el esquema de asignación de roles, el almacén de tokens de actualización
ni el editor de una aplicación.

## Activar una actualización de autorización {#activate-an-authorization-update}

Trata el controlador, el propietario de ejecución residente y los entornos de
ejecución de aplicaciones como artefactos separados. Un traspaso exitoso del
backend actualiza el controlador; no reemplaza el código ya cargado por el
propietario o por una aplicación. Inspecciona cada artefacto antes de declarar
completado un despliegue de seguridad. Reiniciar el propietario requiere una
ventana de mantenimiento de la aplicación; no infieras una actualización del
propietario sin pausas a partir de `handoffSupported`.

Para una autoridad de sesión compartida, aplica primero cambios de esquema
aditivos compatibles y luego actualiza la autoridad, sus consumidores y la
interfaz de gestión de cuentas. Configura el punto final de autoridad
explícitamente. Asigna identidades de enrutamiento únicas a clientes Netron
simultáneos; una etiqueta de diagnóstico compartida no es una identidad. Antes
de iniciar un artefacto, verifica que su adaptador de arranque y su aplicación
resuelvan el mismo entorno de ejecución Titan.

Compara `omnitron access show --json` con **Access** de Console, pero ten en
cuenta sus identidades: el socket local exclusivo del propietario otorga
autoridad administrativa local, mientras que el navegador tiene el rol de la
cuenta con sesión iniciada. Verifica un `viewer` y un `operator` a través del
transporte real de tokens, incluidas llamadas directas a métodos denegados.
Ocultar un elemento de navegación por sí solo no es una comprobación de
permisos. Cambia el rol de la cuenta de prueba mientras está conectada y
verifica la revocación de la sesión; elimina la cuenta temporal y sus sesiones
después de la comprobación.

Conserva las columnas aditivas durante una reversión de código. Una vez que se
utilizan nuevas asignaciones de permisos o restricciones de sesión, un artefacto
anterior que las ignora no es un objetivo de reversión seguro incluso si puede
leer el esquema. Comprueba tanto la compatibilidad de datos como la semántica de
autorización antes de restaurarlo.

## Caché de tokens {#token-cache}

El preset shared-session y el daemon de Omnitron desactivan el almacenamiento en
caché de resultados de autenticación. La verificación de firma puede
almacenarse en caché de forma independiente. Netron revalida los pares
persistentes respaldados por token antes de cada invocación, por lo que un
cambio de rol en vivo llega a la puerta del método sin reconectarse. La
expiración también acota los resultados en caché cuando una aplicación diferente
habilita explícitamente el almacenamiento en caché.

Los fallos del almacén de autoridad siguen devolviendo 503. No permiten
autorización obsoleta. Las operaciones en curso conservan el contexto con el que
fueron admitidas; las mutaciones críticas deben utilizar además comprobaciones de
propiedad y autoridad a nivel de transacción.

## Vinculación de tokens mediante `cnf.fp` {#token-binding-via-cnffp}

La autenticación JWT estándar tiene una debilidad: un token robado de corta
duración funciona hasta que expira. **`cnf.fp` vincula el JWT a una cadena de
actualización**: si la cadena rota o se revoca, el JWT se vuelve inválido de
inmediato, incluso antes de su expiración.

Cómo funciona:

1. La aplicación de identidad emite un token de actualización y registra su id `rtid`.
2. Al acuñar el JWT de acceso, estampa `cnf.fp = HMAC(secret, rtid)` en los
   reclamos del JWT.
3. Cada backend, tras verificar la firma + la sesión, también:
   a. Busca el id del token de actualización **actualmente activo** de la sesión
      en la instantánea de autoridad canónica.
   b. Calcula `HMAC(secret, currentRtid)`.
   c. Si `cnf.fp` no coincide → rechaza con 401.

Resultado: si la cadena de actualización rota (el usuario inició sesión en otro
lugar) o se revoca (el usuario cambió la contraseña), el JWT deja de funcionar
de inmediato sin esperar a `exp`.

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

El secreto HMAC es convencionalmente el mismo que la clave de firma del JWT:
una única superficie de rotación gestionada por el mecanismo `kid`.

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

Los tokens de actualización son de **un solo uso**: usar `rtid_N` lo invalida y
produce `rtid_N+1`. La reutilización de un token de actualización antiguo es una
fuerte señal de robo de token.

## Verificación de JWT con múltiples claves (rotación sin tiempo de inactividad) {#multi-key-jwt-verification-rotation-without-downtime}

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
verificadores eligen la clave coincidente por `kid`. Rota de la siguiente manera:

1. Añade la nueva clave bajo un nuevo `kid`.
2. Comienza a firmar con el nuevo `kid` (en todas partes — despliegue coordinado).
3. Espera a que expiren todos los tokens de la clave antigua (`exp`).
4. Elimina la clave antigua de `verificationKeys`.

Cero tiempo de inactividad, cero cierres de sesión forzados.

## Propagación de contexto RLS {#rls-context-propagation}

El gestor de autenticación de Netron rellena `authContext` en los metadatos de
invocación; el **envoltorio de invocación** lo mapea en un ámbito RLS de kysera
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

Una invocación autenticada instala su contexto RLS durante la duración de la llamada. Los repositorios configurados con el plugin Kysera RLS leen ese contexto. Este envoltorio deja pasar las llamadas sin contexto de autenticación hacia los métodos públicos y políticas de base de datos de la aplicación.

:::note{title="Un envoltorio, dos lugares donde se aplica"}
`transport/http/server.ts` lo aplica por solicitud. Cada transporte de socket
—WebSocket, TCP, Unix— despacha a través de `remote-peer.ts`, que lo aplica
por invocación en la rama `CALL` y construye un mapa de metadatos con la misma
forma, de modo que un envoltorio escrito para HTTP funciona sin cambios.

Hasta hace poco solo existía la mitad HTTP, y una llamada que llegaba por
WebSocket se ejecutaba **sin contexto RLS**. Eso fallaba de forma cerrada en
lugar de abierta —kysera da a `SELECT` un predicado imposible y permite que
`UPDATE` / `DELETE` no toquen ninguna fila—, por lo que se manifestaba como una
página en tiempo real que simplemente estaba vacía, razón por la cual pasó
desapercibido: la respuesta incorrecta parecía ausencia de datos en lugar de un
error.
:::

## Patrones de jerarquía de roles para RBAC de usuarios finales {#role-hierarchy-patterns-for-end-user-rbac}

Para el sistema de roles propio de tu aplicación (separado de los roles de
operador anteriores), declara una jerarquía y deja que las funciones de la
biblioteca gestionen la precedencia:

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

Jerarquía centralizada = sin comprobaciones ad-hoc por funcionalidad. La
visibilidad por niveles (resultados de búsqueda, vistas de perfil) y la
moderación por niveles (quién puede vetar a quién) se componen a partir de estas
primitivas.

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

La ruta de maestro a nodo está implementada en `cluster/mesh-link.ts` y `cluster/slave-connector.ts`. Utiliza la conexión SSH registrada del nodo para obtener el secreto de firma de ese nodo, emite un JWT HS256 con emisor `omnitron` y rol `service_role` (tiempo de vida predeterminado de cinco minutos) y luego autentica al par persistente. Cada RPC debe permitir explícitamente esa identidad. `CONTROL_PLANE_ROLES` y `CONTROL_PLANE_READ_ROLES` hacen que la distinción sea reutilizable.

La identidad de máquina está fuera de la jerarquía de roles humanos. No otorga administración de cuentas ni SSH interactivo. No crees una cuenta humana con `service_role`, ni reutilices una sesión de Console como credencial de máquina, ni infieras acceso de máquina a partir del rango de un rol.

## Patrón de clave de API (para integraciones headless) {#api-key-pattern-for-headless-integrations}

Para agentes de CI, integraciones de socios o clientes mediante scripts que no deban pasar por un inicio de sesión interactivo:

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

Luego, en tu gestor de autenticación, acepta ya sea JWT o clave de API:

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

Las claves de API llevan su propia lista de alcances (scopes) — más acotada que los roles de JWT —, de modo que una clave comprometida solo abre las puertas que le hayas concedido.

## Segundo factor TOTP / WebAuthn {#totp--webauthn-second-factor}

Para usuarios humanos (especialmente administradores), exige un segundo factor al iniciar sesión:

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

WebAuthn y las passkeys son más seguros; la forma del flujo es la misma.

Actualmente Console no cuenta con un flujo de registro ni de verificación de MFA. Los campos almacenados `totpEnabled` / `pgpEnabled` no implementan uno. `requiresMfa` no es una opción RPC de Titan aplicada por el sistema. Un futuro control de segundo factor debe verificar la prueba en el servidor, vincularla a la sesión actual y aplicarla en la ruta de autorización compartida antes de que una interfaz de usuario pueda anunciarlo.

## Recuperar una cuenta emparejada como propietario de la instalación {#installation-owner-recovery}

*Protocolo v1 (Omnitron 0.4.17+).* Un propietario de instalación registrado previamente puede reemplazar la contraseña de una cuenta emparejada en una aplicación participante tras perder el acceso a la aplicación. A diferencia de los cambios de contraseña ordinarios, un rol del daemon o un socket Unix local por sí solos no pueden establecer esta identidad.

### Puesta en servicio de una instalación {#commissioning-owner-recovery}

1. **Crea la passkey del propietario:** abre `/auth/owner-recovery/enroll` en el origen HTTPS de Console para crear una passkey ES256 con verificación de usuario y exportar `id`, `publicKey` (SPKI PEM) y `userHandle`. Mantén la clave de puesta en servicio Ed25519 sin conexión en el host de aprovisionamiento.
2. **Firma el manifiesto sin conexión:** define los ID inmutables de instalación/propietario/sujeto, generaciones positivas, orígenes HTTPS exactos, claves públicas del controlador y del destinatario, el descriptor de la passkey exportada y `enrollmentTokenHash` (SHA-256 en minúsculas de un token de registro base64url aleatorio de 32 bytes entregado en privado al propietario):

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Aprovisiona almacenes duales independientes:** crea dos archivos regulares vacíos `0600` propiedad del daemon (`databasePath` y `continuityPath`) en directorios `0700` separados con políticas independientes de respaldo y restauración. SQLite utiliza un super-journal de reversión entre ambos archivos para detectar la reversión de instantáneas de un solo almacén.
4. **Configura el controlador:** escribe un JSON de autoridad `0600` propiedad del daemon que contenga `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM), `databasePath`, `continuityPath` y `commission` (el manifiesto firmado), y establece `ownerRecovery.authorityFile` en `~/.omnitron/config.json` del maestro. Los esclavos nunca exponen el servicio de autoridad.
5. **Empareja mientras sigues con la sesión iniciada:** el propietario inicia el emparejamiento desde su sesión activa de la aplicación, envía el token de registro en Console y verifica la passkey. `OmnitronOwnerRecovery.enroll` devuelve **8 códigos de recuperación sin conexión de 128 bits de un solo uso** una única vez — guárdalos por separado del autenticador. La autoridad limita las revisiones pendientes a `64` y restringe los intentos de códigos sin conexión a `8` cada 5 minutos.

### Protocolo de recuperación en tiempo de ejecución de cinco pasos {#owner-recovery-runtime-protocol}

1. **Inicio (Begin):** el backend de la aplicación llama a `OmnitronOwnerRecovery@1.0.0.begin` sobre Netron autenticado, vinculando un resumen de intención y un plazo de 5 minutos a una sesión privada del navegador con expiración.
2. **Aprobación (Approve):** en el origen HTTPS registrado del controlador (`/auth/owner-recovery`), el propietario verifica la aserción WebAuthn y envía un código sin conexión a `approve`, consumiendo el código de forma atómica y adquiriendo el bloqueo del sujeto.
3. **Retorno (Return):** el controlador entrega una continuación de corta duración y de un solo uso únicamente al navegador que realizó la prueba, el cual envía una petición POST al callback HTTPS registrado de la aplicación con su comprobación de sesión del mismo navegador.
4. **Reclamación y aplicación (Claim & apply):** el propietario introduce la nueva contraseña en el origen de la aplicación; la aplicación llama a `claim` para obtener una concesión separada por dominio y ejecuta `ApplicationOwnerRecovery@1.replaceOwnPassword`, actualizando el verificador de contraseña, avanzando la época de revocación de sesión y escribiendo un recibo firmado en una sola transacción.
5. **Confirmación / conciliación (Acknowledge / reconcile):** la aplicación entrega el recibo firmado a `acknowledge`. Si se pierde una respuesta después de `claim`, las réplicas concilian mediante `status`, `receipt` y `fence` (`cancel` solo cierra operaciones no reclamadas; reintentar no puede volver a emitir autoridad únicamente a partir de un ID de operación).

[Integración en aplicaciones](../titan/modules/auth.mdx#owner-recovery-protocol) · [Protocolo de puesta en servicio y recuperación](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## Autenticación en WebSockets {#auth-in-websockets}

La autenticación de WS se verifica únicamente en la **petición de actualización (upgrade)**:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Después de la actualización, Netron conserva la credencial de forma privada y revalida su autoridad antes de cada invocación. Los cambios de roles llegan al control de método; las credenciales revocadas o expiradas se rechazan. Las credenciales de autenticación nunca se exponen en el contexto serializado.

Para la rotación de tokens mientras un socket está abierto: el cliente recibe una notificación push `token.expiring-soon`, actualiza el token mediante HTTP y reconecta el WS. La aplicación también puede usar una tarea de autenticación habilitada explícitamente; las aplicaciones basadas únicamente en cookies HTTP deben mantener su flujo de actualización establecido.

## Almacenamiento privado en tiempo de ejecución {#private-runtime-storage}

En sistemas POSIX, los directorios de tiempo de ejecución se sellan con `0700` y los archivos de estado, respaldo y journal con `0600`. El sellado abre el objetivo sin seguir un enlace simbólico final, verifica su tipo y propietario, cambia los permisos sobre ese archivo abierto y comprueba el resultado. Se rechazan los archivos con enlaces duros compartidos y los propietarios incompatibles. Un cambio de permisos fallido constituye un fallo de operación, no un respaldo inseguro exitoso.

El archivo principal debe existir. Se permite la ausencia de archivos auxiliares opcionales `-wal`/`-shm` de SQLite; otros errores de acceso se propagan. No utilices enlaces simbólicos como sustitutos de archivos privados de tiempo de ejecución. Estas comprobaciones son específicas de POSIX; los despliegues en Windows necesitan una política de ACL equivalente exclusiva para el propietario. No convierten un directorio padre escribible en un sandbox frente a un proceso local con privilegios.

## Registro de auditoría {#audit-logging}

El daemon almacena los eventos del plano de control a través de `AuditService`. Los campos actuales en transmisión son `action`, `resourceType`, `resourceId` y `details`; la identidad del actor proviene del contexto de la petición. Consulta los eventos mediante la página **Audit** de Console o con `omnitron audit`.

La creación de cuentas, los cambios de rol y la revocación de sesiones escriben sus filas de auditoría en la misma transacción de PostgreSQL que la mutación. Un fallo de auditoría las revierte. El SSH interactivo requiere una escritura de auditoría exitosa antes de cambiar la confianza del host o abrir una sesión; la finalización del ciclo de vida se realiza bajo mejor esfuerzo (best effort). Muchas rutas operativas más antiguas siguen utilizando auditoría de mejor esfuerzo para preservar la disponibilidad. Estas garantías difieren y no deben presentarse como una política universal de auditoría fail-closed.

Los tokens, contraseñas, claves SSH, comandos y transcripciones de terminal quedan excluidos de los nuevos detalles de auditoría de cuentas y terminales. El registro en base de datos no es un archivo externo a prueba de manipulaciones; los despliegues que requieran esa propiedad necesitan un destino de auditoría controlado por separado.

## Antipatrones {#anti-patterns}

- **Comprobación de autenticación en rutas HTTP personalizadas más débil que en la superficie RPC.** Llama siempre al mismo predicado de acceso (`assertAccess`, `requireRole`) desde ambas rutas.
- **Tokens en URL.** Aparecen en los registros de proxy, el historial del navegador y las cabeceras referer. Utiliza siempre `Authorization: Bearer`.
- **Ausencia de `cnf.fp` en operaciones de alto valor.** Un JWT de 15 minutos es adecuado para API de lectura; para acciones destructivas, prioriza la vinculación de tokens para que la rotación invalide de inmediato.
- **Omitir RLS para servicios «internos».** Los llamadores internos llevan su propio AuthContext; incluso las propias consultas de la aplicación de identidad se benefician de RLS como defensa en profundidad.
- **Claves de API sin alcances (scopes).** Una clave de API sin alcances es una credencial con plenos poderes encubierta. Exige siempre una lista de alcances.
- **Una sola clave para todo.** Separa las claves por integración para que la rotación y la revocación sean granulares.
- **Registrar tokens en los logs.** Incluso a nivel de depuración, los JWT en los logs permiten que cualquiera con acceso a los registros suplante a los usuarios. Registra `kid` + `code` en los fallos, nunca el token completo.
- **`allowAnonymous: true` en un endpoint mutante.** Sé explícito; el autodescubrimiento de solo lectura es aceptable, pero cualquier operación que escriba estado debe requerir autenticación.

## Véase también {#see-also}

- [Daemon / Flujo de autenticación](./daemon.md#auth-flow) — la autenticación propia del daemon
- [Acceso en Console](./access.md) — gestión de cuentas y permisos efectivos
- [Espacio de trabajo SSH](./terminal.md) — terminales fijados y propiedad
- [Referencia de servicios](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` y métodos de terminal
- [Buenas prácticas / Autenticación compartida](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — referencia del módulo JWT
- [`titan-database`](../titan/modules/database.mdx) — plugin RLS
