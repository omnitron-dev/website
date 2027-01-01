---
sidebar_position: 11
id: "es/omnitron/console"
slug: "/es/docs/omnitron/console"
title: "Consola web"
description: "Encuentra la aplicación adecuada, interpreta juntos el estado de disponibilidad y las métricas, y compara una vista de Console con una comprobación de CLI de solo lectura."
locale: "es"
canonicalId: "omnitron/console"
canonicalSha256: "cac1d7ae68945a92"
---

# Consola web {#web-console}

Console te ayuda a responder dos preguntas distintas. **¿Está el proceso en línea?**
Comprueba su instancia y generación. **¿Puede atender tráfico?** Inspecciona las
comprobaciones de disponibilidad de la aplicación y su observación más reciente.

En una instalación que operes, ejecuta primero `omnitron webapp status`. Cuando
Console esté en ejecución, abre la URL de ese informe e inicia sesión. El atajo
`omnitron webapp open` también puede iniciar una instancia temporal de Console si está detenida.
Usa el comando status para una comprobación de solo lectura.

Esta guía sigue la versión [0.4.45 de Console](https://github.com/omnitron-dev/omni/tree/v0.4.45/apps/omnitron/webapp).
Utiliza los mismos servicios RPC de Netron que la CLI. El espacio de trabajo
seleccionado y tus permisos determinan qué datos y acciones están disponibles.

## Leer una advertencia {#read-a-warning}

Las capturas de pantalla utilizan datos de ejemplo de una compilación preliminar de Console.
Compara la pila, la disponibilidad y las métricas. Selecciona una imagen para abrirla a tamaño completo.

<ConsoleGuide hydrate="visible" locale="es" />

1. En **Sample → staging → Overview**, compara **Process** y **Health**
   para `search`. Las siete aplicaciones están en línea. Una informa una advertencia.
2. Abre **search → Overview**. Cuatro de las cinco comprobaciones pasan. La cola de indexación
   informa de 42 documentos en espera, con el más antiguo encolado hace 35 segundos.
3. Abre **Metrics**. Tres solicitudes han devuelto 5xx desde que se inició el
   proceso. El mosaico de latencia cubre 60 segundos y los gráficos muestran cinco
   minutos. No puedes fechar los errores solo a partir de ese total.
4. Usa **View logs** en la vista general de la aplicación para inspeccionar el intervalo
   en torno a la advertencia. Comprueba si la cola se está
   vaciando antes de considerar un reinicio. El recuento por sí solo no puede indicarte
   si la indexación se ha detenido.

Para obtener una segunda vista de la misma pila, usa el
[generador de comandos de solo lectura](./cli.md#inspect-one-stack) con el proyecto
`sample` y la pila `staging`. Si alguno de los dos nombres difiere de tu objetivo
actual, cambia primero de espacio de trabajo.

### ¿Qué lanzamiento estoy leyendo? {#which-launch}

En la tarjeta de la aplicación local, consulta **Runtime → Generation** junto con el
identificador del controlador y el ID del proceso. Una aplicación puede conservar su nombre tras un
reinicio. Revisa estos tres paneles antes de sacar una conclusión.

| Panel | Qué cubre la lectura | Qué hacer a continuación |
| --- | --- | --- |
| **Overview** | El estado del proceso y la disponibilidad son independientes. Un informe de una generación distinta no puede verificar este lanzamiento. | Lee primero las advertencias y los fallos. Si el informe caducó o la actualización falló, comprueba la marca de tiempo antes de confiar en resultados anteriores. |
| **Logs** | El seguimiento en vivo sigue al identificador de la aplicación local. Puede abarcar varios lanzamientos. | Compara las horas con el lanzamiento. Usa **Pause** para leer una ventana estable y **Refresh logs** para obtener datos una sola vez. |
| **Metrics** | El agregado corresponde al identificador local. El historial de CPU y memoria requiere un permiso independiente. | Elige **History** y luego **Data** para ver los valores más recientes, medios y pico. Un guion significa que no hay muestra actual. Un cero significa un cero medido. |

**View logs** mueve el foco a la pestaña Logs. Guarda en marcadores la URL de la aplicación
con `?tab=logs` o `?tab=metrics`. El texto de búsqueda queda fuera de la URL.
Cambiar de panel detiene las lecturas en segundo plano del panel anterior.

## Alcance de espacio de trabajo y pila {#workspace-and-stack-scope}

**Omnitron** muestra el controlador y sus procesos locales. **Projects** abre el registro. Elige un proyecto para trabajar con sus pilas, aplicaciones y despliegues. Páginas como **Logs** y **Topology** están disponibles en ambos espacios de trabajo y muestran el inventario correspondiente.

Por ejemplo, supón que los proyectos `reports` y `billing` ejecutan ambos una aplicación llamada `api` en una pila `dev`. Desde el **Overview** del sistema, abre la fila `reports/dev/api`. El destino es `/projects/reports/apps/dev/api`. El encabezado identifica el proyecto y **Applications** está activo en la barra lateral. Con acceso al inventario, la ruta de navegación padre abre la lista de aplicaciones. Un enlace compartido, una nueva pestaña y una recarga identifican todos la misma aplicación. El botón Atrás del navegador vuelve al espacio de trabajo del que venías.

Elige **All stacks** para ver el inventario completo de un proyecto. Elige una pila para acotar las listas, por ejemplo `/projects/reports/apps?stack=dev`. Los detalles de la pila tienen su propia dirección, como `/projects/reports/stacks/dev`. Una versión pertenece a su proyecto de compilación y puede tener observaciones de varias pilas. Seleccionar una pila acota esas observaciones y establece el destino de despliegue inicial.

La insignia del espacio de trabajo cuenta las pilas del proyecto. El pie de página resume el alcance actual. En pantallas estrechas, el encabezado muestra solo el nombre de la pila. Abre el selector para leer un nombre largo completo.

## Ubicación coherente de las acciones {#consistent-action-placement}

Los controles horizontales de tarjetas y filas colocan la eliminación en el borde inicial, con espacio
adicional antes de los comandos ordinarios. Los pies de las tarjetas mantienen juntos esos comandos
ordinarios en el borde final, y los grupos se ajustan en varias líneas en pantallas estrechas. Los controles de solo icono
identifican su acción y recurso para la tecnología de asistencia.

Los menús de desbordamiento usan el componente compartido `RowActions`: primero los comandos ordinarios
y por último los comandos destructivos tras un separador. La navegación con teclado sigue ese
orden y Escape vuelve al activador. Los diálogos de confirmación mantienen Cancel
antes de la confirmación destructiva explícita. Reordenar los controles nunca elimina
las comprobaciones de roles, las restricciones de propiedad, los estados deshabilitados ni los pasos de confirmación.

## Un único modelo de teclado {#one-keyboard-model}

Console usa tres niveles de foco: **Console → región del espacio de trabajo → control**.
El anillo de foco visible marca el control activo; la selección de archivos es independiente
del cursor. La paleta de comandos usa la misma navegación autorizada que la barra lateral.
Los comandos de teclado invocan las acciones existentes y preservan las comprobaciones de permisos,
los diálogos de confirmación y los estados deshabilitados.

| Ámbito | Teclas | Acción |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Buscar una página o comando disponible |
| Console | Ctrl/Cmd+/ | Abrir la guía de teclado |
| Regiones | F6 / Shift+F6 | Moverse hacia delante / hacia atrás entre navegación, herramientas, tablas y espacios de trabajo |
| Vista actual | `/`, R | Enfocar la búsqueda disponible; actualizar la vista actual |
| Controles | Tab / Shift+Tab | Moverse entre controles; las flechas operan pestañas y menús |
| Tablas | Up/Down, Home/End, Page Up/Down | Explorar filas; Enter abre, Space selecciona, Escape vuelve al área visible |
| Lista de archivos | Tab / Shift+Tab | Entrar en un panel en su lista de archivos; cambiar entre A/B, incluso en pantallas estrechas |
| Archivos | Escape | Alternar entre la lista de archivos y sus controles |
| Lista de archivos | Shift+Up/Down, Space, Ctrl/Cmd+A | Ampliar la selección, alternar un archivo, seleccionar las entradas cargadas |
| Archivos | Enter, Left/Right, Alt+Left/Right | Abrir, directorio padre/seleccionado, historial de directorios |
| Archivos | Ctrl/Cmd+L | Editar la ruta actual |
| Archivos | F2, F4, F5, Delete | Renombrar, abrir/editar, copiar al otro panel, mover a la papelera |
| Logs | Home | Saltar a los registros mostrados más recientes |
| Topology | 0, 1 | Ajustar el grafo, restaurar una escala legible |

Entrar en un panel de archivos mediante Tab desde la barra lateral, F6 o foco programático sitúa el foco en
su lista de archivos, igual que seleccionar una fila con el puntero. Luego Tab cambia entre A/B.
Escape entra en las herramientas del panel, donde está disponible la navegación normal con Tab; Escape
vuelve a la lista. Hacer clic en un campo de entrada o en un selector mantiene de forma intencionada su
comportamiento nativo. F6 se mueve entre las regiones del espacio de trabajo, excluyendo las rutas de navegación anidadas.
También sale de la entrada SSH; en un diálogo de editor recorre las pestañas, herramientas
y documento de ese diálogo, nunca los controles de fondo. Sus otros atajos y la entrada de texto permanecen en esa superficie;
Console no intercepta comandos escritos, texto en composición ni eventos de teclado ya gestionados.
Los diálogos suspenden los comandos en segundo plano. Un espacio de trabajo de Files o SSH retenido y oculto
no puede ejecutar atajos para otra página.

La paleta de comandos usa `CommandPalette` de Prism; el comportamiento compartido de tablas y búsqueda
proviene de `TableViewport` y `SearchInput` de Prism. Las nuevas secciones de Console deben usar
estas primitivas y `data-keyboard-region` para regiones significativas. Los botones existentes de
búsqueda/actualización pueden exponer `data-console-command`; los espacios de trabajo especializados
registran acciones contextuales con `useConsoleActions`, activas solo mientras son visibles.
Evita instalar otro listener global de keydown. Mantén el callback de cada comando
compartido con su control de puntero, y vuelve a comprobar los permisos en la frontera RPC.

## Evidencia de dependencias en la topología {#dependency-evidence-in-topology}

Topology combina el estado medido de procesos y contenedores con las relaciones configuradas.
`OmnitronProject.getTopology` usa las mismas definiciones de aplicación, el mismo resolvedor de
infraestructura, la misma precedencia de entorno y las mismas referencias de bóveda de pila que el generador de lanzamientos.
Los diagnósticos de solo lectura usan metadatos de arranque capturados y archivos de configuración;
nunca importan los arranques de la aplicación ni compilan el código fuente de la aplicación. Los metadatos
se preservan entre traspasos de backend. Cuando no hay ninguna declaración capturada disponible,
las dependencias de archivos y entorno se siguen mostrando y la cobertura se marca como incompleta.
Extrae endpoints de base de datos, Redis, S3 y servicios declarados además de `dependsOn`.
No se requiere ninguna configuración de grafo aparte. Los servicios compartidos reciben enlaces de
cada consumidor; los endpoints externos son nodos independientes con estado **configured / unknown**
hasta que exista evidencia independiente en tiempo de ejecución.
Un endpoint de loopback local puede coincidir con un contenedor compartido en otro proyecto del
mismo demonio cuando su servicio y puerto publicado identifican exactamente a un proveedor.
Las direcciones de loopback remotas permanecen en su nodo físico; las coincidencias ambiguas siguen siendo
endpoints configurados. La vista del sistema limita las advertencias de cobertura específicas de la aplicación a
las aplicaciones que muestra, mientras que las vistas de proyecto conservan la cobertura de su pila.

Selecciona un nodo y abre **Connections** para inspeccionar proveedores, consumidores y las
claves de configuración que establecen cada relación. Las flechas apuntan del consumidor al
proveedor; los enlaces de propiedad dicen **Provisioned for**. Los enlaces discontinuos de dependencia describen
configuración, no tráfico medido. La información de usuario, las rutas URL, los parámetros de consulta, los hashes
y las credenciales nunca entran en esta respuesta de topología. Las definiciones faltantes o
la compatibilidad de backend no disponible generan un mensaje de datos incompletos en lugar de un
grafo vacío aparentemente completo.

El espacio de trabajo del sistema combina las aplicaciones y contenedores de este demonio con observaciones
remotas de pilas entre proyectos; un espacio de trabajo de proyecto acota ese inventario. Esto no es una traza de paquetes: las
conexiones arbitrarias creadas solo dentro del código de la aplicación no se infieren, y la configuración
actual puede diferir de un proceso que aún no se haya reiniciado. Un contenedor en
verde confirma su estado de salud informado, no la conexión de cada consumidor con él.

La CLI devuelve la misma evidencia:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Los carriles de consumidor/proveedor dejan espacio para los enlaces y se redistribuyen en una columna en pantallas
estrechas. Al seleccionar un nodo se destacan sus conexiones; el inspector también ofrece
una representación textual. El plano de control aparece una sola vez como el espacio de trabajo del sistema,
no como un proyecto de aplicación vacío. La identidad del paquete lo distingue de una aplicación de
usuario que casualmente se llame `omnitron`.

## Pila tecnológica {#tech-stack}

| Capa | Elección |
| ----- | ------ |
| Framework | React 19 |
| Compilación | Vite 8 con `@vitejs/plugin-react-swc` |
| Enrutamiento | `react-router-dom` 7 |
| Componentes de interfaz | `@mui/material` (Emotion), con componentes seleccionados de `@omnitron-dev/prism` |
| Cliente RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) sobre HTTP + WebSocket |
| Gráficos | `Chart` / `useChart` de Prism (ApexCharts con carga diferida) |
| Grafos | `@xyflow/react` v13 (topología, grafos de dependencias) |
| Estado | Tiendas `zustand` en `src/stores/` |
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
  - `routes/` — definición del enrutador
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — secciones de Console con carga diferida
  - `components/` — bloques de construcción de interfaz compartidos
  - `hooks/` — hooks de React personalizados
  - `netron/` — cliente Netron y enlaces tipados de servicios del demonio
  - `auth/` — sesión, permisos efectivos y acceso a páginas
  - `stores/` — tiendas de estado zustand
  - `assets/` — iconos
  - `utils/`
  - `stubs/` — stubs de fs/path para módulos integrados de Node incluidos por Prism
:::

## Mapa de rutas {#route-map}

La barra lateral y la paleta de comandos utilizan los mismos destinos, permisos y cinco grupos de tareas (**Espacio de trabajo**, **Entrega**, **Observabilidad**, **Infraestructura** y **Administración**). El encabezado ofrece un activador etiquetado **Comandos** (`Ctrl/Cmd+K`) y un menú **Cuenta** que muestra tu nombre de usuario y rol, opciones explícitas de tema (**Claro**, **Oscuro**, **Usar tema del sistema**), **Atajos de teclado** y **Cerrar sesión**. El demonio verifica cada lectura o acción cuando Console la invoca. Después de iniciar sesión, abre un recurso mediante su espacio de trabajo y su nombre público. Las direcciones inválidas o no autorizadas muestran un aviso de no disponibilidad con un enlace directo a la primera página de destino accesible sin volver a ejecutar consultas denegadas; los marcadores guardados validan los permisos y los stacks existentes antes de navegar.

| Dónde | Secciones | URL de ejemplo |
| --- | --- | --- |
| Sistema | Proyectos, Nodos, Copias de seguridad, Espacio de trabajo SSH, Archivos, Trazas, Alertas, Acceso, Auditoría, Sistema, Configuración y Recuperación de propietario | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proyecto | Aplicaciones y Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Resumen, Agent Studio, Flujos, Versiones, Despliegues, Pipelines, Registros, Métricas, Topología, Contenedores y Constructor de paneles | `/` y `/projects/reports`, `/flows` y `/projects/reports/flows`, `/metrics` y `/projects/reports/metrics?stack=dev` |

Una aplicación de proyecto local se abre en la sección **Aplicaciones** de su proyecto. Un despliegue remoto abre el stack que lo reporta. Un proceso independiente pertenece al controlador y se puede inspeccionar desde el **Resumen** del sistema. El permiso de una cuenta para inspeccionar un proceso y su permiso para iniciarlo o detenerlo se verifican por separado.

## Página por página {#page-by-page}

### Resumen {#dashboard}

Elige un proyecto y un stack para ver sus aplicaciones, incluidas las observadas en un nodo remoto. En el espacio de trabajo del sistema, el inventario abarca los procesos de este demonio, agrupados por proyecto registrado en filas plegables **Por proyecto** (que muestran los recuentos de incidencias por proyecto y los totales en línea, con un grupo separado de **Procesos sin asignar**) y un selector de **Lista** para comparar todas las aplicaciones lado a lado según su uso de recursos. Al volver desde una página de detalle de aplicación se restauran el espacio de trabajo, la fila, la búsqueda y los filtros, el modo de vista y los grupos contraídos.
El resumen contabiliza las aplicaciones en línea y los stacks en ejecución, y totaliza la CPU y la memoria residente reportadas para la selección.

Lee **Proceso** y **Estado de salud** en conjunto. Una aplicación puede estar en línea mientras su sonda de salud está fallando. **Estado de salud desconocido** significa que el controlador no dispone de ninguna observación. Los fallos confirmados y las aplicaciones degradadas aparecen primero. Utiliza el campo de búsqueda de aplicaciones (**Filtrar aplicaciones**; Escape limpia el texto manteniendo el foco) junto con **Requiere atención** para acotar la tabla. Las aplicaciones detenidas ocultan los valores ficticios en cero de CPU, memoria, tiempo de actividad y reinicios; **Distribución de recursos** cubre únicamente las aplicaciones en línea. Si la URL selecciona un stack que ya no existe en el proyecto, Resumen muestra una advertencia con **Ver todos los stacks**. **Métricas** también está enlazado directamente desde el espacio de trabajo del sistema. Con el acceso adecuado, un nombre local abre esa aplicación y un nombre remoto abre el stack que lo reportó.

Expande **Distribución de recursos** para comparar las seis mayores lecturas de CPU o memoria de la selección. Desde Console 0.4.13, el título y el icono de flecha comparten un único conmutador. Los usuarios de teclado pueden enfocarlo con Tab y alternarlo con Enter o Espacio. La escala sigue la lectura más alta. La CPU puede superar el 100% cuando se utilizan varios núcleos. Una actualización fallida identifica el origen y conserva las últimas lecturas disponibles. Antes de la primera lectura de inventario exitosa, Console muestra el error y ofrece **Reintentar**. El sondeo periódico se pausa cuando la pestaña está oculta.

### Lista y detalle de aplicaciones {#apps-list--detail}

Abre **Aplicaciones** en un proyecto. Cada fila identifica un despliegue y su stack, estado del proceso, salud observada, instancias, PID, tiempo de actividad, CPU y memoria. Busca por nombre de aplicación o de stack, o filtra por estado del proceso. Al limpiar esos filtros se restaura el inventario dentro del stack seleccionado.

Para una aplicación local, **Resumen** muestra las mediciones de su proceso, los pools de procesos declarados, el estado de compilación en modo observación (**Observación desactivada**, **Observación sin confirmar**, intento de compilación frente a generación aceptada y **Última actualización fallida vista aquí** tras la recuperación) y las comprobaciones de salud. **Registros** muestra sus entradas de registro y filtros de nivel, abriéndose directamente para el entorno de ejecución seleccionado y conservando los filtros de lista anteriores al regresar. **Métricas** carga su historial al abrirse. Los operadores con los permisos correspondientes pueden iniciar una aplicación detenida, reiniciar o detener una en ejecución, o actualizar las observaciones. Una protección compartida de comandos pendientes dentro de la pestaña abarca **Aplicaciones**, el detalle de aplicación y **Topología** (manteniendo un bloqueo en curso por identificador para que los clics simultáneos sobre un proceso no puedan duplicar comandos, y exigiendo una nueva generación de lanzamiento —no solo un cambio de PID— para confirmar **Reiniciar**); los errores permanecen acotados a ese proyecto, stack e identificador. Si un comando agota el tiempo de espera o pierde su confirmación RPC, Console aconseja comprobar el proceso antes de reintentar y actualiza el inventario en lugar de reportar el fallo como certeza. Las acciones de ciclo de vida remotas pertenecen al stack de destino.

### Stacks {#stacks}

**Stacks** muestra tarjetas para el ámbito actual, incluyendo el estado de ejecución, las aplicaciones en línea y configuradas, y el recuento de nodos.

Abre un stack para inspeccionar su entorno de ejecución. El resumen muestra la disponibilidad, la cobertura (incluido `X/Y nodes observed` cuando el inventario de aplicaciones es parcial), la salud de replicación (marcando `Check replication on N node(s)` cuando un nodo reporta severidad o un último error incluso con una cola al día) y cualquier fallo observado o incidencia de preservación (`Not ready`). **Entorno de ejecución** enumera las aplicaciones y la infraestructura junto con un conmutador **Detalles de proceso** que mantiene contraídas las columnas de PID, tiempo de actividad e instancia única hasta que se soliciten. **Versiones e historial** carga la evidencia de lanzamiento y los resultados registrados de forma diferida al abrirse y sondea el estado de la versión solo mientras está activo. **Configuración** muestra la declaración y la política de infraestructura. Para un operador con un cambio permitido, esta pestaña es **Configuración y acciones**. Iniciar, desplegar y detener utilizan las rutas normales de revisión y autorización.

Un stack con una detención firmada y confirmada ofrece **Reanudar aplicaciones instaladas** a los operadores. La página de detalle muestra el recibo de cada destino, las aplicaciones confirmadas y el motivo del fallo. Tras una recuperación parcial o un recibo heredado, **Revisar nueva detención…** abre el inventario para una nueva revisión. Consulta [Reanudar aplicaciones instaladas](./projects.md#resume-installed-applications).

**Diagnosticar**, en una tarjeta de stack o en su página de detalle, abre un informe de disponibilidad bajo demanda. Está separado de Iniciar: nunca aprovisiona servicios, inicia aplicaciones, ejecuta comandos de salud de contenedores ni aplica migraciones. El indicador de progreso aparece de inmediato; los resultados incluyen una hora de observación, motivos individuales y próximas acciones. **Requiere atención** oculta las comprobaciones verificadas. Una actualización fallida conserva el informe anterior y lo marca como obsoleto.

El informe distingue entre **Verificado**, **Cambio planificado**, **Bloqueado** y **Sin verificar**. Un contenedor PostgreSQL ausente puede ser una creación planificada; un nombre perteneciente a otro stack o un puerto ocupado es un bloqueo. Las imágenes faltantes requieren descarga; los volúmenes con nombre faltantes se iniciarán vacíos. Los montajes de enlace faltantes bloquean el arranque en lugar de tratarse como un directorio de configuración vacío utilizable.

El diagnóstico de solo lectura utiliza declaraciones de arranque guardadas y la configuración estática actual de las aplicaciones. Las declaraciones faltantes o modificadas permanecen sin verificar. Los administradores pueden usar **Actualizar declaraciones…**, que importa explícitamente código de proyecto de confianza en procesos aislados, y luego repetir el diagnóstico. Este es un permiso independiente del permiso para ver el informe.

La primera implementación comprueba los requisitos previos locales de Docker. Para los stacks remotos, valida la configuración y la ubicación, pero deja explícitamente sin verificar los requisitos previos del host de destino; nunca utiliza el Docker de esta estación de trabajo como evidencia para un nodo remoto. Utiliza los diagnósticos de Nodos y `omnitron infra inspect project/stack` para obtener la evidencia complementaria de RPC y servicios del host. Las credenciales de base de datos, el esquema, las migraciones y el arranque exitoso de la aplicación quedan fuera de esta comprobación.

Las proporciones de stacks y aplicaciones significan **en ejecución / configurados** y **despliegues en línea / configurados**, respectivamente. Un proyecto con un stack remoto en ejecución y un stack local detenido muestra `1/2 stacks`, y seis aplicaciones declaradas en ambos stacks muestran `6/12 apps`. Seleccionar solo el stack local da `0/1` y `0/6`. El pie de página y el panel leen los stacks y las aplicaciones de la misma respuesta de inventario; las respuestas tardías no pueden reemplazar los contadores de otro espacio de trabajo. Las observaciones fallidas conservan sus recuentos con una marca de obsoleto. El menú del espacio de trabajo muestra los totales de stacks configurados para los proyectos inactivos en lugar de presentar un estado no observado como activo.

La tarjeta de versión de un stack local etiqueta su elección persistente como **Versión para el próximo inicio**. Abre **Desplegar versión…** para comprobar una versión. **Preparar versión** verifica sus archivos antes de una ventana de mantenimiento. Si las declaraciones de la candidata faltan o están obsoletas, un administrador puede elegir **Actualizar declaraciones…** para esa versión y stack. El cuadro de diálogo vuelve a comprobar la admisión después de la captura. **Inspeccionar stack** abre el destino cuando sus procesos actuales deben detenerse. Tras una detención confirmada, **Desplegar** inicia el código seleccionado. **Usar árbol de trabajo…** aparece en los stacks locales detenidos que permiten lanzamientos desde el código fuente. Inicia el stack desde su directorio registrado y cambia la elección para futuros reinicios.

En **Revisar detención…**, habilita **Conservar infraestructura** para detener únicamente las aplicaciones. La confirmación pasa a ser **Detener aplicaciones**, y el inventario etiqueta los recursos retenidos como **Contenedores conservados**. Con la opción desactivada, **Detener stack** elimina los **Contenedores a eliminar** enumerados tras la salida de la aplicación. Cambiar de modo descarta la revisión anterior y obtiene un nuevo digest; la confirmación permanece deshabilitada mientras la revisión de reemplazo se está cargando, está incompleta o no es compatible con el controlador. Un lector puede inspeccionar el mismo inventario, pero no puede ejecutar ninguna de las dos detenciones. Los contenedores retenidos siguen visibles en los diagnósticos de ejecución incluso cuando el estado de la aplicación es **Detenido**. Ninguno de los dos modos borra la versión seleccionada, y ambos desactivan la reanudación automática de aplicaciones hasta un inicio explícito.

El ID seleccionado representa la intención de lanzamiento. El estado de salud actual de la aplicación y cualquier evidencia de versión proveniente del propietario describen la ejecución real. Un registro de transferencia o un ID seleccionado por sí solos no pueden confirmar que todos los procesos en ejecución hayan cargado esa versión. Consulta [Fijar un stack local](./releases.md#pin-a-local-stack) para conocer los límites de la CLI y de la recuperación de datos.

### Registros {#logs}

El visor global incluye los registros locales y replicados de las aplicaciones. Seleccione un identificador exacto de aplicación y, opcionalmente, un nodo remoto registrado. El valor predeterminado sigue siendo el registro del demonio; elegir **Todas las aplicaciones** elimina ese filtro de aplicación.

**Nodos → Diagnósticos → En ejecución en este nodo → Registros** traslada tanto la aplicación como el nodo del registro hacia `/logs?app=…&node=…`. Esto funciona para aplicaciones cuyo proyecto de producción no está registrado en la máquina local. Los mismos diagnósticos muestran el veredicto de salud de cada aplicación y sus comprobaciones individuales, por separado del estado de su proceso: un proceso en línea aún puede tener una cola de correo en mal estado.

Diagnósticos informa el transporte RPC, la autenticación, la vigencia de los latidos y la temporización de reintentos por separado de la cola pendiente de replicación y los acuses de recibo. Los errores de lectura conservan su causa en lugar de aparecer como una cola vacía o un nodo no examinado. Las reparaciones históricas muestran recuentos separados de verificados y restaurados; un diario de reconciliación ilegible permanece como advertencia. La misma interpretación está disponible mediante `omnitron node check <id>`; consulte [diagnósticos operativos](./diagnostics.md#rpc-connection-and-replication).

Diagnósticos separa el canal de replicación del retransmisor de telemetría opcional. Cada nodo actualizado expone su observación del retransmisor: un controlador puede informar de un agregador de base de datos local; un trabajador informa explícitamente **no aplicable** y apunta a la replicación duradera. Un punto de conexión faltante en un backend anterior permanece como **no disponible**, al igual que los errores de autenticación y conectividad. La CLI y Console interpretan el mismo contrato; la ausencia nunca se convierte en una lectura inventada de estado saludable o cero pérdidas.

El modo en vivo consulta periódicamente `OmnitronLogs.streamLogs`; los intervalos de tiempo y las páginas anteriores usan `queryLogs`. Ambos aplican los mismos filtros de nodo, aplicación, nivel y etiqueta. La paginación del historial congela los límites `from` y `to` y vuelve a leer la fila límite en cada página; si el historial cambia debajo del cursor, Console le solicita actualizar en lugar de omitir o duplicar entradas. Al borrar los filtros se mantienen los parámetros de URL del proyecto y el stack seleccionados. La búsqueda por aplicación, nodo y mensaje permanece visible. **Filtros** expande las etiquetas, los niveles, los intervalos de tiempo y el comando de CLI copiable; su contador muestra los grupos de filtros avanzados activos incluso cuando está contraído. Contraer este panel no restablece la consulta. Los mensajes ocupan una línea separada en pantallas estrechas y se expanden con Intro, Espacio o un puntero, incluidas las entradas sin metadatos estructurados. Los colores de texto y gravedad siguen el tema claro u oscuro activo.
La búsqueda coincide con texto literal del mensaje en los registros almacenados. El filtro de nivel coincide exactamente con cada nivel seleccionado en las vistas en vivo e históricas. Elija `unknown` para encontrar mensajes cuyo origen no proporcionó una gravedad reconocible. Para la misma selección en un nodo remoto, use `omnitron logs <app> --node <node> --level unknown`. Un filtro de CLI jerárquico como `--level warn` también incluye gravedades superiores. Expanda una fila para inspeccionar su nodo de origen, metadatos estructurados y —cuando haya un `traceId` presente— saltar directamente a esa traza distribuida en **Trazas** sin perder sus filtros de registro.

El control de copia proporciona `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` para el ámbito de aplicación y nodo seleccionado. Los filtros de búsqueda, nivel y tiempo no se incluyen en ese comando base; `--grep` de la CLI es una expresión regular. Use **Limpiar filtros** para borrar los filtros de registro activos sin perder el espacio de trabajo seleccionado.

Los administradores cuyo rol incluya `OmnitronTelemetry.previewReset` y `OmnitronTelemetry.resetHistory` también ven **Restablecer historial** en **Registros**. La confirmación utiliza `ReviewDialog` de Prism con una frase de confirmación escrita (`RESET LOGS` o `RESET BOTH`) y ofrece **Comprobar registro de auditoría** si se pierde la respuesta de confirmación, en correspondencia con [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Métricas {#metrics}

**Métricas** utiliza gráficos de Prism para CPU y memoria residente, con ventanas de 5 minutos, 15 minutos y 1 hora. Los intervalos son promedios de 10 segundos, 30 segundos y 1 minuto respectivamente. Las etiquetas de hora usan la zona horaria local del navegador; los valores en bytes usan unidades binarias (KiB, MiB, GiB). La CPU no tiene un límite máximo del 100 %.

En el espacio de trabajo del sistema, las tarjetas resumen los procesos del controlador. En un proyecto, cuentan las aplicaciones en sus stacks seleccionados, utilizando el mismo inventario que **Aplicaciones**. Los historiales conservan la identidad de la métrica, la aplicación y el nodo que informa. Los alias de stacks remotos se resuelven a partir de los despliegues de stack y el registro de nodos; un nombre de aplicación coincidente en otra máquina no se incluye. Los totales por aplicación son el valor predeterminado; las líneas de procesos hijos son opcionales y no deben sumarse a los totales del proceso padre.

- Seleccione un chip de serie con el puntero o el teclado para ocultarlo o mostrarlo, y compare directamente fuentes etiquetadas de CPU y memoria (incluidas lecturas compactas accesibles en pantallas móviles).
- **Datos** abre una tabla desplazable con el teclado con el último valor, la media, el pico, el recuento de muestras y la hora de la última muestra. La media y el pico describen los intervalos devueltos, no los extremos brutos a nivel de evento.
- Los intervalos faltantes interrumpen la línea. Una ventana vacía y una consulta fallida tienen estados diferentes; las actualizaciones fallidas conservan el gráfico anterior con una advertencia visible.
- **En vivo** controla el sondeo cada 10 segundos. La actualización manual sigue disponible. Cambiar el ámbito o la ventana carga esa selección una vez incluso cuando En vivo está en pausa.
- La ingesta de registros es explícitamente de ámbito de demonio completo. El panel opcional **Almacén de registros** muestra los recuentos acumulados para todos los proyectos, con independencia de la ventana de tiempo seleccionada. Su exploración del almacén se ejecuta solo mientras está expandido, como máximo una vez por minuto automáticamente.
- Los administradores con `OmnitronTelemetry.previewReset` y `OmnitronTelemetry.resetHistory` pueden abrir **Restablecer historial** desde **Métricas** para previsualizar y truncar el historial de métricas del controlador (`RESET METRICS` o `RESET BOTH` en `ReviewDialog`), con **Comprobar registro de auditoría** disponible si se desconoce la respuesta.

Use [Constructor de paneles](#dashboard-builder) en cualquiera de los espacios de trabajo para componer paneles. **Métricas** y **Constructor de paneles** comparten un único lector de historial, por lo que cambiar el intervalo de tiempo no vuelve a obtener el inventario de procesos, los recuentos de registros ni el estado del almacenamiento.

### Topología {#topology}

La acción **Espacio de trabajo** abre el [editor de destinos](./topology.md): borradores versionados, validación de ubicación, el panel **Capacidad de réplicas** (con **Agregar réplicas al borrador** cuando se declara `capacity` del stack), evidencia de conexiones y aceptación revisada. Los destinos aceptados están separados de la configuración de despliegue y reinicio; el editor no ejecuta migraciones en tiempo de ejecución.

`/topology` es un diagrama de despliegue construido a partir de `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` y `OmnitronInfra.listContainers`. Muestra las máquinas, las aplicaciones, los servicios aprovisionados y la puerta de enlace del stack seleccionado. Las aristas representan la propiedad o las dependencias declaradas de los servicios, no el tráfico de red observado. Una lectura incompleta se etiqueta explícitamente.

El grafo se abre a una escala legible (100 % cuando cabe una tarjeta), en lugar de reducir cada despliegue para ajustarlo a la ventana. Las tarjetas compactas de Prism muestran un nombre, un estado y lecturas clave; las listas de procesos, los identificadores de imagen y la configuración completa permanecen en el inspector. Los grafos de dependencias usan carriles de consumidor y proveedor con un canal de enrutamiento claro; en pantallas estrechas pasan a una sola columna. Los grafos sin evidencia de dependencias usan una cuadrícula compacta. El inspector de Conexiones explica la evidencia de cada enlace.

La barra de herramientas proporciona búsqueda de nodos, vistas de grafo y lista, zoom, bloqueo de ubicación, pantalla completa y actualización. **Ajustar grafo** muestra todos los nodos. Haga clic en el porcentaje para volver a una escala legible. Arrastre el lienzo para desplazarlo, pellizque para hacer zoom o mantenga pulsada Ctrl/Command mientras desplaza la rueda para hacer zoom. Cuando el lienzo tiene el foco, las teclas de flecha desplazan la vista, `+` y `-` ajustan el zoom, `0` ajusta el grafo y `1` restaura una vista legible. El minimapa tiene un margen interior alrededor de su área visible y aparece cuando el lienzo tiene espacio suficiente, incluso cuando hay un inspector abierto.

Arrastre una tarjeta para reposicionarla. Una tarjeta con el foco se mueve con las teclas de flecha. Mantenga pulsada Mayús para moverla más lejos. **Bloquear posiciones de nodos** evita movimientos accidentales. Las ubicaciones persisten entre sondeos y recargas en este navegador para el proyecto y el stack seleccionados. **Organizar nodos** borra esas ubicaciones y restaura el diseño adaptable. Buscar o seleccionar un nodo lo sitúa a la vista a una escala legible. Mover una tarjeta cambia únicamente su posición en el mapa.

Los enlaces declarados usan puertos distintos y se curvan alrededor de las tarjetas intermedias. Las dependencias compartidas usan pistas separadas. Las conexiones entre tarjetas de la misma columna utilizan el espacio libre junto a ellas. Los lienzos anchos colocan los grupos de despliegue lado a lado. Las pantallas estrechas presentan una columna. Seleccione un nodo para resaltar sus enlaces inmediatos o elija **Enfocar enlaces** para aislarlos. Abra **Conexiones** para ver la evidencia registrada. Si una tarjeta bloquea una ruta, su relación sigue disponible en esta lista.

Al seleccionar un nodo se abre un inspector junto al grafo en ventanas anchas y una hoja modal en ventanas estrechas. Las pestañas de Prism ofrecen la vista general, conexiones, configuración, métricas y registros disponibles. El historial de CPU y memoria para las aplicaciones locales proviene del servicio de métricas, no de muestras inventadas al abrir el panel lateral. Las lecturas se actualizan con el sondeo; cambiar el ámbito borra la selección anterior. La capacidad desconocida del host no se representa como un indicador. Los controles locales del ciclo de vida siguen los permisos de Console; las aplicaciones remotas siguen gestionándose a través de su stack propietario.

### Contenedores {#containers}

`/containers` en el espacio de trabajo de Omnitron muestra el inventario de Docker de este controlador, incluidos los contenedores del plano de control y los no asignados. En un proyecto, **Todos los stacks** muestra los contenedores locales pertenecientes a ese proyecto y enlaza con sus stacks remotos. Una selección de stack local restringe la tabla a sus etiquetas de propiedad registradas. **Total local** cuenta las filas en ese ámbito.

Al seleccionar un stack remoto o de clúster se muestra la infraestructura de solo lectura agrupada por nodo, con las mismas observaciones que en la página de detalles del stack. Cada fila disponible muestra el servicio y el contenedor, con sus puertos informados, ciclo de vida, salud y configuración. Un nodo puede informar de un inventario vacío. Un inventario no disponible muestra su cobertura y cualquier motivo informado. Expanda **Servicios configurados** para inspeccionar declaraciones cuyo estado en tiempo de ejecución aún no se ha observado.

El acceso directo carga las ubicaciones de stack faltantes a través del almacén compartido de proyectos. Las ubicaciones desconocidas muestran un estado de carga; las lecturas fallidas explican el fallo y ofrecen Reintentar. La página nunca trata los metadatos de stack no disponibles como prueba de que no existan stacks remotos. La barra de estado controla la actualización continua y los lectores concurrentes comparten una sola solicitud.

El inventario muestra el estado observado, la imagen, la salud, los puertos publicados y el ámbito. **No informado** no establece la salud, y **No listo** inspecciona la última sonda nativa del contenedor (`probeIssue`) con independencia de la salud agregada de Docker. Abra **Comprobar espacio** para inspeccionar los márgenes de volumen del host, los límites de escritura de MinIO (con protecciones de instantáneas caducadas para que no puedan reutilizarse estimaciones obsoletas) y las reservas de lotes de almacenamiento activas o pausadas. Inspeccione los registros desde una fila. Iniciar, detener, eliminar y cargar registros vinculan cada mutación al ID exacto de Docker del contenedor revisado (`expectedContainerId`), muestran el progreso en el contenedor afectado, reconcilian respuestas no confirmadas entre actualizaciones y evitan acciones duplicadas concurrentes para que un clic obsoleto no pueda actuar sobre un contenedor recreado. Después de una solicitud de ciclo de vida, Console actualiza el inventario observado antes de habilitar otra acción. Un tiempo de espera agotado o un RPC desconectado significa que el acuse de recibo no está disponible: es posible que la operación ya se haya completado. Console muestra esa incertidumbre y nunca vuelve a ejecutar la mutación automáticamente. Si la actualización también falla, la tabla conserva el último inventario con un error de lectura separado; inspeccione el estado actual antes de reintentar. Otros fallos conservan su motivo informado. Las acciones de ciclo de vida siguen obedeciendo los roles y la propiedad. Un indicador **Solo lectura** explica las restricciones de clúster o plataforma; enfóquelo para inspeccionar el motivo.

### Despliegues {#deployments}

Abre **Despliegues** en el espacio de trabajo del sistema para ver las transferencias y los inicios registrados entre proyectos. Selecciona un proyecto o un stack para filtrar la tabla. Un stack registrado con un propietario conocido enlaza al stack de ese proyecto. Abre **Stacks** para inspeccionar su estado actual, **Releases** para seleccionar una compilación o **Auditoría** para ver el historial completo de eventos.

La tabla predeterminada muestra el último inicio registrado por stack, incluyendo su origen, actor y release cuando se hayan registrado. No demuestra lo que se está ejecutando en este momento. La tabla separada de aplicaciones heredadas conserva registros más antiguos, cuyas etiquetas de versión solicitadas y estados de éxito no establecieron un despliegue de artefacto. Su antigua ruta de mutación está deshabilitada tanto en RPC como en Console; utiliza el flujo de trabajo de release/stack para desplegar o volver a una release anterior.

Las observaciones de transferencia siguen al proyecto y stack seleccionados, incluidas las configuraciones importadas. Cada fila muestra el nodo, la aplicación, la última fase y el mensaje de diagnóstico. **Detalles de transferencia** expone el ID de operación, la hora de observación y cualquier ID de release. Una observación obsoleta o interrumpida indica que la finalización es desconocida. Los controladores anteriores pueden devolver observaciones sin atribución, las cuales tienen una lista expandible independiente. La página solicita únicamente las vistas permitidas para el usuario actual. La CLI expone las mismas observaciones a través de `omnitron stack progress`.

### Alertas {#alerts}

Abre **Alertas** en la navegación global para ver las alertas de todos los espacios de trabajo. Cuando la barra de estado muestre un recuento de alertas activadas, selecciónalo para ir directamente a **Alertas activas** en `/alerts#firing`. Esto también funciona desde un espacio de trabajo de proyecto. El enlace de la barra de estado requiere permiso para leer el resumen de alertas, las alertas activas y las reglas.

Las notificaciones de escritorio y de sonido utilizan el permiso de lectura de alertas activas. La primera lectura exitosa registra lo que ya se está activando. Las alertas posteriores con una gravedad igual o superior a la seleccionada en **Configuración** pueden notificarte desde cualquier página, incluida una pestaña en segundo plano. Revocar el acceso o cerrar sesión descarta las lecturas pendientes. Una sesión recién autorizada comienza con su propia lista de alertas activas.

La lista activa muestra hasta las 100 alertas activadas más recientes, con su gravedad, mensaje y hora de activación. Una alerta reconocida permanece en la lista hasta que se resuelve. Si las alertas desaparecen antes de que abras el enlace, la sección indica que no hay alertas activas. Reconocer una alerta y editar su regla requieren cada uno el permiso correspondiente; las actualizaciones y eliminaciones de reglas pasan un valor optimista `expectedRevision` para que las ediciones concurrentes fallen de forma limpia en lugar de sobrescribirse silenciosamente entre sí.

Un panel unificado de **Notificaciones** (construido con `NotificationCenter` de Prism) combina las notificaciones de alertas y flujos en un solo feed y sincroniza los acuses de lectura privados por cuenta entre pestañas mediante `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` y el evento push `daemon.inbox_changed`. Los diálogos de revisión utilizan `ReviewDialog` de Prism para que los encabezados y las acciones de confirmación permanezcan visibles al desplazarse por inventarios largos.

### Pipelines {#pipelines}

Abre **Pipelines** para editar definiciones y **Ejecuciones** para inspeccionar los pasos de una ejecución registrada. El espacio de trabajo seleccionado filtra las definiciones por sus destinos actuales y las ejecuciones por los destinos guardados en el momento de la admisión; puedes buscar ejecuciones directamente e inspeccionar el nombre original de automatización de cada ejecución junto con su ámbito de destino. Una definición con destinos en varios stacks aparece en cada espacio de trabajo coincidente. Un recibo heredado que solo incluye un proyecto aparece bajo **Todos los stacks** para ese proyecto. Desde una ejecución interrumpida, utiliza **Inspeccionar recibos remotos** para comprobar el destino o **Continuar con los pasos restantes** para reanudar el trabajo revisado.

### Trazas {#traces}

`/traces` es el visor de trazas distribuidas con ámbito de sistema respaldado por `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` y `OmnitronTraces.getServiceMap`. Navegar desde el `traceId` de una entrada de registro abre y carga directamente las trazas coincidentes en una sola consulta manteniendo el contexto de navegación. Tanto la RPC de lista como la del mapa de servicios se ejecutan en paralelo mediante `Promise.allSettled` en un sondeo cada 15 segundos (con actualización manual mediante el botón de la barra de herramientas o `R`), de modo que un fallo en un endpoint muestra una advertencia sin dejar en blanco la otra vista.

Filtra la lista de trazas recientes (hasta 50 trazas coincidentes, paginadas mediante `AdminDataTable`) por **Servicio**, **Operación** y **Duración mínima (ms)**, o restablece todos los filtros con un solo clic. Al expandir una fila de traza se abre su jerarquía **SpanWaterfall**, que muestra el servicio de cada span, la operación, la barra de línea de tiempo relativa, la duración y la etiqueta de estado `ok` / `error`. Junto a la lista, **Mapa de servicios** tabula los recuentos de llamadas de origen a destino, la latencia promedio y el porcentaje de error (resaltado cuando la tasa de error supera el 5 %).

### Nodos {#nodes}

`/nodes` — inventario de nodos de la flota. Por cada nodo:
- Estado, nombre de host y marca de tiempo de última actividad.
- Barra de tiempo de actividad (90 días con segmentos verdes, amarillos y rojos, respaldada por `getUptimeBar`).
- La hora de la última comprobación de estado registrada se actualiza junto con el estado del nodo, de forma independiente a la agregación histórica más lenta. Si la lectura del historial no está disponible, se mantiene la última evidencia y se muestra una advertencia.
- Prueba de conectividad SSH.
- Acciones por nodo: drenar, eliminar y editar.
- Editar el host, el puerto SSH, el usuario o el método de autenticación de un nodo borra cualquier borrador de credencial SSH introducido y bloquea **Guardar** hasta que se seleccione explícitamente una clave de la lista o una contraseña para el nuevo destino; las claves descubiertas nunca se seleccionan automáticamente. Renombrar un nodo mantiene sus credenciales almacenadas. Reemplazar una clave cifrada requiere introducir una nueva frase de contraseña o marcar explícitamente la opción para eliminar la frase de contraseña almacenada. Perder el acceso al descubrimiento de claves borra únicamente los campos de clave y frase de contraseña.
- **Diagnosticar** informa sobre la participación en el clúster, las aplicaciones de nodo en mal estado (haciendo caducar las comprobaciones de disponibilidad obsoletas en lugar de presentar aprobaciones antiguas como actuales) y las operaciones de destinatario anunciadas por ese backend; los filtros de nodos en mal estado mantienen el foco mientras se investigan los diagnósticos con ámbito específico. La falta de evidencia de participación de un demonio anterior se muestra como desconocida.

En **Nodos → Actualizaciones gestionadas de backends**, un administrador elige la compilación y el orden de los servidores. **Preparar desde el catálogo del controlador** distribuye un entorno de ejecución sellado coincidente a cada servidor. La preparación devuelve un enlace de inmediato y muestra el progreso de la calificación. Revisa el candidato, el propietario y el destino de reversión de cada servidor antes de elegir **Aplicar plan revisado**. Los observadores pueden volver a abrir el recibo para ver qué se completó y dónde se detuvo la ejecución. Consulta la [guía de traspaso de flota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) para obtener detalles sobre la preparación de artefactos, los comandos de la CLI y la recuperación.

### Copias de seguridad {#backups}

Abre **Infraestructura → Copias de seguridad** (`/backups`, ámbito del sistema) para inspeccionar la cobertura de copias de seguridad, los registros de archivo y los recibos de operaciones sin ejecutar mutaciones. La página requiere al menos uno de `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` u `OmnitronBackups.listOperations`. Tanto **Copias de seguridad** (`/backups?tab=archives|operations`) como **Configuración** (`/settings?tab=sessions|security|notifications`) admiten URLs con `?tab=` aptas para marcadores, historial de Atrás/Adelante del navegador y respaldo según permisos; **Configuración** carga las sesiones activas bajo demanda. Cada pestaña se carga de forma independiente al abrirse con un botón manual de **Actualizar** y oculta las filas anteriores si falla una lectura:

- **Cobertura** (`getBackupStatus`): advertencias de pausa de admisión o de operaciones sin confirmar, programaciones configuradas (próxima ejecución, resultado de la última pasada, fallos, recuentos omitidos y excluidos), exclusiones programadas y cobertura por stack.
- **Archivos** (`listBackups`): tabla con búsqueda por origen, base de datos, bucket o ID de archivo con fecha UTC y tamaño, señalando explícitamente orígenes heredados sin registrar y el alcance del cuerpo del objeto.
- **Operaciones** (`listOperations`): recibos de copia de seguridad y restauración pendientes y revisados, incluidos los ID de operación y los estados `Reviewed · outcome still unknown`.

Los registros de archivo y los nombres de programación mostrados provienen del índice del controlador; no verifican la accesibilidad del destino ni demuestran la disponibilidad para restaurar. Usa [`omnitron backup`](./cli.md#backups) para mutaciones y recuperación operativa.

### Proyectos {#projects}

`/projects` es el registro de proyectos con ámbito de sistema, actualizado cada 15 segundos mientras la pestaña está visible y reflejado en el selector de espacio de trabajo de la cabecera. Busca proyectos registrados por nombre o ruta; cada tarjeta muestra el nombre visible y el identificador de registro del proyecto, el recuento de stacks activos frente al total registrado (separando las fuentes de configuración principales de las importadas), la ruta absoluta del directorio, los stacks habilitados y la antigüedad del registro; al seleccionar la tarjeta se abre el espacio de trabajo de ese proyecto. Las ediciones de registro protegen contra revisiones obsoletas cuando los metadatos del proyecto cambian de forma concurrente.

Las acciones disponibles siguen los permisos de `OmnitronProject`:

- **Crear proyecto** (`reviewProjectCreation` y `createProject`) — genera la estructura inicial de un proyecto revisado.
- **Agregar proyecto existente** (`addProject`) — registra un directorio de repositorio existente que contiene una configuración de Omnitron (después de previsualizar con `omnitron init --existing --check`).
- **Importar stacks** (`importConfiguration`) — adjunta configuraciones de stacks en subdirectorios al proyecto seleccionado.
- **Configuración del proyecto** (`updateProject`) — actualiza la ruta del repositorio registrado y enumera las configuraciones de stacks adjuntas.
- **Eliminar registro** (`removeProject`) — da de baja el registro del proyecto sin eliminar ningún archivo ni recurso retenido en el disco, mostrando los motivos de bloqueo (incluido `runningStacks > 0`) cuando la eliminación está bloqueada.

### Sistema {#system}

Abre `/system` para inspeccionar el host que ejecuta un daemon. **Host** selecciona el daemon conectado o un nodo registrado de la malla cuando tu rol permite lecturas remotas. El nodo seleccionado y la pestaña de detalle figuran en la URL. Cada lectura identifica el host que reporta, la hora de recopilación y la duración. **Live** realiza sondeos cada cinco segundos mientras la pestaña está visible. Páusalo para comparar cifras o usa **Refresh system snapshot** para obtener una sola observación.

En Omnitron 0.4.15, **Inspect storage** abre las lecturas de hardware cuando el host seleccionado reporta un fallo. En la pestaña **Storage**, el estado del hardware y la capacidad del sistema de archivos permanecen visibles de forma independiente. Puedes ver cuántos miembros del espejo están sincronizados incluso cuando un sistema de archivos tiene amplio espacio libre. Consulta [Diagnosticar un espejo degradado](diagnostics.md#host-storage-health).

El controlador solicita al nodo seleccionado su propia instantánea a través de la malla autenticada. Ambos extremos deben admitir esta lectura. Si un nodo más antiguo rechaza la credencial de la malla, la página indica el nombre del nodo y el permiso que se debe verificar. Un visor puede seleccionar un nodo. La credencial del nodo solo puede responder por su propio host.

La carga de CPU, la memoria comprometida, el punto de montaje más lleno y el rendimiento de red comparten un resumen compacto. **Overview** incluye el tiempo de actividad del host y del daemon, la memoria del proceso, la compilación reportada y la carga por núcleo expandible. **Storage** enumera todos los puntos de montaje reportados por utilización junto con sus bytes disponibles. **Network** enumera las interfaces externas reportadas con ambas familias IP y la velocidad de enlace. En los pares actualizados, la tasa agrega las interfaces externas activas una vez que hay muestras disponibles. Los pares más antiguos reportan su alcance original de muestreo de red.

Una instantánea parcial nombra cada recopilador faltante y su motivo. Un par no disponible conserva su última observación junto con una advertencia. Cambiar de host borra la lectura anterior. Una instantánea con más de 15 segundos de antigüedad se marca como obsoleta. Un reloj remoto adelantado más de 15 segundos se reporta por separado. La CLI y los agentes pueden obtener la misma instantánea con `omnitron --json system --node <id>`.

### Constructor de paneles {#dashboard-builder}

Abre `/dashboard-builder`, selecciona un panel y luego elige **Edit layout**. **Add panel** te permite elegir recuentos de aplicaciones y totales de recursos, historial retenido de CPU o memoria, fallos y reinicios, tiempo de ejecución del controlador o alertas activas. Configura el título, el ancho y, de forma opcional, el nombre exacto de la aplicación. Un panel de aplicación sigue al proyecto y al stack seleccionados. Los paneles del controlador identifican su alcance de forma explícita.

Usa las opciones de un panel para editarlo, moverlo hacia adelante o hacia atrás (incluidos movimientos directos con el teclado con protección frente a conflictos por ediciones concurrentes del diseño) o eliminarlo. Estas acciones funcionan desde el teclado. Las tarjetas se reorganizan en una sola columna en pantallas estrechas. La acción **Data** de un gráfico abre las observaciones exactas en las que se basa. Los gráficos históricos usan muestras retenidas con sus marcas de tiempo originales. Las muestras faltantes dejan huecos. Una fuente no disponible o un permiso faltante aparece en el panel afectado. Una solicitud de alertas fallida no puede convertirse en un recuento de cero.

Con **Live** en pausa, seleccionar otra fuente de datos o ventana de historial la lee una sola vez. **Refresh** solicita otra observación.

**Dashboard options → Settings** cambia el nombre, el intervalo de actualización y la ventana de historial. **New dashboard** inicia un tablero vacío. **Duplicate** crea un diseño independiente. **Export layout** e **Import layout** transfieren JSON versionado entre navegadores. Las importaciones validan el diseño y crean un panel independiente. Las ediciones de diseño se guardan en este navegador. Si el almacenamiento rechaza una escritura, exporta el diseño de la sesión antes de cerrar. El documento contiene definiciones de paneles y filtros. Las mediciones y los permisos provienen de la Console receptora.

### Configuración {#settings}

`/settings` utiliza cuatro pestañas de Prism para la cuenta con sesión iniciada y las preferencias de alertas locales del navegador:

- **General** — muestra el perfil de la cuenta actual (nombre de usuario, nombre para mostrar, rol, ID de usuario) junto con la tarjeta **Backend runtime** (`BackendRuntimeCard`).
- **Security** — cambio de contraseña de autoservicio validado en el cliente con `consolePasswordError` antes de llamar a `OmnitronAuth.changePassword`.
- **Sessions** — enumera las sesiones activas obtenidas de `OmnitronAuth.getActiveSessions`, marca la sesión `current`, revoca sesiones individuales que no son la actual mediante `OmnitronAuth.signOut` y ofrece **Revoke All Others** cuando hay más de otra sesión activa.
- **Notifications** — interruptores locales del navegador (`localStorage`) para notificaciones de escritorio (solicitando permiso de `Notification` del navegador al activarse), alertas sonoras y el umbral mínimo de gravedad (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

La selección de tema (**Light**, **Dark**, **Use system theme**) se encuentra en el menú **Account** del encabezado en lugar de en una pestaña separada de Configuración.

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

La aplicación web utiliza los tres roles humanos del daemon (`viewer`, `operator`, `admin`) mediante `OmnitronAccess.describe()`. La respuesta se construye a partir de los decoradores RPC activos y las reglas de autorización. No existe una matriz de roles mantenida de forma independiente en el navegador.

| Superficie | Comportamiento |
| --- | --- |
| Navegación y páginas protegidas | Se muestran solo cuando se concede el método de lectura subyacente (`/audit` requiere tanto `OmnitronAudit.available` como `OmnitronAudit.list`; `/pipelines` del proyecto requiere `OmnitronPipelines.listWorkspace`; `/backups` requiere cualquier concesión de lectura de `OmnitronBackups`) |
| Controles de mutación y diálogos | Se ocultan cuando falta la capacidad RPC correspondiente |
| Acceso | Muestra las concesiones de métodos de la cuenta actual; los controles de cuenta de administrador requieren sus propias concesiones |
| Espacio de trabajo SSH | Solo para administradores, con comprobaciones en vivo de sesión y titularidad en cada operación |
| Configuración | Preferencias de cuenta y sesión actuales y cambios de contraseña |

`useAccess()` y `Can` consumen capacidades tipadas `service.method`; `AccessBoundary` utiliza la entrada de autenticación solo de guarda de Prism. Una verificación faltante o fallida no concede nada. El daemon aplica de forma independiente cada solicitud. Consulta [Acceso a la Console](./access.md) para conocer los límites y puntos de extensión.

## Flujo de eventos en tiempo real {#real-time-event-flow}

La aplicación web utiliza `OmnitronEvents` para las actualizaciones en vivo:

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

Los canales se validan contra `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, etc.; los nombres desconocidos devuelven `400 Bad Request`), y `unsubscribe()` no recibe argumentos porque libera la suscripción del par que realiza la llamada. La Console utiliza dos transportes para una misma API de Netron. Las llamadas tipadas como `OmnitronLogs.queryLogs` y `OmnitronNodes.getKernelRollout` utilizan el transporte HTTP bajo `/netron/` (distinguiendo las caídas ambiguas de transporte de los fallos confirmados mediante `isLostRpcAcknowledgement` de `@omnitron-dev/omnitron/dto/services`). Los eventos push utilizan el transporte WebSocket en `/ws`. El navegador autentica su par Netron y se suscribe mediante `OmnitronEvents`.

La aplicación web se suscribe a través de un único `DaemonWsClient` (`src/netron/ws-client.ts`) que alimenta el almacén compartido en tiempo real. La barra de estado mantiene una suscripción durante toda la sesión autenticada en la Console, incluida la entrada directa en Access, Files o Terminal. Las suscripciones de página comparten la misma conexión; salir de una página no desconecta la barra de estado.

**Live** significa que tanto la autenticación como la suscripción a eventos se han completado correctamente. **Polling** significa que el envío push no está disponible y un sondeo acotado proporciona las actualizaciones. Liberar el último consumidor restablece el estado de conexión de inmediato; una página previamente conectada no puede dejar atrás un indicador Live obsoleto. El cierre de sesión y las sesiones revocadas cierran sus suscripciones. Estas reglas se aplican a todos los roles autorizados.

## Modos de compilación / ejecución {#build--run-modes}

### Modo de desarrollo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

El cliente RPC utiliza una `baseUrl` relativa, por lo que el servidor de desarrollo de Vite actúa como proxy hacia el daemon (consulta `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP del daemon) y `/ws` → el transporte WebSocket de Netron del daemon en `:9802`. El daemon ya debe estar en ejecución (`omnitron up`).

El servidor de desarrollo se sitúa deliberadamente en el `9810`, fuera del rango `9800`–`9803`. Antes solicitaba el `9802` —el puerto WebSocket del daemon—, por lo que no podía iniciarse mientras estaba en ejecución el daemon con el que debía comunicarse, y su propio proxy `/ws` apuntaba hacia sí mismo. Inicia sesión con la misma cuenta que usas frente a la compilación de producción: la migración `001_initial_schema` crea un único usuario inicial `admin` con contraseña `admin` en el primer arranque del daemon, y la contraseña debe cambiarse en Settings → Security antes de cualquier exposición externa. El arranque de la Console recurre a loopback mientras esta credencial inicial siga en uso. Un maestro rechaza el registro público TCP/HTTP/WebSocket hasta que la comprobación de credenciales confirma que la credencial inicial ya no se acepta; una comprobación no disponible también rechaza la publicación.

### Compilación de producción {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

El paquete compilado se genera en `webapp/dist/`. El daemon **no** lo sirve directamente: `omnitron webapp start` lanza un contenedor `omnitron-nginx` que monta `dist/`, lo sirve en `:9800` y hace proxy inverso de `/netron/*` al listener HTTP del daemon (`:9801`) y de `/ws` a su transporte WebSocket (`:9802`).

Un contenedor nginx en ejecución puede leer este directorio directamente. Para validar mientras la Console está atendiendo tráfico, utiliza la [compilación aislada](#publishing-console-updates) desde la raíz del repositorio de Omni. El directorio de salida debe ser nuevo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Activa el backend y el frontend juntos cuando un cambio añade servicios RPC. `OmnitronAccess` y `OmnitronTerminal` se registran durante el arranque del maestro; copiar los recursos del navegador no puede activarlos. Planifica el reinicio del daemon en torno a las cargas de trabajo supervisadas, verifica los nuevos servicios mediante la CLI y luego cambia los recursos servidos. Mantén disponible el frontend anterior para una reversión.

Antes del reinicio, registra el estado de cada aplicación y el estado de sus procesos hijos, no solo el recuento agregado en línea. Comprueba que los ejecutables nativos sigan existiendo, que el grafo de dependencias instalado resuelva la instancia de Titan prevista y que pasen las comprobaciones de tiempo de ejecución inmutable. Los procesos de larga duración pueden seguir saludables después de que sus dependencias en disco se hayan vuelto incompatibles con un inicio limpio.

Conserva el backend anterior, el frontend, la configuración, una instantánea coherente de la base de datos, los archivos de bloqueo y los artefactos reales de dependencias. Una revisión del código fuente o un manifiesto de hashes por sí solos no pueden reconstruir un entorno de ejecución enlazado para desarrollo sin archivar. No reemplaces el hash de integridad antiguo de un experimento para admitir nuevas dependencias; registra una continuación distinta y conserva sus resultados anteriores.

Tras la activación, verifica los permisos efectivos con `omnitron access show`, compara cada proceso que estaba en ejecución con la línea base y comprueba la salud de las aplicaciones además del estado de los procesos. Prueba las vistas de administrador, operador y visor, la revocación de sesiones y una conexión SSH verificada de forma independiente. Comprueba que los cambios de confianza y los eventos del ciclo de vida de la terminal aparezcan en Audit. Elimina las cuentas de prueba temporales y cierra los shells de prueba después de la verificación.

### Abrir la aplicación web {#open-the-webapp}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia el contenedor `omnitron-nginx` que sirve los archivos estáticos y la puerta de enlace (`-f`/`--force` lo vuelve a crear) |
| `omnitron webapp stop` | Detiene y elimina el contenedor nginx |
| `omnitron webapp status` | Informa si el contenedor de la consola está en ejecución / saludable |
| `omnitron webapp open` | Abre la aplicación web en ejecución en el navegador del sistema (la inicia primero si está detenida) |

Todos los comandos del ciclo de vida de la Console admiten `--json` con un único resultado estructurado y sin texto de progreso. Un paso posterior fallido tras un arranque exitoso se reporta como `outcome: "applied"`, en lugar de dar a entender que la Console volvió a detenerse. Usa `omnitron --json webapp status` para inspeccionar el estado observado del contenedor; consulta [Salida de la CLI y resultados del ciclo de vida](./cli.md#webapp-console-ui).

## Selector de proyecto {#project-switcher}

El encabezado muestra el espacio de trabajo indicado por la URL actual. Usa el menú de espacios de trabajo para volver a un proyecto. Al abrir un enlace a otro proyecto, accederás al propietario del recurso, incluso en una nueva pestaña. El botón Atrás del navegador vuelve a la dirección anterior y a su filtro de pila.

## Datos vacíos y no disponibles {#empty--error-states}

Un inventario completado con cero entradas muestra un estado vacío. Un error de lectura inicial muestra el error y una acción para reintentar. Cuando una actualización falla después de un éxito previo, las páginas que conservan la última observación la etiquetan como obsoleta. Una denegación de acceso borra las lecturas protegidas en la vista afectada. Una respuesta tardía de la vista anterior no puede volver a poblarla. Comprueba el espacio de trabajo actual y los permisos antes de reintentar.

## Características de rendimiento {#performance-characteristics}

- **División de código** — cada página se carga con `React.lazy`.
- **HMR** — Vite + SWC; instantáneo en desarrollo.
- **Sondeo y notificaciones push** — las páginas realizan sondeos al demonio en intervalos regulares y el almacén compartido en tiempo real de `zustand` aplica los eventos enviados; no hay capa de caché de TanStack/React Query. `usePolledResource` y `usePollingEffect` vinculan el sondeo en `useLayoutEffect` (actualizando las referencias de callback solo después de renderizados confirmados) para que `<Suspense>` de React desconecte los temporizadores y pause las lecturas en segundo plano mientras una vista está suspendida u oculta, y los lectores de inventario montados sigan disponibles durante los sondeos en fase de diseño.
- **WebSocket** para suscriptores de `OmnitronEvents` — un socket `DaemonWsClient` por pestaña.

## Añadir una nueva página {#adding-a-new-page}

1. Coloca la página bajo `src/pages/` y registra su ruta diferida en `src/routes/index.tsx`.
2. Declara el alcance de sistema o proyecto de la página, los permisos RPC requeridos y la compatibilidad con el filtro de pila en `src/routes/navigation.tsx`. La barra lateral, la paleta de comandos y el guardián de rutas leen la misma definición. Usa el constructor compartido de URL de espacio de trabajo para los enlaces a recursos.
3. Realiza las lecturas a través del servicio tipado de Netron en `src/netron/client.ts`. Reutiliza el inventario compartido para datos de proyecto y `usePolledResource` para lecturas que se actualizan de forma independiente.
4. Prueba el acceso directo, los cambios de espacio de trabajo y el rol con menores privilegios que puede usar la página.

## Antipatrones {#anti-patterns}

- **Almacenar secretos en `localStorage`.** Usa únicamente el token de autenticación; para los secretos reales, `OmnitronSecrets` del demonio es el lugar adecuado.
- **Realizar sondeos en lugar de suscribirse.** Cuando `OmnitronEvents` ya emite el cambio, úsalo; le ahorra al demonio muchos viajes de ida y vuelta RPC.
- **Omitir `AuthGuard`.** Toda ruta protegida debe situarse bajo el contenedor `<AuthGuard>`; las comprobaciones de autenticación improvisadas por página terminan divergiendo.
- **Llamar directamente al demonio con `fetch`.** Usa los proxies de servicio tipados de `src/netron/client.ts` — transportan el token portador y te ofrecen tipado de extremo a extremo a partir de los DTO del demonio.

## Administración de SSH y roles {#ssh-and-role-administration}

[Espacio de trabajo SSH](./terminal.md) ofrece pestañas de terminal independientes, vista dividida, búsqueda, revisión de pegado y un ciclo de vida compartido entre CLI y backend a través de Xec. Se carga de forma diferida y permanece montado entre navegaciones tras su primer uso.

[Acceso](./access.md) muestra la política del demonio en ejecución a cada rol humano. Los administradores pueden crear cuentas, cambiar roles y revocar sesiones. Los cambios de cuenta y sus filas de auditoría se confirman juntos; las consultas al directorio de cuentas nunca devuelven hashes de contraseñas ni secretos de segundo factor.

## Navegación compacta y desplazamiento {#compact-navigation-and-scrolling}

Las páginas de Console usan una única ruta de migas de pan para la ubicación y la navegación. Un encabezado oculto de nivel uno y el título de la pestaña del navegador conservan el nombre de la página por accesibilidad. Las migas superiores usan enrutamiento del lado del cliente, de modo que navegar entre secciones preserva los espacios de trabajo montados y sus sesiones SSH. Las acciones de página permanecen junto a la ruta de migas; los encabezados de contenido siguen identificando tarjetas y subsecciones.

El elemento activo de la barra lateral identifica la sección propietaria del recurso abierto. Las migas de pan superiores enlazan a inventarios que el operador puede leer. El botón Atrás del navegador restaura la página de origen con su espacio de trabajo y filtro originales.

El armazón de la aplicación ocupa el área visible disponible. Su encabezado, navegación y barra de estado permanecen dentro de la ventana, mientras que las páginas ordinarias se desplazan en la región principal. Los paneles SSH y el lienzo de topología gestionan su propio desplazamiento interno. La barra de estado oculta progresivamente los detalles secundarios en pantallas estrechas, manteniendo la conexión y el estado de salud de la aplicación. Los tokens de tema de Prism proporcionan los colores de fondo, texto, cursor y selección del terminal.


### Retroalimentación de operaciones {#feedback-for-operations}

Las acciones iniciadas por el usuario responden de inmediato en su punto de acción. El componente compartido `OperationStatus` de Console muestra el nombre de la operación, el contexto relevante y el tiempo de espera transcurrido; los botones de carga de MUI evitan envíos repetidos. Después de diez segundos, el estado indica explícitamente que sigue esperando confirmación. Son indicadores de espera, no estimaciones de progreso. Los lectores de pantalla reciben el estado de la operación sin actualizaciones habladas cada segundo; se respetan las preferencias de movimiento reducido.

La conexión/cierre de SSH, apertura y guardado de archivos, controles de transferencia, cambios de cuenta y rol, importaciones de pilas, lecturas/planes/cambios de topología, guardado de definiciones de automatización, limpieza de versiones y actualización manual de nodos utilizan esta retroalimentación. Los errores permanecen en el diálogo o espacio de trabajo donde se solicitó la operación. Las mutaciones no se reintentan automáticamente. Un tiempo de espera agotado en la solicitud no debe describirse como prueba de que la operación remota falló o fue cancelada.

Durante una actualización en segundo plano, la vista autorizada actual puede conservar la última lectura exitosa. Una actualización explícita muestra su propio estado de espera. Las transferencias mantienen el progreso de bytes/archivos del demonio; una carga a la espera de publicación no implica finalización por el simple hecho de que se hayan transmitido todos los bytes.

El contrato de diseño para cada nueva acción es el mismo: confirmación inmediata, un estado de espera veraz, un resultado confirmado o un fallo accionable, y detalles bajo demanda. Mantén la retroalimentación principal junto al control iniciador; evita pancartas y diálogos duplicados. La finalización desconocida es un estado distinto, nunca un éxito ni un porcentaje inventado. El foco del teclado y los avisos de estado accesibles forman parte de la acción, no son un modo de interacción adicional.

La CLI y los agentes deben recibir las mismas categorías de resultado e ID de diagnóstico que Console. En HTTP RPC, los errores numéricos estables distinguen entre acceso denegado (403), identidad perdida (401), conflictos (409) y autoridad no disponible (503). Ni un indicador de carga ni una cadena de error en inglés constituyen un contrato de automatización.

### Lectura de un evento de registro expandido {#reading-an-expanded-log-event}

Un evento expandido continúa la fila seleccionada en una sola superficie, con un acento estrecho de nivel y contexto alineado separado por divisores finos. Los mensajes multilínea conservan los saltos de línea y los tokens largos se ajustan dentro del área visible. En ventanas estrechas, el mensaje pasa debajo de la hora, la aplicación y el nivel, y los campos de metadatos se apilan.

**Enter** o **Space** sobre la fila la expande. **Escape** contrae el evento y devuelve el foco al control desplegable. Los campos de aplicación, las horas de evento y captura, el flujo de origen, la traza y las etiquetas permanecen legibles sin abrir una tarjeta JSON. **Evento sin procesar** expone el registro original completo, incluida la secuencia de captura y los metadatos de recepción. **Copiar JSON** copia ese registro e informa de fallos del portapapeles ofreciendo un texto seleccionable alternativo.

### Tablas, filtros y superposiciones {#tables-filters-and-overlays}

Los componentes compartidos de Prism `Table` y `AdminDataTable` contienen el desplazamiento horizontal dentro de `TableViewport`. Enfoca una región de tabla con nombre para desplazarte con el teclado; las filas con `onRowClick` también aceptan Enter y Space sin interceptar enlaces ni botones anidados. La paginación permanece fuera de las filas desplazables y se reorganiza cuando su contenedor es estrecho. `maxHeight` restringe las filas, no la paginación. Console asigna a las tablas operativas anchas un ancho mínimo legible en lugar de comprimir sus columnas dentro de la ventana.

Auditoría es un historial exclusivo para administradores de las acciones del plano de control entre proyectos; el selector de espacio de trabajo no lo acota. Los filtros de recurso, acción y actor son explícitos. Cada fila muestra una marca de tiempo compacta, acción, resultado y actor. Expándela con un clic, Enter o Space para leer la hora exacta, el recurso, el origen y los detalles estructurados mediante el mismo renderizador de campos que los registros de aplicación. Escape contrae los detalles. Los identificadores largos se ajustan dentro de la fila.

Las insignias de actor mantienen la distinción entre **Cliente local** (`omnitron-local`, CLI o MCP admitido mediante el socket Unix privado), **Sistema** (la acción propia del demonio), **Servicio** (otra entidad principal del plano de control) y **Usuario** (una cuenta de Console). La identidad completa almacenada sigue disponible en los detalles; una insignia no inventa un nombre de usuario ni fusiona entidades principales distintas.

**Cargar más antiguos** congela la página visible y sigue el ID de la última entrada. El servidor ordena los empates de marcas de tiempo por ID y compara las marcas de tiempo dentro de PostgreSQL, de modo que la menor precisión de marcas de tiempo en JavaScript no puede omitir registros. **Reanudar** o **Actualizar** vuelve a la página más reciente. Un cursor eliminado requiere actualizar; un historial no disponible no se representa como un registro vacío y saludable. Los detalles estructurados están acotados y las credenciales se censuran tanto al escribir como al leer, incluidos los arreglos anidados de registros anteriores. Los marcadores de posición históricos `[object]` no pueden recuperar información que nunca se almacenó.

Acceso usa un menú compacto de acciones de cuenta, una referencia de roles plegable y una búsqueda de permisos limpiable con un estado explícito de ausencia de coincidencias. Los permisos siguen proviniendo del demonio; la reorganización visual no cambia la política.

Los formularios y menús heredan las anulaciones de MUI de Prism. Los diálogos llenan las áreas visibles pequeñas usando `100dvh`; su contenido se desplaza mientras los botones de acción permanecen accesibles. Las etiquetas largas de menú se ajustan en varias líneas, los pares de formulario se apilan en ventanas pequeñas y las acciones secundarias de cuenta devuelven el foco del teclado a su disparador al cerrarse. Abre un diálogo de confirmación para revisar una operación; el mero hecho de abrir un menú o formulario no la ejecuta.

La selección de espacio de trabajo utiliza el mismo menú de MUI y el mismo espaciado de Prism que las acciones de fila, los controles Select y los menús contextuales. Los grupos de menú tienen un espaciado simétrico en los divisores y el menú se desplaza dentro del área visible como una única región de teclado. Las teclas de flecha se mueven entre los elementos; Inicio/Fin alcanzan sus extremos. **Añadir proyecto** abre el formulario de registro existente y se ofrece únicamente con `OmnitronProject.addProject`; abrir el formulario no registra nada.

Ejecuta todas las pruebas de Console con `pnpm --dir apps/omnitron/webapp test`. Este comando incluye tanto `test/webapp` como las pruebas ubicadas junto al código en `webapp/src` usando los mismos alias que la suite del paquete, incluidos los puntos reales de conexión de nodos de topología.

Console pasa el tema compartido `omnitronTheme` de Prism a `PrismProvider`. El tema proporciona las superficies claras y oscuras, la geometría de los componentes y los estados de interacción.

## Espacio de trabajo de automatización {#automation-workspace}

Los administradores usan **Pipelines** para editar dependencias de tareas, seleccionar destinos de ejecución y revisar una definición exacta antes de iniciar una ejecución. Abre una ejecución registrada para inspeccionar sus pasos y su salida. [Ejecución y recuperación de pipelines](./automation.md)

**Flujos** conecta orígenes, decisiones y salidas. Un administrador puede probar un evento de muestra e inspeccionar un efecto propuesto antes de activar el grafo en el espacio de trabajo seleccionado. [Construir un flujo de eventos](./flows.md)

**Agent Studio** conecta a un operador con un equipo mediante conectores de suscripción locales. En el espacio de trabajo del sistema, una entrevista puede recomendar una plantilla inicial de proyecto. En un espacio de trabajo de proyecto, la conversación pertenece a ese proyecto y puede limitarse a una pila. Los borradores, los archivos adjuntos y los envíos pendientes permanecen aislados en su conversación original, y se rechazan los ID de destino de consulta duplicados. El operador revisa la propuesta. La creación de archivos y el despliegue usan los permisos y el proceso de revisión de sus respectivos servicios. [Probar Agent Studio](./studio.md#try-agent-studio)

## Configuración de observación {#watch-configuration}

Al volver a habilitar la observación, se utiliza la última configuración de arranque o recarga aceptada por el demonio, incluida cualquier configuración seleccionada desde un proyecto registrado. No vuelve a descubrir una configuración no relacionada desde el directorio de trabajo del invocador. Los observadores de compilación para aplicaciones registradas aparecen en el mismo estado de observación que los observadores de archivos clásicos.

Las lecturas de definiciones, las compilaciones iniciales y las recompilaciones por observación resuelven las etiquetas de origen del compilador y los diagnósticos de forma relativa a la entrada de origen. No dependen del directorio de trabajo del proceso controlador. El código fuente de los paquetes del espacio de trabajo se compila bajo la misma política de resolución; los paquetes instalados conservan su identidad de dependencia en tiempo de ejecución.


## Espacio de trabajo de archivos {#file-workspace}

[Archivos](./files.md) proporciona dos ubicaciones de nodo independientes con pestañas, edición de texto con comprobación de versiones y copias duraderas entre nodos. Las pestañas y las vistas de tabla de Prism comparten el shell de Console; CodeMirror se carga únicamente cuando se abre un documento. Las ventanas estrechas conservan ambos paneles detrás de un selector A/B. La exportación predeterminada es `/`, limitada por la autorización de administrador y la cuenta del sistema operativo del demonio; la configuración del nodo puede restringir las raíces, hacerlas de solo lectura o deshabilitar el acceso. Al seleccionar un directorio se exponen modos explícitos de archivo comprimido y de empaquetado y restauración, con formatos sondeados en los nodos elegidos. El progreso de la transferencia distingue entre instantáneas, codificación, bytes de red, restauración y publicación incompleta; los fallos de limpieza conservan una acción de reintento dedicada.


## Contratos de API compartidos {#shared-api-contracts}

Console y la CLI comparten los contratos de transmisión exportados por `@omnitron-dev/omnitron/dto/services`. La cobertura de copias de seguridad, las consultas de auditoría, el estado de salud de los nodos, el progreso de despliegue gradual y el progreso de compilación de versiones se declaran en la capa DTO común; las implementaciones del demonio consumen las mismas definiciones. Las exportaciones existentes de tipos de servicio siguen disponibles por compatibilidad. La verificación de tipos de Console no carga implementaciones del demonio, de base de datos ni de servicios, y una prueba de regresión del grafo del compilador hace cumplir ese límite.

## Publicación de actualizaciones de Console {#publishing-console-updates}

Desde una copia de trabajo del código fuente, `pnpm --filter @omnitron/console build` realiza la verificación de tipos y compila en un directorio temporal antes de publicar. `omnitron webapp build` sigue la misma ruta. Nunca permite que Vite vacíe el directorio que nginx está sirviendo.

Los recursos con hash se admiten antes de reemplazar de forma atómica el nuevo HTML, mientras el directorio montado permanece en su lugar. Las URL existentes no pueden cambiar sus bytes. El publicador conserva al menos tres generaciones y un período de gracia de siete días; la limpieza solo elimina los archivos registrados en su libro de registro de publicaciones cuyos bytes no hayan cambiado. Nunca depura archivos no relacionados. El libro de registro y un bloqueo exclusivo de escritura se encuentran junto a `dist`, fuera de la raíz web. Un publicador terminado abruptamente deja un bloqueo con su PID para su inspección; verifique que el proceso se haya detenido antes de eliminarlo.

El congelador de tiempo de ejecución rechaza cualquier paquete que contenga un directorio `webapp` sin `webapp/dist/index.html`. Incluya Console precompilada completa antes de congelar; un paquete intencionadamente sin interfaz gráfica omite `webapp` por completo. Nunca altere un entorno de ejecución sellado para añadir recursos faltantes: prepare un artefacto completo, verifíquelo y luego actívelo mediante el flujo de trabajo de [transferencia del backend](./backend-handoff.md) y concilie el contenedor de Console con `omnitron webapp start`.

Solo se almacenan en caché las respuestas exitosas de recursos: las URL con hash de contenido son inmutables; los recursos sin hash requieren revalidación después de una hora. Las respuestas fallidas, incluidos los fragmentos faltantes (404), utilizan `Cache-Control: no-store`. Esto evita que un archivo faltante temporalmente mantenga al navegador en una ruta fallida tras la recuperación. Los navegadores que almacenaron en caché dichos fallos de versiones anteriores pueden requerir una recarga forzada.

Una pestaña abierta conserva su compilación cargada. Console compara su identificador de compilación con la versión en `/console-version.json` mediante el [monitor de actualizaciones de Prism](../frontend/prism/components.md#update-notices). Dos avisos ofrecen **Recargar** por motivos distintos.

- **Actualización de Console disponible.** El servidor informó un identificador de compilación diferente.
- **No se pudo cargar esta página.** No se pudo cargar un recurso. Compruebe la conexión antes de asumir que hay una nueva compilación disponible.

Una ruta fallida deja montados los editores y terminales abiertos. Guarde su borrador y revise cualquier operación pendiente antes de elegir **Recargar**. La protección de cambios sin guardar del editor de archivos también se aplica a una recarga explícita. Console no actualiza automáticamente la página ni repite un comando.

Desde la raíz del código fuente de Omni, utilice `pnpm exec xec build-console --out-dir` con un nuevo destino para verificar, empaquetar y sellar una versión candidata. Para publicar desde una copia de trabajo revisada, ejecute el siguiente comando. Este vuelve a compilar y actualiza el directorio `webapp/dist` de dicha copia.

```bash
pnpm exec xec build-console
```

Conserve la copia de trabajo revisada anterior, el bloqueo y los recursos para recuperación. Una actualización exclusiva de Console no reinicia el demonio, las aplicaciones ni los trabajadores de experimentos. La actualización del código del backend sigue siendo una [operación de mantenimiento del demonio](./daemon.md#updating-a-source-runtime) independiente.

Console configura el motor de gráficos utilizado por Prism con los renderizadores de líneas/áreas y barras, leyendas, interacción por teclado, barra de herramientas, exportaciones y anotaciones. Otros consumidores de Prism conservan su motor predeterminado. Agregue importaciones de gráficos adicionales en `src/charts.ts` de Console al introducir otro tipo de gráfico. Los fragmentos de MUI/Emotion conservan el orden de inicialización del código fuente; pruebe la aplicación compilada en un navegador después de cambiar las reglas de fragmentación, no solo comprobando que el empaquetador finalice con un código de salida exitoso.

El conjunto de pruebas de regresión del publicador incluye el reemplazo interrumpido de HTML, recursos de pestañas abiertas existentes, conflictos de URL inmutables y retención acotada. Ejecútelo con `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica en diagnósticos de nodo {#historical-coverage-in-node-diagnostics}

La lectura de replicación separa una cola actual saludable de la cobertura anterior a la existencia de recibos duraderos. Expanda **Historial previo a los recibos · cobertura y brechas** para ver cada rango de origen auditado, las filas verificadas/esperadas, los registros existentes y restaurados, la hora de verificación, la precisión conservada y el historial anterior no disponible. Esto utiliza la misma evidencia que `omnitron node check`; consulte el [procedimiento de recuperación](./cluster.md#history-before-delivery-receipts).

Cuando una recuperación revisada cierra una brecha conocida, la sección desplegable muestra su explicación, la hora de verificación y una fuente de prueba independiente. La auditoría original permanece disponible; ninguna advertencia sin resolver se borra mediante una lectura exitosa de la cola actual.


### Seguimiento de registros en vivo e historial completo {#live-log-tail-and-complete-history}

La tarjeta de aplicación comienza con hasta 200 entradas de registro. Con un cursor, el seguimiento en vivo realiza sondeos a intervalos de dos segundos con una ventana acotada de hasta 50 eventos coincidentes por sondeo y conserva hasta 2000 filas en el navegador. Una ventana llena se marca explícitamente: una ráfaga puede superar lo que muestra el seguimiento en vivo. Utilice un rango de tiempo histórico y paginación para obtener el registro completo retenido en la base de datos, incluidos los eventos que llegan tarde con marcas de tiempo de origen anteriores. Los indicadores de confirmación de captura/diario y base de datos describen el almacenamiento duradero independientemente de esta visualización acotada. Un indicador de ingesta saludable no implica que todas las filas almacenadas estén actualmente en pantalla.


### Versiones y despliegues actuales {#releases-and-current-deployments}

La vista **Estado de despliegue** en Versiones y en los detalles de pila combina el inventario existente del proyecto con el historial de despliegues. Muestra el recuento real de aplicaciones en ejecución/configuradas de cada pila y la accesibilidad de los nodos. El último despliegue registrado aparece fechado y enlazado por separado. El recuento de artefactos almacenados del controlador utiliza el filtro de proyecto seleccionado. Compilar un artefacto no inicia una pila. Los administradores pueden abrir **Versiones → Depurar** para previsualizar la depuración a nivel de proyecto o de todo el sistema (protegiendo las selecciones de pilas activas) y confirmar la eliminación con el resumen SHA-256 `review` revisado de la vista previa.

**Historial: prueba** es una etiqueta histórica neutral. **Git: sin rama remota** describe una observación del control de versiones en tiempo de compilación, no un despliegue local. Los procesos que no atestiguan su versión actual muestran **Versión actual no informada**. Las lecturas fallidas y los nodos inaccesibles permanecen desconocidos. Las actualizaciones de inventario reutilizan el almacén compartido del espacio de trabajo; cambiar de proyecto descarta las respuestas tardías del espacio de trabajo anterior.

Los recibos de lanzamiento verificados aparecen separados del historial de despliegues, con cobertura por nodo y razones concretas cuando falta evidencia o hay conflictos. **Inspeccionar archivos instalados** inicia una comparación explícita de solo lectura con los archivos retenidos. La acción muestra el progreso y mantiene su resultado con marca de tiempo separado de la identidad de lanzamiento: los archivos instalados modificados, las versiones base ambiguas y los backends de nodo no compatibles no se convierten en una versión en ejecución verificada. Los puntos de entrada coincidentes se etiquetan como comprobaciones parciales, no como integridad completa de la instalación.

`omnitron release status <project>` utiliza el mismo modelo de lectura; añada `--inspect-installed` para la misma comparación en disco bajo demanda. Consulte [Versiones y verificación](./releases.md#understand-what-is-built-and-what-is-running) para conocer los límites de la evidencia, el formato JSON y los códigos de salida.

## Véase también {#see-also}

- [CLI](./cli.md) — la misma superficie de operación desde la terminal
- [Referencia de servicios](./services-reference.md) — cada RPC que consume la aplicación web
- [Arquitectura](./architecture.md) — dónde se sitúa la aplicación web
- [Prism](../frontend/prism/index.md) — proporciona el cliente RPC `@omnitron-dev/prism/netron` que utiliza la aplicación web, además de componentes de interfaz de usuario seleccionados (la mayor parte de la interfaz es MUI)
- [netron-browser](../frontend/netron/browser.md) — el transporte RPC subyacente para navegador sobre el que se construye el cliente netron de Prism
