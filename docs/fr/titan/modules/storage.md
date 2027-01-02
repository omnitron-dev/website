---
id: "fr/titan/modules/storage"
slug: "/fr/docs/titan/modules/storage"
title: "Stockage titan-storage"
description: "Stockage objet local et S3 derrière un contrat unique d’adaptateur en streaming."
locale: "fr"
canonicalId: "titan/modules/storage"
canonicalSha256: "080af754aee4f108"
---

# Stockage titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` fournit `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` ainsi que le jeton d’injection `STORAGE_ADAPTER`. Il gère les octets des objets
et le cycle de vie de l’adaptateur. Les enregistrements de compte, l’autorisation, les tenants, les quotas, les liens
de partage et les métadonnées applicatives restent du ressort du code applicatif.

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
option `forRootAsync` ni `isGlobal`) et enregistre un adaptateur sélectionné en utilisant
les dépendances de configuration et de journalisation de Titan. Le paquet inclut actuellement les dépendances du
SDK S3 ; choisir le backend local évite d’initialiser un client S3,
mais ne supprime pas ces paquets de l’installation. Les deux adaptateurs implémentent
la même interface de streaming côté serveur ; il ne s’agit pas d’un client de téléversement pour navigateur.

## Configuration et cycle de vie {#configuration-and-lifecycle}

