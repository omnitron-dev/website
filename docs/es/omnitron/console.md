---
sidebar_position: 11
id: "es/omnitron/console"
slug: "/es/docs/omnitron/console"
title: "Consola web"
description: "Encuentra la aplicación adecuada, interpreta en conjunto la disponibilidad y las métricas, y compara una vista de Console con una comprobación de solo lectura en la CLI."
locale: "es"
canonicalId: "omnitron/console"
canonicalSha256: "a61177c13680448f"
---

# Consola web {#web-console}

Console te ayuda a responder dos preguntas diferentes. **¿El proceso está en línea?**
Comprueba su instancia y generación. **¿Puede atender tráfico?** Inspecciona las
comprobaciones de disponibilidad de la aplicación y su observación más reciente.

En una instalación que operes, ejecuta primero `omnitron webapp status`. Cuando
Console esté en ejecución, abre la URL indicada en ese informe e inicia sesión. El atajo
`omnitron webapp open` también puede iniciar una instancia temporal de Console si está detenida.
Usa el comando de estado para realizar una comprobación de solo lectura.

Esta guía sigue la versión [Console 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39/apps/omnitron/webapp).
Utiliza los mismos servicios RPC de Netron que la CLI. El espacio de trabajo seleccionado
y tus permisos determinan qué datos y acciones están disponibles.

## Leer una advertencia {#read-a-warning}

Las capturas de pantalla utilizan datos de ejemplo de una compilación preliminar de Console.
Compara el stack, la disponibilidad y las métricas. Selecciona una imagen para abrirla a tamaño completo.

<ConsoleGuide hydrate="visible" locale="es" />

1. En **Sample → staging → Overview**, compara **Process** y **Health**
   para `search`. Las siete aplicaciones están en línea. Una informa una advertencia.
2. Abre **search → Overview**. Cuatro de cinco comprobaciones pasan. La cola de indexación
   informa 42 documentos en espera, con el más antiguo encolado hace 35 segundos.
3. Abre **Metrics**. Tres solicitudes han devuelto 5xx desde que se inició el
   proceso. El mosaico de latencia cubre 60 segundos y los gráficos muestran cinco
   minutos. No puedes fechar los errores solo a partir de ese total.
4. Usa **View logs** en el resumen de la aplicación para inspeccionar el intervalo
   en torno a la advertencia. Comprueba si la cola se está
   vaciando antes de considerar un reinicio. El conteo por sí solo no puede indicarte
   si la indexación se ha detenido.

