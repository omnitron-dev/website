---
id: "fr/titan/modules/storage"
slug: "/fr/docs/titan/modules/storage"
title: "Module titan-storage"
description: "Stockage objet local et S3 derrière un contrat d'adaptateur en streaming unique."
locale: "fr"
canonicalId: "titan/modules/storage"
canonicalSha256: "882ffdfa6da728d1"
---

# Module titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` fournit `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` et le jeton d'injection `STORAGE_ADAPTER`.
Il gère les octets des objets et le cycle de vie de l'adaptateur. Les enregistrements de comptes, les autorisations,
les locataires (tenants), les quotas, les liens de partage et les métadonnées applicatives restent dans le code de l'application.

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

Le module fournit `StorageModule.forRoot({ backend: 's3' | 'local' })` (sans
option `forRootAsync` ni `isGlobal`) et enregistre un adaptateur sélectionné à l'aide des
dépendances de configuration et de journalisation de Titan. Le paquet inclut actuellement les dépendances
du SDK S3 ; choisir le backend local évite d'initialiser un client S3,
mais ne retire pas ces paquets de l'installation. Les deux adaptateurs implémentent
la même interface de streaming côté serveur ; il ne s'agit pas d'un client de téléversement pour navigateur.

## Configuration et cycle de vie {#configuration-and-lifecycle}

