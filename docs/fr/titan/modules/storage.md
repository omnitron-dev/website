---
id: "fr/titan/modules/storage"
slug: "/fr/docs/titan/modules/storage"
title: "Module titan-storage"
description: "Stockage objet local et S3 derrière un contrat unique d'adaptateur de streaming."
locale: "fr"
canonicalId: "titan/modules/storage"
canonicalSha256: "e1a9899d2412659e"
---

# Module titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` fournit `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `StorageModule` ainsi que le jeton d'injection
`STORAGE_ADAPTER`. Il gère les octets des objets et le cycle de vie des
adaptateurs. Les enregistrements de comptes, l'autorisation, les locataires,
les quotas, les liens de partage et les métadonnées applicatives restent à la
charge du code de l'application.

```ts
import { Module, Inject, Injectable } from '@omnitron-dev/titan';
import {
  StorageModule,
  STORAGE_ADAPTER,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

@Injectable()
class ReportsStore {
  constructor(@Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter) {}

  async save(key: string, body: Buffer) {
    return this.storage.put(key, body, { contentType: 'application/pdf' });
  }
}

@Module({
  imports: [StorageModule.forRoot({ backend: 'local' })],
  providers: [ReportsStore],
  exports: [ReportsStore],
})
export class ReportsModule {}
```

Le module expose `StorageModule.forRoot({ backend: 's3' | 'local' })` (sans
option `forRootAsync` ni `isGlobal`) et enregistre un adaptateur sélectionné à
l'aide des dépendances de configuration et de journalisation de Titan. Le
paquet inclut actuellement les dépendances du SDK S3 ; choisir le backend local
évite d'initialiser un client S3, mais ne retire pas ces paquets de
l'installation. Les deux adaptateurs implémentent la même interface de
streaming côté serveur ; il ne s'agit pas d'un client de téléversement pour
navigateur.

## Configuration et cycle de vie {#configuration-and-lifecycle}

| Backend | Configuration |
| --- | --- |
| Local | `storage.local.basePath` ; valeur par défaut : `./data/storage` |
| S3 | `storage.s3` : `bucket`, `accessKeyId`, `secretAccessKey` ; champs optionnels `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Si `storage.s3` est absent, S3 lit `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` et `S3_BUCKET` depuis l'environnement — ces quatre variables
doivent toutes être définies, sinon l'initialisation lève une erreur.
Fournissez les identifiants via la configuration d'exécution.
L'initialisation locale résout le chemin configuré par rapport au répertoire de
travail de l'application sans créer de fichiers. La première opération de
stockage crée et valide la racine ; les opérations concurrentes partagent ce
travail. Un adaptateur local inutilisé laisse donc le système de fichiers intact
lorsqu'un autre fournisseur dessert l'application. Une initialisation échouée
remonte à chaque appelant en attente et peut être retentée une fois le problème
de stockage résolu.

L'initialisation S3 crée deux clients SDK partageant un même pool de sockets
HTTP — le client standard avec tentatives automatiques et un client dédié à
tentative unique pour les écritures `singleAttempt: true` — et ne journalise
aucune valeur de bucket ni de point de terminaison. `toJSON()` retourne
`{ backend: 's3' }` afin que la sérialisation de l'adaptateur ne puisse divulguer
ni configuration, ni identifiants, ni clients. `onDestroy()` détruit les deux
clients et efface la destination active. La gestion du cycle de vie appartient
à Titan lorsque l'adaptateur est enregistré en tant que fournisseur de module.
Un appelant qui construit un adaptateur directement doit invoquer lui-même son
cycle de vie.

### Épinglage d'une destination S3 {#pinning-an-s3-destination}

Lorsque les opérations de stockage doivent cibler un bucket et un point de
terminaison précis et audités — jamais un point de terminaison AWS ambiant ni
une configuration d'exécution modifiée — épinglez un `S3Destination`
(`endpoint`, `bucket`, `region`, `forcePathStyle`) chargé depuis un plan de
confiance indépendant :

- `S3Adapter.createVerified(config, logger, expected)` initialise un nouvel
  adaptateur et vérifie sa route active sans effectuer d'appels réseau, en
  détruisant l'adaptateur si la vérification échoue (l'appelant conserve la
  responsabilité d'appeler `onDestroy()`).
- Sur un adaptateur injecté par DI, affinez le type avec
  `storage instanceof S3Adapter` et appelez `storage.assertDestination(expected)`
  après l'initialisation.
- `endpoint` doit être une origine HTTP ou HTTPS explicite et sans identifiants
  (aucune information utilisateur, aucun préfixe de chemin, aucune chaîne de
  requête ni fragment) ; `bucket`, `region` (`'us-east-1'` par défaut) et
  `forcePathStyle` (`true` par défaut) doivent correspondre exactement.
- Une fois épinglé, le middleware vérifie à la fois la configuration courante et
  la requête HTTP résolue (`protocol`, `hostname`, `port` et préfixe de chemin
  du bucket) avant chaque envoi du SDK — **y compris les nouvelles tentatives**,
  `getSignedUrl()` et `getStorageInfo()` (même avant de retourner l'utilisation
  en cache).
- Toute divergence de destination, route invalide ou dérive de configuration
  lève l'erreur nettoyée `S3 destination is unavailable or has changed` sans
  divulguer d'identifiants, d'URL ni de noms de buckets. Un adaptateur épinglé
  rejette toute réinitialisation (`onInit()` lève une erreur même après
  `onDestroy()`) ; construisez un nouveau `S3Adapter` après avoir modifié les
  paramètres ou effectué une rotation des identifiants.

L'épinglage vérifie la route de requête résolue par rapport à votre plan
attendu ; il ne peut ni identifier ce qui se trouve derrière un nom DNS ou un
proxy, ni annuler une requête déjà envoyée, ni prouver l'autorisation de
l'appelant.

```ts
import {
  S3Adapter,
  type S3Destination,
} from '@omnitron-dev/titan-storage';
import type { ConfigService } from '@omnitron-dev/titan/module/config';
import type { ILoggerModule } from '@omnitron-dev/titan/module/logger';

