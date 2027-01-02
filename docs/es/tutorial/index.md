---
sidebar_position: 1
id: "es/tutorial/index"
slug: "/es/docs/tutorial"
title: "Resumen"
description: "Un tutorial de 6 pasos: desde una carpeta vacía hasta una aplicación desplegada."
locale: "es"
canonicalId: "tutorial/index"
canonicalSha256: "e1cc4ea7dd613301"
---

# Tutorial — de cero al despliegue {#tutorial-from-zero-to-deployed}

Parte de la [primera llamada HTTP](../getting-started/quickstart.md#inside-the-call).
Cada paso añade una capa e incluye una verificación antes de continuar. Usa la
misma versión del SDK de Omnitron en todo el espacio de trabajo. Estos ejemplos están orientados a la versión 0.4.48.

Al terminar tendrás:
- Un backend de Titan con autenticación y base de datos.
- Un frontend con React + Prism + netron-react.
- Pruebas unitarias, de integración y E2E.
- Un despliegue en Docker Compose en un único host.

## Los pasos {#the-steps}

| Paso | Qué construyes | Tiempo |
| ---- | -------------- | ------ |
| [1. Estructura inicial](./01-scaffold.md) | Monorrepositorio vacío → primera aplicación Titan que saluda | 10 min |
| [2. Servicio](./02-service.md) | Un servicio RPC tipado respaldado por una base de datos real | 20 min |
| [3. Autenticación](./03-auth.md) | Inicio de sesión con JWT, sesiones y métodos restringidos por rol | 25 min |
| [4. Interfaz frontend](./04-frontend.md) | Interfaz de React + Prism + netron-react que llama a tu servicio | 30 min |
| [5. Pruebas](./05-tests.md) | Cobertura de pruebas unitarias, de módulo, de integración y E2E | 25 min |
| [6. Despliegue](./06-deploy.md) | Pila de Docker Compose en un servidor | 30 min |

Total: ~2,5 horas desde cero.

## Convenciones {#conventions}

- Comienza cada paso en la raíz del espacio de trabajo. Crea los directorios padre
  para los archivos mostrados y reemplaza cualquier marcador indicado como `<like this>`.
- Cada paso parte del punto en que terminó el anterior.
- El código final reside en `apps/api/` + `apps/web/` dentro de tu
  monorrepositorio.

## Requisitos previos {#prerequisites}

- [Node.js para el servicio y el supervisor](../getting-started/installation.md#prerequisites)
- pnpm 12 con [enrutamiento del registro de paquetes del proyecto](../getting-started/package-registry.md#pnpm)
- Docker para PostgreSQL local y el paso de despliegue
- El cliente `psql` para los archivos SQL de los pasos 2 y 3
- Un editor de código (se recomienda VS Code para TypeScript)

## Qué asume este tutorial que ya sabes {#what-this-tutorial-assumes-you-know}

- TypeScript a nivel de «he llevado una aplicación real a producción».
- React a nivel de «useState + useEffect».
- Algo de SQL.
- Nociones básicas de Git.

Lo que **no** necesitas:

- Experiencia con DI (la introduciremos según sea necesario).
- Frameworks RPC (Netron se explicará por sí mismo).
- Decoradores (a nivel de TypeScript, aprendidos mediante ejemplos).

## Al terminar {#when-youre-done}

Sabrás cómo:
- Definir un servicio Titan y exponerlo a través de Netron.
- Usar el contenedor de DI de forma efectiva.
- Conectar la autenticación y RLS.
- Construir una interfaz React con tipos de extremo a extremo.
- Probar en cada capa.
- Llevar a producción.

Luego profundiza con la [documentación de referencia](../intro.md): cada
módulo, cada API y cada receta.
