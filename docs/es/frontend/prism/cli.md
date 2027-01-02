---
id: "es/frontend/prism/cli"
slug: "/es/docs/frontend/prism/cli"
title: "CLI de componentes"
description: "Inicializa, inspecciona, copia y mantén los componentes de Prism con la CLI incluida."
locale: "es"
canonicalId: "frontend/prism/cli"
canonicalSha256: "deda310676a3b8d8"
---

# CLI de componentes {#component-cli}

El binario `prism` se distribuye con `@omnitron-dev/prism`. Usa importaciones de paquete para los componentes que quieras actualizar junto con la biblioteca. Usa la CLI cuando necesites una copia local cuyo código fuente pertenezca a tu aplicación.

Desde un proyecto con Prism instalado:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism add block:auth-forms
pnpm exec prism doctor
```

Los comandos son `init`, `add`, `remove`, `list`, `diff`, `update` y `doctor` (`-v, --version` imprime `PRISM_VERSION`). Los nombres de los elementos son argumentos posicionales para `add`; `component` no es un subcomando intermedio. Antepón `block:` a los nombres de bloques (por ejemplo, `block:auth-forms`) en `add`, `diff`, `update` y `remove`. `init` escribe `prism.config.json`, mientras que `add` / `update` / `remove` registran las versiones instaladas en `prism.lock.json`.

## Referencia de comandos {#command-reference}

| Comando | Propósito | Opciones útiles |
| --- | --- | --- |
| `init` | Inicializar `prism.config.json` | `-d, --defaults`, `-y, --yes`, `--cwd` |
| `list` | Inspeccionar los elementos disponibles | `-c, --components`, `-b, --blocks`, `--category`, `--json` |
| `add [items...]` | Generar archivos locales de componentes o bloques | `-a, --all`, `-p, --path`, `-i, --install`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `diff [items...]` | Comparar las versiones del lockfile y los archivos faltantes o adicionales | `--cwd` |
| `update [items...]` | Regenerar los elementos instalados cuya versión haya cambiado | `-a, --all`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `remove <items...>` | Eliminar los elementos instalados | `-f, --force`, `-y, --yes`, `--cwd` |
| `doctor` | Diagnosticar la configuración del proyecto | `--cwd` |

Ejecuta `pnpm exec prism <command> --help` para consultar las opciones exactas de la versión instalada en tu lockfile.

## Trabajar con cambios locales {#work-with-local-changes}

Confirma mediante commit o respalda de otro modo tus modificaciones locales antes de ejecutar `update` o `remove`:

- **`add`** genera los archivos iniciales del componente o bloque en tu proyecto y rechaza sobrescribir un directorio existente a menos que se pase `-o, --overwrite`. Pasar `-i, --install` o `-y, --yes` instala automáticamente las dependencias npm de los elementos seleccionados: revisa el diff del paquete y del lockfile junto con el código fuente generado.
- **`diff`** comprueba las versiones registradas en `prism.lock.json`, además de los archivos faltantes o adicionales en cada directorio de elementos (no es un diff de parches línea por línea).
- **`update`** regenera los elementos cuya versión en el lockfile difiere del registro de la CLI. Sin `--overwrite`, los archivos existentes se copian primero en `.prism-backup/`; pasar `--overwrite` omite la creación de esa copia de seguridad.
- **`remove`** elimina incondicionalmente el directorio del elemento de destino: incluso sin `--force` ni `--yes`, en `v0.4.51` **no** solicita confirmación ni comprueba si existen ediciones locales.

## Uso programático {#programmatic-use}

`@omnitron-dev/prism/cli` exporta `createCli`, `cli`, las factorías individuales de comandos (`initCommand`, `addCommand`, `removeCommand`, `listCommand`, `diffCommand`, `updateCommand`, `doctorCommand`), `PRISM_VERSION`, `DEFAULT_CONFIG`, `PrismConfigSchema` y los tipos `PrismConfig`. Este es un punto de entrada de Node.js. Mantenlo fuera del grafo de importaciones de una aplicación de navegador.

Para consultar las API de los componentes en sí, utiliza el [catálogo de componentes](./components.md), los [bloques](./blocks.md) y los [diseños](./layouts.md). El [índice de API](../../reference/api-index.mdx) enumera los puntos de entrada declarados del paquete.
