---
sidebar_position: 2
id: "es/community/security"
slug: "/es/docs/community/security"
title: "Política de seguridad"
description: "Cómo reportar vulnerabilidades + versiones compatibles + SLA de divulgación."
locale: "es"
canonicalId: "community/security"
canonicalSha256: "7482d9458ba08f34"
---

# Política de seguridad {#security-policy}

## Versiones compatibles {#supported-versions}

| Versión | Compatible |
| ------- | :-------: |
| `0.x.x` (actual) | ✓ |
| Versiones de desarrollo previas a `0.1.0` | ✗ |

Una vez que comiencen las versiones estables, los periodos de soporte serán:

- **Versión principal actual** — correcciones completas de seguridad y errores.
- **Versión principal anterior** — solo correcciones de seguridad durante 12 meses después
  del lanzamiento de la siguiente versión principal.

## Reportar una vulnerabilidad {#reporting-a-vulnerability}

**No abras incidencias públicas en GitHub** para reportes de seguridad.

Envía los reportes por correo electrónico a: **security@omnitron.dev**

Incluye:

1. Paquete(s) y versión(es) afectado(s).
2. Una descripción clara de la vulnerabilidad.
3. Pasos para reproducirla o código de prueba de concepto.
4. Evaluación del impacto (exposición de datos, RCE, DoS, etc.).
5. Mitigación sugerida, si se conoce.
6. Tu nombre y afiliación (opcional — para otorgar crédito).

Para material sensible, utiliza el correo electrónico inicial para acordar un canal privado y verifica la clave de cifrado del destinatario antes de compartir archivos adjuntos.

## Qué sucede después {#what-happens-next}

| Plazo | Qué hacemos |
| -------- | ---------- |
| **24 horas** | Confirmamos la recepción de tu reporte. |
| **72 horas** | Evaluación inicial; clasificación de gravedad. |
| **7 días** | Vulnerabilidad confirmada → corrección en desarrollo; asignación de CVE si corresponde. |
| **30 días** | Publicación del parche (antes para vulnerabilidades críticas o explotadas activamente). |
| **+30 días** | Divulgación pública con tu crédito (si lo deseas). |

Para problemas excepcionalmente graves (explotación activa, impacto
masivo), los plazos se reducen: coordinamos contigo una vía
más rápida.

## Clasificación de gravedad {#severity-classification}

Utilizamos las puntuaciones base de CVSS v3.1:

| Puntuación | Gravedad | Respuesta |
| ----- | -------- | -------- |
| 9.0 – 10.0 | **Crítica** | Parche en un plazo de 7 días; divulgación coordinada |
| 7.0 – 8.9  | **Alta** | Parche en un plazo de 14 días |
| 4.0 – 6.9  | **Media** | Parche en la próxima versión regular (≤ 30 días) |
| 0.1 – 3.9  | **Baja** | Parche en la próxima versión regular (≤ 60 días) |

## Divulgación {#disclosure}

Cuando se publica una corrección:

1. Publicamos un **aviso de seguridad** en GitHub.
2. Las notas de la versión destacan la corrección con una referencia CVE (si se
   asignó una) y dan crédito a quien la reportó.
3. Se notifica a los usuarios a través de:
   - El feed de versiones en el sitio de documentación.
   - GitHub Security Advisories.
   - El aviso de seguridad del paquete npm `@omnitron-dev/titan`.

## Alcance {#scope}

Dentro del alcance: todos los paquetes npm bajo `@omnitron-dev/*` publicados desde
el repositorio [omni](https://github.com/omnitron-dev/omni).

Fuera del alcance:

- El sitio de documentación en omnitron.dev (repórtalo en las incidencias de GitHub; no
  es sensible en materia de seguridad).
- Complementos de terceros / módulos de la comunidad — repórtalos a sus
  responsables de mantenimiento.
- Problemas en dependencias upstream — repórtalos primero a esos proyectos;
  coordinaremos la aplicación de parches aguas abajo.

## Qué revisamos primero {#what-we-look-at-first}

Áreas de mayor riesgo:

1. **Autenticación** — verificación de JWT, gestión de sesiones, vinculación de
   tokens, rotación de tokens de actualización.
2. **RPC** — análisis del formato de transmisión (MessagePack), middleware,
   autenticación de rutas.
3. **Base de datos** — RLS, construcción de consultas, vinculación de parámetros.
4. **Supervisión de procesos** — RBAC del demonio de Omnitron, almacenamiento de
   secretos, aislamiento de procesos secundarios.
5. **Aprovisionamiento de infraestructura** — configuración de contenedores Docker,
   ejecución SSH en bare-metal.

## Salón de la fama {#hall-of-fame}

Investigadores que divulgaron vulnerabilidades de forma responsable (con
permiso para ser nombrados):

*Ninguno todavía — la plataforma es demasiado joven para tener una lista. Sé el primero.*

## Guías de endurecimiento {#hardening-guidance}

Listas de verificación para despliegue en producción por módulo:
[Lista de verificación de seguridad](../titan/modules/security-checklist.mdx).

Endurecimiento del lado del operador:
[Autenticación y RBAC de Omnitron](../omnitron/auth-rbac.md) y
[Mejores prácticas](../omnitron/best-practices.md).

## Avisos anteriores {#past-advisories}

Consulta los [avisos de seguridad del proyecto](https://github.com/omnitron-dev/omni/security/advisories) para ver los reportes publicados y las versiones afectadas.

## Contacto {#contact}

- **Reportes de vulnerabilidades**: security@omnitron.dev (PGP opcional)
- **Preguntas generales sobre seguridad**: plantéalas en GitHub Discussions

Gracias por ayudar a mantener segura la plataforma.
