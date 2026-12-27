---
sidebar_position: 11
id: "es/omnitron/console"
slug: "/es/docs/omnitron/console"
title: "Consola web"
description: "Encuentra la aplicación adecuada, consulta conjuntamente la disponibilidad y las métricas, y compara una vista de Console con una comprobación de CLI de solo lectura."
locale: "es"
canonicalId: "omnitron/console"
canonicalSha256: "4e9cc27616ecb443"
---

# Consola web {#web-console}

Console te ayuda a responder dos preguntas distintas. **¿Está el proceso en línea?**
Comprueba su instancia y generación. **¿Puede atender tráfico?** Inspecciona las
comprobaciones de disponibilidad de la aplicación y su observación más reciente.

En una instalación que operes, ejecuta primero `omnitron webapp status`. Cuando
Console esté en ejecución, abre la URL indicada en ese informe e inicia sesión. El atajo
`omnitron webapp open` también puede iniciar una instancia temporal de Console si está detenida.
Usa el comando de estado para realizar una comprobación de solo lectura.

Esta guía sigue la versión [Console 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40/apps/omnitron/webapp).
Utiliza los mismos servicios RPC de Netron que la CLI. El espacio de trabajo seleccionado
y tus permisos determinan qué datos y acciones están disponibles.

## Leer una advertencia {#read-a-warning}

Las capturas de pantalla utilizan datos de ejemplo de una compilación preliminar de Console.
Compara la pila, la disponibilidad y las métricas. Selecciona una imagen para abrirla a tamaño completo.

<ConsoleGuide hydrate="visible" locale="es" />

1. En **Sample → staging → Overview**, compara **Process** y **Health**
   para `search`. Las siete aplicaciones están en línea. Una de ellas informa de una advertencia.
2. Abre **search → Overview**. Cuatro de cinco comprobaciones pasan. La cola de indexación
   informa de 42 documentos en espera, y el más antiguo lleva en cola desde hace 35 segundos.
3. Abre **Metrics**. Tres solicitudes han devuelto 5xx desde que se inició el
   proceso. El mosaico de latencia cubre 60 segundos y los gráficos muestran cinco
   minutos. No puedes fechar los errores únicamente a partir de ese total.
4. Usa **View logs** en la vista general de la aplicación para inspeccionar el intervalo
   en torno a la advertencia. Comprueba si la cola se está
   vaciando antes de plantearte un reinicio. El recuento por sí solo no puede indicarte
   si la indexación se ha detenido.

Para obtener una segunda vista de la misma pila, usa el
[generador de comandos de solo lectura](./cli.md#inspect-one-stack) con el proyecto
`sample` y la pila `staging`. Si cualquiera de los dos nombres difiere de tu destino
actual, cambia primero de espacio de trabajo.

### ¿Qué ejecución estoy leyendo? {#which-launch}

En la tarjeta de la aplicación local, lee **Runtime → Generation** junto con el
identificador del controlador y el ID del proceso. Una aplicación puede conservar su nombre tras un
reinicio. Comprueba estos tres paneles antes de sacar conclusiones.

| Panel | Qué cubre la lectura | Qué hacer a continuación |
| --- | --- | --- |
| **Overview** | El estado del proceso y la disponibilidad están separados. Un informe de una generación distinta no puede verificar esta ejecución. | Lee primero las advertencias y los fallos. Si el informe caducó o la actualización falló, comprueba la marca de tiempo antes de confiar en resultados anteriores. |
| **Logs** | El seguimiento sigue al identificador de la aplicación local. Puede abarcar varias ejecuciones. | Compara las horas con la ejecución. Usa **Pause** para leer una ventana estable y **Refresh logs** para obtener los datos una vez. |
| **Metrics** | El agregado corresponde al identificador local. El historial de CPU y memoria requiere un permiso independiente. | Selecciona **History** y después **Data** para ver el último valor, la media y el pico. Un guion significa que no hay muestra actual. Un cero significa un cero medido. |

**View logs** mueve el foco a la pestaña Logs. Guarda en marcadores la URL de la aplicación
con `?tab=logs` o `?tab=metrics`. El texto de búsqueda no se incluye en la URL.
Cambiar de panel detiene las lecturas en segundo plano del panel anterior.

## Ámbito del espacio de trabajo y de la pila {#workspace-and-stack-scope}

**Omnitron** muestra el controlador y sus procesos locales. **Projects** abre el registro. Elige un proyecto para trabajar con sus pilas, aplicaciones y despliegues. Páginas como **Logs** y **Topology** están disponibles en ambos espacios de trabajo y muestran el inventario correspondiente.

Por ejemplo, supongamos que los proyectos `reports` y `billing` ejecutan ambos una aplicación llamada `api` en una pila `dev`. Desde la vista **Overview** del sistema, abre la fila `reports/dev/api`. El destino es `/projects/reports/apps/dev/api`. La cabecera identifica el proyecto y **Applications** aparece activo en la barra lateral. Con acceso al inventario, la ruta de navegación superior abre la lista de aplicaciones. Un enlace compartido, una nueva pestaña y una recarga identifican todos a la misma aplicación. El botón Atrás del navegador vuelve al espacio de trabajo del que procedías.

Elige **All stacks** para ver el inventario completo de un proyecto. Elige una pila para acotar las listas, por ejemplo `/projects/reports/apps?stack=dev`. Los detalles de la pila tienen su propia dirección, como `/projects/reports/stacks/dev`. Una versión pertenece a su proyecto de compilación y puede tener observaciones de varias pilas. Seleccionar una pila acota esas observaciones y establece el destino de despliegue inicial.

La insignia del espacio de trabajo cuenta las pilas del proyecto. El pie de página resume el ámbito actual. En pantallas estrechas, la cabecera muestra únicamente el nombre de la pila. Abre el selector para leer un nombre largo completo.

## Ubicación coherente de las acciones {#consistent-action-placement}

Los controles horizontales de tarjetas y filas sitúan la eliminación en el borde inicial, con un espaciado
adicional antes de los comandos habituales. Los pies de tarjeta mantienen esos comandos habituales
agrupados en el borde final, y los grupos se ajustan en varias líneas en pantallas estrechas. Los controles que solo
muestran un icono identifican su acción y recurso para las tecnologías de asistencia.

Los menús desplegables de desbordamiento utilizan el componente compartido `RowActions`: primero los comandos habituales
y al final los comandos destructivos, detrás de un separador. La navegación por teclado sigue ese
orden y Escape vuelve al elemento activador. Los diálogos de confirmación mantienen Cancelar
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
| Console | Ctrl/Cmd+K | Buscar una página o un comando disponible |
| Console | Ctrl/Cmd+/ | Abrir la guía de teclado |
| Regiones | F6 / Shift+F6 | Avanzar / retroceder entre navegación, herramientas, tablas y espacios de trabajo |
| Vista actual | `/`, R | Enfocar la búsqueda disponible; actualizar la vista actual |
| Controles | Tab / Shift+Tab | Moverse entre controles; las flechas manejan pestañas y menús |
| Tablas | Up/Down, Home/End, Page Up/Down | Recorrer filas; Enter abre, Space selecciona, Escape vuelve al área de visualización |
| Lista de archivos | Tab / Shift+Tab | Entrar en un panel por su lista de archivos; alternar entre A/B, incluso en pantallas estrechas |
| Archivos | Escape | Alternar entre la lista de archivos y sus controles |
| Lista de archivos | Shift+Up/Down, Space, Ctrl/Cmd+A | Ampliar selección, alternar un archivo, seleccionar entradas cargadas |
| Archivos | Enter, Left/Right, Alt+Left/Right | Abrir, directorio superior/seleccionado, historial de directorios |
| Archivos | Ctrl/Cmd+L | Editar la ruta actual |
| Archivos | F2, F4, F5, Delete | Renombrar, abrir/editar, copiar al otro panel, mover a la papelera |
| Registros | Home | Saltar a los últimos registros mostrados |
| Topología | 0, 1 | Ajustar el grafo, restablecer una escala legible |

Al entrar en un panel de archivos mediante Tab desde la barra lateral, F6 o foco programático, el foco recae sobre
su lista de archivos, igual que al seleccionar una fila con el puntero. Tab alterna entonces entre A y B.
Escape accede a las herramientas del panel, donde está disponible la navegación habitual con Tab; Escape
regresa a la lista. Hacer clic en un campo de entrada o en un selector conserva deliberadamente su
comportamiento nativo. F6 se mueve entre regiones del espacio de trabajo, excluyendo las rutas de navegación anidadas.
También sale de la entrada SSH; en un diálogo de edición recorre las pestañas, herramientas
y documento de ese diálogo, nunca los controles de fondo. Sus demás atajos y la entrada de texto permanecen en esa superficie;
Console no intercepta comandos escritos, texto en composición ni eventos de teclado ya gestionados.
Los diálogos suspenden los comandos de fondo. Un espacio de trabajo de Archivos o SSH conservado y oculto
no puede ejecutar atajos para otra página.

La paleta de comandos utiliza `CommandPalette` de Prism; el comportamiento compartido de tablas y búsqueda
proviene de `TableViewport` y `SearchInput` de Prism. Las nuevas secciones de Console deben utilizar
estas primitivas y `data-keyboard-region` para las regiones relevantes. Los botones existentes de
búsqueda y actualización pueden exponer `data-console-command`; los espacios de trabajo especializados
registran acciones de contexto con `useConsoleActions`, habilitadas únicamente mientras están visibles.
Evita instalar otro controlador global de keydown. Mantén la función de retorno de cada comando
compartida con su control de puntero y vuelve a comprobar los permisos en la frontera RPC.

## Evidencia de dependencias en la topología {#dependency-evidence-in-topology}

La topología combina el estado medido de procesos y contenedores con las relaciones configuradas.
`OmnitronProject.getTopology` utiliza las mismas definiciones de aplicación, el resolvedor de
infraestructura, la precedencia de entorno y las referencias al almacén de secretos de la pila que el generador de lanzamientos.
Los diagnósticos de solo lectura utilizan metadatos de arranque capturados y archivos de configuración;
nunca importan los arranques de la aplicación ni compilan el código fuente de la aplicación. Los metadatos
se conservan entre traspasos de backend. Cuando no hay ninguna declaración capturada disponible,
las dependencias de archivos y entorno se siguen mostrando y la cobertura se marca como incompleta.
Extrae puntos finales de bases de datos, Redis, S3 y servicios declarados, además de `dependsOn`.
No se requiere ninguna configuración de grafo aparte. Los servicios compartidos reciben enlaces de
cada consumidor; los puntos finales externos son nodos independientes con estado **configured / unknown**
hasta que exista evidencia independiente en tiempo de ejecución.
Un punto final de bucle invertido local puede coincidir con un contenedor compartido en otro proyecto del
mismo demonio cuando su servicio y su puerto publicado identifican exactamente a un proveedor.
Las direcciones de bucle invertido remotas permanecen en su nodo físico; las coincidencias ambiguas siguen siendo
puntos finales configurados. La vista del sistema limita las advertencias de cobertura específicas de cada aplicación a
las aplicaciones que muestra, mientras que las vistas de proyecto conservan la cobertura de su pila.

Selecciona un nodo y abre **Connections** para inspeccionar proveedores, consumidores y las
claves de configuración que establecen cada relación. Las flechas apuntan del consumidor al
proveedor; los enlaces de propiedad indican **Provisioned for**. Los enlaces de dependencia discontinuos describen
configuración, no tráfico medido. La información de usuario, rutas de URL, parámetros de consulta, hashes
y credenciales nunca entran en esta respuesta de topología. Las definiciones faltantes o la
falta de soporte del backend producen un mensaje de datos incompletos en lugar de un
grafo vacío aparentemente completo.

El espacio de trabajo del sistema combina las aplicaciones y los contenedores de este demonio con observaciones de
pilas remotas entre proyectos; un espacio de trabajo de proyecto acota ese inventario. Esto no es una traza de paquetes: no se infieren
conexiones arbitrarias creadas únicamente dentro del código de la aplicación, y la configuración actual
puede diferir de la de un proceso que aún no se haya reiniciado. Un contenedor en verde
confirma su estado de salud informado, no la conexión de cada consumidor hacia él.

La CLI devuelve la misma evidencia:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Los carriles de consumidor/proveedor dejan espacio para los enlaces y se reordenan en una sola columna en pantallas
estrechas. Seleccionar un nodo resalta sus conexiones; el inspector también ofrece
una representación textual. El plano de control aparece una sola vez como espacio de trabajo del sistema,
no como un proyecto de aplicación vacío. La identidad del paquete lo distingue de una aplicación de
usuario que por casualidad se llame `omnitron`.

## Pila tecnológica {#tech-stack}

| Capa | Elección |
| ----- | ------ |
| Framework | React 19 |
| Compilación | Vite 8 con `@vitejs/plugin-react-swc` |
| Enrutamiento | `react-router-dom` 7 |
| Componentes de interfaz | `@mui/material` (Emotion), con componentes seleccionados de `@omnitron-dev/prism` |
| Cliente RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) sobre HTTP + WebSocket |
| Gráficos | `Chart` / `useChart` de Prism (ApexCharts con carga diferida) |
| Grafos | `@xyflow/react` (topología, grafos de dependencias) |
| Estado | Almacenes `zustand` en `src/stores/` |
| División de código | `React.lazy()` por página; xterm se carga con SSH; los componentes de Prism usan subrutas explícitas |

