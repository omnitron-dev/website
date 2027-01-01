---
sidebar_position: 2
id: "pt-br/titan/logging/transports"
slug: "/pt-br/docs/titan/logging/transports"
title: "Transportes de Log"
description: "Para onde os registros de log vão — stdout assíncrono, streams de destino extras e o sink assíncrono ITransport."
locale: "pt-br"
canonicalId: "titan/logging/transports"
canonicalSha256: "15646c48b678a3eb"
---

# Transportes de Log {#log-transports}

O logger do Titan é o Pino. Cada linha de log vai para stdout (de forma assíncrona ou por meio de `multistream` quando há sinks extras). Além disso, você tem **duas** formas de distribuir registros para outros lugares:

- **`destinations`** — streams brutos do Pino. Cada um recebe a linha JSON serializada como um `Buffer`/chunk e é conectado diretamente ao `multistream` do Pino.
- **`transports`** (`ITransport`) — objetos cujo `write(log)` recebe cada **registro totalmente serializado e convertido de volta para um objeto**, entregue **fora** do hot path do Pino e **isolado** em try/catch. `flush()` é aguardado por `LoggerService.flush()`.

Ambos são funcionais. Esta página aborda o caminho de escrita, depois `destinations`, depois `transports` e, por fim, quando usar cada um.

## O caminho real de escrita: streams assíncronos do Pino {#the-real-write-path-async-pino-streams}

Quando o módulo inicia (`LoggerModule.forRoot(...)`), `LoggerService` constrói o logger Pino raiz em uma destas configurações:

- **Sem `destinations`, sem `transports`, saída JSON** — O Pino escreve em um **destino stdout assíncrono** (`pino.destination({ dest: 1, sync: false })`). Chamadas de log não bloqueiam o event loop na syscall `write()`. Esse é o padrão para quase toda aplicação em produção.
- **Saída formatada (pretty), sem sinks extras** — O Pino escreve através de um stream `pino-pretty` diretamente para stdout (consulte [Formato de saída](./overview.md)).
- **`destinations` e/ou `transports` configurados** — O Pino escreve através de `multistream` sobre o stream stdout **mais** cada stream de `destinations` **mais** (quando algum transporte estiver registrado) um único stream de fan-out que aciona os sinks `ITransport`. Cada stream de `destinations` fornecido pelo usuário é envolvido em **`LogSinkGuard`** (`packages/titan/src/modules/logger/sink-guard.ts`), que oferece suporte a `delivery?: 'sync' | 'async'`, limita os dados pendentes em buffer a **1 MiB** (`MAX_PENDING_BYTES`), aplica um timeout de confirmação de escrita de **30 s** e isola erros de stream para que um sink lento ou com falha nunca coloque o wrapper no estado de erro de `Writable` nem trave streams irmãos.

Fonte: a ramificação de seleção de stream em `LoggerService.initialize` (`packages/titan/src/modules/logger/logger.service.ts`) e `LogSinkGuard` (`packages/titan/src/modules/logger/sink-guard.ts`).

### Distribuindo para streams extras com `destinations` {#fanning-out-to-extra-streams-with-destinations}

