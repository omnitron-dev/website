---
sidebar_position: 3
id: "es/titan/modules-system/module-discovery"
slug: "/es/docs/titan/modules-system/module-discovery"
title: "Descubrimiento de módulos"
description: "Cómo se encuentran, cargan y ordenan los módulos."
locale: "es"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "e7e1f87b73607e59"
---

# Descubrimiento de módulos {#module-discovery}

El descubrimiento de módulos es **explícito por defecto** en `Application.create(...)`.
Todo módulo que carga la aplicación es alcanzable desde el grafo de `imports`
del módulo raíz, a menos que optes por el descubrimiento en el sistema de archivos mediante
`autoDiscovery: true` / `scanPaths` o `app.discoverModules()` (ten en cuenta que la
API sencilla `titan()` habilita `autoDiscovery: true` por defecto).

## El recorrido de descubrimiento {#the-discovery-walk}

Cuando se ejecuta `Application.create(RootModule)`:

1. Se añade el módulo raíz al registro.
2. Se recorre cada `import` del módulo raíz.
3. Para cada módulo importado, se recorren sus `import`.
4. El descubrimiento continúa en anchura hasta que no aparecen nuevos módulos.
5. Cada módulo único se registra exactamente una vez.

El resultado es una lista de módulos ordenada topológicamente. Los proveedores se
registran en el contenedor en este orden, de modo que las dependencias preceden a
los dependientes.

## Por qué es explícito {#why-this-is-explicit}

La alternativa —el escaneo automático del sistema de archivos— presenta tres problemas
graves:

- **Sorpresa.** Añadir un archivo en el directorio equivocado carga código
  silenciosamente. Renombrar un archivo cambia el tiempo de ejecución de formas que `git diff`
  no muestra.
- **Fragilidad en las pruebas.** Las pruebas que cargan un conjunto parcial de módulos divergen
  de producción al arrancar.
- **Arranque lento.** Los recorridos del sistema de archivos escalan mal; las importaciones explícitas
  son O(módulos-realmente-cargados), no O(tamaño-del-repositorio).

El grafo explícito supone unas pocas líneas adicionales de `imports: [...]` a
cambio de un tiempo de ejecución que coincide exactamente con lo que dice tu código.

## El conjunto registrado {#the-registered-set}

Después del descubrimiento, el registro contiene:

| Propiedad                                       | Tipo         |
| ----------------------------------------------- | ------------ |
| Referencia de clase del módulo                  | `Function`   |
| Nombre del módulo (por defecto, el de la clase) | `string`     |
| Versión del módulo (opcional)                   | `string`     |
| Indicador estático o dinámico                   | `boolean`    |
| Importaciones resueltas (tras deduplicación)    | `IModule[]`  |
| Proveedores resueltos                           | `Provider[]` |
| Exportaciones resueltas                         | `Token[]`    |

Inspecciónalo mediante el evento `module:registered` o programáticamente a través de
`app.modules`.

## Detección de ciclos {#detecting-cycles}

El recorrido de descubrimiento detecta ciclos entre módulos. Un ciclo lanza una excepción en
el arranque con la ruta completa del ciclo:

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(Los ciclos de importación de módulos aparecen como un `TitanError`. Los ciclos de
dependencias a nivel de proveedor dentro del contenedor de DI son un
`CircularDependencyError` distinto de Nexus.)

La solución es estructural: extrae la parte compartida a un tercer módulo,
o invierte una de las dependencias (a menudo mediante un callback o una interfaz).
Consulta [Dependencias circulares](../di/circular-dependencies.md).

## Carga diferida {#lazy-loading}

Algunas aplicaciones necesitan cargar módulos bajo demanda (funcionalidades de administración que
se incluyen en producción pero no deben ejecutarse en cada arranque, o integraciones
opcionales habilitadas mediante feature flag).

Para el registro dinámico de módulos tras el inicio, `Application` expone
`app.registerDynamic(module)`. Para la selección en el momento del arranque, los patrones
preferidos son:

- **Importaciones condicionales.** Construye el arreglo `imports` del módulo raíz
  de forma condicional en el arranque:

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Proveedores condicionales.** Dentro de un módulo, registra proveedores
  solo si hay una marca de configuración activa, usando el tipo `ConditionalProvider`
  de Nexus:

  ```typescript
  @Module({
    providers: [
      {
        provide:   BillingService,
        useClass:  BillingService,
        condition: (ctx) => ctx.container.resolve(ConfigService).get('billing.enabled'),
        fallback:  { useClass: NoopBillingService },
      },
    ],
  })
  export class BillingModule {}
  ```

  Los campos condicionales son `condition` (un predicado sobre el
  `ResolutionContext`) y `fallback` (un proveedor usado cuando la
  condición es falsa). La función auxiliar `createConditionalProvider` de
  `@omnitron-dev/titan/nexus` produce la misma estructura.

Estas decisiones se toman en el momento de `Application.create`. La carga y descarga verdaderamente dinámica
en tiempo de ejecución es un asunto multiaplicación; usa el orquestador de Omnitron
para ello.

Consulta [inyección de dependencias](../di/overview.md) para el registro y la resolución de proveedores.
