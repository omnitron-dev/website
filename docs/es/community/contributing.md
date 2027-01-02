---
sidebar_position: 1
id: "es/community/contributing"
slug: "/es/docs/community/contributing"
title: "Contribución"
description: "Configura el repositorio de código fuente o de documentación y verifica un cambio específico."
locale: "es"
canonicalId: "community/contributing"
canonicalSha256: "6a72f5993480029a"
---

# Contribución {#contributing}

Omnitron mantiene dos repositorios públicos:

| Repositorio | Contenido |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Entorno de ejecución, paquetes, supervisor, CLI y consola web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Este sitio de documentación |

Cada repositorio tiene su propio manifiesto de paquetes y archivo de bloqueo. Elige sus ubicaciones
de forma independiente. Las comprobaciones de fuentes de la documentación toman como argumento
explícito la ruta a una copia local de Omni obtenida por separado; el sitio web no la descubre
desde un directorio padre. Sustituye las rutas absolutas de ejemplo siguientes por tus propias rutas.

## Trabajar en el entorno de ejecución {#work-on-the-runtime}

Usa los [requisitos del entorno de ejecución](../getting-started/installation.md#prerequisites) para los paquetes que compiles y la versión de pnpm declarada en el archivo `package.json` del espacio de trabajo.
Se necesita Docker para las pruebas que utilizan servicios externos. [Comprueba el acceso a los paquetes](../getting-started/package-registry.md#access) antes de instalar. El proyecto dirige los paquetes de la plataforma y las dependencias de terceros a través del registro de Omnitron. Las instalaciones habituales no requieren una cuenta.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Ejecuta las comprobaciones relevantes del paquete antes de realizar comprobaciones generales en el espacio de trabajo:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

El comando `pnpm -F @omnitron-dev/omnitron typecheck` de Omnitron comprueba la implementación en
Node.js y cada prueba del servidor. `typecheck:tests` ejecuta esta última comprobación por
separado. Los fixtures del servidor conservan la configuración estricta del backend, con la
resolución de módulos utilizada por Vitest. `pnpm -F @omnitron/console typecheck` comprueba
la implementación del navegador y todas las pruebas de Console frente a los mismos contratos de Prism y
del navegador. Estos comandos se ejecutan en el trabajo de verificación de tipos de CI del espacio de trabajo.
Una prueba que se ejecuta correctamente también debe cumplir con sus tipos públicos actuales;
no ocultes campos de fixture obsoletos ni evidencias faltantes detrás de conversiones de tipo.

Pasa las rutas de las pruebas directamente a los scripts de pnpm, por ejemplo:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

El comando raíz `pnpm test` ejecuta la suite del espacio de trabajo. `pnpm test:ci` inicia un proyecto
de Compose dedicado, ejecuta esa suite y elimina sus recursos de prueba tanto si tiene éxito como
si falla. CI ejecuta la suite completa además de compuertas específicas de lanzamiento y seguridad;
superar una compuerta específica no sustituye a la ejecución completa. Para pruebas locales repetidas,
usa `pnpm test:up` y `pnpm test:down` en su lugar. Las suites respaldadas por Redis también usan
infraestructura de pruebas real en CI. `USE_MOCK_REDIS=true` es un modo explícito solo para pruebas
unitarias; si Redis no está disponible, no se selecciona de forma silenciosa. Lee
[Pruebas](../testing/index.md) para conocer las diferencias entre las pruebas unitarias,
de integración y entre entornos de ejecución.

## Actualizar dependencias en conjunto {#update-dependencies-together}

Actualiza los manifiestos y el archivo de bloqueo en una copia local aislada, luego compila y prueba
antes de modificar un despliegue en ejecución. Usa la versión del gestor de paquetes fijada en
`package.json`; una versión anterior de pnpm no puede leer todos los archivos de bloqueo generados por pnpm 12.
El espacio de trabajo mantiene las reglas de resolución, los parches y los permisos explícitos de scripts
de ciclo de vida en `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Revisa las migraciones de versión principal y los rangos de dependencias pares (`peer`). Una anulación de seguridad transitiva
entre versiones principales requiere comprobaciones de compatibilidad para la API consumidora real;
cambiar su resolución por sí solo no garantiza la compatibilidad. Mantén las comprobaciones de la cadena de suministro
del gestor de paquetes y revisa las excepciones específicas por versión. Ejecuta comprobaciones para las
rutas afectadas del entorno de ejecución, el navegador y la CLI.

El espacio de trabajo utiliza la estructura hoisted de pnpm declarada en `pnpm-workspace.yaml`
(fijando pnpm `12.31.0` en `package.json`, con `workspaces` y `overrides` en la raíz
para compatibilidad opcional con Bun).
Habilita archivos `bundledDependencies` estándar para la cadena de herramientas de extracción de KB:
`ts-morph` y su árbol de dependencias se empaquetan a partir del archivo de bloqueo probado. Esto mantiene
la implementación corregida de glob en el paquete publicado. Los consumidores eligen su propia
estructura de instalación y no necesitan las anulaciones del espacio de trabajo de Omnitron. Reinstala
con `pnpm install --frozen-lockfile` al cambiar la estructura del espacio de trabajo; una configuración
local del gestor de paquetes no debe anular la estructura versionada.

El espacio de trabajo instala el compilador nativo de TypeScript 7 como `@typescript/native`
y la API del compilador compatible actual como `typescript` mediante el alias de npm
`@typescript/typescript6`. `tsc` utiliza el compilador nativo; ESLint y las herramientas
basadas en la API utilizan el paquete de compatibilidad. Ambos son herramientas de desarrollo,
no requisitos en tiempo de ejecución para las aplicaciones.

`pnpm check:packages` empaqueta cada espacio de trabajo público y verifica que todas las exportaciones
declaradas, tipos, mapas de origen autónomos y puntos de entrada de comandos existan en el
archivo (`pnpm exec xec check-packages --archives <inventory.json>` valida un
inventario de lanzamiento ya empaquetado sin volver a empaquetar). CI lo ejecuta después de
compilar. Añade `--install-consumer /absolute/new/directory` para probar los archivos
en tres instalaciones independientes. El entorno de ejecución de la CLI y Lumen usan cada uno un
`npm install` habitual. El SDK completo se instala desde un archivo de bloqueo nuevo con `npm ci`.
Cada instalación verifica los archivos y audita sus dependencias de producción.
La preparación de lanzamientos requiere esa auditoría y las comprobaciones públicas del entorno de ejecución, incluida
la extracción de TypeScript y una escritura/lectura del diario de SQLite. Una auditoría no disponible o una
vulnerabilidad reportada hace fallar la preparación; una auditoría limpia del espacio de trabajo no puede sustituir
esta comprobación de consumidor.

Cuando una biblioteca incrusta una dependencia de desarrollo, incluye su nombre exacto en
`package.json#tsup.noExternal` y usa esa lista en la compilación de tsup. La comprobación de fuentes
acepta esa entrada de compilación; la comprobación de archivos rechaza cualquier importación de JavaScript o
declaración de tipos que aún requiriera el paquete en la máquina de un consumidor.

Netron React proporciona declaraciones tanto ESM como CommonJS. El paquete de pruebas
utiliza el soporte nativo `require(esm)` de Node.js 22.12+ para sus condiciones de entrada
CommonJS. Valida
las aplicaciones consumidoras frente a los mismos artefactos de paquete y asegúrate de que Titan
se resuelva a una única instancia por aplicación. Conserva el archivo de bloqueo anterior,
los artefactos y la instantánea de estado para poder revertir cambios. Un experimento inmutable que fija
un entorno de ejecución anterior necesita un registro separado para un entorno actualizado;
reemplazar sus hashes registrados modifica el experimento en lugar de reproducirlo.

El espacio de trabajo de Omnitron fija Xec en su manifiesto raíz. Los manifiestos de paquetes y el archivo de bloqueo confirmado identifican cada dependencia y su integridad. La configuración del espacio de trabajo declara anulaciones y parches. Consulta la versión etiquetada al reproducir compilaciones anteriores, incluidos los archivos registrados bajo `vendor/`. Ejecuta las comprobaciones de dependencias y de paquetes de consumidor
al actualizar estas entradas; no añadas un segundo transporte SSH a Omnitron.

Desde Omnitron 0.4.13, la recuperación de copias de seguridad requiere el contrato de propiedad de ejecución
de Xec Core 0.13.2. La preparación de lanzamientos comprueba tanto la dependencia declarada de la
aplicación como el paquete instalado antes de cambiar versiones o
iniciar una compilación. Las compilaciones locales aisladas repiten esa comprobación después de la instalación congelada.
Al actualizar ese contrato, publica el paquete de Xec requerido y actualiza el
archivo de bloqueo antes de la preparación; un contrato faltante falla de forma explícita. Los archivos sellados existentes aún pueden inspeccionarse o publicarse
sin volver a compilarlos. El controlador del repositorio sigue siendo la CLI publicada fijada;
un binario de Xec compilado localmente no sustituye a un contrato de tiempo de ejecución publicado requerido.

Un consumidor que desarrolla contra el código fuente de Omnitron puede usar dependencias relativas `link:`
hacia una única copia local. Mantén sus manifiestos y las anulaciones del espacio de trabajo en
concordancia. El compilador de lanzamientos reproduce esa estructura con clones de Git limpios y
comprueba que cada enlace de framework se resuelva dentro del clon seleccionado. Los archivos de bloqueo de pnpm 12
contienen documentos YAML separados para herramientas y paquetes de aplicación;
las herramientas de lanzamiento leen el grafo de importadores de la aplicación a través de esos documentos.

## Trabajar en la documentación {#work-on-the-documentation}

Clona el sitio web en el directorio que elijas. No se requiere una copia local de Omni
para instalar, previsualizar o compilar el sitio con su renderizador publicado:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

El servidor de desarrollo imprime su URL local. Ejecuta las siguientes comprobaciones desde la
raíz del repositorio del sitio web antes de enviar un cambio:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

La compilación de producción rechaza los enlaces de página y anclas rotos. Prueba la búsqueda
sobre una compilación de producción con `pnpm serve`; el índice de búsqueda local se
genera durante la compilación.

Las comprobaciones de inventario de fuentes requieren además la revisión del código fuente de Omni registrada en
`src/data/api-index.json`. Para un cambio únicamente de texto, los siguientes comandos crean
una copia local del código fuente por separado en esa revisión. Ejecútalos desde la raíz del sitio web y
elige un destino sin usar para `OMNI_SOURCE_DIR`; no es necesario que comparta directorio padre
con el sitio web:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Estas comprobaciones de inventario no requieren instalar ni compilar el entorno de ejecución de Omni.
Para una copia local existente del código fuente, establece `OMNI_SOURCE_DIR` con su ruta absoluta y
verifica su commit con `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` antes de ejecutar
`pnpm check:source "$OMNI_SOURCE_DIR"` desde la raíz del sitio web.

Estas comprobaciones comparan inventarios, comandos de CLI, subrutas de paquetes, valores predeterminados,
nombres de servicio y cobertura del catálogo con el código fuente. También verifican el índice de API generado
frente al commit exacto de esa copia local. No garantizan que cada
ejemplo de la documentación funcione; ejecuta los ejemplos que modifiques.

Al documentar APIs públicas más recientes, establece `OMNI_SOURCE_DIR` a la copia local limpia y confirmada
de la plataforma que contiene esos cambios. Desde la raíz del sitio web, ejecuta
`pnpm docs:api "$OMNI_SOURCE_DIR"` y revisa el índice generado junto con los cambios de la guía.
Haz push de ese commit exacto de Omni antes de hacer push del sitio web: CI lo descarga
antes de verificar la documentación,
y los enlaces de declaración apuntan a él. Una revisión de fuente no publicada falla al
descargar con `upload-pack: not our ref`; haz push de la fuente revisada y vuelve a ejecutar
la comprobación sin cambiar el pin. El renderizador del sitio y los ejemplos interactivos siguen
usando las versiones publicadas de Lumen y Prism en el archivo de bloqueo del sitio web.

## Escribir una página útil {#write-a-useful-page}

Indica primero el resultado esperado y los requisitos previos. Usa nombres de archivo completos para
los ejemplos ejecutables y etiqueta los fragmentos como fragmentos. Explica los valores predeterminados de
configuración, los errores, el comportamiento del ciclo de vida y el siguiente paso operativo cuando
afecten al lector.

- Usa mayúscula solo al inicio de la frase, lenguajes de código explícitos y enlaces relativos.
- Mantén las referencias a terceros limitadas a dependencias o integraciones reales.
- Usa nombres de ejemplo neutrales y dominios de ejemplo reservados.
- Enlaza a rutas públicas de código fuente que una copia local recién descargada pueda resolver.
- Marca las propuestas como **Design RFC** y distínguelas de las APIs ya publicadas.
- Añade cada página a `src/data/sidebars.json` para que los lectores puedan encontrarla.

## Modificar el código {#change-the-code}

Sigue las convenciones existentes del paquete y las instrucciones del repositorio. Durante
la refactorización, elimina las implementaciones reemplazadas, los alias y sus llamadores en el
mismo cambio. Actualiza juntos las exportaciones públicas, las pruebas y la documentación, y
documenta la migración cuando cambie el contrato público. Para la corrección de un error, añade una
prueba de regresión que ejercite el comportamiento fallido.

Mantén explícitas las importaciones solo de tipos y usa extensiones `.js` para las importaciones relativas
de ESM. Usa la configuración de lint y formato del repositorio.

## Enviar un cambio {#submit-a-change}

Abre un pull request específico en el repositorio que modificaste. Describe el
problema, el comportamiento resultante y las comprobaciones que realmente ejecutaste. Vincula un
PR de documentación relacionado cuando el código y el manual deban cambiar juntos.

Usa un título de commit convencional descriptivo, como
`fix(titan-cache): invalidate tagged entries` o
`docs(netron): explain HTTP startup`.

## Proceso de lanzamiento {#release-process}

El repositorio utiliza Xec como su motor de scripts. Ejecuta las recetas incluidas en el repositorio a través de la CLI fijada que instala `pnpm install --frozen-lockfile`; `pnpm release` es el mismo punto de entrada que `pnpm exec xec release`. No se requiere ningún publicador temporal ni configuración personal de shell.

Las implementaciones residen en `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` y `update`. Registran sus opciones, argumentos y subcomandos de actualización directamente con Xec; no existe un segundo analizador de argumentos ni un script de lanzamiento alternativo. Usa `pnpm exec xec release --help`, `pnpm exec xec update --help` o `--help` de un subcomando específico. Las opciones desconocidas, los argumentos adicionales y las operaciones de lanzamiento conflictivas fallan antes de ejecutar la acción.

Desde una rama `main` limpia, elige una `VERSION` estable que no se haya utilizado y registra los cambios bajo `## [Unreleased]` en `CHANGELOG.md`. Inspecciona el inventario de paquetes y el plan.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

La ejecución en seco comprueba la disponibilidad remota de la etiqueta y los paquetes sin reservar la versión. Para un lanzamiento completo, el publicador designado ejecuta el siguiente comando en el host del operador. **Esto envía el código fuente y una etiqueta, publica los paquetes y crea el lanzamiento en GitHub.** No afecta a los servicios en ejecución.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` solicita la preparación en Linux en GitHub y espera a que finalicen los trabajos de CI del código fuente requeridos para el commit exacto. Xec verifica el lote sellado y la etiqueta antes de que el publicador local pueda subirlo. El recibo final `complete: true` se emite tras las comprobaciones de archivos, versión, revisión de Git y notas de lanzamiento. `--published` compara los metadatos del registro público con la etiqueta y el inventario de GitHub de forma independiente a los archivos locales.

### Preparar localmente {#prepare-a-release-locally}

Para una preparación local separada y una publicación posterior, comienza con el commit exacto del código fuente.

```sh
pnpm exec xec release <version> --prepare
```

Este comando confirma versiones públicas sincronizadas, compila y verifica los archivos de los paquetes en una exportación de código fuente aislada y crea una etiqueta local anotada después de la aceptación del consumidor. La publicación utiliza esos archivos aceptados. La comparación independiente de compilaciones, la CI y la transición/reversión nativa pertenecen a la calificación del entorno de ejecución separada que se describe más abajo; la publicación en npm no requiere esa calificación ni activa una instalación.

El productor compila y congela su entorno de ejecución una sola vez. Xec empaqueta cada paquete público una vez, añade su procedencia exacta de código fuente, lo valida (incluidos los mapas de código autocontenidos dentro de los archivos empaquetados) y conserva el lote inmutable resultante antes de la aceptación del consumidor. Las comprobaciones del consumidor leen esos mismos bytes del archivo; nunca empaquetan un reemplazo. Este contrato requiere Xec Ops publicado. Para Omnitron 0.4.51, el espacio de trabajo y la CLI fijan paquetes de Xec compatibles en `^0.13.11`. Conserva el archivo de bloqueo incluido en el repositorio.

Si la aceptación falla, repite `--prepare` desde el mismo commit limpio y las mismas entradas. Xec verifica `producer.json` y cada archivo, y luego ejecuta la aceptación en una instantánea nueva solo de código fuente. Instala las herramientas de verificación, pero no vuelve a compilar el productor. El archivo final `release.json` se escribe únicamente después de que la aceptación y la limpieza finalicen correctamente. Una entrada modificada o un archivo dañado provocan un rechazo explícito, no un fallo de caché que inicie silenciosamente otra compilación.

La calificación del entorno de ejecución verifica la primera compilación aceptada y realiza una compilación adicional desde una copia limpia del repositorio y una instalación congelada. Por lo tanto, la preparación y la calificación del entorno de ejecución utilizan dos compilaciones limpias independientes en total. Ambas usan el mismo commit, versión de Node, plataforma, arquitectura, versión fijada de pnpm y política de compilación, con las lecturas de caché de compilación deshabilitadas. El entorno se reemplaza explícitamente en lugar de superponerse: se seleccionan los ajustes necesarios de sistema/herramientas/caché y las entradas públicas de Vite; se excluyen la autoridad del demonio y las credenciales ambientales de Turbo. Los recibos vinculan los resúmenes del entorno y la configuración, el archivo de bloqueo congelado y el cierre de controladores de Xec instalado sin registrar valores de credenciales. `NODE_OPTIONS` puede establecer límites de recursos y diagnóstico, pero no puede inyectar cargadores externos en el productor. Ambos productores ejecutan las compilaciones de dependencias pendientes bajo la política de pnpm incluida en el repositorio sin restaurar cachés de efectos secundarios nativos. El entorno de ejecución sellado, Console y los archivos de paquetes normalizados deben coincidir. La evidencia de preparación faltante, modificada o incompatible detiene la calificación.
Los trabajos de CI y nativos siguen realizando sus propias compilaciones específicas del destino. La puerta de control independiente `pnpm check:reproducibility` ejecuta dos compilaciones nuevas cuando no se proporciona una preparación.

Dentro de cada compilación del espacio de trabajo, `pnpm build` ejecuta `scripts/ci/workspace-build.mjs`, solicitando `build` y `build:titan` en un único grafo de Turbo y verificando las tareas planificadas y los hashes de entrada frente a `.turbo/runs/*.json`, de modo que los prerrequisitos compartidos se ejecuten una vez mientras se mantiene su orden declarado. `pnpm exec xec verify --ci --serial` ejecuta el conjunto de verificación con `--concurrency=1` y `--workspace-concurrency=1` al aislar compiladores con recursos limitados. El trabajo completo de pruebas del espacio de trabajo finaliza esa compilación antes de ejecutar `pnpm test:ci --only` con `TURBO_FORCE=true`: cada prueba normal de paquete se ejecuta sin restaurar resultados en caché y sus prerrequisitos de compilación ya están presentes. El comando habitual para desarrolladores `pnpm test:ci` sigue compilando los prerrequisitos. Estos cambios eliminan el trabajo duplicado; el tiempo transcurrido del lanzamiento depende de las ejecuciones locales y remotas completadas.

El trabajo de reproducibilidad de CI instala este mismo espacio de trabajo congelado antes de ejecutar `pnpm check:reproducibility`, que invoca el motor Xec fijado. Un ejecutor nuevo no depende de una instalación global de Xec ni de la salida de compilación de otro trabajo.

Ejecuta la calificación del entorno de ejecución para la transición de una instalación gestionada:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` envía únicamente la rama de código fuente exacta para CI; omítelo cuando la publicación en Git se gestione por separado. La comparación independiente de compilaciones, la CI y la transición/reversión nativa se ejecutan de forma concurrente. `.xec/release-policy.mjs` selecciona el ejecutor de CI y las versiones exactas de Node. Este repositorio utiliza GitHub Actions; el despliegue de la aplicación no requiere GitHub.

La calificación vincula cada resultado al commit candidato, al backend anterior, a la política y a la versión de Node de compilación. Requiere todos los trabajos de CI configurados y la transición y reversión nativas en cada versión de Node configurada. Estas comprobaciones admiten actualizaciones del entorno de ejecución; la aceptación de npm por sí sola no las satisface. Una respuesta perdida de envío de flujo de trabajo se concilia mediante su intención guardada; repetir el comando no envía un duplicado. Una ejecución nativa fallida permanece en estado fallido. Inspecciónala antes de reintentar explícitamente la ejecución en GitHub; Xec observa su nuevo intento cuando se reanuda la calificación.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

La evidencia de preparación se conserva en `.release-artifacts/qualification/<commit>/preparation/`: el archivo `BUILD.json` del entorno de ejecución registra la producción, mientras que `PREPARATION.json`, `sdk/` y `sdk-inventory.json` se finalizan solo después de que Xec haya sellado el lote aceptado. `BUILD.json` por sí solo no constituye aceptación del consumidor ni autoridad de publicación. El directorio de calificación conserva `qualification.json` con la evidencia de cada etapa, además de `QUALIFICATION.json` de la compilación independiente aceptada, el entorno de ejecución y los archivos del SDK. Al reanudar, las etapas completadas se vuelven a verificar y se reutilizan. Un directorio de compilación parcial no es un recibo completado. Repetir `--qualify` reanuda esta calificación del entorno de ejecución; no publica los paquetes.

`pnpm exec xec release <version> --status` comprueba los archivos de npm aceptados y los recibos de publicación sin compilaciones, envíos de flujos de trabajo ni cambios en los recibos. Informa sobre la preparación para la publicación, no sobre la preparación para la activación del entorno de ejecución.

La CI nativa conserva los entornos de ejecución Linux reales probados. Xec los descarga, verifica su origen, ejecución, intento, suma de verificación del archivo y resumen del entorno de ejecución, y los extrae con el validador de archivos de Omnitron. Para utilizar un volumen de compilación externo, coloca la copia de trabajo del lanzamiento, el directorio temporal y las cachés del gestor de paquetes en ese volumen. En Unix, Xec requiere que `.release-artifacts` y su directorio de versión sean directorios reales pertenecientes al operador del lanzamiento con modo `0700`. Finaliza desde esa copia de trabajo con `origin` apuntando al repositorio del proyecto.

La preparación de paquetes ejercita la CLI y Netron React juntos, el SDK público completo y Lumen por separado. Las comprobaciones de SSR, MCP y navegador de Lumen utilizan el paquete instalado y sus dependencias opcionales. Inspecciona `release.json`, los resúmenes SHA-512 y `NOTES.md` en `.release-artifacts/<version>/<commit>/`.

Publica el lote sellado:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

La publicación verifica el inventario de archivos aceptados, los recibos canónicos del productor y de aceptación, el commit de código fuente, la receta, la política y el archivo de bloqueo de dependencias. La falta de aceptación, una limpieza incompleta o una evidencia modificada impiden la publicación. No repite compilaciones, comprobaciones del consumidor ni el cálculo de hashes del árbol del entorno de ejecución; el proceso de publicación puede utilizar una versión de Node o un entorno diferente al del productor registrado.

Solo el publicador gestionado puede subir los archivos sellados. El flujo de trabajo de GitHub descarga las dependencias de forma anónima y no puede publicar. El operador local necesita el envío exitoso de CI del código fuente para la revisión exacta en `main`, incluso para un lote preparado por separado.

### Acceso al registro y recuperación {#browser-approval-for-a-package-batch}

Conserva el commit de versión original, la etiqueta anotada y el directorio `.release-artifacts/`. Usa `pnpm exec xec release "$VERSION" --status` para determinar qué falta por hacer.

| Observación | Siguiente paso |
| --- | --- |
| `waiting-for-preparation` | Repite el comando original `--ship --managed-registry` en el mismo commit para localizar la solicitud registrada en GitHub. |
| `awaiting-acceptance` | Repite `--prepare` para una preparación local. Xec reutiliza los archivos sellados. |
| `prepared` | Usa `--finish --managed-registry`. Xec comprueba todo el lote antes de enviar la etiqueta. |
| `partial-publication` | Revisa los recibos de carga originales. Después de resolver cualquier incertidumbre, usa `--resume --managed-registry` con la etiqueta remota exacta. |
| `registry-receipts-complete` | Verifica `--published`. Recupera la versión de GitHub por separado si falta. |

Una carga incierta puede haber finalizado correctamente. Confirma la versión almacenada con el operador del registro antes de continuar. Mantén intacto el diario de operaciones. Realizar una segunda carga como prueba no es seguro.

Para recuperar una versión de GitHub faltante, establece `CHECKOUT` en la raíz de una copia limpia de la etiqueta original con sus archivos, notas y recibos originales. El controlador actual verifica la etiqueta y los archivos descargados y puede crear la versión de GitHub. No puede subir paquetes ni modificar una versión existente.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Corregir un borrador no enviado {#correct-an-unsubmitted-draft}

Si la calificación detecta un defecto después de la preparación local, conserva el commit preparado en una copia limpia del mismo repositorio con sus archivos originales. Confirma la corrección en `main` y luego ejecuta `pnpm exec xec release <version> --supersede <old-checkout>` desde `main`. Xec verifica los artefactos sellados antiguos, rechaza cualquier diario de publicación o etiqueta remota y conserva el objeto anotado bajo `refs/release-attempts/` antes de eliminar la etiqueta local antigua mediante compare-and-swap. Nunca modifica una versión de npm ni una referencia remota. Después, repite la preparación en el nuevo commit. Una versión que ya fue enviada debe reanudarse con sus bytes exactos o utilizar una nueva versión.

### Actualizaciones gestionadas de controladores {#managed-controller-updates}

Xec coordina la actualización a través de la API de ciclo de vida existente de Omnitron. El daemon se encarga de las comprobaciones de rol, las fijaciones inmutables de entorno de ejecución, los bloqueos de operación, el progreso y la reversión. Xec no detiene servicios por SSH ni implementa otro propietario de procesos.

Desde la copia calificada, prepara los nodos remotos registrados seleccionados para una versión de lanzamiento publicada:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

La receta importa los entornos de ejecución nativos retenidos, prepara las variantes coincidentes y devuelve el plan duradero de Omnitron. No los activa. Revisa ese plan y su impacto antes de aplicarlo (proporcionando `--release <version>` para coincidir con el plan revisado, además de `--managed-registry` cuando se descargue desde un registro gestionado):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Para calificar una versión publicada u obtener un entorno de ejecución de un commit antes de planificar, usa `pnpm exec xec update qualify <version>` o `pnpm exec xec update fetch <commit>`.

Una operación bloqueada o incierta conserva su recibo y devuelve un estado de salida distinto de cero con el motivo del controlador. Una incompatibilidad de migración requiere una transición de base de datos separada; la receta no omite ese rechazo.

Usa `--request-id <uuid>` para reutilizar una solicitud de planificación conocida. Tras una respuesta de activación perdida, inspecciona o reconcilia ese ID; nunca vuelvas a reproducir la activación a ciegas. Se puede proporcionar un entorno de ejecución ya calificado de otro compilador con `--runtime <directory>`. `--cli <executable>` selecciona la CLI del controlador de flota.

Para un lote completado de desarrollo local, usa el comando nativo local-sync (o `local-auto` cuando el alcance del stack local no haya cambiado):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

La preparación devuelve una revisión de la supervisión, Console y las selecciones exactas del stack local. Aplicar el digest puede reiniciar esas aplicaciones; revisa primero el alcance y las limitaciones de recuperación. Tras una interrupción, inspecciona el estado. Si el candidato ya sirve el estado revisado, usa `local-sync --review <sha256> --reconcile`; observa la aceptación completa sin reiniciar nada. Solicita la restauración con `local-sync --review <sha256> --rollback` cuando sea necesario. Una observación de aceptación expirada permanece sin confirmar y por sí misma no autoriza otro reinicio. Establece `OMNITRON_DEV_CACHE` o usa `--cache-dir` para conservar las compilaciones verificadas entre lotes. El estado, la reconciliación y la recuperación reutilizan la evidencia retenida y no inician una compilación. Los comandos locales auxiliares incluyen `local-stage` (prepara artefactos candidatos sin aplicarlos), `local-cleanup` (`--status` para inspeccionar las cachés de compilación, o `--installed --status` y `--installed --review <sha256>` para retirar entornos de ejecución instalados sin referencias en `$OMNITRON_HOME/runtime/releases/` mientras se protegen las 5 versiones más recientes, los árboles tocados recientemente y las referencias activas/de reversión/de Docker), `revalidate` (ejecuta `stack revalidate --checkout-restart` a través de una CLI sellada `--reader-commit`), `reattest` (confirma el lanzamiento de preservación de un proyecto local; tanto `reattest` como `local-auto` aceptan commits completos de consumidor SHA-1 o SHA-256 que coincidan con el formato de objetos del repositorio, mientras que `--reader-commit` y los commits del framework siguen siendo SHA-1 de 40 caracteres, y `local-auto` verifica cualquier traspaso `scopedReview` de `stack-reattest` aceptado por separado mediante `omnitron --json sdk status --project-dir <root> --stack <stack>` antes de la preparación y antes de la activación) y `local-sync --reserve-console` / `--discard-console` para gestionar reservas de contenedores de Console. Los commits locales limpios reutilizan un árbol `node_modules` congelado y verificado bajo `.runtime-build.lock`, mientras que las comprobaciones de espacio de compilación muestrean el espacio libre cada 2 segundos (incluida la detección automática del volumen de respaldo de imagen de disco en macOS; aumenta el mínimo de capacidad de 1/64, limitado entre 1 y 8 GiB, con `OMNITRON_DEV_CACHE_RESERVE_MIB`).

Para despliegues desatendidos en Linux y reemplazos directos en frío del sistema de host A→C, usa los comandos unificados de despliegue y el generador de lanzadores:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
pnpm exec xec publish-initial-runtime <commit> --previous <prev> --work <0700-dir> --reader-artifact <sha256> --linux-fs <tgz>
pnpm exec xec publish-initial-runtime <commit> --source <sealed-dir> --artifact <sha256> --reader-artifact <sha256> --linux-fs <tgz>
```

`xec update deploy` gestiona `kind: 'platform'` (transiciones directas A→C en Linux), `kind: 'owner'` (`ownerAdapter` proporcionado por el proyecto con mantenimiento de entrada del host) y políticas de stacks registrados (`stackAuto`). `xec host-client` escribe un lanzador `0700` que deja los privilegios de root mediante `runuser` para ejecutar la CLI de la cuenta de servicio inscrita. `xec publish-initial-runtime` califica/reanuda o importa una distribución de instalación inicial de Linux x64 `v24.10.0` verificada con `@xec-sh/linux-fs` fijado en `0.13.10` en `$OMNITRON_HOME/initial-node-catalog/<artifact>` para **Install Omnitron** de Console.

Para una transición solo de backend, los comandos separados que figuran a continuación preservan el propietario de ejecución. Xec ejecuta el propio Node y la CLI del candidato sellado para que las comprobaciones de admisión comprendan sus requisitos; `--cli` no puede sustituir a una CLI más antigua para estas operaciones locales de comprobación/aplicación:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Estos comandos conservan el propietario de ejecución. Omnitron informa de cualquier transición requerida de propietario, guardián o esquema, que debe seguir su propio plan revisado; nunca se integra silenciosamente en una actualización de backend. Actualizar el contenedor de Console también es una operación de servicio independiente cuando lo exige su configuración de despliegue.

El ensayo de CI ejecuta el lanzamiento a través de la CLI real de Xec frente a un registro loopback. Cubre publicación parcial, visibilidad retrasada, digests en conflicto y referencias Git exactas. Las pruebas de calificación cubren trabajos fallidos y omitidos, respuestas de despacho perdidas, compilaciones reanudadas y evidencia incompleta. Las pruebas de actualización verifican que la planificación no pueda activar un backend y que una activación incierta no se repita.

## Reportar un problema {#report-a-problem}

Incluye las versiones de los paquetes, la versión de Node.js, el sistema operativo, el comportamiento esperado, el comportamiento observado y una reproducción mínima en una [incidencia de código fuente](https://github.com/omnitron-dev/omni/issues/new).
Informa de problemas de documentación en el [repositorio del sitio web](https://github.com/omnitron-dev/website/issues/new).
Para informes de seguridad, sigue la [política de seguridad](./security.md).

Las contribuciones utilizan la licencia MIT del proyecto.
