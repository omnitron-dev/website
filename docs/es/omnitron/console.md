---
sidebar_position: 11
id: "es/omnitron/console"
slug: "/es/docs/omnitron/console"
title: "Consola web"
description: "Encuentra la aplicación adecuada, interpreta en conjunto la preparación y las métricas, y compara una vista de Console con una comprobación de solo lectura en la CLI."
locale: "es"
canonicalId: "omnitron/console"
canonicalSha256: "72416ecc39e01b49"
---

# Consola web {#web-console}

Console te ayuda a responder dos preguntas distintas. **¿Está el proceso en línea?**
Comprueba su instancia y generación. **¿Puede atender tráfico?** Inspecciona las
comprobaciones de preparación de la aplicación y su observación más reciente.

En una instalación que operes, ejecuta primero `omnitron webapp status`. Cuando
Console esté en ejecución, abre la URL de ese informe e inicia sesión. El atajo
`omnitron webapp open` también puede iniciar una instancia temporal de Console si está detenida.
Usa el comando de estado para hacer una comprobación de solo lectura.

Esta guía sigue la versión [0.4.41 de Console](https://github.com/omnitron-dev/omni/tree/v0.4.41/apps/omnitron/webapp).
Utiliza los mismos servicios RPC de Netron que la CLI. El espacio de trabajo
seleccionado y tus permisos determinan qué datos y acciones están disponibles.

## Interpretar una advertencia {#read-a-warning}

Las capturas de pantalla utilizan datos de ejemplo de una compilación preliminar de Console.
Compara el stack, la preparación y las métricas. Selecciona una imagen para abrirla a tamaño completo.

<ConsoleGuide hydrate="visible" locale="es" />

1. En **Sample → staging → Overview**, compara **Process** y **Health**
   para `search`. Las siete aplicaciones están en línea. Una notifica una advertencia.
2. Abre **search → Overview**. Cuatro de cinco comprobaciones pasan. La cola de indexación
   informa 42 documentos en espera, con el más antiguo en cola desde hace 35 segundos.
3. Abre **Metrics**. Tres solicitudes han devuelto 5xx desde que se inició el proceso.
   El mosaico de latencia cubre 60 segundos y los gráficos muestran cinco
   minutos. No puedes fechar los errores solo a partir de ese total.
4. Usa **View logs** en el resumen de la aplicación para inspeccionar el intervalo
   alrededor de la advertencia. Comprueba si la cola se está
   vaciando antes de plantearte un reinicio. El recuento por sí solo no puede indicarte
   si la indexación se ha detenido.

Para obtener una segunda vista del mismo stack, usa el
[generador de comandos de solo lectura](./cli.md#inspect-one-stack) con el proyecto
`sample` y el stack `staging`. Si alguno de los nombres difiere de tu objetivo
actual, cambia primero de espacio de trabajo.

### ¿Qué ejecución estoy leyendo? {#which-launch}

En la tarjeta de la aplicación local, lee **Runtime → Generation** junto con el
identificador del controlador y el ID de proceso. Una aplicación puede conservar su nombre tras un
reinicio. Revisa estos tres paneles antes de sacar una conclusión.

| Panel | Qué abarca la lectura | Qué hacer a continuación |
| --- | --- | --- |
| **Overview** | El estado del proceso y la preparación son independientes. Un informe de otra generación no puede verificar esta ejecución. | Lee primero las advertencias y los fallos. Si el informe caducó o falló la actualización, comprueba la marca de tiempo antes de fiarte de resultados anteriores. |
| **Logs** | El seguimiento de registros sigue al identificador de la aplicación local. Puede abarcar varias ejecuciones. | Compara las horas con la ejecución. Usa **Pause** para leer una ventana estable y **Refresh logs** para consultar una vez. |
| **Metrics** | El agregado corresponde al identificador local. El historial de CPU y memoria requiere un permiso independiente. | Elige **History** y luego **Data** para ver los valores más recientes, medios y pico. Un guion significa que no hay muestra actual. Un cero significa un cero medido. |

**View logs** mueve el foco a la pestaña Logs. Guarda en marcadores la URL de la aplicación
con `?tab=logs` o `?tab=metrics`. El texto de búsqueda queda fuera de la URL.
Cambiar de panel detiene las lecturas en segundo plano del panel anterior.

## Alcance del espacio de trabajo y del stack {#workspace-and-stack-scope}

**Omnitron** muestra el controlador y sus procesos locales. **Projects** opens el registro. Perdón, **Projects** abre el registro. Elige un proyecto para trabajar con sus stacks, aplicaciones y despliegues. Páginas como **Logs** y **Topology** están disponibles en ambos espacios de trabajo y muestran el inventario correspondiente.

Por ejemplo, supongamos que los proyectos `reports` y `billing` ejecutan ambos una aplicación llamada `api` en un stack `dev`. Desde **Overview** del sistema, abre la fila `reports/dev/api`. El destino es `/projects/reports/apps/dev/api`. La cabecera identifica el proyecto y **Applications** aparece activo en la barra lateral. Con acceso al inventario, la ruta de navegación superior abre la lista de aplicaciones. Un enlace compartido, una nueva pestaña y una recarga identifican todos la misma aplicación. El botón Atrás del navegador vuelve al espacio de trabajo del que venías.

Elige **All stacks** para ver el inventario completo de un proyecto. Elige un stack para acotar las listas, por ejemplo `/projects/reports/apps?stack=dev`. Los detalles del stack tienen su propia dirección, como `/projects/reports/stacks/dev`. Una versión pertenece a su proyecto de compilación y puede tener observaciones de varios stacks. Seleccionar un stack acota esas observaciones y establece el objetivo de despliegue inicial.

La insignia del espacio de trabajo cuenta los stacks del proyecto. El pie de página resume el alcance actual. En pantallas estrechas, la cabecera muestra únicamente el nombre del stack. Abre el selector para leer completo un nombre largo.

## Ubicación coherente de las acciones {#consistent-action-placement}

Los controles horizontales de tarjetas y filas sitúan la eliminación en el borde inicial, con un espacio
adicional antes de los comandos habituales. Los pies de tarjeta mantienen esos comandos habituales
juntos en el borde final, y los grupos se ajustan en varias líneas en pantallas estrechas. Los controles que solo tienen icono
identifican su acción y recurso para las tecnologías de asistencia.

Los menús desbordantes usan el componente compartido `RowActions`: primero los comandos habituales y
al final los comandos destructivos tras un separador. La navegación por teclado sigue ese
orden y Escape vuelve al activador. Los diálogos de confirmación mantienen Cancelar
antes de la confirmación destructiva explícita. Reordenar los controles nunca elimina
las comprobaciones de rol, las restricciones de propiedad, los estados deshabilitados ni los pasos de confirmación.

## Un único modelo de teclado {#one-keyboard-model}

Console utiliza tres niveles de foco: **Console → región del espacio de trabajo → control**.
El anillo de foco visible marca el control activo; la selección de archivos es independiente del
cursor. La paleta de comandos utiliza la misma navegación autorizada que la barra lateral.
Los comandos de teclado invocan las acciones existentes y conservan las comprobaciones de permisos,
los diálogos de confirmación y los estados deshabilitados.

| Ámbito | Teclas | Acción |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Buscar una página o comando disponible |
| Console | Ctrl/Cmd+/ | Abrir la guía de teclado |
| Regiones | F6 / Shift+F6 | Avanzar o retroceder entre navegación, herramientas, tablas y espacios de trabajo |
| Vista actual | `/`, R | Enfocar la búsqueda disponible; actualizar la vista actual |
| Controles | Tab / Shift+Tab | Moverse entre controles; las flechas operan pestañas y menús |
| Tablas | Up/Down, Home/End, Page Up/Down | Recorrer filas; Enter abre, Espacio selecciona, Escape vuelve a la vista |
| Lista de archivos | Tab / Shift+Tab | Entrar en un panel por su lista de archivos; cambiar entre A y B, incluso en pantallas estrechas |
| Archivos | Escape | Alternar entre la lista de archivos y sus controles |
| Lista de archivos | Shift+Up/Down, Space, Ctrl/Cmd+A | Ampliar la selección, alternar un archivo, seleccionar las entradas cargadas |
| Archivos | Enter, Left/Right, Alt+Left/Right | Abrir, directorio superior o seleccionado, historial de directorios |
| Archivos | Ctrl/Cmd+L | Editar la ruta actual |
| Archivos | F2, F4, F5, Delete | Renombrar, abrir o editar, copiar al otro panel, mover a la papelera |
| Registros | Home | Saltar a los últimos registros mostrados |
| Topología | 0, 1 | Ajustar el gráfico, restaurar una escala legible |

Entrar en un panel de archivos mediante Tab desde la barra lateral, F6 o foco programático sitúa el foco en
su lista de archivos, igual que seleccionar una fila con el puntero. Tab cambia entonces entre A y B.
Escape entra en las herramientas del panel, donde está disponible la navegación habitual con Tab; Escape
vuelve a la lista. Al hacer clic en un campo de entrada o en una lista desplegable se mantiene de forma deliberada su
comportamiento nativo. F6 se desplaza entre regiones del espacio de trabajo, excluyendo las rutas de navegación anidadas.
También sale de la entrada SSH; en un diálogo de editor recorre las pestañas, herramientas
y documento de ese diálogo, nunca los controles en segundo plano. Sus demás atajos y la entrada de texto permanecen en esa superficie;
Console no intercepta comandos escritos, texto en composición ni eventos de tecla ya gestionados.
Los diálogos suspenden los comandos en segundo plano. Un espacio de trabajo de Archivos o SSH conservado y oculto
no puede ejecutar atajos para otra página.

La paleta de comandos usa `CommandPalette` de Prism; el comportamiento compartido de tablas y búsqueda
proviene de `TableViewport` y `SearchInput` de Prism. Las nuevas secciones de Console deben usar
estas primitivas y `data-keyboard-region` para las regiones significativas. Los botones existentes de
búsqueda y actualización pueden exponer `data-console-command`; los espacios de trabajo especializados
registran acciones contextuales con `useConsoleActions`, habilitadas solo mientras están visibles.
Evita instalar otro detector global de keydown. Mantén la función de retorno de cada comando
compartida con su control de puntero y vuelve a comprobar los permisos en la frontera RPC.

## Evidencia de dependencias en la topología {#dependency-evidence-in-topology}

La topología combina el estado medido de procesos y contenedores con las relaciones configuradas.
`OmnitronProject.getTopology` utiliza las mismas definiciones de aplicación, el mismo resolutor de
infraestructura, la misma precedencia de entorno y las mismas referencias a la bóveda del stack que el generador de lanzamientos.
Los diagnósticos de solo lectura usan metadatos de arranque capturados y archivos de configuración;
nunca importan los módulos de arranque de la aplicación ni compilan el código fuente de la aplicación. Los metadatos
se conservan entre traspasos de backend. Cuando no hay ninguna declaración capturada disponible,
las dependencias de archivos y entorno se siguen mostrando y la cobertura se marca como incompleta.
Extrae los endpoints de base de datos, Redis, S3 y servicios declarados además de `dependsOn`.
No se requiere ninguna configuración de grafo aparte. Los servicios compartidos reciben enlaces de
cada consumidor; los endpoints externos son nodos separados con estado **configured / unknown**
hasta que haya evidencia independiente en tiempo de ejecución.
Un endpoint de bucle local puede coincidir con un contenedor compartido en otro proyecto del
mismo demonio cuando su servicio y puerto publicado identifican exactamente a un proveedor.
Las direcciones de bucle remotas permanecen en su nodo físico; las coincidencias ambiguas siguen siendo
endpoints configurados. La vista del sistema limita las advertencias de cobertura específicas de cada aplicación a
las aplicaciones que muestra, mientras que las vistas de proyecto conservan la cobertura de su stack.

Selecciona un nodo y abre **Connections** para inspeccionar los proveedores, los consumidores y las
claves de configuración que establecen cada relación. Las flechas apuntan del consumidor al
proveedor; los enlaces de propiedad indican **Provisioned for**. Los enlaces de dependencia discontinuos describen
configuración, no tráfico medido. La información de usuario, las rutas de URL, los parámetros de consulta, los hashes
y las credenciales nunca entran en esta respuesta de topología. Las definiciones faltantes o la
falta de soporte en el backend producen un mensaje de datos incompletos en lugar de un
grafo vacío aparentemente completo.

El espacio de trabajo del sistema combina las aplicaciones y contenedores de este demonio con las observaciones
remotas de stacks entre proyectos; un espacio de trabajo de proyecto acota ese inventario. Esto no es una traza de paquetes: las
conexiones arbitrarias creadas únicamente dentro del código de la aplicación no se infieren, y la configuración
actual puede diferir de un proceso que aún no se ha reiniciado. Un contenedor en verde
confirma su estado de salud informado, no la conexión de cada consumidor con él.

La CLI devuelve la misma evidencia:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Los carriles de consumidor y proveedor dejan espacio para los enlaces y se reorganizan en una sola columna en pantallas
estrechas. Al seleccionar un nodo se resaltan sus conexiones; el inspector también ofrece
una representación textual. El plano de control aparece una vez como el espacio de trabajo del sistema,
no como un proyecto de aplicación vacío. La identidad del paquete lo distingue de una
aplicación de usuario que por casualidad se llame `omnitron`.

## Pila tecnológica {#tech-stack}

| Capa | Elección |
| ----- | ------ |
| Framework | React 19 |
| Compilación | Vite 8 con `@vitejs/plugin-react-swc` |
| Enrutamiento | `react-router-dom` 7 |
| Componentes de interfaz | `@mui/material` (Emotion), con componentes seleccionados de `@omnitron-dev/prism` |
| Cliente RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) sobre HTTP + WebSocket |
| Gráficos estadísticos | Prism `Chart` / `useChart` (ApexCharts con carga diferida) |
| Grafos | `@xyflow/react` (topología, grafos de dependencias) |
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
  - `app.tsx` — raíz <App/>
  - `routes/` — definición de rutas
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — secciones de Console con carga diferida
  - `components/` — bloques compartidos de interfaz
  - `hooks/` — hooks personalizados de React
  - `netron/` — cliente Netron y enlaces tipados de servicios del demonio
  - `auth/` — sesión, permisos efectivos y acceso a páginas
  - `stores/` — almacenes de estado zustand
  - `assets/` — iconos
  - `utils/`
  - `stubs/` — stubs de fs/path para módulos integrados de Node incluidos por Prism
:::

## Mapa de rutas {#route-map}

La barra lateral y la paleta de comandos utilizan los mismos destinos, permisos y cinco
grupos de tareas (**Espacio de trabajo**, **Entrega**, **Observabilidad**, **Infraestructura**
y **Administración**). El encabezado incluye un activador etiquetado **Comandos**
(`Ctrl/Cmd+K`) y un menú **Cuenta** que muestra tu nombre de usuario y rol, opciones
explícitas de tema (**Claro**, **Oscuro**, **Usar tema del sistema**), **Atajos de teclado**
y **Cerrar sesión**. El daemon verifica cada lectura o acción cuando la Consola la invoca.
Después de iniciar sesión, abre un recurso mediante su espacio de trabajo y nombre público. Las direcciones
no válidas o no autorizadas muestran un aviso de no disponibilidad con un enlace directo a la primera
página de destino accesible sin volver a ejecutar las consultas denegadas; los marcadores guardados validan
los permisos y las pilas existentes antes de navegar.

| Dónde | Secciones | URL de ejemplo |
| --- | --- | --- |
| Sistema | Proyectos, Nodos, Copias de seguridad, Espacio de trabajo SSH, Archivos, Trazas, Alertas, Acceso, Auditoría, Sistema y Configuración | `/projects`, `/nodes`, `/backups`, `/audit` |
| Proyecto | Aplicaciones y Pilas | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Resumen, Agent Studio, Versiones, Despliegues, Pipelines, Registros, Métricas, Topología, Contenedores y Constructor de paneles | `/` y `/projects/reports`, `/metrics` y `/projects/reports/metrics?stack=dev` |

Una aplicación de proyecto local se abre en la sección **Aplicaciones** de su proyecto. Un despliegue remoto abre la pila que lo reporta. Un proceso independiente pertenece al controlador y se puede inspeccionar desde **Resumen** del sistema. El permiso de una cuenta para inspeccionar un proceso y su permiso para iniciarlo o detenerlo se verifican por separado.

## Página por página {#page-by-page}

### Resumen {#dashboard}

Elige un proyecto y una pila para ver sus aplicaciones, incluidas las observadas en un
nodo remoto. En el espacio de trabajo del sistema, el inventario abarca los procesos de este daemon.
El resumen cuenta las aplicaciones en línea y las pilas en ejecución, y totaliza la CPU y
la memoria residente reportadas para la selección.

Interpreta **Proceso** y **Estado de salud** en conjunto. Una aplicación puede estar en línea mientras su
sonda de salud falla. **Estado de salud desconocido** significa que el controlador no tiene ninguna observación.
Los fallos confirmados y las aplicaciones degradadas aparecen primero. Usa el campo de búsqueda
de aplicaciones (**Filtrar aplicaciones**; la tecla Escape lo limpia conservando el foco)
junto con **Requiere atención** para acotar la tabla. Las aplicaciones detenidas ocultan
los valores ficticios en cero de CPU, memoria, tiempo activo y reinicios; **Distribución de recursos**
abarca únicamente las aplicaciones en línea. Si la URL selecciona una pila que ya no existe
en el proyecto, Resumen muestra una advertencia con **Ver todas las pilas**. **Métricas**
también tiene un enlace directo desde el espacio de trabajo del sistema. Con el acceso adecuado, un
nombre local abre esa aplicación y un nombre remoto abre la pila que la reportó.

Expande **Distribución de recursos** para comparar las seis mayores lecturas de CPU o memoria
de la selección. A partir de Consola 0.4.13, el título y el icono de chevrón comparten un único control desplegable. Quienes navegan con teclado pueden enfocarlo con Tab y alternarlo con Enter o Espacio. La escala sigue la lectura más alta. La CPU puede superar el 100 % cuando
se utilizan varios núcleos. Una actualización fallida identifica el origen y conserva las
últimas lecturas disponibles. Antes de la primera lectura exitosa del inventario, la Consola muestra
el error y ofrece **Reintentar**. El sondeo periódico se pausa en una pestaña oculta.

### Lista y detalle de aplicaciones {#apps-list--detail}

Abre **Aplicaciones** en un proyecto. Cada fila identifica un despliegue y su pila, estado del proceso, salud observada, instancias, PID, tiempo activo, CPU y memoria. Busca por nombre de aplicación o de pila, o filtra por estado del proceso. Al limpiar esos filtros se restablece el inventario dentro de la pila seleccionada.

Para una aplicación local, **Resumen** muestra las mediciones de su proceso, los grupos de procesos declarados y las comprobaciones de salud. **Registros** muestra sus entradas de registro y filtros por nivel, abriéndose directamente para el entorno de ejecución seleccionado y conservando los filtros de lista previos al volver. **Métricas** carga su historial al abrirse. Los operadores con los permisos correspondientes pueden iniciar una aplicación detenida, reiniciar o detener una en ejecución, o actualizar las observaciones. Cada fila valida su identificador calificado de aplicación y mantiene un bloqueo síncrono en curso por identificador, de modo que los clics concurrentes sobre un mismo proceso no puedan duplicar comandos mientras las demás filas siguen respondiendo; los errores quedan acotados a ese proyecto, pila e identificador. Si un comando agota el tiempo de espera o pierde su confirmación RPC, la Consola recomienda comprobar el proceso antes de reintentar y actualiza el inventario en lugar de informar un fallo como algo seguro. Las acciones del ciclo de vida remoto pertenecen a la pila de destino.

### Pilas {#stacks}

**Pilas** muestra tarjetas para el ámbito actual, incluyendo el estado de ejecución, las aplicaciones
en línea y configuradas, y el recuento de nodos.

Abre una pila para inspeccionar su entorno de ejecución. El resumen muestra la preparación, la cobertura
(incluido `X/Y nodes observed` cuando el inventario de aplicaciones es parcial),
el estado de replicación (marcando `Check replication on N node(s)` cuando un nodo
reporta gravedad o un último error incluso con una cola actual) y cualquier fallo observado
o problema de preservación (`Not ready`). **Entorno de ejecución** enumera las aplicaciones y
la infraestructura junto con un conmutador **Detalles del proceso** que mantiene contraídas las columnas de PID, tiempo activo
e instancia única hasta que se soliciten. **Versiones e historial**
carga la evidencia de lanzamiento y los resultados registrados de forma diferida al abrirse y sondea el estado de la versión
solo mientras está activo. **Configuración** muestra la declaración y la política de infraestructura.
Para un operador con un cambio permitido, esta pestaña es **Configuración y acciones**.
Iniciar, desplegar y detener utilizan las rutas habituales de revisión y autorización.

Una pila con una detención firmada y confirmada ofrece **Reanudar aplicaciones instaladas** a los operadores. La página de detalle muestra el recibo de cada destino, las aplicaciones confirmadas y el motivo del fallo. Tras una recuperación parcial o un recibo heredado, **Revisar nueva detención…** abre el inventario para una nueva revisión. Consulta [Reanudar aplicaciones instaladas](./projects.md#resume-installed-applications).

**Diagnosticar**, en la tarjeta de una pila o en su página de detalle, abre un informe de preparación
bajo demanda. Es independiente de Iniciar: nunca aprovisiona servicios, inicia aplicaciones,
ejecuta comandos de salud de contenedores ni aplica migraciones. El indicador de progreso
aparece de inmediato; los resultados incluyen la hora de observación, motivos individuales y
próximas acciones. **Requiere atención** oculta las comprobaciones verificadas. Una actualización fallida conserva
el informe anterior y lo marca como obsoleto.

El informe distingue entre **Verificado**, **Cambio planificado**, **Bloqueado** y
**No verificado**. Un contenedor de PostgreSQL ausente puede ser una creación planificada;
un nombre perteneciente a otra pila o un puerto ocupado constituye un bloqueo. Las imágenes faltantes
requieren una descarga; los volúmenes con nombre faltantes se iniciarán vacíos. Los montajes de enlace faltantes bloquean
el arranque en lugar de tratarse como un directorio de configuración vacío utilizable.

El diagnóstico de solo lectura utiliza las declaraciones de arranque guardadas y la configuración
estática actual de la aplicación. Las declaraciones faltantes o modificadas permanecen sin verificar. Los administradores
pueden usar **Actualizar declaraciones…**, que importa explícitamente código de proyecto de confianza
en procesos aislados, y luego repetir el diagnóstico. Este permiso es independiente
del permiso para ver el informe.

La primera implementación comprueba los requisitos previos locales de Docker. Para las pilas remotas,
valida la configuración y la ubicación, pero deja explícitamente sin verificar los requisitos previos del host de destino;
nunca utiliza el Docker de esta estación de trabajo como evidencia para
un nodo remoto. Usa los diagnósticos de Nodos y `omnitron infra inspect project/stack`
para obtener la evidencia complementaria de RPC y de los servicios del host. Las credenciales de la base de datos,
el esquema, las migraciones y el arranque exitoso de la aplicación quedan fuera de esta comprobación.

Las proporciones de pilas y aplicaciones significan **en ejecución / configuradas** y **despliegues en línea /
configurados**, respectivamente. Un proyecto con una pila remota en ejecución
y una pila local detenida muestra `1/2 stacks`, y seis aplicaciones declaradas en ambas
pilas muestran `6/12 apps`. Al seleccionar solo la pila local se obtiene `0/1` y `0/6`.
El pie de página y el panel leen las pilas y aplicaciones de la misma respuesta de inventario;
las respuestas tardías no pueden reemplazar los contadores de otro espacio de trabajo. Las observaciones fallidas
conservan sus recuentos con un marcador de obsolescencia. El menú del espacio de trabajo muestra los totales de pilas configuradas
para los proyectos inactivos en lugar de presentar un estado no observado como activo en directo.

La tarjeta de versión de una pila local etiqueta su elección duradera como **Versión para el próximo inicio**. Abre **Desplegar
versión…** para comprobar una versión. **Preparar versión** verifica sus archivos antes de una
ventana de mantenimiento. Si las declaraciones de la candidata faltan o están obsoletas, un
administrador puede elegir **Actualizar declaraciones…** para esa versión y pila.
El cuadro de diálogo vuelve a comprobar la admisión tras la captura. **Inspeccionar pila** abre el
destino cuando sus procesos actuales deben detenerse.
Tras una detención confirmada, **Desplegar** inicia el código seleccionado. **Usar árbol de trabajo…**
aparece en las pilas locales detenidas que permiten lanzamientos desde el código fuente. Inicia la pila
desde su directorio registrado y cambia la elección para futuros reinicios.

En **Revisar detención…**, habilita **Mantener infraestructura** para detener solo las
aplicaciones. La confirmación pasa a ser **Detener aplicaciones** y el inventario
etiqueta los recursos conservados como **Contenedores conservados**. Con la opción desactivada,
**Detener pila** elimina los **Contenedores a eliminar** enumerados tras la salida de la aplicación.
Cambiar de modo descarta la revisión anterior y obtiene un nuevo digest; la confirmación
permanece deshabilitada mientras la revisión de reemplazo se está cargando, está incompleta o no es compatible
con el controlador. Un lector puede inspeccionar el mismo inventario, pero no puede ejecutar ninguna de las dos
detenciones. Los contenedores conservados siguen siendo visibles en los diagnósticos de ejecución incluso cuando el estado de la aplicación
es **Detenida**. Ninguno de los modos borra la versión seleccionada y ambos deshabilitan
la reanudación automática de aplicaciones hasta un inicio explícito.

El ID seleccionado representa la intención de lanzamiento. El estado de salud actual de la aplicación y cualquier evidencia
de versión del propietario describen la ejecución real. Un registro de transferencia o un
ID seleccionado por sí solos no pueden confirmar que cada proceso en ejecución haya cargado esa versión.
Consulta [Fijar una pila local](./releases.md#pin-a-local-stack) para conocer los límites de la CLI y de la
recuperación de datos.

### Registros {#logs}

El visor global incluye registros locales y replicados de las aplicaciones. Seleccione un identificador exacto de aplicación y, opcionalmente, un nodo remoto registrado. El valor predeterminado sigue siendo el registro del daemon; elegir **Todas las aplicaciones** elimina ese filtro de aplicación.

**Nodos → Diagnósticos → En ejecución en este nodo → Registros** lleva tanto la aplicación como el nodo del registro a `/logs?app=…&node=…`. Esto funciona para aplicaciones cuyo proyecto de producción no está registrado en la máquina local. Los mismos diagnósticos muestran el veredicto de salud y las comprobaciones individuales de cada aplicación, por separado del estado de su proceso: un proceso en línea puede seguir teniendo una cola de correo en mal estado.

Diagnósticos informa el transporte RPC, la autenticación, la vigencia del latido (*heartbeat*) y la temporización de reintentos por separado de la cola pendiente de replicación y los acuses de recibo. Los errores de lectura conservan su causa en lugar de aparecer como una cola vacía o un nodo no examinado. Las reparaciones históricas muestran recuentos separados de elementos verificados y restaurados; un diario de conciliación ilegible permanece como una advertencia. La misma interpretación está disponible mediante `omnitron node check <id>`; consulte [diagnósticos operativos](./diagnostics.md#rpc-connection-and-replication).

Diagnósticos separa el canal de replicación del retransmisor opcional de telemetría. Cada nodo actualizado expone su observación del retransmisor: un controlador puede informar un agregador de base de datos local; un *worker* informa explícitamente **no aplicable** y apunta a la replicación durable. Un *endpoint* faltante en un *backend* anterior permanece **no disponible**, al igual que los errores de autenticación y conectividad. La CLI y Console interpretan el mismo contrato; la ausencia nunca se convierte en una lectura saludable o de pérdida cero inventada.

El modo en vivo sondea `OmnitronLogs.streamLogs`; los rangos de tiempo y las páginas anteriores usan `queryLogs`. Ambos aplican los mismos filtros de nodo, aplicación, nivel y etiqueta. La paginación del historial congela los límites `from` y `to` y vuelve a leer la fila límite en cada página; si el historial cambia debajo del cursor, Console le pide que actualice en lugar de omitir o duplicar entradas. Al borrar los filtros se conservan los parámetros de URL del proyecto y del stack seleccionados. La búsqueda por aplicación, nodo y mensaje permanece visible. **Filtros** expande las etiquetas, los niveles, los rangos de tiempo y el comando CLI copiable; su contador muestra los grupos de filtros avanzados activos incluso cuando está contraído. Contraer este panel no restablece la consulta. Los mensajes ocupan una línea separada en pantallas estrechas y se expanden con Enter, Espacio o el puntero, incluidas las entradas sin metadatos estructurados. Los colores de texto y gravedad siguen el tema claro u oscuro activo.

La búsqueda coincide con el texto literal del mensaje en los registros almacenados. El filtro de nivel coincide exactamente con cada nivel seleccionado en las vistas en vivo e históricas. Elija `unknown` para encontrar mensajes cuya fuente no proporcionó una gravedad reconocible. Para la misma selección en un nodo remoto, use `omnitron logs <app> --node <node> --level unknown`. Un filtro de CLI por jerarquía, como `--level warn`, también incluye gravedades superiores. Expanda una fila para inspeccionar su nodo de origen, sus metadatos estructurados y —cuando haya un `traceId`— saltar directamente a esa traza distribuida en **Trazas** sin perder sus filtros de registro.

El control de copia proporciona `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` para el ámbito de aplicación/nodo seleccionado. Los filtros de búsqueda, nivel y tiempo no se incluyen en ese comando base; `--grep` en la CLI es una expresión regular.

### Métricas {#metrics}

**Métricas** utiliza gráficos de Prism para la CPU y la memoria residente, con ventanas de 5 minutos, 15 minutos y 1 hora. Los intervalos corresponden a promedios de 10 segundos, 30 segundos y 1 minuto respectivamente. Las etiquetas de tiempo usan la zona horaria local del navegador; los valores en bytes usan unidades binarias (KiB, MiB, GiB). La CPU no está limitada al 100 %.

En el espacio de trabajo del sistema, las tarjetas resumen los procesos del controlador. En un proyecto, cuentan las aplicaciones de sus stacks seleccionados, usando el mismo inventario que **Aplicaciones**. Los historiales conservan la identidad de la métrica, la aplicación y el nodo informante. Los alias de stacks remotos se resuelven a partir de los despliegues de stacks y del registro de nodos; no se incluye un nombre de aplicación coincidente en otra máquina. Los totales por aplicación son el valor predeterminado; las líneas de procesos hijos son opcionales y no deben sumarse a los totales principales.

- Seleccione un chip de serie con el puntero o el teclado para ocultarlo o mostrarlo, y compare directamente las fuentes etiquetadas de CPU y memoria (incluidas lecturas compactas accesibles en pantallas móviles).
- **Datos** abre una tabla desplazable con el teclado que muestra el último valor, la media, el pico, el recuento de muestras y la hora de la última muestra. La media y el pico describen los intervalos devueltos, no los extremos sin procesar a nivel de evento.
- Los intervalos faltantes interrumpen la línea. Una ventana vacía y una consulta fallida tienen estados distintos; las actualizaciones fallidas conservan el gráfico anterior con una advertencia visible.
- **En vivo** controla el sondeo de 10 segundos. La actualización manual sigue estando disponible. Cambiar el ámbito o la ventana carga esa selección una vez incluso cuando **En vivo** está en pausa.
- La ingesta de registros abarca explícitamente todo el daemon. El panel opcional **Almacén de registros** muestra recuentos acumulados para todos los proyectos, independientemente de la ventana de tiempo seleccionada. Su análisis del almacén solo se ejecuta mientras está expandido, como máximo una vez por minuto de forma automática.

Use el [Generador de paneles](#dashboard-builder) en cualquiera de los espacios de trabajo para componer paneles. Sus gráficos de CPU y memoria utilizan las mismas observaciones conservadas que la página **Métricas** del proyecto.

### Topología {#topology}

La acción **Espacio de trabajo** abre el [editor de destinos](./topology.md): borradores versionados, validación de ubicación, evidencia de conexiones y aceptación revisada. Los destinos aceptados son independientes de la configuración de despliegue y reinicio; el editor no ejecuta migraciones en tiempo de ejecución.

`/topology` es un diagrama de despliegue construido a partir de `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` y `OmnitronInfra.listContainers`. Muestra las máquinas, aplicaciones, servicios aprovisionados y puerta de enlace (*gateway*) del stack seleccionado. Las aristas representan la propiedad o las dependencias declaradas del servicio, no el tráfico de red observado. Una lectura incompleta se etiqueta explícitamente.

El grafo se abre a una escala legible (100 % cuando cabe una tarjeta), en lugar de encoger cada despliegue dentro de la ventana. Las tarjetas compactas de Prism muestran un nombre, un estado y lecturas clave; las listas de procesos, los identificadores de imagen y la configuración completa permanecen en el inspector. Los grafos de dependencias utilizan carriles de consumidor/proveedor con un canal de enrutamiento claro; en pantallas estrechas pasan a una sola columna. Los grafos sin evidencia de dependencias utilizan una cuadrícula compacta. El inspector de Conexiones explica la evidencia de cada enlace.

La barra de herramientas ofrece búsqueda de nodos, vistas de grafo y lista, zoom, bloqueo de ubicación, pantalla completa y actualización. **Ajustar grafo** muestra todos los nodos. Pulse el porcentaje para volver a una escala legible. Arrastre el lienzo para desplazarse, pellizque para hacer zoom o mantenga pulsada la tecla Ctrl/Command mientras desplaza la rueda para hacer zoom. Cuando el lienzo tiene el foco, las teclas de flecha desplazan la vista, `+` y `-` ajustan el zoom, `0` ajusta el grafo y `1` restaura una vista legible. El minimapa tiene un margen interior alrededor de su área visible y aparece cuando el lienzo tiene espacio suficiente, incluso con un inspector abierto.

Arrastre una tarjeta para reubicarla. Una tarjeta enfocada se mueve con las teclas de flecha. Mantenga pulsada la tecla Shift para moverla más lejos. **Bloquear posiciones de nodos** evita movimientos accidentales. Las ubicaciones persisten entre sondeos y recargas en este navegador para el proyecto y el stack seleccionados. **Organizar nodos** borra esas ubicaciones y restaura la disposición adaptable. Buscar o seleccionar un nodo lo trae a la vista a una escala legible. Mover una tarjeta solo cambia su posición en el mapa.

Los enlaces declarados usan puertos distintos y rodean las tarjetas intermedias. Las dependencias compartidas usan pistas separadas. Las conexiones entre tarjetas de la misma columna usan el espacio libre junto a ellas. Los lienzos anchos colocan los grupos de despliegue uno al lado del otro. Las pantallas estrechas presentan una sola columna. Seleccione un nodo para resaltar sus enlaces inmediatos o elija **Enfocar enlaces** para aislarlos. Abra **Conexiones** para consultar la evidencia registrada. Si una tarjeta bloquea una ruta, su relación sigue disponible en esta lista.

Al seleccionar un nodo se abre un inspector junto al grafo en ventanas anchas y una hoja modal en ventanas estrechas. Las pestañas de Prism ofrecen las secciones disponibles de resumen, conexiones, configuración, métricas y registros. El historial de CPU/memoria para aplicaciones locales proviene del servicio de métricas, no de muestras inventadas al abrir el panel lateral. Las lecturas se actualizan con el sondeo; cambiar el ámbito borra la selección anterior. Una capacidad desconocida del host no se representa como un medidor. Los controles del ciclo de vida local siguen los permisos de Console; las aplicaciones remotas siguen gestionándose a través de su stack propietario.

### Contenedores {#containers}

`/containers` en el espacio de trabajo de Omnitron muestra el inventario de Docker de este controlador, incluidos los contenedores del plano de control y los no asignados. En un proyecto, **Todos los stacks** muestra los contenedores locales propiedad de ese proyecto y enlaza con sus stacks remotos. La selección de un stack local restringe la tabla a sus etiquetas de propiedad registradas. **Total local** cuenta las filas en ese ámbito.

Al seleccionar un stack remoto o de clúster se muestra infraestructura de solo lectura agrupada por nodo, con las mismas observaciones que la página de detalle del stack. Cada fila disponible muestra el servicio y el contenedor, con sus puertos informados, ciclo de vida, salud y configuración. Un nodo puede informar un inventario vacío. Un inventario no disponible muestra su cobertura y cualquier motivo informado. Expanda **Servicios configurados** para inspeccionar declaraciones cuyo estado en tiempo de ejecución aún no se ha observado.

La entrada directa carga las ubicaciones de stack faltantes a través del almacén compartido del proyecto. Las ubicaciones desconocidas muestran un estado de carga; las lecturas fallidas explican el error y ofrecen Reintentar. La página nunca trata los metadatos de stack no disponibles como prueba de que no existan stacks remotos. La barra de estado gestiona la actualización continua y los lectores concurrentes comparten una única solicitud.

El inventario muestra el estado observado, la imagen, la salud, los puertos publicados y el ámbito. **No informado** no establece la salud. Inspeccione los registros desde una fila. Iniciar, detener, eliminar y cargar registros vinculan cada mutación al ID exacto de Docker del contenedor revisado (`expectedContainerId`), muestran el progreso en el contenedor afectado y evitan acciones duplicadas concurrentes para que una pulsación obsoleta no pueda actuar sobre un contenedor recreado. Tras una solicitud de ciclo de vida, Console actualiza el inventario observado antes de habilitar otra acción. Un tiempo de espera agotado o un RPC desconectado significa que el acuse de recibo no está disponible: la operación puede haberse completado ya. Console muestra esa incertidumbre y nunca vuelve a ejecutar la mutación automáticamente. Si la actualización también falla, la tabla conserva el último inventario con un error de lectura separado; inspeccione el estado actual antes de reintentar. Otros fallos conservan el motivo informado. Las acciones del ciclo de vida siguen obedeciendo los roles y la propiedad. Un indicador de **Solo lectura** explica las restricciones del clúster o de la plataforma; enfóquelo para inspeccionar el motivo.

### Despliegues {#deployments}

Abra **Despliegues** en el espacio de trabajo del sistema para ver las transferencias y los inicios registrados entre proyectos. Elija un proyecto o un stack para acotar la tabla. Un stack registrado con un propietario conocido enlaza al stack de ese proyecto. Abra **Stacks** para inspeccionar su estado actual, **Lanzamientos** para seleccionar una compilación o **Auditoría** para ver el historial completo de eventos.

La tabla predeterminada muestra el último inicio registrado por stack, incluidos su origen, actor y lanzamiento cuando se registraron. No demuestra lo que está en ejecución ahora. La tabla heredada independiente de aplicaciones conserva registros más antiguos, cuyas etiquetas de versión solicitada y estados de éxito no establecían el despliegue de un artefacto. Su antigua ruta de mutación está deshabilitada tanto en RPC como en Console; use el flujo de trabajo de lanzamiento/stack para desplegar o volver a un lanzamiento anterior.

Las observaciones de transferencia siguen al proyecto y al stack seleccionados, incluidas las configuraciones importadas. Cada fila muestra el nodo, la aplicación, la última fase y el mensaje de diagnóstico. **Detalles de la transferencia** expone el ID de operación, la hora de observación y cualquier ID de lanzamiento. Una observación obsoleta o interrumpida muestra que se desconoce su finalización. Controladores anteriores pueden devolver observaciones sin atribuir, que tienen una lista expandible separada. La página solicita únicamente las vistas permitidas para el usuario actual. La CLI expone las mismas observaciones mediante `omnitron stack progress`.

### Alertas {#alerts}

Abre **Alertas** en la navegación global para ver las alertas de todos los espacios de trabajo. Cuando la barra de estado muestre un recuento de alertas activadas, selecciónalo para ir directamente a **Alertas activas** en `/alerts#firing`. Esto también funciona desde un espacio de trabajo de proyecto. El enlace de la barra de estado requiere permiso para leer el resumen de alertas, las alertas activas y las reglas.

Las notificaciones de escritorio y de sonido utilizan el permiso de lectura de alertas activas. La primera lectura correcta registra lo que ya está activado. Las alertas posteriores con una gravedad igual o superior a la seleccionada en **Configuración** pueden notificarte desde cualquier página, incluida una pestaña en segundo plano. Revocar el acceso o cerrar sesión descarta las lecturas pendientes. Una sesión recién autorizada comienza con su propia lista de alertas activas.

La lista de alertas activas muestra hasta las 100 alertas activadas más recientes, con su gravedad, mensaje y hora de activación. Una alerta reconocida permanece en la lista hasta que se resuelve. Si las alertas desaparecen antes de que abras el enlace, la sección muestra que no hay alertas activas. Reconocer una alerta y editar su regla requieren cada uno el permiso correspondiente; las actualizaciones y eliminaciones de reglas pasan un `expectedRevision` optimista para que las ediciones simultáneas fallen de forma limpia en lugar de sobrescribirse silenciosamente entre sí.

Un panel lateral unificado de **Notificaciones** (construido con `NotificationCenter` de Prism) combina las notificaciones de alertas y de flujos en un solo canal y sincroniza los acuses de lectura privados por cuenta entre pestañas mediante `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` y el evento push `daemon.inbox_changed`. Los diálogos de revisión usan `ReviewDialog` de Prism para que los encabezados y las acciones de confirmación permanezcan visibles al desplazarse por inventarios extensos.

### Pipelines {#pipelines}

Abre **Pipelines** para editar definiciones y **Ejecuciones** para inspeccionar los pasos de una ejecución registrada. El espacio de trabajo seleccionado filtra las definiciones por sus destinos actuales y las ejecuciones por los destinos guardados en el momento de la admisión; puedes buscar ejecuciones directamente e inspeccionar el nombre de automatización original de cada ejecución junto con su ámbito de destino. Una definición con destinos en varios stacks aparece en cada espacio de trabajo coincidente. Un recibo heredado que solo tiene un proyecto aparece bajo **Todos los stacks** para ese proyecto. Desde una ejecución interrumpida, usa **Inspeccionar recibos remotos** para comprobar el destino o **Continuar pasos restantes** para reanudar el trabajo revisado.

### Trazas {#traces}

`/traces` es el visor de trazas distribuidas con ámbito de sistema respaldado por `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` y `OmnitronTraces.getServiceMap`. Al navegar desde el `traceId` de una entrada de log, se abren y cargan directamente las trazas coincidentes en una sola consulta manteniendo el contexto de navegación. Tanto la RPC de la lista como la del mapa de servicios se ejecutan en paralelo mediante `Promise.allSettled` en un sondeo de 15 segundos (con actualización manual mediante el botón de la barra de herramientas o la tecla `R`), por lo que un fallo en un endpoint muestra una advertencia sin dejar en blanco la otra vista.

Filtra la lista de trazas recientes (hasta 50 trazas coincidentes, paginadas mediante `AdminDataTable`) por **Servicio**, **Operación** y **Duración mín. (ms)**, o restablece todos los filtros con un solo clic. Al expandir la fila de una traza se abre su jerarquía **SpanWaterfall**, que muestra el servicio, la operación, la barra de línea de tiempo relativa, la duración y la etiqueta de estado `ok` / `error` de cada span. Junto a la lista, **Mapa de servicios** tabula los recuentos de llamadas de origen a destino, la latencia promedio y el porcentaje de errores (resaltado cuando la tasa de error supera el 5%).

### Nodos {#nodes}

`/nodes` — inventario de nodos de la flota. Por cada nodo:
- Estado, nombre de host y marca de tiempo de última conexión.
- Barra de tiempo de actividad (90 días de segmentos verdes, amarillos y rojos — respaldada por `getUptimeBar`).
- La hora de la última comprobación de salud registrada se actualiza junto con el estado del nodo, de forma independiente a la agregación histórica más lenta. Si la lectura del historial no está disponible, se conserva la última evidencia y se muestra una advertencia.
- Prueba de conectividad SSH.
- Acciones por nodo: drenar, eliminar, editar.
- Editar el host, el puerto SSH, el usuario o el método de autenticación de un nodo borra cualquier borrador de credencial SSH introducido y bloquea **Guardar** hasta que se seleccione explícitamente una clave o contraseña de la lista para el nuevo destino; las claves descubiertas nunca se seleccionan automáticamente. Cambiar el nombre de un nodo mantiene sus credenciales almacenadas. Reemplazar una clave cifrada requiere una nueva frase de contraseña o marcar explícitamente la opción para eliminar la frase de contraseña almacenada. Perder el acceso al descubrimiento de claves borra únicamente los campos de clave y frase de contraseña.
- **Diagnosticar** informa sobre la participación en el clúster, las aplicaciones de nodo en mal estado (haciendo caducar las comprobaciones de disponibilidad obsoletas en lugar de presentar aprobaciones antiguas como actuales) y las operaciones receptoras anunciadas por ese backend; los filtros de nodos en mal estado mantienen el foco mientras se investigan los diagnósticos acotados. La falta de evidencia de participación de un daemon más antiguo se muestra como desconocida.

En **Nodos → Actualizaciones gestionadas de backend**, un administrador elige la compilación y el orden de los servidores. **Preparar desde el catálogo del controlador** distribuye un entorno de ejecución sellado coincidente a cada servidor. La preparación devuelve un enlace de inmediato y muestra el progreso de la calificación. Revisa el candidato, el propietario y el objetivo de reversión de cada servidor antes de elegir **Aplicar plan revisado**. Los observadores pueden volver a abrir el recibo para ver qué se completó y dónde se detuvo la ejecución. Consulta [traspaso de flota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) para ver la preparación de artefactos, los comandos de la CLI y la recuperación.

### Copias de seguridad {#backups}

Abre **Infraestructura → Copias de seguridad** (`/backups`, ámbito del sistema) para inspeccionar la cobertura de copias de seguridad, los registros de archivo y los recibos de operaciones sin ejecutar mutaciones. La página requiere al menos uno de los permisos `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` o `OmnitronBackups.listOperations`. Cada pestaña se carga de forma independiente al abrirse con un botón manual de **Actualizar** y oculta las filas anteriores si falla una lectura:

- **Cobertura** (`getBackupStatus`): advertencias de pausa de admisión o de operaciones sin confirmar, programaciones configuradas (próxima ejecución, resultado de la última pasada, fallos, recuentos de elementos omitidos y excluidos), exclusiones programadas y cobertura por stack.
- **Archivos** (`listBackups`): tabla con búsqueda por origen, base de datos, bucket o ID de archivo con fecha UTC y tamaño, indicando explícitamente los orígenes heredados no registrados y el alcance del cuerpo del objeto.
- **Operaciones** (`listOperations`): recibos de copias de seguridad y restauraciones pendientes y revisados, incluidos los ID de operación y los estados `Reviewed · outcome still unknown`.

Los registros de archivo y los nombres de programación mostrados provienen del índice del controlador; no verifican la accesibilidad del destino ni demuestran la disponibilidad para restaurar. Usa [`omnitron backup`](./cli.md#backups) para mutaciones y recuperación operativa.

### Proyectos {#projects}

`/projects` es el registro de proyectos con ámbito de sistema, que se actualiza cada 15 segundos mientras la pestaña está visible y se refleja en el selector de espacios de trabajo del encabezado. Busca proyectos registrados por nombre o ruta; cada tarjeta muestra el nombre visible y el identificador de registro del proyecto, el recuento de stacks activos frente al total de registrados (separando las fuentes de configuración principales de las importadas), la ruta absoluta del directorio, los stacks habilitados y la antigüedad del registro; al seleccionar la tarjeta se abre el espacio de trabajo de ese proyecto. Las ediciones del registro protegen frente a revisiones obsoletas cuando los metadatos del proyecto cambian de forma simultánea.

Las acciones disponibles siguen los permisos de `OmnitronProject`:

- **Crear proyecto** (`reviewProjectCreation` y `createProject`) — genera la estructura base de un proyecto inicial revisado.
- **Añadir proyecto existente** (`addProject`) — registra un directorio de repositorio existente que contiene una configuración de Omnitron (después de previsualizar con `omnitron init --existing --check`).
- **Importar stacks** (`importConfiguration`) — adjunta configuraciones de stack en subdirectorios al proyecto seleccionado.
- **Configuración del proyecto** (`updateProject`) — actualiza la ruta del repositorio registrado y enumera las configuraciones de stack adjuntas.
- **Eliminar proyecto** (`removeProject`) — anula el registro del proyecto sin borrar ningún archivo del disco. La eliminación permanece deshabilitada siempre que `runningStacks > 0` hasta que se detengan todos los stacks en ejecución de ese proyecto.

### Sistema {#system}

Abre `/system` para inspeccionar el host que ejecuta un daemon. **Host** selecciona el daemon conectado o un nodo registrado de la malla cuando tu rol permite lecturas remotas. El nodo seleccionado y la pestaña de detalles figuran en la URL. Cada lectura identifica el host que informa, la hora de recopilación y la duración. **En vivo** realiza sondeos cada cinco segundos mientras la pestaña está visible. Páusalo para comparar cifras o usa **Actualizar instantánea del sistema** para obtener una única observación.

En Omnitron 0.4.15, **Inspeccionar almacenamiento** abre las lecturas de hardware cuando el host seleccionado informa de un fallo. En la pestaña **Almacenamiento**, el estado del hardware y la capacidad del sistema de archivos permanecen visibles de forma independiente. Puedes ver cuántos miembros del espejo están sincronizados incluso cuando un sistema de archivos tiene abundante espacio libre. Consulta [Diagnosticar un espejo degradado](diagnostics.md#host-storage-health).

El controlador solicita al nodo seleccionado su propia instantánea a través de la malla autenticada. Ambos extremos deben admitir esta lectura. Si un nodo más antiguo rechaza la credencial de la malla, la página indica el nombre del nodo y el permiso que debe comprobarse. Un observador puede seleccionar un nodo. La credencial del nodo solo puede responder por su propio host.

La carga de CPU, la memoria comprometida, el punto de montaje más lleno y el rendimiento de red comparten un resumen compacto. **Resumen** incluye el tiempo de actividad del host y del daemon, la memoria del proceso, la compilación reportada y la carga desplegable por núcleo. **Almacenamiento** enumera todos los puntos de montaje reportados por utilización junto con sus bytes disponibles. **Red** enumera las interfaces externas reportadas con ambas familias IP y la velocidad del enlace. En los pares actualizados, la tasa agrega las interfaces externas activas una vez que hay muestras disponibles. Los pares más antiguos informan de su ámbito de muestreo de red original.

Una instantánea parcial nombra cada recopilador faltante y su motivo. Un par no disponible conserva su propia última observación con una advertencia. Cambiar de host borra la lectura anterior. Una instantánea con más de 15 segundos de antigüedad se marca como obsoleta. Un reloj remoto adelantado más de 15 segundos se informa por separado. La CLI y los agentes pueden obtener la misma instantánea con `omnitron --json system --node <id>`.

### Constructor de paneles {#dashboard-builder}

Abre `/dashboard-builder`, selecciona un panel y luego elige **Editar diseño**. **Añadir panel** permite elegir recuentos de aplicaciones y totales de recursos, historial retenido de CPU o memoria, fallos y reinicios, tiempo de ejecución del controlador o alertas activas. Define el título, el ancho y, opcionalmente, el nombre exacto de la aplicación. Un panel de aplicación sigue el proyecto y el stack seleccionados. Los paneles de controlador identifican su ámbito de forma explícita.

Usa las opciones de un panel para editarlo, moverlo hacia adelante o hacia atrás (incluidos los movimientos directos con el teclado con protección contra conflictos frente a ediciones concurrentes del diseño) o eliminarlo. Estas acciones funcionan desde el teclado. Las tarjetas se reorganizan en una sola columna en pantallas estrechas. La acción **Datos** de un gráfico abre las observaciones exactas que lo respaldan. Los gráficos históricos utilizan muestras retenidas con sus marcas de tiempo originales. Las muestras faltantes dejan huecos. Una fuente no disponible o un permiso faltante aparece en el panel afectado. Una solicitud de alerta fallida no puede convertirse en un recuento de cero.

Con **En vivo** en pausa, seleccionar otra fuente de datos o ventana de historial la lee una vez. **Actualizar** solicita otra observación.

**Opciones del panel → Configuración** cambia el nombre, el intervalo de actualización y la ventana de historial. **Nuevo panel** inicia un tablero vacío. **Duplicar** crea un diseño independiente. **Exportar diseño** e **Importar diseño** transfieren JSON versionado entre navegadores. Las importaciones validan el diseño y crean un panel separado. Las ediciones del diseño se guardan en este navegador. Si el almacenamiento rechaza una escritura, exporta el diseño de la sesión antes de cerrar. El documento contiene definiciones de paneles y filtros. Las mediciones y los permisos provienen de la Console receptora.

### Configuración {#settings}

`/settings` usa cuatro pestañas de Prism para la cuenta con sesión iniciada y las preferencias de alerta locales del navegador:

- **General** — muestra el perfil de la cuenta actual (nombre de usuario, nombre visible, rol, ID de usuario) junto con la tarjeta **Tiempo de ejecución del backend** (`BackendRuntimeCard`).
- **Seguridad** — cambio de contraseña de autoservicio validado en el cliente con `consolePasswordError` antes de llamar a `OmnitronAuth.changePassword`.
- **Sesiones** — lista las sesiones activas desde `OmnitronAuth.getActiveSessions`, marca la sesión `current`, revoca sesiones individuales no actuales mediante `OmnitronAuth.signOut` y ofrece **Revocar todas las demás** cuando hay más de una sesión adicional activa.
- **Notificaciones** — interruptores locales del navegador (`localStorage`) para notificaciones de escritorio (solicitando el permiso `Notification` del navegador al activarlos), alertas sonoras y el umbral mínimo de gravedad (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

La selección de tema (**Claro**, **Oscuro**, **Usar tema del sistema**) se encuentra en el menú **Cuenta** del encabezado en lugar de en una pestaña separada de Configuración.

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

El token de acceso se guarda en `sessionStorage` bajo la clave `omnitron_token` (mediante `SessionTokenStorage` de Prism). Al cerrar sesión se borra y se llama a `OmnitronAuth.signOut({ sessionId })`. Los métodos `signIn`, `validateToken`, `validateSession`, `refreshSession` y `signOut` declaran acceso de transporte anónimo. Los ID de sesión siguen siendo credenciales al portador; el cierre de sesión autenticado comprueba además la titularidad.

## RBAC en la interfaz de usuario {#rbac-in-the-ui}

La aplicación web utiliza los tres roles humanos del daemon (`viewer`, `operator`, `admin`) a través de `OmnitronAccess.describe()`. La respuesta se construye a partir de los decoradores RPC activos y las reglas de autorización. No existe una matriz de roles mantenida de forma independiente en el navegador.

| Superficie | Comportamiento |
| --- | --- |
| Navegación y páginas protegidas | Se muestran solo cuando se concede el método de lectura subyacente (`/audit` requiere tanto `OmnitronAudit.available` como `OmnitronAudit.list`; `/pipelines` de proyecto requiere `OmnitronPipelines.listWorkspace`; `/backups` requiere cualquier permiso de lectura de `OmnitronBackups`) |
| Controles y diálogos de mutación | Se ocultan cuando falta la capacidad RPC correspondiente |
| Access | Muestra los permisos de método de la cuenta actual; los controles de cuenta de administrador requieren sus propios permisos |
| Espacio de trabajo SSH | Solo administrador, con comprobaciones en vivo de sesión y titularidad en cada operación |
| Configuración | Preferencias de la cuenta/sesión actual y cambios de contraseña |

`useAccess()` y `Can` consumen capacidades tipadas `service.method`; `AccessBoundary` utiliza la entrada de autenticación solo de guarda de Prism. Una verificación faltante o fallida no concede nada. El daemon aplica de forma independiente cada solicitud. Consulta [Acceso a Console](./access.md) para ver los límites y puntos de extensión.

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

La Console utiliza dos transportes para una misma API de Netron. Las llamadas tipadas como `OmnitronLogs.queryLogs` y `OmnitronNodes.getKernelRollout` usan el transporte HTTP bajo `/netron/`. Los eventos push usan el transporte WebSocket en `/ws`. El navegador autentica su par Netron y se suscribe a través de `OmnitronEvents`.

La aplicación web se suscribe mediante un único `DaemonWsClient` (`src/netron/ws-client.ts`) que alimenta el almacén compartido en tiempo real. La barra de estado mantiene una suscripción en toda la Console autenticada, incluida la entrada directa a Access, Files o Terminal. Las suscripciones de página comparten la misma conexión; salir de una página no desconecta la barra de estado.

**En vivo** significa que tanto la autenticación como la suscripción a eventos han tenido éxito. **Sondeo** significa que el mecanismo push no está disponible y un sondeo acotado suministra las actualizaciones. Liberar el último consumidor restablece el estado de conexión de inmediato; una página conectada previamente no puede dejar un indicador En vivo obsoleto. El cierre de sesión y las sesiones revocadas cierran sus suscripciones. Estas reglas se aplican a todo rol autorizado.

## Modos de compilación y ejecución {#build--run-modes}

### Modo de desarrollo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

El cliente RPC utiliza una `baseUrl` relativa, de modo que el servidor de desarrollo de Vite actúa como proxy hacia el daemon (consulta `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP del daemon) y `/ws` → el transporte WebSocket del daemon en `:9802`. El daemon ya debe estar en ejecución (`omnitron up`).

El servidor de desarrollo se sitúa deliberadamente en `9810`, fuera de `9800`–`9803`. Antes solicitaba `9802` —el puerto WebSocket del daemon— por lo que no podía iniciarse mientras el daemon con el que debía comunicarse estaba en ejecución, y su propio proxy `/ws` apuntaba hacia sí mismo. Inicia sesión con la misma cuenta que usas frente a la compilación de producción: la migración `001_initial_schema` crea un único usuario `admin` con contraseña `admin` en el primer inicio del daemon, y la contraseña debe cambiarse desde Configuración → Seguridad antes de cualquier exposición externa. El inicio de Console recurre a loopback mientras esta semilla siga en uso. Un maestro rechaza el registro público TCP/HTTP/WebSocket hasta que la comprobación de credenciales confirme que la semilla ya no se acepta; una comprobación no disponible también rechaza la publicación.

### Compilación de producción {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

El paquete compilado se genera en `webapp/dist/`. **No** es servido directamente por el daemon: `omnitron webapp start` inicia un contenedor `omnitron-nginx` que monta `dist/`, lo sirve en `:9800` y realiza proxy inverso de `/netron/*` hacia el listener HTTP del daemon (`:9801`) y de `/ws` hacia su transporte WebSocket (`:9802`).

Un contenedor nginx en ejecución puede leer este directorio directamente. Para validar mientras Console está sirviendo tráfico, usa la [compilación aislada](#publishing-console-updates) desde la raíz del repositorio Omni. El directorio de salida debe ser nuevo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Activa el backend y el frontend juntos cuando un cambio añada servicios RPC. `OmnitronAccess` y `OmnitronTerminal` se registran durante el inicio del maestro; copiar los activos del navegador no puede activarlos. Planifica el reinicio del daemon teniendo en cuenta las cargas de trabajo supervisadas, verifica los nuevos servicios mediante la CLI y luego cambia los activos servidos. Conserva el frontend anterior para una posible reversión.

Antes del reinicio, registra el estado de cada aplicación y el estado de los procesos hijos, no solo el recuento agregado en línea. Comprueba que los ejecutables nativos sigan existiendo, que el grafo de dependencias instalado resuelva la instancia de Titan prevista y que las comprobaciones de tiempo de ejecución inmutable pasen. Los procesos de larga duración pueden seguir saludables después de que sus dependencias en disco se hayan vuelto incompatibles con un inicio nuevo.

Conserva el backend anterior, el frontend, la configuración, una instantánea consistente de la base de datos, los archivos de bloqueo y los artefactos reales de dependencias. Una revisión de código fuente o un manifiesto de hashes por sí solos no pueden reconstruir un entorno de ejecución vinculado a desarrollo sin archivar. No reemplaces el hash de integridad antiguo de un experimento para admitir nuevas dependencias; registra una continuación distinta y conserva sus resultados anteriores.

Después de la activación, verifica los permisos efectivos con `omnitron access show`, compara cada proceso que estaba en ejecución previamente con la línea base y comprueba la salud de las aplicaciones además del estado de los procesos. Prueba las vistas de admin, operator y viewer, la revocación de sesiones y una conexión SSH verificada de forma independiente. Verifica que los cambios de confianza y los eventos del ciclo de vida de terminal aparezcan en Audit. Elimina las cuentas de prueba temporales y cierra las shells de prueba tras la verificación.

### Abrir la aplicación web {#open-the-webapp}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia el contenedor `omnitron-nginx` que sirve contenido estático + puerta de enlace (`-f`/`--force` lo recrea) |
| `omnitron webapp stop` | Detiene y elimina el contenedor nginx |
| `omnitron webapp status` | Informa si el contenedor de consola está en ejecución / saludable |
| `omnitron webapp open` | Abre la aplicación web en ejecución en el navegador del sistema (la inicia primero si está detenida) |

Todos los comandos del ciclo de vida de Console admiten `--json` con un único resultado estructurado y sin texto de progreso. Un seguimiento fallido tras un inicio exitoso se informa como `outcome: "applied"`, en lugar de dar a entender que la Console volvió a detenerse. Usa `omnitron --json webapp status` para inspeccionar el estado observado del contenedor; consulta [Salida de la CLI y resultados del ciclo de vida](./cli.md#webapp-console-ui).

## Selector de proyecto {#project-switcher}

El encabezado muestra el espacio de trabajo indicado por la URL actual. Usa el menú del espacio de trabajo para volver a visitar un proyecto. Abrir un enlace hacia otro proyecto te lleva al propietario del recurso, incluso en una nueva pestaña. El botón Atrás del navegador vuelve a la dirección anterior y a su filtro de stack.

## Datos vacíos y no disponibles {#empty--error-states}

Un inventario completado con cero entradas muestra un estado vacío. Un fallo de lectura inicial muestra su error y una acción de reintento. Cuando una actualización falla tras un éxito previo, las páginas que conservan la última observación la etiquetan como obsoleta. La denegación de acceso borra las lecturas protegidas en la vista afectada. Una respuesta tardía de la vista anterior no puede volver a poblarla. Comprueba el espacio de trabajo actual y los permisos antes de reintentar.

## Características de rendimiento {#performance-characteristics}

- **División de código** — cada página usa `React.lazy`.
- **HMR** — Vite + SWC; instantáneo en desarrollo.
- **Sondeo + push** — las páginas sondean al daemon en un intervalo y el almacén compartido `zustand` en tiempo real aplica los eventos enviados; sin capa de caché de TanStack/React Query.
- **WebSocket** para suscriptores de `OmnitronEvents` — un socket `DaemonWsClient` por pestaña.

## Añadir una nueva página {#adding-a-new-page}

1. Coloca la página bajo `src/pages/` y registra su ruta diferida en `src/routes/index.tsx`.
2. Declara el ámbito de sistema o de proyecto de la página, los permisos RPC requeridos y la compatibilidad con el filtro de stack en `src/routes/navigation.tsx`. La barra lateral, la paleta de comandos y el guarda de rutas leen la misma definición. Usa el constructor compartido de URL de espacio de trabajo para enlaces a recursos.
3. Lee a través del servicio tipado de Netron en `src/netron/client.ts`. Reutiliza el inventario compartido para datos de proyecto y `usePolledResource` para lecturas actualizadas de forma independiente.
4. Prueba la entrada directa, los cambios de espacio de trabajo y el rol menos privilegiado que pueda usar la página.

## Antipatrones {#anti-patterns}

- **Almacenar secretos en `localStorage`.** Usa únicamente el token de autenticación; para secretos reales, `OmnitronSecrets` del daemon es el lugar adecuado.
- **Sondear en lugar de suscribirse.** Cuando `OmnitronEvents` ya emite el cambio, úsalo: ahorra al daemon muchos viajes de ida y vuelta RPC.
- **Omitir `AuthGuard`.** Toda ruta protegida debe situarse bajo el envoltorio `<AuthGuard>`; las comprobaciones de autenticación ad hoc por página divergen.
- **Llamar al daemon directamente con `fetch`.** Usa los proxies de servicio tipados de `src/netron/client.ts`: transportan el token al portador y te proporcionan tipos de extremo a extremo a partir de los DTO del daemon.

## Administración de SSH y roles {#ssh-and-role-administration}

[Espacio de trabajo SSH](./terminal.md) ofrece pestañas de terminal independientes, vista dividida, búsqueda, revisión de pegado y un ciclo de vida compartido entre la CLI y el backend a través de Xec. Se carga de forma diferida y permanece montado entre navegaciones después del primer uso.

[Acceso](./access.md) muestra la política del demonio en ejecución a cada rol humano. Los administradores pueden crear cuentas, cambiar roles y revocar sesiones. Los cambios de cuenta y sus filas de auditoría se confirman juntos; las consultas al directorio de cuentas nunca devuelven hashes de contraseñas ni secretos de segundo factor.

## Navegación compacta y desplazamiento {#compact-navigation-and-scrolling}

Las páginas de la consola utilizan una única ruta de navegación para mostrar la ubicación y navegar. Un encabezado oculto de nivel uno y el título de la pestaña del navegador conservan el nombre de la página por accesibilidad. Los elementos superiores de la ruta usan enrutamiento del lado del cliente, de modo que navegar entre secciones conserva los espacios de trabajo montados y sus sesiones SSH. Las acciones de página permanecen junto a la ruta de navegación; los encabezados de contenido siguen identificando las tarjetas y subsecciones.

El elemento activo de la barra lateral identifica la sección a la que pertenece el recurso abierto. Los elementos superiores de la ruta enlazan a los inventarios que el operador puede leer. El botón Atrás del navegador restaura la página de referencia con su espacio de trabajo y filtro originales.

El shell de la aplicación ocupa todo el viewport disponible. Su encabezado, navegación y barra de estado permanecen dentro de la ventana, mientras que las páginas ordinarias se desplazan en la región principal. Los paneles SSH y el lienzo de topología gestionan su propio desplazamiento interno. La barra de estado oculta progresivamente los detalles secundarios en pantallas estrechas, conservando el estado de la conexión y de la aplicación. Los tokens de tema de Prism proporcionan los colores de fondo, texto, cursor y selección del terminal.


### Retroalimentación para las operaciones {#feedback-for-operations}

El trabajo iniciado por el usuario responde de inmediato en su punto de acción.
El componente compartido `OperationStatus` de la consola muestra el nombre de la
operación, el contexto relevante y el tiempo de espera transcurrido; los botones de carga
de MUI evitan envíos repetidos. Después de diez segundos, el estado indica
explícitamente que sigue esperando confirmación. Estos son indicadores de espera,
no estimaciones de progreso. Los lectores de pantalla reciben el estado de la operación
sin una locución cada segundo; se respetan las preferencias de movimiento reducido.

La conexión y el cierre de SSH, la apertura y el guardado de archivos, los controles de
transferencia, los cambios de cuenta y rol, las importaciones de stacks, las lecturas,
planes y cambios de topología, el guardado de definiciones de automatización, la limpieza
de versiones y la actualización manual de nodos utilizan esta retroalimentación. Los errores
permanecen en el diálogo o espacio de trabajo donde se solicitó la operación. Las mutaciones
no se reintentan automáticamente. Un tiempo de espera agotado en una solicitud no debe
describirse como prueba de que la operación remota falló o se canceló.

Durante una actualización en segundo plano, la vista autorizada actual puede conservar la
última lectura exitosa. Una actualización explícita muestra su propio estado de espera.
Las transferencias mantienen el progreso de bytes y archivos desde el demonio; una subida
que espera publicación no implica finalización simplemente porque se hayan transmitido todos
los bytes.

El contrato de diseño para cada nueva acción es el mismo: confirmación inmediata,
un estado de espera veraz, un resultado confirmado o un fallo accionable, y detalles
bajo demanda. Mantenga la retroalimentación principal junto al control iniciador; evite
banners y diálogos duplicados. Una finalización desconocida es un estado distinto, nunca
un éxito ni un porcentaje inventado. El foco del teclado y los anuncios de estado accesibles
forman parte de la acción, no un modo de interacción adicional.

La CLI y los agentes deben recibir las mismas categorías de resultado e IDs de diagnóstico
que la consola. En HTTP RPC, los errores numéricos estables distinguen el acceso denegado
(403), la identidad perdida (401), los conflictos (409) y la autoridad no disponible (503).
Ni un indicador giratorio ni una cadena de error en inglés constituyen un contrato de automatización.

### Lectura de un evento de registro expandido {#reading-an-expanded-log-event}

Un evento expandido continúa la fila seleccionada en una misma superficie, con un acento
estrecho según el nivel y contexto alineado separado por divisores finos. Los mensajes
multilínea conservan los saltos de línea y los tokens largos se ajustan dentro del viewport.
En ventanas estrechas, el mensaje pasa debajo de la hora, la aplicación y el nivel, y los
campos de metadatos se apilan.

**Enter** o **Espacio** sobre la fila la expanden. **Escape** contrae el evento y devuelve
el foco al control desplegable. Los campos de la aplicación, las horas de evento y captura,
el flujo de origen, la traza y las etiquetas siguen siendo legibles sin necesidad de abrir
una tarjeta JSON. **Evento sin procesar** expone el registro original completo, incluida la
secuencia de captura y los metadatos de recepción. **Copiar JSON** copia ese registro e
informa de los fallos del portapapeles con una alternativa de texto seleccionable.

### Tablas, filtros y superposiciones {#tables-filters-and-overlays}

Los componentes compartidos de Prism `Table` y `AdminDataTable` contienen el desplazamiento
horizontal dentro de `TableViewport`. Enfoque una región de tabla con nombre para desplazarse
con el teclado; las filas con `onRowClick` también aceptan Enter y Espacio sin interceptar
enlaces ni botones anidados. La paginación permanece fuera de las filas desplazables y se
reorganiza cuando su contenedor es estrecho. `maxHeight` restringe las filas, no la
paginación. La consola asigna a las tablas operativas anchas un ancho mínimo legible en
lugar de comprimir sus columnas dentro de la ventana.

La auditoría es un historial exclusivo para administradores de las acciones del plano de
control entre proyectos; el selector de espacio de trabajo no la acota. Los filtros de
recurso, acción y actor son explícitos. Cada fila muestra una marca de tiempo compacta,
la acción, el resultado y el actor. Expándala mediante un clic, Enter o Espacio para leer
la hora exacta, el recurso, el origen y los detalles estructurados mediante el mismo
renderizador de campos que los registros de aplicaciones. Escape contrae los detalles.
Los identificadores largos se ajustan dentro de la fila.

Las insignias de actor conservan la distinción entre **Cliente local** (`omnitron-local`,
CLI o MCP admitidos a través del socket Unix privado), **Sistema** (la acción propia del
demonio), **Servicio** (otra entidad principal del plano de control) y **Usuario** (una
cuenta de la consola). La identidad completa almacenada sigue disponible en los detalles;
una insignia no inventa un nombre de usuario ni fusiona entidades principales distintas.

**Cargar anteriores** congela la página visible y sigue el ID de la última entrada. El
servidor ordena los empates de marca de tiempo por ID y compara las marcas de tiempo dentro
de PostgreSQL, de modo que la menor precisión de marca de tiempo de JavaScript no puede
omitir registros. **Reanudar** o **Actualizar** vuelve a la página más reciente. Un cursor
eliminado requiere actualizar; un historial no disponible no se representa como un rastro
vacío y saludable. Los detalles estructurados están acotados y las credenciales se redactan
tanto en escritura como en lectura, incluidos los arreglos anidados de registros anteriores.
Los marcadores históricos `[object]` no pueden recuperar información que nunca se almacenó.

Acceso utiliza un menú compacto de acciones de cuenta, una referencia de roles plegable y
una búsqueda de permisos borrable con un estado explícito de ausencia de coincidencias. Los
permisos siguen proviniendo del demonio; la reorganización visual no cambia la política.

Los formularios y menús heredan las anulaciones de MUI de Prism. Los diálogos llenan los
viewports pequeños usando `100dvh`; su contenido se desplaza mientras los botones de acción
permanecen accesibles. Las etiquetas de menú largas se ajustan, los pares de formularios se
apilan en ventanas pequeñas y las acciones secundarias de cuenta devuelven el foco del
teclado a su disparador al cerrarse. Abra un diálogo de confirmación para revisar una
operación; el mero hecho de abrir un menú o formulario no la ejecuta.

La selección de espacio de trabajo utiliza el mismo menú de MUI y el mismo espaciado de
Prism que las acciones de fila, los controles Select y los menús contextuales. Los grupos
de menú tienen un espaciado simétrico de divisores y el menú se desplaza dentro del
viewport como una única región de teclado. Las teclas de flecha se mueven entre los
elementos; Inicio/Fin alcanzan sus extremos. **Agregar proyecto** abre el formulario de
registro existente y se ofrece únicamente con `OmnitronProject.addProject`; abrir el
formulario no registra nada.

Ejecute todas las pruebas de la consola con `pnpm --dir apps/omnitron/webapp test`. Este
comando incluye tanto las pruebas de `test/webapp` como las ubicadas en `webapp/src`
usando los mismos alias que la suite del paquete, incluidos los puntos de conexión reales
de nodos de topología.

La consola pasa el tema compartido `omnitronTheme` de Prism a `PrismProvider`. El tema proporciona las superficies claras y oscuras, la geometría de los componentes y los estados de interacción.

## Espacio de trabajo de automatización {#automation-workspace}

Los administradores utilizan **Pipelines** para editar dependencias de tareas, seleccionar objetivos de ejecución y revisar una definición exacta antes de iniciar una ejecución. Abra una ejecución registrada para inspeccionar sus pasos y su salida. [Ejecución y recuperación de pipelines](./automation.md)

**Flows** conecta fuentes, decisiones y salidas. Un administrador puede probar un evento de muestra e inspeccionar el efecto propuesto antes de activar el grafo en el espacio de trabajo seleccionado. [Crear un flujo de eventos](./flows.md)

**Agent Studio** conecta a un operador con un equipo mediante conectores de suscripción locales. En el espacio de trabajo del sistema, una entrevista puede recomendar un proyecto inicial. En un espacio de trabajo de proyecto, la conversación pertenece a ese proyecto y puede limitarse a un stack. El operador revisa la propuesta. La creación de archivos y el despliegue utilizan los permisos y el proceso de revisión de sus respectivos servicios. [Probar Agent Studio](./studio.md#try-agent-studio)

## Configuración de vigilancia {#watch-configuration}

Volver a habilitar la vigilancia utiliza la última configuración de arranque o recarga aceptada por el demonio, incluida una configuración seleccionada desde un proyecto registrado. No vuelve a descubrir una configuración no relacionada desde el directorio de trabajo del llamador. Los vigilantes de compilación para aplicaciones registradas aparecen en el mismo estado de vigilancia que los vigilantes de archivos clásicos.

Las lecturas de definiciones, las compilaciones iniciales y las recompilaciones de
vigilancia resuelven las etiquetas de origen del compilador y los diagnósticos en relación
con la entrada de origen. No dependen del directorio de trabajo del proceso controlador.
El código fuente de los paquetes del espacio de trabajo se compila bajo la misma política de
resolución; los paquetes instalados conservan su identidad de dependencia en tiempo de
ejecución.


## Espacio de trabajo de archivos {#file-workspace}

[Archivos](./files.md) proporciona dos ubicaciones de nodo independientes con pestañas, edición de texto con verificación de versiones y copias duraderas entre nodos. Las pestañas de Prism y los viewports de tablas comparten el shell de la consola; CodeMirror se carga únicamente cuando se abre un documento. Las ventanas estrechas conservan ambos paneles detrás de un selector A/B. La exportación predeterminada es `/`, limitada por la autorización del administrador y la cuenta del sistema operativo del demonio; la configuración del nodo puede restringir las raíces, hacerlas de solo lectura o deshabilitar el acceso. Al seleccionar un directorio se muestran los modos explícitos de archivo comprimido y de empaquetado y restauración, con formatos sondeados en los nodos elegidos. El progreso de la transferencia distingue entre instantáneas, codificación, bytes de red, restauración y publicación incompleta; los fallos de limpieza conservan una acción de reintento dedicada.


## Contratos de API compartidos {#shared-api-contracts}

La consola y la CLI comparten los contratos de transmisión exportados por `@omnitron-dev/omnitron/dto/services`. La cobertura de copias de seguridad, las consultas de auditoría, la salud de los nodos, el progreso de los despliegues y el progreso de compilación de versiones se declaran en la capa DTO común; las implementaciones del demonio consumen las mismas definiciones. Las exportaciones de tipos de servicio existentes siguen disponibles por compatibilidad. La comprobación de tipos de la consola no carga las implementaciones de demonio, base de datos ni servicio, y una prueba de regresión del grafo de compilación hace cumplir esa frontera.

## Publicación de actualizaciones de Console {#publishing-console-updates}

Desde un checkout del código fuente, `pnpm --filter @omnitron/console build` realiza la comprobación de tipos y
compila en un directorio temporal antes de publicar. `omnitron webapp build`
utiliza la misma ruta. Nunca permite que Vite vacíe el directorio que nginx está sirviendo.

Los activos con hash se incorporan antes de que el nuevo HTML se reemplace de forma atómica, mientras el
directorio montado permanece en su lugar. Las URL existentes no pueden cambiar sus bytes.
El publicador conserva al menos tres generaciones y un período de gracia de siete días;
la limpieza solo elimina archivos registrados en su libro de publicación cuyos bytes no hayan
cambiado. Nunca poda archivos no relacionados. El libro de registro y un bloqueo exclusivo de escritura
se encuentran junto a `dist`, fuera de la raíz web. Un publicador terminado abruptamente deja un bloqueo
con su PID para su inspección; verifica que el proceso se haya detenido antes de eliminarlo.

El congelador del entorno de ejecución rechaza un paquete que contenga un directorio `webapp` sin
`webapp/dist/index.html`. Incluye la aplicación Console precompilada completa antes de congelar;
un paquete intencionalmente sin interfaz gráfica omite `webapp` por completo. Nunca alteres un entorno de ejecución sellado
para añadir activos faltantes: prepara un artefacto completo, verifícalo, luego
actívalo mediante el flujo de trabajo de [traspaso de backend](./backend-handoff.md) y
reconcilia el contenedor de Console con `omnitron webapp start`.

Solo se almacenan en caché las respuestas exitosas de activos: las URL con hash de contenido son inmutables;
los activos sin hash requieren revalidación después de una hora. Las respuestas fallidas, incluidos
los fragmentos faltantes (404), usan `Cache-Control: no-store`. Esto evita que un archivo
faltante temporal mantenga a un navegador en una ruta fallida tras la recuperación. Los navegadores
que almacenaron en caché dichos fallos de versiones anteriores pueden requerir una recarga forzada.

Una pestaña abierta conserva su compilación cargada. Console compara su ID de compilación con la
versión en `/console-version.json` usando el
[monitor de actualizaciones de Prism](../frontend/prism/components.md#update-notices).
Dos avisos ofrecen **Recargar** por motivos diferentes.

- **Actualización de Console disponible.** El servidor informó un ID de compilación diferente.
- **No se pudo cargar esta página.** Un recurso falló al cargarse. Comprueba la
  conexión antes de asumir que hay una nueva compilación disponible.

Una ruta fallida deja montados los editores y terminales abiertos. Guarda tu borrador
y comprueba cualquier operación pendiente antes de elegir **Recargar**. La protección contra cambios
no guardados del editor de archivos también se aplica a una recarga explícita. Console
no actualiza automáticamente la página ni repite un comando.

Desde la raíz del código fuente de Omni, usa `pnpm exec xec build-console --out-dir`
con un nuevo destino para verificar, empaquetar y sellar un candidato. Para publicar
desde un checkout revisado, ejecuta el siguiente comando. Vuelve a compilar
y actualiza el directorio `webapp/dist` de ese checkout.

```bash
pnpm exec xec build-console
```

Conserva el checkout revisado anterior, el bloqueo y los activos para recuperación. Una actualización únicamente de Console no reinicia el
daemon, las aplicaciones ni los trabajadores de experimentos. La actualización del código de backend sigue siendo una
[operación de mantenimiento del daemon](./daemon.md#updating-a-source-runtime) independiente.

Console configura el motor de gráficos usado por Prism con los renderizadores de líneas/áreas y barras,
leyendas, interacción por teclado, barra de herramientas, exportaciones y anotaciones.
Otros consumidores de Prism mantienen su motor predeterminado. Añade más importaciones de gráficos en
`src/charts.ts` de Console al introducir otro tipo de gráfico. Los fragmentos de MUI/Emotion
conservan el orden de inicialización del código fuente; prueba la aplicación compilada en un navegador después de
cambiar las reglas de fragmentación, no solo con un código de salida exitoso del empaquetador.

La suite de regresión del publicador incluye reemplazo interrumpido de HTML, activos de
pestañas abiertas existentes, conflictos de URL inmutables y retención acotada. Ejecútala con
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica en diagnósticos de nodos {#historical-coverage-in-node-diagnostics}

La lectura de replicación separa una cola actual saludable de la cobertura anterior a la existencia de
recibos duraderos. Expande **Historial previo a los recibos · cobertura y brechas**
para ver cada rango de origen auditado, filas comprobadas/esperadas, registros existentes y restaurados,
hora de verificación, precisión retenida e historial anterior no disponible.
Esto utiliza la misma evidencia que `omnitron node check`; consulta el
[procedimiento de recuperación](./cluster.md#history-before-delivery-receipts).

Cuando una recuperación revisada cierra una brecha conocida, la sección desplegable muestra su explicación,
hora de verificación y fuente de prueba independiente. La auditoría original sigue estando disponible;
ninguna advertencia sin resolver se borra por una lectura exitosa de la cola actual.


### Seguimiento de registros en vivo e historial completo {#live-log-tail-and-complete-history}

La tarjeta de la aplicación comienza con hasta 200 entradas de registro. Con un cursor, el
seguimiento en vivo consulta en intervalos de dos segundos con una ventana acotada de hasta 50
eventos coincidentes por consulta y retiene hasta 2,000 filas en el navegador. Una ventana llena
se marca explícitamente: una ráfaga puede superar lo que muestra el seguimiento en vivo. Usa un
rango de tiempo histórico y paginación para obtener el registro completo retenido en la base de datos,
incluidos los eventos que llegan tarde con marcas de tiempo de origen anteriores. Los indicadores de captura/diario
y confirmación de la base de datos describen el almacenamiento duradero independientemente de
esta visualización acotada. Un indicador de ingesta saludable no garantiza que todas las
filas almacenadas estén actualmente en pantalla.


### Versiones y despliegues actuales {#releases-and-current-deployments}

La vista **Estado del despliegue** en Versiones y detalles de pila combina el
inventario de proyectos existente con el historial de despliegues. Muestra el recuento real de
aplicaciones en ejecución/configuradas de cada pila y la accesibilidad de los nodos. El último despliegue
registrado tiene fecha y enlace por separado. El recuento de artefactos almacenados del controlador
utiliza el filtro de proyecto seleccionado. Compilar un artefacto no inicia una pila.

**Historial: prueba** es una etiqueta histórica neutral. **Git: sin rama remota** describe
una observación del control de código fuente en tiempo de compilación, no un despliegue local. Los procesos que
no certifican su versión actual muestran **Versión actual no informada**. Las lecturas
fallidas y los nodos inaccesibles permanecen desconocidos. Las actualizaciones de inventario reutilizan el almacén
compartido del espacio de trabajo; cambiar de proyecto descarta las respuestas tardías del espacio de trabajo anterior.

Los recibos de lanzamiento verificados aparecen separados del historial de despliegues, con cobertura por nodo
y motivos concretos para evidencia faltante o contradictoria. **Inspeccionar
archivos instalados** inicia una comparación explícita de solo lectura con los archivos retenidos.
La acción muestra el progreso y mantiene su resultado con marca de tiempo separado de la identidad de lanzamiento:
los archivos instalados modificados, las versiones base ambiguas y los backends de nodo no compatibles
no se convierten en una versión en ejecución verificada. Los puntos de entrada coincidentes se
etiquetan como comprobaciones parciales, no como integridad completa de la instalación.

`omnitron release status <project>` utiliza el mismo modelo de lectura; añade
`--inspect-installed` para la misma comparación en disco bajo demanda. Consulta
[Versiones y verificación](./releases.md#understand-what-is-built-and-what-is-running)
para conocer los límites de evidencia, el formato JSON y los códigos de salida.

## Véase también {#see-also}

- [CLI](./cli.md) — la misma superficie de operador desde la terminal
- [Referencia de servicios](./services-reference.md) — cada RPC que
  consume la aplicación web
- [Arquitectura](./architecture.md) — dónde se ubica la aplicación web
- [Prism](../frontend/prism/index.md) — proporciona el
  cliente RPC `@omnitron-dev/prism/netron` que usa la aplicación web, además de
  componentes de UI seleccionados (la mayor parte de la UI es MUI)
- [netron-browser](../frontend/netron/browser.md) — el transporte RPC
  subyacente del navegador sobre el que se construye el cliente netron de Prism