| Backend | Configuration |
| --- | --- |
| Local | `storage.local.basePath` ; valeur par défaut : `./data/storage` |
| S3 | `storage.s3` : `bucket`, `accessKeyId`, `secretAccessKey` ; champs optionnels : `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Si `storage.s3` est absent, S3 lit `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` et `S3_BUCKET` depuis l’environnement — ces quatre variables doivent
être définies, sinon l’initialisation lève une exception. Fournissez les identifiants via
la configuration d’exécution. L’initialisation locale résout le chemin configuré par rapport
au répertoire de travail de l’application sans créer de fichiers. La première opération
de stockage crée et valide la racine ; les opérations concurrentes partagent ce travail.
Un adaptateur local inutilisé laisse donc le système de fichiers intact lorsqu’un autre
fournisseur dessert l’application. Un échec d’initialisation est propagé à chaque appelant
en attente et peut être retenté une fois le problème de stockage résolu.

L’initialisation S3 crée deux clients SDK partageant un même pool de sockets HTTP — le
client standard avec nouvelles tentatives et un client dédié à tentative unique pour
les écritures `singleAttempt: true` — et ne journalise aucune valeur de bucket ni de point de terminaison.
`toJSON()` retourne `{ backend: 's3' }` afin que la sérialisation de l’adaptateur ne puisse divulguer
ni configuration, ni identifiants, ni clients. `onDestroy()` détruit les deux clients et
efface la destination active. La gestion du cycle de vie appartient à Titan lorsque
l’adaptateur est enregistré en tant que fournisseur de module. Un appelant qui instancie directement
un adaptateur doit invoquer lui-même son cycle de vie.

### Épingler une destination S3 {#pinning-an-s3-destination}

Lorsque les opérations de stockage doivent cibler un bucket et un point de terminaison vérifiés — jamais un
point de terminaison AWS ambiant ni une configuration d’exécution modifiée — épinglez un `S3Destination`
(`endpoint`, `bucket`, `region`, `forcePathStyle`) chargé depuis un plan
de confiance indépendant :

- `S3Adapter.createVerified(config, logger, expected)` initialise un nouvel
  adaptateur et vérifie sa route active sans effectuer d’appels réseau, tout en détruisant
  l’adaptateur si la vérification échoue (l’appelant reste responsable d’appeler `onDestroy()`).
- Sur un adaptateur injecté par injection de dépendances (DI), vérifiez `storage instanceof S3Adapter` et appelez
  `storage.assertDestination(expected)` après l’initialisation.
- `endpoint` doit être une origine HTTP ou HTTPS explicite et sans identifiants (ni
  userinfo, ni préfixe de chemin, ni chaîne de requête, ni fragment) ; `bucket`, `region` (par défaut
  `'us-east-1'`) et `forcePathStyle` (par défaut `true`) doivent correspondre exactement.
- Une fois épinglé, un middleware vérifie à la fois la configuration courante et la requête
  HTTP résolue (`protocol`, `hostname`, `port` et préfixe de chemin du bucket) avant
  chaque envoi SDK — **y compris lors des nouvelles tentatives**, de `getSignedUrl()` et de
  `getStorageInfo()` (même avant de retourner l’utilisation en cache). Sur les opérations à tentative unique
  `put(..., { singleAttempt: true })`, `head()`, `get()`, `deleteVersionOnce()`
  et `scanPrefix()`, l’adaptateur épinglé impose en outre des clés d’objet non ambiguës
  (sans segments de point, barres obliques inverses ni caractères de contrôle), vérifie exactement
  la méthode HTTP sérialisée, le chemin échappé, `host`, les paramètres de requête et l’absence de
  `x-amz-copy-source` juste avant le transport, et revérifie l’épinglage actif au
  retour (empêchant un double envoi sur `putOnce` et détruisant les réponses
  `GET`/`HEAD` tardives en cas de dérive de destination).
- Toute discordance de destination, route invalide ou dérive de configuration lève l’erreur
  aseptisée `S3 destination is unavailable or has changed` sans divulguer
  d’identifiants, d’URL ni de noms de bucket. Un adaptateur épinglé refuse toute réinitialisation
  (`onInit()` lève une exception même après `onDestroy()`) ; instanciez un nouvel `S3Adapter`
  après modification des paramètres ou rotation des identifiants.

L’épinglage vérifie la route résolue de la requête par rapport à votre plan attendu ; il ne
peut ni identifier ce qui se trouve derrière un nom DNS ou un proxy, ni annuler une requête déjà
envoyée, ni prouver l’autorisation de l’appelant.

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

`LocalAdapter.exists()` et `S3Adapter.exists()` retournent `false` **uniquement**
pour un objet manquant (`ENOENT` en local ; HTTP 404 `NotFound` ou `NoSuchKey` sur
S3), tout en laissant se propager les erreurs de permission (403), les chemins non sûrs, les échecs de connexion
et les erreurs ambiguës. Le calcul
de l’utilisation échoue sur les répertoires illisibles plutôt que de retourner un total
partiel en apparence complet. Conservez les données persistantes hors des environnements d’exécution scellés de l’application et
du propriétaire d’exécution.

## Opérations {#operations}

Transmettez la clé d'objet d'origine à l'adaptateur S3 lors d'une copie. Une clé telle que `каталог/a b%20.png` conserve à la fois son espace et son `%20` littéral. L'adaptateur se charge d'encoder l'en-tête de copie.

| Surface | Méthodes |
| --- | --- |
| Octets et métadonnées d'objet | `put`, `get`, `head`, `exists` |
| Listage et copie | `list`, `copy` |
| Suppression | `delete`, `deleteMany` avec erreurs par clé, `deleteVersionOnce` (S3 versionné) |
| Diffusion temporaire | `getSignedUrl` |
| Téléversements multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Utilisation | `getStorageInfo`, `scanPrefix` (inventaire S3 borné et non mis en cache) |

`put` accepte un `Readable` Node ou un `Buffer` ainsi que `PutOptions` ; `get` retourne un
flux accompagné des métadonnées de contenu et prend en charge les plages d'octets et les lectures conditionnelles.
`list` utilise des jetons de continuation et peut regrouper les préfixes. Les résultats de copie et de téléversement
contiennent un ETag et peuvent contenir un identifiant de version du backend. Ne déduisez pas l'activation du versionnement
à partir d'un champ de résultat optionnel.

| Contrat d'option | Champs |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` et `head(key, { signal })` acceptent un `AbortSignal` aussi bien sur
`S3Adapter` que sur `LocalAdapter` : l'annulation interrompt les requêtes SDK ou système de fichiers
en attente, détruit un flux S3 non réclamé en cours d'en-têtes et arrête le flux
retourné (y compris pour les lectures par plage d'octets).

`S3Adapter` met en cache les résultats de `getStorageInfo()` pendant `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
fusionne les analyses à froid concurrentes d'un bucket entre appelants (en ne remplissant le cache
qu'après un parcours complet, en retournant des copies superficielles et en annulant les analyses actives lors de
`onDestroy()` ou d'une réinitialisation), rejette les jetons de pagination S3 manquants, vides, cycliques ou qui n'avancent pas
sur `list()`, `listParts()` et `getStorageInfo()`, et
retourne `contentType: ''` sur les entrées de `list()` (utilisez `head()` pour obtenir le type de contenu
stocké). Inspectez les compteurs de transport de lecture S3 et les files de sockets de l'agent HTTP via la
méthode d'instance `storage.getReadMetrics(): S3ReadMetrics` sur un `S3Adapter` initialisé
(exposant les compteurs numériques `S3ReadCounters` pour `GET`/`HEAD`/`LIST` ainsi que
`pool: { active, idle, queued }`, en excluant `ListParts` et les requêtes en attente annulées,
sans aucune clé, aucun bucket, aucun point de terminaison ni en-tête ; lève une erreur si elle est appelée avant `onInit()`). Sur `LocalAdapter`, `put()` calcule un ETag MD5 et ignore
`checksumSHA256`, `contentLength` et `singleAttempt` ; `get()` lève `new Error('Not Modified')`
en cas de non-concordance conditionnelle ; `list()` fixe `maxKeys` à `1000` par défaut (en levant
`RangeError` pour les valeurs invalides) ; `uploadPart()` valide `partNumber` dans `1..10000` ; et `getSignedUrl()`
retourne un URI `file` local d'attente portant `?expires=<ms>`.

### Téléversements S3 à tentative unique {#single-attempt-s3-uploads}

Passez `singleAttempt: true` dans `PutOptions` lorsqu'un téléversement appartient à une
tâche à capacité contrôlée ou suivie par idempotence et que le SDK S3 ne doit pas réessayer
`PutObject` automatiquement. L'adaptateur envoie cette requête via son client
isolé (`maxAttempts: 1`, `followRegionRedirects: false`) sans affecter les
PUT ordinaires, les lectures, les copies, les téléversements multipart ni les appelants concurrents.

- **Les rejets avant envoi ou explicites** se propagent sans modification : erreurs de validation,
  de signature ou de destination épinglée avant l'envoi sur le réseau, codes HTTP `3xx`
  (y compris `301`/`307` sans suivi de redirection), codes `4xx` explicites sauf
  `408`, code HTTP `507` et `XMinioStorageFull`.
- **Les échecs ambigus après envoi** (connexions interrompues, `408`, `5xx` autres
  que `507`/`XMinioStorageFull`) lèvent `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` préservée ; `error.key` retourne la
  clé d'objet tout en l'excluant de `error.message` et de la sérialisation JSON).
- **Un ETag manquant ou vide** lors d'un succès avec `singleAttempt: true` lève
  `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, et non une
  `S3PutOutcomeUnknownError`). Les PUT ordinaires conservent leur comportement de retour `{ etag }`
  existant.

