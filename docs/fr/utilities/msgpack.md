---
sidebar_position: 5
id: "fr/utilities/msgpack"
slug: "/fr/docs/utilities/msgpack"
title: "Sérialisation msgpack"
description: "Encodez des valeurs RPC binaires, enregistrez des types JavaScript et lisez des trames MessagePack."
locale: "fr"
canonicalId: "utilities/msgpack"
canonicalSha256: "c69910eff62db047"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron utilise ce paquet pour encoder les arguments et les résultats RPC. Le sérialiseur par défaut gère les données simples et fournit des codecs d'extension pour les valeurs JavaScript telles que `Date`, `Map`, `Set` et `BigInt`.

## Choisir un format de transport {#why-messagepack-not-json}

Utilisez MessagePack lorsqu'un pair attend des charges utiles binaires ou que les deux pairs partagent des codecs d'extension. JSON reste pratique pour la configuration lisible par l'humain, les journaux et les clients HTTP. Pour une frontière inter-langages, convenez avec l'autre extrémité de la représentation des dates, des entiers et des valeurs d'extension.

## Démarrage rapide {#quick-start}

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const data = {
  name:    'Alice',
  joined:  new Date(),
  tags:    new Set(['admin', 'pro']),
  roles:   new Map([['users', 'owner'], ['projects', 'editor']]),
  amount:  10n ** 18n,                     // BigInt
};

const buf = encode(data);                  // Uint8Array
const result = decode(buf);

result.joined instanceof Date;             // true
result.tags  instanceof Set;               // true
result.roles instanceof Map;               // true
typeof result.amount === 'bigint';         // true
```

Le sérialiseur par défaut enregistre les types d'extension utilisés dans cet exemple.

## Types natifs intégrés {#built-in-native-types}

| Type | ID d'ext. | Notes |
| ---- | ------ | ----- |
| `Error` (y compris les sous-classes) | 126 | name + stack + message + champs propres personnalisés |
| `Date` | 125 | époque en ms sur uint64 |
| `Map<K, V>` | 124 | Les clés peuvent être de n'importe quel type encodable |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Source + drapeaux |
| `BigInt` | 120 | Précision arbitraire (encodée en chaîne de caractères) |
| `Long` | 119 | Entiers 64 bits via la bibliothèque `long` |
| `Buffer` | format bin | Entrée binaire pour l'encodeur. Le décodeur lit également les octets encodés depuis une vue `Uint8Array`. |

Enregistrés par `registerCommonTypesFor()` sur l'instance `serializer` par défaut lors de l'importation, de sorte que `encode`/`decode` les prennent en charge immédiatement.

## Extensions personnalisées {#custom-extensions}

Enregistrez votre propre type sur un `Serializer` avec un identifiant unique. Les types utilisateur emploient la plage **1–99** (100–109 sont réservés à Netron, 110–118 aux types internes, 119–126 aux types intégrés ci-dessus ; la plage valide s'étend de 0 à 127). Le rappel `encode` **écrit dans le tampon fourni** ; `decode` lit à partir de celui-ci :

```typescript
import { Serializer, registerCommonTypesFor } from '@omnitron-dev/msgpack';

class GeoPoint {
  constructor(public lat: number, public lng: number) {}
}

const serializer = new Serializer();
registerCommonTypesFor(serializer);    // keep Date/Map/Set/Error/… support

serializer.register(
  20,                                          // user ext id (1–99)
  GeoPoint,                                    // class constructor
  (point, buf) => {                            // encode: write into buf
    serializer.encode(point.lat, buf);
    serializer.encode(point.lng, buf);
  },
  (buf) => {                                   // decode: read from buf
    const lat = serializer.decode(buf);
    const lng = serializer.decode(buf);
    return new GeoPoint(lat, lng);
  },
);

const data = serializer.encode(new GeoPoint(51.5, -0.12));   // Uint8Array
const point = serializer.decode(data);   // GeoPoint { lat: 51.5, lng: -0.12 }
```

Une instance `new Serializer()` nue démarre à vide — appelez `registerCommonTypesFor` si vous avez également besoin des types natifs. Le destinataire doit disposer du même enregistrement pour décoder le type correctement.

## Lire un message {#safe-decoding--trydecode}

`tryDecode` lit la première valeur. Il renvoie `null` en cas d'entrée incomplète ou d'erreur de décodage. Utilisez `decode` lorsque vous avez besoin de l'erreur pour une trame complète. L'appelant reste propriétaire du tampon d'entrée entre les appels.

Sur `main`, `bytesConsumed` correspond à la longueur de la première valeur encodée. Un appelant peut conserver les octets restants pour sa lecture suivante. Cet exemple utilise deux messages complets afin que la frontière soit visible.

```typescript
import { encode, tryDecode } from '@omnitron-dev/msgpack';

const first = encode({ id: 1 });
const second = encode({ id: 2 });
const batch = new Uint8Array(first.length + second.length);
batch.set(first);
batch.set(second, first.length);

