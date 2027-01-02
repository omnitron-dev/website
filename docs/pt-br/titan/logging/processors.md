---
sidebar_position: 3
id: "pt-br/titan/logging/processors"
slug: "/pt-br/docs/titan/logging/processors"
title: "Processadores de Log"
description: "O pipeline ILogProcessor (transformação / descarte, herdado por child loggers) e como ele se relaciona com o redact nativo do Pino."
locale: "pt-br"
canonicalId: "titan/logging/processors"
canonicalSha256: "e57ce9fba9181bb2"
---

# Processadores de Log {#log-processors}

Leia isto primeiro: **os processadores formam um pipeline funcional executado no hot path.**
Todo `ILogProcessor` registrado é executado em cada linha de log — por meio
do hook `logMethod` do Pino, que é herdado pelo logger raiz **e** por
todos os child loggers. Cada processador **transforma** o registro
(retorna o objeto modificado) ou **descarta** o log completamente (retorna
`null`/`undefined`). A ocultação de dados (`redaction`) tem dois caminhos funcionais: a opção nativa
`redact` do Pino (recomendada para ocultação simples por caminho) e um
`RedactionProcessor` (para lógica arbitrária de transformação/descarte).

## Como o pipeline é executado {#how-the-pipeline-runs}

O `LoggerService` instala o pipeline como o hook `logMethod` do Pino quando
constrói o logger raiz
(o hook `logMethod` em `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`). Como
o hook fica no logger raiz, **todo child logger o herda** —
os processadores se aplicam em toda parte, não apenas na raiz.

Para cada chamada de log, o serviço constrói o registro que os processadores recebem,
executa cada processador em ordem e, em seguida, descarta o log ou encaminha
os campos (possivelmente transformados) de volta ao Pino
(`LoggerService.runProcessors`). O formato do registro é:

```typescript
{
  level: '<string label>',   // e.g. 'info' — pino-managed, re-emitted by pino
  time:  1715800000000,      // ms epoch — pino-managed, re-emitted by pino
  ...childBindings,          // bindings from base / setContext / child()
  ...perCallFields,          // the object you passed: logger.info({ id }, …)
  msg:   'the message',      // present when a message was passed
  // err: <Error>            // present only for a top-level Error argument
}
```

Após o pipeline, `level`/`time`/`msg` são removidos antes da chamada
porque são **gerenciados pelo Pino** — o Pino reemite seus próprios valores
(em `runProcessors`). Um `Error` no nível superior é preservado como o
objeto original para que o serializador nativo de erros do Pino continue sendo aplicado
(também em `runProcessors`).

**Caminho rápido (fast path).** Sem processadores registrados, o hook faz apenas uma
verificação de tamanho e repassa a chamada diretamente (o retorno antecipado `processors.length === 0` no hook), de modo que o
caso comum mantém a sobrecarga nativa do Pino — custo adicional zero.

**Registro dinâmico.** A lista de processadores é lida **por referência em
cada log**, portanto `LoggerService.addProcessor()` após a inicialização entra em vigor
na próxima linha de log (`LoggerService.addProcessor`, com a lista consumida dentro de
`runProcessors`). Você também pode registrar na inicialização via
`LoggerModule.forRoot({ processors })`.

```typescript
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

// Transform: enrich every line with a static field
const RegionProcessor: ILogProcessor = {
  process(record) {
    record.region = process.env.REGION ?? 'unknown';
    return record;            // return the (modified) record to keep it
  },
};

// Drop: suppress health-check noise entirely
const DropHealthChecks: ILogProcessor = {
  process(record) {
    if (record.path === '/healthz') return null;  // null/undefined → log dropped
    return record;
  },
};

LoggerModule.forRoot({ processors: [RegionProcessor, DropHealthChecks] });
```

## A interface `ILogProcessor` {#the-ilogprocessor-interface}

```typescript
interface ILogProcessor {
  process(log: any): any | null;
}
```

Um processador consiste em um único método `process(log)` que retorna um
objeto de log transformado, ou `null`/`undefined` para descartar o registro
(a interface `ILogProcessor` em `logger.types.ts`). Os processadores são executados na ordem de registro; o
primeiro a retornar `null`/`undefined` interrompe os demais e
não emite nada (`runProcessors`).

## Ocultação de dados {#redaction}

A ocultação de dados tem dois caminhos funcionais — escolha conforme a necessidade:

- **Opção `redact` (recomendada para ocultação simples por caminho).** A
  própria ocultação do Pino, configurada na opção do módulo, é executada dentro da
  serialização do Pino no hot path. Ela é otimizada para o Pino e oferece suporte a
  curingas `*` e notação de colchetes. Veja abaixo.
