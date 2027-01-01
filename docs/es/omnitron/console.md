---
sidebar_position: 11
id: "es/omnitron/console"
slug: "/es/docs/omnitron/console"
title: "Consola web"
description: "Encuentra la aplicación adecuada, interpreta juntos el estado de disponibilidad y las métricas, y compara una vista de la Consola con una comprobación de solo lectura desde la CLI."
locale: "es"
canonicalId: "omnitron/console"
canonicalSha256: "8f85991071dfe884"
---

# Consola web {#web-console}

La Consola te ayuda a responder dos preguntas distintas. **¿Está el proceso en línea?**
Comprueba su instancia y generación. **¿Puede atender tráfico?** Inspecciona las
comprobaciones de disponibilidad de la aplicación y su observación más reciente.

En una instalación que operes, ejecuta primero `omnitron webapp status`. Cuando
la Consola esté en ejecución, abre la URL de ese informe e inicia sesión. El atajo
`omnitron webapp open` también puede iniciar una Consola temporal si está detenida.
Usa el comando de estado para una comprobación de solo lectura.

Esta guía sigue a la [Consola 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46/apps/omnitron/webapp).
Utiliza los mismos servicios RPC de Netron que la CLI. El espacio de trabajo seleccionado
y tus permisos determinan qué datos y acciones están disponibles.

## Leer una advertencia {#read-a-warning}

Las capturas de pantalla usan datos de ejemplo de una compilación preliminar de la Consola.
Compara el stack, la disponibilidad y las métricas. Selecciona una imagen para abrirla a tamaño completo.

<ConsoleGuide hydrate="visible" locale="es" />

1. En **Sample → staging → Overview**, compara **Process** y **Health**
   para `search`. Las siete aplicaciones están en línea. Una informa una advertencia.
2. Abre **search → Overview**. Cuatro de cinco comprobaciones pasan. La cola de indexación
   informa 42 documentos en espera, con el más antiguo encolado hace 35 segundos.
3. Abre **Metrics**. Tres solicitudes han devuelto 5xx desde que se inició
   el proceso. El mosaico de latencia cubre 60 segundos y los gráficos muestran cinco
   minutos. No puedes fechar los errores solo a partir de ese total.
4. Usa **View logs** en la vista general de la aplicación para inspeccionar el intervalo
   en torno a la advertencia. Comprueba si la cola se está
   vaciando antes de considerar un reinicio. El recuento por sí solo no puede indicarte
   si la indexación se ha estancado.

Para obtener una segunda vista del mismo stack, usa el
[generador de comandos de solo lectura](./cli.md#inspect-one-stack) con el proyecto
`sample` y el stack `staging`. Si alguno de los nombres difiere de tu destino
actual, cambia primero de espacio de trabajo.

### ¿Qué ejecución estoy leyendo? {#which-launch}

En la tarjeta de la aplicación local, lee **Runtime → Generation** junto con el
identificador del controlador y el ID del proceso. Una aplicación puede conservar su nombre tras un
reinicio. Revisa estos tres paneles antes de sacar una conclusión.

| Panel | Qué cubre la lectura | Qué hacer a continuación |
| --- | --- | --- |
| **Overview** | El estado del proceso y la disponibilidad están separados. Un informe de una generación distinta no puede verificar esta ejecución. | Lee primero las advertencias y los fallos. Si el informe caducó o la actualización falló, comprueba la marca de tiempo antes de confiar en resultados anteriores. |
| **Logs** | El seguimiento sigue al identificador de la aplicación local. Puede abarcar varias ejecuciones. | Compara las horas con la ejecución. Usa **Pause** para leer una ventana estable y **Refresh logs** para obtenerlos una sola vez. |
| **Metrics** | El agregado corresponde al identificador local. El historial de CPU y memoria requiere un permiso independiente. | Elige **History** y luego **Data** para ver los valores más recientes, medios y pico. Un guion significa que no hay muestra actual. Un cero significa un cero medido. |

**View logs** mueve el foco a la pestaña Logs. Guarda en marcadores la URL de la aplicación
con `?tab=logs` o `?tab=metrics`. El texto de búsqueda queda fuera de la URL.
Cambiar de panel detiene las lecturas en segundo plano del panel anterior.

## Ámbito de espacio de trabajo y stack {#workspace-and-stack-scope}

**Omnitron** muestra el controlador y sus procesos locales. **Projects** abre el registro. Elige un proyecto para trabajar con sus stacks, aplicaciones y despliegues. Páginas como **Logs** y **Topology** están disponibles en ambos espacios de trabajo y muestran el inventario correspondiente.

Por ejemplo, supongamos que los proyectos `reports` y `billing` ejecutan ambos una aplicación llamada `api` en un stack `dev`. Desde el **Overview** del sistema, abre la fila `reports/dev/api`. El destino es `/projects/reports/apps/dev/api`. El encabezado identifica el proyecto y **Applications** aparece activo en la barra lateral. Con acceso al inventario, la ruta de navegación superior abre la lista de aplicaciones. Un enlace compartido, una nueva pestaña y una recarga identifican todos la misma aplicación. El botón Atrás del navegador vuelve al espacio de trabajo del que venías.

Elige **All stacks** para ver el inventario completo de un proyecto. Elige un stack para acotar las listas, por ejemplo `/projects/reports/apps?stack=dev`. Los detalles del stack tienen su propia dirección, como `/projects/reports/stacks/dev`. Una versión pertenece a su proyecto de compilación y puede tener observaciones de varios stacks. Seleccionar un stack acota esas observaciones y establece el destino de despliegue inicial.

La insignia del espacio de trabajo cuenta los stacks del proyecto. El pie de página resume el ámbito actual. En pantallas estrechas, el encabezado muestra únicamente el nombre del stack. Abre el selector para leer un nombre largo completo.

## Ubicación coherente de las acciones {#consistent-action-placement}

Los controles horizontales de tarjetas y filas colocan la eliminación en el borde inicial, con un espaciado
adicional antes de los comandos ordinarios. Los pies de tarjeta mantienen esos comandos ordinarios
juntos en el borde final, y los grupos se ajustan en pantallas estrechas. Los controles que solo muestran un icono
identifican su acción y recurso para las tecnologías de asistencia.

Los menús desbordados usan el componente compartido `RowActions`: primero los comandos ordinarios
y al final los comandos destructivos tras un separador. La navegación por teclado sigue ese
orden y Escape vuelve al elemento activador. Los diálogos de confirmación mantienen Cancel
antes de la confirmación destructiva explícita. Reordenar controles nunca elimina
comprobaciones de roles, restricciones de propiedad, estados deshabilitados ni pasos de confirmación.

## Un único modelo de teclado {#one-keyboard-model}

La Consola usa tres niveles de foco: **Consola → región del espacio de trabajo → control**.
El anillo de foco visible marca el control activo; la selección de archivos es independiente
del cursor. La paleta de comandos usa la misma navegación autorizada que la barra lateral.
Los comandos de teclado invocan las acciones existentes y preservan las comprobaciones de permisos,
los diálogos de confirmación y los estados deshabilitados.

| Ámbito | Teclas | Acción |
| --- | --- | --- |
| Consola | Ctrl/Cmd+K | Buscar una página o comando disponible |
| Consola | Ctrl/Cmd+/ | Abrir la guía de teclado |
| Regiones | F6 / Shift+F6 | Moverse hacia delante / hacia atrás entre navegación, herramientas, tablas y espacios de trabajo |
| Vista actual | `/`, R | Enfocar la búsqueda disponible; actualizar la vista actual |
| Controles | Tab / Shift+Tab | Moverse entre controles; las flechas operan pestañas y menús |
| Tablas | Up/Down, Home/End, Page Up/Down | Explorar filas; Enter abre, Space selecciona, Escape vuelve a la vista |
| Lista de archivos | Tab / Shift+Tab | Entrar en un panel por su lista de archivos; alternar A/B, incluso en pantallas estrechas |
| Archivos | Escape | Alternar entre la lista de archivos y sus controles |
| Lista de archivos | Shift+Up/Down, Space, Ctrl/Cmd+A | Ampliar la selección, alternar un archivo, seleccionar las entradas cargadas |
| Archivos | Enter, Left/Right, Alt+Left/Right | Abrir, directorio padre/seleccionado, historial de directorios |
| Archivos | Ctrl/Cmd+L | Editar la ruta actual |
| Archivos | F2, F4, F5, Delete | Renombrar, abrir/editar, copiar al otro panel, mover a la papelera |
| Registros | Home | Saltar a los últimos registros mostrados |
| Topología | 0, 1 | Ajustar el grafo, restaurar escala legible |

Al entrar en un panel de archivos mediante Tab desde la barra lateral, F6 o foco programático, el foco recae sobre
su lista de archivos, igual que al seleccionar una fila con el puntero. Luego Tab cambia entre A y B.
Escape entra en las herramientas del panel, donde está disponible la navegación normal con Tab; Escape
vuelve a la lista. Al hacer clic en un campo de entrada o en un selector, se mantiene de forma deliberada su
comportamiento nativo. F6 se mueve entre regiones del espacio de trabajo, excluyendo las rutas de navegación anidadas.
También sale de la entrada SSH; en un diálogo de editor recorre las pestañas, las herramientas
y el documento de ese diálogo, nunca los controles en segundo plano. Sus otros atajos y la entrada de texto permanecen en esa superficie;
la Consola no intercepta los comandos escritos, el texto en composición ni los eventos de teclado ya gestionados.
Los diálogos suspenden los comandos en segundo plano. Un espacio de trabajo de Archivos o SSH retenido y oculto
no puede ejecutar atajos de otra página.

La paleta de comandos usa `CommandPalette` de Prism; el comportamiento compartido de tablas y búsqueda
proviene de `TableViewport` y `SearchInput` de Prism. Las nuevas secciones de la Consola deben usar
estas primitivas y `data-keyboard-region` para las regiones significativas. Los botones existentes de
búsqueda/actualización pueden exponer `data-console-command`; los espacios de trabajo especializados
registran acciones contextuales con `useConsoleActions`, activadas solo mientras son visibles.
Evita instalar otro listener global de `keydown`. Mantén el callback de cada comando
compartido con su control de puntero y vuelve a comprobar los permisos en el límite de RPC.

## Evidencia de dependencias en la topología {#dependency-evidence-in-topology}

La topología combina el estado medido de procesos/contenedores con las relaciones configuradas.
`OmnitronProject.getTopology` utiliza las mismas definiciones de aplicaciones, el mismo resolvedor de infraestructura,
la misma precedencia de entorno y las mismas referencias de bóveda del stack que el generador de lanzamientos.
Los diagnósticos de solo lectura usan metadatos de arranque capturados y archivos de configuración;
nunca importan el arranque de las aplicaciones ni compilan el código fuente de la aplicación. Los metadatos
se conservan entre transferencias de backend. Cuando no hay ninguna declaración capturada disponible,
se siguen mostrando las dependencias de archivos/entorno y la cobertura se marca como incompleta.
Extrae endpoints de bases de datos, Redis, S3 y servicios declarados, además de `dependsOn`.
No se requiere ninguna configuración de grafo aparte. Los servicios compartidos reciben enlaces de
cada consumidor; los endpoints externos son nodos separados con estado **configured / unknown**
hasta que exista evidencia independiente en tiempo de ejecución.
Un endpoint de loopback local puede coincidir con un contenedor compartido en otro proyecto del
mismo daemon cuando su servicio y puerto publicado identifican exactamente a un proveedor.
Las direcciones de loopback remotas permanecen en su nodo físico; las coincidencias ambiguas siguen siendo
endpoints configurados. La vista del sistema limita las advertencias de cobertura específicas de la aplicación a
las aplicaciones que muestra, mientras que las vistas de proyecto conservan su cobertura de stack.

Selecciona un nodo y abre **Connections** para inspeccionar proveedores, consumidores y las
claves de configuración que establecen cada relación. Las flechas apuntan del consumidor al
proveedor; los enlaces de propiedad indican **Provisioned for**. Los enlaces discontinuos de dependencia describen
la configuración, no el tráfico medido. La información de usuario, las rutas de URL, los parámetros de consulta, los hashes
y las credenciales nunca entran en esta respuesta de topología. Las definiciones faltantes o el
soporte de backend no disponible producen un mensaje de datos incompletos en lugar de un
grafo vacío aparentemente completo.

El espacio de trabajo del sistema combina las aplicaciones y los contenedores de este daemon con observaciones
de stacks remotos entre proyectos; un espacio de trabajo de proyecto acota ese inventario. Esto no es una traza de paquetes: las conexiones
arbitrarias creadas únicamente dentro del código de la aplicación no se infieren, y la configuración
actual puede diferir de un proceso que aún no se haya reiniciado. Un contenedor en verde
confirma su estado de salud informado, no la conexión de cada consumidor hacia él.

La CLI devuelve la misma evidencia:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Los carriles de consumidor/proveedor dejan espacio para enlaces y se reordenan en una columna en pantallas
estrechas. Seleccionar un nodo resalta sus conexiones; el inspector también proporciona
una representación textual. El plano de control aparece una vez como el espacio de trabajo del sistema,
no como un proyecto de aplicación vacío. La identidad del paquete lo distingue de una aplicación
de usuario que coincida en llamarse `omnitron`.

## Stack tecnológico {#tech-stack}

| Capa | Elección |
| ----- | ------ |
| Framework | React 19 |
| Compilación | Vite 8 con `@vitejs/plugin-react-swc` |
| Enrutamiento | `react-router-dom` 7 |
| Componentes de interfaz | `@mui/material` (Emotion), con componentes selectos de `@omnitron-dev/prism` |
| Cliente RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) sobre HTTP + WebSocket |
| Gráficos | `Chart` / `useChart` de Prism (ApexCharts con carga diferida) |
| Grafos | `@xyflow/react` v13 (topología, grafos de dependencias) |
| Estado | Almacenes `zustand` en `src/stores/` |
| División de código | `React.lazy()` por página; xterm se carga con SSH; los componentes de Prism usan subrutas explícitas |

