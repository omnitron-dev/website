---
id: "es/omnitron/release-readiness"
slug: "/es/docs/omnitron/release-readiness"
title: "Preparación para el lanzamiento"
description: "Plan ordenado de implementación y aceptación para el plano de control, la ejecución, la seguridad, Console y las integraciones de paquetes."
locale: "es"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "22e9a2bc4f33007d"
---

# Preparación para el lanzamiento {#release-readiness}

Esta página define las puertas de implementación y aceptación. No es un informe
de estado de lanzamiento en vivo. Cada puerta requiere código, pruebas adversarias,
documentación y verificación empaquetada. La activación de una instalación necesita
su propio registro revisado. Realice un seguimiento por separado de **implementado**,
**verificado** y **activado**: una prueba de código fuente que pasa no demuestra
que la flota en ejecución haya recibido una corrección. Utilice el recibo de
calificación del candidato y el estado de cada instalación para tomar esas decisiones.

El alcance incluye los bloqueadores de lanzamiento conocidos y las limitaciones
del producto identificadas previamente. No posponga silenciosamente un elemento
renombrándolo como una característica de hoja de ruta. Si una dependencia externa
impide su finalización, registre la dependencia exacta y mantenga la capacidad
no disponible o explícitamente limitada hasta que pasen sus criterios de aceptación.

## Calificación final de npm {#final-npm-qualification}

