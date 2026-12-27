---
sidebar_position: 3
id: "pt-br/titan/logging/processors"
slug: "/pt-br/docs/titan/logging/processors"
title: "Processadores de Log"
description: "O pipeline ILogProcessor (transformação / descarte, herdado por loggers filhos) e sua relação com o redact nativo do Pino."
locale: "pt-br"
canonicalId: "titan/logging/processors"
canonicalSha256: "3786fea705daab24"
---

# Processadores de Log {#log-processors}

Leia isto primeiro: **processadores são um pipeline funcional no caminho crítico (hot path).**
Cada `ILogProcessor` registrado é executado em todas as linhas de log — por meio do
hook `logMethod` do Pino, que é herdado pelo logger raiz **e** por
todos os loggers filhos. Cada processador **transforma** o registro
(retorna o objeto modificado) ou **descarta** o log completamente (retorna
`null`/`undefined`). A ocultação de dados tem dois caminhos funcionais: a opção
nativa `redact` do Pino (recomendada para ocultação simples por caminho) e um
`RedactionProcessor` (para lógica arbitrária de transformação/descarte).

## Como o pipeline funciona {#how-the-pipeline-runs}

`LoggerService` instala o pipeline como o hook `logMethod` do Pino quando
constrói o logger raiz
(o hook `logMethod` em `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`). Como
o hook reside no logger raiz, **todo logger filho o herda** — os
processadores se aplicam em todos os lugares, não apenas na raiz.

Para cada chamada de log, o serviço constrói o registro que os processadores enxergam,
executa cada processador em ordem e, em seguida, descarta o log ou encaminha
os campos (possivelmente transformados) de volta para o Pino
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
(em `runProcessors`). Um `Error` no nível raiz é preservado como o
objeto original para que o serializador de erros nativo do Pino continue sendo aplicado
(também em `runProcessors`).

**Caminho rápido.** Sem nenhum processador registrado, o hook é uma única
verificação de tamanho e um repasse direto (o retorno antecipado `processors.length === 0` no hook), portanto o
caso comum mantém a sobrecarga nativa do Pino — zero custo adicional.

**Registro dinâmico.** A lista de processadores é lida **por referência a
cada log**, de modo que `LoggerService.addProcessor()` após a inicialização entra em vigor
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

Um processador é um único método `process(log)` que retorna um
objeto de log transformado, ou `null`/`undefined` para descartar o registro
(a interface `ILogProcessor` em `logger.types.ts`). Os processadores são executados na ordem de registro; o
primeiro que retornar `null`/`undefined` interrompe o restante e
não emite nada (`runProcessors`).

## Ocultação de dados {#redaction}

A ocultação de dados tem dois caminhos funcionais — escolha conforme a necessidade:

- **Opção `redact` (recomendada para ocultação simples por caminho).** A
  própria ocultação do Pino, configurada na opção do módulo, é executada dentro da
  serialização do Pino no caminho crítico. Ela é otimizada pelo Pino e oferece suporte a
  curingas `*` e notação de colchetes. Veja abaixo.
- **Um processador (para lógica arbitrária de transformação/descarte).** Use o
  pipeline `ILogProcessor` quando precisar de ocultação condicional,
  lógica entre campos, valores computados ou descarte. O
  `RedactionProcessor` integrado (abaixo) cobre o caso simples.

### `redact` (nativo do Pino) {#redact-pino-native}

Defina a opção de módulo `redact`. `LoggerService` a encaminha diretamente para o
Pino ao construir o logger raiz (`redact` em `LoggerService.initialize`):

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

Esta é a própria ocultação do Pino, portanto:

- Ela usa a **sintaxe de caminhos do Pino**, incluindo curingas `*` e notação de
  colchetes (`headers["x-api-key"]`).
- Os valores correspondentes são substituídos por `[Redacted]` por padrão; o Pino também
  oferece suporte à censura para um valor personalizado ou à remoção completa de chaves por meio
  da forma de objeto (`{ paths, censor, remove }`).
- Ela é executada dentro da serialização do Pino, no caminho crítico real, para
  cada linha de log — incluindo loggers filhos.

Você também pode fornecer a lista por meio do `ConfigService` sob a
chave `logger.redact`, que `LoggerService` lê na inicialização
(em `LoggerService.getConfiguration`). **Defina a lista por aplicação** — o Titan não oculta
nada por padrão (`redact: config.redact || []` em
`LoggerService.initialize`), porque o que conta como dado sensível é
específico de cada projeto.

> **A ocultação de dados é defesa em profundidade, não um controle primário.** Ela captura
> um campo que passe despercebido; não é uma licença para registrar segredos em logs.
> Não coloque credenciais em uma chamada de log em primeiro lugar.

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` é exportado e implementa `ILogProcessor`. Seu
construtor recebe um `string[]` **posicional** de caminhos separados por ponto (não um
objeto de opções), e `process()` percorre cada caminho e substitui a
folha correspondente pela string literal `'[REDACTED]'`. Os caminhos são apenas segmentos
literais separados por ponto — **sem suporte ao curinga `*`** nesta classe
(fonte: `RedactionProcessor` em `logger.module.ts`):

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

Registrado via `forRoot({ processors })`, ele **realmente** oculta os seus logs —
é executado no caminho crítico como qualquer processador. Prefira a opção `redact`
do Pino para ocultação simples por caminho (ela é otimizada pelo Pino e oferece suporte a
curingas / censura personalizada); recorra ao processador quando precisar do
poder extra do pipeline de processadores (lógica condicional, descarte).

## Outros mecanismos de modelagem {#other-shaping-mechanisms}

- **Para enriquecer** cada linha com campos estáticos, você também pode usar `base`
  (`forRoot({ base: { region, version } })`) ou `setContext(...)`,
  ambos fluindo para os bindings do Pino — com menos cerimônia do que um
  processador quando o campo é constante.
- **Para adicionar contexto por requisição** (ID de rastreamento, ID de usuário), vincule um **logger
  filho** — veja [Loggers Filhos](./child-loggers.md). Essa é a forma
  idiomática de anexar campos por escopo.
- **Para filtrar por nível**, defina o nível (`forRoot({ level })` ou
  `setLevel`); o Pino descarta registros abaixo do limite antes de serializar —
  mais barato do que um processador de descarte para um corte puro por nível.

## Saída formatada {#pretty-output}

Uma saída legível para desenvolvimento é responsabilidade do Pino, não de um processador. Veja
[Visão Geral de Logging](./overview.md) para saber como o módulo lida com a formatação amigável
(via pino-pretty) e como a escolha entre JSON e saída formatada é feita.

## Antipadrões {#anti-patterns}

- **Um processador de descarte onde um corte por nível resolveria.** Para suprimir um
  nível inteiro, defina `level` — o Pino descarta registros abaixo do limite antes de
  serializar, o que é mais barato do que executar um processador que retorna `null`.
- **Trabalho pesado em `process()`.** Ele é executado em toda linha de log (após o
  filtro de nível). Mantenha-o leve; delegue o envio custoso para um
  [transporte](./transports.md), que é executado fora do caminho crítico.
- **Ocultação como a única barreira de privacidade.** Ela é defesa em profundidade.
  Não registre segredos para começar.
- **Um processador para um campo constante.** Um valor estático pertence a
  `base` ou `setContext`; um valor por escopo pertence a um logger filho,
  não a uma transformação global.