## Estructura del sistema de archivos {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — recursos estáticos entregados tal cual
- `src/`
  - `main.tsx` — punto de entrada
  - `app.tsx` — raíz de <App/>
  - `routes/` — definición del enrutador
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — secciones de la Consola cargadas de forma diferida
  - `components/` — bloques de construcción de interfaz compartidos
  - `hooks/` — hooks personalizados de React
  - `netron/` — cliente Netron y enlaces tipados de servicios del daemon
  - `auth/` — sesión, permisos efectivos y acceso a páginas
  - `stores/` — almacenes de estado zustand
  - `assets/` — iconos
  - `utils/`
  - `stubs/` — stubs de fs/path para módulos integrados de Node incorporados por Prism
:::

## Mapa de rutas {#route-map}

La barra lateral y la paleta de comandos usan los mismos destinos, permisos y cinco grupos de tareas (**Espacio de trabajo**, **Entrega**, **Observabilidad**, **Infraestructura** y **Administración**). El encabezado incluye un botón etiquetado **Comandos** (`Ctrl/Cmd+K`) y un menú **Cuenta** que muestra tu nombre de usuario y rol, opciones explícitas de tema (**Claro**, **Oscuro**, **Usar tema del sistema**), **Atajos de teclado** y **Cerrar sesión**. El daemon verifica cada lectura o acción cuando la Consola la invoca. Después de iniciar sesión, abre un recurso mediante su espacio de trabajo y nombre público. Las direcciones inválidas o no autorizadas muestran un aviso de no disponibilidad con un enlace directo a la primera página de destino accesible sin volver a ejecutar las consultas denegadas; los marcadores guardados validan los permisos y los stacks existentes antes de navegar.

| Dónde | Secciones | URL de ejemplo |
| --- | --- | --- |
| Sistema | Proyectos, Nodos, Copias de seguridad, Espacio de trabajo SSH, Archivos, Trazas, Alertas, Acceso, Auditoría, Sistema, Configuración y Recuperación de propietario | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proyecto | Aplicaciones y Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Resumen, Agent Studio, Flujos, Releases, Despliegues, Pipelines, Registros, Métricas, Topología, Contenedores y Constructor de paneles | `/` y `/projects/reports`, `/flows` y `/projects/reports/flows`, `/metrics` y `/projects/reports/metrics?stack=dev` |

Una aplicación de proyecto local se abre en la sección **Aplicaciones** de su proyecto. Un despliegue remoto abre el stack que lo reporta. Un proceso independiente pertenece al controlador y puede inspeccionarse desde el **Resumen** del sistema. El permiso de una cuenta para inspeccionar un proceso y su permiso para iniciarlo o detenerlo se verifican por separado.

## Página por página {#page-by-page}

### Resumen {#dashboard}

Elige un proyecto y un stack para ver sus aplicaciones, incluidas las observadas en un nodo remoto. En el espacio de trabajo del sistema, el inventario cubre los procesos de este daemon, agrupados por proyecto registrado en filas contraíbles **Por proyecto** (que muestran los recuentos de incidencias por proyecto y los totales en línea, con un grupo separado de **Procesos sin asignar**) y un selector **Lista** para comparar todas las aplicaciones una al lado de la otra según su uso de recursos. Al volver desde una página de detalle de aplicación se restauran el espacio de trabajo, la fila, la búsqueda/filtros, el modo de vista y los grupos contraídos.
El resumen cuenta las aplicaciones en línea y los stacks en ejecución, y suma la CPU y la memoria residente reportadas para la selección.

Lee **Proceso** y **Salud** en conjunto. Una aplicación puede estar en línea mientras su sonda de salud falla. **Salud desconocida** significa que el controlador no tiene ninguna observación. Los fallos confirmados y las aplicaciones degradadas aparecen primero. Usa el campo de búsqueda de aplicaciones (**Filtrar aplicaciones**; al pulsar Escape se borra manteniendo el foco) junto con **Requiere atención** para acotar la tabla. Las aplicaciones detenidas ocultan los valores ficticios en cero de CPU, memoria, tiempo activo y reinicios; **Distribución de recursos** cubre únicamente las aplicaciones en línea. Si la URL selecciona un stack que ya no existe en el proyecto, Resumen muestra una advertencia con **Ver todos los stacks**. **Métricas** también está enlazado directamente desde el espacio de trabajo del sistema. Con el acceso adecuado, un nombre local abre esa aplicación y un nombre remoto abre el stack que la reportó.

Expande **Distribución de recursos** para comparar las seis mayores lecturas de CPU o memoria en la selección. Desde Console 0.4.13, el título y la flecha comparten un único conmutador. Los usuarios de teclado pueden enfocarlo con Tab y alternarlo con Enter o Space. La escala sigue a la lectura más alta. La CPU puede superar el 100% cuando se utilizan varios núcleos. Una actualización fallida identifica el origen y mantiene las últimas lecturas disponibles. Antes de la primera lectura exitosa del inventario, la Consola muestra el error y ofrece **Reintentar**. El sondeo periódico se pausa cuando la pestaña está oculta.

### Lista y detalle de aplicaciones {#apps-list--detail}

Abre **Aplicaciones** en un proyecto. Cada fila identifica un despliegue y su stack, estado del proceso, salud observada, instancias, PID, tiempo activo, CPU y memoria. Busca por nombre de aplicación o de stack, o filtra por estado del proceso. Al limpiar esos filtros se restaura el inventario dentro del stack seleccionado.

Para una aplicación local, **Resumen** muestra las mediciones de su proceso, los pools de procesos declarados, el estado de compilación en modo watch (**Watch desactivado**, **Watch sin confirmar**, intento de compilación frente a generación aceptada y **Última actualización fallida vista aquí** tras la recuperación) y las comprobaciones de salud. **Registros** muestra sus entradas de registro y filtros por nivel, abriéndose directamente para el runtime seleccionado y preservando tus filtros de lista anteriores al regresar. **Métricas** carga su historial al abrirse. Los operadores con los permisos correspondientes pueden iniciar una aplicación detenida, reiniciar o detener una en ejecución, o actualizar las observaciones. Una protección compartida de comandos pendientes dentro de la pestaña abarca **Aplicaciones**, el detalle de la aplicación y **Topología** (manteniendo un bloqueo en curso por identificador para que los clics simultáneos en un proceso no puedan duplicar comandos, y exigiendo una nueva generación de lanzamiento —no solo un cambio de PID— para confirmar **Reiniciar**); los errores permanecen delimitados a ese proyecto, stack e identificador. Si un comando agota el tiempo de espera o pierde su confirmación RPC, la Consola recomienda comprobar el proceso antes de reintentar y actualiza el inventario en lugar de informar el fallo como una certeza. Las acciones remotas del ciclo de vida pertenecen al stack de destino.

### Stacks {#stacks}

**Stacks** muestra tarjetas para el ámbito actual, incluyendo el estado de ejecución, las aplicaciones en línea y configuradas, y el número de nodos.

Abre un stack para inspeccionar su entorno de ejecución. El resumen muestra la preparación, la cobertura (incluido `X/Y nodes observed` cuando el inventario de aplicaciones es parcial), la salud de la replicación (marcando `Check replication on N node(s)` cuando un nodo reporta gravedad o un último error incluso con una cola al día) y cualquier fallo observado o problema de preservación (`Not ready`). **Ejecución** enumera las aplicaciones y la infraestructura junto con un selector **Detalles de proceso** que mantiene las columnas de PID, tiempo activo e instancia única contraídas hasta que se soliciten. **Releases e historial** carga la evidencia de lanzamiento y los resultados registrados de forma diferida al abrirse y sondea el estado de la release solo mientras está activa. **Configuración** muestra la declaración y la política de infraestructura. Para un operador con un cambio permitido, esta pestaña es **Configuración y acciones**. Iniciar, desplegar y detener utilizan las rutas habituales de revisión y autorización.

