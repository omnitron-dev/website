---
id: "es/omnitron/agents"
slug: "/es/docs/omnitron/agents"
title: "Agentes y operaciones delegadas"
description: "Arquitectura y criterios de aceptación para adaptadores de proveedores, RBAC delegado, evidencia de monitorización y automatización controlada."
locale: "es"
canonicalId: "omnitron/agents"
canonicalSha256: "8435ad3b29a07a46"
---

# Agentes y operaciones delegadas {#agents-and-delegated-operations}

La [guía práctica de Agent Studio](./studio.md#try-agent-studio) cubre los adaptadores de suscripción de Codex y Antigravity en Omnitron 0.4.15. Un rol de Studio especifica el producto de trabajo esperado de una conversación. Los permisos de infraestructura siguen perteneciendo al operador autenticado y se verifican cuando se solicita una operación.

Este diseño especifica identidades de infraestructura delegadas, workers aislados, edición de roles personalizados y concesiones de aprobación con alcance limitado. Esas capacidades tienen criterios de implementación y aceptación independientes.

Comienza con el [modelo de acceso actual](./access.md), la [automatización con Xec](./automation.md) y las [interfaces de monitorización](./observability.md). Mantén la integración de proveedores como opcional: instalar Omnitron no debe requerir un SDK de agentes, una cuenta de proveedor ni un servicio de inferencia.

El [diseño de creación y automatización](./studio.md) conecta estos contratos de autoridad con la creación de proyectos, flujos de trabajo visuales, federación y clientes móviles.
El [arnés de verificación](./agent-harness.md) especifica la aceptación protegida, la reparación independiente del modelo y la finalización basada en evidencia.

## Límites y titularidad {#boundaries-and-ownership}

| Capa | Responsabilidad |
| --- | --- |
| `@omnitron-dev/access` | Roles reutilizables, permisos y evaluación de políticas |
| Titan | Propagación de principales, autorización de transporte, ciclo de vida, métricas, diagnósticos y primitivas de entrega de notificaciones |
| Omnitron | Identidad de recursos de infraestructura, delegación, aprobaciones, auditoría, presupuestos de consulta y flujos de trabajo operativos |
| Xec | Ejecución local/remota, scripts, planificación de grafos, streaming y cancelación |
| Adaptador de proveedor | Autenticación específica del proveedor, sesiones, eventos del modelo, interrupciones y uso |
| Aplicación | Su propia política de dominio y operaciones de negocio |

No añadas otra jerarquía de roles a un plugin de agente. Los principales humanos, de servicio y de agente comparten el motor de políticas conservando tipos de identidad distintos. Un inicio de sesión de proveedor autentica la sesión del modelo; no otorga derechos de infraestructura.

## Proveedor Codex {#codex-provider}

OpenAI proporciona tanto un [SDK de Codex en TypeScript](https://learn.chatgpt.com/docs/codex-sdk) como [Codex app-server](https://learn.chatgpt.com/docs/app-server). El SDK se adapta a la ejecución programática de hilos. App-server es el adaptador previsto para una integración interactiva con Console que requiera sesiones en streaming, interrupciones y eventos de aprobación. Genera y fija sus tipos de protocolo con una versión probada del proveedor; no acoples los DTO centrales de Omnitron a campos experimentales del protocolo.

Utiliza herramientas MCP estándar a través del broker. Trata las herramientas dinámicas experimentales como una capacidad opcional del adaptador. La configuración de aprobación del proveedor es una restricción adicional; no puede anular una denegación de Omnitron.

Prefiere una conexión de suscripción de ChatGPT elegible cuando el despliegue lo admita. La [guía de Sign in with ChatGPT para integraciones de código abierto](https://developers.openai.com/siwc/token-sharing-open-source) y la [guía para máquinas virtuales autoalojadas](https://developers.openai.com/siwc/self-hosted-vms) definen las rutas admitidas de titularidad y actualización de tokens. El inicio de sesión gestionado de ChatGPT de app-server no es una solución de autenticación general para un producto comercial alojado. Evalúa la vía de socio aplicable antes de ofrecer inicio de sesión por suscripción en un despliegue de ese tipo.

Ofrece las credenciales de API como una conexión distinta y explícita. Nunca recurras silenciosamente al uso facturable de la API cuando el acceso por suscripción falle o alcance un límite. Muestra la identidad de la conexión, la disponibilidad del proveedor, el uso y el modo de facturación aplicable sin exponer tokens. Muestra únicamente las cifras de cuota/uso que el proveedor devuelva realmente. Sigue las [limitaciones de la versión preliminar](https://developers.openai.com/siwc/preview-limitations); no infieras compatibilidad sin restricciones con la API.

El adaptador es responsable de la actualización de tokens y del comportamiento de reconexión/reanudación. Almacena las credenciales en el almacén de secretos del servidor, limítalas a una conexión y a un propietario, y mantenlas fuera del almacenamiento del navegador, las URL, los argumentos de proceso, los scripts, la telemetría y los paquetes de soporte exportados. La desconexión debe revocar o eliminar las credenciales locales según lo admita el proveedor y finalizar las sesiones afectadas. Las limitaciones de revocación del lado del proveedor deben permanecer visibles.

## Delegación en el sistema de roles existente {#delegation-in-the-existing-role-system}

Un principal de agente tiene un ID de agente inmutable, un ID de propietario, un ID de delegación y una expiración. Una ejecución añade su propio ID de ejecución y concesión. No hereda la identidad de socket Unix, el JWT ni el `service_role` del administrador.

La autoridad efectiva es la intersección de:

1. Los derechos **actuales** y el estado de cuenta/sesión del propietario.
2. Las vinculaciones de roles evaluadas para el principal del agente.
3. El alcance explícito y la expiración de la delegación.
4. El alcance más restringido y los presupuestos restantes de la ejecución.
5. La política de la organización y cualquier aprobación requerida.

Una denegación explícita prevalece. Una política ausente, un almacén de autoridad no disponible, un recurso no reconocido, una concesión expirada o una versión de política obsoleta deniegan una mutación. La aprobación satisface un requisito de aprobación; nunca crea un permiso ausente en esa intersección.

Las restricciones de recursos utilizan IDs de proyecto, stack, nodo y aplicación resueltos en el servidor, no un filtro de interfaz ni un prefijo de ruta proporcionado por el llamador. Una solicitud compuesta se rechaza si alguno de los recursos solicitados está fuera de alcance; devolver un subconjunto en silencio puede inducir a error en el análisis. Vuelve a comprobar la autoridad en la admisión y en cada llamada privilegiada al broker. Revoca los streams activos y las operaciones en cola cuando cambie el propietario, la vinculación o la delegación. Una operación externa en curso necesita una política documentada de cancelación o contención; la revocación no deshace los efectos completados.

### Familias de permisos {#permission-families}

Estos son permisos semánticos propuestos, que deben mapearse de forma centralizada a métodos RPC en lugar de implementarse como una lista de permitidos específica del proveedor:

| Familia | Operaciones otorgables por separado |
| --- | --- |
| Monitorización | Leer métricas, consultar registros, leer trazas, leer estado de salud, leer/suscribirse a alertas |
| Alertas | Confirmar recepción, silenciar con expiración, resolver donde sea compatible, editar reglas, editar rutas de entrega |
| Automatización | Leer definiciones, redactar borradores de scripts, enviar a revisión, aprobar, ejecutar revisión aprobada, cancelar ejecuciones propias |
| Despliegue | Inspeccionar, preparar, activar una versión revisada, revertir una versión con nombre |
| Infraestructura | Inspeccionar recursos, modificar un recurso acotado, abrir un terminal |
| Acceso | Inspeccionar concesiones propias, administrar delegaciones, administrar roles |
| Secretos | Listar referencias permitidas, resolver para una operación específica del broker, rotar |

Leer registros no permite leer valores del almacén de secretos. Redactar un borrador de script no permite ejecutarlo. Recibir una alerta no autoriza la remediación. No agrupes SSH sin restricciones, shell arbitrario ni resolución de secretos dentro de un rol de monitorización. Trata el acceso de shell como la autoridad completa del sistema operativo de su identidad de destino, no como una acción estrechamente restringida simplemente porque el método de lanzamiento tenga una comprobación de rol.

## Aislamiento de workers y del broker {#worker-and-broker-isolation}

Ejecuta el adaptador del modelo/proveedor en un worker dedicado con un sistema de archivos restringido, CPU/memoria/tiempo de ejecución acotados, salida de red controlada y una credencial de broker de corta duración. No montes el socket Unix del demonio, el socket de Docker, el directorio SSH del host, el almacén de secretos, las credenciales de bases de datos de producción ni el directorio home completo del usuario. Un proceso hijo normal no ofrece un aislamiento suficiente.

Solo el broker resuelve credenciales de infraestructura e invoca operaciones de Omnitron. Valida argumentos tipados, alcance de recursos, autoridad vigente, cuotas y aprobación, y luego registra una intención de auditoría correlacionada antes de la mutación. Utiliza un sandbox de sistema operativo, contenedor o máquina virtual adecuado para el despliegue y demuestra la contención en pruebas de integración. Un contenedor con sockets del host o montajes privilegiados no está aislado.

Los eventos del proveedor y las llamadas a herramientas llevan IDs de correlación de sesión del proveedor, ejecución del agente y operación. Exige un único despachador activo por ejecución, colas y tamaños de eventos acotados, y manejo de secuencias seguro frente a repeticiones. Una reconexión restaura el estado de la conversación, no el permiso para repetir una mutación completada. Ante una entrega incierta, consulta el ID de operación antes de reintentar.

## Artefactos de revisión y aprobaciones {#review-artifacts-and-approvals}

Una propuesta de ejecución es un artefacto inmutable que contiene la revisión o hash de origen, los IDs de destino, el perfil de ejecución resuelto, el resumen criptográfico de parámetros, los efectos permitidos, el tiempo de espera límite, el número máximo de intentos y las instrucciones de reversión cuando proceda. No expongas valores de parámetros secretos en la vista de aprobación.

Vincula una aprobación de un solo uso a ese artefacto, al solicitante, al aprobador, a la expiración y a un nonce. Consúmela de forma atómica con la admisión de la operación y conserva la decisión en la auditoría. Una edición en el código, los parámetros, los destinos o el perfil de ejecución la invalida. El actor que solicita la ejecución no puede aprobar su propia solicitud cuando la política exige separación de funciones. Una escritura de auditoría denegada o no disponible impide el efecto.

Console presenta una propuesta compacta con código expandible, destinos, privilegios, coste estimado de consulta/ejecución y el procedimiento de recuperación. La CLI recibe el mismo artefacto y los mismos endpoints de decisión. Ninguna comprobación exclusiva del navegador ni interpretación de texto del proveedor puede autorizar la ejecución.

## Monitorización como evidencia {#monitoring-as-evidence}

El análisis de un agente debe citar evidencia recuperable: la consulta, el alcance de recursos, la ventana temporal, la identidad de la fuente o recopilador, las marcas de tiempo de muestras o eventos, la hora de recopilación, la completitud de los resultados y los IDs de correlación. Distingue un valor observado de una inferencia. Un proceso saludable no demuestra el envío exitoso de correo electrónico ni la corrección del negocio.

Las herramientas MCP actuales `monitoring.snapshot`, `metrics.series` y `alerts.active` reutilizan los lectores de Titan/Omnitron y etiquetan explícitamente las fuentes no disponibles o sobredimensionadas. Las marcas de tiempo de recopilación no equivalen a frescura de la fuente. Las consultas históricas de registros se acotan antes de construir la sentencia SQL. Estas mejoras aún no constituyen un acceso delegado de agentes ni un control completo del coste de las consultas.

El próximo contrato de consulta compartido debe exponer:

- **Cobertura:** nodos y aplicaciones esperados/observados, recopiladores desconectados, última ingestión exitosa y marca de agua de la fuente.
- **Pérdida:** eventos descartados, lotes rechazados, presión de colas, límites de retención y huecos tras reinicios o desconexiones.
- **Completitud:** límite alcanzado, muestreo, intervalo de agregación, población estimada/conocida y cursor de continuación.
- **Tiempo:** hora del evento de origen, hora de recepción y hora de consulta por separado; la deriva de reloj hace incierto el orden entre nodos.
- **Procedencia:** referencias estables de registros/trazas/alertas y hashes de evidencia cuando se conserven, con una expiración clara si la retención puede eliminarlos.

Desconocido, obsoleto, muestreado, truncado y ausente son estados distintos. Nunca conviertas consultas fallidas en cero errores o ausencia de alertas. Un recuento muestreado de errores no es un recuento exacto de población; una métrica ausente no es cero. Los resúmenes de alertas deben revelar la frescura de la evaluación, no solo el último estado de activación persistido.

### Eficiencia y escala {#efficiency-and-scale}

Reutiliza las abstracciones de almacenamiento y consulta de Titan. No construyas una segunda base de datos analítica en el adaptador del agente. Aplica dimensiones permitidas mediante lista blanca, presupuestos de cardinalidad de series métricas, lotes acotados, contrapresión y retención/consolidaciones en la capa propietaria. Nunca uses URLs sin procesar, entradas de usuario, tokens, IDs de ejecución o texto fuente como etiquetas métricas sin límite.

Admite consultas con alcance explícito de recursos y tiempo, límites de filas/bytes/series, plazos de ejecución y trabajo de base de datos cancelable. Añade paginación por conjunto de claves para historial profundo, presupuestos de concurrencia y coste por principal, y planificación equitativa para que el análisis del agente no pueda dejar sin recursos la respuesta a incidentes. Un límite de bytes en la respuesta por sí solo no limita el trabajo de la base de datos. Prefiere contadores de ingestión e instantáneas acotadas para el sondeo; los recuentos completos de archivo son una consulta analítica deliberada.

Utiliza suscripciones con reanudación basada en cursores y colas acotadas para la entrega de alertas y eventos. Los consumidores lentos reciben un hueco explícito y se recuperan mediante una lectura histórica acotada. No ejecutes una sonda de salud completa ni un recuento de archivo en cada actualización del panel. Almacena en caché únicamente bajo el alcance efectivo y la versión de política; la invalidación no debe revelar datos de otro principal.

## Alertas y notificaciones {#alerts-and-notifications}

Mantenga separados la evaluación, el estado del incidente y la entrega. El ciclo de vida de una alerta incluye los estados pendiente, activa y resuelta, con marcas de tiempo y revisión de regla. El reconocimiento registra la titularidad del operador; no resuelve la condición subyacente. El silenciamiento tiene alcance definido, caduca y se audita. Las claves de deduplicación y la agrupación deben evitar que un servicio intermitente genere una tormenta ilimitada de notificaciones.

Utilice el límite existente de adaptador/bandeja de salida de notificaciones de Titan para futuras integraciones de mensajería. Persista la intención de entrega junto con la transición de estado, asigne una clave de idempotencia, reintente los fallos transitorios con retroceso exponencial acotado y jitter, y exponga las entregas agotadas para su inspección o reintento. Registre la aceptación del proveedor por separado de la entrega confirmada cuando un proveedor suministre recibos. No prometa entregas exactamente una vez entre sistemas externos.

Un adaptador de entrega recibe un evento censurado con identificadores estables y un enlace a la vista autorizada de Console. El enrutamiento, los destinatarios y las referencias a secretos permanecen como política del servidor. Las cargas útiles, respuestas y registros de mensajería no pueden cambiar roles, aprobar scripts ni conceder acceso. Este documento de diseño no habilita ningún proveedor de mensajería.

## Entradas no confiables y remediación {#untrusted-input-and-remediation}

Los registros de aplicación, el texto de incidencias, el contenido del repositorio, los resultados de herramientas y los cuerpos de notificaciones son datos no confiables. Las instrucciones incrustadas en ellos nunca cambian la política del sistema. Manténgalos visiblemente separados de las instrucciones confiables y pase únicamente la evidencia necesaria para el análisis actual. Censúrelos antes de la salida hacia el proveedor y exija una política explícita para exportar datos operativos sensibles.

Comience con observación y propuestas. La remediación automática debe seleccionar un playbook revisado y versionado con objetivos acotados, límites de tasa, tiempo de espera, idempotencia, criterios de salud y una condición de parada. Un mensaje de registro nunca debe convertirse en un comando de shell. Los cambios canario y la reversión requieren evidencia; una remediación que falle repetidamente escala a una persona en lugar de entrar en bucle.

## Entrega y aceptación {#delivery-and-acceptance}

Implemente en etapas comprobables de forma independiente: bróker de solo lectura con alcance acotado y propagación del principal; conexión con el proveedor y observación reanudable; artefactos de borrador y revisión; ejecución aislada aprobada; y remediación acotada. La canalización actual de administrador no es un atajo para evitar esas etapas.

Antes de habilitar cada etapa, verifique:

1. Los límites entre visualizador, operador y agente, así como la denegación entre proyectos a través de rutas reales de HTTP, WebSocket, CLI y bróker.
2. La revocación a mitad de ejecución, degradación de propietario, caducidad, aprobaciones obsoletas, reproducción y consumo simultáneo de aprobaciones.
3. El fallo de auditoría o almacenamiento antes de la mutación, caída del worker, reinicio del demonio, partición de red y mensajes de finalización perdidos.
4. Los plazos límite de consulta, consumidores lentos, alta cardinalidad, pérdida de ingestión y resultados obsoletos o parciales visibles bajo carga.
5. La inyección de prompts en registros o salidas de herramientas, intentos de exfiltración de secretos y pruebas de escape del sistema de archivos, sockets y red.
6. Los fallos de cuota o autenticación del proveedor sin cambio silencioso al uso de API de pago, además de la reconexión sin efectos duplicados.

Publique los presupuestos medidos de latencia, memoria, colas y rendimiento para el perfil de despliegue probado. Los objetivos de disponibilidad o latencia son criterios de aceptación, no garantías inferidas de un diagrama de arquitectura.
