---
sidebar_position: 1
id: "es/community/contributing"
slug: "/es/docs/community/contributing"
title: "Contribución"
description: "Configura el repositorio de código fuente o de documentación y verifica un cambio específico."
locale: "es"
canonicalId: "community/contributing"
canonicalSha256: "4caf7885fb7e61fe"
---

# Contribución {#contributing}

Omnitron mantiene dos repositorios públicos:

| Repositorio | Contenido |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Entorno de ejecución, paquetes, supervisor, CLI y consola web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Este sitio de documentación |

Cada repositorio tiene su propio manifiesto de paquetes y archivo lockfile. Elige sus ubicaciones de forma independiente. Las comprobaciones de origen de la documentación reciben la ruta a un checkout de Omni obtenido por separado como un argumento explícito; el sitio web no lo descubre a partir de un directorio padre. Reemplaza las rutas absolutas de ejemplo siguientes por tus propias rutas.

## Trabaja en el entorno de ejecución {#work-on-the-runtime}

Utiliza los [requisitos del entorno de ejecución](../getting-started/installation.md#prerequisites) para los paquetes que compiles y la versión de pnpm declarada en el `package.json` del espacio de trabajo.
Docker es necesario para las pruebas que utilizan servicios externos. [Comprueba el acceso a los paquetes](../getting-started/package-registry.md#access) antes de instalar. El proyecto enruta los paquetes de la plataforma y las dependencias de terceros a través del registro de Omnitron. Las instalaciones habituales no requieren cuenta.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Ejecuta las comprobaciones relevantes de cada paquete antes que las comprobaciones generales del espacio de trabajo:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

El comando `pnpm -F @omnitron-dev/omnitron typecheck` de Omnitron comprueba la implementación de Node.js y todas las pruebas del servidor. `typecheck:tests` ejecuta esta última comprobación por separado. Los fixtures del servidor conservan la configuración estricta del backend, con la resolución de módulos utilizada por Vitest. `pnpm -F @omnitron/console typecheck` comprueba la implementación del navegador y todas las pruebas de Console frente a los mismos contratos de Prism y del navegador. Estos comandos se ejecutan en la tarea de verificación de tipos de CI del espacio de trabajo. Una prueba que se ejecuta correctamente también debe satisfacer sus tipos públicos actuales; no ocultes campos de fixture obsoletos ni evidencias faltantes detrás de conversiones de tipo.

Pasa las rutas de las pruebas directamente a los scripts de pnpm, por ejemplo:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

El comando raíz `pnpm test` ejecuta la suite del espacio de trabajo. `pnpm test:ci` inicia un proyecto dedicado de Compose, ejecuta esa suite y elimina sus recursos de prueba tanto si tiene éxito como si falla. CI ejecuta la suite completa además de las puertas enfocadas de lanzamiento y seguridad; superar una puerta enfocada no sustituye a la ejecución completa. Para pruebas locales repetidas, utiliza `pnpm test:up` y `pnpm test:down` en su lugar. Las suites respaldadas por Redis también usan infraestructura de pruebas real en CI. `USE_MOCK_REDIS=true` es un modo explícito solo para pruebas unitarias; si Redis no está disponible, no se selecciona de forma silenciosa. Consulta [Pruebas](../testing/index.md) para conocer las diferencias entre pruebas unitarias, de integración y entre entornos de ejecución.

## Actualiza las dependencias de forma conjunta {#update-dependencies-together}

Actualiza los manifiestos y el archivo lockfile en un checkout aislado; luego compila y prueba antes de modificar un despliegue en ejecución. Utiliza la versión del gestor de paquetes fijada en `package.json`; una versión anterior de pnpm no puede leer todos los archivos lockfile generados por pnpm 12. El espacio de trabajo mantiene las reglas de resolución, los parches y los permisos explícitos de scripts de ciclo de vida en `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Revisa las migraciones de versión mayor y los rangos de dependencias peer. Una anulación de seguridad transitiva a través de una versión mayor requiere comprobaciones de compatibilidad para la API consumidora real; cambiar su resolución por sí solo no garantiza la compatibilidad. Mantén las comprobaciones de la cadena de suministro del gestor de paquetes y revisa las excepciones específicas de cada versión. Ejecuta comprobaciones para las rutas afectadas del entorno de ejecución, del navegador y de la CLI.

El espacio de trabajo utiliza la estructura hoisted de pnpm declarada en `pnpm-workspace.yaml`. Habilita archivos `bundledDependencies` estándar para la cadena de herramientas de extracción de KB: `ts-morph` y su árbol de dependencias se empaquetan a partir del archivo lockfile probado. Esto mantiene la implementación corregida de glob en el paquete publicado. Los consumidores eligen su propia estructura de instalación y no necesitan las anulaciones del espacio de trabajo de Omnitron. Reinstala con `pnpm install --frozen-lockfile` al cambiar la estructura del espacio de trabajo; una configuración local del gestor de paquetes no debe anular la estructura rastreada.

El espacio de trabajo instala el compilador nativo de TypeScript 7 como `@typescript/native` y la Compiler API compatible actual como `typescript` mediante el alias npm `@typescript/typescript6`. `tsc` utiliza el compilador nativo; ESLint y las herramientas basadas en API utilizan el paquete de compatibilidad. Ambas son herramientas de desarrollo, no requisitos de ejecución para las aplicaciones.

`pnpm check:packages` empaqueta cada espacio de trabajo público y verifica que todas las exportaciones, tipos y puntos de entrada de comandos declarados existan en el archivo resultante. CI lo ejecuta después de compilar. Añade `--install-consumer /absolute/new/directory` para probar los archivos en tres instalaciones independientes. El entorno de ejecución de la CLI y Lumen utilizan cada uno `npm install` habitual. El SDK completo se instala desde un archivo lockfile nuevo con `npm ci`. Cada instalación verifica los archivos y audita sus dependencias de producción. La preparación de un lanzamiento requiere esa auditoría y las comprobaciones públicas del entorno de ejecución, incluidas la extracción de TypeScript y una lectura/escritura en el diario de SQLite. Una auditoría no disponible o una vulnerabilidad reportada hace fallar la preparación; una auditoría limpia del espacio de trabajo no puede sustituir a esta comprobación del consumidor.

Cuando una biblioteca incrusta una dependencia de desarrollo, incluye su nombre exacto en `package.json#tsup.noExternal` y utiliza esa lista en la compilación con tsup. La comprobación del código fuente acepta esa entrada de compilación; la comprobación del archivo empaquetado rechaza una importación de JavaScript o una declaración de tipos que aún requeriría el paquete en la máquina de un consumidor.

Netron React proporciona declaraciones tanto ESM como CommonJS. El paquete de pruebas utiliza el soporte nativo `require(esm)` de Node.js 22.12+ para sus condiciones de entrada CommonJS. Valida las aplicaciones consumidoras frente a los mismos artefactos de paquete y asegúrate de que Titan se resuelva en una única instancia por aplicación. Conserva el archivo lockfile, los artefactos y la instantánea de estado anteriores para poder revertir. Un experimento inmutable que fija un entorno de ejecución anterior necesita un registro independiente para un entorno actualizado; reemplazar sus hashes registrados modifica el experimento en lugar de reproducirlo.

El espacio de trabajo de Omnitron fija Xec en su manifiesto raíz. Los manifiestos de paquetes y el archivo lockfile confirmado identifican cada dependencia y su integridad. La configuración del espacio de trabajo declara anulaciones y parches. Comprueba la versión etiquetada al reproducir compilaciones anteriores, incluidos los archivos registrados bajo `vendor/`. Ejecuta las comprobaciones de dependencias y de consumidores de paquetes al actualizar estas entradas; no añadas un segundo transporte SSH a Omnitron.

Desde Omnitron 0.4.13, la recuperación de copias de seguridad requiere el contrato de propiedad de ejecución de Xec Core 0.13.2. La preparación del lanzamiento comprueba tanto la dependencia declarada de la aplicación como el paquete instalado antes de cambiar versiones o iniciar una compilación. Las compilaciones locales aisladas repiten esa comprobación tras una instalación congelada. Al actualizar ese contrato, publica el paquete Xec requerido y actualiza el archivo lockfile antes de la preparación; un contrato faltante falla de forma explícita. Los archivos sellados existentes aún pueden inspeccionarse o publicarse sin volver a compilarlos. El controlador del repositorio sigue siendo la CLI publicada fijada; un binario de Xec compilado localmente no sustituye a un contrato de ejecución publicado requerido.

Un consumidor que desarrolla contra el código fuente de Omnitron puede utilizar dependencias `link:` relativas hacia un único checkout. Mantén alineados sus manifiestos y las anulaciones del espacio de trabajo. El generador de lanzamientos reproduce esa disposición con clones de Git limpios y comprueba que cada enlace de framework se resuelva dentro del clon seleccionado. Los archivos lockfile de pnpm 12 contienen documentos YAML separados para las herramientas y los paquetes de aplicación; las herramientas de lanzamiento leen el grafo de importadores de la aplicación a través de esos documentos.

## Trabaja en la documentación {#work-on-the-documentation}

Clona el sitio web en un directorio de tu elección. No se requiere un checkout de Omni para instalar, previsualizar o compilar el sitio con su renderizador publicado:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

El servidor de desarrollo imprime su URL local. Ejecuta las siguientes comprobaciones desde la raíz del repositorio del sitio web antes de enviar un cambio:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

La compilación de producción rechaza los enlaces de página y anclas rotos. Prueba la búsqueda frente a una compilación de producción con `pnpm serve`; el índice de búsqueda local se genera durante la compilación.

Las comprobaciones del inventario de origen necesitan además la revisión de origen de Omni registrada en `src/data/api-index.json`. Para un cambio solo de texto, los siguientes comandos crean un checkout de origen separado en esa revisión. Ejecútalos desde la raíz del sitio web y elige un destino sin usar para `OMNI_SOURCE_DIR`; no es necesario que comparta directorio padre con el sitio web:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Estas comprobaciones de inventario no requieren instalar ni compilar el entorno de ejecución de Omni. Para un checkout de origen existente, establece `OMNI_SOURCE_DIR` con su ruta absoluta y verifica su commit con `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` antes de ejecutar `pnpm check:source "$OMNI_SOURCE_DIR"` desde la raíz del sitio web.

Estas comprobaciones comparan inventarios, comandos de la CLI, subrutas de paquetes, valores predeterminados, nombres de servicios y cobertura del catálogo frente al código fuente. También verifican el índice de API generado contra el commit exacto de ese checkout. No garantizan que todos los ejemplos de la documentación se ejecuten; ejecuta los ejemplos que modifiques.

Al documentar APIs públicas más recientes, establece `OMNI_SOURCE_DIR` al checkout limpio y confirmado de la plataforma que contiene esos cambios. Desde la raíz del sitio web, ejecuta `pnpm docs:api "$OMNI_SOURCE_DIR"` y revisa el índice generado junto con los cambios de la guía. Haz push de ese commit exacto de Omni antes de hacer push del sitio web: CI lo descarga antes de verificar la documentación y los enlaces de declaración apuntan a él. Una revisión de origen no publicada falla en el checkout con `upload-pack: not our ref`; haz push del origen revisado y vuelve a ejecutar la comprobación sin cambiar la referencia fijada. El renderizador del sitio y los ejemplos en vivo siguen utilizando las versiones publicadas de Lumen y Prism definidas en el lockfile del sitio web.

## Redacta una página útil {#write-a-useful-page}

Indica primero el resultado esperado y los requisitos previos. Utiliza nombres de archivo completos para los ejemplos ejecutables y etiqueta los fragmentos como extractos. Explica los valores predeterminados de configuración, errores, comportamiento del ciclo de vida y el siguiente paso operativo cuando afecten al lector.

- Utiliza estilo de mayúscula inicial de oración, lenguajes de código explícitos y enlaces relativos.
- Mantén las referencias a terceros limitadas a dependencias o integraciones reales.
- Utiliza nombres de ejemplo neutrales y dominios de ejemplo reservados.
- Enlaza a rutas de origen públicas que un checkout limpio pueda resolver.
- Marca las propuestas como **Design RFC** y distínguelas de las APIs publicadas.
- Añade la página a `src/data/sidebars.json` para que los lectores puedan descubrirla.

## Modifica el código {#change-the-code}

Sigue las convenciones existentes del paquete y las instrucciones del repositorio. Durante una refactorización, elimina las implementaciones sustituidas, los alias y sus llamadas en el mismo cambio. Actualiza las exportaciones públicas, las pruebas y la documentación de forma conjunta, y documenta la migración cuando cambie el contrato público. Para una corrección de errores, añade una prueba de regresión que ejercite el comportamiento fallido.

Mantén explícitas las importaciones solo de tipos y utiliza extensiones `.js` para las importaciones relativas de ESM. Utiliza la configuración de lint y formato del repositorio.

## Envía un cambio {#submit-a-change}

Abre un pull request específico en el repositorio que hayas modificado. Describe el problema, el comportamiento resultante y las comprobaciones que ejecutaste realmente. Enlaza un PR de documentación relacionado cuando el código y el manual deban cambiar juntos.

Utiliza un título descriptivo de commit convencional, como `fix(titan-cache): invalidate tagged entries` o `docs(netron): explain HTTP startup`.

## Proceso de lanzamiento {#release-process}

El repositorio utiliza Xec como motor de scripting. Ejecuta las recetas registradas mediante la CLI fijada que instala `pnpm install --frozen-lockfile`; `pnpm release` es el mismo punto de entrada que `pnpm exec xec release`. No se requiere ningún publicador temporal ni una configuración personal de shell.

Las implementaciones residen en `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` y `update`. Registran sus opciones, argumentos y subcomandos de actualización directamente en Xec; no existe un segundo analizador de argumentos ni un script de lanzamiento alternativo. Usa `pnpm exec xec release --help`, `pnpm exec xec update --help` o `--help` en un subcomando específico. Las opciones desconocidas, los argumentos adicionales y las operaciones de lanzamiento conflictivas fallan antes de ejecutarse la acción.

Desde una rama `main` limpia, elige una `VERSION` estable que no esté en uso y registra los cambios bajo `## [Unreleased]` en `CHANGELOG.md`. Inspecciona el inventario de paquetes y el plan.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

La ejecución de prueba verifica la disponibilidad remota de la etiqueta y los paquetes sin reservar la versión. Para un lanzamiento completo, el publicador designado ejecuta el siguiente comando en el host del operador. **Esto envía el código fuente y una etiqueta, publica los paquetes y crea la release en GitHub.** No afecta a los servicios en ejecución.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` solicita la preparación en Linux en GitHub y espera a que finalicen los trabajos de CI requeridos sobre el commit exacto del código fuente. Xec verifica el lote sellado y la etiqueta antes de que el publicador local pueda subirlo. El recibo final `complete: true` se emite tras las comprobaciones de archivos comprimidos, versión, revisión de Git y notas de lanzamiento. `--published` compara los metadatos del registro público con la etiqueta y el inventario de GitHub de forma independiente a los archivos locales.

### Preparación local {#prepare-a-release-locally}

Para realizar una preparación local por separado y publicar más tarde, comienza con el commit exacto del código fuente.

```sh
pnpm exec xec release <version> --prepare
```

Este comando confirma las versiones públicas sincronizadas, compila y comprueba los archivos de los paquetes en una exportación aislada del código fuente, y crea una etiqueta anotada local tras la aceptación del consumidor. La publicación utiliza esos archivos aceptados. La comparación independiente de compilaciones, la CI y la transición/reversión nativa pertenecen a la calificación separada del runtime que se detalla más abajo; la publicación en npm no requiere esa calificación ni activa una instalación.

El productor compila y congela su runtime una sola vez. Xec empaqueta cada paquete público una sola vez, añade su procedencia exacta del código fuente, lo valida y conserva el lote inmutable resultante antes de la aceptación del consumidor. Las comprobaciones del consumidor leen esos mismos bytes del archivo; nunca empaquetan un reemplazo. Este contrato requiere la versión publicada de Xec Ops. Para Omnitron 0.4.43, el espacio de trabajo y la CLI fijan paquetes compatibles de Xec en `^0.13.10`. Mantén el archivo de bloqueo registrado.

Si la aceptación falla, repite `--prepare` desde el mismo commit limpio y con las mismas entradas. Xec verifica `producer.json` y cada archivo, y luego ejecuta la aceptación en una instantánea nueva solo con el código fuente. Instala las herramientas de verificación, pero no vuelve a compilar el productor. El archivo final `release.json` solo se escribe cuando la aceptación y la limpieza tienen éxito. Una entrada modificada o un archivo dañado provoca un rechazo explícito, no un fallo de caché que inicie otra compilación en silencio.

La calificación del runtime verifica la primera compilación aceptada y realiza una compilación adicional a partir de una copia limpia y una instalación congelada. Por lo tanto, la preparación y la calificación del runtime utilizan dos compilaciones limpias independientes en total. Ambas usan el mismo commit, versión de Node, plataforma, arquitectura, versión fijada de pnpm y política de compilación, con las lecturas de la caché de compilación deshabilitadas. El entorno se reemplaza explícitamente en lugar de superponerse: se seleccionan los ajustes necesarios de sistema, herramientas y caché junto con las entradas públicas de Vite; se excluyen la autoridad del demonio y las credenciales ambientales de Turbo. Los recibos vinculan los resúmenes de entorno y configuración, el archivo de bloqueo congelado y el cierre del controlador Xec instalado sin registrar valores de credenciales. `NODE_OPTIONS` puede establecer límites de recursos y diagnóstico, pero no puede inyectar cargadores externos en el productor. Ambos productores ejecutan las compilaciones de dependencias pendientes bajo la política de pnpm registrada sin restaurar cachés nativas de efectos secundarios. El runtime sellado, Console y los archivos de paquetes normalizados deben coincidir. Cualquier evidencia de preparación ausente, modificada o incompatible detiene la calificación. Los trabajos de CI y nativos siguen realizando sus propias compilaciones específicas para cada objetivo. La puerta independiente `pnpm check:reproducibility` ejecuta dos compilaciones nuevas cuando no se proporciona una preparación.

Dentro de cada compilación del espacio de trabajo, `pnpm build` solicita `build` y `build:titan` en un único grafo de Turbo, de modo que los requisitos previos compartidos se ejecutan una sola vez manteniendo el orden declarado. El trabajo completo de pruebas del espacio de trabajo finaliza esa compilación antes de ejecutar `pnpm test:ci --only` con `TURBO_FORCE=true`: cada prueba normal de paquete se ejecuta sin restaurar resultados en caché y sus requisitos previos de compilación ya están presentes. El comando habitual de desarrollo `pnpm test:ci` sigue compilando los requisitos previos. Estos cambios eliminan el trabajo duplicado; el tiempo transcurrido del lanzamiento depende de las ejecuciones locales y remotas completadas.

El trabajo de reproducibilidad en CI instala este mismo espacio de trabajo congelado antes de ejecutar `pnpm check:reproducibility`, que invoca al motor Xec fijado. Un ejecutor limpio no depende de una instalación global de Xec ni de los resultados de compilación de otro trabajo.

Ejecuta la calificación del runtime para la transición de una instalación gestionada:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` envía únicamente la rama exacta del código fuente para la CI; omítelo cuando la publicación en Git se gestione por separado. La comparación independiente de compilaciones, la CI y la transición/reversión nativa se ejecutan de forma concurrente. `.xec/release-policy.mjs` selecciona el ejecutor de CI y las versiones exactas de Node. Este repositorio utiliza GitHub Actions; el despliegue de aplicaciones no requiere GitHub.

La calificación vincula cada resultado con el commit candidato, el backend anterior, la política y la versión de Node de compilación. Requiere todos los trabajos de CI configurados, así como la transición y reversión nativas en cada versión de Node configurada. Estas comprobaciones habilitan las actualizaciones del runtime; la aceptación de npm por sí sola no las satisface. Una respuesta perdida del despacho de un flujo de trabajo se reconcilia mediante su intención guardada; repetir el comando no despacha un duplicado. Una ejecución nativa fallida permanece fallida. Inspecciónala antes de reintentar explícitamente la ejecución en GitHub; Xec observa el nuevo intento cuando se reanuda la calificación.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

La evidencia de preparación se conserva en `.release-artifacts/qualification/<commit>/preparation/`: el archivo `BUILD.json` del runtime registra la producción, mientras que `PREPARATION.json`, `sdk/` y `sdk-inventory.json` solo se finalizan después de que Xec haya sellado el lote aceptado. `BUILD.json` por sí solo no constituye aceptación del consumidor ni autoridad de publicación. El directorio de calificación conserva `qualification.json` con la evidencia de cada etapa, además de `QUALIFICATION.json`, los archivos del runtime y del SDK de la compilación independiente aceptada. Al reanudar, las etapas completadas se vuelven a verificar y se reutilizan. Un directorio de compilación parcial no es un recibo completado. Repetir `--qualify` reanuda esta calificación del runtime; no publica los paquetes.

`pnpm exec xec release <version> --status` comprueba los archivos aceptados de npm y los recibos de publicación sin realizar compilaciones, despachos de flujos de trabajo ni cambios en los recibos. Informa sobre la disponibilidad para la publicación, no sobre la disponibilidad para la activación del runtime.

La CI nativa conserva los runtimes de Linux reales que fueron probados. Xec los descarga, verifica su origen, ejecución, intento, suma de verificación del archivo y resumen del runtime, y los extrae con el validador de archivos de Omnitron. Para usar un volumen de compilación externo, coloca la copia de trabajo del lanzamiento, el directorio temporal y las cachés del gestor de paquetes en ese volumen. En Unix, Xec requiere que `.release-artifacts` y su directorio de versión sean directorios reales pertenecientes al operador del lanzamiento con modo `0700`. Finaliza desde esa copia de trabajo con `origin` apuntando al repositorio del proyecto.

La preparación de paquetes ejercita conjuntamente la CLI y Netron React, el SDK público completo y Lumen por separado. Las comprobaciones de SSR, MCP y navegador de Lumen utilizan el paquete instalado y sus dependencias opcionales. Inspecciona `release.json`, los resúmenes SHA-512 y `NOTES.md` en `.release-artifacts/<version>/<commit>/`.

Publica el lote sellado:

```sh
pnpm exec xec release <version> --finish --managed-registry
```

La publicación verifica el inventario de archivos aceptados, los recibos canónicos del productor y de aceptación, el commit del código fuente, la receta, la política y el archivo de bloqueo de dependencias. La falta de aceptación, una limpieza incompleta o una evidencia modificada impiden la publicación. No repite compilaciones, comprobaciones del consumidor ni el cálculo de hashes del árbol del runtime; el proceso de publicación puede usar una versión de Node o un entorno distinto al del productor registrado.

Solo el publicador gestionado puede subir los archivos sellados. El flujo de trabajo de GitHub descarga las dependencias de forma anónima y no puede publicar. El operador local necesita que el envío del código fuente a CI haya tenido éxito para la revisión exacta en `main`, incluso para un lote preparado por separado.

### Acceso al registro y recuperación {#browser-approval-for-a-package-batch}

Conserva el commit de versión original, la etiqueta anotada y el directorio
`.release-artifacts/`. Usa `pnpm exec xec release "$VERSION" --status` para
decidir qué queda pendiente.

| Observación | Siguiente paso |
| --- | --- |
| `waiting-for-preparation` | Repite el `--ship --managed-registry` original sobre el mismo commit para localizar la solicitud de GitHub registrada. |
| `awaiting-acceptance` | Repite `--prepare` para una preparación local. Xec reutiliza los archivos sellados. |
| `prepared` | Usa `--finish --managed-registry`. Xec comprueba todo el lote antes de hacer push de la etiqueta. |
| `partial-publication` | Revisa los recibos de subida originales. Tras resolver cualquier incertidumbre, usa `--resume --managed-registry` con la etiqueta remota exacta. |
| `registry-receipts-complete` | Verifica `--published`. Recupera el lanzamiento de GitHub por separado si falta. |

Una subida incierta puede haberse completado con éxito. Confirma la versión
almacenada con el operador del registro antes de continuar. Mantén el diario
intacto. Una segunda subida no es segura como prueba.

Para recuperar un lanzamiento de GitHub faltante, establece `CHECKOUT` en la
raíz de un checkout limpio de la etiqueta original con sus archivos, notas y
recibos originales. El controlador actual verifica la etiqueta y los archivos
descargados y puede crear el lanzamiento de GitHub. No puede subir paquetes ni
modificar un lanzamiento existente.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Corregir un borrador no enviado {#correct-an-unsubmitted-draft}

Si la cualificación detecta un defecto tras la preparación local, conserva el
commit preparado en un checkout limpio del mismo repositorio con sus archivos
originales. Confirma la corrección en `main` y luego ejecuta
`pnpm exec xec release <version> --supersede <old-checkout>` desde `main`.
Xec verifica los artefactos sellados anteriores, rechaza cualquier diario de
publicación o etiqueta remota y conserva el objeto anotado bajo
`refs/release-attempts/` antes de eliminar la etiqueta local anterior mediante
comparación e intercambio (compare-and-swap). Nunca modifica una versión de npm
ni una referencia remota. Después, repite la preparación sobre el nuevo commit.
Un lanzamiento que ya haya sido enviado debe reanudarse con sus bytes exactos o
usar una nueva versión.

### Actualizaciones gestionadas de controladores {#managed-controller-updates}

Xec coordina la actualización a través de la API de ciclo de vida existente de
Omnitron. El daemon se encarga de las comprobaciones de rol, el fijado
inmutable de entornos de ejecución, los bloqueos de operación, el progreso y la
reversión. Xec no detiene servicios por SSH ni implementa otro propietario de
procesos.

Desde el checkout cualificado, prepara los nodos remotos registrados
seleccionados para una versión de lanzamiento publicada:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

La receta importa los entornos de ejecución nativos retenidos, prepara las
variantes coincidentes y devuelve el plan duradero de Omnitron. No los activa.
Revisa ese plan y su impacto antes de aplicarlo (proporcionando
`--release <version>` para que coincida con el plan revisado, más
`--managed-registry` cuando se descargue desde un registro gestionado):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Para cualificar una versión publicada u obtener un entorno de ejecución de un
commit antes de planificar, usa `pnpm exec xec update qualify <version>` o
`pnpm exec xec update fetch <commit>`.

Una operación bloqueada o incierta conserva su recibo y devuelve un código de
salida distinto de cero con el motivo del controlador. La incompatibilidad de
migración requiere una transición de base de datos independiente; la receta no
omite ese rechazo.

Usa `--request-id <uuid>` para reutilizar una solicitud de planificación
conocida. Tras una respuesta de activación perdida, inspecciona o reconcilia
ese ID; nunca vuelvas a ejecutar la activación a ciegas. Un entorno de
ejecución ya cualificado de otro compilador puede proporcionarse con
`--runtime <directory>`. `--cli <executable>` selecciona la CLI del controlador
de flota.

Para un lote de desarrollo local completado, usa el comando nativo local-sync
(o `local-auto` cuando el alcance de la pila local no haya cambiado):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

La preparación devuelve una revisión de la supervisión, Console y las
selecciones exactas de pilas locales. Aplicar el resumen criptográfico puede
reiniciar esas aplicaciones; revisa primero el alcance y las limitaciones de
recuperación. Tras una interrupción, inspecciona el estado. Si el candidato ya
sirve el estado revisado, usa `local-sync --review <sha256> --reconcile`;
observa la aceptación completa sin reiniciar nada. Solicita la restauración con
`local-sync --review <sha256> --rollback` cuando sea necesario. Una
observación de aceptación expirada permanece sin confirmar y no autoriza por sí
misma otro reinicio. Configura `OMNITRON_DEV_CACHE` o usa `--cache-dir` para
conservar compilaciones verificadas entre lotes. El estado, la reconciliación
y la recuperación reutilizan la evidencia conservada y no inician una
compilación. Los comandos locales auxiliares incluyen `local-stage` (prepara
artefactos candidatos sin aplicarlos), `local-cleanup` (`--status` para
inspeccionar los artefactos locales conservados) y
`local-sync --reserve-console` / `--discard-console` para gestionar reservas de
contenedores de Console.

Para una transición solo de backend, los siguientes comandos independientes
preservan el propietario de ejecución. Xec ejecuta el propio Node y la CLI del
candidato sellado para que las comprobaciones de admisión comprendan sus
requisitos; `--cli` no puede sustituir una CLI anterior para estas operaciones
locales de comprobación y aplicación:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Estos comandos conservan el propietario de ejecución. Cualquier transición
necesaria de propietario, guardián o esquema es reportada por Omnitron y debe
seguir su propio plan revisado; nunca se integra silenciosamente en una
actualización de backend. Actualizar el contenedor de Console también es una
operación de servicio independiente cuando su configuración de despliegue lo
requiere.

El ensayo de CI ejecuta el lanzamiento a través de la CLI real de Xec contra un
registro en loopback. Cubre publicación parcial, visibilidad retrasada,
resúmenes en conflicto y referencias Git exactas. Las pruebas de cualificación
cubren trabajos fallidos y omitidos, respuestas de despacho perdidas,
compilaciones reanudadas y evidencia incompleta. Las pruebas de actualización
verifican que la planificación no pueda activar un backend y que una activación
incierta no se repita.

## Reportar un problema {#report-a-problem}

Incluye las versiones de los paquetes, la versión de Node.js, el sistema
operativo, el comportamiento esperado, el comportamiento observado y una
reproducción mínima en una
[incidencia en el código fuente](https://github.com/omnitron-dev/omni/issues/new).
Reporta problemas de documentación en el
[repositorio del sitio web](https://github.com/omnitron-dev/website/issues/new).
Para reportes de seguridad, sigue la [política de seguridad](./security.md).

Las contribuciones utilizan la licencia MIT del proyecto.