## Estructura del sistema de archivos {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — activos estáticos entregados tal cual
- `src/`
  - `main.tsx` — punto de entrada
  - `app.tsx` — raíz <App/>
  - `routes/` — definición del enrutador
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
y **Administración**). El encabezado ofrece un botón etiquetado **Comandos**
(`Ctrl/Cmd+K`) y un menú **Cuenta** que muestra tu nombre de usuario y rol, opciones
explícitas de tema (**Claro**, **Oscuro**, **Usar tema del sistema**), **Atajos de teclado**
y **Cerrar sesión**. El demonio comprueba cada lectura o acción cuando Console la invoca.
Tras iniciar sesión, abre un recurso por su espacio de trabajo y nombre público. Las direcciones
inválidas o no autorizadas muestran un aviso de no disponibilidad con un enlace directo a la
primera página de inicio accesible sin volver a ejecutar consultas denegadas; los marcadores guardados
validan los permisos y los stacks existentes antes de navegar.

| Dónde | Secciones | URL de ejemplo |
| --- | --- | --- |
| Sistema | Proyectos, Nodos, Copias de seguridad, Espacio de trabajo SSH, Archivos, Trazas, Alertas, Acceso, Auditoría, Sistema y Configuración | `/projects`, `/nodes`, `/backups`, `/audit` |
| Proyecto | Aplicaciones y Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Resumen, Agent Studio, Lanzamientos, Despliegues, Pipelines, Registros, Métricas, Topología, Contenedores y Creador de paneles | `/` y `/projects/reports`, `/metrics` y `/projects/reports/metrics?stack=dev` |

Una aplicación de proyecto local se abre en la sección **Aplicaciones** de su proyecto. Un despliegue remoto abre el stack que lo reporta. Un proceso independiente pertenece al controlador y puede inspeccionarse desde **Resumen** del sistema. El permiso de una cuenta para inspeccionar un proceso y su permiso para iniciarlo o detenerlo se comprueban por separado.

## Página por página {#page-by-page}

### Resumen {#dashboard}

Elige un proyecto y un stack para ver sus aplicaciones, incluidas las observadas en un
nodo remoto. En el espacio de trabajo del sistema, el inventario abarca los procesos de este demonio.
El resumen cuenta las aplicaciones en línea y los stacks en ejecución, y totaliza la CPU y la
memoria residente reportadas para la selección.

Lee **Proceso** y **Salud** en conjunto. Una aplicación puede estar en línea mientras su
sonda de salud falla. **Salud desconocida** significa que el controlador no tiene ninguna observación.
Los fallos confirmados y las aplicaciones degradadas aparecen primero. Usa el campo de
búsqueda de aplicaciones (**Filtrar aplicaciones**; Escape lo limpia manteniendo el foco)
junto con **Requiere atención** para acotar la tabla. Las aplicaciones detenidas ocultan
los valores de marcador cero de CPU, memoria, tiempo activo y reinicios; **Distribución de recursos**
cubre únicamente las aplicaciones en línea. Si la URL selecciona un stack que ya no existe
en el proyecto, Resumen muestra una advertencia con **Ver todos los stacks**. **Métricas**
también está enlazado directamente desde el espacio de trabajo del sistema. Con el acceso adecuado, un
nombre local abre esa aplicación y un nombre remoto abre el stack que la reportó.

Expande **Distribución de recursos** para comparar las seis mayores lecturas de CPU o memoria
de la selección. A partir de Console 0.4.13, el título y el chevrón comparten un único control desplegable. Quienes usan el teclado pueden enfocarlo con Tab y alternarlo con Enter o Space. La escala sigue la lectura más alta. La CPU puede superar el 100 % cuando
se utilizan varios núcleos. Una actualización fallida identifica el origen y conserva las
últimas lecturas disponibles. Antes de la primera lectura de inventario exitosa, Console muestra
el error y ofrece **Reintentar**. El sondeo periódico se pausa en una pestaña oculta.

### Lista y detalle de aplicaciones {#apps-list--detail}

Abre **Aplicaciones** en un proyecto. Cada fila identifica un despliegue y su stack, estado del proceso, salud observada, instancias, PID, tiempo activo, CPU y memoria. Busca por nombre de aplicación o de stack, o filtra por estado del proceso. Al limpiar esos filtros se restaura el inventario dentro del stack seleccionado.

Para una aplicación local, **Resumen** muestra las mediciones de su proceso y las comprobaciones de salud. **Registros** muestra sus entradas de registro y los filtros por nivel. **Métricas** carga su historial al abrirse. Los operadores con los permisos correspondientes pueden iniciar una aplicación detenida, reiniciar o detener una en ejecución o actualizar las observaciones. Cada fila valida su identificador calificado de aplicación y mantiene un bloqueo síncrono en curso por identificador para que los clics concurrentes sobre un mismo proceso no dupliquen comandos mientras las demás filas siguen respondiendo; los errores permanecen acotados a ese proyecto, stack e identificador. Si un comando agota el tiempo de espera o pierde su confirmación RPC, Console aconseja comprobar el proceso antes de reintentar y actualiza el inventario en lugar de informar un fallo como certeza. Las acciones remotas del ciclo de vida pertenecen al stack de destino.

### Stacks {#stacks}

**Stacks** muestra tarjetas para el ámbito actual, incluyendo el estado de ejecución, las aplicaciones
en línea y configuradas, y el recuento de nodos.

Abre un stack para inspeccionar su entorno de ejecución. El resumen muestra la preparación, la cobertura
(incluido `X/Y nodes observed` cuando el inventario de aplicaciones es parcial),
el estado de replicación (marcando `Check replication on N node(s)` cuando un nodo
reporta gravedad o un último error incluso con una cola actual) y cualquier fallo observado
o problema de preservación (`Not ready`). **Ejecución** enumera las aplicaciones y la
infraestructura junto con un interruptor **Detalles del proceso** que mantiene las columnas de PID, tiempo activo
y de instancia única contraídas hasta que se soliciten. **Lanzamientos e historial**
carga la evidencia de arranque y los resultados registrados de forma diferida al abrirse y consulta el estado
del lanzamiento solo mientras está activo. **Configuración** muestra la declaración y la política de
infraestructura. Para un operador con un cambio permitido, esta pestaña es **Configuración y acciones**.
Iniciar, desplegar y detener siguen las rutas normales de revisión y autorización.

