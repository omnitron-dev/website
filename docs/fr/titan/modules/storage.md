---
id: "fr/titan/modules/storage"
slug: "/fr/docs/titan/modules/storage"
title: "Stockage titan-storage"
description: "Stockage d'objets local et S3 derrière un unique contrat d'adaptateur en streaming."
locale: "fr"
canonicalId: "titan/modules/storage"
canonicalSha256: "dbeb31d880c0a5bc"
---

# Stockage titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` fournit `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` ainsi que le jeton d'injection `STORAGE_ADAPTER`.
Il gère les octets des objets et le cycle de vie de l'adaptateur. Les enregistrements de comptes, l'autorisation,
les tenants, les quotas, les liens de partage et les métadonnées applicatives restent dans le code applicatif.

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

Le module enregistre un adaptateur sélectionné à l'aide des dépendances de configuration et de journalisation de Titan. Le paquet inclut actuellement les dépendances du SDK S3 ; le choix du backend local évite d'initialiser un client S3, mais ne retire pas ces paquets de l'installation. Les deux adaptateurs implémentent la même interface de streaming côté serveur ; il ne s'agit pas d'un client de téléversement pour navigateur.

## Configuration et cycle de vie {#configuration-and-lifecycle}

| Backend | Configuration |
| --- | --- |
| Local | `storage.local.basePath` ; valeur par défaut : `./data/storage` |
| S3 | `storage.s3` : `bucket`, `accessKeyId`, `secretAccessKey` ; champs optionnels : `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Si `storage.s3` est absent, S3 lit `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` et `S3_BUCKET` depuis l'environnement. Fournissez les identifiants via la
configuration d'exécution. L'initialisation locale résout le chemin configuré par rapport
au répertoire de travail de l'application sans créer de fichiers. La première opération
de stockage crée et valide la racine ; les opérations concurrentes partagent ce travail.
Un adaptateur local inutilisé laisse donc le système de fichiers intact lorsqu'un autre
fournisseur dessert l'application. Une initialisation échouée remonte l'erreur à chaque appelant
en attente et peut être retentée une fois le problème de stockage résolu.

L'initialisation S3 crée son client ; l'arrêt le détruit. La gestion du cycle de vie
appartient à Titan lorsque l'adaptateur est enregistré en tant que fournisseur de module. Un appelant
construisant directement un adaptateur doit invoquer lui-même son cycle de vie.

`exists()` retourne `false` pour un objet manquant. Les erreurs de permission, les chemins non sécurisés
et les métadonnées corrompues restent des erreurs. Le calcul d'utilisation échoue sur les répertoires
illisibles plutôt que de retourner un total partiel paraissant complet.
Conservez les données persistantes en dehors des environnements d'exécution scellés de l'application et du propriétaire d'exécution.

## Opérations {#operations}

Passez la clé d'objet d'origine à l'adaptateur S3 lors d'une copie. Une clé telle que `каталог/a b%20.png` conserve à la fois son espace et son `%20` littéral. L'adaptateur encode l'en-tête de copie.

| Domaine | Méthodes |
| --- | --- |
| Octets et métadonnées d'objet | `put`, `get`, `head`, `exists` |
| Listage et copie | `list`, `copy` |
| Suppression | `delete`, `deleteMany` avec échecs par clé |
| Mise à disposition temporaire | `getSignedUrl` |
| Téléversements multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Utilisation | `getStorageInfo` |

`put` accepte un `Readable` Node ou un `Buffer` ainsi que `PutOptions` ; `get` retourne un
flux avec les métadonnées de contenu et prend en charge les plages d'octets ainsi que les lectures conditionnelles.
`list` utilise des jetons de continuation et peut regrouper des préfixes. Les résultats de copie et de téléversement
comportent un ETag et peuvent comporter un identifiant de version du backend. Ne déduisez pas la gestion des versions à partir
d'un champ de résultat optionnel.

| Contrat d'options | Champs |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start, end? }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `metadataDirective` (`'COPY' \| 'REPLACE'`), `contentType`, `metadata` |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` met en cache les résultats de `getStorageInfo()` pendant `60_000` ms (`STORAGE_INFO_CACHE_TTL`)
et regroupe les appels `deleteMany` par lots de `1_000` clés (`S3_DELETE_BATCH`).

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

Pour le stockage local, accordez au service un accès en écriture exclusif à sa racine.
Les opérations sur les objets rejettent les chemins qui sortent de la racine ainsi que les liens symboliques situés
en dessous. Le répertoire `.uploads` et les fichiers annexes `.meta.json` appartiennent à l'adaptateur.
Un curseur de listage est lié au préfixe et au délimiteur qui l'ont émis.
Une page comptabilise à la fois les objets et les préfixes regroupés dans la limite de `maxKeys`.

Un identifiant de téléversement multipart est lié à sa clé d'objet d'origine. La finalisation
valide les numéros de parties et les ETags fournis et assemble l'objet sur
le même système de fichiers avant de remplacer son contenu. Un reçu de partie invalide laisse
le contenu précédent disponible et les parties téléversées prêtes pour une nouvelle tentative.

Utilisez `listParts` pour obtenir les numéros de parties et les ETags faisant autorité auprès du backend
avant de finaliser un téléversement multipart. La comptabilité multipart locale est conservée en mémoire
et est perdue lors d'un redémarrage du processus ; utilisez un backend durable lorsque cette contrainte est
inacceptable. Le comportement des URL signées de l'adaptateur local nécessite également une route de diffusion
HTTP applicative. Le rapport d'utilisation S3 est mis en cache ; ce n'est pas une barrière de quota atomique.

## Frontière applicative {#application-boundary}

Résolvez une clé d'objet autorisée avant d'appeler l'adaptateur. Appliquez la propriété des
ressources, la politique d'accès, les limites de téléversement et les modifications transactionnelles de métadonnées dans
les services applicatifs. Ne déduisez jamais une autorisation simplement à partir d'une opération
de stockage réussie. Les erreurs de suppression partielle doivent rester visibles pour les tâches de nettoyage.

Consultez les [limites de composition](../../foundations/composition.md),
la [politique d'accès partagée](../../auth/access-policy.md) et l'[index des API](../../reference/api-index.mdx) pour obtenir l'ensemble des types exportés.
