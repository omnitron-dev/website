---
sidebar_position: 5
id: "fr/utilities/msgpack"
slug: "/fr/docs/utilities/msgpack"
title: "Sérialisation msgpack"
description: "Encodez des valeurs RPC binaires, enregistrez des types JavaScript et lisez des trames MessagePack."
locale: "fr"
canonicalId: "utilities/msgpack"
canonicalSha256: "90249c50598c853a"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron utilise ce package pour encoder les arguments et les résultats RPC. Le sérialiseur par défaut gère les données simples et fournit des codecs d'extension pour des valeurs JavaScript telles que `Date`, `Map`, `Set` et `BigInt`.

## Choisir un format de transmission {#why-messagepack-not-json}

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

| Type | ID d'ext. | Remarques |
| ---- | ------ | ----- |
| `Error` (sous-classes incl.) | 126 | name + stack + message + champs propres personnalisés |
| `Date` | 125 | époque en ms uint64 |
| `Map<K, V>` | 124 | Les clés peuvent être de tout type encodable |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Source + drapeaux |
| `BigInt` | 120 | Précision arbitraire (encodé sous forme de chaîne) |
| `Long` | 119 | Entiers 64 bits via la bibliothèque `long` |
| `Buffer` | format bin | Entrée binaire pour l'encodeur. Le décodeur lit également les octets encodés depuis une vue `Uint8Array`. |

Enregistrés par `registerCommonTypesFor()` sur le `serializer` par défaut au moment de l'importation, de sorte que `encode`/`decode` les prennent en charge immédiatement.

## Extensions personnalisées {#custom-extensions}

Enregistrez votre propre type sur un `Serializer` avec un identifiant unique. Les types utilisateur utilisent **1–99** (100–109 sont réservés à Netron, 110–118 aux types internes, 119–126 aux types intégrés ci-dessus ; la plage valide est 0–127). Le callback `encode` **écrit dans le tampon fourni** ; `decode` lit depuis celui-ci :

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

Un simple `new Serializer()` démarre vide — appelez `registerCommonTypesFor` si vous avez également besoin des types natifs. Pour les valeurs nécessitant une fonction de prédicat personnalisée plutôt qu'un constructeur de classe, utilisez `serializer.registerEncoder(id, check, encode)` associé à `serializer.registerDecoder(id, decode)`. Le destinataire doit disposer du même enregistrement pour décoder le type correctement.

## Lecture d'un message {#safe-decoding--trydecode}

`tryDecode` lit la première valeur et renvoie `{ value, bytesConsumed }`, où `bytesConsumed` est la longueur exacte en octets de cette valeur encodée. Il renvoie `null` en cas d'entrée incomplète ou d'erreur de décodage. Utilisez `decode` lorsque vous avez besoin de l'erreur levée pour une trame complète. L'appelant conserve la propriété du tampon d'entrée entre les appels et peut découper les octets restants avec `subarray(message.bytesConsumed)`. Cet exemple utilise deux messages complets afin que la frontière soit visible.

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

Les fonctions utilitaires de premier niveau `decode` et `tryDecode` respectent également le décalage de lecture actuel d'un `SmartBuffer`. Utilisez `serializer.decode(cursor)` lorsque vous souhaitez faire avancer le curseur du `SmartBuffer` sur place au fil de la lecture.

## Mesure des performances {#performance}

Mesurez les performances sur la charge utile et l'environnement d'exécution que vous déployez. Une requête RPC courte, une grande collection et une extension enregistrée sollicitent des chemins d'exécution différents. Le package compare l'encodage et le décodage séparément. Depuis un dépôt Omni compilé, exécutez

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Les mesures de décodage utilisent des entrées pré-encodées. Consignez la version de Node, la charge de travail et la taille de sortie lorsque vous comparez deux révisions.

## Aller-retour des erreurs {#error-round-trips}

`Error` (et ses sous-classes standard) sont encodées par le gestionnaire intégré de type d'extension 126 — `name`, `message`, `stack` et tous les champs **propres** personnalisés sont conservés :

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

La chaîne stack côté serveur est préservée — ce qui est utile pour le débogage distribué. Notez que le constructeur est mis en correspondance avec une petite table de classes d'erreurs **intégrées** (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`) ; une classe personnalisée `class FooError extends Error` conserve ses données et son `.name` lors de l'aller-retour, mais est décodée en tant que simple `Error` et non en `FooError`. Il n'existe pas de méthode `registerError` sur `Serializer`.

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

Fournit des méthodes typées `writeXxx` / `readXxx` (UInt8/Int8, 16/32 bits BE, 64 bits BE via `long`, float/double), des utilitaires de curseur et de tampon (`roffset`, `woffset`, `length`, `skipRead`, `slice`, `toString`, `write`), `toBuffer()`, `getRemainingBuffer()`, ainsi que les constructeurs statiques `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Croissance automatique ; aucun dimensionnement préalable n'est nécessaire.

## Surface d'API {#api-surface}

| Export | Utilisation |
| --- | --- |
| `encode(value)` | Encode une valeur avec le sérialiseur par défaut partagé. |
| `decode(bytes)` | Lit une valeur ou lève une erreur de décodage. |
| `tryDecode(bytes)` | Lit une valeur et son `bytesConsumed` exact, ou renvoie `null`. Voir [Lecture d'un message](#safe-decoding--trydecode). |
| `serializer` | Accède au sérialiseur partagé et à ses extensions enregistrées. |
| `Serializer` | Crée un registre de codecs indépendant avec cet export nommé. |
| `registerCommonTypesFor(instance)` | Enregistre les extensions JavaScript courantes du package sur une instance. |
| `SmartBuffer` | Construit ou lit des séquences d'octets. Importez depuis `@omnitron-dev/msgpack/smart-buffer`. |

## Où il est utilisé {#where-its-used-in-the-stack}

Le sérialiseur de paquets Netron de Titan et le client Netron pour navigateur configurent chacun un `Serializer` avec les codecs que leurs pairs partagent. La couche paquets définit également les références de services et les erreurs typées. [Sérialisation Netron](../titan/netron/serialization.md)

## Compatibilité sur le fil {#spec-compliance}

Les objets simples encodent leurs propres clés de chaîne énumérables : jusqu'à 15 paires utilisent `fixmap`, de 16 à 65 535 utilisent `map16`, et les objets plus grands utilisent `map32`. Des tests bidirectionnels couvrent 65 535, 65 536 et 70 000 paires avec `@msgpack/msgpack`. [Formats de cartes MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Une `Map` JavaScript utilise l'extension 124 et préserve les types de ses clés. Les pairs utilisant une autre implémentation ont besoin de codecs correspondants pour les valeurs d'extension d'Omnitron.

## Quand l'utiliser plutôt que JSON {#when-to-use-vs-json}

| Utiliser MessagePack | Utiliser JSON |
| --------------- | -------- |
| RPC où les types doivent faire l'aller-retour | API HTTP débogables dans le navigateur |
| Stockage où la taille compte | Fichiers de configuration |
| Charges utiles fortement binaires | Journaux lisibles par l'humain |
| Inter-langages avec préservation de la structure | Standards Web (REST, GraphQL) |

Pour Omnitron même : MessagePack pour le transport réseau, JSON pour la couche de configuration et d'inspection humaine.

## Voir aussi {#see-also}

- [Transports Netron](../frontend/netron/transports.md) — utilise ce format comme format de transmission par défaut
- [common](./common.md) — utilitaire frère
- [eventemitter](./eventemitter.md) — utilisé conjointement dans titan-events
