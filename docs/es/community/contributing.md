---
sidebar_position: 1
id: "es/community/contributing"
slug: "/es/docs/community/contributing"
title: "Contribuir"
description: "Configura el repositorio de código fuente o de documentación y verifica un cambio concreto."
locale: "es"
canonicalId: "community/contributing"
canonicalSha256: "9704c3f4b9207475"
---

# Contribuir {#contributing}

Omnitron mantiene dos repositorios públicos:

| Repositorio | Contenido |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Entorno de ejecución, paquetes, supervisor, CLI y consola web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Este sitio de documentación |

Cada repositorio tiene su propio manifiesto de paquetes y archivo de bloqueo. Elige sus ubicaciones de forma independiente. Las comprobaciones de fuentes de la documentación toman como argumento explícito la ruta a una copia local de Omni obtenida por separado; el sitio web no la detecta desde un directorio padre. Reemplaza las rutas absolutas de ejemplo que aparecen a continuación por tus propias rutas.

## Trabajar en el entorno de ejecución {#work-on-the-runtime}

Usa los [requisitos del entorno de ejecución](../getting-started/installation.md#prerequisites) para los paquetes que compiles y la versión de pnpm declarada en el `package.json` del espacio de trabajo. Docker es necesario para las pruebas que utilizan servicios externos. [Verifica el acceso a los paquetes](../getting-started/package-registry.md#access) antes de instalar. El proyecto enruta los paquetes de la plataforma y las dependencias de terceros a través del registro de Omnitron. Las instalaciones ordinarias no requieren una cuenta.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Ejecuta las comprobaciones relevantes del paquete antes que las comprobaciones generales del espacio de trabajo:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

El comando `pnpm -F @omnitron-dev/omnitron typecheck` de Omnitron verifica la implementación en Node.js y todas las pruebas del servidor. `typecheck:tests` ejecuta únicamente esta última comprobación. Los fixtures del servidor conservan la configuración estricta del backend, con la resolución de módulos utilizada por Vitest. `pnpm -F @omnitron/console typecheck` verifica la implementación en el navegador y todas las pruebas de Console frente a los mismos contratos de Prism y del navegador. Estos comandos se ejecutan en el trabajo de verificación de tipos de CI del espacio de trabajo. Una prueba que se ejecuta correctamente también debe cumplir con sus tipos públicos actuales; no ocultes campos de fixture obsoletos ni evidencias faltantes detrás de conversiones de tipo.

Pasa las rutas de prueba directamente a los scripts de pnpm, por ejemplo:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

El comando raíz `pnpm test` ejecuta la suite del espacio de trabajo. `pnpm test:ci` inicia un proyecto de Compose dedicado, ejecuta esa suite y elimina sus recursos de prueba tanto en caso de éxito como de fallo. CI ejecuta la suite completa además de las puertas de seguridad y publicación enfocadas; una puerta enfocada aprobada no sustituye la ejecución completa. Para pruebas locales repetidas, usa en su lugar `pnpm test:up` y `pnpm test:down`. Las suites respaldadas por Redis también utilizan infraestructura de pruebas real en CI. `USE_MOCK_REDIS=true` es un modo explícito solo para pruebas unitarias; la falta de disponibilidad de Redis no lo selecciona de forma silenciosa. Consulta [Pruebas](../testing/index.md) para conocer las distinciones entre pruebas unitarias, de integración y entre entornos de ejecución.

## Actualizar las dependencias en conjunto {#update-dependencies-together}

Actualiza los manifiestos y el archivo de bloqueo en una copia local aislada; luego compila y prueba antes de modificar un despliegue en ejecución. Usa la versión del gestor de paquetes fijada en `package.json`; una versión anterior de pnpm no puede leer todos los archivos de bloqueo generados por pnpm 12. El espacio de trabajo mantiene las reglas de resolución, los parches y los permisos explícitos de scripts de ciclo de vida en `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Revisa las migraciones de versión mayor y los rangos de dependencias pares. Una anulación de seguridad transitiva entre versiones mayores requiere comprobaciones de compatibilidad para la API consumidora real; cambiar únicamente su resolución no demuestra compatibilidad. Mantén las comprobaciones de cadena de suministro del gestor de paquetes y revisa las excepciones específicas de cada versión. Ejecuta comprobaciones para las rutas afectadas del entorno de ejecución, del navegador y de la CLI.

El espacio de trabajo utiliza la disposición elevada de pnpm declarada en `pnpm-workspace.yaml` (fijando pnpm `12.31.0` en `package.json`, con `workspaces` y `overrides` en la raíz para compatibilidad opcional con Bun). Habilita archivos `bundledDependencies` estándar para la cadena de herramientas de extracción de la base de conocimiento: `ts-morph` y su árbol de dependencias se empaquetan a partir del archivo de bloqueo probado. Esto conserva la implementación corregida de glob en el paquete publicado. Los consumidores eligen su propia disposición de instalación y no necesitan las anulaciones del espacio de trabajo de Omnitron. Reinstala con `pnpm install --frozen-lockfile` al cambiar la disposición del espacio de trabajo; una configuración local del gestor de paquetes no debe anular la disposición rastreada.

El espacio de trabajo instala el compilador nativo de TypeScript 7 como `@typescript/native` y la API del compilador compatible actual como `typescript` mediante el alias npm `@typescript/typescript6`. `tsc` utiliza el compilador nativo; ESLint y las herramientas basadas en API utilizan el paquete de compatibilidad. Ambos son herramientas de desarrollo, no requisitos en tiempo de ejecución para las aplicaciones.

`pnpm check:packages` empaqueta cada espacio de trabajo público y verifica que todas las exportaciones declaradas, tipos, mapas de código fuente autocontenidos y puntos de entrada de comandos existan en el archivo (`pnpm exec xec check-packages --archives <inventory.json>` valida un inventario de publicación ya empaquetado sin volver a empaquetar). CI lo ejecuta después de compilar. Añade `--install-consumer /absolute/new/directory` para probar los archivos en tres instalaciones independientes. El entorno de ejecución de la CLI y Lumen utilizan cada uno `npm install` ordinario. El SDK completo se instala desde un archivo de bloqueo nuevo con `npm ci`. Cada instalación verifica los archivos y audita sus dependencias de producción. La preparación de una publicación requiere esa auditoría y las comprobaciones públicas del entorno de ejecución, incluidas la extracción de TypeScript y una escritura/lectura del diario SQLite. Una auditoría no disponible o una vulnerabilidad reportada hacen que falle la preparación; una auditoría limpia del espacio de trabajo no puede sustituir esta comprobación de consumidor.

Cuando una biblioteca incrusta una dependencia de desarrollo, enumera su nombre exacto en `package.json#tsup.noExternal` y utiliza esa lista en la compilación con tsup. La comprobación de código fuente acepta esa entrada de compilación; la comprobación de archivos rechaza cualquier importación JavaScript o declaración de tipos que aún requiera el paquete en la máquina del consumidor.

Netron React proporciona tanto declaraciones ESM como CommonJS. El paquete de pruebas utiliza el soporte nativo `require(esm)` de Node.js 22.12+ para sus condiciones de entrada CommonJS. Valida las aplicaciones consumidoras con los mismos artefactos de paquete y asegúrate de que Titan se resuelva en una única instancia por aplicación. Conserva el archivo de bloqueo, los artefactos y la instantánea de estado anteriores para poder revertir cambios. Un experimento inmutable que fija una versión anterior del entorno de ejecución necesita un registro separado para un entorno actualizado; reemplazar sus hashes registrados altera el experimento en lugar de reproducirlo.

El espacio de trabajo de Omnitron fija Xec en su manifiesto raíz. Los manifiestos de paquetes y el archivo de bloqueo confirmado identifican cada dependencia y su integridad. La configuración del espacio de trabajo declara anulaciones y parches. Consulta la etiqueta de publicación al reproducir compilaciones anteriores, incluidos los archivos registrados en `vendor/`. Ejecuta las comprobaciones de dependencias y de paquetes de consumidor al actualizar estas entradas; no añadas un segundo transporte SSH a Omnitron.

Desde Omnitron 0.4.13, la recuperación de copias de seguridad requiere el contrato de propiedad de ejecución de Xec Core 0.13.2. La preparación de la publicación verifica tanto la dependencia declarada de la aplicación como el paquete instalado antes de cambiar versiones o iniciar una compilación. Las compilaciones locales aisladas repiten esa comprobación después de una instalación congelada. Al actualizar ese contrato, publica el paquete de Xec requerido y actualiza el archivo de bloqueo antes de la preparación; un contrato faltante falla de forma explícita. Los archivos sellados existentes aún pueden inspeccionarse o publicarse sin reconstruirlos. El controlador del repositorio sigue siendo la CLI publicada y fijada; un binario de Xec compilado localmente no sustituye un contrato de tiempo de ejecución publicado y obligatorio.

Un consumidor que desarrolla contra el código fuente de Omnitron puede usar dependencias relativas `link:` hacia una única copia local. Mantén sus manifiestos y las anulaciones del espacio de trabajo en concordancia. El compilador de publicaciones reproduce esa disposición con clones limpios de Git y verifica que cada enlace del framework se resuelva dentro del clon seleccionado. Los archivos de bloqueo de pnpm 12 contienen documentos YAML separados para paquetes de herramientas y de aplicación; las herramientas de publicación leen el grafo de importadores de la aplicación a través de esos documentos.

## Trabajar en la documentación {#work-on-the-documentation}

Clona el sitio web en el directorio que elijas. No se requiere una copia local de Omni para instalar, previsualizar o compilar el sitio con su renderizador publicado:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

El servidor de desarrollo muestra su URL local. Ejecuta las siguientes comprobaciones desde la raíz del repositorio del sitio web antes de enviar un cambio:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

La compilación de producción rechaza enlaces de página y anclas rotos. Prueba la búsqueda contra una compilación de producción con `pnpm serve`; el índice de búsqueda local se genera durante la compilación.

Las comprobaciones de inventario de código fuente requieren además la revisión del código fuente de Omni registrada en `src/data/api-index.json`. Para un cambio que solo afecte a la prosa, los siguientes comandos crean una copia local independiente del código fuente en esa revisión. Ejecútalos desde la raíz del sitio web y elige un destino sin usar para `OMNI_SOURCE_DIR`; no es necesario que comparta directorio padre con el sitio web:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Estas comprobaciones de inventario no requieren instalar ni compilar el entorno de ejecución de Omni. Para una copia local de código fuente existente, establece `OMNI_SOURCE_DIR` en su ruta absoluta y verifica su commit con `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` antes de ejecutar `pnpm check:source "$OMNI_SOURCE_DIR"` desde la raíz del sitio web.

Estas comprobaciones comparan inventarios, comandos de la CLI, subrutas de paquetes, valores predeterminados, nombres de servicios y cobertura del catálogo con el código fuente. También verifican el índice de API generado frente al commit exacto de esa copia local. No demuestran que todos los ejemplos de la documentación funcionen; ejecuta los ejemplos que modifiques.

Cuando documentes API públicas más recientes, establece `OMNI_SOURCE_DIR` en la copia local limpia y confirmada de la plataforma que contiene esos cambios. Desde la raíz del sitio web, ejecuta `pnpm docs:api "$OMNI_SOURCE_DIR"` y revisa el índice generado junto con los cambios de la guía. Haz push de ese commit exacto de Omni antes de hacer push del sitio web: CI lo descarga antes de verificar la documentación, y los enlaces de declaraciones apuntan a él. Una revisión de código fuente no publicada falla al descargarse con `upload-pack: not our ref`; haz push del código fuente revisado y vuelve a ejecutar la comprobación sin cambiar la fijación. El renderizador del sitio y los ejemplos en vivo siguen utilizando las versiones publicadas de Lumen y Prism definidas en el archivo de bloqueo del sitio web.

## Redactar una página útil {#write-a-useful-page}

Indica primero el resultado y los requisitos previos. Utiliza nombres de archivo completos para los ejemplos ejecutables y etiqueta los fragmentos como fragmentos. Explica los valores predeterminados de configuración, los errores, el comportamiento del ciclo de vida y el siguiente paso operativo cuando afecten al lector.

- Usa estilo de oración (mayúscula solo al inicio), lenguajes de código explícitos y enlaces relativos.
- Mantén las referencias de terceros relevantes para dependencias o integraciones reales.
- Usa nombres de ejemplo neutrales y dominios de ejemplo reservados.
- Enlaza a rutas de código fuente públicas que una copia local nueva pueda resolver.
- Marca las propuestas como **Design RFC** y distínguelas de las API publicadas.
- Añade la página a `src/data/sidebars.json` para que los lectores puedan descubrirla.

## Modificar el código {#change-the-code}

Sigue las convenciones existentes del paquete y las instrucciones del repositorio. Durante la refactorización, elimina las implementaciones obsoletas, los alias y sus invocadores en el mismo cambio. Actualiza juntas las exportaciones públicas, las pruebas y la documentación, y documenta la migración cuando cambie el contrato público. Para corregir un error, añade una prueba de regresión que ejercite el comportamiento fallido.

Mantén explícitas las importaciones de solo tipos y usa extensiones `.js` para las importaciones ESM relativas. Utiliza la configuración de lint y formateo del repositorio.

## Enviar un cambio {#submit-a-change}

Abre un pull request específico en el repositorio que hayas modificado. Describe el problema, el comportamiento resultante y las comprobaciones que realmente ejecutaste. Vincula un PR de documentación relacionado cuando el código y el manual deban cambiar juntos.

Usa un título de commit convencional descriptivo, como `fix(titan-cache): invalidate tagged entries` o `docs(netron): explain HTTP startup`.

## Proceso de publicación {#release-process}

El repositorio utiliza Xec como motor de scripting. Ejecuta las recetas incluidas en el repositorio mediante
la CLI fijada que instala `pnpm install --frozen-lockfile`; `pnpm release` es el
mismo punto de entrada que `pnpm exec xec release`. No se requiere ningún publicador temporal ni
configuración personal de shell.

Las implementaciones residen en `.xec/commands/`: `release`, `release-build`,
`check-packages`, `reproduce` y `update`. Registran sus opciones, argumentos
y subcomandos de actualización directamente en Xec; no existe un segundo analizador de argumentos ni un
script de publicación alternativo. Usa `pnpm exec xec release --help`,
`pnpm exec xec update --help`, o el `--help` de un subcomando específico. Las opciones desconocidas,
los argumentos adicionales y las operaciones de publicación en conflicto fallan antes de ejecutar la acción.

Desde una rama `main` limpia, elige una versión estable `VERSION` sin usar y registra los cambios
bajo `## [Unreleased]` en `CHANGELOG.md`. Inspecciona el inventario de paquetes y el plan.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

La ejecución de prueba comprueba la disponibilidad de la etiqueta remota y de los paquetes sin reservar la
versión. Para una publicación completa, el publicador designado ejecuta el siguiente
comando en el host del operador. **Esto envía el código fuente y una etiqueta, publica
los paquetes y crea el lanzamiento en GitHub.** No afecta a los servicios en ejecución.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` solicita la preparación en Linux en GitHub y espera a los trabajos de
CI de origen requeridos en el commit exacto. Xec verifica el lote sellado y la
etiqueta antes de que el publicador local pueda subirlo. El recibo final `complete: true`
se emite tras las comprobaciones de archivos, versión, revisión de Git y notas de publicación.
`--published` compara los metadatos del registro público con la etiqueta de GitHub y el
inventario independientemente de los archivos locales.

### Preparación local {#prepare-a-release-locally}

Para realizar una preparación local por separado y una publicación posterior, comienza con el
commit de origen exacto.

```sh
pnpm exec xec release <version> --prepare
```

Este comando confirma versiones públicas sincronizadas, compila y comprueba los archivos
de los paquetes en una exportación de código fuente aislada, y crea una etiqueta local anotada tras
la aceptación del consumidor. La publicación utiliza esos archivos aceptados. La comparación de compilación independiente,
la CI y la transición/reversión nativa pertenecen a la calificación de entorno de ejecución separada
que se describe más abajo; la publicación en npm no requiere esa calificación ni
activa una instalación.

El productor compila y congela su entorno de ejecución una sola vez. Xec empaqueta cada paquete público
una vez, añade su procedencia exacta del código fuente, lo valida (incluidos los
source maps autónomos dentro de los archivos empaquetados) y conserva el lote
inmutable resultante antes de la aceptación del consumidor. Las comprobaciones del consumidor leen esos mismos
bytes de archivo; nunca empaquetan un reemplazo. Este contrato requiere Xec Ops
publicado. Para Omnitron 0.4.48, el espacio de trabajo y la CLI fijan paquetes Xec
compatibles en `^0.13.11`. Conserva el lockfile incluido en el repositorio.

Si la aceptación falla, repite `--prepare` desde el mismo commit limpio y con las mismas entradas.
Xec verifica `producer.json` y cada archivo, y luego ejecuta la aceptación en una instantánea fresca
que contiene solo el código fuente. Instala las herramientas de verificación, pero no vuelve a compilar el
productor. El archivo `release.json` final se escribe únicamente después de que la aceptación y la limpieza
se completen correctamente. Una entrada modificada o un archivo dañado provoca un rechazo explícito, no un fallo de caché
que inicie silenciosamente otra compilación.

La calificación del entorno de ejecución verifica la primera compilación aceptada y realiza una compilación
adicional desde una copia limpia y una instalación congelada. Por lo tanto, la preparación y la calificación
del entorno de ejecución utilizan dos compilaciones limpias independientes en total. Ambas usan el
mismo commit, versión de Node,
plataforma, arquitectura, pnpm fijado y política de compilación, con las lecturas de la caché de compilación
deshabilitadas. El entorno se reemplaza explícitamente en lugar de superponerse: se seleccionan la configuración requerida
del sistema/herramientas/caché y las entradas públicas de Vite; se excluyen la autoridad del demonio
y las credenciales ambientales de Turbo. Los recibos vinculan los resúmenes de entorno y
configuración, el lockfile congelado y la clausura del controlador de Xec instalado
sin registrar valores de credenciales. `NODE_OPTIONS` puede establecer límites de recursos y diagnóstico,
pero no puede inyectar cargadores externos en el productor. Ambos productores ejecutan
las compilaciones de dependencias pendientes bajo la política de pnpm incluida en el repositorio sin restaurar cachés de efectos secundarios nativos. El entorno de ejecución sellado, Console
y los archivos de paquetes normalizados deben coincidir. La evidencia de preparación ausente, modificada o incompatible
detiene la calificación.
Los trabajos de CI y nativos siguen realizando sus propias compilaciones específicas de destino. La puerta independiente
`pnpm check:reproducibility` realiza dos compilaciones nuevas cuando no se proporciona ninguna preparación.

Dentro de cada compilación del espacio de trabajo, `pnpm build` ejecuta `scripts/ci/workspace-build.mjs`,
solicitando `build` y `build:titan` en un único grafo de Turbo y verificando las tareas
planificadas y los hashes de entrada frente a `.turbo/runs/*.json`, de modo que los requisitos previos compartidos se ejecuten
una sola vez mientras se mantiene su orden declarado. `pnpm exec xec verify --ci --serial`
ejecuta el conjunto de verificación con `--concurrency=1` y `--workspace-concurrency=1`
cuando se aíslan compiladores con recursos limitados. El trabajo completo de pruebas del espacio de trabajo completa esa compilación antes de ejecutar
`pnpm test:ci --only` con `TURBO_FORCE=true`: cada prueba normal de paquete se ejecuta
sin restaurar resultados en caché, y sus requisitos previos de compilación ya están presentes.
El comando habitual de desarrollador `pnpm test:ci` sigue compilando los requisitos previos. Estos
cambios eliminan trabajo duplicado; el tiempo transcurrido de publicación depende de las ejecuciones
locales y remotas completadas.

El trabajo de reproducibilidad de CI instala este mismo espacio de trabajo congelado antes de ejecutar
`pnpm check:reproducibility`, que invoca el motor Xec fijado. Un ejecutor limpio
no depende de un Xec instalado globalmente ni de la salida de compilación de otro trabajo.

Ejecuta la calificación del entorno de ejecución para la transición de una instalación gestionada:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` envía únicamente la rama de origen exacta para CI; omítelo cuando la
publicación en Git se gestione por separado. La comparación de compilación independiente, la CI y la
transición/reversión nativa se ejecutan de forma concurrente. `.xec/release-policy.mjs` selecciona el ejecutor
de CI y las versiones exactas de Node. Este repositorio utiliza GitHub Actions; el despliegue
de la aplicación no requiere GitHub.

La calificación vincula cada resultado al commit candidato, al backend anterior,
a la política y a la versión de Node de compilación. Requiere todos los trabajos de CI configurados y la transición
y reversión nativas en cada versión de Node configurada. Estas comprobaciones admiten actualizaciones del entorno de ejecución; la
aceptación de npm por sí sola no las satisface. Una respuesta perdida del despacho de flujo de trabajo se
concilia mediante su intención guardada; repetir el comando no despacha un duplicado.
Una ejecución nativa fallida permanece fallida. Inspecciónala antes de reintentar explícitamente la
ejecución de GitHub; Xec observa su nuevo intento cuando se reanuda la calificación.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

La evidencia de preparación se conserva en
`.release-artifacts/qualification/<commit>/preparation/`: el archivo `BUILD.json` del entorno de ejecución
registra la producción, mientras que `PREPARATION.json`, `sdk/` y `sdk-inventory.json`
se finalizan únicamente después de que Xec haya sellado el lote aceptado. `BUILD.json` por sí solo
no constituye aceptación del consumidor ni autoridad de publicación. El directorio de calificación conserva
`qualification.json` con la evidencia de cada etapa, además de `QUALIFICATION.json`, el entorno de ejecución y los archivos del SDK
de la compilación independiente aceptada. Al reanudar, las etapas completadas
se vuelven a verificar y se reutilizan. Un directorio de compilación parcial no es un recibo
completado. Repetir `--qualify` reanuda esta calificación del entorno de ejecución; no
publica los paquetes.

`pnpm exec xec release <version> --status` comprueba los archivos npm aceptados y los
recibos de publicación sin compilaciones, despachos de flujos de trabajo ni cambios en los recibos.
Informa de la preparación para la publicación, no de la preparación para la activación del entorno de ejecución.

La CI nativa conserva los entornos de ejecución de Linux realmente probados. Xec los descarga, verifica
su origen, ejecución, intento, suma de comprobación del archivo y resumen del entorno de ejecución, y los extrae
con el validador de archivos de Omnitron. Para usar un volumen de compilación externo, coloca el
checkout de publicación, el directorio temporal y las cachés del gestor de paquetes en ese volumen.
En Unix, Xec requiere que `.release-artifacts` y su directorio de versión sean directorios
reales propiedad del operador de publicación con modo `0700`. Finaliza desde ese
checkout con `origin` apuntando al repositorio del proyecto.

La preparación de paquetes ejercita conjuntamente la CLI y Netron React, el SDK
público completo y Lumen por sí solo. Las comprobaciones SSR, MCP y de navegador de Lumen utilizan el
paquete instalado y sus dependencias opcionales. Inspecciona `release.json`, los
resúmenes SHA-512 y `NOTES.md` en `.release-artifacts/<version>/<commit>/`.

Publica el lote sellado:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

La publicación verifica el inventario de archivos aceptado, los recibos canónicos de productor y
aceptación, el commit de origen, la receta, la política y el lockfile de dependencias. La ausencia de
aceptación, una limpieza incompleta o una evidencia modificada impide la publicación. No
repite compilaciones, comprobaciones del consumidor ni el cálculo de hash del árbol del entorno de ejecución; el proceso de publicación
puede utilizar una versión de Node o un entorno diferente al del productor registrado.

Solo el publicador gestionado puede subir los archivos sellados. El flujo de trabajo de GitHub
descarga dependencias de forma anónima y no puede publicar. El operador local
necesita el envío exitoso a la CI de origen para la revisión exacta en
`main`, incluso para un lote preparado por separado.

### Acceso al registro y recuperación {#browser-approval-for-a-package-batch}

Conserva el commit de versión original, la etiqueta anotada y el directorio
`.release-artifacts/`. Usa `pnpm exec xec release "$VERSION" --status` para
decidir qué queda pendiente.

| Observación | Siguiente paso |
| --- | --- |
| `waiting-for-preparation` | Repite el `--ship --managed-registry` original en el mismo commit para localizar la solicitud de GitHub registrada. |
| `awaiting-acceptance` | Repite `--prepare` para una preparación local. Xec reutiliza los archivos sellados. |
| `prepared` | Usa `--finish --managed-registry`. Xec comprueba todo el lote antes de hacer push de la etiqueta. |
| `partial-publication` | Comprueba los recibos de carga originales. Después de resolver cualquier incertidumbre, usa `--resume --managed-registry` con la etiqueta remota exacta. |
| `registry-receipts-complete` | Verifica `--published`. Recupera el release de GitHub por separado si falta. |

Una carga incierta puede haber tenido éxito ya. Confirma la versión almacenada
con el operador del registro antes de continuar. Mantén intacto el diario.
Una segunda carga no es segura como prueba.

Para recuperar un release de GitHub faltante, establece `CHECKOUT` en la raíz de
un checkout limpio de la etiqueta original con sus archivos, notas y recibos
originales. El controlador actual verifica la etiqueta y los archivos descargados
y puede crear el release de GitHub. No puede subir paquetes ni modificar un
release existente.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Corregir un borrador no enviado {#correct-an-unsubmitted-draft}

Si la calificación encuentra un defecto después de la preparación local, conserva
el commit preparado en un checkout limpio del mismo repositorio con sus archivos
originales. Haz commit de la corrección en `main` y luego ejecuta
`pnpm exec xec release <version> --supersede <old-checkout>` desde `main`.
Xec verifica los artefactos sellados anteriores, rechaza cualquier diario de
publicación o etiqueta remota, y conserva el objeto anotado bajo
`refs/release-attempts/` antes de eliminar la etiqueta local anterior con
compare-and-swap. Nunca modifica una versión de npm ni una referencia remota.
Después, repite la preparación en el nuevo commit. Un release que ya fue enviado
debe reanudar sus bytes exactos o usar una nueva versión.

### Actualizaciones de controladores gestionados {#managed-controller-updates}

Xec coordina la actualización a través de la API de ciclo de vida existente de
Omnitron. El daemon controla las comprobaciones de rol, las fijaciones de
runtime inmutables, los bloqueos de operación, el progreso y el rollback.
Xec no detiene servicios por SSH ni implementa otro propietario de procesos.

Desde el checkout calificado, prepara los nodos remotos registrados seleccionados
para una versión de release publicada:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

La receta importa los runtimes nativos retenidos, prepara en staging las
variantes coincidentes y devuelve el plan duradero de Omnitron. No los activa.
Revisa ese plan y su impacto antes de aplicarlo (proporcionando
`--release <version>` para coincidir con el plan revisado, más
`--managed-registry` cuando se descargue desde un registro gestionado):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Para calificar una versión publicada u obtener un runtime de commit antes de
planificar, usa `pnpm exec xec update qualify <version>` o
`pnpm exec xec update fetch <commit>`.

Una operación bloqueada o incierta conserva su recibo y devuelve un código de
salida distinto de cero con el motivo del controlador. La incompatibilidad de
migración requiere una transición de base de datos independiente; la receta no
omite ese rechazo.

Usa `--request-id <uuid>` para reutilizar una solicitud de planificación
conocida. Tras una respuesta de activación perdida, inspecciona o reconcilia
ese ID; nunca repitas la activación a ciegas. Un runtime ya calificado de otro
compilador puede proporcionarse con `--runtime <directory>`. `--cli <executable>`
selecciona la CLI del controlador de flota.

Para un lote de desarrollo local completado, usa el comando nativo local-sync
(o `local-auto` cuando el alcance del stack local no haya cambiado):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

La preparación devuelve una revisión de la supervisión, Console y las selecciones
exactas de stacks locales. Aplicar el digest puede reiniciar esas aplicaciones;
revisa primero el alcance y las limitaciones de recuperación. Tras una
interrupción, inspecciona el estado. Si el candidato ya sirve el estado
revisado, usa `local-sync --review <sha256> --reconcile`; observa la aceptación
completa sin reiniciar nada. Solicita la restauración con
`local-sync --review <sha256> --rollback` cuando sea necesario. Una observación
de aceptación expirada permanece sin confirmar y no autoriza por sí misma otro
reinicio. Establece `OMNITRON_DEV_CACHE` o usa `--cache-dir` para conservar las
compilaciones verificadas entre lotes. El estado, la reconciliación y la
recuperación reutilizan la evidencia conservada y no inician una compilación.
Entre los comandos locales de apoyo se incluyen `local-stage` (prepara
artefactos candidatos en staging sin aplicarlos), `local-cleanup` (`--status`
para inspeccionar las cachés de compilación, o `--installed --status` y
`--installed --review <sha256>` para retirar runtimes instalados sin referencias
bajo `$OMNITRON_HOME/runtime/releases/`, protegiendo las 5 versiones más
recientes, los árboles tocados recientemente y las referencias activas, de
rollback o de Docker), `revalidate` (ejecuta `stack revalidate --checkout-restart`
mediante una CLI sellada con `--reader-commit`), `reattest` (confirma el
lanzamiento preservado de un proyecto local; tanto `reattest` como `local-auto`
aceptan commits de consumidor SHA-1 o SHA-256 completos que coincidan con el
formato de objetos del repositorio, mientras que `--reader-commit` y los commits
del framework siguen siendo SHA-1 de 40 caracteres) y
`local-sync --reserve-console` / `--discard-console` para gestionar las
reservas del contenedor de Console. Los commits locales limpios reutilizan un
árbol `node_modules` congelado y verificado bajo `.runtime-build.lock`, mientras
que las comprobaciones de espacio de compilación muestrean el espacio libre cada
2 segundos (incluida la detección automática del volumen de respaldo de imágenes
de disco en macOS; aumenta el mínimo de capacidad de 1/64, acotado entre 1 y
8 GiB, con `OMNITRON_DEV_CACHE_RESERVE_MIB`).

Para despliegues desatendidos en Linux y reemplazos directos en frío A→C de
sistemas anfitriones, usa los comandos de despliegue unificados y el generador
de lanzadores:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` gestiona `kind: 'platform'` (transiciones directas A→C en
Linux), `kind: 'owner'` (`ownerAdapter` proporcionado por el proyecto con
mantenimiento del ingress del host) y políticas de stacks registradas
(`stackAuto`). `xec host-client` escribe un lanzador `0700` que abandona los
privilegios de root mediante `runuser` para ejecutar la CLI de la cuenta de
servicio inscrita.

Para una transición únicamente de backend, los comandos independientes siguientes
conservan al propietario de ejecución. Xec ejecuta el Node y la CLI propios del
candidato sellado para que las comprobaciones de admisión comprendan sus
requisitos; `--cli` no puede sustituir una CLI más antigua para estas
operaciones locales de comprobación/aplicación:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Estos comandos conservan al propietario de ejecución. Cualquier transición
necesaria de propietario, guardian o esquema es informada por Omnitron y debe
seguir su propio plan revisado; nunca se incluye silenciosamente en una
actualización de backend. Actualizar el contenedor de Console también es una
operación de servicio independiente cuando lo requiere su configuración de
despliegue.

El ensayo de CI ejecuta el release mediante la CLI real de Xec contra un
registro en loopback. Cubre publicación parcial, visibilidad diferida, digests
en conflicto y referencias Git exactas. Las pruebas de calificación cubren
trabajos fallidos y omitidos, respuestas de despacho perdidas, compilaciones
reanudadas y evidencia incompleta. Las pruebas de actualización verifican que
la planificación no pueda activar un backend y que una activación incierta no se
repita.

## Informar de un problema {#report-a-problem}

Incluye las versiones de los paquetes, la versión de Node.js, el sistema
operativo, el comportamiento esperado, el comportamiento observado y una
reproducción mínima en un
[issue del código fuente](https://github.com/omnitron-dev/omni/issues/new).
Informa sobre problemas de documentación en el
[repositorio del sitio web](https://github.com/omnitron-dev/website/issues/new).
Para informes de seguridad, sigue la [política de seguridad](./security.md).

Las contribuciones utilizan la licencia MIT del proyecto.
