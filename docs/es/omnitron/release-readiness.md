---
id: "es/omnitron/release-readiness"
slug: "/es/docs/omnitron/release-readiness"
title: "Preparación para el lanzamiento"
description: "Plan ordenado de implementación y aceptación para el plano de control, la ejecución, la seguridad, Console y las integraciones de paquetes."
locale: "es"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "05c065ab86797f86"
---

# Preparación para el lanzamiento {#release-readiness}

Esta página define los criterios de implementación y aceptación. No es un informe
de estado de lanzamiento en vivo. Cada criterio requiere código, pruebas adversarias,
documentación y verificación empaquetada. La activación de una instalación necesita su
propio registro revisado. Realice un seguimiento por separado de **implementado**,
**verificado** y **activado**: una prueba de código fuente aprobada no demuestra que la
flota en ejecución haya recibido una corrección. Utilice el recibo de calificación del
candidato y el estado de cada instalación para tomar esas decisiones.

El alcance incluye los bloqueadores de lanzamiento conocidos y las limitaciones del
producto identificadas previamente. No difiera un elemento de forma silenciosa
renombrándolo como una función de la hoja de ruta. Si una dependencia externa impide
completarlo, registre la dependencia exacta y mantenga la capacidad no disponible o
explícitamente limitada hasta que se superen sus criterios de aceptación.

## Calificación final de npm {#final-npm-qualification}

