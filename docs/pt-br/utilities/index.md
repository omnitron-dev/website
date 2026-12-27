---
sidebar_position: 1
id: "pt-br/utilities/index"
slug: "/pt-br/docs/utilities"
title: "Visão geral"
description: "Escolha um utilitário para promises, IDs, eventos, dados binários ou uma base de conhecimento pesquisável."
locale: "pt-br"
canonicalId: "utilities/index"
canonicalSha256: "ddee5bebb7502fc8"
---

# Utilitários {#utilities}

Estes pacotes podem ser instalados individualmente e compartilham a versão de lançamento do Omnitron. Escolha o que melhor se adapta à sua aplicação.

| Tarefa | Pacote | O que ele oferece |
| --- | --- | --- |
| Coordenar trabalho assíncrono | [Common](./common.md) | Auxiliares de Promise, concorrência limitada, predicados de tipo e estruturas de dados |
| Gerar um identificador seguro para URLs | [Cuid](./cuid.md) | IDs em string resistentes a colisões |
| Entregar um evento dentro de um processo | [EventEmitter](./eventemitter.md) | Listeners com modos paralelo, serial e de redução |
| Codificar um valor para armazenamento ou transporte | [MessagePack](./msgpack.md) | Serialização binária com extensões registradas para tipos adicionais |
| Indexar uma base de código para busca | [KB](./kb.md) | Extração de código-fonte, indexação e consultas |

## Onde são usados {#where-theyre-used}

O Titan Events usa o EventEmitter para seu barramento de eventos. O serializador de pacotes do Netron usa o MessagePack para RPC binário. A CLI do Omnitron expõe busca e indexação do KB para agentes por meio de `omnitron kb mcp`.

## Uso independente {#standalone-use}

Para fazer round-trip de um valor em um projeto Node.js, instale o codec e importe suas duas operações.

```bash
pnpm add @omnitron-dev/msgpack
```

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const bytes = encode({ status: 'ready' });
const record = decode(bytes);
```

O gerenciador de pacotes instala as dependências de tempo de execução do codec, incluindo o Common. O [índice de pacotes](../reference/packages.md) lista os outros pacotes da plataforma e seus papéis.
