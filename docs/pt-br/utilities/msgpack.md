---
sidebar_position: 5
id: "pt-br/utilities/msgpack"
slug: "/pt-br/docs/utilities/msgpack"
title: "Pacote msgpack"
description: "Codifique valores RPC binários, registre tipos JavaScript e leia frames MessagePack."
locale: "pt-br"
canonicalId: "utilities/msgpack"
canonicalSha256: "63668fc3f4dfd3ca"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

O Netron usa este pacote para codificar argumentos e resultados RPC. O serializador
padrão lida com dados simples e fornece codecs de extensão para valores JavaScript
como `Date`, `Map`, `Set` e `BigInt`.

## Escolhendo um formato de transmissão {#why-messagepack-not-json}

Use MessagePack quando um par esperar payloads binários ou ambos os pares compartilharem
codecs de extensão. JSON é conveniente para configurações legíveis por humanos, logs
e clientes HTTP. Para uma fronteira entre linguagens diferentes, alinhe a representação
de datas, inteiros e valores de extensão com o outro endpoint.

## Início rápido {#quick-start}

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

O serializador padrão registra os tipos de extensão usados neste exemplo.

## Tipos nativos integrados {#built-in-native-types}

| Tipo | ID da ext | Observações |
| ---- | --------- | ----------- |
| `Error` (incl. subclasses) | 126 | name + stack + message + propriedades próprias personalizadas |
| `Date` | 125 | epoch em ms uint64 |
| `Map<K, V>` | 124 | As chaves podem ser qualquer tipo codificável |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Source + flags |
| `BigInt` | 120 | Precisão arbitrária (codificado como string) |
| `Long` | 119 | Inteiros de 64 bits via biblioteca `long` |
| `Buffer` | formato bin | Entrada binária para o codificador. O decodificador também lê bytes codificados a partir de uma visão `Uint8Array`. |

Registrados por `registerCommonTypesFor()` no `serializer` padrão no momento da
importação, portanto `encode`/`decode` lidam com eles imediatamente.

## Extensões personalizadas {#custom-extensions}

Registre seu próprio tipo em um `Serializer` com um ID exclusivo. Tipos de
usuário usam **1–99** (100–109 são reservados para o Netron, 110–118 para
tipos internos, 119–126 para os tipos integrados acima; o intervalo válido é
0–127). O callback `encode` **escreve no buffer fornecido**;
`decode` lê a partir dele:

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

Um `new Serializer()` puro começa vazio — chame `registerCommonTypesFor`
se você também precisar dos tipos nativos. Para valores que exigem uma verificação
de predicado personalizada em vez de um construtor de classe, use `serializer.registerEncoder(id, check, encode)`
em conjunto com `serializer.registerDecoder(id, decode)` — observe que, diferentemente de
`register()`, cujo `encode(obj, buf)` escreve em um `SmartBuffer` e retorna
`void`, o callback `encode(obj)` de `registerEncoder` deve **retornar um `Buffer`**
contendo os bytes do payload codificado. O receptor precisa do mesmo
registro para decodificar o tipo corretamente.

## Lendo uma mensagem {#safe-decoding--trydecode}

`tryDecode` lê o primeiro valor e retorna `{ value, bytesConsumed }`, onde
`bytesConsumed` é o comprimento exato em bytes desse valor codificado. Ele retorna
`null` para entrada incompleta ou erro de decodificação. Use `decode` quando precisar do
erro lançado para um frame completo. O chamador mantém a posse do buffer de entrada entre
chamadas e pode fatiar os bytes restantes com `subarray(message.bytesConsumed)`.
Este exemplo usa duas mensagens completas para que a fronteira fique visível.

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

Os helpers de nível superior `decode` e `tryDecode` também respeitam o deslocamento
de leitura atual de um `SmartBuffer`. Use `serializer.decode(cursor)` quando quiser avançar
o cursor do `SmartBuffer` no local enquanto lê.

## Medindo o desempenho {#performance}

Faça benchmark do payload e do runtime em que você implanta. Uma requisição RPC curta, uma coleção
grande e uma extensão registrada exercitam caminhos diferentes. O pacote
compara codificação e decodificação separadamente. A partir de um checkout compilado do Omni, execute

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