const expected: S3Destination = {
  endpoint: 'https://s3.internal.example:9000',
  bucket: 'approved-artifacts',
  region: 'us-east-1',
  forcePathStyle: true,
};

export async function withPinnedStorage<T>(
  config: ConfigService,
  logger: ILoggerModule,
  work: (storage: S3Adapter) => Promise<T>,
): Promise<T> {
  const storage = await S3Adapter.createVerified(config, logger, expected);
  try {
    return await work(storage);
  } finally {
    storage.onDestroy();
  }
}
```

`LocalAdapter.exists()` et `S3Adapter.exists()` retournent tous deux `false`
**uniquement** pour un objet manquant (`ENOENT` en local ; HTTP 404 `NotFound`
ou `NoSuchKey` sur S3) tout en laissant se propager les erreurs de permission
(403), les chemins non sûrs, les échecs de connexion et les erreurs ambiguës. Le
calcul de l'utilisation échoue sur les répertoires illisibles plutôt que de
retourner un total partiel apparemment complet. Conservez les données
persistantes en dehors des environnements d'exécution scellés de l'application
et du propriétaire d'exécution.

## Opérations {#operations}

Passez la clé d'objet d'origine à l'adaptateur S3 lors d'une copie. Une clé
telle que `каталог/a b%20.png` conserve à la fois son espace et son `%20`
littéral. L'adaptateur se charge d'encoder l'en-tête de copie.

| Surface | Méthodes |
| --- | --- |
| Octets et métadonnées de l'objet | `put`, `get`, `head`, `exists` |
| Listage et copie | `list`, `copy` |
| Suppression | `delete`, `deleteMany` avec échecs par clé |
| Mise à disposition temporaire | `getSignedUrl` |
| Téléversements multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Utilisation | `getStorageInfo` |

`put` accepte un `Readable` Node ou un `Buffer` ainsi que `PutOptions` ; `get`
retourne un flux accompagné des métadonnées de contenu et prend en charge les
plages d'octets ainsi que les lectures conditionnelles. `list` utilise des
jetons de continuation et peut regrouper les préfixes. Les résultats de copie et
de téléversement portent un ETag et peuvent porter un identifiant de version du
backend. Ne déduisez pas l'activation du versioning à partir d'un champ de
résultat optionnel.

| Contrat d'options | Champs |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` et `head(key, { signal })` acceptent un `AbortSignal` sur
`S3Adapter` comme sur `LocalAdapter` : l'annulation interrompt les requêtes SDK
ou système de fichiers en attente, détruit un flux S3 non réclamé en cours de
réception des en-têtes et arrête le flux retourné (y compris les lectures par
plage d'octets).

`S3Adapter` met en cache les résultats de `getStorageInfo()` pendant `60_000` ms
(`STORAGE_INFO_CACHE_TTL`), fusionne les analyses concurrentes d'un bucket à
froid entre les appelants (en n'alimentant le cache qu'à l'issue d'un parcours
complet, en retournant des copies superficielles et en annulant les analyses
actives lors de `onDestroy()` ou d'une réinitialisation), rejette les jetons de
pagination S3 manquants, vides, cycliques ou qui n'avancent pas sur `list()`,
`listParts()` et `getStorageInfo()`, et retourne `contentType: ''` sur les
entrées de `list()` (utilisez `head()` pour obtenir le type de contenu stocké).
Inspectez les compteurs de transport en lecture S3 et les files de sockets de
l'agent HTTP via `S3Adapter.getReadMetrics(): S3ReadMetrics` (exposant les
valeurs numériques `S3ReadCounters` pour `GET`/`HEAD`/`LIST` ainsi que
`pool: { active, idle, queued }`, à l'exclusion de `ListParts` et des attentes
annulées, sans aucune clé, bucket, point de terminaison ni en-tête). Sur
`LocalAdapter`, `put()` calcule un ETag MD5 et ignore `checksumSHA256`,
`contentLength` et `singleAttempt` ; `get()` lève `new Error('Not Modified')` en
cas de non-correspondance conditionnelle ; `list()` définit `maxKeys` à `1000`
par défaut (et lève `RangeError` pour les valeurs invalides) ; `uploadPart()`
valide `partNumber` dans l'intervalle `1..10000` ; et `getSignedUrl()` retourne
une URI locale factice de schéma `file` portant `?expires=<ms>`.

### Téléversements S3 à tentative unique {#single-attempt-s3-uploads}

Passez `singleAttempt: true` dans `PutOptions` lorsqu'un téléversement
appartient à une tâche soumise à un contrôle de capacité ou suivie par
idempotence et que le SDK S3 ne doit pas réessayer `PutObject` automatiquement.
L'adaptateur envoie cette requête via son client isolé (`maxAttempts: 1`,
`followRegionRedirects: false`) sans affecter les PUT ordinaires, les lectures,
les copies, les téléversements multipart ni les appelants concurrents.