Enregistrez la clé d'objet unique, l'identifiant d'opération et l'empreinte attendue avant l'envoi,
réconciliez les résultats incertains avec `head(key)` et `get(key)` sur le même
adaptateur, et appuyez-vous sur des preuves applicatives durables plutôt que de considérer une erreur
de téléversement ou une lecture ultérieure comme une preuve de validation applicative. `singleAttempt` borne
uniquement les tentatives du SDK — il n'empêche ni les rejeux de l'appelant ni les nouvelles tentatives d'un proxy.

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

### Suppression de version à tentative unique (`deleteVersionOnce`) {#single-attempt-version-deletion}

Sur un bucket S3 épinglé et versionné, appelez
`storage.deleteVersionOnce(expected, key, versionId)` pour supprimer une version d'objet
immuable vérifiée via le client isolé à tentative unique
(`maxAttempts: 1`, `followRegionRedirects: false`) :

- Rejette **avant l'envoi** (`Invalid S3 version deletion target`) en cas de
  `versionId` vide, composé uniquement d'espaces, contenant des caractères non imprimables ou trop long (`> 1024`),
  des valeurs littérales `'null'`/`'undefined'`/`'*'` (insensible à la casse), ou d'une `key` ambiguë (segments
  pointés, barres obliques inverses, caractères de contrôle, `> 1024` octets UTF-8, Unicode
  invalide).
- Vérifie `expected` par rapport à l'épinglage actif, contrôle exactement la méthode
  `DELETE` sérialisée, l'hôte, le chemin échappé et le paramètre de requête `versionId` (en rejetant les
  paramètres de requête supplémentaires autres que `x-id=DeleteObject`) juste avant le transport, puis
  revérifie l'épinglage actif au retour.
