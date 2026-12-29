---
id: "es/omnitron/release-readiness"
slug: "/es/docs/omnitron/release-readiness"
title: "Preparación para la publicación"
description: "Plan ordenado de implementación y aceptación para el plano de control, la ejecución, la seguridad, Console y las integraciones de paquetes."
locale: "es"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "0842e5c70084eb66"
---

# Preparación para la publicación {#release-readiness}

Esta página define los criterios de implementación y aceptación. No es un informe
en vivo del estado de la publicación. Cada criterio requiere código, pruebas
adversarias, documentación y verificación empaquetada. La activación de una
instalación requiere su propio registro revisado. Realiza el seguimiento de
**implementado**, **verificado** y **activado** por separado: una prueba de código
fuente aprobada no demuestra que la flota en ejecución haya recibido una corrección.
Usa el recibo de calificación del candidato y el estado de cada instalación para
tomar esas decisiones.

El alcance incluye los bloqueadores de publicación conocidos y las limitaciones
del producto identificadas previamente. No pospongas un elemento en silencio
renombrándolo como una funcionalidad de la hoja de ruta. Si una dependencia
externa impide completarlo, registra la dependencia exacta y mantén la capacidad
no disponible o explícitamente limitada hasta que apruebe sus criterios de
aceptación.

## Calificación final de npm {#final-npm-qualification}

