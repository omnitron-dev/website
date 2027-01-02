---
sidebar_position: 7
id: "fr/titan/netron/serialization"
slug: "/fr/docs/titan/netron/serialization"
title: "Sérialisation"
description: "msgpack comme format de transfert — types, codecs personnalisés, quand le surcharger."
locale: "fr"
canonicalId: "titan/netron/serialization"
canonicalSha256: "b6b74bf242bc5228"
---

# Sérialisation {#serialization}

Netron encode les arguments, résultats et erreurs RPC avec `@omnitron-dev/msgpack`.
Les valeurs simples utilisent les formats de transfert MessagePack. Les types JavaScript et les références de services Netron utilisent des codes d'extension convenus entre les deux pairs. Titan et le client navigateur Netron configurent les mêmes contrats de transfert pour ces valeurs.
[MessagePack et compatibilité de transfert](../../utilities/msgpack.md#spec-compliance)

## Ce que le sérialiseur gère nativement {#what-the-serializer-handles-natively}

| Type | Forme de transfert |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | extension 0, contenant un octet nul |
| `boolean` | true / false |
| `number` | entier (8/16/32/64) ou flottant (32/64) |
| `string` | utf-8 avec préfixe de longueur |
| `Buffer` | bin (octets bruts) |
| Objets simples | map |
| Tableaux | array |

Tout le reste — `Date`, `BigInt`, `Map`, `Set`, classes personnalisées —
est géré via des *types enregistrés* (ci-dessous).

## Types enregistrés fournis par Titan {#registered-types-titan-ships}

Un type enregistré (dit « d'extension ») est un code d'un octet associé à une
fonction de rappel `encode`/`decode`. Les codes tiennent sur un seul octet, `0..127`, et la
table d'enregistrement (`registerCommonTypesFor` dans `packages/msgpack/src/index.ts`) découpe la
plage ainsi :

- **`119..126`** — types de la bibliothèque standard / de l'environnement d'exécution (les enregistrements de types courants).
- **`110..118`** — réservés (`TitanError` est enregistré ici, à
  `110`, par la couche de transfert Titan).
- **`100..109`** — câblage interne des proxys et flux de Netron.
- **`1..99`** — libres pour vos propres types personnalisés.

Les types courants enregistrés par
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`) :

| Type | Code | Forme de transfert |
| ------- | ----- | --------------------------------------------------------------- |
| `Long` | `119` | indicateur non signé + entier 64 bits (le paquet `long`) |
| `BigInt` | `120` | encodé sous forme de chaîne décimale |
| `RegExp` | `121` | `source` + `flags` |
| `Set` | `123` | préfixe de taille + chaque valeur |
| `Map` | `124` | préfixe de taille + chaque `key`, `value` |
| `Date` | `125` | millisecondes epoch en `UInt64` (pas ISO) |
| `Error` | `126` | identifiant d'erreur standard + `name` / `stack` / `message` + champs propres personnalisés |

(`122` est réservé et inutilisé.)

La couche de transfert Titan
(`packages/titan/src/netron/packet/serializer.ts`) enregistre le reste :

| Type | Code | Notes |
| ----------------- | ----- | -------------------------------------------------- |
| `TitanError` | `110` | `TitanError` structurée, préservant `name`, `code`, `details` et les champs propres (prototype de base `TitanError` au décodage) |
| `Definition` | `109` | Métadonnées de définition de service (interne) |
| `Reference` | `108` | Référence de service (câblage interne des proxys) |
| `StreamReference` | `107` | Descripteur de flux (interne ; voir [Streaming](./streaming.md)) |

`TitanError` (code `110`) est ce qui permet aux erreurs typées de traverser le
réseau intactes. Elle est enregistrée **avant** les types courants
(`packages/titan/src/netron/packet/serializer.ts`) précisément pour que son gestionnaire soit vérifié avant le
gestionnaire générique `Error` (`126`) — `TitanError` étend `Error`, le
codec le plus spécifique doit donc l'emporter. Au décodage, il reconstruit une `TitanError` de base
portant les champs d'origine `name`, `code`, `message`, les champs de traçage, la chaîne `cause`,
ainsi que les champs propres énumérables de la sous-classe (`serviceId`, `requiredPermission`,
`retryAfter`, …) — les prototypes `instanceof` des sous-classes ne sont pas restaurés à travers le
réseau, les destinataires doivent donc aiguiller sur `e.code` (ou `e.name`). Les traces d'appel sont **omises sur le réseau par défaut**
(`includeStackTraces` dans `packages/titan/src/netron/packet/serializer.ts`, politique de sécurité T#38) pour éviter de divulguer
des chemins internes du serveur. Les fonctions utilitaires internes `getSerializerErrorOptions()` et
`setSerializerErrorOptions({ includeStackTraces: true })` existent dans
`netron/packet/serializer.ts` pour le diagnostic interne, et ne sont pas réexportées
depuis `@omnitron-dev/titan/netron` dans la version `v0.4.51`.

## Types personnalisés {#custom-types}

Pour les types métier que vous souhaitez transmettre tels quels (en préservant l'identité de
classe côté destinataire), enregistrez un type sur le `serializer` partagé.
La signature est **positionnelle** :

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` doit être compris dans
`0..127`, sinon `register` lève une `RangeError` ; choisissez-en un dans la
plage utilisateur **`1..99`**, car `100..126` sont réservés (voir les tableaux
ci-dessus). La fonction de rappel `encode` a pour signature `(value, buf) => void` et la
fonction de rappel `decode` renvoie la valeur reconstruite. `buf` est
un `SmartBuffer` : écrivez les champs avec `serializer.encode(field, buf)` et
relisez-les, dans le **même ordre**, avec `serializer.decode(buf)`
(ou utilisez directement les primitives typées du tampon, comme le fait le
codec `Date` intégré avec `writeUInt64BE`/`readUInt64BE`).

```typescript
import { serializer } from '@omnitron-dev/titan/netron';

class Money {
  constructor(public readonly amount: bigint, public readonly currency: string) {}
}

serializer.register(
  32,                                       // user-defined code in the 1..99 band
  Money,
  (m: Money, buf) => {                      // encode: write fields into buf
    serializer.encode(m.amount.toString(), buf);
    serializer.encode(m.currency, buf);
  },
  (buf) => {                                // decode: read fields back, same order
    const amount   = serializer.decode(buf) as string;
    const currency = serializer.decode(buf) as string;
    return new Money(BigInt(amount), currency);
  },
);
```

Les deux pairs doivent s'accorder sur le code d'extension ainsi que sur l'ordre et l'encodage de
ses champs. Chaque pair peut lier le code à son propre constructeur. Si un seul côté l'enregistre,
ou si les codes diffèrent, le destinataire ne peut pas reconstruire la valeur.

## Quand NE PAS utiliser de codec personnalisé {#when-not-to-use-a-custom-codec}

- **Pour des données de type JSON.** Les objets simples et les tableaux se sérialisent
  nativement. Un codec personnalisé pour `User` ou `Order` ajoute du surcoût
  sans changer la sémantique.
- **Pour des types ponctuels.** Les codecs personnalisés relèvent de l'infrastructure. Si une seule
  méthode utilise un type donné, envoyez simplement un objet simple et reconstruisez-le
  de l'autre côté.
- **Lorsque les pairs sont mis à jour indépendamment.** Un destinataire lève une erreur sur un code
  d'extension inconnu. Déployez le lecteur avant d'envoyer une nouvelle extension.

## Limites de charge utile {#payload-limits}

Le plafond par défaut d'un paquet est de **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` dans `netron/packet/index.ts`), modifiable par
transport via l'option `maxPacketSize` (`maxPacketSize` dans `netron/transport/types.ts`). Elle
est vérifiée dans `decodePacket` **avant** l'exécution du décodeur msgpack
(`decodePacket` dans le même fichier), afin qu'une trame surdimensionnée ne puisse pas forcer une
allocation temporaire équivalente et saturer la mémoire de l'hôte. Au-delà de la limite, le décodage lève une
`TitanError` avec le code `PAYLOAD_TOO_LARGE` (HTTP 413). TCP rejette en plus
sur la longueur *déclarée* avant de lire le corps
(`TcpTransport`).

Chaque transport dispose également de son propre plafond de corps ou de trame superposé : le
transport HTTP plafonne les corps de requête (par défaut **10 MB** ; `TransportOptions.maxRequestSize`
est typé comme une chaîne de taille lisible par l'humain telle que `'10mb'`, `'512kb'` ou
`'1024b'` dans `transport/types.ts`, bien que `server.ts` analyse aussi les octets numériques
à l'exécution), et WebSocket possède sa propre option numérique
`maxPayload` (`websocket/types.ts`). Il n'existe pas d'option
`maxPayloadBytes`.

Pour les transferts plus volumineux (téléversements de fichiers, données en masse), utilisez :

- **Des méthodes en streaming** — produisez des fragments au lieu d'un grand tableau unique.
- **Un transfert hors bande** — transmettez une URL ou une clé de stockage via Netron ;
  récupérez ou téléversez les octets via une route HTTP séparée.

## Fidélité des types lors des allers-retours {#round-trip-type-fidelity}

Les codecs courants encodent une `Date` en millisecondes epoch, un `BigInt` en chiffres
décimaux et une `Map` par un nombre de paires suivi des clés et valeurs encodées.
`undefined` possède sa propre extension. Un champ défini à `undefined` reste présent
après décodage et se distingue d'un champ absent ou de `null`.

Utilisez des enregistrements simples pour les données applicatives. Une classe personnalisée nécessite un
codec enregistré pour recréer une instance. Les valeurs de fonction et les graphes cycliques ne peuvent pas être
transférés en tant qu'enregistrements ordinaires.

## Performances {#performance}

Mesurez les coûts d'encodage et de décodage sur des requêtes et réponses représentatives.
Si une réponse contient des champs inutilisés, projetez le résultat avant de l'encoder.
Pour les collections qui dépassent la limite de paquet du transport, renvoyez un flux.
[Benchmarks du paquet](../../utilities/msgpack.md#performance)

## Anti-patrons {#anti-patterns}

- **Envoyer des lignes complètes de base de données.** Une lecture de dépôt renvoie une ligne avec
  toutes les colonnes ; le client n'en a besoin que de trois. Projetez vers une forme
  plus réduite côté serveur.
- **Des identifiants textuels en `BigInt`.** L'encodage msgpack d'un `BigInt` est une
  conversion en chaîne dans les deux sens. Si la valeur tient dans un `Number`
  (dans la limite de `Number.isSafeInteger`), utilisez `number` ; s'il s'agit d'un ID de base de données 64 bits, utilisez `string`.
- **Encoder les erreurs comme des objets simples.** Cela supprime la structure `TitanError`, `code`
  et `name`. Levez `TitanError` (ou ses sous-classes) afin que le codec préserve
  `name`, `code`, `details` et les champs propres énumérables (discriminez via `e.code`
  ou `e.name` côté réception).
