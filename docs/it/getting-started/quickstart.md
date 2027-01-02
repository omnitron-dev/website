---
sidebar_position: 2
id: "it/getting-started/quickstart"
slug: "/it/docs/getting-started/quickstart"
title: "Guida rapida"
description: "Compila un servizio Titan, associa un trasporto HTTP e chiamalo da un client tipizzato."
locale: "it"
canonicalId: "getting-started/quickstart"
canonicalSha256: "0b42d063d8c813f4"
---

# Il tuo primo servizio {#your-first-service}

Esegui due processi Node sul tuo computer. Uno resta in ascolto su `127.0.0.1:3000`.
L'altro chiama `signals.read()` e dovrebbe stampare `{ status: 'online' }`.

Hai bisogno di **Node.js 22+**, npm e due terminali. Il [registro consente letture pubbliche](./package-registry.md#access).
Questo esempio viene eseguito senza database, Docker o un supervisor.

## Dentro la chiamata {#inside-the-call}

Il client invia una richiesta `POST` a `/netron/invoke`. Entrambe le chiamate seguenti
hanno raggiunto lo stesso server. Cambia versione per confrontare le risposte registrate dall'SDK
0.4.49. Questa pagina non invia alcuna richiesta alla tua macchina.

<RequestTrace hydrate="visible" locale="it" />

Con `signals@1.0.0`, il server restituisce HTTP 200 e il client si risolve con
`{ status: 'online' }`. Se invece richiedi `signals@2.0.0`, il server
restituisce HTTP 404. Il nome del metodo è valido in entrambe le chiamate. È la versione del servizio
a decidere se la richiesta raggiunge il metodo.

## 1. Crea il progetto {#1-create-the-project}

```bash
mkdir signal-service
cd signal-service
npm init -y
npm pkg set type=module
npm config set registry=https://registry.omnitron.dev/ --location=project
npm install --save-exact @omnitron-dev/titan@0.4.49 @omnitron-dev/netron-browser@0.4.49
npm install -D --save-exact @typescript/typescript6@6.0.2 @types/node@26.6.6
mkdir src
```

Mantieni insieme `package-lock.json` e l'URL del registro di progetto. Per un
workspace esistente, verifica il [routing degli scope](./package-registry.md#project). Crea `tsconfig.json` nella root del progetto.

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

Il compilatore fissato fornisce `tsc6` ed emette i metadati dei decoratori utilizzati da Titan.
Lo stripping TypeScript integrato in Node non compila questi decoratori.

## 2. Dichiara il servizio {#2-declare-the-service}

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

`@Service` assegna al servizio la sua identità di rete. `@Public()` espone il
metodo ai chiamanti RPC. Questo esempio non prevede autenticazione e non accetta
argomenti; è pensato per essere eseguito sulla tua macchina locale.

## 3. Registra il modulo e il trasporto {#3-register-the-module-and-transport}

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

Registra i trasporti **prima** di `app.start()`. La registrazione memorizza la configurazione
del server; l'avvio apre il listener ed espone le istanze dei servizi.
L'applicazione installa per impostazione predefinita i gestori di arresto controllato.

Compila ed esegui:

```bash
npm exec -- tsc6
node dist/main.js
```

Lascia questo terminale in esecuzione. Il messaggio di disponibilità appare al termine
dell'avvio. Arresta il processo con Ctrl+C quando hai finito.

## 4. Esegui una chiamata tipizzata {#4-make-a-typed-call}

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

In un secondo terminale, dalla stessa directory del progetto:

```bash
npm exec -- tsc6
node dist/client.js
```

Output atteso:

```text
{ status: 'online' }
```

Il client importa soltanto il **tipo** del servizio. L'implementazione di backend rimane sul server.

Per riprodurre il 404, modifica solo la stringa nel client in `signals@2.0.0`,
ricompila ed esegui nuovamente il client. Il server dovrebbe restare attivo. Ripristina la
versione originale ed esegui di nuovo il client per verificare il ripristino. Arresta il server
nel primo terminale con Ctrl+C.

## In caso di errore {#if-it-fails}

| Sintomo | Verifica |
| --- | --- |
| Accesso al pacchetto negato | [Controlla l'URL del registro e le regole degli scope](./package-registry.md#troubleshooting) prima di riprovare. |
| `EADDRINUSE` | Un altro processo occupa la porta 3000. Scegli una porta libera in entrambi i file. |
| Connessione rifiutata | Avvia prima il server e verifica il messaggio di disponibilità. |
| Servizio non trovato | Fai corrispondere esattamente `signals@1.0.0` e registra la classe come provider. |
| Errore di compilazione dei decoratori | Usa la configurazione sopra e compila con `tsc6`. |
| `Netron is unavailable` | Mantieni abilitati i moduli core di Titan per questo esempio. |

## Estendi il servizio {#extend-the-service}

Aggiungi la [validazione](../titan/validation/overview.md) prima di accettare
input non attendibili e l'[autenticazione](../titan/netron/authentication.md) prima di esporre
metodi protetti. I tipi da soli non impongono nessuno dei due confini.

Prosegui con il [ciclo di vita dell'applicazione](../titan/application/index.md),
il [riferimento ai trasporti](../titan/netron/transports.md) o i
[binding React](../frontend/netron/react.md).
