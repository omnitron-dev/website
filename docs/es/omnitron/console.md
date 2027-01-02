---
sidebar_position: 11
id: "es/omnitron/console"
slug: "/es/docs/omnitron/console"
title: "Consola web"
description: "Encuentra la aplicación adecuada, interpreta la preparación y las métricas en conjunto, y compara una vista de Console con una comprobación de CLI de solo lectura."
locale: "es"
canonicalId: "omnitron/console"
canonicalSha256: "a8c1f10d2ba67e43"
---

# Consola web {#web-console}

Console te ayuda a responder dos preguntas distintas. **¿Está el proceso en línea?**
Comprueba su instancia y generación. **¿Puede atender tráfico?** Inspecciona las
comprobaciones de preparación de la aplicación y su observación más reciente.

En una instalación que operes, ejecuta primero `omnitron webapp status`. Cuando
Console esté en ejecución, abre la URL de ese informe e inicia sesión. El atajo
`omnitron webapp open` también puede iniciar una instancia temporal de Console si está detenida.
Usa el comando de estado para realizar una comprobación de solo lectura.

Esta guía sigue la versión [Console 0.4.49](https://github.com/omnitron-dev/omni/tree/v0.4.49/apps/omnitron/webapp).
Utiliza los mismos servicios RPC de Netron que la CLI. El espacio de trabajo seleccionado
y tus permisos determinan qué datos y acciones están disponibles.

## Interpretar una advertencia {#read-a-warning}

Las capturas de pantalla utilizan datos de ejemplo de una compilación preliminar de Console.
Compara el stack, la preparación y las métricas. Selecciona una imagen para abrirla a tamaño completo.

<ConsoleGuide hydrate="visible" locale="es" />

1. En **Sample → staging → Overview**, compara **Process** y **Health**
   para `search`. Las siete aplicaciones están en línea. Una informa una advertencia.
2. Abre **search → Overview**. Cuatro de cinco comprobaciones pasan. La cola de indexación
   indica 42 documentos en espera, y el más antiguo lleva en cola 35 segundos.
3. Abre **Metrics**. Tres solicitudes han devuelto un estado 5xx desde que se inició el proceso.
   El mosaico de latencia cubre 60 segundos y los gráficos muestran cinco minutos.
   No puedes fechar los errores solo a partir de ese total.
4. Usa **View logs** en la vista general de la aplicación para inspeccionar el intervalo
   cercano a la advertencia. Comprueba si la cola se está vaciando antes de considerar un reinicio.
   El recuento por sí solo no puede indicarte si la indexación se ha detenido.

Para obtener una segunda vista del mismo stack, usa el
[generador de comandos de solo lectura](./cli.md#inspect-one-stack) con el proyecto
`sample` y el stack `staging`. Si alguno de los nombres difiere de tu objetivo actual,
cambia primero de espacio de trabajo.

### ¿Qué lanzamiento estoy consultando? {#which-launch}

En la tarjeta de la aplicación local, consulta **Runtime → Generation** junto con el
identificador del controlador y el ID del proceso. Una aplicación puede conservar su nombre tras un
reinicio. Revisa estos tres paneles antes de sacar conclusiones.

| Panel | Qué cubre la lectura | Qué hacer a continuación |
| --- | --- | --- |
| **Overview** | El estado del proceso y la preparación están separados. Un informe de una generación distinta no puede verificar este lanzamiento. | Lee primero las advertencias y los fallos. Si el informe expiró o la actualización falló, revisa la marca de tiempo antes de confiar en resultados anteriores. |
| **Logs** | La cola sigue el identificador de la aplicación local. Puede abarcar varios lanzamientos. | Compara las horas con el lanzamiento. Usa **Pause** para leer una ventana estable y **Refresh logs** para obtener datos una sola vez. |
| **Metrics** | El agregado corresponde al identificador local. El historial de CPU y memoria requiere un permiso independiente. | Selecciona **History** y luego **Data** para ver los valores más recientes, medios y pico. Un guion significa que no hay muestra actual. Un cero significa un cero medido. |

**View logs** mueve el foco a la pestaña Logs. Guarda la URL de la aplicación en marcadores
con `?tab=logs` o `?tab=metrics`. El texto de búsqueda no se incluye en la URL.
Cambiar de panel detiene las lecturas en segundo plano del panel anterior.

## Alcance del espacio de trabajo y del stack {#workspace-and-stack-scope}

**Omnitron** muestra el controlador y sus procesos locales. **Projects** abre el registro. Elige un proyecto para trabajar con sus stacks, aplicaciones y despliegues. Páginas como **Logs** y **Topology** están disponibles en ambos espacios de trabajo y muestran el inventario correspondiente.

Por ejemplo, supongamos que los proyectos `reports` y `billing` ejecutan ambos una aplicación llamada `api` en un stack `dev`. Desde **Overview** del sistema, abre la fila `reports/dev/api`. El destino es `/projects/reports/apps/dev/api`. El encabezado identifica el proyecto y **Applications** aparece activo en la barra lateral. Con acceso al inventario, la ruta de navegación superior abre la lista de aplicaciones. Un enlace compartido, una nueva pestaña y una recarga identifican todos la misma aplicación. El botón Atrás del navegador vuelve al espacio de trabajo del que venías.

Elige **All stacks** para ver el inventario completo de un proyecto. Elige un stack para acotar las listas, por ejemplo `/projects/reports/apps?stack=dev`. Los detalles del stack tienen su propia dirección, como `/projects/reports/stacks/dev`. Una versión pertenece a su proyecto de compilación y puede tener observaciones de varios stacks. Seleccionar un stack acota esas observaciones y establece el objetivo de despliegue inicial.

La insignia del espacio de trabajo cuenta los stacks del proyecto. El pie de página resume el alcance actual. En pantallas estrechas, el encabezado muestra únicamente el nombre del stack. Abre el selector para leer un nombre largo completo.

## Ubicación coherente de las acciones {#consistent-action-placement}

Los controles horizontales de tarjetas y filas colocan la eliminación en el borde inicial, con espacio
adicional antes de los comandos habituales. Los pies de tarjeta mantienen esos comandos habituales
agrupados en el borde final, y los grupos se ajustan en varias líneas en pantallas estrechas. Los controles que solo muestran iconos
identifican su acción y recurso para las tecnologías de asistencia.

Los menús de desbordamiento usan el componente compartido `RowActions`: primero los comandos habituales
y al final los comandos destructivos detrás de un separador. La navegación con teclado sigue ese
orden y Escape vuelve al elemento activador. Los diálogos de confirmación mantienen Cancelar
antes de la confirmación destructiva explícita. Reordenar los controles nunca elimina
las comprobaciones de rol, las restricciones de propiedad, los estados deshabilitados ni los pasos de confirmación.

## Un único modelo de teclado {#one-keyboard-model}

Console utiliza tres niveles de foco: **Console → región del espacio de trabajo → control**.
El anillo de foco visible marca el control activo; la selección de archivos es independiente
del cursor. La paleta de comandos utiliza la misma navegación autorizada que la barra lateral.
Los comandos de teclado invocan las acciones existentes y preservan las comprobaciones de permisos,
los diálogos de confirmación y los estados deshabilitados.

| Ámbito | Teclas | Acción |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Buscar una página o comando disponible |
| Console | Ctrl/Cmd+/ | Abrir la guía de teclado |
| Regiones | F6 / Shift+F6 | Avanzar o retroceder entre navegación, herramientas, tablas y espacios de trabajo |
| Vista actual | `/`, R | Enfocar la búsqueda disponible; actualizar la vista actual |
| Controles | Tab / Shift+Tab | Moverse entre controles; las flechas operan pestañas y menús |
| Tablas | Arriba/Abajo, Inicio/Fin, Re Pág/Av Pág | Recorrer filas; Intro abre, Espacio selecciona, Escape vuelve al área de visualización |
| Lista de archivos | Tab / Shift+Tab | Entrar en un panel por su lista de archivos; cambiar entre A/B, incluso en pantallas estrechas |
| Archivos | Escape | Cambiar entre la lista de archivos y sus controles |
| Lista de archivos | Shift+Arriba/Abajo, Espacio, Ctrl/Cmd+A | Ampliar selección, alternar un archivo, seleccionar entradas cargadas |
| Archivos | Intro, Izquierda/Derecha, Alt+Izquierda/Derecha | Abrir, directorio superior o seleccionado, historial de directorios |
| Archivos | Ctrl/Cmd+L | Editar la ruta actual |
| Archivos | F2, F4, F5, Supr | Renombrar, abrir/editar, copiar al otro panel, mover a la papelera |
| Registros | Inicio | Ir a los últimos registros mostrados |
| Topología | 0, 1 | Ajustar el gráfico, restaurar escala legible |

Al entrar en un panel de archivos mediante Tab desde la barra lateral, F6 o el foco programático, el foco recae sobre
su lista de archivos, igual que al seleccionar una fila con el puntero. Tab luego alterna entre A y B.
Escape entra en las herramientas del panel, donde está disponible la navegación normal con Tab; Escape
vuelve a la lista. Al hacer clic en un campo de entrada o en un selector, se mantiene de forma deliberada su
comportamiento nativo. F6 se mueve entre regiones del espacio de trabajo, excluyendo las rutas de navegación anidadas.
También sale de la entrada SSH; en un diálogo de edición recorre las pestañas, herramientas
y documento de ese diálogo, nunca los controles en segundo plano. Sus demás atajos y la entrada de texto permanecen en esa superficie;
Console no intercepta comandos escritos, texto en composición ni eventos de teclado ya gestionados.
Los diálogos suspenden los comandos en segundo plano. Un espacio de trabajo de Archivos o SSH retenido y oculto
no puede ejecutar atajos de otra página.

La paleta de comandos usa `CommandPalette` de Prism; el comportamiento compartido de tablas y búsqueda
proviene de `TableViewport` y `SearchInput` de Prism. Las nuevas secciones de Console deben usar
estas primitivas y `data-keyboard-region` para las regiones relevantes. Los botones existentes
de búsqueda y actualización pueden exponer `data-console-command`; los espacios de trabajo especializados
registran acciones contextuales con `useConsoleActions`, habilitadas solo mientras son visibles.
Evita instalar otro receptor global de keydown. Mantén la función de retorno de cada comando
compartida con su control de puntero y vuelve a comprobar los permisos en el límite RPC.

## Evidencia de dependencias en la topología {#dependency-evidence-in-topology}

Topology combina el estado medido de procesos y contenedores con las relaciones configuradas.
`OmnitronProject.getTopology` utiliza las mismas definiciones de aplicación, el mismo resolvedor de infraestructura,
la misma precedencia de entorno y las mismas referencias de bóveda del stack que el generador de lanzamientos.
Los diagnósticos de solo lectura emplean metadatos de arranque capturados y archivos de configuración;
nunca importan los scripts de arranque ni compilan el código fuente de las aplicaciones. Los metadatos
se conservan entre transferencias del backend. Cuando no hay ninguna declaración capturada disponible,
se siguen mostrando las dependencias de archivos y de entorno y la cobertura se marca como incompleta.
Extrae los puntos de enlace de bases de datos, Redis, S3 y servicios declarados, además de `dependsOn`.
No se requiere ninguna configuración de gráfico aparte. Los servicios compartidos reciben enlaces de
cada consumidor; los puntos de enlace externos son nodos separados con estado **configured / unknown**
hasta que exista evidencia independiente en tiempo de ejecución.
Un punto de enlace de bucle local puede coincidir con un contenedor compartido en otro proyecto del
mismo demonio cuando su servicio y puerto publicado identifican exactamente a un proveedor.
Las direcciones de bucle local remotas permanecen en su nodo físico; las coincidencias ambiguas siguen siendo
puntos de enlace configurados. La vista del sistema limita las advertencias de cobertura específicas de aplicaciones a
las aplicaciones que muestra, mientras que las vistas de proyecto conservan la cobertura de su stack.

Selecciona un nodo y abre **Connections** para inspeccionar proveedores, consumidores y las
claves de configuración que establecen cada relación. Las flechas apuntan del consumidor al
proveedor; los enlaces de propiedad indican **Provisioned for**. Los enlaces de dependencia discontinuos describen
configuración, no tráfico medido. La información de usuario, las rutas de URL, los parámetros de consulta, los hashes
y las credenciales nunca entran en esta respuesta de topología. Las definiciones faltantes o la
falta de soporte del backend producen un mensaje de datos incompletos en lugar de un
gráfico vacío aparentemente completo.

El espacio de trabajo del sistema combina las aplicaciones y contenedores de este demonio con observaciones
remotas de stacks entre proyectos; un espacio de trabajo de proyecto acota ese inventario. Esto no es una traza de paquetes:
no se infieren conexiones arbitrarias creadas únicamente dentro del código de la aplicación, y la configuración
actual puede diferir de la de un proceso que aún no se ha reiniciado. Un contenedor en verde
confirma su salud informada, no la conexión de cada consumidor con él.

La CLI devuelve la misma evidencia:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Los carriles de consumidor/proveedor dejan espacio para los enlaces y se reordenan en una columna en pantallas
estrechas. Seleccionar un nodo resalta sus conexiones; el inspector también ofrece
una representación textual. El plano de control aparece una sola vez como el espacio de trabajo del sistema,
no como un proyecto de aplicación vacío. La identidad del paquete lo distingue de una aplicación
de usuario que por casualidad se llame `omnitron`.

## Stack tecnológico {#tech-stack}

| Capa | Elección |
| ----- | ------ |
| Framework | React 19 |
| Compilación | Vite 8 con `@vitejs/plugin-react-swc` |
| Enrutamiento | `react-router-dom` 7 |
| Componentes de interfaz | `@mui/material` (Emotion), con componentes seleccionados de `@omnitron-dev/prism` |
| Cliente RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) sobre HTTP + WebSocket |
| Gráficos | `Chart` / `useChart` de Prism (ApexCharts con carga diferida) |
| Grafos | `@xyflow/react` v13 (topología, grafos de dependencias) |
| Estado | Almacenes de `zustand` en `src/stores/` |
| División de código | `React.lazy()` por página; xterm se carga con SSH; los componentes de Prism usan subrutas explícitas |

## Estructura del sistema de archivos {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — archivos estáticos distribuidos tal cual
- `src/`
  - `main.tsx` — punto de entrada
  - `app.tsx` — raíz <App/>
  - `routes/` — definición de rutas
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — secciones de Console con carga diferida
  - `components/` — bloques de construcción de interfaz compartidos
  - `hooks/` — hooks personalizados de React
  - `netron/` — cliente Netron y enlaces tipados de servicios del demonio
  - `auth/` — sesión, permisos efectivos y acceso a páginas
  - `stores/` — almacenes de estado de zustand
  - `assets/` — iconos
  - `utils/`
  - `stubs/` — stubs de fs/path para módulos integrados de Node incluidos por Prism
:::

## Mapa de rutas {#route-map}

La barra lateral y la paleta de comandos usan los mismos destinos, permisos y cinco
grupos de tareas (**Espacio de trabajo**, **Entrega**, **Observabilidad**, **Infraestructura**
y **Administración**). La cabecera incluye un activador etiquetado **Comandos**
(`Ctrl/Cmd+K`) y un menú **Cuenta** que muestra tu nombre de usuario y rol, opciones
explícitas de tema (**Claro**, **Oscuro**, **Usar tema del sistema**), **Atajos de teclado**
y **Cerrar sesión**. El demonio comprueba cada lectura o acción cuando la consola la invoca.
Tras iniciar sesión, abre un recurso mediante su espacio de trabajo y nombre público. Las
direcciones no válidas o no autorizadas muestran un aviso de no disponibilidad con un enlace
directo a la primera página de destino accesible sin volver a ejecutar consultas denegadas;
los marcadores guardados validan los permisos y los stacks existentes antes de navegar.

| Dónde | Secciones | URL de ejemplo |
| --- | --- | --- |
| Sistema | Proyectos, Nodos, Copias de seguridad, Espacio de trabajo SSH, Archivos, Trazas, Alertas, Acceso, Auditoría, Sistema, Ajustes y Recuperación de propietario | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proyecto | Aplicaciones y Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Resumen, Agent Studio, Flujos, Versiones, Despliegues, Pipelines, Registros, Métricas, Topología, Contenedores y Constructor de paneles | `/` y `/projects/reports`, `/flows` y `/projects/reports/flows`, `/metrics` y `/projects/reports/metrics?stack=dev` |

Una aplicación de proyecto local se abre en la sección **Aplicaciones** de su proyecto. Un despliegue remoto abre el stack que lo reporta. Un proceso independiente pertenece al controlador y puede inspeccionarse desde **Resumen** del sistema. El permiso de una cuenta para inspeccionar un proceso y su permiso para iniciarlo o detenerlo se comprueban por separado.

## Página por página {#page-by-page}

### Resumen {#dashboard}

Elige un proyecto y un stack para ver sus aplicaciones, incluidas las observadas en un
nodo remoto. En el espacio de trabajo del sistema, el inventario abarca los procesos de
este demonio, agrupados por proyecto registrado en filas desplegables **Por proyecto**
(que muestran recuentos de incidencias por proyecto y totales en línea, con un grupo
separado **Procesos sin asignar**) y un selector **Lista** para comparar cada aplicación
lado a lado según su uso de recursos. Al volver desde una página de detalles de aplicación
se restauran el espacio de trabajo, la fila, la búsqueda/filtros, el modo de vista y los
grupos contraídos.
El resumen contabiliza las aplicaciones en línea y los stacks en ejecución, y suma la CPU y
la memoria residente reportadas para la selección.

Lee **Proceso** y **Estado** de forma conjunta. Una aplicación puede estar en línea mientras
su sonda de salud está fallando. **Estado desconocido** significa que el controlador no tiene
observación. Los fallos confirmados y las aplicaciones degradadas aparecen primero. Usa el
campo de búsqueda de aplicaciones (**Filtrar aplicaciones**, Escape borra el texto manteniendo
el foco) junto con **Requiere atención** para acotar la tabla. Las aplicaciones detenidas
ocultan los valores ficticios en cero de CPU, memoria, tiempo de actividad y reinicios;
**Distribución de recursos** cubre únicamente aplicaciones en línea. Si la URL selecciona un
stack que ya no existe en el proyecto, Resumen muestra una advertencia con **Ver todos los stacks**.
**Métricas** también está enlazado directamente desde el espacio de trabajo del sistema. Con
el acceso adecuado, un nombre local abre esa aplicación y un nombre remoto abre el stack que
la reportó.

Expande **Distribución de recursos** para comparar las seis lecturas más altas de CPU o memoria
en la selección. A partir de Console 0.4.13, el título y el chevrón comparten un único control
desplegable. Los usuarios de teclado pueden enfocarlo con Tab y alternarlo con Enter o Espacio.
La escala sigue la lectura más alta. La CPU puede superar el 100% cuando hay varios núcleos en
uso. Una actualización fallida identifica el origen y conserva las últimas lecturas disponibles.
Antes de la primera lectura correcta del inventario, la consola muestra el error y ofrece
**Reintentar**. El sondeo periódico se pausa cuando la pestaña está oculta.

### Lista y detalle de aplicaciones {#apps-list--detail}

Abre **Aplicaciones** en un proyecto. Cada fila identifica un despliegue y su stack, estado del proceso, salud observada, instancias, PID, tiempo de actividad, CPU y memoria. Busca por nombre de aplicación o de stack, o filtra por estado del proceso. Al borrar esos filtros se restablece el inventario dentro del stack seleccionado.

Para una aplicación local, **Resumen** muestra sus mediciones de proceso, grupos de procesos declarados, estado de compilación en observación (**Observación desactivada**, **Observación sin confirmar**, intento de compilación frente a generación aceptada y **Última actualización fallida vista aquí** tras la recuperación) y comprobaciones de salud. **Registros** muestra sus entradas de registro y filtros de nivel, abriéndose directamente para el entorno de ejecución seleccionado y manteniendo tus filtros de lista anteriores al regresar. **Métricas** carga su historial al abrirse. Los operadores con los permisos correspondientes pueden iniciar una aplicación detenida, reiniciar o detener una en ejecución o actualizar las observaciones. Una protección compartida de comandos pendientes en la pestaña abarca **Aplicaciones**, el detalle de la aplicación y **Topología** (manteniendo un bloqueo en curso por identificador para que clics concurrentes sobre un proceso no puedan duplicar comandos, y exigiendo una nueva generación de lanzamiento —no solo un cambio de PID— para confirmar **Reiniciar**); los errores permanecen acotados a ese proyecto, stack e identificador. Si un comando agota el tiempo de espera o pierde su confirmación RPC, la consola aconseja comprobar el proceso antes de reintentar y actualiza el inventario en lugar de informar el fallo como una certeza. Las acciones de ciclo de vida remotas pertenecen al stack de destino.

### Stacks {#stacks}

**Stacks** muestra tarjetas para el ámbito actual, incluyendo estado de ejecución, aplicaciones
en línea y configuradas, y recuento de nodos.

Abre un stack para inspeccionar su entorno de ejecución. El resumen muestra disponibilidad, cobertura
(incluido `X/Y nodes observed` cuando el inventario de aplicaciones es parcial),
estado de replicación (marcando `Check replication on N node(s)` cuando un nodo
reporta gravedad o un último error incluso con una cola actual) y cualquier fallo
observado o problema de preservación (`Not ready`). **Entorno de ejecución** lista aplicaciones e
infraestructura junto con un selector **Detalles del proceso** que mantiene ocultas las columnas de PID,
tiempo de actividad e instancia única hasta que se soliciten. **Versiones e historial**
carga la evidencia de lanzamiento y los resultados registrados de forma diferida al abrirse y sondea el estado
de la versión solo mientras está activo. **Configuración** muestra la declaración y la política de
infraestructura. Para un operador con un cambio permitido, esta pestaña es **Configuración y acciones**.
Iniciar, desplegar y detener usan las rutas normales de revisión y autorización.

Un stack con una detención firmada confirmada ofrece **Reanudar aplicaciones instaladas** a los operadores. La página de detalle muestra el recibo de cada objetivo, las aplicaciones confirmadas y el motivo del fallo. Tras una recuperación parcial o un recibo heredado, **Revisar nueva detención…** abre el inventario para una nueva revisión. Consulta [Reanudar aplicaciones instaladas](./projects.md#resume-installed-applications).

**Diagnosticar**, en una tarjeta de stack o en su página de detalle, abre un informe de
preparación bajo demanda. Es independiente de Iniciar: nunca aprovisiona servicios, inicia
aplicaciones, ejecuta comandos de salud de contenedores ni aplica migraciones. El indicador de
progreso aparece de inmediato; los resultados incluyen hora de observación, motivos individuales y
próximas acciones. **Requiere atención** oculta las comprobaciones verificadas. Una actualización
fallida conserva el informe anterior y lo marca como obsoleto.

El informe distingue entre **Verificado**, **Cambio planificado**, **Bloqueado** y
**No verificado**. Un contenedor de PostgreSQL ausente puede ser una creación planificada;
un nombre perteneciente a otro stack o un puerto ocupado es un bloqueador. Las imágenes faltantes
requieren una descarga; los volúmenes con nombre faltantes arrancarán vacíos. Los montajes bind
faltantes bloquean el arranque en lugar de tratarse como un directorio de configuración vacío utilizable.

El diagnóstico de solo lectura usa las declaraciones de arranque guardadas y la configuración
estática actual de la aplicación. Las declaraciones faltantes o modificadas permanecen sin verificar.
Los administradores pueden usar **Actualizar declaraciones…**, que importa explícitamente código de
proyecto de confianza en procesos aislados, y luego repetir el diagnóstico. Este es un permiso
independiente respecto a ver el informe.

La primera implementación comprueba los requisitos previos locales de Docker. Para stacks remotos,
valida la configuración y la ubicación, pero deja explícitamente sin verificar los requisitos
previos del host de destino; nunca usa el Docker de esta estación de trabajo como evidencia para
un nodo remoto. Usa los diagnósticos de Nodos y `omnitron infra inspect project/stack`
para obtener la evidencia complementaria de RPC y de servicios del host. Las credenciales de base
de datos, el esquema, las migraciones y el arranque exitoso de la aplicación quedan fuera de esta comprobación.

Las proporciones de stacks y aplicaciones significan **en ejecución / configurados** y **despliegues
en línea / configurados**, respectivamente. Un proyecto con un stack remoto en ejecución
y un stack local detenido muestra `1/2 stacks`, y seis aplicaciones declaradas en ambos
stacks muestran `6/12 apps`. Seleccionar solo el stack local da `0/1` y `0/6`.
El pie de página y el panel leen stacks y aplicaciones de la misma respuesta de inventario;
las respuestas tardías no pueden reemplazar los contadores de otro espacio de trabajo. Las observaciones
fallidas conservan sus recuentos con una marca de obsoleto. El menú de espacio de trabajo muestra los
totales de stacks configurados para proyectos inactivos en lugar de presentar un estado no observado como activo.

La tarjeta de versión de un stack local etiqueta su elección duradera como **Versión para el próximo inicio**. Abre **Desplegar
versión…** para comprobar una versión. **Preparar versión** verifica sus archivos antes de una
ventana de mantenimiento. Si las declaraciones del candidato faltan o están obsoletas, un
administrador puede elegir **Actualizar declaraciones…** para esa versión y stack.
El diálogo vuelve a comprobar la admisión tras la captura. **Inspeccionar stack** abre el
objetivo cuando sus procesos actuales deben detenerse.
Tras una detención confirmada, **Desplegar** inicia el código seleccionado. Para evitar inicios
duplicados o reintentos accidentales mientras un inicio está en curso, el diálogo de despliegue
de versión combina una referencia de envío síncrona con un marcador `sessionStorage` por pestaña y por
operador (`omnitron.submitted.*`) y muestra un temporizador transcurrido en vivo (`role="timer"` con
`aria-live="off"`, anunciando etapas inciertas mediante `aria-valuetext`). Cuando un inicio devuelve
`outcome.state === 'unconfirmed'`, el diálogo registra un `DeploymentObservation` vinculado al `review.digest`
de 64 caracteres hexadecimales, `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` y `manifestSha256`,
sondea el estado del stack cada 5 segundos y ofrece **Comprobar estado del lanzamiento** para verificar
el stack en ejecución sin volver a enviar el inicio. Los commits de sonda de recuperación posteriores a
la escritura aceptan OID de Git completos en minúsculas (SHA-1 de 40 caracteres o SHA-256 de 64 caracteres), y
tanto el **Filtro de stack** de la cabecera como los campos de recuperación usan alturas y espaciado
escalados con `rem` para que las etiquetas permanezcan sin recortes al 200% del tamaño de texto del navegador. **Usar árbol de trabajo…**
aparece en stacks locales detenidos que permiten lanzamientos desde código fuente. Inicia el stack
desde su directorio registrado y cambia la elección para futuros reinicios.

En **Revisar detención…**, activa **Mantener infraestructura** para detener solo las
aplicaciones. La confirmación pasa a ser **Detener aplicaciones**, y el inventario
etiqueta los recursos retenidos como **Contenedores conservados**. Con la opción desactivada,
**Detener stack** elimina los **Contenedores a eliminar** listados tras la salida de la aplicación.
Cambiar de modo descarta la revisión anterior y obtiene un nuevo resumen criptográfico; la confirmación
permanece deshabilitada mientras la revisión de reemplazo está cargando, incompleta o no soportada
por el controlador. Un visor puede inspeccionar el mismo inventario pero no puede ejecutar ninguna de
las detenciones. Los contenedores retenidos siguen visibles en los diagnósticos de ejecución incluso cuando el estado
de la aplicación es **Detenida**. Ningún modo borra la versión seleccionada, y ambos deshabilitan
la reanudación automática de aplicaciones hasta un inicio explícito.

El ID seleccionado es la intención de lanzamiento. La salud actual de la aplicación y cualquier evidencia
de versión del propietario describen la ejecución real. Un registro de transferencia o un ID
seleccionado por sí solos no pueden establecer que cada proceso en ejecución cargó esa versión.
Consulta [Fijar un stack local](./releases.md#pin-a-local-stack) para conocer los límites de la CLI y de
recuperación de datos.

### Registros {#logs}

El visor global incluye registros de aplicaciones locales y replicados. Selecciona un identificador exacto de aplicación y, de forma opcional, un nodo remoto registrado. El valor predeterminado sigue siendo el registro del daemon; al elegir **Todas las aplicaciones** se elimina ese filtro de aplicación.

**Nodos → Diagnóstico → En ejecución en este nodo → Registros** traslada tanto la aplicación como el nodo del registro a `/logs?app=…&node=…`. Esto funciona para aplicaciones cuyo proyecto de producción no está registrado en la máquina local. El mismo diagnóstico muestra el veredicto de estado de salud de cada aplicación y sus comprobaciones individuales por separado del estado de su proceso: un proceso en línea puede seguir teniendo una cola de correo en mal estado.

El diagnóstico informa sobre el transporte RPC, la autenticación, la vigencia del latido y los tiempos de reintento por separado de la cola pendiente de replicación y las confirmaciones. Los fallos de lectura conservan su causa en lugar de aparecer como una cola vacía o un nodo sin examinar. Las reparaciones históricas muestran recuentos separados de elementos verificados y restaurados; un diario de reconciliación ilegible permanece como una advertencia. La misma interpretación está disponible mediante `omnitron node check <id>`; consulta [diagnóstico operativo](./diagnostics.md#rpc-connection-and-replication).

El diagnóstico separa el canal de replicación de la retransmisión opcional de telemetría. Cada nodo actualizado expone su observación de retransmisión: un controlador puede informar de un agregador de base de datos local; un worker informa explícitamente **no aplicable** y apunta a la replicación duradera. Un endpoint ausente en un backend anterior permanece como **no disponible**, al igual que los errores de autenticación y conectividad. La CLI y la Consola interpretan el mismo contrato; la ausencia nunca se convierte en una lectura inventada de estado saludable o de cero pérdidas.

El modo en vivo consulta periódicamente `OmnitronLogs.streamLogs`; los rangos de tiempo y las páginas anteriores usan `queryLogs`. Ambos aplican los mismos filtros de nodo, aplicación, nivel y etiquetas. La paginación del historial congela tanto el límite `from` como el límite `to` y vuelve a leer la fila límite en cada página; si el historial se desplaza bajo el cursor, la Consola te solicita actualizar en lugar de omitir o duplicar entradas. Al limpiar los filtros se conservan los parámetros de URL del proyecto y del stack seleccionados. La búsqueda por aplicación, nodo y mensaje permanece visible. **Filtros** despliega las etiquetas, los niveles, los rangos de tiempo y el comando CLI copiable; su contador muestra los grupos de filtros avanzados activos incluso cuando está contraído. Contraer este panel no restablece la consulta. Los mensajes ocupan una línea independiente en pantallas estrechas y se expanden con Enter, Espacio o un puntero, incluidas las entradas sin metadatos estructurados. Los colores de texto y gravedad siguen el tema claro u oscuro activo.
La búsqueda coincide con texto literal del mensaje en los registros almacenados. El filtro de nivel coincide exactamente con cada nivel seleccionado en las vistas en vivo e histórica. Elige `unknown` para encontrar mensajes cuyo origen no proporcionó una gravedad reconocible. Para la misma selección en un nodo remoto, usa `omnitron logs <app> --node <node> --level unknown`. Un filtro CLI jerárquico como `--level warn` también incluye gravedades superiores. Expande una fila para inspeccionar su nodo de origen, sus metadatos estructurados y —cuando haya un `traceId` presente— saltar directamente a esa traza distribuida en **Trazas** sin perder los filtros de registro.

El control de copia proporciona `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` para el ámbito de aplicación y nodo seleccionado. Los filtros de búsqueda, nivel y tiempo no se incluyen en ese comando base; la opción `--grep` de la CLI es una expresión regular. Usa **Limpiar filtros** para borrar los filtros de registro activos sin perder el espacio de trabajo seleccionado.

Los administradores cuyo rol incluya `OmnitronTelemetry.previewReset` y `OmnitronTelemetry.resetHistory` también ven **Restablecer historial** en **Registros**. La confirmación utiliza `ReviewDialog` de Prism con una frase de confirmación escrita (`RESET LOGS` o `RESET BOTH`) y ofrece **Comprobar registro de auditoría** si se pierde la respuesta de confirmación, en correspondencia con [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Métricas {#metrics}

**Métricas** utiliza gráficos de Prism para la CPU y la memoria residente, con ventanas de 5 minutos, 15 minutos y 1 hora. Los intervalos corresponden a promedios de 10 segundos, 30 segundos y 1 minuto respectivamente. Las etiquetas de tiempo utilizan la zona horaria local del navegador; los valores en bytes usan unidades binarias (KiB, MiB, GiB). La CPU no está limitada al 100 %.

En el espacio de trabajo del sistema, las tarjetas resumen los procesos del controlador. En un proyecto, cuentan las aplicaciones de sus stacks seleccionados, utilizando el mismo inventario que **Aplicaciones**. Los historiales conservan la identidad de la métrica, la aplicación y el nodo informante. Los alias de stacks remotos se resuelven a partir de los despliegues de stacks y el registro de nodos; un nombre de aplicación coincidente en otra máquina no se incluye. Los totales de aplicación son el valor predeterminado; las líneas de procesos secundarios son opcionales y no deben sumarse a los totales principales.

- Selecciona una etiqueta de serie con el puntero o el teclado para ocultarla o mostrarla, y compara directamente orígenes de CPU y memoria etiquetados (incluidas lecturas compactas accesibles en pantallas móviles).
- **Datos** abre una tabla desplazable con el teclado con el último valor, la media, el pico, el recuento de muestras y la hora de la última muestra. La media y el pico describen los intervalos devueltos, no extremos sin procesar a nivel de evento.
- Los intervalos faltantes interrumpen la línea. Una ventana vacía y una consulta fallida tienen estados diferentes; las actualizaciones fallidas conservan el gráfico anterior con una advertencia visible. El diagnóstico de almacenamiento también separa la limitación intencionada de archivado bajo presión de disco (`sampledOut`, mostrada en el detalle de estado sin advertencia) de las pérdidas por desbordamiento del búfer (`droppedSamples`).
- **En vivo** controla el sondeo cada 10 segundos. La actualización manual sigue disponible. Cambiar el ámbito o la ventana carga esa selección una vez incluso cuando **En vivo** está en pausa.
- La ingesta de registros abarca explícitamente todo el daemon. El panel opcional **Almacén de registros** muestra recuentos acumulados para todos los proyectos, con independencia de la ventana de tiempo seleccionada. Su análisis del almacén solo se ejecuta mientras está expandido, como máximo una vez por minuto de forma automática.
- Los administradores con `OmnitronTelemetry.previewReset` y `OmnitronTelemetry.resetHistory` pueden abrir **Restablecer historial** desde **Métricas** para previsualizar y truncar el historial de métricas del controlador (`RESET METRICS` o `RESET BOTH` en `ReviewDialog`), con **Comprobar registro de auditoría** disponible si la respuesta es desconocida.

Usa el [Generador de paneles](#dashboard-builder) en cualquiera de los espacios de trabajo para componer paneles. **Métricas** y el **Generador de paneles** comparten un único lector de historial, por lo que cambiar el rango de tiempo no vuelve a obtener el inventario de procesos, los recuentos de registros ni el estado del almacenamiento.

### Topología {#topology}

La acción **Espacio de trabajo** abre el [editor de objetivos](./topology.md): borradores versionados, validación de ubicación, el panel **Capacidad de réplicas** (con **Agregar réplicas al borrador** cuando se declara `capacity` en el stack), evidencia de conexiones y aceptación revisada. Los objetivos aceptados están separados de la configuración de despliegue y reinicio; el editor no ejecuta migraciones en tiempo de ejecución.

`/topology` es un diagrama de despliegue construido a partir de `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` y `OmnitronInfra.listContainers`. Muestra las máquinas, las aplicaciones, los servicios aprovisionados y la puerta de enlace del stack seleccionado. Las aristas representan la propiedad o las dependencias de servicio declaradas, no el tráfico de red observado. Una lectura incompleta se etiqueta explícitamente.

El grafo se abre a una escala legible (100 % cuando cabe una tarjeta), en lugar de encoger todo el despliegue en la ventana. Las tarjetas compactas de Prism muestran un nombre, el estado y las lecturas clave; las listas de procesos, los identificadores de imagen y la configuración completa permanecen en el inspector. Los grafos de dependencias usan carriles de consumidor/proveedor con un canal de enrutamiento despejado; en pantallas estrechas pasan a ser una sola columna. Los grafos sin evidencia de dependencias utilizan una cuadrícula compacta. El inspector de Conexiones explica la evidencia de cada enlace.

La barra de herramientas ofrece búsqueda de nodos, vistas de grafo y de lista, zoom, bloqueo de ubicación, pantalla completa y actualización. **Ajustar grafo** muestra todos los nodos. Haz clic en el porcentaje para volver a una escala legible. Arrastra el lienzo para desplazarte, pellizca para hacer zoom o mantén pulsada la tecla Ctrl/Command mientras desplazas la rueda para hacer zoom. Cuando el lienzo tiene el foco, las teclas de flecha desplazan la vista, `+` y `-` ajustan el zoom, `0` ajusta el grafo y `1` restaura una vista legible. El minimapa tiene un margen interior alrededor de su ventana gráfica y aparece cuando el lienzo tiene suficiente espacio, incluso cuando hay un inspector abierto.

Arrastra una tarjeta para reposicionarla. Una tarjeta con el foco se mueve con las teclas de flecha. Mantén pulsada la tecla Shift para moverla más distancia. **Bloquear posiciones de nodos** evita movimientos accidentales. Las ubicaciones persisten entre sondeos y recargas en este navegador para el proyecto y stack seleccionados. **Organizar nodos** borra esas ubicaciones y restaura la disposición adaptativa. Buscar o seleccionar un nodo lo trae a la vista a una escala legible. Mover una tarjeta cambia únicamente su posición en el mapa.

Los enlaces declarados utilizan puertos distintos y se curvan alrededor de las tarjetas intermedias. Las dependencias compartidas usan pistas separadas. Las conexiones entre tarjetas de la misma columna utilizan el espacio libre junto a ellas. Los lienzos anchos colocan los grupos de despliegue uno al lado del otro. Las pantallas estrechas presentan una columna. Selecciona un nodo para resaltar sus enlaces inmediatos o elige **Enfocar enlaces** para aislarlos. Abre **Conexiones** para ver la evidencia registrada. Si una tarjeta bloquea una ruta, su relación sigue estando disponible en esta lista.

Al seleccionar un nodo se abre un inspector junto al grafo en ventanas anchas y una hoja modal en ventanas estrechas. Las pestañas de Prism ofrecen las vistas disponibles de resumen, conexiones, configuración, métricas y registros. El historial de CPU y memoria de las aplicaciones locales proviene del servicio de métricas, no de muestras inventadas al abrir el panel. Las lecturas se actualizan con el sondeo; cambiar el ámbito borra la selección anterior. La capacidad desconocida del host no se representa como un indicador gráfico. Los controles locales del ciclo de vida siguen los permisos de la Consola; las aplicaciones remotas siguen gestionándose a través de su stack propietario.

### Contenedores {#containers}

`/containers` en el espacio de trabajo de Omnitron muestra el inventario de Docker de este controlador, incluidos los contenedores del plano de control y los no asignados. En un proyecto, **Todos los stacks** muestra los contenedores locales propiedad de ese proyecto y enlaza con sus stacks remotos. La selección de un stack local restringe la tabla a sus etiquetas de propiedad registradas. **Total local** cuenta las filas en ese ámbito.

Seleccionar un stack remoto o de clúster muestra la infraestructura de solo lectura agrupada por nodo, con las mismas observaciones que la página de detalle del stack. Cada fila disponible muestra el servicio y el contenedor, con sus puertos reportados, ciclo de vida, salud y configuración. Un nodo puede informar de un inventario vacío. Un inventario no disponible muestra su cobertura y cualquier motivo reportado. Expande **Servicios configurados** para inspeccionar declaraciones cuyo estado en tiempo de ejecución aún no se ha observado.

El acceso directo carga las ubicaciones de stack faltantes a través del almacén de proyectos compartido. Las ubicaciones desconocidas muestran un estado de carga; las lecturas fallidas explican el fallo y ofrecen Reintentar. La página nunca trata los metadatos de stack no disponibles como prueba de que no existen stacks remotos. La barra de estado controla la actualización continua y los lectores concurrentes comparten una sola solicitud.

El inventario muestra el estado observado, la imagen, la salud, los puertos publicados y el ámbito. **No reportado** no determina la salud, y **No listo** inspecciona la última sonda nativa del contenedor (`probeIssue`) de forma independiente de la salud agregada de Docker. Abre **Comprobar espacio** para inspeccionar los márgenes de volumen del host, los límites de escritura de MinIO (con protecciones contra instantáneas caducadas para que no se puedan reutilizar estimaciones obsoletas) y las reservas por lotes de almacenamiento activas o en pausa. Inspecciona los registros desde una fila. Iniciar, detener, eliminar y cargar registros vinculan cada mutación al ID de Docker exacto del contenedor revisado (`expectedContainerId`), muestran el progreso en el contenedor afectado, reconcilian las respuestas no confirmadas entre actualizaciones y evitan acciones duplicadas concurrentes para que un clic obsoleto no pueda actuar sobre un contenedor recreado. Tras una solicitud de ciclo de vida, la Consola actualiza el inventario observado antes de habilitar otra acción. Un tiempo de espera agotado o un RPC desconectado significa que la confirmación no está disponible: es posible que la operación ya se haya completado. La Consola muestra esa incertidumbre y nunca vuelve a reproducir la mutación automáticamente. Si la actualización también falla, la tabla conserva el último inventario con un error de lectura separado; inspecciona el estado actual antes de reintentar. Otros fallos conservan el motivo reportado. Las acciones del ciclo de vida siguen obedeciendo los roles y la propiedad. Un indicador **Solo lectura** explica las restricciones del clúster o de la plataforma; enfócalo para inspeccionar el motivo.

### Despliegues {#deployments}

Abra **Despliegues** en el espacio de trabajo del sistema para ver las transferencias y los inicios registrados en los distintos proyectos. Elija un proyecto o stack para filtrar la tabla. Un stack registrado con un propietario conocido enlaza al stack de ese proyecto. Abra **Stacks** para inspeccionar su estado actual, **Releases** para seleccionar una compilación o **Auditoría** para ver el historial completo de eventos.

La tabla predeterminada muestra el último inicio registrado por cada stack, incluidos su origen, actor y release cuando están registrados. No demuestra qué se está ejecutando en este momento. La tabla separada de aplicaciones heredadas conserva registros más antiguos, cuyas etiquetas de versión solicitadas y estados de éxito no establecían un despliegue de artefacto. Su antigua ruta de mutación está deshabilitada tanto en RPC como en Console; utilice el flujo de trabajo de release/stack para desplegar o volver a una versión anterior.

Las observaciones de transferencia siguen al proyecto y al stack seleccionados, incluidas las configuraciones importadas. Cada fila muestra el nodo, la aplicación, la última fase y el mensaje de diagnóstico. **Detalles de transferencia** expone el ID de operación, la hora de observación y cualquier ID de release. Una observación obsoleta o interrumpida indica que se desconoce si se completó. Los controladores anteriores pueden devolver observaciones sin atribución, que cuentan con una lista desplegable independiente. La página solicita únicamente las vistas permitidas para el usuario actual. La CLI expone las mismas observaciones mediante `omnitron stack progress`.

### Alertas {#alerts}

Abra **Alertas** en la navegación global para ver las alertas de todos los espacios de trabajo. Cuando la barra de estado muestre un recuento de alertas activas, selecciónelo para ir directamente a **Alertas activas** en `/alerts#firing`. Esto también funciona desde un espacio de trabajo de proyecto. El enlace de la barra de estado requiere permiso para leer el resumen de alertas, las alertas activas y las reglas.

Las notificaciones de escritorio y sonido utilizan el permiso de lectura de alertas activas. La primera lectura correcta registra lo que ya está activo. Las alertas posteriores con una gravedad igual o superior a la seleccionada en **Configuración** pueden notificarle desde cualquier página, incluida una pestaña en segundo plano. Revocar el acceso o cerrar sesión descarta las lecturas pendientes. Una sesión recién autorizada comienza con su propia lista de alertas activas.

La lista activa muestra hasta las 100 alertas activadas más recientes, con su gravedad, mensaje y hora de activación. Una alerta reconocida permanece en la lista hasta que se resuelve. Si las alertas se despejan antes de que abra el enlace, la sección muestra que no hay alertas activas. Reconocer una alerta y editar su regla requieren cada una el permiso correspondiente; las actualizaciones y eliminaciones de reglas pasan un `expectedRevision` optimista para que las ediciones simultáneas fallen limpiamente en lugar de sobrescribirse entre sí de forma silenciosa.

Un cajón unificado de **Notificaciones** (construido con `NotificationCenter` de Prism) combina las notificaciones de alertas y flujos en un único canal y sincroniza los recibos de lectura privados por cuenta entre pestañas mediante `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` y el evento push `daemon.inbox_changed`. Los cuadros de diálogo de revisión utilizan `ReviewDialog` de Prism para que los encabezados y las acciones de confirmación permanezcan visibles al desplazarse por inventarios extensos.

### Pipelines {#pipelines}

Abra **Pipelines** para editar definiciones y **Ejecuciones** para inspeccionar los pasos de una ejecución registrada. El espacio de trabajo seleccionado filtra las definiciones por sus destinos actuales y las ejecuciones por los destinos guardados en el momento de la admisión; puede buscar ejecuciones directamente e inspeccionar el nombre de automatización original de cada ejecución junto con su ámbito de destino. Una definición con destinos en varios stacks aparece en cada espacio de trabajo coincidente. Un recibo heredado que solo tiene un proyecto aparece en **Todos los stacks** para ese proyecto. Las lecturas fallidas en páginas posteriores conservan el valor actual de `page` en `AdminDataTable` para que **Página anterior** siga siendo accesible.

**Cancelar ejecución** muestra un aviso previo a la cancelación que recuerda a los operadores que un proceso remoto puede continuar tras la cancelación y que esta no deshace los cambios remotos. Si la respuesta RPC de cancelación se pierde o falla, Console actualiza el ID de ejecución y el pipeline originales (sin reintentar nunca la cancelación automáticamente) y muestra el estado observado o la falta de disponibilidad junto con una advertencia para comprobar el trabajo remoto en el nodo. Tanto las filas del historial de ejecuciones (incluso sin acceso a los detalles) como los detalles de ejecución muestran una advertencia de comprobación del trabajo remoto para las ejecuciones en estado `cancelling`, `cancelled` e `interrupted`. Las ejecuciones con algún paso que informe `remoteOutcome === 'unconfirmed'` pasan a estado de advertencia, retienen los recibos de confirmación de compilación y despliegue (mostrando **Sin confirmar** en la actividad de despliegue), excluyen los pasos de compilación no confirmados del último paso de compilación completado y etiquetan los resultados de los pasos (`· Script exited`, `· Remote command exited` o `· Remote command unconfirmed`). Desde una ejecución interrumpida, utilice **Inspeccionar recibos remotos** para comprobar el destino o **Continuar pasos restantes** para reanudar el trabajo revisado. Al cerrar el cajón de detalles de la ejecución, el foco del teclado vuelve al área visible de la tabla del historial de ejecuciones (o al campo de búsqueda) cuando el sondeo en segundo plano elimina la ejecución de un filtro activo, y se omite la animación de deslizamiento bajo `prefers-reduced-motion: reduce`.

### Trazas {#traces}

`/traces` es el visor de trazas distribuidas con ámbito de sistema respaldado por `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` y `OmnitronTraces.getServiceMap`. Navegar desde el `traceId` de una entrada de registro abre y carga directamente las trazas coincidentes en una sola consulta, manteniendo el contexto de navegación. La lista de trazas sondea `queryTraces` cada 15 segundos (pausándose mientras está abierto el diálogo de detalles de la traza, con actualización manual mediante el botón de la barra de herramientas o `R`).

Filtre la lista de trazas recientes (hasta 50 trazas coincidentes, paginadas a 10 filas por página mediante `AdminDataTable`) por **Servicio**, **Operación** y **Duración mín. (ms)**, o restablezca todos los filtros con un solo clic. Al seleccionar una fila de traza se abre un diálogo modal de **Detalles de la traza** que renderiza **`TraceTimeline`**, mostrando el servicio de cada span, la operación, la barra de línea temporal relativa, la duración y la etiqueta de estado `ok` / `error`. Encima de la lista, **Mapa de servicios** está contraído de forma predeterminada detrás de su conmutador; al expandirse, ejecuta su propio sondeo de `getServiceMap` cada 15 segundos y tabula los recuentos de llamadas de origen a destino, la latencia media y el porcentaje de errores (resaltado siempre que `row.errorRate > 0`).

### Nodos {#nodes}

`/nodes`: inventario de nodos de la flota. Por cada nodo:
- Estado, nombre de host y marca de tiempo de última conexión.
- Barra de tiempo de actividad (90 días de segmentos en verde, amarillo y rojo, respaldada por `getUptimeBar`).
- La última hora registrada de comprobación de estado se actualiza junto con el estado del nodo, de forma independiente a la agregación histórica más lenta. Una lectura de historial no disponible mantiene la última evidencia y muestra una advertencia.
- Prueba de conectividad SSH.
- Acciones por nodo: drenar, eliminar, editar.
- Editar el host, el puerto SSH, el usuario o el método de autenticación de un nodo borra cualquier borrador de credenciales SSH introducido y bloquea **Guardar** hasta que se seleccione explícitamente una clave de la lista o una contraseña para el nuevo destino; las claves descubiertas nunca se seleccionan automáticamente. Cambiar el nombre de un nodo mantiene sus credenciales almacenadas. Reemplazar una clave cifrada requiere una nueva frase de contraseña o marcar explícitamente la opción para eliminar la frase de contraseña almacenada. Perder el acceso al descubrimiento de claves borra únicamente los campos de clave y frase de contraseña.
- **Diagnosticar** informa sobre la participación en el clúster, las aplicaciones de nodo en mal estado (haciendo caducar las comprobaciones de disponibilidad obsoletas en lugar de presentar aprobaciones antiguas como actuales) y las operaciones receptoras anunciadas por ese backend; los filtros de nodos en mal estado mantienen el foco mientras se investigan los diagnósticos acotados. La falta de evidencia de participación de un daemon anterior se muestra como desconocida.

En **Nodos → Actualizaciones de backends administrados**, un administrador elige la compilación y el orden de los servidores. **Preparar desde el catálogo del controlador** distribuye un entorno de ejecución sellado coincidente a cada servidor. La preparación devuelve un enlace de inmediato y muestra el progreso de la calificación, un temporizador transcurrido en vivo, chips de **Actual en la comprobación previa** y `preflightSelectionRevision` en **Detalles de propietario y reversión**. Revise el candidato, el propietario y el destino de reversión de cada servidor antes de elegir **Aplicar plan revisado**. Los parámetros de URL `?rollout=` repetidos o en blanco se rechazan con un restablecimiento a **Último despliegue**; una protección por pestaña mediante `sessionStorage` + estado en curso bloquea los clics duplicados de planificación o aplicación mientras se reconcilia, descarta los recibos obsoletos o regresivos (`discardSuperseded`), ofrece controles para **Comprobar estado** y **Seguir solicitud**, y actualiza automáticamente la tabla de nodos una vez que un despliegue alcanza un estado terminal. Los visualizadores pueden volver a abrir el recibo para ver qué se completó y dónde se detuvo la ejecución. Consulte la [entrega de flota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) para obtener detalles sobre la preparación de artefactos, comandos de la CLI y recuperación.

### Copias de seguridad {#backups}

Abra **Infraestructura → Copias de seguridad** (`/backups`, ámbito de sistema) para inspeccionar la cobertura de copias de seguridad, los registros de archivos y los recibos de operaciones sin ejecutar mutaciones. La página requiere al menos uno de los permisos `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` u `OmnitronBackups.listOperations`. Tanto **Copias de seguridad** (`/backups?tab=archives|operations`) como **Configuración** (`/settings?tab=sessions|security|notifications`) admiten URL `?tab=` marcables como favoritos, el historial Atrás/Adelante del navegador y respaldo según permisos; **Configuración** carga las sesiones activas bajo demanda. Cada pestaña se carga de forma independiente al abrirse con un botón manual de **Actualizar** y oculta las filas anteriores si falla una lectura:

- **Cobertura** (`getBackupStatus`): advertencias de pausa de admisión o de operación sin confirmar, programaciones configuradas (próxima ejecución, resultado de la última pasada, fallos y recuentos omitidos y excluidos), exclusiones programadas y cobertura por stack.
- **Archivos** (`listBackups`): tabla con búsqueda por origen, base de datos, bucket o ID de archivo con fecha UTC y tamaño, señalando explícitamente los orígenes heredados sin registrar y el ámbito del cuerpo del objeto.
- **Operaciones** (`listOperations`): recibos de copia de seguridad y restauración pendientes y revisados, incluidos los ID de operación y los estados `Reviewed · outcome still unknown`.

Los registros de archivos mostrados y los nombres de programación proceden del índice del controlador; no verifican la accesibilidad del destino ni demuestran la disponibilidad para restaurar. Utilice [`omnitron backup`](./cli.md#backups) para mutaciones y recuperación operativa.

### Proyectos {#projects}

`/projects` es el registro de proyectos con alcance de sistema, que se actualiza cada 15 segundos mientras la pestaña está visible y se refleja en el selector de espacio de trabajo de la cabecera. Permite buscar proyectos registrados por nombre o ruta; cada tarjeta muestra el nombre visible del proyecto y el identificador de registro, el recuento de stacks activos frente al total de stacks registrados (separando las fuentes de configuración principales e importadas), la ruta absoluta del directorio, los stacks habilitados y la antigüedad del registro; al seleccionar la tarjeta se abre el espacio de trabajo de ese proyecto. Las ediciones de registro protegen contra revisiones obsoletas cuando los metadatos del proyecto cambian de forma concurrente.

Las acciones disponibles siguen los permisos de `OmnitronProject`:

- **Crear proyecto** (`reviewProjectCreation` y `createProject`) — genera la estructura de un proyecto inicial revisado.
- **Agregar proyecto existente** (`addProject`) — registra un directorio de repositorio existente que contiene una configuración de Omnitron (después de previsualizarlo con `omnitron init --existing --check`).
- **Importar stacks** (`importConfiguration`) — adjunta configuraciones de stacks de subdirectorios en el proyecto seleccionado.
- **Configuración del proyecto** (`updateProject`) — actualiza la ruta del repositorio registrado y lista las configuraciones de stacks adjuntas.
- **Eliminar registro** (`removeProject`) — anula el registro del proyecto sin eliminar ningún archivo ni recurso retenido en disco, mostrando los motivos de bloqueo (incluido `runningStacks > 0`) cuando la eliminación está bloqueada.

### Sistema {#system}

Abra `/system` para inspeccionar el host que ejecuta un daemon. **Host** selecciona el daemon conectado o un nodo de malla registrado cuando su rol permite lecturas remotas. El nodo seleccionado y la pestaña de detalle figuran en la URL. Cada lectura identifica el host informante, la hora de recopilación y la duración. **En vivo** consulta cada cinco segundos mientras la pestaña está visible. Páuselo para comparar cifras o use **Actualizar instantánea del sistema** para obtener una observación puntual.

En Omnitron 0.4.15, **Inspeccionar almacenamiento** abre las lecturas de hardware cuando el host seleccionado informa un fallo. En la pestaña **Almacenamiento**, el estado del hardware y la capacidad del sistema de archivos permanecen visibles de forma independiente. Puede ver cuántos miembros del espejo están sincronizados incluso cuando un sistema de archivos tiene abundante espacio libre. Consulte [Diagnosticar un espejo degradado](diagnostics.md#host-storage-health).

El controlador solicita al nodo seleccionado su propia instantánea a través de la malla autenticada. Ambos extremos deben admitir esta lectura. Si un nodo anterior rechaza la credencial de malla, la página indica el nombre del nodo y el permiso que se debe comprobar. Un lector puede seleccionar un nodo. La credencial del nodo solo puede responder por su propio host.

La carga de CPU, la memoria comprometida, el montaje más lleno y el rendimiento de red comparten un resumen compacto. **Resumen** incluye el tiempo de actividad del host y del daemon, la memoria del proceso, la compilación informada y la carga por núcleo expandible. **Almacenamiento** lista todos los montajes informados por utilización con sus bytes disponibles. **Red** lista las interfaces externas informadas con ambas familias de IP y la velocidad del enlace. En los pares actualizados, la tasa agrega las interfaces externas activas una vez que hay muestras disponibles. Los pares más antiguos informan su alcance de muestreo de red original.

Una instantánea parcial indica el nombre de cada recopilador faltante y su motivo. Un par no disponible conserva su propia última observación con una advertencia. Al cambiar de host se borra la lectura anterior. Una instantánea con más de 15 segundos de antigüedad se marca como obsoleta. Un reloj remoto adelantado más de 15 segundos se informa por separado. La CLI y los agentes pueden obtener la misma instantánea con `omnitron --json system --node <id>`.

### Constructor de paneles {#dashboard-builder}

Abra `/dashboard-builder`, seleccione un panel y luego elija **Editar diseño**. **Agregar panel** le permite elegir recuentos de aplicaciones y totales de recursos, historial retenido de CPU o memoria, fallos y reinicios, tiempo de ejecución del controlador o alertas activas. Defina el título, el ancho y, opcionalmente, el nombre exacto de la aplicación. Un panel de aplicación sigue al proyecto y stack seleccionados. Los paneles del controlador identifican su alcance de forma explícita.

Use las opciones de un panel para editarlo, moverlo hacia adelante o hacia atrás (incluidos los movimientos directos con teclado con protección contra conflictos ante ediciones concurrentes del diseño) o eliminarlo. Estas acciones funcionan desde el teclado. Las tarjetas se reorganizan en una sola columna en pantallas estrechas. La acción **Datos** de un gráfico abre las observaciones exactas que lo respaldan. Los gráficos históricos usan muestras retenidas con sus marcas de tiempo originales. Las muestras faltantes dejan huecos. Una fuente no disponible o un permiso faltante aparece en el panel afectado. Una solicitud de alertas fallida no puede convertirse en un recuento de cero.

Con **En vivo** en pausa, al seleccionar otra fuente de datos o ventana de historial se realiza una lectura única. **Actualizar** solicita otra observación.

**Opciones del panel → Configuración** cambia el nombre, el intervalo de actualización y la ventana de historial. **Nuevo panel** inicia un tablero vacío. **Duplicar** crea un diseño independiente. **Exportar diseño** e **Importar diseño** transfieren JSON versionado entre navegadores. Las importaciones validan el diseño y crean un panel separado. Las ediciones de diseño se guardan en este navegador. Si el almacenamiento rechaza una escritura, exporte el diseño de la sesión antes de cerrar. El documento contiene definiciones de paneles y filtros. Las mediciones y los permisos provienen de la consola receptora.

### Configuración {#settings}

`/settings` usa cuatro pestañas de Prism para la cuenta con sesión iniciada y las preferencias de alerta locales del navegador:

- **General** — muestra el perfil de la cuenta actual (nombre de usuario, nombre visible, rol, ID de usuario) junto con la tarjeta **Entorno de ejecución del backend** (`BackendRuntimeCard`).
- **Seguridad** — cambio de contraseña de autoservicio validado en el cliente con `consolePasswordError` antes de llamar a `OmnitronAuth.changePassword`.
- **Sesiones** — lista las sesiones activas de `OmnitronAuth.getActiveSessions`, marca la sesión `current`, revoca sesiones individuales distintas a la actual mediante `OmnitronAuth.signOut` y ofrece **Revocar todas las demás** cuando hay más de otra sesión activa.
- **Notificaciones** — interruptores locales del navegador (`localStorage`) para notificaciones de escritorio (solicitando el permiso `Notification` del navegador al activarlos), alertas sonoras y el umbral mínimo de gravedad (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

La selección de tema (**Claro**, **Oscuro**, **Usar tema del sistema**) se encuentra en el menú **Cuenta** de la cabecera en lugar de una pestaña separada de Configuración.

## Flujo de autenticación {#auth-flow}

```mermaid
sequenceDiagram
  participant U as User
  participant W as Webapp
  participant D as Daemon
  participant A as OmnitronAuth

  U->>W: visit /
  W->>W: AuthGuard checks token
  alt no token
    W->>U: redirect to /auth/sign-in
    U->>W: enter credentials
    W->>D: HTTP POST /netron/...
    D->>A: signIn(credentials)
    A-->>D: { token, sessionId, roles }
    D-->>W: response
    W->>W: store token<br/>redirect to /
  end
  W->>D: every subsequent call carries Authorization: Bearer ...
  D->>A: validateToken(token)
  A-->>D: claims | reject
```

El token de acceso se guarda en `sessionStorage` bajo la clave `omnitron_token` (mediante `SessionTokenStorage` de Prism). Al cerrar sesión se borra y se llama a `OmnitronAuth.signOut({ sessionId })`. Los métodos `signIn`, `validateToken`, `validateSession`, `refreshSession` y `signOut` declaran acceso de transporte anónimo. Los ID de sesión siguen siendo credenciales al portador; el cierre de sesión autenticado verifica además la propiedad.

## RBAC en la interfaz de usuario {#rbac-in-the-ui}

La aplicación web usa los tres roles humanos del daemon (`viewer`, `operator`, `admin`) a través de `OmnitronAccess.describe()`. La respuesta se construye a partir de los decoradores RPC activos y las reglas de autorización. No existe una matriz de roles mantenida de forma independiente en el navegador.

| Superficie | Comportamiento |
| --- | --- |
| Navegación y páginas protegidas | Se muestran solo cuando se concede el método de lectura subyacente (`/audit` requiere tanto `OmnitronAudit.available` como `OmnitronAudit.list`; `/pipelines` del proyecto requiere `OmnitronPipelines.listWorkspace`; `/backups` requiere cualquier permiso de lectura de `OmnitronBackups`) |
| Controles de mutación y diálogos | Se ocultan cuando falta la capacidad RPC correspondiente |
| Acceso | Muestra los permisos de método de la cuenta actual; los controles de cuentas de administrador requieren sus propios permisos |
| Espacio de trabajo SSH | Solo administrador, con comprobaciones de sesión activa y propiedad en cada operación |
| Configuración | Preferencias de la cuenta/sesión actual y cambios de contraseña |

`useAccess()` y `Can` consumen capacidades tipadas `service.method`; `AccessBoundary` usa la entrada de autenticación solo de guarda de Prism. Una verificación faltante o fallida no concede nada. El daemon aplica la autorización de forma independiente en cada solicitud. Consulte [Acceso a la consola](./access.md) para conocer los límites y puntos de extensión.

## Flujo de eventos en tiempo real {#real-time-event-flow}

La aplicación web usa `OmnitronEvents` para las actualizaciones en vivo:

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.started', 'app.health_changed', 'metrics.collected', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.health_changed', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe()
```

Los canales se validan contra `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, etc. — los nombres desconocidos devuelven `400 Bad Request`), y `unsubscribe()` no recibe argumentos porque libera la suscripción del par llamante. La consola usa dos transportes para una misma API de Netron. Las llamadas tipadas como `OmnitronLogs.queryLogs` y `OmnitronNodes.getKernelRollout` usan el transporte HTTP bajo `/netron/` (distinguiendo las caídas de transporte ambiguas de los fallos confirmados mediante `isLostRpcAcknowledgement` de `@omnitron-dev/omnitron/dto/services`). Los eventos push usan el transporte WebSocket en `/ws`. El navegador autentica su par de Netron y se suscribe a través de `OmnitronEvents`.

La aplicación web se suscribe mediante un único `DaemonWsClient` (`src/netron/ws-client.ts`) que alimenta el almacén en tiempo real compartido. La barra de estado mantiene una suscripción durante toda la sesión autenticada en la consola, incluido el acceso directo a Acceso, Archivos o Terminal. Las suscripciones de página comparten la misma conexión; salir de una página no desconecta la barra de estado.

**En vivo** significa que tanto la autenticación como la suscripción a eventos se han realizado correctamente.
**Sondeo** significa que el envío push no está disponible y un sondeo acotado suministra las actualizaciones.
Al liberar el último consumidor, el estado de conexión se restablece de inmediato; una página conectada previamente no puede dejar un indicador En vivo obsoleto. El cierre de sesión y las sesiones revocadas cierran sus suscripciones. Estas reglas se aplican a todos los roles autorizados.

## Modos de compilación y ejecución {#build--run-modes}

### Modo de desarrollo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

El cliente RPC usa una `baseUrl` relativa, por lo que el servidor de desarrollo de Vite
actúa como proxy hacia el daemon (consulta `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP del daemon) y `/ws` → el transporte WebSocket
Netron del daemon en `:9802`. El daemon ya debe estar en ejecución (`omnitron up`).

El servidor de desarrollo se ubica deliberadamente en `9810`, fuera del rango `9800`–`9803`.
Antes solicitaba el puerto `9802` —el puerto WebSocket del daemon—, por lo que
no podía iniciarse mientras el daemon con el que debía comunicarse estaba en ejecución,
y su propio proxy `/ws` apuntaba hacia sí mismo. Inicia sesión con la misma cuenta que usas en la
compilación de producción: la migración `001_initial_schema` crea inicialmente un único
usuario `admin` con contraseña `admin` en el primer arranque del daemon, y la
contraseña debe cambiarse mediante Settings → Security antes de cualquier exposición externa. El inicio de Console recurre a la interfaz loopback mientras esta credencial inicial siga en uso. Un maestro rechaza el registro público TCP/HTTP/WebSocket hasta que la verificación de credenciales confirma que la credencial inicial ya no se acepta; una verificación no disponible también rechaza la publicación.

### Compilación de producción {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

El paquete compilado se genera en `webapp/dist/`. **No** lo sirve
el daemon directamente: `omnitron webapp start` lanza un contenedor
`omnitron-nginx` que monta `dist/`, lo sirve en `:9800` y actúa como
proxy inverso de `/netron/*` hacia el listener HTTP del daemon (`:9801`)
y de `/ws` hacia su transporte WebSocket (`:9802`).

Un contenedor nginx en ejecución puede leer este directorio directamente. Para validar
mientras Console está sirviendo tráfico, usa la [compilación aislada](#publishing-console-updates)
desde la raíz del repositorio Omni. El directorio de salida debe ser nuevo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Activa el backend y el frontend conjuntamente cuando un cambio agregue servicios RPC.
`OmnitronAccess` y `OmnitronTerminal` se registran durante el inicio del maestro;
copiar archivos estáticos del navegador no puede activarlos. Planifica el reinicio del daemon
en torno a las cargas de trabajo supervisadas, verifica los nuevos servicios mediante la CLI y luego cambia los
recursos servidos. Mantén disponible el frontend anterior para poder revertir.

Antes del reinicio, registra el estado de cada aplicación y de sus procesos hijos,
no solo el recuento total en línea. Comprueba que los ejecutables nativos sigan existiendo,
que el grafo de dependencias instalado resuelva la instancia de Titan prevista y
que las comprobaciones inmutables del entorno de ejecución pasen. Los procesos de larga duración pueden seguir saludables
incluso después de que sus dependencias en disco se hayan vuelto incompatibles con un inicio nuevo.

Conserva el backend anterior, el frontend, la configuración, una instantánea consistente de la base de datos,
los archivos de bloqueo (lockfiles) y los artefactos reales de dependencias. Una revisión de código fuente o un
manifiesto de hashes por sí solos no pueden reconstruir un entorno de ejecución enlazado en desarrollo que no esté archivado.
No reemplaces el hash de integridad anterior de un experimento para admitir nuevas dependencias;
registra una continuación distinta y conserva sus resultados previos.

Después de la activación, verifica los permisos efectivos con `omnitron access show`,
compara cada proceso que estaba en ejecución con la línea base y comprueba la salud de la aplicación
además del estado del proceso. Prueba las vistas de administrador, operador y observador,
la revocación de sesiones y una conexión SSH verificada de forma independiente. Comprueba que
los cambios de confianza y los eventos del ciclo de vida de la terminal aparezcan en Audit. Elimina las cuentas
temporales de prueba y cierra las sesiones de shell de prueba tras la verificación.

### Abrir la aplicación web {#open-the-webapp}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia el contenedor `omnitron-nginx` que sirve los archivos estáticos y la puerta de enlace (`-f`/`--force` lo recrea) |
| `omnitron webapp stop` | Detiene y elimina el contenedor nginx |
| `omnitron webapp status` | Informa si el contenedor de la consola está en ejecución / saludable |
| `omnitron webapp open` | Abre la aplicación web en ejecución en el navegador del sistema (la inicia primero si está detenida) |

Todos los comandos del ciclo de vida de Console admiten `--json` con un único resultado estructurado y
sin texto de progreso. Un paso posterior fallido tras un inicio exitoso se reporta como
`outcome: "applied"`, en lugar de dar a entender que Console se detuvo de nuevo.
Usa `omnitron --json webapp status` para inspeccionar el estado observado del contenedor;
consulta [Salida de CLI y resultados del ciclo de vida](./cli.md#webapp-console-ui).


## Selector de proyectos {#project-switcher}

El encabezado muestra el espacio de trabajo indicado por la URL actual. Usa el menú de espacio de trabajo para volver a visitar un proyecto. Abrir un enlace a otro proyecto te lleva al propietario del recurso, incluso en una pestaña nueva. El botón Atrás del navegador vuelve a la dirección anterior y a su filtro de stack.

## Datos vacíos y no disponibles {#empty--error-states}

Un inventario completado con cero entradas muestra un estado vacío. Un fallo en la lectura inicial
muestra su error y una acción para reintentar. Cuando una actualización falla después de un
éxito previo, las páginas que conservan la última observación la etiquetan como obsoleta.
La denegación de acceso limpia las lecturas protegidas en la vista afectada. Una respuesta tardía
de la vista anterior no puede volver a poblarla. Verifica el espacio de trabajo actual
y los permisos antes de reintentar.

## Características de rendimiento {#performance-characteristics}

- **División de código (code-splitting)** — cada página se carga de forma diferida con `React.lazy`.
- **HMR** — Vite + SWC; instantáneo en desarrollo.
- **Sondeo (polling) + envío (push)** — las páginas consultan al daemon en un intervalo y
  el almacén en tiempo real compartido `zustand` aplica los eventos recibidos; sin
  capa de caché de TanStack/React Query. `usePolledResource` y
  `usePollingEffect` vinculan el sondeo en `useLayoutEffect` (actualizando las referencias de callback
  solo después de renderizados confirmados) para que React `<Suspense>` desconecte los temporizadores y
  pause las lecturas en segundo plano mientras una vista está suspendida u oculta, y los lectores de
  inventario montados sigan disponibles durante los sondeos en la fase de diseño.
- **WebSocket** para suscriptores de `OmnitronEvents` — un
  socket `DaemonWsClient` por pestaña.

## Agregar una nueva página {#adding-a-new-page}

1. Coloca la página bajo `src/pages/` y registra su ruta diferida en `src/routes/index.tsx`.
2. Declara el alcance de sistema o proyecto de la página, los permisos RPC requeridos y la compatibilidad con el filtro de stack en `src/routes/navigation.tsx`. La barra lateral, la paleta de comandos y el guardia de rutas leen la misma definición. Usa el constructor compartido de URL de espacio de trabajo para los enlaces a recursos.
3. Realiza las lecturas a través del servicio Netron tipado en `src/netron/client.ts`. Reutiliza el inventario compartido para datos de proyecto y `usePolledResource` para lecturas que se actualizan de forma independiente.
4. Prueba el acceso directo, los cambios de espacio de trabajo y el rol con menos privilegios que pueda usar la página.

## Antipatrones {#anti-patterns}

- **Almacenar secretos en `localStorage`.** Usa únicamente el token de autenticación;
  para secretos reales, `OmnitronSecrets` del daemon es el lugar
  adecuado.
- **Hacer sondeo en lugar de suscribirse.** Cuando `OmnitronEvents`
  ya emite el cambio, úsalo: le ahorra al daemon muchos
  viajes de ida y vuelta RPC.
- **Omitir `AuthGuard`.** Cada ruta protegida debe situarse
  bajo el envoltorio `<AuthGuard>`; las comprobaciones de autenticación improvisadas por página
  generan inconsistencias.
- **Llamar al daemon directamente con `fetch`.** Usa los proxies de servicio
  tipados de `src/netron/client.ts`: transportan el
  token bearer y proporcionan tipos de extremo a extremo a partir de los DTO del daemon.

## Administración de SSH y roles {#ssh-and-role-administration}

[Espacio de trabajo SSH](./terminal.md) ofrece pestañas de terminal independientes, vista dividida, búsqueda, revisión de pegado y un ciclo de vida compartido entre CLI y backend a través de Xec. Se carga de forma diferida y permanece montado entre navegaciones después del primer uso.

[Acceso](./access.md) muestra la política del daemon en ejecución a cada rol humano. Los administradores pueden crear cuentas, cambiar roles y revocar sesiones. Los cambios de cuenta y sus filas de auditoría se confirman juntos; las consultas al directorio de cuentas nunca devuelven hashes de contraseña ni secretos de segundo factor.

## Navegación compacta y desplazamiento {#compact-navigation-and-scrolling}

Las páginas de Console utilizan una única ruta de navegación (breadcrumb) para la ubicación y la navegación. Un encabezado de primer nivel oculto y el título de la pestaña del navegador conservan el nombre de la página por accesibilidad. Los elementos padre de la ruta emplean enrutamiento del lado del cliente, de modo que navegar entre secciones preserva los espacios de trabajo montados y sus sesiones SSH. Las acciones de la página permanecen junto a la ruta; los encabezados de contenido siguen identificando las tarjetas y subsecciones.

El elemento activo de la barra lateral identifica la sección propietaria del recurso abierto. Los elementos padre de la ruta de navegación enlazan con inventarios que el operador puede leer. El botón Atrás del navegador restaura la página de referencia con su espacio de trabajo y filtro originales.

El shell de la aplicación ocupa el viewport disponible. Su encabezado, navegación y barra de estado permanecen dentro de la ventana, mientras que las páginas ordinarias se desplazan en la región principal. Los paneles SSH y el lienzo de topología gestionan su propio desplazamiento interno. La barra de estado oculta progresivamente los detalles secundarios en pantallas estrechas, manteniendo el estado de conexión y de salud de la aplicación. Los tokens de tema de Prism proporcionan los colores de fondo, texto, cursor y selección de la terminal.


### Retroalimentación para operaciones {#feedback-for-operations}

El trabajo iniciado por el usuario responde de inmediato en su punto de acción. El componente compartido `OperationStatus` de Console muestra el nombre de la operación, el contexto relevante y el tiempo de espera transcurrido; los botones de carga de MUI evitan envíos repetidos. Después de diez segundos, el estado indica explícitamente que sigue esperando confirmación. Son indicadores de espera, no estimaciones de progreso. Los lectores de pantalla reciben el estado de la operación sin una actualización hablada cada segundo; se respetan las preferencias de movimiento reducido.

La conexión y el cierre de SSH, la apertura y el guardado de archivos, los controles de transferencia, los cambios de cuenta y rol, las importaciones de stacks, las lecturas/planes/cambios de topología, el guardado de definiciones de automatización, la limpieza de versiones y la actualización manual de nodos utilizan esta retroalimentación. Los errores permanecen en el cuadro de diálogo o espacio de trabajo donde se solicitó la operación. Las mutaciones no se reintentan automáticamente. Un tiempo de espera agotado en la solicitud no debe describirse como prueba de que la operación remota falló o fue cancelada.

Durante una actualización en segundo plano, la vista autorizada actual puede conservar la última lectura exitosa. Una actualización explícita muestra su propio estado de espera. Las transferencias mantienen el progreso de bytes/archivos proveniente del daemon; una carga que espera publicación no implica finalización por el mero hecho de haberse transmitido todos los bytes.

El contrato de diseño para cada nueva acción es el mismo: confirmación inmediata, un estado de espera veraz, un resultado confirmado o un fallo accionable, y detalles bajo demanda. Mantenga la retroalimentación principal junto al control iniciador; evite banners y cuadros de diálogo duplicados. La finalización desconocida es un estado distinto, nunca un éxito ni un porcentaje fabricado. El foco del teclado y los anuncios de estado accesibles forman parte de la acción, no de un modo de interacción adicional.

La CLI y los agentes deben recibir las mismas categorías de resultado e IDs de diagnóstico que Console. En HTTP RPC, los errores numéricos estables distinguen acceso denegado (403), identidad perdida (401), conflictos (409) y autoridad no disponible (503). Ni un indicador de carga ni una cadena de error en inglés constituyen un contrato de automatización.

### Lectura de un evento de registro expandido {#reading-an-expanded-log-event}

Un evento expandido continúa la fila seleccionada en una sola superficie, con un acento estrecho por nivel y contexto alineado separado por divisores finos. Los mensajes multilínea conservan los saltos de línea y los tokens largos se ajustan dentro del viewport. En ventanas estrechas, el mensaje pasa debajo de su hora, aplicación y nivel, y los campos de metadatos se apilan.

**Enter** o **Espacio** sobre la fila la expande. **Escape** contrae el evento y devuelve el foco al control desplegable. Los campos de la aplicación, los tiempos de evento y de captura, el flujo de origen, la traza y las etiquetas siguen siendo legibles sin abrir una tarjeta JSON. **Evento sin procesar** expone el registro original completo, incluida la secuencia de captura y los metadatos de recepción. **Copiar JSON** copia ese registro e informa cualquier fallo del portapapeles con una alternativa de texto seleccionable.

### Tablas, filtros y superposiciones {#tables-filters-and-overlays}

Los componentes compartidos `Table` y `AdminDataTable` de Prism contienen el desplazamiento horizontal dentro de `TableViewport`. Enfoque una región de tabla con nombre para desplazarse con el teclado; las filas con `onRowClick` también aceptan Enter y Espacio sin interceptar enlaces o botones anidados. La paginación permanece fuera de las filas desplazables y se reorganiza cuando su contenedor es estrecho. `maxHeight` restringe las filas, no la paginación. Console otorga a las tablas operativas anchas un ancho mínimo legible en lugar de comprimir sus columnas dentro de la ventana.

Auditoría es un historial exclusivo para administradores de las acciones del plano de control en todos los proyectos; el selector de espacio de trabajo no lo restringe. Los filtros de recurso, acción y actor son explícitos. Cada fila muestra una marca de tiempo compacta, acción, resultado y actor. Expándala con un clic, Enter o Espacio para leer la hora exacta, el recurso, el origen y los detalles estructurados mediante el mismo renderizador de campos que los registros de aplicación. Escape contrae los detalles. Los identificadores largos se ajustan dentro de la fila.

Las insignias de actor mantienen la distinción entre **Cliente local** (`omnitron-local`, CLI o MCP admitido a través del socket Unix privado), **Sistema** (la acción propia del daemon), **Servicio** (otra entidad principal del plano de control) y **Usuario** (una cuenta de Console). La identidad completa almacenada sigue disponible en los detalles; una insignia no inventa un nombre de usuario ni fusiona entidades principales distintas.

**Cargar anteriores** congela la página visible y sigue el ID de la última entrada. El servidor ordena los empates de marcas de tiempo por ID y compara las marcas de tiempo dentro de PostgreSQL, de modo que la menor precisión de marcas de tiempo de JavaScript no puede omitir registros. **Reanudar** o **Actualizar** vuelve a la página más reciente. Un cursor eliminado requiere actualizar; un historial no disponible no se representa como un rastro saludable vacío. Los detalles estructurados están acotados y las credenciales se censuran tanto en escritura como en lectura, incluidos los arreglos anidados de registros antiguos. Los marcadores históricos `[object]` no pueden recuperar información que nunca fue almacenada.

Acceso utiliza un menú compacto de acciones de cuenta, una referencia de roles contraíble y una búsqueda de permisos limpiable con un estado explícito sin coincidencias. Los permisos siguen proviniendo del daemon; la reorganización visual no cambia la política.

Los formularios y menús heredan las anulaciones de MUI de Prism. Los cuadros de diálogo llenan los viewports pequeños usando `100dvh`; su contenido se desplaza mientras los botones de acción permanecen accesibles. Las etiquetas largas de menú se ajustan en varias líneas, los pares de formulario se apilan en ventanas pequeñas y las acciones secundarias de cuenta devuelven el foco del teclado a su activador al cerrarse. Abra un cuadro de diálogo de confirmación para revisar una operación; abrir simplemente un menú o formulario no la ejecuta.

La selección de espacio de trabajo utiliza el mismo menú MUI y espaciado de Prism que las acciones de fila, los controles Select y los menús contextuales. Los grupos de menú tienen un espaciado simétrico en los divisores y el menú se desplaza dentro del viewport como una única región de teclado. Las teclas de flecha se mueven entre los elementos; Inicio/Fin alcanzan sus extremos. **Agregar proyecto** abre el formulario de registro existente y se ofrece únicamente con `OmnitronProject.addProject`; abrir el formulario no registra nada.

Ejecute todas las pruebas de Console con `pnpm --dir apps/omnitron/webapp test`. Este comando incluye tanto las pruebas de `test/webapp` como las pruebas ubicadas en `webapp/src` usando los mismos alias que la suite del paquete, incluidos los puntos reales de conexión de nodos de topología.

Console pasa el tema compartido `omnitronTheme` de Prism a `PrismProvider`. El tema proporciona las superficies clara y oscura, la geometría de los componentes y los estados de interacción.

## Espacio de trabajo de automatización {#automation-workspace}

Los administradores utilizan **Pipelines** para editar dependencias de tareas, seleccionar destinos de ejecución y revisar una definición exacta antes de iniciar una ejecución. Abra una ejecución registrada para inspeccionar sus pasos y su salida. [Ejecución y recuperación de pipelines](./automation.md)

**Flows** conecta orígenes, decisiones y salidas. Un administrador puede probar un evento de muestra e inspeccionar un efecto propuesto antes de activar el grafo en el espacio de trabajo seleccionado. [Construir un flujo de eventos](./flows.md)

**Agent Studio** conecta a un operador con un equipo mediante conectores de suscripción locales. En el espacio de trabajo del sistema, una entrevista puede recomendar una plantilla inicial de proyecto. En un espacio de trabajo de proyecto, la conversación pertenece a ese proyecto y puede limitarse a un solo stack. Los borradores, los archivos adjuntos y los envíos pendientes permanecen aislados en su conversación original, y los IDs de destino de consulta duplicados se rechazan. El operador revisa la propuesta. La creación de archivos y el despliegue utilizan los permisos y el proceso de revisión de sus respectivos servicios. [Probar Agent Studio](./studio.md#try-agent-studio)

## Configuración de observación {#watch-configuration}

Volver a habilitar la observación utiliza la última configuración de arranque o recarga aceptada por el daemon, incluida una configuración seleccionada desde un proyecto registrado. No redescubre una configuración no relacionada desde el directorio de trabajo del invocador. Los observadores de compilación para aplicaciones registradas aparecen en el mismo estado de observación que los observadores de archivos clásicos.

Las lecturas de definición, las compilaciones iniciales y las recompilaciones en modo observación resuelven las etiquetas de origen del compilador y los diagnósticos en relación con la entrada de origen. No dependen del directorio de trabajo del proceso controlador. El código fuente de los paquetes del espacio de trabajo se compila bajo la misma política de resolución; los paquetes instalados conservan su identidad de dependencia en tiempo de ejecución.


## Espacio de trabajo de archivos {#file-workspace}

[Archivos](./files.md) proporciona dos ubicaciones de nodo independientes con pestañas, edición de texto con verificación de versión y copias duraderas entre nodos. Las pestañas de Prism y los viewports de tabla comparten el shell de Console; CodeMirror se carga solo cuando se abre un documento. Las ventanas estrechas conservan ambos paneles detrás de un selector A/B. La exportación predeterminada es `/`, limitada por la autorización del administrador y la cuenta del sistema operativo del daemon; la configuración del nodo puede restringir las raíces, hacerlas de solo lectura o deshabilitar el acceso. Seleccionar un directorio expone modos explícitos de archivo comprimido y de empaquetado y restauración, con formatos sondeados en los nodos elegidos. El progreso de la transferencia distingue instantáneas, codificación, bytes de red, restauración y publicación incompleta; los fallos de limpieza conservan una acción de reintento dedicada.


## Contratos de API compartidos {#shared-api-contracts}

Console y la CLI comparten los contratos de transmisión exportados por `@omnitron-dev/omnitron/dto/services`, junto con contratos aislados de lanzamiento de servicios internos (`InternalServicePlan`, `InternalGroupPin`, `InternalProcessPin` en `shared/dto/internal-service.ts`). La cobertura de copias de seguridad, las consultas de auditoría, la salud de los nodos, el progreso del despliegue gradual y el progreso de compilación de versiones se declaran en la capa DTO común; las implementaciones del daemon consumen las mismas definiciones. Las exportaciones de tipos de servicio existentes siguen disponibles por compatibilidad. La comprobación de tipos de Console no carga módulos del daemon, de base de datos, de comandos, de servicios ni de implementación de tiempo de ejecución, y una prueba de regresión del grafo del compilador verifica el grafo completo de archivos resueltos de Console utilizando el mismo compilador `@typescript/native` invocado por `build-console`.

## Publicación de actualizaciones de Console {#publishing-console-updates}

Desde una copia de trabajo del código fuente, `pnpm --filter @omnitron/console build` realiza la comprobación de tipos y compila en un directorio temporal antes de publicar. `omnitron webapp build` usa la misma ruta. Nunca permite que Vite vacíe el directorio que nginx está sirviendo.

Los recursos con hash se admiten antes de reemplazar el nuevo HTML de forma atómica, mientras el directorio montado permanece en su sitio. Las URL existentes no pueden cambiar sus bytes. El publicador conserva al menos tres generaciones y un período de gracia de siete días; la limpieza solo elimina archivos registrados en su libro de registro de publicación cuyos bytes no hayan cambiado. Nunca depura archivos no relacionados. El libro de registro y un bloqueo de escritura exclusivo se ubican junto a `dist`, fuera de la raíz web. Un publicador interrumpido forzosamente deja un bloqueo con su PID para inspección; verifique que el proceso se haya detenido antes de eliminarlo.

El congelador del entorno de ejecución rechaza un paquete que contenga un directorio `webapp` sin `webapp/dist/index.html`. Incluya la versión precompilada completa de Console antes de congelar; un paquete intencionadamente sin interfaz gráfica omite `webapp` por completo. Nunca modifique un entorno de ejecución sellado para añadir recursos faltantes: prepare un artefacto completo, verifíquelo, luego actívelo mediante el flujo de trabajo de [traspaso del backend](./backend-handoff.md) y concilie el contenedor de Console con `omnitron webapp start`.

Solo se almacenan en caché las respuestas exitosas de recursos: las URL con hash de contenido son inmutables; los recursos sin hash requieren revalidación después de una hora. Las respuestas fallidas, incluidos los fragmentos faltantes (404), utilizan `Cache-Control: no-store`. Esto evita que un archivo temporalmente ausente mantenga a un navegador en una ruta fallida tras la recuperación. Los navegadores que almacenaron en caché dichos fallos de versiones anteriores pueden requerir una recarga forzada.

Una pestaña abierta conserva su compilación cargada. Console compara su identificador de compilación con la versión en `/console-version.json` mediante el [monitor de actualizaciones de Prism](../frontend/prism/components.md#update-notices). Dos avisos ofrecen **Reload** por diferentes motivos.

- **Console update available.** El servidor informó un identificador de compilación diferente.
- **This page could not load.** No se pudo cargar un recurso. Compruebe la conexión antes de asumir que hay una nueva compilación disponible.

Una ruta fallida mantiene montados los editores y terminales abiertos. Guarde su borrador y revise cualquier operación pendiente antes de elegir **Reload**. La protección contra cambios sin guardar del editor de archivos también se aplica a una recarga explícita. Console no actualiza automáticamente la página ni repite un comando.

Desde la raíz del código fuente de Omni, utilice `pnpm exec xec build-console --out-dir` con un nuevo destino para comprobar, empaquetar y sellar una compilación candidata. Para publicar desde una copia de trabajo revisada, ejecute el siguiente comando. Este vuelve a compilar y actualiza el directorio `webapp/dist` de esa copia de trabajo.

```bash
pnpm exec xec build-console
```

Conserve la copia de trabajo revisada anterior, el bloqueo y los recursos para recuperación. Una actualización únicamente de Console no reinicia el daemon, las aplicaciones ni los trabajadores de experimentos. La actualización del código del backend sigue siendo una [operación de mantenimiento del daemon](./daemon.md#updating-a-source-runtime) independiente.

Console configura el motor de gráficos utilizado por Prism con los renderizadores de líneas/áreas y barras, leyendas, interacción por teclado, barra de herramientas, exportaciones y anotaciones. Otros consumidores de Prism mantienen su motor predeterminado. Añada importaciones de gráficos adicionales en `src/charts.ts` de Console al introducir otro tipo de gráfico. Los fragmentos de MUI/Emotion preservan el orden de inicialización del código fuente; pruebe la aplicación compilada en un navegador después de cambiar las reglas de fragmentación, no se limite únicamente a un código de salida exitoso del empaquetador.

La suite de regresión del publicador incluye el reemplazo interrumpido de HTML, recursos existentes de pestañas abiertas, conflictos de URL inmutables y retención acotada. Ejecútela con `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica en los diagnósticos de nodos {#historical-coverage-in-node-diagnostics}

La lectura de replicación separa una cola actual saludable de la cobertura previa a la existencia de recibos duraderos. Expanda **History before receipts · coverage and gaps** para ver cada rango de origen auditado, filas comprobadas/esperadas, registros existentes y restaurados, hora de verificación, precisión retenida e historial anterior no disponible. Esto utiliza la misma evidencia que `omnitron node check`; consulte el [procedimiento de recuperación](./cluster.md#history-before-delivery-receipts).

Cuando una recuperación revisada cierra una brecha conocida, el panel desplegable muestra su explicación, la hora de verificación y una fuente de prueba independiente. La auditoría original sigue disponible; ninguna advertencia sin resolver se borra por una lectura exitosa de la cola actual.


### Seguimiento de registros en vivo e historial completo {#live-log-tail-and-complete-history}

La tarjeta de aplicación comienza con hasta 200 entradas de registro. Con un cursor, el seguimiento en vivo realiza sondeos a intervalos de dos segundos con una ventana acotada de hasta 50 eventos coincidentes por sondeo y retiene hasta 2,000 filas en el navegador. Una ventana llena se marca explícitamente: una ráfaga puede superar lo que muestra el seguimiento. Utilice un intervalo de tiempo histórico y paginación para obtener el registro completo conservado en la base de datos, incluidos los eventos que llegan tarde con marcas de tiempo de origen anteriores. Los indicadores de confirmación de captura/diario y de base de datos describen el almacenamiento duradero de forma independiente de esta visualización acotada. Un indicador de ingesta saludable no implica que todas las filas almacenadas estén actualmente en pantalla.


### Versiones y despliegues actuales {#releases-and-current-deployments}

La vista **Deployment state** en Releases y detalles del stack combina el inventario de proyectos existente con el historial de despliegues. Muestra el recuento real de aplicaciones en ejecución/configuradas de cada stack y la accesibilidad de los nodos. El último despliegue registrado aparece fechado y enlazado por separado. El recuento de artefactos almacenados del controlador utiliza el filtro de proyecto seleccionado. Compilar un artefacto no inicia un stack. Los administradores pueden abrir **Releases → Prune** para previsualizar la depuración a nivel de proyecto o de todo el sistema (protegiendo las selecciones de stacks activos) y confirmar la eliminación con el resumen SHA-256 `review` revisado de la vista previa. **Releases → Build** (`Project commit` y `Compare with`) y la preparación de versiones del emisor validan los OID completos de Git en minúsculas (SHA-1 de 40 caracteres o SHA-256 de 64 caracteres), exigen formatos de objetos Git coincidentes entre el commit del proyecto y la base de comparación, y retienen los recibos de compilación o despliegue cuyos pasos informen `remoteOutcome === 'unconfirmed'`.

**History: test** es una etiqueta histórica neutral. **Git: no remote branch** describe una observación del control de versiones en el momento de la compilación, no un despliegue local. Los procesos que no atestiguan su versión actual muestran **Current release not reported**. Las lecturas fallidas y los nodos inaccesibles permanecen desconocidos. Las actualizaciones de inventario reutilizan el almacén compartido del espacio de trabajo; al cambiar de proyecto se descartan las respuestas tardías del espacio de trabajo anterior.

Los recibos de lanzamiento verificados aparecen separados del historial de despliegues, con cobertura por nodo y motivos concretos ante evidencia faltante o contradictoria. **Inspect installed files** inicia una comparación explícita de solo lectura con los archivos conservados. La acción muestra el progreso y mantiene su resultado con marca de tiempo separado de la identidad de lanzamiento: los archivos instalados modificados, las versiones base ambiguas y los backends de nodos no compatibles no se convierten en una versión en ejecución verificada. Los puntos de entrada coincidentes se etiquetan como comprobaciones parciales, no como integridad completa de la instalación.

`omnitron release status <project>` utiliza el mismo modelo de lectura; añada `--inspect-installed` para realizar la misma comparación en disco bajo demanda. Consulte [Versiones y verificación](./releases.md#understand-what-is-built-and-what-is-running) para conocer los límites de la evidencia, el formato JSON y los códigos de salida.

## Véase también {#see-also}

- [CLI](./cli.md) — la misma superficie de operación desde la terminal
- [Referencia de servicios](./services-reference.md) — cada RPC que consume la aplicación web
- [Arquitectura](./architecture.md) — dónde se ubica la aplicación web
- [Prism](../frontend/prism/index.md) — proporciona el cliente RPC `@omnitron-dev/prism/netron` que utiliza la aplicación web, además de determinados componentes de interfaz de usuario (la mayor parte de la interfaz es MUI)
- [netron-browser](../frontend/netron/browser.md) — el transporte RPC subyacente en el navegador sobre el que se construye el cliente netron de Prism
