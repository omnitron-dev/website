---
sidebar_position: 0
id: "es/getting-started/package-registry"
slug: "/es/docs/getting-started/package-registry"
title: "Registro de paquetes"
description: "Instala paquetes publicados sin un token, comprueba el origen del paquete y resuelve errores de enrutamiento o integridad."
locale: "es"
canonicalId: "getting-started/package-registry"
canonicalSha256: "9898757996f9cc06"
---

# Conéctate al registro de Omnitron {#connect-to-the-omnitron-registry}

**Puedes instalar paquetes sin iniciar sesión.** Usa `https://registry.omnitron.dev/` para Omnitron, Xec, Kysera y sus dependencias de terceros. Solo quienes publican necesitan acceso especial.

| Qué necesitas | Por dónde empezar |
| --- | --- |
| Verificar el primer paquete | [Lee la versión publicada](#access) |
| Configurar una aplicación | [Configura el registro del proyecto](#project) |
| Compilar en CI | [Usa el lockfile congelado](#ci) |
| Publicar una versión de la plataforma | [Proceso de publicación](../community/contributing.md#release-process) |

## 1. Comprueba el acceso a los paquetes {#access}

Antes de cambiar cualquier configuración del proyecto, comprueba la versión exacta de Titan utilizada en la [guía de inicio rápido](./quickstart.md).

```bash
npm view @omnitron-dev/titan@0.4.46 version --registry=https://registry.omnitron.dev/
```

Se espera `0.4.46`. Esto comprueba los metadatos publicados de un paquete específico. La raíz del registro o un ping por sí solos no pueden confirmar que esa versión esté disponible.

## 2. Configura el registro del proyecto {#project}

El registro aloja paquetes de `@omnitron-dev`, `@xec-sh` y `@kysera`, y actúa como proxy para dependencias de terceros. Configura tanto la ruta predeterminada como las rutas específicas de cada ámbito para mantener esas descargas juntas.

### npm {#npm}

Agrega las siguientes entradas al archivo `.npmrc` del proyecto. npm ignora el archivo del proyecto en instalaciones globales, así que pasa `--registry=https://registry.omnitron.dev/` al instalar una CLI global.

```ini
registry=https://registry.omnitron.dev/
@omnitron-dev:registry=https://registry.omnitron.dev/
@xec-sh:registry=https://registry.omnitron.dev/
@kysera:registry=https://registry.omnitron.dev/
```

### pnpm 12 {#pnpm}

Combina esta asignación en `pnpm-workspace.yaml` en la raíz del espacio de trabajo. Conserva los paquetes existentes del espacio de trabajo y demás configuraciones. La entrada `@` establece el registro predeterminado. Las otras entradas enrutan explícitamente los tres ámbitos propios.

```yaml
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Comprueba la ruta desde el espacio de trabajo antes de instalar. La URL del tarball debe empezar por `https://registry.omnitron.dev/`.

```bash
pnpm view @omnitron-dev/titan dist.tarball
pnpm view @xec-sh/cli version
pnpm view @kysera/core version
```

## 3. Instala y verifica {#verify}

Para un proyecto nuevo, sigue la [guía de inicio rápido](./quickstart.md). Para una copia existente del repositorio, usa su gestor fijado y su lockfile. Con `pnpm-lock.yaml`, ejecuta `pnpm install --frozen-lockfile`. Con `package-lock.json`, ejecuta `npm ci`.

Un commit de código fuente, un paquete publicado y un demonio en ejecución pueden tener versiones distintas. Compara el paquete instalado con la etiqueta del registro antes de diagnosticar una actualización.

```bash
npm ls @omnitron-dev/titan
npm view @omnitron-dev/titan dist-tags.latest
```

Para una versión exacta, compara su `dist.integrity` con el lockfile y el SHA-512 del [archivo descargado](../omnitron/releases.md#promoting-a-dependency-from-npm). Para un nodo en ejecución, [inspecciona cada rol](../omnitron/cli.md#check-a-running-node).

## Lee paquetes en CI {#ci}

Confirma en el repositorio el enrutamiento del registro, la fijación del gestor de paquetes y el lockfile. Instala con el mismo comando congelado que ejecutas localmente. Mantén las credenciales de publicación fuera de los trabajos de compilación, cachés y registros.

La [compilación del sitio web](../lumen/this-site.md) verifica el archivo del gestor de paquetes frente a su lockfile antes de instalar. La publicación utiliza un [flujo de trabajo de publicación](../community/contributing.md#release-process) independiente.

## Diagnostica una instalación {#troubleshooting}

| Síntoma | Siguiente comprobación |
| --- | --- |
| `401` o `E401` al instalar | Comprueba la URL efectiva y cualquier credencial de registro obsoleta en tu configuración de usuario. Repite [la verificación del paquete](#access) desde un entorno limpio. |
| `403` | Comprueba el ámbito y la operación. El acceso público de lectura no otorga permisos de publicación. |
| `404` | Comprueba el paquete y la versión exactos con `npm view`. Confirma que la versión fue publicada. |
| Una solicitud va a un registro antiguo | Comprueba la asignación del espacio de trabajo, las anulaciones de entorno y las URLs explícitas de archivo en el lockfile. Valida el resumen criptográfico del archivo antes de cambiar una URL bloqueada. |
| pnpm informa que un paquete es demasiado reciente | Un archivo importado puede tener una marca de tiempo de publicación reciente. Espera la ventana de antigüedad o solicita una excepción temporal para la versión exacta después de verificar el SHA-512. Mantén habilitada la política del espacio de trabajo. |
| Discrepancia de integridad | Detente. Compara la versión exacta, la respuesta del registro, el lockfile y el recibo de publicación antes de volver a intentarlo. |

El registro no tiene un endpoint de auditoría. La [compilación del sitio web](../lumen/this-site.md) comprueba las versiones bloqueadas por separado. El acceso a los paquetes y las comprobaciones de avisos de seguridad pueden fallar de forma independiente.
