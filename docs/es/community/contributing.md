---
sidebar_position: 1
id: "es/community/contributing"
slug: "/es/docs/community/contributing"
title: "Contribución"
description: "Configura el repositorio de código fuente o de documentación y verifica un cambio específico."
locale: "es"
canonicalId: "community/contributing"
canonicalSha256: "a826583711d6ed51"
---

# Contribución {#contributing}

Omnitron mantiene dos repositorios públicos:

| Repositorio | Contenido |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Entorno de ejecución, paquetes, supervisor, CLI y consola web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Este sitio de documentación |

Cada repositorio tiene su propio manifiesto de paquetes y archivo de bloqueo. Elige sus ubicaciones
de forma independiente. Las comprobaciones de origen de la documentación reciben la ruta a una
copia de trabajo de Omni obtenida por separado como argumento explícito; el sitio web no la descubre
a partir de un directorio superior. Sustituye las rutas absolutas de ejemplo siguientes por tus propias rutas.

## Trabajar en el entorno de ejecución {#work-on-the-runtime}

Utiliza los [requisitos del entorno de ejecución](../getting-started/installation.md#prerequisites) para los paquetes que compiles y la versión de pnpm declarada en el `package.json` del espacio de trabajo.
Se necesita Docker para las pruebas que utilizan servicios externos. [Comprueba el acceso a los paquetes](../getting-started/package-registry.md#access) antes de instalar. El proyecto enruta los paquetes de la plataforma y las dependencias de terceros a través del registro de Omnitron. Las instalaciones ordinarias no requieren ninguna cuenta.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Ejecuta las comprobaciones relevantes del paquete antes de realizar comprobaciones amplias del espacio de trabajo:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

El comando `pnpm -F @omnitron-dev/omnitron typecheck` de Omnitron comprueba la implementación en Node.js
y cada prueba de servidor. `typecheck:tests` ejecuta esta última comprobación por separado.
Los fixtures de servidor conservan la configuración estricta del backend, con la
resolución de módulos utilizada por Vitest. `pnpm -F @omnitron/console typecheck` comprueba
la implementación del navegador y todas las pruebas de Console frente a los mismos contratos de Prism y
del navegador. Estos comandos se ejecutan en el trabajo `typecheck` de CI del espacio de trabajo.
Una prueba que se ejecute correctamente también debe satisfacer sus tipos públicos actuales;
no ocultes campos de fixture obsoletos ni evidencias faltantes detrás de conversiones de tipo.

Pasa las rutas de prueba directamente a los scripts de pnpm, por ejemplo:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

El comando raíz `pnpm test` ejecuta la suite del espacio de trabajo. `pnpm test:ci` inicia un proyecto de
Compose dedicado, ejecuta esa suite y elimina sus recursos de prueba tanto en caso de éxito como de
fallo. CI ejecuta la suite completa además de puertas de seguridad y lanzamiento específicas;
una puerta específica superada no sustituye a la ejecución completa. Para pruebas locales repetidas,
utiliza `pnpm test:up` y `pnpm test:down` en su lugar. Las suites respaldadas por Redis
también utilizan infraestructura de pruebas real en CI. `USE_MOCK_REDIS=true` es un modo explícito
solo para pruebas unitarias; que Redis no esté disponible no lo selecciona de forma silenciosa. Lee
[Pruebas](../testing/index.md) para conocer las diferencias entre pruebas unitarias,
de integración y entre entornos de ejecución.

## Actualizar las dependencias de forma conjunta {#update-dependencies-together}

Actualiza los manifiestos y el archivo de bloqueo en una copia de trabajo aislada, luego compila y ejecuta pruebas
antes de modificar un despliegue en ejecución. Utiliza la versión del gestor de paquetes fijada en
`package.json`; una versión anterior de pnpm no puede leer todos los archivos de bloqueo generados por pnpm 12.
El espacio de trabajo mantiene las reglas de resolución, parches y permisos explícitos de scripts de ciclo de vida
en `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Revisa las migraciones de versiones principales y los rangos de dependencias pares. Una anulación de seguridad transitiva
entre versiones principales requiere comprobaciones de compatibilidad para la API consumidora real;
cambiar su resolución por sí solo no establece compatibilidad. Mantén las comprobaciones de cadena de suministro
del gestor de paquetes y revisa las excepciones específicas de cada versión. Ejecuta comprobaciones para las
rutas afectadas del entorno de ejecución, del navegador y de la CLI.

El espacio de trabajo utiliza la disposición hoisted de pnpm declarada en `pnpm-workspace.yaml`.
Habilita archivos `bundledDependencies` estándar para la cadena de herramientas de extracción de KB:
`ts-morph` y su árbol de dependencias se empaquetan desde el archivo de bloqueo probado. Esto mantiene
la implementación corregida de glob en el paquete publicado. Los consumidores eligen su
propia disposición de instalación y no necesitan las anulaciones del espacio de trabajo de Omnitron. Vuelve a instalar
con `pnpm install --frozen-lockfile` al cambiar la disposición del espacio de trabajo; una configuración local
del gestor de paquetes no debe anular la disposición rastreada.

El espacio de trabajo instala el compilador nativo de TypeScript 7 como `@typescript/native`
y la Compiler API compatible actual como `typescript` mediante el alias de npm
`@typescript/typescript6`. `tsc` utiliza el compilador nativo; ESLint y las herramientas
basadas en API utilizan el paquete de compatibilidad. Ambas son herramientas de desarrollo,
no requisitos de ejecución para las aplicaciones.

`pnpm check:packages` empaqueta cada espacio de trabajo público y verifica que todas las exportaciones,
tipos y puntos de entrada de comandos declarados existan en el archivo. CI lo ejecuta después de
compilar. Añade `--install-consumer /absolute/new/directory` para probar los archivos
en tres instalaciones independientes. El entorno de ejecución de la CLI y Lumen utilizan cada uno un
`npm install` ordinario. El SDK completo se instala desde un archivo de bloqueo nuevo con `npm ci`.
Cada instalación verifica los archivos y audita sus dependencias de producción.
La preparación del lanzamiento requiere esa auditoría y las comprobaciones públicas del entorno de ejecución, incluida
la extracción de TypeScript y una escritura/lectura del diario SQLite. Una auditoría no disponible o una
vulnerabilidad reportada hace fallar la preparación; una auditoría limpia del espacio de trabajo no puede sustituir
a esta comprobación de consumidor.

Cuando una biblioteca incrusta una dependencia de desarrollo, enumera su nombre exacto en
`package.json#tsup.noExternal` y utiliza esa lista en la compilación de tsup. La comprobación de código fuente
acepta esa entrada de compilación; la comprobación de archivo rechaza una importación de JavaScript o
declaración de tipo que seguiría requiriendo el paquete en la máquina de un consumidor.

Netron React proporciona declaraciones tanto ESM como CommonJS. El paquete de pruebas
utiliza el soporte nativo `require(esm)` de Node.js 22.12+ para sus condiciones de entrada
CommonJS. Valida las aplicaciones consumidoras frente a los mismos artefactos de paquete y asegúrate de que Titan
se resuelva a una única instancia por aplicación. Conserva el archivo de bloqueo anterior,
los artefactos y la instantánea de estado para poder revertir. Un experimento inmutable que fije
un entorno de ejecución anterior necesita un registro separado para un entorno actualizado;
sustituir sus hashes registrados modifica el experimento en lugar de reproducirlo.

El espacio de trabajo de Omnitron fija Xec en su manifiesto raíz. Los manifiestos de paquetes y el archivo de bloqueo confirmado identifican cada dependencia y su integridad. La configuración del espacio de trabajo declara anulaciones y parches. Comprueba la versión etiquetada al reproducir compilaciones anteriores, incluidos los archivos registrados bajo `vendor/`. Ejecuta las comprobaciones de dependencias y de consumidores de paquetes
al actualizar estas entradas; no añadas un segundo transporte SSH a Omnitron.

Desde Omnitron 0.4.13, la recuperación de copias de seguridad requiere el contrato de propiedad de ejecución de
Xec Core 0.13.2. La preparación del lanzamiento comprueba tanto la dependencia declarada de la aplicación
como el paquete instalado antes de cambiar versiones o iniciar una compilación. Las compilaciones locales aisladas
repiten esa comprobación tras una instalación congelada. Al actualizar ese contrato, publica el paquete Xec
necesario y actualiza el archivo de bloqueo antes de la preparación; un contrato ausente falla explícitamente.
Los archivos sellados existentes aún pueden inspeccionarse o publicarse sin volver a compilarlos. El controlador del repositorio
sigue siendo la CLI publicada y fijada; un binario de Xec compilado localmente no sustituye a un contrato de ejecución
publicado requerido.

Un consumidor que desarrolle contra el código fuente de Omnitron puede utilizar dependencias `link:`
relativas hacia una única copia de trabajo. Mantén sus manifiestos y las anulaciones del espacio de trabajo
en consonancia. El compilador de lanzamientos reproduce esa disposición con clones de Git limpios y
comprueba que cada enlace de framework se resuelva dentro del clon seleccionado. Los archivos de bloqueo de pnpm 12
contienen documentos YAML separados para paquetes de herramientas y de aplicación;
las herramientas de lanzamiento leen el grafo de importadores de la aplicación a través de esos documentos.

## Trabajar en la documentación {#work-on-the-documentation}

Clona el sitio web en el directorio que elijas. No se requiere una copia de trabajo de Omni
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

La compilación de producción rechaza enlaces de página y anclas rotas. Prueba la búsqueda
contra una compilación de producción con `pnpm serve`; el índice de búsqueda local se
genera durante la compilación.

Las comprobaciones de inventario de origen necesitan además la revisión de origen de Omni registrada en
`src/data/api-index.json`. Para un cambio únicamente de prosa, los siguientes comandos crean
una copia de trabajo de origen separada en esa revisión. Ejecútalos desde la raíz del sitio web y
elige un destino sin usar para `OMNI_SOURCE_DIR`; no es necesario que comparta un directorio superior
con el sitio web:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Estas comprobaciones de inventario no requieren instalar ni compilar el entorno de ejecución de Omni.
Para una copia de trabajo de origen existente, establece `OMNI_SOURCE_DIR` con su ruta absoluta y
verifica su commit con `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` antes de ejecutar
`pnpm check:source "$OMNI_SOURCE_DIR"` desde la raíz del sitio web.

Estas comprobaciones comparan inventarios, comandos de la CLI, subrutas de paquetes, valores predeterminados,
nombres de servicios y cobertura del catálogo con el código fuente. También verifican el índice de API generado
frente al commit exacto de esa copia de trabajo. No garantizan que todos los ejemplos de la documentación
se ejecuten; ejecuta los ejemplos que modifiques.

Al documentar API públicas más recientes, establece `OMNI_SOURCE_DIR` en la copia de trabajo limpia y
confirmada de la plataforma que contenga esos cambios. Desde la raíz del sitio web, ejecuta
`pnpm docs:api "$OMNI_SOURCE_DIR"` y revisa el índice generado junto con los cambios de la guía.
Haz push de ese commit exacto de Omni antes de hacer push del sitio web: CI lo extrae
antes de verificar la documentación,
y los enlaces de declaración apuntan a él. Una revisión de origen no publicada falla en el
checkout con `upload-pack: not our ref`; haz push del código fuente revisado y vuelve a ejecutar
la comprobación sin cambiar la fijación. El renderizador del sitio y los ejemplos en vivo siguen
utilizando las versiones publicadas de Lumen y Prism en el archivo de bloqueo del sitio web.

## Redactar una página útil {#write-a-useful-page}

Indica primero el resultado esperado y los requisitos previos. Utiliza nombres de archivo completos para
los ejemplos ejecutables y etiqueta los fragmentos como fragmentos. Explica los valores predeterminados
de configuración, errores, comportamiento del ciclo de vida y el siguiente paso operativo cuando
afecten al lector.

- Utiliza estilo de oración, lenguajes de código explícitos y enlaces relativos.
- Mantén las referencias a terceros pertinentes a dependencias o integraciones reales.
- Utiliza nombres de ejemplo neutros y dominios de ejemplo reservados.
- Enlaza a rutas de código fuente públicas que una copia de trabajo nueva pueda resolver.
- Marca las propuestas como **Design RFC** y distínguelas de las API ya publicadas.
- Añade la página a `src/data/sidebars.json` para que los lectores puedan descubrirla.

## Modificar el código {#change-the-code}

Sigue las convenciones existentes del paquete y las instrucciones del repositorio. Durante una
refactorización, elimina las implementaciones sustituidas, los alias y sus llamadores en el
mismo cambio. Actualiza las exportaciones públicas, las pruebas y la documentación de forma conjunta, y
documenta la migración cuando cambie el contrato público. Para una corrección de errores, añade una
prueba de regresión que ejercite el comportamiento fallido.

Mantén explícitas las importaciones solo de tipo y utiliza extensiones `.js` para las importaciones ESM
relativas. Utiliza la configuración de lint y formato del repositorio.

## Enviar un cambio {#submit-a-change}

Abre una pull request específica en el repositorio que modificaste. Describe el
problema, el comportamiento resultante y las comprobaciones que realmente ejecutaste. Enlaza una
PR de documentación relacionada cuando el código y el manual deban cambiar juntos.

Utiliza un título de commit convencional descriptivo, como
`fix(titan-cache): invalidate tagged entries` o
`docs(netron): explain HTTP startup`.

## Proceso de lanzamiento {#release-process}

El repositorio utiliza Xec como su motor de scripting. Ejecuta las recetas incluidas en el repositorio mediante la CLI fijada que instala `pnpm install --frozen-lockfile`; `pnpm release` es el mismo punto de entrada que `pnpm exec xec release`. No se requiere ningún publicador temporal ni configuración personal del shell.

Las implementaciones se encuentran en `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` y `update`. Registran sus opciones, argumentos y subcomandos de actualización directamente en Xec; no existe un segundo analizador de argumentos ni un script de lanzamiento alternativo. Usa `pnpm exec xec release --help`, `pnpm exec xec update --help` o `--help` en un subcomando específico. Las opciones desconocidas, los argumentos adicionales y las operaciones de lanzamiento en conflicto fallan antes de iniciar la acción.

Desde una rama `main` limpia, elige una `VERSION` estable sin usar y registra los cambios bajo `## [Unreleased]` en `CHANGELOG.md`. Inspecciona el inventario de paquetes y el plan.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

La ejecución en seco verifica la disponibilidad remota de la etiqueta y los paquetes sin reservar la versión. Para un lanzamiento completo, el publicador designado ejecuta el siguiente comando en el host del operador. **Esto envía el código fuente y una etiqueta, publica los paquetes y crea el lanzamiento en GitHub.** No modifica los servicios en ejecución.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` solicita la preparación en Linux en GitHub y espera a los trabajos de CI requeridos del código fuente para el commit exacto. Xec verifica el lote sellado y la etiqueta antes de que el publicador local pueda subir los artefactos. El recibo final `complete: true` se emite tras comprobar los archivos, la versión, la revisión de Git y las notas de lanzamiento. `--published` compara los metadatos del registro público con la etiqueta y el inventario de GitHub de forma independiente a los archivos locales.

### Preparar localmente {#prepare-a-release-locally}

Para una preparación local separada y una publicación posterior, comienza con el commit exacto del código fuente.

```sh
pnpm exec xec release <version> --prepare
```

Este comando confirma versiones públicas sincronizadas, compila y comprueba los archivos de paquetes en una exportación aislada del código fuente y crea una etiqueta local anotada después de la aceptación del consumidor. La publicación utiliza esos archivos aceptados. La comparación independiente de compilaciones, la CI y la transición/reversión nativa pertenecen a la calificación del entorno de ejecución separada que se describe más abajo; la publicación en npm no requiere esa calificación ni activa una instalación.

El productor compila y congela su entorno de ejecución una sola vez. Xec empaqueta cada paquete público una vez, añade su procedencia exacta del código fuente, lo valida y conserva el lote inmutable resultante antes de la aceptación del consumidor. Las comprobaciones del consumidor leen esos mismos bytes de archivo; nunca empaquetan un reemplazo. Este contrato requiere que Xec Ops esté publicado. Para Omnitron 0.4.42, el espacio de trabajo y la CLI fijan paquetes compatibles de Xec en `^0.13.10`. Conserva el lockfile registrado en el repositorio.

Si la aceptación falla, repite `--prepare` desde el mismo commit limpio y con las mismas entradas. Xec verifica `producer.json` y cada archivo, y luego ejecuta la aceptación en una instantánea nueva solo con el código fuente. Instala las herramientas de verificación, pero no vuelve a compilar el productor. El archivo final `release.json` se escribe únicamente después de que la aceptación y la limpieza finalicen con éxito. Una entrada modificada o un archivo dañado provoca un rechazo explícito, no un fallo de caché que inicie silenciosamente otra compilación.

La calificación del entorno de ejecución verifica la primera compilación aceptada y realiza una compilación adicional a partir de una copia limpia y una instalación congelada. Por lo tanto, la preparación y la calificación del entorno de ejecución utilizan dos compilaciones limpias independientes en total. Ambas emplean el mismo commit, versión de Node, plataforma, arquitectura, versión fijada de pnpm y política de compilación, con las lecturas de caché de compilación deshabilitadas. El entorno se reemplaza explícitamente en lugar de superponerse: se seleccionan los ajustes necesarios del sistema, herramientas y caché, así como las entradas públicas de Vite; se excluyen la autoridad del demonio y las credenciales ambientales de Turbo. Los recibos vinculan los resúmenes de entorno y configuración, el lockfile congelado y el cierre de controladores instalados de Xec sin registrar valores de credenciales. `NODE_OPTIONS` puede establecer límites de recursos y diagnóstico, pero no puede inyectar cargadores externos en el productor. Ambos productores ejecutan las compilaciones pendientes de dependencias bajo la política de pnpm registrada en el repositorio sin restaurar cachés de efectos secundarios nativos. El entorno de ejecución sellado, Console y los archivos de paquetes normalizados deben coincidir. La evidencia de preparación ausente, modificada o incompatible detiene la calificación. Los trabajos de CI y nativos siguen realizando sus propias compilaciones específicas del destino. La puerta independiente `pnpm check:reproducibility` ejecuta dos compilaciones nuevas cuando no se proporciona ninguna preparación.

Dentro de cada compilación del espacio de trabajo, `pnpm build` solicita `build` y `build:titan` en un único grafo de Turbo, de modo que los requisitos previos compartidos se ejecutan una sola vez mientras se mantiene el orden declarado. El trabajo completo de pruebas del espacio de trabajo completa esa compilación antes de ejecutar `pnpm test:ci --only` con `TURBO_FORCE=true`: cada prueba normal de paquete se ejecuta sin restaurar resultados en caché y sus requisitos previos de compilación ya están presentes. El comando habitual para desarrolladores `pnpm test:ci` sigue compilando los requisitos previos. Estos cambios eliminan el trabajo duplicado; el tiempo transcurrido del lanzamiento depende de las ejecuciones locales y remotas completadas.

El trabajo de reproducibilidad en CI instala este mismo espacio de trabajo congelado antes de ejecutar `pnpm check:reproducibility`, que invoca el motor Xec fijado. Un runner nuevo no depende de una instalación global de Xec ni de la salida de compilación de otro trabajo.

Ejecuta la calificación del entorno de ejecución para la transición de una instalación gestionada:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` envía únicamente la rama exacta del código fuente para CI; omítelo cuando la publicación en Git se gestione por separado. La comparación independiente de compilaciones, la CI y la transición/reversión nativa se ejecutan de forma concurrente. `.xec/release-policy.mjs` selecciona el ejecutor de CI y las versiones exactas de Node. Este repositorio utiliza GitHub Actions; el despliegue de aplicaciones no requiere GitHub.

La calificación vincula cada resultado con el commit candidato, el backend anterior, la política y la versión de Node de compilación. Requiere todos los trabajos de CI configurados y la transición y reversión nativas en cada versión de Node configurada. Estas comprobaciones habilitan las actualizaciones del entorno de ejecución; la aceptación en npm por sí sola no las satisface. Una respuesta perdida del envío de flujo de trabajo se concilia mediante su intención guardada; repetir el comando no envía un duplicado. Una ejecución nativa fallida permanece fallida. Inspecciónala antes de reintentar explícitamente la ejecución en GitHub; Xec observa su nuevo intento cuando se reanuda la calificación.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

La evidencia de preparación se conserva en `.release-artifacts/qualification/<commit>/preparation/`: el archivo `BUILD.json` del entorno de ejecución registra la producción, mientras que `PREPARATION.json`, `sdk/` y `sdk-inventory.json` se finalizan únicamente después de que Xec haya sellado el lote aceptado. `BUILD.json` por sí solo no constituye aceptación del consumidor ni autoridad de publicación. El directorio de calificación conserva `qualification.json` con la evidencia de cada etapa, además de `QUALIFICATION.json`, el entorno de ejecución y los archivos del SDK de la compilación independiente aceptada. Al reanudar, las etapas completadas se vuelven a verificar y se reutilizan. Un directorio de compilación parcial no es un recibo completado. Repetir `--qualify` reanuda esta calificación del entorno de ejecución; no publica los paquetes.

`pnpm exec xec release <version> --status` comprueba los archivos aceptados de npm y los recibos de publicación sin realizar compilaciones, envíos de flujos de trabajo ni cambios en los recibos. Informa sobre la preparación para publicar, no sobre la preparación para activar el entorno de ejecución.

La CI nativa conserva los entornos de ejecución reales de Linux probados. Xec los descarga, verifica su origen, ejecución, intento, suma de verificación del archivo y resumen del entorno de ejecución, y los extrae con el validador de archivos de Omnitron. Para usar un volumen de compilación externo, coloca la copia del repositorio para el lanzamiento, el directorio temporal y las cachés del gestor de paquetes en ese volumen. En Unix, Xec requiere que `.release-artifacts` y su directorio de versión sean directorios reales pertenecientes al operador del lanzamiento con permisos `0700`. Finaliza desde esa copia con `origin` apuntando al repositorio del proyecto.

La preparación de paquetes ejercita la CLI y Netron React juntos, el SDK público completo y Lumen por separado. Las comprobaciones de SSR, MCP y navegador de Lumen utilizan el paquete instalado y sus dependencias opcionales. Inspecciona `release.json`, los resúmenes SHA-512 y `NOTES.md` en `.release-artifacts/<version>/<commit>/`.

Publica el lote sellado:

```sh
pnpm exec xec release <version> --finish --managed-registry
```

La publicación verifica el inventario de archivos aceptado, los recibos canónicos del productor y de aceptación, el commit del código fuente, la receta, la política y el lockfile de dependencias. La falta de aceptación, una limpieza incompleta o evidencia modificada impiden la publicación. No repite compilaciones, comprobaciones del consumidor ni el cálculo de hashes del árbol del entorno de ejecución; el proceso de publicación puede usar una versión de Node o un entorno distinto al del productor registrado.

Solo el publicador gestionado puede subir los archivos sellados. El flujo de trabajo de GitHub descarga las dependencias de forma anónima y no puede publicar. El operador local necesita que el envío del código fuente a CI para la revisión exacta en `main` haya tenido éxito, incluso para un lote preparado por separado.

### Acceso al registro y recuperación {#browser-approval-for-a-package-batch}

Conserva el commit de la versión original, la etiqueta anotada y el directorio
`.release-artifacts/`. Usa `pnpm exec xec release "$VERSION" --status` para
determinar qué queda pendiente.

| Observación | Siguiente paso |
| --- | --- |
| `waiting-for-preparation` | Repite el comando original `--ship --managed-registry` sobre el mismo commit para localizar la solicitud registrada en GitHub. |
| `awaiting-acceptance` | Repite `--prepare` para una preparación local. Xec reutiliza los archivos sellados. |
| `prepared` | Usa `--finish --managed-registry`. Xec verifica todo el lote antes de hacer push de la etiqueta. |
| `partial-publication` | Revisa los recibos de subida originales. Tras resolver cualquier incertidumbre, usa `--resume --managed-registry` con la etiqueta remota exacta. |
| `registry-receipts-complete` | Verifica `--published`. Recupera la publicación en GitHub por separado si falta. |

Una subida incierta podría haber tenido éxito ya. Confirma la versión almacenada
con el operador del registro antes de continuar. Mantén intacto el diario de operaciones.
Realizar una segunda subida como prueba no es seguro.

Para recuperar una publicación de GitHub faltante, establece `CHECKOUT` en la raíz de
un checkout limpio de la etiqueta original con sus archivos, notas y recibos originales.
El controlador actual verifica la etiqueta y los archivos descargados y puede crear
la publicación en GitHub. No puede subir paquetes ni modificar una publicación existente.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Corregir un borrador no enviado {#correct-an-unsubmitted-draft}

Si la cualificación detecta un defecto después de la preparación local, conserva el commit
preparado en un checkout limpio del mismo repositorio junto con sus archivos originales.
Haz commit de la corrección en `main` y luego ejecuta
`pnpm exec xec release <version> --supersede <old-checkout>` desde `main`.
Xec verifica los antiguos artefactos sellados, rechaza cualquier diario de publicación o etiqueta
remota, y conserva el objeto anotado bajo `refs/release-attempts/` antes de
eliminar la antigua etiqueta local mediante compare-and-swap. Nunca modifica una versión de npm
ni una referencia remota. Después, repite la preparación sobre el nuevo commit. Una publicación que
ya fue enviada debe reanudar sus bytes exactos o usar una nueva versión.

### Actualizaciones gestionadas del controlador {#managed-controller-updates}

Xec coordina la actualización a través de la API de ciclo de vida existente de Omnitron. El daemon
se encarga de las comprobaciones de rol, las fijaciones inmutables de tiempo de ejecución, los bloqueos de operación, el progreso y la reversión.
Xec no detiene servicios por SSH ni implementa otro propietario de procesos.

Desde el checkout cualificado, prepara los nodos remotos registrados seleccionados:

```sh
pnpm exec xec update plan <candidate-commit> --node test-controller --node production-controller
```

La receta importa los tiempos de ejecución nativos conservados, prepara las variantes coincidentes y
devuelve el plan duradero de Omnitron. No los activa. Revisa ese plan y
su impacto antes de aplicarlo:

```sh
pnpm exec xec update apply <plan-id>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Una operación bloqueada o incierta conserva su recibo y devuelve un código de salida distinto
de cero con el motivo del controlador. La incompatibilidad de migraciones requiere una transición
de base de datos independiente; la receta no omite ese rechazo.

Usa `--request-id <uuid>` para reutilizar una solicitud de planificación conocida. Tras perder una
respuesta de activación, inspecciona o concilia ese ID; nunca repitas la activación
a ciegas. Se puede proporcionar un tiempo de ejecución ya cualificado desde otro compilador con
`--runtime <directory>`. `--cli <executable>` selecciona la CLI del controlador de flota.

Para un lote de desarrollo local completado, usa el comando nativo local-sync:

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
```

La preparación devuelve una revisión de la supervisión, Console y las selecciones
exactas de stacks locales. Aplicar el digest puede reiniciar esas aplicaciones; revisa primero el alcance
y las limitaciones de recuperación. Tras una interrupción, inspecciona el estado. Si el
candidato ya sirve el estado revisado, usa
`local-sync --review <sha256> --reconcile`; observa la aceptación completa sin
reiniciar nada. Solicita la restauración con
`local-sync --review <sha256> --rollback` cuando sea necesario. Una observación de aceptación
caducada permanece sin confirmar y no autoriza por sí sola otro reinicio. Define
`OMNITRON_DEV_CACHE` o usa `--cache-dir` para conservar compilaciones verificadas entre lotes.
El estado, la conciliación y la recuperación reutilizan la evidencia conservada y no inician una compilación.

Para una transición solo de backend, los comandos independientes siguientes conservan el propietario
de ejecución. Xec ejecuta el propio Node y la CLI del candidato sellado para que las comprobaciones de admisión
entiendan sus requisitos; `--cli` no puede sustituir una CLI más antigua en estas
operaciones locales de comprobación y aplicación:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Estos comandos conservan el propietario de ejecución. Omnitron informa cuando se requiere una transición
de propietario, guardián o esquema, la cual debe seguir su propio plan revisado;
nunca se integra silenciosamente en una actualización del backend. Actualizar el contenedor de Console es
también una operación de servicio independiente cuando lo requiere su configuración de despliegue.

El ensayo de CI ejecuta la publicación mediante la CLI real de Xec frente a un
registro en loopback. Cubre publicación parcial, visibilidad diferida, digests en
conflicto y referencias Git exactas. Las pruebas de cualificación cubren trabajos fallidos y omitidos,
respuestas de despacho perdidas, compilaciones reanudadas y evidencia incompleta. Las pruebas de actualización
verifican que la planificación no pueda activar un backend y que una activación incierta no
se repita.

## Informar de un problema {#report-a-problem}

Incluye las versiones de los paquetes, la versión de Node.js, el sistema operativo, el comportamiento
esperado, el comportamiento observado y una reproducción mínima en una
[incidencia en el repositorio fuente](https://github.com/omnitron-dev/omni/issues/new).
Informa de problemas en la documentación en el
[repositorio del sitio web](https://github.com/omnitron-dev/website/issues/new).
Para informes de seguridad, sigue la [política de seguridad](./security.md).

Las contribuciones utilizan la licencia MIT del proyecto.
