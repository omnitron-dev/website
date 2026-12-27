---
id: "es/deployment/production-readiness"
slug: "/es/docs/deployment/production-readiness"
title: "Preparación para producción"
description: "Una lista de verificación práctica de aceptación para despliegue, observabilidad, control de acceso y recuperación."
locale: "es"
canonicalId: "deployment/production-readiness"
canonicalSha256: "982df57bb916b89a"
---

# Preparación para producción {#production-readiness}

Un proceso que inicia es solo la primera verificación. Antes de admitir tráfico de producción, verifica el contrato de la aplicación, sus dependencias, el artefacto de despliegue y la ruta de recuperación.

## Define qué está listo {#define-what-is-ready}

| Criterio | Evidencia por recopilar | Referencia |
| --- | --- | --- |
| Compilación | Un artefacto reproducible a partir de un commit y un lockfile conocidos | [Despliegue](./index.md) |
| Configuración | Valores requeridos validados; secretos suministrados en tiempo de ejecución | [Configuración](../omnitron/configuration.md) |
| Datos | Migraciones completadas y credenciales de la aplicación probadas | [Base de datos](../titan/modules/database.mdx) |
| Aplicación | Una llamada RPC real tiene éxito con la identidad prevista | [Netron](../titan/netron.md) |
| Disponibilidad | Las dependencias requeridas son accesibles; los fallos retiran el estado de disponibilidad | [Salud](../titan/modules/health.mdx) |
| Observabilidad | Los errores, la saturación y los fallos de dependencias son visibles | [Observabilidad](../omnitron/observability.md) |
| Recuperación | Existen un artefacto previo y un procedimiento de restauración de datos probado | [Referencia de la CLI](../omnitron/cli.md) |

Trata estos puntos como criterios de aceptación para tu propia carga de trabajo. La presencia de un módulo por sí sola no demuestra el cumplimiento de ningún criterio.

## Establece el límite de acceso {#set-the-access-boundary}

Vincula los endpoints de control locales a la interfaz de loopback o a una red restringida. Termina TLS en un proxy de confianza cuando corresponda. Configura la autenticación y la autorización a nivel de método antes de publicar endpoints RPC.

Prueba las operaciones permitidas y denegadas con identidades separadas. Comprueba que los registros y los errores visibles para el cliente no expongan credenciales ni detalles de la infraestructura. Mantén la política de origen del navegador separada de la autenticación: CORS controla el comportamiento del navegador, no el acceso de servidor a servidor.

Consulta [seguridad de módulos](../titan/modules/security-checklist.mdx) y [autenticación de operadores](../omnitron/auth-rbac.md).

## Observa las señales adecuadas {#observe-the-right-signals}

Supervisa los errores de solicitudes, la latencia, los reinicios de procesos, la saturación de recursos y las dependencias requeridas por cada aplicación. Asigna a cada alerta un responsable y una acción concreta.

El listener de métricas del daemon sirve `/metrics` y `/healthz`. El módulo de salud de Titan expone el estado de salud de la aplicación sobre RPC; importarlo no agrega rutas HTTP de salud a tu aplicación. Configura tu ingress o sonda de plataforma contra un endpoint que hayas implementado realmente.

Una comprobación de actividad (liveness) responde si el proceso debe reiniciarse. Una comprobación de disponibilidad (readiness) responde si debe recibir tráfico. Una caída de una dependencia no debería generar automáticamente un ciclo interminable de reinicios.

## Ensaya un lanzamiento {#rehearse-a-release}

1. Compila desde una copia de trabajo limpia y conserva la revisión de origen y el artefacto.
2. Ejecuta las migraciones de base de datos con las credenciales y la política de bloqueo previstas.
3. Despliega en un entorno de staging con una configuración representativa.
4. Ejecuta una llamada RPC autenticada y los recorridos importantes del usuario final.
5. Interrumpe una dependencia y confirma los tiempos de espera, las alertas y la recuperación.
6. Envía SIGTERM bajo carga y verifica un apagado acotado en el tiempo.
7. Restaura el artefacto anterior y verifica su compatibilidad con el esquema.

Cuando utilices el supervisor, sigue su documentación de [orquestador](../omnitron/orchestrator.md) y [prácticas operativas](../omnitron/best-practices.md). Cuando ejecutes Titan directamente, tu gestor de procesos es responsable de la política de reinicio y despliegue gradual.

## Coordina procesos supervisados de forma independiente {#coordinate-independently-supervised-processes}

Registra por separado los artefactos del backend, del guardian y del propietario de ejecución, junto con el inventario de aplicaciones, los stacks habilitados, el estado de vigilancia y las definiciones de servicios nativos. Un traspaso de controlador debe preservar la identidad del propietario y los procesos de aplicación; verifica después la reconexión RPC y la entrega duradera de registros y outbox. Un cambio en el PID del controlador es esperado, mientras que un reinicio de la aplicación requiere una explicación.

Si es necesario reemplazar al propietario, prepara una ventana de mantenimiento acotada y los artefactos anteriores antes de detenerlo. Exige un comprobante de apagado limpio del propietario y confirma que sus procesos hijos hayan finalizado antes de iniciar un reemplazo. No borres un punto de control de propiedad para eludir un apagado incierto. Restaura los stacks habilitados y la vigilancia a partir de la intención declarada, y comprueba tanto la disponibilidad del dominio como la presencia del proceso antes de pasar al siguiente host.

Mantén los contenidos privados de copias de seguridad y configuración en su host propietario siempre que sea posible; un plan de revisión puede incluir rutas, sumas de verificación y resultados de verificación. Valida las copias de seguridad en línea de SQLite mediante la API de respaldo de SQLite y comprobaciones de integridad. Leer correctamente un volcado de base de datos demuestra que el archivo es legible, no que la restauración de la base de datos sea exitosa; registra qué verificación se ejecutó realmente.

## Mantén separados el rollback y la restauración {#keep-rollback-and-restore-separate}

Revertir el código no deshace un cambio de esquema o de datos. Prefiere migraciones aditivas cuando las versiones antigua y nueva deban coexistir. Realiza copias de seguridad adecuadas para tu almacén de datos y verifica una restauración en un entorno aislado.

Registra el punto de recuperación que puedes tolerar y el tiempo que toma realmente una restauración. Almacena las credenciales de respaldo por separado de las credenciales de la aplicación. Evita descubrir durante un incidente que la copia de seguridad depende del mismo host que falló.

## Diagnostica un fallo {#diagnose-a-failure}

| Síntoma | Primeras comprobaciones |
| --- | --- |
| El listener rechaza conexiones | Estado del proceso, dirección vinculada, puerto y destino del proxy |
| Falta el servicio RPC | ID exacto del servicio, registro del proveedor y registros de exposición |
| La autenticación tiene éxito pero las llamadas fallan | Lista de roles del método, audiencia del token e identidad del llamante |
| Reaparece un contenedor detenido | [Reconciliación de infraestructura](../omnitron/infrastructure.md); cambia la intención declarada mediante el supervisor |
| Un lanzamiento inicia pero el tráfico falla | Migraciones, configuración en tiempo de ejecución, conectividad con dependencias y disponibilidad |
| El apagado excede su tiempo límite | Solicitudes pendientes, recursos abiertos y plazos de los hooks del ciclo de vida |

Conserva notas del incidente con la revisión de la aplicación, los cambios de configuración, la línea de tiempo y la evidencia observada. Continúa con [Solución de problemas](../troubleshooting.md) para síntomas específicos por paquete.