Un stack con una detención firmada confirmada ofrece **Reanudar aplicaciones instaladas** a los operadores. La página de detalle muestra el recibo de cada destino, las aplicaciones confirmadas y el motivo del fallo. Tras una recuperación parcial o un recibo heredado, **Revisar nueva detención…** abre el inventario para una nueva revisión. Consulta [Reanudar aplicaciones instaladas](./projects.md#resume-installed-applications).

**Diagnosticar**, en una tarjeta de stack o en su página de detalle, abre un informe de preparación bajo demanda. Es independiente de Iniciar: nunca aprovisiona servicios, inicia aplicaciones, ejecuta comandos de salud en contenedores ni aplica migraciones. El indicador de progreso aparece de inmediato; los resultados incluyen una hora de observación, motivos individuales y siguientes acciones. **Requiere atención** oculta las comprobaciones verificadas. Una actualización fallida conserva el informe anterior y lo marca como obsoleto.

El informe distingue entre **Verificado**, **Cambio planificado**, **Bloqueado** y **No verificado**. Un contenedor PostgreSQL ausente puede ser una creación planificada; un nombre perteneciente a otro stack o un puerto ocupado es un bloqueo. Las imágenes faltantes requieren un pull; los volúmenes con nombre faltantes se iniciarán vacíos. Los montajes bind faltantes bloquean el arranque en lugar de tratarse como un directorio de configuración vacío utilizable.

El diagnóstico de solo lectura utiliza declaraciones de arranque guardadas y la configuración estática actual de la aplicación. Las declaraciones faltantes o modificadas permanecen sin verificar. Los administradores pueden usar **Actualizar declaraciones…**, que importa explícitamente código confiable del proyecto en procesos aislados, y luego repetir el diagnóstico. Este es un permiso independiente de la visualización del informe.

La primera implementación comprueba los requisitos previos locales de Docker. Para stacks remotos, valida la configuración y la ubicación, pero deja explícitamente sin verificar los requisitos previos del host de destino; nunca utiliza el Docker de esta estación de trabajo como evidencia para un nodo remoto. Usa los diagnósticos de Nodos y `omnitron infra inspect project/stack` para obtener la evidencia complementaria de RPC y de servicios del host. Las credenciales de base de datos, el esquema, las migraciones y el arranque exitoso de la aplicación quedan fuera de esta comprobación.

Las proporciones de stacks y aplicaciones significan **en ejecución / configurados** y **despliegues en línea / configurados**, respectivamente. Un proyecto con un stack remoto en ejecución y un stack local detenido muestra `1/2 stacks`, y seis aplicaciones declaradas en ambos stacks muestran `6/12 apps`. Seleccionar solo el stack local da `0/1` y `0/6`. El pie de página y el panel leen los stacks y las aplicaciones de la misma respuesta de inventario; las respuestas tardías no pueden reemplazar los contadores de otro espacio de trabajo. Las observaciones fallidas mantienen sus recuentos con un marcador de obsolescencia. El menú del espacio de trabajo muestra los totales de stacks configurados para proyectos inactivos en lugar de presentar un estado no observado como activo.

La tarjeta de release de un stack local etiqueta su selección persistente como **Release para el próximo inicio**. Abre **Desplegar release…** para comprobar una release. **Preparar release** verifica sus archivos antes de una ventana de mantenimiento. Si las declaraciones de la candidata faltan o están obsoletas, un administrador puede elegir **Actualizar declaraciones…** para esa release y stack. El diálogo vuelve a comprobar la admisión después de la captura. **Inspeccionar stack** abre el destino cuando sus procesos actuales deben detenerse.
Tras una detención confirmada, **Desplegar** inicia el código seleccionado. **Usar árbol de trabajo…** aparece en stacks locales detenidos que permiten lanzamientos desde el código fuente. Inicia el stack desde su directorio registrado y cambia la selección para futuros reinicios.

En **Revisar detención…**, activa **Conservar infraestructura** para detener únicamente las aplicaciones. La confirmación pasa a ser **Detener aplicaciones**, y el inventario etiqueta los recursos conservados como **Contenedores conservados**. Con la opción desactivada, **Detener stack** elimina los **Contenedores a eliminar** listados después de que salgan las aplicaciones. Cambiar de modo descarta la revisión anterior y obtiene un nuevo resumen criptográfico; la confirmación permanece deshabilitada mientras la revisión de reemplazo se está cargando, está incompleta o no es compatible con el controlador. Un lector puede inspeccionar el mismo inventario, pero no puede ejecutar ninguna de las dos detenciones. Los contenedores conservados permanecen visibles en los diagnósticos de ejecución incluso cuando el estado de la aplicación es **Detenido**. Ninguno de los dos modos borra la release seleccionada, y ambos deshabilitan la reanudación automática de aplicaciones hasta un inicio explícito.

El ID seleccionado representa la intención de lanzamiento. La salud actual de la aplicación y cualquier evidencia de release procedente del propietario describen la ejecución real. Un registro de transferencia o un ID seleccionado por sí solos no pueden demostrar que cada proceso en ejecución haya cargado esa release. Consulta [Fijar un stack local](./releases.md#pin-a-local-stack) para conocer los límites de la CLI y de la recuperación de datos.

### Registros {#logs}

El visor global incluye registros de aplicaciones locales y replicados. Seleccione un identificador exacto de aplicación y, opcionalmente, un nodo remoto registrado. El valor predeterminado sigue siendo el registro del demonio; al elegir **Todas las aplicaciones** se elimina ese filtro de aplicación.

**Nodos → Diagnóstico → En ejecución en este nodo → Registros** traslada tanto la aplicación como el nodo del registro a `/logs?app=…&node=…`. Esto funciona para aplicaciones cuyo proyecto de producción no está registrado en la máquina local. El mismo diagnóstico muestra el veredicto de estado de salud de cada aplicación y sus comprobaciones individuales, por separado del estado de su proceso: un proceso en línea puede seguir teniendo una cola de correo en mal estado.

El diagnóstico informa sobre el transporte RPC, la autenticación, la vigencia del latido y los tiempos de reintento por separado de la cola pendiente de replicación y los acuses de recibo. Los fallos de lectura conservan su causa en lugar de aparecer como una cola vacía o un nodo sin examinar. Las reparaciones históricas muestran recuentos separados de elementos verificados y restaurados; un diario de conciliación ilegible permanece como advertencia. La misma interpretación está disponible mediante `omnitron node check <id>`; consulte [diagnóstico operativo](./diagnostics.md#rpc-connection-and-replication).

El diagnóstico separa el canal de replicación del retransmisor de telemetría opcional. Cada nodo actualizado expone su observación del retransmisor: un controlador puede informar un agregador de base de datos local; un trabajador informa explícitamente **no aplicable** y apunta a la replicación duradera. Un endpoint ausente en un backend más antiguo permanece como **no disponible**, al igual que los errores de autenticación y conectividad. La CLI y la Console interpretan el mismo contrato; la ausencia nunca se convierte en una lectura inventada de estado saludable o de pérdida cero.

El modo en vivo consulta periódicamente `OmnitronLogs.streamLogs`; los intervalos de tiempo y las páginas anteriores usan `queryLogs`. Ambos aplican los mismos filtros de nodo, aplicación, nivel y etiqueta. La paginación del historial congela los límites `from` y `to` y vuelve a leer la fila límite en cada página; si el historial se desplaza debajo del cursor, Console le solicita actualizar en lugar de omitir o duplicar entradas. Al limpiar los filtros se conservan los parámetros de URL del proyecto y del stack seleccionados. La búsqueda de aplicación, nodo y mensaje permanece visible. **Filtros** despliega etiquetas, niveles, intervalos de tiempo y el comando de CLI copiable; su contador muestra los grupos de filtros avanzados activos incluso cuando está contraído. Contraer este panel no restablece la consulta. Los mensajes ocupan una línea separada en pantallas estrechas y se expanden con Enter, Espacio o un puntero, incluidas las entradas sin metadatos estructurados. Los colores de texto y gravedad siguen el tema claro u oscuro activo.
La búsqueda coincide con texto literal de mensajes en los registros almacenados. El filtro de nivel coincide exactamente con cada nivel seleccionado en las vistas en vivo e históricas. Elija `unknown` para encontrar mensajes cuya fuente no proporcionó una gravedad reconocible. Para la misma selección en un nodo remoto, use `omnitron logs <app> --node <node> --level unknown`. Un filtro jerárquico de CLI como `--level warn` también incluye gravedades superiores. Expanda una fila para inspeccionar su nodo de origen, los metadatos estructurados y —cuando haya un `traceId` presente— saltar directamente a esa traza distribuida en **Trazas** sin perder los filtros de registro.

El control de copia proporciona `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` para el ámbito de aplicación/nodo seleccionado. Los filtros de búsqueda, nivel y tiempo no se incluyen en ese comando base; `--grep` en la CLI es una expresión regular. Use **Limpiar filtros** para borrar los filtros de registro activos sin perder el espacio de trabajo seleccionado.

Los administradores cuyo rol incluye `OmnitronTelemetry.previewReset` y `OmnitronTelemetry.resetHistory` también ven **Restablecer historial** en **Registros**. La confirmación utiliza `ReviewDialog` de Prism con una frase de confirmación escrita (`RESET LOGS` o `RESET BOTH`) y ofrece **Comprobar registro de auditoría** si se pierde la respuesta de confirmación, coincidiendo con [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Métricas {#metrics}

**Métricas** utiliza gráficos de Prism para CPU y memoria residente, con ventanas de 5 minutos, 15 minutos y 1 hora. Los intervalos son promedios de 10 segundos, 30 segundos y 1 minuto respectivamente. Las etiquetas de tiempo usan la zona horaria local del navegador; los valores en bytes usan unidades binarias (KiB, MiB, GiB). La CPU no está limitada al 100%.

En el espacio de trabajo del sistema, las tarjetas resumen los procesos del controlador. En un proyecto, cuentan las aplicaciones de sus stacks seleccionados, usando el mismo inventario que **Aplicaciones**. Los historiales conservan la identidad de la métrica, la aplicación y el nodo que informa. Los alias de stacks remotos se resuelven a partir de los despliegues del stack y el registro de nodos; no se incluye un nombre de aplicación coincidente en otra máquina. Los totales por aplicación son el valor predeterminado; las líneas de procesos hijos son opcionales y no deben sumarse a los totales del proceso padre.

- Seleccione un chip de serie con el puntero o el teclado para ocultarlo o mostrarlo, y compare directamente las fuentes etiquetadas de CPU y memoria (incluidas lecturas compactas accesibles en pantallas móviles).
- **Datos** abre una tabla desplazable por teclado con el último valor, media, pico, recuento de muestras y hora de la última muestra. La media y el pico describen los intervalos devueltos, no los extremos sin procesar a nivel de evento.
- Los intervalos faltantes interrumpen la línea. Una ventana vacía y una consulta fallida tienen estados distintos; las actualizaciones fallidas conservan el gráfico anterior con una advertencia visible. El diagnóstico de almacenamiento también separa la limitación intencional del archivo bajo presión de disco (`sampledOut`, mostrada en el detalle de estado sin advertencia) de las pérdidas por desbordamiento de búfer (`droppedSamples`).
- **En vivo** controla el sondeo cada 10 segundos. La actualización manual sigue disponible. Cambiar el ámbito o la ventana carga esa selección una vez incluso cuando En vivo está en pausa.
- La ingesta de registros abarca explícitamente todo el demonio. El panel opcional **Almacén de registros** muestra recuentos acumulados para todos los proyectos, independientemente de la ventana de tiempo seleccionada. El análisis del almacén solo se ejecuta mientras está expandido, como máximo una vez por minuto de forma automática.
- Los administradores con `OmnitronTelemetry.previewReset` y `OmnitronTelemetry.resetHistory` pueden abrir **Restablecer historial** desde **Métricas** para previsualizar y truncar el historial de métricas del controlador (`RESET METRICS` o `RESET BOTH` en `ReviewDialog`), con **Comprobar registro de auditoría** disponible si se desconoce la respuesta.

Use [Constructor de paneles](#dashboard-builder) en cualquiera de los espacios de trabajo para componer paneles. **Métricas** y **Constructor de paneles** comparten un único lector de historial, de modo que cambiar el rango de tiempo no vuelve a obtener el inventario de procesos, los recuentos de registros ni el estado de almacenamiento.

### Topología {#topology}

La acción **Espacio de trabajo** abre el [editor de objetivos](./topology.md): borradores versionados, validación de ubicación, el panel **Capacidad de réplicas** (con **Añadir réplicas al borrador** cuando se declara `capacity` en el stack), evidencia de conexiones y aceptación revisada. Los objetivos aceptados están separados de la configuración de despliegue y reinicio; el editor no ejecuta migraciones en tiempo de ejecución.

`/topology` es un diagrama de despliegue construido a partir de `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` y `OmnitronInfra.listContainers`. Muestra las máquinas, aplicaciones, servicios aprovisionados y la puerta de enlace del stack seleccionado. Las aristas representan la propiedad o dependencias de servicios declaradas, no el tráfico de red observado. Una lectura incompleta se etiqueta explícitamente.

El grafo se abre a una escala legible (100% cuando cabe una tarjeta), en lugar de encoger todos los despliegues dentro de la ventana. Las tarjetas compactas de Prism muestran un nombre, el estado y las lecturas clave; las listas de procesos, los identificadores de imagen y la configuración completa permanecen en el inspector. Los grafos de dependencias usan carriles de consumidor/proveedor con un canal de enrutamiento despejado; en pantallas estrechas pasan a una sola columna. Los grafos sin evidencia de dependencias utilizan una cuadrícula compacta. El inspector de Conexiones explica la evidencia de cada enlace.

La barra de herramientas ofrece búsqueda de nodos, vistas de grafo y de lista, zoom, bloqueo de ubicación, pantalla completa y actualización. **Ajustar grafo** muestra todos los nodos. Haga clic en el porcentaje para volver a una escala legible. Arrastre el lienzo para desplazarse, pellizque para hacer zoom o mantenga pulsada Ctrl/Command mientras desplaza la rueda para hacer zoom. Cuando el lienzo tiene el foco, las teclas de flecha desplazan la vista, `+` y `-` ajustan el zoom, `0` ajusta el grafo y `1` restaura una vista legible. El minimapa tiene un margen interior alrededor de su área visible y aparece cuando el lienzo dispone de espacio suficiente, incluso cuando hay un inspector abierto.

Arrastre una tarjeta para reubicarla. Una tarjeta enfocada se mueve con las teclas de flecha. Mantenga pulsada Mayús para moverla más lejos. **Bloquear posiciones de nodos** evita movimientos accidentales. Las ubicaciones persisten entre sondeos y recargas en este navegador para el proyecto y el stack seleccionados. **Organizar nodos** borra esas ubicaciones y restaura el diseño adaptable. Buscar o seleccionar un nodo lo acerca a la vista a una escala legible. Mover una tarjeta solo cambia su posición en el mapa.

Los enlaces declarados utilizan puertos distintos y rodean las tarjetas intermedias. Las dependencias compartidas usan pistas separadas. Las conexiones entre tarjetas de la misma columna aprovechan el espacio libre a su lado. Los lienzos anchos colocan los grupos de despliegue uno al lado del otro. Las pantallas estrechas presentan una sola columna. Seleccione un nodo para resaltar sus enlaces inmediatos o elija **Enfocar enlaces** para aislarlos. Abra **Conexiones** para ver la evidencia registrada. Si una tarjeta bloquea una ruta, su relación sigue disponible en esta lista.

Al seleccionar un nodo se abre un inspector junto al grafo en ventanas anchas y una hoja modal en ventanas estrechas. Las pestañas de Prism ofrecen las vistas disponibles de resumen, conexiones, configuración, métricas y registros. El historial de CPU/memoria de las aplicaciones locales proviene del servicio de métricas, no de muestras inventadas cuando se abre el panel lateral. Las lecturas se actualizan con el sondeo; cambiar el ámbito borra la selección anterior. La capacidad desconocida del host no se representa como un indicador medidor. Los controles locales del ciclo de vida siguen los permisos de Console; las aplicaciones remotas siguen gestionándose mediante su stack propietario.

### Contenedores {#containers}

`/containers` en el espacio de trabajo de Omnitron muestra el inventario de Docker de este controlador, incluidos los contenedores del plano de control y los no asignados. En un proyecto, **Todos los stacks** muestra los contenedores locales pertenecientes a ese proyecto y enlaza con sus stacks remotos. La selección de un stack local restringe la tabla a sus etiquetas de propiedad registradas. **Total local** cuenta las filas de ese ámbito.

Al seleccionar un stack remoto o de clúster se muestra la infraestructura de solo lectura agrupada por nodo, con las mismas observaciones que la página de detalle del stack. Cada fila disponible muestra el servicio y el contenedor, con sus puertos informados, ciclo de vida, salud y configuración. Un nodo puede informar un inventario vacío. Un inventario no disponible muestra su cobertura y cualquier motivo informado. Expanda **Servicios configurados** para inspeccionar declaraciones cuyo estado en tiempo de ejecución aún no se ha observado.

La entrada directa carga las ubicaciones de stack faltantes a través del almacén compartido de proyectos. Las ubicaciones desconocidas muestran un estado de carga; las lecturas fallidas explican el fallo y ofrecen Reintentar. La página nunca trata los metadatos de stack no disponibles como prueba de que no existan stacks remotos. La barra de estado gestiona la actualización continua y los lectores concurrentes comparten una misma solicitud.

El inventario muestra el estado observado, la imagen, la salud, los puertos publicados y el ámbito. **Sin informar** no establece el estado de salud, y **No listo** inspecciona la última sonda nativa del contenedor (`probeIssue`) con independencia de la salud agregada de Docker. Abra **Comprobar espacio** para inspeccionar los márgenes de volumen del host, los límites de escritura de MinIO (con protecciones de instantáneas caducadas para que no se puedan reutilizar estimaciones obsoletas) y las reservas de lotes de almacenamiento activas o en pausa. Inspeccione registros desde una fila. Iniciar, detener, eliminar y cargar registros vinculan cada mutación al ID exacto de Docker del contenedor revisado (`expectedContainerId`), muestran el progreso en el contenedor afectado, concilian las respuestas no confirmadas entre actualizaciones y evitan acciones duplicadas concurrentes para que un clic obsoleto no pueda actuar sobre un contenedor recreado. Tras una solicitud de ciclo de vida, Console actualiza el inventario observado antes de habilitar otra acción. Un tiempo de espera agotado o un RPC desconectado significa que el acuse de recibo no está disponible: es posible que la operación ya se haya completado. Console muestra esa incertidumbre y nunca repite la mutación automáticamente. Si la actualización también falla, la tabla conserva el último inventario con un error de lectura separado; inspeccione el estado actual antes de reintentar. Otros fallos conservan el motivo informado. Las acciones del ciclo de vida siguen obedeciendo los roles y la propiedad. Un indicador de **Solo lectura** explica las restricciones del clúster o de la plataforma; enfóquelo para inspeccionar el motivo.

### Despliegues {#deployments}

Abre **Deployments** en el espacio de trabajo del sistema para ver las transferencias y los inicios registrados en todos los proyectos. Elige un proyecto o una pila para acotar la tabla. Una pila registrada con un propietario conocido enlaza a la pila de ese proyecto. Abre **Stacks** para inspeccionar su estado actual, **Releases** para seleccionar una compilación o **Audit** para ver el historial completo de eventos.

La tabla predeterminada muestra el último inicio registrado por pila, incluidos su origen, actor y versión cuando se han registrado. No demuestra lo que se está ejecutando en este momento. La tabla de aplicaciones heredada independiente conserva los registros más antiguos, cuyas etiquetas de versión solicitadas y estados de éxito no establecieron un despliegue de artefacto. Su antigua ruta de mutación está deshabilitada tanto en RPC como en Console; utiliza el flujo de trabajo de versión/pila para desplegar o volver a una versión anterior.

Las observaciones de transferencia siguen al proyecto y la pila seleccionados, incluidas las configuraciones importadas. Cada fila muestra el nodo, la aplicación, la última fase y el mensaje de diagnóstico. **Transfer details** expone el ID de operación, la hora de observación y cualquier ID de versión. Una observación obsoleta o interrumpida indica que se desconoce si se completó. Los controladores anteriores pueden devolver observaciones sin atribución, que tienen una lista desplegable independiente. La página solicita únicamente las vistas permitidas para el usuario actual. La CLI expone las mismas observaciones mediante `omnitron stack progress`.

### Alertas {#alerts}

Abre **Alerts** en la navegación global para ver las alertas de todos los espacios de trabajo. Cuando la barra de estado muestre un recuento de alertas activas, selecciónalo para ir directamente a **Active Alerts** en `/alerts#firing`. Esto también funciona desde un espacio de trabajo de proyecto. El enlace de la barra de estado requiere permiso para leer el resumen de alertas, las alertas activas y las reglas.

Las notificaciones de escritorio y sonoras utilizan el permiso de lectura de alertas activas. La primera lectura correcta registra lo que ya se está disparando. Las alertas posteriores con una gravedad igual o superior a la seleccionada en **Settings** pueden notificarte desde cualquier página, incluso desde una pestaña en segundo plano. Revocar el acceso o cerrar sesión descarta las lecturas pendientes. Una sesión recién autorizada comienza con su propia lista de alertas activas.

La lista de alertas activas muestra hasta las 100 alertas activas más recientes, con su gravedad, mensaje y hora de activación. Una alerta reconocida permanece en la lista hasta que se resuelve. Si las alertas desaparecen antes de que abras el enlace, la sección muestra que no hay alertas activas. Tanto reconocer una alerta como editar su regla requieren el permiso correspondiente; las actualizaciones y eliminaciones de reglas pasan un `expectedRevision` optimista para que las ediciones simultáneas fallen de forma controlada en lugar de sobrescribirse silenciosamente entre sí.

Un panel unificado **Notifications** (construido con `NotificationCenter` de Prism) combina las notificaciones de alertas y flujos en una sola fuente y sincroniza los recibos de lectura privados por cuenta entre pestañas mediante `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` y el evento push `daemon.inbox_changed`. Los cuadros de diálogo de revisión utilizan `ReviewDialog` de Prism para que los encabezados y las acciones de confirmación permanezcan visibles al desplazarse por inventarios extensos.

### Pipelines {#pipelines}

Abre **Pipelines** para editar definiciones y **Runs** para inspeccionar los pasos de una ejecución registrada. El espacio de trabajo seleccionado filtra las definiciones por sus destinos actuales y las ejecuciones por los destinos guardados en el momento de la admisión; puedes buscar ejecuciones directamente e inspeccionar el nombre de automatización original de cada ejecución junto con su ámbito de destino. Una definición con destinos en varias pilas aparece en cada espacio de trabajo coincidente. Un recibo heredado con solo un proyecto aparece bajo **All stacks** para ese proyecto. Desde una ejecución interrumpida, utiliza **Inspect remote receipts** para comprobar el destino o **Continue remaining steps** para reanudar el trabajo revisado.

### Trazas {#traces}

`/traces` es el visor de trazas distribuidas de ámbito del sistema respaldado por `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` y `OmnitronTraces.getServiceMap`. Navegar desde el `traceId` de una entrada de registro abre y carga directamente las trazas coincidentes en una sola consulta mientras conserva el contexto de navegación. Tanto la RPC de lista como la de mapa de servicios se ejecutan en paralelo mediante `Promise.allSettled` en un sondeo cada 15 segundos (con actualización manual mediante el botón de la barra de herramientas o `R`), de modo que un fallo en un endpoint muestra una advertencia sin dejar en blanco la otra vista.

Filtra la lista de trazas recientes (hasta 50 trazas coincidentes, paginadas mediante `AdminDataTable`) por **Service**, **Operation** y **Min duration (ms)**, o restablece todos los filtros con un clic. Al expandir una fila de traza se abre su jerarquía **SpanWaterfall**, que muestra el servicio de cada span, la operación, la barra de línea temporal relativa, la duración y la etiqueta de estado `ok` / `error`. Junto a la lista, **Service Map** tabula los recuentos de llamadas de origen a destino, la latencia promedio y el porcentaje de errores (resaltado cuando la tasa de error supera el 5 %).

### Nodos {#nodes}

`/nodes` — inventario de nodos de la flota. Por nodo:
- Estado, nombre de host y marca de tiempo de última conexión.
- Barra de disponibilidad (90 días de segmentos verdes, amarillos y rojos, respaldada por `getUptimeBar`).
- La hora de la última comprobación de estado registrada se actualiza junto con el estado del nodo, de forma independiente a la agregación histórica más lenta. Si la lectura del historial no está disponible, se conserva la última evidencia y se muestra una advertencia.
- Prueba de conectividad SSH.
- Acciones por nodo: vaciar (drain), eliminar, editar.
- Editar el host, el puerto SSH, el usuario o el método de autenticación de un nodo borra cualquier borrador de credencial SSH introducido y bloquea **Save** hasta que se seleccione explícitamente una clave de la lista o una contraseña para el nuevo destino; las claves descubiertas nunca se seleccionan automáticamente. Renombrar un nodo mantiene sus credenciales almacenadas. Reemplazar una clave cifrada requiere una nueva frase de contraseña o marcar explícitamente la opción para eliminar la frase de contraseña almacenada. Perder el acceso al descubrimiento de claves borra únicamente los campos de clave y frase de contraseña.
- **Diagnose** informa sobre la participación en el clúster, las aplicaciones de nodo en mal estado (haciendo caducar las comprobaciones de disponibilidad obsoletas en lugar de presentar aprobaciones antiguas como actuales) y las operaciones de destinatario anunciadas por ese backend; los filtros de nodos en mal estado mantienen el foco mientras se investigan los diagnósticos acotados. La falta de evidencia de participación de un daemon anterior se muestra como desconocida.

En **Nodes → Managed backend updates**, un administrador elige la compilación y el orden de los servidores. **Stage from controller catalog** distribuye un entorno de ejecución sellado coincidente a cada servidor. La preparación devuelve un enlace de inmediato y muestra el progreso de la cualificación. Revisa el candidato, el propietario y el destino de reversión de cada servidor antes de elegir **Apply reviewed plan**. Los usuarios con permiso de lectura pueden volver a abrir el recibo para ver qué se completó y dónde se detuvo la ejecución. Consulta [traspaso de flota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) para obtener información sobre la preparación de artefactos, los comandos de la CLI y la recuperación.

### Copias de seguridad {#backups}

Abre **Infrastructure → Backups** (`/backups`, ámbito del sistema) para inspeccionar la cobertura de copias de seguridad, los registros de archivo y los recibos de operaciones sin ejecutar mutaciones. La página requiere al menos uno de `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` u `OmnitronBackups.listOperations`. Tanto **Backups** (`/backups?tab=archives|operations`) como **Settings** (`/settings?tab=sessions|security|notifications`) admiten URLs con `?tab=` aptas para marcadores, historial de Atrás/Adelante del navegador y reserva según permisos; **Settings** carga las sesiones activas bajo demanda. Cada pestaña se carga de forma independiente al abrirse, cuenta con un botón manual **Refresh** y oculta las filas anteriores si falla una lectura:

- **Coverage** (`getBackupStatus`): advertencias de pausa de admisión o de operación no confirmada, programaciones configuradas (próxima ejecución, resultado de la última ejecución, fallos, recuentos omitidos y excluidos), exclusiones programadas y cobertura por pila.
- **Archives** (`listBackups`): tabla con búsqueda por origen, base de datos, bucket o ID de archivo, con fecha en UTC y tamaño, indicando explícitamente los orígenes heredados no registrados y el alcance del cuerpo del objeto.
- **Operations** (`listOperations`): recibos de copia de seguridad y restauración pendientes y revisados, incluidos los IDs de operación y los estados `Reviewed · outcome still unknown`.

Los registros de archivo y los nombres de programación mostrados provienen del índice del controlador; no verifican la accesibilidad del destino ni demuestran la disponibilidad para restaurar. Utiliza [`omnitron backup`](./cli.md#backups) para realizar mutaciones y recuperación operativa.

### Proyectos {#projects}

`/projects` es el registro de proyectos de ámbito del sistema, que se actualiza cada 15 segundos mientras la pestaña está visible y se refleja en el selector de espacio de trabajo del encabezado. Busca proyectos registrados por nombre o ruta; cada tarjeta muestra el nombre visible del proyecto y el identificador del registro, los recuentos de pilas registradas activas frente al total (separando los orígenes de configuración principales e importados), la ruta absoluta del directorio, las pilas habilitadas y la antigüedad del registro; seleccionar la tarjeta abre el espacio de trabajo de ese proyecto. Las ediciones del registro protegen frente a revisiones obsoletas cuando los metadatos del proyecto cambian de forma simultánea.

Las acciones disponibles siguen los permisos de `OmnitronProject`:

- **Create project** (`reviewProjectCreation` y `createProject`) — genera la estructura inicial de un proyecto de inicio revisado.
- **Add existing project** (`addProject`) — registra un directorio de repositorio existente que contiene una configuración de Omnitron (tras previsualizarlo con `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — adjunta configuraciones de pila de subdirectorios al proyecto seleccionado.
- **Project settings** (`updateProject`) — actualiza la ruta del repositorio registrado y enumera las configuraciones de pila adjuntas.
- **Remove registration** (`removeProject`) — anula el registro del proyecto sin eliminar archivos ni recursos retenidos en disco, mostrando los motivos de bloqueo (incluido `runningStacks > 0`) cuando la eliminación está bloqueada.

### Sistema {#system}

Abra `/system` para inspeccionar el host que ejecuta un demonio. **Host** selecciona el demonio conectado o un nodo de la malla registrado cuando su rol permite lecturas remotas. El nodo seleccionado y la pestaña de detalle aparecen en la URL. Cada lectura identifica el host que reporta, la hora de recopilación y la duración. **En vivo** realiza sondeos cada cinco segundos mientras la pestaña está visible. Páuselo para comparar cifras o use **Actualizar instantánea del sistema** para obtener una observación.

En Omnitron 0.4.15, **Inspeccionar almacenamiento** abre las lecturas de hardware cuando el host seleccionado reporta un fallo. En la pestaña **Almacenamiento**, el estado del hardware y la capacidad del sistema de archivos permanecen visibles de forma independiente. Puede ver cuántos miembros del espejo están sincronizados incluso cuando un sistema de archivos tiene espacio libre suficiente. Consulte [Diagnosticar un espejo degradado](diagnostics.md#host-storage-health).

El controlador solicita al nodo seleccionado su propia instantánea a través de la malla autenticada. Ambos extremos deben admitir esta lectura. Si un nodo más antiguo rechaza la credencial de la malla, la página indica el nodo y el permiso que debe verificarse. Un visor puede seleccionar un nodo. La credencial del nodo solo puede responder por su propio host.

La carga de CPU, la memoria comprometida, el punto de montaje más lleno y el rendimiento de red comparten un resumen compacto. **Resumen** incluye el tiempo de actividad del host y del demonio, la memoria del proceso, la compilación reportada y la carga expandible por núcleo. **Almacenamiento** enumera todos los puntos de montaje reportados por utilización con sus bytes disponibles. **Red** enumera las interfaces externas reportadas con ambas familias de IP y la velocidad del enlace. En pares actualizados, la tasa agrega las interfaces externas activas una vez que hay muestras disponibles. Los pares más antiguos reportan su alcance original de muestreo de red.

Una instantánea parcial nombra cada recopilador faltante y su motivo. Un par no disponible conserva su última observación con una advertencia. Cambiar de host borra la lectura anterior. Una instantánea con más de 15 segundos de antigüedad se marca como obsoleta. Un reloj remoto adelantado más de 15 segundos se reporta por separado. La CLI y los agentes pueden obtener la misma instantánea con `omnitron --json system --node <id>`.

### Constructor de paneles {#dashboard-builder}

Abra `/dashboard-builder`, seleccione un panel y luego elija **Editar diseño**. **Agregar panel** le permite elegir recuentos de aplicaciones y totales de recursos, historial retenido de CPU o memoria, fallos y reinicios, tiempo de ejecución del controlador o alertas activas. Establezca el título, el ancho y el nombre exacto opcional de la aplicación. Un panel de aplicación sigue al proyecto y al stack seleccionados. Los paneles del controlador identifican su alcance de forma explícita.

Use las opciones de un panel para editarlo, moverlo antes o después (incluidos movimientos directos con teclado con protección contra conflictos frente a ediciones concurrentes de diseño) o eliminarlo. Estas acciones funcionan desde el teclado. Las tarjetas se redistribuyen en una sola columna en pantallas estrechas. La acción **Datos** de un gráfico abre las observaciones exactas detrás de él. Los gráficos históricos usan muestras retenidas con sus marcas de tiempo originales. Las muestras faltantes dejan huecos. Una fuente no disponible o un permiso faltante aparece en el panel afectado. Una solicitud de alerta fallida no puede convertirse en un recuento de cero.

Con **En vivo** en pausa, seleccionar otra fuente de datos o ventana de historial la lee una vez. **Actualizar** solicita otra observación.

**Opciones del panel → Configuración** cambia el nombre, el intervalo de actualización y la ventana de historial. **Nuevo panel** inicia un tablero vacío. **Duplicar** crea un diseño independiente. **Exportar diseño** e **Importar diseño** transfieren JSON versionado entre navegadores. Las importaciones validan el diseño y crean un panel separado. Las ediciones de diseño se guardan en este navegador. Si el almacenamiento rechaza una escritura, exporte el diseño de la sesión antes de cerrar. El documento contiene definiciones de paneles y filtros. Las mediciones y los permisos provienen de la Consola receptora.

### Configuración {#settings}

`/settings` utiliza cuatro pestañas de Prism para la cuenta con sesión iniciada y las preferencias de alerta locales del navegador:

- **General**: muestra el perfil de la cuenta actual (nombre de usuario, nombre visible, rol, ID de usuario) junto con la tarjeta **Tiempo de ejecución del backend** (`BackendRuntimeCard`).
- **Seguridad**: cambio de contraseña de autoservicio validado en el cliente con `consolePasswordError` antes de llamar a `OmnitronAuth.changePassword`.
- **Sesiones**: enumera las sesiones activas de `OmnitronAuth.getActiveSessions`, marca la sesión `current`, revoca sesiones individuales que no son la actual mediante `OmnitronAuth.signOut` y proporciona **Revocar todas las demás** cuando hay más de una sesión adicional activa.
- **Notificaciones**: interruptores locales del navegador (`localStorage`) para notificaciones de escritorio (solicitando permiso de `Notification` del navegador al habilitarlas), alertas sonoras y el umbral mínimo de gravedad (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

La selección de tema (**Claro**, **Oscuro**, **Usar tema del sistema**) se encuentra en el menú **Cuenta** del encabezado y no en una pestaña separada de Configuración.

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

El token de acceso se guarda en `sessionStorage` bajo la clave `omnitron_token` (mediante `SessionTokenStorage` de Prism). Al cerrar sesión se borra y se llama a `OmnitronAuth.signOut({ sessionId })`. Los métodos `signIn`, `validateToken`, `validateSession`, `refreshSession` y `signOut` declaran acceso de transporte anónimo. Los ID de sesión siguen siendo credenciales al portador; el cierre de sesión autenticado verifica además la titularidad.

## RBAC en la interfaz de usuario {#rbac-in-the-ui}

La aplicación web utiliza los tres roles humanos del demonio (`viewer`, `operator`, `admin`) mediante `OmnitronAccess.describe()`. La respuesta se construye a partir de los decoradores RPC activos y las reglas de autorización. No existe una matriz de roles mantenida de forma independiente en el navegador.

| Superficie | Comportamiento |
| --- | --- |
| Navegación y páginas protegidas | Se muestran solo cuando se concede el método de lectura subyacente (`/audit` requiere tanto `OmnitronAudit.available` como `OmnitronAudit.list`; `/pipelines` del proyecto requiere `OmnitronPipelines.listWorkspace`; `/backups` requiere cualquier permiso de lectura de `OmnitronBackups`) |
| Controles de mutación y diálogos | Se ocultan cuando falta la capacidad RPC correspondiente |
| Acceso | Muestra los permisos de método de la cuenta actual; los controles de cuenta de administrador requieren sus propios permisos |
| Espacio de trabajo SSH | Solo para administradores, con comprobaciones en vivo de sesión y titularidad en cada operación |
| Configuración | Preferencias de la cuenta/sesión actual y cambios de contraseña |

`useAccess()` y `Can` consumen capacidades tipadas `service.method`; `AccessBoundary` usa la entrada de autenticación solo de guarda de Prism. Una verificación faltante o fallida no concede nada. El demonio aplica de forma independiente cada solicitud. Consulte [Acceso a la consola](./access.md) para conocer los límites y puntos de extensión.

## Flujo de eventos en tiempo real {#real-time-event-flow}

La aplicación web usa `OmnitronEvents` para actualizaciones en vivo:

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

Los canales se validan frente a `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, etc. — los nombres desconocidos devuelven `400 Bad Request`), y `unsubscribe()` no recibe argumentos porque libera la suscripción del par que realiza la llamada. La Consola utiliza dos transportes para una misma API de Netron. Las llamadas tipadas como `OmnitronLogs.queryLogs` y `OmnitronNodes.getKernelRollout` usan el transporte HTTP bajo `/netron/` (distinguiendo las caídas ambiguas de transporte de los fallos confirmados mediante `isLostRpcAcknowledgement` de `@omnitron-dev/omnitron/dto/services`). Los eventos push usan el transporte WebSocket en `/ws`. El navegador autentica su par Netron y se suscribe a través de `OmnitronEvents`.

La aplicación web se suscribe mediante un único `DaemonWsClient` (`src/netron/ws-client.ts`) que alimenta el almacén compartido en tiempo real. La barra de estado mantiene una suscripción en toda la Consola autenticada, incluida la entrada directa a Acceso, Archivos o Terminal. Las suscripciones de página comparten la misma conexión; salir de una página no desconecta la barra de estado.

**En vivo** significa que tanto la autenticación como la suscripción a eventos se realizaron correctamente. **Sondeo** significa que el envío push no está disponible y el sondeo acotado proporciona las actualizaciones. Liberar el último consumidor restablece de inmediato el estado de conexión; una página previamente conectada no puede dejar atrás un indicador de En vivo obsoleto. El cierre de sesión y las sesiones revocadas cierran sus suscripciones. Estas reglas se aplican a todo rol autorizado.

## Modos de compilación / ejecución {#build--run-modes}

### Modo de desarrollo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

El cliente RPC usa una `baseUrl` relativa, por lo que el servidor de desarrollo de Vite redirige al demonio como proxy (consulte `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP del demonio) y `/ws` → el transporte WebSocket de Netron del demonio en `:9802`. El demonio ya debe estar en ejecución (`omnitron up`).

El servidor de desarrollo se sitúa deliberadamente en `9810`, fuera de `9800`–`9803`. Antes solicitaba el `9802` —el puerto WebSocket del demonio—, por lo que no podía iniciarse mientras el demonio con el que debe comunicarse estaba ejecutándose, y su propio proxy `/ws` apuntaba hacia sí mismo. Inicie sesión con la misma cuenta que utiliza frente a la compilación de producción: la migración `001_initial_schema` inicializa un único usuario `admin` con contraseña `admin` en el primer inicio del demonio, y la contraseña debe cambiarse mediante Configuración → Seguridad antes de la exposición externa. El inicio de la Consola recurre a loopback mientras esta credencial inicial siga en uso. Un maestro rechaza el registro público TCP/HTTP/WebSocket hasta que la comprobación de credenciales confirme que la credencial inicial ya no se acepta; una comprobación no disponible también rechaza la publicación.

### Compilación de producción {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

El paquete compilado se genera en `webapp/dist/`. **No** es servido directamente por el demonio: `omnitron webapp start` inicia un contenedor `omnitron-nginx` que monta `dist/`, lo sirve en `:9800` y actúa como proxy inverso de `/netron/*` hacia el listener HTTP del demonio (`:9801`) y de `/ws` hacia su transporte WebSocket (`:9802`).

Un contenedor nginx en ejecución puede leer este directorio directamente. Para validar mientras la Consola está sirviendo tráfico, utilice la [compilación aislada](#publishing-console-updates) desde la raíz del repositorio de Omni. El directorio de salida debe ser nuevo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Active el backend y el frontend juntos cuando un cambio agregue servicios RPC. `OmnitronAccess` y `OmnitronTerminal` se registran durante el inicio del maestro; copiar los recursos del navegador no puede activarlos. Planifique el reinicio del demonio en torno a las cargas de trabajo supervisadas, verifique los nuevos servicios mediante la CLI y luego cambie los recursos servidos. Mantenga disponible el frontend anterior para revertir cambios.

Antes del reinicio, registre el estado de cada aplicación y el estado de los procesos hijos, no solo el recuento total en línea. Compruebe que los ejecutables nativos sigan existiendo, que el grafo de dependencias instalado resuelva la instancia de Titan prevista y que las comprobaciones de tiempo de ejecución inmutable pasen. Los procesos de larga duración pueden seguir saludables después de que sus dependencias en disco se hayan vuelto incompatibles con un inicio nuevo.

Conserve el backend anterior, el frontend, la configuración, una instantánea consistente de la base de datos, los archivos de bloqueo (`lockfiles`) y los artefactos reales de dependencias. Una revisión de código fuente o un manifiesto de hashes por sí solos no pueden reconstruir un entorno de ejecución vinculado al desarrollo no archivado. No reemplace el hash de integridad antiguo de un experimento para admitir nuevas dependencias; registre una continuación distinta y conserve sus resultados anteriores.

Después de la activación, verifique los permisos efectivos con `omnitron access show`, compare cada proceso que estaba en ejecución previamente con la línea base y compruebe la salud de las aplicaciones además del estado del proceso. Pruebe las vistas de administrador, operador y visor, la revocación de sesiones y una conexión SSH verificada de forma independiente. Verifique que los cambios de confianza y los eventos del ciclo de vida de la terminal aparezcan en Auditoría. Elimine las cuentas de prueba temporales y cierre las shells de prueba después de la verificación.

### Abrir la aplicación web {#open-the-webapp}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia el contenedor `omnitron-nginx` que sirve estáticos + puerta de enlace (`-f`/`--force` lo recrea) |
| `omnitron webapp stop` | Detiene y elimina el contenedor nginx |
| `omnitron webapp status` | Informa si el contenedor de la consola está en ejecución / saludable |
| `omnitron webapp open` | Abre la aplicación web en ejecución en el navegador del sistema (la inicia primero si está detenida) |

Todos los comandos del ciclo de vida de la Consola admiten `--json` con un único resultado estructurado y sin texto de progreso. Un seguimiento fallido tras un inicio exitoso se informa como `outcome: "applied"`, en lugar de dar a entender que la Consola volvió a detenerse. Utilice `omnitron --json webapp status` para inspeccionar el estado observado del contenedor; consulte [Salida de la CLI y resultados del ciclo de vida](./cli.md#webapp-console-ui).

## Selector de proyectos {#project-switcher}

El encabezado muestra el espacio de trabajo indicado por la URL actual. Usa el menú de espacios de trabajo para volver a un proyecto. Al abrir un enlace a otro proyecto accederás al propietario del recurso, incluso en una pestaña nueva. El botón Atrás del navegador regresa a la dirección anterior y a su filtro de pila.

## Datos vacíos y no disponibles {#empty--error-states}

Un inventario completado con cero entradas muestra un estado vacío. Un fallo en la lectura inicial muestra su error y una acción para reintentar. Cuando una actualización falla tras un éxito anterior, las páginas que conservan la última observación la etiquetan como obsoleta. La denegación de acceso borra las lecturas protegidas en la vista afectada. Una respuesta tardía de la vista anterior no puede volver a poblarla. Comprueba el espacio de trabajo actual y los permisos antes de volver a intentarlo.

## Características de rendimiento {#performance-characteristics}

- **División de código** — cada página se carga con `React.lazy`.
- **HMR** — Vite + SWC; instantáneo en desarrollo.
- **Sondeo + push** — las páginas consultan al daemon periódicamente y
  el almacén en tiempo real compartido de `zustand` aplica los eventos enviados
  por push; no hay capa de caché de TanStack/React Query. `usePolledResource` y
  `usePollingEffect` vinculan el sondeo en `useLayoutEffect` (actualizando las
  referencias de callback solo después de renderizados confirmados) para que
  `<Suspense>` de React desconecte los temporizadores y pause las lecturas en
  segundo plano mientras una vista está suspendida u oculta, y los lectores de
  inventario montados sigan disponibles durante los sondeos en fase de diseño.
- **WebSocket** para suscriptores de `OmnitronEvents` — un socket
  `DaemonWsClient` por pestaña.

## Añadir una página nueva {#adding-a-new-page}

1. Coloca la página bajo `src/pages/` y registra su ruta diferida en `src/routes/index.tsx`.
2. Declara el ámbito de sistema o de proyecto de la página, los permisos RPC necesarios y la compatibilidad con el filtro de pila en `src/routes/navigation.tsx`. La barra lateral, la paleta de comandos y el guardia de rutas leen la misma definición. Usa el constructor compartido de URL de espacio de trabajo para los enlaces a recursos.
3. Lee los datos mediante el servicio Netron tipado en `src/netron/client.ts`. Reutiliza el inventario compartido para los datos del proyecto y `usePolledResource` para lecturas que se actualicen de forma independiente.
4. Prueba el acceso directo, los cambios de espacio de trabajo y el rol con menores privilegios que pueda usar la página.

## Antipatrones {#anti-patterns}

- **Almacenar secretos en `localStorage`.** Usa únicamente el token de
  autenticación; para los secretos reales, `OmnitronSecrets` del daemon es el
  lugar adecuado.
- **Hacer sondeo en lugar de suscribirse.** Cuando `OmnitronEvents` ya emita el
  cambio, úsalo; le ahorra al daemon muchos viajes de ida y vuelta RPC.
- **Omitir `AuthGuard`.** Toda ruta protegida debe situarse bajo el envoltorio
  `<AuthGuard>`; las comprobaciones de autenticación ad hoc por página divergen
  con el tiempo.
- **Llamar al daemon directamente con `fetch`.** Usa los proxies de servicio
  tipados de `src/netron/client.ts`; transportan el token bearer y te ofrecen
  tipado de extremo a extremo a partir de los DTO del daemon.

## Administración de SSH y roles {#ssh-and-role-administration}

El [espacio de trabajo SSH](./terminal.md) ofrece pestañas de terminal independientes, vista dividida, búsqueda, revisión de pegado y un ciclo de vida compartido entre CLI y backend mediante Xec. Se carga de forma diferida y permanece montado entre navegaciones tras el primer uso.

[Acceso](./access.md) muestra la política del daemon en ejecución a cada rol humano. Los administradores pueden crear cuentas, cambiar roles y revocar sesiones. Los cambios en las cuentas y sus filas de auditoría se confirman conjuntamente; las consultas del directorio de cuentas nunca devuelven hashes de contraseñas ni secretos de segundo factor.

## Navegación compacta y desplazamiento {#compact-navigation-and-scrolling}

Las páginas de Console usan una única ruta de migas de pan para la ubicación y la navegación. Un encabezado oculto de nivel uno y el título de la pestaña del navegador mantienen el nombre de la página por accesibilidad. Las migas superiores usan enrutamiento del lado del cliente, de modo que navegar entre secciones preserva los espacios de trabajo montados y sus sesiones SSH. Las acciones de página permanecen junto a las migas de pan; los encabezados de contenido siguen identificando tarjetas y subsecciones.

El elemento activo de la barra lateral identifica la sección propietaria del recurso abierto. Las migas de pan superiores enlazan a inventarios que el operador puede leer. El botón Atrás del navegador restaura la página de origen con su espacio de trabajo y filtro originales.

El shell de la aplicación ocupa el área de visualización disponible. Su encabezado, navegación y barra de estado permanecen dentro de la ventana, mientras que las páginas ordinarias se desplazan en la región principal. Los paneles SSH y el lienzo de topología gestionan su propio desplazamiento interno. La barra de estado oculta progresivamente los detalles secundarios en pantallas estrechas, manteniendo el estado de la conexión y la salud de la aplicación. Los tokens de tema de Prism proporcionan los colores de fondo, texto, cursor y selección del terminal.


### Retroalimentación de operaciones {#feedback-for-operations}

Las tareas iniciadas por el usuario responden de inmediato en su punto de acción. El componente compartido `OperationStatus` de Console muestra el nombre de la operación, el contexto relevante y el tiempo de espera transcurrido; los botones de carga de MUI evitan envíos repetidos. Después de diez segundos, el estado indica explícitamente que sigue esperando confirmación. Son indicadores de espera, no estimaciones de progreso. Los lectores de pantalla reciben el estado de la operación sin una actualización hablada cada segundo; se respetan las preferencias de movimiento reducido.

La conexión y el cierre de SSH, la apertura y el guardado de archivos, los controles de transferencia, los cambios de cuenta y rol, las importaciones de pilas, las lecturas, planes y cambios de topología, el guardado de definiciones de automatización, la limpieza de versiones y la actualización manual de nodos usan esta retroalimentación. Los errores permanecen en el diálogo o espacio de trabajo donde se solicitó la operación. Las mutaciones no se reintentan automáticamente. Un tiempo de espera agotado en la solicitud no debe describirse como prueba de que la operación remota falló o fue cancelada.

Durante una actualización en segundo plano, la vista autorizada actual puede retener la última lectura exitosa. Una actualización explícita muestra su propio estado de espera. Las transferencias mantienen el progreso de bytes/archivos procedente del daemon; una subida en espera de publicación no implica finalización por el mero hecho de haberse transmitido todos los bytes.

El contrato de diseño para cada acción nueva es el mismo: confirmación inmediata, un estado de espera veraz, un resultado confirmado o un fallo procesable, y detalles bajo demanda. Mantén la retroalimentación principal junto al control que inicia la acción; evita banners y diálogos duplicados. Una finalización desconocida es un estado distinto, nunca un éxito ni un porcentaje inventado. El foco del teclado y los avisos de estado accesibles forman parte de la acción, no son un modo de interacción adicional.

La CLI y los agentes deben recibir las mismas categorías de resultado e identificadores de diagnóstico que Console. En HTTP RPC, errores numéricos estables distinguen entre acceso denegado (403), identidad perdida (401), conflictos (409) y autoridad no disponible (503). Ni un indicador de carga ni una cadena de error en inglés constituyen un contrato de automatización.

### Lectura de un evento de registro expandido {#reading-an-expanded-log-event}

Un evento expandido continúa la fila seleccionada en una sola superficie, con un acento estrecho para el nivel y contexto alineado separado por divisores finos. Los mensajes multilínea mantienen los saltos de línea y los tokens largos se ajustan dentro del área de visualización. En ventanas estrechas, el mensaje pasa debajo de su hora, aplicación y nivel, y los campos de metadatos se apilan.

Pulsar **Intro** o **Espacio** en la fila la expande. **Escape** contrae el evento y devuelve el foco al control desplegable. Los campos de la aplicación, las horas del evento y de captura, el flujo de origen, la traza y las etiquetas siguen siendo legibles sin abrir una tarjeta JSON. **Evento sin procesar** expone el registro original completo, incluida la secuencia de captura y los metadatos de recepción. **Copiar JSON** copia ese registro e informa de un fallo del portapapeles ofreciendo un texto seleccionable como alternativa.

### Tablas, filtros y superposiciones {#tables-filters-and-overlays}

Los componentes compartidos `Table` y `AdminDataTable` de Prism contienen el desplazamiento horizontal dentro de `TableViewport`. Enfoca una región de tabla con nombre para desplazarte con el teclado; las filas con `onRowClick` también aceptan Intro y Espacio sin interceptar enlaces ni botones anidados. La paginación permanece fuera de las filas desplazables y se reorganiza cuando su contenedor es estrecho. `maxHeight` limita las filas, no la paginación. Console asigna a las tablas operativas anchas un ancho mínimo legible en lugar de comprimir sus columnas dentro de la ventana.

Auditoría es un historial exclusivo para administradores de las acciones del plano de control en todos los proyectos; el selector de espacio de trabajo no lo filtra. Los filtros de recurso, acción y actor son explícitos. Cada fila muestra una marca de tiempo compacta, la acción, el resultado y el actor. Expándela con un clic, Intro o Espacio para leer la hora exacta, el recurso, el origen y los detalles estructurados mediante el mismo renderizador de campos que los registros de aplicación. Escape contrae los detalles. Los identificadores largos se ajustan dentro de la fila.

Las insignias de actor mantienen la distinción entre **Cliente local** (`omnitron-local`, CLI o MCP admitidos mediante el socket Unix privado), **Sistema** (la acción propia del daemon), **Servicio** (otro principal del plano de control) y **Usuario** (una cuenta de Console). La identidad completa almacenada sigue disponible en los detalles; una insignia no inventa un nombre de usuario ni fusiona principales distintos.

**Cargar anteriores** congela la página visible y sigue el ID de la última entrada. El servidor ordena los empates de marcas de tiempo por ID y compara las marcas de tiempo dentro de PostgreSQL, por lo que la menor precisión de marcas de tiempo de JavaScript no puede omitir registros. **Reanudar** o **Actualizar** vuelve a la página más reciente. Un cursor eliminado requiere actualizar; un historial no disponible no se representa como un registro vacío en buen estado. Los detalles estructurados están acotados y las credenciales se censuran tanto al escribir como al leer, incluidos los arreglos anidados de registros antiguos. Los marcadores de posición históricos `[object]` no pueden recuperar información que nunca se almacenó.

Acceso utiliza un menú compacto de acciones de cuenta, una referencia de roles contraíble y una búsqueda de permisos limpiable con un estado explícito de sin coincidencias. Los permisos siguen proviniendo del daemon; la reorganización visual no cambia la política.

Los formularios y menús heredan las anulaciones de MUI de Prism. Los diálogos llenan las áreas de visualización pequeñas usando `100dvh`; su contenido se desplaza mientras los botones de acción permanecen accesibles. Las etiquetas de menú largas se ajustan en varias líneas, los pares de formularios se apilan en ventanas pequeñas y las acciones secundarias de cuenta devuelven el foco del teclado a su disparador al cerrarse. Abre un diálogo de confirmación para revisar una operación; el mero hecho de abrir un menú o formulario no la ejecuta.

La selección de espacio de trabajo emplea el mismo menú de MUI y el mismo espaciado de Prism que las acciones de fila, los controles Select y los menús contextuales. Los grupos de menú tienen un espaciado simétrico en los divisores y el menú se desplaza dentro del área de visualización como una única región de teclado. Las teclas de flecha se mueven entre elementos; Inicio/Fin alcanzan sus extremos. **Añadir proyecto** abre el formulario de registro existente y solo se ofrece con `OmnitronProject.addProject`; abrir el formulario no registra nada.

Ejecuta todas las pruebas de Console con `pnpm --dir apps/omnitron/webapp test`. Este comando incluye tanto `test/webapp` como las pruebas ubicadas junto al código en `webapp/src` usando los mismos alias que el conjunto del paquete, incluidos los puntos de conexión reales de los nodos de topología.

Console pasa el tema compartido `omnitronTheme` de Prism a `PrismProvider`. El tema proporciona las superficies claras y oscuras, la geometría de los componentes y los estados de interacción.

## Espacio de trabajo de automatización {#automation-workspace}

Los administradores usan **Pipelines** para editar dependencias de tareas, seleccionar destinos de ejecución y revisar una definición exacta antes de iniciar una ejecución. Abre una ejecución registrada para inspeccionar sus pasos y su salida. [Ejecución y recuperación de pipelines](./automation.md)

**Flows** conecta orígenes, decisiones y salidas. Un administrador puede probar un evento de ejemplo e inspeccionar un efecto propuesto antes de activar el grafo en el espacio de trabajo seleccionado. [Crear un flujo de eventos](./flows.md)

**Agent Studio** conecta a un operador con un equipo mediante conectores de suscripción locales. En el espacio de trabajo del sistema, una entrevista puede recomendar una plantilla inicial de proyecto. En un espacio de trabajo de proyecto, la conversación pertenece a ese proyecto y puede limitarse a una pila. Los borradores, los archivos adjuntos y los envíos pendientes permanecen aislados en su conversación original, y se rechazan los ID de destino de consulta duplicados. El operador revisa la propuesta. La creación y el despliegue de archivos usan los permisos y el proceso de revisión de sus respectivos servicios. [Prueba Agent Studio](./studio.md#try-agent-studio)

## Configuración de vigilancia {#watch-configuration}

Al volver a habilitar la observación, se utiliza la última configuración de arranque o recarga aceptada por el demonio, incluida una configuración seleccionada de un proyecto registrado. No vuelve a descubrir una configuración no relacionada desde el directorio de trabajo del llamador. Los observadores de compilación de las aplicaciones registradas aparecen en el mismo estado de observación que los observadores de archivos clásicos.

Las lecturas de definiciones, las compilaciones iniciales y las recompilaciones por observación resuelven las etiquetas de origen del compilador y los diagnósticos de forma relativa a la entrada de origen. No dependen del directorio de trabajo del proceso controlador. El código fuente de los paquetes del espacio de trabajo se compila bajo la misma política de resolución; los paquetes instalados conservan su identidad de dependencia en tiempo de ejecución.


## Espacio de trabajo de archivos {#file-workspace}

[Archivos](./files.md) proporciona dos ubicaciones de nodos independientes con pestañas, edición de texto con verificación de versión y copias duraderas entre nodos. Las pestañas y las áreas de visualización de tablas de Prism comparten el shell de la consola; CodeMirror se carga únicamente cuando se abre un documento. Las ventanas estrechas conservan ambos paneles detrás de un selector A/B. La exportación predeterminada es `/`, limitada por la autorización de administrador y la cuenta del sistema operativo del demonio; la configuración del nodo puede restringir las raíces, dejarlas de solo lectura o deshabilitar el acceso. Al seleccionar un directorio se exponen modos explícitos de archivo comprimido y de empaquetado y restauración, con formatos sondeados en los nodos elegidos. El progreso de la transferencia distingue entre instantáneas, codificación, bytes de red, restauración y publicación incompleta; los fallos de limpieza conservan una acción dedicada de reintento.


## Contratos de API compartidos {#shared-api-contracts}

La consola y la CLI comparten los contratos de transmisión exportados por `@omnitron-dev/omnitron/dto/services`. La cobertura de copias de seguridad, las consultas de auditoría, el estado de salud de los nodos, el progreso del despliegue gradual y el progreso de compilación de versiones se declaran en la capa DTO común; las implementaciones del demonio consumen las mismas definiciones. Las exportaciones de tipos de servicio existentes siguen disponibles por compatibilidad. La verificación de tipos de la consola no carga las implementaciones del demonio, la base de datos ni los servicios, y una prueba de regresión del grafo del compilador hace cumplir ese límite.

## Publicación de actualizaciones de la consola {#publishing-console-updates}

Desde una copia de trabajo del código fuente, `pnpm --filter @omnitron/console build` verifica los tipos y compila en un directorio temporal antes de publicar. `omnitron webapp build` sigue la misma ruta. Nunca permite que Vite vacíe el directorio que nginx está sirviendo.

Los recursos con hash se admiten antes de reemplazar de forma atómica el nuevo HTML, mientras el directorio montado permanece en su lugar. Las URL existentes no pueden cambiar sus bytes. El publicador conserva al menos tres generaciones y un período de gracia de siete días; la limpieza solo elimina los archivos registrados en su libro de publicaciones cuyos bytes no hayan cambiado. Nunca poda archivos no relacionados. El libro de registro y un bloqueo exclusivo de escritura se ubican junto a `dist`, fuera de la raíz web. Un publicador terminado de forma abrupta deja un bloqueo con su PID para su inspección; verifique que el proceso se haya detenido antes de eliminarlo.

El congelador de entorno de ejecución rechaza un paquete que contenga un directorio `webapp` sin `webapp/dist/index.html`. Incluya la consola precompilada completa antes de congelar; un paquete intencionalmente sin interfaz gráfica omite `webapp` por completo. Nunca altere un entorno de ejecución sellado para añadir recursos faltantes: prepare un artefacto completo, verifíquelo, luego actívelo mediante el flujo de trabajo de [traspaso de backend](./backend-handoff.md) y reconcilie el contenedor de la consola con `omnitron webapp start`.

Solo se almacenan en caché las respuestas exitosas de recursos: las URL con hash de contenido son inmutables; los recursos sin hash requieren revalidación después de una hora. Las respuestas fallidas, incluidos los fragmentos faltantes (404), utilizan `Cache-Control: no-store`. Esto evita que un archivo temporalmente ausente mantenga a un navegador en una ruta fallida tras la recuperación. Los navegadores que almacenaron en caché dichos fallos de versiones anteriores pueden requerir una recarga forzada.

Una pestaña abierta conserva su compilación cargada. La consola compara su ID de compilación con la versión en `/console-version.json` utilizando el [monitor de actualizaciones de Prism](../frontend/prism/components.md#update-notices). Dos avisos ofrecen **Recargar** por diferentes motivos.

- **Actualización de la consola disponible.** El servidor informó un ID de compilación diferente.
- **No se pudo cargar esta página.** Un recurso no se pudo cargar. Compruebe la conexión antes de asumir que hay una nueva compilación disponible.

Una ruta fallida deja montados los editores y terminales abiertos. Guarde su borrador y compruebe cualquier operación pendiente antes de elegir **Recargar**. La protección contra cambios sin guardar del editor de archivos también se aplica a una recarga explícita. La consola no actualiza automáticamente la página ni repite un comando.

Desde la raíz del código fuente de Omni, utilice `pnpm exec xec build-console --out-dir` con un nuevo destino para verificar, empaquetar y sellar una compilación candidata. Para publicar desde una copia de trabajo revisada, ejecute el siguiente comando. Vuelve a compilar y actualiza el directorio `webapp/dist` de esa copia de trabajo.

```bash
pnpm exec xec build-console
```

Conserve la copia de trabajo revisada anterior, el bloqueo y los recursos para recuperación. Una actualización solo de la consola no reinicia el demonio, las aplicaciones ni los trabajadores de experimentos. La actualización del código de backend sigue siendo una [operación de mantenimiento del demonio](./daemon.md#updating-a-source-runtime) independiente.

La consola configura el motor de gráficos utilizado por Prism con los renderizadores de líneas/áreas y barras, leyendas, interacción por teclado, barra de herramientas, exportaciones y anotaciones. Otros consumidores de Prism mantienen su motor predeterminado. Añada importaciones de gráficos adicionales en el archivo `src/charts.ts` de la consola al introducir otro tipo de gráfico. Los fragmentos de MUI/Emotion conservan el orden de inicialización del código fuente; pruebe la aplicación compilada en un navegador después de cambiar las reglas de fragmentación, no se conforme únicamente con un código de salida exitoso del empaquetador.

El conjunto de pruebas de regresión del publicador incluye el reemplazo interrumpido de HTML, recursos de pestañas abiertas existentes, conflictos de URL inmutables y retención acotada. Ejecútelo con `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica en diagnósticos de nodos {#historical-coverage-in-node-diagnostics}

La lectura de replicación separa una cola actual saludable de la cobertura anterior a la existencia de recibos duraderos. Expanda **Historial previo a los recibos · cobertura y brechas** para ver cada rango de origen auditado, las filas comprobadas/esperadas, los registros existentes y restaurados, la hora de verificación, la precisión conservada y el historial anterior no disponible. Esto utiliza la misma evidencia que `omnitron node check`; consulte el [procedimiento de recuperación](./cluster.md#history-before-delivery-receipts).

Cuando una recuperación revisada cierra una brecha conocida, el panel desplegable muestra su explicación, la hora de verificación y la fuente de prueba independiente. La auditoría original permanece disponible; ninguna advertencia sin resolver se borra mediante una lectura exitosa de la cola actual.


### Seguimiento de registros en vivo e historial completo {#live-log-tail-and-complete-history}

La tarjeta de aplicación comienza con hasta 200 entradas de registro. Con un cursor, el seguimiento en vivo consulta en intervalos de dos segundos con una ventana acotada de hasta 50 eventos coincidentes por consulta y retiene hasta 2,000 filas en el navegador. Una ventana llena se marca explícitamente: una ráfaga puede superar lo que muestra el seguimiento. Utilice un rango de tiempo histórico y paginación para obtener el registro completo retenido en la base de datos, incluidos los eventos que llegan tarde con marcas de tiempo de origen anteriores. Los indicadores de captura/diario y de confirmación de la base de datos describen el almacenamiento duradero de forma independiente a esta visualización acotada. Un indicador de ingesta saludable no garantiza que todas las filas almacenadas estén actualmente en pantalla.


### Versiones y despliegues actuales {#releases-and-current-deployments}

La vista **Estado de despliegue** en Versiones y detalles de la pila combina el inventario existente del proyecto con el historial de despliegues. Muestra el recuento real de aplicaciones en ejecución/configuradas de cada pila y la accesibilidad de los nodos. El último despliegue registrado tiene fecha y enlace por separado. El recuento de artefactos almacenados del controlador utiliza el filtro de proyecto seleccionado. Compilar un artefacto no inicia una pila. Los administradores pueden abrir **Versiones → Podar** para previsualizar la poda a nivel de proyecto o de todo el sistema (protegiendo las selecciones de pilas activas) y confirmar la eliminación con el resumen SHA-256 `review` revisado de la vista previa.

**Historial: prueba** es una etiqueta histórica neutral. **Git: sin rama remota** describe una observación del control de código fuente en tiempo de compilación, no un despliegue local. Los procesos que no acreditan su versión actual muestran **Versión actual no informada**. Las lecturas fallidas y los nodos inaccesibles permanecen desconocidos. Las actualizaciones de inventario reutilizan el almacén compartido del espacio de trabajo; cambiar de proyecto descarta las respuestas tardías del espacio de trabajo anterior.

Los recibos de lanzamiento verificados aparecen por separado del historial de despliegues, con cobertura por nodo y razones concretas cuando falta evidencia o hay conflictos. **Inspeccionar archivos instalados** inicia una comparación explícita de solo lectura con los archivos retenidos. La acción muestra el progreso y mantiene su resultado con marca de tiempo separado de la identidad de lanzamiento: los archivos instalados modificados, las versiones base ambiguas y los backends de nodos no compatibles no se convierten en una versión en ejecución verificada. Los puntos de entrada coincidentes se etiquetan como comprobaciones parciales, no como integridad completa de la instalación.

`omnitron release status <project>` utiliza el mismo modelo de lectura; añada `--inspect-installed` para realizar la misma comparación en disco bajo demanda. Consulte [Versiones y verificación](./releases.md#understand-what-is-built-and-what-is-running) para conocer los límites de evidencia, el formato JSON y los códigos de salida.

## Véase también {#see-also}

- [CLI](./cli.md) — la misma superficie de operador desde la terminal
- [Referencia de servicios](./services-reference.md) — cada RPC que consume la aplicación web
- [Arquitectura](./architecture.md) — dónde se ubica la aplicación web
- [Prism](../frontend/prism/index.md) — proporciona el cliente RPC `@omnitron-dev/prism/netron` que utiliza la aplicación web, además de componentes selectos de interfaz de usuario (la mayor parte de la interfaz es MUI)
- [netron-browser](../frontend/netron/browser.md) — el transporte RPC subyacente en el navegador sobre el cual se construye el cliente netron de Prism
