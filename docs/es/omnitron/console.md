---
sidebar_position: 11
id: "es/omnitron/console"
slug: "/es/docs/omnitron/console"
title: "Consola web"
description: "Encuentra la aplicación adecuada, interpreta juntos el estado de disponibilidad y las métricas, y compara una vista de Console con una comprobación de solo lectura en la CLI."
locale: "es"
canonicalId: "omnitron/console"
canonicalSha256: "1f83bd3986707b61"
---

# Consola web {#web-console}

Console te ayuda a responder dos preguntas distintas. **¿Está el proceso en línea?**
Comprueba su instancia y generación. **¿Puede servir tráfico?** Inspecciona las
comprobaciones de disponibilidad de la aplicación y su observación más reciente.

En una instalación que operes, ejecuta primero `omnitron webapp status`. Cuando
Console esté en ejecución, abre la URL indicada en ese informe e inicia sesión. El atajo
`omnitron webapp open` también puede iniciar una instancia temporal de Console si está detenida.
Usa el comando status para una comprobación de solo lectura.

Esta guía sigue a [Console 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42/apps/omnitron/webapp).
Utiliza los mismos servicios RPC de Netron que la CLI. El espacio de trabajo seleccionado
y tus permisos determinan qué datos y acciones están disponibles.

## Leer una advertencia {#read-a-warning}

Las capturas de pantalla utilizan datos de ejemplo de una compilación preliminar de Console.
Compara el stack, la disponibilidad y las métricas. Selecciona una imagen para abrirla a tamaño completo.

<ConsoleGuide hydrate="visible" locale="es" />

1. En **Sample → staging → Overview**, compara **Process** y **Health**
   para `search`. Las siete aplicaciones están en línea. Una informa una advertencia.
2. Abre **search → Overview**. Cuatro de cinco comprobaciones pasan. La cola de indexación
   informa 42 documentos en espera, con el más antiguo en cola hace 35 segundos.
3. Abre **Metrics**. Tres solicitudes han devuelto 5xx desde que se inició el proceso.
   El recuadro de latencia cubre 60 segundos y los gráficos muestran cinco
   minutos. No puedes datar los errores solo a partir de ese total.
4. Usa **View logs** en la vista general de la aplicación para inspeccionar el intervalo
   en torno a la advertencia. Comprueba si la cola se está
   vaciando antes de considerar un reinicio. El recuento por sí solo no puede indicarte
   si la indexación se ha estancado.

Para obtener una segunda vista del mismo stack, usa el
[generador de comandos de solo lectura](./cli.md#inspect-one-stack) con el proyecto
`sample` y el stack `staging`. Si alguno de los nombres difiere de tu objetivo
actual, cambia primero de espacio de trabajo.

### ¿Qué ejecución estoy leyendo? {#which-launch}

En la tarjeta de la aplicación local, lee **Runtime → Generation** junto con el
identificador del controlador y el ID de proceso. Una aplicación puede conservar su nombre tras un
reinicio. Revisa estos tres paneles antes de sacar una conclusión.

| Panel | Qué cubre la lectura | Qué hacer a continuación |
| --- | --- | --- |
| **Overview** | El estado del proceso y la disponibilidad están separados. Un informe de una generación distinta no puede verificar esta ejecución. | Lee primero las advertencias y los fallos. Si el informe expiró o la actualización falló, comprueba la marca de tiempo antes de confiar en resultados anteriores. |
| **Logs** | El seguimiento sigue al identificador local de la aplicación. Puede abarcar varias ejecuciones. | Compara las horas con la ejecución. Usa **Pause** para leer una ventana estable y **Refresh logs** para obtener los datos una vez. |
| **Metrics** | El agregado corresponde al identificador local. El historial de CPU y memoria requiere un permiso independiente. | Elige **History** y luego **Data** para ver los valores más reciente, medio y pico. Un guion significa que no hay muestra actual. Un cero significa un cero medido. |

**View logs** mueve el foco a la pestaña Logs. Guarda en marcadores la URL de la aplicación
con `?tab=logs` o `?tab=metrics`. El texto de búsqueda queda fuera de la URL.
Cambiar de panel detiene las lecturas en segundo plano del panel anterior.

## Ámbito del espacio de trabajo y del stack {#workspace-and-stack-scope}

**Omnitron** muestra el controlador y sus procesos locales. **Projects** abre el registro. Elige un proyecto para trabajar con sus stacks, aplicaciones y despliegues. Páginas como **Logs** y **Topology** están disponibles en ambos espacios de trabajo y muestran el inventario correspondiente.

Por ejemplo, supón que los proyectos `reports` y `billing` ejecutan ambos una aplicación llamada `api` en un stack `dev`. Desde el **Overview** del sistema, abre la fila `reports/dev/api`. El destino es `/projects/reports/apps/dev/api`. El encabezado identifica el proyecto y **Applications** está activo en la barra lateral. Con acceso al inventario, la ruta de navegación superior abre la lista de aplicaciones. Un enlace compartido, una nueva pestaña y una recarga identifican todos la misma aplicación. El botón Atrás del navegador vuelve al espacio de trabajo del que venías.

Elige **All stacks** para ver el inventario completo de un proyecto. Elige un stack para acotar las listas, por ejemplo `/projects/reports/apps?stack=dev`. Los detalles del stack tienen su propia dirección, como `/projects/reports/stacks/dev`. Una versión pertenece a su proyecto de compilación y puede tener observaciones de varios stacks. Seleccionar un stack acota esas observaciones y establece el objetivo de despliegue inicial.

La insignia del espacio de trabajo cuenta los stacks del proyecto. El pie de página resume el ámbito actual. En pantallas estrechas, el encabezado muestra únicamente el nombre del stack. Abre el selector para leer un nombre largo completo.

## Ubicación coherente de las acciones {#consistent-action-placement}

Los controles horizontales de tarjetas y filas sitúan la eliminación en el borde inicial, con espacio
adicional antes de los comandos ordinarios. Los pies de tarjeta mantienen esos comandos ordinarios
juntos en el borde final, y los grupos se ajustan en varias líneas en pantallas estrechas. Los controles que solo muestran un icono
identifican su acción y recurso para las tecnologías de asistencia.

Los menús de desbordamiento usan el componente compartido `RowActions`: primero los comandos ordinarios,
y al final los comandos destructivos detrás de un separador. La navegación por teclado sigue ese
orden y Escape vuelve a su activador. Los diálogos de confirmación mantienen Cancelar
antes de la confirmación destructiva explícita. Reordenar los controles nunca elimina las
comprobaciones de rol, restricciones de propiedad, estados deshabilitados ni pasos de confirmación.

## Un único modelo de teclado {#one-keyboard-model}

Console utiliza tres niveles de foco: **Console → región del espacio de trabajo → control**.
El anillo de foco visible marca el control activo; la selección de archivos es independiente del
cursor. La paleta de comandos utiliza la misma navegación autorizada que la barra lateral.
Los comandos de teclado invocan las acciones existentes y preservan las comprobaciones de permisos,
los diálogos de confirmación y los estados deshabilitados.

| Ámbito | Teclas | Acción |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Buscar una página o comando disponible |
| Console | Ctrl/Cmd+/ | Abrir la guía de teclado |
| Regiones | F6 / Shift+F6 | Avanzar / retroceder entre navegación, herramientas, tablas y espacios de trabajo |
| Vista actual | `/`, R | Enfocar la búsqueda disponible; actualizar la vista actual |
| Controles | Tab / Shift+Tab | Moverse entre controles; las flechas operan pestañas y menús |
| Tablas | Up/Down, Home/End, Page Up/Down | Recorrer filas; Enter abre, Space selecciona, Escape vuelve al área de visualización |
| Lista de archivos | Tab / Shift+Tab | Entrar en un panel por su lista de archivos; cambiar A/B, incluso en pantallas estrechas |
| Archivos | Escape | Alternar entre la lista de archivos y sus controles |
| Lista de archivos | Shift+Up/Down, Space, Ctrl/Cmd+A | Ampliar la selección, alternar un archivo, seleccionar las entradas cargadas |
| Archivos | Enter, Left/Right, Alt+Left/Right | Abrir, directorio padre/seleccionado, historial de directorios |
| Archivos | Ctrl/Cmd+L | Editar la ruta actual |
| Archivos | F2, F4, F5, Delete | Renombrar, abrir/editar, copiar al otro panel, mover a la papelera |
| Logs | Home | Saltar a los registros mostrados más recientes |
| Topology | 0, 1 | Ajustar el gráfico, restaurar una escala legible |

Al entrar en un panel de archivos mediante Tab desde la barra lateral, F6 o el foco programático, el foco recae sobre
su lista de archivos, igual que al seleccionar una fila con el puntero. Tab cambia entonces entre A y B.
Escape entra en las herramientas del panel, donde está disponible la navegación normal con Tab; Escape
vuelve a la lista. Hacer clic en un campo de entrada o en un selector mantiene de forma deliberada su
comportamiento nativo. F6 se mueve entre las regiones del espacio de trabajo, excluyendo las rutas de navegación anidadas.
También sale de la entrada SSH; en un diálogo de edición recorre las pestañas, herramientas
y el documento de ese diálogo, nunca los controles en segundo plano. Sus demás atajos y la entrada de texto permanecen en esa superficie;
Console no intercepta comandos escritos, texto en composición ni eventos de teclas ya gestionados.
Los diálogos suspenden los comandos en segundo plano. Un espacio de trabajo de Archivos o SSH retenido y oculto
no puede ejecutar atajos para otra página.

La paleta de comandos usa `CommandPalette` de Prism; el comportamiento compartido de tablas y búsqueda
proviene de `TableViewport` y `SearchInput` de Prism. Las nuevas secciones de Console deben usar
estas primitivas y `data-keyboard-region` para las regiones significativas. Los botones existentes de
búsqueda/actualización pueden exponer `data-console-command`; los espacios de trabajo especializados
registran acciones contextuales con `useConsoleActions`, habilitadas solo mientras son visibles.
Evita instalar otro listener global de keydown. Mantén la función callback de cada comando
compartida con su control de puntero y vuelve a comprobar los permisos en el límite RPC.

## Evidencia de dependencias en la topología {#dependency-evidence-in-topology}

La topología combina el estado medido de procesos/contenedores con las relaciones configuradas.
`OmnitronProject.getTopology` utiliza las mismas definiciones de aplicaciones, el mismo resolutor de
infraestructura, la misma precedencia de entorno y las mismas referencias de bóveda del stack que el generador de lanzamientos.
Los diagnósticos de solo lectura usan metadatos de arranque capturados y archivos de configuración;
nunca importan módulos de arranque de la aplicación ni compilan el código fuente de la aplicación. Los metadatos
se preservan entre transferencias de backend. Cuando no hay ninguna declaración capturada disponible,
se siguen mostrando las dependencias de archivos/entorno y la cobertura se marca como incompleta.
Extrae endpoints de bases de datos, Redis, S3 y servicios declarados, además de `dependsOn`.
No se requiere ninguna configuración de grafo aparte. Los servicios compartidos reciben enlaces de
cada consumidor; los endpoints externos son nodos separados con estado **configured / unknown**
hasta que exista evidencia independiente en tiempo de ejecución.
Un endpoint de loopback local puede coincidir con un contenedor compartido en otro proyecto del
mismo daemon cuando su servicio y puerto publicado identifican exactamente a un proveedor.
Las direcciones de loopback remotas permanecen en su nodo físico; las coincidencias ambiguas siguen siendo
endpoints configurados. La vista del sistema limita las advertencias de cobertura específicas de la aplicación a
las aplicaciones que muestra, mientras que las vistas de proyecto conservan la cobertura de su stack.

Selecciona un nodo y abre **Connections** para inspeccionar proveedores, consumidores y las
claves de configuración que establecen cada relación. Las flechas apuntan del consumidor al
proveedor; los enlaces de propiedad indican **Provisioned for**. Los enlaces de dependencia discontinuos describen
configuración, no tráfico medido. La información de usuario, las rutas de URL, los parámetros de consulta, los hashes
y las credenciales nunca entran en esta respuesta de topología. Las definiciones faltantes o la falta de
soporte del backend producen un mensaje de datos incompletos en lugar de un
grafo vacío aparentemente completo.

El espacio de trabajo del sistema combina las aplicaciones y contenedores de este daemon con observaciones remotas
de stacks entre proyectos; un espacio de trabajo de proyecto acota ese inventario. Esto no es una traza de paquetes: las
conexiones arbitrarias creadas únicamente dentro del código de la aplicación no se infieren, y la configuración
actual puede diferir de la de un proceso que aún no se haya reiniciado. Un contenedor en verde
confirma su estado de salud informado, no la conexión de cada consumidor hacia él.

La CLI devuelve la misma evidencia:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Los carriles de consumidores y proveedores dejan espacio para los enlaces y se redistribuyen en una columna en pantallas
estrechas. Seleccionar un nodo resalta sus conexiones; el inspector también proporciona
una representación textual. El plano de control aparece una sola vez como el espacio de trabajo del sistema,
no como un proyecto de aplicación vacío. La identidad del paquete lo distingue de una aplicación de
usuario que casualmente se llame `omnitron`.

## Stack tecnológico {#tech-stack}

| Capa | Elección |
| ----- | ------ |
| Framework | React 19 |
| Compilación | Vite 8 con `@vitejs/plugin-react-swc` |
| Enrutamiento | `react-router-dom` 7 |
| Componentes de UI | `@mui/material` (Emotion), con componentes selectos de `@omnitron-dev/prism` |
| Cliente RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) sobre HTTP + WebSocket |
| Gráficos | `Chart` / `useChart` de Prism (ApexCharts con carga diferida) |
| Grafos | `@xyflow/react` (topología, grafos de dependencias) |
| Estado | Stores de `zustand` en `src/stores/` |
| División de código | `React.lazy()` por página; xterm se carga con SSH; los componentes de Prism usan subrutas explícitas |