Congele un commit de origen y prepare su lote exacto de archivos. Compruebe los
recibos con `--status`. Reserve `--finish` para el [publicador autorizado](../community/contributing.md#release-process) en el registro de Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Las transferencias públicas de GitHub Actions aplican un límite de archivo nativo
de `160 MiB` de manera uniforme tanto en la verificación previa como en la selección
de descargas. Para la calificación de lanzamientos, `xec update qualify`,
`xec update fetch` y `xec host-operator`, los archivos `>= 8 MiB` se descargan
en rangos de bytes paralelos de `1 MiB` entre hasta `6` trabajadores concurrentes
(tiempo de espera por solicitud de `300 s`). En la primera pasada, una vez que `5`
(`width - 1`) rangos se estancan y quedan diferidos, el despachador reintenta
esos rangos estancados antes de que la transferencia se degrade a un único trabajador
serializando la cola; los rangos verificados permanecen en memoria, la concurrencia
se reduce a la mitad hasta `2` entre reintentos ante errores transitorios `GET failed`,
y un único rango aislado se divide en dos subrangos sin repetir las descargas verificadas.
Los archivos pequeños (`< 8 MiB`) y las restauraciones de CI utilizan una sola solicitud
GET nativa acotada de ZIP regida por el plazo total de transferencia más un temporizador
de vigilancia de inactividad de 5 minutos (`300 s`) (que informa del progreso cada
`16 MiB`, rechaza cuerpos parciales y reintenta mediante rangos dentro del mismo plazo
solo si el fallo ocurre antes de que llegue ningún byte tras volver a verificar la
selección del artefacto). `xec host-operator` escribe el progreso de la transferencia
en `stderr` y mantiene su recibo JSON en `stdout`. Pase `--native-archive <file>` en
`xec update fetch` o `xec host-operator` para reutilizar un ZIP privado verificado
tras una transferencia fallida (volviendo a comprobar de forma independiente el ID
de ejecución y el SHA-256). Los trabajos de CI fallidos se informan explícitamente
durante la preparación del archivo, y el receptor verifica el SHA-256 completo del
ZIP y la lista de archivos permitidos planificada exacta antes de escribir archivos
`0600` en el área de preparación `0700`.

La preparación compila y empaqueta una vez, y luego retiene los archivos antes de
comprobar tres consumidores de npm independientes: el entorno de ejecución mínimo,
todos los paquetes públicos juntos y Lumen por sí solo. Cada uno verifica las
identidades de los archivos instalados y ejecuta una auditoría; el consumidor de
Lumen también comprueba el comportamiento de SSR, MCP y navegador. `release.json` se
escribe solo después de que la aceptación y la limpieza tengan éxito. Un consumidor
rechazado puede reintentar la aceptación contra el mismo productor y los mismos bytes
de archivo; las entradas modificadas o los archivos dañados rechazan la reutilización.

`--status` y la publicación verifican el inventario de archivos aceptado, los recibos
canónicos del productor y de aceptación, el commit de origen, la receta, la política
y el archivo de bloqueo de dependencias. La publicación no repite compilaciones,
comprobaciones de consumidores ni el cálculo de hashes del árbol de ejecución. El
proceso de publicación puede utilizar una versión de Node o un entorno diferente al
del productor registrado. La falta de aceptación, una limpieza incompleta o una
evidencia modificada bloquean la publicación.

La calificación del entorno de ejecución es una operación independiente:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Verifica la preparación aceptada como la primera compilación limpia, realiza una
segunda compilación independiente y exige CI además de transición/reversión nativa
en las versiones de Node configuradas. La comparación, la CI y la calificación nativa
se ejecutan concurrentemente y conservan su propia evidencia por etapa. Una etapa
fallida o no disponible permanece como fallida o no disponible; la aceptación de npm
no la sustituye. Las actualizaciones gestionadas del entorno de ejecución requieren
esta calificación. La calificación completa del entorno de ejecución no es un
requisito previo para la publicación en npm.

La aceptación del entorno de ejecución también cubre el contrato de admisión de la
instalación de destino:

1. La admisión remota de lanzamientos utiliza el protocolo verificado del propietario
   residente y el destino exacto de Node que utilizará esa instalación. Una aplicación
   congelada es dueña de su SDK; la igualdad con el commit de Git del propietario no
   es un contrato de compatibilidad. La falta de identidad, un protocolo de propietario
   no compatible, un cierre incompleto o un destino diferente deben rechazar la entrega.
   Consulte [admisión de lanzamientos](./releases.md).
2. Las comprobaciones del compilador y del linter cubren el código de producción y
   todos los fixtures de prueba. Las pruebas de servidor de Omnitron heredan sus
   opciones estrictas de backend; las pruebas de Console utilizan su configuración de
   navegador. Ambas pertenecen a la comprobación de tipos normal del espacio de trabajo.
3. La calificación nativa entrega una aplicación compilada con el SDK candidato a
   través del propietario de ejecución anterior, verifica su grafo de dependencias
   privado, reutiliza la instalación verificada y restaura la aplicación retenida.
   Una versión coincidente del controlador por sí sola no es prueba de compatibilidad
   de la aplicación. Registre la aceptación de la CLI y de Console por separado de
   los fixtures aislados.

No reutilice un resultado aprobado de un commit anterior como prueba para el
seleccionado. La preparación y la publicación no activan la flota. Cualquier pausa
en vivo necesaria requiere primero un plan explícito de transición, verificación y
reversión.

Para una exportación de SDK para mantenedores, ejecute la puerta de reproducibilidad
desde el repositorio de origen:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Este comando independiente ejecuta la instalación congelada ordinaria y la compilación
completa en dos copias de trabajo independientes, y luego compara tanto el entorno
de ejecución sellado como cada archivo de paquete normalizado. Una salida exitosa
contiene `runtime/`, `sdk/framework-manifest.json`, los archivos del SDK y
`QUALIFICATION.json`. Trate el recibo de calificación como el marcador de finalización;
un directorio parcial no es una exportación aceptada. Sin `--revision`, el commit
seleccionado es `HEAD`.

El [flujo de trabajo de lanzamiento para mantenedores](../community/contributing.md#release-process)
reutiliza la preparación aceptada como la primera compilación de reproducibilidad,
mientras que el comando independiente realiza ambas desde cero. Exporte desde los
archivos verificados. Un estado limpio de Git no hace canónico un directorio de
compilación existente: la publicación de Console conserva activos con hash más
antiguos para que las pestañas abiertas puedan seguir cargando sus fragmentos. Esas
generaciones servidas no pertenecen a un nuevo archivo de SDK. No reemplace los
archivos de preparación sellados con un empaquetado posterior de una copia de
trabajo en curso.

## Invariantes {#invariants}

- Un proyecto posee múltiples entornos/pilas; una asignación identifica su proyecto,
  pila, carga de trabajo, revisión y encarnación de nodo. Los nombres visibles y las
  direcciones de red no establecen la propiedad.
- Kysera posee las primitivas de base de datos y la maquinaria de migración; Titan
  proporciona ciclo de vida, políticas, contratos e integración reutilizables; Omnitron
  posee la intención y las operaciones de infraestructura. Xec posee la ejecución y
  SSH; Prism posee la interacción reutilizable.
- La CLI, Console y los agentes utilizan los mismos contratos de servidor, permisos,
  diario de operaciones y motivos de diagnóstico. Los clientes nunca deciden si
  una operación es segura.
- Cada mutación se admite frente a la autoridad actual y los recursos exactos. Un
  tiempo de espera agotado significa un resultado desconocido hasta que se reconcilie,
  no éxito ni permiso para reintentar.
- Las aplicaciones en ejecución, los experimentos fijados, los datos y la evidencia
  histórica sobreviven al desarrollo y a las actualizaciones del backend. El reemplazo
  del propietario de procesos requiere un plan de pausa y reversión revisado. Las
  compilaciones de origen utilizan salidas aisladas.
- Las características opcionales siguen siendo importables de forma independiente.
  Un demonio básico no requiere un SDK de agente, un editor de navegador, una cuenta
  en la nube ni un servicio de consenso.

## Puertas de entrega ordenadas {#ordered-delivery-gates}

| Puerta | Límite de implementación y arquitectura | Evidencia de aceptación | Depende de |
| --- | --- | --- | --- |
| G00 — Línea base | Inventariar revisiones de código fuente, artefactos activos, propietarios, PID/tiempos de inicio de aplicaciones, esquema de base de datos, recibos de replicación y entorno de experimentos fijado. Establecer un entorno de pruebas aislado y repetible, además de fixtures de fallos. | Inventario antes/después, artefactos de reversión inmutables y sin reemplazo de dependencias en vivo durante el desarrollo. | — |
| G01 — Autoridad del clúster | Eliminar la autoridad de elección anónima; vincular la identidad de la máquina a las operaciones permitidas. Reemplazar las suposiciones de liderazgo volátil por coordinación durable, semántica de fallos explícita y cercado (fencing). Rechazar la publicación insegura en red con credenciales de administrador inicializadas por defecto. Indicar exactamente qué disponibilidad de base de datos y coordinación requiere el clúster. | Pruebas de identidad falsificada, repetición (replay), época obsoleta, reinicio, controladores concurrentes, partición, pérdida de base de datos y respuesta retrasada. No se admite ningún liderazgo ni efecto con autoridad incierta. | G00 |
| G02 — Ciclo de vida de stacks | Detención confirmada por el nodo con propiedad exacta de proyecto/stack/asignación, serialización e identidad durable de operación. Preservar la observación remota y la infraestructura ante fallos parciales. Manejar reintentos, respuestas perdidas, nodos inalcanzables e identidades de despliegue heredadas sin detener otro stack. | Pruebas multinodo con un nodo inalcanzable, fallo de detención, encarnación obsoleta, reinicio de controlador y solicitud repetida. CLI y Console coinciden en resultados detenidos, parciales y desconocidos. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` posee la implementación de protocolo revisada derivada de `ssh2`, su atribución MIT, contratos de cliente, SFTP y concesiones (leases) de conexión. Xec Core adapta ese paquete a la ejecución de comandos; las aplicaciones no añaden otro cliente SSH ni política de protocolo. Auditar defectos de upstream y del fork propio; verificar confianza, streaming, PTY/redimensionamiento, reenvío, cancelación y plazos límite. Los tipos públicos y el protocolo deben instalarse y funcionar desde los mismos archivos empaquetados. | Fixtures independientes de interoperabilidad con OpenSSH; autenticación por contraseña/clave/agente; discrepancia de clave de host; transferencia Unicode/binaria; canales paralelos; contrapresión; transferencia interrumpida; liberación de túneles; sin fuga de procesos, descriptores ni secretos. Las comprobaciones de límites de dependencias distinguen importaciones directas de entradas transitivas del lockfile. Reproducir reportes relevantes de upstream y registrar mitigaciones. | G00; G02 antes de activar la flota |
| G04 — Política de acceso compartida | Completar concesiones con ámbito de recurso, roles personalizados, denegación explícita, límites máximos de delegación, revocación de sesión y suspensión de cuenta en la capa de políticas compartida. Separar identidades humanas, de servicio y de agente; las credenciales de máquina privilegiadas no pueden convertirse en delegación de usuario. Diseñar MFA/SSO como adaptadores de identidad opcionales con registro y recuperación probados. | Misma matriz de permitir/denegar a través de HTTP, Netron, CLI y Console; aislamiento entre proyectos; revocación en vivo; pruebas de escalada de privilegios y sesión obsoleta; pruebas de integración de aplicaciones. | G01 |
| G05 — Transacción de lanzamiento | Descubrir todos los workspaces publicables; validar exportaciones y orden de dependencias. Hacer que dry-run sea de solo lectura, las etiquetas de prelanzamiento sean correctas, los cambios de git estén acotados, el push de etiquetas sea exacto y la publicación parcial sea reanudable sin sobrescribir versiones publicadas. Reparar puntos de entrada de publicación faltantes. | Registro sandbox y remotos de git que cubran publicación interrumpida, versión existente, etiqueta divergente, árbol de trabajo sucio, reejecución y prelanzamiento; el inventario de paquetes no tiene omisiones. La publicación sigue siendo una acción separada del operador. | G00 |
| G06 — Integración de registro | Lanzar artefactos verificados de Xec/Kysera, consumir versiones del registro en los manifiestos de Omnitron y de las aplicaciones, y eliminar rutas de repositorios hermanos y sobrescrituras vendor en tiempo de lanzamiento. Preservar los workspaces de desarrollo intencionados como un modo explícito. Mantener las migraciones accesibles a través de la fachada de Omnitron. | Instalación, compilación y pruebas limpias desde tarballs con repositorios hermanos no disponibles; los manifiestos y archivos lock coinciden; comprobaciones de cierre de tiempo de ejecución y migración para cada aplicación. | G03, G04, G05 |
| G07 — Puertas de calidad obligatorias | Reparar errores de lint/tipos, fixtures obsoletos y comandos de prueba que ocultan fallos. Exigir lint, compilador, pruebas unitarias/de integración/de seguridad significativas, exportaciones de paquetes, documentación y comprobaciones de instalación limpia en CI. Aislar fixtures de servicio y preservar el fallo original durante la limpieza. | Las pruebas en rojo hacen fallar el CI; los fixtures requeridos no disponibles fallan claramente; la matriz compatible de Node/plataformas pasa; el sitio web se compila con comprobaciones de enlaces y contenido. | G01–G06; ampliar para cada puerta posterior |
| G08 — Diagnósticos durables | Completar confirmaciones de logs/métricas/auditoría, colas acotadas, señalización de fallos y presupuestos de consulta. Preservar marcas de tiempo exactas, límites multilínea, identidades de deduplicación y brechas históricas explícitas. Añadir cursores reanudables y un adaptador de notificaciones de Titan con entrega durable, reintentos y visibilidad de mensajes fallidos (dead-letter). | Pruebas de caída/tiempo de espera/repetición/carga, conciliación desde la fuente hasta la base de datos, comportamiento acotado de memoria/almacenamiento, códigos de diagnóstico idénticos en CLI y Console. Los efectos sensibles tienen evidencia de auditoría durable o son rechazados. | G01, G02, G04 |
| G09 — Topología canónica | Completar modelos de entorno, asignación, vinculación de recursos y rutas, incluidos contratos de servicio para Docker, bare-metal, multinodo y entre proyectos aislados. Ampliar el editor de topología y el modelo de lectura existentes; no introducir un registro de proyectos paralelo. | Configuración portátil de ida y vuelta (round-trip); propiedad inequívoca; aristas de dependencia a partir de evidencia declarada y observada; distinción entre evidencia obsoleta y faltante; editor accesible en tamaños estrechos y anchos. | G02, G04, G08 |
| G10 — Operaciones durables y recuperación | Reutilizar un único ciclo de vida persistido de plan/admisión/ejecución/verificación para despliegue, migración, reemplazo y escalado. Añadir cercado por encarnación de nodo, reservas de capacidad, dominios de fallo, grupos de reserva, presupuestos de disponibilidad y compensación. La recuperación con estado requiere un contrato de datos y cercado específico del proveedor. | Caída del controlador en cada transición; entrega duplicada; pérdida de nodo; capacidad agotada; propietario obsoleto; reemplazo seguro sin estado; simulacros de recuperación con estado y reversión específicos del proveedor. Sin repetición ciega ni conmutación automática por error de datos. | G01, G02, G08, G09 |
| G11 — Automatización con Xec | Almacenar revisiones ejecutables y entradas inmutables, exponer validación/progreso/salida y añadir programación durable y admisión por webhooks. Separar el trabajo reiniciable de los efectos que requieren conciliación. La ejecución no confiable utiliza un límite de aislamiento real con presupuestos de recursos y secretos. | Paridad entre CLI y Console; rechazo de manipulación de artefactos; comportamiento de cancelación/reinicio; deduplicación de disparadores; límites de escape de sandbox; salida y consumo de recursos acotados. | G03, G04, G08, G10 |
| G12 — Adaptadores de agente | Los adaptadores opcionales de SDK de proveedores utilizan las mismas identidades delegadas y contratos de operación revisados. Soportar el análisis de logs, métricas, topología y alertas antes de la ejecución privilegiada. Resolver la autenticación por suscripción/API a partir de contratos de proveedor soportados, sin heredar tokens de administrador. | Aplicación por herramienta, recurso, tiempo y presupuesto en el servidor; las concesiones revocadas detienen efectos posteriores; aprobación exacta del plan; auditoría reproducible; sin omisión arbitraria mediante terminal. | G04, G08, G10, G11 |
| G13 — Archivos y terminal | Preservar el modelo dual/multipanel mientras se añaden flujos de transferencia eficientes con Netron, copias nodo a nodo reanudables, comprobaciones de conflicto/versión, vistas previas acotadas y edición segura. Completar la retroalimentación del ciclo de vida SSH y la recuperación/reincorporación de sesiones autorizada explícitamente. | Copia/edición en nodo real con cambios de permisos, cancelación, reconexión, transferencia parcial y edición concurrente; pruebas de escape de ruta/enlace simbólico; propiedad y expiración de sesión; verificación con teclado y tamaño móvil. | G03, G04, G08 |
| G14 — Consistencia del producto Console | Aplicar un único modelo de interacción de Prism a navegación, tablas, filtros, menús, diálogos, logs, topología, métricas, archivos y SSH. La confirmación inmediata, el progreso de operación, reintentar/cancelar y los errores accionables comparten estado del backend. Limitar los comandos de teclado sin atrapar el foco; exponer atajos descubribles. Reducir los paquetes iniciales según límites de capacidad. | Flujos de navegador para administrador/operador/visor/ámbito personalizado, uso exclusivo con teclado, restauración de foco, etiquetas para lectores de pantalla, viewports estrechos/anchos, reconexión y operaciones lentas o con fallos; presupuestos medidos de paquetes y renderizado. | G02, G04, G08–G13 |
| G15 — Aceptación coordinada | Compilar candidatos sellados, verificar expansión y reversión de migraciones, activar el backend sin cambiar los propietarios de aplicaciones cuando sea posible y luego validar aplicaciones e interfaces públicas. Publicar documentación completa de paquetes/API/operaciones y notas de lanzamiento indicando con exactitud los límites restantes. | Suite completa de instalación limpia, compilación del sitio web, comprobaciones de roles/SSH/archivos/despliegue mediante CLI y Console reales, identidades estables de aplicaciones, conciliación de replicación y recibos, artefactos de experimentos protegidos sin cambios. | G00–G14 |

G05 puede prepararse mientras no haya cambios activos de tiempo de ejecución pendientes. G07 crece con cada
puerta implementada; no se pospone hasta el final. El progreso avanza mediante commits pequeños y
revisables. Las versiones de paquetes pasan a ser candidatas de lanzamiento solo después de que su
tiempo de ejecución, tipos públicos y artefactos empaquetados superen los mismos contratos. La compatibilidad del SDK
también requiere una actualización y reversión de aplicación a través del mismo propietario residente,
incluida una instalación de desarrollo cuya ruta de arranque (bootstrap) permanece sin cambios. Registrar
la capacidad del propietario `applicationRuntimeResolution: 1` por separado de la versión del backend.
El arranque de un propietario nuevo y las importaciones en una shell nueva no califican esa transición.

## Contrato de activación y reversión {#activation-and-rollback-contract}

Cada registro de activación nombra los digests actual y candidato, los procesos afectados,
los cambios de configuración/esquema, los comandos exactos, el plazo límite de disponibilidad, las sondas de aceptación,
el disparador de reversión y los comandos de reversión. Tomar copias de seguridad antes del cambio y verificar el
artefacto de reversión antes de solicitar una pausa. No tratar un traspaso exclusivo del backend como
permiso para reemplazar un propietario de ejecución o reiniciar aplicaciones.

Los cambios de esquema aditivos compatibles permanecen en su lugar durante la reversión de binarios; la reversión
destructiva del esquema requiere una decisión de recuperación de datos separada. Verificar los binarios antiguos
y nuevos soportados frente al esquema ampliado. Para cambios remotos de ciclo de vida, mantener
disponibles la observación y la recuperación incluso si un nodo no puede confirmar un efecto.

El registro de lanzamiento debe distinguir fallos, espera de disponibilidad del dominio y
evidencia no disponible. No debe declarar éxito a partir de un indicador de proceso en verde,
ocultar una advertencia debilitando su umbral ni inferir que un proceso inalcanzable se ha
detenido. Las identidades de experimentos existentes y las brechas históricas permanecen intactas.

### Desplegar un grupo de cambios {#roll-out-a-group-of-changes}

Seleccionar un commit fuente limpio para el lote y esperar su ejecución de CI. Compilar para
cada sistema operativo, arquitectura y tiempo de ejecución de Node de destino. Registrar por separado las revisiones actuales del backend,
del propietario de procesos y de Console, junto con la identidad
y salud de la aplicación. Un traspaso del backend puede hacer avanzar el controlador mientras el propietario
existente continúa ejecutando las aplicaciones.

Actualizar primero un nodo de prueba. Antes de pasar al siguiente nodo, comprobar el
RPC autenticado, el avance de las confirmaciones de replicación, la entrega de un registro de log reciente y la
salud de la aplicación respecto a la línea base. En un controlador que sirve Console,
verificar también la versión de los recursos publicados y ejercitar la interfaz de usuario afectada. Si una nueva
funcionalidad requiere un propietario diferente o un reinicio de Console, documentar sus procesos afectados,
criterios de detención, artefacto de reversión y presupuesto de recuperación antes de abrir
esa ventana. Registrar la última revisión aceptada para cada componente y nodo.

## Contrato de documentación {#documentation-contract}

Actualiza la documentación de la capa propietaria junto con el código: Xec para la ejecución, Kysera para las primitivas de base de datos, Titan para la integración reutilizable, Omnitron para las operaciones y Console, y los repositorios de aplicaciones para el comportamiento específico del dominio.
Proporciona primero una ruta de trabajo corta y, a continuación, la configuración, la semántica de fallos y recuperación, los permisos y los ejemplos. La documentación pública del framework utiliza proyectos de ejemplo genéricos; los detalles de despliegue privados pertenecen a la evidencia del operador fuera del paquete.

La arquitectura detallada permanece en [Plano de control resiliente](./resilient-control-plane.md).
Este plan proporciona el orden de entrega y las puertas de aceptación, no una arquitectura alternativa.


## Evidencia de implementación actual {#current-implementation-evidence}

La CI compara los artefactos de publicación procedentes de dos copias de trabajo independientes. Omnitron 0.4.51 utiliza los contratos publicados de Xec `^0.13.11` para la inspección y terminación duraderas de recursos de ejecución, la producción de versiones retenidas y la API independiente `@xec-sh/ssh` (con `scripts/ci/workspace-build.mjs` verificando los grafos de tareas de Turbo y los hashes de entrada, `Workspace tests (application-1..3)` dividiendo la suite de Omnitron en tres particiones de CI con verificación de cobertura del 100 % de la lista de archivos de Vitest y ensayo de `application-closure.mjs` en `application-2`, Xec validando los mapas de código fuente autocontenidos dentro de los archivos empaquetados de publicación, cobertura de CI de instalación sellada de `@omnitron-dev/omnitron/storage-bootstrap` y recuperación exclusiva del diario duradero en Node 24 mediante `node test/runtime/storage-bootstrap.js dist "$GITHUB_SHA" --require-journal`, y comprobaciones de paginación S3 de `titan-storage` que rechazan listados parciales distintos de 200 o acotados inferiormente con `StartAfter`/`Delimiter` antes de la liquidación de cuota).
El archivo de bloqueo confirmado registra las versiones resueltas y la integridad. La preparación de la publicación comprueba tanto las declaraciones como las versiones instaladas antes de cambiar las versiones o compilar. La cualificación comprueba los archivos reales y el grafo de dependencias instalado; el recibo de una versión anterior no cualifica a un candidato modificado. La ruta de entrega en npm es:

1. Publicar y verificar los paquetes de Xec que proporcionan esos contratos.
2. Generar el archivo de bloqueo real del registro y verificar una instalación congelada de Omnitron.
   Los alias de origen utilizados en pruebas aisladas no satisfacen esta puerta.
3. Preparar el lote de archivos sellados de Omnitron y verificar sus consumidores npm exactos.
   Publicar solo después de que se confirmen la aceptación, la limpieza y los recibos canónicos.
4. Cualificar a los consumidores de documentación frente a las versiones publicadas de Lumen y Prism.

Antes de actualizar un entorno de ejecución gestionado, completa por separado la comparación independiente de compilaciones, la CI y la transición/reversión nativa en las versiones de Node seleccionadas.
Reutiliza la evidencia únicamente mediante el contrato de identidad de entrada verificado de la receta y, a continuación, aplica el plan revisado de transición y reversión de la instalación. La cualificación puede ejecutarse en paralelo con la entrega en npm; publicar no certifica que haya sido superada.

Estos son requisitos de dependencia y aceptación, no una afirmación en vivo de que un candidato seleccionado esté publicado, cualificado para cambios del entorno de ejecución o activo.

Ejecuta `pnpm audit --audit-level low` para comprobar las dependencias de ejecución y desarrollo, y `pnpm check:packages` para verificar cada exportación pública dentro de los archivos empaquetados.
Además, la CI y la preparación de la publicación instalan los archivos reales en un consumidor npm independiente y auditan sus dependencias de producción: las anulaciones del espacio de trabajo no protegen a un consumidor publicado. KB publica su árbol de dependencias de extracción probado mediante dependencias empaquetadas estándar de npm. La admisión del framework comprueba la identidad, los archivos y las aristas de dependencias declaradas de cada paquete incluido, tanto en la instalación de npm como después de materializar el grafo portable de la aplicación. Los paquetes empaquetados no declarados, los archivos alterados, las dependencias faltantes y los enlaces de archivo siguen siendo motivos de rechazo.
Cada destino sigue necesitando su propia identidad de ejecución, evidencia de lanzamiento y registro de despliegue.

G09 y G14 incluyen una comprobación en Chromium del componente de topología de producción y su worker de enrutamiento. Ejecuta `pnpm --filter @omnitron/console test:browser` después de instalar Chromium para Playwright. El fixture ejercita los servicios compartidos a 320, 768 y 1440 píxeles CSS. Todos los enlaces declarados deben renderizarse, los límites del panel y del inspector deben ajustarse correctamente y las posiciones modificadas con el puntero o el teclado deben sobrevivir a la recarga. En una instalación en ejecución, compara también el número de enlaces renderizados con el inventario y abre una conexión para inspeccionar su evidencia. Consulta los [controles de topología](./console.md#topology).

Para la [Vista del sistema](./console.md#system), lee una instantánea reciente en cada nodo que informa y, a continuación, compara su nombre de host y el PID del demonio con el mismo destino seleccionado a través del controlador en la CLI y Console. La CI comprueba que una identidad de máquina pueda informar de su propio host y no pueda utilizar el método orientado al usuario para retransmitir una solicitud a un tercer nodo.

Las pruebas de aceptación HTTP del demonio ejercitan la disponibilidad (liveness) y la preparación (readiness) públicas, los errores de autenticación para los cinco RPC detallados de Health, y el acceso de lectura humano y de máquina. Las pruebas de replicación utilizan un par TCP real que expone un outbox sin protección y verifican que el controlador lo rechace. El acuse de recibo exclusivo de máquina y la reconciliación administrativa tienen pruebas independientes. Las pruebas de recuperación del WAL incluyen acuses de recibo perdidos, respuestas parciales, errores de disco y expulsión por capacidad.

G05 utiliza las operaciones de publicación de Xec para el descubrimiento del espacio de trabajo, la preparación inmutable de archivos, la verificación de etiquetas y la reconciliación del registro. La CI ensaya una publicación interrumpida, una reanudación, un digest en conflicto, un canal RC y una etiqueta no relacionada frente a puntos finales aislados de Git y npm. Consulta el [procedimiento de publicación para mantenedores](../community/contributing.md#release-process).

G01 y G02 implementan la admisión de destinatarios firmada para las detenciones gestionadas de pilas y la recuperación de versiones de aplicaciones retenidas. PostgreSQL identifica al líder actual y SQLite conserva la época más alta de cada destinatario.
La prueba de toma de control transfiere el liderazgo después del paso de la aplicación y verifica que el controlador anterior no pueda retirar infraestructura, incluso después de recrear el destinatario. Los métodos del protocolo de nodos requieren una identidad de máquina. La transferencia de liderazgo requiere un administrador. La CLI y Console muestran el nodo, la época y el resultado del recibo.
La aceptación de recuperación transfiere un arrendamiento real de PostgreSQL entre lanzamientos consecutivos de aplicaciones y comprueba que el controlador anterior no pueda despachar el siguiente. Las pruebas de propietario ejercitan procesos reales y evidencia de publicación. La activación de flota y la aceptación en vivo de extremo a extremo son puertas independientes. Las asignaciones anteriores requieren evidencia explícita de propiedad. El aprovisionamiento, el enrutamiento y la recuperación con estado siguen necesitando aislamiento (fencing) específico de la operación.

El candidato Xec 0.13 de G03 traslada la implementación del protocolo a `@xec-sh/ssh`.
Se trata de una bifurcación propia derivada de `ssh2`, con la atribución MIT original; no es un protocolo SSH recién inventado. El paquete es propietario de la autenticación, la verificación de host, los canales, SFTP, el reenvío y los arrendamientos de conexión. Core es propietario de la adaptación de ejecución y asigna los fallos remotos a su contrato de resultados común.
Las aplicaciones SSH directas importan el paquete compartido; la automatización de Omnitron utiliza el adaptador de Core y su controlador de terminal utiliza `SSHClient`.

La política de confianza y autenticación forma parte de la identidad de la conexión. Una conexión agrupada vuelve a validar la confianza antes de un nuevo préstamo; un rechazo de confianza impide nuevo trabajo sin terminar silenciosamente otro arrendamiento activo. La comprobación estricta de host es el comportamiento predeterminado. Los comandos, los listeners reenviados y las transferencias conservan sus propios límites de solicitud y cancelación. Después de despachar un comando, la pérdida de transporte puede dejar su resultado en estado desconocido; la cancelación no es prueba de que el proceso remoto se haya detenido y nunca autoriza la repetición automática. Los túneles activos conservan sus arrendamientos a lo largo de los plazos de inactividad y vida útil. La limpieza normal se reanuda tras la liberación, y los errores de limpieza siguen siendo observables para el propietario.

Las pruebas de pares independientes y de artefactos instalados del paquete cubren paquetes malformados, desbordamiento de la ventana de recepción, escrituras en búfer durante el cierre de canales, escrituras ChaCha anidadas, gestión de respuestas y cierres de SFTP, autenticación, confianza de claves de host y limpieza acotada. El éxito de las pruebas sobre el código fuente es evidencia para esas entradas de código fuente; no establece la aceptación de los futuros archivos npm. G03 y G06 requieren las mismas pruebas y las importaciones de consumidores públicos frente al cierre de paquetes Core/SSH seleccionado, sin ningún alias de código fuente hermano que supla un contrato faltante. Después de la activación, registra la versión en ejecución y repite las comprobaciones de rol, clave de host y sesión a través de la CLI y Console en los nodos de destino.
