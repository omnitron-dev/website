---
sidebar_position: 2
id: "es/getting-started/quickstart"
slug: "/es/docs/getting-started/quickstart"
title: "Inicio rápido"
description: "Compila un servicio de Titan, enlaza un transporte HTTP y llámalo desde un cliente tipado."
locale: "es"
canonicalId: "getting-started/quickstart"
canonicalSha256: "1565b9a265c902f7"
---

# Tu primer servicio {#your-first-service}

Ejecuta dos procesos de Node en tu portátil. Uno escucha en `127.0.0.1:3000`.
El otro llama a `signals.read()` y debería imprimir `{ status: 'online' }`.

Necesitas **Node.js 22+**, npm y dos terminales. El [registro permite lecturas públicas](./package-registry.md#access).
Este ejemplo se ejecuta sin base de datos, Docker ni supervisor.

## Dentro de la llamada {#inside-the-call}

El cliente envía un `POST` a `/netron/invoke`. Ambas llamadas siguientes llegaron
al mismo servidor. Cambia de versión para comparar las respuestas registradas del SDK
0.4.39. Esta página no envía ninguna solicitud a tu máquina.

<RequestTrace hydrate="visible" locale="es" />

Con `signals@1.0.0`, el servidor devuelve HTTP 200 y el cliente se resuelve con
`{ status: 'online' }`. Si en su lugar solicitas `signals@2.0.0`, el servidor
devuelve HTTP 404. El nombre del método es válido en ambas llamadas. La versión del servicio
decide si la solicitud llega al método.

## 1. Crea el proyecto {#1-create-the-project}

```bash
mkdir signal-service
cd signal-service
npm init -y
npm pkg set type=module
npm config set registry=https://registry.omnitron.dev/ --location=project
npm install --save-exact @omnitron-dev/titan@0.4.39 @omnitron-dev/netron-browser@0.4.39
npm install -D --save-exact @typescript/typescript6@6.0.2 @types/node@26.6.6
mkdir src
```

Mantén juntos `package-lock.json` y la URL del registro del proyecto. Para un espacio de trabajo
existente, consulta el [enrutamiento de ámbitos](./package-registry.md#project). Crea `tsconfig.json` en la raíz del proyecto.

```json title="tsconfig.json"
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "skipLibCheck": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "useDefineForClassFields": false
  },
  "include": ["src/**/*.ts"]
}
```

El compilador fijado proporciona `tsc6` y emite los metadatos de decoradores que utiliza Titan.
La eliminación de tipos integrada de Node para TypeScript no compila esos decoradores.

## 2. Declara el servicio {#2-declare-the-service}

```typescript title="src/signals.service.ts"
import { Service, Public } from '@omnitron-dev/titan/decorators';

@Service('signals@1.0.0')
export class SignalsService {
  @Public()
  async read(): Promise<{ status: string }> {
    return { status: 'online' };
  }
}
```

`@Service` le da al servicio su identidad en la red. `@Public()` expone el
método a los llamadores RPC. Este ejemplo no tiene autenticación y no acepta
argumentos; está pensado para ejecutarse en tu máquina local.

## 3. Registra el módulo y el transporte {#3-register-the-module-and-transport}

```typescript title="src/main.ts"
import { Application, Module } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { SignalsService } from './signals.service.js';

@Module({ providers: [SignalsService] })
class AppModule {}

const app = await Application.create(AppModule);
const netron = app.netron;
if (!netron) throw new Error('Netron is unavailable');

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', {
  name: 'api',
  options: { host: '127.0.0.1', port: 3000 },
});

await app.start();
console.log('Signals service ready at http://127.0.0.1:3000');
```

Registra los transportes **antes** de `app.start()`. El registro almacena la configuración
del servidor; el inicio abre el listener y expone las instancias de los servicios.
La aplicación instala manejadores de cierre ordenado de forma predeterminada.

Compila y ejecuta:

```bash
npm exec -- tsc6
node dist/main.js
```

Mantén esta terminal en ejecución. El mensaje de disponibilidad aparece una vez completado
el inicio. Detén el proceso con Ctrl+C cuando termines.

## 4. Realiza una llamada tipada {#4-make-a-typed-call}

```typescript title="src/client.ts"
import { createClient } from '@omnitron-dev/netron-browser';
import type { SignalsService } from './signals.service.js';

const client = createClient({ url: 'http://127.0.0.1:3000', transport: 'http' });
try {
  await client.connect();
  const signals = client.service<SignalsService>('signals@1.0.0');
  console.log(await signals.read());
} finally {
  await client.disconnect();
}
```

En una segunda terminal, desde el mismo directorio del proyecto:

```bash
npm exec -- tsc6
node dist/client.js
```

Salida esperada:

```text
{ status: 'online' }
```

El cliente importa únicamente el **tipo** del servicio. La implementación del backend permanece en el servidor.

Para reproducir el 404, cambia únicamente la cadena del cliente a `signals@2.0.0`,
vuelve a compilar y ejecuta el cliente. El servidor debería seguir activo. Restaura la
versión original y vuelve a ejecutar el cliente para verificar la recuperación. Detén el servidor
en la primera terminal con Ctrl+C.

## Si falla {#if-it-fails}

| Síntoma | Comprobación |
| --- | --- |
| Acceso denegado al paquete | [Verifica la URL del registro y las reglas de ámbito](./package-registry.md#troubleshooting) antes de reintentar. |
| `EADDRINUSE` | Otro proceso ocupa el puerto 3000. Elige un puerto libre en ambos archivos. |
| Conexión rechazada | Inicia primero el servidor y confirma su mensaje de disponibilidad. |
| Servicio no encontrado | Haz coincidir exactamente `signals@1.0.0` y registra la clase como proveedor. |
| Error de compilación de decoradores | Usa la configuración anterior y compila con `tsc6`. |
| `Netron is unavailable` | Mantén habilitados los módulos principales de Titan para este ejemplo. |

## Amplía el servicio {#extend-the-service}

Agrega [validación](../titan/validation/overview.md) antes de aceptar entradas no confiables
y [autenticación](../titan/netron/authentication.md) antes de exponer
métodos protegidos. Los tipos por sí solos no garantizan ninguno de estos límites.

Continúa con el [ciclo de vida de la aplicación](../titan/application/index.md),
la [referencia de transportes](../titan/netron/transports.md) o
los [enlaces para React](../frontend/netron/react.md).