## Estructura del sistema de archivos {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — recursos estáticos entregados tal cual
- `src/`
  - `main.tsx` — punto de entrada
  - `app.tsx` — raíz <App/>
  - `routes/` — definición de rutas
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — secciones de Console con carga diferida
  - `components/` — bloques de construcción compartidos de UI
  - `hooks/` — hooks personalizados de React
  - `netron/` — cliente Netron y enlaces tipados de servicios del daemon
  - `auth/` — sesión, permisos efectivos y acceso a páginas
  - `stores/` — stores de estado de zustand
  - `assets/` — iconos
  - `utils/`
  - `stubs/` — stubs de fs/path para módulos integrados de Node incorporados por Prism
:::

## Mapa de rutas {#route-map}

La barra lateral y la paleta de comandos utilizan los mismos destinos, permisos y cinco
grupos de tareas (**Espacio de trabajo**, **Entrega**, **Observabilidad**, **Infraestructura**
y **Administración**). El encabezado ofrece un activador etiquetado **Comandos**
(`Ctrl/Cmd+K`) y un menú **Cuenta** que muestra tu nombre de usuario y rol, opciones
explícitas de tema (**Claro**, **Oscuro**, **Usar tema del sistema**), **Atajos de teclado**
y **Cerrar sesión**. El demonio verifica cada lectura o acción cuando la Console la invoca.
Después de iniciar sesión, abre un recurso por su espacio de trabajo y nombre público. Las
direcciones no válidas o no autorizadas muestran un aviso de no disponibilidad con un enlace directo
a la primera página de inicio accesible sin volver a ejecutar las consultas denegadas; los marcadores
guardados validan los permisos y los stacks existentes antes de navegar.

| Dónde | Secciones | URL de ejemplo |
| --- | --- | --- |
| Sistema | Proyectos, Nodos, Copias de seguridad, Espacio de trabajo SSH, Archivos, Trazas, Alertas, Acceso, Auditoría, Sistema, Configuración y Recuperación del propietario | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proyecto | Aplicaciones y Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Vista general, Agent Studio, Flujos, Versiones, Despliegues, Pipelines, Registros, Métricas, Topología, Contenedores y Constructor de paneles | `/` y `/projects/reports`, `/flows` y `/projects/reports/flows`, `/metrics` y `/projects/reports/metrics?stack=dev` |

Una aplicación de proyecto local se abre en la sección **Aplicaciones** de su proyecto. Un despliegue remoto abre el stack que lo reporta. Un proceso independiente pertenece al controlador y puede inspeccionarse desde **Vista general** del sistema. El permiso de una cuenta para inspeccionar un proceso y su permiso para iniciarlo o detenerlo se verifican por separado.

## Página por página {#page-by-page}

### Vista general {#dashboard}

Elige un proyecto y un stack para ver sus aplicaciones, incluidas las observadas en un
nodo remoto. En el espacio de trabajo del sistema, el inventario abarca los procesos de este demonio.
El resumen cuenta las aplicaciones en línea y los stacks en ejecución, y totaliza la CPU y la
memoria residente reportadas para la selección.

Lee **Proceso** y **Estado** en conjunto. Una aplicación puede estar en línea mientras su
sonda de estado está fallando. **Estado desconocido** significa que el controlador no tiene ninguna observación.
Los fallos confirmados y las aplicaciones degradadas aparecen primero. Usa el campo de búsqueda
de aplicaciones (**Filtrar aplicaciones**; Escape limpia el texto manteniendo el foco)
junto con **Requiere atención** para acotar la tabla. Las aplicaciones detenidas ocultan los
valores de marcador de posición en cero para CPU, memoria, tiempo de actividad y reinicios; **Distribución de recursos**
abarca únicamente las aplicaciones en línea. Si la URL selecciona un stack que ya no existe
en el proyecto, Vista general muestra una advertencia con **Ver todos los stacks**. **Métricas**
también tiene un enlace directo desde el espacio de trabajo del sistema. Con el acceso adecuado, un
nombre local abre esa aplicación y un nombre remoto abre el stack que la reportó.

Expande **Distribución de recursos** para comparar las seis lecturas más altas de CPU o memoria
de la selección. A partir de Console 0.4.13, el título y el chevrón comparten un único botón desplegable. Quienes navegan con teclado pueden enfocarlo con Tab y alternarlo con Enter o Espacio. La escala sigue a la lectura más alta. La CPU puede superar el 100 % cuando
se utilizan varios núcleos. Una actualización fallida identifica el origen y conserva las
últimas lecturas disponibles. Antes de la primera lectura exitosa del inventario, Console muestra
el error y ofrece **Reintentar**. El sondeo periódico se pausa cuando la pestaña está oculta.

### Lista y detalle de aplicaciones {#apps-list--detail}

Abre **Aplicaciones** en un proyecto. Cada fila identifica un despliegue y su stack, estado del proceso, estado de salud observado, instancias, PID, tiempo de actividad, CPU y memoria. Busca por nombre de aplicación o de stack, o filtra por estado del proceso. Al limpiar esos filtros se restaura el inventario dentro del stack seleccionado.

Para una aplicación local, **Vista general** muestra las mediciones de su proceso, los grupos de procesos declarados y las comprobaciones de estado. **Registros** muestra sus entradas de registro y filtros de nivel, abriéndose directamente para el entorno de ejecución seleccionado y conservando los filtros de lista anteriores al regresar. **Métricas** carga su historial al abrirse. Los operadores con los permisos correspondientes pueden iniciar una aplicación detenida, reiniciar o detener una en ejecución, o actualizar las observaciones. Cada fila valida su identificador calificado de aplicación y mantiene un bloqueo síncrono en curso por identificador para que los clics concurrentes sobre un proceso no puedan duplicar comandos mientras las demás filas siguen respondiendo; los errores permanecen acotados a ese proyecto, stack e identificador. Si un comando agota el tiempo de espera o pierde su confirmación RPC, Console recomienda comprobar el proceso antes de reintentar y actualiza el inventario en lugar de informar el fallo como certeza. Las acciones de ciclo de vida remotas pertenecen al stack de destino.

### Stacks {#stacks}

**Stacks** muestra tarjetas para el ámbito actual, incluyendo el estado del entorno de ejecución, las aplicaciones en línea
y configuradas, y el recuento de nodos.

Abre un stack para inspeccionar su entorno de ejecución. El resumen muestra la disponibilidad, la cobertura
(incluido `X/Y nodes observed` cuando el inventario de aplicaciones es parcial),
el estado de replicación (marcando `Check replication on N node(s)` cuando un nodo
reporta gravedad o un último error incluso con la cola al día) y cualquier fallo observado
o problema de preservación (`Not ready`). **Entorno de ejecución** enumera las aplicaciones y la
infraestructura junto con un interruptor **Detalles del proceso** que mantiene colapsadas las columnas de PID, tiempo de actividad
y de instancia única hasta que se soliciten. **Versiones e historial**
carga la evidencia de lanzamiento y los resultados registrados de forma diferida al abrirse y consulta el estado de la versión
solo mientras está activo. **Configuración** muestra la declaración y la política de infraestructura.
Para un operador con un cambio permitido, esta pestaña es **Configuración y acciones**.
Iniciar, desplegar y detener utilizan las rutas habituales de revisión y autorización.

