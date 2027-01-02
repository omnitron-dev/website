---
sidebar_position: 4
id: "es/titan/di/tokens"
slug: "/es/docs/titan/di/tokens"
title: "Tokens del contenedor"
description: "Clase, símbolo, múltiple, diferido, asíncrono, opcional, configuración, flujo: la familia de tokens."
locale: "es"
canonicalId: "titan/di/tokens"
canonicalSha256: "9765d2fbebc03952"
---

# Tokens del contenedor {#tokens}

Un token es la clave que utiliza el contenedor para buscar un proveedor. Nexus
incluye una amplia familia de constructores de tokens para diferentes casos de uso.

```typescript
import {
  createToken,
  createMultiToken,
  createLazyToken,
  createOptionalToken,
  createAsyncToken,
  createConfigToken,
  createScopedToken,
  createStreamToken,
  isToken,
  isMultiToken,
  isOptionalToken,
  tokenFromClass,
  getTokenName,
} from '@omnitron-dev/titan/nexus';
```

## Interfaz de token {#token-interface}

Todo token implementa:

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

El campo fantasma `type?: T` transporta el tipo del valor para la comprobación en tiempo de compilación; los tokens se comparan por igualdad de referencia en tiempo de ejecución (identidad = símbolo `id`).

## Tipos de tokens {#token-kinds}

### Token de clase — la propia clase {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Cuando tienes una clase concreta, la clase **es** el token. Esta es la forma idiomática para las clases de servicio.

### Token de símbolo — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

El nombre es tanto una etiqueta de depuración **como** la clave del registro: `createToken`
almacena en caché por nombre en un registro global del proceso, por lo que dos llamadas a
`createToken('Logger')` (sin metadatos) devuelven la **misma** instancia del token. Los tokens siguen comparándose por la identidad del `symbol` en tiempo de ejecución; el registro simplemente garantiza que dicha identidad se comparta para un nombre dado.

Úsalo para: interfaces, conjuntos de configuración y tipos de terceros.

### Token múltiple — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Usa `resolveAll(token)` (o `@InjectAll(token)` de
`@omnitron-dev/titan/decorators`); `container.resolve(VALIDATORS)` devuelve solo
el primer proveedor. Úsalo para: registro de plugins, cadenas de middleware y validadores.
Consulta [Inyección múltiple](./multi-injection.md).

### Token opcional — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` distingue estos tokens en tiempo de ejecución.

### Token diferido — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Marca el token como diferido (`isLazy: true`); combínalo con
`container.resolveLazy(AUTH)` para posponer la construcción hasta el primer uso.
Útil para romper grafos de importación circulares. Consulta
[Dependencias circulares](./circular-dependencies.md).

### Token asíncrono — `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### Token de configuración — `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

Un token tipado específico para conjuntos de configuración, que incluye metadatos opcionales
`validate` y `defaults` para los consumidores que leen las definiciones de tokens de configuración.

### Token de flujo — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Un token para valores en flujo (iterables asíncronos). Se utiliza en patrones
avanzados donde el proveedor emite datos de forma continua.

### Token con ámbito — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Adjunta un campo de metadatos `scope` al token para documentación e
inspección (`RegistrationService` no aplica `token.scope`
automáticamente; define `scope` en la definición del proveedor, en `@Injectable({ scope })`
o en las opciones de registro para aplicar un ámbito de ciclo de vida).

## Auxiliar de clase → token {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Útil cuando necesitas pasar el token de un lado a otro (registros, mensajes de error)
sin volver a derivarlo de la clase.

## Inyección de tokens {#injecting-tokens}

En una clase, usa `@Inject(TOKEN)` para tokens que no son de clase:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { InjectAll } from '@omnitron-dev/titan/decorators';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)        private readonly logger:     ILogger,
    @InjectAll(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database)      private readonly db:         Database,  // class token
  ) {}
}
```

Los tokens de clase no necesitan `@Inject`: Titan utiliza los metadatos del constructor
emitidos por TypeScript. Los tokens basados en símbolos siempre necesitan `@Inject`
porque TypeScript no puede emitirlos.

## Unicidad de los tokens {#token-uniqueness}

Los tokens se comparan por la identidad del `symbol` en tiempo de ejecución, y `createToken`
respalda esa identidad con un registro global por proceso indexado por nombre: dos llamadas a
`createToken('Logger')` (sin metadatos) devuelven el **mismo** token.
Pasar metadatos omite la caché y produce un token nuevo y no almacenado en caché.

Para mayor claridad, declara igualmente un token compartido una sola vez en un módulo compartido e
impórtalo en todas partes en lugar de depender del registro por nombre para
reconciliar tokens creados de forma independiente.

## Convenciones de nomenclatura de tokens {#token-naming-conventions}

| Convención          | Ejemplo                            |
| ------------------- | ---------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`     |
| Nombre descriptivo  | `'Logger'`, `'DatabasePool'`       |
| Sufijo `_TOKEN`     | `LOGGER_TOKEN` (módulos del ecosistema) |
| Sufijo `_OPTIONS`   | `LOGGER_OPTIONS`, `CACHE_OPTIONS`  |

Los módulos del ecosistema (`titan-cache`, `titan-redis`, etc.) usan el
sufijo `_TOKEN` de manera consistente para sus tokens exportados.

## Antipatrones {#anti-patterns}

- **Tokens de cadena o símbolo sin envolver.** Aunque `ServiceIdentifier<T>` acepta
  tokens `string` y `symbol` sin procesar en tiempo de compilación y de ejecución, las cadenas simples no
  transportan ningún tipo de valor fantasma y propician colisiones silenciosas por errores tipográficos. Prefiere
  `createToken<T>(name)` para obtener una identidad tipada.
- **Tokens declarados en el archivo de implementación.** Un consumidor que
  inyecta `LOGGER` no debería tener que importar la implementación
  solo para obtener el token. Coloca los tokens en un archivo separado (o en un
  archivo barril `*.tokens.ts`) que también importe la implementación.
- **Volver a crear tokens en los puntos de consumo.** Aunque `createToken`
  reconcilia nombres simples mediante su registro global, volver a derivar un
  token en cada punto de llamada es frágil (un error tipográfico o cualquier argumento de
  metadatos rompe la identidad). Importa siempre la misma instancia del token.
