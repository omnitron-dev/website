---
sidebar_position: 2
id: "de/getting-started/quickstart"
slug: "/de/docs/getting-started/quickstart"
title: "Schnellstart"
description: "Kompilieren Sie einen Titan-Service, binden Sie einen HTTP-Transport an und rufen Sie ihn über einen typisierten Client auf."
locale: "de"
canonicalId: "getting-started/quickstart"
canonicalSha256: "03104a87e26c2e54"
---

# Ihr erster Service {#your-first-service}

Starten Sie zwei Node-Prozesse auf Ihrem Laptop. Einer lauscht auf `127.0.0.1:3000`.
Der andere ruft `signals.read()` auf und sollte `{ status: 'online' }` ausgeben.

Sie benötigen **Node.js 22+**, npm und zwei Terminals. Die [Registry erlaubt öffentlichen Lesezugriff](./package-registry.md#access).
Dieses Beispiel läuft ohne Datenbank, Docker oder einen Supervisor.

## Einblick in den Aufruf {#inside-the-call}

Der Client sendet eine `POST`-Anfrage an `/netron/invoke`. Beide folgenden Aufrufe
gingen an denselben Server. Wechseln Sie die Version, um die aufgezeichneten Antworten
aus SDK 0.4.51 zu vergleichen. Diese Seite sendet keine Anfragen an Ihren Rechner.

<RequestTrace hydrate="visible" locale="de" />

Mit `signals@1.0.0` gibt der Server HTTP 200 zurück, und der Client löst den Aufruf zu
`{ status: 'online' }` auf. Fragen Sie stattdessen `signals@2.0.0` an, liefert der Server
HTTP 404. Der Methodenname ist in beiden Aufrufen gültig. Die Service-Version
entscheidet, ob die Anfrage bei der Methode ankommt.

## 1. Projekt erstellen {#1-create-the-project}

```bash
mkdir signal-service
cd signal-service
npm init -y
npm pkg set type=module
npm config set registry=https://registry.omnitron.dev/ --location=project
npm install --save-exact @omnitron-dev/titan@0.4.51 @omnitron-dev/netron-browser@0.4.51
npm install -D --save-exact @typescript/typescript6@6.0.2 @types/node@26.6.6
mkdir src
```

Bewahren Sie `package-lock.json` und die Registry-URL des Projekts gemeinsam auf.
Prüfen Sie bei einem bestehenden Workspace das [Scope-Routing](./package-registry.md#project).
Erstellen Sie `tsconfig.json` im Hauptverzeichnis des Projekts.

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

Der festgelegte Compiler stellt `tsc6` bereit und erzeugt die Decorator-Metadaten,
die Titan verwendet. Das integrierte TypeScript-Stripping von Node kompiliert
diese Decorators nicht.

## 2. Service deklarieren {#2-declare-the-service}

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

`@Service` weist dem Service seine Übertragungsidentität zu. `@Public()` gibt die
Methode für RPC-Aufrufer frei. Dieses Beispiel enthält keine Authentifizierung und
akzeptiert keine Argumente; es ist für den lokalen Betrieb auf Ihrem Rechner vorgesehen.

## 3. Modul und Transport registrieren {#3-register-the-module-and-transport}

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

Registrieren Sie Transports **vor** `app.start()`. Die Registrierung speichert
die Serverkonfiguration; beim Start werden der Listener geöffnet und die
Service-Instanzen bereitgestellt. Die Anwendung installiert standardmäßig Handler
für ein geordnetes Herunterfahren.

Kompilieren und starten:

```bash
npm exec -- tsc6
node dist/main.js
```

Schließen Sie dieses Terminal nicht; der Prozess muss weiterlaufen. Die Bereitschaftsmeldung
erscheint, sobald der Start abgeschlossen ist. Beenden Sie den Prozess anschließend mit Strg+C.

## 4. Einen typisierten Aufruf senden {#4-make-a-typed-call}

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

In einem zweiten Terminal, im selben Projektverzeichnis:

```bash
npm exec -- tsc6
node dist/client.js
```

Erwartete Ausgabe:

```text
{ status: 'online' }
```

Der Client importiert ausschließlich den **Typ** des Services. Die Backend-Implementierung bleibt serverseitig.

Um den Fehler 404 nachzustellen, ändern Sie nur die Zeichenkette im Client auf `signals@2.0.0`,
kompilieren Sie erneut und starten Sie den Client. Der Server sollte weiterlaufen. Stellen Sie
die ursprüngliche Version wieder her und starten Sie den Client noch einmal, um die
Wiederherstellung zu bestätigen. Beenden Sie den Server im ersten Terminal mit Strg+C.

## Falls ein Fehler auftritt {#if-it-fails}

| Symptom | Prüfung |
| --- | --- |
| Paketzugriff verweigert | [Prüfen Sie die Registry-URL und die Scope-Regeln](./package-registry.md#troubleshooting), bevor Sie es erneut versuchen. |
| `EADDRINUSE` | Ein anderer Prozess belegt Port 3000. Wählen Sie in beiden Dateien einen freien Port. |
| Verbindung abgelehnt | Starten Sie zuerst den Server und bestätigen Sie die Bereitschaftsmeldung. |
| Service nicht gefunden | Geben Sie exakt `signals@1.0.0` an und registrieren Sie die Klasse als Provider. |
| Fehler bei der Decorator-Kompilierung | Verwenden Sie die obige Konfiguration und kompilieren Sie mit `tsc6`. |
| `Netron is unavailable` | Die Core-Module von Titan müssen für dieses Beispiel aktiviert bleiben. |

## Service erweitern {#extend-the-service}

Fügen Sie [Validierung](../titan/validation/overview.md) hinzu, bevor Sie
nicht vertrauenswürdige Eingaben annehmen, sowie [Authentifizierung](../titan/netron/authentication.md),
bevor Sie geschützte Methoden freigeben. Typen allein setzen keine dieser Grenzen durch.

Fahren Sie mit dem [Anwendungslebenszyklus](../titan/application/index.md),
der [Transport-Referenz](../titan/netron/transports.md) oder den
[React-Bindings](../frontend/netron/react.md) fort.
