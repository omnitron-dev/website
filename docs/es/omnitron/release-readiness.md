---
id: "es/omnitron/release-readiness"
slug: "/es/docs/omnitron/release-readiness"
title: "Preparación para el lanzamiento"
description: "Plan ordenado de implementación y aceptación para el plano de control, la ejecución, la seguridad, Console y las integraciones de paquetes."
locale: "es"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "cf9ba43e530767b6"
---

# Preparación para el lanzamiento {#release-readiness}

Esta página define las puertas de implementación y aceptación. No es un informe de estado de lanzamiento en vivo. Cada puerta requiere código, pruebas adversarias, documentación y verificación empaquetada. La activación de una instalación necesita su propio registro revisado. Realice un seguimiento por separado de **implementado**, **verificado** y **activado**: una prueba de código fuente que pasa no establece que la flota en ejecución haya recibido una corrección. Utilice el comprobante de calificación del candidato y el estado de cada instalación para tomar esas decisiones.

El alcance incluye los bloqueadores de lanzamiento conocidos y las limitaciones del producto identificadas previamente. No posponga un elemento en silencio renombrándolo como una característica de la hoja de ruta. Si una dependencia externa impide su finalización, registre la dependencia exacta y mantenga la capacidad no disponible o explícitamente limitada hasta que se aprueben sus criterios de aceptación.

## Calificación final de npm {#final-npm-qualification}

