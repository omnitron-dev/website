---
sidebar_position: 1
id: "fr/titan/testing/overview"
slug: "/fr/docs/titan/testing/overview"
title: "Tests"
description: "Tests unitaires, d'intégration et de bout en bout — des modèles qui passent à l'échelle."
locale: "fr"
canonicalId: "titan/testing/overview"
canonicalSha256: "d846fe60936b5a50"
---

# Tests {#testing}

Titan est conçu pour être testé à trois niveaux, chacun ayant un objectif distinct :

| Niveau       | Ce qu'il teste                                                  | Vitesse       |
| ------------ | --------------------------------------------------------------- | ------------- |
| Unitaire     | Une classe avec des dépendances simulées                        | <1 ms / test  |
| Intégration  | Plusieurs classes via le conteneur, de vrais simulateurs        | 10 ms / test  |
| Bout en bout | L'application complète sur un vrai transport et un vrai backend | 100 ms / test |

La pyramide : beaucoup de tests unitaires, moins de tests d'intégration, et encore moins de tests e2e.

Cette page constitue le point d'entrée. Retrouvez les détails dans :

- [Surcharges DI](./di-overrides.md) — modèles pour simuler des dépendances via le conteneur.
- [Intégration](./integration.md) — démarrages partiels d'application, vrais ConfigModule et LoggerModule, et tout le reste simulé.

## Le modèle de test unitaire {#the-unit-test-pattern}

Un `@Service` est simplement une classe. Testez-le comme telle :

```typescript
import { describe, it, expect, vi } from 'vitest';

describe('UsersService', () => {
  it('returns the user when found', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue({ id: 'u_1', email: 'x' }) };
    const logger = { info: vi.fn() };

    const svc = new UsersService(repo as any, logger as any);

    const user = await svc.findById('u_1');
    expect(user).toEqual({ id: 'u_1', email: 'x' });
    expect(repo.findById).toHaveBeenCalledWith('u_1');
  });

  it('throws NOT_FOUND when missing', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue(null) };
    const svc    = new UsersService(repo as any, { info: vi.fn() } as any);

    await expect(svc.findById('missing')).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });
});
```

Pas de conteneur, pas d'application, pas de Netron. Uniquement la classe et ses dépendances.

C'est le bon niveau pour les tests de **logique métier**. Ils s'exécutent en quelques microsecondes. Vous pouvez en avoir des milliers.

## Quand utiliser le conteneur {#when-to-use-the-container}

Utilisez le conteneur (et une véritable `Application`) lorsque :

- Vous testez le **câblage** — ce module exporte-t-il réellement les bons fournisseurs ?
- Vous testez le **cycle de vie** — ma méthode `onInit` s'exécute-t-elle après la connexion à la base de données ?
- Vous testez les **décorateurs** — `@Cacheable` (de `@omnitron-dev/titan-cache`) court-circuite-t-il réellement l'appel en cas de succès dans le cache ?

Pour tous ces cas, consultez [Surcharges DI](./di-overrides.md) et [Intégration](./integration.md).

## Quand passer aux tests de bout en bout {#when-to-go-end-to-end}

Les tests de bout en bout démarrent une véritable `Application`, lient un vrai transport et la pilotent avec un second `Netron` agissant en tant que client. Utilisez-les avec parcimonie : ils détectent les bogues de format réseau et de transport que les tests unitaires manquent, mais ils sont lents.

(`NetronClient` de `@omnitron-dev/netron-browser` est le client *navigateur*. Il fonctionne avec le même serveur, mais un test Node n'en a pas besoin et devrait ajouter cette dépendance supplémentaire.)

Modèle :

```typescript
import { Application } from '@omnitron-dev/titan';
import { Netron } from '@omnitron-dev/titan/netron';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

let app: Application;
let client: Netron;

beforeAll(async () => {
  app = await Application.create(AppModule, { disableGracefulShutdown: true });

  // Register the transport BEFORE app.start(): starting the application
  // starts Netron, and a second netron.start() throws "Netron already
  // started". There is no `netron` option on Application.create that binds
  // a server for you — the options bag has an index signature, so anything
  // you invent there is accepted and ignored.
  const netron = app.netron!;
  netron.registerTransport('http', () => new HttpTransport());
  netron.registerTransportServer('http', {
    name: 'http',
    options: { host: '127.0.0.1', port: 0 },   // 0 = pick a free port
  });
  await app.start();

  const port = netron.transportServers.get('http')!.port;

  client = new Netron(logger, {});
  client.registerTransport('http', () => new HttpTransport());
  await client.start();
});

afterAll(async () => {
  await client.stop();
  await app.stop();
});

it('end-to-end: create + find', async () => {
  const port  = app.netron!.transportServers.get('http')!.port;
  const peer  = await client.connect(`http://127.0.0.1:${port}`);
  const users = await peer.queryInterface<UsersService>('users@1.0.0');

  const user  = await users.create({ email: 'ada@x.com' });
  const found = await users.findById(user.id);
  expect(found).toEqual(user);
});
```

Deux détails bons à savoir avant de les déboguer :

- **`transportServers.get('http')!.port`** correspond au port lié — avec `port: 0`, c'est celui que le système d'exploitation a choisi. Le serveur possède également une propriété `address`, mais il s'agit d'une **chaîne de caractères contenant l'hôte**, et non d'une méthode `address()` à la manière de `net.Server` ; l'appeler lève une exception.
- **L'ordre d'enregistrement est déterminant.** `app.start()` démarre Netron, donc un transport enregistré après coup n'est jamais lié et `netron.start()` signale `Netron already started`.

## Le bon ratio {#the-right-ratio}

Un service Titan typique se compose généralement de :

- **80 % de tests unitaires** — rapides, ciblés, dédiés uniquement à la logique métier.
- **15 % de tests d'intégration** — câblage, cycle de vie, composition des modules.
- **5 % de tests e2e** — scénarios nominaux sur le réseau.

Si vous constatez que vous écrivez beaucoup de tests d'intégration pour un même service, c'est que ce service en fait trop. Découpez-le.

Les [tests d'intégration](./integration.md) démarrent une véritable `Application` avec une infrastructure simulée et testent les services à travers le conteneur.