Un stack con una detención firmada confirmada ofrece **Reanudar aplicaciones instaladas** a los operadores. La página de detalles muestra el recibo de cada destino, las aplicaciones confirmadas y el motivo del fallo. Tras una recuperación parcial o un recibo heredado, **Revisar nueva detención…** abre el inventario para una nueva revisión. Consulta [Reanudar aplicaciones instaladas](./projects.md#resume-installed-applications).

**Diagnosticar**, en la tarjeta de un stack o en su página de detalles, abre un informe de disponibilidad
bajo demanda. Es independiente de Iniciar: nunca aprovisiona servicios, inicia aplicaciones,
ejecuta comandos de estado de contenedores ni aplica migraciones. El indicador de progreso
aparece de inmediato; los resultados incluyen una hora de observación, motivos individuales y
próximas acciones. **Requiere atención** oculta las comprobaciones verificadas. Una actualización fallida conserva
el informe anterior y lo marca como obsoleto.

El informe distingue entre **Verificado**, **Cambio planificado**, **Bloqueado** y
**No verificado**. Un contenedor de PostgreSQL ausente puede ser una creación planificada;
un nombre perteneciente a otro stack o un puerto ocupado constituye un bloqueo. Las imágenes faltantes
requieren una descarga (pull); los volúmenes con nombre faltantes comenzarán vacíos. Los montajes de enlace (bind mounts) faltantes bloquean
el inicio en lugar de tratarse como un directorio de configuración vacío utilizable.

El diagnóstico de solo lectura utiliza declaraciones de arranque guardadas y la configuración estática actual
de la aplicación. Las declaraciones faltantes o modificadas permanecen sin verificar. Los administradores
pueden usar **Actualizar declaraciones…**, que importa explícitamente código de proyecto de confianza
en procesos aislados y luego repite el diagnóstico. Este es un permiso
independiente del permiso para ver el informe.

La primera implementación comprueba los requisitos previos locales de Docker. Para los stacks remotos,
valida la configuración y la ubicación, pero deja explícitamente sin verificar los requisitos previos del host
de destino; nunca utiliza el Docker de esta estación de trabajo como evidencia para
un nodo remoto. Utiliza el diagnóstico de Nodos y `omnitron infra inspect project/stack`
para obtener la evidencia complementaria de RPC y servicios del host. Las credenciales de la base de datos,
el esquema, las migraciones y el arranque exitoso de la aplicación quedan fuera de esta comprobación.

Las proporciones de stacks y aplicaciones significan **en ejecución / configurados** y **despliegues en línea /
configurados**, respectivamente. Un proyecto con un stack remoto en ejecución
y un stack local detenido muestra `1/2 stacks`, y seis aplicaciones declaradas en ambos
stacks muestran `6/12 apps`. Seleccionar solo el stack local da `0/1` y `0/6`.
El pie de página y el panel leen los stacks y las aplicaciones de la misma respuesta de inventario;
las respuestas tardías no pueden reemplazar los contadores de otro espacio de trabajo. Las observaciones fallidas
conservan sus recuentos con un marcador de obsolescencia. El menú del espacio de trabajo muestra los totales de stacks
configurados para los proyectos inactivos en lugar de presentar un estado no observado como activo.

La tarjeta de versión de un stack local etiqueta su selección persistente como **Versión para el próximo inicio**. Abre **Desplegar
versión…** para comprobar una versión. **Preparar versión** verifica sus archivos antes de una
ventana de mantenimiento. Si faltan las declaraciones del candidato o están obsoletas, un
administrador puede elegir **Actualizar declaraciones…** para esa versión y stack.
El cuadro de diálogo vuelve a comprobar la admisión después de la captura. **Inspeccionar stack** abre el
destino cuando sus procesos actuales deben detenerse.
Tras una detención confirmada, **Desplegar** inicia el código seleccionado. **Usar árbol de trabajo…**
aparece en los stacks locales detenidos que permiten inicios desde código fuente. Inicia el stack
desde su directorio registrado y cambia la selección para futuros reinicios.

En **Revisar detención…**, activa **Conservar infraestructura** para detener únicamente las
aplicaciones. La confirmación pasa a ser **Detener aplicaciones**, y el inventario
etiqueta los recursos retenidos como **Contenedores conservados**. Con la opción desactivada,
**Detener stack** elimina los **Contenedores a eliminar** enumerados después de que salgan las aplicaciones.
Cambiar de modo descarta la revisión anterior y obtiene un nuevo resumen (digest); la confirmación
permanece deshabilitada mientras la revisión de reemplazo se está cargando, está incompleta o no es compatible
con el controlador. Un espectador puede inspeccionar el mismo inventario, pero no puede ejecutar ninguna de las dos
detenciones. Los contenedores retenidos siguen siendo visibles en el diagnóstico del entorno de ejecución incluso cuando el estado de la aplicación
es **Detenido**. Ninguno de los dos modos borra la versión seleccionada, y ambos deshabilitan
la reanudación automática de aplicaciones hasta un inicio explícito.

El ID seleccionado representa la intención de lanzamiento. El estado actual de la aplicación y cualquier evidencia de versión
procedente del propietario describen la ejecución real. Un registro de transferencia o un
ID seleccionado por sí solos no pueden demostrar que cada proceso en ejecución cargó esa versión.
Consulta [Fijar un stack local](./releases.md#pin-a-local-stack) para conocer los límites de la CLI y de la
recuperación de datos.

### Registros {#logs}

El visor global incluye los registros de aplicaciones locales y replicados. Selecciona un identificador exacto de aplicación y, opcionalmente, un nodo remoto registrado. El valor predeterminado sigue siendo el registro del demonio; elegir **Todas las aplicaciones** elimina ese filtro de aplicación.

**Nodos → Diagnóstico → En ejecución en este nodo → Registros** lleva tanto la aplicación como el nodo del registro a `/logs?app=…&node=…`. Esto funciona para aplicaciones cuyo proyecto de producción no está registrado en la máquina local. El mismo diagnóstico muestra el veredicto de estado de salud de cada aplicación y las comprobaciones individuales, por separado de su estado de proceso: un proceso en línea puede seguir teniendo una cola de correo en mal estado.

Diagnóstico informa el transporte RPC, la autenticación, la vigencia de los latidos (heartbeat) y el tiempo de reintento por separado de la cola de replicación pendiente y los acuses de recibo. Los errores de lectura conservan su causa en lugar de aparecer como una cola vacía o un nodo no examinado. Las reparaciones históricas muestran recuentos separados de verificados y restaurados; un diario de conciliación ilegible permanece como advertencia. La misma interpretación está disponible mediante `omnitron node check <id>`; consulta [diagnóstico operativo](./diagnostics.md#rpc-connection-and-replication).

Diagnóstico separa el canal de replicación del retransmisor de telemetría opcional. Cada nodo actualizado expone su observación de retransmisión: un controlador puede informar un agregador de base de datos local; un trabajador informa explícitamente **no aplicable** y apunta a la replicación durable. Un endpoint faltante en un backend anterior permanece como **no disponible**, al igual que los errores de autenticación y conectividad. La CLI y la Consola interpretan el mismo contrato; la ausencia nunca se convierte en una lectura saludable o de pérdida cero inventada.

El modo en vivo consulta periódicamente `OmnitronLogs.streamLogs`; los rangos de tiempo y las páginas anteriores usan `queryLogs`. Ambos aplican los mismos filtros de nodo, aplicación, nivel y etiqueta. La paginación del historial congela ambos límites `from` y `to` y vuelve a leer la fila límite en cada página; si el historial cambia debajo del cursor, la Consola te pide actualizar en lugar de omitir o duplicar entradas. Borrar los filtros conserva los parámetros URL del proyecto y stack seleccionados. La búsqueda de aplicación, nodo y mensaje permanece visible. **Filtros** expande etiquetas, niveles, rangos de tiempo y el comando CLI copiable; su contador muestra los grupos de filtros avanzados activos incluso cuando está contraído. Contraer este panel no restablece la consulta. Los mensajes ocupan una línea separada en pantallas estrechas y se expanden con Enter, Espacio o un puntero, incluidas las entradas sin metadatos estructurados. Los colores del texto y de la gravedad siguen el tema claro u oscuro activo.
La búsqueda coincide con texto literal del mensaje en los registros almacenados. El filtro de nivel coincide exactamente con cada nivel seleccionado en las vistas en vivo e históricas. Elige `unknown` para encontrar mensajes cuya fuente no proporcionó una gravedad reconocible. Para la misma selección en un nodo remoto, usa `omnitron logs <app> --node <node> --level unknown`. Un filtro CLI jerárquico como `--level warn` también incluye gravedades superiores. Expande una fila para inspeccionar su nodo de origen, sus metadatos estructurados y —cuando haya un `traceId` presente— saltar directamente a esa traza distribuida en **Trazas** sin perder tus filtros de registros.

El control de copia proporciona `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` para el alcance de aplicación/nodo seleccionado. Los filtros de búsqueda, nivel y tiempo no se incluyen en ese comando base; el parámetro `--grep` de la CLI es una expresión regular.

### Métricas {#metrics}

**Métricas** usa gráficos de Prism para CPU y memoria residente, con ventanas de 5 minutos, 15 minutos y 1 hora. Los intervalos son promedios de 10 segundos, 30 segundos y 1 minuto respectivamente. Las etiquetas de tiempo usan la zona horaria local del navegador; los valores en bytes usan unidades binarias (KiB, MiB, GiB). La CPU no está limitada al 100 %.

En el espacio de trabajo del sistema, las tarjetas resumen los procesos del controlador. En un proyecto, cuentan las aplicaciones en sus stacks seleccionados, usando el mismo inventario que **Aplicaciones**. Los historiales conservan la identidad de la métrica, la aplicación y el nodo que informa. Los alias de stacks remotos se resuelven a partir de los despliegues de stack y el registro de nodos; no se incluye un nombre de aplicación coincidente en otra máquina. Los totales por aplicación son el valor predeterminado; las líneas de procesos hijos son opcionales y no deben sumarse a los totales del padre.

- Selecciona un chip de serie con el puntero o el teclado para ocultarlo o mostrarlo, y compara directamente fuentes etiquetadas de CPU y memoria (incluidas lecturas compactas accesibles en pantallas móviles).
- **Datos** abre una tabla desplazable con teclado con el último valor, la media, el pico, el recuento de muestras y la hora de la última muestra. La media y el pico describen los intervalos devueltos, no valores extremos sin procesar a nivel de evento.
- Los intervalos faltantes interrumpen la línea. Una ventana vacía y una consulta fallida tienen estados diferentes; las actualizaciones fallidas conservan el gráfico anterior con una advertencia visible.
- **En vivo** controla el sondeo cada 10 segundos. La actualización manual sigue disponible. Cambiar el alcance o la ventana carga esa selección una vez incluso cuando **En vivo** está en pausa.
- La ingestión de registros es explícitamente a nivel de todo el demonio. El panel opcional **Almacén de registros** muestra recuentos acumulados para todos los proyectos, independientemente de la ventana de tiempo seleccionada. El escaneo de su almacén se ejecuta solo mientras está expandido, como máximo una vez por minuto de forma automática.

Usa el [Constructor de paneles](#dashboard-builder) en cualquiera de los espacios de trabajo para componer paneles. Sus gráficos de CPU y memoria usan las mismas observaciones retenidas que la página **Métricas** del proyecto.

### Topología {#topology}

La acción **Espacio de trabajo** abre el [editor de objetivos](./topology.md): borradores versionados, validación de ubicación, evidencia de conexiones y aceptación revisada. Los objetivos aceptados son independientes de la configuración de despliegue y reinicio; el editor no ejecuta migraciones en tiempo de ejecución.

`/topology` es un diagrama de despliegue construido a partir de `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` y `OmnitronInfra.listContainers`. Muestra las máquinas, aplicaciones, servicios aprovisionados y puerta de enlace del stack seleccionado. Las aristas representan la propiedad o dependencias de servicio declaradas, no el tráfico de red observado. Una lectura incompleta se etiqueta explícitamente.

El grafo se abre a una escala legible (100 % cuando cabe una tarjeta), en lugar de encoger cada despliegue dentro de la ventana. Las tarjetas compactas de Prism muestran un nombre, estado y lecturas clave; las listas de procesos, identificadores de imagen y configuración completa permanecen en el inspector. Los grafos de dependencias usan carriles de consumidor/proveedor con un canal de enrutamiento claro; en pantallas estrechas pasan a una sola columna. Los grafos sin evidencia de dependencias usan una cuadrícula compacta. El inspector de Conexiones explica la evidencia de cada enlace.

La barra de herramientas proporciona búsqueda de nodos, vistas de grafo y de lista, zoom, bloqueo de ubicación, pantalla completa y actualización. **Ajustar grafo** muestra todos los nodos. Haz clic en el porcentaje para volver a una escala legible. Arrastra el lienzo para desplazarte, pellizca para hacer zoom o mantén pulsado Ctrl/Command mientras desplazas la rueda para hacer zoom. Cuando el lienzo tiene el foco, las teclas de flecha desplazan la vista, `+` y `-` hacen zoom, `0` ajusta el grafo y `1` restaura una vista legible. El minimapa tiene un margen interior alrededor de su área visible y aparece cuando el lienzo tiene espacio suficiente, incluso cuando hay un inspector abierto.

Arrastra una tarjeta para reposicionarla. Una tarjeta enfocada se mueve con las teclas de flecha. Mantén pulsada la tecla Shift para moverla más distancia. **Bloquear posiciones de nodos** evita movimientos accidentales. Las ubicaciones persisten entre sondeos y recargas en este navegador para el proyecto y stack seleccionados. **Organizar nodos** borra esas ubicaciones y restaura el diseño adaptable. Buscar o seleccionar un nodo lo trae a la vista a una escala legible. Mover una tarjeta cambia únicamente su posición en el mapa.

Los enlaces declarados usan puertos distintos y rodean las tarjetas intermedias. Las dependencias compartidas usan pistas separadas. Las conexiones entre tarjetas de la misma columna usan el espacio libre junto a ellas. Los lienzos anchos colocan los grupos de despliegue uno al lado del otro. Las pantallas estrechas presentan una columna. Selecciona un nodo para resaltar sus enlaces inmediatos o elige **Enfocar enlaces** para aislarlos. Abre **Conexiones** para ver la evidencia registrada. Si una tarjeta bloquea una ruta, su relación sigue disponible en esta lista.

Al seleccionar un nodo se abre un inspector junto al grafo en ventanas anchas y una hoja modal en ventanas estrechas. Las pestañas de Prism ofrecen el resumen, conexiones, configuración, métricas y registros disponibles. El historial de CPU/memoria para aplicaciones locales proviene del servicio de métricas, no de muestras inventadas al abrir el cajón. Las lecturas se actualizan con el sondeo; cambiar el alcance borra la selección anterior. La capacidad desconocida del host no se muestra como un indicador de medida. Los controles del ciclo de vida local siguen los permisos de la Consola; las aplicaciones remotas siguen gestionándose a través de su stack propietario.

### Contenedores {#containers}

`/containers` en el espacio de trabajo de Omnitron muestra el inventario de Docker de este controlador, incluidos los contenedores del plano de control y los no asignados. En un proyecto, **Todos los stacks** muestra los contenedores locales pertenecientes a ese proyecto y enlaza a sus stacks remotos. Una selección de stack local restringe la tabla a sus etiquetas de propiedad registradas. **Total local** cuenta las filas en ese alcance.

Al seleccionar un stack remoto o de clúster se muestra la infraestructura de solo lectura agrupada por nodo, con las mismas observaciones que la página de detalles del stack. Cada fila disponible muestra el servicio y el contenedor, con sus puertos informados, ciclo de vida, estado de salud y configuración. Un nodo puede informar un inventario vacío. Un inventario no disponible muestra su cobertura y cualquier motivo informado. Expande **Servicios configurados** para inspeccionar declaraciones cuyo estado en tiempo de ejecución aún no se ha observado.

La entrada directa carga las ubicaciones de stack faltantes a través del almacén de proyectos compartido. Las ubicaciones desconocidas muestran un estado de carga; las lecturas fallidas explican el fallo y ofrecen Reintentar. La página nunca trata los metadatos de stack no disponibles como prueba de que no existen stacks remotos. La barra de estado controla la actualización continua y los lectores concurrentes comparten una única solicitud.

El inventario muestra el estado observado, imagen, estado de salud, puertos publicados y alcance. **Sin informar** no establece el estado de salud. Inspecciona los registros desde una fila. Iniciar, detener, eliminar y cargar registros vinculan cada mutación al ID de Docker exacto del contenedor revisado (`expectedContainerId`), muestran el progreso en el contenedor afectado y evitan acciones duplicadas concurrentes para que un clic obsoleto no pueda actuar sobre un contenedor recreado. Después de una solicitud de ciclo de vida, la Consola actualiza el inventario observado antes de habilitar otra acción. Un tiempo de espera agotado o un RPC desconectado significa que el acuse de recibo no está disponible: la operación puede haberse completado ya. La Consola muestra esa incertidumbre y nunca vuelve a ejecutar la mutación automáticamente. Si la actualización también falla, la tabla conserva el último inventario con un error de lectura separado; inspecciona el estado actual antes de reintentar. Otros fallos conservan su motivo informado. Las acciones de ciclo de vida siguen obedeciendo a los roles y la propiedad. Un indicador de **Solo lectura** explica las restricciones del clúster o de la plataforma; enfócalo para inspeccionar el motivo.

### Despliegues {#deployments}

Abre **Despliegues** en el espacio de trabajo del sistema para ver las transferencias y los inicios registrados entre proyectos. Elige un proyecto o stack para filtrar la tabla. Un stack registrado con un propietario conocido enlaza al stack de ese proyecto. Abre **Stacks** para inspeccionar su estado actual, **Lanzamientos** para seleccionar una compilación o **Auditoría** para ver el historial completo de eventos.

La tabla predeterminada muestra el último inicio registrado por stack, incluidos su origen, actor y lanzamiento cuando se registró. No prueba lo que se está ejecutando ahora. La tabla heredada separada de aplicaciones conserva registros más antiguos, cuyas etiquetas de versión solicitadas y estados de éxito no establecían un despliegue de artefactos. Su antigua ruta de mutación está deshabilitada tanto en RPC como en la Consola; usa el flujo de trabajo de lanzamiento/stack para desplegar o volver a un lanzamiento anterior.

Las observaciones de transferencia siguen el proyecto y stack seleccionados, incluidas las configuraciones importadas. Cada fila muestra el nodo, la aplicación, la última fase y el mensaje de diagnóstico. **Detalles de transferencia** expone el ID de operación, la hora de observación y cualquier ID de lanzamiento. Una observación obsoleta o interrumpida muestra que se desconoce si se completó. Los controladores anteriores pueden devolver observaciones sin atribución, que tienen una lista desplegable separada. La página solicita únicamente las vistas permitidas para el usuario actual. La CLI expone las mismas observaciones mediante `omnitron stack progress`.

### Alertas {#alerts}

Abra **Alertas** en la navegación global para ver las alertas de todos los espacios de trabajo. Cuando la barra de estado muestre un recuento de alertas activándose, selecciónelo para ir directamente a **Alertas activas** en `/alerts#firing`. Esto también funciona desde un espacio de trabajo de proyecto. El enlace de la barra de estado requiere permiso para leer el resumen de alertas, las alertas activas y las reglas.

Las notificaciones de escritorio y de sonido utilizan el permiso de lectura de alertas activas. La primera lectura exitosa registra lo que ya se está activando. Las alertas posteriores con una gravedad igual o superior a la seleccionada en **Configuración** pueden notificarle desde cualquier página, incluida una pestaña en segundo plano. Revocar el acceso o cerrar sesión descarta las lecturas pendientes. Una sesión recién autorizada comienza con su propia lista de alertas activas.

La lista de alertas activas muestra hasta las 100 alertas activándose más recientes, con su gravedad, mensaje y hora de activación. Una alerta reconocida permanece en la lista hasta que se resuelve. Si las alertas desaparecen antes de que abra el enlace, la sección muestra que no hay alertas activas. Reconocer una alerta y editar su regla requieren cada uno el permiso correspondiente; las actualizaciones y eliminaciones de reglas pasan un `expectedRevision` optimista para que las ediciones concurrentes fallen de forma controlada en lugar de sobrescribirse entre sí de forma silenciosa.

Un panel unificado de **Notificaciones** (construido con `NotificationCenter` de Prism) combina las notificaciones de alertas y flujos en un solo canal y sincroniza los recibos de lectura privados por cuenta entre pestañas mediante `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` y el evento push `daemon.inbox_changed`. Los diálogos de revisión utilizan `ReviewDialog` de Prism para que los encabezados y las acciones de confirmación permanezcan visibles al desplazarse por inventarios largos.

### Pipelines {#pipelines}

Abra **Pipelines** para editar definiciones y **Ejecuciones** para inspeccionar los pasos de una ejecución registrada. El espacio de trabajo seleccionado filtra las definiciones por sus destinos actuales y las ejecuciones por los destinos guardados en la admisión; puede buscar ejecuciones directamente e inspeccionar el nombre de automatización original de cada ejecución junto con su ámbito de destino. Una definición con destinos en varios stacks aparece en cada espacio de trabajo coincidente. Un recibo heredado que solo incluye un proyecto aparece en **Todos los stacks** para ese proyecto. Desde una ejecución interrumpida, utilice **Inspeccionar recibos remotos** para comprobar el destino o **Continuar con los pasos restantes** para reanudar el trabajo revisado.

### Trazas {#traces}

`/traces` es el visor de trazas distribuidas con ámbito de sistema respaldado por `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` y `OmnitronTraces.getServiceMap`. Navegar desde el `traceId` de una entrada de registro abre y carga las trazas coincidentes directamente en una sola consulta mientras preserva el contexto de navegación. Tanto la RPC de lista como la del mapa de servicios se ejecutan en paralelo mediante `Promise.allSettled` en un sondeo de 15 segundos (con actualización manual mediante el botón de la barra de herramientas o `R`), por lo que un fallo en un endpoint muestra una advertencia sin dejar en blanco la otra vista.

Filtre la lista de trazas recientes (hasta 50 trazas coincidentes, paginadas mediante `AdminDataTable`) por **Servicio**, **Operación** y **Duración mínima (ms)**, o restablezca todos los filtros con un clic. Al expandir una fila de traza se abre su jerarquía **SpanWaterfall**, que muestra el servicio de cada span, la operación, la barra de línea de tiempo relativa, la duración y el indicador de estado `ok` / `error`. Junto a la lista, **Mapa de servicios** tabula el recuento de llamadas de origen a destino, la latencia media y el porcentaje de errores (resaltado cuando la tasa de error supera el 5%).

### Nodos {#nodes}

`/nodes` — inventario de nodos de la flota. Por cada nodo:
- Estado, nombre de host y marca de tiempo de última actividad.
- Barra de tiempo de actividad (90 días de segmentos verdes/amarillos/rojos, respaldada por `getUptimeBar`).
- La hora de la última comprobación de estado registrada se actualiza junto con el estado del nodo, de forma independiente a la agregación histórica más lenta. Si la lectura del historial no está disponible, se conserva la última evidencia y se muestra una advertencia.
- Prueba de conectividad SSH.
- Acciones por nodo: drenar, eliminar, editar.
- Editar el host, el puerto SSH, el usuario o el método de autenticación de un nodo borra cualquier borrador de credenciales SSH introducido y bloquea **Guardar** hasta que se seleccione explícitamente una clave o contraseña de la lista para el nuevo destino; las claves descubiertas nunca se seleccionan automáticamente. Cambiar el nombre de un nodo conserva sus credenciales almacenadas. Reemplazar una clave cifrada requiere una nueva frase de contraseña o marcar explícitamente la opción para eliminar la frase de contraseña almacenada. Perder el acceso al descubrimiento de claves solo borra los campos de clave y frase de contraseña.
- **Diagnosticar** informa sobre la participación en el clúster, las aplicaciones de nodo en mal estado (haciendo caducar las comprobaciones de disponibilidad obsoletas en lugar de presentar aprobaciones antiguas como actuales) y las operaciones de destinatario anunciadas por ese backend; los filtros de nodos en mal estado mantienen el foco mientras se investigan los diagnósticos con ámbito. La falta de evidencia de participación de un daemon antiguo se muestra como desconocida.

En **Nodos → Actualizaciones de backend gestionado**, un administrador elige la compilación y el orden de los servidores. **Preparar desde el catálogo del controlador** distribuye un entorno de ejecución sellado coincidente a cada servidor. La preparación devuelve un enlace de inmediato y muestra el progreso de la calificación. Revise el candidato, el propietario y el destino de reversión de cada servidor antes de elegir **Aplicar plan revisado**. Los observadores pueden volver a abrir el recibo para ver qué se completó y dónde se detuvo la ejecución. Consulte [traspaso de flota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) para obtener información sobre la preparación de artefactos, los comandos de la CLI y la recuperación.

### Copias de seguridad {#backups}

Abra **Infraestructura → Copias de seguridad** (`/backups`, ámbito de sistema) para inspeccionar la cobertura de copias de seguridad, los registros de archivo y los recibos de operaciones sin ejecutar mutaciones. La página requiere al menos uno de los permisos `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` o `OmnitronBackups.listOperations`. Cada pestaña se carga de forma independiente al abrirse con un botón manual **Actualizar** y oculta las filas anteriores si falla una lectura:

- **Cobertura** (`getBackupStatus`): advertencias de pausa de admisión o de operaciones sin confirmar, programaciones configuradas (próxima ejecución, resultado de la última pasada, fallos, recuentos omitidos y excluidos), exclusiones programadas y cobertura por stack.
- **Archivos** (`listBackups`): tabla en la que se puede buscar por origen, base de datos, bucket o ID de archivo con fecha UTC y tamaño, indicando explícitamente los orígenes heredados no registrados y el ámbito del cuerpo del objeto.
- **Operaciones** (`listOperations`): recibos de copia de seguridad y restauración pendientes y revisados, incluidos los ID de operación y los estados `Reviewed · outcome still unknown`.

Los registros de archivo y los nombres de programación mostrados proceden del índice del controlador; no verifican la accesibilidad del destino ni demuestran la disponibilidad para restaurar. Utilice [`omnitron backup`](./cli.md#backups) para realizar mutaciones y recuperación operativa.

### Proyectos {#projects}

`/projects` es el registro de proyectos con ámbito de sistema, que se actualiza cada 15 segundos mientras la pestaña está visible y se refleja en el selector de espacios de trabajo del encabezado. Busque proyectos registrados por nombre o ruta; cada tarjeta muestra el nombre visible del proyecto y el identificador de registro, el recuento de stacks activos frente al total de stacks registrados (separando los orígenes de configuración principales e importados), la ruta absoluta del directorio, los stacks habilitados y la antigüedad del registro; al seleccionar la tarjeta se abre el espacio de trabajo de ese proyecto. Las ediciones de registro protegen contra revisiones obsoletas cuando los metadatos del proyecto cambian de forma concurrente.

Las acciones disponibles siguen los permisos de `OmnitronProject`:

- **Crear proyecto** (`reviewProjectCreation` y `createProject`): genera la estructura inicial de un proyecto revisado.
- **Añadir proyecto existente** (`addProject`): registra un directorio de repositorio existente que contiene una configuración de Omnitron (después de previsualizarlo con `omnitron init --existing --check`).
- **Importar stacks** (`importConfiguration`): adjunta configuraciones de stacks de subdirectorios al proyecto seleccionado.
- **Configuración del proyecto** (`updateProject`): actualiza la ruta del repositorio registrada y enumera las configuraciones de stacks adjuntas.
- **Eliminar proyecto** (`removeProject`): anula el registro del proyecto sin borrar ningún archivo del disco. La eliminación permanece deshabilitada siempre que `runningStacks > 0` hasta que se detengan todos los stacks en ejecución de ese proyecto.

### Sistema {#system}

Abra `/system` para inspeccionar el host que ejecuta un daemon. **Host** selecciona el daemon conectado o un nodo de malla registrado cuando su rol permite lecturas remotas. El nodo seleccionado y la pestaña de detalle figuran en la URL. Cada lectura identifica el host que informa, la hora de recopilación y la duración. **En vivo** realiza un sondeo cada cinco segundos mientras la pestaña está visible. Páuselo para comparar cifras o utilice **Actualizar instantánea del sistema** para obtener una única observación.

En Omnitron 0.4.15, **Inspeccionar almacenamiento** abre las lecturas de hardware cuando el host seleccionado informa de un fallo. En la pestaña **Almacenamiento**, el estado del hardware y la capacidad del sistema de archivos permanecen visibles de forma independiente. Puede ver cuántos miembros del espejo están sincronizados incluso cuando un sistema de archivos tiene espacio libre de sobra. Consulte [Diagnosticar un espejo degradado](diagnostics.md#host-storage-health).

El controlador solicita al nodo seleccionado su propia instantánea a través de la malla autenticada. Ambos extremos deben admitir esta lectura. Si un nodo más antiguo rechaza la credencial de la malla, la página indica el nodo y el permiso que debe comprobar. Un observador puede seleccionar un nodo. La credencial del nodo solo puede responder por su propio host.

La carga de CPU, la memoria comprometida, el montaje más lleno y el rendimiento de red comparten un resumen compacto. **Resumen** incluye el tiempo de actividad del host y del daemon, la memoria del proceso, la compilación reportada y la carga desplegable por núcleo. **Almacenamiento** enumera todos los montajes reportados por utilización con sus bytes disponibles. **Red** enumera las interfaces externas reportadas con ambas familias de IP y la velocidad del enlace. En los nodos pares actualizados, la tasa agrega las interfaces externas activas una vez que hay muestras disponibles. Los nodos pares más antiguos informan de su ámbito original de muestreo de red.

Una instantánea parcial nombra cada recopilador faltante y su motivo. Un nodo par no disponible conserva su propia última observación con una advertencia. Al cambiar de host se borra la lectura anterior. Una instantánea con más de 15 segundos de antigüedad se marca como obsoleta. Un reloj remoto adelantado más de 15 segundos se informa por separado. La CLI y los agentes pueden obtener la misma instantánea con `omnitron --json system --node <id>`.

### Constructor de paneles {#dashboard-builder}

Abra `/dashboard-builder`, seleccione un panel y luego elija **Editar diseño**. **Agregar panel** le permite elegir recuentos de aplicaciones y totales de recursos, historial retenido de CPU o memoria, fallos y reinicios, tiempo de ejecución del controlador o alertas activas. Defina el título, el ancho y el nombre exacto opcional de la aplicación. Un panel de aplicación sigue al proyecto y al stack seleccionados. Los paneles de controlador identifican su alcance de forma explícita.

Utilice las opciones de un panel para editarlo, moverlo hacia atrás o hacia adelante (incluidos los movimientos directos con el teclado con protección contra conflictos ante ediciones simultáneas del diseño) o eliminarlo. Estas acciones funcionan desde el teclado. Las tarjetas se reorganizan en una sola columna en pantallas estrechas. La acción **Datos** de un gráfico abre las observaciones exactas que lo respaldan. Los gráficos históricos utilizan muestras retenidas con sus marcas de tiempo originales. Las muestras faltantes dejan huecos. Una fuente no disponible o un permiso faltante aparece en el panel afectado. Una solicitud de alerta fallida no puede convertirse en un recuento cero.

Con **En vivo** en pausa, seleccionar otra fuente de datos o ventana de historial la lee una vez. **Actualizar** solicita otra observación.

**Opciones del panel → Configuración** cambia el nombre, el intervalo de actualización y la ventana de historial. **Nuevo panel** inicia un tablero vacío. **Duplicar** crea un diseño independiente. **Exportar diseño** e **Importar diseño** transfieren JSON con versiones entre navegadores. Las importaciones validan el diseño y crean un panel separado. Las ediciones del diseño se guardan en este navegador. Si el almacenamiento rechaza una escritura, exporte el diseño de la sesión antes de cerrar. El documento contiene definiciones de paneles y filtros. Las mediciones y los permisos provienen de la Consola receptora.

### Configuración {#settings}

`/settings` utiliza cuatro pestañas de Prism para la cuenta con sesión iniciada y las preferencias locales de alerta del navegador:

- **General** — muestra el perfil de la cuenta actual (nombre de usuario, nombre para mostrar, rol, ID de usuario) junto con la tarjeta **Entorno de ejecución del backend** (`BackendRuntimeCard`).
- **Seguridad** — cambio de contraseña de autoservicio validado en el cliente con `consolePasswordError` antes de llamar a `OmnitronAuth.changePassword`.
- **Sesiones** — enumera las sesiones activas de `OmnitronAuth.getActiveSessions`, marca la sesión `current`, revoca sesiones individuales que no son la actual mediante `OmnitronAuth.signOut` y ofrece **Revocar todas las demás** cuando hay más de otra sesión activa.
- **Notificaciones** — interruptores locales del navegador (`localStorage`) para notificaciones de escritorio (solicitando el permiso `Notification` del navegador al activarse), alertas sonoras y el umbral mínimo de gravedad (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

La selección de tema (**Claro**, **Oscuro**, **Usar tema del sistema**) se encuentra en el menú **Cuenta** del encabezado en lugar de una pestaña separada en Configuración.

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

El token de acceso se guarda en `sessionStorage` bajo la clave `omnitron_token` (mediante `SessionTokenStorage` de Prism). Al cerrar sesión se borra y se llama a `OmnitronAuth.signOut({ sessionId })`. Los métodos `signIn`, `validateToken`, `validateSession`, `refreshSession` y `signOut` declaran acceso de transporte anónimo. Los ID de sesión siguen siendo credenciales portadoras; el cierre de sesión autenticado verifica además la propiedad.

## RBAC en la interfaz de usuario {#rbac-in-the-ui}

La aplicación web utiliza los tres roles humanos del daemon (`viewer`, `operator`, `admin`) mediante `OmnitronAccess.describe()`. La respuesta se construye a partir de los decoradores RPC activos y las reglas de autorización. No existe una matriz de roles mantenida de forma independiente en el navegador.

| Superficie | Comportamiento |
| --- | --- |
| Navegación y páginas protegidas | Se muestran solo cuando se concede el método de lectura de respaldo (`/audit` requiere tanto `OmnitronAudit.available` como `OmnitronAudit.list`; `/pipelines` de proyecto requiere `OmnitronPipelines.listWorkspace`; `/backups` requiere cualquier permiso de lectura de `OmnitronBackups`) |
| Controles y cuadros de diálogo de mutación | Se ocultan cuando falta la capacidad RPC correspondiente |
| Acceso | Muestra los permisos de método de la cuenta actual; los controles de cuenta de administrador requieren sus propios permisos |
| Espacio de trabajo SSH | Solo para administradores, con comprobaciones en vivo de sesión y propiedad en cada operación |
| Configuración | Preferencias de la cuenta/sesión actual y cambios de contraseña |

`useAccess()` y `Can` consumen capacidades tipadas `service.method`; `AccessBoundary` utiliza la entrada de autenticación exclusiva de guardia de Prism. Una verificación faltante o fallida no concede nada. El daemon hace cumplir de forma independiente cada solicitud. Consulte [Acceso a la Consola](./access.md) para conocer los límites y puntos de extensión.

## Flujo de eventos en tiempo real {#real-time-event-flow}

La aplicación web utiliza `OmnitronEvents` para las actualizaciones en vivo:

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.status', 'metric.tick', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.status', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe(subscriberId)
```

La Consola utiliza dos transportes para una misma API de Netron. Las llamadas tipadas como `OmnitronLogs.queryLogs` y `OmnitronNodes.getKernelRollout` utilizan el transporte HTTP bajo `/netron/`. Los eventos push utilizan el transporte WebSocket en `/ws`. El navegador autentica su par de Netron y se suscribe a través de `OmnitronEvents`.

La aplicación web se suscribe mediante un único `DaemonWsClient` (`src/netron/ws-client.ts`) que alimenta el almacén en tiempo real compartido. La barra de estado mantiene una suscripción en toda la Consola autenticada, incluida la entrada directa en Acceso, Archivos o Terminal. Las suscripciones de página comparten la misma conexión; salir de una página no desconecta la barra de estado.

**En vivo** significa que tanto la autenticación como la suscripción a eventos se han realizado correctamente. **Sondeo** significa que el envío push no está disponible y un sondeo acotado proporciona las actualizaciones. Liberar el último consumidor restablece el estado de conexión de inmediato; una página conectada anteriormente no puede dejar un indicador En vivo obsoleto. El cierre de sesión y las sesiones revocadas cierran sus suscripciones. Estas reglas se aplican a todo rol autorizado.

## Modos de compilación y ejecución {#build--run-modes}

### Modo de desarrollo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

El cliente RPC utiliza una `baseUrl` relativa, por lo que el servidor de desarrollo de Vite actúa como proxy hacia el daemon (consulte `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP del daemon) y `/ws` → el transporte WebSocket de Netron del daemon en `:9802`. El daemon ya debe estar en ejecución (`omnitron up`).

El servidor de desarrollo se sitúa deliberadamente en `9810`, fuera de `9800`–`9803`. Antes solicitaba el `9802` —el puerto WebSocket del daemon—, por lo que no podía iniciarse mientras el daemon con el que debe comunicarse estaba en ejecución, y su propio proxy `/ws` apuntaba hacia sí mismo. Inicie sesión con la misma cuenta que utiliza frente a la compilación de producción: la migración `001_initial_schema` inicializa un único usuario `admin` con la contraseña `admin` en el primer arranque del daemon, y la contraseña debe cambiarse mediante Configuración → Seguridad antes de la exposición externa. El inicio de la Consola recurre a loopback mientras esta credencial inicial siga en uso. Un nodo maestro rechaza el registro público TCP/HTTP/WebSocket hasta que la comprobación de credenciales confirme que la semilla ya no se acepta; una comprobación no disponible también rechaza la publicación.

### Compilación de producción {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

El paquete compilado se genera en `webapp/dist/`. **No** es servido directamente por el daemon: `omnitron webapp start` inicia un contenedor `omnitron-nginx` que monta `dist/`, lo sirve en `:9800` y actúa como proxy inverso de `/netron/*` hacia el receptor HTTP del daemon (`:9801`) y de `/ws` hacia su transporte WebSocket (`:9802`).

Un contenedor nginx en ejecución puede leer este directorio directamente. Para realizar validaciones mientras la Consola sirve tráfico, utilice la [compilación aislada](#publishing-console-updates) desde la raíz del repositorio de Omni. El directorio de salida debe ser nuevo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Active el backend y el frontend juntos cuando un cambio agregue servicios RPC. `OmnitronAccess` y `OmnitronTerminal` se registran durante el inicio del maestro; copiar los activos del navegador no puede activarlos. Planifique el reinicio del daemon en torno a las cargas de trabajo supervisadas, verifique los nuevos servicios mediante la CLI y luego cambie los activos servidos. Conserve el frontend anterior para una reversión.

Antes del reinicio, registre el estado de cada aplicación y el estado de sus procesos secundarios, no solo el recuento agregado en línea. Compruebe que los ejecutables nativos sigan existiendo, que el grafo de dependencias instalado resuelva la instancia prevista de Titan y que superen las comprobaciones inmutables en tiempo de ejecución. Los procesos de larga duración pueden seguir saludables después de que sus dependencias en disco se hayan vuelto incompatibles con un inicio limpio.

Conserve el backend anterior, el frontend, la configuración, una instantánea coherente de la base de datos, los archivos lockfile y los artefactos reales de dependencias. Una revisión de código fuente o un manifiesto de hashes por sí solos no pueden reconstruir un entorno de ejecución vinculado al desarrollo que no esté archivado. No reemplace el hash de integridad antiguo de un experimento para admitir nuevas dependencias; registre una continuación distinta y conserve sus resultados anteriores.

Después de la activación, verifique los permisos efectivos con `omnitron access show`, compare cada proceso previamente en ejecución con la línea base y compruebe la salud de las aplicaciones además del estado de los procesos. Pruebe las vistas de administrador, operador y observador, la revocación de sesiones y una conexión SSH verificada de forma independiente. Verifique que los cambios de confianza y los eventos del ciclo de vida de la terminal aparezcan en Auditoría. Elimine las cuentas de prueba temporales y cierre los shells de prueba tras la verificación.

### Abrir la aplicación web {#open-the-webapp}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia el contenedor `omnitron-nginx` que sirve estáticos y puerta de enlace (`-f`/`--force` lo recrea) |
| `omnitron webapp stop` | Detiene y elimina el contenedor nginx |
| `omnitron webapp status` | Informa si el contenedor de la consola está en ejecución / saludable |
| `omnitron webapp open` | Abre la aplicación web en ejecución en el navegador del sistema (la inicia primero si está detenida) |

Todos los comandos del ciclo de vida de la Consola admiten `--json` con un resultado estructurado único y sin texto de progreso. Un seguimiento fallido tras un inicio exitoso se informa como `outcome: "applied"`, en lugar de dar a entender que la Consola volvió a detenerse. Utilice `omnitron --json webapp status` para inspeccionar el estado observado del contenedor; consulte [Salida de la CLI y resultados del ciclo de vida](./cli.md#webapp-console-ui).

## Selector de proyecto {#project-switcher}

El encabezado muestra el espacio de trabajo indicado por la URL actual. Utilice el menú del espacio de trabajo para volver a visitar un proyecto. Abrir un enlace a otro proyecto le lleva al propietario del recurso, incluso en una pestaña nueva. El botón Atrás del navegador vuelve a la dirección anterior y a su filtro de stack.

## Datos vacíos y no disponibles {#empty--error-states}

Un inventario completado con cero entradas muestra un estado vacío. Un fallo de lectura inicial muestra su error y una acción de reintento. Cuando una actualización falla después de un éxito previo, las páginas que conservan la última observación la etiquetan como obsoleta. La denegación de acceso borra las lecturas protegidas en la vista afectada. Una respuesta tardía de la vista anterior no puede volver a poblarla. Compruebe el espacio de trabajo actual y el permiso antes de volver a intentarlo.

## Características de rendimiento {#performance-characteristics}

- **División de código** — cada página se carga con `React.lazy`.
- **HMR** — Vite + SWC; instantáneo en desarrollo.
- **Sondeo + push** — las páginas consultan el daemon en un intervalo y el almacén en tiempo real compartido de `zustand` aplica los eventos recibidos por push; sin capa de caché de TanStack/React Query.
- **WebSocket** para los suscriptores de `OmnitronEvents` — un socket de `DaemonWsClient` por pestaña.

## Agregar una nueva página {#adding-a-new-page}

1. Coloque la página bajo `src/pages/` y registre su ruta diferida en `src/routes/index.tsx`.
2. Declare el alcance del sistema o del proyecto de la página, los permisos RPC requeridos y la compatibilidad con el filtro de stack en `src/routes/navigation.tsx`. La barra lateral, la paleta de comandos y el guardia de ruta leen la misma definición. Utilice el constructor de URL de espacio de trabajo compartido para los enlaces a recursos.
3. Lea mediante el servicio Netron tipado en `src/netron/client.ts`. Reutilice el inventario compartido para los datos del proyecto y `usePolledResource` para lecturas actualizadas de forma independiente.
4. Pruebe la entrada directa, los cambios de espacio de trabajo y el rol con menos privilegios que pueda usar la página.

## Antipatrones {#anti-patterns}

- **Almacenar secretos en `localStorage`.** Utilice únicamente el token de autenticación; para secretos reales, `OmnitronSecrets` del daemon es el lugar adecuado.
- **Sondear en lugar de suscribirse.** Cuando `OmnitronEvents` ya emite el cambio, utilícelo; ahorra al daemon muchos recorridos de ida y vuelta RPC.
- **Omitir `AuthGuard`.** Toda ruta protegida debe ubicarse bajo el contenedor `<AuthGuard>`; las comprobaciones de autenticación improvisadas por página tienden a divergir.
- **Llamar al daemon directamente con `fetch`.** Utilice los proxies de servicio tipados de `src/netron/client.ts`: transportan el token portador y le ofrecen tipos de extremo a extremo a partir de los DTO del daemon.

## Administración de SSH y roles {#ssh-and-role-administration}

[El espacio de trabajo SSH](./terminal.md) ofrece pestañas de terminal independientes, vista dividida, búsqueda, revisión de pegado y un ciclo de vida compartido entre la CLI y el backend mediante Xec. Se carga de forma diferida y permanece montado entre navegaciones después del primer uso.

[Acceso](./access.md) muestra la política del demonio en ejecución a cada rol humano. Los administradores pueden crear cuentas, cambiar roles y revocar sesiones. Los cambios de cuenta y sus filas de auditoría se confirman juntos; las consultas del directorio de cuentas nunca devuelven hashes de contraseñas ni secretos de segundo factor.

## Navegación compacta y desplazamiento {#compact-navigation-and-scrolling}

Las páginas de Console usan una única ruta de navegación para la ubicación y la navegación. Un encabezado de nivel uno oculto y el título de la pestaña del navegador mantienen el nombre de la página por accesibilidad. Los elementos superiores de la ruta utilizan enrutamiento del lado del cliente, por lo que navegar entre secciones preserva los espacios de trabajo montados y sus sesiones SSH. Las acciones de página permanecen junto a la ruta; los encabezados de contenido siguen identificando tarjetas y subsecciones.

El elemento activo de la barra lateral identifica la sección propietaria del recurso abierto. Los elementos superiores de la ruta enlazan con inventarios que el operador puede leer. El botón Atrás del navegador restaura la página de origen con su espacio de trabajo y filtro originales.

El contenedor de la aplicación ocupa el área de visualización disponible. Su encabezado, navegación y barra de estado permanecen dentro de la ventana, mientras que las páginas ordinarias se desplazan en la región principal. Los paneles SSH y el lienzo de topología gestionan su propio desplazamiento interno. La barra de estado oculta progresivamente los detalles secundarios en pantallas estrechas mientras mantiene el estado de la conexión y de las aplicaciones. Los tokens de tema de Prism proporcionan los colores de fondo, texto, cursor y selección de la terminal.


### Retroalimentación de operaciones {#feedback-for-operations}

El trabajo iniciado por el usuario responde de inmediato en su punto de acción. El componente compartido
`OperationStatus` de Console muestra el nombre de la operación, el contexto relevante y el tiempo de espera
transcurrido; los botones de carga de MUI evitan envíos repetidos. Después de diez segundos, el
estado indica explícitamente que sigue esperando confirmación. Son indicadores de espera,
no estimaciones de progreso. Los lectores de pantalla reciben el estado de la operación
sin una actualización hablada cada segundo; se respetan las preferencias de movimiento reducido.

La conexión y el cierre de SSH, la apertura y el guardado de archivos, los controles de transferencia,
los cambios de cuenta y rol, las importaciones de stacks, las lecturas, planes y cambios de topología,
el guardado de definiciones de automatización, la limpieza de versiones y la actualización manual de nodos
utilizan esta retroalimentación. Los errores permanecen en el diálogo o espacio de trabajo donde se solicitó
la operación. Las mutaciones no se reintentan automáticamente. Un tiempo de espera agotado de una solicitud
no debe describirse como prueba de que la operación remota falló o se canceló.

Durante una actualización en segundo plano, la vista autorizada actual puede conservar la última
lectura exitosa. Una actualización explícita muestra su propio estado de espera. Las transferencias
mantienen el progreso de bytes y archivos desde el demonio; una subida en espera de publicación
no implica que haya finalizado simplemente porque se hayan transmitido todos los bytes.

El contrato de diseño para cada nueva acción es el mismo: confirmación inmediata,
un estado de espera veraz, un resultado confirmado o un fallo accionable, y detalles
bajo demanda. Mantén la retroalimentación principal junto al control iniciador; evita
banners y diálogos duplicados. Una finalización desconocida es un estado distinto, nunca
un éxito ni un porcentaje inventado. El foco del teclado y los avisos de estado accesibles
forman parte de la acción, no son un modo de interacción adicional.

La CLI y los agentes deben recibir las mismas categorías de resultado e ID de diagnóstico que
Console. En HTTP RPC, los errores numéricos estables distinguen acceso denegado (403), identidad
perdida (401), conflictos (409) y autoridad no disponible (503). Ni un indicador giratorio
ni una cadena de error en inglés constituyen un contrato de automatización.

### Lectura de un evento de registro expandido {#reading-an-expanded-log-event}

Un evento expandido continúa la fila seleccionada en una misma superficie, con un acento
estrecho según el nivel y contexto alineado separado por divisores finos. Los mensajes multilínea
conservan los saltos de línea y los tokens largos se ajustan dentro del área de visualización. En
ventanas estrechas, el mensaje pasa debajo de la hora, la aplicación y el nivel, y los campos de metadatos se apilan.

**Enter** o **Space** sobre la fila la expande. **Escape** contrae el evento y devuelve
el foco al control de despliegue. Los campos de aplicación, las horas del evento y de captura,
el flujo de origen, la traza y las etiquetas permanecen legibles sin abrir una tarjeta JSON.
**Raw event** expone el registro original completo, incluida la secuencia de captura y los
metadatos de recepción. **Copy JSON** copia ese registro e informa cualquier fallo del
portapapeles con una alternativa de texto seleccionable.

### Tablas, filtros y superposiciones {#tables-filters-and-overlays}

Los componentes compartidos `Table` y `AdminDataTable` de Prism contienen el desplazamiento
horizontal dentro de `TableViewport`. Enfoca una región de tabla con nombre para desplazarte con el teclado;
las filas con `onRowClick` también aceptan Enter y Space sin interceptar enlaces ni botones anidados.
La paginación permanece fuera de las filas desplazables y se reorganiza cuando su contenedor
es estrecho. `maxHeight` restringe las filas, no la paginación. Console asigna a las tablas operativas
anchas un ancho mínimo legible en lugar de comprimir sus columnas dentro de la ventana.

Auditoría es un historial exclusivo para administradores de las acciones del plano de control en todos los proyectos;
el selector de espacio de trabajo no lo filtra. Los filtros de recurso, acción y actor
son explícitos. Cada fila muestra una marca de tiempo compacta, la acción, el resultado y el actor.
Expándela con un clic, Enter o Space para leer la hora exacta, el recurso, el origen y los
detalles estructurados mediante el mismo renderizador de campos que los registros de aplicación. Escape
contrae los detalles. Los identificadores largos se ajustan dentro de la fila.

Las insignias de actor mantienen la distinción entre **Local client** (`omnitron-local`,
CLI o MCP admitido a través del socket Unix privado), **System** (la propia acción
del demonio), **Service** (otro principal del plano de control) y **User** (una cuenta
de Console). La identidad completa almacenada sigue disponible en los detalles; una insignia no
inventa un nombre de usuario ni fusiona principales distintos.

**Load older** congela la página visible y sigue el ID de la última entrada. El
servidor ordena los empates de marcas de tiempo por ID y compara las marcas de tiempo dentro de PostgreSQL,
de modo que la menor precisión de marcas de tiempo de JavaScript no puede omitir registros. **Resume** o
**Refresh** vuelve a la página más reciente. Un cursor eliminado requiere actualizar;
un historial no disponible no se representa como un registro vacío y saludable. Los detalles
estructurados están acotados y las credenciales se redactan tanto al escribir como al leer,
incluidos los arreglos anidados de registros anteriores. Los marcadores históricos `[object]`
no pueden recuperar información que nunca se almacenó.

Acceso utiliza un menú compacto de acciones de cuenta, una referencia de roles contraíble y una
búsqueda de permisos borrable con un estado explícito sin coincidencias. Los permisos siguen
proviniendo del demonio; la reorganización visual no cambia la política.

Los formularios y menús heredan las personalizaciones de MUI de Prism. Los diálogos llenan las áreas de visualización pequeñas usando
`100dvh`; su contenido se desplaza mientras los botones de acción permanecen accesibles. Las etiquetas de menú
largas se ajustan, los pares de formularios se apilan en ventanas pequeñas y las acciones de cuenta secundarias
devuelven el foco del teclado a su disparador al cerrarse. Abre un diálogo de confirmación
para revisar una operación; el mero hecho de abrir un menú o formulario no la ejecuta.

La selección de espacio de trabajo utiliza el mismo menú MUI y espaciado de Prism que las acciones de fila,
los controles Select y los menús contextuales. Los grupos de menú tienen un espaciado simétrico en los divisores,
y el menú se desplaza dentro del área de visualización como una única región de teclado. Las teclas de flecha
se mueven entre elementos; Home/End alcanzan sus extremos. **Add project** abre el formulario de registro
existente y se ofrece solo con `OmnitronProject.addProject`; abrir
el formulario no registra nada.

Ejecuta todas las pruebas de Console con `pnpm --dir apps/omnitron/webapp test`. Este comando
incluye tanto `test/webapp` como las pruebas ubicadas junto al código en `webapp/src` usando los mismos alias
que la suite del paquete, incluidos los puntos de conexión reales de los nodos de topología.

Console pasa el tema compartido `omnitronTheme` de Prism a `PrismProvider`. El tema proporciona las superficies claras y oscuras, la geometría de los componentes y los estados de interacción.

## Espacio de trabajo de automatización {#automation-workspace}

Los administradores utilizan **Pipelines** para editar dependencias de tareas, seleccionar destinos de ejecución y revisar una definición exacta antes de iniciar una ejecución. Abre una ejecución registrada para inspeccionar sus pasos y salida. [Ejecución y recuperación de pipelines](./automation.md)

**Flows** conecta fuentes, decisiones y salidas. Un administrador puede probar un evento de ejemplo e inspeccionar un efecto propuesto antes de activar el grafo en el espacio de trabajo seleccionado. [Crear un flujo de eventos](./flows.md)

**Agent Studio** conecta a un operador con un equipo mediante conectores de suscripción locales. En el espacio de trabajo del sistema, una entrevista puede recomendar una plantilla inicial de proyecto. En un espacio de trabajo de proyecto, la conversación pertenece a ese proyecto y puede limitarse a un stack. El operador revisa la propuesta. La creación de archivos y el despliegue utilizan los permisos y el proceso de revisión de sus respectivos servicios. [Probar Agent Studio](./studio.md#try-agent-studio)

## Configuración de vigilancia {#watch-configuration}

Volver a habilitar la vigilancia utiliza la última configuración de arranque o recarga aceptada por el demonio, incluida una configuración seleccionada de un proyecto registrado. No vuelve a descubrir una configuración no relacionada desde el directorio de trabajo del llamador. Los vigilantes de compilación de las aplicaciones registradas aparecen en el mismo estado de vigilancia que los vigilantes de archivos clásicos.

Las lecturas de definiciones, las compilaciones iniciales y las recompilaciones de vigilancia resuelven las etiquetas
de origen del compilador y los diagnósticos en relación con la entrada de origen. No dependen del
directorio de trabajo del proceso controlador. El código fuente de los paquetes del espacio de trabajo se compila
bajo la misma política de resolución; los paquetes instalados conservan su identidad
de dependencia en tiempo de ejecución.


## Espacio de trabajo de archivos {#file-workspace}

[Archivos](./files.md) proporciona dos ubicaciones de nodo independientes con pestañas, edición de texto con verificación de versión y copias duraderas entre nodos. Las pestañas de Prism y los visores de tablas comparten el contenedor de Console; CodeMirror se carga solo cuando se abre un documento. Las ventanas estrechas mantienen ambos paneles detrás de un selector A/B. La exportación predeterminada es `/`, limitada por la autorización de administrador y la cuenta del sistema operativo del demonio; la configuración del nodo puede restringir las raíces, hacerlas de solo lectura o deshabilitar el acceso. Seleccionar un directorio expone modos explícitos de archivo comprimido y de empaquetado y restauración, con formatos comprobados en los nodos elegidos. El progreso de transferencia distingue entre instantáneas, codificación, bytes de red, restauración y publicación incompleta; los fallos de limpieza conservan una acción de reintento dedicada.


## Contratos de API compartidos {#shared-api-contracts}

Console y la CLI comparten los contratos de transmisión exportados por `@omnitron-dev/omnitron/dto/services`. La cobertura de copias de seguridad, las consultas de auditoría, el estado de los nodos, el progreso de despliegue y el progreso de compilación de versiones se declaran en la capa DTO común; las implementaciones del demonio consumen las mismas definiciones. Las exportaciones de tipos de servicio existentes siguen disponibles por compatibilidad. La verificación de tipos de Console no carga implementaciones del demonio, la base de datos ni los servicios, y una prueba de regresión del grafo del compilador hace cumplir ese límite.

## Publicación de actualizaciones de Console {#publishing-console-updates}

Desde una copia del código fuente, `pnpm --filter @omnitron/console build` realiza
la verificación de tipos y compila en un directorio temporal antes de publicar.
`omnitron webapp build` sigue la misma ruta. Nunca permite que Vite vacíe el
directorio que está sirviendo nginx.

Los activos con hash se admiten antes de reemplazar el nuevo HTML de forma
atómica, mientras el directorio montado permanece en su lugar. Las URL existentes
no pueden cambiar sus bytes. El publicador conserva al menos tres generaciones y
un período de gracia de siete días; la limpieza solo elimina archivos registrados
en su libro de publicación cuyos bytes no hayan cambiado. Nunca elimina archivos
no relacionados. El libro de registro y un bloqueo exclusivo de escritura se
encuentran junto a `dist`, fuera de la raíz web. Un publicador interrumpido deja
un bloqueo con su PID para su inspección; verifica que el proceso se haya detenido
antes de eliminarlo.

El congelador del entorno de ejecución rechaza cualquier paquete que contenga un
directorio `webapp` sin `webapp/dist/index.html`. Incluye la Console
precompilada completa antes de congelar; un paquete intencionalmente sin interfaz
omite `webapp` por completo. Nunca alteres un entorno de ejecución sellado para
añadir activos faltantes: prepara un artefacto completo, verifícalo, luego
actívalo mediante el flujo de trabajo de [traspaso del backend](./backend-handoff.md)
y reconcilia el contenedor de Console con `omnitron webapp start`.

Solo se almacenan en caché las respuestas exitosas de activos: las URL con hash
de contenido son inmutables; los activos sin hash requieren revalidación después
de una hora. Las respuestas fallidas, incluidos los fragmentos faltantes (404),
usan `Cache-Control: no-store`. Esto evita que un archivo faltante temporal
mantenga al navegador en una ruta fallida tras la recuperación. Los navegadores
que almacenaron en caché dichos fallos de versiones anteriores pueden requerir
una recarga forzada.

Una pestaña abierta conserva su compilación cargada. Console compara su ID de
compilación con la versión en `/console-version.json` mediante el
[monitor de actualizaciones de Prism](../frontend/prism/components.md#update-notices).
Dos avisos ofrecen **Recargar** por diferentes motivos.

- **Actualización de Console disponible.** El servidor informó un ID de compilación diferente.
- **No se pudo cargar esta página.** Falló la carga de un recurso. Comprueba la
  conexión antes de asumir que hay una nueva compilación disponible.

Una ruta fallida mantiene montados los editores y las terminales abiertas. Guarda
tu borrador y comprueba cualquier operación pendiente antes de elegir **Recargar**.
La protección contra cambios sin guardar del editor de archivos también se aplica
a una recarga explícita. Console no actualiza la página automáticamente ni repite
un comando.

Desde la raíz del código fuente de Omni, usa `pnpm exec xec build-console --out-dir`
con un nuevo destino para comprobar, empaquetar y sellar un candidato. Para
publicar desde una copia revisada, ejecuta el siguiente comando. Este vuelve a
compilar y actualiza `webapp/dist` de esa copia.

```bash
pnpm exec xec build-console
```

Conserva la copia revisada anterior, el bloqueo y los activos para recuperación.
Una actualización solo de Console no reinicia el daemon, las aplicaciones ni los
workers de experimentos. Actualizar el código del backend sigue siendo una
[operación de mantenimiento del daemon](./daemon.md#updating-a-source-runtime) independiente.

Console configura el motor de gráficos usado por Prism con los renderizadores de
líneas/áreas y barras, leyendas, interacción por teclado, barra de herramientas,
exportaciones y anotaciones. Otros consumidores de Prism mantienen su motor
predeterminado. Añade importaciones de gráficos adicionales en `src/charts.ts` de
Console al introducir otro tipo de gráfico. Los fragmentos de MUI/Emotion
conservan el orden de inicialización de origen; prueba la aplicación compilada en
un navegador después de cambiar las reglas de fragmentación, no te limites a un
código de salida exitoso del empaquetador.

La suite de pruebas de regresión del publicador incluye reemplazo de HTML
interrumpido, activos de pestañas abiertas existentes, conflictos de URL
inmutables y retención acotada. Ejecútala con
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica en los diagnósticos de nodos {#historical-coverage-in-node-diagnostics}

La lectura de replicación separa una cola actual saludable de la cobertura previa
a la existencia de recibos duraderos. Expande **Historial previo a los recibos · cobertura y brechas**
para ver cada rango de origen auditado, filas comprobadas/esperadas, registros
existentes y restaurados, tiempo de verificación, precisión conservada e
historial anterior no disponible. Esto utiliza la misma evidencia que
`omnitron node check`; consulta el
[procedimiento de recuperación](./cluster.md#history-before-delivery-receipts).

Cuando una recuperación revisada cierra una brecha conocida, la sección
desplegable muestra su explicación, la hora de verificación y una fuente de prueba
independiente. La auditoría original sigue estando disponible; ninguna advertencia
sin resolver se borra por una lectura exitosa de la cola actual.


### Seguimiento de registros en vivo e historial completo {#live-log-tail-and-complete-history}

La tarjeta de aplicación comienza con hasta 200 entradas de registro. Con un
cursor, el seguimiento en vivo consulta en intervalos de dos segundos con una
ventana acotada de hasta 50 eventos coincidentes por consulta y retiene hasta
2,000 filas en el navegador. Una ventana llena se marca explícitamente: una
ráfaga puede superar lo que muestra el seguimiento. Usa un rango de tiempo
histórico y paginación para obtener el registro completo retenido en la base de
datos, incluidos los eventos que llegan tarde con marcas de tiempo de origen
anteriores. Los indicadores de captura/diario y de confirmación de base de datos
describen el almacenamiento duradero independientemente de esta visualización
acotada. Un indicador de ingesta saludable no garantiza que todas las filas
almacenadas estén actualmente en pantalla.


### Versiones y despliegues actuales {#releases-and-current-deployments}

La vista **Estado del despliegue** en Versiones y detalles del stack combina el
inventario de proyectos existente con el historial de despliegues. Muestra el
recuento real de aplicaciones en ejecución/configuradas de cada stack y la
accesibilidad de los nodos. El último despliegue registrado aparece fechado y
enlazado por separado. El recuento de artefactos almacenados del controlador
utiliza el filtro de proyecto seleccionado. Compilar un artefacto no inicia un stack.

**Historial: prueba** es una etiqueta histórica neutral. **Git: sin rama remota**
describe una observación del control de código fuente en tiempo de compilación, no
un despliegue local. Los procesos que no acreditan su versión actual muestran
**Versión actual no reportada**. Las lecturas fallidas y los nodos inaccesibles
permanecen desconocidos. Las actualizaciones de inventario reutilizan el almacén
compartido del espacio de trabajo; cambiar de proyecto descarta las respuestas
tardías del espacio de trabajo anterior.

Los recibos de lanzamiento verificados aparecen por separado del historial de
despliegues, con cobertura por nodo y motivos concretos para la evidencia
faltante o en conflicto. **Inspeccionar archivos instalados** inicia una
comparación explícita de solo lectura con los archivos retenidos. La acción
muestra el progreso y mantiene su resultado con marca de tiempo separado de la
identidad de lanzamiento: los archivos instalados modificados, las versiones base
ambiguas y los backends de nodo no compatibles no se convierten en una versión en
ejecución verificada. Los puntos de entrada coincidentes se etiquetan como
comprobaciones parciales, no como integridad total de la instalación.

`omnitron release status <project>` utiliza el mismo modelo de lectura; añade
`--inspect-installed` para la misma comparación en disco bajo demanda. Consulta
[Versiones y verificación](./releases.md#understand-what-is-built-and-what-is-running)
para ver los límites de la evidencia, el formato JSON y los códigos de salida.

## Véase también {#see-also}

- [CLI](./cli.md) — la misma superficie de operador desde la terminal
- [Referencia de servicios](./services-reference.md) — cada RPC que
  consume la aplicación web
- [Arquitectura](./architecture.md) — dónde se ubica la aplicación web
- [Prism](../frontend/prism/index.md) — proporciona el cliente RPC
  `@omnitron-dev/prism/netron` que utiliza la aplicación web, además de
  componentes de interfaz seleccionados (la mayor parte de la interfaz es MUI)
- [netron-browser](../frontend/netron/browser.md) — el transporte RPC
  subyacente del navegador sobre el que se construye el cliente netron de Prism