Un stack con una detención firmada confirmada ofrece **Reanudar aplicaciones instaladas** a los operadores. La página de detalle muestra el recibo de cada destino, las aplicaciones confirmadas y el motivo del fallo. Tras una recuperación parcial o un recibo heredado, **Revisar nueva detención…** abre el inventario para una nueva revisión. Consulta [Reanudar aplicaciones instaladas](./projects.md#resume-installed-applications).

**Diagnosticar**, en la tarjeta de un stack o en su página de detalle, abre un informe de
preparación bajo demanda. Es independiente de Iniciar: nunca aprovisiona servicios, inicia aplicaciones,
ejecuta comandos de salud en contenedores ni aplica migraciones. El indicador de progreso
aparece de inmediato; los resultados incluyen una hora de observación, motivos individuales y
próximas acciones. **Requiere atención** oculta las comprobaciones verificadas. Una actualización fallida conserva
el informe anterior y lo marca como obsoleto.

El informe distingue entre **Verificado**, **Cambio planificado**, **Bloqueado** y
**No verificado**. Un contenedor PostgreSQL ausente puede ser una creación planificada;
un nombre perteneciente a otro stack o un puerto ocupado constituye un bloqueo. Las imágenes faltantes
requieren una descarga; los volúmenes con nombre faltantes se iniciarán vacíos. Los montajes bind faltantes bloquean
el arranque en lugar de tratarse como un directorio de configuración vacío utilizable.

El diagnóstico de solo lectura utiliza declaraciones de arranque guardadas y la configuración estática actual de la aplicación. Las declaraciones faltantes o modificadas permanecen sin verificar. Los administradores
pueden usar **Actualizar declaraciones…**, que importa explícitamente código de proyecto de confianza
en procesos aislados, y luego repetir el diagnóstico. Este es un permiso independiente
del permiso para ver el informe.

La primera implementación comprueba los requisitos previos locales de Docker. Para los stacks remotos,
valida la configuración y la ubicación, pero deja explícitamente sin verificar los requisitos previos del host
de destino; nunca utiliza el Docker de esta estación de trabajo como evidencia para
un nodo remoto. Usa el diagnóstico de Nodos y `omnitron infra inspect project/stack`
para obtener la evidencia complementaria de RPC y servicios del host. Las credenciales de base de datos,
el esquema, las migraciones y el arranque exitoso de la aplicación quedan fuera de esta comprobación.

Las proporciones de stacks y aplicaciones significan **en ejecución / configurados** y **despliegues
en línea / configurados**, respectivamente. Un proyecto con un stack remoto en ejecución
y un stack local detenido muestra `1/2 stacks`, y seis aplicaciones declaradas en ambos
stacks muestran `6/12 apps`. Seleccionar solo el stack local da `0/1` y `0/6`.
El pie de página y el panel leen los stacks y las aplicaciones de la misma respuesta de inventario;
las respuestas tardías no pueden reemplazar los contadores de otro espacio de trabajo. Las observaciones fallidas
conservan sus recuentos con un marcador de obsolescencia. El menú de espacios de trabajo muestra los totales de
stacks configurados para proyectos inactivos en lugar de presentar un estado no observado como activo.

La tarjeta de lanzamiento de un stack local etiqueta su elección duradera como **Lanzamiento para el próximo inicio**. Abre **Desplegar
lanzamiento…** para comprobar un lanzamiento. **Preparar lanzamiento** verifica sus archivos antes de una
ventana de mantenimiento. Si faltan las declaraciones del candidato o están obsoletas, un
administrador puede elegir **Actualizar declaraciones…** para ese lanzamiento y stack.
El cuadro de diálogo vuelve a comprobar la admisión después de la captura. **Inspeccionar stack** abre el
destino cuando sus procesos actuales deben detenerse.
Tras una detención confirmada, **Desplegar** inicia el código seleccionado. **Usar árbol de trabajo…**
aparece en stacks locales detenidos que permiten inicios desde el código fuente. Inicia el stack
desde su directorio registrado y cambia la elección para futuros reinicios.

En **Revisar detención…**, habilita **Mantener infraestructura** para detener solo las
aplicaciones. La confirmación pasa a ser **Detener aplicaciones**, y el inventario
etiqueta los recursos conservados como **Contenedores conservados**. Con la opción desactivada,
**Detener stack** elimina los **Contenedores a eliminar** listados después de que salgan las aplicaciones.
Cambiar de modo descarta la revisión anterior y obtiene un nuevo resumen criptográfico; la confirmación
permanece deshabilitada mientras la revisión de reemplazo se está cargando, está incompleta o no es compatible
con el controlador. Un espectador puede inspeccionar el mismo inventario, pero no puede ejecutar ninguna de las dos
detenciones. Los contenedores conservados siguen siendo visibles en el diagnóstico de ejecución incluso cuando el estado
de la aplicación es **Detenido**. Ninguno de los dos modos borra el lanzamiento seleccionado, y ambos desactivan
la reanudación automática de aplicaciones hasta un inicio explícito.

El ID seleccionado representa la intención de lanzamiento. La salud actual de las aplicaciones y cualquier evidencia
de lanzamiento del propietario describen la ejecución real. Un registro de transferencia o un
ID seleccionado por sí solos no pueden establecer que cada proceso en ejecución haya cargado ese lanzamiento.
Consulta [Fijar un stack local](./releases.md#pin-a-local-stack) para conocer los límites de la CLI y de la
recuperación de datos.

### Registros {#logs}

El visor global incluye registros de aplicaciones locales y replicados. Seleccione un identificador exacto de aplicación y, opcionalmente, un nodo remoto registrado. El valor predeterminado sigue siendo el registro del daemon; elegir **Todas las aplicaciones** elimina ese filtro de aplicación.

**Nodos → Diagnósticos → Ejecutándose en este nodo → Registros** transfiere tanto la aplicación como el nodo del registro a `/logs?app=…&node=…`. Esto funciona para aplicaciones cuyo proyecto de producción no está registrado en la máquina local. Los mismos diagnósticos muestran el veredicto de salud de cada aplicación y sus comprobaciones individuales, por separado del estado de su proceso: un proceso en línea puede seguir teniendo una cola de correo en mal estado.

Los diagnósticos informan el transporte RPC, la autenticación, la vigencia del latido y los tiempos de reintento por separado de la cola pendiente de replicación y las confirmaciones. Los errores de lectura conservan su causa en lugar de aparecer como una cola vacía o un nodo sin examinar. Las reparaciones históricas muestran recuentos separados de elementos verificados y restaurados; un diario de reconciliación ilegible permanece como advertencia. La misma interpretación está disponible mediante `omnitron node check <id>`; consulte [diagnósticos operativos](./diagnostics.md#rpc-connection-and-replication).

Los diagnósticos separan el canal de replicación del retransmisor de telemetría opcional. Cada nodo actualizado expone su observación del retransmisor: un controlador puede informar un agregador de base de datos local; un worker informa explícitamente **no aplicable** y apunta a la replicación durable. Un endpoint ausente en un backend anterior permanece como **no disponible**, al igual que los errores de autenticación y conectividad. La CLI y la Consola interpretan el mismo contrato; la ausencia nunca se convierte en una lectura inventada de estado saludable o pérdida cero.

El modo en vivo consulta periódicamente `OmnitronLogs.streamLogs`; los rangos de tiempo y las páginas anteriores usan `queryLogs`. Ambos aplican los mismos filtros de nodo, aplicación, nivel y etiqueta. La paginación del historial congela los límites `from` y `to` y vuelve a leer la fila límite en cada página; si el historial cambia debajo del cursor, la Consola le solicita actualizar en lugar de omitir o duplicar entradas. Al limpiar los filtros se conservan los parámetros de URL del proyecto y el stack seleccionados. La búsqueda de aplicación, nodo y mensaje permanece visible. **Filtros** expande las etiquetas, los niveles, los rangos de tiempo y el comando de CLI copiable; su contador muestra los grupos de filtros avanzados activos incluso mientras está contraído. Contraer este panel no restablece la consulta. Los mensajes ocupan una línea separada en pantallas estrechas y se expanden con Enter, Espacio o un puntero, incluidas las entradas sin metadatos estructurados. Los colores del texto y de la gravedad siguen el tema claro u oscuro activo.
La búsqueda coincide con texto literal del mensaje en los registros almacenados. El filtro de nivel coincide exactamente con cada nivel seleccionado en las vistas en vivo e históricas. Elija `unknown` para encontrar mensajes cuya fuente no proporcionó una gravedad reconocible. Para la misma selección en un nodo remoto, use `omnitron logs <app> --node <node> --level unknown`. Un filtro de CLI ordenado por rango como `--level warn` también incluye gravedades superiores. Expanda una fila para inspeccionar su nodo de origen y los metadatos estructurados.

El control de copia proporciona `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` para el ámbito de aplicación/nodo seleccionado. Los filtros de búsqueda, nivel y tiempo no se incluyen en ese comando base; la opción `--grep` de la CLI es una expresión regular.

### Métricas {#metrics}

**Métricas** utiliza gráficos de Prism para la CPU y la memoria residente, con ventanas de 5 minutos, 15 minutos y 1 hora. Los intervalos son promedios de 10 segundos, 30 segundos y 1 minuto respectivamente. Las etiquetas de tiempo usan la zona horaria local del navegador; los valores en bytes usan unidades binarias (KiB, MiB, GiB). La CPU no está limitada al 100%.

En el espacio de trabajo del sistema, las tarjetas resumen los procesos del controlador. En un proyecto, cuentan las aplicaciones en sus stacks seleccionados, usando el mismo inventario que **Aplicaciones**. Los historiales conservan la identidad de la métrica, la aplicación y el nodo informante. Los alias de stacks remotos se resuelven a partir de los despliegues de stack y del registro de nodos; no se incluye un nombre de aplicación coincidente en otra máquina. Los totales por aplicación son el valor predeterminado; las líneas de procesos hijos son opcionales y no deben sumarse a los totales del padre.

- Seleccione un chip de serie con el puntero o el teclado para ocultarlo o mostrarlo.
- **Datos** abre una tabla desplazable con teclado que muestra el último valor, la media, el pico, el recuento de muestras y la hora de la última muestra. La media y el pico describen los intervalos devueltos, no los extremos sin procesar a nivel de evento.
- Los intervalos faltantes interrumpen la línea. Una ventana vacía y una consulta fallida tienen estados diferentes; las actualizaciones fallidas conservan el gráfico anterior con una advertencia visible.
- **En vivo** controla el sondeo cada 10 segundos. La actualización manual sigue disponible. Cambiar el ámbito o la ventana carga esa selección una vez incluso cuando En vivo está en pausa.
- La ingesta de registros es explícitamente a nivel de todo el daemon. El panel opcional **Almacén de registros** muestra recuentos acumulados para todos los proyectos, independientemente de la ventana de tiempo seleccionada. El escaneo de su almacén se ejecuta solo mientras está expandido, como máximo una vez por minuto de forma automática.

Use [Generador de paneles](#dashboard-builder) en cualquiera de los espacios de trabajo para componer paneles. Sus gráficos de CPU y memoria usan las mismas observaciones conservadas que la página **Métricas** del proyecto.

### Topología {#topology}

La acción **Espacio de trabajo** abre el [editor de objetivos](./topology.md): borradores versionados, validación de ubicación, evidencia de conexiones y aceptación revisada. Los objetivos aceptados están separados de la configuración de despliegue y reinicio; el editor no ejecuta migraciones en tiempo de ejecución.

`/topology` es un diagrama de despliegue construido a partir de `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` y `OmnitronInfra.listContainers`. Muestra las máquinas, aplicaciones, servicios aprovisionados y puerta de enlace del stack seleccionado. Las aristas representan la propiedad o dependencias declaradas del servicio, no el tráfico de red observado. Una lectura incompleta se etiqueta explícitamente.

El grafo se abre a una escala legible (100% cuando cabe una tarjeta), en lugar de encoger cada despliegue dentro de la ventana. Las tarjetas compactas de Prism muestran un nombre, un estado y lecturas clave; las listas de procesos, los identificadores de imagen y la configuración completa permanecen en el inspector. Los grafos de dependencias usan carriles de consumidor/proveedor con un canal de enrutamiento claro; en pantallas estrechas se convierten en una columna. Los grafos sin evidencia de dependencias usan una cuadrícula compacta. El inspector de Conexiones explica la evidencia de cada enlace.

La barra de herramientas proporciona búsqueda de nodos, vistas de grafo y lista, zoom, bloqueo de ubicación, pantalla completa y actualización. **Ajustar grafo** muestra todos los nodos. Haga clic en el porcentaje para volver a una escala legible. Arrastre el lienzo para desplazarse, pellizque para hacer zoom o mantenga presionado Ctrl/Command mientras desplaza la rueda para hacer zoom. Cuando el lienzo tiene el foco, las teclas de flecha desplazan, `+` y `-` hacen zoom, `0` ajusta el grafo y `1` restaura una vista legible. El minimapa tiene un margen interior alrededor de su ventana de visualización y aparece cuando el lienzo tiene espacio suficiente, incluso cuando hay un inspector abierto.

Arrastre una tarjeta para reposicionarla. Una tarjeta enfocada se mueve con las teclas de flecha. Mantenga presionada la tecla Mayús para moverla más lejos. **Bloquear posiciones de nodos** evita movimientos accidentales. Las ubicaciones persisten entre sondeos y recargas en este navegador para el proyecto y el stack seleccionados. **Organizar nodos** borra esas ubicaciones y restaura el diseño adaptable. Buscar o seleccionar un nodo lo acerca a la vista a una escala legible. Mover una tarjeta cambia únicamente su posición en el mapa.

Los enlaces declarados usan puertos distintos y rodean las tarjetas intermedias. Las dependencias compartidas usan pistas separadas. Las conexiones entre tarjetas de la misma columna usan el espacio libre junto a ellas. Los lienzos anchos colocan los grupos de despliegue uno al lado del otro. Las pantallas estrechas presentan una columna. Seleccione un nodo para resaltar sus enlaces inmediatos o elija **Enfocar enlaces** para aislarlos. Abra **Conexiones** para ver la evidencia registrada. Si una tarjeta bloquea una ruta, su relación sigue disponible en esta lista.

Al seleccionar un nodo se abre un inspector junto al grafo en ventanas anchas y una hoja modal en ventanas estrechas. Las pestañas de Prism ofrecen la vista general, conexiones, configuración, métricas y registros disponibles. El historial de CPU/memoria para aplicaciones locales proviene del servicio de métricas, no de muestras inventadas al abrir el cajón. Las lecturas se actualizan con el sondeo; cambiar de ámbito borra la selección anterior. La capacidad desconocida del host no se representa como un medidor. Los controles del ciclo de vida local siguen los permisos de la Consola; las aplicaciones remotas se siguen gestionando mediante su stack propietario.

### Contenedores {#containers}

`/containers` en el espacio de trabajo de Omnitron muestra el inventario de Docker de este controlador, incluidos los contenedores del plano de control y los no asignados. En un proyecto, **Todos los stacks** muestra los contenedores locales pertenecientes a ese proyecto y enlaza a sus stacks remotos. Una selección de stack local restringe la tabla a sus etiquetas de propiedad registradas. **Total local** cuenta las filas en ese ámbito.

Seleccionar un stack remoto o de clúster muestra la infraestructura de solo lectura agrupada por nodo, con las mismas observaciones que la página de detalle del stack. Cada fila disponible muestra el servicio y el contenedor, con sus puertos informados, ciclo de vida, salud y configuración. Un nodo puede informar un inventario vacío. Un inventario no disponible muestra su cobertura y cualquier motivo informado. Expanda **Servicios configurados** para inspeccionar declaraciones cuyo estado en tiempo de ejecución aún no se ha observado.

La entrada directa carga las ubicaciones de stack faltantes a través del almacén compartido de proyectos. Las ubicaciones desconocidas muestran un estado de carga; las lecturas fallidas explican el error y ofrecen Reintentar. La página nunca trata los metadatos de stack no disponibles como prueba de que no existen stacks remotos. La barra de estado controla la actualización continua y los lectores concurrentes comparten una sola solicitud.

El inventario muestra el estado observado, la imagen, la salud, los puertos publicados y el ámbito. **No informado** no establece el estado de salud. Inspeccione los registros desde una fila. Las acciones de iniciar, detener, eliminar y cargar registros muestran el progreso en el contenedor afectado y evitan acciones duplicadas concurrentes. Después de una solicitud de ciclo de vida, la Consola actualiza el inventario observado antes de habilitar otra acción. Un tiempo de espera agotado o un RPC desconectado significa que la confirmación no está disponible: la operación podría haberse completado ya. La Consola muestra esa incertidumbre y nunca vuelve a ejecutar la mutación automáticamente. Si la actualización también falla, la tabla conserva el último inventario con un error de lectura independiente; inspeccione el estado actual antes de reintentar. Otros errores conservan su motivo informado. Las acciones de ciclo de vida siguen obedeciendo a los roles y la propiedad. Un indicador **Solo lectura** explica las restricciones del clúster o de la plataforma; enfóquelo para inspeccionar el motivo.

### Despliegues {#deployments}

Abra **Despliegues** en el espacio de trabajo del sistema para ver las transferencias y los inicios registrados entre proyectos. Elija un proyecto o stack para restringir la tabla. Un stack registrado con un propietario conocido enlaza al stack de ese proyecto. Abra **Stacks** para inspeccionar su estado actual, **Releases** para seleccionar una compilación o **Auditoría** para ver el historial completo de eventos.

La tabla predeterminada muestra el último inicio registrado por stack, incluidos su origen, actor y release cuando se registraron. No demuestra lo que se está ejecutando ahora. La tabla separada de aplicaciones heredadas conserva registros antiguos, cuyas etiquetas de versión solicitada y estados de éxito no establecían un despliegue de artefacto. Su antigua ruta de mutación está deshabilitada tanto en RPC como en la Consola; use el flujo de trabajo de release/stack para desplegar o volver a una release anterior.

Las observaciones de transferencia siguen al proyecto y stack seleccionados, incluidas las configuraciones importadas. Cada fila muestra el nodo, la aplicación, la última fase y el mensaje de diagnóstico. **Detalles de transferencia** expone el ID de operación, la hora de observación y cualquier ID de release. Una observación obsoleta o interrumpida muestra que se desconoce su finalización. Los controladores anteriores pueden devolver observaciones sin atribución, que tienen una lista desplegable separada. La página solicita únicamente las vistas permitidas para el usuario actual. La CLI expone las mismas observaciones mediante `omnitron stack progress`.

### Alertas {#alerts}

Abre **Alertas** en la navegación global para ver las alertas de todos los espacios de trabajo.
Cuando la barra de estado muestre un recuento de activaciones, selecciónalo para ir directamente a **Alertas
activas** en `/alerts#firing`. Esto también funciona desde un espacio de trabajo de proyecto. El
enlace de la barra de estado requiere permiso para leer el resumen de alertas, las alertas activas
y las reglas.

Las notificaciones de escritorio y sonoras utilizan el permiso de lectura de alertas activas. La primera
lectura exitosa registra lo que ya se está activando. Las alertas posteriores con la gravedad
seleccionada en **Configuración** o superior pueden notificarte desde cualquier página, incluida una
pestaña en segundo plano. Revocar el acceso o cerrar sesión descarta las lecturas pendientes. Una sesión
recién autorizada comienza con su propia lista de alertas activas.

La lista activa muestra hasta las 100 alertas activas más recientes, con su
gravedad, mensaje y hora de activación. Una alerta reconocida permanece en la lista
hasta que se resuelve. Si las alertas desaparecen antes de abrir el enlace, la sección
indica que no hay alertas activas. Reconocer una alerta y editar su
regla requieren cada una el permiso correspondiente.

### Pipelines {#pipelines}

Abre **Pipelines** para editar definiciones y **Ejecuciones** para inspeccionar los pasos de una ejecución registrada. Desde la versión 0.4.13, el espacio de trabajo seleccionado filtra las definiciones por sus destinos actuales y las ejecuciones por los destinos guardados en la admisión. Una definición con destinos en varios stacks aparece en cada espacio de trabajo coincidente. Un recibo heredado con solo un proyecto aparece bajo **Todos los stacks** para ese proyecto. Desde una ejecución interrumpida, usa **Inspeccionar recibos remotos** para comprobar el destino o **Continuar pasos restantes** para reanudar el trabajo revisado.

### Trazas {#traces}

`/traces` — visor de trazas distribuidas. Lista de trazas con filtros,
gráfico en cascada de traza única y vista de mapa de servicios. Respaldado por
`OmnitronTraces`.

### Nodos {#nodes}

`/nodes` — inventario de nodos de la flota. Por cada nodo:
- Estado, nombre de host y marca de tiempo de última conexión.
- Barra de disponibilidad (90 días de segmentos verdes/amarillos/rojos — respaldada por
  `getUptimeBar`).
- La hora del último chequeo de salud registrado se actualiza con el estado del nodo, independientemente de la agregación histórica más lenta. Una lectura de historial no disponible conserva la última evidencia y muestra una advertencia.
- Prueba de conectividad SSH.
- Acciones por nodo: drenar, eliminar, editar.
- Editar el host, puerto SSH, usuario o método de autenticación de un nodo borra cualquier borrador de credencial SSH introducido y bloquea **Guardar** hasta que se seleccione explícitamente una clave listada o contraseña para el nuevo destino; las claves descubiertas nunca se seleccionan automáticamente. Renombrar un nodo conserva sus credenciales almacenadas. Reemplazar una clave cifrada requiere una nueva frase de paso o marcar explícitamente la opción para eliminar la frase de paso almacenada. Perder el acceso al descubrimiento de claves borra únicamente los campos de clave y frase de paso.
- **Diagnosticar** informa sobre la participación en el clúster y las operaciones de destinatario anunciadas por ese backend. La falta de evidencia de participación de un daemon más antiguo se muestra como desconocida.

En **Nodos → Actualizaciones de backends gestionados**, un administrador elige la compilación y
el orden de los servidores. **Preparar desde el catálogo del controlador** distribuye un entorno de ejecución sellado coincidente
a cada servidor. La preparación devuelve un enlace de inmediato y muestra el progreso de
calificación. Revisa el candidato, el propietario y el destino de reversión de cada servidor antes de elegir
**Aplicar plan revisado**. Los visualizadores pueden volver a abrir el recibo para ver qué se completó y
dónde se detuvo la ejecución. Consulta [traspaso de flota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
para obtener información sobre la preparación de artefactos, comandos CLI y recuperación.

### Copias de seguridad {#backups}

Abre **Infraestructura → Copias de seguridad** (`/backups`, ámbito del sistema) para inspeccionar la cobertura
de copias de seguridad, los registros de archivo y los recibos de operaciones sin ejecutar mutaciones. La
página requiere al menos uno de `OmnitronBackups.getBackupStatus`,
`OmnitronBackups.listBackups` o `OmnitronBackups.listOperations`. Cada pestaña se carga
de forma independiente al abrirse con un botón manual de **Actualizar** y oculta las filas anteriores
si falla una lectura:

- **Cobertura** (`getBackupStatus`): advertencias de pausa de admisión o de operación sin confirmar,
  programaciones configuradas (próxima ejecución, resultado de la última pasada, fallos, recuentos omitidos
  y excluidos), exclusiones programadas y cobertura por stack.
- **Archivos** (`listBackups`): tabla consultable por origen, base de datos, bucket o
  ID de archivo con fecha UTC y tamaño, señalando explícitamente los orígenes heredados no registrados
  y el alcance del cuerpo del objeto.
- **Operaciones** (`listOperations`): recibos de copia de seguridad/restauración pendientes y revisados,
  incluidos los ID de operación y los estados `Reviewed · outcome still unknown`.

Los registros de archivo y los nombres de programación mostrados provienen del índice del controlador; no
verifican la accesibilidad del destino ni demuestran la disponibilidad para la restauración. Usa
[`omnitron backup`](./cli.md#backups) para mutaciones y recuperación operativa.

### Proyectos {#projects}

`/projects` — lista de proyectos registrados. Añadir / escanear / eliminar
proyectos. El selector de la cabecera lista estos proyectos.

### Sistema {#system}

Abre `/system` para inspeccionar el host que ejecuta un daemon. **Host** selecciona el daemon conectado o un nodo de malla registrado cuando tu rol permite lecturas remotas. El nodo seleccionado y la pestaña de detalle están en la URL. Cada lectura identifica el host que informa, la hora de recopilación y la duración. **En vivo** consulta cada cinco segundos mientras la pestaña está visible. Páusalo para comparar cifras o usa **Actualizar instantánea del sistema** para una sola observación.

En Omnitron 0.4.15, **Inspeccionar almacenamiento** abre las lecturas de hardware cuando el host seleccionado informa de un fallo. En la pestaña **Almacenamiento**, el estado del hardware y la capacidad del sistema de archivos permanecen visibles de forma independiente. Puedes ver cuántos miembros del espejo están sincronizados incluso cuando un sistema de archivos tiene espacio libre de sobra. Consulta [Diagnosticar un espejo degradado](diagnostics.md#host-storage-health).

El controlador solicita al nodo seleccionado su propia instantánea a través de la malla autenticada. Ambos extremos deben admitir esta lectura. Si un nodo más antiguo rechaza la credencial de malla, la página indica el nombre del nodo y el permiso que debe comprobarse. Un visualizador puede seleccionar un nodo. La credencial del nodo solo puede responder por su propio host.

La carga de CPU, la memoria comprometida, el montaje más lleno y el rendimiento de red comparten un resumen compacto. **Resumen** incluye el tiempo de actividad del host y del daemon, la memoria del proceso, la compilación informada y la carga por núcleo expandible. **Almacenamiento** enumera todos los montajes informados por utilización con sus bytes disponibles. **Red** enumera las interfaces externas informadas con ambas familias IP y la velocidad de enlace. En los pares actualizados, la tasa agrega las interfaces externas activas una vez que hay muestras disponibles. Los pares más antiguos informan su ámbito de muestreo de red original.

Una instantánea parcial nombra cada recopilador faltante y su motivo. Un par no disponible conserva su última observación con una advertencia. Cambiar de host borra la lectura anterior. Una instantánea de más de 15 segundos de antigüedad se marca como obsoleta. Un reloj remoto adelantado más de 15 segundos se informa por separado. La CLI y los agentes pueden obtener la misma instantánea con `omnitron --json system --node <id>`.

### Constructor de paneles {#dashboard-builder}

Abre `/dashboard-builder`, selecciona un panel y luego elige **Editar diseño**. **Añadir panel** te permite elegir recuentos de aplicaciones y totales de recursos, historial retenido de CPU o memoria, fallos y reinicios, entorno de ejecución del controlador o alertas activas. Define el título, el ancho y el nombre exacto opcional de la aplicación. Un panel de aplicación sigue al proyecto y stack seleccionados. Los paneles del controlador identifican su ámbito explícitamente.

Usa las opciones de un panel para editarlo, moverlo hacia adelante o hacia atrás, o eliminarlo. Estas acciones funcionan desde el teclado. Las tarjetas se reorganizan en una sola columna en pantallas estrechas. La acción **Datos** de un gráfico abre las observaciones exactas detrás de él. Los gráficos históricos usan muestras retenidas con sus marcas de tiempo originales. Las muestras faltantes dejan huecos. Una fuente no disponible o un permiso faltante aparece en el panel afectado. Una solicitud de alerta fallida no puede convertirse en un recuento de cero.

Con **En vivo** pausado, seleccionar otra fuente de datos o ventana de historial lo lee una vez. **Actualizar** solicita otra observación.

**Opciones del panel → Configuración** cambia el nombre, el intervalo de actualización y la ventana de historial. **Nuevo panel** inicia un tablero vacío. **Duplicar** crea un diseño independiente. **Exportar diseño** e **Importar diseño** transfieren JSON versionado entre navegadores. Las importaciones validan el diseño y crean un panel separado. Las ediciones del diseño se guardan en este navegador. Si el almacenamiento rechaza una escritura, exporta el diseño de la sesión antes de cerrar. El documento contiene definiciones de paneles y filtros. Las mediciones y los permisos provienen de la Console receptora.

### Configuración {#settings}

`/settings` — cuenta actual, cambio de contraseña y preferencias del
sistema.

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

El token de acceso se guarda en `sessionStorage` bajo la clave
`omnitron_token` (mediante `SessionTokenStorage` de Prism). El cierre de sesión
lo borra y llama a `OmnitronAuth.signOut({ sessionId })`. Los métodos
`signIn`, `validateToken`, `validateSession`, `refreshSession` y `signOut` declaran acceso de transporte anónimo. Los ID de sesión siguen siendo credenciales portadoras; el cierre de sesión autenticado comprueba además la propiedad.

## RBAC en la interfaz de usuario {#rbac-in-the-ui}

La aplicación web utiliza los tres roles humanos del daemon (`viewer`, `operator`, `admin`) mediante `OmnitronAccess.describe()`. La respuesta se construye a partir de los decoradores RPC activos y las reglas de autorización. No existe una matriz de roles mantenida de forma independiente en el navegador.

| Superficie | Comportamiento |
| --- | --- |
| Navegación y páginas protegidas | Se muestran solo cuando se concede el método de lectura subyacente (`/audit` requiere tanto `OmnitronAudit.available` como `OmnitronAudit.list`; `/pipelines` de proyecto requiere `OmnitronPipelines.listWorkspace`; `/backups` requiere cualquier concesión de lectura de `OmnitronBackups`) |
| Controles de mutación y diálogos | Se ocultan cuando falta la capacidad RPC correspondiente |
| Acceso | Muestra las concesiones de métodos de la cuenta actual; los controles de cuentas de administrador requieren sus propias concesiones |
| Espacio de trabajo SSH | Solo para administradores, con comprobaciones de sesión en vivo y propiedad en cada operación |
| Configuración | Preferencias de cuenta/sesión actual y cambios de contraseña |

`useAccess()` y `Can` consumen capacidades tipadas `service.method`; `AccessBoundary` utiliza la entrada de autenticación solo de guarda de Prism. Una verificación faltante o fallida no concede nada. El daemon aplica de forma independiente cada solicitud. Consulta [Acceso a la Console](./access.md) para conocer los límites y puntos de extensión.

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

La Console utiliza dos transportes para una única API de Netron. Las llamadas tipadas como `OmnitronLogs.queryLogs` y `OmnitronNodes.getKernelRollout` usan el transporte HTTP bajo `/netron/`. Los eventos push usan el transporte WebSocket en `/ws`. El navegador autentica su par de Netron y se suscribe a través de `OmnitronEvents`.

La aplicación web se suscribe a través de un único `DaemonWsClient`
(`src/netron/ws-client.ts`) que alimenta el almacén en tiempo real compartido.
La barra de estado mantiene una suscripción durante toda la sesión autenticada en la Console,
incluida la entrada directa en Acceso, Archivos o Terminal. Las suscripciones de página comparten
la misma conexión; salir de una página no desconecta la barra de estado.

**En vivo** significa que tanto la autenticación como la suscripción a eventos han tenido éxito.
**Sondeo** significa que el envío push no está disponible y un sondeo acotado proporciona las actualizaciones.
Liberar el último consumidor restablece el estado de la conexión de inmediato; una página conectada
previamente no puede dejar un indicador de En vivo obsoleto. El cierre de sesión y las sesiones revocadas
cierran sus suscripciones. Estas reglas se aplican a todos los roles autorizados.

## Modos de compilación y ejecución {#build--run-modes}

### Modo de desarrollo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

El cliente RPC utiliza una `baseUrl` relativa, por lo que el servidor de desarrollo de Vite redirige el tráfico hacia el daemon (consulta `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP del daemon) y `/ws` → el transporte WebSocket de Netron del daemon en `:9802`. El daemon ya debe estar en ejecución (`omnitron up`).

El servidor de desarrollo se ubica deliberadamente en `9810`, fuera del rango `9800`–`9803`. Antes solicitaba el puerto `9802` —el puerto WebSocket del daemon—, por lo que no podía iniciarse mientras el daemon con el que debe comunicarse estaba en ejecución, y su propio proxy `/ws` apuntaba hacia sí mismo. Inicia sesión con la misma cuenta que usas en la compilación de producción: la migración `001_initial_schema` crea inicialmente un único usuario `admin` con contraseña `admin` en el primer arranque del daemon, y la contraseña debe cambiarse en Settings → Security antes de cualquier exposición externa. El arranque de Console recurre a loopback mientras esta credencial inicial siga en uso. Un maestro rechaza el registro público TCP/HTTP/WebSocket hasta que la comprobación de credenciales confirme que la contraseña inicial ya no se acepta; si la comprobación no está disponible, también rechaza la publicación.

### Compilación de producción {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

El paquete compilado se genera en `webapp/dist/`. El daemon **no** lo sirve directamente: `omnitron webapp start` inicia un contenedor `omnitron-nginx` que monta `dist/`, lo sirve en `:9800` y actúa como proxy inverso de `/netron/*` hacia el listener HTTP del daemon (`:9801`) y de `/ws` hacia su transporte WebSocket (`:9802`).

Un contenedor nginx en ejecución puede leer este directorio directamente. Para validar cambios mientras Console está sirviendo tráfico, usa la [compilación aislada](#publishing-console-updates) desde la raíz del repositorio Omni. El directorio de salida debe ser nuevo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Activa el backend y el frontend juntos cuando un cambio añada servicios RPC. `OmnitronAccess` y `OmnitronTerminal` se registran durante el arranque del maestro; copiar los recursos del navegador no los activa. Planifica el reinicio del daemon en torno a las cargas de trabajo supervisadas, verifica los nuevos servicios mediante la CLI y luego cambia los recursos servidos. Mantén disponible el frontend anterior para poder revertir.

Antes del reinicio, registra el estado de cada aplicación y de sus procesos hijos, no solo el recuento agregado en línea. Comprueba que los ejecutables nativos sigan existiendo, que el grafo de dependencias instalado resuelva la instancia de Titan prevista y que las comprobaciones inmutables en tiempo de ejecución pasen. Los procesos de larga duración pueden seguir saludables incluso después de que sus dependencias en disco se hayan vuelto incompatibles con un arranque limpio.

Conserva el backend, el frontend y la configuración anteriores, una instantánea coherente de la base de datos, los lockfiles y los artefactos reales de dependencias. Una revisión de código fuente o un manifiesto de hashes por sí solos no pueden reconstruir un entorno de ejecución vinculado al desarrollo que no haya sido archivado. No reemplaces el antiguo hash de integridad de un experimento para admitir nuevas dependencias; registra una continuación distinta y conserva sus resultados anteriores.

Tras la activación, verifica los permisos efectivos con `omnitron access show`, compara cada proceso que estaba en ejecución con la línea base y comprueba la salud de las aplicaciones además del estado de los procesos. Prueba las vistas de administrador, operador y lector, la revocación de sesiones y una conexión SSH verificada de forma independiente. Comprueba que los cambios de confianza y los eventos del ciclo de vida de la terminal aparezcan en Audit. Elimina las cuentas de prueba temporales y cierra los shells de prueba tras la verificación.

### Abrir la aplicación web {#open-the-webapp}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia el contenedor `omnitron-nginx` que sirve estáticos y gateway (`-f`/`--force` lo recrea) |
| `omnitron webapp stop` | Detiene y elimina el contenedor nginx |
| `omnitron webapp status` | Informa si el contenedor de la consola está en ejecución o saludable |
| `omnitron webapp open` | Abre la aplicación web en ejecución en el navegador del sistema (la inicia primero si está detenida) |

Todos los comandos del ciclo de vida de Console admiten `--json` con un único resultado estructurado y sin texto de progreso. Un paso posterior fallido tras un arranque exitoso se informa como `outcome: "applied"`, en lugar de dar a entender que Console volvió a detenerse. Usa `omnitron --json webapp status` para inspeccionar el estado observado del contenedor; consulta [Salida de CLI y resultados del ciclo de vida](./cli.md#webapp-console-ui).


## Selector de proyectos {#project-switcher}

La cabecera muestra el espacio de trabajo indicado por la URL actual. Usa el menú de espacios de trabajo para volver a visitar un proyecto. Abrir un enlace a otro proyecto te lleva al propietario del recurso, incluso en una pestaña nueva. El botón Atrás del navegador vuelve a la dirección anterior y a su filtro de stack.

## Datos vacíos y no disponibles {#empty--error-states}

Un inventario completado con cero entradas muestra un estado vacío. Un fallo en la lectura inicial muestra su error y una acción para reintentar. Cuando una actualización falla tras un acierto previo, las páginas que conservan la última observación la etiquetan como obsoleta. La denegación de acceso limpia las lecturas protegidas en la vista afectada. Una respuesta tardía de la vista anterior no puede volver a poblarla. Comprueba el espacio de trabajo actual y los permisos antes de reintentar.

## Características de rendimiento {#performance-characteristics}

- **División de código** — cada página usa `React.lazy`.
- **HMR** — Vite + SWC; instantáneo en desarrollo.
- **Sondeo y envío (push)** — las páginas consultan al daemon periódicamente y el almacén compartido en tiempo real `zustand` aplica los eventos enviados; no hay capa de caché TanStack/React Query.
- **WebSocket** para suscriptores de `OmnitronEvents` — un socket `DaemonWsClient` por pestaña.

## Añadir una nueva página {#adding-a-new-page}

1. Coloca la página bajo `src/pages/` y registra su ruta diferida en `src/routes/index.tsx`.
2. Declara el alcance de sistema o proyecto de la página, los permisos RPC requeridos y la compatibilidad con el filtro de stack en `src/routes/navigation.tsx`. La barra lateral, la paleta de comandos y el guardia de rutas leen la misma definición. Usa el constructor compartido de URL de espacio de trabajo para enlaces a recursos.
3. Realiza lecturas a través del servicio tipado de Netron en `src/netron/client.ts`. Reutiliza el inventario compartido para datos de proyecto y `usePolledResource` para lecturas actualizadas de forma independiente.
4. Prueba la entrada directa, los cambios de espacio de trabajo y el rol con menos privilegios que pueda usar la página.

## Antipatrones {#anti-patterns}

- **Guardar secretos en `localStorage`.** Usa solo el token de autenticación; para secretos reales, el lugar adecuado es `OmnitronSecrets` del daemon.
- **Hacer polling en lugar de suscribirse.** Cuando `OmnitronEvents` ya emite el cambio, úsalo: ahorra al daemon muchos viajes de ida y vuelta RPC.
- **Omitir `AuthGuard`.** Toda ruta protegida debe ubicarse bajo el envoltorio `<AuthGuard>`; las comprobaciones de autenticación improvisadas por página tienden a divergir.
- **Llamar al daemon directamente con `fetch`.** Usa los proxies de servicio tipados de `src/netron/client.ts`: llevan el token bearer y te ofrecen tipos de extremo a extremo a partir de los DTO del daemon.

## Administración de SSH y roles {#ssh-and-role-administration}

[El espacio de trabajo SSH](./terminal.md) ofrece pestañas de terminal independientes, vista dividida, búsqueda, revisión de pegado y un ciclo de vida compartido de CLI y backend mediante Xec. Se carga de forma diferida y permanece montado entre navegaciones tras su primer uso.

[Acceso](./access.md) muestra la política del daemon en ejecución a cada rol humano. Los administradores pueden crear cuentas, cambiar roles y revocar sesiones. Los cambios de cuenta y sus filas de auditoría se confirman juntos; las consultas del directorio de cuentas nunca devuelven hashes de contraseña ni secretos de segundo factor.

## Navegación compacta y desplazamiento {#compact-navigation-and-scrolling}

Las páginas de Console usan una única ruta de migas de pan para la ubicación y la navegación. Un encabezado oculto de nivel uno y el título de la pestaña del navegador conservan el nombre de la página por accesibilidad. Los elementos superiores de la ruta usan enrutamiento del lado del cliente, de modo que navegar entre secciones conserva los espacios de trabajo montados y sus sesiones SSH. Las acciones de la página permanecen junto a la ruta; los encabezados de contenido siguen identificando tarjetas y subsecciones.

El elemento activo de la barra lateral identifica la sección propietaria del recurso abierto. Las migas de pan superiores enlazan a inventarios que el operador puede leer. El botón Atrás del navegador restaura la página de origen con su espacio de trabajo y filtro originales.

El shell de la aplicación ocupa el área visible disponible. Su encabezado, navegación y barra de estado permanecen dentro de la ventana, mientras que las páginas ordinarias se desplazan en la región principal. Los paneles SSH y el lienzo de topología gestionan su propio desplazamiento interno. La barra de estado oculta progresivamente los detalles secundarios en pantallas estrechas mientras mantiene la conexión y el estado de salud de la aplicación. Los tokens de tema de Prism proporcionan los colores de fondo, texto, cursor y selección de la terminal.


### Retroalimentación de operaciones {#feedback-for-operations}

El trabajo desencadenado por el usuario responde de inmediato en su punto de acción. El componente compartido
`OperationStatus` de Console muestra el nombre de la operación, el contexto relevante y el tiempo de espera
transcurrido; los botones de carga de MUI evitan envíos repetidos. Tras diez segundos, el
estado indica explícitamente que sigue esperando confirmación. Estos son indicadores de espera,
no estimaciones de progreso. Los lectores de pantalla reciben el estado de la operación
sin una actualización hablada cada segundo; se respetan las preferencias de movimiento reducido.

La conexión y el cierre SSH, la apertura y el guardado de archivos, los controles de transferencia, los cambios de cuenta y
rol, las importaciones de stacks, las lecturas, planes y cambios de topología, el guardado de definiciones de
automatización, la limpieza de versiones y la actualización manual de nodos utilizan esta retroalimentación. Los errores permanecen
en el diálogo o espacio de trabajo donde se solicitó la operación. Las mutaciones no se
reintentan automáticamente. Un tiempo de espera agotado en la solicitud no debe describirse como prueba de que la
operación remota falló o fue cancelada.

Durante una actualización en segundo plano, la vista autorizada actual puede conservar la última
lectura exitosa. Una actualización explícita muestra su propio estado de espera. Las transferencias
mantienen el progreso de bytes y archivos desde el demonio; una carga en espera de publicación
no implica finalización simplemente porque se hayan transmitido todos los bytes.

El contrato de diseño para cada nueva acción es el mismo: confirmación inmediata,
un estado de espera veraz, un resultado confirmado o un fallo accionable, y detalles
bajo demanda. Mantenga la retroalimentación principal junto al control iniciador; evite banners
y diálogos duplicados. Una finalización desconocida es un estado distinto, nunca un éxito ni un
porcentaje inventado. El foco del teclado y los anuncios de estado accesibles forman
parte de la acción, no son un modo de interacción adicional.

La CLI y los agentes deben recibir las mismas categorías de resultado e IDs de diagnóstico que
Console. En HTTP RPC, los errores numéricos estables distinguen entre acceso denegado (403),
identidad perdida (401), conflictos (409) y autoridad no disponible (503). Ni un indicador de carga
ni una cadena de error en inglés constituyen un contrato de automatización.

### Lectura de un evento de registro expandido {#reading-an-expanded-log-event}

Un evento expandido continúa la fila seleccionada en una sola superficie, con un acento estrecho de nivel
y un contexto alineado separado por divisores finos. Los mensajes multilínea conservan
los saltos de línea y los tokens largos se ajustan dentro del área visible. En ventanas estrechas, el
mensaje pasa debajo de su hora, aplicación y nivel, y los campos de metadatos se apilan.

**Enter** o **Espacio** sobre la fila la expande. **Escape** contrae el evento y
devuelve el foco al control de despliegue. Los campos de aplicación, las horas de evento y captura,
el flujo de origen, la traza y las etiquetas permanecen legibles sin abrir una tarjeta JSON.
**Raw event** expone el registro original completo, incluida la secuencia de captura
y los metadatos de recepción. **Copy JSON** copia ese registro e informa cualquier fallo del portapapeles
con una alternativa de texto seleccionable.

### Tablas, filtros y superposiciones {#tables-filters-and-overlays}

Los componentes compartidos `Table` y `AdminDataTable` de Prism contienen el desplazamiento horizontal dentro de
`TableViewport`. Enfoque una región de tabla con nombre para desplazarse con el teclado; las filas con
`onRowClick` también aceptan Enter y Espacio sin interceptar enlaces ni botones anidados.
La paginación permanece fuera de las filas desplazables y se reorganiza cuando su
contenedor es estrecho. `maxHeight` limita las filas, no la paginación. Console otorga a las
tablas operativas anchas un ancho mínimo legible en lugar de comprimir sus
columnas dentro de la ventana.

Auditoría es un historial exclusivo para administradores de las acciones del plano de control entre proyectos;
el selector de espacio de trabajo no lo acota. Los filtros de recurso, acción y actor
son explícitos. Cada fila muestra una marca de tiempo compacta, acción, resultado y actor.
Expándala con un clic, Enter o Espacio para leer la hora exacta, el recurso, el origen y los
detalles estructurados mediante el mismo renderizador de campos que los registros de aplicación. Escape
contrae los detalles. Los identificadores largos se ajustan dentro de la fila.

Las insignias de actor mantienen la distinción entre **Local client** (`omnitron-local`,
CLI o MCP admitidos a través del socket Unix privado), **System** (la propia acción del
demonio), **Service** (otra entidad principal del plano de control) y **User** (una cuenta de
Console). La identidad completa almacenada sigue disponible en los detalles; una insignia no
inventa un nombre de usuario ni fusiona entidades principales distintas.

**Load older** congela la página visible y sigue el ID de la última entrada. El
servidor ordena los empates de marcas de tiempo por ID y compara las marcas de tiempo dentro de PostgreSQL,
de modo que la menor precisión de marcas de tiempo de JavaScript no puede omitir registros. **Resume** o
**Refresh** regresa a la página más reciente. Un cursor eliminado requiere actualizar;
un historial no disponible no se representa como un rastro vacío y saludable. Los detalles estructurados
están acotados y las credenciales se redactan tanto al escribir como al leer,
incluidos los arreglos anidados de registros anteriores. Los marcadores históricos `[object]`
no pueden recuperar información que nunca se almacenó.

Acceso utiliza un menú compacto de acciones de cuenta, una referencia de roles contraíble y una
búsqueda de permisos limpiable con un estado explícito sin coincidencias. Los permisos siguen
procediendo del demonio; la reorganización visual no cambia la política.

Los formularios y menús heredan las anulaciones de MUI de Prism. Los diálogos ocupan las áreas visibles pequeñas usando
`100dvh`; su contenido se desplaza mientras los botones de acción permanecen accesibles. Las etiquetas largas de menú
se ajustan en varias líneas, los pares de formularios se apilan en ventanas pequeñas y las acciones secundarias de cuenta
devuelven el foco del teclado a su activador al cerrarse. Abra un diálogo de confirmación
para revisar una operación; simplemente abrir un menú o formulario no la ejecuta.

La selección de espacio de trabajo utiliza el mismo menú de MUI y el mismo espaciado de Prism que las acciones de fila,
los controles Select y los menús contextuales. Los grupos de menú tienen un espaciado simétrico en los divisores
y el menú se desplaza dentro del área visible como una única región de teclado. Las teclas de flecha
mueven entre elementos; Inicio/Fin alcanzan sus extremos. **Add project** abre el formulario de registro
existente y se ofrece solo con `OmnitronProject.addProject`; abrir
el formulario no registra nada.

Ejecute todas las pruebas de Console con `pnpm --dir apps/omnitron/webapp test`. Este comando
incluye tanto `test/webapp` como las pruebas ubicadas junto al código en `webapp/src` usando los mismos alias
que la suite del paquete, incluidos los puntos de conexión reales de nodos de topología.

Console pasa el tema compartido `omnitronTheme` de Prism a `PrismProvider`. El tema proporciona las superficies claras y oscuras, la geometría de los componentes y los estados de interacción.

## Espacio de trabajo de automatización {#automation-workspace}

Los administradores usan **Pipelines** para editar dependencias de tareas, seleccionar destinos de ejecución y revisar una definición exacta antes de iniciar una ejecución. Abra una ejecución registrada para inspeccionar sus pasos y su salida. [Ejecución y recuperación de pipelines](./automation.md)

**Flows** conecta orígenes, decisiones y salidas. Un administrador puede probar un evento de muestra e inspeccionar un efecto propuesto antes de activar el grafo en el espacio de trabajo seleccionado. [Crear un flujo de eventos](./flows.md)

**Agent Studio** conecta a un operador con un equipo mediante conectores de suscripción locales. En el espacio de trabajo del sistema, una entrevista puede recomendar una plantilla inicial de proyecto. En un espacio de trabajo de proyecto, la conversación pertenece a ese proyecto y puede limitarse a un único stack. El operador revisa la propuesta. La creación de archivos y el despliegue utilizan los permisos y el proceso de revisión de sus respectivos servicios. [Probar Agent Studio](./studio.md#try-agent-studio)

## Configuración de vigilancia {#watch-configuration}

Volver a habilitar la vigilancia utiliza la última configuración de arranque o recarga aceptada por el demonio, incluida una configuración seleccionada de un proyecto registrado. No vuelve a descubrir una configuración no relacionada desde el directorio de trabajo del llamador. Los vigilantes de compilación para aplicaciones registradas aparecen en el mismo estado de vigilancia que los vigilantes de archivos clásicos.

Las lecturas de definiciones, las compilaciones iniciales y las recompilaciones de vigilancia resuelven las etiquetas de origen del compilador
y los diagnósticos en relación con la entrada de origen. No dependen del
directorio de trabajo del proceso controlador. El código fuente de los paquetes del espacio de trabajo se compila
bajo la misma política de resolución; los paquetes instalados conservan su identidad de
dependencia en tiempo de ejecución.


## Espacio de trabajo de archivos {#file-workspace}

[Archivos](./files.md) proporciona dos ubicaciones de nodo independientes con pestañas, edición de texto con verificación de versiones y copias duraderas entre nodos. Las pestañas de Prism y los visores de tabla comparten el shell de Console; CodeMirror se carga solo cuando se abre un documento. Las ventanas estrechas conservan ambos paneles detrás de un selector A/B. La exportación predeterminada es `/`, limitada por la autorización del administrador y la cuenta del sistema operativo del demonio; la configuración del nodo puede restringir raíces, hacerlas de solo lectura o deshabilitar el acceso. Al seleccionar un directorio se exponen modos explícitos de archivo comprimido y empaquetado con restauración, con formatos sondeados en los nodos elegidos. El progreso de la transferencia distingue instantáneas, codificación, bytes de red, restauración y publicación incompleta; los fallos de limpieza conservan una acción dedicada de reintento.


## Contratos de API compartidos {#shared-api-contracts}

Console y la CLI comparten los contratos de transmisión exportados por `@omnitron-dev/omnitron/dto/services`. La cobertura de copias de seguridad, las consultas de auditoría, el estado de salud de los nodos, el progreso de despliegue y el progreso de compilación de versiones se declaran en la capa DTO común; las implementaciones del demonio consumen las mismas definiciones. Las exportaciones de tipos de servicio existentes permanecen disponibles por compatibilidad. La comprobación de tipos de Console no carga implementaciones del demonio, la base de datos ni los servicios, y una prueba de regresión del grafo del compilador hace cumplir ese límite.

## Publicación de actualizaciones de Console {#publishing-console-updates}

Desde una copia de trabajo del código fuente, `pnpm --filter @omnitron/console build` verifica tipos y
compila en un directorio temporal antes de publicar. `omnitron webapp build`
usa la misma ruta. Nunca permite que Vite vacíe el directorio que está sirviendo nginx.

Los recursos con hash se admiten antes de reemplazar el nuevo HTML de forma atómica, mientras el
directorio montado permanece en su lugar. Las URL existentes no pueden cambiar sus bytes.
El publicador retiene al menos tres generaciones y un período de gracia de siete días;
la limpieza solo elimina los archivos registrados en su libro de publicaciones cuyos bytes no hayan
cambiado. Nunca depura archivos no relacionados. El libro de registro y un bloqueo exclusivo de
escritura se ubican junto a `dist`, fuera de la raíz web. Un publicador interrumpido deja un bloqueo
con su PID para inspección; verifique que el proceso se haya detenido antes de eliminarlo.

El congelador de tiempo de ejecución rechaza un paquete que contenga un directorio `webapp` sin
`webapp/dist/index.html`. Incluya el Console precompilado completo antes de congelar;
un paquete intencionalmente sin interfaz gráfica omite `webapp` por completo. Nunca altere un entorno
de ejecución sellado para agregar recursos faltantes: prepare un artefacto completo, verifíquelo, luego
actívelo mediante el flujo de trabajo de [traspaso del backend](./backend-handoff.md) y
reconcilie el contenedor de Console con `omnitron webapp start`.

Solo se almacenan en caché las respuestas exitosas de recursos: las URL con hash de contenido son inmutables;
los recursos sin hash requieren revalidación después de una hora. Las respuestas fallidas, incluidos
los fragmentos faltantes (404), usan `Cache-Control: no-store`. Esto evita que un archivo
faltante temporalmente mantenga al navegador en una ruta fallida después de la recuperación. Los navegadores
que almacenaron en caché dichos fallos de versiones anteriores pueden requerir una recarga forzada.

Una pestaña abierta conserva su compilación cargada. Console compara su ID de compilación con la
versión en `/console-version.json` usando el
[monitor de actualizaciones de Prism](../frontend/prism/components.md#update-notices).
Dos avisos ofrecen **Recargar** por diferentes motivos.

- **Actualización de Console disponible.** El servidor informó un ID de compilación diferente.
- **No se pudo cargar esta página.** No se pudo cargar un recurso. Verifique la
  conexión antes de suponer que hay una nueva compilación disponible.

Una ruta fallida deja montados los editores y terminales abiertos. Guarde su borrador
y revise cualquier operación pendiente antes de elegir **Recargar**. La protección contra cambios
sin guardar del editor de archivos también se aplica a una recarga explícita. Console
no actualiza la página automáticamente ni repite un comando.

Desde la raíz del código fuente de Omni, use `pnpm exec xec build-console --out-dir`
con un nuevo destino para verificar, empaquetar y sellar un candidato. Para publicar
desde una copia de trabajo revisada, ejecute el siguiente comando. Compila de nuevo
y actualiza `webapp/dist` de esa copia de trabajo.

```bash
pnpm exec xec build-console
```

Conserve la copia de trabajo revisada anterior, el bloqueo y los recursos para recuperación. Una actualización solo de Console no reinicia el
daemon, las aplicaciones ni los workers de experimentos. Actualizar el código del backend sigue siendo una
[operación de mantenimiento del daemon](./daemon.md#updating-a-source-runtime) independiente.

Console configura el motor de gráficos usado por Prism con los renderizadores de líneas/áreas y barras,
leyendas, interacción por teclado, barra de herramientas, exportaciones y anotaciones.
Otros consumidores de Prism conservan su motor predeterminado. Agregue importaciones de gráficos adicionales en
`src/charts.ts` de Console cuando introduzca otro tipo de gráfico. Los fragmentos de MUI/Emotion
conservan el orden de inicialización del código fuente; pruebe la aplicación compilada en un navegador después
de cambiar las reglas de fragmentación, no solo verificando un código de salida exitoso del empaquetador.

El conjunto de pruebas de regresión del publicador incluye reemplazo de HTML interrumpido, recursos existentes
de pestañas abiertas, conflictos de URL inmutables y retención acotada. Ejecútelo con
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica en los diagnósticos de nodo {#historical-coverage-in-node-diagnostics}

La lectura de replicación separa una cola actual saludable de la cobertura anterior a que
existieran recibos durables. Expanda **Historial previo a los recibos · cobertura y brechas**
para ver cada rango de origen auditado, filas verificadas/esperadas, registros existentes y restaurados,
hora de verificación, precisión retenida e historial anterior no disponible.
Esto usa la misma evidencia que `omnitron node check`; consulte el
[procedimiento de recuperación](./cluster.md#history-before-delivery-receipts).

Cuando una recuperación revisada cierra una brecha conocida, la sección desplegable muestra su explicación,
hora de verificación y fuente de prueba independiente. La auditoría original sigue disponible;
ninguna advertencia sin resolver se borra por una lectura exitosa de la cola actual.


### Cola de registros en vivo e historial completo {#live-log-tail-and-complete-history}

La tarjeta de aplicación comienza con hasta 200 entradas de registro. Con un cursor, la
cola en vivo consulta en intervalos de dos segundos con una ventana acotada de hasta 50
eventos coincidentes por consulta y retiene hasta 2,000 filas en el navegador. Una ventana
llena se marca explícitamente: una ráfaga puede superar lo que muestra la cola. Use un
rango de tiempo histórico y paginación para obtener el registro completo retenido en la base de datos,
incluidos eventos que llegan tarde con marcas de tiempo de origen anteriores. Los indicadores de captura/diario
y confirmación de base de datos describen el almacenamiento durable independientemente de
esta vista acotada. Un indicador de ingesta saludable no implica que todas las
filas almacenadas estén actualmente en pantalla.


### Lanzamientos y despliegues actuales {#releases-and-current-deployments}

La vista **Estado del despliegue** en Lanzamientos y detalles de pila combina el inventario
de proyectos existente con el historial de despliegues. Muestra el conteo real de aplicaciones
en ejecución/configuradas de cada pila y la accesibilidad de los nodos. El último despliegue
registrado tiene fecha y se vincula por separado. El conteo de artefactos almacenados del controlador
usa el filtro de proyecto seleccionado. Compilar un artefacto no inicia una pila.

**Historial: prueba** es una etiqueta histórica neutral. **Git: sin rama remota** describe
una observación del control de versiones en tiempo de compilación, no un despliegue local. Los procesos que
no atestiguan su lanzamiento actual muestran **Lanzamiento actual no reportado**. Las lecturas
fallidas y los nodos inalcanzables permanecen como desconocidos. Las actualizaciones del inventario reutilizan el almacén compartido
del espacio de trabajo; cambiar de proyecto descarta respuestas tardías del espacio de trabajo anterior.

Los recibos de inicio verificados aparecen separados del historial de despliegues, con cobertura por nodo
y motivos concretos para evidencia faltante o en conflicto. **Inspeccionar
archivos instalados** inicia una comparación explícita de solo lectura con archivos retenidos.
La acción muestra el progreso y mantiene su resultado con marca de tiempo separado de la identidad
de inicio: archivos instalados modificados, lanzamientos base ambiguos y backends de nodo no
compatibles no se convierten en un lanzamiento en ejecución verificado. Los puntos de entrada coincidentes se
etiquetan como verificaciones parciales, no como integridad completa de la instalación.

`omnitron release status <project>` usa el mismo modelo de lectura; agregue
`--inspect-installed` para la misma comparación en disco bajo demanda. Consulte
[Lanzamientos y verificación](./releases.md#understand-what-is-built-and-what-is-running)
para conocer los límites de evidencia, JSON y códigos de salida.

## Véase también {#see-also}

- [CLI](./cli.md) — la misma superficie de operador desde la terminal
- [Referencia de servicios](./services-reference.md) — cada RPC que
  consume la aplicación web
- [Arquitectura](./architecture.md) — dónde se ubica la aplicación web
- [Prism](../frontend/prism/index.md) — proporciona el
  cliente RPC `@omnitron-dev/prism/netron` que usa la aplicación web, además de
  componentes de interfaz de usuario seleccionados (la mayor parte de la interfaz es MUI)
- [netron-browser](../frontend/netron/browser.md) — el transporte RPC
  subyacente para navegador sobre el que se construye el cliente netron de Prism