- **Les rejets préalables à l'envoi ou explicites** se propagent tels quels :
  erreurs de validation, de signature ou de destination épinglée avant l'envoi
  sur le réseau, codes HTTP `3xx` (y compris `301`/`307` sans suivi de
  redirection), codes `4xx` explicites à l'exception de `408`, HTTP `507` et
  `XMinioStorageFull`.
- **Les échecs ambigus après envoi** (connexions interrompues, `408`, `5xx`
  autres que `507`/`XMinioStorageFull`) lèvent `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` préservée ; `error.key` retourne la
  clé d'objet tout en l'excluant de `error.message` et de la sérialisation JSON).
- **Un ETag manquant ou vide** lors d'un succès avec `singleAttempt: true` lève
  `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, qui
  n'est pas une `S3PutOutcomeUnknownError`). Les PUT ordinaires conservent leur
  comportement de retour existant `{ etag }`.

Enregistrez la clé d'objet unique, l'identifiant d'opération et l'empreinte
attendue avant l'envoi, réconciliez les résultats incertains avec `head(key)` et
`get(key)` sur le même adaptateur, et appuyez-vous sur des preuves
applicatives durables plutôt que de considérer une erreur de téléversement ou
une lecture ultérieure comme la preuve d'une validation applicative.
`singleAttempt` borne uniquement les nouvelles tentatives du SDK — il n'empêche
ni les rejeux par l'appelant ni les nouvelles tentatives d'un proxy.

```ts
import {
  S3PutAcknowledgementError,
  S3PutOutcomeUnknownError,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

export async function uploadOnce(
  storage: StorageAdapter,
  key: string,
  bytes: Buffer,
  operationId: string,
) {
  try {
    const receipt = await storage.put(key, bytes, {
      contentType: 'application/octet-stream',
      metadata: { operation: operationId },
      singleAttempt: true,
    });
    return { outcome: 'acknowledged', receipt } as const;
  } catch (error) {
    if (error instanceof S3PutAcknowledgementError) {
      return { outcome: 'missing-receipt', key, operationId } as const;
    }
    if (error instanceof S3PutOutcomeUnknownError) {
      return { outcome: 'unknown', key: error.key, operationId } as const;
    }
    throw error;
  }
}
```

### Reçus de suppression en masse {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` capture un instantané et déduplique `keys` en amont
(muter le tableau d'entrée après l'appel est sans effet ; l'orthographe
littérale exacte des clés est préservée) et valide que chaque entrée est une
chaîne non vide avant d'envoyer le moindre lot (`Invalid S3 deletion key`). Les
clés sont envoyées par lots de `1_000` clés (`S3_DELETE_BATCH`, `Quiet: false`)
et chaque clé demandée dans chaque lot doit apparaître **exactement une fois**
entre `Deleted` et `Errors` avec une orthographe identique :

- Les clés manquantes entraînent un rejet avec `Incomplete S3 deletion result`.
- Les clés vides, dupliquées, contradictoires (présentes à la fois dans
  `Deleted` et `Errors`) ou sans rapport entraînent un rejet avec
  `Unexpected or repeated S3 deletion result`.
- Les erreurs par clé se replient sur `Message || Code || 'Deletion failed'`.

Un rejet s'arrête immédiatement avant l'envoi de tout lot ultérieur. Des lots
précédents peuvent déjà avoir supprimé des objets ; les appelants doivent donc
réconcilier les clés antérieures en cas de rejet et toujours inspecter `errors`
lorsque la promesse est résolue.

### Lecture/écriture en streaming et URL signées {#streaming-and-signed-urls}

```typescript
import { Readable } from 'node:stream';
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function storeAndDownload(storage: StorageAdapter, key: string) {
  const { etag } = await storage.put(key, Readable.from([Buffer.from('report')]), {
    contentType: 'text/plain; charset=utf-8',
    cacheControl: 'private, max-age=60',
    metadata: { source: 'worker' },
  });

  const result = await storage.get(key, { range: { start: 0, end: 5 } });
  const downloadUrl = await storage.getSignedUrl(key, 300); // 5-minute TTL
  return { etag, contentLength: result.contentLength, downloadUrl, stream: result.body };
}
```

### Flux de téléversement multipart {#multipart-upload-flow}

```typescript
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function uploadLargeObject(
  storage: StorageAdapter,
  key: string,
  chunks: Buffer[],
) {
  const { uploadId } = await storage.createMultipartUpload({
    key,
    contentType: 'application/octet-stream',
  });

  try {
    for (let i = 0; i < chunks.length; i++) {
      const body = chunks[i]!;
      await storage.uploadPart({
        uploadId,
        key,
        partNumber: i + 1,
        body,
        contentLength: body.length,
      });
    }

    // Read authoritative part numbers and ETags back from the backend before finalizing.
    const uploaded = await storage.listParts(uploadId, key);
    return await storage.completeMultipartUpload(
      uploadId,
      key,
      uploaded.map(({ partNumber, etag }) => ({ partNumber, etag })),
    );
  } catch (error) {
    await storage.abortMultipartUpload(uploadId, key);
    throw error;
  }
}
```

Pour le stockage local, accordez au service un accès en écriture exclusif à sa
racine. Les opérations sur les objets rejettent les chemins qui s'échappent de
la racine ainsi que les liens symboliques situés en dessous. Le répertoire
`.uploads` et les fichiers annexes `.meta.json` appartiennent à l'adaptateur. Un
curseur de listage appartient au préfixe et au délimiteur qui l'ont émis. Une
page comptabilise à la fois les objets et les préfixes regroupés dans `maxKeys`.

Un identifiant de téléversement multipart est lié à sa clé d'objet d'origine.
La finalisation valide les numéros de partie et les ETag fournis et assemble
l'objet sur le même système de fichiers avant de remplacer son contenu. Un reçu
de partie invalide laisse le contenu précédent disponible et les parties
téléversées prêtes pour une nouvelle tentative.

Utilisez `listParts` pour obtenir les numéros de partie et les ETag faisant foi
auprès du backend avant de terminer un téléversement multipart. La tenue des
téléversements multipart locaux s'effectue en mémoire et est perdue au
redémarrage du processus ; utilisez un backend durable lorsque cette contrainte
est inacceptable. Le comportement des URL signées de l'adaptateur local
nécessite également une route de diffusion HTTP dans l'application. Le rapport
d'utilisation S3 est mis en cache ; il ne constitue pas un contrôle de quota
atomique.

## Frontière applicative {#application-boundary}

Résolvez une clé d'objet autorisée avant d'appeler l'adaptateur. Appliquez la
propriété des ressources, la politique d'accès, les limites de téléversement et
les changements de métadonnées transactionnels dans les services applicatifs. Ne
déduisez jamais une autorisation simplement du succès d'une opération de
stockage. Les erreurs de suppression partielle doivent rester visibles pour les
tâches de nettoyage.

Consultez les [frontières de composition](../../foundations/composition.md), la
[politique d'accès partagée](../../auth/access-policy.md) et l'[index de
l'API](../../reference/api-index.mdx) pour connaître l'ensemble des types
exportés.