| Backend | Configuration |
| --- | --- |
| Local | `storage.local.basePath` ; `./data/storage` par défaut |
| S3 | `storage.s3` : `bucket`, `accessKeyId`, `secretAccessKey` ; options facultatives `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Si `storage.s3` est absent, S3 lit `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` et `S3_BUCKET` depuis l'environnement — ces quatre variables doivent
être définies, sinon l'initialisation lève une erreur. Fournissez les identifiants via
la configuration d'exécution. L'initialisation locale résout le chemin configuré par rapport
au répertoire de travail de l'application sans créer de fichiers. La première opération de stockage
crée et valide la racine ; les opérations concurrentes partagent ce travail.
Un adaptateur local inutilisé laisse donc le système de fichiers intact lorsqu'un autre
fournisseur dessert l'application. Une initialisation échouée se propage à chaque appelant
en attente et peut être retentée une fois le problème de stockage corrigé.

L'initialisation S3 crée son client ; la fermeture le détruit. La gestion du cycle de vie
appartient à Titan lorsque l'adaptateur est enregistré en tant que fournisseur de module. Un appelant
qui instancie un adaptateur directement doit invoquer son cycle de vie lui-même.

`LocalAdapter.exists()` et `S3Adapter.exists()` retournent `false` **uniquement**
pour un objet manquant (`ENOENT` en local ; HTTP 404 `NotFound` ou `NoSuchKey` sur
S3), tout en laissant se propager les erreurs de permission (403), les chemins non sécurisés, les échecs de connexion
et les erreurs ambiguës. Le calcul de l'utilisation
échoue sur les répertoires illisibles plutôt que de retourner un total partiel
apparemment complet. Conservez les données persistantes en dehors des environnements d'exécution scellés de l'application et
du propriétaire d'exécution.

## Opérations {#operations}

Passez la clé d'objet d'origine à l'adaptateur S3 lors d'une copie. Une clé telle que `каталог/a b%20.png` conserve à la fois son espace et son `%20` littéral. L'adaptateur encode l'en-tête de copie.

| Domaine | Méthodes |
| --- | --- |
| Octets d'objet et métadonnées | `put`, `get`, `head`, `exists` |
| Listage et copie | `list`, `copy` |
| Suppression | `delete`, `deleteMany` avec échecs par clé |
| Diffusion temporaire | `getSignedUrl` |
| Téléversements multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Utilisation | `getStorageInfo` |

`put` accepte un `Readable` ou un `Buffer` Node ainsi que `PutOptions` ; `get` retourne un
flux accompagné des métadonnées de contenu et prend en charge les plages d'octets et les lectures conditionnelles.
`list` utilise des jetons de continuation et peut regrouper les préfixes. Les résultats de copie et de téléversement
contiennent un ETag et peuvent contenir un identifiant de version du backend. Ne déduisez pas la gestion des versions à partir
d'un champ de résultat facultatif.

| Contrat d'options | Champs |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` et `head(key, { signal })` acceptent un `AbortSignal` sur
`S3Adapter` comme sur `LocalAdapter` : l'annulation interrompt les requêtes SDK ou système de fichiers
en attente, détruit un flux S3 non réclamé en cours de réception des en-têtes et arrête le flux
retourné (y compris les lectures par plage d'octets).

`S3Adapter` met en cache les résultats de `getStorageInfo()` pendant `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
fusionne les analyses de bucket à froid concurrentes entre appelants (en n'alimentant le cache
qu'après un parcours complet, en retournant des copies superficielles et en annulant les analyses actives lors de
`onDestroy()` ou d'une réinitialisation), regroupe les appels `deleteMany` par lots de `1_000` clés
(`S3_DELETE_BATCH`), rejette les jetons de pagination S3 manquants, vides, cycliques ou non progressifs
sur `list()`, `listParts()` et `getStorageInfo()`, et
retourne `contentType: ''` sur les entrées de `list()` (utilisez `head()` pour obtenir le type de contenu
stocké). Inspectez les compteurs de transport en lecture S3 et les files d'attente de sockets de l'agent HTTP via
`S3Adapter.getReadMetrics(): S3ReadMetrics` (exposant les compteurs numériques `S3ReadCounters`
pour `GET`/`HEAD`/`LIST` ainsi que `pool: { active, idle, queued }`, à l'exclusion de
`ListParts` et des appels en attente annulés, sans aucune clé, ni bucket, ni point de terminaison, ni en-tête). Sur `LocalAdapter`, `put()` calcule un ETag MD5 et ignore
`checksumSHA256` / `contentLength` ; `get()` lève `new Error('Not Modified')`
en cas de non-concordance conditionnelle ; `list()` définit `maxKeys` par défaut à `1000` (et lève
`RangeError` pour les valeurs invalides) ; `uploadPart()` valide `partNumber` dans `1..10000` ; et `getSignedUrl()`
retourne une URI `file` locale fictive portant `?expires=<ms>`.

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

Pour le stockage local, accordez au service un accès exclusif en écriture à sa racine.
Les opérations sur les objets rejettent les chemins qui sortent de la racine ainsi que les liens symboliques situés en dessous.
Le répertoire `.uploads` et les fichiers annexes `.meta.json` appartiennent à l'adaptateur.
Un curseur de listage est lié au préfixe et au délimiteur qui l'ont émis.
Une page comptabilise à la fois les objets et les préfixes regroupés dans la limite `maxKeys`.

Un identifiant de téléversement multipart est lié à sa clé d'objet d'origine. La finalisation
valide les numéros de partie et les ETags fournis, puis assemble l'objet sur
le même système de fichiers avant d'en remplacer le contenu. Un reçu de partie erroné laisse
le contenu précédent disponible et les parties téléversées prêtes pour une nouvelle tentative.

Utilisez `listParts` pour obtenir les numéros de partie et les ETags faisant autorité auprès du backend
avant de finaliser un téléversement multipart. Le suivi multipart local est conservé en mémoire
et est perdu lors du redémarrage du processus ; utilisez un backend durable lorsque cette contrainte est
inacceptable. Le comportement des URL signées de l'adaptateur local nécessite également une route
de diffusion HTTP applicative. Le rapport d'utilisation S3 est mis en cache ; il ne constitue pas un contrôle de quota atomique.

## Frontière applicative {#application-boundary}

Résolvez une clé d'objet autorisée avant d'appeler l'adaptateur. Appliquez la propriété des
ressources, les politiques d'accès, les limites de téléversement et les modifications transactionnelles de métadonnées dans
les services applicatifs. Ne déduisez jamais une autorisation du seul succès d'une opération
de stockage. Les erreurs de suppression partielle doivent rester visibles pour les tâches de nettoyage.

Consultez les [frontières de composition](../../foundations/composition.md),
la [politique d'accès partagée](../../auth/access-policy.md) et l'[index de l'API](../../reference/api-index.mdx) pour obtenir l'ensemble des types exportés.