`destinations` é a forma com streams brutos de enviar as mesmas linhas de log JSON para outro lugar além do stdout — um arquivo, um socket, um segundo sink. Cada entrada é um `WritableStream` bruto ou `{ stream, level?, delivery?: 'sync' | 'async' }`, e recebe JSON formatado pelo Pino como um chunk:

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info', delivery: 'async' },
  ],
})
```

Inspecione o buffer, os descartes e os erros por sink em tempo de execução via `loggerService.getSinkHealth(): LogSinkHealth[]`.

O stream stdout é sempre incluído como o primeiro stream; suas entradas são adicionadas ao lado dele. Use `pino.destination()` ou `fs.createWriteStream()` para alvos de arquivo. A opção é tipada em `ILoggerModuleOptions.destinations` (`ILoggerModuleOptions.destinations` em `logger.types.ts`).

### Stdout assíncrono e encerramento {#async-stdout-and-shutdown}

Quando stdout é o destino assíncrono, linhas em buffer podem ser perdidas se o processo for encerrado abruptamente. Para recuperar o que for possível em uma saída limpa, `LoggerService` instala um hook de flush em nível de processo em `beforeExit`, `SIGTERM` e `SIGINT` que chama `flushSync()` em cada destino assíncrono registrado (`LoggerService.installFlushOnExit`). `SIGKILL` ainda perde dados não descarregados — não há recuperação em espaço de usuário para isso.

O hook de flush é instalado **uma vez por processo** e rastreia o destino de cada instância de `LoggerService` em um `Set` compartilhado, de modo que inicializações repetidas (testes, hot-reload) não pulam o flush nem fazem flush duplo.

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

- **Ele recebe o registro totalmente serializado, convertido de volta para um objeto.** O stream de fan-out fica no `multistream` do Pino, então recebe exatamente o que o Pino emite — JSON, ao qual o serviço aplica `JSON.parse` antes de chamar `write(record)`. (Se, por algum motivo, uma linha não for um JSON válido, a string bruta é passada em seu lugar.)
- **Pós-processador, pós-filtro de nível.** Os registros chegam depois que o [pipeline de processadores](./processors.md) os transformou/descartou, e apenas para logs que passaram pelo filtro de nível.
- **Fora do hot path.** A entrega é adiada por uma macrotask (`setImmediate`), portanto um `transport.write` lento ou síncrono nunca pode bloquear o hot path do Pino (o `setImmediate` em `createTransportFanout`).
- **Limitado e isolado contra erros.** Cada transporte executa por meio de `deliverTransport()` em seu próprio try/catch com um timeout de confirmação de **5 s** (descartando escritas durante janelas em voo/backoff em vez de acumular filas ilimitadas); promises rejeitadas são registradas na saúde do sink sem derrubar o logging nem afetar transportes irmãos.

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

`LoggerService.flush()` confirma todos os `destinations` protegidos e aguarda `flush()` em cada transporte registrado que define um (`LoggerService.flush`). Se qualquer destino ou transporte tiver bytes não confirmados, bytes descartados ou erros de entrega registrados, **`flush()` lança um `AggregateError`** em vez de ter sucesso silenciosamente. Inspecione os contadores de sink a qualquer momento via `loggerService.getSinkHealth(): LogSinkHealth[]`.

### Ressalva: configure transportes no `forRoot` {#caveat-configure-transports-at-forroot}

O stream de fan-out que aciona os transportes é criado **na inicialização**, e somente quando pelo menos um transporte foi registrado nesse momento — é a ramificação de multistream que o conecta (a ramificação de multistream de `LoggerService.initialize`). Consequências:

- **Configure transportes no `forRoot`** (ou via construtor) para entrega garantida. A lista ativa `this.transports` é lida a cada escrita, portanto todos os transportes adicionados na inicialização recebem registros.
- **`addTransport()` após a inicialização** é respeitado **somente se o logger foi inicializado com pelo menos um transporte** (é isso que cria o stream de fan-out; a lista ativa que ele lê passa então a incluir o novo). Se o logger iniciou com **zero** transportes, não há stream de fan-out, portanto um `addTransport()` posterior irá coletar o transporte (e seu `flush()` ainda executa), mas seu `write()` não receberá registros. Na dúvida, registre os transportes antecipadamente.

## Transporte integrado {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

O único transporte de exemplo incluído. Seu construtor recebe um `ILogger` **opcional** (posicional — não há objeto de opções e não há opção `pretty`/`stderr`/`filter`), e `write(log)` encaminha para `logger?.info({ log }, 'Console transport log')`. Sem um logger, ele é um no-op. (Fonte: `ConsoleTransport` em `logger.module.ts`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

Ele é mais uma implementação de referência do que um sink de produção — para saída rotineira você não precisa de transporte algum (stdout é o padrão, e `destinations` cobre streams brutos extras). **Não há `FileTransport`** nem rotação integrada: use `destinations` com um stream de escrita com rotação ou (a escolha comum em produção) escreva JSON para stdout e deixe um coletor em nível de sistema operacional lidar com arquivos e rotação.

## `destinations` vs `transports`: qual usar {#destinations-vs-transports-which-to-use}

Ambos distribuem registros; eles diferem no que recebem e em como executam:

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Recebe | chunk JSON serializado bruto (`Buffer`) | **objeto** do registro convertido |
| Conexão | uma ramificação `multistream` do Pino | um stream de fan-out → `write(record)` |
| Agendamento | multistream do Pino envolvido em `LogSinkGuard` (`delivery?: 'sync' \| 'async'`, limite de 1 MiB, timeout de confirmação de 30 s) | Macrotask adiada com timeout de confirmação de 5 s e descarte em voo/backoff |
| Tratamento de erros | Isolado pelo `LogSinkGuard` (nunca entra no estado de erro de `Writable`; rastreado em `getSinkHealth()`) | try/catch isolado por transporte (rastreado em `getSinkHealth()`) |
| Ciclo de vida | `flushSync()` na saída (stdout assíncrono) + confirmado por `LoggerService.flush()` (lança `AggregateError` em descartes/erros) | `flush()` aguardado por `LoggerService.flush()` (lança `AggregateError` em descartes/erros) |
| Adição dinâmica | n/a (definido no `forRoot`) | `addTransport()` funciona **se e somente se** ≥1 transporte na inicialização |
| Melhor para | sinks de bytes brutos de alta vazão (arquivos, sockets) | sinks estruturados que precisam do objeto convertido + isolamento de erros |

Regra geral: escolha **`destinations`** quando você quiser os bytes JSON brutos em um stream (rotação de arquivos, um socket, um coletor do SO); escolha **`transports`** quando você quiser o objeto de registro convertido, quiser a entrega isolada do hot path e de sinks irmãos ou precisar de um hook de ciclo de vida `flush()`.

## Antipadrões {#anti-patterns}

- **Adicionar o primeiro transporte após a inicialização.** Com zero transportes no `forRoot`, nenhum stream de fan-out existe, então um `addTransport()` posterior não entregará `write()`. Registre pelo menos um transporte antecipadamente.
- **Trabalho síncrono pesado em `write()`.** A entrega ocorre fora do hot path, mas um transporte que bloqueia ainda prende o event loop em sua macrotask. Agrupe em lotes e envie de forma assíncrona (consulte `flush()`).
- **Escritas síncronas em arquivo em um stream de `destinations`.** Elas bloqueiam o event loop. Prefira um stream assíncrono mais um coletor de logs em nível de sistema operacional.
- **Escrever registros estruturados como texto.** Um sink que faz `String(log)` anula o propósito do logging estruturado. Mantenha o JSON / objeto intacto.
- **Contar com um `FileTransport` / rotação integrado.** Não existe nenhum. Use `destinations` com um stream com rotação ou colete o stdout.
