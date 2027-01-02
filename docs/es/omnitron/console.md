---
sidebar_position: 11
id: "es/omnitron/console"
slug: "/es/docs/omnitron/console"
title: "Consola web"
description: "Encuentra la aplicación correcta, interpreta juntos el estado de disponibilidad y las métricas, y compara una vista de Console con una comprobación de solo lectura en la CLI."
locale: "es"
canonicalId: "omnitron/console"
canonicalSha256: "2c4ba039f41c1cdb"
---

# Consola web {#web-console}

Console te ayuda a responder dos preguntas distintas. **¿Está el proceso en línea?**
Comprueba su instancia y su generación. **¿Puede atender tráfico?** Inspecciona las
comprobaciones de disponibilidad de la aplicación y su observación más reciente.

En una instalación que operes, ejecuta primero `omnitron webapp status`. Cuando
Console esté en ejecución, abre la URL de ese informe e inicia sesión. El atajo
`omnitron webapp open` también puede iniciar una instancia temporal de Console si está detenida.
Usa el comando de estado para hacer una comprobación de solo lectura.

Esta guía sigue a [Console 0.4.51](https://github.com/omnitron-dev/omni/tree/v0.4.51/apps/omnitron/webapp).
Utiliza los mismos servicios RPC de Netron que la CLI. El espacio de trabajo
seleccionado y tus permisos determinan qué datos y acciones están disponibles.

## Leer una advertencia {#read-a-warning}

Las capturas de pantalla usan datos de muestra de una compilación preliminar de Console.
Compara la pila, la disponibilidad y las métricas. Selecciona una imagen para abrirla a tamaño completo.

<ConsoleGuide hydrate="visible" locale="es" />

1. En **Sample → staging → Overview**, compara **Process** y **Health**
   para `search`. Las siete aplicaciones están en línea. Una notifica una advertencia.
2. Abre **search → Overview**. Cuatro de cinco comprobaciones pasan. La cola de indexación
   informa de 42 documentos en espera, con el más antiguo encolado hace 35 segundos.
3. Abre **Metrics**. Tres solicitudes han devuelto 5xx desde que se inició el
   proceso. El mosaico de latencia cubre 60 segundos y los gráficos muestran cinco
   minutos. No puedes fechar los errores solo a partir de ese total.
4. Usa **View logs** en el resumen de la aplicación para inspeccionar el intervalo
   cercano a la advertencia. Comprueba si la cola se está
   vaciando antes de considerar un reinicio. El recuento por sí solo no puede indicarte
   si la indexación se ha detenido.

Para obtener una segunda vista de la misma pila, usa el
[generador de comandos de solo lectura](./cli.md#inspect-one-stack) con el proyecto
`sample` y la pila `staging`. Si alguno de los nombres difiere de tu destino
actual, cambia primero de espacio de trabajo.

### ¿Qué lanzamiento estoy leyendo? {#which-launch}

En la tarjeta de la aplicación local, lee **Runtime → Generation** junto con el
identificador del controlador y el ID del proceso. Una aplicación puede conservar su nombre tras un
reinicio. Revisa estos tres paneles antes de sacar una conclusión.

| Panel | Qué cubre la lectura | Qué hacer a continuación |
| --- | --- | --- |
| **Overview** | El estado del proceso y la disponibilidad son independientes. Un informe de una generación diferente no puede verificar este lanzamiento. | Lee primero las advertencias y los fallos. Si el informe caducó o la actualización falló, comprueba la marca de tiempo antes de confiar en resultados anteriores. |
| **Logs** | El seguimiento sigue al identificador de la aplicación local. Puede abarcar varios lanzamientos. | Compara las horas con el lanzamiento. Usa **Pause** para leer una ventana estable y **Refresh logs** para obtener los registros una vez. |
| **Metrics** | El agregado corresponde al identificador local. El historial de CPU y memoria requiere un permiso independiente. | Elige **History** y luego **Data** para ver los valores más recientes, medios y pico. Un guion significa que no hay muestra actual. Un cero significa un cero medido. |

**View logs** mueve el foco a la pestaña Logs. Guarda en marcadores la URL de la aplicación
con `?tab=logs` o `?tab=metrics`. El texto de búsqueda queda fuera de la URL.
Cambiar de panel detiene las lecturas en segundo plano del panel anterior.

## Alcance del espacio de trabajo y de la pila {#workspace-and-stack-scope}

**Omnitron** muestra el controlador y sus procesos locales. **Projects** abre el registro. Elige un proyecto para trabajar con sus pilas, aplicaciones y despliegues. Páginas como **Logs** y **Topology** están disponibles en ambos espacios de trabajo y muestran el inventario correspondiente.

Por ejemplo, supongamos que los proyectos `reports` y `billing` ejecutan ambos una aplicación llamada `api` en una pila `dev`. Desde **Overview** del sistema, abre la fila `reports/dev/api`. El destino es `/projects/reports/apps/dev/api`. El encabezado identifica el proyecto y **Applications** está activo en la barra lateral. Con acceso al inventario, la ruta de navegación superior abre la lista de aplicaciones. Un enlace compartido, una pestaña nueva y una recarga identifican todos a la misma aplicación. El botón Atrás del navegador vuelve al espacio de trabajo del que venías.

Elige **All stacks** para ver el inventario completo de un proyecto. Elige una pila para acotar las listas, por ejemplo `/projects/reports/apps?stack=dev`. Los detalles de una pila tienen su propia dirección, como `/projects/reports/stacks/dev`. Una versión pertenece a su proyecto de compilación y puede tener observaciones de varias pilas. Seleccionar una pila acota esas observaciones y establece el destino de despliegue inicial.

La insignia del espacio de trabajo cuenta las pilas del proyecto. El pie de página resume el alcance actual. En pantallas estrechas, el encabezado muestra únicamente el nombre de la pila. Abre el selector para leer un nombre largo completo.

## Ubicación coherente de las acciones {#consistent-action-placement}

Los controles horizontales de tarjetas y filas colocan la eliminación en el borde inicial, con un espaciado
adicional antes de los comandos ordinarios. Los pies de tarjeta mantienen juntos esos comandos ordinarios
en el borde final, y los grupos se ajustan en varias líneas en pantallas estrechas. Los controles de solo icono
identifican su acción y recurso para las tecnologías de asistencia.

Los menús de desbordamiento usan el componente compartido `RowActions`: primero los comandos ordinarios
y al final los comandos destructivos detrás de un separador. La navegación por teclado sigue ese
orden y Escape vuelve al elemento activador. Los diálogos de confirmación mantienen Cancelar
antes de la confirmación destructiva explícita. Reordenar los controles nunca elimina
las comprobaciones de rol, las restricciones de propiedad, los estados deshabilitados ni los pasos de confirmación.

## Un único modelo de teclado {#one-keyboard-model}

Console usa tres niveles de foco: **Console → región del espacio de trabajo → control**.
El anillo de foco visible marca el control activo; la selección de archivos es independiente
del cursor. La paleta de comandos usa la misma navegación autorizada que la barra lateral.
Los comandos de teclado invocan las acciones existentes y preservan las comprobaciones de permisos,
los diálogos de confirmación y los estados deshabilitados.

| Alcance | Teclas | Acción |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Buscar una página o un comando disponible |
| Console | Ctrl/Cmd+/ | Abrir la guía de teclado |
| Regiones | F6 / Shift+F6 | Avanzar / retroceder entre navegación, herramientas, tablas y espacios de trabajo |
| Vista actual | `/`, R | Enfocar la búsqueda disponible; actualizar la vista actual |
| Controles | Tab / Shift+Tab | Moverse entre controles; las flechas manejan pestañas y menús |
| Tablas | Up/Down, Home/End, Page Up/Down | Recorrer filas; Enter abre, Space selecciona, Escape vuelve a la vista |
| Lista de archivos | Tab / Shift+Tab | Entrar en un panel por su lista de archivos; alternar A/B, incluso en pantallas estrechas |
| Archivos | Escape | Alternar entre la lista de archivos y sus controles |
| Lista de archivos | Shift+Up/Down, Space, Ctrl/Cmd+A | Ampliar la selección, alternar un archivo, seleccionar las entradas cargadas |
| Archivos | Enter, Left/Right, Alt+Left/Right | Abrir, directorio padre/seleccionado, historial de directorios |
| Archivos | Ctrl/Cmd+L | Editar la ruta actual |
| Archivos | F2, F4, F5, Delete | Renombrar, abrir/editar, copiar al otro panel, mover a la papelera |
| Logs | Home | Saltar a los últimos registros mostrados |
| Topology | 0, 1 | Ajustar el grafo, restablecer la escala legible |

Entrar en un panel de archivos con Tab desde la barra lateral, con F6 o mediante foco programático sitúa el foco en
su lista de archivos, igual que seleccionar una fila con el puntero. A continuación, Tab alterna entre A y B.
Escape entra en las herramientas del panel, donde está disponible la navegación normal con Tab; Escape
vuelve a la lista. Al hacer clic en un control de entrada o de selección se mantiene su
comportamiento nativo de forma deliberada. F6 se mueve entre regiones del espacio de trabajo, excluyendo las rutas de navegación anidadas.
También sale de la entrada SSH; en un diálogo de editor recorre las pestañas, herramientas
y documento de ese diálogo, nunca los controles en segundo plano. Sus demás atajos y la entrada de texto permanecen en esa superficie;
Console no intercepta comandos escritos, texto en composición ni eventos de tecla ya gestionados.
Los diálogos suspenden los comandos en segundo plano. Un espacio de trabajo de Files o SSH retenido y oculto
no puede ejecutar atajos para otra página.

La paleta de comandos usa `CommandPalette` de Prism; el comportamiento compartido de tablas y búsqueda
proviene de `TableViewport` y `SearchInput` de Prism. Las nuevas secciones de Console deben usar
estas primitivas y `data-keyboard-region` para las regiones significativas. Los botones existentes de
búsqueda y actualización pueden exponer `data-console-command`; los espacios de trabajo especializados
registran acciones de contexto con `useConsoleActions`, habilitadas solo mientras son visibles.
Evita instalar otro receptor global de eventos keydown. Mantén la función de retorno de cada comando
compartida con su control de puntero y vuelve a comprobar los permisos en la frontera RPC.

## Evidencia de dependencias en la topología {#dependency-evidence-in-topology}

Topology combina el estado medido de procesos y contenedores con las relaciones configuradas.
`OmnitronProject.getTopology` usa las mismas definiciones de aplicación, el resolvedor de
infraestructura, la precedencia de entorno y las referencias a la bóveda de la pila que el generador de lanzamientos.
Los diagnósticos de solo lectura usan metadatos de arranque capturados y archivos de configuración;
nunca importan los scripts de arranque ni compilan el código fuente de la aplicación. Los metadatos
se conservan a través de las transferencias entre backends. Cuando no hay ninguna declaración capturada disponible,
se siguen mostrando las dependencias de archivos y entorno y la cobertura se marca como incompleta.
Extrae puntos finales de bases de datos, Redis, S3 y servicios declarados, además de `dependsOn`.
No se requiere una configuración de grafo separada. Los servicios compartidos reciben enlaces de
cada consumidor; los puntos finales externos son nodos independientes con estado **configured / unknown**
hasta que exista evidencia independiente en tiempo de ejecución.
Un punto final de loopback local puede coincidir con un contenedor compartido en otro proyecto del
mismo demonio cuando su servicio y puerto publicado identifican exactamente a un proveedor.
Las direcciones de loopback remotas permanecen en su nodo físico; las coincidencias ambiguas siguen siendo
puntos finales configurados. La vista del sistema limita las advertencias de cobertura específicas de aplicaciones a
las aplicaciones que muestra, mientras que las vistas de proyecto conservan la cobertura de su pila.

Selecciona un nodo y abre **Connections** para inspeccionar proveedores, consumidores y las
claves de configuración que establecen cada relación. Las flechas apuntan del consumidor al
proveedor; los enlaces de propiedad indican **Provisioned for**. Los enlaces de dependencia discontinuos describen
la configuración, no el tráfico medido. La información de usuario, rutas URL, parámetros de consulta, hashes
y credenciales nunca entran en esta respuesta de topología. Las definiciones faltantes o la
falta de soporte disponible en el backend producen un mensaje de datos incompletos en lugar de un
grafo vacío aparentemente completo.

El espacio de trabajo del sistema combina las aplicaciones y los contenedores de este demonio con
observaciones remotas de pilas entre proyectos; un espacio de trabajo de proyecto acota ese inventario. Esto no es una traza de paquetes: no se infieren
conexiones arbitrarias creadas únicamente dentro del código de la aplicación, y la configuración actual
puede diferir de la de un proceso que aún no se haya reiniciado. Un contenedor en verde
confirma el estado de salud que notifica, no la conexión de cada consumidor con él.

La CLI devuelve la misma evidencia:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Los carriles de consumidor y proveedor dejan espacio para los enlaces y se reorganizan en una columna en pantallas
estrechas. Al seleccionar un nodo se resaltan sus conexiones; el inspector también proporciona
una representación textual. El plano de control aparece una sola vez como el espacio de trabajo del sistema,
no como un proyecto de aplicación vacío. La identidad del paquete lo distingue de una aplicación de
usuario que coincida en llamarse `omnitron`.

## Pila tecnológica {#tech-stack}

| Capa | Elección |
| ----- | ------ |
| Framework | React 19 |
| Compilación | Vite 8 con `@vitejs/plugin-react-swc` |
| Enrutamiento | `react-router-dom` 7 |
| Componentes de UI | `@mui/material` (Emotion), con componentes seleccionados de `@omnitron-dev/prism` |
| Cliente RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) sobre HTTP + WebSocket |
| Gráficos estadísticos | `Chart` / `useChart` de Prism (ApexCharts con carga diferida) |
| Grafos | `@xyflow/react` v13 (topología, grafos de dependencias) |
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
  - `components/` — bloques de construcción de UI compartidos
  - `hooks/` — hooks personalizados de React
  - `netron/` — cliente Netron y enlaces tipados de servicios del demonio
  - `auth/` — sesión, permisos efectivos y acceso a páginas
  - `stores/` — almacenes de estado de zustand
  - `assets/` — iconos
  - `utils/`
  - `stubs/` — stubs de fs/path para módulos integrados de Node importados por Prism
:::

## Mapa de rutas {#route-map}

La barra lateral y la paleta de comandos usan los mismos destinos, permisos y cinco
grupos de tareas (**Espacio de trabajo**, **Entrega**, **Observabilidad**, **Infraestructura**
y **Administración**). El encabezado ofrece un activador etiquetado **Comandos**
(`Ctrl/Cmd+K`) y un menú **Cuenta** que muestra tu nombre de usuario y rol, opciones
explícitas de tema (**Claro**, **Oscuro**, **Usar tema del sistema**), **Atajos de teclado**
y **Cerrar sesión**. El demonio comprueba cada lectura o acción cuando la consola la invoca.
Tras iniciar sesión, abre un recurso mediante su espacio de trabajo y nombre público.
Las direcciones no válidas o no autorizadas muestran un aviso de no disponibilidad con
un enlace directo a la primera página de inicio accesible sin volver a ejecutar las
consultas denegadas; los marcadores guardados validan los permisos y las pilas existentes
antes de navegar.

| Dónde | Secciones | URL de ejemplo |
| --- | --- | --- |
| Sistema | Proyectos, Nodos, Copias de seguridad, Espacio de trabajo SSH, Archivos, Trazas, Alertas, Acceso, Auditoría, Sistema, Configuración y Recuperación del propietario | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proyecto | Aplicaciones y Pilas | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Resumen, Agent Studio, Flujos, Versiones, Despliegues, Pipelines, Registros, Métricas, Topología, Contenedores y Generador de paneles | `/` y `/projects/reports`, `/flows` y `/projects/reports/flows`, `/metrics` y `/projects/reports/metrics?stack=dev` |

Una aplicación de proyecto local se abre en la sección **Aplicaciones** de su proyecto. Un despliegue remoto abre la pila que lo reporta. Un proceso independiente pertenece al controlador y puede inspeccionarse desde **Resumen** del sistema. El permiso de una cuenta para inspeccionar un proceso y su permiso para iniciarlo o detenerlo se comprueban por separado.

## Página por página {#page-by-page}

### Resumen {#dashboard}

Elige un proyecto y una pila para ver sus aplicaciones, incluidas las observadas en un
nodo remoto. En el espacio de trabajo del sistema, el inventario abarca los procesos de
este demonio, agrupados por proyecto registrado en filas plegables de **Por proyecto**
(mostrando recuentos de incidencias por proyecto y totales en línea, con un grupo separado
de **Procesos sin asignar**) y un selector **Lista** para comparar todas las aplicaciones
en paralelo según su consumo de recursos. Al volver desde la página de detalle de una
aplicación se restauran el espacio de trabajo, la fila, la búsqueda y los filtros, el modo
de vista y los grupos plegados.
El resumen contabiliza las aplicaciones en línea y las pilas en ejecución, y suma la CPU y
la memoria residente reportadas para la selección.

Interpreta **Proceso** y **Salud** en conjunto. Una aplicación puede estar en línea mientras
su sonda de salud falla. **Salud desconocida** significa que el controlador no tiene ninguna
observación. Los fallos confirmados y las aplicaciones degradadas aparecen primero. Usa el
campo de búsqueda de aplicaciones (**Filtrar aplicaciones**; la tecla Escape borra el texto
manteniendo el foco) junto con **Requiere atención** para acotar la tabla. Las aplicaciones
detenidas ocultan los valores de relleno en cero de CPU, memoria, tiempo de actividad y
reinicios; **Distribución de recursos** cubre únicamente las aplicaciones en línea. Si la
URL selecciona una pila que ya no existe en el proyecto, Resumen muestra una advertencia con
**Ver todas las pilas**. **Métricas** también está enlazado directamente desde el espacio
de trabajo del sistema. Con los permisos adecuados, un nombre local abre esa aplicación y
un nombre remoto abre la pila que la reportó.

Despliega **Distribución de recursos** para comparar las seis mayores lecturas de CPU o
memoria en la selección. A partir de Console 0.4.13, el título y la flecha comparten un
único control desplegable. Quienes navegan con teclado pueden enfocarlo con Tab y alternarlo
con Enter o Space. La escala sigue la lectura más alta. La CPU puede superar el 100 % cuando
se utilizan varios núcleos. Una actualización fallida identifica el origen y mantiene las
últimas lecturas disponibles. Antes de la primera lectura correcta del inventario, Console
muestra el error y ofrece **Reintentar**. El sondeo periódico se pausa en una pestaña oculta.

### Lista y detalle de aplicaciones {#apps-list--detail}

Abre **Aplicaciones** en un proyecto. Cada fila identifica un despliegue junto con su pila, estado del proceso, salud observada, instancias, PID, tiempo de actividad, CPU y memoria. Busca por nombre de aplicación o de pila, o filtra por estado del proceso. Al limpiar esos filtros se restaura el inventario dentro de la pila seleccionada.

Para una aplicación local, **Resumen** muestra sus mediciones de proceso, grupos de procesos declarados, estado de compilación en observación (**Observación desactivada**, **Observación sin confirmar**, intento de compilación frente a generación aceptada y **Última actualización fallida vista aquí** tras la recuperación) y comprobaciones de salud. **Registros** muestra sus entradas de registro y filtros de nivel, abriéndose directamente para el entorno de ejecución seleccionado y preservando tus filtros de lista anteriores al regresar. **Métricas** carga su historial al abrirse. Los operadores con los permisos correspondientes pueden iniciar una aplicación detenida, reiniciar o detener una en ejecución, o actualizar las observaciones. Una protección compartida de comandos pendientes dentro de la pestaña abarca **Aplicaciones**, el detalle de la aplicación y **Topología** (manteniendo un bloqueo en curso por manejador para que los clics concurrentes sobre un proceso no puedan duplicar comandos, y exigiendo una nueva generación de lanzamiento —no solo un cambio de PID— para confirmar **Reiniciar**); los errores permanecen acotados a ese proyecto, pila y manejador. Si un comando agota el tiempo de espera o pierde su confirmación RPC, Console recomienda comprobar el proceso antes de reintentar y actualiza el inventario en lugar de informar el fallo como una certeza. Las acciones de ciclo de vida remotas pertenecen a la pila de destino.

### Pilas {#stacks}

**Pilas** muestra tarjetas para el ámbito actual, incluyendo el estado de ejecución,
las aplicaciones en línea y configuradas, y el número de nodos.

Abre una pila para inspeccionar su entorno de ejecución. El resumen muestra la disponibilidad,
la cobertura (incluido `X/Y nodes observed` cuando el inventario de aplicaciones es parcial),
la salud de la replicación (marcando `Check replication on N node(s)` cuando un nodo reporta
severidad o un último error incluso con una cola actual) y cualquier fallo observado o problema
de preservación (`Not ready`). **Entorno de ejecución** enumera las aplicaciones y la
infraestructura junto con un control **Detalles del proceso** que mantiene plegadas las
columnas de PID, tiempo de actividad e instancia única hasta que se soliciten. **Versiones e
historial** carga de forma diferida la evidencia de lanzamiento y los resultados registrados
al abrirse, y sondea el estado de la versión solo mientras está activa. **Configuración**
muestra la declaración y la política de infraestructura. Para un operador con un cambio
permitido, esta pestaña es **Configuración y acciones**. Iniciar, desplegar y detener usan
las rutas habituales de revisión y autorización.

Una pila con una detención firmada confirmada ofrece **Reanudar aplicaciones instaladas** a los operadores. La página de detalle muestra el recibo de cada destino, las aplicaciones confirmadas y el motivo del fallo. Tras una recuperación parcial o un recibo heredado, **Revisar nueva detención…** abre el inventario para una nueva revisión. Consulta [Reanudar aplicaciones instaladas](./projects.md#resume-installed-applications).

**Diagnosticar**, en la tarjeta de una pila o en su página de detalle, abre un informe
de disponibilidad bajo demanda. Está separado de Iniciar: nunca aprovisiona servicios,
inicia aplicaciones, ejecuta comandos de salud de contenedores ni aplica migraciones. El
indicador de progreso aparece de inmediato; los resultados incluyen una hora de observación,
motivos individuales y acciones siguientes. **Requiere atención** oculta las comprobaciones
verificadas. Una actualización fallida mantiene el informe anterior y lo marca como obsoleto.

El informe distingue entre **Verificado**, **Cambio planificado**, **Bloqueado** y
**Sin verificar**. Un contenedor de PostgreSQL ausente puede ser una creación planificada;
un nombre perteneciente a otra pila o un puerto ocupado es un bloqueo. Las imágenes faltantes
requieren una descarga (`pull`); los volúmenes con nombre faltantes se iniciarán vacíos. Los
montajes de enlace (*bind mounts*) faltantes bloquean el inicio en lugar de tratarse como
un directorio de configuración vacío utilizable.

El diagnóstico de solo lectura utiliza declaraciones de arranque guardadas y la configuración
estática actual de la aplicación. Las declaraciones faltantes o modificadas permanecen sin
verificar. Los administradores pueden usar **Actualizar declaraciones…**, que importa de forma
explícita código de proyecto de confianza en procesos aislados, y luego repetir el diagnóstico.
Este es un permiso independiente del de visualización del informe.

La primera implementación comprueba los requisitos previos locales de Docker. Para pilas
remotas, valida la configuración y la ubicación, pero deja explícitamente sin verificar los
requisitos previos del host de destino; nunca usa el Docker de esta estación de trabajo como
evidencia para un nodo remoto. Usa los diagnósticos de Nodos y `omnitron infra inspect project/stack`
para obtener la evidencia complementaria de RPC y servicios del host. Las credenciales de base
de datos, el esquema, las migraciones y el arranque correcto de la aplicación quedan fuera
de esta comprobación.

Las proporciones de pilas y aplicaciones significan **en ejecución / configuradas** y
**en línea / despliegues configurados**, respectivamente. Un proyecto con una pila remota
en ejecución y una pila local detenida muestra `1/2 stacks`, y seis aplicaciones declaradas
en ambas pilas muestran `6/12 apps`. Seleccionar solo la pila local da `0/1` y `0/6`. El pie
de página y el panel leen las pilas y aplicaciones de la misma respuesta de inventario; las
respuestas tardías no pueden reemplazar los contadores de otro espacio de trabajo. Las
observaciones fallidas mantienen sus recuentos con un marcador de obsolescencia. El menú del
espacio de trabajo muestra los totales de pilas configuradas para proyectos inactivos en
lugar de presentar un estado no observado como activo.

La tarjeta de versión de una pila local etiqueta su elección persistente como **Versión para el próximo inicio**. Abre **Desplegar versión…** para comprobar una versión. **Preparar versión** verifica sus archivos antes de una ventana de mantenimiento. Si las declaraciones del candidato faltan o están obsoletas, un administrador puede elegir **Actualizar declaraciones…** para esa versión y pila. El cuadro de diálogo vuelve a comprobar la admisión tras la captura. **Inspeccionar pila** abre el destino cuando sus procesos actuales deben detenerse.
Tras una detención confirmada, **Desplegar** inicia el código seleccionado. Para evitar inicios duplicados o reintentos accidentales mientras hay un inicio en curso, el cuadro de diálogo de despliegue de versión combina una referencia síncrona de envío con un marcador de `sessionStorage` por pestaña y por operador (`omnitron.submitted.*`), y muestra un temporizador de tiempo transcurrido en vivo (`role="timer"` con `aria-live="off"`, anunciando las etapas inciertas mediante `aria-valuetext`). Cuando un inicio devuelve `outcome.state === 'unconfirmed'`, el cuadro de diálogo registra un `DeploymentObservation` vinculado al `review.digest` de 64 caracteres hexadecimales, `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` y `manifestSha256`, sondea el estado de la pila cada 5 segundos y ofrece **Comprobar estado del lanzamiento** para verificar la pila en ejecución sin reenviar el inicio. Los commits de sonda de recuperación posteriores a la escritura aceptan OID de Git completos en minúsculas (SHA-1 de 40 caracteres o SHA-256 de 64 caracteres), y tanto el **Filtro de pila** del encabezado como los controles de recuperación emplean alturas y espaciado escalados en `rem` para que las etiquetas permanezcan sin recortes al 200 % del tamaño de texto del navegador. **Usar árbol de trabajo…** aparece en pilas locales detenidas que permiten lanzamientos desde el código fuente. Inicia la pila desde su directorio registrado y cambia la elección para futuros reinicios.

En **Revisar detención…**, activa **Mantener infraestructura** para detener solo las
aplicaciones. La confirmación pasa a ser **Detener aplicaciones**, y el inventario etiqueta
los recursos retenidos como **Contenedores retenidos**. Con la opción desactivada,
**Detener pila** elimina los **Contenedores por eliminar** enumerados tras la salida de
las aplicaciones. Cambiar de modo descarta la revisión anterior y obtiene un nuevo resumen
criptográfico (*digest*); la confirmación permanece deshabilitada mientras la revisión de
reemplazo se está cargando, está incompleta o no es compatible con el controlador. Un lector
puede inspeccionar el mismo inventario, pero no puede ejecutar ninguna de las detenciones.
Los contenedores retenidos siguen siendo visibles en los diagnósticos de ejecución incluso
cuando el estado de la aplicación es **Detenida**. Ninguno de los dos modos borra la versión
seleccionada, y ambos deshabilitan la reanudación automática de aplicaciones hasta un
inicio explícito.

El ID seleccionado representa la intención de lanzamiento. La salud actual de la aplicación
y cualquier evidencia de versión procedente del propietario describen la ejecución real. Un
registro de transferencia o un ID seleccionado por sí solos no pueden confirmar que cada
proceso en ejecución cargó esa versión. Consulta [Fijar una pila local](./releases.md#pin-a-local-stack)
para conocer los límites de la CLI y la recuperación de datos.

### Registros {#logs}

El visor global incluye registros de aplicaciones locales y replicados. Seleccione un
identificador exacto de aplicación y, opcionalmente, un nodo remoto registrado. El valor
predeterminado sigue siendo el registro del daemon; al elegir **Todas las aplicaciones** se
elimina ese filtro de aplicación.

**Nodos → Diagnóstico → En ejecución en este nodo → Registros** traslada tanto la aplicación
como el nodo del registro a `/logs?app=…&node=…`. Esto funciona para aplicaciones cuyo
proyecto de producción no está registrado en la máquina local. El mismo diagnóstico
muestra el veredicto de estado de salud de cada aplicación y las comprobaciones individuales,
por separado del estado de su proceso: un proceso en línea puede seguir teniendo una cola de
correo en mal estado.

El diagnóstico informa sobre el transporte RPC, la autenticación, la vigencia de los latidos y la temporización de reintentos por separado de la cola pendiente de replicación y los acuses de recibo. Los fallos de lectura mantienen su causa en lugar de aparecer como una cola vacía o un nodo sin examinar. Las reparaciones históricas muestran recuentos separados de elementos verificados y restaurados; un diario de reconciliación ilegible se mantiene como advertencia. La misma interpretación está disponible mediante `omnitron node check <id>`; consulte [diagnóstico operativo](./diagnostics.md#rpc-connection-and-replication).

El diagnóstico separa el canal de replicación del repetidor de telemetría opcional.
Cada nodo actualizado expone la observación de su repetidor: un controlador puede reportar un
agregador de base de datos local; un nodo de trabajo reporta explícitamente **no aplicable** y
apunta a la replicación duradera. Un endpoint ausente en un backend más antiguo permanece como
**no disponible**, al igual que los errores de autenticación y conectividad. La CLI y la Console
interpretan el mismo contrato; la ausencia nunca se convierte en una lectura inventada de estado
saludable o de cero pérdidas.

El modo en vivo consulta periódicamente `OmnitronLogs.streamLogs`; los rangos de tiempo y las
páginas más antiguas utilizan `queryLogs`. Ambos aplican los mismos filtros de nodo, aplicación,
nivel y etiqueta. La paginación del historial congela tanto el límite `from` como `to` y vuelve
a leer la fila límite en cada página; si el historial cambia bajo el cursor, Console le solicita
actualizar en lugar de omitir o duplicar entradas. Al limpiar los filtros se mantienen los
parámetros de URL del proyecto y la pila seleccionados. La búsqueda de aplicación, nodo y mensaje
permanece visible. **Filtros** expande las etiquetas, los niveles, los rangos de tiempo y el
comando de CLI copiable; su contador muestra los grupos de filtros avanzados activos incluso cuando
está contraído. Contraer este panel no restablece la consulta. Los mensajes ocupan una línea
separada en pantallas estrechas y se expanden con Enter, Espacio o un puntero, incluidas las
entradas sin metadatos estructurados. Los colores de texto y severidad siguen el tema claro u
oscuro activo.
La búsqueda coincide con texto literal de mensaje en los registros almacenados. El filtro de nivel coincide exactamente con cada nivel seleccionado en las vistas en vivo e históricas. Elija `unknown` para encontrar mensajes cuya fuente no proporcionó una severidad reconocible. Para la misma selección en un nodo remoto, utilice `omnitron logs <app> --node <node> --level unknown`. Un filtro jerarquizado de la CLI como `--level warn` también incluye severidades superiores. Expanda una fila para inspeccionar su nodo de origen, sus metadatos estructurados y —cuando hay un `traceId` presente— saltar directamente a esa traza distribuida en **Trazas** sin perder los filtros de registro.

El control de copia proporciona `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
para el ámbito de aplicación/nodo seleccionado. Los filtros de búsqueda, nivel y tiempo no se
incluyen en ese comando base; la opción `--grep` de la CLI es una expresión regular. Utilice
**Limpiar filtros** para borrar los filtros de registro activos sin perder el espacio de trabajo
seleccionado.

Los administradores cuyo rol incluye `OmnitronTelemetry.previewReset` y
`OmnitronTelemetry.resetHistory` también ven **Restablecer historial** en **Registros**. La
confirmación utiliza el componente `ReviewDialog` de Prism con una frase de confirmación escrita
(`RESET LOGS` o `RESET BOTH`) y ofrece **Comprobar registro de auditoría** si se pierde la
respuesta de confirmación, coincidiendo con [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Métricas {#metrics}

**Métricas** utiliza gráficos de Prism para la CPU y la memoria residente, con ventanas de
5 minutos, 15 minutos y 1 hora. Los intervalos son promedios de 10 segundos, 30 segundos y 1 minuto
respectivamente. Las etiquetas de tiempo utilizan la zona horaria local del navegador; los valores
en bytes usan unidades binarias (KiB, MiB, GiB). La CPU no está limitada al 100%.

En el espacio de trabajo del sistema, las tarjetas resumen los procesos del controlador. En un
proyecto, cuentan las aplicaciones en sus pilas seleccionadas, utilizando el mismo inventario que
**Aplicaciones**. Los historiales mantienen la identidad de la métrica, la aplicación y el nodo
informante. Los alias de pilas remotas se resuelven a partir de los despliegues de pilas y del
registro de nodos; no se incluye un nombre de aplicación coincidente en otra máquina. Los totales
por aplicación son el valor predeterminado; las líneas de procesos hijos son opcionales y no deben
sumarse a los totales del proceso padre.

- Seleccione un chip de serie con el puntero o el teclado para ocultarlo o mostrarlo, y compare directamente las fuentes de CPU y memoria etiquetadas (incluidas lecturas compactas accesibles en pantallas móviles).
- **Datos** abre una tabla desplazable con el teclado que muestra el último valor, la media,
  el pico, el recuento de muestras y la hora de la última muestra. La media y el pico describen
  los intervalos devueltos, no los valores extremos a nivel de evento sin procesar.
- Los intervalos faltantes interrumpen la línea. Una ventana vacía y una consulta fallida tienen
  estados diferentes; las actualizaciones fallidas mantienen el gráfico anterior con una advertencia
  visible. El diagnóstico de almacenamiento también separa la limitación intencional del archivo
  bajo presión de disco (`sampledOut`, mostrado en el detalle de estado sin advertencia) de las
  pérdidas por desbordamiento del búfer (`droppedSamples`).
- **En vivo** controla el sondeo de 10 segundos. La actualización manual sigue estando disponible.
  Cambiar el ámbito o la ventana carga esa selección una vez incluso cuando En vivo está en pausa.
- La ingesta de registros abarca explícitamente todo el daemon. El panel opcional **Almacén de
  registros** muestra recuentos acumulados para todos los proyectos, con independencia de la
  ventana de tiempo seleccionada. El escaneo del almacén se ejecuta únicamente mientras está
  expandido, como máximo una vez por minuto de forma automática.
- Los administradores con `OmnitronTelemetry.previewReset` y `OmnitronTelemetry.resetHistory`
  pueden abrir **Restablecer historial** desde **Métricas** para previsualizar y truncar el
  historial de métricas del controlador (`RESET METRICS` o `RESET BOTH` en `ReviewDialog`), con
  **Comprobar registro de auditoría** disponible si la respuesta es desconocida.

Utilice el [Generador de paneles](#dashboard-builder) en cualquiera de los espacios de trabajo
para componer paneles. **Métricas** y el **Generador de paneles** comparten un único lector de
historial, por lo que cambiar el rango de tiempo no vuelve a obtener el inventario de procesos,
los recuentos de registros ni el estado del almacenamiento.

### Topología {#topology}

La acción **Espacio de trabajo** abre el [editor de objetivos](./topology.md): borradores
versionados, validación de ubicación, el panel **Capacidad de réplicas** (con **Añadir réplicas
al borrador** cuando se declara `capacity` en la pila), evidencia de conexiones y aceptación
revisada. Los objetivos aceptados están separados de la configuración de despliegue y reinicio;
el editor no ejecuta migraciones en tiempo de ejecución.

`/topology` es un diagrama de despliegue construido a partir de `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` y `OmnitronInfra.listContainers`. Muestra las máquinas,
aplicaciones, servicios aprovisionados y la puerta de enlace de la pila seleccionada. Las aristas
representan la propiedad o las dependencias de servicio declaradas, no el tráfico de red
observado. Una lectura incompleta se etiqueta explícitamente.

El gráfico se abre a una escala legible (100% cuando cabe una tarjeta), en lugar de encoger todos
los despliegues dentro de la ventana. Las tarjetas compactas de Prism muestran un nombre, un estado
y lecturas clave; las listas de procesos, los identificadores de imagen y la configuración completa
permanecen en el inspector. Los gráficos de dependencias utilizan carriles de consumidor/proveedor
con un canal de enrutamiento despejado; en pantallas estrechas pasan a ser una sola columna. Los
gráficos sin evidencia de dependencias utilizan una cuadrícula compacta. El inspector de
Conexiones explica la evidencia de cada enlace.

La barra de herramientas ofrece búsqueda de nodos, vistas de gráfico y de lista, zoom, bloqueo de
ubicación, pantalla completa y actualización. **Ajustar gráfico** muestra todos los nodos. Haga
clic en el porcentaje para volver a una escala legible. Arrastre el lienzo para desplazarlo,
pellizque para hacer zoom o mantenga pulsada la tecla Ctrl/Command mientras se desplaza con la
rueda para hacer zoom. Cuando el lienzo tiene el foco, las teclas de flecha desplazan la vista,
`+` y `-` ajustan el zoom, `0` ajusta el gráfico y `1` restablece una vista legible. El minimapa
tiene un margen alrededor de su área visible y aparece cuando el lienzo dispone de espacio
suficiente, incluso cuando hay un inspector abierto.

Arrastre una tarjeta para reubicarla. Una tarjeta enfocada se mueve con las teclas de flecha.
Mantenga pulsada la tecla Shift para moverla más distancia. **Bloquear posiciones de nodos** evita
movimientos accidentales. Las ubicaciones persisten entre sondeos y recargas en este navegador para
el proyecto y la pila seleccionados. **Organizar nodos** borra esas ubicaciones y restaura el
diseño adaptable. Buscar o seleccionar un nodo lo sitúa a la vista a una escala legible. Mover una
tarjeta cambia únicamente su posición en el mapa.

Los enlaces declarados utilizan puertos distintos y rodean las tarjetas intermedias. Las
dependencias compartidas utilizan pistas separadas. Las conexiones entre tarjetas de la misma
columna utilizan el espacio libre junto a ellas. Los lienzos anchos colocan los grupos de
despliegue uno al lado del otro. Las pantallas estrechas muestran una columna. Seleccione un nodo
para resaltar sus enlaces inmediatos o elija **Enfocar enlaces** para aislarlos. Abra
**Conexiones** para consultar la evidencia registrada. Si una tarjeta bloquea una ruta, su
relación sigue disponible en esta lista.

Al seleccionar un nodo se abre un inspector junto al gráfico en ventanas anchas y una hoja modal en
ventanas estrechas. Las pestañas de Prism ofrecen el resumen, las conexiones, la configuración, las
métricas y los registros disponibles. El historial de CPU/memoria para aplicaciones locales
proviene del servicio de métricas, no de muestras inventadas al abrirse el panel lateral. Las
lecturas se actualizan con el sondeo; cambiar de ámbito borra la selección anterior. La capacidad
desconocida del host no se representa como un indicador medidor. Los controles locales del ciclo de
vida siguen los permisos de Console; las aplicaciones remotas siguen gestionándose a través de su
pila propietaria.

### Contenedores {#containers}

`/containers` en el espacio de trabajo de Omnitron muestra el inventario de Docker de este
controlador, incluidos los contenedores del plano de control y los no asignados. En un proyecto,
**Todas las pilas** muestra los contenedores locales pertenecientes a ese proyecto y enlaza con sus
pilas remotas. La selección de una pila local restringe la tabla a sus etiquetas de propiedad
registradas. **Total local** cuenta las filas en ese ámbito.

Al seleccionar una pila remota o de clúster se muestra la infraestructura de solo lectura agrupada
por nodo, con las mismas observaciones que la página de detalles de la pila. Cada fila disponible
muestra el servicio y el contenedor, con sus puertos reportados, ciclo de vida, estado de salud y
configuración. Un nodo puede reportar un inventario vacío. Un inventario no disponible muestra su
cobertura y cualquier motivo reportado. Expanda **Servicios configurados** para inspeccionar
declaraciones cuyo estado en tiempo de ejecución aún no se ha observado.

El acceso directo carga las ubicaciones de pila faltantes a través del almacén de proyectos
compartido. Las ubicaciones desconocidas muestran un estado de carga; las lecturas fallidas
explican el fallo y ofrecen Reintentar. La página nunca trata los metadatos de pila no disponibles
como prueba de que no existen pilas remotas. La barra de estado controla la actualización continua y
los lectores concurrentes comparten una sola solicitud.

El inventario muestra el estado observado, la imagen, el estado de salud, los puertos publicados y
el ámbito. **Sin reportar** no establece el estado de salud, y **No listo** inspecciona la última
sonda nativa del contenedor (`probeIssue`) de forma independiente del estado de salud agregado de
Docker. Abra **Comprobar espacio** para inspeccionar los márgenes de volumen del host, los límites
de escritura de MinIO (con protecciones contra instantáneas caducadas para que no puedan
reutilizarse estimaciones obsoletas) y las reservas de lotes de almacenamiento activas o en pausa.
Inspeccione los registros desde una fila. El inicio, la detención, la eliminación y la carga de
registros vinculan cada mutación al identificador exacto de Docker del contenedor revisado
(`expectedContainerId`), muestran el progreso en el contenedor afectado, concilian las respuestas
no confirmadas entre actualizaciones y evitan acciones duplicadas concurrentes para que un clic
obsoleto no pueda actuar sobre un contenedor recreado. Tras una solicitud de ciclo de vida, Console
actualiza el inventario observado antes de habilitar otra acción. Un tiempo de espera agotado o un
RPC desconectado significa que el acuse de recibo no está disponible: es posible que la operación
ya se haya completado. Console muestra esa incertidumbre y nunca vuelve a reproducir la mutación
automáticamente. Si la actualización también falla, la tabla mantiene el último inventario con un
error de lectura independiente; inspeccione el estado actual antes de reintentar. Otros fallos
mantienen el motivo reportado. Las acciones del ciclo de vida siguen obedeciendo los roles y la
propiedad. Un indicador de **Solo lectura** explica las restricciones del clúster o de la
plataforma; enfóquelo para inspeccionar el motivo.

### Despliegues {#deployments}

Abra **Despliegues** en el espacio de trabajo del sistema para ver las transferencias y los arranques registrados en todos los proyectos. Elija un proyecto o un stack para acotar la tabla. Un stack registrado con un propietario conocido enlaza con el stack de ese proyecto. Abra **Stacks** para inspeccionar su estado actual, **Releases** para seleccionar una compilación o **Auditoría** para consultar el historial completo de eventos.

La tabla predeterminada muestra el último arranque registrado por stack, incluidos
su origen, actor y release cuando constan en el registro. No demuestra qué se está
ejecutando en este momento. La tabla separada de aplicaciones heredadas conserva
registros anteriores cuyas etiquetas de versión solicitada y estados de éxito no
establecían un despliegue de artefacto. Su antigua ruta de mutación está
deshabilitada tanto en RPC como en la consola; utilice el flujo de trabajo de
release y stack para desplegar o volver a un release anterior.

Las observaciones de transferencia siguen al proyecto y al stack seleccionados,
incluidas las configuraciones importadas. Cada fila muestra el nodo, la aplicación,
la última fase y el mensaje de diagnóstico. **Detalles de transferencia** expone
el ID de operación, la hora de observación y cualquier ID de release. Una
observación obsoleta o interrumpida indica que se desconoce si se completó. Los
controladores anteriores pueden devolver observaciones sin atribución, que cuentan
con una lista desplegable aparte. La página solicita únicamente las vistas
permitidas para el usuario actual. La CLI expone las mismas observaciones mediante
`omnitron stack progress`.

### Alertas {#alerts}

Abra **Alertas** en la navegación global para ver las alertas de todos los
espacios de trabajo. Cuando la barra de estado muestre un recuento de alertas
activas, selecciónelo para ir directamente a **Alertas activas** en
`/alerts#firing`. Esto también funciona desde un espacio de trabajo de proyecto.
El enlace de la barra de estado requiere permiso para leer el resumen de alertas,
las alertas activas y las reglas.

Las notificaciones de escritorio y de sonido utilizan el permiso de lectura de
alertas activas. La primera lectura correcta registra lo que ya se está
disparando. Las alertas posteriores con una gravedad igual o superior a la
seleccionada en **Configuración** pueden enviarle notificaciones desde cualquier
página, incluida una pestaña en segundo plano. Revocar el acceso o cerrar sesión
descarta las lecturas pendientes. Una sesión recién autorizada comienza con su
propia lista de alertas activas.

La lista activa muestra hasta las 100 alertas activas más recientes, con su
gravedad, mensaje y hora de disparo. Una alerta reconocida permanece en la lista
hasta que se resuelve. Si las alertas desaparecen antes de abrir el enlace, la
sección indica que no hay alertas activas. Reconocer una alerta y editar su regla
requieren cada una el permiso correspondiente; las actualizaciones y eliminaciones
de reglas envían un parámetro optimista `expectedRevision` para que las ediciones
simultáneas fallen de forma limpia en lugar de sobrescribirse silenciosamente
entre sí.

Un panel lateral unificado de **Notificaciones** (construido con
`NotificationCenter` de Prism) combina las notificaciones de alertas y flujos en
un único canal y sincroniza los acuses de lectura privados por cuenta entre
pestañas mediante `OmnitronAlerts.markNotificationsRead`,
`OmnitronFlows.markNotificationsRead` y el evento push `daemon.inbox_changed`.
Los diálogos de revisión utilizan `ReviewDialog` de Prism para que los encabezados
y las acciones de confirmación permanezcan visibles al desplazarse por inventarios
extensos.

### Pipelines {#pipelines}

Abra **Pipelines** para editar las definiciones y **Ejecuciones** para inspeccionar los pasos de una ejecución registrada. El espacio de trabajo seleccionado filtra las definiciones por sus destinos actuales y las ejecuciones por los destinos guardados en el momento de la admisión; puede buscar ejecuciones directamente e inspeccionar el nombre original de automatización de cada ejecución junto con el alcance de su destino. Una definición con destinos en varios stacks aparece en cada espacio de trabajo coincidente. Un recibo heredado que solo incluye un proyecto aparece bajo **Todos los stacks** para ese proyecto. Las lecturas fallidas en páginas posteriores conservan el valor actual de `page` en `AdminDataTable` para que **Página anterior** siga siendo accesible.

**Cancelar ejecución** muestra un aviso previo a la cancelación que recuerda a los operadores que un proceso remoto puede continuar después de cancelar y que la cancelación no deshace los cambios remotos. Si la respuesta RPC de cancelación se pierde o falla, la consola actualiza el ID de ejecución y el pipeline originales (sin reintentar nunca la cancelación automáticamente) y muestra el estado observado o la falta de disponibilidad junto con una advertencia para comprobar el trabajo remoto en el nodo. Tanto las filas del historial de ejecuciones (incluso sin acceso a los detalles) como los detalles de ejecución muestran una advertencia de comprobación del trabajo remoto para las ejecuciones en estado `cancelling`, `cancelled` e `interrupted`. Las ejecuciones con algún paso que informe `remoteOutcome === 'unconfirmed'` pasan a estado de advertencia, retienen los recibos de confirmación de compilación y despliegue (mostrando **Sin confirmar** en la actividad de despliegue), excluyen los pasos de compilación sin confirmar del último paso de compilación completado y etiquetan los resultados de los pasos (`· Script exited`, `· Remote command exited`, o `· Remote command unconfirmed`). Desde una ejecución interrumpida, utilice **Inspeccionar recibos remotos** para comprobar el destino o **Continuar pasos restantes** para reanudar el trabajo revisado. Al cerrar el panel de detalles de la ejecución, se restaura el foco del teclado en el área visible de la tabla del historial de ejecuciones (o en el cuadro de búsqueda) cuando el sondeo en segundo plano elimina la ejecución de un filtro activo, y se omite la animación de deslizamiento cuando está activo `prefers-reduced-motion: reduce`.

### Trazas {#traces}

`/traces` es el visor de trazas distribuidas con alcance de sistema respaldado
por `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` y
`OmnitronTraces.getServiceMap`. Navegar desde el `traceId` de una entrada de
registro abre y carga directamente las trazas coincidentes en una sola consulta,
conservando el contexto de navegación. La lista de trazas sondea `queryTraces`
cada 15 segundos (pausándose mientras el diálogo de detalles de traza está
abierto, con actualización manual mediante el botón de la barra de herramientas
o la tecla `R`).

Filtre la lista de trazas recientes (hasta 50 trazas coincidentes, paginadas a
10 filas por página mediante `AdminDataTable`) por **Servicio**, **Operación** y
**Duración mín. (ms)**, o restablezca todos los filtros con un solo clic. Al
seleccionar una fila de traza se abre un diálogo modal **Detalles de la traza**
que renderiza **`TraceTimeline`**, mostrando el servicio, la operación, la barra
temporal relativa, la duración y el indicador de estado `ok` / `error` de cada
span. Encima de la lista, **Mapa de servicios** está contraído de forma
predeterminada tras su botón desplegable; al expandirse, ejecuta su propio
sondeo de `getServiceMap` cada 15 segundos y tabula los recuentos de llamadas de
origen a destino, la latencia media y el porcentaje de errores (resaltado siempre
que `row.errorRate > 0`).

### Nodos {#nodes}

`/nodes` — inventario de nodos de la flota. Por cada nodo:
- Estado, nombre de host y marca de tiempo de la última conexión.
- Barra de tiempo de actividad (90 días de segmentos verdes, amarillos y rojos, respaldada por
  `getUptimeBar`).
- La hora de la última comprobación de estado registrada se actualiza junto con el estado del nodo, de forma independiente a la agregación histórica más lenta. Si no es posible leer el historial, se conserva la última evidencia y se muestra una advertencia.
- Prueba de conectividad SSH.
- Acciones por nodo: vaciar (drain), eliminar y editar.
- Editar el host, el puerto SSH, el usuario o el método de autenticación de un nodo borra cualquier borrador de credenciales SSH introducido y bloquea **Guardar** hasta que se seleccione explícitamente una clave de la lista o una contraseña para el nuevo destino; las claves descubiertas nunca se seleccionan automáticamente. Cambiar el nombre de un nodo conserva sus credenciales almacenadas. Reemplazar una clave cifrada requiere introducir una nueva frase de contraseña o marcar explícitamente la opción para eliminar la frase de contraseña almacenada. Perder el acceso al descubrimiento de claves borra únicamente los campos de clave y frase de contraseña.
- **Diagnosticar** informa sobre la participación en el clúster, las aplicaciones de nodo en mal estado (haciendo caducar las comprobaciones de disponibilidad obsoletas en lugar de presentar aprobaciones antiguas como actuales) y las operaciones de destinatario anunciadas por ese backend; los filtros de nodos en mal estado mantienen el foco mientras se investigan los diagnósticos acotados. La falta de evidencia de participación de un daemon antiguo se muestra como desconocida.

- **Instalar Omnitron** (`InitialInstallDialog`, `OmnitronNodes.installInitialNode` / `getInitialNodeInstall`): se muestra a los usuarios `admin` en nodos Linux x86-64 no locales desconectados sin un Omnitron activo (cambiando a **Estado de la instalación** mientras hay una solicitud en curso). Al abrir el diálogo se lee de forma pasiva el registro `InitialNodeInstall` existente en el controlador sin mutar nada; al confirmar **Instalar** se envían únicamente el `nodeId` registrado y un ID de solicitud UUIDv4 generado por el cliente (nunca rutas, comandos, cuentas ni URL) y no se instala ninguna aplicación. El controlador selecciona la distribución Linux x64 `v24.10.0` publicada de su propio commit limpio (`xec publish-initial-runtime`), comprueba los paquetes, la cuenta, el disco y systemd, instala y verifica `Owner PID`, `Guardian PID` y `Backend PID` además de las actualizaciones gestionadas, y habilita el arranque automático al iniciar el sistema. El diálogo realiza el seguimiento de la solicitud activa en `sessionStorage` por pestaña (lo que requiere un contexto seguro), sondea cada 2 segundos a través de las fases (`inspecting` → `preparing` → `transferring` → `installing` → `registering` → `starting` → `verifying` → `ready` / `blocked`), ofrece **Reintentar** únicamente ante un rechazo previo a la preparación con `retryable: true`, mantiene contraíble la sección **Detalles de la instalación** (`Node`, `Request`, `Commit`, `Artifact SHA-256`, `Updated`), conserva la instalación activa al cerrarse (al volver a abrirlo lee el registro original del controlador), proporciona **Comprobar estado** ante advertencias o bloqueos y actualiza automáticamente el directorio de nodos al finalizar.

En **Nodos → Actualizaciones de backend gestionadas**, un administrador elige la
compilación y el orden de los servidores. **Preparar desde el catálogo del
controlador** distribuye un entorno de ejecución sellado coincidente a cada
servidor. La preparación devuelve un enlace de inmediato y muestra el progreso de
calificación, un temporizador en vivo del tiempo transcurrido, etiquetas
**Actual en la verificación previa** y `preflightSelectionRevision` bajo
**Detalles del propietario y reversión**. Revise el candidato, el propietario y el
objetivo de reversión de cada servidor antes de elegir **Aplicar plan revisado**.
Los diseños estrechos ajustan en varias líneas las etiquetas largas de estado de
despliegue y de destino (`multilineChipSx`), colocan **Comprobar estado** antes de
**Último despliegue** y sitúan el foco del teclado en el encabezado
**Actualizaciones de backend gestionadas** antes de que **Aplicar plan revisado**
o **Reconciliar estado del nodo** se deshabilite o desaparezca al enviar (lo que
evita que mantener pulsada la tecla Intro active un control adyacente). Los
parámetros de URL `?rollout=` repetidos o en blanco se rechazan restableciendo
**Último despliegue**; una protección por pestaña mediante `sessionStorage` y
estado en curso bloquea los clics duplicados de planificación o aplicación
mientras se reconcilia, descarta recibos obsoletos o regresivos
(`discardSuperseded`), ofrece los controles **Comprobar estado** y **Seguir
solicitud** y actualiza automáticamente la tabla de nodos una vez que un
despliegue alcanza un estado terminal. Los usuarios con permiso de visualización
pueden volver a abrir el recibo para ver qué se completó y dónde se detuvo la
ejecución. Consulte el
[traspaso de flota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
para obtener información sobre la preparación de artefactos, los comandos de la
CLI y la recuperación.

### Copias de seguridad {#backups}

Abre **Infraestructura → Copias de seguridad** (`/backups`, ámbito del sistema) para inspeccionar la cobertura de las copias de seguridad, los registros de archivos y los comprobantes de operación sin ejecutar mutaciones. La página requiere al menos uno de los siguientes permisos: `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` u `OmnitronBackups.listOperations`. Tanto **Copias de seguridad** (`/backups?tab=archives|operations`) como **Configuración** (`/settings?tab=sessions|security|notifications`) admiten URL con `?tab=` aptas para marcadores, historial de Atrás/Adelante del navegador y respaldo según permisos; **Configuración** carga las sesiones activas bajo demanda. Cada pestaña se carga de forma independiente al abrirse con un botón manual **Actualizar** y oculta las filas anteriores si falla una lectura:

- **Cobertura** (`getBackupStatus`): advertencias de pausa de admisión u operaciones sin confirmar, programaciones configuradas (próxima ejecución, resultado de la última pasada, fallos, recuentos omitidos y excluidos), exclusiones programadas y cobertura por stack.
- **Archivos** (`listBackups`): tabla con búsqueda por origen, base de datos, bucket o ID de archivo con fecha UTC y tamaño, indicando explícitamente los orígenes heredados no registrados y el alcance del cuerpo de objetos.
- **Operaciones** (`listOperations`): comprobantes de copia de seguridad y restauración pendientes y revisados, incluidos los ID de operación y los estados `Reviewed · outcome still unknown`.

Los registros de archivos y los nombres de programación mostrados provienen del índice del controlador; no verifican la accesibilidad del destino ni demuestran la disponibilidad para restaurar. Usa [`omnitron backup`](./cli.md#backups) para mutaciones y recuperación operativa.

### Proyectos {#projects}

`/projects` es el registro de proyectos con ámbito de sistema, que se actualiza cada 15 segundos mientras la pestaña es visible y se refleja en el selector de espacio de trabajo del encabezado. Busca proyectos registrados por nombre o ruta; cada tarjeta muestra el nombre visible y el identificador de registro del proyecto, el recuento de stacks activos frente al total de registrados (separando las fuentes de configuración principales de las importadas), la ruta absoluta del directorio, los stacks habilitados y la antigüedad del registro; al seleccionar la tarjeta se abre el espacio de trabajo de ese proyecto. Las ediciones de registro protegen contra revisiones obsoletas cuando los metadatos del proyecto cambian de forma concurrente.

Las acciones disponibles siguen los permisos de `OmnitronProject`:

- **Crear proyecto** (`reviewProjectCreation` y `createProject`): genera la estructura de un proyecto inicial revisado.
- **Añadir proyecto existente** (`addProject`): registra un directorio de repositorio existente que contiene una configuración de Omnitron (después de previsualizarlo con `omnitron init --existing --check`).
- **Importar stacks** (`importConfiguration`): adjunta configuraciones de stacks de subdirectorios al proyecto seleccionado.
- **Configuración del proyecto** (`updateProject`): actualiza la ruta del repositorio registrado y enumera las configuraciones de stacks adjuntas.
- **Eliminar registro** (`removeProject`): anula el registro del proyecto sin eliminar ningún archivo ni recurso retenido en el disco, mostrando los motivos de bloqueo (incluido `runningStacks > 0`) cuando la eliminación está bloqueada.

### Sistema {#system}

Abre `/system` para inspeccionar el host que ejecuta un demonio. **Host** selecciona el demonio conectado o un nodo de malla registrado cuando tu rol permite lecturas remotas. El nodo seleccionado y la pestaña de detalles figuran en la URL. Cada lectura identifica el host que informa, la hora de recopilación y la duración. **En vivo** consulta cada cinco segundos mientras la pestaña es visible. Páusalo para comparar cifras o usa **Actualizar instantánea del sistema** para obtener una observación única.

En Omnitron 0.4.15, **Inspeccionar almacenamiento** abre las lecturas de hardware cuando el host seleccionado informa de un fallo. En la pestaña **Almacenamiento**, el estado del hardware y la capacidad del sistema de archivos permanecen visibles de forma independiente. Puedes ver cuántos miembros del espejo están sincronizados incluso cuando un sistema de archivos tiene abundante espacio libre. Consulta [Diagnosticar un espejo degradado](diagnostics.md#host-storage-health).

El controlador solicita al nodo seleccionado su propia instantánea a través de la malla autenticada. Ambos extremos deben admitir esta lectura. Si un nodo más antiguo rechaza la credencial de la malla, la página indica el nombre del nodo y el permiso que se debe comprobar. Un lector (`viewer`) puede seleccionar un nodo. La credencial del nodo solo puede responder por su propio host.

La carga de CPU, la memoria comprometida, el montaje más lleno y el rendimiento de red comparten un resumen compacto. **Resumen** incluye el tiempo de actividad del host y del demonio, la memoria del proceso, la compilación informada y la carga por núcleo expandible. **Almacenamiento** enumera todos los montajes informados por uso con sus bytes disponibles. **Red** enumera las interfaces externas informadas con ambas familias IP y la velocidad de enlace. En los pares actualizados, la tasa agrega las interfaces externas activas una vez que hay muestras disponibles. Los pares más antiguos informan su alcance original de muestreo de red.

Una instantánea parcial indica cada recopilador faltante y su motivo. Un par no disponible conserva su última observación con una advertencia. Cambiar de host borra la lectura anterior. Una instantánea de más de 15 segundos de antigüedad se marca como obsoleta. Un reloj remoto adelantado más de 15 segundos se informa por separado. La CLI y los agentes pueden obtener la misma instantánea con `omnitron --json system --node <id>`.

### Creador de paneles {#dashboard-builder}

Abre `/dashboard-builder`, selecciona un panel y luego elige **Editar diseño**. **Añadir panel** te permite elegir recuentos de aplicaciones y totales de recursos, historial retenido de CPU o memoria, fallos y reinicios, tiempo de ejecución del controlador o alertas activas. Configura el título, el ancho y el nombre exacto opcional de la aplicación. Un panel de aplicación sigue al proyecto y stack seleccionados. Los paneles del controlador identifican su ámbito explícitamente.

Usa las opciones de un panel para editarlo, moverlo hacia delante o hacia atrás (incluidos los movimientos directos con el teclado con protección frente a conflictos ante ediciones de diseño concurrentes) o eliminarlo. Estas acciones funcionan desde el teclado. Las tarjetas se redistribuyen en una sola columna en pantallas estrechas. La acción **Datos** de un gráfico abre las observaciones exactas que lo respaldan. Los gráficos históricos utilizan muestras retenidas con sus marcas de tiempo originales. Las muestras faltantes dejan huecos. Una fuente no disponible o un permiso faltante aparece en el panel afectado. Una solicitud de alerta fallida no puede convertirse en un recuento de cero.

Con **En vivo** en pausa, seleccionar otra fuente de datos o ventana de historial realiza una lectura única. **Actualizar** solicita otra observación.

**Opciones del panel → Configuración** cambia el nombre, el intervalo de actualización y la ventana de historial. **Nuevo panel** inicia un tablero vacío. **Duplicar** crea un diseño independiente. **Exportar diseño** e **Importar diseño** transfieren JSON versionado entre navegadores. Las importaciones validan el diseño y crean un panel separado. Las ediciones de diseño se guardan en este navegador. Si el almacenamiento rechaza una escritura, exporta el diseño de la sesión antes de cerrar. El documento contiene definiciones de paneles y filtros. Las mediciones y los permisos provienen de la Console receptora.

### Configuración {#settings}

`/settings` utiliza cuatro pestañas de Prism para la cuenta con sesión iniciada y las preferencias de alerta locales del navegador:

- **General**: muestra el perfil de la cuenta actual (nombre de usuario, nombre visible, rol, ID de usuario) junto con la tarjeta **Entorno de ejecución del backend** (`BackendRuntimeCard`).
- **Seguridad**: cambio de contraseña de autoservicio validado en el cliente con `consolePasswordError` antes de llamar a `OmnitronAuth.changePassword`.
- **Sesiones**: enumera las sesiones activas de `OmnitronAuth.getActiveSessions`, marca la sesión `current`, revoca sesiones individuales distintas de la actual mediante `OmnitronAuth.signOut` y ofrece **Revocar todas las demás** cuando hay más de una sesión adicional activa.
- **Notificaciones**: interruptores locales del navegador (`localStorage`) para notificaciones de escritorio (solicitando el permiso `Notification` del navegador al activarse), alertas sonoras y el umbral de gravedad mínimo (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

La selección de tema (**Claro**, **Oscuro**, **Usar tema del sistema**) se encuentra en el menú **Cuenta** del encabezado en lugar de en una pestaña independiente de Configuración.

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

El token de acceso se guarda en `sessionStorage` bajo la clave `omnitron_token` (mediante `SessionTokenStorage` de Prism). Al cerrar sesión se borra y se llama a `OmnitronAuth.signOut({ sessionId })`. Los métodos `signIn`, `validateToken`, `validateSession`, `refreshSession` y `signOut` declaran acceso de transporte anónimo. Los ID de sesión siguen siendo credenciales al portador; el cierre de sesión autenticado comprueba además la propiedad.

## RBAC en la interfaz de usuario {#rbac-in-the-ui}

La aplicación web utiliza los tres roles humanos del demonio (`viewer`, `operator`, `admin`) a través de `OmnitronAccess.describe()`. La respuesta se construye a partir de los decoradores RPC activos y las reglas de autorización. No existe ninguna matriz de roles mantenida de forma independiente en el navegador.

| Superficie | Comportamiento |
| --- | --- |
| Navegación y páginas protegidas | Se muestran únicamente cuando se concede el método de lectura subyacente (`/audit` requiere tanto `OmnitronAudit.available` como `OmnitronAudit.list`; `/pipelines` del proyecto requiere `OmnitronPipelines.listWorkspace`; `/backups` requiere cualquier permiso de lectura de `OmnitronBackups`) |
| Controles de mutación y diálogos | Se ocultan cuando falta la capacidad RPC correspondiente |
| Acceso | Muestra los permisos de método de la cuenta actual; los controles de cuenta de administrador requieren sus propios permisos |
| Espacio de trabajo SSH | Solo administrador, con comprobaciones de sesión activa y propiedad en cada operación |
| Configuración | Preferencias de la cuenta o sesión actual y cambios de contraseña |

`useAccess()` y `Can` consumen capacidades tipadas `service.method`; `AccessBoundary` utiliza la entrada de autenticación exclusivamente de guarda de Prism. Una verificación ausente o fallida no concede nada. El demonio aplica de forma independiente cada solicitud. Consulta [Acceso a Console](./access.md) para conocer los límites y puntos de extensión.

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

Los canales se validan frente a `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, etc.; los nombres desconocidos devuelven `400 Bad Request`), y `unsubscribe()` no recibe argumentos porque libera la suscripción del par llamante. Console utiliza dos transportes para una misma API de Netron. Las llamadas tipadas como `OmnitronLogs.queryLogs` y `OmnitronNodes.getKernelRollout` usan el transporte HTTP bajo `/netron/` (distinguiendo las caídas ambiguas del transporte de los fallos confirmados mediante `isLostRpcAcknowledgement` de `@omnitron-dev/omnitron/dto/services`). Los eventos push usan el transporte WebSocket en `/ws`. El navegador autentica su par de Netron y se suscribe mediante `OmnitronEvents`.

La aplicación web se suscribe a través de un único `DaemonWsClient` (`src/netron/ws-client.ts`) que alimenta el almacén compartido en tiempo real. La barra de estado mantiene una suscripción durante toda la sesión autenticada de Console, incluido el acceso directo a Acceso, Archivos o Terminal. Las suscripciones de página comparten la misma conexión; salir de una página no desconecta la barra de estado.

**En vivo** significa que tanto la autenticación como la suscripción a eventos han tenido éxito. **Sondeo** significa que el envío push no está disponible y un sondeo acotado proporciona las actualizaciones. Liberar el último consumidor restablece el estado de la conexión de inmediato; una página conectada previamente no puede dejar atrás un indicador de En vivo obsoleto. El cierre de sesión y las sesiones revocadas cierran sus suscripciones. Estas reglas se aplican a cada rol autorizado.

## Modos de compilación y ejecución {#build--run-modes}

### Modo de desarrollo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

El cliente RPC utiliza una `baseUrl` relativa, por lo que el servidor de desarrollo de Vite redirige las solicitudes hacia el demonio (consulte `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP del demonio) y `/ws` → el transporte WebSocket de Netron del demonio en `:9802`. El demonio ya debe estar en ejecución (`omnitron up`).

El servidor de desarrollo se sitúa deliberadamente en `9810`, fuera del rango `9800`–`9803`. Antes solicitaba `9802` —el puerto WebSocket del demonio—, por lo que no podía iniciarse mientras estuviera en ejecución el demonio con el que debía comunicarse, y su propio proxy `/ws` apuntaba de vuelta hacia sí mismo. Inicie sesión con la misma cuenta que utiliza en la compilación de producción: la migración `001_initial_schema` inicializa un único usuario `admin` con la contraseña `admin` en el primer arranque del demonio, y esta contraseña debe cambiarse en Configuración → Seguridad antes de exponer el servicio externamente. El inicio de Console recurre a la interfaz loopback mientras esta credencial inicial siga en uso. Un nodo maestro rechaza el registro público TCP/HTTP/WebSocket hasta que la comprobación de credenciales confirme que la credencial inicial ya no se acepta; si la comprobación no está disponible, también se rechaza la publicación.

### Compilación de producción {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

El paquete compilado se genera en `webapp/dist/`. El demonio **no** lo sirve directamente: `omnitron webapp start` inicia un contenedor `omnitron-nginx` que monta `dist/`, lo sirve en `:9800` y actúa como proxy inverso de `/netron/*` hacia el listener HTTP del demonio (`:9801`) y de `/ws` hacia su transporte WebSocket (`:9802`).

Un contenedor nginx en ejecución puede leer este directorio directamente. Para realizar validaciones mientras Console está sirviendo tráfico, utilice la [compilación aislada](#publishing-console-updates) desde la raíz del repositorio de Omni. El directorio de salida debe ser nuevo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Active el backend y el frontend conjuntamente cuando un cambio agregue servicios RPC. `OmnitronAccess` y `OmnitronTerminal` se registran durante el arranque del maestro; copiar los recursos del navegador por sí solo no puede activarlos. Planifique el reinicio del demonio en torno a las cargas de trabajo supervisadas, verifique los nuevos servicios mediante la CLI y luego cambie los recursos servidos. Mantenga disponible el frontend anterior para poder revertir si fuera necesario.

Antes del reinicio, registre el estado de cada aplicación y el estado de sus procesos secundarios, no solo el recuento total en línea. Compruebe que los ejecutables nativos sigan existiendo, que el grafo de dependencias instalado resuelva la instancia de Titan prevista y que las comprobaciones inmutables del entorno de ejecución se superen. Los procesos de larga duración pueden permanecer saludables incluso después de que sus dependencias en disco se hayan vuelto incompatibles con un inicio desde cero.

Conserve el backend anterior, el frontend, la configuración, una instantánea consistente de la base de datos, los archivos de bloqueo y los artefactos de dependencias reales. Una revisión de código fuente o un manifiesto de hashes por sí solos no pueden reconstruir un entorno de ejecución enlazado en desarrollo que no haya sido archivado. No sustituya el hash de integridad antiguo de un experimento para admitir nuevas dependencias; registre una continuación distinta y conserve sus resultados anteriores.

Después de la activación, verifique los permisos efectivos con `omnitron access show`, compare cada proceso que estaba en ejecución previamente con la línea base y compruebe el estado de salud de la aplicación además del estado del proceso. Pruebe las vistas de administrador, operador y visor, la revocación de sesiones y una conexión SSH verificada de forma independiente. Compruebe que los cambios de confianza y los eventos del ciclo de vida de la terminal aparezcan en Auditoría. Elimine las cuentas de prueba temporales y cierre los shells de prueba tras la verificación.

### Abrir la aplicación web {#open-the-webapp}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia el contenedor `omnitron-nginx` que sirve contenido estático y puerta de enlace (`-f`/`--force` lo recrea) |
| `omnitron webapp stop` | Detiene y elimina el contenedor nginx |
| `omnitron webapp status` | Informa si el contenedor de la consola está en ejecución / saludable |
| `omnitron webapp open` | Abre la aplicación web en ejecución en el navegador del sistema (la inicia primero si está detenida) |

Todos los comandos del ciclo de vida de Console admiten `--json` con un único resultado estructurado y sin texto de progreso. Un fallo en una operación posterior tras un inicio exitoso se informa como `outcome: "applied"`, en lugar de dar a entender que Console se detuvo de nuevo. Utilice `omnitron --json webapp status` para inspeccionar el estado observado del contenedor; consulte [Salida de la CLI y resultados del ciclo de vida](./cli.md#webapp-console-ui).


## Selector de proyectos {#project-switcher}

El encabezado muestra el espacio de trabajo indicado por la URL actual. Utilice el menú de espacios de trabajo para volver a visitar un proyecto. Abrir un enlace hacia otro proyecto le lleva al propietario del recurso, incluso en una pestaña nueva. El botón Atrás del navegador vuelve a la dirección anterior y a su filtro de pila.

## Datos vacíos y no disponibles {#empty--error-states}

Un inventario completado con cero entradas muestra un estado vacío. Un fallo en la lectura inicial muestra su error y una acción para reintentar. Cuando una actualización falla después de un éxito previo, las páginas que conservan la última observación la etiquetan como obsoleta. La denegación de acceso borra las lecturas protegidas en la vista afectada. Una respuesta tardía de la vista anterior no puede volver a poblarla. Compruebe el espacio de trabajo actual y los permisos antes de reintentar.

## Características de rendimiento {#performance-characteristics}

- **División de código (code-splitting)** — cada página se carga mediante `React.lazy`.
- **HMR** — Vite + SWC; instantáneo en desarrollo.
- **Sondeo + envío (push)** — las páginas sondean al demonio en un intervalo y el almacén en tiempo real compartido de `zustand` aplica los eventos recibidos; no hay capa de caché de TanStack/React Query. `usePolledResource` y `usePollingEffect` vinculan el sondeo en `useLayoutEffect` (actualizando las referencias de los callbacks solo después de renderizados confirmados) para que `<Suspense>` de React desconecte los temporizadores y pause las lecturas en segundo plano mientras una vista está suspendida u oculta, y los lectores de inventario montados permanezcan disponibles durante los sondeos de la fase de diseño (layout).
- **WebSocket** para suscriptores de `OmnitronEvents` — un socket `DaemonWsClient` por pestaña.

## Cómo añadir una nueva página {#adding-a-new-page}

1. Coloque la página dentro de `src/pages/` y registre su ruta diferida en `src/routes/index.tsx`.
2. Declare el alcance de sistema o proyecto de la página, los permisos RPC requeridos y el soporte de filtrado por pila en `src/routes/navigation.tsx`. La barra lateral, la paleta de comandos y el guardia de ruta leen la misma definición. Utilice el generador compartido de URL de espacio de trabajo para enlazar a recursos.
3. Lea los datos a través del servicio tipado de Netron en `src/netron/client.ts`. Reutilice el inventario compartido para datos de proyecto y `usePolledResource` para lecturas actualizadas de forma independiente.
4. Pruebe el acceso directo, los cambios de espacio de trabajo y el rol con menos privilegios que pueda utilizar la página.

## Antipatrones {#anti-patterns}

- **Almacenar secretos en `localStorage`.** Utilice únicamente el token de autenticación; para secretos reales, el lugar adecuado es `OmnitronSecrets` del demonio.
- **Sondear en lugar de suscribirse.** Cuando `OmnitronEvents` ya emite el cambio, utilícelo: ahorra al demonio muchos viajes de ida y vuelta RPC.
- **Omitir `AuthGuard`.** Toda ruta protegida debe ubicarse bajo el envoltorio `<AuthGuard>`; las comprobaciones de autenticación ad-hoc por página acaban divergiendo.
- **Llamar al demonio directamente con `fetch`.** Utilice los proxies de servicio tipados de `src/netron/client.ts`: incluyen el token portador y proporcionan tipos de extremo a extremo a partir de los DTO del demonio.

## Administración de SSH y roles {#ssh-and-role-administration}

[Espacio de trabajo SSH](./terminal.md) ofrece pestañas de terminal independientes, vista dividida, búsqueda, revisión de pegado y un ciclo de vida compartido entre CLI y backend a través de Xec. Se carga de forma diferida y permanece montado entre navegaciones después del primer uso.

[Acceso](./access.md) muestra la política del demonio en ejecución a cada rol humano. Los administradores pueden crear cuentas, cambiar roles y revocar sesiones. Los cambios de cuenta y sus filas de auditoría se confirman conjuntamente; las consultas al directorio de cuentas nunca devuelven hashes de contraseñas ni secretos de segundo factor.

## Navegación compacta y desplazamiento {#compact-navigation-and-scrolling}

Las páginas de Console utilizan una única ruta de migas de pan para la ubicación y la navegación. Un encabezado oculto de nivel uno y el título de la pestaña del navegador mantienen el nombre de la página por motivos de accesibilidad. Los elementos padre de las migas de pan utilizan enrutamiento del lado del cliente, de modo que navegar entre secciones preserva los espacios de trabajo montados y sus sesiones SSH. Las acciones de la página permanecen junto a la ruta; los encabezados de contenido siguen identificando las tarjetas y subsecciones.

El elemento activo de la barra lateral identifica la sección propietaria del recurso abierto. Las migas de pan padre enlazan con inventarios que el operador puede leer. El botón Atrás del navegador restaura la página de origen con su espacio de trabajo y filtro originales.

La carcasa de la aplicación ocupa el área de visualización disponible. Su encabezado, navegación y barra de estado permanecen dentro de la ventana, mientras que las páginas ordinarias se desplazan en la región principal. Los paneles SSH y el lienzo de topología gestionan su propio desplazamiento interno. La barra de estado oculta progresivamente los detalles secundarios en pantallas estrechas, manteniendo el estado de salud de la conexión y de la aplicación. Los tokens de tema de Prism proporcionan los colores de fondo, texto, cursor y selección del terminal.


### Retroalimentación de operaciones {#feedback-for-operations}

El trabajo iniciado por el usuario responde de inmediato en su punto de acción. El componente compartido
`OperationStatus` de Console muestra el nombre de la operación, el contexto relevante y el tiempo de espera
transcurrido; los botones de carga de MUI evitan envíos repetidos. Después de diez segundos, el
estado indica explícitamente que sigue esperando confirmación. Son indicadores de
espera, no estimaciones de progreso. Los lectores de pantalla reciben el estado de la operación
sin una actualización hablada cada segundo; se respetan las preferencias de movimiento reducido.

La conexión y el cierre de SSH, la apertura y el guardado de archivos, los controles de transferencia, los cambios de cuenta y
de rol, las importaciones de pilas, las lecturas/planes/cambios de topología, el guardado de definiciones de automatización,
la limpieza de versiones y la actualización manual de nodos utilizan esta retroalimentación. Los errores permanecen
en el cuadro de diálogo o espacio de trabajo donde se solicitó la operación. Las mutaciones no se
reintentan automáticamente. Un tiempo de espera agotado en una solicitud no debe describirse como prueba de que la
operación remota falló o fue cancelada.

Durante una actualización en segundo plano, la vista autorizada actual puede mantener la última
lectura exitosa. Una actualización explícita muestra su propio estado de espera. Las transferencias
mantienen el progreso de bytes/archivos proveniente del demonio; una subida que espera publicación no
implica finalización simplemente porque se hayan transmitido todos los bytes.

El contrato de diseño para cada nueva acción es el mismo: confirmación inmediata,
un estado de espera veraz, un resultado confirmado o un fallo procesable, y detalles
bajo demanda. Mantenga la retroalimentación principal junto al control iniciador; evite
banners y cuadros de diálogo duplicados. La finalización desconocida es un estado distinto, nunca un éxito ni un
porcentaje fabricado. El foco del teclado y los anuncios de estado accesibles forman
parte de la acción, no son un modo de interacción adicional.

La CLI y los agentes deben recibir las mismas categorías de resultados e ID de diagnóstico que
Console. En HTTP RPC, errores numéricos estables distinguen el acceso denegado (403), la
identidad perdida (401), los conflictos (409) y la autoridad no disponible (503). Ni un indicador de carga giratorio
ni una cadena de error en inglés constituyen un contrato de automatización.

### Lectura de un evento de registro expandido {#reading-an-expanded-log-event}

Un evento expandido continúa la fila seleccionada en una sola superficie, con un acento estrecho del
nivel y contexto alineado separado por divisores finos. Los mensajes multilínea conservan
los saltos de línea y los tokens largos se ajustan dentro del área de visualización. En ventanas estrechas, el
mensaje pasa debajo de su hora, aplicación y nivel, y los campos de metadatos se apilan.

**Enter** o **Espacio** sobre la fila la expande. **Escape** contrae el evento y
devuelve el foco al control de despliegue. Los campos de la aplicación, las horas de evento y captura,
el flujo de origen, la traza y las etiquetas permanecen legibles sin necesidad de abrir una tarjeta JSON.
**Evento sin procesar** expone el registro original completo, incluida la secuencia de captura
y los metadatos de recepción. **Copiar JSON** copia ese registro e informa cualquier fallo del
portapapeles con una alternativa de texto seleccionable.

### Tablas, filtros y superposiciones {#tables-filters-and-overlays}

Los componentes compartidos de Prism `Table` y `AdminDataTable` contienen el desplazamiento horizontal dentro de
`TableViewport`. Enfoque una región de tabla con nombre para desplazarse con el teclado; las filas con
`onRowClick` también aceptan Enter y Espacio sin interceptar enlaces o botones
anidados. La paginación permanece fuera de las filas desplazables y se reorganiza cuando su
contenedor es estrecho. `maxHeight` restringe las filas, no la paginación. Console asigna a las
tablas operativas anchas un ancho mínimo legible en lugar de comprimir sus
columnas dentro de la ventana.

Auditoría es un historial exclusivo para administradores de las acciones del plano de control en todos los proyectos;
el selector de espacios de trabajo no lo filtra. Los filtros de recurso, acción y actor
son explícitos. Cada fila muestra una marca de tiempo compacta, la acción, el resultado y el actor.
Expándala con un clic, Enter o Espacio para leer la hora exacta, el recurso, el origen y los
detalles estructurados mediante el mismo renderizador de campos que los registros de aplicación. Escape
contrae los detalles. Los identificadores largos se ajustan dentro de la fila.

Las insignias de actor mantienen la distinción entre **Cliente local** (`omnitron-local`,
CLI o MCP admitidos a través del socket Unix privado), **Sistema** (la acción propia del
demonio), **Servicio** (otro principal del plano de control) y **Usuario** (una cuenta de
Console). La identidad completa almacenada permanece disponible en los detalles; una insignia no
inventa un nombre de usuario ni fusiona distintos principales.

**Cargar anteriores** congela la página visible y sigue el ID de la última entrada. El
servidor ordena los empates de marcas de tiempo por ID y compara las marcas de tiempo dentro de PostgreSQL,
por lo que la menor precisión de marcas de tiempo de JavaScript no puede omitir registros. **Reanudar** o
**Actualizar** vuelve a la página más reciente. Un cursor eliminado requiere actualizar;
un historial no disponible no se representa como un registro vacío y saludable. Los detalles
estructurados están acotados y las credenciales se censuran tanto al escribir como al leer,
incluidos los arreglos anidados de registros anteriores. Los marcadores históricos `[object]`
no pueden recuperar información que nunca se almacenó.

Acceso utiliza un menú compacto de acciones de cuenta, una referencia de roles contraíble y una
búsqueda de permisos borrable con un estado explícito sin coincidencias. Los permisos siguen
proviniendo del demonio; la reorganización visual no cambia la política.

Los formularios y menús heredan las anulaciones de MUI de Prism. Los cuadros de diálogo llenan las áreas de visualización pequeñas usando
`100dvh`; su contenido se desplaza mientras los botones de acción permanecen accesibles. Las etiquetas de menú
largas se ajustan en varias líneas, los pares de formularios se apilan en ventanas pequeñas y las acciones secundarias de cuenta
devuelven el foco del teclado a su disparador al cerrarse. Abra un cuadro de diálogo de confirmación
para revisar una operación; el simple hecho de abrir un menú o formulario no la ejecuta.

La selección de espacio de trabajo utiliza el mismo menú de MUI y el mismo espaciado de Prism que las acciones de fila,
los controles Select y los menús contextuales. Los grupos de menú tienen un espaciado simétrico entre divisores,
y el menú se desplaza dentro del área de visualización como una única región de teclado. Las teclas de flecha
se mueven entre los elementos; Inicio/Fin alcanzan sus extremos. **Agregar proyecto** abre el formulario de
registro existente y se ofrece únicamente con `OmnitronProject.addProject`; abrir
el formulario no registra nada.

Ejecute todas las pruebas de Console con `pnpm --dir apps/omnitron/webapp test`. Este comando
incluye tanto las pruebas de `test/webapp` como las pruebas ubicadas junto al código en `webapp/src`, utilizando los mismos alias
que la suite del paquete, incluidos los puntos reales de conexión de nodos de topología.

Console pasa el tema compartido `omnitronTheme` de Prism a `PrismProvider`. El tema proporciona las superficies claras y oscuras, la geometría de los componentes y los estados de interacción.

## Espacio de trabajo de automatización {#automation-workspace}

Los administradores utilizan **Pipelines** para editar dependencias de tareas, seleccionar objetivos de ejecución y revisar una definición exacta antes de iniciar una ejecución. Abra una ejecución registrada para inspeccionar sus pasos y su salida. [Ejecución y recuperación de pipelines](./automation.md)

**Flows** conecta orígenes, decisiones y salidas. Un administrador puede probar un evento de ejemplo e inspeccionar un efecto propuesto antes de activar el grafo en el espacio de trabajo seleccionado. [Construir un flujo de eventos](./flows.md)

**Agent Studio** conecta a un operador con un equipo mediante conectores de suscripción locales. En el espacio de trabajo del sistema, una entrevista puede recomendar una plantilla inicial de proyecto. En un espacio de trabajo de proyecto, la conversación pertenece a ese proyecto y puede limitarse a una pila. Los borradores, los archivos adjuntos y los envíos pendientes permanecen aislados en su conversación original, y se rechazan los ID de destino de consulta duplicados. El operador revisa la propuesta. La creación de archivos y el despliegue utilizan los permisos y el proceso de revisión de sus respectivos servicios. [Probar Agent Studio](./studio.md#try-agent-studio)

## Configuración de observación {#watch-configuration}

Volver a habilitar la observación utiliza la última configuración de arranque o recarga aceptada por el demonio, incluida una configuración seleccionada de un proyecto registrado. No vuelve a descubrir una configuración no relacionada desde el directorio de trabajo del llamador. Los observadores de compilación para aplicaciones registradas aparecen en el mismo estado de observación que los observadores de archivos clásicos.

Las lecturas de definiciones, las compilaciones iniciales y las recompilaciones en modo de observación resuelven las etiquetas de origen
y los diagnósticos del compilador en relación con la entrada de origen. No dependen del
directorio de trabajo del proceso controlador. El código fuente de los paquetes del espacio de trabajo se compila
bajo la misma política de resolución; los paquetes instalados mantienen su identidad de
dependencia en tiempo de ejecución.


## Espacio de trabajo de archivos {#file-workspace}

[Archivos](./files.md) proporciona dos ubicaciones de nodo independientes con pestañas, edición de texto con verificación de versiones y copias duraderas entre nodos. Las pestañas de Prism y las vistas de tabla comparten la carcasa de Console; CodeMirror se carga solo cuando se abre un documento. Las ventanas estrechas conservan ambos paneles detrás de un selector A/B. La exportación predeterminada es `/`, limitada por la autorización del administrador y la cuenta del sistema operativo del demonio; la configuración del nodo puede restringir las raíces, hacerlas de solo lectura o deshabilitar el acceso. Al seleccionar un directorio se exponen modos explícitos de archivo comprimido y de empaquetado y restauración, con formatos sondeados en los nodos elegidos. El progreso de la transferencia distingue entre instantáneas, codificación, bytes de red, restauración y publicación incompleta; los fallos de limpieza mantienen una acción de reintento dedicada.


## Contratos de API compartidos {#shared-api-contracts}

Console y la CLI comparten los contratos de transmisión exportados por `@omnitron-dev/omnitron/dto/services`, junto con contratos internos aislados de lanzamiento de servicios (`InternalServicePlan`, `InternalGroupPin`, `InternalProcessPin` en `shared/dto/internal-service.ts`). La cobertura de copias de seguridad, las consultas de auditoría, el estado de salud de los nodos, el progreso del despliegue gradual y el progreso de compilación de versiones se declaran en la capa común de DTO; las implementaciones del demonio consumen las mismas definiciones. Las exportaciones de tipos de servicio existentes permanecen disponibles por compatibilidad. La verificación de tipos de Console no carga módulos del demonio, base de datos, comandos, servicios ni implementaciones de tiempo de ejecución, y una prueba de regresión del grafo del compilador verifica el grafo completo de archivos resueltos de Console utilizando el mismo compilador `@typescript/native` invocado por `build-console`.

## Publicación de actualizaciones de Console {#publishing-console-updates}

Desde una copia de trabajo del código fuente, `pnpm --filter @omnitron/console build` verifica los tipos y
compila en un directorio temporal antes de publicar. `omnitron webapp build`
usa la misma ruta. Nunca permite que Vite vacíe el directorio que nginx está sirviendo.

Los recursos con hash se admiten antes de reemplazar el nuevo HTML de forma atómica, mientras el
directorio montado permanece en su sitio. Las URL existentes no pueden cambiar sus bytes.
El publicador conserva al menos tres generaciones y un período de gracia de siete días;
la limpieza solo elimina archivos registrados en su libro de publicación cuyos bytes no hayan
cambiado. Nunca depura archivos no relacionados. El libro de registro y un bloqueo exclusivo de escritura
se encuentran junto a `dist`, fuera de la raíz web. Un publicador terminado de forma abrupta deja un bloqueo
con su PID para inspección; verifique que el proceso se haya detenido antes de eliminarlo.

El congelador de entorno de ejecución rechaza un paquete que contenga un directorio `webapp` sin
`webapp/dist/index.html`. Incluya la versión completa precompilada de Console antes de congelar;
un paquete intencionalmente sin interfaz gráfica omite `webapp` por completo. Nunca altere un entorno de ejecución
sellado para añadir recursos faltantes: prepare un artefacto completo, verifíquelo, luego
actívelo mediante el flujo de trabajo de [traspaso del backend](./backend-handoff.md) y
reconcilie el contenedor de Console con `omnitron webapp start`.

Solo se almacenan en caché las respuestas exitosas de recursos: las URL con hash de contenido son inmutables;
los recursos sin hash requieren revalidación tras una hora. Las respuestas fallidas, incluidos los
fragmentos faltantes (404), usan `Cache-Control: no-store`. Esto evita que un archivo temporalmente
ausente mantenga al navegador en una ruta fallida después de la recuperación. Los navegadores
que almacenaron en caché dichos fallos de versiones anteriores pueden requerir una recarga forzada.

Una pestaña abierta conserva su compilación cargada. Console compara su identificador de compilación con la
versión en `/console-version.json` usando el
[monitor de actualizaciones de Prism](../frontend/prism/components.md#update-notices).
Dos avisos ofrecen **Recargar** por motivos distintos.

- **Actualización de Console disponible.** El servidor informó un identificador de compilación diferente.
- **No se pudo cargar esta página.** Falló la carga de un recurso. Compruebe la
  conexión antes de asumir que hay una nueva compilación disponible.

Una ruta fallida mantiene montados los editores y terminales abiertos. Guarde su borrador
y revise cualquier operación pendiente antes de elegir **Recargar**. La protección contra cambios
sin guardar del editor de archivos también se aplica a una recarga explícita. Console
no actualiza automáticamente la página ni repite un comando.

Desde la raíz del código fuente de Omni, use `pnpm exec xec build-console --out-dir`
con un nuevo destino para comprobar, empaquetar y sellar un candidato. Para publicar
desde una copia de trabajo revisada, ejecute el siguiente comando. Vuelve a compilar
y actualiza `webapp/dist` de esa copia de trabajo.

```bash
pnpm exec xec build-console
```

Conserve la copia de trabajo revisada, el bloqueo y los recursos anteriores para recuperación. Una actualización exclusiva de Console no reinicia el
daemon, las aplicaciones ni los workers de experimentos. La actualización del código del backend sigue siendo una
[operación de mantenimiento del daemon](./daemon.md#updating-a-source-runtime) independiente.

Console configura el motor de gráficos usado por Prism con los renderizadores de líneas/áreas y barras,
leyendas, interacción por teclado, barra de herramientas, exportaciones y anotaciones.
Otros consumidores de Prism mantienen su motor predeterminado. Añada más importaciones de gráficos en
`src/charts.ts` de Console cuando introduzca otro tipo de gráfico. Los fragmentos de MUI/Emotion
conservan el orden de inicialización del código fuente; pruebe la aplicación compilada en un navegador después de
cambiar las reglas de fragmentación, no se limite a comprobar un código de salida exitoso del empaquetador.

La suite de regresión del publicador incluye reemplazo interrumpido de HTML, recursos de
pestañas abiertas existentes, conflictos de URL inmutables y retención acotada. Ejecútela con
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica en los diagnósticos de nodo {#historical-coverage-in-node-diagnostics}

La lectura de replicación separa una cola actual saludable de la cobertura anterior a que
existieran recibos durables. Expanda **Historial previo a los recibos · cobertura y brechas**
para ver cada rango de origen auditado, filas comprobadas/esperadas, registros existentes y
restaurados, hora de verificación, precisión retenida e historial anterior no disponible.
Esto utiliza la misma evidencia que `omnitron node check`; consulte el
[procedimiento de recuperación](./cluster.md#history-before-delivery-receipts).

Cuando una recuperación revisada cierra una brecha conocida, la sección desplegable muestra su explicación,
hora de verificación y fuente de prueba independiente. La auditoría original sigue disponible;
ninguna advertencia sin resolver se borra por una lectura exitosa de la cola actual.


### Seguimiento de registros en vivo e historial completo {#live-log-tail-and-complete-history}

La tarjeta de aplicación comienza con hasta 200 entradas de registro. Con un cursor, el
seguimiento en vivo consulta en intervalos de dos segundos con una ventana acotada de hasta 50
eventos coincidentes por consulta y retiene hasta 2000 filas en el navegador. Una ventana llena
se marca explícitamente: una ráfaga puede superar lo que muestra el seguimiento. Use un
rango temporal histórico y paginación para consultar el registro completo retenido en la base de datos,
incluidos los eventos que llegan tarde con marcas de tiempo de origen anteriores. Los indicadores de captura/diario
y confirmación de base de datos describen el almacenamiento durable independientemente de
esta visualización acotada. Un indicador de ingesta saludable no implica que todas las
filas almacenadas estén actualmente en pantalla.


### Versiones y despliegues actuales {#releases-and-current-deployments}

La vista **Estado del despliegue** en Versiones y en los detalles del stack combina el
inventario existente del proyecto con el historial de despliegues. Muestra el recuento real de
aplicaciones en ejecución/configuradas de cada stack y la accesibilidad de los nodos. El último despliegue
registrado aparece fechado y enlazado por separado. El recuento de artefactos almacenados del controlador
usa el filtro de proyecto seleccionado. Compilar un artefacto no inicia un stack.
Los administradores pueden abrir **Versiones → Depurar** para previsualizar la depuración limitada al proyecto o
de todo el sistema (protegiendo las selecciones de stack activas) y confirmar el borrado
con el resumen SHA-256 `review` revisado de la vista previa. **Versiones → Compilar**
(`Project commit` y `Compare with`) y la preparación de versiones del emisor validan los
OID de Git completos en minúsculas (SHA-1 de 40 caracteres o SHA-256 de 64 caracteres), exigen
formatos de objeto Git coincidentes entre el commit del proyecto y la base de comparación, y
retienen los recibos de compilación o despliegue cuyos pasos informen
`remoteOutcome === 'unconfirmed'`.

**Historial: prueba** es una etiqueta histórica neutral. **Git: sin rama remota** describe
una observación del control de código fuente en tiempo de compilación, no un despliegue local. Los procesos que
no atestiguan su versión actual muestran **Versión actual no informada**. Las lecturas
fallidas y los nodos inalcanzables permanecen desconocidos. Las actualizaciones de inventario reutilizan el almacén compartido
del espacio de trabajo; cambiar de proyecto descarta las respuestas tardías del espacio de trabajo anterior.

Los recibos de lanzamiento verificados aparecen por separado del historial de despliegues, con cobertura por
nodo y motivos concretos para la evidencia faltante o en conflicto. **Inspeccionar
archivos instalados** inicia una comparación explícita de solo lectura con los archivos retenidos.
La acción muestra el progreso y mantiene su resultado con marca de tiempo separado de la identidad de
lanzamiento: los archivos instalados modificados, las versiones base ambiguas y los backends de nodo no
compatibles no se convierten en una versión en ejecución verificada. Los puntos de entrada coincidentes se
etiquetan como comprobaciones parciales, no como integridad total de la instalación.

`omnitron release status <project>` usa el mismo modelo de lectura; añada
`--inspect-installed` para la misma comparación en disco bajo demanda. Consulte
[Versiones y verificación](./releases.md#understand-what-is-built-and-what-is-running)
para conocer los límites de evidencia, el formato JSON y los códigos de salida.

## Véase también {#see-also}

- [CLI](./cli.md) — la misma superficie de operador desde la terminal
- [Referencia de servicios](./services-reference.md) — cada RPC que
  consume la aplicación web
- [Arquitectura](./architecture.md) — dónde se ubica la aplicación web
- [Prism](../frontend/prism/index.md) — proporciona el
  cliente RPC `@omnitron-dev/prism/netron` que usa la aplicación web, además de
  componentes de interfaz seleccionados (la mayor parte de la interfaz es MUI)
- [netron-browser](../frontend/netron/browser.md) — el transporte RPC subyacente
  para navegador sobre el que se construye el cliente netron de Prism
