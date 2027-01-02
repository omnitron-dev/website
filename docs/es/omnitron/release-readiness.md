---
id: "es/omnitron/release-readiness"
slug: "/es/docs/omnitron/release-readiness"
title: "Preparación para el lanzamiento"
description: "Plan ordenado de implementación y aceptación para el plano de control, ejecución, seguridad, Console e integraciones de paquetes."
locale: "es"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "f773a777ed84bbf8"
---

# Preparación para el lanzamiento {#release-readiness}

Esta página define las puertas de implementación y aceptación. No es un informe
en vivo del estado de lanzamiento. Cada puerta requiere código, pruebas adversarias,
documentación y verificación empaquetada. La activación de una instalación necesita
su propio registro revisado. Realice el seguimiento de **implementado**, **verificado**
y **activado** por separado: una prueba de código fuente que pasa no demuestra que
la flota en ejecución haya recibido una corrección. Utilice el recibo de calificación
del candidato y el estado de cada instalación para tomar esas decisiones.

El alcance incluye los bloqueadores de lanzamiento conocidos y las limitaciones del
producto identificadas previamente. No difiera un elemento de forma silenciosa
renombrándolo como una funcionalidad de la hoja de ruta. Si una dependencia externa
impide su finalización, registre la dependencia exacta y mantenga la capacidad no
disponible o explícitamente limitada hasta que pasen sus criterios de aceptación.

## Calificación final de npm {#final-npm-qualification}