Congele un commit fuente y prepare su lote exacto de archivos comprimidos. Verifique
los recibos con `--status`. Reserve `--finish` para el [publicador autorizado](../community/contributing.md#release-process) en el registro de Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

La preparación compila y empaqueta una sola vez, y luego retiene los archivos comprimidos
antes de comprobar tres consumidores independientes de npm: el entorno de ejecución mínimo,
todos los paquetes públicos juntos y Lumen por separado. Cada uno verifica las identidades
de los archivos comprimidos instalados y ejecuta una auditoría; el consumidor de Lumen
también comprueba el comportamiento de SSR, MCP y del navegador. `release.json` se escribe
únicamente después de que la aceptación y la limpieza se completen con éxito. Un consumidor
rechazado puede reintentar la aceptación contra el mismo productor y los mismos bytes del
archivo comprimido; si cambian las entradas o los archivos comprimidos están dañados, se
rechaza la reutilización.

`--status` y la publicación verifican el inventario de archivos comprimidos aceptados,
los recibos canónicos del productor y de aceptación, el commit fuente, la receta, la
política y el archivo de bloqueo de dependencias. La publicación no repite compilaciones,
comprobaciones de consumidores ni cálculos de hash del árbol del entorno de ejecución. El
proceso de publicación puede utilizar una versión de Node o un entorno distinto al del
productor registrado. La falta de aceptación, una limpieza incompleta o evidencias
modificadas bloquean la publicación.

La calificación del entorno de ejecución es una operación independiente:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Verifica la preparación aceptada como la primera compilación limpia, realiza una segunda
compilación independiente y requiere CI más transición/reversión nativa en las versiones de
Node configuradas. La comparación, el CI y la calificación nativa se ejecutan de forma
concurrente y conservan su propia evidencia de etapa. Una etapa fallida o no disponible
permanece fallida o no disponible; la aceptación de npm no la reemplaza. Las actualizaciones
gestionadas del entorno de ejecución requieren esta calificación. La calificación completa
del entorno de ejecución no es un requisito previo para la publicación en npm.

La aceptación del entorno de ejecución también cubre el contrato de admisión de la
instalación de destino:

1. La admisión remota de versiones utiliza el protocolo verificado del propietario residente
   y el objetivo exacto de Node que utilizará esa instalación. Una aplicación congelada es
   propietaria de su SDK; la igualdad con el commit de Git del propietario no constituye un
   contrato de compatibilidad. La falta de identidad, un protocolo de propietario no
   compatible, un cierre incompleto o un objetivo diferente deben rechazar la entrega.
   Consulte [admisión de versiones](./releases.md).
2. Las comprobaciones del compilador y del linter cubren el código de producción y todos
   los fixtures de prueba. Las pruebas del servidor de Omnitron heredan sus opciones estrictas
   de backend; las pruebas de Console usan su configuración de navegador. Ambas forman parte
   de la verificación de tipos normal del espacio de trabajo.
3. La calificación nativa entrega una aplicación compilada con el SDK candidato a través
   del propietario de ejecución anterior, verifica su grafo de dependencias privado,
   reutiliza la instalación verificada y restaura la aplicación retenida. Una versión
   coincidente del controlador por sí sola no prueba la compatibilidad de la aplicación.
   Registre la aceptación de CLI y Console por separado de los fixtures aislados.

No reutilice un resultado aprobado de un commit anterior como prueba para el commit
seleccionado. La preparación y la publicación no activan la flota. Cualquier pausa en vivo
necesaria requiere primero un plan explícito de transición, verificación y reversión.

Para exportar un SDK de mantenedor, ejecute la puerta de reproducibilidad desde el
repositorio fuente:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Este comando independiente ejecuta la instalación congelada habitual y la compilación
completa en dos checkouts independientes, y luego compara tanto el entorno de ejecución
sellado como cada archivo comprimido de paquete normalizado. Una salida exitosa contiene
`runtime/`, `sdk/framework-manifest.json`, los archivos comprimidos del SDK y
`QUALIFICATION.json`. Trate el recibo de calificación como el marcador de finalización; un
directorio parcial no constituye una exportación aceptada. Sin `--revision`, el commit
seleccionado es `HEAD`.

El [flujo de lanzamiento para mantenedores](../community/contributing.md#release-process)
reutiliza la preparación aceptada como la primera compilación de reproducibilidad,
mientras que el comando independiente realiza ambas desde cero. Exporte desde los archivos
comprimidos verificados. Un estado de Git limpio no hace canónico a un directorio de
compilación existente: la publicación de Console conserva recursos con hash anteriores para
que las pestañas abiertas puedan seguir cargando sus fragmentos. Esas generaciones servidas
no pertenecen a un nuevo archivo comprimido del SDK. No reemplace archivos comprimidos de
preparación sellados con un empaquetado posterior de un checkout de trabajo.

## Invariantes {#invariants}

- Un proyecto posee múltiples entornos/stacks; una asignación identifica su proyecto,
  stack, carga de trabajo, revisión y encarnación de nodo. Los nombres para mostrar y las
  direcciones de red no establecen propiedad.
- Kysera posee las primitivas de base de datos y la maquinaria de migración; Titan
  proporciona ciclo de vida reutilizable, políticas, contratos e integración; Omnitron
  posee la intención y las operaciones de infraestructura. Xec posee la ejecución y SSH;
  Prism posee la interacción reutilizable.
- CLI, Console y los agentes utilizan los mismos contratos de servidor, permisos, diario
  de operaciones y motivos de diagnóstico. Los clientes nunca deciden si una operación es
  segura.
- Cada mutación se admite frente a la autoridad actual y los recursos exactos. Un tiempo de
  espera agotado significa un resultado desconocido hasta que se reconcilie, no éxito ni
  permiso para reintentar.
- Las aplicaciones en ejecución, los experimentos fijados, los datos y la evidencia
  histórica sobreviven al desarrollo y a las actualizaciones del backend. El reemplazo del
  propietario de proceso requiere un plan revisado de pausa y reversión. Las compilaciones
  desde el código fuente utilizan salidas aisladas.
- Las características opcionales siguen siendo importables de forma independiente. Un
  daemon básico no requiere un SDK de agentes, un editor de navegador, una cuenta en la
  nube o un servicio de consenso.

## Puertas de entrega ordenadas {#ordered-delivery-gates}

| Puerta | Límite de implementación y arquitectura | Evidencia de aceptación | Depende de |
| --- | --- | --- | --- |
| G00 — Línea base | Inventariar revisiones de código fuente, artefactos activos, propietarios, PIDs/tiempos de inicio de aplicaciones, esquema de base de datos, recibos de replicación y entorno de experimentos fijado. Establecer un entorno de pruebas aislado y repetible, así como fixtures de fallos. | Inventario antes/después, artefactos de reversión inmutables, sin reemplazo de dependencias en vivo durante el desarrollo. | — |
| G01 — Autoridad del clúster | Eliminar la autoridad de elección anónima; vincular la identidad de la máquina a las operaciones permitidas. Reemplazar las suposiciones volátiles de liderazgo por coordinación durable, semántica de fallos explícita y fencing. Rechazar la publicación insegura en red con credenciales de administrador iniciales. Indicar exactamente qué disponibilidad de base de datos/coordinación requiere el clúster. | Pruebas de identidad falsificada, reproducción (replay), época obsoleta, reinicio, controladores concurrentes, partición, pérdida de base de datos y respuesta retrasada. No se admite ningún liderazgo ni efecto con autoridad incierta. | G00 |
| G02 — Ciclo de vida del stack | Detención confirmada por el nodo con propiedad exacta de proyecto/stack/asignación, serialización e identidad de operación durable. Preservar la observación remota y la infraestructura ante fallos parciales. Manejar reintentos, respuestas perdidas, nodos inalcanzables e identidades de despliegue heredadas sin detener otro stack. | Pruebas multinodo con un nodo inalcanzable, fallo de detención, encarnación obsoleta, reinicio del controlador y solicitud repetida. CLI/Console coinciden en los resultados detenido, parcial y desconocido. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` posee la implementación revisada del protocolo derivada de `ssh2`, su atribución MIT, los contratos de cliente, SFTP y las concesiones (leases) de conexión. Xec Core adapta ese paquete a la ejecución de comandos; las aplicaciones no añaden otro cliente SSH ni otra política de protocolo. Auditar los defectos upstream y el fork propio; verificar la confianza, streaming, PTY/redimensionamiento, reenvío, cancelación y plazos límite (deadlines). Los tipos públicos y el protocolo deben instalarse y funcionar desde los mismos archivos empaquetados. | Fixtures independientes de interoperabilidad con OpenSSH; autenticación por contraseña/clave/agente; discrepancia de clave de host; transferencia Unicode/binaria; canales paralelos; contrapresión; transferencia interrumpida; cierre limpio de túneles; sin fuga de procesos, descriptores ni secretos. Las comprobaciones de límites de dependencias distinguen las importaciones directas de las entradas transitivas del archivo lock. Reproducir los informes upstream relevantes y registrar las mitigaciones. | G00; G02 antes de la activación de la flota |
| G04 — Política de acceso compartida | Completar las concesiones con ámbito de recurso, roles personalizados, denegación explícita, límites máximos de delegación, revocación de sesiones y suspensión de cuentas en la capa de políticas compartida. Separar identidades humanas, de servicio y de agente; las credenciales de máquina privilegiadas no pueden convertirse en delegación de usuario. Diseñar MFA/SSO como adaptadores de identidad opcionales con inscripción y recuperación probadas. | Misma matriz de permitir/denegar a través de HTTP, Netron, CLI y Console; aislamiento entre proyectos; revocación en vivo; pruebas de escalada de privilegios y sesiones obsoletas; pruebas de integración de aplicaciones. | G01 |
| G05 — Transacción de lanzamiento | Descubrir todos los espacios de trabajo publicables; validar las exportaciones y el orden de dependencias. Hacer que la ejecución en seco (dry-run) sea de solo lectura, las etiquetas de prelanzamiento correctas, los cambios de git acotados, el push de etiquetas exacto y la publicación parcial reanudable sin sobrescribir versiones publicadas. Reparar los puntos de entrada de publicación faltantes. | Registro sandbox y remotos git que cubran publicación interrumpida, versión existente, etiqueta divergente, árbol sucio, reejecución y prelanzamiento; el inventario de paquetes no tiene omisiones. La publicación sigue siendo una acción separada del operador. | G00 |
| G06 — Integración con el registro | Publicar artefactos verificados de Xec/Kysera, consumir versiones del registro en Omnitron y en los manifiestos de aplicaciones, y eliminar las rutas hermanas y anulaciones de vendor en tiempo de lanzamiento. Preservar los espacios de trabajo de desarrollo intencionales como un modo explícito. Mantener las migraciones accesibles a través de la fachada de Omnitron. | Instalación/compilación/pruebas limpias desde tarballs con repositorios hermanos no disponibles; los manifiestos y archivos lock coinciden; comprobaciones de clausura en tiempo de ejecución y migración para cada aplicación. | G03, G04, G05 |
| G07 — Puertas de calidad requeridas | Reparar errores de lint/tipos, fixtures obsoletos y comandos de prueba que enmascaran fallos. Exigir en CI comprobaciones de lint, compilador, pruebas unitarias/de integración/de seguridad significativas, exportaciones de paquetes, documentación e instalación limpia. Aislar los fixtures de servicio y preservar el fallo original durante la limpieza. | Las pruebas en rojo hacen fallar la CI; los fixtures requeridos no disponibles fallan claramente; la matriz de Node/plataformas soportadas pasa; el sitio web se compila con comprobaciones de enlaces/contenido. | G01–G06; extender para cada puerta posterior |
| G08 — Diagnósticos durables | Completar los acuses de recibo de registros/métricas/auditoría, colas acotadas, señalización de fallos y presupuestos de consulta. Preservar marcas de tiempo exactas, límites multilínea, identidades de deduplicación y brechas históricas explícitas. Añadir cursores reanudables y un adaptador de notificaciones de Titan con entrega durable, reintentos y visibilidad de mensajes muertos (dead-letter). | Pruebas de caída/tiempo de espera/reproducción/carga, conciliación desde la fuente hasta la base de datos, comportamiento acotado de memoria/almacenamiento, códigos de diagnóstico idénticos en CLI/Console. Los efectos sensibles tienen evidencia de auditoría durable o son rechazados. | G01, G02, G04 |
| G09 — Topología canónica | Completar los modelos de entorno, asignación, enlace de recursos y rutas, incluidos Docker/bare-metal/multinodo y contratos de servicio aislados entre proyectos. Extender el editor de topología y el modelo de lectura existentes; no introducir un registro de proyectos paralelo. | Configuración portátil de ida y vuelta (round-trip); propiedad inequívoca; aristas de dependencia a partir de evidencia declarada y observada; distinción entre evidencia obsoleta y faltante; editor accesible en tamaños estrechos y anchos. | G02, G04, G08 |
| G10 — Operaciones durables y recuperación | Reutilizar un único ciclo de vida persistido de planificación/admisión/ejecución/verificación para despliegue, migración, reemplazo y escalado. Añadir fencing de encarnación de nodo, reservas de capacidad, dominios de fallo, pools de reserva, presupuestos de disponibilidad y compensación. La recuperación con estado requiere un contrato de datos y fencing específico del proveedor. | Caída del controlador en cada transición; entrega duplicada; pérdida de nodo; capacidad agotada; propietario obsoleto; reemplazo seguro sin estado; simulacros de recuperación con estado y reversión específicos del proveedor. Sin reproducción a ciegas ni conmutación por error automática de datos. | G01, G02, G08, G09 |
| G11 — Automatización con Xec | Almacenar revisiones ejecutables e entradas inmutables, exponer validación/progreso/salida y añadir programación durable/admisión por webhook. Separar el trabajo reiniciable de los efectos que requieren conciliación. La ejecución no confiable utiliza un límite de aislamiento real con presupuestos de recursos y secretos. | Paridad CLI/Console; rechazo de manipulación de artefactos; comportamiento de cancelación/reinicio; deduplicación de disparadores; límites de escape del sandbox; consumo acotado de salida y recursos. | G03, G04, G08, G10 |
| G12 — Adaptadores de agentes | Los adaptadores SDK de proveedores opcionales utilizan las mismas identidades delegadas y contratos de operación revisados. Soportar el análisis de registros, métricas, topología y alertas antes de la ejecución privilegiada. Resolver la autenticación de suscripción/API desde contratos de proveedores soportados, sin heredar tokens de administrador. | Aplicación por herramienta, recurso, tiempo y presupuesto en el servidor; las concesiones revocadas detienen los efectos posteriores; aprobación de plan exacto; auditoría reproducible; sin omisión arbitraria hacia terminal. | G04, G08, G10, G11 |
| G13 — Archivos y terminal | Preservar el modelo dual/multipanel mientras se añaden flujos eficientes de transferencia Netron, copias reanudables de nodo a nodo, comprobaciones de conflicto/versión, vistas previas acotadas y edición segura. Completar la retroalimentación del ciclo de vida SSH y la recuperación/reenganche de sesiones explícitamente autorizada. | Copia/edición en nodo real con cambios de permisos, cancelación, reconexión, transferencia parcial y edición concurrente; pruebas de escape de rutas/enlaces simbólicos; propiedad y expiración de sesiones; verificación de teclado y tamaño móvil. | G03, G04, G08 |
| G14 — Consistencia del producto Console | Aplicar un único modelo de interacción de Prism a navegación, tablas, filtros, menús, diálogos, registros, topología, métricas, archivos y SSH. El acuse inmediato, el progreso de operación, reintentar/cancelar y los errores accionables comparten el estado del backend. Acotar los comandos de teclado sin atrapar el foco; exponer atajos descubribles. Reducir los paquetes iniciales (bundles) por límites de capacidad. | Flujos de navegador para ámbito de administrador/operador/lector/personalizado, uso solo con teclado, restauración del foco, etiquetas para lectores de pantalla, viewports estrechos/anchos, reconexión y operaciones lentas/fallidas; presupuestos medidos de paquete y renderizado. | G02, G04, G08–G13 |
| G15 — Aceptación coordinada | Compilar candidatos sellados, verificar la expansión y reversión de migraciones, activar el backend sin cambiar los propietarios de aplicaciones cuando sea posible y luego validar las aplicaciones y las interfaces públicas. Publicar la documentación completa de paquetes/API/operaciones y las notas de lanzamiento indicando con exactitud los límites restantes. | Suite completa de instalación limpia, compilación del sitio web, comprobaciones de roles/SSH/archivos/despliegue mediante CLI y Console reales, identidades estables de aplicaciones, conciliación de replicación y recibos, artefactos de experimentos protegidos sin cambios. | G00–G14 |

G05 puede prepararse mientras no haya cambios activos de tiempo de ejecución pendientes. G07 crece con cada puerta implementada; no se pospone hasta el final. El progreso avanza mediante commits pequeños y revisables. Las versiones de paquetes se convierten en candidatas a lanzamiento solo después de que su tiempo de ejecución, tipos públicos y artefactos empaquetados superen los mismos contratos. La compatibilidad del SDK también requiere una actualización y reversión de la aplicación a través del mismo propietario residente, incluida una instalación de desarrollo cuya ruta de arranque (bootstrap) permanezca sin cambios. Registre la capacidad del propietario `applicationRuntimeResolution: 1` por separado de la versión del backend. El inicio de un propietario nuevo y las importaciones en una shell nueva no califican esa transición.

## Contrato de activación y reversión {#activation-and-rollback-contract}

Cada registro de activación nombra los resúmenes (digests) actuales y candidatos, los procesos afectados, los cambios de configuración/esquema, los comandos exactos, el plazo límite de disponibilidad, las sondas de aceptación, el disparador de reversión y los comandos de reversión. Realice copias de seguridad antes del cambio y verifique el artefacto de reversión antes de solicitar una pausa. No trate un traspaso exclusivo del backend como permiso para reemplazar un propietario de ejecución o reiniciar aplicaciones.

Los cambios de esquema aditivos compatibles permanecen en su lugar durante la reversión de binarios; la reversión destructiva de esquema requiere una decisión de recuperación de datos por separado. Verifique los binarios antiguos y nuevos soportados frente al esquema expandido. Para cambios remotos de ciclo de vida, mantenga disponibles la observación y la recuperación incluso si un nodo no puede confirmar un efecto.

El registro de lanzamiento debe distinguir entre fallos, espera por disponibilidad del dominio y evidencia no disponible. No debe declarar éxito a partir de un indicador de proceso en verde, ocultar una advertencia debilitando su umbral ni inferir que un proceso inalcanzable se ha detenido. Las identidades de experimentos existentes y las brechas históricas permanecen intactas.

### Desplegar un grupo de cambios {#roll-out-a-group-of-changes}

Seleccione un commit fuente limpio para el lote y espere su ejecución en CI. Compile para cada sistema operativo, arquitectura y entorno de ejecución Node de destino. Registre por separado la revisión actual del backend, del propietario de procesos y de Console, junto con la identidad y el estado de salud de la aplicación. Un traspaso de backend puede hacer avanzar al controlador mientras el propietario existente continúa ejecutando las aplicaciones.

Actualice primero un nodo de prueba. Antes de pasar al siguiente nodo, compruebe el RPC autenticado, el avance de los acuses de recibo de replicación, la entrega de un registro de log reciente y el estado de salud de la aplicación respecto a la línea base. En un controlador que sirva Console, verifique también la versión de los recursos publicados y ejercite la interfaz de usuario afectada. Si una nueva característica requiere un propietario diferente o un reinicio de Console, documente los procesos afectados, los criterios de detención, el artefacto de reversión y el presupuesto de recuperación antes de abrir esa ventana. Registre la última revisión aceptada para cada componente y nodo.

## Contrato de documentación {#documentation-contract}

Actualiza la documentación de la capa propietaria junto con el código: Xec para ejecución,
Kysera para primitivas de base de datos, Titan para integración reutilizable, Omnitron para
operaciones y Console, y los repositorios de aplicaciones para el comportamiento específico del dominio.
Proporciona primero una ruta de funcionamiento corta y, después, la configuración, la semántica de fallos y recuperación,
los permisos y los ejemplos. La documentación pública del framework utiliza proyectos de ejemplo
genéricos; los detalles privados de despliegue pertenecen a la evidencia del operador fuera del paquete.

La arquitectura detallada permanece en [Plano de control resiliente](./resilient-control-plane.md).
Este plan proporciona el orden de entrega y las puertas de aceptación, no una arquitectura alternativa.


## Evidencia de implementación actual {#current-implementation-evidence}

CI compara los artefactos de lanzamiento de dos copias de trabajo independientes. Omnitron 0.4.47
utiliza los contratos publicados de Xec `^0.13.11` para la inspección y terminación duradera de recursos de ejecución,
la producción de lanzamientos retenidos y la API independiente `@xec-sh/ssh`
(con `scripts/ci/workspace-build.mjs` verificando los grafos de tareas de Turbo y los hashes de entrada,
y Xec validando los mapas de origen autocontenidos dentro de los archivos empaquetados de lanzamiento).
El archivo de bloqueo confirmado registra las versiones resueltas y la integridad. La preparación
del lanzamiento comprueba tanto las declaraciones como las versiones instaladas antes de cambiar
versiones o compilar. La calificación comprueba los archivos reales y el grafo de dependencias
instalado; el recibo de un lanzamiento anterior no califica a un candidato modificado. La ruta de entrega de npm es:

1. Publicar y verificar los paquetes de Xec que proporcionan esos contratos.
2. Generar el archivo de bloqueo real del registro y verificar una instalación congelada de Omnitron.
   Los alias de origen utilizados en pruebas aisladas no satisfacen esta puerta.
3. Preparar el lote de archivos sellados de Omnitron y verificar sus consumidores exactos de npm.
   Publicar solo después de confirmar la aceptación, la limpieza y los recibos canónicos.
4. Calificar a los consumidores de documentación frente a las versiones publicadas de Lumen y Prism.

Antes de actualizar un entorno de ejecución gestionado, completa por separado la comparación de compilación
independiente, CI y la transición/reversión nativa en las versiones de Node seleccionadas.
Reutiliza la evidencia únicamente mediante el contrato de identidad de entrada verificado de la receta y luego
aplica el plan revisado de transición y reversión de la instalación. La calificación
puede ejecutarse en paralelo con la entrega de npm; la publicación no certifica que haya sido aprobada.

Estos son requisitos de dependencia y aceptación, no una afirmación en vivo de que un candidato
seleccionado esté publicado, calificado para cambios en el entorno de ejecución o activo.

Ejecuta `pnpm audit --audit-level low` para comprobar las dependencias de ejecución y desarrollo,
y `pnpm check:packages` para verificar cada exportación pública dentro de los archivos empaquetados.
Además, CI y la preparación del lanzamiento instalan los archivos reales en un consumidor npm
independiente y auditan sus dependencias de producción: las anulaciones del espacio de trabajo no protegen
a un consumidor publicado. KB publica su árbol de dependencias de extracción probado mediante dependencias
empaquetadas estándar de npm. La admisión del framework comprueba la identidad, los archivos y las aristas
de dependencias declaradas de cada paquete incluido, tanto en la instalación de npm como después de materializar
el grafo portátil de la aplicación. Los paquetes no declarados, los archivos alterados, las dependencias faltantes
y los enlaces de archivo siguen siendo motivo de rechazo.
Cada destino sigue necesitando su propia identidad de entorno de ejecución, evidencia de lanzamiento y registro de despliegue.

G09 y G14 incluyen una comprobación en Chromium del componente de topología de producción y su
worker de enrutamiento. Ejecuta `pnpm --filter @omnitron/console test:browser` después de instalar
Playwright Chromium. El entorno de pruebas ejercita servicios compartidos a 320, 768 y 1440 píxeles
CSS. Todos los enlaces declarados deben renderizarse, los límites del panel y del inspector deben ajustarse y
las posiciones cambiadas con el puntero o el teclado deben sobrevivir a la recarga. En una instalación en ejecución,
compara también el número de enlaces renderizados con el inventario y abre
una conexión para inspeccionar su evidencia. Consulta los [controles de topología](./console.md#topology).

Para la [vista del sistema](./console.md#system), lee una instantánea reciente en cada nodo
informante y luego compara su nombre de host y el PID del demonio con el mismo destino seleccionado a través
del controlador en la CLI y en Console. CI comprueba que una identidad de máquina pueda informar sobre su
propio host y no pueda utilizar el método orientado al usuario para retransmitir una solicitud a un tercer nodo.

Las pruebas de aceptación HTTP del demonio ejercitan las comprobaciones públicas de actividad (liveness) y disponibilidad (readiness), los errores de autenticación para los cinco RPC detallados de Health y el acceso de lectura humano y de máquina. Las pruebas de replicación utilizan un par TCP real que expone una bandeja de salida desprotegida y verifican que el controlador la rechace. El acuse de recibo exclusivo de máquina y la reconciliación administrativa tienen pruebas independientes. Las pruebas de recuperación de WAL incluyen acuses de recibo perdidos, respuestas parciales, errores de disco y desalojo por capacidad.

G05 utiliza las operaciones de lanzamiento de Xec para el descubrimiento de espacios de trabajo, la preparación
de archivos inmutables, la verificación de etiquetas y la reconciliación del registro. CI ensaya una
publicación interrumpida, una reanudación, un resumen criptográfico en conflicto, un canal RC y una
etiqueta no relacionada frente a puntos finales aislados de Git y npm. Consulta el
[procedimiento de lanzamiento para mantenedores](../community/contributing.md#release-process).

G01 y G02 implementan la admisión de destinatarios firmada para las detenciones gestionadas de pilas y la recuperación de lanzamientos de aplicaciones retenidos. PostgreSQL
identifica al líder actual y SQLite conserva la época más alta de cada destinatario.
La prueba de toma de control transfiere el liderazgo después del paso de la aplicación y verifica que
el controlador anterior no pueda retirar infraestructura, incluso después de recrear el
destinatario. Los métodos del protocolo de nodo requieren una identidad de máquina. La transferencia de liderazgo
requiere un administrador. La CLI y Console muestran el nodo, la época y el resultado del recibo.
La aceptación de recuperación transfiere un arrendamiento real de PostgreSQL entre lanzamientos consecutivos de la aplicación y comprueba que el controlador antiguo no pueda despachar el siguiente. Las pruebas de propietario ejercitan procesos reales y evidencia de lanzamiento. La activación de la flota y la aceptación de extremo a extremo en vivo son puertas independientes. Las asignaciones anteriores
requieren evidencia explícita de propiedad. El aprovisionamiento, el enrutamiento y la recuperación con estado
siguen necesitando aislamiento específico por operación.

El candidato Xec 0.13 de G03 traslada la implementación del protocolo a `@xec-sh/ssh`.
Es una bifurcación propia derivada de `ssh2`, con la atribución MIT original;
no es un protocolo SSH recién inventado. El paquete es responsable de la autenticación,
la verificación de hosts, los canales, SFTP, el reenvío y los arrendamientos de conexión. Core es responsable
de la adaptación de ejecución y asigna los fallos remotos a su contrato común de resultados.
Las aplicaciones SSH directas importan el paquete compartido; la automatización de Omnitron utiliza
el adaptador de Core y su controlador de terminal utiliza `SSHClient`.

La política de confianza y autenticación forma parte de la identidad de la conexión. Una conexión en grupo
revalida la confianza antes de un nuevo préstamo; un rechazo de confianza impide nuevo
trabajo sin terminar silenciosamente otro arrendamiento activo. La comprobación estricta de host
es el valor predeterminado. Los comandos, los oyentes reenviados y las transferencias conservan sus propios
límites de solicitud y cancelación. Después de despachar un comando, la pérdida de transporte
puede dejar su resultado desconocido; la cancelación no es prueba de que el proceso remoto
se haya detenido y nunca autoriza la repetición automática. Los túneles activos conservan sus arrendamientos
durante los plazos de inactividad y de vida útil. La limpieza normal se reanuda tras la liberación, y
los errores de limpieza siguen siendo observables para el propietario.

Las pruebas de pares independientes y de artefactos instalados del paquete cubren paquetes
malformados, desbordamiento de ventana de recepción, escrituras en búfer durante el cierre de canales, escrituras
ChaCha anidadas, manejo de respuestas y cierre SFTP, autenticación, confianza de claves de host
y limpieza acotada. El éxito de las pruebas de origen es evidencia para esas entradas de origen;
no establece la aceptación de los futuros archivos npm. G03 y G06 requieren
las mismas pruebas e importaciones públicas de consumidor frente al cierre de paquetes Core/SSH
seleccionado, sin ningún alias de origen hermano que supla un contrato faltante. Tras la
activación, registra la versión en ejecución y repite las comprobaciones de rol, clave de host y sesión
a través de la CLI y Console en los nodos de destino.
