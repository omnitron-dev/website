---
id: "es/frontend/prism/cli"
slug: "/es/docs/frontend/prism/cli"
title: "CLI de componentes"
description: "Inicializa, inspecciona, copia y mantén componentes de Prism con la CLI incluida."
locale: "es"
canonicalId: "frontend/prism/cli"
canonicalSha256: "36e3269fddadb972"
---

# CLI de componentes {#component-cli}

El binario `prism` se incluye con `@omnitron-dev/prism`. Usa importaciones del
paquete para los componentes que quieras actualizar junto con la biblioteca.
Usa la CLI cuando quieras una copia local cuyo código fuente pertenezca a tu
aplicación.

Desde un proyecto que tenga Prism instalado:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism doctor
```

Los comandos son `init`, `add`, `remove`, `list`, `diff`, `update` y `doctor`.
Los nombres de los componentes se pasan como argumentos a `add`; `component` no
es un subcomando intermedio.

## Referencia de comandos {#command-reference}

| Comando | Propósito | Opciones útiles |
| --- | --- | --- |
| `init` | Inicializa la configuración del proyecto | `--defaults`, `--yes`, `--cwd` |
| `list` | Inspecciona los elementos disponibles | `--components`, `--blocks`, `--category`, `--json` |
| `add [components...]` | Copia los elementos seleccionados | `--all`, `--path`, `--install`, `--overwrite`, `-y, --yes`, `--cwd` |
| `diff [components...]` | Compara los elementos locales con el registro | `--cwd` |
| `update [components...]` | Actualiza los elementos copiados | `--all`, `--overwrite`, `--yes`, `--cwd` |
| `remove <components...>` | Elimina los elementos instalados | `--force`, `--yes`, `--cwd` |
| `doctor` | Diagnostica la configuración del proyecto | `--cwd` |

Ejecuta `pnpm exec prism <command> --help` para consultar las opciones exactas
en la versión instalada en tu lockfile.

## Trabajar con cambios locales {#work-with-local-changes}

Confirma mediante commit o conserva de otro modo tus modificaciones locales
antes de actualizar los componentes copiados. Inspecciona primero con `diff`.
`--overwrite` permite reemplazar archivos modificados; `remove --force` permite
la eliminación incluso cuando un elemento instalado ha sido modificado. Esas
banderas representan decisiones explícitas sobre tu código fuente.

`add --install` también instala las dependencias npm del elemento seleccionado.
Revisa el diff del paquete y del lockfile junto con el código fuente copiado.

## Uso programático {#programmatic-use}

`@omnitron-dev/prism/cli` exporta `createCli`, `cli`, fábricas de comandos,
`PRISM_VERSION`, `DEFAULT_CONFIG` y los tipos de configuración. Este es un punto
de entrada de Node.js. Mantenlo fuera del grafo de importaciones de una
aplicación de navegador.

Para las API de los propios componentes, consulta el
[catálogo de componentes](./components.md), [bloques](./blocks.md) y
[diseños](./layouts.md). El [índice de API](../../reference/api-index.mdx)
enumera los puntos de entrada declarados del paquete.
