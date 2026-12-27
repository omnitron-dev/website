---
sidebar_position: 2
id: "pt-br/titan/logging/transports"
slug: "/pt-br/docs/titan/logging/transports"
title: "Transportes de Log"
description: "Para onde vão os registros de log — stdout assíncrono, streams de destino extras e o coletor assíncrono ITransport."
locale: "pt-br"
canonicalId: "titan/logging/transports"
canonicalSha256: "442f9fed5844dcca"
---

# Transportes de Log {#log-transports}

O logger do Titan é o Pino. Cada linha de log vai para o stdout (de forma assíncrona ou por meio de `multistream` quando há coletores extras). Além disso, você tem **duas** formas de distribuir registros para outros lugares:

- **`destinations`** — streams brutos do Pino. Cada um recebe a linha JSON serializada como um `Buffer`/chunk e é conectado diretamente ao `multistream` do Pino.
- **`transports`** (`ITransport`) — objetos cujo `write(log)` recebe cada **registro totalmente serializado e convertido de volta para objeto**, entregue **fora** do caminho crítico (hot path) do Pino e **isolado** em `try/catch`. O `flush()` é aguardado por `LoggerService.flush()`.

Ambos são funcionais. Esta página aborda o caminho de escrita, depois `destinations`, em seguida `transports` e, por fim, quando usar cada um.

## O caminho real de escrita: streams assíncronos do Pino {#the-real-write-path-async-pino-streams}

Quando o módulo inicia (`LoggerModule.forRoot(...)`), o `LoggerService` constrói o logger Pino raiz em um destes formatos:

- **Sem `destinations`, sem `transports`, saída JSON** — O Pino escreve em um **destino stdout assíncrono** (`pino.destination({ dest: 1, sync: false })`). As chamadas de log não bloqueiam o event loop na syscall `write()`. Esse é o padrão para quase toda aplicação em produção.
- **Saída formatada (pretty), sem coletores extras** — O Pino escreve por meio de um stream `pino-pretty` diretamente para o stdout (veja [Formato de saída](./overview.md)).
- **`destinations` e/ou `transports` configurados** — O Pino escreve por meio de `multistream` sobre o stream stdout **mais** cada stream de `destinations` **mais** (quando algum transporte estiver registrado) um único stream de distribuição (fan-out) que aciona os coletores `ITransport`. Cada stream de `destinations` fornecido pelo usuário é encapsulado em um encaminhador assíncrono para que um consumidor lento ou totalmente síncrono não trave o caminho crítico do Pino nem os streams irmãos.

Fonte: a ramificação de seleção de stream em `LoggerService.initialize` (`packages/titan/src/modules/logger/logger.service.ts`) e o encaminhador `wrapAsyncStream` no mesmo arquivo.

### Distribuindo para streams extras com `destinations` {#fanning-out-to-extra-streams-with-destinations}

`destinations` é a abordagem com streams brutos para enviar as mesmas linhas de log JSON para outro lugar além do stdout — um arquivo, um socket, um segundo coletor. Cada entrada é um `WritableStream` bruto ou `{ stream, level }`, e recebe o JSON formatado pelo Pino como um chunk:

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info' },
  ],
})
```

O stream stdout é sempre incluído como o primeiro stream; suas entradas são adicionadas ao lado dele. Use `pino.destination()` ou `fs.createWriteStream()` para destinos em arquivo. A opção é tipada em `ILoggerModuleOptions.destinations` (`ILoggerModuleOptions.destinations` em `logger.types.ts`).

### Stdout assíncrono e encerramento {#async-stdout-and-shutdown}

Quando o stdout é o destino assíncrono, linhas em buffer podem ser perdidas se o processo for encerrado abruptamente. Para recuperar o que for possível em uma saída limpa, o `LoggerService` instala um hook de flush em todo o processo para `beforeExit`, `SIGTERM` e `SIGINT` que chama `flushSync()` em cada destino assíncrono registrado (`LoggerService.installFlushOnExit`). O `SIGKILL` ainda perde dados não descarregados — não há recuperação em espaço de usuário para isso.

O hook de flush é instalado **uma vez por processo** e rastreia o destino de cada instância do `LoggerService` em um `Set` compartilhado, de modo que inicializações repetidas (testes, hot-reload) não deixem de fazer flush nem façam flush duplicado.

## A interface `ITransport` {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

Apenas `name` e `write` são obrigatórios; `flush` é opcional. Não há método `dispose()`, nem hook `filter`, nem opções `bufferSize`/`flushEveryMs`. (Definição: a interface `ITransport` em `logger.types.ts`.)

### Como `write()` é acionado {#how-write-is-driven}

O `write()` de um transporte registrado **é chamado para cada linha de log**, com estas garantias (`LoggerService.createTransportFanout`):

- **Recebe o registro totalmente serializado, convertido de volta para um objeto.** O stream de distribuição fica no `multistream` do Pino, portanto recebe exatamente o que o Pino emite — JSON, que o serviço processa com `JSON.parse` antes de chamar `write(record)`. (Se, por algum motivo, uma linha não for um JSON válido, a string bruta é passada em seu lugar.)
- **Pós-processador, pós-filtro de nível.** Os registros chegam depois que o [pipeline de processadores](./processors.md) os transformou ou descartou, e apenas para logs que passaram pelo filtro de nível.
- **Fora do caminho crítico.** A entrega é adiada por uma macrotask (`setImmediate`), de modo que um `transport.write` lento ou síncrono nunca pode bloquear o caminho crítico do Pino (o `setImmediate` em `createTransportFanout`).
- **Isolado contra erros.** Cada transporte é executado em seu próprio `try/catch`, e promises rejeitadas são silenciadas — um transporte que lance exceção ou rejeite uma promise nunca pode quebrar o logging nem afetar transportes irmãos (o `try/catch` por transporte em `createTransportFanout`).

```typescript
import type { ITransport } from '@omnitron-dev/titan/module/logger';