Para obtener una segunda vista del mismo stack, usa el
[generador de comandos de solo lectura](./cli.md#inspect-one-stack) con el proyecto
`sample` y el stack `staging`. Si alguno de los nombres difiere de tu objetivo
actual, cambia primero de espacio de trabajo.

### ¿Qué lanzamiento estoy leyendo? {#which-launch}

En la tarjeta de la aplicación local, lee **Runtime → Generation** junto con el
identificador del controlador y el ID de proceso. Una aplicación puede conservar su nombre tras un
reinicio. Revisa estos tres paneles antes de sacar una conclusión.

| Panel | Qué cubre la lectura | Qué hacer a continuación |
| --- | --- | --- |
| **Overview** | El estado del proceso y la disponibilidad son independientes. Un informe de una generación distinta no puede verificar este lanzamiento. | Lee primero las advertencias y los fallos. Si el informe expiró o la actualización falló, revisa la marca de tiempo antes de confiar en resultados anteriores. |
| **Logs** | El seguimiento en vivo sigue al identificador de la aplicación local. Puede abarcar varios lanzamientos. | Compara las horas con el lanzamiento. Usa **Pause** para leer una ventana estable y **Refresh logs** para obtener los registros una sola vez. |
| **Metrics** | El agregado corresponde al identificador local. El historial de CPU y memoria requiere un permiso independiente. | Elige **History** y luego **Data** para ver los valores más reciente, promedio y pico. Un guion significa que no hay muestra actual. Un cero significa un cero medido. |

**View logs** mueve el foco a la pestaña Logs. Guarda en marcadores la URL de la aplicación
con `?tab=logs` o `?tab=metrics`. El texto de búsqueda no se incluye en la URL.
Cambiar de panel detiene las lecturas en segundo plano del panel anterior.

## Alcance del espacio de trabajo y del stack {#workspace-and-stack-scope}

**Omnitron** muestra el controlador y sus procesos locales. **Projects** abre el registro. Elige un proyecto para trabajar con sus stacks, aplicaciones y despliegues. Páginas como **Logs** y **Topology** están disponibles en ambos espacios de trabajo y muestran el inventario correspondiente.

Por ejemplo, supón que los proyectos `reports` y `billing` ejecutan ambos una aplicación llamada `api` en un stack `dev`. Desde el **Overview** del sistema, abre la fila `reports/dev/api`. El destino es `/projects/reports/apps/dev/api`. El encabezado identifica el proyecto y **Applications** está activo en la barra lateral. Con acceso al inventario, la ruta de navegación padre abre la lista de aplicaciones. Un enlace compartido, una nueva pestaña y una recarga identifican todos la misma aplicación. El botón Atrás del navegador vuelve al espacio de trabajo del que venías.

Elige **All stacks** para ver el inventario completo de un proyecto. Elige un stack para acotar las listas, por ejemplo `/projects/reports/apps?stack=dev`. Los detalles del stack tienen su propia dirección, como `/projects/reports/stacks/dev`. Una versión pertenece a su proyecto de compilación y puede tener observaciones de varios stacks. Seleccionar un stack acota esas observaciones y establece el objetivo de despliegue inicial.

La insignia del espacio de trabajo cuenta los stacks del proyecto. El pie de página resume el alcance actual. En pantallas estrechas, el encabezado muestra únicamente el nombre del stack. Abre el selector para leer un nombre largo completo.

## Ubicación coherente de las acciones {#consistent-action-placement}

Las tarjetas horizontales y los controles de fila colocan la eliminación en el borde inicial, con espacio
adicional antes de los comandos ordinarios. Los pies de las tarjetas mantienen esos comandos ordinarios
agrupados en el borde final, y los grupos se ajustan en pantallas estrechas. Los controles que solo muestran iconos
identifican su acción y su recurso para las tecnologías de asistencia.

Los menús de desbordamiento utilizan el componente compartido `RowActions`: primero los comandos ordinarios
y al final los comandos destructivos detrás de un separador. La navegación con teclado sigue ese
orden y Escape vuelve a su activador. Los diálogos de confirmación mantienen Cancel
antes de la confirmación destructiva explícita. Reordenar controles nunca elimina
las comprobaciones de rol, las restricciones de propiedad, los estados deshabilitados ni los pasos de confirmación.

## Un modelo de teclado {#one-keyboard-model}

Console utiliza tres niveles de foco: **Console → región del espacio de trabajo → control**.
El anillo de foco visible marca el control activo; la selección de archivos es independiente del
cursor. La paleta de comandos utiliza la misma navegación autorizada que la barra lateral.
Los comandos de teclado invocan las acciones existentes y preservan las comprobaciones de permisos,
los diálogos de confirmación y los estados deshabilitados.

| Alcance | Teclas | Acción |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Buscar una página o comando disponible |
| Console | Ctrl/Cmd+/ | Abrir la guía de teclado |
| Regiones | F6 / Shift+F6 | Avanzar / retroceder entre navegación, herramientas, tablas y espacios de trabajo |
| Vista actual | `/`, R | Enfocar la búsqueda disponible; actualizar la vista actual |
| Controles | Tab / Shift+Tab | Moverse entre controles; las flechas operan pestañas y menús |
| Tablas | Up/Down, Home/End, Page Up/Down | Recorrer filas; Enter abre, Space selecciona, Escape vuelve a la vista |
| Lista de archivos | Tab / Shift+Tab | Entrar en un panel por su lista de archivos; cambiar entre A/B, incluso en pantallas estrechas |
| Archivos | Escape | Alternar entre la lista de archivos y sus controles |
| Lista de archivos | Shift+Up/Down, Space, Ctrl/Cmd+A | Ampliar la selección, alternar un archivo, seleccionar las entradas cargadas |
| Archivos | Enter, Left/Right, Alt+Left/Right | Abrir, directorio padre/seleccionado, historial de directorios |
| Archivos | Ctrl/Cmd+L | Editar la ruta actual |
| Archivos | F2, F4, F5, Delete | Renombrar, abrir/editar, copiar al otro panel, mover a la papelera |
| Logs | Home | Saltar a los registros mostrados más recientes |
| Topology | 0, 1 | Ajustar el grafo, restaurar escala legible |

Al entrar en un panel de archivos mediante Tab desde la barra lateral, F6 o foco programático, el foco recae en
su lista de archivos, igual que al seleccionar una fila con el puntero. Tab entonces alterna entre A/B.
Escape entra en las herramientas del panel, donde está disponible la navegación ordinaria con Tab; Escape
vuelve a la lista. Al interactuar con un campo de entrada o un selector, se preserva deliberadamente su
comportamiento nativo. F6 se mueve entre regiones del espacio de trabajo, excluyendo las rutas de navegación anidadas.
También sale de la entrada SSH; en un diálogo de editor alterna entre las pestañas, herramientas
y documento de ese diálogo, nunca hacia controles en segundo plano. Sus otros atajos y la entrada de texto permanecen en esa superficie;
Console no intercepta comandos escritos, texto en composición ni eventos de tecla ya gestionados.
Los diálogos suspenden los comandos en segundo plano. Un espacio de trabajo de Files o SSH retenido y oculto
no puede ejecutar atajos para otra página.

La paleta de comandos utiliza `CommandPalette` de Prism; el comportamiento compartido de tablas y búsqueda
proviene de `TableViewport` y `SearchInput` de Prism. Las nuevas secciones de Console deberían usar
estas primitivas y `data-keyboard-region` para regiones significativas. Los botones existentes de
búsqueda/actualización pueden exponer `data-console-command`; los espacios de trabajo especializados
registran acciones contextuales con `useConsoleActions`, activas únicamente mientras son visibles.
Evita instalar otro listener global de keydown. Mantén el callback de cada comando
compartido con su control de puntero y vuelve a comprobar los permisos en el límite RPC.

## Evidencia de dependencias en la topología {#dependency-evidence-in-topology}

Topology combina el estado medido de procesos y contenedores con las relaciones configuradas.
`OmnitronProject.getTopology` utiliza las mismas definiciones de aplicación, el mismo resolvedor de
infraestructura, la misma precedencia de entorno y las mismas referencias de bóveda de stack que el generador de lanzamientos.
Los diagnósticos de solo lectura utilizan metadatos de arranque capturados y archivos de configuración;
nunca importan los arranques de aplicación ni compilan el código fuente de la aplicación. Los metadatos
se conservan a través de las transferencias entre backends. Cuando no hay ninguna declaración capturada disponible,
las dependencias de archivos y entorno se siguen mostrando y la cobertura se marca como incompleta.
Extrae endpoints de bases de datos, Redis, S3 y servicios declarados, además de `dependsOn`.
No se requiere configuración de grafo independiente. Los servicios compartidos reciben enlaces de
cada consumidor; los endpoints externos son nodos separados con estado **configured / unknown**
hasta que exista evidencia independiente en tiempo de ejecución.
Un endpoint local de loopback puede coincidir con un contenedor compartido en otro proyecto del
mismo daemon cuando su servicio y puerto publicado identifican exactamente a un proveedor.
Las direcciones de loopback remotas permanecen en su nodo físico; las coincidencias ambiguas siguen siendo
endpoints configurados. La vista del sistema limita las advertencias de cobertura específicas de cada aplicación a
las aplicaciones que muestra, mientras que las vistas de proyecto conservan la cobertura de su stack.

Selecciona un nodo y abre **Connections** para inspeccionar proveedores, consumidores y las
claves de configuración que establecen cada relación. Las flechas apuntan del consumidor al
proveedor; los enlaces de propiedad indican **Provisioned for**. Los enlaces de dependencia discontinuos describen
configuración, no tráfico medido. La información de usuario, rutas de URL, parámetros de consulta, hashes
y credenciales nunca entran en esta respuesta de topología. Las definiciones faltantes o la
falta de compatibilidad del backend producen un mensaje de datos incompletos en lugar de un
grafo vacío aparentemente completo.

El espacio de trabajo del sistema combina las aplicaciones y contenedores de este daemon con observaciones
de stack remotas entre proyectos; un espacio de trabajo de proyecto acota ese inventario. Esto no es una traza de paquetes: las
conexiones arbitrarias creadas solo dentro del código de la aplicación no se infieren, y la configuración
actual puede diferir de la de un proceso que aún no se ha reiniciado. Un contenedor en verde
confirma su estado de salud informado, no la conexión de cada consumidor hacia él.

La CLI devuelve la misma evidencia:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Los carriles de consumidor y proveedor dejan espacio para los enlaces y se redistribuyen en una columna en pantallas
estrechas. Seleccionar un nodo resalta sus conexiones; el inspector también proporciona
una representación textual. El plano de control aparece una sola vez como el espacio de trabajo del sistema,
no como un proyecto de aplicación vacío. La identidad del paquete lo distingue de una aplicación de usuario
que casualmente se llame `omnitron`.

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
| Estado | Almacenes `zustand` en `src/stores/` |
| División de código | `React.lazy()` por página; xterm se carga con SSH; los componentes de Prism usan subrutas explícitas |

## Estructura del sistema de archivos {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — recursos estáticos tal como se distribuyen
- `src/`
  - `main.tsx` — punto de entrada
  - `app.tsx` — raíz <App/>
  - `routes/` — definición del enrutador
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — secciones de Console con carga diferida
  - `components/` — bloques de construcción de UI compartidos
  - `hooks/` — hooks personalizados de React
  - `netron/` — cliente Netron y enlaces tipados de servicio del daemon
  - `auth/` — sesión, permisos efectivos y acceso a páginas
  - `stores/` — almacenes de estado zustand
  - `assets/` — iconos
  - `utils/`
  - `stubs/` — stubs de fs/path para módulos integrados de Node incorporados por Prism
:::

## Mapa de rutas {#route-map}

La barra lateral y la paleta de comandos utilizan los mismos destinos y permisos. El daemon comprueba cada lectura o acción cuando la Consola la invoca. Después de iniciar sesión, abre un recurso mediante su espacio de trabajo y su nombre público.

| Dónde | Secciones | URLs de ejemplo |
| --- | --- | --- |
| Sistema | Proyectos, Nodos, Espacio de trabajo SSH, Archivos, Trazas, Alertas, Acceso, Auditoría, Sistema y Configuración | `/projects`, `/nodes`, `/audit` |
| Proyecto | Aplicaciones y Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Resumen, Agent Studio, Releases, Despliegues, Pipelines, Registros, Métricas, Topología, Contenedores y Constructor de paneles | `/` y `/projects/reports`, `/metrics` y `/projects/reports/metrics?stack=dev` |

Una aplicación de proyecto local se abre en la sección **Aplicaciones** de su proyecto. Un despliegue remoto abre el stack que lo reporta. Un proceso independiente pertenece al controlador y puede inspeccionarse desde el **Resumen** del sistema. El permiso de una cuenta para inspeccionar un proceso y su permiso para iniciarlo o detenerlo se verifican por separado.

## Página por página {#page-by-page}

### Resumen {#dashboard}

Elige un proyecto y un stack para ver sus aplicaciones, incluidas las observadas en un
nodo remoto. En el espacio de trabajo del sistema, el inventario abarca los procesos de este daemon.
El resumen contabiliza las aplicaciones en línea y los stacks en ejecución, y suma la CPU y
la memoria residente reportadas para la selección.

Consulta **Proceso** y **Estado de salud** en conjunto. Una aplicación puede estar en línea mientras su
sonda de salud falla. **Estado desconocido** significa que el controlador no tiene ninguna observación.
Los fallos confirmados y las aplicaciones degradadas aparecen primero. **Requiere atención**
filtra esas filas. La tabla completa también incluye el tiempo de actividad y los reinicios. Con el
acceso adecuado, un nombre local abre esa aplicación y un nombre remoto abre
el stack que la reportó.

Expande **Distribución de recursos** para comparar las seis mayores lecturas de CPU o memoria
de la selección. A partir de Console 0.4.13, el título y el icono de flecha comparten un único conmutador. Los usuarios de teclado pueden enfocarlo con Tab y alternarlo con Enter o Space. La escala sigue a la lectura más alta. La CPU puede superar el 100 % cuando
hay varios núcleos en uso. Una actualización fallida identifica el origen y conserva las
últimas lecturas disponibles. Antes de la primera lectura exitosa del inventario, la Consola muestra
el error y ofrece **Reintentar**. El sondeo periódico se pausa cuando la pestaña está oculta.

### Lista y detalle de aplicaciones {#apps-list--detail}

Abre **Aplicaciones** en un proyecto. Cada fila identifica un despliegue junto con su stack, estado del proceso, salud observada, instancias, PID, tiempo de actividad, CPU y memoria. Busca por nombre de aplicación o de stack, o filtra por estado del proceso. Al limpiar esos filtros se restablece el inventario dentro del stack seleccionado.

Para una aplicación local, **Resumen** muestra las mediciones de su proceso y las comprobaciones de salud. **Registros** muestra sus entradas de registro y filtros de nivel. **Métricas** carga su historial al abrirse. Los operadores con los permisos correspondientes pueden iniciar una aplicación detenida, reiniciar o detener una en ejecución, o actualizar las observaciones. Las acciones remotas del ciclo de vida pertenecen al stack de destino.

### Stacks {#stacks}

**Stacks** muestra tarjetas para el ámbito actual, incluyendo el estado de ejecución, las aplicaciones en línea
y configuradas, y el número de nodos.

Abre un stack para inspeccionar su entorno de ejecución. El resumen muestra la preparación, la cobertura y
cualquier motivo de fallo observado. **Ejecución** enumera conjuntamente las aplicaciones y la infraestructura.
**Releases e historial** carga la evidencia de lanzamiento y los resultados registrados
al abrirse. **Configuración** muestra la declaración y la política de infraestructura.
Para un operador con un cambio permitido, esta pestaña se muestra como **Configuración y acciones**.
Iniciar, desplegar y detener siguen las rutas habituales de revisión y autorización.

Un stack con una detención firmada confirmada ofrece **Reanudar aplicaciones instaladas** a los operadores. La página de detalle muestra el recibo de cada destino, las aplicaciones confirmadas y el motivo del fallo. Tras una recuperación parcial o un recibo heredado, **Revisar nueva detención…** abre el inventario para una nueva revisión. Consulta [Reanudar aplicaciones instaladas](./projects.md#resume-installed-applications).

**Diagnosticar**, en la tarjeta de un stack o en su página de detalle, abre un informe de preparación bajo demanda.
Es independiente de Iniciar: nunca aprovisiona servicios, inicia aplicaciones,
ejecuta comandos de salud de contenedores ni aplica migraciones. El indicador de progreso
aparece de inmediato; los resultados incluyen una hora de observación, motivos individuales y
siguientes acciones. **Requiere atención** oculta las comprobaciones verificadas. Una actualización fallida mantiene el informe anterior y lo marca como obsoleto.

El informe distingue entre **Verificado**, **Cambio planificado**, **Bloqueado** y
**Sin verificar**. Un contenedor PostgreSQL ausente puede ser una creación planificada;
un nombre perteneciente a otro stack o un puerto ocupado constituye un bloqueo. Las imágenes faltantes
requieren una descarga; los volúmenes con nombre faltantes se iniciarán vacíos. Los montajes bind faltantes bloquean
el inicio en lugar de tratarse como un directorio de configuración vacío utilizable.

El diagnóstico de solo lectura utiliza las declaraciones de arranque guardadas y la configuración estática actual de la aplicación.
Las declaraciones faltantes o modificadas permanecen sin verificar. Los administradores
pueden usar **Actualizar declaraciones…**, que importa explícitamente código de proyecto de confianza
en procesos aislados, y luego repetir el diagnóstico. Este es un permiso independiente
de la visualización del informe.

La primera implementación comprueba los requisitos previos locales de Docker. Para stacks remotos,
valida la configuración y la ubicación, pero deja explícitamente sin verificar los requisitos previos del host de destino;
nunca utiliza el Docker de esta estación de trabajo como evidencia para
un nodo remoto. Utiliza el diagnóstico de Nodos y `omnitron infra inspect project/stack`
para obtener la evidencia complementaria de RPC y de servicios del host. Las credenciales de base de datos,
el esquema, las migraciones y el arranque exitoso de la aplicación quedan fuera de esta comprobación.

Las proporciones de stacks y aplicaciones significan **en ejecución / configurados** y **despliegues en línea /
configurados**, respectivamente. Un proyecto con un stack remoto en ejecución
y un stack local detenido muestra `1/2 stacks`, y seis aplicaciones declaradas en ambos
stacks muestran `6/12 apps`. Seleccionar solo el stack local da `0/1` y `0/6`.
El pie de página y el panel leen los stacks y las aplicaciones de la misma respuesta de inventario;
las respuestas tardías no pueden reemplazar los contadores de otro espacio de trabajo. Las observaciones fallidas
conservan sus recuentos con un marcador de obsolescencia. El menú de espacios de trabajo muestra los totales de stacks configurados
para proyectos inactivos en lugar de presentar un estado no observado como activo.

La tarjeta de release de un stack local etiqueta su selección persistente como **Seleccionada**. Abre **Desplegar
release…** para comprobar una release. **Preparar release** verifica sus archivos antes de una
ventana de mantenimiento. Si las declaraciones de la candidata faltan o están obsoletas, un
administrador puede elegir **Actualizar declaraciones…** para esa release y stack.
El cuadro de diálogo vuelve a comprobar la admisión después de la captura. **Inspeccionar stack** abre el
destino cuando sus procesos actuales deben detenerse.
Tras una detención confirmada, **Desplegar** inicia el código seleccionado. **Usar árbol de trabajo…**
aparece en los stacks locales detenidos que permiten lanzamientos desde el código fuente. Inicia el stack
desde su directorio registrado y cambia la selección para futuros reinicios.

En **Revisar detención…**, habilita **Mantener infraestructura** para detener únicamente las
aplicaciones. La confirmación pasa a ser **Detener aplicaciones**, y el inventario
etiqueta los recursos retenidos como **Contenedores conservados**. Con la opción desactivada,
**Detener stack** elimina los **Contenedores a eliminar** listados una vez finalizadas las aplicaciones.
Cambiar de modo descarta la revisión anterior y obtiene un nuevo resumen criptográfico; la confirmación
permanece deshabilitada mientras la revisión de reemplazo se está cargando, está incompleta o no es compatible
con el controlador. Un espectador puede inspeccionar el mismo inventario, pero no puede ejecutar ninguna de las
detenciones. Los contenedores retenidos siguen siendo visibles en el diagnóstico de ejecución incluso cuando el estado de la aplicación
es **Detenida**. Ninguno de los modos borra la release seleccionada, y ambos deshabilitan
la reanudación automática de aplicaciones hasta un inicio explícito.

El ID seleccionado representa la intención de lanzamiento. La salud actual de la aplicación y cualquier evidencia de release
del propietario describen la ejecución real. Un registro de transferencia o un
ID seleccionado por sí solos no pueden confirmar que cada proceso en ejecución haya cargado esa release.
Consulta [Fijar un stack local](./releases.md#pin-a-local-stack) para conocer los límites de la CLI y de la recuperación
de datos.

### Registros {#logs}

El visor global incluye registros de aplicaciones locales y replicados. Selecciona un identificador exacto
de aplicación y, opcionalmente, un nodo remoto registrado. El valor predeterminado sigue siendo
el registro del daemon; elegir **Todas las aplicaciones** elimina ese filtro de aplicación.

**Nodos → Diagnóstico → En ejecución en este nodo → Registros** traslada tanto la aplicación
como el nodo de registro a `/logs?app=…&node=…`. Esto funciona para aplicaciones cuyo
proyecto de producción no está registrado en la máquina local. El mismo diagnóstico
muestra el veredicto de salud y las comprobaciones individuales de cada aplicación por separado de su
estado de proceso: un proceso en línea puede seguir teniendo una cola de correo en mal estado.

El diagnóstico informa sobre el transporte RPC, la autenticación, la vigencia de los latidos y los tiempos de reintento por separado de la cola pendiente de replicación y las confirmaciones. Los fallos de lectura conservan su causa en lugar de mostrarse como una cola vacía o un nodo sin examinar. Las reparaciones históricas muestran recuentos separados de elementos verificados y restaurados; un diario de conciliación ilegible permanece como advertencia. La misma interpretación está disponible mediante `omnitron node check <id>`; consulta el [diagnóstico operativo](./diagnostics.md#rpc-connection-and-replication).

El diagnóstico separa el canal de replicación del retransmisor de telemetría opcional.
Cada nodo actualizado expone su observación de retransmisión: un controlador puede informar sobre un agregador de
base de datos local; un nodo de trabajo informa explícitamente **no aplicable** y apunta a la
replicación duradera. Un endpoint ausente en un backend anterior permanece como **no disponible**,
al igual que los errores de autenticación y conectividad. La CLI y la Consola interpretan el mismo
contrato; la ausencia nunca se convierte en una lectura inventada de estado saludable o de pérdida cero.

El modo en vivo consulta periódicamente `OmnitronLogs.streamLogs`; los intervalos de tiempo y las páginas anteriores utilizan
`queryLogs`. Ambos aplican los mismos filtros de nodo, aplicación, nivel y etiqueta.
La búsqueda por aplicación, nodo y mensaje permanece visible. **Filtros** despliega etiquetas,
niveles, intervalos de tiempo y el comando CLI copiable; su contador muestra los grupos de filtros avanzados
activos incluso cuando está contraído. Contraer este panel no restablece la consulta.
Los mensajes ocupan una línea aparte en pantallas estrechas y se despliegan con Enter, Space o
el puntero, incluso en el caso de registros sin metadatos estructurados. Los colores del texto y de la gravedad
siguen el tema claro u oscuro activo.
La búsqueda coincide con el texto literal del mensaje en los registros almacenados. El filtro de nivel coincide exactamente con cada nivel seleccionado tanto en la vista en vivo como en la histórica. Elige `unknown` para encontrar mensajes cuyo origen no proporcionó una gravedad reconocible. Para la misma selección en un nodo remoto, usa `omnitron logs <app> --node <node> --level unknown`. Un filtro jerárquico de la CLI como `--level warn` también incluye gravedades superiores. Expande una fila para inspeccionar su nodo de origen y sus metadatos estructurados.

El control de copia proporciona `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
para el ámbito de aplicación y nodo seleccionado. Los filtros de búsqueda, nivel y tiempo no se
incluyen en ese comando base; la opción `--grep` de la CLI es una expresión regular.

### Métricas {#metrics}

**Métricas** utiliza gráficos de Prism para CPU y memoria residente, con ventanas
de 5 minutos, 15 minutos y 1 hora. Los intervalos son promedios de 10 segundos,
30 segundos y 1 minuto respectivamente. Las etiquetas de tiempo usan la zona horaria
local del navegador; los valores en bytes usan unidades binarias (KiB, MiB, GiB).
El uso de CPU no está limitado al 100 %.

En el espacio de trabajo del sistema, las tarjetas resumen los procesos del controlador. En un proyecto, cuentan las aplicaciones en sus pilas seleccionadas, utilizando el mismo inventario que **Aplicaciones**. Los historiales conservan la identidad de la métrica, la aplicación y el nodo informante. Los alias de pilas remotas se resuelven a partir de los despliegues de pilas y el registro de nodos; no se incluye un nombre de aplicación coincidente en otra máquina. Los totales de aplicación son el valor predeterminado; las líneas de procesos hijos son opcionales y no deben sumarse a los totales principales.

- Seleccione un chip de serie con el puntero o el teclado para ocultarlo o mostrarlo.
- **Datos** abre una tabla desplazable con teclado con el último valor, la media,
  el pico, el recuento de muestras y la hora de la última muestra. La media y el
  pico describen los intervalos devueltos, no valores extremos sin procesar a nivel de eventos.
- Los intervalos faltantes interrumpen la línea. Una ventana vacía y una consulta
  fallida tienen estados distintos; las actualizaciones fallidas conservan el gráfico
  anterior con una advertencia visible.
- **En vivo** controla el sondeo de 10 segundos. La actualización manual sigue
  disponible. Cambiar el ámbito o la ventana carga esa selección una vez incluso
  cuando En vivo está en pausa.
- La ingesta de registros abarca explícitamente todo el daemon. El panel opcional
  **Almacén de registros** muestra recuentos acumulados de todos los proyectos,
  independientemente de la ventana de tiempo seleccionada. El escaneo de su almacén
  solo se ejecuta mientras está expandido, como máximo una vez por minuto automáticamente.

Utilice el [Constructor de paneles](#dashboard-builder) en cualquiera de los espacios de trabajo para componer paneles.
Sus gráficos de CPU y memoria utilizan las mismas observaciones retenidas que la página **Métricas** del proyecto.

### Topología {#topology}

La acción **Espacio de trabajo** abre el [editor de destinos](./topology.md):
borradores versionados, validación de ubicación, evidencia de conexiones y
aceptación revisada. Los destinos aceptados están separados de la configuración
de despliegue y reinicio; el editor no ejecuta migraciones en tiempo de ejecución.

`/topology` es un diagrama de despliegue construido a partir de `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` y `OmnitronInfra.listContainers`. Muestra las
máquinas, las aplicaciones, los servicios aprovisionados y la puerta de enlace de la pila seleccionada.
Las aristas representan la propiedad o las dependencias de servicio declaradas, no el
tráfico de red observado. Una lectura incompleta se etiqueta explícitamente.

El grafo se abre a una escala legible (100 % cuando cabe una tarjeta), en lugar de
encoger todo el despliegue dentro de la ventana. Las tarjetas compactas de Prism
muestran un nombre, el estado y las lecturas clave; las listas de procesos, los
identificadores de imagen y la configuración completa permanecen en el inspector.
Los grafos de dependencias utilizan carriles de consumidor/proveedor con un canal
de enrutamiento claro; en pantallas estrechas se convierten en una sola columna.
Los grafos sin evidencia de dependencias usan una cuadrícula compacta. El inspector
de Conexiones explica la evidencia de cada enlace.

La barra de herramientas ofrece búsqueda de nodos, vistas de grafo y lista, zoom,
bloqueo de ubicación, pantalla completa y actualización. **Ajustar grafo** muestra
todos los nodos. Haga clic en el porcentaje para volver a una escala legible.
Arrastre el lienzo para desplazarse, pellizque para hacer zoom o mantenga pulsada
la tecla Ctrl/Command mientras desplaza la rueda para hacer zoom. Cuando el lienzo
tiene el foco, las teclas de flecha desplazan la vista, `+` y `-` ajustan el zoom,
`0` ajusta el grafo y `1` restaura una vista legible. El minimapa tiene un margen
alrededor de su ventana gráfica y aparece cuando el lienzo dispone de espacio
suficiente, incluso cuando hay un inspector abierto.

Arrastre una tarjeta para reposicionarla. Una tarjeta enfocada se mueve con las
teclas de flecha. Mantenga pulsada la tecla Shift para moverla más distancia.
**Bloquear posiciones de nodos** evita movimientos accidentales. Las ubicaciones
persisten entre sondeos y recargas en este navegador para el proyecto y la pila
seleccionados. **Organizar nodos** borra esas ubicaciones y restaura el diseño
adaptable. Buscar o seleccionar un nodo lo centra en la vista a una escala legible.
Mover una tarjeta solo cambia su posición en el mapa.

Los enlaces declarados utilizan puertos distintos y se curvan alrededor de las
tarjetas intermedias. Las dependencias compartidas utilizan pistas separadas. Las
conexiones entre tarjetas de la misma columna usan el espacio libre junto a ellas.
Los lienzos anchos colocan los grupos de despliegue uno al lado del otro. Las
pantallas estrechas presentan una sola columna. Seleccione un nodo para resaltar
sus enlaces inmediatos o elija **Enfocar enlaces** para aislarlos. Abra **Conexiones**
para ver la evidencia registrada. Si una tarjeta bloquea una ruta, su relación sigue
disponible en esta lista.

Al seleccionar un nodo se abre un inspector junto al grafo en ventanas anchas y
una hoja modal en ventanas estrechas. Las pestañas de Prism ofrecen el resumen,
las conexiones, la configuración, las métricas y los registros disponibles. El historial
de CPU/memoria para aplicaciones locales proviene del servicio de métricas, no de
muestras inventadas al abrir el panel lateral. Las lecturas se actualizan con el
sondeo; cambiar el ámbito borra la selección anterior. La capacidad de host desconocida
no se representa como un medidor. Los controles del ciclo de vida local siguen los
permisos de Console; las aplicaciones remotas siguen gestionándose a través de su pila propietaria.

### Contenedores {#containers}

`/containers` en el espacio de trabajo de Omnitron muestra el inventario de Docker
de este controlador, incluidos los contenedores del plano de control y los no
asignados. En un proyecto, **Todas las pilas** muestra los contenedores locales
propiedad de ese proyecto y enlaza con sus pilas remotas. Seleccionar una pila local
limita la tabla a sus etiquetas de propiedad registradas. **Total local** cuenta
las filas en ese ámbito.

Seleccionar una pila remota o de clúster muestra la infraestructura de solo lectura
agrupada por nodo, con las mismas observaciones que la página de detalles de la pila.
Cada fila disponible muestra el servicio y el contenedor, con sus puertos informados,
ciclo de vida, estado de salud y configuración. Un nodo puede informar un inventario
vacío. Un inventario no disponible muestra su cobertura y cualquier motivo informado.
Expanda **Servicios configurados** para inspeccionar declaraciones cuyo estado en
tiempo de ejecución aún no se ha observado.

El acceso directo carga las ubicaciones de pila faltantes a través del almacén
compartido del proyecto. Las ubicaciones desconocidas muestran un estado de carga;
las lecturas fallidas explican el fallo y ofrecen Reintentar. La página nunca
trata los metadatos de pila no disponibles como prueba de que no existen pilas remotas.
La barra de estado gestiona la actualización continua y los lectores concurrentes
comparten una sola solicitud.

El inventario muestra el estado observado, la imagen, el estado de salud, los
puertos publicados y el ámbito. **No informado** no establece el estado de salud.
Inspeccione los registros desde una fila. Iniciar, detener, eliminar y cargar
registros muestran el progreso en el contenedor afectado y evitan acciones
duplicadas concurrentes. Tras una solicitud de ciclo de vida, Console actualiza el
inventario observado antes de habilitar otra acción. Un tiempo de espera agotado o
una RPC desconectada significa que el acuse de recibo no está disponible: es posible
que la operación ya se haya completado. Console muestra esa incertidumbre y nunca
vuelve a ejecutar la mutación automáticamente. Si la actualización también falla,
la tabla conserva el último inventario con un error de lectura separado; inspeccione
el estado actual antes de reintentar. Otros fallos conservan el motivo informado.
Las acciones de ciclo de vida siguen respetando los roles y la propiedad. Un indicador
de **Solo lectura** explica las restricciones del clúster o de la plataforma;
enfóquelo para inspeccionar el motivo.

### Despliegues {#deployments}

Abra **Despliegues** en el espacio de trabajo del sistema para ver las transferencias y los inicios registrados en todos los proyectos. Elija un proyecto o una pila para acotar la tabla. Una pila registrada con un propietario conocido enlaza con la pila de ese proyecto. Abra **Pilas** para inspeccionar su estado actual, **Lanzamientos** para seleccionar una compilación o **Auditoría** para ver el historial completo de eventos.

La tabla predeterminada muestra el último inicio registrado por pila, incluidos su
origen, actor y lanzamiento cuando se hayan registrado. No demuestra lo que se está
ejecutando ahora. La tabla separada de aplicaciones heredadas conserva registros más
antiguos, cuyas etiquetas de versión solicitadas y estados de éxito no establecían
un despliegue de artefactos. Su antigua ruta de mutación está deshabilitada tanto
en RPC como en Console; utilice el flujo de trabajo de lanzamiento/pila para desplegar
o volver a un lanzamiento anterior.

Las observaciones de transferencia siguen al proyecto y la pila seleccionados,
incluidas las configuraciones importadas. Cada fila muestra el nodo, la aplicación,
la última fase y el mensaje de diagnóstico. **Detalles de transferencia** expone el
ID de operación, la hora de observación y cualquier ID de lanzamiento. Una observación
obsoleta o interrumpida indica que se desconoce si se completó. Los controladores
anteriores pueden devolver observaciones sin atribución, que tienen una lista
expandible separada. La página solicita únicamente las vistas permitidas para el
usuario actual. La CLI expone las mismas observaciones mediante `omnitron stack progress`.

### Alertas {#alerts}

Abra **Alertas** en la navegación global para ver las alertas de todos los espacios
de trabajo. Cuando la barra de estado muestre un recuento de alertas activas,
selecciónelo para ir directamente a **Alertas activas** en `/alerts#firing`. Esto
también funciona desde un espacio de trabajo de proyecto. El enlace de la barra de
estado requiere permiso para leer el resumen de alertas, las alertas activas y las reglas.

Las notificaciones de escritorio y de sonido utilizan el permiso de lectura de
alertas activas. La primera lectura correcta registra lo que ya está disparado.
Las alertas posteriores con una gravedad igual o superior a la seleccionada en
**Configuración** pueden notificarle desde cualquier página, incluida una pestaña
en segundo plano. Revocar el acceso o cerrar sesión descarta las lecturas pendientes.
Una sesión recién autorizada comienza con su propia lista de alertas activas.

La lista activa muestra hasta las 100 alertas activas más recientes, con su
gravedad, mensaje y hora de disparo. Una alerta reconocida permanece en la lista
hasta que se resuelve. Si las alertas se despejan antes de que abra el enlace, la
sección muestra que no hay alertas activas. Reconocer una alerta y editar su regla
requieren cada una el permiso correspondiente.

### Pipelines {#pipelines}

Abra **Pipelines** para editar definiciones y **Ejecuciones** para inspeccionar los pasos de una ejecución registrada. Desde la versión 0.4.13, el espacio de trabajo seleccionado filtra las definiciones por sus destinos actuales y las ejecuciones por los destinos guardados en la admisión. Una definición con destinos en varias pilas aparece en cada espacio de trabajo coincidente. Un recibo heredado que solo tiene un proyecto aparece bajo **Todas las pilas** para ese proyecto. Desde una ejecución interrumpida, use **Inspeccionar recibos remotos** para comprobar el destino o **Continuar pasos restantes** para reanudar el trabajo revisado.

### Trazas {#traces}

`/traces` — visor de trazas distribuidas. Lista de trazas con filtros,
diagrama en cascada de una sola traza y vista de mapa de servicios. Respaldado por
`OmnitronTraces`.

### Nodos {#nodes}

`/nodes` — inventario de nodos de la flota. Por nodo:
- Estado, nombre de host y marca de tiempo de última conexión.
- Barra de tiempo de actividad (90 días de segmentos verdes/amarillos/rojos — respaldada por
  `getUptimeBar`).
- La última hora de comprobación de estado registrada se actualiza con el estado del nodo, independientemente de la agregación histórica más lenta. Una lectura de historial no disponible conserva la última evidencia y muestra una advertencia.
- Prueba de conectividad SSH.
- Acciones por nodo: drenar, eliminar, editar.
- **Diagnosticar** informa la participación en el clúster y las operaciones de destinatario anunciadas por ese backend. La falta de evidencia de participación de un daemon anterior se muestra como desconocida.

En **Nodos → Actualizaciones de backends gestionados**, un administrador elige la compilación y el
orden de los servidores. **Preparar desde el catálogo del controlador** distribuye un entorno de ejecución sellado coincidente
a cada servidor. La preparación devuelve un enlace de inmediato y muestra el progreso de
calificación. Revise el candidato, el propietario y el destino de reversión de cada servidor antes de elegir
**Aplicar plan revisado**. Los observadores pueden volver a abrir el recibo para ver qué se completó y
dónde se detuvo la ejecución. Consulte [traspaso de flota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
para ver la preparación de artefactos, los comandos de la CLI y la recuperación.

### Proyectos {#projects}

`/projects`: lista de proyectos registrados. Agrega, escanea o elimina
proyectos. El conmutador del encabezado lista estos proyectos.

### Sistema {#system}

Abre `/system` para inspeccionar el host que ejecuta un daemon. **Host** selecciona el daemon conectado o un nodo de malla registrado cuando tu rol permite lecturas remotas. El nodo seleccionado y la pestaña de detalle están en la URL. Cada lectura identifica el host que informa, la hora de recopilación y la duración. **Live** consulta cada cinco segundos mientras la pestaña está visible. Páusalo para comparar cifras o usa **Refresh system snapshot** para obtener una sola observación.

En Omnitron 0.4.15, **Inspect storage** abre las lecturas de hardware cuando el host seleccionado informa un fallo. En la pestaña **Storage**, el estado del hardware y la capacidad del sistema de archivos permanecen visibles de forma independiente. Puedes ver cuántos miembros del espejo están sincronizados incluso cuando un sistema de archivos tiene amplio espacio libre. Consulta [Diagnosticar un espejo degradado](diagnostics.md#host-storage-health).

El controlador solicita al nodo seleccionado su propia instantánea a través de la malla autenticada. Ambos extremos deben admitir esta lectura. Si un nodo más antiguo rechaza la credencial de la malla, la página indica el nodo y el permiso que se debe verificar. Un visor puede seleccionar un nodo. La credencial del nodo solo puede responder por su propio host.

La carga de CPU, la memoria comprometida, el montaje más lleno y el rendimiento de red comparten un resumen compacto. **Overview** incluye el tiempo de actividad del host y del daemon, la memoria del proceso, la compilación informada y la carga por núcleo expandible. **Storage** lista todos los montajes informados por utilización con sus bytes disponibles. **Network** lista las interfaces externas informadas con ambas familias IP y la velocidad del enlace. En pares actualizados, la tasa agrega las interfaces externas activas una vez que hay muestras disponibles. Los pares más antiguos informan su alcance original de muestreo de red.

Una instantánea parcial nombra cada recopilador faltante y su motivo. Un par no disponible mantiene su última observación con una advertencia. Cambiar de host borra la lectura anterior. Una instantánea con más de 15 segundos de antigüedad se marca como obsoleta. Un reloj remoto adelantado por más de 15 segundos se informa por separado. La CLI y los agentes pueden obtener la misma instantánea con `omnitron --json system --node <id>`.

### Constructor de paneles {#dashboard-builder}

Abre `/dashboard-builder`, selecciona un panel y luego elige **Edit layout**. **Add panel** te permite elegir recuentos de aplicaciones y totales de recursos, historial retenido de CPU o memoria, fallos y reinicios, tiempo de ejecución del controlador o alertas activas. Define el título, el ancho y el nombre exacto opcional de la aplicación. Un panel de aplicación sigue al proyecto y la pila seleccionados. Los paneles del controlador identifican su alcance de forma explícita.

Usa las opciones de un panel para editarlo, moverlo antes o después, o eliminarlo. Estas acciones funcionan desde el teclado. Las tarjetas se reorganizan en una sola columna en pantallas estrechas. La acción **Data** de un gráfico abre las observaciones exactas que lo respaldan. Los gráficos históricos usan muestras retenidas con sus marcas de tiempo originales. Las muestras faltantes dejan huecos. Una fuente no disponible o un permiso faltante aparece en el panel afectado. Una solicitud de alerta fallida no puede convertirse en un recuento de cero.

Con **Live** en pausa, al elegir otra fuente de datos o ventana de historial se lee una sola vez. **Refresh** solicita otra observación.

**Dashboard options → Settings** cambia el nombre, el intervalo de actualización y la ventana de historial. **New dashboard** inicia un tablero vacío. **Duplicate** crea un diseño independiente. **Export layout** e **Import layout** transfieren JSON con versión entre navegadores. Las importaciones validan el diseño y crean un panel separado. Las ediciones de diseño se guardan en este navegador. Si el almacenamiento rechaza una escritura, exporta el diseño de la sesión antes de cerrar. El documento contiene definiciones de paneles y filtros. Las mediciones y los permisos provienen de la Console receptora.

### Configuración {#settings}

`/settings`: cuenta actual, cambio de contraseña y preferencias del sistema.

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
`signIn`, `validateToken`, `validateSession`, `refreshSession` y `signOut` declaran acceso de transporte anónimo. Los ID de sesión siguen siendo credenciales al portador; el cierre de sesión autenticado verifica además la propiedad.

## RBAC en la interfaz {#rbac-in-the-ui}

La aplicación web usa los tres roles humanos del daemon (`viewer`, `operator`, `admin`) mediante `OmnitronAccess.describe()`. La respuesta se construye a partir de los decoradores RPC activos y las reglas de autorización. No hay una matriz de roles mantenida de forma independiente en el navegador.

| Superficie | Comportamiento |
| --- | --- |
| Navegación y páginas protegidas | Se muestran solo cuando el método de lectura subyacente está concedido |
| Controles de mutación y diálogos | Se ocultan cuando falta la capacidad RPC correspondiente |
| Access | Muestra los permisos de método de la cuenta actual; los controles de cuenta de administrador requieren sus propios permisos |
| Espacio de trabajo SSH | Solo administrador, con verificaciones de sesión activa y propiedad en cada operación |
| Settings | Preferencias de cuenta/sesión actual y cambios de contraseña |

`useAccess()` y `Can` consumen capacidades tipadas `service.method`; `AccessBoundary` usa la entrada de autenticación solo de guarda de Prism. Una verificación faltante o fallida no concede nada. El daemon aplica de forma independiente cada solicitud. Consulta [Acceso a la Console](./access.md) para ver los límites y puntos de extensión.

## Flujo de eventos en tiempo real {#real-time-event-flow}

La aplicación web usa `OmnitronEvents` para las actualizaciones en vivo:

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

La Console usa dos transportes para una misma API de Netron. Las llamadas tipadas como `OmnitronLogs.queryLogs` y `OmnitronNodes.getKernelRollout` usan el transporte HTTP bajo `/netron/`. Los eventos push usan el transporte WebSocket en `/ws`. El navegador autentica su par Netron y se suscribe mediante `OmnitronEvents`.

La aplicación web se suscribe a través de un único `DaemonWsClient`
(`src/netron/ws-client.ts`) que alimenta el almacén en tiempo real compartido.
La barra de estado mantiene una suscripción en toda la Console autenticada,
incluida la entrada directa a Access, Files o Terminal. Las suscripciones de página comparten
la misma conexión; salir de una página no desconecta la barra de estado.

**Live** significa que tanto la autenticación como la suscripción a eventos tuvieron éxito.
**Polling** significa que el envío push no está disponible y un sondeo acotado suministra las actualizaciones.
Liberar al último consumidor restablece el estado de conexión de inmediato; una página conectada
previamente no puede dejar atrás un indicador Live obsoleto. El cierre de sesión y las sesiones
revocadas cierran sus suscripciones. Estas reglas se aplican a todo rol autorizado.

## Modos de compilación y ejecución {#build--run-modes}

### Modo de desarrollo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

El cliente RPC usa una `baseUrl` relativa, por lo que el servidor de desarrollo de Vite
redirige al daemon por él (consulta `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP del daemon) y `/ws` → el transporte WebSocket de Netron
del daemon en `:9802`. El daemon ya debe estar en
ejecución (`omnitron up`).

El servidor de desarrollo se ubica deliberadamente en `9810`, fuera de `9800`–`9803`.
Solía solicitar `9802` —el puerto WebSocket del daemon— por lo que no
podía iniciarse mientras el daemon con el que existe para comunicarse estaba en ejecución,
y su propio proxy `/ws` apuntaba de vuelta hacia sí mismo. Inicia sesión con la misma cuenta que usas contra la
compilación de producción: la migración `001_initial_schema` inicializa un único
usuario `admin` con contraseña `admin` en el primer inicio del daemon, y la
contraseña debe cambiarse mediante Settings → Security antes de una exposición externa. El inicio de la Console vuelve a loopback mientras esta semilla siga en uso. Un maestro rechaza el registro público por TCP/HTTP/WebSocket hasta que la verificación de credenciales confirme que la semilla ya no es aceptada; una verificación no disponible también rechaza la publicación.

### Compilación de producción {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

El paquete compilado queda en `webapp/dist/`. **No** es servido
directamente por el daemon: `omnitron webapp start` inicia un
contenedor `omnitron-nginx` que monta `dist/`, lo sirve en
`:9800` y hace proxy inverso de `/netron/*` al escucha HTTP del daemon
(`:9801`) y de `/ws` a su transporte WebSocket (`:9802`).

Un contenedor nginx en ejecución puede leer este directorio directamente. Para validación
mientras la Console sirve tráfico, usa la [compilación aislada](#publishing-console-updates)
desde la raíz del repositorio Omni. El directorio de salida debe ser nuevo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Activa el backend y el frontend juntos cuando un cambio agregue servicios RPC.
`OmnitronAccess` y `OmnitronTerminal` se registran durante el inicio del maestro;
copiar activos del navegador no puede activarlos. Planifica el reinicio del daemon en torno a
las cargas de trabajo supervisadas, verifica los nuevos servicios mediante la CLI y luego cambia los
activos servidos. Mantén disponible el frontend anterior para revertir.

Antes del reinicio, registra el estado de cada aplicación y el estado de sus procesos secundarios,
no solo el recuento total en línea. Comprueba que los ejecutables nativos sigan existiendo,
que el grafo de dependencias instalado resuelva la instancia de Titan prevista y
que las comprobaciones de tiempo de ejecución inmutables pasen. Los procesos de larga duración pueden permanecer saludables
después de que sus dependencias en disco se hayan vuelto incompatibles con un inicio nuevo.

Preserva el backend anterior, el frontend, la configuración, una instantánea coherente de la base de datos,
los lockfiles y los artefactos de dependencias reales. Una revisión de código fuente o un
manifiesto de hashes por sí solo no puede reconstruir un entorno de ejecución vinculado al desarrollo no archivado.
No reemplaces el hash de integridad antiguo de un experimento para admitir nuevas dependencias;
registra una continuación distinta y conserva sus resultados anteriores.

Después de la activación, verifica los permisos efectivos con `omnitron access show`,
compara cada proceso previamente en ejecución con la línea base y comprueba la salud de las aplicaciones
además del estado de los procesos. Ejercita las vistas de administrador, operador y visor,
la revocación de sesiones y una conexión SSH verificada de forma independiente. Verifica que
los cambios de confianza y los eventos del ciclo de vida del terminal aparezcan en Audit. Elimina las cuentas
de prueba temporales y cierra los shells de prueba tras la verificación.

### Abrir la aplicación web {#open-the-webapp}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia el contenedor `omnitron-nginx` que sirve estáticos + gateway (`-f`/`--force` lo recrea) |
| `omnitron webapp stop` | Detiene y elimina el contenedor nginx |
| `omnitron webapp status` | Informa si el contenedor de la consola está en ejecución / saludable |
| `omnitron webapp open` | Abre la aplicación web en ejecución en el navegador del sistema (la inicia primero si está detenida) |

Todos los comandos del ciclo de vida de la Console admiten `--json` con un único resultado estructurado y
sin texto de progreso. Un seguimiento fallido tras un inicio exitoso se informa como
`outcome: "applied"`, en lugar de dar a entender que la Console se detuvo de nuevo.
Usa `omnitron --json webapp status` para inspeccionar el estado observado del contenedor;
consulta [Salida de la CLI y resultados del ciclo de vida](./cli.md#webapp-console-ui).


## Conmutador de proyectos {#project-switcher}

El encabezado muestra el espacio de trabajo indicado por la URL actual. Usa el menú del espacio de trabajo para volver a visitar un proyecto. Abrir un enlace a otro proyecto te lleva al propietario del recurso, incluso en una pestaña nueva. El botón Atrás del navegador regresa a la dirección anterior y a su filtro de pila.

## Datos vacíos y no disponibles {#empty--error-states}

Un inventario completado con cero entradas muestra un estado vacío. Un fallo en la lectura inicial
muestra su error y una acción de reintento. Cuando una actualización falla después de un
éxito previo, las páginas que retienen la última observación la etiquetan como obsoleta.
La denegación de acceso borra las lecturas protegidas en la vista afectada. Una respuesta tardía
de la vista anterior no puede volver a poblarla. Comprueba el espacio de trabajo actual
y los permisos antes de reintentar.

## Características de rendimiento {#performance-characteristics}

- **División de código**: cada página usa `React.lazy`.
- **HMR**: Vite + SWC; instantáneo en desarrollo.
- **Sondeo + push**: las páginas sondean el daemon en un intervalo y
  el almacén en tiempo real compartido de `zustand` aplica los eventos enviados; no hay
  capa de caché TanStack/React Query.
- **WebSocket** para suscriptores de `OmnitronEvents`: un
  socket `DaemonWsClient` por pestaña.

## Añadir una nueva página {#adding-a-new-page}

1. Coloca la página en `src/pages/` y registra su ruta de carga diferida en `src/routes/index.tsx`.
2. Declara el alcance de sistema o proyecto de la página, los permisos RPC requeridos y la compatibilidad con el filtro de stacks en `src/routes/navigation.tsx`. La barra lateral, la paleta de comandos y el guardián de rutas leen la misma definición. Usa el constructor compartido de URL del espacio de trabajo para los enlaces a recursos.
3. Realiza las lecturas mediante el servicio tipado de Netron en `src/netron/client.ts`. Reutiliza el inventario compartido para los datos del proyecto y `usePolledResource` para las lecturas que se actualizan de forma independiente.
4. Prueba la entrada directa, los cambios de espacio de trabajo y el rol con menos privilegios que puede utilizar la página.

## Antipatrones {#anti-patterns}

- **Almacenar secretos en `localStorage`.** Usa únicamente el token de autenticación;
  para secretos reales, `OmnitronSecrets` del daemon es el lugar
  adecuado.
- **Hacer sondeo en lugar de suscribirse.** Cuando `OmnitronEvents`
  ya emite el cambio, úsalo; le ahorra al daemon muchos recorridos de
  ida y vuelta RPC.
- **Omitir `AuthGuard`.** Toda ruta protegida debe ubicarse bajo el
  envoltorio `<AuthGuard>`; las comprobaciones de autenticación ad hoc por página
  divergen con el tiempo.
- **Llamar directamente al daemon con `fetch`.** Usa los proxies de
  servicio tipados de `src/netron/client.ts`; transportan el token
  portador y te ofrecen tipado de extremo a extremo desde los DTO del daemon.

## Administración de SSH y roles {#ssh-and-role-administration}

[El espacio de trabajo SSH](./terminal.md) ofrece pestañas de terminal independientes, vista dividida, búsqueda, revisión de pegado y un ciclo de vida compartido entre CLI y backend mediante Xec. Se carga de forma diferida y permanece montado entre navegaciones tras el primer uso.

[Acceso](./access.md) muestra la política del daemon en ejecución a cada rol humano. Los administradores pueden crear cuentas, cambiar roles y revocar sesiones. Los cambios de cuenta y sus filas de auditoría se confirman de forma conjunta; las consultas al directorio de cuentas nunca devuelven hashes de contraseñas ni secretos de segundo factor.

## Navegación compacta y desplazamiento {#compact-navigation-and-scrolling}

Las páginas de Console usan una única ruta de migas de pan para la ubicación y la navegación. Un encabezado oculto de primer nivel y el título de la pestaña del navegador conservan el nombre de la página para fines de accesibilidad. Los elementos padre de la ruta usan enrutamiento del lado del cliente, de modo que navegar entre secciones mantiene montados los espacios de trabajo y sus sesiones SSH. Las acciones de página permanecen junto a la ruta; los encabezados de contenido siguen identificando las tarjetas y subsecciones.

El elemento activo de la barra lateral identifica la sección propietaria del recurso abierto. Las migas de pan padre enlazan con inventarios que el operador puede leer. El botón Atrás del navegador restaura la página de origen con su espacio de trabajo y filtro originales.

El shell de la aplicación ocupa todo el viewport disponible. Su encabezado, navegación y barra de estado permanecen dentro de la ventana, mientras que las páginas ordinarias se desplazan en la región principal. Los paneles SSH y el lienzo de topología gestionan su propio desplazamiento interno. La barra de estado oculta progresivamente los detalles secundarios en pantallas estrechas, manteniendo la información de conexión y salud de la aplicación. Los tokens de tema de Prism suministran los colores de fondo, texto, cursor y selección de la terminal.


### Retroalimentación para operaciones {#feedback-for-operations}

El trabajo activado por el usuario responde de inmediato en su punto de acción. El componente compartido `OperationStatus` de Console muestra el nombre de la operación, el contexto relevante y el tiempo de espera transcurrido; los botones de carga de MUI evitan envíos repetidos. Después de diez segundos, el estado indica explícitamente que sigue esperando confirmación. Son indicadores de espera, no estimaciones de progreso. Los lectores de pantalla reciben el estado de la operación sin una locución cada segundo; se respetan las preferencias de movimiento reducido.

La conexión o cierre SSH, la apertura y guardado de archivos, los controles de transferencia, los cambios de cuenta y rol, las importaciones de stacks, las lecturas, planes y cambios de topología, el guardado de definiciones de automatización, la limpieza de releases y la actualización manual de nodos usan esta retroalimentación. Los errores permanecen en el cuadro de diálogo o espacio de trabajo donde se solicitó la operación. Las mutaciones no se reintentan automáticamente. Un tiempo de espera agotado en la solicitud no debe describirse como prueba de que la operación remota falló o fue cancelada.

Durante una actualización en segundo plano, la vista autorizada actual puede retener la última lectura exitosa. Una actualización explícita muestra su propio estado de espera. Las transferencias mantienen el progreso de bytes y archivos procedente del daemon; una subida en espera de publicación no implica finalización simplemente porque se hayan transmitido todos los bytes.

El contrato de diseño para cada nueva acción es el mismo: acuse inmediato, un estado de espera veraz, un resultado confirmado o un fallo accionable, y detalles bajo demanda. Mantén la retroalimentación principal junto al control iniciador; evita banners y cuadros de diálogo duplicados. La finalización desconocida es un estado distinto, nunca un éxito ni un porcentaje fabricado. El foco del teclado y los anuncios de estado accesibles forman parte de la acción, no de un modo de interacción adicional.

La CLI y los agentes deben recibir las mismas categorías de resultado e ID de diagnóstico que Console. En HTTP RPC, los errores numéricos estables distinguen acceso denegado (403), identidad perdida (401), conflictos (409) y autoridad no disponible (503). Ni un indicador giratorio ni una cadena de error en inglés constituyen un contrato de automatización.

### Lectura de un evento de registro expandido {#reading-an-expanded-log-event}

Un evento expandido continúa la fila seleccionada en una sola superficie, con un acento estrecho por nivel y contexto alineado separado por divisores finos. Los mensajes multilínea conservan los saltos de línea y los tokens largos se ajustan dentro del viewport. En ventanas estrechas, el mensaje pasa debajo de la hora, la aplicación y el nivel, y los campos de metadatos se apilan.

**Enter** o **Space** sobre la fila la expande. **Escape** contrae el evento y devuelve el foco al control de despliegue. Los campos de la aplicación, las horas de evento y captura, el flujo de origen, la traza y las etiquetas permanecen legibles sin abrir una tarjeta JSON. **Raw event** expone el registro original completo, incluida la secuencia de captura y los metadatos de recepción. **Copy JSON** copia ese registro e informa de fallos del portapapeles con un respaldo de texto seleccionable.

### Tablas, filtros y superposiciones {#tables-filters-and-overlays}

Los componentes compartidos `Table` y `AdminDataTable` de Prism contienen el desplazamiento horizontal dentro de `TableViewport`. Enfoca una región de tabla con nombre para desplazarte con el teclado; las filas con `onRowClick` también aceptan Enter y Space sin interceptar enlaces ni botones anidados. La paginación permanece fuera de las filas desplazables y se reorganiza cuando su contenedor es estrecho. `maxHeight` restringe las filas, no la paginación. Console asigna a las tablas operativas anchas un ancho mínimo legible en lugar de comprimir sus columnas en la ventana.

Auditoría es un historial exclusivo para administradores de las acciones del plano de control en todos los proyectos; el selector de espacio de trabajo no lo acota. Los filtros de recurso, acción y actor son explícitos. Cada fila muestra una marca de tiempo compacta, la acción, el resultado y el actor. Expándela pulsando sobre ella o con Enter o Space para leer la hora exacta, el recurso, el origen y los detalles estructurados mediante el mismo renderizador de campos que los registros de aplicación. Escape contrae los detalles. Los identificadores largos se ajustan dentro de la fila.

Las insignias de actor mantienen la distinción entre **Local client** (`omnitron-local`, CLI o MCP admitido a través del socket Unix privado), **System** (la propia acción del daemon), **Service** (otro principal del plano de control) y **User** (una cuenta de Console). La identidad completa almacenada sigue disponible en los detalles; una insignia no inventa un nombre de usuario ni fusiona principales distintos.

**Load older** congela la página visible y sigue el ID de la última entrada. El servidor ordena los empates de marca de tiempo por ID y compara las marcas de tiempo dentro de PostgreSQL, de modo que la menor precisión de marca de tiempo de JavaScript no puede omitir registros. **Resume** o **Refresh** vuelve a la página más reciente. Un cursor eliminado requiere actualizar; un historial no disponible no se representa como un registro vacío y sano. Los detalles estructurados están acotados y las credenciales se censuran tanto al escribir como al leer, incluidos los arreglos anidados de registros anteriores. Los marcadores históricos `[object]` no pueden recuperar información que nunca se almacenó.

Acceso usa un menú compacto de acciones de cuenta, una referencia de roles colapsable y una búsqueda de permisos borrable con un estado explícito de ausencia de coincidencias. Los permisos siguen procediendo del daemon; la reorganización visual no cambia la política.

Los formularios y menús heredan las anulaciones de MUI de Prism. Los cuadros de diálogo llenan los viewports pequeños usando `100dvh`; su contenido se desplaza mientras los botones de acción permanecen accesibles. Las etiquetas largas de menú se ajustan en varias líneas, los pares de formulario se apilan en ventanas pequeñas y las acciones secundarias de cuenta devuelven el foco del teclado a su disparador al cerrarse. Abre un cuadro de diálogo de confirmación para revisar una operación; simplemente abrir un menú o formulario no la ejecuta.

La selección de espacio de trabajo usa el mismo menú MUI y espaciado de Prism que las acciones de fila, los controles Select y los menús contextuales. Los grupos de menú tienen un espaciado simétrico en los divisores y el menú se desplaza dentro del viewport como una única región de teclado. Las teclas de flecha se mueven entre los elementos; Inicio/Fin alcanzan sus extremos. **Add project** abre el formulario de registro existente y se ofrece solo con `OmnitronProject.addProject`; abrir el formulario no registra nada.

Ejecuta todas las pruebas de Console con `pnpm --dir apps/omnitron/webapp test`. Este comando incluye tanto las pruebas de `test/webapp` como las pruebas ubicadas en `webapp/src` usando los mismos alias que la suite del paquete, incluidos los puntos de conexión reales de los nodos de topología.

Console pasa el tema compartido `omnitronTheme` de Prism a `PrismProvider`. El tema suministra las superficies claras y oscuras, la geometría de los componentes y los estados de interacción.

## Espacio de trabajo de automatización {#automation-workspace}

Los administradores usan **Pipelines** para editar dependencias de tareas, seleccionar destinos de ejecución y revisar una definición exacta antes de iniciar una ejecución. Abre una ejecución registrada para inspeccionar sus pasos y salida. [Ejecución y recuperación de pipelines](./automation.md)

**Flows** conecta orígenes, decisiones y salidas. Un administrador puede probar un evento de muestra e inspeccionar un efecto propuesto antes de activar el grafo en el espacio de trabajo seleccionado. [Construir un flujo de eventos](./flows.md)

**Agent Studio** conecta a un operador con un equipo mediante conectores de suscripción locales. En el espacio de trabajo del sistema, una entrevista puede recomendar una plantilla inicial de proyecto. En un espacio de trabajo de proyecto, la conversación pertenece a ese proyecto y puede limitarse a un solo stack. El operador revisa la propuesta. La creación y el despliegue de archivos usan los permisos y el proceso de revisión de sus respectivos servicios. [Probar Agent Studio](./studio.md#try-agent-studio)

## Configuración de observación {#watch-configuration}

Volver a habilitar la observación utiliza la última configuración de arranque o recarga aceptada por el daemon, incluida una configuración seleccionada de un proyecto registrado. No vuelve a descubrir una configuración no relacionada desde el directorio de trabajo del llamador. Los observadores de compilación de las aplicaciones registradas aparecen en el mismo estado de observación que los observadores de archivos clásicos.

Las lecturas de definición, las compilaciones iniciales y las recompilaciones en modo de observación resuelven las etiquetas de origen y los diagnósticos del compilador en relación con la entrada de origen. No dependen del directorio de trabajo del proceso controlador. El código fuente de los paquetes del espacio de trabajo se compila bajo la misma política de resolución; los paquetes instalados conservan su identidad de dependencia en tiempo de ejecución.


## Espacio de trabajo de archivos {#file-workspace}

[Archivos](./files.md) ofrece dos ubicaciones de nodo independientes en pestañas, edición de texto con comprobación de versiones y copias duraderas entre nodos. Las pestañas de Prism y los viewports de tabla comparten el shell de Console; CodeMirror se carga solo cuando se abre un documento. Las ventanas estrechas conservan ambos paneles detrás de un selector A/B. La exportación predeterminada es `/`, limitada por la autorización del administrador y la cuenta del sistema operativo del daemon; la configuración del nodo puede restringir las raíces, dejarlas de solo lectura o deshabilitar el acceso. Al seleccionar un directorio se exponen modos explícitos de archivo comprimido y de empaquetado y restauración, con formatos sondeados en los nodos elegidos. El progreso de la transferencia distingue entre instantáneas, codificación, bytes de red, restauración y publicación incompleta; los fallos de limpieza conservan una acción de reintento dedicada.


## Contratos de API compartidos {#shared-api-contracts}

Console y la CLI comparten los contratos de transmisión exportados por `@omnitron-dev/omnitron/dto/services`. La cobertura de copias de seguridad, las consultas de auditoría, el estado de salud de los nodos, el progreso del despliegue y el progreso de compilación de releases se declaran en la capa DTO común; las implementaciones del daemon consumen las mismas definiciones. Las exportaciones existentes de tipos de servicio siguen disponibles por compatibilidad. La comprobación de tipos de Console no carga implementaciones de daemon, base de datos ni servicios, y una prueba de regresión del grafo del compilador hace cumplir ese límite.

## Publicación de actualizaciones de Console {#publishing-console-updates}

Desde una copia del código fuente, `pnpm --filter @omnitron/console build` realiza la comprobación de tipos y
compila en un directorio temporal antes de publicar. `omnitron webapp build`
utiliza la misma ruta. Nunca permite que Vite vacíe el directorio que nginx está sirviendo.

Los recursos con hash se incorporan antes de reemplazar el nuevo HTML de forma atómica, mientras el
directorio montado permanece en su lugar. Las URL existentes no pueden cambiar sus bytes.
El publicador conserva al menos tres generaciones y un período de gracia de siete días;
la limpieza solo elimina archivos registrados en su libro de registro de publicaciones cuyos bytes no hayan
cambiado. Nunca depura archivos no relacionados. El libro de registro y un bloqueo exclusivo de escritura
se ubican junto a `dist`, fuera de la raíz web. Un publicador terminado de forma abrupta deja un bloqueo
con su PID para su inspección; verifique que el proceso se haya detenido antes de eliminarlo.

El congelador del entorno de ejecución rechaza un paquete que contenga un directorio `webapp` sin
`webapp/dist/index.html`. Incluya Console precompilada al completo antes de congelar;
un paquete intencionadamente sin interfaz web omite `webapp` por completo. Nunca altere un entorno de ejecución
sellado para añadir recursos faltantes: prepare un artefacto completo, verifíquelo y luego
actívelo mediante el flujo de trabajo de [traspaso del backend](./backend-handoff.md) y
reconcilie el contenedor de Console con `omnitron webapp start`.

Solo se almacenan en caché las respuestas exitosas de recursos: las URL con hash de contenido son inmutables;
los recursos sin hash requieren revalidación después de una hora. Las respuestas fallidas, incluidos
los fragmentos faltantes (404), usan `Cache-Control: no-store`. Esto evita que un archivo
temporalmente ausente mantenga al navegador en una ruta fallida tras la recuperación. Los navegadores
que almacenaron en caché dichos fallos de versiones anteriores pueden requerir una recarga forzada.

Una pestaña abierta conserva su compilación cargada. Console compara su ID de compilación con la
versión en `/console-version.json` mediante el
[monitor de actualizaciones de Prism](../frontend/prism/components.md#update-notices).
Dos avisos ofrecen **Recargar** por diferentes motivos.

- **Actualización de Console disponible.** El servidor informó un ID de compilación diferente.
- **No se pudo cargar esta página.** No se pudo cargar un recurso. Compruebe la
  conexión antes de asumir que hay una nueva compilación disponible.

Una ruta fallida deja montados los editores y terminales abiertos. Guarde su borrador
y compruebe cualquier operación pendiente antes de elegir **Recargar**. La protección de cambios sin guardar del editor
de archivos también se aplica a una recarga explícita. Console
no actualiza automáticamente la página ni repite un comando.

Desde la raíz del código fuente de Omni, utilice `pnpm exec xec build-console --out-dir`
con un nuevo destino para comprobar, empaquetar y sellar un candidato. Para publicar
desde una copia del código revisada, ejecute el siguiente comando. Vuelve a compilar
y actualiza el directorio `webapp/dist` de esa copia.

```bash
pnpm exec xec build-console
```

Conserve la copia revisada anterior, el bloqueo y los recursos para recuperación. Una actualización exclusiva de Console no reinicia el
demonio, las aplicaciones ni los workers de experimentos. Actualizar el código del backend sigue siendo una
[operación de mantenimiento del demonio](./daemon.md#updating-a-source-runtime) independiente.

Console configura el motor de gráficos utilizado por Prism con los renderizadores de líneas/áreas y barras,
leyendas, interacción por teclado, barra de herramientas, exportaciones y anotaciones.
Otros consumidores de Prism conservan su motor predeterminado. Añada importaciones de gráficos adicionales en
el archivo `src/charts.ts` de Console al introducir otro tipo de gráfico. Los fragmentos de MUI/Emotion
preservan el orden de inicialización del código fuente; pruebe la aplicación compilada en un navegador después de
cambiar las reglas de fragmentación, no solo con un código de salida exitoso del empaquetador.

El conjunto de pruebas de regresión del publicador incluye reemplazo interrumpido de HTML, recursos existentes
de pestañas abiertas, conflictos de URL inmutables y retención acotada. Ejecútelo con
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica en los diagnósticos de nodos {#historical-coverage-in-node-diagnostics}

La lectura de replicación separa una cola actual saludable de la cobertura previa a la existencia
de recibos duraderos. Expanda **Historial previo a los recibos · cobertura y brechas**
para ver cada rango de origen auditado, filas comprobadas/esperadas, registros existentes y restaurados,
hora de verificación, precisión retenida e historial anterior no disponible.
Esto utiliza la misma evidencia que `omnitron node check`; consulte el
[procedimiento de recuperación](./cluster.md#history-before-delivery-receipts).

Cuando una recuperación revisada cierra una brecha conocida, la sección desplegable muestra su explicación,
hora de verificación y fuente de prueba independiente. La auditoría original sigue disponible;
ninguna advertencia sin resolver se borra por una lectura exitosa de la cola actual.


### Cola de registros en vivo e historial completo {#live-log-tail-and-complete-history}

La tarjeta de aplicación comienza con hasta 200 entradas de registro. Con un cursor, la
cola en vivo realiza sondeos a intervalos de dos segundos con una ventana acotada de hasta 50
eventos coincidentes por sondeo y conserva hasta 2000 filas en el navegador. Una ventana
llena se marca explícitamente: una ráfaga puede superar lo que muestra la cola. Utilice un
intervalo de tiempo histórico y paginación para obtener el registro completo conservado en la base de datos,
incluidos los eventos que llegan tarde con marcas de tiempo de origen anteriores. Los indicadores de captura/diario
y de confirmación de base de datos describen el almacenamiento duradero independientemente de
esta visualización acotada. Un indicador de ingesta saludable no garantiza que cada
fila almacenada esté actualmente en pantalla.


### Versiones y despliegues actuales {#releases-and-current-deployments}

La vista **Estado de despliegue** en Versiones y detalles de la pila combina el inventario
existente del proyecto con el historial de despliegues. Muestra el recuento real de aplicaciones
en ejecución/configuradas de cada pila y la accesibilidad de los nodos. El último despliegue
registrado aparece fechado y enlazado por separado. El recuento de artefactos almacenados del controlador
utiliza el filtro de proyecto seleccionado. Compilar un artefacto no inicia una pila.

**Historial: prueba** es una etiqueta histórica neutra. **Git: sin rama remota** describe
una observación del control de versiones en tiempo de compilación, no un despliegue local. Los procesos que
no certifican su versión actual muestran **Versión actual no reportada**. Las lecturas
fallidas y los nodos inalcanzables permanecen como desconocidos. Las actualizaciones de inventario reutilizan el almacén compartido
del espacio de trabajo; cambiar de proyecto descarta las respuestas tardías del espacio de trabajo anterior.

Los recibos de lanzamiento verificados aparecen separados del historial de despliegues, con cobertura
por nodo y motivos concretos para la evidencia faltante o en conflicto. **Inspeccionar
archivos instalados** inicia una comparación explícita de solo lectura con los archivos conservados.
La acción muestra el progreso y mantiene su resultado con marca de tiempo separado de la identidad de
lanzamiento: los archivos instalados modificados, las versiones base ambiguas y los backends de nodos no compatibles
no se convierten en una versión en ejecución verificada. Los puntos de entrada coincidentes se
etiquetan como comprobaciones parciales, no como integridad completa de la instalación.

`omnitron release status <project>` utiliza el mismo modelo de lectura; añada
`--inspect-installed` para realizar la misma comparación en disco bajo demanda. Consulte
[Versiones y verificación](./releases.md#understand-what-is-built-and-what-is-running)
para conocer los límites de la evidencia, el formato JSON y los códigos de salida.

## Véase también {#see-also}

- [CLI](./cli.md) — la misma superficie de operador desde la terminal
- [Referencia de servicios](./services-reference.md) — cada RPC que
  consume la aplicación web
- [Arquitectura](./architecture.md) — dónde se ubica la aplicación web
- [Prism](../frontend/prism/index.md) — proporciona el cliente RPC
  `@omnitron-dev/prism/netron` que utiliza la aplicación web, además de
  componentes de interfaz de usuario seleccionados (la mayor parte de la interfaz usa MUI)
- [netron-browser](../frontend/netron/browser.md) — el transporte RPC
  subyacente del navegador sobre el que se construye el cliente netron de Prism