const message = tryDecode(batch);
if (message) {
  console.log(message.value.id); // 1
  const remaining = batch.subarray(message.bytesConsumed);
  console.log(tryDecode(remaining)?.value.id); // 2
}
```

Avec npm `0.4.12`, fournissez à `tryDecode` une trame complète à la fois. Cette version signale la longueur du tampon fourni. Sur `main`, les utilitaires de haut niveau respectent également le décalage de lecture actuel d'un `SmartBuffer`. Utilisez `serializer.decode(cursor)` pour faire avancer le curseur au fil de la lecture.

## Mesurer les performances {#performance}

Évaluez les performances sur la charge utile et l'environnement d'exécution que vous déployez. Une courte requête RPC, une grande collection et une extension enregistrée sollicitent des chemins différents. Le paquet compare l'encodage et le décodage séparément. Depuis une copie locale compilée d'Omni, exécutez :

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Les mesures de décodage sur `main` utilisent une entrée pré-encodée. Consignez la version de Node, la charge de travail et la taille de sortie lorsque vous comparez deux révisions.

## Aller-retour des erreurs {#error-round-trips}

`Error` (et ses sous-classes standard) sont encodées par le gestionnaire intégré d'extension de type 126 — `name`, `message`, `stack` et tous les champs **propres** personnalisés sont préservés :

```typescript
const err = new TypeError('must be a valid email');
(err as any).field = 'email';

const wire    = encode(err);
const decoded = decode(wire) as any;

decoded instanceof TypeError;   // true — standard error classes reconstruct
decoded.message;                // 'must be a valid email'
decoded.field;                  // 'email' — custom field preserved
decoded.stack;                  // original server-side stack string
```

La chaîne de pile côté serveur est conservée — ce qui est utile pour le débogage distribué. Notez que le constructeur est comparé à une petite table de classes d'erreur **intégrées** (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`) ; une classe personnalisée `class FooError extends Error` conserve ses données et son `.name` lors de l'aller-retour, mais est décodée en tant que simple `Error`, et non en tant que `FooError`. Il n'existe pas de méthode `registerError` sur `Serializer`.

## SmartBuffer {#smartbuffer}

Constructeur de tampon interne à croissance automatique, exporté depuis le sous-chemin `./smart-buffer` :

```typescript
import { SmartBuffer } from '@omnitron-dev/msgpack/smart-buffer';
import Long from 'long';

const buf = new SmartBuffer();        // optional initialCapacity arg
buf.writeUInt32BE(0xdeadbeef);
buf.writeUInt8(0x2a);
// 64-bit takes `number | Long`, NOT a bigint literal — `123n` does not
// typecheck. Pass a number when the value fits in a double, or a `Long`.
buf.writeInt64BE(123);
buf.writeInt64BE(Long.fromString('9007199254740993'));
const out = buf.toBuffer();

// Reading back:
const reader = SmartBuffer.wrap(out);
reader.readUInt32BE();                // 0xdeadbeef
```

Fournit des méthodes typées `writeXxx` / `readXxx` (UInt8/Int8, 16/32 bits BE, 64 bits BE via `long`, flottant/double) ainsi que `toBuffer()`, `getRemainingBuffer()` et les constructeurs statiques `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Croissance automatique ; aucun dimensionnement préalable n'est nécessaire.

## Surface de l'API {#api-surface}

| Export | Usage |
| --- | --- |
| `encode(value)` | Encode une valeur avec le sérialiseur par défaut partagé. |
| `decode(bytes)` | Lit une valeur ou lève une erreur de décodage. |
| `tryDecode(bytes)` | Lit une valeur et la longueur consommée, ou renvoie `null`. Voir [Lire un message](#safe-decoding--trydecode) pour le découpage en trames propre à la version. |
| `serializer` | Accède au sérialiseur partagé et à ses extensions enregistrées. |
| `Serializer` | Crée un registre de codecs indépendant grâce à cet export nommé. |
| `registerCommonTypesFor(instance)` | Enregistre les extensions JavaScript courantes du paquet sur une instance. |
| `SmartBuffer` | Construit ou lit des séquences d'octets. À importer depuis `@omnitron-dev/msgpack/smart-buffer`. |

## Où il est utilisé {#where-its-used-in-the-stack}

Le sérialiseur de paquets Netron de Titan et le client navigateur Netron configurent chacun un `Serializer` avec les codecs que leurs pairs partagent. La couche paquets définit également les références de service et les erreurs typées. [Sérialisation Netron](../titan/netron/serialization.md)

## Compatibilité du format binaire {#spec-compliance}

Les objets simples encodent leurs propres clés de type chaîne énumérables. Sur `main`, jusqu'à 15 paires utilisent `fixmap`, de 16 à 65 535 utilisent `map16` et les objets plus volumineux utilisent `map32`. Des tests bidirectionnels couvrent 65 535, 65 536 et 70 000 paires avec `@msgpack/msgpack`. Chaque pair Omnitron qui envoie ou reçoit une map dépassant 65 535 paires nécessite le correctif issu de `main`. [Formats de map MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Un `Map` JavaScript utilise l'extension 124 et préserve les types de ses clés. Les pairs utilisant une autre implémentation doivent disposer de codecs correspondants pour les valeurs d'extension d'Omnitron.

## Quand l'utiliser par rapport à JSON {#when-to-use-vs-json}

| Utiliser MessagePack | Utiliser JSON |
| --------------- | -------- |
| RPC où les types doivent être préservés à l'aller-retour | API HTTP débogables dans le navigateur |
| Stockage où la taille importe | Fichiers de configuration |
| Charges utiles riches en données binaires | Journaux lisibles par l'humain |
| Interopérabilité multi-langages préservant la structure | Standards du Web (REST, GraphQL) |

Pour Omnitron lui-même : MessagePack pour le transport, JSON pour la couche de configuration et d'inspection humaine.

## Voir aussi {#see-also}

- [Transports Netron](../frontend/netron/transports.md) — utilise ce paquet comme format de transport par défaut
- [common](./common.md) — utilitaire frère
- [eventemitter](./eventemitter.md) — utilisé conjointement dans titan-events