Congele un commit de origen y prepare su lote exacto de archivos. Compruebe los comprobantes con `--status`. Reserve `--finish` para el [publicador autorizado](../community/contributing.md#release-process) en el registro de Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

La preparación compila y empaqueta una sola vez, y luego conserva los archivos antes de comprobar tres consumidores independientes de npm: el runtime mínimo, todos los paquetes públicos juntos y Lumen por separado. Cada uno verifica las identidades de los archivos instalados y ejecuta una auditoría; el consumidor de Lumen también comprueba el comportamiento de SSR, MCP y del navegador. `release.json` se escribe únicamente después de que la aceptación y la limpieza se completen con éxito. Un consumidor rechazado puede reintentar la aceptación con el mismo productor y los mismos bytes de archivo; si cambian las entradas o los archivos están dañados, se rechaza la reutilización.

`--status` y la publicación verifican el inventario de archivos aceptado, el productor canónico y los comprobantes de aceptación, el commit de origen, la receta, la política y el archivo de bloqueo de dependencias. La publicación no repite las compilaciones, las comprobaciones de consumidores ni el cálculo de hashes del árbol de runtime. El proceso de publicación puede usar una versión de Node o un entorno distinto al del productor registrado. La falta de aceptación, una limpieza incompleta o una evidencia modificada bloquean la publicación.

La calificación del runtime es una operación independiente:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Verifica la preparación aceptada como la primera compilación limpia, realiza una segunda compilación independiente y requiere CI además de la transición/reversión nativa en las versiones de Node configuradas. La comparación, la CI y la calificación nativa se ejecutan de forma concurrente y conservan la evidencia propia de cada etapa. Una etapa fallida o no disponible permanece como fallida o no disponible; la aceptación de npm no la sustituye. Las actualizaciones gestionadas del runtime requieren esta calificación. La calificación completa del runtime no es un requisito previo para la publicación en npm.

La aceptación del runtime también cubre el contrato de admisión de la instalación de destino:

1. La admisión remota de lanzamientos utiliza el protocolo verificado del propietario residente y el destino exacto de Node que usará esa instalación. Una aplicación congelada es dueña de su SDK; la igualdad con el commit de Git del propietario no es un contrato de compatibilidad. La falta de identidad, un protocolo de propietario no soportado, un cierre incompleto o un destino diferente deben rechazar la entrega. Consulte [admisión de lanzamientos](./releases.md).
2. Las comprobaciones del compilador y del linter cubren el código de producción y todos los fixtures de prueba. Las pruebas del servidor de Omnitron heredan sus opciones estrictas de backend; las pruebas de Console usan su configuración de navegador. Ambas forman parte de la comprobación habitual de tipos del espacio de trabajo.
3. La calificación nativa entrega una aplicación compilada con el SDK candidato a través del propietario de ejecución anterior, verifica su grafo de dependencias privado, reutiliza la instalación verificada y restaura la aplicación retenida. Una versión coincidente del controlador por sí sola no es prueba de compatibilidad de la aplicación. Registre la aceptación de CLI y Console por separado de los fixtures aislados.

No reutilice un resultado exitoso de un commit anterior como prueba para el seleccionado. La preparación y la publicación no activan la flota. Cualquier pausa en vivo necesaria requiere primero un plan explícito de transición, verificación y reversión.

Para una exportación del SDK por parte de un mantenedor, ejecute la puerta de reproducibilidad desde el repositorio de origen:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Este comando independiente ejecuta la instalación congelada habitual y la compilación completa en dos copias de trabajo independientes, y luego compara tanto el runtime sellado como cada archivo de paquete normalizado. Una salida exitosa contiene `runtime/`, `sdk/framework-manifest.json`, los archivos del SDK y `QUALIFICATION.json`. Trate el comprobante de calificación como el marcador de finalización; un directorio parcial no es una exportación aceptada. Sin `--revision`, el commit seleccionado es `HEAD`.

El [flujo de trabajo de lanzamiento para mantenedores](../community/contributing.md#release-process) reutiliza la preparación aceptada como la primera compilación de reproducibilidad, mientras que el comando independiente genera ambas desde cero. Exporte desde los archivos verificados. Un estado limpio de Git no convierte un directorio de compilación existente en canónico: la publicación de Console conserva recursos anteriores con hash para que las pestañas abiertas puedan seguir cargando sus fragmentos. Esas generaciones servidas no pertenecen a un nuevo archivo del SDK. No reemplace los archivos sellados de preparación con un empaquetado posterior de una copia de trabajo.

## Invariantes {#invariants}

- Un proyecto posee múltiples entornos/stacks; una asignación identifica su proyecto, stack, carga de trabajo, revisión y encarnación de nodo. Los nombres visibles y las direcciones de red no establecen la propiedad.
- Kysera es responsable de las primitivas de base de datos y la maquinaria de migración; Titan proporciona ciclo de vida reutilizable, políticas, contratos e integración; Omnitron es responsable de la intención y las operaciones de infraestructura. Xec se encarga de la ejecución y SSH; Prism se encarga de la interacción reutilizable.
- CLI, Console y los agentes utilizan los mismos contratos del servidor, permisos, diario de operaciones y motivos de diagnóstico. Los clientes nunca deciden si una operación es segura.
- Cada mutación se admite frente a la autoridad actual y los recursos exactos. Un tiempo de espera agotado significa un resultado desconocido hasta su conciliación, no un éxito ni un permiso para reintentar.
- Las aplicaciones en ejecución, los experimentos fijados, los datos y la evidencia histórica sobreviven a las actualizaciones de desarrollo y del backend. El reemplazo del propietario del proceso requiere un plan revisado de pausa y reversión. Las compilaciones desde el código fuente usan salidas aisladas.
- Las características opcionales siguen siendo importables de forma independiente. Un daemon básico no requiere un SDK de agentes, un editor de navegador, una cuenta en la nube ni un servicio de consenso.

## Puertas de entrega ordenadas {#ordered-delivery-gates}

| Puerta | Límite de implementación y arquitectura | Evidencia de aceptación | Depende de |
| --- | --- | --- | --- |
| G00 — Línea base | Inventariar revisiones de código fuente, artefactos activos, propietarios, PIDs/horas de inicio de aplicaciones, esquema de base de datos, recibos de replicación y entorno de experimentos fijado. Establecer un entorno de pruebas aislado reproducible y fixtures de fallos. | Inventario previo y posterior, artefactos de reversión inmutables, sin reemplazo de dependencias en vivo durante el desarrollo. | — |
| G01 — Autoridad del clúster | Eliminar la autoridad de elección anónima; vincular la identidad de máquina a las operaciones permitidas. Reemplazar las suposiciones de liderazgo volátil por coordinación duradera, semántica explícita de fallos y aislamiento (fencing). Rechazar la publicación insegura en red con credenciales de administrador preconfiguradas. Indicar exactamente qué disponibilidad de base de datos/coordinación requiere el clúster. | Pruebas de identidad falsificada, repetición (replay), época obsoleta, reinicio, controladores concurrentes, partición, pérdida de base de datos y respuesta retrasada. No se admite liderazgo ni efecto con autoridad incierta. | G00 |
| G02 — Ciclo de vida del stack | Detención confirmada por el nodo con propiedad exacta de proyecto/stack/asignación, serialización e identidad de operación duradera. Preservar la observación remota y la infraestructura ante fallos parciales. Gestionar reintentos, respuestas perdidas, nodos inaccesibles e identidades de despliegue heredadas sin detener otro stack. | Pruebas multinodo con un nodo inaccesible, fallo de detención, encarnación obsoleta, reinicio del controlador y solicitud repetida. La CLI y Console coinciden en resultados detenidos, parciales y desconocidos. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` posee la implementación revisada del protocolo derivada de `ssh2`, su atribución MIT, contratos de cliente, SFTP y concesiones (leases) de conexión. Xec Core adapta ese paquete a la ejecución de comandos; las aplicaciones no añaden otro cliente SSH ni política de protocolo. Auditar defectos de upstream y del fork propio; verificar confianza, streaming, PTY/redimensionamiento, reenvío, cancelación y plazos límite (deadlines). Los tipos públicos y el protocolo deben instalarse y funcionar desde los mismos archivos empaquetados. | Fixtures independientes de interoperabilidad con OpenSSH; autenticación por contraseña/clave/agente; discrepancia de clave de host; transferencia Unicode/binaria; canales paralelos; contrapresión (backpressure); transferencia interrumpida; cierre limpio de túneles; sin fuga de procesos, descriptores ni secretos. Las comprobaciones de límites de dependencias distinguen importaciones directas de entradas transitivas del archivo de bloqueo. Reproducir reportes relevantes de upstream y registrar mitigaciones. | G00; G02 antes de la activación de flota |
| G04 — Política de acceso compartida | Completar concesiones con ámbito de recurso, roles personalizados, denegación explícita, límites máximos de delegación, revocación de sesión y suspensión de cuenta en la capa de políticas compartida. Separar identidades humanas, de servicio y de agente; las credenciales privilegiadas de máquina no pueden convertirse en delegación de usuario. Diseñar MFA/SSO como adaptadores de identidad opcionales con registro y recuperación probados. | Misma matriz de permitir/denegar a través de HTTP, Netron, CLI y Console; aislamiento entre proyectos; revocación en vivo; pruebas de escalada de privilegios y sesiones obsoletas; pruebas de integración de aplicaciones. | G01 |
| G05 — Transacción de publicación | Descubrir todos los espacios de trabajo publicables; validar exportaciones y orden de dependencias. Hacer que el simulacro (dry-run) sea de solo lectura, las etiquetas de prelanzamiento sean correctas, los cambios de git estén acotados, el envío (push) de etiquetas sea exacto y la publicación parcial sea reanudable sin sobrescribir versiones publicadas. Reparar puntos de entrada de publicación faltantes. | Registro aislado (sandbox) y remotos de git que cubran publicación interrumpida, versión existente, etiqueta divergente, árbol de trabajo con cambios pendientes, reejecución y prelanzamiento; el inventario de paquetes no tiene omisiones. La publicación sigue siendo una acción separada del operador. | G00 |
| G06 — Integración con el registro | Publicar artefactos verificados de Xec/Kysera, consumir versiones del registro en los manifiestos de Omnitron y de las aplicaciones, y eliminar rutas de repositorios hermanos o anulaciones de proveedor (vendor overrides) en tiempo de publicación. Preservar los espacios de trabajo de desarrollo intencionales como un modo explícito. Mantener las migraciones accesibles mediante la fachada de Omnitron. | Instalación, compilación y pruebas limpias desde archivos tarball con los repositorios hermanos no disponibles; los manifiestos y archivos de bloqueo coinciden; comprobaciones de cierre en tiempo de ejecución y migraciones para cada aplicación. | G03, G04, G05 |
| G07 — Puertas de calidad obligatorias | Reparar errores de lint y tipos, fixtures obsoletos y comandos de prueba que ocultan fallos. Exigir lint, compilador, pruebas significativas unitarias/de integración/de seguridad, exportaciones de paquetes, documentación y comprobaciones de instalación limpia en CI. Aislar los fixtures de servicio y preservar el fallo original durante la limpieza. | Las pruebas en rojo hacen fallar la CI; los fixtures requeridos no disponibles fallan con claridad; la matriz de Node y plataformas soportadas pasa; el sitio web se compila con comprobaciones de enlaces y contenido. | G01–G06; ampliar para cada puerta posterior |
| G08 — Diagnósticos duraderos | Completar confirmaciones de registros, métricas y auditoría, colas acotadas, señalización de fallos y presupuestos de consulta. Preservar marcas de tiempo exactas y límites multilínea, identidades de deduplicación y brechas históricas explícitas. Añadir cursores reanudables y un adaptador de notificaciones de Titan con entrega duradera, reintentos y visibilidad de mensajes fallidos (dead-letter). | Pruebas de caída, tiempo de espera agotado, repetición y carga; conciliación entre origen y base de datos; comportamiento acotado de memoria y almacenamiento; códigos de diagnóstico idénticos en CLI y Console. Los efectos sensibles tienen evidencia de auditoría duradera o son rechazados. | G01, G02, G04 |
| G09 — Topología canónica | Completar los modelos de entorno, asignación, vinculación de recursos y rutas, incluidos Docker, bare-metal, multinodo y contratos aislados de servicio entre proyectos. Ampliar el editor de topología y el modelo de lectura existentes; no introducir un registro de proyectos paralelo. | Configuración portátil de ida y vuelta; propiedad inequívoca; aristas de dependencia a partir de evidencia declarada y observada; distinción entre evidencia obsoleta y faltante; editor accesible en tamaños estrechos y anchos. | G02, G04, G08 |
| G10 — Operaciones duraderas y recuperación | Reutilizar un único ciclo de vida persistido de plan/admisión/ejecución/verificación para despliegue, migración, reemplazo y escalado. Añadir aislamiento (fencing) de encarnación de nodo, reservas de capacidad, dominios de fallo, grupos de reserva, presupuestos de disponibilidad y compensación. La recuperación con estado requiere un contrato de datos y aislamiento específico del proveedor. | Caída del controlador en cada transición; entrega duplicada; pérdida de nodo; capacidad agotada; propietario obsoleto; reemplazo seguro sin estado; simulacros de recuperación con estado y reversión específicos del proveedor. Sin repetición ciega ni conmutación por error automática de datos. | G01, G02, G08, G09 |
| G11 — Automatización con Xec | Almacenar revisiones ejecutables y entradas inmutables, exponer validación/progreso/salida y añadir programación duradera y admisión de webhooks. Separar el trabajo reiniciable de los efectos que requieren conciliación. La ejecución no confiable utiliza un límite de aislamiento real con presupuestos de recursos y secretos. | Paridad entre CLI y Console; rechazo de manipulación de artefactos; comportamiento de cancelación y reinicio; deduplicación de disparadores; límites de escape de sandbox; salida y consumo de recursos acotados. | G03, G04, G08, G10 |
| G12 — Adaptadores de agente | Los adaptadores opcionales de SDK de proveedor utilizan las mismas identidades delegadas y contratos de operación revisados. Admitir el análisis de registros, métricas, topología y alertas antes de la ejecución privilegiada. Resolver la autenticación de suscripción/API a partir de contratos de proveedor soportados, sin heredar tokens de administrador. | Aplicación en el servidor por herramienta, recurso, tiempo y presupuesto; las concesiones revocadas detienen los efectos posteriores; aprobación exacta del plan; auditoría reproducible; sin omisión arbitraria hacia terminal. | G04, G08, G10, G11 |
| G13 — Archivos y terminal | Preservar el modelo dual/multipanel mientras se añaden flujos eficientes de transferencia con Netron, copias reanudables de nodo a nodo, comprobaciones de conflicto/versión, vistas previas acotadas y edición segura. Completar la retroalimentación del ciclo de vida SSH y la recuperación/reenganche de sesiones explícitamente autorizada. | Copia y edición en nodo real con cambios de permisos, cancelación, reconexión, transferencia parcial y edición concurrente; pruebas de escape de rutas/enlaces simbólicos; propiedad y expiración de sesión; verificación con teclado y tamaños móviles. | G03, G04, G08 |
| G14 — Consistencia de producto de Console | Aplicar un único modelo de interacción de Prism a navegación, tablas, filtros, menús, diálogos, registros, topología, métricas, archivos y SSH. La confirmación inmediata, el progreso de operación, reintento/cancelación y los errores accionables comparten estado del backend. Limitar los comandos de teclado sin atrapar el foco; exponer atajos fáciles de descubrir. Reducir los paquetes iniciales (bundles) según límites de capacidad. | Flujos en navegador para ámbito de administrador/operador/lector/personalizado, uso exclusivo con teclado, restauración de foco, etiquetas para lectores de pantalla, viewports estrechos/anchos, reconexión y operaciones lentas o fallidas; presupuestos medidos de paquete y renderizado. | G02, G04, G08–G13 |
| G15 — Aceptación coordinada | Compilar candidatos sellados, verificar la expansión y reversión de migraciones, activar el backend sin cambiar los propietarios de aplicaciones cuando sea posible y luego validar las aplicaciones y las interfaces públicas. Publicar documentación completa de paquetes/API/operaciones y notas de versión indicando con exactitud los límites restantes. | Suite completa de instalación limpia, compilación del sitio web, comprobaciones de roles/SSH/archivos/despliegue mediante CLI y Console reales, identidades estables de aplicación, conciliación de replicación y recibos, y artefactos de experimentos protegidos sin cambios. | G00–G14 |

G05 puede prepararse mientras no haya cambios activos de tiempo de ejecución pendientes. G07 crece con cada
puerta implementada; no se pospone hasta el final. El progreso avanza mediante commits pequeños y
revisables. Las versiones de paquetes se convierten en candidatas a publicación solo después de que su
tiempo de ejecución, tipos públicos y artefactos empaquetados superen los mismos contratos. La compatibilidad del SDK
también exige una actualización y reversión de la aplicación a través del mismo propietario residente,
incluida una instalación de desarrollo cuya ruta de arranque permanezca sin cambios. Registre
la capacidad del propietario `applicationRuntimeResolution: 1` por separado de la versión del
backend. El inicio con un propietario nuevo y las importaciones en una shell nueva no califican esa transición.

## Contrato de activación y reversión {#activation-and-rollback-contract}

Cada registro de activación indica los resúmenes (digests) actual y candidato, los procesos afectados,
los cambios de configuración o esquema, los comandos exactos, el plazo límite de disponibilidad, las sondas de aceptación,
el detonante de reversión y los comandos de reversión. Realice copias de seguridad antes del cambio y verifique el
artefacto de reversión antes de solicitar una pausa. No trate un traspaso exclusivo del backend como
permiso para reemplazar un propietario de ejecución ni reiniciar aplicaciones.

Los cambios aditivos compatibles en el esquema permanecen aplicados durante una reversión de binarios; la reversión destructiva
del esquema requiere una decisión independiente de recuperación de datos. Verifique los binarios antiguos
y nuevos soportados frente al esquema ampliado. Para cambios remotos del ciclo de vida, mantenga
disponibles la observación y la recuperación incluso si un nodo no puede confirmar un efecto.

El registro de publicación debe distinguir entre fallos, espera de disponibilidad del dominio y
evidencia no disponible. No debe declarar éxito a partir de un indicador verde de proceso,
ocultar una advertencia debilitando su umbral ni inferir que un proceso inaccesible se ha
detenido. Las identidades de experimentos existentes y las brechas históricas permanecen intactas.

### Desplegar un grupo de cambios {#roll-out-a-group-of-changes}

Seleccione un único commit fuente limpio para el lote y espere a su ejecución de CI. Compile para
cada combinación de sistema operativo, arquitectura y entorno de ejecución de Node de destino. Registre por separado la revisión actual del backend,
del propietario de procesos y de Console, junto con la identidad y el estado de salud de la aplicación.
Un traspaso de backend puede avanzar el controlador mientras el propietario existente continúa ejecutando las aplicaciones.

Actualice primero un nodo de prueba. Antes de pasar al siguiente nodo, compruebe el RPC autenticado,
el avance de las confirmaciones de replicación, la entrega de un registro de log reciente y
el estado de salud de la aplicación frente a la línea base. En un controlador que sirva Console,
verifique también la versión de los activos publicados y ejercite la interfaz de usuario afectada. Si una nueva
funcionalidad requiere un propietario diferente o un reinicio de Console, documente los procesos
afectados, los criterios de detención, el artefacto de reversión y el presupuesto de recuperación antes de abrir
esa ventana. Registre la última revisión aceptada para cada componente y nodo.

## Contrato de documentación {#documentation-contract}

Actualice la documentación de la capa propietaria junto con el código: Xec para ejecución,
Kysera para primitivas de base de datos, Titan para integración reutilizable, Omnitron para
operaciones y Console, y los repositorios de aplicaciones para comportamiento específico del dominio.
Proporcione primero una ruta de trabajo corta y luego configuración, semántica de fallos y recuperación,
permisos y ejemplos. La documentación pública del framework utiliza proyectos de muestra
genéricos; los detalles de despliegue privado pertenecen a la evidencia del operador fuera del paquete.

La arquitectura detallada permanece en [Plano de control resiliente](./resilient-control-plane.md).
Este plan proporciona el orden de entrega y las puertas de aceptación, no una arquitectura en competencia.


## Evidencia de implementación actual {#current-implementation-evidence}

CI compara los artefactos de lanzamiento de dos copias de trabajo independientes. Omnitron 0.4.13
utiliza los contratos publicados de Xec 0.13.2 para la inspección y terminación duradera de
recursos de ejecución, la producción de lanzamientos retenidos y la API independiente `@xec-sh/ssh`.
El archivo de bloqueo confirmado registra las versiones resueltas y su integridad. La preparación de
lanzamientos verifica tanto las declaraciones como las versiones instaladas antes de cambiar
versiones o compilar. La calificación comprueba los archivos empaquetados reales y el grafo de
dependencias instalado; el recibo de un lanzamiento anterior no califica a un candidato modificado.
La ruta de entrega en npm es:

1. Publicar y verificar los paquetes de Xec que suministran esos contratos.
2. Generar el archivo de bloqueo real del registro y verificar una instalación congelada de Omnitron.
   Los alias de código fuente utilizados en pruebas aisladas no satisfacen esta puerta.
3. Preparar el lote de archivos empaquetados sellados de Omnitron y verificar sus consumidores exactos de npm.
   Publicar solo después de que se confirmen la aceptación, la limpieza y los recibos canónicos.
4. Calificar a los consumidores de documentación frente a las versiones publicadas de Lumen y Prism.

Antes de actualizar un entorno de ejecución gestionado, complete por separado la comparación de compilación
independiente, CI y la transición/reversión nativa en las versiones de Node seleccionadas.
Reutilice la evidencia únicamente a través del contrato de identidad de entrada verificado de la receta y luego
aplique el plan revisado de transición y reversión de la instalación. La calificación puede ejecutarse
en paralelo con la entrega en npm; la publicación no certifica que haya pasado.

Estos son requisitos de dependencia y aceptación, no una afirmación en vivo de que un candidato
seleccionado esté publicado, calificado para cambios en el entorno de ejecución o activo.

Ejecute `pnpm audit --audit-level low` para comprobar las dependencias de ejecución y desarrollo,
y `pnpm check:packages` para verificar cada exportación pública dentro de los archivos empaquetados.
Además, CI y la preparación de lanzamientos instalan los archivos empaquetados reales en un consumidor
npm independiente y auditan sus dependencias de producción: las anulaciones del espacio de trabajo no protegen
a un consumidor publicado. KB publica su árbol de dependencias de extracción probado utilizando dependencias
agrupadas estándar de npm. La admisión del framework verifica la identidad, los archivos y las aristas de
dependencia declaradas de cada paquete incluido, tanto en la instalación de npm como después de materializar
el grafo portátil de la aplicación. Los paquetes agrupados no declarados, los archivos alterados, las dependencias
faltantes y los enlaces de archivo siguen siendo motivos de rechazo.
Cada destino aún necesita su propia identidad de tiempo de ejecución, evidencia de lanzamiento y registro de despliegue.

G09 y G14 incluyen una verificación en Chromium del componente de topología de producción y su
worker de enrutamiento. Ejecute `pnpm --filter @omnitron/console test:browser` después de instalar
Playwright Chromium. El fixture ejercita servicios compartidos a 320, 768 y 1440 píxeles CSS.
Todos los enlaces declarados deben renderizarse, los límites del panel y del inspector deben encajar, y
las posiciones cambiadas con el puntero o el teclado deben sobrevivir a la recarga. En una instalación en
ejecución, compare también el número de enlaces renderizados con el inventario y abra una conexión para
inspeccionar su evidencia. Consulte los [controles de topología](./console.md#topology).

Para la [Vista del sistema](./console.md#system), lea una instantánea reciente en cada nodo
informante y luego compare su nombre de host y PID del daemon con el mismo destino seleccionado a través
del controlador en CLI y Console. CI verifica que una identidad de máquina pueda informar su propio
host y no pueda usar el método orientado al usuario para retransmitir una solicitud a un tercer nodo.

Las pruebas de aceptación HTTP del daemon ejercitan la disponibilidad y preparación públicas, los errores de autenticación para los cinco RPC de salud detallados y el acceso de lectura humano y de máquina. Las pruebas de replicación utilizan un par TCP real que expone una bandeja de salida desprotegida y verifican que el controlador la rechace. El acuse de recibo exclusivo de máquina y la conciliación administrativa tienen pruebas separadas. Las pruebas de recuperación de WAL incluyen acuses de recibo perdidos, respuestas parciales, errores de disco y desalojo por capacidad.

G05 utiliza las operaciones de lanzamiento de Xec para el descubrimiento del espacio de trabajo, la preparación de
archivos empaquetados inmutables, la verificación de etiquetas y la conciliación del registro. CI ensaya una
publicación interrumpida, una reanudación, un resumen criptográfico en conflicto, un canal RC y una etiqueta
no relacionada frente a endpoints aislados de Git y npm. Consulte el
[procedimiento de lanzamiento para mantenedores](../community/contributing.md#release-process).

G01 y G02 implementan la admisión firmada de destinatarios para detenciones de pilas gestionadas y la recuperación de lanzamientos de aplicaciones retenidos. PostgreSQL
identifica al líder actual y SQLite retiene el epoch más alto de cada destinatario.
La prueba de toma de control transfiere el liderazgo después del paso de la aplicación y verifica que
el controlador anterior no pueda retirar la infraestructura, incluso después de recrear el
destinatario. Los métodos del protocolo de nodo requieren una identidad de máquina. La transferencia de liderazgo
requiere un administrador. CLI y Console muestran el nodo, el epoch y el resultado del recibo.
La aceptación de recuperación transfiere un arrendamiento real de PostgreSQL entre lanzamientos consecutivos de aplicaciones y verifica que el controlador anterior no pueda despachar el siguiente. Las pruebas del propietario ejercitan procesos reales y evidencia de lanzamiento. La activación de la flota y la aceptación en vivo de extremo a extremo son puertas separadas. Las asignaciones anteriores
requieren evidencia de propiedad explícita. El aprovisionamiento, el enrutamiento y la recuperación con estado
aún necesitan cercado específico por operación.

El candidato Xec 0.13 de G03 traslada la implementación del protocolo a `@xec-sh/ssh`.
Es una bifurcación propia derivada de `ssh2`, con la atribución MIT original;
no es un protocolo SSH recién inventado. El paquete es propietario de la autenticación,
verificación de host, canales, SFTP, reenvío y arrendamientos de conexión. Core es propietario
de la adaptación de ejecución y asigna los fallos remotos a su contrato de resultado común.
Las aplicaciones SSH directas importan el paquete compartido; la automatización de Omnitron utiliza
el adaptador de Core y su controlador de terminal utiliza `SSHClient`.

La política de confianza y autenticación forma parte de la identidad de conexión. Una conexión
agrupada revalida la confianza antes de un nuevo préstamo; un rechazo de confianza impide nuevo
trabajo sin terminar silenciosamente otro arrendamiento activo. La comprobación estricta de host
es el valor predeterminado. Los comandos, los escuchadores reenviados y las transferencias conservan sus propios
límites de solicitud y cancelación. Después de despachar un comando, la pérdida de transporte
puede dejar su resultado desconocido; la cancelación no es prueba de que el proceso remoto
se haya detenido y nunca autoriza la repetición automática. Los túneles activos conservan sus arrendamientos
a través de plazos de inactividad y de vida útil. La limpieza normal se reanuda después de la liberación, y
los errores de limpieza siguen siendo observables para el propietario.

Las pruebas de par independiente y de artefactos instalados del paquete cubren paquetes
malformados, desbordamiento de la ventana de recepción, escrituras en búfer durante el cierre del canal, escrituras
ChaCha anidadas, manejo de respuestas y cierre de SFTP, autenticación, confianza en claves de host
y limpieza acotada. El éxito de las pruebas en código fuente es evidencia para esas entradas de origen;
no establece la aceptación de los futuros archivos empaquetados de npm. G03 y G06 requieren
las mismas pruebas e importaciones públicas de consumidores frente al cierre seleccionado de paquetes Core/SSH,
sin ningún alias de origen hermano que suministre un contrato faltante. Después de la
activación, registre la versión en ejecución y repita las comprobaciones de rol, clave de host y sesión
a través de CLI y Console en los nodos de destino.