- Résout `{ versionId }` **uniquement** sur un code HTTP `204` avec
  `VersionId === versionId` concordant et `!DeleteMarker`. Tout autre statut après envoi,
  reçu manquant ou discordant, dérive de destination ou défaillance de transport
  lève `S3DeleteVersionOutcomeUnknownError`
  (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`). Ne réessayez jamais aveuglément et ne vous rabattez pas
  sur `delete()` avec la clé seule ; réconciliez exactement le couple `(key, versionId)` avant de
  libérer le quota.

### Inventaire borné par préfixe (`scanPrefix`) {#bounded-prefix-inventory}

Pour réconcilier les quotas avec l'état réel de S3, appelez
`storage.scanPrefix(expected, prefix, { signal, maxPages })` sur un `S3Adapter`
épinglé. Contrairement à `getStorageInfo()`, `scanPrefix` ne partage jamais le cache d'utilisation de
60 secondes :

- Valide un `prefix` non vide et bien formé (`<= 1024` octets UTF-8) ainsi qu'un entier
  sûr `maxPages >= 1` (`Invalid S3 prefix scan bounds`), et vérifie sur chaque page la
  requête `GET` `ListObjectsV2` sérialisée exacte (`list-type=2`, `max-keys=1000`,
  `prefix`, `continuation-token`, sans `delimiter` ni paramètres supplémentaires).
- Impose un code HTTP `200` (`$metadata.httpStatusCode === 200`, en rejetant les réponses
  partielles telles que `206`), rejette les réponses comportant un `StartAfter` ou un
  `Delimiter` non vide afin que des listages partiels ou bornés inférieurement ne puissent pas attester d'un préfixe vide
  avant de solder le quota de stockage, impose un ordre strict des clés par octets UTF-8, et
  échoue explicitement en cas de tailles manquantes, négatives ou non sûres, de `CommonPrefixes`,
  de clés répétées ou de pagination incomplète ou dépassée (`Incomplete or
  inconsistent S3 prefix page`, `Invalid S3 prefix object`,
  `Unordered S3 prefix objects`, `S3 prefix scan exceeded its page limit`),
  ne retournant `{ usedBytes, objectCount }` qu'après vérification de la dernière page.

### Reçus de suppression en masse {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` réalise un instantané et déduplique `keys` au préalable (la mutation
du tableau d'entrée après l'appel n'a aucun effet ; l'orthographe littérale exacte des clés est
préservée) et vérifie que chaque entrée est une chaîne non vide avant d'envoyer
le moindre lot (`Invalid S3 deletion key`). Les clés sont envoyées par lots de `1_000` clés
(`S3_DELETE_BATCH`, `Quiet: false`) et chaque clé demandée dans chaque lot doit
apparaître **exactement une fois** entre `Deleted` et `Errors` avec une orthographe concordante :

- Les clés manquantes provoquent un rejet avec `Incomplete S3 deletion result`.
- Les clés vides, dupliquées, contradictoires (présentes à la fois dans `Deleted` et `Errors`) ou sans rapport
  provoquent un rejet avec `Unexpected or repeated S3 deletion result`.
- Les erreurs par clé se rabattent sur `Message || Code || 'Deletion failed'`.

Un rejet arrête immédiatement l'exécution avant l'envoi de tout lot ultérieur. Les lots précédents
ont peut-être déjà supprimé des objets ; les appelants doivent donc réconcilier les clés antérieures en cas de
rejet et continuer à inspecter `errors` chaque fois que la promesse est résolue.

### Lecture/écriture en flux et URL signées {#streaming-and-signed-urls}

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

Pour le stockage local, accordez au service un accès exclusif en écriture à sa racine.
Les opérations sur les objets rejettent les chemins qui sortent de la racine ainsi que les liens symboliques situés en dessous.
Le répertoire `.uploads` et les fichiers annexes `.meta.json` appartiennent à l'adaptateur.
Un curseur de listage est lié au préfixe et au délimiteur qui l'ont émis.
Une page comptabilise à la fois les objets et les préfixes regroupés dans la limite `maxKeys`.

Un identifiant de téléversement multipart est lié à sa clé d'objet d'origine. La finalisation
valide les numéros de partie et les ETag fournis, puis assemble l'objet sur le
même système de fichiers avant d'en remplacer le contenu. Un reçu de partie invalide laisse
le contenu précédent disponible et les parties téléversées prêtes pour une nouvelle tentative.

Utilisez `listParts` pour obtenir les numéros de partie et ETag faisant autorité auprès du backend
avant de finaliser un téléversement multipart. La comptabilité multipart locale est conservée en mémoire
et perdue au redémarrage du processus ; utilisez un backend durable lorsque cette contrainte est
inacceptable. Le fonctionnement des URL signées de l'adaptateur local nécessite également une route
de diffusion HTTP applicative. Le rapport d'utilisation S3 est mis en cache ; il ne constitue pas un contrôle de quota atomique.

## Frontière applicative {#application-boundary}

Résolvez une clé d'objet autorisée avant d'appeler l'adaptateur. Appliquez la propriété des
ressources, la politique d'accès, les limites de téléversement et les modifications transactionnelles de métadonnées dans
les services applicatifs. Ne déduisez jamais une autorisation du simple succès d'une
opération de stockage. Les erreurs de suppression partielle doivent rester visibles pour les tâches de nettoyage.

Consultez les [frontières de composition](../../foundations/composition.md),
la [politique d'accès partagée](../../auth/access-policy.md) et l'[index de l'API](../../reference/api-index.mdx) pour obtenir l'ensemble des types exportés.
