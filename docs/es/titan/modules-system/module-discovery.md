---
sidebar_position: 3
id: "es/titan/modules-system/module-discovery"
slug: "/es/docs/titan/modules-system/module-discovery"
title: "Descubrimiento de módulos"
description: "Cómo se encuentran, cargan y ordenan los módulos."
locale: "es"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "eaa0af1eed0e4d59"
---

# Descubrimiento de módulos {#module-discovery}

El descubrimiento de módulos es **explícito**. Titan no escanea el sistema de archivos en busca de módulos durante el arranque. Cada módulo que carga la aplicación es accesible desde el grafo `imports` del módulo raíz.

## El recorrido de descubrimiento {#the-discovery-walk}

Cuando se ejecuta `Application.create(RootModule)`:

1. El módulo raíz se agrega al registro.
2. Se recorre cada `import` del módulo raíz.
3. Para cada módulo importado, se recorren sus `import`s.
4. El descubrimiento continúa en anchura hasta que no aparecen nuevos módulos.
5. Cada módulo único se registra exactamente una vez.

El resultado es una lista de módulos ordenada topológicamente. Los proveedores se registran en el contenedor en este orden para que las dependencias precedan a los dependientes.

## Por qué es explícito {#why-this-is-explicit}

La alternativa —el escaneo automático del sistema de archivos— tiene tres problemas graves:

- **Sorpresas.** Agregar un archivo en el directorio incorrecto carga código de forma silenciosa. Renombrar un archivo cambia el entorno de ejecución de maneras que `git diff` no muestra.
- **Fragilidad en las pruebas.** Las pruebas que cargan un conjunto parcial de módulos divergen de producción en el arranque.
- **Arranque lento.** Los recorridos del sistema de archivos escalan mal; las importaciones explícitas son O(módulos-realmente-cargados), no O(tamaño-del-repositorio).

El grafo explícito consiste en unas pocas líneas adicionales de `imports: [...]` a cambio de un entorno de ejecución que coincide exactamente con lo que dice tu código.

## El conjunto registrado {#the-registered-set}

Después del descubrimiento, el registro contiene:

| Propiedad                                              | Tipo                  |
| ------------------------------------------------------ | --------------------- |
| Referencia a la clase del módulo                       | `Function`            |
| Nombre del módulo (por defecto, el nombre de la clase) | `string`              |
| Versión del módulo (opcional)                          | `string`              |
| Indicador de módulo estático o dinámico                | `boolean`             |
| Importaciones resueltas (después de deduplicar)        | `IModule[]`           |
| Proveedores resueltos                                  | `Provider[]`          |
| Exportaciones resueltas                                | `Token[]`             |

Inspecciónalo mediante el evento `module:registered` o de forma programática a través de `app.modules`.

## Detección de ciclos {#detecting-cycles}

El recorrido de descubrimiento detecta ciclos entre módulos. Un ciclo lanza un error en el arranque con la ruta completa del ciclo:

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(Los ciclos de importación de módulos aparecen como un `TitanError`. Los ciclos de dependencias a nivel de proveedor dentro del contenedor de DI son un error independiente, `CircularDependencyError`, proveniente de Nexus.)

La solución es estructural: extrae la parte compartida a un tercer módulo o invierte una de las dependencias (a menudo mediante un callback o una interfaz). Consulta [Dependencias circulares](../di/circular-dependencies.md).

## Carga diferida {#lazy-loading}

Algunas aplicaciones necesitan cargar módulos bajo demanda (funcionalidades de administración que se incluyen en producción pero no deben ejecutarse en cada arranque, o integraciones opcionales habilitadas mediante feature flags).

Titan no cuenta con carga diferida de módulos integrada en tiempo de ejecución. Los patrones recomendados son:

- **Importaciones condicionales.** Construye el arreglo `imports` del módulo raíz de forma condicional durante el arranque:

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Proveedores condicionales.** Dentro de un módulo, registra proveedores únicamente si una bandera de configuración está establecida, usando el tipo `ConditionalProvider` de Nexus:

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

  Los campos condicionales son `condition` (un predicado sobre el `ResolutionContext`) y `fallback` (un proveedor que se usa cuando la condición es falsa). El helper `createConditionalProvider` de `@omnitron-dev/titan/nexus` produce la misma estructura.

Estas decisiones se toman en el momento de `Application.create`. La carga y descarga verdaderamente dinámica en tiempo de ejecución corresponde a una arquitectura multiaplicación; utiliza el orquestador de Omnitron para ello.

Consulta [inyección de dependencias](../di/overview.md) para el registro y la resolución de proveedores.
