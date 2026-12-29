---
sidebar_position: 11
id: "es/omnitron/console"
slug: "/es/docs/omnitron/console"
title: "Consola web"
description: "Encuentra la aplicación adecuada, interpreta en conjunto la disponibilidad y las métricas, y compara una vista de Console con una comprobación de solo lectura en la CLI."
locale: "es"
canonicalId: "omnitron/console"
canonicalSha256: "30df480cb253939a"
---

# Consola web {#web-console}

Console te ayuda a responder dos preguntas distintas. **¿El proceso está en línea?**
Comprueba su instancia y generación. **¿Puede atender tráfico?** Inspecciona las
comprobaciones de disponibilidad de la aplicación y su observación más reciente.

En una instalación que operes, ejecuta primero `omnitron webapp status`. Cuando
Console esté en ejecución, abre la URL indicada en ese informe e inicia sesión. El atajo
`omnitron webapp open` también puede iniciar una instancia temporal de Console si está detenida.
Usa el comando de estado para realizar una comprobación de solo lectura.

Esta guía sigue la [versión 0.4.43 de Console](https://github.com/omnitron-dev/omni/tree/v0.4.43/apps/omnitron/webapp).
Utiliza los mismos servicios RPC de Netron que la CLI. El espacio de trabajo seleccionado
y tus permisos determinan qué datos y acciones están disponibles.

## Leer una advertencia {#read-a-warning}

Las capturas de pantalla utilizan datos de ejemplo de una compilación preliminar de Console.
Compara el stack, la disponibilidad y las métricas. Selecciona una imagen para abrirla a tamaño completo.

<ConsoleGuide hydrate="visible" locale="es" />

1. En **Sample → staging → Overview**, compara **Process** y **Health**
   para `search`. Las siete aplicaciones están en línea. Una informa una advertencia.
2. Abre **search → Overview**. Cuatro de cinco comprobaciones pasan. La cola de indexación
   informa 42 documentos en espera, con el más antiguo en cola desde hace 35 segundos.
3. Abre **Metrics**. Tres solicitudes han devuelto 5xx desde que se inició el proceso.
   El recuadro de latencia cubre 60 segundos y los gráficos muestran cinco
   minutos. No puedes fechar los errores solo a partir de ese total.
4. Usa **View logs** en la vista general de la aplicación para inspeccionar el intervalo
   en torno a la advertencia. Comprueba si la cola se está
   vaciando antes de considerar un reinicio. El recuento por sí solo no puede indicarte
   si la indexación se ha detenido.

Para obtener una segunda vista del mismo stack, usa el
[generador de comandos de solo lectura](./cli.md#inspect-one-stack) con el proyecto
`sample` y el stack `staging`. Si alguno de los nombres difiere de tu objetivo
actual, cambia primero de espacio de trabajo.

### ¿Qué lanzamiento estoy consultando? {#which-launch}

En la tarjeta de la aplicación local, lee **Runtime → Generation** junto con el
identificador del controlador y el ID del proceso. Una aplicación puede conservar su nombre tras un
reinicio. Revisa estos tres paneles antes de sacar una conclusión.

| Panel | Qué cubre la lectura | Qué hacer a continuación |
| --- | --- | --- |
| **Overview** | El estado del proceso y la disponibilidad son independientes. Un informe de una generación distinta no puede verificar este lanzamiento. | Lee primero las advertencias y los fallos. Si el informe expiró o la actualización falló, comprueba la marca de tiempo antes de confiar en resultados anteriores. |
| **Logs** | La salida continua sigue el identificador de la aplicación local. Puede abarcar varios lanzamientos. | Compara las horas con el lanzamiento. Usa **Pause** para leer una ventana estable y **Refresh logs** para obtener datos una sola vez. |
| **Metrics** | El agregado corresponde al identificador local. El historial de CPU y memoria requiere un permiso independiente. | Elige **History** y luego **Data** para ver los valores más recientes, medios y pico. Un guion significa que no hay muestra actual. Un cero significa un cero medido. |

**View logs** mueve el foco a la pestaña Logs. Guarda como marcador la URL de la aplicación
con `?tab=logs` o `?tab=metrics`. El texto de búsqueda no se incluye en la URL.
Cambiar de panel detiene las lecturas en segundo plano del panel anterior.

## Ámbito de espacio de trabajo y stack {#workspace-and-stack-scope}

**Omnitron** muestra el controlador y sus procesos locales. **Projects** abre el registro. Elige un proyecto para trabajar con sus stacks, aplicaciones y despliegues. Páginas como **Logs** y **Topology** están disponibles en ambos espacios de trabajo y muestran el inventario correspondiente.

Por ejemplo, supongamos que los proyectos `reports` y `billing` ejecutan ambos una aplicación llamada `api` en un stack `dev`. Desde **Overview** del sistema, abre la fila `reports/dev/api`. El destino es `/projects/reports/apps/dev/api`. La cabecera identifica el proyecto y **Applications** aparece activo en la barra lateral. Con acceso al inventario, la ruta de navegación superior abre la lista de aplicaciones. Un enlace compartido, una pestaña nueva y una recarga identifican todos la misma aplicación. El botón Atrás del navegador vuelve al espacio de trabajo del que venías.

Elige **All stacks** para ver el inventario completo de un proyecto. Elige un stack para acotar las listas, por ejemplo `/projects/reports/apps?stack=dev`. Los detalles del stack tienen su propia dirección, como `/projects/reports/stacks/dev`. Una versión pertenece a su proyecto de compilación y puede tener observaciones de varios stacks. Seleccionar un stack acota esas observaciones y establece el objetivo de despliegue inicial.

La insignia del espacio de trabajo cuenta los stacks del proyecto. El pie de página resume el ámbito actual. En pantallas estrechas, la cabecera muestra únicamente el nombre del stack. Abre el selector para leer un nombre largo completo.

## Ubicación coherente de las acciones {#consistent-action-placement}

Los controles horizontales de tarjetas y filas sitúan la eliminación en el borde inicial, con espacio
adicional antes de los comandos ordinarios. Los pies de las tarjetas mantienen esos comandos ordinarios
juntos en el borde final, y los grupos se ajustan en varias líneas en pantallas estrechas. Los controles de solo icono
identifican su acción y recurso para las tecnologías de asistencia.

Los menús de desbordamiento usan el componente compartido `RowActions`: primero los comandos ordinarios
y al final los comandos destructivos tras un separador. La navegación con teclado sigue ese
orden y Escape vuelve a su activador. Los diálogos de confirmación mantienen Cancel
antes de la confirmación destructiva explícita. Reordenar controles nunca elimina
comprobaciones de roles, restricciones de propiedad, estados deshabilitados ni pasos de confirmación.

## Un único modelo de teclado {#one-keyboard-model}

Console utiliza tres niveles de foco: **Console → región del espacio de trabajo → control**.
El anillo de foco visible marca el control activo; la selección de archivos es independiente
del cursor. La paleta de comandos utiliza la misma navegación autorizada que la barra lateral.
Los comandos de teclado invocan las acciones existentes y conservan las comprobaciones de permisos,
los diálogos de confirmación y los estados deshabilitados.

| Ámbito | Teclas | Acción |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Buscar una página o comando disponible |
| Console | Ctrl/Cmd+/ | Abrir la guía de teclado |
| Regiones | F6 / Shift+F6 | Avanzar / retroceder entre navegación, herramientas, tablas y espacios de trabajo |
| Vista actual | `/`, R | Enfocar la búsqueda disponible; actualizar la vista actual |
| Controles | Tab / Shift+Tab | Moverse entre controles; las flechas manejan pestañas y menús |
| Tablas | Up/Down, Home/End, Page Up/Down | Recorrer filas; Enter abre, Space selecciona, Escape vuelve al área visible |
| Lista de archivos | Tab / Shift+Tab | Entrar en un panel por su lista de archivos; alternar A/B, incluso en pantallas estrechas |
| Archivos | Escape | Alternar entre la lista de archivos y sus controles |
| Lista de archivos | Shift+Up/Down, Space, Ctrl/Cmd+A | Ampliar la selección, alternar un archivo, seleccionar las entradas cargadas |
| Archivos | Enter, Left/Right, Alt+Left/Right | Abrir, directorio padre/seleccionado, historial de directorios |
| Archivos | Ctrl/Cmd+L | Editar la ruta actual |
| Archivos | F2, F4, F5, Delete | Renombrar, abrir/editar, copiar al otro panel, mover a la papelera |
| Logs | Home | Ir a los registros mostrados más recientes |
| Topology | 0, 1 | Ajustar el grafo, restablecer una escala legible |

Al entrar en un panel de archivos mediante Tab desde la barra lateral, F6 o foco programático se cae en
su lista de archivos, igual que al seleccionar una fila con el puntero. Luego Tab alterna entre A y B.
Escape entra en las herramientas del panel, donde está disponible la navegación ordinaria con Tab; Escape
vuelve a la lista. Al hacer clic en un campo de entrada o en un selector se mantiene de forma deliberada su
comportamiento nativo. F6 se mueve entre regiones del espacio de trabajo, excluyendo las rutas de navegación anidadas.
También sale de la entrada SSH; en un diálogo de editor recorre las pestañas, herramientas
y documento de ese diálogo, nunca los controles en segundo plano. Sus otros atajos y entrada de texto permanecen en esa superficie;
Console no intercepta comandos escritos, texto en composición ni eventos de teclado ya manejados.
Los diálogos suspenden los comandos en segundo plano. Un espacio de trabajo de Files o SSH retenido y oculto
no puede ejecutar atajos para otra página.

La paleta de comandos usa `CommandPalette` de Prism; el comportamiento compartido de tablas y búsqueda
proviene de `TableViewport` y `SearchInput` de Prism. Las secciones nuevas de Console deben usar
estas primitivas y `data-keyboard-region` para las regiones relevantes. Los botones existentes de
búsqueda/actualización pueden exponer `data-console-command`; los espacios de trabajo especializados
registran acciones de contexto con `useConsoleActions`, habilitadas solo mientras son visibles.
Evita instalar otro listener global de keydown. Mantén el callback de cada comando
compartido con su control de puntero y vuelve a comprobar los permisos en el límite RPC.

## Evidencia de dependencias en la topología {#dependency-evidence-in-topology}

Topology combina el estado medido de procesos y contenedores con las relaciones configuradas.
`OmnitronProject.getTopology` utiliza las mismas definiciones de aplicación, el mismo resolvedor
de infraestructura, la misma precedencia de entorno y las mismas referencias de bóveda del stack que el generador de lanzamientos.
Los diagnósticos de solo lectura usan metadatos de arranque capturados y archivos de configuración;
nunca importan los códigos de arranque de las aplicaciones ni compilan su código fuente. Los metadatos
se conservan entre traspasos de backend. Cuando no hay ninguna declaración capturada disponible,
las dependencias de archivos y entorno se siguen mostrando y la cobertura se marca como incompleta.
Extrae bases de datos, Redis, S3 y endpoints de servicios declarados, además de `dependsOn`.
No se requiere una configuración de grafo independiente. Los servicios compartidos reciben enlaces desde
cada consumidor; los endpoints externos son nodos separados con estado **configured / unknown**
hasta que exista evidencia independiente en tiempo de ejecución.
Un endpoint local de bucle invertido (loopback) puede coincidir con un contenedor compartido en otro proyecto del
mismo daemon cuando su servicio y puerto publicado identifican exactamente un proveedor.
Las direcciones loopback remotas permanecen en su nodo físico; las coincidencias ambiguas siguen siendo
endpoints configurados. La vista del sistema limita las advertencias de cobertura específicas de la aplicación a
las aplicaciones que muestra, mientras que las vistas de proyecto conservan la cobertura de su stack.

Selecciona un nodo y abre **Connections** para inspeccionar proveedores, consumidores y las
claves de configuración que establecen cada relación. Las flechas apuntan del consumidor al
proveedor; los enlaces de propiedad indican **Provisioned for**. Los enlaces de dependencia discontinuos describen
configuración, no tráfico medido. La información de usuario, las rutas URL, los parámetros de consulta, los hashes
y las credenciales nunca entran en esta respuesta de topología. Las definiciones faltantes o la
falta de compatibilidad del backend producen un mensaje de datos incompletos en lugar de un
grafo vacío aparentemente completo.

El espacio de trabajo del sistema combina las aplicaciones y contenedores de este daemon con observaciones
remotas de stacks entre proyectos; un espacio de trabajo de proyecto acota ese inventario. Esto no es una traza de paquetes: las
conexiones arbitrarias creadas solo dentro del código de la aplicación no se infieren, y la
configuración actual puede diferir de un proceso que aún no se ha reiniciado. Un contenedor en verde
confirma su estado de salud informado, no la conexión de cada consumidor con él.

La CLI devuelve la misma evidencia:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Los carriles de consumidor/proveedor dejan espacio para los enlaces y se reajustan a una columna en pantallas
estrechas. Al seleccionar un nodo se destacan sus conexiones; el inspector también ofrece
una representación textual. El plano de control aparece una sola vez como el espacio de trabajo del sistema,
no como un proyecto de aplicación vacío. La identidad del paquete lo distingue de una aplicación de usuario
que casualmente se llame `omnitron`.

## Stack tecnológico {#tech-stack}

| Capa | Elección |
| ----- | ------ |
| Framework | React 19 |
| Compilación | Vite 8 con `@vitejs/plugin-react-swc` |
| Enrutamiento | `react-router-dom` 7 |
| Componentes de interfaz | `@mui/material` (Emotion), con componentes selectos de `@omnitron-dev/prism` |
| Cliente RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) sobre HTTP + WebSocket |
| Gráficos | Prism `Chart` / `useChart` (ApexCharts con carga diferida) |
| Grafos | `@xyflow/react` (topología, grafos de dependencias) |
| Estado | Almacenes `zustand` en `src/stores/` |
| División de código | `React.lazy()` por página; xterm se carga con SSH; los componentes de Prism usan subrutas explícitas |

## Disposición del sistema de archivos {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — activos estáticos incluidos tal cual
- `src/`
  - `main.tsx` — punto de entrada
  - `app.tsx` — raíz <App/>
  - `routes/` — definición del enrutador
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — secciones de Console con carga diferida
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

La barra lateral y la paleta de comandos usan los mismos destinos, permisos y cinco
grupos de tareas (**Espacio de trabajo**, **Entrega**, **Observabilidad**, **Infraestructura**
y **Administración**). La cabecera ofrece un botón etiquetado **Comandos**
(`Ctrl/Cmd+K`) y un menú **Cuenta** que muestra tu nombre de usuario y rol, opciones
explícitas de tema (**Claro**, **Oscuro**, **Usar tema del sistema**), **Atajos de teclado**
y **Cerrar sesión**. El demonio comprueba cada lectura o acción cuando la consola la invoca.
Tras iniciar sesión, abre un recurso por su espacio de trabajo y nombre público. Las direcciones
no válidas o no autorizadas muestran un aviso de no disponible con un enlace directo a la primera
página de inicio accesible sin volver a ejecutar consultas denegadas; los marcadores guardados validan
los permisos y los stacks existentes antes de navegar.

| Dónde | Secciones | URLs de ejemplo |
| --- | --- | --- |
| Sistema | Proyectos, Nodos, Copias de seguridad, Espacio de trabajo SSH, Archivos, Trazas, Alertas, Acceso, Auditoría, Sistema, Configuración y Recuperación del propietario | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proyecto | Aplicaciones y Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Resumen, Agent Studio, Flujos, Versiones, Despliegues, Pipelines, Registros, Métricas, Topología, Contenedores y Constructor de paneles | `/` y `/projects/reports`, `/flows` y `/projects/reports/flows`, `/metrics` y `/projects/reports/metrics?stack=dev` |

Una aplicación de proyecto local se abre en la sección **Aplicaciones** de su proyecto. Un despliegue remoto abre el stack que lo reporta. Un proceso independiente pertenece al controlador y puede inspeccionarse desde **Resumen** del sistema. El permiso de una cuenta para inspeccionar un proceso y su permiso para iniciarlo o detenerlo se comprueban por separado.

## Página por página {#page-by-page}

### Resumen {#dashboard}

Elige un proyecto y un stack para ver sus aplicaciones, incluidas las observadas en un
nodo remoto. En el espacio de trabajo del sistema, el inventario abarca los procesos de este demonio.
El resumen cuenta las aplicaciones en línea y los stacks en ejecución, y suma la CPU y la
memoria residente reportadas para la selección.

Lee **Proceso** y **Estado de salud** juntos. Una aplicación puede estar en línea mientras su
sonda de salud falla. **Salud desconocida** significa que el controlador no tiene ninguna observación.
Los fallos confirmados y las aplicaciones degradadas aparecen primero. Usa el campo de búsqueda
de aplicaciones (**Filtrar aplicaciones**, Escape borra manteniendo el foco)
junto con **Requiere atención** para acotar la tabla. Las aplicaciones detenidas ocultan
los valores ficticios en cero de CPU, memoria, tiempo activo y reinicios; **Distribución de recursos**
cubre únicamente las aplicaciones en línea. Si la URL selecciona un stack que ya no existe
en el proyecto, Resumen muestra una advertencia con **Ver todos los stacks**. **Métricas**
también tiene un enlace directo desde el espacio de trabajo del sistema. Con el acceso adecuado, un
nombre local abre esa aplicación y un nombre remoto abre el stack que lo reportó.

Expande **Distribución de recursos** para comparar las seis lecturas más altas de CPU o memoria
en la selección. A partir de Console 0.4.13, el título y la flecha comparten un único control de despliegue. Los usuarios de teclado pueden enfocarlo con Tab y alternarlo con Enter o Espacio. La escala sigue la lectura más alta. La CPU puede superar el 100% cuando
se utilizan varios núcleos. Una actualización fallida identifica la fuente y conserva las
últimas lecturas disponibles. Antes de la primera lectura exitosa del inventario, la consola muestra
el error y ofrece **Reintentar**. El sondeo periódico se pausa en una pestaña oculta.

### Lista y detalle de aplicaciones {#apps-list--detail}

Abre **Aplicaciones** en un proyecto. Cada fila identifica un despliegue y su stack, estado del proceso, salud observada, instancias, PID, tiempo activo, CPU y memoria. Busca por nombre de aplicación o de stack, o filtra por estado del proceso. Al borrar esos filtros se restablece el inventario dentro del stack seleccionado.

Para una aplicación local, **Resumen** muestra las mediciones de su proceso, los grupos de procesos declarados y las comprobaciones de salud. **Registros** muestra sus entradas de registro y filtros de nivel, abriéndose directamente para el entorno de ejecución seleccionado y conservando los filtros de lista anteriores al regresar. **Métricas** carga su historial al abrirse. Los operadores con los permisos correspondientes pueden iniciar una aplicación detenida, reiniciar o detener una en ejecución, o actualizar las observaciones. Cada fila valida su identificador de aplicación calificado y mantiene un bloqueo síncrono en curso por identificador, de modo que los clics concurrentes en un mismo proceso no puedan duplicar comandos mientras las demás filas siguen respondiendo; los errores permanecen acotados a ese proyecto, stack e identificador. Si un comando agota el tiempo de espera o pierde su confirmación RPC, la consola aconseja comprobar el proceso antes de reintentar y actualiza el inventario en lugar de informar el fallo como una certeza. Las acciones de ciclo de vida remotas pertenecen al stack de destino.

### Stacks {#stacks}

**Stacks** muestra tarjetas para el ámbito actual, incluyendo el estado del entorno de ejecución, las aplicaciones en línea
y configuradas, y el número de nodos.

Abre un stack para inspeccionar su entorno de ejecución. El resumen muestra la disponibilidad, la cobertura
(incluido `X/Y nodes observed` cuando el inventario de aplicaciones es parcial),
el estado de replicación (marcando `Check replication on N node(s)` cuando un nodo
reporta gravedad o un último error incluso con una cola actual) y cualquier fallo
observado o problema de preservación (`Not ready`). **Entorno de ejecución** lista aplicaciones e
infraestructura junto con un selector **Detalles del proceso** que mantiene las columnas de PID, tiempo activo
y de instancia única contraídas hasta que se soliciten. **Versiones e historial**
carga la evidencia de lanzamiento y los resultados registrados de forma diferida al abrirse y sondea el estado de la versión
únicamente mientras está activo. **Configuración** muestra la declaración y la política de infraestructura.
Para un operador con un cambio permitido, esta pestaña es **Configuración y acciones**.
Iniciar, desplegar y detener utilizan las rutas normales de revisión y autorización.

Un stack con una detención firmada y confirmada ofrece **Reanudar aplicaciones instaladas** a los operadores. La página de detalle muestra el recibo de cada destino, las aplicaciones confirmadas y el motivo del fallo. Tras una recuperación parcial o un recibo heredado, **Revisar nueva detención…** abre el inventario para una nueva revisión. Consulta [Reanudar aplicaciones instaladas](./projects.md#resume-installed-applications).

**Diagnosticar**, en la tarjeta de un stack o en su página de detalle, abre un informe de disponibilidad
bajo demanda. Es independiente de Iniciar: nunca aprovisiona servicios, inicia aplicaciones,
ejecuta comandos de salud de contenedores ni aplica migraciones. El indicador de progreso
aparece de inmediato; los resultados incluyen una hora de observación, motivos individuales y
siguientes acciones. **Requiere atención** oculta las comprobaciones verificadas. Una actualización fallida conserva
el informe anterior y lo marca como obsoleto.

El informe distingue entre **Verificado**, **Cambio planificado**, **Bloqueado** y
**No verificado**. Un contenedor de PostgreSQL ausente puede ser una creación planificada;
un nombre perteneciente a otro stack o un puerto ocupado es un bloqueo. Las imágenes faltantes
requieren una descarga; los volúmenes con nombre faltantes se iniciarán vacíos. Los montajes bind faltantes bloquean
el inicio en lugar de tratarse como un directorio de configuración vacío utilizable.

El diagnóstico de solo lectura usa las declaraciones de arranque guardadas y la configuración estática actual
de la aplicación. Las declaraciones faltantes o modificadas permanecen sin verificar. Los administradores
pueden usar **Actualizar declaraciones…**, que importa explícitamente código de proyecto de confianza
en procesos aislados y luego repite el diagnóstico. Este es un permiso independiente
al de ver el informe.

La primera implementación comprueba los requisitos previos locales de Docker. Para los stacks remotos,
valida la configuración y la ubicación, pero deja explícitamente sin verificar los requisitos previos
del host de destino; nunca usa el Docker de esta estación de trabajo como evidencia para
un nodo remoto. Usa los diagnósticos de Nodos y `omnitron infra inspect project/stack`
para obtener la evidencia complementaria de RPC y de los servicios del host. Las credenciales de base de datos,
el esquema, las migraciones y el arranque exitoso de la aplicación quedan fuera de esta comprobación.

Las proporciones de stacks y aplicaciones significan **en ejecución / configurados** y **despliegues en línea /
configurados**, respectivamente. Un proyecto con un stack remoto en ejecución
y un stack local detenido muestra `1/2 stacks`, y seis aplicaciones declaradas en ambos
stacks muestran `6/12 apps`. Seleccionar solo el stack local da `0/1` y `0/6`.
El pie de página y el panel leen los stacks y las aplicaciones de la misma respuesta de inventario;
las respuestas tardías no pueden reemplazar los contadores de otro espacio de trabajo. Las observaciones fallidas
conservan sus recuentos con un marcador de obsoleto. El menú del espacio de trabajo muestra los totales de stacks
configurados para proyectos inactivos en lugar de presentar un estado no observado como activo.

La tarjeta de versión de un stack local etiqueta su elección duradera como **Versión para el próximo inicio**. Abre **Desplegar
versión…** para comprobar una versión. **Preparar versión** verifica sus archivos antes de una
ventana de mantenimiento. Si las declaraciones del candidato faltan o están obsoletas, un
administrador puede elegir **Actualizar declaraciones…** para esa versión y stack.
El diálogo comprueba la admisión nuevamente tras la captura. **Inspeccionar stack** abre el
destino cuando sus procesos actuales deben detenerse.
Tras una detención confirmada, **Desplegar** inicia el código seleccionado. **Usar árbol de trabajo…**
aparece en stacks locales detenidos que permiten lanzamientos desde el código fuente. Inicia el stack
desde su directorio registrado y cambia la elección para futuros reinicios.

En **Revisar detención…**, habilita **Mantener infraestructura** para detener únicamente las
aplicaciones. La confirmación pasa a ser **Detener aplicaciones**, y el inventario
etiqueta los recursos retenidos como **Contenedores conservados**. Con la opción desactivada,
**Detener stack** elimina los **Contenedores a eliminar** listados tras la salida de las aplicaciones.
Al cambiar de modo se descarta la revisión anterior y se obtiene un nuevo digest; la confirmación
permanece deshabilitada mientras la revisión de reemplazo está cargando, está incompleta o no es compatible
con el controlador. Un lector puede inspeccionar el mismo inventario pero no puede ejecutar ninguna de las dos
detenciones. Los contenedores retenidos siguen siendo visibles en los diagnósticos del entorno de ejecución incluso cuando el estado de la aplicación
es **Detenido**. Ninguno de los dos modos borra la versión seleccionada, y ambos deshabilitan
la reanudación automática de aplicaciones hasta un inicio explícito.

El ID seleccionado es una intención de lanzamiento. La salud actual de la aplicación y cualquier evidencia
de versión del propietario describen la ejecución real. Un registro de transferencia o un
ID seleccionado por sí solos no pueden demostrar que cada proceso en ejecución cargó esa versión.
Consulta [Fijar un stack local](./releases.md#pin-a-local-stack) para conocer la CLI y los límites de
recuperación de datos.

### Registros {#logs}

El visor global incluye los registros de aplicaciones locales y replicados. Seleccione un identificador de aplicación exacto y, opcionalmente, un nodo remoto registrado. El valor predeterminado sigue siendo el registro del demonio; al elegir **Todas las aplicaciones** se elimina ese filtro de aplicación.

**Nodos → Diagnósticos → En ejecución en este nodo → Registros** traslada tanto la aplicación como el nodo de registro a `/logs?app=…&node=…`. Esto funciona para aplicaciones cuyo proyecto de producción no está registrado en la máquina local. Los mismos diagnósticos muestran el veredicto de estado de salud de cada aplicación y sus comprobaciones individuales, por separado del estado de su proceso: un proceso en línea puede seguir teniendo una cola de correo en mal estado.

Los diagnósticos informan sobre el transporte RPC, la autenticación, la vigencia del latido y los tiempos de reintento por separado de la cola pendiente de replicación y los acuses de recibo. Los fallos de lectura conservan su causa en lugar de aparecer como una cola vacía o un nodo sin examinar. Las reparaciones históricas muestran recuentos separados de elementos verificados y restaurados; un diario de conciliación ilegible permanece como una advertencia. La misma interpretación está disponible mediante `omnitron node check <id>`; consulte [diagnósticos operativos](./diagnostics.md#rpc-connection-and-replication).

Los diagnósticos separan el canal de replicación del retransmisor de telemetría opcional. Cada nodo actualizado expone su observación de retransmisión: un controlador puede informar de un agregador de base de datos local; un worker informa explícitamente **no aplicable** y apunta a la replicación duradera. Un endpoint ausente en un backend más antiguo permanece como **no disponible**, al igual que los errores de autenticación y conectividad. La CLI y la Console interpretan el mismo contrato; la ausencia nunca se convierte en una lectura inventada de estado saludable o de pérdida cero.

El modo en vivo consulta periódicamente `OmnitronLogs.streamLogs`; los intervalos de tiempo y las páginas anteriores usan `queryLogs`. Ambos aplican los mismos filtros de nodo, aplicación, nivel y etiqueta. La paginación del historial congela los límites `from` y `to` y vuelve a leer la fila límite en cada página; si el historial cambia debajo del cursor, Console le solicita actualizar en lugar de omitir o duplicar entradas. Al borrar los filtros se conservan los parámetros de URL del proyecto y el stack seleccionados. La búsqueda de aplicación, nodo y mensaje permanece visible. **Filtros** expande etiquetas, niveles, intervalos de tiempo y el comando CLI copiable; su contador muestra los grupos de filtros avanzados activos incluso cuando está contraído. Contraer este panel no restablece la consulta. Los mensajes ocupan una línea separada en pantallas estrechas y se expanden con Enter, Espacio o un puntero, incluidas las entradas sin metadatos estructurados. Los colores de texto y gravedad siguen el tema claro u oscuro activo.
La búsqueda coincide con texto literal de mensaje en los registros almacenados. El filtro de nivel coincide exactamente con cada nivel seleccionado en las vistas en vivo e históricas. Elija `unknown` para encontrar mensajes cuya fuente no proporcionó una gravedad reconocible. Para la misma selección en un nodo remoto, use `omnitron logs <app> --node <node> --level unknown`. Un filtro CLI jerárquico como `--level warn` también incluye gravedades superiores. Expanda una fila para inspeccionar su nodo de origen, sus metadatos estructurados y —cuando haya un `traceId` presente— saltar directamente a esa traza distribuida en **Trazas** sin perder sus filtros de registros.

El control de copia proporciona `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` para el ámbito de aplicación/nodo seleccionado. Los filtros de búsqueda, nivel y tiempo no se incluyen en ese comando base; `--grep` de la CLI es una expresión regular. Use **Borrar filtros** para limpiar los filtros de registros activos sin perder el espacio de trabajo seleccionado.

Los administradores cuyo rol incluye `OmnitronTelemetry.previewReset` y `OmnitronTelemetry.resetHistory` también ven **Restablecer historial** en **Registros**. La confirmación utiliza `ReviewDialog` de Prism con una frase de confirmación escrita (`RESET LOGS` o `RESET BOTH`) y ofrece **Comprobar registro de auditoría** si se pierde la respuesta de confirmación, coincidiendo con [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Métricas {#metrics}

**Métricas** utiliza gráficos de Prism para CPU y memoria residente, con ventanas de 5 minutos, 15 minutos y 1 hora. Los intervalos son promedios de 10 segundos, 30 segundos y 1 minuto respectivamente. Las etiquetas de tiempo usan la zona horaria local del navegador; los valores en bytes usan unidades binarias (KiB, MiB, GiB). La CPU no está limitada al 100%.

En el espacio de trabajo del sistema, las tarjetas resumen los procesos del controlador. En un proyecto, cuentan las aplicaciones en sus stacks seleccionados, utilizando el mismo inventario que **Aplicaciones**. Los historiales conservan la identidad de la métrica, la aplicación y el nodo informante. Los alias de stacks remotos se resuelven a partir de los despliegues de stacks y del registro de nodos; no se incluye un nombre de aplicación coincidente en otra máquina. Los totales por aplicación son el valor predeterminado; las líneas de procesos hijos son opcionales y no deben sumarse a los totales del proceso padre.

- Seleccione un chip de serie con el puntero o el teclado para ocultarlo o mostrarlo, y compare directamente las fuentes de CPU y memoria etiquetadas (incluidas lecturas compactas accesibles en pantallas móviles).
- **Datos** abre una tabla desplazable mediante teclado con el último valor, la media, el pico, el recuento de muestras y la hora de la última muestra. La media y el pico describen los intervalos devueltos, no los valores extremos sin procesar a nivel de evento.
- Los intervalos faltantes interrumpen la línea. Una ventana vacía y una consulta fallida tienen estados diferentes; las actualizaciones fallidas conservan el gráfico anterior con una advertencia visible.
- **En vivo** controla el sondeo cada 10 segundos. La actualización manual sigue estando disponible. Cambiar el ámbito o la ventana carga esa selección una vez incluso cuando el modo En vivo está en pausa.
- La ingesta de registros abarca explícitamente todo el demonio. El panel opcional **Almacén de registros** muestra recuentos acumulados para todos los proyectos, con independencia de la ventana de tiempo seleccionada. El análisis de su almacén se ejecuta solo mientras está expandido, como máximo una vez por minuto de forma automática.
- Los administradores con `OmnitronTelemetry.previewReset` y `OmnitronTelemetry.resetHistory` pueden abrir **Restablecer historial** desde **Métricas** para previsualizar y truncar el historial de métricas del controlador (`RESET METRICS` o `RESET BOTH` en `ReviewDialog`), con **Comprobar registro de auditoría** disponible si se desconoce la respuesta.

Use [Generador de paneles](#dashboard-builder) en cualquiera de los espacios de trabajo para componer paneles. Sus gráficos de CPU y memoria utilizan las mismas observaciones retenidas que la página **Métricas** del proyecto.

### Topología {#topology}

La acción **Espacio de trabajo** abre el [editor de objetivos](./topology.md): borradores con control de versiones, validación de ubicación, evidencia de conexiones y aceptación revisada. Los objetivos aceptados están separados de la configuración de despliegue y reinicio; el editor no ejecuta migraciones en tiempo de ejecución.

`/topology` es un diagrama de despliegue construido a partir de `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` y `OmnitronInfra.listContainers`. Muestra las máquinas, las aplicaciones, los servicios aprovisionados y la puerta de enlace del stack seleccionado. Las aristas representan la propiedad o dependencias declaradas de los servicios, no el tráfico de red observado. Una lectura incompleta se etiqueta explícitamente.

El gráfico se abre a una escala legible (100% cuando cabe una tarjeta), en lugar de reducir todos los despliegues para que quepan en la ventana. Las tarjetas compactas de Prism muestran un nombre, un estado y lecturas clave; las listas de procesos, los identificadores de imagen y la configuración completa permanecen en el inspector. Los gráficos de dependencias usan carriles de consumidor y proveedor con un canal de enrutamiento despejado; en pantallas estrechas pasan a una sola columna. Los gráficos sin evidencia de dependencias usan una cuadrícula compacta. El inspector de Conexiones explica la evidencia de cada enlace.

La barra de herramientas proporciona búsqueda de nodos, vistas de gráfico y de lista, zoom, bloqueo de ubicación, pantalla completa y actualización. **Ajustar gráfico** muestra todos los nodos. Haga clic en el porcentaje para volver a una escala legible. Arrastre el lienzo para desplazarlo, pellizque para hacer zoom o mantenga presionada la tecla Ctrl/Command mientras desplaza la rueda para hacer zoom. Cuando el lienzo tiene el foco, las teclas de flecha desplazan la vista, `+` y `-` ajustan el zoom, `0` ajusta el gráfico y `1` restaura una vista legible. El minimapa tiene un margen alrededor de su área visible y aparece cuando el lienzo tiene espacio suficiente, incluso cuando hay un inspector abierto.

Arrastre una tarjeta para reposicionarla. Una tarjeta enfocada se mueve con las teclas de flecha. Mantenga presionada la tecla Shift para moverla más lejos. **Bloquear posiciones de nodos** evita movimientos accidentales. Las ubicaciones persisten entre sondeos y recargas en este navegador para el proyecto y el stack seleccionados. **Organizar nodos** borra esas ubicaciones y restaura la disposición adaptable. Buscar o seleccionar un nodo lo trae a la vista a una escala legible. Mover una tarjeta cambia únicamente su posición en el mapa.

Los enlaces declarados usan puertos distintos y se curvan alrededor de las tarjetas intermedias. Las dependencias compartidas usan pistas separadas. Las conexiones entre tarjetas de la misma columna usan el espacio libre junto a ellas. Los lienzos anchos colocan los grupos de despliegue uno al lado del otro. Las pantallas estrechas muestran una sola columna. Seleccione un nodo para resaltar sus enlaces inmediatos o elija **Enfocar enlaces** para aislarlos. Abra **Conexiones** para ver la evidencia registrada. Si una tarjeta bloquea una ruta, su relación sigue estando disponible en esta lista.

Al seleccionar un nodo se abre un inspector junto al gráfico en ventanas anchas y una hoja modal en ventanas estrechas. Las pestañas de Prism ofrecen las vistas disponibles de resumen, conexiones, configuración, métricas y registros. El historial de CPU/memoria para aplicaciones locales proviene del servicio de métricas, no de muestras inventadas al abrir el panel lateral. Las lecturas se actualizan con el sondeo; cambiar de ámbito borra la selección anterior. La capacidad desconocida del host no se muestra como un indicador de medición. Los controles locales de ciclo de vida siguen los permisos de Console; las aplicaciones remotas siguen gestionándose a través de su stack propietario.

### Contenedores {#containers}

`/containers` en el espacio de trabajo de Omnitron muestra el inventario de Docker
de este controlador, incluidos los contenedores del plano de control y los no asignados. En un proyecto,
**All stacks** muestra los contenedores locales que pertenecen a ese proyecto y enlaza con sus
stacks remotos. Al seleccionar un stack local, la tabla se limita a sus etiquetas de
propiedad registradas. **Local total** cuenta las filas en ese alcance.

Al seleccionar un stack remoto o de clúster, se muestra la infraestructura de solo lectura agrupada por
nodo, con las mismas observaciones que la página de detalles del stack. Cada fila disponible
muestra el servicio y el contenedor, con sus puertos reportados, ciclo de vida, estado de salud y
configuración. Un nodo puede reportar un inventario vacío. Un inventario no disponible muestra su
cobertura y cualquier motivo reportado. Expanda **Configured services** para inspeccionar
las declaraciones cuyo estado en tiempo de ejecución aún no se ha observado.

El acceso directo carga las ubicaciones de stack faltantes a través del almacén de proyectos compartido.
Las ubicaciones desconocidas muestran un estado de carga; las lecturas fallidas explican el error y ofrecen
Retry. La página nunca trata los metadatos de stack no disponibles como prueba de que no existen stacks
remotos. La barra de estado se encarga de la actualización continua y los lectores concurrentes comparten
una misma solicitud.

El inventario muestra el estado observado, la imagen, la salud, los puertos publicados y el alcance.
**Not reported** no establece el estado de salud. Inspecciona los registros desde una fila. Iniciar, detener,
eliminar y cargar registros vinculan cada mutación al ID exacto de Docker del contenedor revisado
(`expectedContainerId`), muestran el progreso en el contenedor afectado y
evitan acciones duplicadas concurrentes para que un clic obsoleto no pueda actuar sobre un contenedor
recreado. Después de una solicitud de ciclo de vida, Console actualiza el
inventario observado antes de habilitar otra acción. Un tiempo de espera agotado o un RPC desconectado
significa que la confirmación no está disponible: es posible que la operación ya se haya completado.
Console muestra esa incertidumbre y nunca vuelve a ejecutar la mutación automáticamente. Si
la actualización también falla, la tabla conserva el último inventario con un error de lectura
independiente; inspecciona el estado actual antes de reintentar. Otros fallos conservan el motivo
reportado. Las acciones de ciclo de vida siguen respetando los roles y la propiedad. Un indicador **Read only**
explica las restricciones del clúster o de la plataforma; enfócalo para inspeccionar el motivo.

### Despliegues {#deployments}

Abre **Deployments** en el espacio de trabajo del sistema para ver las transferencias y los inicios registrados en todos los proyectos. Elige un proyecto o stack para acotar la tabla. Un stack registrado con un propietario conocido enlaza con el stack de ese proyecto. Abre **Stacks** para inspeccionar su estado actual, **Releases** para seleccionar una compilación o **Audit** para consultar el historial completo de eventos.

La tabla predeterminada muestra el último inicio registrado por stack, incluidos su
origen, actor y release cuando se registran. Esto no demuestra qué se está ejecutando ahora.
La tabla independiente de aplicaciones heredadas conserva registros más antiguos, cuyas etiquetas de versión
solicitadas y estados de éxito no establecían un despliegue de artefactos. Su antigua
ruta de mutación está deshabilitada tanto en RPC como en Console; usa el flujo de trabajo de release/stack
para desplegar o volver a una release anterior.

Las observaciones de transferencia siguen al proyecto y stack seleccionados, incluidas las configuraciones
importadas. Cada fila muestra el nodo, la aplicación, la última fase y el mensaje de diagnóstico.
**Transfer details** expone el ID de operación, la hora de observación y cualquier ID de
release. Una observación obsoleta o interrumpida muestra que se desconoce si se completó.
Los controladores anteriores pueden devolver observaciones sin atribución, que tienen una lista
desplegable independiente. La página solicita únicamente las vistas permitidas para el usuario actual.
La CLI expone las mismas observaciones mediante `omnitron stack progress`.

### Alertas {#alerts}

Abre **Alerts** en la navegación global para ver las alertas de todos los espacios de trabajo.
Cuando la barra de estado muestre un recuento de alertas activas, selecciónalo para ir directamente a **Active
Alerts** en `/alerts#firing`. Esto también funciona desde un espacio de trabajo de proyecto. El
enlace de la barra de estado requiere permiso para leer el resumen de alertas, las alertas activas
y las reglas.

Las notificaciones de escritorio y de sonido utilizan el permiso de lectura de alertas activas. La primera
lectura exitosa registra lo que ya se está disparando. Las alertas posteriores con una gravedad igual o superior
a la seleccionada en **Settings** pueden notificarte desde cualquier página, incluida una
pestaña en segundo plano. Revocar el acceso o cerrar sesión descarta las lecturas pendientes. Una sesión
recién autorizada comienza con su propia lista de alertas activas.

La lista activa muestra hasta las 100 alertas disparadas más recientes, con su
gravedad, mensaje y hora de disparo. Una alerta reconocida permanece en la lista
hasta que se resuelve. Si las alertas desaparecen antes de que abras el enlace, la sección
indica que no hay alertas activas. Reconocer una alerta y editar su
regla requieren cada una el permiso correspondiente; las actualizaciones y eliminaciones de reglas pasan
un `expectedRevision` optimista para que las ediciones concurrentes fallen de forma limpia en lugar de
sobrescribirse silenciosamente entre sí.

Un panel unificado de **Notifications** (construido con `NotificationCenter` de Prism)
combina las notificaciones de alertas y flujos en un solo canal y sincroniza los recibos
de lectura privados por cuenta entre pestañas mediante `OmnitronAlerts.markNotificationsRead`,
`OmnitronFlows.markNotificationsRead` y el evento push `daemon.inbox_changed`.
Los diálogos de revisión usan `ReviewDialog` de Prism para que los encabezados y las acciones de confirmación
permanezcan visibles mientras te desplazas por inventarios extensos.

### Pipelines {#pipelines}

Abre **Pipelines** para editar definiciones y **Runs** para inspeccionar los pasos de una ejecución registrada. El espacio de trabajo seleccionado filtra las definiciones por sus destinos actuales y las ejecuciones por los destinos guardados en la admisión; puedes buscar ejecuciones directamente e inspeccionar el nombre de automatización original de cada ejecución junto con su alcance de destino. Una definición con destinos en varios stacks aparece en cada espacio de trabajo coincidente. Un recibo heredado con solo un proyecto aparece en **All stacks** para ese proyecto. Desde una ejecución interrumpida, usa **Inspect remote receipts** para comprobar el destino o **Continue remaining steps** para reanudar el trabajo revisado.

### Trazas {#traces}

`/traces` es el visor de trazas distribuidas con alcance de sistema respaldado por
`OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` y
`OmnitronTraces.getServiceMap`. Navegar desde el `traceId` de una entrada de registro abre
y carga las trazas coincidentes directamente en una sola consulta mientras conserva el contexto
de navegación. Tanto la RPC de lista como la de mapa de servicios se ejecutan en paralelo mediante `Promise.allSettled`
en un sondeo de 15 segundos (con actualización manual mediante el botón de la barra de herramientas o `R`), por lo que un
fallo en un endpoint muestra una advertencia sin dejar en blanco la otra vista.

Filtra la lista de trazas recientes (hasta 50 trazas coincidentes, paginadas mediante
`AdminDataTable`) por **Service**, **Operation** y **Min duration (ms)**, o
restablece todos los filtros con un solo clic. Al expandir una fila de traza se abre su jerarquía **SpanWaterfall**,
que muestra el servicio, la operación, la barra de línea temporal relativa, la duración
y la etiqueta de estado `ok` / `error` de cada span. Junto a la lista, **Service Map**
tabula los recuentos de llamadas de origen a destino, la latencia media y el porcentaje de error
(resaltado cuando la tasa de error supera el 5%).

### Nodos {#nodes}

`/nodes` — inventario de nodos de la flota. Por nodo:
- Estado, nombre de host y marca de tiempo de última vez visto.
- Barra de tiempo de actividad (90 días de segmentos verdes/amarillos/rojos — respaldada por
  `getUptimeBar`).
- La hora de la última comprobación de salud registrada se actualiza con el estado del nodo, independientemente de la agregación histórica más lenta. Una lectura de historial no disponible conserva la última evidencia y muestra una advertencia.
- Prueba de conectividad SSH.
- Acciones por nodo: drenar, eliminar, editar.
- Editar el host, el puerto SSH, el usuario o el método de autenticación de un nodo borra cualquier borrador de credenciales SSH introducido y bloquea **Save** hasta que se seleccione explícitamente una clave listada o una contraseña para el nuevo destino; las claves descubiertas nunca se seleccionan automáticamente. Cambiar el nombre de un nodo conserva sus credenciales almacenadas. Reemplazar una clave cifrada requiere una nueva frase de contraseña o marcar explícitamente la opción para eliminar la frase de contraseña almacenada. Perder el acceso al descubrimiento de claves borra únicamente los campos de clave y frase de contraseña.
- **Diagnose** informa sobre la participación en el clúster, las aplicaciones de nodo con estado anómalo (haciendo caducar las comprobaciones de preparación obsoletas en lugar de presentar aprobaciones antiguas como actuales) y las operaciones de destinatario anunciadas por ese backend; los filtros de nodos con estado anómalo mantienen el foco mientras se investigan los diagnósticos con alcance. La falta de evidencia de participación de un daemon más antiguo se muestra como desconocida.

En **Nodes → Managed backend updates**, un administrador elige la compilación y
el orden de los servidores. **Stage from controller catalog** distribuye un entorno de ejecución sellado coincidente
a cada servidor. La preparación devuelve un enlace de inmediato y muestra el progreso de
calificación. Revisa el candidato, el propietario y el destino de reversión de cada servidor antes de elegir
**Apply reviewed plan**. Quienes tienen acceso de lectura pueden volver a abrir el recibo para ver qué se completó y
dónde se detuvo la ejecución. Consulta [traspaso de flota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
para obtener información sobre la preparación de artefactos, los comandos de la CLI y la recuperación.

### Copias de seguridad {#backups}

Abre **Infrastructure → Backups** (`/backups`, alcance del sistema) para inspeccionar la cobertura
de copias de seguridad, los registros de archivo y los recibos de operaciones sin ejecutar mutaciones. La
página requiere al menos uno de `OmnitronBackups.getBackupStatus`,
`OmnitronBackups.listBackups` u `OmnitronBackups.listOperations`. Cada pestaña se carga
de forma independiente al abrirla con un botón manual **Refresh** y oculta las filas anteriores
si falla una lectura:

- **Coverage** (`getBackupStatus`): advertencias de pausa de admisión o de operación sin
  confirmar, programaciones configuradas (próxima ejecución, resultado de la última pasada, fallos, recuentos
  omitidos y excluidos), exclusiones programadas y cobertura por stack.
- **Archives** (`listBackups`): tabla en la que se puede buscar por origen, base de datos, bucket o
  ID de archivo con fecha UTC y tamaño, indicando explícitamente los orígenes heredados no registrados
  y el alcance del cuerpo del objeto.
- **Operations** (`listOperations`): recibos de copia de seguridad/restauración pendientes y revisados,
  incluidos los ID de operación y los estados `Reviewed · outcome still unknown`.

Los registros de archivo y los nombres de programación mostrados provienen del índice del controlador;
no verifican la accesibilidad del destino ni demuestran que la restauración esté lista. Usa
[`omnitron backup`](./cli.md#backups) para mutaciones y recuperación operativa.

### Proyectos {#projects}

`/projects` es el registro de proyectos de ámbito de sistema, que se actualiza cada 15 segundos
mientras la pestaña está visible y se refleja en el selector de espacios de trabajo del encabezado. Busque
proyectos registrados por nombre o ruta; cada tarjeta muestra el nombre visible
y el identificador de registro del proyecto, el recuento de stacks activos frente al total registrado
(separando las fuentes de configuración principales de las importadas), la ruta absoluta
del directorio, los stacks habilitados y la antigüedad del registro; al seleccionar la tarjeta se abre el
espacio de trabajo de ese proyecto. Las ediciones del registro protegen frente a revisiones obsoletas cuando los metadatos del proyecto
cambian de forma concurrente.

Las acciones disponibles siguen los permisos de `OmnitronProject`:

- **Crear proyecto** (`reviewProjectCreation` y `createProject`) — genera la estructura de un
  proyecto inicial revisado.
- **Agregar proyecto existente** (`addProject`) — registra un directorio de repositorio
  existente que contenga una configuración de Omnitron (después de previsualizarlo con
  `omnitron init --existing --check`).
- **Importar stacks** (`importConfiguration`) — adjunta configuraciones de stacks de subdirectorios
  al proyecto seleccionado.
- **Configuración del proyecto** (`updateProject`) — actualiza la ruta del repositorio
  registrada y enumera las configuraciones de stacks adjuntas.
- **Eliminar proyecto** (`removeProject`) — anula el registro del proyecto sin
  borrar ningún archivo en disco. La eliminación permanece deshabilitada siempre que
  `runningStacks > 0` hasta que se detengan todos los stacks en ejecución de ese proyecto.

### Sistema {#system}

Abra `/system` para inspeccionar el host que ejecuta un daemon. **Host** selecciona el daemon conectado o un nodo de malla registrado cuando su rol permite lecturas remotas. El nodo seleccionado y la pestaña de detalle figuran en la URL. Cada lectura identifica el host que informa, la hora de recopilación y la duración. **Live** realiza sondeos cada cinco segundos mientras la pestaña está visible. Páuselo para comparar cifras o utilice **Refresh system snapshot** para obtener una única observación.

En Omnitron 0.4.15, **Inspect storage** abre las lecturas de hardware cuando el host seleccionado informa un fallo. En la pestaña **Storage**, el estado del hardware y la capacidad del sistema de archivos permanecen visibles de forma independiente. Puede ver cuántos miembros del espejo están sincronizados incluso cuando un sistema de archivos tiene amplio espacio libre. Consulte [Diagnosticar un espejo degradado](diagnostics.md#host-storage-health).

El controlador solicita al nodo seleccionado su propia instantánea a través de la malla autenticada. Ambos extremos deben admitir esta lectura. Si un nodo más antiguo rechaza la credencial de la malla, la página indica el nombre del nodo y el permiso que debe comprobarse. Un visor puede seleccionar un nodo. La credencial del nodo solo puede responder por su propio host.

La carga de CPU, la memoria confirmada, el punto de montaje más lleno y el rendimiento de red comparten un resumen compacto. **Overview** incluye el tiempo de actividad del host y del daemon, la memoria del proceso, la compilación informada y la carga expandible por núcleo. **Storage** enumera todos los puntos de montaje informados por uso con sus bytes disponibles. **Network** enumera las interfaces externas informadas con ambas familias de IP y la velocidad del enlace. En los pares actualizados, la tasa agrega las interfaces externas activas una vez que hay muestras disponibles. Los pares más antiguos informan su ámbito original de muestreo de red.

Una instantánea parcial indica cada recopilador ausente y su motivo. Un par no disponible conserva su última observación propia con una advertencia. Al cambiar de host se borra la lectura anterior. Una instantánea con más de 15 segundos de antigüedad se marca como obsoleta. Un reloj remoto adelantado más de 15 segundos se informa por separado. La CLI y los agentes pueden obtener la misma instantánea con `omnitron --json system --node <id>`.

### Constructor de paneles {#dashboard-builder}

Abra `/dashboard-builder`, seleccione un panel y luego elija **Edit layout**. **Add panel** le permite elegir recuentos de aplicaciones y totales de recursos, historial retenido de CPU o memoria, fallos y reinicios, tiempo de ejecución del controlador o alertas activas. Establezca el título, el ancho y, opcionalmente, el nombre exacto de la aplicación. Un panel de aplicación sigue al proyecto y stack seleccionados. Los paneles del controlador identifican su ámbito explícitamente.

Utilice las opciones de un panel para editarlo, moverlo hacia adelante o hacia atrás (incluidos los
movimientos directos por teclado con protección contra conflictos frente a ediciones concurrentes del diseño) o
eliminarlo. Estas acciones funcionan desde el teclado. Las tarjetas se reorganizan en una sola columna en pantallas estrechas. La acción **Data** de un gráfico abre las observaciones exactas subyacentes. Los gráficos históricos utilizan muestras retenidas con sus marcas de tiempo originales. Las muestras faltantes dejan huecos. Una fuente no disponible o un permiso faltante aparece en el panel afectado. Una solicitud de alertas fallida no puede convertirse en un recuento de cero.

Con **Live** en pausa, al seleccionar otra fuente de datos o ventana de historial se realiza una única lectura. **Refresh** solicita otra observación.

**Dashboard options → Settings** cambia el nombre, el intervalo de actualización y la ventana de historial. **New dashboard** inicia un tablero vacío. **Duplicate** crea un diseño independiente. **Export layout** e **Import layout** transfieren JSON con control de versiones entre navegadores. Las importaciones validan el diseño y crean un panel separado. Las ediciones del diseño se guardan en este navegador. Si el almacenamiento rechaza una escritura, exporte el diseño de la sesión antes de cerrar. El documento contiene definiciones de paneles y filtros. Las mediciones y los permisos provienen de la Console receptora.

### Configuración {#settings}

`/settings` utiliza cuatro pestañas de Prism para la cuenta con sesión iniciada y las preferencias
de alertas locales del navegador:

- **General** — muestra el perfil de la cuenta actual (nombre de usuario, nombre visible,
  rol, ID de usuario) junto con la tarjeta **Backend runtime** (`BackendRuntimeCard`).
- **Security** — cambio de contraseña de autoservicio validado en el cliente con
  `consolePasswordError` antes de llamar a `OmnitronAuth.changePassword`.
- **Sessions** — enumera las sesiones activas desde `OmnitronAuth.getActiveSessions`,
  marca la sesión `current`, revoca sesiones individuales distintas de la actual mediante
  `OmnitronAuth.signOut` y ofrece **Revoke All Others** cuando hay más de otra
  sesión activa.
- **Notifications** — interruptores locales del navegador (`localStorage`) para notificaciones
  de escritorio (solicitando el permiso `Notification` del navegador al habilitarse), alertas
  sonoras y el umbral mínimo de gravedad (`ALERT_SEVERITIES`: `info`,
  `warning`, `critical`).

La selección de tema (**Light**, **Dark**, **Use system theme**) se encuentra en el menú
**Account** del encabezado en lugar de en una pestaña independiente de Configuración.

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
`omnitron_token` (mediante `SessionTokenStorage` de Prism). Al cerrar sesión
se borra y se llama a `OmnitronAuth.signOut({ sessionId })`. Los métodos
`signIn`, `validateToken`, `validateSession`, `refreshSession` y `signOut` declaran acceso de transporte anónimo. Los ID de sesión siguen siendo credenciales portadoras; el cierre de sesión autenticado comprueba además la titularidad.

## RBAC en la interfaz de usuario {#rbac-in-the-ui}

La aplicación web utiliza los tres roles humanos del daemon (`viewer`, `operator`, `admin`) a través de `OmnitronAccess.describe()`. La respuesta se construye a partir de los decoradores RPC activos y las reglas de autorización. No existe ninguna matriz de roles mantenida de forma independiente en el navegador.

| Superficie | Comportamiento |
| --- | --- |
| Navegación y páginas protegidas | Se muestran solo cuando el método de lectura subyacente está concedido (`/audit` requiere tanto `OmnitronAudit.available` como `OmnitronAudit.list`; `/pipelines` de proyecto requiere `OmnitronPipelines.listWorkspace`; `/backups` requiere cualquier concesión de lectura de `OmnitronBackups`) |
| Controles de mutación y diálogos | Se ocultan cuando falta la capacidad RPC correspondiente |
| Acceso | Muestra las concesiones de métodos de la cuenta actual; los controles de cuentas de administrador requieren sus propias concesiones |
| Espacio de trabajo SSH | Solo para administradores, con comprobaciones de sesión activa y titularidad en cada operación |
| Configuración | Preferencias de la cuenta/sesión actual y cambios de contraseña |

`useAccess()` y `Can` consumen capacidades tipadas `service.method`; `AccessBoundary` utiliza la entrada de autenticación exclusivamente de guarda de Prism. Una verificación ausente o fallida no concede nada. El daemon aplica de forma independiente cada solicitud. Consulte [Acceso a Console](./access.md) para conocer los límites y puntos de extensión.

## Flujo de eventos en tiempo real {#real-time-event-flow}

La aplicación web utiliza `OmnitronEvents` para las actualizaciones en tiempo real:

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

La Console utiliza dos transportes para una sola API de Netron. Las llamadas tipadas como `OmnitronLogs.queryLogs` y `OmnitronNodes.getKernelRollout` utilizan el transporte HTTP bajo `/netron/`. Los eventos push utilizan el transporte WebSocket en `/ws`. El navegador autentica su par Netron y se suscribe a través de `OmnitronEvents`.

La aplicación web se suscribe a través de un único `DaemonWsClient`
(`src/netron/ws-client.ts`) que alimenta el almacén en tiempo real compartido.
La barra de estado mantiene una suscripción durante toda la sesión autenticada de Console,
incluida la entrada directa en Access, Files o Terminal. Las suscripciones de página comparten
la misma conexión; salir de una página no desconecta la barra de estado.

**Live** significa que tanto la autenticación como la suscripción a eventos se han completado correctamente.
**Polling** significa que el envío push no está disponible y un sondeo acotado proporciona las actualizaciones.
Al liberar el último consumidor se restablece inmediatamente el estado de la conexión; una página
conectada previamente no puede dejar atrás un indicador Live obsoleto. El cierre de sesión y las sesiones
revocadas cierran sus suscripciones. Estas reglas se aplican a todos los roles autorizados.

## Modos de compilación y ejecución {#build--run-modes}

### Modo de desarrollo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

El cliente RPC utiliza una `baseUrl` relativa, por lo que el servidor de desarrollo de Vite redirige las solicitudes hacia el daemon (consulta `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP del daemon) y `/ws` → el transporte WebSocket de Netron del daemon en `:9802`. El daemon ya debe estar en ejecución (`omnitron up`).

El servidor de desarrollo se ubica deliberadamente en el puerto `9810`, fuera del rango `9800`–`9803`. Antes solicitaba el `9802` —el puerto WebSocket del daemon—, por lo que no podía iniciarse mientras el daemon con el que debe comunicarse estaba en ejecución, y su propio proxy `/ws` apuntaba de vuelta a sí mismo. Inicia sesión con la misma cuenta que usas frente a la compilación de producción: la migración `001_initial_schema` crea inicialmente un único usuario `admin` con contraseña `admin` en el primer arranque del daemon, y dicha contraseña debe cambiarse en Settings → Security antes de cualquier exposición externa. El arranque de Console recurre a loopback mientras esta credencial inicial siga en uso. Un maestro rechaza el registro público por TCP/HTTP/WebSocket hasta que la comprobación de credenciales confirma que la contraseña inicial ya no se acepta; si la comprobación no está disponible, también rechaza la publicación.

### Compilación de producción {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

El paquete compilado se genera en `webapp/dist/`. El daemon **no** lo sirve directamente: `omnitron webapp start` inicia un contenedor `omnitron-nginx` que monta `dist/`, lo sirve en `:9800` y actúa como proxy inverso de `/netron/*` hacia el listener HTTP del daemon (`:9801`) y de `/ws` hacia su transporte WebSocket (`:9802`).

Un contenedor nginx en ejecución puede leer este directorio directamente. Para validar mientras Console está sirviendo tráfico, usa la [compilación aislada](#publishing-console-updates) desde la raíz del repositorio de Omni. El directorio de salida debe ser nuevo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Activa el backend y el frontend juntos cuando un cambio agregue servicios RPC. `OmnitronAccess` y `OmnitronTerminal` se registran durante el arranque del maestro; copiar los recursos del navegador no puede activarlos. Planifica el reinicio del daemon en torno a las cargas de trabajo supervisadas, verifica los nuevos servicios mediante la CLI y luego cambia los recursos servidos. Mantén disponible el frontend anterior para una reversión.

Antes del reinicio, registra el estado de cada aplicación y el estado de sus procesos secundarios, no solo el recuento total en línea. Comprueba que los ejecutables nativos sigan existiendo, que el grafo de dependencias instalado resuelva la instancia de Titan prevista y que las comprobaciones inmutables de tiempo de ejecución pasen correctamente. Los procesos de larga duración pueden seguir saludables incluso después de que sus dependencias en disco se hayan vuelto incompatibles con un arranque limpio.

Conserva el backend anterior, el frontend, la configuración, una instantánea consistente de la base de datos, los archivos de bloqueo y los artefactos reales de dependencias. Una revisión de código fuente o un manifiesto de hashes por sí solos no pueden reconstruir un entorno de ejecución enlazado en desarrollo que no haya sido archivado. No reemplaces el hash de integridad antiguo de un experimento para admitir nuevas dependencias; registra una continuación distinta y conserva sus resultados previos.

Después de la activación, verifica los permisos efectivos con `omnitron access show`, compara cada proceso que estaba en ejecución con la línea base y comprueba el estado de salud de las aplicaciones además del estado de los procesos. Prueba las vistas de administrador, operador y visor, la revocación de sesiones y una conexión SSH verificada de forma independiente. Comprueba que los cambios de confianza y los eventos del ciclo de vida de la terminal aparezcan en Audit. Elimina las cuentas de prueba temporales y cierra los shells de prueba tras la verificación.

### Abrir la aplicación web {#open-the-webapp}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia el contenedor `omnitron-nginx` que sirve archivos estáticos y la puerta de enlace (`-f`/`--force` lo vuelve a crear) |
| `omnitron webapp stop` | Detiene y elimina el contenedor nginx |
| `omnitron webapp status` | Informa si el contenedor de la consola está en ejecución / saludable |
| `omnitron webapp open` | Abre la aplicación web en ejecución en el navegador del sistema (la inicia primero si está detenida) |

Todos los comandos del ciclo de vida de Console admiten `--json` con un único resultado estructurado y sin texto de progreso. Un paso posterior fallido tras un inicio exitoso se informa como `outcome: "applied"`, en lugar de dar a entender que Console se detuvo de nuevo. Usa `omnitron --json webapp status` para inspeccionar el estado observado del contenedor; consulta [Salida de la CLI y resultados del ciclo de vida](./cli.md#webapp-console-ui).


## Selector de proyectos {#project-switcher}

El encabezado muestra el espacio de trabajo indicado por la URL actual. Usa el menú de espacios de trabajo para volver a visitar un proyecto. Abrir un enlace a otro proyecto te lleva al propietario del recurso, incluso en una pestaña nueva. El botón Atrás del navegador vuelve a la dirección anterior y a su filtro de pila.

## Datos vacíos y no disponibles {#empty--error-states}

Un inventario completado con cero entradas muestra un estado vacío. Un fallo en la lectura inicial muestra su error y una acción para reintentar. Cuando una actualización falla después de un éxito previo, las páginas que conservan la última observación la etiquetan como obsoleta. La denegación de acceso borra las lecturas protegidas en la vista afectada. Una respuesta tardía de la vista anterior no puede volver a poblarla. Comprueba el espacio de trabajo actual y los permisos antes de reintentar.

## Características de rendimiento {#performance-characteristics}

- **División de código (Code-splitting)** — cada página se carga de forma diferida con `React.lazy`.
- **HMR** — Vite + SWC; instantáneo en desarrollo.
- **Sondeo + push** — las páginas consultan periódicamente al daemon y el almacén en tiempo real compartido de `zustand` aplica los eventos enviados; no hay capa de caché de TanStack/React Query. `usePolledResource` y `usePollingEffect` vinculan el sondeo en `useLayoutEffect` (actualizando las referencias de callbacks solo después de renderizados confirmados) para que `<Suspense>` de React desconecte los temporizadores y pause las lecturas en segundo plano mientras una vista está suspendida u oculta, y los lectores de inventario montados permanezcan disponibles durante los sondeos de la fase de layout.
- **WebSocket** para suscriptores de `OmnitronEvents` — un socket `DaemonWsClient` por pestaña.

## Agregar una nueva página {#adding-a-new-page}

1. Coloca la página bajo `src/pages/` y registra su ruta diferida en `src/routes/index.tsx`.
2. Declara el ámbito de sistema o de proyecto de la página, los permisos RPC requeridos y la compatibilidad con el filtro de pila en `src/routes/navigation.tsx`. La barra lateral, la paleta de comandos y el protector de rutas leen la misma definición. Usa el constructor compartido de URL de espacios de trabajo para los enlaces a recursos.
3. Realiza las lecturas mediante el servicio tipado de Netron en `src/netron/client.ts`. Reutiliza el inventario compartido para los datos del proyecto y `usePolledResource` para las lecturas actualizadas de forma independiente.
4. Prueba el acceso directo, los cambios de espacio de trabajo y el rol con menores privilegios que pueda usar la página.

## Antipatrones {#anti-patterns}

- **Almacenar secretos en `localStorage`.** Usa solo el token de autenticación; para secretos reales, el lugar adecuado es `OmnitronSecrets` del daemon.
- **Hacer sondeo en lugar de suscribirse.** Cuando `OmnitronEvents` ya emite el cambio, úsalo; le ahorra al daemon muchos viajes de ida y vuelta RPC.
- **Omitir `AuthGuard`.** Toda ruta protegida debe ubicarse bajo el contenedor `<AuthGuard>`; las comprobaciones de autenticación ad hoc por página terminan divergiendo.
- **Llamar al daemon directamente con `fetch`.** Usa los proxies de servicio tipados de `src/netron/client.ts`: transportan el token portador y te ofrecen tipado de extremo a extremo a partir de los DTO del daemon.

## Administración de SSH y roles {#ssh-and-role-administration}

El [espacio de trabajo SSH](./terminal.md) ofrece pestañas de terminal independientes, vista dividida, búsqueda, revisión de pegado y un ciclo de vida compartido entre CLI y backend mediante Xec. Se carga de forma diferida y permanece montado entre navegaciones después del primer uso.

[Acceso](./access.md) muestra la política del daemon en ejecución a cada rol humano. Los administradores pueden crear cuentas, cambiar roles y revocar sesiones. Los cambios de cuenta y sus filas de auditoría se confirman juntos; las consultas al directorio de cuentas nunca devuelven hashes de contraseñas ni secretos de segundo factor.

## Navegación compacta y desplazamiento {#compact-navigation-and-scrolling}

Las páginas de Console usan una única ruta de migas de pan para la ubicación y la navegación. Un encabezado oculto de nivel uno y el título de la pestaña del navegador conservan el nombre de la página por motivos de accesibilidad. Las migas superiores usan enrutamiento del lado del cliente, de modo que navegar entre secciones conserva los espacios de trabajo montados y sus sesiones SSH. Las acciones de página permanecen junto a la ruta; los encabezados de contenido siguen identificando tarjetas y subsecciones.

El elemento activo de la barra lateral identifica la sección propietaria del recurso abierto. Las migas de pan superiores enlazan con inventarios que el operador puede leer. El botón Atrás del navegador restaura la página de origen con su espacio de trabajo y filtro originales.

El shell de la aplicación ocupa el área de visualización disponible. Su encabezado, navegación y barra de estado permanecen dentro de la ventana, mientras que las páginas ordinarias se desplazan en la región principal. Los paneles SSH y el lienzo de topología gestionan su propio desplazamiento interno. La barra de estado oculta progresivamente los detalles secundarios en pantallas estrechas mientras conserva el estado de la conexión y de la aplicación. Los tokens del tema de Prism proporcionan los colores de fondo, texto, cursor y selección del terminal.


### Retroalimentación para operaciones {#feedback-for-operations}

El trabajo iniciado por el usuario responde de inmediato en su punto de acción. El componente compartido `OperationStatus` de Console muestra el nombre de la operación, el contexto relevante y el tiempo de espera transcurrido; los botones de carga de MUI evitan envíos repetidos. Después de diez segundos, el estado indica explícitamente que sigue esperando confirmación. Son indicadores de espera, no estimaciones de progreso. Los lectores de pantalla reciben el estado de la operación sin una actualización hablada cada segundo; se respetan las preferencias de movimiento reducido.

La conexión y el cierre SSH, la apertura y el guardado de archivos, los controles de transferencia, los cambios de cuenta y rol, las importaciones de stacks, las lecturas/planes/cambios de topología, el guardado de definiciones de automatización, la limpieza de versiones y la actualización manual de nodos usan esta retroalimentación. Los errores permanecen en el cuadro de diálogo o en el espacio de trabajo donde se solicitó la operación. Las mutaciones no se reintentan automáticamente. Un tiempo de espera agotado de la solicitud no debe describirse como prueba de que la operación remota falló o fue cancelada.

Durante una actualización en segundo plano, la vista autorizada actual puede conservar la última lectura exitosa. Una actualización explícita muestra su propio estado de espera. Las transferencias mantienen el progreso de bytes y archivos procedente del daemon; una carga en espera de publicación no implica finalización simplemente porque se hayan transmitido todos los bytes.

El contrato de diseño para cada nueva acción es el mismo: reconocimiento inmediato, un estado de espera veraz, un resultado confirmado o un fallo procesable, y detalles bajo demanda. Mantenga la retroalimentación principal junto al control que la inicia; evite avisos y diálogos duplicados. Una finalización desconocida es un estado distinto, nunca un éxito ni un porcentaje inventado. El foco del teclado y los anuncios de estado accesibles forman parte de la acción, no son un modo de interacción adicional.

La CLI y los agentes deben recibir las mismas categorías de resultado e ID de diagnóstico que Console. En HTTP RPC, los errores numéricos estables distinguen acceso denegado (403), identidad perdida (401), conflictos (409) y autoridad no disponible (503). Ni un indicador giratorio ni una cadena de error en inglés constituyen un contrato de automatización.

### Lectura de un evento de registro expandido {#reading-an-expanded-log-event}

Un evento expandido continúa la fila seleccionada en una misma superficie, con un acento estrecho del nivel y contexto alineado separado por divisores finos. Los mensajes multilínea conservan los saltos de línea y los tokens largos se ajustan dentro del área de visualización. En ventanas estrechas, el mensaje pasa debajo de su hora, aplicación y nivel, y los campos de metadatos se apilan.

**Enter** o **Space** sobre la fila la expande. **Escape** contrae el evento y devuelve el foco al control de despliegue. Los campos de aplicación, las horas del evento y de captura, el flujo de origen, la traza y las etiquetas siguen siendo legibles sin abrir una tarjeta JSON. **Raw event** expone el registro original completo, incluida la secuencia de captura y los metadatos de recepción. **Copy JSON** copia ese registro e informa de fallos del portapapeles ofreciendo una alternativa de texto seleccionable.

### Tablas, filtros y superposiciones {#tables-filters-and-overlays}

Los componentes compartidos `Table` y `AdminDataTable` de Prism contienen el desplazamiento horizontal dentro de `TableViewport`. Enfoque una región de tabla con nombre para desplazarse con el teclado; las filas con `onRowClick` también aceptan Enter y Space sin interceptar enlaces o botones anidados. La paginación permanece fuera de las filas desplazables y se reorganiza cuando su contenedor es estrecho. `maxHeight` restringe las filas, no la paginación. Console asigna a las tablas operativas anchas un ancho mínimo legible en lugar de comprimir sus columnas dentro de la ventana.

Audit es un historial exclusivo para administradores de las acciones del plano de control en todos los proyectos; el selector de espacio de trabajo no lo restringe. Los filtros de recurso, acción y actor son explícitos. Cada fila muestra una marca de tiempo compacta, la acción, el resultado y el actor. Expándala con un clic, Enter o Space para leer la hora exacta, el recurso, el origen y los detalles estructurados mediante el mismo renderizador de campos que los registros de aplicación. Escape contrae los detalles. Los identificadores largos se ajustan dentro de la fila.

Las insignias de actor conservan la distinción entre **Local client** (`omnitron-local`, CLI o MCP admitidos a través del socket Unix privado), **System** (la propia acción del daemon), **Service** (otra entidad principal del plano de control) y **User** (una cuenta de Console). La identidad completa almacenada sigue disponible en los detalles; una insignia no inventa un nombre de usuario ni fusiona entidades principales distintas.

**Load older** congela la página visible y sigue el ID de la última entrada. El servidor ordena los empates de marcas de tiempo por ID y compara las marcas de tiempo dentro de PostgreSQL, de modo que la menor precisión de marcas de tiempo de JavaScript no pueda omitir registros. **Resume** o **Refresh** vuelve a la página más reciente. Un cursor eliminado requiere actualizar; un historial no disponible no se representa como un rastro vacío y saludable. Los detalles estructurados están acotados y las credenciales se censuran tanto al escribir como al leer, incluidos los arreglos anidados de registros anteriores. Los marcadores históricos `[object]` no pueden recuperar información que nunca se almacenó.

Access usa un menú compacto de acciones de cuenta, una referencia de roles contraíble y una búsqueda de permisos limpiable con un estado explícito sin coincidencias. Los permisos siguen procediendo del daemon; la reorganización visual no cambia la política.

Los formularios y menús heredan las anulaciones de MUI de Prism. Los cuadros de diálogo llenan áreas de visualización pequeñas usando `100dvh`; su contenido se desplaza mientras los botones de acción permanecen accesibles. Las etiquetas de menú largas se ajustan en varias líneas, los pares de formulario se apilan en ventanas pequeñas y las acciones secundarias de cuenta devuelven el foco del teclado a su disparador al cerrarse. Abra un cuadro de diálogo de confirmación para revisar una operación; simplemente abrir un menú o formulario no la ejecuta.

La selección de espacio de trabajo usa el mismo menú de MUI y el mismo espaciado de Prism que las acciones de fila, los controles Select y los menús contextuales. Los grupos de menú tienen un espaciado simétrico de divisores, y el menú se desplaza dentro del área de visualización como una única región de teclado. Las teclas de flecha se mueven entre elementos; Home/End alcanzan sus extremos. **Add project** abre el formulario de registro existente y se ofrece solo con `OmnitronProject.addProject`; abrir el formulario no registra nada.

Ejecute todas las pruebas de Console con `pnpm --dir apps/omnitron/webapp test`. Este comando incluye tanto las pruebas de `test/webapp` como las pruebas ubicadas junto al código en `webapp/src` usando los mismos alias que la suite del paquete, incluidos los puntos de conexión reales de nodos de topología.

Console pasa el tema compartido `omnitronTheme` de Prism a `PrismProvider`. El tema proporciona las superficies claras y oscuras, la geometría de los componentes y los estados de interacción.

## Espacio de trabajo de automatización {#automation-workspace}

Los administradores usan **Pipelines** para editar dependencias de tareas, seleccionar destinos de ejecución y revisar una definición exacta antes de iniciar una ejecución. Abra una ejecución registrada para inspeccionar sus pasos y su salida. [Ejecución y recuperación de pipelines](./automation.md)

**Flows** conecta orígenes, decisiones y salidas. Un administrador puede probar un evento de muestra e inspeccionar un efecto propuesto antes de activar el grafo en el espacio de trabajo seleccionado. [Crear un flujo de eventos](./flows.md)

**Agent Studio** conecta a un operador con un equipo a través de conectores de suscripción locales. En el espacio de trabajo del sistema, una entrevista puede recomendar una plantilla inicial de proyecto. En un espacio de trabajo de proyecto, la conversación pertenece a ese proyecto y puede limitarse a un único stack. El operador revisa la propuesta. La creación de archivos y el despliegue usan los permisos y el proceso de revisión de sus respectivos servicios. [Probar Agent Studio](./studio.md#try-agent-studio)

## Configuración de vigilancia {#watch-configuration}

Volver a habilitar la vigilancia usa la última configuración aceptada de arranque o recarga del daemon, incluida una configuración seleccionada de un proyecto registrado. No redescubre una configuración no relacionada desde el directorio de trabajo del llamador. Los vigilantes de compilación para aplicaciones registradas aparecen en el mismo estado de vigilancia que los vigilantes de archivos clásicos.

Las lecturas de definiciones, las compilaciones iniciales y las recompilaciones de vigilancia resuelven las etiquetas de origen del compilador y los diagnósticos en relación con la entrada de origen. No dependen del directorio de trabajo del proceso controlador. El código fuente de los paquetes del espacio de trabajo se compila bajo la misma política de resolución; los paquetes instalados conservan su identidad de dependencia en tiempo de ejecución.


## Espacio de trabajo de archivos {#file-workspace}

[Files](./files.md) proporciona dos ubicaciones de nodo independientes con pestañas, edición de texto con comprobación de versión y copias duraderas entre nodos. Las pestañas y las áreas de visualización de tablas de Prism comparten el shell de Console; CodeMirror se carga solo cuando se abre un documento. Las ventanas estrechas conservan ambos paneles detrás de un selector A/B. La exportación predeterminada es `/`, limitada por la autorización del administrador y la cuenta del sistema operativo del daemon; la configuración del nodo puede restringir las raíces, hacerlas de solo lectura o deshabilitar el acceso. Al seleccionar un directorio se exponen modos explícitos de archivo comprimido y de empaquetado y restauración, con formatos sondeados en los nodos elegidos. El progreso de la transferencia distingue instantáneas, codificación, bytes de red, restauración y publicación incompleta; los fallos de limpieza conservan una acción de reintento dedicada.


## Contratos de API compartidos {#shared-api-contracts}

Console y la CLI comparten los contratos de transmisión exportados por `@omnitron-dev/omnitron/dto/services`. La cobertura de copias de seguridad, las consultas de auditoría, el estado de los nodos, el progreso del despliegue gradual y el progreso de compilación de versiones se declaran en la capa común de DTO; las implementaciones del daemon consumen las mismas definiciones. Las exportaciones de tipos de servicio existentes siguen estando disponibles por compatibilidad. La comprobación de tipos de Console no carga implementaciones de daemon, base de datos ni servicio, y una prueba de regresión del grafo del compilador hace cumplir ese límite.

## Publicación de actualizaciones de Console {#publishing-console-updates}

Desde una copia del código fuente, `pnpm --filter @omnitron/console build` verifica los tipos y
compila en un directorio temporal antes de publicar. `omnitron webapp build`
usa la misma ruta. Nunca permite que Vite vacíe el directorio que nginx está sirviendo.

Los recursos con hash se incorporan antes de que el nuevo HTML se reemplace de forma atómica, mientras el
directorio montado permanece en su lugar. Las URL existentes no pueden cambiar sus bytes.
El publicador conserva al menos tres generaciones y un período de gracia de siete días;
la limpieza solo elimina los archivos registrados en su registro de publicaciones cuyos bytes
no hayan cambiado. Nunca depura archivos no relacionados. El registro y un bloqueo de escritura
exclusivo se ubican junto a `dist`, fuera de la raíz web. Un publicador interrumpido deja un bloqueo
con su PID para inspección; verifica que el proceso se haya detenido antes de eliminarlo.

El congelador de entornos de ejecución rechaza un paquete que contenga un directorio `webapp` sin
`webapp/dist/index.html`. Incluye la versión precompilada completa de Console antes de congelar;
un paquete intencionalmente sin interfaz omite `webapp` por completo. Nunca modifiques un entorno
sellado para agregar recursos faltantes: prepara un artefacto completo, verifícalo, luego
actívalo mediante el flujo de [traspaso del backend](./backend-handoff.md) y
reconcilia el contenedor de Console con `omnitron webapp start`.

Solo se almacenan en caché las respuestas exitosas de recursos: las URL con hash de contenido son inmutables;
los recursos sin hash requieren revalidación después de una hora. Las respuestas fallidas, incluidos
los fragmentos faltantes (404), usan `Cache-Control: no-store`. Esto evita que un archivo faltante
temporal mantenga a un navegador en una ruta fallida tras la recuperación. Los navegadores
que almacenaron en caché dichos fallos de versiones anteriores pueden requerir una recarga forzada.

Una pestaña abierta conserva su compilación cargada. Console compara su ID de compilación con la
versión en `/console-version.json` mediante el
[monitor de actualizaciones de Prism](../frontend/prism/components.md#update-notices).
Dos avisos ofrecen **Recargar** por motivos distintos.

- **Actualización de Console disponible.** El servidor informó un ID de compilación diferente.
- **No se pudo cargar esta página.** Un recurso falló al cargarse. Verifica la
  conexión antes de asumir que hay una nueva compilación disponible.

Una ruta fallida mantiene montados los editores y terminales abiertos. Guarda tu borrador
y revisa cualquier operación pendiente antes de elegir **Recargar**. La protección contra
cambios sin guardar del editor de archivos también se aplica a una recarga explícita. Console
no actualiza la página automáticamente ni repite un comando.

Desde la raíz del código fuente de Omni, usa `pnpm exec xec build-console --out-dir`
con un nuevo destino para verificar, empaquetar y sellar un candidato. Para publicar
desde una copia revisada, ejecuta el siguiente comando. Compila nuevamente
y actualiza `webapp/dist` de esa copia.

```bash
pnpm exec xec build-console
```

Conserva la copia revisada, el bloqueo y los recursos anteriores para recuperación. Una actualización solo de Console no reinicia el
daemon, las aplicaciones ni los trabajadores de experimentos. Actualizar el código del backend sigue siendo una
[operación de mantenimiento del daemon](./daemon.md#updating-a-source-runtime) independiente.

Console configura el motor de gráficos usado por Prism con los renderizadores de líneas/áreas y barras,
leyendas, interacción por teclado, barra de herramientas, exportaciones y anotaciones.
Otros consumidores de Prism conservan su motor predeterminado. Agrega más importaciones de gráficos en
`src/charts.ts` de Console al introducir otro tipo de gráfico. Los fragmentos de MUI/Emotion
mantienen el orden de inicialización del código fuente; prueba la aplicación compilada en un navegador tras
cambiar las reglas de fragmentación, no solo con un código de salida exitoso del empaquetador.

La suite de regresión del publicador incluye reemplazo de HTML interrumpido, recursos
de pestañas abiertas existentes, conflictos de URL inmutables y retención acotada. Ejecútala con
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica en el diagnóstico de nodos {#historical-coverage-in-node-diagnostics}

La lectura de replicación separa una cola actual saludable de la cobertura anterior a la
existencia de recibos durables. Expande **Historial previo a los recibos · cobertura y brechas**
para ver cada rango de origen auditado, filas verificadas/esperadas, registros existentes y restaurados,
hora de verificación, precisión retenida e historial anterior no disponible.
Esto usa la misma evidencia que `omnitron node check`; consulta el
[procedimiento de recuperación](./cluster.md#history-before-delivery-receipts).

Cuando una recuperación revisada cierra una brecha conocida, el panel desplegable muestra su explicación,
hora de verificación y fuente de prueba independiente. La auditoría original permanece disponible;
ninguna advertencia sin resolver se borra por una lectura exitosa de la cola actual.


### Seguimiento de registros en vivo e historial completo {#live-log-tail-and-complete-history}

La tarjeta de aplicación comienza con hasta 200 entradas de registro. Con un cursor, el
seguimiento en vivo realiza sondeos cada dos segundos con una ventana acotada de hasta 50
eventos coincidentes por sondeo y retiene hasta 2,000 filas en el navegador. Una ventana
llena se marca explícitamente: una ráfaga puede superar lo que muestra el seguimiento. Usa un
rango de tiempo histórico y paginación para obtener el registro completo retenido en la base de datos,
incluidos los eventos que llegan tarde con marcas de tiempo de origen anteriores. Los indicadores de captura/diario
y confirmación de base de datos describen el almacenamiento durable independientemente de
esta visualización acotada. Un indicador de ingesta saludable no implica que todas las
filas almacenadas estén actualmente en pantalla.


### Versiones y despliegues actuales {#releases-and-current-deployments}

La vista **Estado del despliegue** en Versiones y en los detalles del stack combina el
inventario de proyectos existente con el historial de despliegues. Muestra el conteo real de
aplicaciones en ejecución/configuradas de cada stack y la accesibilidad de los nodos. El último despliegue
registrado aparece fechado y enlazado por separado. El conteo de artefactos almacenados del controlador
usa el filtro de proyecto seleccionado. Compilar un artefacto no inicia un stack.

**Historial: test** es una etiqueta histórica neutral. **Git: sin rama remota** describe
una observación del control de versiones en tiempo de compilación, no un despliegue local. Los procesos que
no declaran su versión actual muestran **Versión actual no reportada**. Las lecturas
fallidas y los nodos inalcanzables permanecen desconocidos. Las actualizaciones de inventario reutilizan el almacén compartido
del espacio de trabajo; cambiar de proyecto descarta las respuestas tardías del espacio de trabajo anterior.

Los recibos de lanzamiento verificados aparecen por separado del historial de despliegues, con cobertura
por nodo y motivos concretos para la evidencia faltante o en conflicto. **Inspeccionar
archivos instalados** inicia una comparación explícita de solo lectura con los archivos retenidos.
La acción muestra el progreso y mantiene su resultado con marca de tiempo separado de la identidad
de lanzamiento: los archivos instalados modificados, las versiones base ambiguas y los backends de nodos
no compatibles no se convierten en una versión en ejecución verificada. Los puntos de entrada coincidentes se
etiquetan como verificaciones parciales, no como integridad completa de la instalación.

`omnitron release status <project>` usa el mismo modelo de lectura; agrega
`--inspect-installed` para la misma comparación en disco bajo demanda. Consulta
[Versiones y verificación](./releases.md#understand-what-is-built-and-what-is-running)
para conocer los límites de evidencia, el formato JSON y los códigos de salida.

## Véase también {#see-also}

- [CLI](./cli.md) — la misma superficie de operación desde la terminal
- [Referencia de servicios](./services-reference.md) — cada RPC que
  consume la aplicación web
- [Arquitectura](./architecture.md) — dónde se ubica la aplicación web
- [Prism](../frontend/prism/index.md) — proporciona el
  cliente RPC `@omnitron-dev/prism/netron` que usa la aplicación web, además de
  componentes de interfaz de usuario seleccionados (la mayor parte de la interfaz usa MUI)
- [netron-browser](../frontend/netron/browser.md) — el transporte RPC
  de navegador subyacente sobre el que se construye el cliente netron de Prism
