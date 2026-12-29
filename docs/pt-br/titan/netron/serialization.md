---
sidebar_position: 7
id: "pt-br/titan/netron/serialization"
slug: "/pt-br/docs/titan/netron/serialization"
title: "Serialização"
description: "msgpack como formato de transmissão — tipos, codecs personalizados e quando sobrescrever."
locale: "pt-br"
canonicalId: "titan/netron/serialization"
canonicalSha256: "96476e3042dd8d7f"
---

# Serialização {#serialization}

O Netron codifica argumentos, resultados e erros de RPC com `@omnitron-dev/msgpack`.
Valores simples usam os formatos de transmissão do MessagePack. Tipos JavaScript e referências
de serviço do Netron usam códigos de extensão acordados por ambos os pares. O Titan e o cliente
de navegador do Netron configuram os mesmos contratos de transmissão para esses valores.
[Compatibilidade com MessagePack e formato de transmissão](../../utilities/msgpack.md#spec-compliance)

## O que o serializador trata nativamente {#what-the-serializer-handles-natively}

| Tipo                | Formato de transmissão                    |
| ------------------- | ----------------------------------------- |
| `null`              | nil                                       |
| `undefined`         | extensão 0, contendo um byte zero         |
| `boolean`           | true / false                              |
| `number`            | int (8/16/32/64) ou float (32/64)         |
| `string`            | utf-8 com prefixo de comprimento          |
| `Buffer`            | bin (bytes brutos)                        |
| Objetos simples     | map                                       |
| Arrays              | array                                     |

Qualquer outro tipo — `Date`, `BigInt`, `Map`, `Set`, classes personalizadas —
é tratado por meio de *tipos registrados* (abaixo).

## Tipos registrados incluídos no Titan {#registered-types-titan-ships}

Um tipo registrado ("extensão") é um código de um único byte associado a callbacks
de `encode`/`decode`. Os códigos têm um único byte, `0..127`, e o mapa de
registro (`registerCommonTypesFor` em `packages/msgpack/src/index.ts`) particiona
esse intervalo da seguinte forma:

- **`119..126`** — tipos da biblioteca padrão / runtime (os registros de
  tipos comuns).
- **`110..118`** — reservados (`TitanError` é registrado aqui, em
  `110`, pela camada de transmissão do Titan).
- **`100..109`** — fiação interna de proxy/stream do próprio Netron.
- **`1..99`** — livres para seus próprios tipos personalizados.

Os tipos comuns registrados por
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`):

| Tipo     | Código | Formato de transmissão                                                        |
| -------- | ------ | ----------------------------------------------------------------------------- |
| `Long`   | `119`  | flag sem sinal + inteiro de 64 bits (pacote `long`)                           |
| `BigInt` | `120`  | codificado como string decimal                                                |
| `RegExp` | `121`  | `source` + `flags`                                                            |
| `Set`    | `123`  | prefixo de tamanho + cada valor                                               |
| `Map`    | `124`  | prefixo de tamanho + cada `key`, `value`                                      |
| `Date`   | `125`  | milissegundos de epoch como `UInt64` (não ISO)                                |
| `Error`  | `126`  | id de erro padrão + `name` / `stack` / `message` + campos personalizados próprios |

(`122` é reservado e não utilizado.)

A camada de transmissão do Titan
(`packages/titan/src/netron/packet/serializer.ts`) registra o restante:

| Tipo              | Código | Observações                                                   |
| ----------------- | ------ | ------------------------------------------------------------- |
| `TitanError`      | `110`  | Erro estruturado completo, preservando classe + código        |
| `Definition`      | `109`  | Metadados de definição de serviço (interno)                   |
| `Reference`       | `108`  | Referência de serviço (fiação interna de proxy)               |
| `StreamReference` | `107`  | Handle de stream (interno; veja [Streaming](./streaming.md))  |

`TitanError` (código `110`) é o que faz com que erros tipados trafeguem intactos
pela rede. Ele é registrado **antes** dos tipos comuns
(`packages/titan/src/netron/packet/serializer.ts`) justamente para que seu manipulador seja verificado antes do
manipulador genérico de `Error` (`126`) — `TitanError` estende `Error`, portanto o
codec mais específico deve prevalecer. Na decodificação, ele reconstrói o erro
correspondente com seu `code`, `message`, campos de rastreamento, cadeia de `cause` e
quaisquer campos específicos de subclasse (`serviceId`, `requiredPermission`,
`retryAfter`, …). Stack traces são **omitidos na transmissão por padrão**
(`includeStackTraces` em `packages/titan/src/netron/packet/serializer.ts`, política de segurança T#38) para evitar o vazamento de
caminhos internos do servidor; ferramentas de desenvolvimento podem inspecionar ou habilitar isso por meio de
`getSerializerErrorOptions()` e
`setSerializerErrorOptions({ includeStackTraces: true })`.

## Tipos personalizados {#custom-types}

Para tipos de domínio que você deseja enviar como eles mesmos (preservando a identidade da
classe no receptor), registre um tipo no `serializer` compartilhado.
A assinatura é **posicional**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` deve estar em
`0..127` ou `register` lança um `RangeError`; escolha um código na
faixa de usuário **`1..99`**, já que `100..126` são reservados (veja as tabelas
acima). O callback `encode` tem a assinatura `(value, buf) => void` e o
callback `decode` retorna o valor reconstruído. `buf` é
um `SmartBuffer`: escreva campos com `serializer.encode(field, buf)` e
leia-os de volta, na **mesma ordem**, com `serializer.decode(buf)`
(ou use diretamente as primitivas tipadas do buffer, como o codec nativo de
`Date` faz com `writeUInt64BE`/`readUInt64BE`).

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

Ambos os pares devem concordar com o código de extensão, bem como com a ordem e a codificação de
seus campos. Cada par pode vincular o código ao seu próprio construtor. Se apenas um lado registrá-lo,
ou se os códigos diferirem, o receptor não conseguirá reconstruir o valor.

## Quando NÃO usar um codec personalizado {#when-not-to-use-a-custom-codec}

- **Para dados no formato JSON.** Objetos simples e arrays são serializados
  nativamente. Um codec personalizado para `User` ou `Order` adiciona sobrecarga
  sem alterar a semântica.
- **Para tipos de uso único.** Codecs personalizados são infraestrutura. Se apenas
  um método utiliza um tipo, envie apenas um objeto simples e reconstrua-o
  do outro lado.
- **Quando os pares são atualizados de forma independente.** Um receptor lança uma exceção ao encontrar um
  código de extensão desconhecido. Introduza o leitor antes de enviar uma nova extensão.

## Limites de payload {#payload-limits}

O teto padrão de pacote é de **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` em `netron/packet/index.ts`), podendo ser sobrescrito por
transporte por meio da opção `maxPacketSize` (`maxPacketSize` em `netron/transport/types.ts`). Ele
é verificado dentro de `decodePacket` **antes** da execução do decodificador msgpack
(`decodePacket` no mesmo arquivo), para que um quadro acima do limite não force uma
alocação temporária correspondente e cause OOM no host. Acima do limite, a decodificação lança um
`TitanError` com código `PAYLOAD_TOO_LARGE` (HTTP 413). Além disso, o TCP
rejeita pelo comprimento *declarado* antes de ler o corpo
(`TcpTransport`).

Cada transporte também possui seu próprio limite de corpo/quadro em camada superior: o
transporte HTTP limita corpos de requisição (padrão de **10 MB**; a opção pública
`maxRequestSize` aceita tanto um `number` em bytes quanto uma string legível como
`'10mb'` — `transport/types.ts`), e o WebSocket tem seu próprio
`maxPayload` numérico (`websocket/types.ts`). Não existe uma opção `maxPayloadBytes`.

Para transferências maiores (uploads de arquivos, dados em massa), use:

- **Métodos de streaming** — produza chunks em vez de um único array grande.
- **Transferência fora de banda (out-of-band)** — passe uma URL ou chave de armazenamento pelo Netron;
  baixe/envie os bytes por um caminho HTTP separado.

## Fidelidade de tipos em ida e volta {#round-trip-type-fidelity}

Os codecs comuns codificam um `Date` como milissegundos de epoch, um `BigInt` como dígitos
decimais e um `Map` como uma contagem de pares seguida pelas chaves e valores codificados.
`undefined` tem sua própria extensão. Um campo definido como `undefined` permanece presente
após a decodificação e pode ser distinguido de um campo ausente ou de `null`.

Use registros simples para dados da aplicação. Uma classe personalizada precisa de um codec
registrado para recriar uma instância. Valores de função e grafos cíclicos não podem ser
transferidos como registros comuns.

## Desempenho {#performance}

Meça os custos de codificação e decodificação em requisições e respostas representativas.
Se uma resposta carregar campos não utilizados, faça a projeção do resultado antes de codificá-lo.
Para coleções que excedem o limite de pacote do transporte, retorne um stream.
[Benchmarks do pacote](../../utilities/msgpack.md#performance)

## Antipadrões {#anti-patterns}

- **Enviar linhas inteiras do banco de dados.** Uma busca no repositório retorna uma linha com
  todas as colunas; o cliente precisa de três delas. Faça a projeção para uma estrutura
  menor no servidor.
- **IDs em string como `BigInt`.** A codificação de `BigInt` no msgpack faz uma
  conversão para string nos dois sentidos. Se o valor couber em um `Number`
  (dentro de `Number.isSafeInteger`), use `number`; se for um ID de banco de dados de 64 bits, use `string`.
- **Codificar erros como objetos simples.** Isso remove a identidade da classe. Use
  subclasses de `TitanError`; o codec do framework as preserva.