- **Um processador (para lógica arbitrária de transformação/descarte).** Use o
  pipeline `ILogProcessor` quando precisar de ocultação condicional,
  lógica entre campos, valores computados ou descarte. O
  `RedactionProcessor` incluído (abaixo) cobre o caso simples.

### `redact` (nativo do Pino) {#redact-pino-native}

Defina a opção de módulo `redact`. O `LoggerService` a encaminha diretamente ao
Pino quando constrói o logger raiz (`redact` em `LoggerService.initialize`):

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

Esta é a própria ocultação do Pino, portanto:

- Ela usa a **sintaxe de caminhos do Pino**, incluindo curingas `*` e notação
  de colchetes (`headers["x-api-key"]`).
- Os valores correspondentes são substituídos por `[Redacted]` por padrão. Em
  `ILoggerModuleOptions`, `redact` é tipado como `string[]` — use um
  `ILogProcessor` personalizado se precisar de censura personalizada ou remoção de chaves (passar o formato de objeto
  `{ paths, censor, remove }` do Pino exige uma conversão de tipo explícita).
- Ela é executada dentro da serialização do Pino, no próprio hot path, para
  cada linha de log — incluindo child loggers.

Você também pode fornecer a lista por meio do `ConfigService` sob a
chave `logger.redact`, que o `LoggerService` lê na inicialização
(em `LoggerService.getConfiguration`). **Defina a lista por aplicativo** — o Titan não oculta
nada por padrão (`redact: config.redact || []` em
`LoggerService.initialize`), porque o que conta como dado sensível é
específico de cada projeto.

> **A ocultação é uma camada de defesa em profundidade, não um controle primário.** Ela captura
> um campo que passe despercebido; não é uma licença para registrar segredos em logs.
> Antes de tudo, não coloque credenciais em uma chamada de log.

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` é exportado e implementa `ILogProcessor`. Seu
construtor recebe um `string[]` **posicional** de caminhos separados por ponto (não um
objeto de opções), e `process()` percorre cada caminho e substitui a
folha correspondente pela string literal `'[REDACTED]'`. Os caminhos são apenas
segmentos literais separados por ponto — **sem suporte a curingas `*`** nesta classe
(código-fonte: `RedactionProcessor` em `logger.module.ts`):

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

Registrado via `forRoot({ processors })`, ele **realmente** oculta seus logs —
ele é executado no hot path como qualquer processador. Prefira a opção `redact` do Pino
para ocultação simples por caminho (ela é otimizada para o Pino e oferece suporte a
curingas / censura personalizada); recorra ao processador quando precisar do
poder extra do pipeline de processadores (lógica condicional, descarte).

## Outros mecanismos de formatação {#other-shaping-mechanisms}

- **Para enriquecer** cada linha com campos estáticos, você também pode usar `base`
  (`forRoot({ base: { region, version } })`) ou `setContext(...)`,
  ambos fluindo para os bindings do Pino — com menos cerimônia que um
  processador quando o campo é constante.
- **Para adicionar contexto por requisição** (trace ID, user ID), vincule um **child
  logger** — veja [Child Loggers](./child-loggers.md). Esta é a
  forma idiomática de anexar campos por escopo.
- **Para filtrar por nível**, defina o nível (`forRoot({ level })` ou
  `setLevel`); o Pino descarta registros abaixo do limite antes de serializar —
  mais barato que um processador de descarte para um corte puro por nível.

## Saída legível {#pretty-output}

Uma saída legível para humanos em desenvolvimento é responsabilidade do Pino, não de um processador. Veja
[Visão geral de Logging](./overview.md) para saber como o módulo lida com pretty-print
(via pino-pretty) e como a escolha entre JSON e pretty é feita.

## Antipadrões {#anti-patterns}

- **Um processador de descarte onde um corte por nível resolveria.** Para suprimir um
  nível inteiro, defina `level` — o Pino descarta registros abaixo do limite antes de
  serializar, o que é mais barato do que executar um processador que retorna `null`.
- **Trabalho pesado em `process()`.** Ele é executado em cada linha de log (após o
  filtro de nível). Mantenha-o leve; delegue envios custosos para um
  [transporte](./transports.md), que é executado fora do hot path.
- **Ocultação como única proteção de privacidade.** Ela é uma defesa em profundidade.
  Não registre segredos desde o início.
- **Um processador para um campo constante.** Um valor estático pertence a
  `base` ou `setContext`; um valor por escopo pertence a um child logger,
  não a uma transformação global.
