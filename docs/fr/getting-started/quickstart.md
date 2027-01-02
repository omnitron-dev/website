---
sidebar_position: 2
id: "fr/getting-started/quickstart"
slug: "/fr/docs/getting-started/quickstart"
title: "Démarrage rapide"
description: "Compilez un service Titan, liez un transport HTTP et appelez-le depuis un client typé."
locale: "fr"
canonicalId: "getting-started/quickstart"
canonicalSha256: "1bf663a1889701fb"
---

# Votre premier service {#your-first-service}

Exécutez deux processus Node sur votre ordinateur portable. L'un écoute sur `127.0.0.1:3000`.
L'autre appelle `signals.read()` et doit afficher `{ status: 'online' }`.

Vous avez besoin de **Node.js 22+**, de npm et de deux terminaux. Le [registre autorise les lectures publiques](./package-registry.md#access).
Cet exemple fonctionne sans base de données, sans Docker ni superviseur.

## Au cœur de l'appel {#inside-the-call}

Le client envoie une requête `POST` vers `/netron/invoke`. Les deux appels ci-dessous ont atteint
le même serveur. Changez de version pour comparer les réponses enregistrées depuis le SDK
0.4.48. Cette page n'envoie aucune requête vers votre machine.

<RequestTrace hydrate="visible" locale="fr" />

Avec `signals@1.0.0`, le serveur renvoie un code HTTP 200 et le client résout la promesse avec
`{ status: 'online' }`. Demandez plutôt `signals@2.0.0` et le serveur
renvoie un code HTTP 404. Le nom de la méthode est valide dans les deux appels. La version du service
détermine si la requête atteint la méthode.

## 1. Créer le projet {#1-create-the-project}

```bash
mkdir signal-service
cd signal-service
npm init -y
npm pkg set type=module
npm config set registry=https://registry.omnitron.dev/ --location=project
npm install --save-exact @omnitron-dev/titan@0.4.48 @omnitron-dev/netron-browser@0.4.48
npm install -D --save-exact @typescript/typescript6@6.0.2 @types/node@26.6.6
mkdir src
```

Conservez `package-lock.json` et l'URL du registre du projet ensemble. Pour un espace de travail
existant, vérifiez le [routage des scopes](./package-registry.md#project). Créez `tsconfig.json` à la racine du projet.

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

Le compilateur épinglé fournit `tsc6` et émet les métadonnées de décorateur utilisées par Titan.
La suppression native de TypeScript par Node ne compile pas ces décorateurs.

## 2. Déclarer le service {#2-declare-the-service}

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

`@Service` donne au service son identité sur le réseau. `@Public()` expose la
méthode aux appelants RPC. Cet exemple ne comporte aucune authentification et n'accepte aucun
argument ; il est conçu pour s'exécuter sur votre machine locale.

## 3. Enregistrer le module et le transport {#3-register-the-module-and-transport}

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

Enregistrez les transports **avant** `app.start()`. L'enregistrement stocke la configuration
du serveur ; le démarrage ouvre le port d'écoute et expose les instances de service.
L'application installe par défaut des gestionnaires d'arrêt gracieux.

Compilez et exécutez :

```bash
npm exec -- tsc6
node dist/main.js
```

Laissez ce terminal ouvert. Le message de disponibilité apparaît une fois le démarrage
terminé. Arrêtez le processus avec Ctrl+C lorsque vous avez terminé.

## 4. Effectuer un appel typé {#4-make-a-typed-call}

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

Dans un second terminal, depuis le même répertoire de projet :

```bash
npm exec -- tsc6
node dist/client.js
```

Sortie attendue :

```text
{ status: 'online' }
```

Le client importe uniquement le **type** du service. L'implémentation backend reste sur le serveur.

Pour reproduire la 404, remplacez uniquement la chaîne côté client par `signals@2.0.0`,
compilez de nouveau et exécutez le client. Le serveur doit rester actif. Restaurez la
version d'origine et relancez le client pour vérifier le rétablissement. Arrêtez le serveur
dans le premier terminal avec Ctrl+C.

## En cas d'échec {#if-it-fails}

| Symptôme | Vérification |
| --- | --- |
| Accès au paquet refusé | [Vérifiez l'URL du registre et les règles de scope](./package-registry.md#troubleshooting) avant de réessayer. |
| `EADDRINUSE` | Un autre processus occupe le port 3000. Choisissez un port libre dans les deux fichiers. |
| Connexion refusée | Démarrez d'abord le serveur et confirmez son message de disponibilité. |
| Service introuvable | Faites correspondre `signals@1.0.0` exactement et enregistrez la classe comme fournisseur. |
| Erreur de compilation des décorateurs | Utilisez la configuration ci-dessus et compilez avec `tsc6`. |
| `Netron is unavailable` | Laissez les modules principaux de Titan activés pour cet exemple. |

## Étendre le service {#extend-the-service}

Ajoutez de la [validation](../titan/validation/overview.md) avant d'accepter des entrées
non fiables et de l'[authentification](../titan/netron/authentication.md) avant d'exposer
des méthodes protégées. Les types seuls n'imposent aucune de ces deux frontières.

Poursuivez avec le [cycle de vie de l'application](../titan/application/index.md),
la [référence des transports](../titan/netron/transports.md) ou les
[liaisons React](../frontend/netron/react.md).