Congela un commit de origen y prepara su lote exacto de archivos comprimidos.
Verifica los recibos con `--status`. Reserva `--finish` para el
[publicador autorizado](../community/contributing.md#release-process) en el
registro de Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

La preparación compila y empaqueta una vez, y luego conserva los archivos
comprimidos antes de verificar tres consumidores independientes de npm: el
entorno de ejecución mínimo, todos los paquetes públicos juntos y Lumen por
separado. Cada uno verifica las identidades de los archivos comprimidos
instalados y ejecuta una auditoría; el consumidor de Lumen también verifica el
comportamiento de SSR, MCP y navegador. `release.json` se escribe solo después de
que la aceptación y la limpieza se completen con éxito. Un consumidor rechazado
puede reintentar la aceptación contra el mismo productor y los mismos bytes del
archivo comprimido; las entradas modificadas o los archivos comprimidos dañados
rechazan la reutilización.

`--status` y la publicación verifican el inventario de archivos comprimidos
aceptados, los recibos canónicos del productor y de aceptación, el commit de
origen, la receta, la política y el archivo de bloqueo de dependencias. La
publicación no repite compilaciones, comprobaciones de consumidores ni el cálculo
de hashes del árbol del entorno de ejecución. El proceso de publicación puede
usar una versión de Node o un entorno diferente del productor registrado. La
falta de aceptación, una limpieza incompleta o evidencia modificada bloquean la
publicación.

La calificación del entorno de ejecución es una operación independiente:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Verifica la preparación aceptada como la primera compilación limpia, realiza una
segunda compilación independiente y requiere CI más transición/reversión nativa
en las versiones de Node configuradas. La comparación, CI y la calificación
nativa se ejecutan de forma concurrente y conservan su propia evidencia de etapa.
Una etapa fallida o no disponible permanece fallida o no disponible; la aceptación
de npm no la reemplaza. Las actualizaciones gestionadas del entorno de ejecución
requieren esta calificación. La calificación completa del entorno de ejecución no
es un requisito previo para la publicación en npm.

La aceptación del entorno de ejecución también cubre el contrato de admisión de
la instalación de destino:

1. La admisión remota de versiones utiliza el protocolo verificado del propietario
   residente y el objetivo exacto de Node que utilizará esa instalación. Una
   aplicación congelada es dueña de su SDK; la igualdad con el commit de Git del
   propietario no es un contrato de compatibilidad. La falta de identidad, un
   protocolo de propietario no compatible, un cierre incompleto o un objetivo
   diferente deben rechazar la entrega. Consulta [admisión de versiones](./releases.md).
2. Las comprobaciones del compilador y del linter cubren el código de producción y
   todas las fixtures de prueba. Las pruebas del servidor de Omnitron heredan sus
   opciones estrictas de backend; las pruebas de Console usan su configuración de
   navegador. Ambas pertenecen a la comprobación de tipos normal del espacio de
   trabajo.
3. La calificación nativa entrega una aplicación compilada con el SDK candidato a
   través del propietario de ejecución anterior, verifica su grafo de dependencias
   privado, reutiliza la instalación verificada y restaura la aplicación
   conservada. Una versión coincidente del controlador por sí sola no es prueba de
   compatibilidad de la aplicación. Registra la aceptación de CLI y Console por
   separado de las fixtures aisladas.

No reutilices un resultado aprobado de un commit anterior como prueba para el
seleccionado. La preparación y la publicación no activan la flota. Cualquier
pausa en vivo requerida necesita primero un plan explícito de transición,
verificación y reversión.

Para exportar un SDK de mantenedor, ejecuta la puerta de reproducibilidad desde el
repositorio de origen:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Este comando independiente ejecuta la instalación congelada ordinaria y la
compilación completa en dos copias de trabajo independientes, y luego compara
tanto el entorno de ejecución sellado como cada archivo comprimido de paquete
normalizado. Una salida exitosa contiene `runtime/`,
`sdk/framework-manifest.json`, los archivos comprimidos del SDK y
`QUALIFICATION.json`. Trata el recibo de calificación como el marcador de
finalización; un directorio parcial no es una exportación aceptada. Sin
`--revision`, el commit seleccionado es `HEAD`.

El [flujo de trabajo de publicación para mantenedores](../community/contributing.md#release-process)
reutiliza la preparación aceptada como la primera compilación de reproducibilidad,
mientras que el comando independiente realiza ambas desde cero. Exporta desde los
archivos comprimidos verificados. Un estado limpio de Git no convierte un directorio
de compilación existente en canónico: la publicación de Console conserva activos con
hash anteriores para que las pestañas abiertas puedan seguir cargando sus
fragmentos. Esas generaciones servidas no pertenecen a un nuevo archivo comprimido
del SDK. No reemplaces los archivos comprimidos de preparación sellados con un
empaquetado posterior de una copia de trabajo.

## Invariantes {#invariants}

- Un proyecto es dueño de múltiples entornos/stacks; una asignación identifica su
  proyecto, stack, carga de trabajo, revisión y encarnación de nodo. Los nombres
  visibles y las direcciones de red no establecen la propiedad.
- Kysera es dueño de las primitivas de base de datos y la maquinaria de migración;
  Titan proporciona ciclo de vida reutilizable, políticas, contratos e integración;
  Omnitron es dueño de la intención de infraestructura y las operaciones. Xec es
  dueño de la ejecución y SSH; Prism es dueño de la interacción reutilizable.
- CLI, Console y los agentes usan los mismos contratos del servidor, permisos,
  diario de operaciones y motivos de diagnóstico. Los clientes nunca deciden si una
  operación es segura.
- Cada mutación se admite frente a la autoridad actual y los recursos exactos. Un
  tiempo de espera agotado significa un resultado desconocido hasta que se
  reconcilie, no un éxito ni permiso para reintentar.
- Las aplicaciones en ejecución, los experimentos fijados, los datos y la evidencia
  histórica sobreviven a las actualizaciones de desarrollo y del backend. El
  reemplazo del propietario del proceso requiere un plan revisado de pausa y
  reversión. Las compilaciones de origen usan salidas aisladas.
- Las funcionalidades opcionales siguen siendo importables de forma independiente.
  Un daemon básico no requiere un SDK de agentes, un editor de navegador, una cuenta
  en la nube ni un servicio de consenso.

## Puertas de entrega ordenadas {#ordered-delivery-gates}

| Puerta | Implementación y límite arquitectónico | Evidencia de aceptación | Depende de |
| --- | --- | --- | --- |
| G00 — Línea base | Inventariar las revisiones de código fuente, los artefactos activos, los propietarios, los PID/tiempos de inicio de las aplicaciones, el esquema de base de datos, los recibos de replicación y el entorno de experimentos fijado. Establecer un entorno de pruebas aislado y repetible, así como fixtures de fallos. | Inventario de antes y después, artefactos de reversión inmutables, sin reemplazo de dependencias en vivo durante el desarrollo. | — |
| G01 — Autoridad del clúster | Eliminar la autoridad de elección anónima; vincular la identidad de la máquina a las operaciones permitidas. Reemplazar las suposiciones de liderazgo volátiles por coordinación duradera, semántica de fallos explícita y aislamiento (fencing). Rechazar la publicación insegura en red con credenciales de administrador precargadas. Especificar exactamente qué disponibilidad de base de datos o coordinación requiere el clúster. | Pruebas de identidad falsificada, repetición (replay), época obsoleta, reinicio, controladores concurrentes, partición, pérdida de base de datos y respuesta retrasada. No se admite ningún liderazgo ni efecto con autoridad incierta. | G00 |
| G02 — Ciclo de vida de los stacks | Detención confirmada por el nodo con propiedad exacta de proyecto/stack/asignación, serialización e identidad de operación duradera. Preservar la observación remota y la infraestructura ante fallos parciales. Gestionar reintentos, respuestas perdidas, nodos inalcanzables e identidades de despliegue heredadas sin detener otro stack. | Pruebas multinodo con un nodo inalcanzable, fallo de detención, encarnación obsoleta, reinicio del controlador y solicitud repetida. La CLI y la Console coinciden en los resultados detenidos, parciales y desconocidos. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` es propietario de la implementación revisada del protocolo derivada de `ssh2`, su atribución MIT, los contratos de cliente, SFTP y las concesiones de conexión. Xec Core adapta ese paquete a la ejecución de comandos; las aplicaciones no añaden otro cliente SSH ni otra política de protocolo. Auditar los defectos de upstream y el fork propio; verificar la confianza, el streaming, PTY/redimensionamiento, el reenvío, la cancelación y los plazos límite. Los tipos públicos y el protocolo deben instalarse y funcionar desde los mismos archivos empaquetados. | Fixtures independientes de interoperabilidad con OpenSSH; autenticación por contraseña/clave/agente; discrepancia de clave de host; transferencia Unicode/binaria; canales paralelos; contrapresión; transferencia interrumpida; cierre y liberación de túneles; sin fugas de procesos, descriptores ni secretos. Las comprobaciones de límites de dependencias distinguen las importaciones directas de las entradas transitivas del archivo de bloqueo. Reproducir los reportes relevantes de upstream y registrar las mitigaciones. | G00; G02 antes de la activación de la flota |
| G04 — Política de acceso compartida | Completar las concesiones con alcance de recurso, roles personalizados, denegación explícita, topes de delegación, revocación de sesiones y suspensión de cuentas en la capa de políticas compartida. Separar las identidades humanas, de servicio y de agente; las credenciales privilegiadas de máquina no pueden convertirse en delegación de usuario. Diseñar MFA/SSO como adaptadores de identidad opcionales con registro y recuperación probados. | Misma matriz de permisos/denegaciones a través de HTTP, Netron, CLI y Console; aislamiento entre proyectos; revocación en vivo; pruebas de escalada de privilegios y sesiones obsoletas; pruebas de integración de aplicaciones. | G01 |
| G05 — Transacción de publicación | Descubrir todos los espacios de trabajo publicables; validar las exportaciones y el orden de dependencias. Hacer que la ejecución en seco (dry-run) sea de solo lectura, las etiquetas de prelanzamiento sean correctas, los cambios de git estén acotados, el envío de etiquetas sea exacto y la publicación parcial sea reanudable sin sobrescribir versiones ya publicadas. Reparar los puntos de entrada de publicación faltantes. | Registro de pruebas (sandbox) y remotos git que cubran publicación interrumpida, versión existente, etiqueta divergente, árbol con cambios sin confirmar, reejecución y prelanzamiento; el inventario de paquetes no tiene omisiones. La publicación sigue siendo una acción independiente del operador. | G00 |
| G06 — Integración con el registro | Publicar artefactos verificados de Xec/Kysera, consumir versiones del registro en los manifiestos de Omnitron y de las aplicaciones, y eliminar las rutas hermanas y anulaciones de vendor en tiempo de publicación. Preservar los espacios de trabajo de desarrollo intencionales como un modo explícito. Mantener las migraciones accesibles a través de la fachada de Omnitron. | Instalación limpia, compilación y pruebas desde tarballs sin repositorios hermanos disponibles; los manifiestos y los archivos de bloqueo coinciden; comprobaciones de cierre en tiempo de ejecución y migración para cada aplicación. | G03, G04, G05 |
| G07 — Puertas de calidad obligatorias | Reparar errores de lint y tipos, fixtures obsoletos y comandos de prueba que oculten fallos. Exigir en CI comprobaciones de lint, compilador, pruebas unitarias, de integración y de seguridad significativas, exportaciones de paquetes, documentación e instalación limpia. Aislar los fixtures de servicio y preservar el fallo original durante la limpieza. | Las pruebas en rojo hacen fallar la CI; los fixtures requeridos no disponibles fallan con claridad; la matriz de versiones de Node y plataformas soportadas pasa; el sitio web se compila con comprobaciones de enlaces y contenido. | G01–G06; ampliar para cada puerta posterior |
| G08 — Diagnósticos duraderos | Completar los acuses de recibo de logs, métricas y auditoría, colas acotadas, señalización de fallos y presupuestos de consulta. Preservar las marcas de tiempo exactas, los límites multilínea, las identidades de deduplicación y las brechas históricas explícitas. Añadir cursores reanudables y un adaptador de notificaciones Titan con entrega duradera, reintentos y visibilidad de mensajes fallidos (dead-letter). | Pruebas de caída, tiempo de espera agotado, repetición y carga, reconciliación de origen a base de datos, comportamiento acotado de memoria y almacenamiento, códigos de diagnóstico idénticos en CLI y Console. Los efectos sensibles tienen evidencia de auditoría duradera o son rechazados. | G01, G02, G04 |
| G09 — Topología canónica | Completar los modelos de entorno, asignación, enlace de recursos y rutas, incluidos Docker, bare-metal, multinodo y contratos de servicio aislados entre proyectos. Ampliar el editor de topología y el modelo de lectura existentes; no introducir un registro de proyectos paralelo. | Configuración portátil de ida y vuelta; propiedad inequívoca; aristas de dependencia a partir de evidencia declarada y observada; distinción entre evidencia obsoleta y faltante; editor accesible en tamaños estrechos y anchos. | G02, G04, G08 |
| G10 — Operaciones duraderas y recuperación | Reutilizar un único ciclo de vida persistido de planificación, admisión, ejecución y verificación para el despliegue, la migración, el reemplazo y el escalado. Añadir aislamiento por encarnación de nodo, reservas de capacidad, dominios de fallo, grupos de reserva, presupuestos de disponibilidad y compensación. La recuperación con estado requiere un contrato de datos y aislamiento específico del proveedor. | Caída del controlador en cada transición; entrega duplicada; pérdida de nodo; capacidad agotada; propietario obsoleto; reemplazo sin estado seguro; simulacros de recuperación con estado y reversión específicos del proveedor. Sin repetición ciega ni conmutación por error automática de datos. | G01, G02, G08, G09 |
| G11 — Automatización con Xec | Almacenar revisiones ejecutables y entradas inmutables, exponer validación, progreso y salida, y añadir programación duradera y admisión mediante webhooks. Separar el trabajo reiniciable de los efectos que requieren reconciliación. La ejecución no confiable utiliza un límite de aislamiento real con presupuestos de recursos y secretos. | Paridad entre CLI y Console; rechazo de manipulación de artefactos; comportamiento de cancelación y reinicio; deduplicación de disparadores; límites de escape del sandbox; salida y consumo de recursos acotados. | G03, G04, G08, G10 |
| G12 — Adaptadores de agentes | Los adaptadores opcionales del SDK del proveedor utilizan las mismas identidades delegadas y contratos de operación revisados. Soportar el análisis de logs, métricas, topología y alertas antes de la ejecución privilegiada. Resolver la autenticación de suscripción y API a partir de contratos de proveedor soportados, sin heredar tokens de administrador. | Aplicación por herramienta, recurso, tiempo y presupuesto en el servidor; las concesiones revocadas detienen los efectos posteriores; aprobación exacta del plan; auditoría reproducible; sin omisión arbitraria hacia la terminal. | G04, G08, G10, G11 |
| G13 — Archivos y terminal | Preservar el modelo dual/multipanel añadiendo flujos de transferencia eficientes de Netron, copias reanudables de nodo a nodo, comprobaciones de conflicto y versión, vistas previas acotadas y edición segura. Completar la retroalimentación del ciclo de vida SSH y la recuperación o reconexión de sesiones autorizada explícitamente. | Copia y edición en nodos reales con cambios de permisos, cancelación, reconexión, transferencia parcial y edición concurrente; pruebas de escape por ruta y enlace simbólico; propiedad y expiración de sesiones; verificación con teclado y tamaño móvil. | G03, G04, G08 |
| G14 — Consistencia del producto Console | Aplicar un único modelo de interacción de Prism a la navegación, tablas, filtros, menús, diálogos, logs, topología, métricas, archivos y SSH. El acuse inmediato, el progreso de la operación, el reintento/cancelación y los errores accionables comparten estado del backend. Limitar el alcance de los comandos de teclado sin atrapar el foco; exponer atajos detectables. Reducir los paquetes iniciales por límites de capacidad. | Flujos de navegador para administrador/operador/lector/alcance personalizado, uso exclusivo con teclado, restauración del foco, etiquetas para lectores de pantalla, viewports estrechos y anchos, reconexión y operaciones lentas o fallidas; presupuestos medidos de paquete y renderizado. | G02, G04, G08–G13 |
| G15 — Aceptación coordinada | Compilar candidatos sellados, verificar la expansión y reversión de migraciones, activar el backend sin cambiar los propietarios de las aplicaciones cuando sea posible y luego validar las aplicaciones y las interfaces públicas. Publicar documentación completa de paquetes, API y operaciones junto con notas de la versión indicando con exactitud los límites pendientes. | Suite completa de instalación limpia, compilación del sitio web, comprobaciones de roles, SSH, archivos y despliegue mediante CLI y Console reales, identidades de aplicación estables, reconciliación de replicación y recibos, y artefactos de experimentos protegidos sin cambios. | G00–G14 |

G05 puede prepararse mientras no haya cambios activos en tiempo de ejecución pendientes. G07 crece con cada
puerta implementada; no se pospone hasta el final. El progreso avanza mediante commits pequeños y
revisables. Las versiones de los paquetes se convierten en candidatas a publicación solo después de que su
tiempo de ejecución, tipos públicos y artefactos empaquetados superen los mismos contratos. La compatibilidad del SDK
también requiere una actualización y reversión de la aplicación a través del mismo propietario residente,
incluida una instalación de desarrollo cuya ruta de arranque permanezca sin cambios. Registra
la capacidad del propietario `applicationRuntimeResolution: 1` por separado de la versión del
backend. El arranque con un propietario nuevo y las importaciones desde un shell nuevo no califican esa transición.

## Contrato de activación y reversión {#activation-and-rollback-contract}

Cada registro de activación especifica los digests actual y candidato, los procesos afectados,
los cambios de configuración o esquema, los comandos exactos, el plazo límite de disponibilidad, las sondas de aceptación,
el disparador de reversión y los comandos de reversión. Realiza copias de seguridad antes del cambio y verifica el
artefacto de reversión antes de solicitar una pausa. No trates un traspaso exclusivo del backend como
permiso para reemplazar a un propietario de ejecución o reiniciar aplicaciones.

Los cambios aditivos compatibles en el esquema permanecen aplicados durante la reversión binaria; una reversión
destructiva del esquema requiere una decisión independiente de recuperación de datos. Verifica los binarios
antiguos y nuevos soportados frente al esquema ampliado. Para los cambios de ciclo de vida remotos, mantén
disponibles la observación y la recuperación incluso si un nodo no puede confirmar un efecto.

El registro de publicación debe distinguir entre fallos, espera de disponibilidad del dominio y
evidencia no disponible. No debe declarar éxito a partir de un indicador verde de proceso,
ocultar una advertencia debilitando su umbral ni inferir que un proceso inalcanzable se ha
detenido. Las identidades de experimentos existentes y las brechas históricas permanecen intactas.

### Desplegar un grupo de cambios {#roll-out-a-group-of-changes}

Selecciona un commit fuente limpio para el lote y espera su ejecución de CI. Compila para
cada sistema operativo, arquitectura y entorno de ejecución de Node objetivo. Registra por separado las revisiones actuales del backend,
del propietario de procesos y de Console, junto con la identidad y el estado de salud de cada aplicación. Un traspaso
del backend puede avanzar el controlador mientras el propietario existente continúa ejecutando las aplicaciones.

Actualiza primero un nodo de prueba. Antes de pasar al siguiente nodo, comprueba la llamada RPC
autenticada, el avance de los acuses de recibo de replicación, la entrega de un registro de log reciente y
el estado de salud de la aplicación frente a la línea base. En un controlador que sirva Console,
verifica también la versión de los recursos publicados y prueba la interfaz de usuario afectada. Si una nueva
funcionalidad requiere un propietario diferente o un reinicio de Console, documenta sus procesos
afectados, criterios de detención, artefacto de reversión y presupuesto de recuperación antes de abrir
esa ventana. Registra la última revisión aceptada para cada componente y nodo.

## Contrato de documentación {#documentation-contract}

Actualiza la documentación de la capa propietaria junto con el código: Xec para ejecución,
Kysera para primitivas de base de datos, Titan para integración reutilizable, Omnitron para
operaciones y Console, y los repositorios de aplicación para el comportamiento específico del dominio.
Proporciona primero una ruta de trabajo breve, luego la configuración, la semántica de fallos y recuperación,
los permisos y los ejemplos. La documentación pública del framework utiliza proyectos de ejemplo
genéricos; los detalles de despliegue privados pertenecen a la evidencia del operador fuera del paquete.

La arquitectura detallada permanece en [Plano de control resiliente](./resilient-control-plane.md).
Este plan proporciona el orden de entrega y las puertas de aceptación, no una arquitectura alternativa.


## Evidencia de implementación actual {#current-implementation-evidence}

CI compara los artefactos de versión de dos copias de trabajo independientes. Omnitron 0.4.43
utiliza los contratos publicados de Xec `^0.13.10` para la inspección y terminación duraderas
de recursos de ejecución, la producción de versiones retenidas y la API independiente `@xec-sh/ssh`.
El lockfile confirmado registra las versiones resueltas y la integridad. La preparación de
la versión comprueba tanto las declaraciones como las versiones instaladas antes de cambiar
versiones o compilar. La calificación verifica los archivos empaquetados reales y el grafo de
dependencias instalado; el recibo de una versión anterior no califica a un candidato modificado. La ruta de entrega en npm es:

1. Publicar y verificar los paquetes de Xec que suministran esos contratos.
2. Generar el lockfile real del registro y verificar una instalación congelada de Omnitron.
   Los alias de código fuente usados en pruebas aisladas no satisfacen esta puerta.
3. Preparar el lote de archivos sellados de Omnitron y verificar sus consumidores exactos de npm.
   Publicar solo después de que se confirmen la aceptación, la limpieza y los recibos canónicos.
4. Calificar a los consumidores de documentación frente a las versiones publicadas de Lumen y Prism.

Antes de actualizar un entorno de ejecución gestionado, completa por separado la comparación independiente de compilaciones,
CI y la transición/reversión nativa en las versiones de Node seleccionadas.
Reutiliza la evidencia únicamente a través del contrato verificado de identidad de entrada de la receta y luego
aplica el plan revisado de transición y reversión de la instalación. La calificación
puede ejecutarse en paralelo con la entrega en npm; publicar no certifica que haya pasado.

Estos son requisitos de dependencia y aceptación, no una afirmación en vivo de que un candidato
seleccionado esté publicado, calificado para cambios en el entorno de ejecución o activo.

Ejecuta `pnpm audit --audit-level low` para comprobar las dependencias de ejecución y de desarrollo,
y `pnpm check:packages` para verificar cada exportación pública dentro de los archivos empaquetados.
CI y la preparación de la versión además instalan los archivos reales en un consumidor npm independiente
y auditan sus dependencias de producción: las anulaciones de workspace no protegen
a un consumidor publicado. KB publica su árbol de dependencias de extracción probado mediante
dependencias empaquetadas estándar de npm. La admisión del framework comprueba la identidad, los archivos
y las aristas de dependencias declaradas de cada paquete incluido, tanto en la instalación de npm como después de
materializar el grafo portátil de la aplicación. Los paquetes incluidos no declarados, los archivos alterados, las dependencias faltantes
y los enlaces a archivos siguen siendo motivos de rechazo.
Cada objetivo aún necesita su propia identidad de entorno de ejecución, evidencia de lanzamiento y registro de despliegue.

G09 y G14 incluyen una comprobación en Chromium del componente de topología de producción y su
worker de enrutamiento. Ejecuta `pnpm --filter @omnitron/console test:browser` después de instalar
Playwright Chromium. La prueba ejercita servicios compartidos a 320, 768 y 1440 píxeles CSS.
Todos los enlaces declarados deben renderizarse, los límites del panel y del inspector deben ajustarse y
las posiciones modificadas con el puntero o el teclado deben sobrevivir a la recarga. En una instalación en ejecución,
compara también el número de enlaces renderizados con el inventario y abre
una conexión para inspeccionar su evidencia. Consulta los [controles de topología](./console.md#topology).

Para la [vista System](./console.md#system), lee una instantánea reciente en cada nodo que informa
y luego compara su nombre de host y el PID del daemon con el mismo objetivo seleccionado a través
del controlador en la CLI y Console. CI comprueba que una identidad de máquina puede informar su
propio host y no puede usar el método orientado al usuario para retransmitir una solicitud a un tercer nodo.

Las pruebas de aceptación HTTP del daemon ejercitan las comprobaciones públicas de actividad (liveness) y disponibilidad (readiness), los errores de autenticación para las cinco RPC detalladas de Health y el acceso de lectura humano y de máquina. Las pruebas de replicación utilizan un par TCP real que expone un buzón de salida (outbox) desprotegido y verifican que el controlador lo rechaza. El acuse de recibo exclusivo de máquina y la reconciliación administrativa tienen pruebas separadas. Las pruebas de recuperación del WAL incluyen acuses de recibo perdidos, respuestas parciales, errores de disco y desalojo por capacidad.

G05 utiliza las operaciones de lanzamiento de Xec para el descubrimiento de workspaces, la preparación inmutable de archivos,
la verificación de etiquetas y la reconciliación del registro. CI ensaya una publicación interrumpida,
una reanudación, un resumen (digest) en conflicto, un canal RC y una etiqueta no relacionada
frente a endpoints aislados de Git y npm. Consulta el
[procedimiento de lanzamiento para mantenedores](../community/contributing.md#release-process).

G01 y G02 implementan la admisión firmada de destinatarios para detenciones de pilas gestionadas y la recuperación de versiones de aplicación retenidas. PostgreSQL
identifica al líder actual y SQLite retiene la época más alta de cada destinatario.
La prueba de toma de control transfiere el liderazgo después del paso de la aplicación y verifica que
el controlador anterior no puede retirar infraestructura, incluso después de recrear el
destinatario. Los métodos del protocolo de nodo requieren una identidad de máquina. La transferencia de liderazgo
requiere un administrador. La CLI y Console muestran el nodo, la época y el resultado del recibo.
La aceptación de recuperación transfiere un arrendamiento (lease) real de PostgreSQL entre lanzamientos consecutivos de aplicaciones y comprueba que el controlador antiguo no puede despachar el siguiente. Las pruebas de propietario ejercitan procesos reales y evidencia de lanzamiento. La activación de flota y la aceptación de extremo a extremo en vivo son puertas separadas. Las asignaciones anteriores
requieren evidencia explícita de propiedad. El aprovisionamiento, el enrutamiento y la recuperación con estado
aún necesitan cercado (fencing) específico por operación.

El candidato Xec 0.13 de G03 traslada la implementación del protocolo a `@xec-sh/ssh`.
Es una bifurcación propia derivada de `ssh2`, con la atribución MIT original;
no es un protocolo SSH recién inventado. El paquete es responsable de la autenticación,
la verificación de host, los canales, SFTP, el reenvío y los arrendamientos de conexión. Core es responsable
de la adaptación de ejecución y mapea los fallos remotos a su contrato de resultado común.
Las aplicaciones SSH directas importan el paquete compartido; la automatización de Omnitron usa
el adaptador de Core y su controlador de terminal usa `SSHClient`.

La política de confianza y autenticación forma parte de la identidad de conexión. Una conexión del grupo
revalida la confianza antes de un nuevo préstamo; un rechazo de confianza impide nuevo trabajo
sin terminar silenciosamente otro arrendamiento activo. La comprobación estricta de host
es el valor predeterminado. Los comandos, los listeners reenviados y las transferencias conservan sus propios
límites de solicitud y cancelación. Después de despachar un comando, la pérdida de transporte
puede dejar su resultado desconocido; la cancelación no es prueba de que el proceso remoto
se haya detenido y nunca autoriza la repetición automática. Los túneles activos conservan sus arrendamientos
a través de plazos de inactividad y de tiempo de vida. La limpieza normal se reanuda tras la liberación y
los errores de limpieza siguen siendo observables para el propietario.

Las pruebas con pares independientes y sobre artefactos instalados del paquete cubren paquetes malformados,
desbordamiento de la ventana de recepción, escrituras en búfer durante el cierre del canal, escrituras
ChaCha anidadas, manejo de respuestas y cierres SFTP, autenticación, confianza de clave de host
y limpieza acotada. El éxito de las pruebas sobre el código fuente constituye evidencia para esas entradas fuente;
no establece la aceptación de los futuros archivos npm. G03 y G06 requieren
las mismas pruebas e importaciones públicas de consumidor frente al cierre de paquetes Core/SSH
seleccionado, sin ningún alias de código fuente hermano que suministre un contrato faltante. Después de
la activación, registra la versión en ejecución y repite las comprobaciones de rol, clave de host y sesión
a través de la CLI y Console en los nodos de destino.