As medições de decodificação usam entrada pré-codificada. Registre a versão do Node,
a carga de trabalho e o tamanho da saída ao comparar duas revisões.

## Ida e volta de erros {#error-round-trips}

`Error` (e suas subclasses padrão) são codificados pelo manipulador integrado
de tipo de extensão 126 — `name`, `message`, `stack` e quaisquer campos
**próprios** personalizados sobrevivem:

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

A string de stack do lado do servidor é preservada — útil para depuração
distribuída. Observe que o construtor é comparado a uma pequena tabela de
classes de erro **integradas** (`Error`, `TypeError`, `RangeError`,
`SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); uma `class FooError extends Error`
personalizada preserva seus dados e `.name` na ida e volta, mas é decodificada de volta
como um `Error` comum, não como `FooError`. Não há método `registerError` em `Serializer`.

## SmartBuffer {#smartbuffer}

Construtor de buffer interno com crescimento automático, exportado a partir do
subcaminho `./smart-buffer`:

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

Fornece métodos tipados `writeXxx` / `readXxx` (UInt8/Int8,
16/32 bits BE, 64 bits BE via `long`, float/double), helpers de cursor/buffer
(`roffset`, `woffset`, `length`, `skipRead`, `slice`, `toString`, `write`),
`toBuffer()`, `getRemainingBuffer()` e os construtores estáticos `SmartBuffer.wrap()` /
`SmartBuffer.fromBuffer()`. Cresce automaticamente; não requer dimensionamento
prévio.

## Superfície da API {#api-surface}

| Exportação | Uso |
| --- | --- |
| `encode(value)` | Codifica um valor com o serializador padrão compartilhado. |
| `decode(bytes)` | Lê um valor ou lança um erro de decodificação. |
| `tryDecode(bytes)` | Lê um valor e seu `bytesConsumed` exato, ou retorna `null`. Consulte [Lendo uma mensagem](#safe-decoding--trydecode). |
| `serializer` | Acessa o serializador compartilhado e suas extensões registradas. |
| `Serializer` | Cria um registro de codecs independente com esta exportação nomeada. |
| `registerCommonTypesFor(instance)` | Registra as extensões JavaScript comuns do pacote em uma instância. |
| `SmartBuffer` | Constrói ou lê sequências de bytes. Importe de `@omnitron-dev/msgpack/smart-buffer`. |

## Onde é utilizado {#where-its-used-in-the-stack}

O serializador de pacotes do Netron no Titan e o cliente de navegador do Netron configuram cada um um
`Serializer` com os codecs que seus pares compartilham. A camada de pacotes também define
referências de serviço e erros tipados. [Serialização do Netron](../titan/netron/serialization.md)

## Compatibilidade de protocolo {#spec-compliance}

Objetos simples codificam suas próprias chaves de string enumeráveis: até 15 pares usam
`fixmap`, de 16 a 65.535 usam `map16`, e objetos maiores usam `map32`.
Testes bidirecionais cobrem 65.535, 65.536 e 70.000 pares com
`@msgpack/msgpack`. [Formatos de mapa do MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Um `Map` JavaScript usa a extensão 124 e preserva os tipos de suas chaves.
Pares que usam outra implementação precisam de codecs correspondentes para os valores
de extensão do Omnitron.

## Quando usar vs. JSON {#when-to-use-vs-json}

| Use MessagePack | Use JSON |
| --------------- | -------- |
| RPC em que os tipos devem sobreviver à ida e volta | APIs HTTP depuráveis no navegador |
| Armazenamento em que o tamanho importa | Arquivos de configuração |
| Payloads com grande volume binário | Logs legíveis por humanos |
| Comunicação entre linguagens preservando estrutura | Padrões Web (REST, GraphQL) |

Para o próprio Omnitron: MessagePack na camada de transporte, JSON na camada
de configuração / inspeção humana.

## Veja também {#see-also}

- [Transportes do Netron](../frontend/netron/transports.md) — usa este pacote como formato de transmissão padrão
- [common](./common.md) — utilitário irmão
- [eventemitter](./eventemitter.md) — usado em conjunto no titan-events