class HttpSinkTransport implements ITransport {
  name = 'http-sink';
  private buf: any[] = [];
  constructor(private readonly url: string) {}

  write(record: any) {
    // record is a parsed object: { level, time, msg, ...fields }
    this.buf.push(record);
    if (this.buf.length >= 100) return this.drain();
  }

  async flush() { await this.drain(); }   // awaited by LoggerService.flush()

  private async drain() {
    if (this.buf.length === 0) return;
    const batch = this.buf.splice(0);
    await fetch(this.url, { method: 'POST', body: JSON.stringify(batch) });
  }
}

LoggerModule.forRoot({
  transports: [new HttpSinkTransport('https://logs.example/ingest')],
})
```

### `flush()` {#flush}

`LoggerService.flush()` aguarda `flush()` em todos os transportes registrados que definam esse método (`LoggerService.flush`). Chame-o no encerramento para drenar tudo o que um transporte tiver armazenado em buffer.

### Ressalva: configure os transportes em `forRoot` {#caveat-configure-transports-at-forroot}

O stream de distribuição que aciona os transportes é criado **na inicialização**, e somente quando pelo menos um transporte foi registrado nesse momento — é a ramificação do multistream que o conecta (a ramificação multistream de `LoggerService.initialize`). Consequências:

- **Configure os transportes em `forRoot`** (ou via construtor) para garantir a entrega. A lista ativa `this.transports` é lida a cada escrita, portanto todos os transportes adicionados na inicialização recebem registros.
- **`addTransport()` após a inicialização** é respeitado **somente se o logger tiver sido inicializado com pelo menos um transporte** (é isso que cria o stream de distribuição; a lista ativa que ele lê passará a incluir o novo transporte). Se o logger começou com **zero** transportes, não existe stream de distribuição, então um `addTransport()` posterior coletará o transporte (e seu `flush()` ainda será executado), mas seu `write()` não receberá registros. Na dúvida, registre os transportes antecipadamente.

## Transporte integrado {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

O único transporte de exemplo incluído. Seu construtor recebe um `ILogger` **opcional** (posicional — não há objeto de opções, nem opções `pretty`/`stderr`/`filter`), e `write(log)` encaminha para `logger?.info({ log }, 'Console transport log')`. Sem um logger, ele não faz nada (no-op). (Fonte: `ConsoleTransport` em `logger.module.ts`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

Ele é mais uma implementação de referência do que um coletor para produção — para saída rotineira você não precisa de um transporte (stdout é o padrão, e `destinations` cobre streams brutos extras). **Não existe `FileTransport`** nem rotação integrada: use `destinations` com um stream de escrita rotativo ou (a escolha comum em produção) escreva JSON no stdout e deixe um coletor em nível de sistema operacional lidar com arquivos e rotação.

## `destinations` vs `transports`: qual usar {#destinations-vs-transports-which-to-use}

Ambos distribuem registros; eles diferem no que recebem e em como são executados:

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Recebe | chunk JSON serializado bruto (`Buffer`) | **objeto** de registro analisado |
| Conexão | uma ramificação `multistream` do Pino | um stream de distribuição → `write(record)` |
| Agendamento | `multistream` do Pino (streams do usuário encapsulados de forma assíncrona) | sempre adiado por uma macrotask |
| Tratamento de erros | um `_write` que lança exceção aparece como erro de stream | `try/catch` isolado por transporte |
| Ciclo de vida | `flushSync()` na saída (apenas stdout assíncrono) | `flush()` aguardado por `LoggerService.flush()` |
| Adição dinâmica | n/a (definido em `forRoot`) | `addTransport()` funciona **se e somente se** ≥1 transporte na inicialização |
| Melhor para | coletores de bytes brutos de alto throughput (arquivos, sockets) | coletores estruturados que precisam do objeto analisado + isolamento de erros |

Regra prática: escolha **`destinations`** quando quiser os bytes JSON brutos em um stream (rotação de arquivos, um socket, um coletor de SO); escolha **`transports`** quando quiser o objeto de registro analisado, entrega isolada do caminho crítico e dos coletores irmãos, ou quando precisar de um hook de ciclo de vida `flush()`.

## Antipadrões {#anti-patterns}

- **Adicionar o primeiro transporte após a inicialização.** Com zero transportes em `forRoot`, não existe stream de distribuição, então um `addTransport()` posterior não entregará `write()`. Registre pelo menos um transporte antecipadamente.
- **Trabalho síncrono pesado em `write()`.** A entrega ocorre fora do caminho crítico, mas um transporte bloqueante ainda prende o event loop durante sua macrotask. Agrupe em lotes e envie de forma assíncrona (veja `flush()`).
- **Escritas síncronas em arquivo em um stream de `destinations`.** Elas bloqueiam o event loop. Prefira um stream assíncrono combinado com um coletor de logs em nível de sistema operacional.
- **Escrever registros estruturados como texto.** Um coletor que faz `String(log)` anula o propósito do logging estruturado. Mantenha o JSON / objeto intacto.
- **Contar com um `FileTransport` / rotação integrada.** Não existe nenhum. Use `destinations` com um stream rotativo ou envie pelo stdout.