Congele un commit de origen y prepare su lote exacto de archivos comprimidos.
Verifique los recibos con `--status`. Reserve `--finish` para el
[publicador autorizado](../community/contributing.md#release-process) en el registro de Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Los artefactos de lanzamiento grandes de GitHub Actions (`8–160 MiB` en `github.com`)
se descargan en rangos de bytes de `1 MiB` mediante hasta `6` workers concurrentes
(tiempo de espera de `300 s` por solicitud), conservando los rangos verificados en
memoria y reduciendo la concurrencia a la mitad hasta un mínimo de `2` durante un
máximo de `2` reintentos ante errores transitorios `GET failed`; el receptor verifica
el SHA-256 completo del ZIP y la lista exacta de archivos permitidos planificados
antes de escribir archivos `0600` en el área de preparación `0700`.

La preparación compila y empaqueta una vez, y luego conserva los archivos comprimidos
antes de comprobar tres consumidores de npm independientes: el entorno de ejecución
mínimo, todos los paquetes públicos juntos y Lumen por separado. Cada uno verifica
las identidades de los archivos comprimidos instalados y ejecuta una auditoría; el
consumidor de Lumen también comprueba el comportamiento de SSR, MCP y navegador.
`release.json` se escribe únicamente después de que la aceptación y la limpieza se
completen con éxito. Un consumidor rechazado puede reintentar la aceptación con el
mismo productor y los mismos bytes de archivo; entradas modificadas o archivos
dañados impiden la reutilización.

`--status` y la publicación verifican el inventario de archivos comprimidos aceptados,
los recibos canónicos del productor y de aceptación, el commit de origen, la receta,
la política y el archivo de bloqueo de dependencias. La publicación no repite
compilaciones, comprobaciones de consumidores ni el cálculo de hashes del árbol del
entorno de ejecución. El proceso de publicación puede usar una versión de Node o un
entorno diferente al del productor registrado. La falta de aceptación, una limpieza
incompleta o evidencia modificada bloquean la publicación.

La calificación del entorno de ejecución es una operación independiente:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Verifica la preparación aceptada como la primera compilación limpia, realiza una
segunda compilación independiente y requiere CI más transición y reversión nativa
en las versiones de Node configuradas. La comparación, CI y la calificación nativa
se ejecutan concurrentemente y conservan la evidencia de su propia etapa. Una etapa
fallida o no disponible permanece como fallida o no disponible; la aceptación de npm
no la sustituye. Las actualizaciones gestionadas del entorno de ejecución requieren
esta calificación. La calificación completa del entorno de ejecución no es un
requisito previo para la publicación en npm.

La aceptación del entorno de ejecución también cubre el contrato de admisión de la
instalación de destino:

1. La admisión remota de lanzamientos utiliza el protocolo verificado del propietario
   residente y el objetivo exacto de Node que usará esa instalación. Una aplicación
   congelada es dueña de su SDK; la igualdad con el commit de Git del propietario no
   es un contrato de compatibilidad. La falta de identidad, un protocolo de
   propietario no compatible, una clausura incompleta o un objetivo diferente deben
   rechazar la entrega. Consulte [admisión de lanzamientos](./releases.md).
2. Las comprobaciones del compilador y del linter cubren el código de producción y
   todos los fixtures de prueba. Las pruebas de servidor de Omnitron heredan sus
   opciones estrictas de backend; las pruebas de Console usan su configuración de
   navegador. Ambas pertenecen a la verificación de tipos normal del espacio de trabajo.
3. La calificación nativa entrega una aplicación compilada con el SDK candidato a
   través del propietario de ejecución anterior, verifica su grafo de dependencias
   privado, reutiliza la instalación verificada y restaura la aplicación conservada.
   Una versión coincidente del controlador por sí sola no es prueba de compatibilidad
   de la aplicación. Registre la aceptación de CLI y Console por separado de los
   fixtures aislados.

No reutilice un resultado exitoso de un commit anterior como prueba para el commit
seleccionado. La preparación y la publicación no activan la flota. Cualquier pausa
en vivo requerida necesita primero un plan explícito de transición, verificación y
reversión.

Para una exportación de SDK de mantenedor, ejecute la puerta de reproducibilidad desde
el repositorio fuente:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Este comando independiente ejecuta la instalación congelada habitual y la compilación
completa en dos checkouts independientes, y luego compara tanto el entorno de ejecución
sellado como cada archivo comprimido de paquete normalizado. Una salida exitosa
contiene `runtime/`, `sdk/framework-manifest.json`, los archivos comprimidos del SDK y
`QUALIFICATION.json`. Trate el recibo de calificación como el marcador de finalización;
un directorio parcial no es una exportación aceptada. Sin `--revision`, el commit
seleccionado es `HEAD`.

El [flujo de trabajo de lanzamiento para mantenedores](../community/contributing.md#release-process)
reutiliza la preparación aceptada como la primera compilación de reproducibilidad,
mientras que el comando independiente genera ambas desde cero. Exporte a partir de
los archivos comprimidos verificados. Un estado de Git limpio no hace canónico a un
directorio de compilación existente: la publicación de Console conserva recursos con
hash anteriores para que las pestañas abiertas puedan seguir cargando sus fragmentos.
Esas generaciones servidas no pertenecen a un nuevo archivo comprimido del SDK. No
reemplace los archivos comprimidos de preparación sellados por un empaquetado posterior
de un checkout de trabajo.

## Invariantes {#invariants}

- Un proyecto es propietario de múltiples entornos o stacks; una asignación
  identifica su proyecto, stack, carga de trabajo, revisión y encarnación de nodo.
  Los nombres para mostrar y las direcciones de red no establecen propiedad.
- Kysera es propietario de las primitivas de base de datos y la maquinaria de
  migraciones; Titan proporciona el ciclo de vida reutilizable, políticas, contratos e
  integración; Omnitron es propietario de la intención de infraestructura y las
  operaciones. Xec es propietario de la ejecución y SSH; Prism es propietario de la
  interacción reutilizable.
- La CLI, Console y los agentes utilizan los mismos contratos de servidor, permisos,
  diario de operaciones y motivos de diagnóstico. Los clientes nunca deciden si una
  operación es segura.
- Cada mutación se admite frente a la autoridad actual y los recursos exactos. Un
  tiempo de espera agotado significa un resultado desconocido hasta que se reconcilie,
  no un éxito ni permiso para reintentar.
- Las aplicaciones en ejecución, los experimentos fijados, los datos y la evidencia
  histórica sobreviven a las actualizaciones de desarrollo y de backend. El reemplazo
  del propietario de procesos requiere un plan revisado de pausa y reversión. Las
  compilaciones de origen utilizan salidas aisladas.
- Las funcionalidades opcionales siguen siendo importables de forma independiente. Un
  demonio básico no requiere un SDK de agentes, un editor de navegador, una cuenta en
  la nube o un servicio de consenso.

## Puertas de entrega ordenadas {#ordered-delivery-gates}

| Puerta | Límites arquitectónicos y de implementación | Evidencia de aceptación | Depende de |
| --- | --- | --- | --- |
| G00 — Línea base | Inventariar revisiones de código fuente, artefactos activos, propietarios, PID/horas de inicio de aplicaciones, esquema de base de datos, recibos de replicación y entorno de experimento fijado. Establecer un entorno de pruebas aislado y repetible, junto con fixtures de fallos. | Inventario previo y posterior, artefactos de reversión inmutables, sin reemplazo de dependencias en vivo durante el desarrollo. | — |
| G01 — Autoridad del clúster | Eliminar la autoridad de elección anónima; vincular la identidad de máquina a las operaciones permitidas. Reemplazar los supuestos de liderazgo volátil por coordinación duradera, semántica explícita de fallos y cercado (fencing). Rechazar la publicación de red insegura con credenciales de administrador precargadas. Indicar exactamente qué disponibilidad de base de datos/coordinación requiere el clúster. | Pruebas de identidad falsificada, repetición, época obsoleta, reinicio, controladores concurrentes, partición, base de datos perdida y respuesta retrasada. No se admite ningún liderazgo ni efecto con autoridad incierta. | G00 |
| G02 — Ciclo de vida del stack | Detención confirmada por el nodo con propiedad exacta de proyecto/stack/asignación, serialización e identidad de operación duradera. Preservar la observación remota y la infraestructura ante fallos parciales. Gestionar reintentos, respuestas perdidas, nodos inalcanzables e identidades de despliegue heredadas sin detener otro stack. | Pruebas multinodo con un nodo inalcanzable, fallo de detención, encarnación obsoleta, reinicio de controlador y solicitud repetida. CLI y Console coinciden en los resultados de detenido, parcial y desconocido. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` posee la implementación de protocolo revisada derivada de `ssh2`, su atribución MIT, contratos de cliente, SFTP y concesiones de conexión. Xec Core adapta ese paquete a la ejecución de comandos; las aplicaciones no añaden otro cliente SSH ni política de protocolo. Auditar los defectos de upstream y el fork propio; verificar confianza, streaming, PTY/redimensionamiento, reenvío, cancelación y plazos límite. Los tipos públicos y el protocolo deben instalarse y funcionar desde los mismos archivos empaquetados. | Fixtures independientes de interoperabilidad OpenSSH; autenticación por contraseña/clave/agente; discrepancia de clave de host; transferencia Unicode/binaria; canales paralelos; contrapresión; transferencia interrumpida; liberación de túneles; sin procesos, descriptores ni secretos filtrados. Las comprobaciones de límites de dependencias distinguen las importaciones directas de las entradas transitivas del lockfile. Reproducir los informes relevantes de upstream y registrar las mitigaciones. | G00; G02 antes de activar la flota |
| G04 — Política de acceso compartida | Completar concesiones con alcance de recurso, roles personalizados, denegación explícita, topes de delegación, revocación de sesiones y suspensión de cuentas en la capa de política compartida. Separar identidades humanas, de servicio y de agente; las credenciales privilegiadas de máquina no pueden convertirse en delegación de usuario. Diseñar MFA/SSO como adaptadores de identidad opcionales con inscripción y recuperación probadas. | Misma matriz de permitir/denegar a través de HTTP, Netron, CLI y Console; aislamiento entre proyectos; revocación en vivo; pruebas de escalada de privilegios y sesiones obsoletas; pruebas de integración de aplicaciones. | G01 |
| G05 — Transacción de lanzamiento | Descubrir todos los espacios de trabajo publicables; validar exportaciones y orden de dependencias. Hacer que la ejecución en seco sea de solo lectura, las etiquetas de prelanzamiento sean correctas, los cambios de git estén acotados, el push de etiquetas sea exacto y la publicación parcial sea reanudable sin sobrescribir versiones publicadas. Reparar los puntos de entrada de publicación faltantes. | Registro sandbox y remotos de git que cubran publicación interrumpida, versión existente, etiqueta divergente, árbol con cambios sin confirmar, reejecución y prelanzamiento; el inventario de paquetes no tiene omisiones. La publicación sigue siendo una acción separada del operador. | G00 |
| G06 — Integración de registro | Publicar artefactos verificados de Xec/Kysera, consumir versiones del registro en los manifiestos de Omnitron y de las aplicaciones, y eliminar las rutas hermanas y anulaciones de vendor en tiempo de lanzamiento. Preservar los espacios de trabajo de desarrollo intencionales como un modo explícito. Mantener las migraciones accesibles a través de la fachada de Omnitron. | Instalación limpia/compilación/pruebas desde tarballs sin repositorios hermanos disponibles; los manifiestos y lockfiles coinciden; comprobaciones de cierre en tiempo de ejecución y migración para cada aplicación. | G03, G04, G05 |
| G07 — Puertas de calidad requeridas | Reparar errores de lint/tipos, fixtures obsoletos y comandos de prueba que ocultan fallos. Exigir lint, compilador, pruebas unitarias/de integración/de seguridad significativas, exportaciones de paquetes, documentación y comprobaciones de instalación limpia en CI. Aislar fixtures de servicio y preservar el fallo original durante la limpieza. | Las pruebas fallidas hacen fallar la CI; los fixtures requeridos no disponibles fallan claramente; la matriz de Node/plataformas soportadas pasa; el sitio web se compila con comprobaciones de enlaces y contenido. | G01–G06; ampliar para cada puerta posterior |
| G08 — Diagnósticos duraderos | Completar confirmaciones de registro/métrica/auditoría, colas acotadas, señalización de fallos y presupuestos de consulta. Preservar marcas de tiempo exactas/límites multilínea, identidades de deduplicación y brechas históricas explícitas. Añadir cursores reanudables y un adaptador de notificaciones de Titan con entrega duradera, reintentos y visibilidad de mensajes fallidos (dead-letter). | Pruebas de caída/tiempo de espera/repetición/carga, conciliación de origen a base de datos, comportamiento acotado de memoria/almacenamiento, códigos de diagnóstico idénticos en CLI y Console. Los efectos sensibles tienen evidencia de auditoría duradera o son rechazados. | G01, G02, G04 |
| G09 — Topología canónica | Completar modelos de entorno, asignación, vinculación de recursos y rutas, incluidos contratos de servicio Docker/bare-metal/multinodo y entre proyectos aislados. Ampliar el editor de topología y el modelo de lectura existentes; no introducir un registro de proyectos paralelo. | Configuración portátil de ida y vuelta; propiedad inequívoca; aristas de dependencia a partir de evidencia declarada y observada; distinción entre evidencia obsoleta y faltante; editor accesible en tamaños estrechos y anchos. | G02, G04, G08 |
| G10 — Operaciones duraderas y recuperación | Reutilizar un único ciclo de vida persistido de plan/admisión/ejecución/verificación para despliegue, migración, reemplazo y escalado. Añadir cercado de encarnación de nodo, reservas de capacidad, dominios de fallo, grupos de reserva, presupuestos de disponibilidad y compensación. La recuperación con estado requiere un contrato de datos y cercado específico del proveedor. | Caída del controlador en cada transición; entrega duplicada; pérdida de nodo; capacidad agotada; propietario obsoleto; reemplazo seguro sin estado; simulacros de recuperación con estado y reversión específicos del proveedor. Sin repetición ciega ni conmutación por error automática de datos. | G01, G02, G08, G09 |
| G11 — Automatización con Xec | Almacenar revisiones y entradas ejecutables inmutables, exponer validación/progreso/salida y añadir programación duradera/admisión de webhooks. Separar el trabajo reiniciable de los efectos que requieren conciliación. La ejecución no confiable utiliza un límite de aislamiento real con presupuestos de recursos y secretos. | Paridad entre CLI y Console; rechazo de manipulación de artefactos; comportamiento de cancelación/reinicio; deduplicación de disparadores; límites de escape de sandbox; consumo acotado de salida y recursos. | G03, G04, G08, G10 |
| G12 — Adaptadores de agente | Los adaptadores opcionales de SDK de proveedores utilizan las mismas identidades delegadas y contratos de operación revisados. Soportar el análisis de registros, métricas, topología y alertas antes de la ejecución privilegiada. Resolver la autenticación de suscripción/API a partir de contratos de proveedor soportados, sin heredar tokens de administrador. | Aplicación por herramienta, recurso, tiempo y presupuesto en el servidor; las concesiones revocadas detienen efectos posteriores; aprobación exacta del plan; auditoría reproducible; sin omisión arbitraria por terminal. | G04, G08, G10, G11 |
| G13 — Archivos y terminal | Preservar el modelo dual/multipanel mientras se añaden flujos de transferencia Netron eficientes, copias reanudables de nodo a nodo, comprobaciones de conflicto/versión, vistas previas acotadas y edición segura. Completar la retroalimentación del ciclo de vida SSH y la recuperación/reenganche de sesiones explícitamente autorizada. | Copia/edición en nodo real con cambios de permisos, cancelación, reconexión, transferencia parcial y edición concurrente; pruebas de escape de ruta/enlace simbólico; propiedad y expiración de sesión; verificación por teclado y tamaño móvil. | G03, G04, G08 |
| G14 — Consistencia de producto de Console | Aplicar un único modelo de interacción Prism a navegación, tablas, filtros, menús, diálogos, registros, topología, métricas, archivos y SSH. La confirmación inmediata, el progreso de operación, el reintento/cancelación y los errores accionables comparten estado del backend. Acotar los comandos de teclado sin atrapar el foco; exponer atajos detectables. Reducir los paquetes iniciales según los límites de capacidad. | Flujos de navegador para administrador/operador/visor/alcance personalizado, uso exclusivo por teclado, restauración de foco, etiquetas de lector de pantalla, viewports estrechos/anchos, reconexión y operaciones lentas/fallidas; presupuestos medidos de paquetes y renderizado. | G02, G04, G08–G13 |
| G15 — Aceptación coordinada | Compilar candidatos sellados, verificar la expansión y reversión de migraciones, activar el backend sin cambiar los propietarios de aplicaciones cuando sea posible y luego validar las aplicaciones y las interfaces públicas. Publicar la documentación completa de paquetes/API/operaciones y las notas de lanzamiento indicando con exactitud los límites restantes. | Suite completa de instalación limpia, compilación del sitio web, comprobaciones de roles/SSH/archivos/despliegue mediante CLI y Console reales, identidades estables de aplicación, conciliación de replicación y recibos, artefactos de experimento protegidos sin cambios. | G00–G14 |

G05 puede prepararse mientras no haya cambios activos de tiempo de ejecución pendientes. G07 crece con cada puerta implementada; no se pospone hasta el final. El progreso avanza mediante commits pequeños y revisables. Las versiones de paquetes se convierten en candidatas de lanzamiento solo después de que su tiempo de ejecución, tipos públicos y artefactos empaquetados superen los mismos contratos. La compatibilidad del SDK también requiere una actualización y reversión de aplicación a través del mismo propietario residente, incluida una instalación de desarrollo cuya ruta de arranque permanezca sin cambios. Registre la capacidad del propietario `applicationRuntimeResolution: 1` por separado de la versión del backend. El inicio de un propietario nuevo y las importaciones en una shell nueva no califican esa transición.

## Contrato de activación y reversión {#activation-and-rollback-contract}

Cada registro de activación nombra los resúmenes (digests) actual y candidato, los procesos afectados, los cambios de configuración/esquema, los comandos exactos, el plazo límite de disponibilidad, las sondas de aceptación, el disparador de reversión y los comandos de reversión. Realice copias de seguridad antes del cambio y verifique el artefacto de reversión antes de solicitar una pausa. No trate un traspaso exclusivo de backend como permiso para reemplazar un propietario de ejecución ni reiniciar aplicaciones.

Los cambios aditivos compatibles de esquema permanecen aplicados durante la reversión de binarios; la reversión destructiva de esquema requiere una decisión independiente de recuperación de datos. Verifique los binarios antiguos y nuevos soportados frente al esquema ampliado. Para los cambios de ciclo de vida remoto, mantenga disponibles la observación y la recuperación incluso si un nodo no puede confirmar un efecto.

El registro de lanzamiento debe distinguir entre fallos, espera de disponibilidad del dominio y evidencia no disponible. No debe declarar éxito a partir de un indicador de proceso en verde, ocultar una advertencia debilitando su umbral ni inferir que un proceso inalcanzable se ha detenido. Las identidades de experimento existentes y las brechas históricas permanecen intactas.

### Desplegar un grupo de cambios {#roll-out-a-group-of-changes}

Seleccione un commit de origen limpio para el lote y espere a su ejecución de CI. Compile para cada combinación de sistema operativo, arquitectura y entorno de ejecución de Node de destino. Registre por separado las revisiones actuales del backend, del propietario de procesos y de Console, junto con la identidad y el estado de salud de la aplicación. Un traspaso de backend puede avanzar el controlador mientras el propietario existente sigue ejecutando las aplicaciones.

Actualice primero un nodo de prueba. Antes de pasar al siguiente nodo, compruebe las llamadas RPC autenticadas, el avance de las confirmaciones de replicación, la entrega de un registro de log reciente y el estado de salud de la aplicación frente a la línea base. En un controlador que sirva Console, verifique también la versión publicada de los recursos estáticos y pruebe la interfaz de usuario afectada. Si una nueva función requiere un propietario diferente o un reinicio de Console, documente los procesos afectados, los criterios de detención, el artefacto de reversión y el presupuesto de recuperación antes de abrir esa ventana. Registre la última revisión aceptada para cada componente y nodo.

## Contrato de documentación {#documentation-contract}

Actualice la documentación de la capa propietaria junto con el código: Xec para la ejecución,
Kysera para las primitivas de base de datos, Titan para la integración reutilizable, Omnitron para
las operaciones y Console, y los repositorios de aplicaciones para el comportamiento específico del dominio.
Proporcione primero una ruta funcional breve y, a continuación, la configuración, la semántica de fallos y recuperación,
los permisos y los ejemplos. La documentación pública del framework utiliza proyectos de ejemplo
genéricos; los detalles de despliegue privados pertenecen a la evidencia del operador fuera del paquete.

La arquitectura detallada permanece en [Plano de control resiliente](./resilient-control-plane.md).
Este plan proporciona el orden de entrega y las puertas de aceptación, no una arquitectura competidora.


## Evidencia de la implementación actual {#current-implementation-evidence}

La CI compara los artefactos de lanzamiento a partir de dos copias de trabajo independientes. Omnitron 0.4.48
utiliza los contratos publicados de Xec `^0.13.11` para la inspección y terminación duraderas de
recursos de ejecución, la producción de lanzamientos retenidos y la API independiente `@xec-sh/ssh`
(con `scripts/ci/workspace-build.mjs` verificando los grafos de tareas de Turbo y los hashes de entrada,
Xec validando los mapas de código fuente autocontenidos dentro de los archivos de lanzamiento empaquetados,
la cobertura de CI en instalación sellada de `@omnitron-dev/omnitron/storage-bootstrap`
y la adjunción por pérdida de concesión mediante `node test/runtime/storage-bootstrap.js dist`, y
las comprobaciones de paginación S3 de `titan-storage` rechazando listados parciales con código distinto de 200 o acotados inferiormente por
`StartAfter`/`Delimiter` antes de la liquidación de cuota).
El archivo de bloqueo confirmado en el repositorio registra las versiones resueltas y su integridad. La preparación del lanzamiento
verifica tanto las declaraciones como las versiones instaladas antes de cambiar
versiones o compilar. La calificación comprueba los archivos reales y el grafo de dependencias
instalado; el recibo de un lanzamiento anterior no califica a un candidato
modificado. La ruta de entrega en npm es:

1. Publicar y verificar los paquetes de Xec que proporcionan esos contratos.
2. Generar el archivo de bloqueo real del registro y verificar una instalación congelada de Omnitron.
   Los alias de código fuente utilizados en pruebas aisladas no satisfacen esta puerta.
3. Preparar el lote de archivos sellados de Omnitron y verificar sus consumidores exactos de npm.
   Publicar solo después de confirmar la aceptación, la limpieza y los recibos canónicos.
4. Calificar a los consumidores de documentación frente a las versiones publicadas de Lumen y Prism.

Antes de actualizar un entorno de ejecución gestionado, complete por separado la comparación de compilaciones
independientes, la CI y la transición/reversión nativa en las versiones de Node seleccionadas.
Reutilice la evidencia únicamente a través del contrato verificado de identidad de entrada de la receta y, luego,
aplique el plan revisado de transición y reversión de la instalación. La calificación
puede ejecutarse en paralelo con la entrega de npm; la publicación no certifica que haya pasado.

Estos son requisitos de dependencias y aceptación, no una afirmación en vivo de que un candidato
seleccionado esté publicado, calificado para cambios en el entorno de ejecución o activo.

Ejecute `pnpm audit --audit-level low` para comprobar las dependencias de ejecución y desarrollo,
y `pnpm check:packages` para verificar cada exportación pública dentro de los archivos empaquetados.
La CI y la preparación del lanzamiento instalan además los archivos reales en un consumidor npm
independiente y auditan sus dependencias de producción: las anulaciones del espacio de trabajo no protegen
a un consumidor publicado. KB publica su árbol de dependencias de extracción probado mediante dependencias
agrupadas estándar de npm. La admisión del framework verifica la identidad, los archivos y los ejes de
dependencias declarados de cada paquete incluido, tanto en la instalación de npm como después de materializar
el grafo portátil de la aplicación. Los paquetes agrupados no declarados, los archivos alterados, las dependencias faltantes
y los enlaces de archivo siguen siendo motivo de rechazo.
Cada destino sigue necesitando su propia identidad de ejecución, evidencia de inicio y registro de despliegue.

G09 y G14 incluyen una comprobación en Chromium del componente de topología de producción y su
worker de enrutamiento. Ejecute `pnpm --filter @omnitron/console test:browser` después de instalar
Playwright Chromium. El entorno de pruebas ejercita los servicios compartidos a 320, 768 y 1440 píxeles
CSS. Todos los enlaces declarados deben renderizarse, los límites del panel y del inspector deben ajustarse y
las posiciones modificadas con el puntero o el teclado deben sobrevivir a la recarga. En una instalación en
ejecución, compare también el número de enlaces renderizados con el inventario y abra
una conexión para inspeccionar su evidencia. Consulte los [controles de topología](./console.md#topology).

Para la [vista del sistema](./console.md#system), lea una instantánea reciente en cada nodo que
reporta y luego compare su nombre de host y el PID del demonio con el mismo destino seleccionado a través
del controlador en la CLI y Console. La CI verifica que una identidad de máquina pueda reportar su
propio host y no pueda usar el método orientado al usuario para retransmitir una solicitud a un tercer nodo.

Las pruebas de aceptación HTTP del demonio ejercitan las comprobaciones públicas de vitalidad y disponibilidad, los errores de autenticación para los cinco RPC de Health detallados, y el acceso de lectura humano y de máquina. Las pruebas de replicación utilizan un par TCP real que expone una bandeja de salida desprotegida y verifican que el controlador la rechaza. El acuse de recibo exclusivo para máquinas y la reconciliación administrativa cuentan con pruebas independientes. Las pruebas de recuperación del WAL incluyen acuses de recibo perdidos, respuestas parciales, errores de disco y expulsión por capacidad.

G05 utiliza las operaciones de lanzamiento de Xec para el descubrimiento del espacio de trabajo, la preparación de archivos
inmutables, la verificación de etiquetas y la reconciliación del registro. La CI ensaya una
publicación interrumpida, una reanudación, un resumen criptográfico en conflicto, un canal RC y una
etiqueta no relacionada frente a puntos finales aislados de Git y npm. Consulte el
[procedimiento de lanzamiento para mantenedores](../community/contributing.md#release-process).

G01 y G02 implementan la admisión firmada de destinatarios para las detenciones de pilas gestionadas y la recuperación de lanzamientos de aplicaciones retenidos. PostgreSQL
identifica al líder actual y SQLite conserva la época más alta de cada destinatario.
La prueba de toma de control transfiere el liderazgo después del paso de aplicación y verifica que
el controlador anterior no pueda retirar la infraestructura, incluso después de recrear el
destinatario. Los métodos del protocolo de nodos requieren una identidad de máquina. La transferencia de liderazgo
requiere un administrador. La CLI y Console muestran el nodo, la época y el resultado del recibo.
La aceptación de recuperación transfiere una concesión real de PostgreSQL entre lanzamientos consecutivos de aplicaciones y comprueba que el controlador antiguo no pueda despachar el siguiente. Las pruebas de propietario ejercitan procesos reales y evidencia de lanzamiento. La activación de flota y la aceptación de extremo a extremo en vivo son puertas independientes. Las asignaciones anteriores
requieren evidencia explícita de propiedad. El aprovisionamiento, el enrutamiento y la recuperación con estado
siguen necesitando aislamiento específico por operación.

El candidato Xec 0.13 de G03 traslada la implementación del protocolo a `@xec-sh/ssh`.
Es una bifurcación propia derivada de `ssh2`, con la atribución MIT original;
no es un protocolo SSH recién inventado. El paquete es responsable de la autenticación,
la verificación de host, los canales, SFTP, el reenvío y las concesiones de conexión. Core se encarga de la
adaptación de ejecución y mapea los fallos remotos en su contrato de resultado común.
Las aplicaciones SSH directas importan el paquete compartido; la automatización de Omnitron utiliza
el adaptador de Core y su controlador de terminal utiliza `SSHClient`.

La política de confianza y autenticación forma parte de la identidad de la conexión. Una conexión en
pool revalida la confianza antes de un nuevo préstamo; un rechazo de confianza impide nuevo
trabajo sin terminar silenciosamente otra concesión activa. La comprobación estricta de host
es el valor predeterminado. Los comandos, los escuchadores reenviados y las transferencias mantienen sus propios
límites de solicitud y cancelación. Después de despachar un comando, la pérdida de transporte
puede dejar su resultado como desconocido; la cancelación no es prueba de que el proceso remoto
se haya detenido y nunca autoriza la repetición automática. Los túneles activos conservan sus concesiones
durante los plazos de inactividad y de vida útil. La limpieza normal se reanuda tras la liberación, y
los errores de limpieza permanecen observables para el propietario.

Las pruebas de par independiente y de artefacto instalado del paquete cubren paquetes
malformados, desbordamiento de ventana de recepción, escrituras en búfer durante el cierre del canal, escrituras
ChaCha anidadas, manejo de respuestas y cierre de SFTP, autenticación, confianza de clave de host
y limpieza acotada. El éxito de las pruebas sobre el código fuente es evidencia para esas entradas de código fuente;
no establece la aceptación de los futuros archivos de npm. G03 y G06 requieren
las mismas pruebas e importaciones públicas de consumidores frente al cierre del paquete Core/SSH
seleccionado, sin ningún alias de código fuente hermano que suministre un contrato faltante. Después de
la activación, registre la versión en ejecución y repita las comprobaciones de rol, clave de host y sesión
a través de la CLI y Console en los nodos de destino.
