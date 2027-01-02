---
sidebar_position: 11
id: "es/omnitron/console"
slug: "/es/docs/omnitron/console"
title: "Consola web"
description: "Encuentra la aplicación correcta, interpreta en conjunto la preparación y las métricas, y compara una vista de Console con una comprobación CLI de solo lectura."
locale: "es"
canonicalId: "omnitron/console"
canonicalSha256: "28c47afd7cadf1e6"
---

# Consola web {#web-console}

Console te ayuda a responder dos preguntas distintas. **¿Está el proceso en línea?**
Comprueba su instancia y su generación. **¿Puede atender tráfico?** Inspecciona las
comprobaciones de preparación de la aplicación y su observación más reciente.

En una instalación que operes, ejecuta primero `omnitron webapp status`. Cuando
Console esté en ejecución, abre la URL de ese informe e inicia sesión. El atajo
`omnitron webapp open` también puede iniciar una instancia temporal de Console si está detenida.
Usa el comando de estado para realizar una comprobación de solo lectura.

Esta guía sigue a [Console 0.4.47](https://github.com/omnitron-dev/omni/tree/v0.4.47/apps/omnitron/webapp).
Utiliza los mismos servicios RPC de Netron que la CLI. El espacio de trabajo seleccionado
y tus permisos determinan qué datos y acciones están disponibles.

## Interpretar una advertencia {#read-a-warning}

Las capturas de pantalla usan datos de ejemplo de una compilación preliminar de Console.
Compara el stack, la preparación y las métricas. Selecciona una imagen para abrirla a tamaño completo.

<ConsoleGuide hydrate="visible" locale="es" />

1. En **Sample → staging → Resumen**, compara **Proceso** y **Salud**
   para `search`. Las siete aplicaciones están en línea. Una informa de una advertencia.
2. Abre **search → Resumen**. Cuatro de cinco comprobaciones pasan. La cola de indexación
   informa de 42 documentos en espera, y el más antiguo se encoló hace 35 segundos.
3. Abre **Métricas**. Tres solicitudes han devuelto 5xx desde que se inició el proceso.
   El recuadro de latencia cubre 60 segundos y los gráficos muestran cinco
   minutos. No puedes datar los errores solo a partir de ese total.
4. Usa **Ver registros** en el resumen de la aplicación para inspeccionar el intervalo
   en torno a la advertencia. Comprueba si la cola se está
   vaciando antes de plantearte un reinicio. El recuento por sí solo no puede indicarte
   si la indexación se ha estancado.

Para obtener una segunda vista del mismo stack, usa el
[generador de comandos de solo lectura](./cli.md#inspect-one-stack) con el proyecto
`sample` y el stack `staging`. Si alguno de los nombres difiere de tu destino
actual, cambia primero de espacio de trabajo.

### ¿Qué ejecución estoy leyendo? {#which-launch}

En la tarjeta de la aplicación local, lee **Entorno de ejecución → Generación** junto con el
identificador del controlador y el ID del proceso. Una aplicación puede conservar su nombre tras un
reinicio. Comprueba estos tres paneles antes de sacar conclusiones.

| Panel | Qué abarca la lectura | Qué hacer a continuación |
| --- | --- | --- |
| **Resumen** | El estado del proceso y la preparación son independientes. Un informe de otra generación no puede verificar esta ejecución. | Lee primero las advertencias y los fallos. Si el informe ha caducado o la actualización ha fallado, comprueba la marca de tiempo antes de fiarte de resultados anteriores. |
| **Registros** | La cola sigue el identificador de la aplicación local. Puede abarcar varias ejecuciones. | Compara las horas con la ejecución. Usa **Pausar** para leer una ventana estable y **Actualizar registros** para obtenerlos una sola vez. |
| **Métricas** | El agregado corresponde al identificador local. El historial de CPU y memoria requiere un permiso aparte. | Elige **Historial** y luego **Datos** para ver el último valor, la media y el pico. Un guion significa que no hay muestra actual. Un cero significa un cero medido. |

**Ver registros** lleva el foco a la pestaña de Registros. Guarda en marcadores la URL de la aplicación
con `?tab=logs` o `?tab=metrics`. El texto de búsqueda no se incluye en la URL.
Cambiar de panel detiene las lecturas en segundo plano del panel anterior.

## Alcance de espacio de trabajo y stack {#workspace-and-stack-scope}

**Omnitron** muestra el controlador y sus procesos locales. **Proyectos** abre el registro. Elige un proyecto para trabajar con sus stacks, aplicaciones y despliegues. Páginas como **Registros** y **Topología** están disponibles en ambos espacios de trabajo y muestran el inventario correspondiente.

Por ejemplo, supón que los proyectos `reports` y `billing` ejecutan una aplicación llamada `api` en un stack `dev`. Desde el **Resumen** del sistema, abre la fila `reports/dev/api`. El destino es `/projects/reports/apps/dev/api`. El encabezado identifica el proyecto y **Aplicaciones** aparece activo en la barra lateral. Con acceso al inventario, la ruta de navegación superior abre la lista de aplicaciones. Un enlace compartido, una pestaña nueva y una recarga identifican todos la misma aplicación. El botón Atrás del navegador vuelve al espacio de trabajo del que procedías.

Elige **Todos los stacks** para ver el inventario completo de un proyecto. Elige un stack para acotar las listas, por ejemplo `/projects/reports/apps?stack=dev`. Los detalles del stack tienen su propia dirección, como `/projects/reports/stacks/dev`. Una versión pertenece a su proyecto de compilación y puede tener observaciones de varios stacks. Seleccionar un stack acota esas observaciones y establece el destino de despliegue inicial.

La insignia del espacio de trabajo cuenta los stacks del proyecto. El pie de página resume el alcance actual. En pantallas estrechas, el encabezado muestra solo el nombre del stack. Abre el menú desplegable para leer un nombre largo completo.

## Ubicación coherente de las acciones {#consistent-action-placement}

Los controles horizontales de tarjetas y filas sitúan la eliminación al principio, con espacio
adicional antes de los comandos habituales. Los pies de tarjeta mantienen esos comandos
habituales agrupados al final, y los grupos se ajustan en varias líneas en pantallas estrechas. Los controles de solo icono
identifican su acción y recurso para las tecnologías de asistencia.

Los menús de desbordamiento usan el componente compartido `RowActions`: primero los comandos habituales
y, al final tras un separador, los comandos destructivos. La navegación por teclado sigue ese
orden y Escape vuelve al elemento activador. Los cuadros de confirmación mantienen Cancelar
antes de la confirmación destructiva explícita. Reordenar controles nunca elimina las
comprobaciones de roles, las restricciones de propiedad, los estados deshabilitados ni los pasos de confirmación.

## Un único modelo de teclado {#one-keyboard-model}

Console utiliza tres niveles de foco: **Console → región del espacio de trabajo → control**.
El anillo de foco visible marca el control activo; la selección de archivos es independiente
del cursor. La paleta de comandos utiliza la misma navegación autorizada que la barra lateral.
Los comandos de teclado invocan las acciones existentes y conservan las comprobaciones de permisos,
los cuadros de confirmación y los estados deshabilitados.

| Ámbito | Teclas | Acción |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Buscar una página o comando disponible |
| Console | Ctrl/Cmd+/ | Abrir la guía de teclado |
| Regiones | F6 / Shift+F6 | Avanzar / retroceder entre navegación, herramientas, tablas y espacios de trabajo |
| Vista actual | `/`, R | Enfocar la búsqueda disponible; actualizar la vista actual |
| Controles | Tab / Shift+Tab | Moverse entre controles; las flechas manejan pestañas y menús |
| Tablas | Arriba/Abajo, Inicio/Fin, Re Pág/Av Pág | Recorrer filas; Intro abre, Espacio selecciona, Escape vuelve a la vista |
| Lista de archivos | Tab / Shift+Tab | Entrar en un panel por su lista de archivos; alternar A/B, también en pantallas estrechas |
| Archivos | Escape | Alternar entre la lista de archivos y sus controles |
| Lista de archivos | Shift+Arriba/Abajo, Espacio, Ctrl/Cmd+A | Ampliar la selección, alternar un archivo, seleccionar los elementos cargados |
| Archivos | Intro, Izquierda/Derecha, Alt+Izquierda/Derecha | Abrir, directorio superior/seleccionado, historial de directorios |
| Archivos | Ctrl/Cmd+L | Editar la ruta actual |
| Archivos | F2, F4, F5, Supr | Renombrar, abrir/editar, copiar al otro panel, mover a la papelera |
| Registros | Inicio | Ir a los últimos registros mostrados |
| Topología | 0, 1 | Ajustar el grafo, restaurar la escala legible |

Al entrar en un panel de archivos mediante Tab desde la barra lateral, F6 o foco programático, el cursor se sitúa en
su lista de archivos, igual que al seleccionar una fila con el puntero. Luego Tab alterna entre A y B.
Escape accede a las herramientas del panel, donde está disponible la navegación normal con Tab; Escape
vuelve a la lista. Al pulsar un campo o un elemento de selección, se conserva de forma intencionada su
comportamiento nativo. F6 se mueve entre regiones del espacio de trabajo, excluyendo las rutas de navegación anidadas.
También sale de la entrada SSH; en un cuadro de editor recorre las pestañas, herramientas
y el documento de ese cuadro, nunca los controles en segundo plano. El resto de sus atajos y la entrada de texto permanecen en esa superficie;
Console no intercepta comandos escritos, texto en composición ni eventos de tecla ya gestionados.
Los cuadros de diálogo suspenden los comandos en segundo plano. Un espacio de trabajo de Archivos o SSH conservado pero oculto
no puede ejecutar atajos para otra página.

La paleta de comandos usa `CommandPalette` de Prism; el comportamiento compartido de tablas y búsqueda
proviene de `TableViewport` y `SearchInput` de Prism. Las nuevas secciones de Console deben usar
estas primitivas y `data-keyboard-region` para las regiones relevantes. Los botones existentes de
búsqueda y actualización pueden exponer `data-console-command`; los espacios de trabajo especializados
registran acciones contextuales con `useConsoleActions`, habilitadas solo mientras son visibles.
Evita instalar otro listener global de keydown. Mantén el callback de cada comando
compartido con su control de puntero y vuelve a comprobar los permisos en la frontera RPC.

## Evidencia de dependencias en la topología {#dependency-evidence-in-topology}

Topología combina el estado medido de procesos y contenedores con las relaciones configuradas.
`OmnitronProject.getTopology` usa las mismas definiciones de aplicación, el mismo resolvedor de infraestructura,
la misma precedencia de entorno y las mismas referencias a la bóveda del stack que el generador de lanzamientos.
El diagnóstico de solo lectura usa metadatos de arranque capturados y archivos de configuración;
nunca importa los arranques de la aplicación ni compila su código fuente. Los metadatos
se conservan durante los traspasos entre backends. Cuando no hay ninguna declaración capturada disponible,
las dependencias de archivos y entorno se siguen mostrando y la cobertura se marca como incompleta.
Extrae los puntos de enlace de bases de datos, Redis, S3 y servicios declarados, además de `dependsOn`.
No se requiere ninguna configuración de grafo aparte. Los servicios compartidos reciben enlaces de
cada consumidor; los puntos de enlace externos aparecen como nodos independientes con estado
**configurado / desconocido** hasta que exista evidencia independiente en tiempo de ejecución.
Un punto de enlace de loopback local puede coincidir con un contenedor compartido de otro proyecto en el
mismo daemon cuando su servicio y puerto publicado identifican exactamente a un proveedor.
Las direcciones de loopback remotas permanecen en su nodo físico; las coincidencias ambiguas siguen siendo
puntos de enlace configurados. La vista del sistema limita las advertencias de cobertura específicas de una aplicación a
las aplicaciones que muestra, mientras que las vistas de proyecto conservan la cobertura de su stack.

Selecciona un nodo y abre **Conexiones** para inspeccionar proveedores, consumidores y las
claves de configuración que establecen cada relación. Las flechas apuntan del consumidor al
proveedor; los enlaces de propiedad indican **Aprovisionado para**. Los enlaces de dependencia discontinuos describen
la configuración, no tráfico medido. La información de usuario, las rutas de URL, los parámetros de consulta, los hashes
y las credenciales nunca entran en esta respuesta de topología. Las definiciones ausentes o
la falta de compatibilidad del backend producen un mensaje de datos incompletos en lugar de un
grafo vacío aparentemente completo.

El espacio de trabajo del sistema combina las aplicaciones y contenedores de este daemon con observaciones
de stacks remotos de todos los proyectos; un espacio de trabajo de proyecto acota ese inventario. Esto no es una traza de paquetes: las
conexiones arbitrarias creadas solo dentro del código de la aplicación no se infieren, y la configuración
actual puede diferir de la de un proceso que aún no se ha reiniciado. Un contenedor en verde
confirma su estado de salud informado, no la conexión de todos los consumidores con él.

La CLI devuelve la misma evidencia:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Los carriles de consumidor y proveedor dejan espacio para los enlaces y se reorganizan en una sola columna en pantallas
estrechas. Seleccionar un nodo resalta sus conexiones; el inspector también ofrece
una representación textual. El plano de control aparece una sola vez como el espacio de trabajo del sistema,
no como un proyecto de aplicación vacío. La identidad del paquete lo distingue de una aplicación
de usuario que casualmente se llame `omnitron`.

## Pila tecnológica {#tech-stack}

| Capa | Elección |
| ----- | ------ |
| Framework | React 19 |
| Compilación | Vite 8 con `@vitejs/plugin-react-swc` |
| Enrutamiento | `react-router-dom` 7 |
| Componentes de IU | `@mui/material` (Emotion), con componentes seleccionados de `@omnitron-dev/prism` |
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
- `public/` — recursos estáticos incluidos tal cual
- `src/`
  - `main.tsx` — punto de entrada
  - `app.tsx` — raíz <App/>
  - `routes/` — definición del enrutador
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — secciones de Console con carga diferida
  - `components/` — bloques compartidos de interfaz de usuario
  - `hooks/` — hooks personalizados de React
  - `netron/` — cliente de Netron y enlaces tipados a los servicios del daemon
  - `auth/` — sesión, permisos efectivos y acceso a páginas
  - `stores/` — almacenes de estado de zustand
  - `assets/` — iconos
  - `utils/`
  - `stubs/` — stubs de fs/path para los módulos integrados de Node incorporados por Prism
:::

## Mapa de rutas {#route-map}

La barra lateral y la paleta de comandos usan los mismos destinos, permisos y cinco
grupos de tareas (**Espacio de trabajo**, **Entrega**, **Observabilidad**,
**Infraestructura** y **Administración**). El encabezado ofrece un control etiquetado
como **Comandos** (`Ctrl/Cmd+K`) y un menú **Cuenta** que muestra tu nombre de usuario
y rol, opciones explícitas de tema (**Claro**, **Oscuro**, **Usar tema del sistema**),
**Atajos de teclado** y **Cerrar sesión**. El daemon verifica cada lectura o acción
cuando Console la invoca. Tras iniciar sesión, abre un recurso mediante su espacio de
trabajo y nombre público. Las direcciones no válidas o no autorizadas muestran un aviso
indicando que no está disponible con un enlace directo a la primera página inicial
accesible sin repetir consultas denegadas; los marcadores guardados validan los
permisos y los stacks existentes antes de navegar.

| Dónde | Secciones | URLs de ejemplo |
| --- | --- | --- |
| Sistema | Proyectos, Nodos, Copias de seguridad, Espacio de trabajo SSH, Archivos, Trazas, Alertas, Acceso, Auditoría, Sistema, Configuración y Recuperación del propietario | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proyecto | Aplicaciones y Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Resumen, Agent Studio, Flujos, Versiones, Despliegues, Pipelines, Registros, Métricas, Topología, Contenedores y Constructor de paneles | `/` y `/projects/reports`, `/flows` y `/projects/reports/flows`, `/metrics` y `/projects/reports/metrics?stack=dev` |

Una aplicación de proyecto local se abre en la sección **Aplicaciones** de su proyecto. Un despliegue remoto abre el stack que lo reporta. Un proceso independiente pertenece al controlador y puede inspeccionarse desde **Resumen** del sistema. El permiso de una cuenta para inspeccionar un proceso y su permiso para iniciarlo o detenerlo se comprueban por separado.

## Página por página {#page-by-page}

### Resumen {#dashboard}

Elige un proyecto y un stack para ver sus aplicaciones, incluidas las observadas en un
nodo remoto. En el espacio de trabajo del sistema, el inventario abarca los procesos de
este daemon, agrupados por proyecto registrado en filas plegables **Por proyecto** (que
muestran recuentos de incidencias por proyecto y totales en línea, con un grupo separado
**Procesos sin asignar**) y un botón **Lista** para comparar todas las aplicaciones lado
a lado según su consumo de recursos. Al volver de una página de detalle de aplicación se
restauran el espacio de trabajo, la fila, la búsqueda/filtros, el modo de vista y los
grupos plegados.
El resumen contabiliza las aplicaciones en línea y los stacks en ejecución, y suma la
CPU y la memoria residente reportadas para la selección.

Lee **Proceso** y **Salud** en conjunto. Una aplicación puede estar en línea mientras
su sonda de salud falla. **Salud desconocida** significa que el controlador no dispone
de ninguna observación. Los fallos confirmados y las aplicaciones degradadas aparecen
primero. Usa el campo de búsqueda de aplicaciones (**Filtrar aplicaciones**; Escape
borra el filtro sin perder el foco) junto con **Requiere atención** para acotar la
tabla. Las aplicaciones detenidas ocultan los valores cero provisionales de CPU,
memoria, tiempo de actividad y reinicios; **Distribución de recursos** cubre únicamente
las aplicaciones en línea. Si la URL selecciona un stack que ya no existe en el
proyecto, Resumen muestra una advertencia con **Ver todos los stacks**. También hay un
enlace directo a **Métricas** desde el espacio de trabajo del sistema. Con el acceso
adecuado, un nombre local abre esa aplicación y un nombre remoto abre el stack que la
reportó.

Expande **Distribución de recursos** para comparar las seis mayores lecturas de CPU o
memoria de la selección. Desde Console 0.4.13, el título y el chevrón comparten un
único control de alternancia. Quienes usan teclado pueden enfocarlo con Tab y
alternarlo con Intro o Espacio. La escala sigue a la lectura más alta. La CPU puede
superar el 100 % cuando se usan varios núcleos. Una actualización fallida identifica el
origen y conserva las últimas lecturas disponibles. Antes de la primera lectura exitosa
del inventario, Console muestra el error y ofrece **Reintentar**. El sondeo periódico
se pausa cuando la pestaña está oculta.

### Lista y detalle de aplicaciones {#apps-list--detail}

Abre **Aplicaciones** en un proyecto. Cada fila identifica un despliegue y su stack, estado del proceso, salud observada, instancias, PID, tiempo de actividad, CPU y memoria. Busca por nombre de aplicación o de stack, o filtra por estado del proceso. Al borrar esos filtros se restaura el inventario dentro del stack seleccionado.

Para una aplicación local, **Resumen** muestra las mediciones de su proceso, los grupos de procesos declarados, el estado de compilación en modo watch (**Watch desactivado**, **Watch sin confirmar**, intento de compilación frente a generación aceptada, y **Última actualización fallida vista aquí** tras la recuperación) y las comprobaciones de salud. **Registros** muestra sus entradas de registro y filtros de nivel; se abre directamente para el entorno de ejecución seleccionado y preserva los filtros previos de la lista al volver. **Métricas** carga su historial al abrirse. Los operadores con los permisos correspondientes pueden iniciar una aplicación detenida, reiniciar o detener una en ejecución, o actualizar las observaciones. Una protección compartida de comandos pendientes dentro de la pestaña abarca **Aplicaciones**, el detalle de la aplicación y **Topología** (mantiene un bloqueo en curso por cada identificador para que las pulsaciones simultáneas sobre un mismo proceso no dupliquen comandos, y exige una nueva generación de lanzamiento — no solo un cambio de PID — para confirmar **Reiniciar**); los errores permanecen acotados a ese proyecto, stack e identificador. Si un comando agota el tiempo de espera o pierde su confirmación RPC, Console recomienda comprobar el proceso antes de reintentar y actualiza el inventario en lugar de reportar el fallo como algo seguro. Las acciones remotas del ciclo de vida pertenecen al stack de destino.

### Stacks {#stacks}

**Stacks** muestra tarjetas para el ámbito actual, incluidos el estado del entorno de
ejecución, las aplicaciones en línea y configuradas, y el recuento de nodos.

Abre un stack para inspeccionar su entorno de ejecución. El resumen muestra la
disponibilidad, la cobertura (incluido `X/Y nodes observed` cuando el inventario de
aplicaciones es parcial), la salud de replicación (marcando
`Check replication on N node(s)` cuando un nodo reporta gravedad o un último error
incluso con una cola actual) y cualquier fallo observado o problema de preservación
(`Not ready`). **Entorno de ejecución** enumera aplicaciones e infraestructura junto con
una opción **Detalles del proceso** que mantiene plegadas las columnas de PID, tiempo de
actividad e instancia única hasta que se soliciten. **Versiones e historial** carga de
forma diferida la evidencia de lanzamiento y los resultados registrados al abrirse, y
sondea el estado de la versión solo mientras está activa. **Configuración** muestra la
declaración y la política de infraestructura. Para un operador con un cambio permitido,
esta pestaña es **Configuración y acciones**. Iniciar, desplegar y detener usan las
rutas normales de revisión y autorización.

Un stack con una detención firmada confirmada ofrece **Reanudar aplicaciones instaladas** a los operadores. La página de detalle muestra el recibo de cada destino, las aplicaciones confirmadas y el motivo del fallo. Tras una recuperación parcial o un recibo heredado, **Revisar nueva detención…** abre el inventario para una revisión nueva. Consulta [Reanudar aplicaciones instaladas](./projects.md#resume-installed-applications).

**Diagnosticar**, en la tarjeta de un stack o en su página de detalle, abre un informe
de disponibilidad bajo demanda. Es independiente de Iniciar: nunca aprovisiona
servicios, inicia aplicaciones, ejecuta comandos de salud en contenedores ni aplica
migraciones. El indicador de progreso aparece de inmediato; los resultados incluyen una
hora de observación, motivos individuales y próximas acciones. **Requiere atención**
oculta las comprobaciones verificadas. Una actualización fallida conserva el informe
anterior y lo marca como obsoleto.

El informe distingue **Verificado**, **Cambio planificado**, **Bloqueado** y **No
verificado**. Un contenedor de PostgreSQL ausente puede ser una creación planificada;
un nombre perteneciente a otro stack o un puerto ocupado es un bloqueo. Las imágenes
faltantes requieren una descarga; los volúmenes con nombre faltantes arrancarán vacíos.
Los montajes de tipo bind faltantes bloquean el arranque en lugar de tratarse como un
directorio de configuración vacío utilizable.

El diagnóstico de solo lectura usa declaraciones de arranque inicial guardadas y la
configuración estática actual de la aplicación. Las declaraciones faltantes o
modificadas continúan sin verificarse. Los administradores pueden usar **Actualizar
declaraciones…**, que importa explícitamente código de proyecto de confianza en
procesos aislados, y luego repetir el diagnóstico. Este es un permiso independiente
del de visualización del informe.

La primera implementación comprueba los requisitos previos locales de Docker. Para
stacks remotos, valida la configuración y la ubicación, pero deja explícitamente sin
verificar los requisitos previos del host de destino; nunca usa el Docker de esta
estación de trabajo como evidencia para un nodo remoto. Usa el diagnóstico de Nodos y
`omnitron infra inspect project/stack` para obtener la evidencia complementaria de RPC y
de los servicios del host. Las credenciales de la base de datos, el esquema, las
migraciones y el arranque correcto de la aplicación quedan fuera de esta comprobación.

Las proporciones de stacks y aplicaciones significan **en ejecución / configurados** y
**despliegues en línea / configurados**, respectivamente. Un proyecto con un stack
remoto en ejecución y un stack local detenido muestra `1/2 stacks`, y seis aplicaciones
declaradas en ambos stacks muestran `6/12 apps`. Seleccionar solo el stack local da
`0/1` y `0/6`. El pie de página y el panel leen los stacks y las aplicaciones de la
misma respuesta de inventario; las respuestas tardías no pueden reemplazar los contadores
de otro espacio de trabajo. Las observaciones fallidas conservan sus contadores con una
marca de datos obsoletos. El menú de espacios de trabajo muestra los totales de stacks
configurados para los proyectos inactivos en lugar de presentar un estado no observado
como en vivo.

La tarjeta de versión de un stack local etiqueta su elección duradera como **Versión
para el próximo inicio**. Abre **Desplegar versión…** para comprobar una versión.
**Preparar versión** verifica sus archivos antes de una ventana de mantenimiento. Si las
declaraciones de la versión candidata faltan o están obsoletas, un administrador puede
elegir **Actualizar declaraciones…** para esa versión y ese stack. El cuadro de diálogo
vuelve a comprobar la admisión tras la captura. **Inspeccionar stack** abre el destino
cuando sus procesos actuales deben detenerse.
Tras una detención confirmada, **Desplegar** inicia el código seleccionado. Para evitar
inicios duplicados o reintentos accidentales mientras un inicio está en curso, el
cuadro de diálogo de despliegue de versión combina una referencia síncrona de envío con
un marcador `sessionStorage` por pestaña y por operador (`omnitron.submitted.*`) y
muestra un temporizador del tiempo transcurrido en vivo (`role="timer"` con
`aria-live="off"`, que anuncia las etapas inciertas mediante `aria-valuetext`). Cuando
un inicio devuelve `outcome.state === 'unconfirmed'`, el cuadro de diálogo registra una
`DeploymentObservation` vinculada al `review.digest` hexadecimal de 64 caracteres,
`nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` y `manifestSha256`, sondea el
estado del stack cada 5 segundos y ofrece **Comprobar estado del arranque** para
verificar el stack en ejecución sin reenviar el inicio. **Usar árbol de trabajo…**
aparece en stacks locales detenidos que permiten inicios desde código fuente. Inicia el
stack desde su directorio registrado y cambia la elección para futuros reinicios.

En **Revisar detención…**, activa **Conservar infraestructura** para detener solo las
aplicaciones. La confirmación pasa a ser **Detener aplicaciones**, y el inventario
etiqueta los recursos conservados como **Contenedores conservados**. Con la opción
desactivada, **Detener stack** elimina los **Contenedores que se eliminarán** enumerados
tras la salida de las aplicaciones. Al cambiar de modo se descarta la revisión anterior
y se obtiene un nuevo digest; la confirmación permanece deshabilitada mientras la
revisión de reemplazo se está cargando, está incompleta o no es compatible con el
controlador. Un lector puede inspeccionar el mismo inventario, pero no puede ejecutar
ninguna de las dos detenciones. Los contenedores conservados siguen visibles en el
diagnóstico del entorno de ejecución incluso cuando el estado de la aplicación es
**Detenido**. Ninguno de los dos modos borra la versión seleccionada, y ambos
deshabilitan la reanudación automática de aplicaciones hasta un inicio explícito.

El ID seleccionado representa la intención de arranque. La salud actual de la aplicación
y cualquier evidencia de versión del propietario describen la ejecución real. Un registro
de transferencia o un ID seleccionado por sí solos no pueden demostrar que cada proceso
en ejecución haya cargado esa versión. Consulta
[Fijar un stack local](./releases.md#pin-a-local-stack) para conocer los límites de la
CLI y de la recuperación de datos.

### Registros {#logs}

El visor global incluye registros de aplicación locales y replicados. Elige un
identificador exacto de aplicación y, de forma opcional, un nodo remoto registrado.
El valor predeterminado sigue siendo el registro del daemon; elegir
**Todas las aplicaciones** elimina ese filtro de aplicación.

**Nodos → Diagnóstico → En ejecución en este nodo → Registros** pasa tanto la
aplicación como el nodo del registro a `/logs?app=…&node=…`. Esto funciona con
aplicaciones cuyo proyecto de producción no está registrado en la máquina local.
Ese mismo diagnóstico muestra el veredicto de salud y las comprobaciones
individuales de cada aplicación, por separado del estado de su proceso: un proceso
en línea puede seguir teniendo una cola de correo en mal estado.

Diagnóstico informa sobre el transporte RPC, la autenticación, la vigencia del
latido (heartbeat) y el intervalo de reintento por separado de la cola pendiente y
las confirmaciones de replicación. Los fallos de lectura conservan su causa en
lugar de aparecer como una cola vacía o un nodo sin examinar. Las reparaciones
históricas muestran recuentos separados de elementos verificados y restaurados; un
diario de conciliación ilegible sigue mostrándose como advertencia. La misma
interpretación está disponible mediante `omnitron node check <id>`; consulta
[diagnóstico operativo](./diagnostics.md#rpc-connection-and-replication).

Diagnóstico separa el canal de replicación del retransmisor de telemetría opcional.
Cada nodo actualizado expone su observación del retransmisor: un controlador puede
informar de un agregador local de base de datos; un trabajador informa
explícitamente de **no aplicable** y remite a la replicación duradera. Un endpoint
ausente en un backend anterior permanece **no disponible**, al igual que los
errores de autenticación y conectividad. La CLI y Console interpretan el mismo
contrato; la ausencia nunca se convierte en una lectura inventada de estado
correcto o de cero pérdidas.

El modo en vivo consulta periódicamente `OmnitronLogs.streamLogs`; los intervalos
de tiempo y las páginas anteriores usan `queryLogs`. Ambos aplican los mismos
filtros de nodo, aplicación, nivel y etiqueta. La paginación del historial congela
los límites `from` y `to` y vuelve a leer la fila del límite en cada página; si el
historial cambia bajo el cursor, Console te pide actualizar en lugar de omitir o
duplicar registros. Borrar filtros conserva los parámetros de URL del proyecto y
la pila elegidos. La búsqueda por aplicación, nodo y mensaje permanece visible.
**Filtros** despliega etiquetas, niveles, intervalos de tiempo y el comando de CLI
copiable; su contador muestra los grupos de filtros avanzados activos incluso
cuando está contraído. Contraer este panel no restablece la consulta. Los mensajes
ocupan una línea aparte en pantallas estrechas y se expanden con Intro, Espacio o
un puntero, incluidos los registros sin metadatos estructurados. Los colores de
texto y gravedad siguen el tema claro u oscuro activo. La búsqueda coincide con
texto literal del mensaje en los registros almacenados. El filtro de nivel coincide
exactamente con cada nivel elegido en las vistas en vivo e histórica. Elige
`unknown` para encontrar mensajes cuya fuente no proporcionó una gravedad
reconocible. Para la misma selección en un nodo remoto, usa
`omnitron logs <app> --node <node> --level unknown`. Un filtro jerárquico de CLI
como `--level warn` también incluye gravedades superiores. Expande una fila para
inspeccionar su nodo de origen, sus metadatos estructurados y —cuando haya un
`traceId` presente— saltar directamente a esa traza distribuida en **Trazas** sin
perder tus filtros de registro.

El control de copia proporciona
`omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` para el ámbito de
aplicación/nodo elegido. Los filtros de búsqueda, nivel y tiempo no se incluyen en
ese comando base; `--grep` en la CLI es una expresión regular. Usa **Borrar filtros**
para limpiar los filtros de registro activos sin perder el espacio de trabajo
seleccionado.

Los administradores cuyo rol incluye `OmnitronTelemetry.previewReset` y
`OmnitronTelemetry.resetHistory` también ven **Restablecer historial** en
**Registros**. La confirmación usa el componente `ReviewDialog` de Prism con una
frase de confirmación escrita (`RESET LOGS` o `RESET BOTH`) y ofrece **Comprobar
registro de auditoría** si se pierde la respuesta de confirmación, en
correspondencia con [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Métricas {#metrics}

**Métricas** usa gráficos de Prism para CPU y memoria residente, con ventanas de
5 minutos, 15 minutos y 1 hora. Los intervalos son promedios de 10 segundos,
30 segundos y 1 minuto respectivamente. Las etiquetas de tiempo usan la zona
horaria local del navegador; los valores en bytes usan unidades binarias (KiB,
MiB, GiB). La CPU no tiene un límite máximo del 100%.

En el espacio de trabajo del sistema, las tarjetas resumen los procesos del
controlador. En un proyecto, cuentan las aplicaciones de sus pilas seleccionadas,
usando el mismo inventario que **Aplicaciones**. Los historiales conservan la
identidad de la métrica, la aplicación y el nodo informante. Los alias de pilas
remotas se resuelven a partir de los despliegues de pila y el registro de nodos;
un nombre de aplicación coincidente en otra máquina no se incluye. Los totales de
aplicación son el valor predeterminado; las líneas de procesos hijo son de
activación opcional y no deben sumarse a los totales del proceso padre.

- Elige una ficha de serie con el puntero o el teclado para ocultarla o mostrarla,
  y compara directamente las fuentes de CPU y memoria etiquetadas (incluidas
  lecturas compactas accesibles en pantallas móviles).
- **Datos** abre una tabla desplazable con teclado con el último valor, la media,
  el pico, el recuento de muestras y la hora de la última muestra. La media y el
  pico describen los intervalos devueltos, no extremos sin procesar a nivel de
  evento.
- Los intervalos ausentes interrumpen la línea. Una ventana vacía y una consulta
  fallida tienen estados distintos; las actualizaciones fallidas conservan el
  gráfico anterior con una advertencia visible. El diagnóstico de almacenamiento
  también separa la limitación intencionada del archivado bajo presión de disco
  (`sampledOut`, que se muestra en el detalle del estado sin advertencia) de las
  pérdidas por desbordamiento del búfer (`droppedSamples`).
- **En vivo** controla la consulta periódica de 10 segundos. La actualización
  manual sigue disponible. Cambiar el ámbito o la ventana carga esa opción una vez
  incluso cuando En vivo está en pausa.
- La ingesta de registros abarca explícitamente todo el daemon. El panel opcional
  **Almacén de registros** muestra recuentos acumulados para todos los proyectos,
  con independencia de la ventana de tiempo elegida. El análisis del almacén solo
  se ejecuta mientras está expandido, como máximo una vez por minuto de forma
  automática.
- Los administradores con `OmnitronTelemetry.previewReset` y
  `OmnitronTelemetry.resetHistory` pueden abrir **Restablecer historial** desde
  **Métricas** para previsualizar y truncar el historial de métricas del
  controlador (`RESET METRICS` o `RESET BOTH` en `ReviewDialog`), con **Comprobar
  registro de auditoría** disponible si se desconoce la respuesta.

Usa el [Generador de paneles](#dashboard-builder) en cualquiera de los dos espacios
de trabajo para componer paneles. **Métricas** y **Generador de paneles** comparten
un único lector de historial, de modo que cambiar el intervalo de tiempo no vuelve
a consultar el inventario de procesos, los recuentos de registros ni el estado del
almacenamiento.

### Topología {#topology}

La acción **Espacio de trabajo** abre el [editor de destinos](./topology.md):
borradores versionados, validación de ubicación, el panel **Capacidad de réplicas**
(con **Añadir réplicas al borrador** cuando se declara `capacity` en la pila),
evidencia de conexión y aceptación revisada. Los destinos aceptados están separados
de la configuración de despliegue y reinicio; el editor no ejecuta migraciones en
tiempo de ejecución.

`/topology` es un diagrama de despliegue generado a partir de
`OmnitronProject.listStacks`, `OmnitronProject.getTopology`,
`OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` y
`OmnitronInfra.listContainers`. Muestra las máquinas, las aplicaciones, los
servicios aprovisionados y la puerta de enlace de la pila seleccionada. Las aristas
representan la propiedad o las dependencias declaradas de los servicios, no el
tráfico de red observado. Una lectura incompleta se etiqueta explícitamente.

El grafo se abre a una escala legible (100% cuando cabe una tarjeta), en lugar de
encoger todo el despliegue dentro de la ventana. Las tarjetas compactas de Prism
muestran un nombre, el estado y las lecturas clave; las listas de procesos, los
identificadores de imagen y la configuración completa permanecen en el inspector.
Los grafos de dependencias usan carriles consumidor/proveedor con un canal
despejado para el enrutamiento; en pantallas estrechas pasan a una sola columna.
Los grafos sin evidencia de dependencias usan una cuadrícula compacta. El inspector
de Conexiones explica la evidencia de cada enlace.

La barra de herramientas ofrece búsqueda de nodos, vistas de grafo y de lista,
zoom, bloqueo de ubicación, pantalla completa y actualización. **Ajustar grafo**
muestra todos los nodos. Pulsa el porcentaje para volver a una escala legible.
Arrastra el lienzo para desplazarte, pellizca para hacer zoom o mantén pulsado
Ctrl/Comando mientras te desplazas con la rueda para hacer zoom. Cuando el lienzo
tiene el foco, las teclas de flecha desplazan la vista, `+` y `-` ajustan el zoom,
`0` ajusta el grafo y `1` restaura una vista legible. El minimapa tiene un margen
interior alrededor de su área visible y aparece cuando el lienzo tiene espacio
suficiente, incluso con un inspector abierto.

Arrastra una tarjeta para recolocarla. Una tarjeta con foco se mueve con las teclas
de flecha. Mantén pulsada Mayús para moverla más lejos. **Bloquear posiciones de
los nodos** evita movimientos accidentales. Las ubicaciones persisten entre
actualizaciones periódicas y recargas en este navegador para el proyecto y la pila
elegidos. **Organizar nodos** borra esas ubicaciones y restaura el diseño
adaptable. Buscar o seleccionar un nodo lo lleva al área visible a una escala
legible. Mover una tarjeta solo cambia su posición en el mapa.

Los enlaces declarados usan puertos distintos y rodean las tarjetas intermedias.
Las dependencias compartidas usan trazados separados. Las conexiones entre tarjetas
de la misma columna usan el espacio libre a su lado. Los lienzos anchos colocan los
grupos de despliegue uno junto al otro. Las pantallas estrechas presentan una sola
columna. Selecciona un nodo para resaltar sus enlaces inmediatos o elige **Enfocar
enlaces** para aislarlos. Abre **Conexiones** para ver la evidencia registrada. Si
una tarjeta bloquea una ruta, su relación sigue disponible en esta lista.

Al seleccionar un nodo se abre un inspector junto al grafo en ventanas anchas y una
hoja modal en ventanas estrechas. Las pestañas de Prism ofrecen el resumen, las
conexiones, la configuración, las métricas y los registros disponibles. El historial
de CPU/memoria de las aplicaciones locales procede del servicio de métricas, no de
muestras inventadas al abrir el panel lateral. Las lecturas se actualizan con las
consultas periódicas; cambiar el ámbito limpia la selección anterior. La capacidad
desconocida del host no se muestra como un medidor. Los controles locales del ciclo
de vida siguen los permisos de Console; las aplicaciones remotas siguen
gestionándose a través de su pila propietaria.

### Contenedores {#containers}

`/containers` en el espacio de trabajo de Omnitron muestra el inventario de Docker
de este controlador, incluidos los contenedores del plano de control y los no
asignados. En un proyecto, **Todas las pilas** muestra los contenedores locales
que pertenecen a ese proyecto y enlaza a sus pilas remotas. Elegir una pila local
reduce la tabla a sus etiquetas de propiedad registradas. **Total local** cuenta
las filas de ese ámbito.

Al elegir una pila remota o de clúster se muestra infraestructura de solo lectura
agrupada por nodo, con las mismas observaciones que la página de detalle de la
pila. Cada fila disponible muestra el servicio y el contenedor, con sus puertos
informados, ciclo de vida, salud y configuración. Un nodo puede informar de un
inventario vacío. Un inventario no disponible muestra su cobertura y cualquier
motivo informado. Expande **Servicios configurados** para inspeccionar las
declaraciones cuyo estado en tiempo de ejecución aún no se ha observado.

El acceso directo carga las ubicaciones de pila que faltan a través del almacén de
proyectos compartido. Las ubicaciones desconocidas muestran un estado de carga;
las lecturas fallidas explican el fallo y ofrecen Reintentar. La página nunca
trata los metadatos de pila no disponibles como prueba de que no existan pilas
remotas. La barra de estado gestiona la actualización continua y los lectores
concurrentes comparten una sola solicitud.

El inventario muestra el estado observado, la imagen, la salud, los puertos
publicados y el ámbito. **Sin informar** no confirma la salud, y **No listo**
inspecciona la última sonda nativa del contenedor (`probeIssue`) con independencia
de la salud agregada de Docker. Abre **Comprobar espacio** para inspeccionar los
márgenes de volumen del host, los límites de escritura de MinIO (con protecciones
frente a instantáneas caducadas para que no se puedan reutilizar estimaciones
obsoletas) y las reservas de lotes de almacenamiento activas o en pausa.
Inspecciona los registros desde una fila. Iniciar, detener, eliminar y cargar
registros vinculan cada mutación al ID exacto de Docker del contenedor revisado
(`expectedContainerId`), muestran el progreso en el contenedor afectado, concilian
las respuestas sin confirmar entre actualizaciones e impiden acciones duplicadas
concurrentes para que una pulsación obsoleta no actúe sobre un contenedor recreado.
Tras una solicitud de ciclo de vida, Console actualiza el inventario observado
antes de habilitar otra acción. Un tiempo de espera agotado o una llamada RPC
desconectada significan que la confirmación no está disponible: es posible que la
operación ya se haya completado. Console muestra esa incertidumbre y nunca vuelve a
ejecutar la mutación automáticamente. Si la actualización también falla, la tabla
conserva el último inventario con un error de lectura aparte; inspecciona el estado
actual antes de reintentar. Otros fallos conservan el motivo informado. Las
acciones de ciclo de vida siguen respetando los roles y la propiedad. Un indicador
de **Solo lectura** explica las restricciones del clúster o de la plataforma;
enfócalo para inspeccionar el motivo.

### Despliegues {#deployments}

Abra **Despliegues** en el espacio de trabajo del sistema para ver las transferencias y los inicios registrados en todos los proyectos. Elija un proyecto o stack para acotar la tabla. Un stack registrado con un propietario conocido enlaza al stack de ese proyecto. Abra **Stacks** para inspeccionar su estado actual, **Lanzamientos** para elegir una compilación o **Auditoría** para consultar el historial completo de eventos.

La tabla predeterminada muestra el último inicio registrado por stack, incluidos su origen, actor y lanzamiento cuando constan en el registro. No demuestra qué se está ejecutando en este momento. La tabla separada de aplicaciones heredadas conserva registros más antiguos, cuyas etiquetas de versión solicitadas y estados de éxito no acreditaban el despliegue de un artefacto. Su antigua ruta de mutación está deshabilitada tanto en RPC como en la consola; utilice el flujo de trabajo de lanzamiento/stack para desplegar o volver a un lanzamiento anterior.

Las observaciones de transferencia siguen al proyecto y stack elegidos, incluidas las configuraciones importadas. Cada fila muestra el nodo, la aplicación, la última fase y el mensaje de diagnóstico. **Detalles de la transferencia** expone el ID de operación, la hora de observación y cualquier ID de lanzamiento. Una observación obsoleta o interrumpida indica que se desconoce si finalizó. Los controladores anteriores pueden devolver observaciones sin atribuir, que cuentan con una lista desplegable aparte. La página solicita únicamente las vistas permitidas para el usuario actual. La CLI expone las mismas observaciones mediante `omnitron stack progress`.

### Alertas {#alerts}

Abra **Alertas** en la navegación global para ver las alertas de todos los espacios de trabajo. Cuando la barra de estado muestre un recuento de alertas activadas, selecciónelo para ir directamente a **Alertas activas** en `/alerts#firing`. Esto también funciona desde un espacio de trabajo de proyecto. El enlace de la barra de estado requiere permiso para leer el resumen de alertas, las alertas activas y las reglas.

Las notificaciones de escritorio y sonoras utilizan el permiso de lectura de alertas activas. La primera lectura correcta registra lo que ya está activado. Las alertas posteriores con una gravedad igual o superior a la elegida en **Configuración** pueden notificarle desde cualquier página, incluida una pestaña en segundo plano. Revocar el acceso o cerrar sesión descarta las lecturas pendientes. Una sesión recién autorizada comienza con su propia lista de alertas activas.

La lista de alertas activas muestra hasta las 100 alertas activadas más recientes, con su gravedad, mensaje y hora de activación. Una alerta reconocida permanece en la lista hasta que se resuelve. Si las alertas desaparecen antes de abrir el enlace, la sección indica que no hay alertas activas. Reconocer una alerta y editar su regla requieren cada uno el permiso correspondiente; las actualizaciones y eliminaciones de reglas pasan un valor optimista `expectedRevision` para que las ediciones simultáneas fallen de forma limpia en lugar de sobrescribirse silenciosamente entre sí.

Un panel lateral unificado de **Notificaciones** (construido con `NotificationCenter` de Prism) combina las notificaciones de alertas y flujos en una única fuente y sincroniza los acuses de lectura privados por cuenta entre pestañas mediante `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` y el evento push `daemon.inbox_changed`. Los cuadros de diálogo de revisión utilizan `ReviewDialog` de Prism para que los encabezados y las acciones de confirmación permanezcan visibles al desplazarse por inventarios extensos.

### Pipelines {#pipelines}

Abra **Pipelines** para editar definiciones y **Ejecuciones** para inspeccionar los pasos de una ejecución registrada. El espacio de trabajo elegido filtra las definiciones por sus destinos actuales y las ejecuciones por los destinos guardados en el momento de la admisión; puede buscar ejecuciones directamente e inspeccionar el nombre original de automatización de cada ejecución junto con su ámbito de destino. Una definición con destinos en varios stacks aparece en cada espacio de trabajo coincidente. Un recibo heredado con únicamente un proyecto aparece bajo **Todos los stacks** para ese proyecto. Las lecturas fallidas en páginas posteriores conservan el valor actual de `page` en `AdminDataTable` para que **Página anterior** siga accesible. Desde una ejecución interrumpida, use **Inspeccionar recibos remotos** para comprobar el destino o **Continuar con los pasos restantes** para reanudar el trabajo revisado.

### Trazas {#traces}

`/traces` es el visor de trazas distribuidas con ámbito de sistema respaldado por `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` y `OmnitronTraces.getServiceMap`. Navegar desde el `traceId` de un registro de log abre y carga directamente las trazas coincidentes en una sola consulta conservando el contexto de navegación. La lista de trazas consulta `queryTraces` cada 15 segundos (se pausa mientras el diálogo de detalles de la traza está abierto y permite una actualización manual mediante el botón de la barra de herramientas o la tecla `R`).

Filtre la lista de trazas recientes (hasta 50 trazas coincidentes, paginadas a 10 filas por página mediante `AdminDataTable`) por **Servicio**, **Operación** y **Duración mínima (ms)**, o restablezca todos los filtros de una sola vez. Al elegir una fila de traza se abre un cuadro modal de **Detalles de la traza** que renderiza **`TraceTimeline`**, mostrando el servicio, la operación, la barra de línea de tiempo relativa, la duración y la etiqueta de estado `ok` / `error` de cada span. Encima de la lista, **Mapa de servicios** aparece contraído de forma predeterminada detrás de su control desplegable; al expandirlo, ejecuta su propia consulta periódica a `getServiceMap` cada 15 segundos y tabula los recuentos de llamadas de origen a destino, la latencia media y el porcentaje de errores (resaltado siempre que `row.errorRate > 0`).

### Nodos {#nodes}

`/nodes` — inventario de nodos de la flota. Por cada nodo:
- Estado, nombre de host y marca de tiempo de última actividad.
- Barra de disponibilidad (90 días de segmentos verdes, amarillos y rojos, respaldada por `getUptimeBar`).
- La hora de la última comprobación de salud registrada se actualiza junto con el estado del nodo, de forma independiente a la agregación histórica más lenta. Si la lectura del historial no está disponible, se conserva la última evidencia y se muestra una advertencia.
- Prueba de conectividad SSH.
- Acciones por nodo: drenar, eliminar y editar.
- Editar el host, el puerto SSH, el usuario o el método de autenticación de un nodo borra cualquier borrador de credenciales SSH introducido y bloquea **Guardar** hasta que se elija explícitamente una clave de la lista o una contraseña para el nuevo destino; las claves descubiertas nunca se eligen automáticamente. Renombrar un nodo conserva sus credenciales almacenadas. Reemplazar una clave cifrada requiere una nueva frase de contraseña o marcar explícitamente la opción para eliminar la frase de contraseña almacenada. Perder el acceso al descubrimiento de claves borra únicamente los campos de clave y frase de contraseña.
- **Diagnosticar** informa de la participación en el clúster, las aplicaciones de nodo en mal estado (haciendo caducar las comprobaciones de disponibilidad obsoletas en lugar de presentar resultados válidos antiguos como actuales) y las operaciones de destinatario anunciadas por ese backend; los filtros de nodos en mal estado conservan el foco mientras se investigan los diagnósticos acotados. La ausencia de evidencia de participación procedente de un demonio anterior se muestra como desconocida.

En **Nodos → Actualizaciones gestionadas de backend**, un administrador elige la compilación y el orden de los servidores. **Preparar desde el catálogo del controlador** distribuye un entorno de ejecución sellado coincidente a cada servidor. La preparación devuelve un enlace de inmediato y muestra el progreso de la calificación, un temporizador del tiempo transcurrido en tiempo real, etiquetas **Actual en la verificación previa** y `preflightSelectionRevision` bajo **Detalles del propietario y de reversión**. Revise el candidato, el propietario y el destino de reversión de cada servidor antes de elegir **Aplicar plan revisado**. Los parámetros de URL `?rollout=` repetidos o en blanco se rechazan con un restablecimiento de **Último despliegue progresivo**; una protección por pestaña mediante `sessionStorage` y estado en curso bloquea las pulsaciones duplicadas de planificación o aplicación durante la conciliación, descarta los recibos obsoletos o regresivos (`discardSuperseded`), ofrece los controles **Comprobar estado** y **Seguir solicitud**, y actualiza automáticamente la tabla de nodos una vez que un despliegue progresivo alcanza un estado terminal. Los observadores pueden volver a abrir el recibo para ver qué se completó y dónde se detuvo la ejecución. Consulte [traspaso de flota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) para obtener detalles sobre la preparación de artefactos, los comandos de la CLI y la recuperación.

### Copias de seguridad {#backups}

Abra **Infraestructura → Copias de seguridad** (`/backups`, ámbito de sistema) para inspeccionar la cobertura de las copias de seguridad, los registros de archivos y los recibos de operaciones sin ejecutar mutaciones. La página requiere al menos uno de `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` o `OmnitronBackups.listOperations`. Tanto **Copias de seguridad** (`/backups?tab=archives|operations`) como **Configuración** (`/settings?tab=sessions|security|notifications`) admiten URL `?tab=` marcables como favoritos, historial Atrás/Adelante del navegador y alternativas basadas en permisos; **Configuración** carga las sesiones activas bajo demanda. Cada pestaña se carga de forma independiente al abrirse con un botón manual **Actualizar** y oculta las filas anteriores si falla una lectura:

- **Cobertura** (`getBackupStatus`): advertencias de pausa de admisión u operaciones sin confirmar, programaciones configuradas (próxima ejecución, resultado de la última pasada, fallos y recuentos de omisiones y exclusiones), exclusiones programadas y cobertura por stack.
- **Archivos** (`listBackups`): tabla en la que se puede buscar por origen, base de datos, bucket o ID de archivo con fecha UTC y tamaño, indicando explícitamente los orígenes heredados no registrados y el ámbito del cuerpo del objeto.
- **Operaciones** (`listOperations`): recibos pendientes y revisados de copias de seguridad y restauraciones, incluidos los ID de operación y los estados `Reviewed · outcome still unknown`.

Los registros de archivos y los nombres de programación mostrados proceden del índice del controlador; no verifican la accesibilidad del destino ni demuestran la disponibilidad para la restauración. Use [`omnitron backup`](./cli.md#backups) para las mutaciones y la recuperación operativa.

### Proyectos {#projects}

`/projects` es el registro de proyectos con ámbito de sistema, actualizado cada 15 segundos mientras la pestaña está visible y reflejado en el conmutador de espacios de trabajo del encabezado. Busque proyectos registrados por nombre o ruta; cada tarjeta muestra el nombre para mostrar y el identificador de registro del proyecto, los recuentos de stacks activos frente al total de stacks registrados (separando los orígenes de configuración principales e importados), la ruta absoluta del directorio, los stacks habilitados y la antigüedad del registro; al elegir la tarjeta se abre el espacio de trabajo de ese proyecto. Las ediciones de registro protegen frente a revisiones obsoletas cuando los metadatos del proyecto cambian de forma concurrente.

Las acciones disponibles siguen los permisos de `OmnitronProject`:

- **Crear proyecto** (`reviewProjectCreation` y `createProject`) — genera la estructura inicial de un proyecto revisado.
- **Agregar proyecto existente** (`addProject`) — registra un directorio de repositorio existente que contiene una configuración de Omnitron (tras obtener una vista previa con `omnitron init --existing --check`).
- **Importar stacks** (`importConfiguration`) — adjunta configuraciones de stacks de subdirectorios al proyecto elegido.
- **Configuración del proyecto** (`updateProject`) — actualiza la ruta del repositorio registrada y enumera las configuraciones de stacks adjuntas.
- **Eliminar registro** (`removeProject`) — da de baja el registro del proyecto sin eliminar archivos ni recursos retenidos en disco, mostrando los motivos de bloqueo (incluido `runningStacks > 0`) cuando la eliminación está bloqueada.

### Sistema {#system}

Abre `/system` para inspeccionar el host que ejecuta un demonio. **Host** selecciona el demonio conectado o un nodo de malla registrado cuando tu rol permite lecturas remotas. El nodo seleccionado y la pestaña de detalles se incluyen en la URL. Cada lectura identifica el host emisor, la hora de recopilación y la duración. **En vivo** consulta cada cinco segundos mientras la pestaña está visible. Páusalo para comparar valores o usa **Actualizar instantánea del sistema** para obtener una sola observación.

En Omnitron 0.4.15, **Inspeccionar almacenamiento** abre las lecturas de hardware cuando el host seleccionado informa un fallo. En la pestaña **Almacenamiento**, el estado del hardware y la capacidad del sistema de archivos permanecen visibles de forma independiente. Puedes ver cuántos miembros del espejo están sincronizados incluso cuando un sistema de archivos tiene amplio espacio libre. Consulta [Diagnosticar un espejo degradado](diagnostics.md#host-storage-health).

El controlador solicita al nodo seleccionado su propia instantánea a través de la malla autenticada. Ambos extremos deben admitir esta lectura. Si un nodo más antiguo rechaza la credencial de la malla, la página indica el nodo y el permiso que se debe verificar. Un usuario con rol viewer puede seleccionar un nodo. La credencial del nodo solo puede responder por su propio host.

La carga de CPU, la memoria comprometida, el punto de montaje más lleno y el rendimiento de red comparten un resumen compacto. **Resumen** incluye el tiempo de actividad del host y del demonio, la memoria del proceso, la compilación reportada y la carga desplegable por núcleo. **Almacenamiento** enumera todos los puntos de montaje reportados ordenados por uso junto con sus bytes disponibles. **Red** enumera las interfaces externas reportadas con ambas familias de IP y la velocidad del enlace. En los pares actualizados, la tasa agrega las interfaces externas activas una vez que hay muestras disponibles. Los pares más antiguos reportan su alcance original de muestreo de red.

Una instantánea parcial indica cada recopilador ausente y su motivo. Un par no disponible conserva su propia última observación con una advertencia. Al cambiar de host se borra la lectura anterior. Una instantánea con más de 15 segundos de antigüedad se marca como obsoleta. Un reloj remoto adelantado más de 15 segundos se reporta por separado. La CLI y los agentes pueden obtener la misma instantánea con `omnitron --json system --node <id>`.

### Constructor de tableros {#dashboard-builder}

Abre `/dashboard-builder`, selecciona un tablero y luego elige **Editar diseño**. **Agregar panel** te permite elegir recuentos de aplicaciones y totales de recursos, historial retenido de CPU o memoria, fallos y reinicios, entorno de ejecución del controlador o alertas activas. Define el título, el ancho y el nombre exacto opcional de la aplicación. Un panel de aplicación sigue el proyecto y la pila seleccionados. Los paneles del controlador identifican su alcance de forma explícita.

Usa las opciones de un panel para editarlo, moverlo a una posición anterior o posterior (incluidos movimientos directos con teclado y protección contra conflictos frente a ediciones concurrentes del diseño) o eliminarlo. Estas acciones funcionan desde el teclado. Las tarjetas se reorganizan en una sola columna en pantallas estrechas. La acción **Datos** de un gráfico abre las observaciones exactas en las que se basa. Los gráficos históricos usan muestras retenidas con sus marcas de tiempo originales. Las muestras ausentes dejan huecos. Una fuente no disponible o un permiso faltante se muestra en el panel afectado. Una solicitud de alertas fallida no puede convertirse en un recuento de cero.

Con **En vivo** en pausa, al seleccionar otra fuente de datos o ventana histórica se realiza una sola lectura. **Actualizar** solicita otra observación.

**Opciones del tablero → Configuración** cambia el nombre, el intervalo de actualización y la ventana histórica. **Nuevo tablero** inicia un tablero vacío. **Duplicar** crea un diseño independiente. **Exportar diseño** e **Importar diseño** transfieren JSON versionado entre navegadores. Las importaciones validan el diseño y crean un tablero independiente. Las ediciones del diseño se guardan en este navegador. Si el almacenamiento rechaza una escritura, exporta el diseño de la sesión antes de cerrar. El documento contiene definiciones de paneles y filtros. Las mediciones y los permisos provienen de la Console receptora.

### Configuración {#settings}

`/settings` usa cuatro pestañas de Prism para la cuenta con sesión iniciada y las preferencias de alerta locales del navegador:

- **General** — muestra el perfil de la cuenta actual (nombre de usuario, nombre para mostrar, rol, ID de usuario) junto con la tarjeta **Entorno de ejecución del backend** (`BackendRuntimeCard`).
- **Seguridad** — cambio de contraseña de autoservicio validado en el cliente con `consolePasswordError` antes de llamar a `OmnitronAuth.changePassword`.
- **Sesiones** — enumera las sesiones activas obtenidas de `OmnitronAuth.getActiveSessions`, marca la sesión `current`, revoca sesiones individuales que no son la actual mediante `OmnitronAuth.signOut` y ofrece **Revocar todas las demás** cuando hay más de una sesión adicional activa.
- **Notificaciones** — interruptores locales del navegador (`localStorage`) para notificaciones de escritorio (solicita el permiso `Notification` del navegador al activarse), alertas sonoras y el umbral mínimo de gravedad (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

La selección del tema (**Claro**, **Oscuro**, **Usar tema del sistema**) se encuentra en el menú **Cuenta** del encabezado en lugar de en una pestaña separada de Configuración.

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

El token de acceso se guarda en `sessionStorage` bajo la clave `omnitron_token` (mediante `SessionTokenStorage` de Prism). El cierre de sesión lo borra y llama a `OmnitronAuth.signOut({ sessionId })`. Los métodos `signIn`, `validateToken`, `validateSession`, `refreshSession` y `signOut` declaran acceso de transporte anónimo. Los ID de sesión siguen siendo credenciales portadoras; el cierre de sesión autenticado además verifica la propiedad.

## RBAC en la interfaz {#rbac-in-the-ui}

La aplicación web utiliza los tres roles humanos del demonio (`viewer`, `operator`, `admin`) a través de `OmnitronAccess.describe()`. La respuesta se construye a partir de los decoradores RPC activos y las reglas de autorización. No existe ninguna matriz de roles mantenida de forma independiente en el navegador.

| Superficie | Comportamiento |
| --- | --- |
| Navegación y páginas protegidas | Se muestran solo cuando se concede el método de lectura subyacente (`/audit` requiere tanto `OmnitronAudit.available` como `OmnitronAudit.list`; `/pipelines` del proyecto requiere `OmnitronPipelines.listWorkspace`; `/backups` requiere cualquier permiso de lectura de `OmnitronBackups`) |
| Controles y cuadros de diálogo de mutación | Se ocultan cuando falta la capacidad RPC correspondiente |
| Acceso | Muestra los permisos de método de la cuenta actual; los controles de cuentas de administrador requieren sus propios permisos |
| Espacio de trabajo SSH | Solo para administradores, con verificaciones en vivo de sesión y propiedad en cada operación |
| Configuración | Preferencias de la cuenta/sesión actual y cambios de contraseña |

`useAccess()` y `Can` consumen capacidades tipadas `service.method`; `AccessBoundary` utiliza la entrada de autenticación solo de guarda de Prism. Una verificación faltante o fallida no concede nada. El demonio aplica las reglas de forma independiente en cada solicitud. Consulta [Acceso a la Console](./access.md) para ver los límites y puntos de extensión.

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

Los canales se validan contra `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, etc.; los nombres desconocidos devuelven `400 Bad Request`), y `unsubscribe()` no recibe argumentos porque libera la suscripción del par que realiza la llamada. La Console utiliza dos transportes para una misma API de Netron. Las llamadas tipadas como `OmnitronLogs.queryLogs` y `OmnitronNodes.getKernelRollout` usan el transporte HTTP bajo `/netron/` (distinguiendo las caídas ambiguas de transporte de los fallos confirmados mediante `isLostRpcAcknowledgement` de `@omnitron-dev/omnitron/dto/services`). Los eventos push utilizan el transporte WebSocket en `/ws`. El navegador autentica su par de Netron y se suscribe mediante `OmnitronEvents`.

La aplicación web se suscribe mediante un único `DaemonWsClient` (`src/netron/ws-client.ts`) que alimenta el almacén compartido en tiempo real. La barra de estado mantiene una suscripción en toda la Console autenticada, incluido el ingreso directo a Acceso, Archivos o Terminal. Las suscripciones de página comparten la misma conexión; salir de una página no desconecta la barra de estado.

**En vivo** significa que tanto la autenticación como la suscripción a eventos se completaron correctamente. **Sondeo** significa que los eventos push no están disponibles y las actualizaciones se obtienen mediante sondeo acotado. Al liberar el último consumidor se restablece inmediatamente el estado de la conexión; una página conectada previamente no puede dejar un indicador En vivo obsoleto. El cierre de sesión y las sesiones revocadas cierran sus suscripciones. Estas reglas se aplican a todos los roles autorizados.

## Modos de compilación / ejecución {#build--run-modes}

### Modo de desarrollo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

El cliente RPC utiliza una `baseUrl` relativa, por lo que el servidor de desarrollo de Vite redirige las solicitudes al demonio (consulta `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP del demonio) y `/ws` → el transporte WebSocket de Netron del demonio en `:9802`. El demonio ya debe estar en ejecución (`omnitron up`).

El servidor de desarrollo se sitúa deliberadamente en `9810`, fuera del rango `9800`–`9803`. Antes solicitaba `9802` —el puerto WebSocket del demonio—, por lo que no podía iniciarse mientras el demonio con el que debe comunicarse estaba en ejecución, y su propio proxy `/ws` apuntaba hacia sí mismo. Inicia sesión con la misma cuenta que usas en la compilación de producción: la migración `001_initial_schema` siembra un único usuario `admin` con contraseña `admin` al iniciar el demonio por primera vez, y la contraseña debe cambiarse desde Configuración → Seguridad antes de exponerlo externamente. El inicio de la Console recurre a loopback mientras esta credencial inicial siga en uso. Un maestro rechaza el registro público TCP/HTTP/WebSocket hasta que la comprobación de credenciales confirme que la credencial inicial ya no se acepta; si la comprobación no está disponible, también rechaza la publicación.

### Compilación de producción {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

El paquete compilado se genera en `webapp/dist/`. El demonio **no** lo sirve directamente: `omnitron webapp start` inicia un contenedor `omnitron-nginx` que monta `dist/`, lo sirve en `:9800` y actúa como proxy inverso de `/netron/*` hacia el receptor HTTP del demonio (`:9801`) y de `/ws` hacia su transporte WebSocket (`:9802`).

Un contenedor nginx en ejecución puede leer este directorio directamente. Para validar mientras la Console atiende tráfico, usa la [compilación aislada](#publishing-console-updates) desde la raíz del repositorio Omni. El directorio de salida debe ser nuevo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Activa el backend y el frontend juntos cuando un cambio agregue servicios RPC. `OmnitronAccess` y `OmnitronTerminal` se registran durante el inicio del maestro; copiar los recursos del navegador no puede activarlos. Planifica el reinicio del demonio en torno a las cargas de trabajo supervisadas, verifica los nuevos servicios mediante la CLI y luego cambia los recursos servidos. Conserva el frontend anterior disponible para revertir cambios.

Antes del reinicio, registra el estado de cada aplicación y de sus procesos secundarios, no solo el recuento total en línea. Comprueba que los ejecutables nativos sigan existiendo, que el grafo de dependencias instalado resuelva la instancia prevista de Titan y que pasen las comprobaciones inmutables del entorno de ejecución. Los procesos de larga duración pueden seguir saludables después de que sus dependencias en disco se hayan vuelto incompatibles con un inicio nuevo.

Conserva el backend anterior, el frontend, la configuración, una instantánea consistente de la base de datos, los archivos de bloqueo y los artefactos de dependencias reales. Una revisión del código fuente o un manifiesto de hashes por sí solos no pueden reconstruir un entorno de ejecución vinculado al desarrollo que no haya sido archivado. No reemplaces el hash de integridad antiguo de un experimento para admitir nuevas dependencias; registra una continuación distinta y conserva sus resultados anteriores.

Después de la activación, verifica los permisos efectivos con `omnitron access show`, compara cada proceso que estaba en ejecución previamente con la línea base y comprueba la salud de la aplicación además del estado del proceso. Prueba las vistas de admin, operator y viewer, la revocación de sesiones y una conexión SSH verificada de forma independiente. Verifica que los cambios de confianza y los eventos del ciclo de vida de la terminal aparezcan en Auditoría. Elimina las cuentas de prueba temporales y cierra las shells de prueba después de la verificación.

### Abrir la aplicación web {#open-the-webapp}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia el contenedor `omnitron-nginx` que sirve archivos estáticos y la puerta de enlace (`-f`/`--force` lo vuelve a crear) |
| `omnitron webapp stop` | Detiene y elimina el contenedor nginx |
| `omnitron webapp status` | Informa si el contenedor de la consola está en ejecución / saludable |
| `omnitron webapp open` | Abre la aplicación web en ejecución en el navegador del sistema (la inicia primero si está detenida) |

Todos los comandos del ciclo de vida de la Console admiten `--json` con un único resultado estructurado y sin texto de progreso. Un fallo posterior tras un inicio exitoso se informa como `outcome: "applied"`, en lugar de dar a entender que la Console se detuvo nuevamente. Usa `omnitron --json webapp status` para inspeccionar el estado observado del contenedor; consulta [Salida de la CLI y resultados del ciclo de vida](./cli.md#webapp-console-ui).

## Cambio de proyecto {#project-switcher}

El encabezado muestra el espacio de trabajo indicado por la URL actual. Utilice el menú de espacio de trabajo para volver a visitar un proyecto. Al abrir un enlace hacia otro proyecto, irá al propietario del recurso, incluso en una nueva pestaña. El botón Atrás del navegador vuelve a la dirección anterior y a su filtro de stack.

## Datos vacíos y no disponibles {#empty--error-states}

Un inventario completado sin elementos muestra un estado vacío. Un fallo en la
lectura inicial muestra el error y una acción para reintentar. Cuando una
actualización falla tras un éxito previo, las páginas que conservan la última
observación la etiquetan como obsoleta. La denegación de acceso borra las lecturas
protegidas en la vista afectada. Una respuesta tardía de la vista anterior no
puede volver a poblarla. Compruebe el espacio de trabajo actual y el permiso
antes de reintentar.

## Características de rendimiento {#performance-characteristics}

- **División de código** — cada página se carga de forma diferida con `React.lazy`.
- **HMR** — Vite + SWC; instantáneo en desarrollo.
- **Sondeo + push** — las páginas sondean al daemon en un intervalo y
  el almacén en tiempo real compartido de `zustand` aplica los eventos enviados;
  no hay capa de caché de TanStack/React Query. `usePolledResource` y
  `usePollingEffect` vinculan el sondeo en `useLayoutEffect` (actualizando las
  referencias de callbacks solo después de los renderizados confirmados) para que
  `<Suspense>` de React desconecte los temporizadores y pause las lecturas en
  segundo plano mientras una vista está suspendida u oculta, y los lectores de
  inventario montados sigan disponibles durante los sondeos en la fase de layout.
- **WebSocket** para suscriptores de `OmnitronEvents` — un
  socket `DaemonWsClient` por pestaña.

## Agregar una nueva página {#adding-a-new-page}

1. Coloque la página en `src/pages/` y registre su ruta diferida en `src/routes/index.tsx`.
2. Declare el ámbito de sistema o de proyecto de la página, los permisos RPC requeridos y la compatibilidad con filtros de stack en `src/routes/navigation.tsx`. La barra lateral, la paleta de comandos y el guardia de rutas leen la misma definición. Utilice el generador compartido de URL de espacio de trabajo para los enlaces a recursos.
3. Lea mediante el servicio tipado de Netron en `src/netron/client.ts`. Reutilice el inventario compartido para datos del proyecto y `usePolledResource` para lecturas que se actualizan de forma independiente.
4. Pruebe el acceso directo, los cambios de espacio de trabajo y el rol con menos privilegios que pueda usar la página.

## Antipatrones {#anti-patterns}

- **Almacenar secretos en `localStorage`.** Use únicamente el token de
  autenticación; para secretos reales, el lugar adecuado es
  `OmnitronSecrets` del daemon.
- **Sondear en lugar de suscribirse.** Cuando `OmnitronEvents`
  ya emite el cambio, úselo — ahorra al daemon muchos viajes de ida y
  vuelta RPC.
- **Omitir `AuthGuard`.** Toda ruta protegida debe estar
  dentro del envoltorio `<AuthGuard>`; las comprobaciones de autenticación
  ad hoc en cada página terminan divergiendo.
- **Llamar al daemon directamente con `fetch`.** Utilice los proxies
  de servicio tipados de `src/netron/client.ts` — transportan el token
  portador y ofrecen tipos de extremo a extremo desde los DTO del daemon.

## Administración de SSH y roles {#ssh-and-role-administration}

[Espacio de trabajo SSH](./terminal.md) ofrece pestañas de terminal independientes, vista dividida, búsqueda, revisión de pegado y un ciclo de vida compartido entre CLI y backend mediante Xec. Se carga de forma diferida y permanece montado durante la navegación tras el primer uso.

[Acceso](./access.md) muestra la política del daemon en ejecución a todos los roles humanos. Los administradores pueden crear cuentas, cambiar roles y revocar sesiones. Los cambios de cuenta y sus filas de auditoría se confirman conjuntamente; las consultas al directorio de cuentas nunca devuelven hashes de contraseña ni secretos de segundo factor.

## Navegación compacta y desplazamiento {#compact-navigation-and-scrolling}

Las páginas de Console usan una única ruta de navegación (breadcrumbs) para indicar la ubicación y navegar. Un encabezado de nivel uno oculto y el título de la pestaña del navegador conservan el nombre de la página para accesibilidad. Los elementos superiores de la ruta usan enrutamiento en el lado del cliente, por lo que navegar entre secciones preserva los espacios de trabajo montados y sus sesiones SSH. Las acciones de la página permanecen junto a la ruta; los encabezados de contenido siguen identificando tarjetas y subsecciones.

El elemento activo de la barra lateral identifica la sección propietaria del recurso abierto. Los elementos superiores de la ruta enlazan a inventarios que el operador puede leer. El botón Atrás del navegador restaura la página de origen con su espacio de trabajo y filtro originales.

La estructura principal de la aplicación ocupa todo el viewport disponible. Su encabezado, navegación y barra de estado permanecen dentro de la ventana, mientras que las páginas normales se desplazan en la región principal. Los paneles SSH y el lienzo de topología gestionan su propio desplazamiento interno. La barra de estado oculta progresivamente los detalles secundarios en pantallas estrechas mientras conserva el estado de la conexión y de la aplicación. Los tokens del tema de Prism proporcionan los colores de fondo, texto, cursor y selección de la terminal.


### Retroalimentación para operaciones {#feedback-for-operations}

El trabajo iniciado por el usuario responde de inmediato en su punto de acción. El
componente compartido `OperationStatus` de Console muestra el nombre de la operación,
el contexto relevante y el tiempo de espera transcurrido; los botones de carga de
MUI evitan envíos repetidos. Tras diez segundos, el estado indica explícitamente que
sigue esperando confirmación. Son indicadores de espera, no estimaciones de progreso.
Los lectores de pantalla reciben el estado de la operación sin una actualización
hablada cada segundo; se respetan las preferencias de movimiento reducido.

La conexión y el cierre SSH, la apertura y el guardado de archivos, los controles
de transferencia, los cambios de cuenta y de rol, las importaciones de stacks, las
lecturas/planes/cambios de topología, el guardado de definiciones de automatización,
la limpieza de versiones y la actualización manual de nodos utilizan esta
retroalimentación. Los errores permanecen en el diálogo o espacio de trabajo donde
se solicitó la operación. Las mutaciones no se reintentan automáticamente. Un tiempo
de espera agotado en la solicitud no debe describirse como prueba de que la operación
remota falló o fue cancelada.

Durante una actualización en segundo plano, la vista autorizada actual puede
conservar la última lectura exitosa. Una actualización explícita muestra su propio
estado de espera. Las transferencias conservan el progreso de bytes/archivos del
daemon; una carga que espera publicación no implica finalización simplemente porque
se hayan transmitido todos los bytes.

El contrato de diseño para cada nueva acción es el mismo: confirmación inmediata,
un estado de espera veraz, un resultado confirmado o un fallo procesable, y detalles
bajo demanda. Conserve la retroalimentación principal junto al control que la inicia;
evite banners y diálogos duplicados. Un estado de finalización desconocido es un
estado distinto, nunca un éxito ni un porcentaje inventado. El foco del teclado y
los anuncios de estado accesibles forman parte de la acción, no son un modo de
interacción adicional.

La CLI y los agentes deben recibir las mismas categorías de resultado e ID de
diagnóstico que Console. En HTTP RPC, los errores numéricos estables distinguen el
acceso denegado (403), la identidad perdida (401), los conflictos (409) y la
autoridad no disponible (503). Ni un spinner ni una cadena de error en inglés
constituyen un contrato de automatización.

### Lectura de un evento de registro expandido {#reading-an-expanded-log-event}

Un evento expandido continúa la fila seleccionada sobre una sola superficie, con un
acento estrecho según el nivel y contexto alineado separado por divisores finos. Los
mensajes multilínea conservan los saltos de línea y los tokens largos se ajustan
dentro del viewport. En ventanas estrechas, el mensaje pasa debajo de la hora, la
aplicación y el nivel, y los campos de metadatos se apilan.

**Enter** o **Espacio** en la fila la expande. **Escape** contrae el evento y
devuelve el foco al control de expansión. Los campos de la aplicación, las horas del
evento y de captura, el flujo de origen, la traza y las etiquetas siguen siendo
legibles sin abrir una tarjeta JSON. **Evento sin procesar** expone el registro
original completo, incluida la secuencia de captura y los metadatos de recepción.
**Copiar JSON** copia ese registro e informa de un fallo del portapapeles con un
texto seleccionable como alternativa.

### Tablas, filtros y superposiciones {#tables-filters-and-overlays}

Los componentes compartidos `Table` y `AdminDataTable` de Prism contienen el
desplazamiento horizontal dentro de `TableViewport`. Enfoque una región de tabla con
nombre para desplazarse con el teclado; las filas con `onRowClick` también aceptan
Enter y Espacio sin interceptar enlaces ni botones anidados. La paginación queda
fuera de las filas desplazables y se reorganiza cuando su contenedor es estrecho.
`maxHeight` limita las filas, no la paginación. Console asigna a las tablas
operativas anchas un ancho mínimo legible en lugar de comprimir sus columnas dentro
de la ventana.

La auditoría es un historial solo para administradores de las acciones del plano de
control en todos los proyectos; el control de selección de espacio de trabajo no la
restringe. Los filtros de recurso, acción y actor son explícitos. Cada fila muestra
una marca de tiempo compacta, la acción, el resultado y el actor. Despliéguela
pulsándola, o con Enter o Espacio, para leer la hora exacta, el recurso, el origen y
los detalles estructurados mediante el mismo renderizador de campos que los registros
de aplicación. Escape contrae los detalles. Los identificadores largos se ajustan
dentro de la fila.

Las insignias de actor conservan la distinción entre **Cliente local**
(`omnitron-local`, CLI o MCP admitidos mediante el socket Unix privado), **Sistema**
(la propia acción del daemon), **Servicio** (otra entidad principal del plano de
control) y **Usuario** (una cuenta de Console). La identidad almacenada completa
sigue estando disponible en los detalles; una insignia no inventa un nombre de
usuario ni combina entidades principales distintas.

**Cargar anteriores** congela la página visible y sigue el ID del último registro.
El servidor ordena los empates de marca de tiempo por ID y compara las marcas de
tiempo dentro de PostgreSQL, de modo que la menor precisión de tiempo de JavaScript
no puede omitir registros. **Reanudar** o **Actualizar** regresa a la página más
reciente. Un cursor eliminado requiere actualizar; un historial no disponible no se
representa como un rastro vacío y en buen estado. Los detalles estructurados están
acotados y las credenciales se ocultan tanto al escribir como al leer, incluidos los
arrays anidados de registros anteriores. Los marcadores de posición históricos
`[object]` no pueden recuperar información que nunca se almacenó.

Acceso utiliza un menú compacto de acciones de cuenta, una referencia de roles
contraíble y una búsqueda de permisos que se puede limpiar con un estado explícito
de ausencia de coincidencias. Los permisos siguen procediendo del daemon; la
reorganización visual no cambia la política.

Los formularios y menús heredan las personalizaciones de MUI de Prism. Los diálogos
llenan los viewports pequeños usando `100dvh`; su contenido se desplaza mientras los
botones de acción siguen accesibles. Las etiquetas largas de menú se ajustan en
varias líneas, los pares de formularios se apilan en ventanas pequeñas y las acciones
secundarias de cuenta devuelven el foco del teclado a su disparador al cerrarse.
Abra un diálogo de confirmación para revisar una operación; el mero hecho de abrir un
menú o formulario no la ejecuta.

La selección de espacio de trabajo emplea el mismo menú MUI y el mismo espaciado de
Prism que las acciones de fila, los controles Select y los menús contextuales. Los
grupos de menú tienen espaciado simétrico alrededor de los divisores y el menú se
desplaza dentro del viewport como una sola región de teclado. Las teclas de flecha
desplazan el foco entre elementos; Inicio/Fin llegan a sus extremos. **Agregar proyecto**
abre el formulario de registro existente y solo se ofrece con
`OmnitronProject.addProject`; abrir el formulario no registra nada.

Ejecute todas las pruebas de Console con `pnpm --dir apps/omnitron/webapp test`. Este
comando incluye tanto las pruebas de `test/webapp` como las ubicadas junto al código
en `webapp/src` con los mismos alias que la suite del paquete, incluidos los puntos
reales de conexión de los nodos de topología.

Console pasa el `omnitronTheme` compartido de Prism a `PrismProvider`. El tema
proporciona las superficies claras y oscuras, la geometría de los componentes y los
estados de interacción.

## Espacio de trabajo de automatización {#automation-workspace}

Los administradores usan **Pipelines** para editar dependencias de tareas, seleccionar destinos de ejecución y revisar una definición exacta antes de iniciar una ejecución. Abra una ejecución registrada para inspeccionar sus pasos y salida. [Ejecución y recuperación de pipelines](./automation.md)

**Flows** conecta orígenes, decisiones y salidas. Un administrador puede probar un evento de ejemplo e inspeccionar el efecto propuesto antes de activar el grafo en el espacio de trabajo seleccionado. [Crear un flujo de eventos](./flows.md)

**Agent Studio** conecta a un operador con un equipo mediante conectores de suscripción locales. En el espacio de trabajo de sistema, una entrevista puede recomendar una plantilla inicial de proyecto. En un espacio de trabajo de proyecto, la conversación pertenece a ese proyecto y puede limitarse a un solo stack. Los borradores, los archivos adjuntos y los envíos pendientes permanecen aislados en su conversación original, y los ID de destino de consulta duplicados se rechazan. El operador revisa la propuesta. La creación de archivos y el despliegue utilizan los permisos y el proceso de revisión de sus respectivos servicios. [Probar Agent Studio](./studio.md#try-agent-studio)

## Configuración de observación {#watch-configuration}

Al reactivar la observación, se utiliza la última configuración de arranque o recarga aceptada por el daemon, incluida una configuración seleccionada de un proyecto registrado. No vuelve a descubrir una configuración no relacionada desde el directorio de trabajo de quien realiza la llamada. Los observadores de compilación de las aplicaciones registradas aparecen en el mismo estado de observación que los observadores de archivos clásicos.

Las lecturas de definiciones, las compilaciones iniciales y las recompilaciones por observación resuelven las etiquetas de origen y los diagnósticos del compilador en relación con la entrada de origen. No dependen del directorio de trabajo del proceso controlador. El código fuente de los paquetes del espacio de trabajo se compila bajo la misma política de resolución; los paquetes instalados conservan su identidad de dependencia en tiempo de ejecución.


## Espacio de trabajo de archivos {#file-workspace}

[Archivos](./files.md) ofrece dos ubicaciones de nodo independientes con pestañas, edición de texto con verificación de versión y copias duraderas entre nodos. Las pestañas y las vistas de tabla de Prism comparten el contenedor principal de Console; CodeMirror se carga únicamente al abrir un documento. Las ventanas estrechas conservan ambos paneles detrás de un conmutador A/B. La exportación predeterminada es `/`, limitada por la autorización de administrador y la cuenta del sistema operativo del daemon; la configuración del nodo puede restringir las raíces, ponerlas en modo de solo lectura o deshabilitar el acceso. Al seleccionar un directorio se muestran los modos explícitos de archivo comprimido y de empaquetado y restauración, con formatos comprobados en los nodos elegidos. El progreso de transferencia distingue entre instantáneas, codificación, bytes de red, restauración y publicación incompleta; los fallos de limpieza conservan una acción dedicada de reintento.


## Contratos de API compartidos {#shared-api-contracts}

Console y la CLI comparten los contratos de transmisión exportados por `@omnitron-dev/omnitron/dto/services`. La cobertura de copias de seguridad, las consultas de auditoría, el estado de salud de los nodos, el progreso de despliegue gradual y el progreso de compilación de versiones se declaran en la capa DTO común; las implementaciones del daemon consumen las mismas definiciones. Las exportaciones de tipos de servicio existentes siguen disponibles por compatibilidad. La verificación de tipos de Console no carga implementaciones del daemon, de la base de datos ni de los servicios, y una prueba de regresión del grafo del compilador aplica ese límite.

## Publicación de actualizaciones de Console {#publishing-console-updates}

Desde una copia del código fuente, `pnpm --filter @omnitron/console build` realiza la verificación de tipos y compila en un directorio temporal antes de publicar. `omnitron webapp build` utiliza la misma ruta. Nunca permite que Vite vacíe el directorio que nginx está sirviendo.

Los recursos con hash se incorporan antes de reemplazar el nuevo HTML de forma atómica, mientras el directorio montado permanece en su lugar. Las URL existentes no pueden cambiar sus bytes. El publicador conserva al menos tres generaciones y un periodo de gracia de siete días; la limpieza solo elimina los archivos registrados en su registro de publicación cuyos bytes no hayan cambiado. Nunca depura archivos ajenos. El registro y un bloqueo exclusivo de escritura se encuentran junto a `dist`, fuera de la raíz web. Un publicador interrumpido deja un bloqueo con su PID para su inspección; verifique que el proceso se haya detenido antes de eliminarlo.

El congelador del entorno de ejecución rechaza un paquete que contenga un directorio `webapp` sin `webapp/dist/index.html`. Incluya la compilación previa completa de Console antes de congelar; un paquete deliberadamente sin interfaz gráfica omite `webapp` por completo. Nunca modifique un entorno de ejecución sellado para añadir recursos faltantes: prepare un artefacto completo, verifíquelo, luego actívelo mediante el flujo de trabajo de [traspaso de backend](./backend-handoff.md) y concilie el contenedor de Console con `omnitron webapp start`.

Solo se almacenan en caché las respuestas exitosas de recursos: las URL con hash de contenido son inmutables; los recursos sin hash requieren revalidación después de una hora. Las respuestas con error, incluidos los fragmentos faltantes (404), utilizan `Cache-Control: no-store`. Esto evita que un archivo faltante temporalmente mantenga a un navegador en una ruta fallida tras la recuperación. Los navegadores que hayan almacenado en caché esos fallos de versiones anteriores pueden requerir una recarga forzada.

Una pestaña abierta conserva la compilación que cargó. Console compara su identificador de compilación con la versión en `/console-version.json` mediante el [monitor de actualizaciones de Prism](../frontend/prism/components.md#update-notices). Dos avisos ofrecen **Recargar** por motivos distintos.

- **Actualización de Console disponible.** El servidor informó un identificador de compilación diferente.
- **No se pudo cargar esta página.** Un recurso no se pudo cargar. Compruebe la conexión antes de asumir que hay una nueva compilación disponible.

Una ruta fallida mantiene montados los editores y terminales abiertos. Guarde su borrador y revise cualquier operación pendiente antes de elegir **Recargar**. La protección contra cambios sin guardar del editor de archivos también se aplica a una recarga explícita. Console no actualiza la página ni repite comandos automáticamente.

Desde la raíz del código fuente de Omni, utilice `pnpm exec xec build-console --out-dir` con un destino nuevo para comprobar, empaquetar y estampar una versión candidata. Para publicar desde una copia revisada, ejecute el siguiente comando. Compila de nuevo y actualiza `webapp/dist` en esa copia.

```bash
pnpm exec xec build-console
```

Conserve la copia revisada anterior, el bloqueo y los recursos para recuperación. Una actualización exclusiva de Console no reinicia el daemon, las aplicaciones ni los trabajadores de experimentos. La actualización del código de backend sigue siendo una [operación de mantenimiento del daemon](./daemon.md#updating-a-source-runtime) independiente.

Console configura el motor de gráficos que utiliza Prism con los renderizadores de líneas/áreas y barras, leyendas, interacción por teclado, barra de herramientas, exportaciones y anotaciones. Otros consumidores de Prism conservan su motor predeterminado. Añada las importaciones adicionales de gráficos en `src/charts.ts` de Console al introducir otro tipo de gráfico. Los fragmentos de MUI/Emotion conservan el orden de inicialización del código fuente; pruebe la aplicación compilada en un navegador tras cambiar las reglas de fragmentación, no solo comprobando un código de salida exitoso del empaquetador.

La suite de regresión del publicador incluye el reemplazo de HTML interrumpido, los recursos de pestañas abiertas existentes, los conflictos de URL inmutables y la retención acotada. Ejecútela con `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica en el diagnóstico de nodos {#historical-coverage-in-node-diagnostics}

La lectura de replicación separa una cola actual en buen estado de la cobertura previa a la existencia de recibos duraderos. Expanda **Historial antes de los recibos · cobertura y brechas** para ver cada rango de origen auditado, las filas comprobadas/esperadas, los registros existentes y restaurados, la hora de verificación, la precisión conservada y el historial anterior no disponible. Esto utiliza la misma evidencia que `omnitron node check`; consulte el [procedimiento de recuperación](./cluster.md#history-before-delivery-receipts).

Cuando una recuperación revisada cierra una brecha conocida, la sección desplegable muestra su explicación, la hora de verificación y una fuente de prueba independiente. La auditoría original sigue disponible; ninguna advertencia sin resolver se borra mediante una lectura exitosa de la cola actual.


### Seguimiento de registros en vivo e historial completo {#live-log-tail-and-complete-history}

La tarjeta de aplicación inicia con hasta 200 entradas de registro. Con un cursor, el seguimiento en vivo consulta cada dos segundos con una ventana acotada de hasta 50 eventos coincidentes por consulta y conserva hasta 2000 filas en el navegador. Una ventana llena se marca explícitamente: una ráfaga puede superar lo que muestra el seguimiento. Utilice un intervalo de tiempo histórico y paginación para consultar el registro completo conservado en la base de datos, incluidos los eventos que llegan tarde con marcas de tiempo de origen anteriores. Los indicadores de captura/diario y de confirmación de base de datos describen el almacenamiento duradero independientemente de esta visualización acotada. Un indicador de ingestión en buen estado no implica que todas las filas almacenadas estén actualmente en pantalla.


### Versiones y despliegues actuales {#releases-and-current-deployments}

La vista **Estado de despliegue** en Versiones y en los detalles de pila combina el inventario de proyectos existente con el historial de despliegues. Muestra el recuento real de aplicaciones en ejecución/configuradas de cada pila y la accesibilidad de los nodos. El último despliegue registrado tiene fecha y enlace independientes. El recuento de artefactos almacenados del controlador utiliza el filtro de proyecto seleccionado. Compilar un artefacto no inicia una pila. Los administradores pueden abrir **Versiones → Depurar** para previsualizar una depuración con alcance de proyecto o de todo el sistema (protegiendo las selecciones de pila activas) y confirmar la eliminación con el resumen SHA-256 revisado `review` de la vista previa.

**Historial: test** es una etiqueta histórica neutra. **Git: sin rama remota** describe una observación del control de código fuente en tiempo de compilación, no un despliegue local. Los procesos que no atestiguan su versión actual muestran **Versión actual no reportada**. Las lecturas fallidas y los nodos inaccesibles permanecen con estado desconocido. Las actualizaciones de inventario reutilizan el almacén compartido del espacio de trabajo; cambiar de proyecto descarta las respuestas tardías del espacio de trabajo anterior.

Los recibos de inicio verificados aparecen separados del historial de despliegues, con cobertura por nodo y motivos concretos ante evidencia faltante o contradictoria. **Inspeccionar archivos instalados** inicia una comparación explícita de solo lectura con los archivos comprimidos conservados. La acción muestra el progreso y mantiene su resultado con marca de tiempo separado de la identidad de inicio: los archivos instalados modificados, las versiones base ambiguas y los backends de nodo no compatibles no se convierten en una versión en ejecución verificada. Los puntos de entrada coincidentes se etiquetan como comprobaciones parciales, no como integridad completa de la instalación.

`omnitron release status <project>` utiliza el mismo modelo de lectura; añada `--inspect-installed` para la misma comparación en disco bajo demanda. Consulte [Versiones y verificación](./releases.md#understand-what-is-built-and-what-is-running) para conocer los límites de evidencia, el formato JSON y los códigos de salida.

## Véase también {#see-also}

- [CLI](./cli.md) — la misma superficie de operación desde la terminal
- [Referencia de servicios](./services-reference.md) — cada RPC que consume la aplicación web
- [Arquitectura](./architecture.md) — dónde se ubica la aplicación web
- [Prism](../frontend/prism/index.md) — proporciona el cliente RPC `@omnitron-dev/prism/netron` que utiliza la aplicación web, además de determinados componentes de interfaz de usuario (la mayor parte de la interfaz es MUI)
- [netron-browser](../frontend/netron/browser.md) — el transporte RPC subyacente del navegador sobre el que se construye el cliente netron de Prism
