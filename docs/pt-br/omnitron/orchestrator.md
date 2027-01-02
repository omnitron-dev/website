---
sidebar_position: 5
id: "pt-br/omnitron/orchestrator"
slug: "/pt-br/docs/omnitron/orchestrator"
title: "Orquestrador"
description: "O pipeline de inicialização por app — bootstrap, fork, observação e entrega."
locale: "pt-br"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "9d558d7902eb47d5"
---

# Orquestrador {#orchestrator}

O orquestrador é o pipeline de inicialização por app do daemon. O
daemon decide **quando** iniciar um app; o orquestrador cuida de
**como** — localizar o bootstrap, compilar TypeScript se necessário,
resolver dependências, fazer fork do(s) processo(s) filho(s) certo(s), conectar a DI,
anexar um observador de arquivos em dev, supervisionar falhas e encerrar
de forma limpa.

Verificado em `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — serviço de nível superior
- `app-handle.ts` — estado do supervisor por app
- `bootstrap-loader.ts` — localiza e carrega bootstrap.{js,ts}
- `bootstrap-process.ts` — ponto de entrada de bootstrap por app (clássico)
- `module-worker-process.ts` — ponto de entrada por processo (modo worker)
- `classic-launcher.ts` — faz fork do bootstrap em modo clássico
- `ts-compiler.ts` — compilação JIT de TypeScript
- `file-watcher.ts` — hot reload em dev
- `dependency-resolver.ts` — ordenação de inicialização por topologia
- `service-router.ts` — roteamento RPC para apps
- `process-janitor.ts` — coleta de órfãos e zumbis
- `build-service.ts` — bundle / tarball de produção
:::

## Dois modos de inicialização {#two-launch-modes}

O orquestrador oferece suporte a dois formatos distintos de inicialização de apps. O modo é selecionado
estritamente a partir da declaração `IEcosystemAppEntry`: entradas que definem `bootstrap`
executam no **modo bootstrap (module-worker)**, enquanto entradas que definem `script` executam no
**modo clássico**.

### Modo clássico {#classic-mode}

Um único processo filho executa o arquivo `script` da entrada diretamente em um grupo de
processos desanexado. Esse ponto de entrada é responsável por criar cada
`Application`, cada `@Module` e qualquer gerenciamento interno de
subprocessos.

| Característica                 | Comportamento                                           |
| ------------------------------ | ------------------------------------------------------- |
| Forks                          | 1 por app                                               |
| Memória                        | Todos os módulos Titan em um único processo             |
| Tempo de boot                  | Maior — carrega tudo                                    |
| Caso de uso                    | Apps legados, serviços em estilo monolítico             |
| Semântica de falha             | Em todo o app; o processo inteiro morre e o daemon o reinicia |

### Modo module-worker (padrão para novos apps) {#module-worker-mode-default-for-new-apps}

Um processo filho por `IProcessEntry` declarado em
`defineSystem({processes: [...]})`. Cada filho importa **apenas**
o arquivo de módulo daquele processo e executa `Application.create(module)`
diretamente.

| Característica                 | Comportamento                                                         |
| ------------------------------ | --------------------------------------------------------------------- |
| Forks                          | N — um por `IProcessEntry` (× `instances`)                            |
| Memória                        | Mínimo por processo — apenas o que aquele módulo usa                  |
| Tempo de boot                  | Menor por processo; o total pode ser semelhante, mas paralelizável    |
| Caso de uso                    | Apps modernos multiprocesso, pools de workers, requisitos de isolamento |
| Semântica de falha             | Por processo; o daemon reinicia apenas o processo que falhou          |

Defina `bootstrap` em `IEcosystemAppEntry` para o modo module-worker (`defineSystem`
com `processes: [...]`), ou `script` para o modo clássico de processo único.

## Handle do app {#app-handle}

`AppHandle` é o registro de supervisor por app mantido dentro do
orquestrador. Ele contém:

```typescript
class AppHandle {
  get entry():         IEcosystemAppEntry; // updated via redefine()
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;             // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Restart accounting (classic crash-restart cooldown timers live on OrchestratorService.coolDownTimers)
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

Há um `AppHandle` por app. O handle sobrevive a reinicializações; a
referência de `childProcess` / `supervisor` é substituída a cada
relançamento.

## Pipeline de inicialização {#launch-pipeline}

```mermaid
sequenceDiagram
  participant D as Daemon
  participant Orch as Orchestrator
  participant BL as BootstrapLoader
  participant TSC as TS compiler
  participant DR as DepResolver
  participant CL as Launcher
  participant Child as Child process

  D->>Orch: launch(name)
  Orch->>BL: locate bootstrap path
  alt bootstrap is TypeScript (dev)
    BL->>TSC: compile to ESM
    TSC-->>BL: compiled artefact path
  end
  BL->>BL: import(bootstrap)
  BL-->>Orch: { mode, definition }
  alt mode = bootstrap (module-worker)
    Orch->>DR: resolve startup order
    DR-->>Orch: ordered processes
    loop per process
      Orch->>CL: fork module-worker-process.js
      CL-->>Child: spawn
      Child->>Child: init({bootstrapPath, processName})
      Child->>Child: Application.create(module)
      Child->>Child: onInit → onStart
      Child-->>Orch: ready handshake
    end
  else mode = classic
    Orch->>CL: fork entry.script (detached group)
    CL-->>Child: spawn
    Child->>Child: run script
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

O handshake de prontidão é obrigatório — o daemon não considera
um app como "em execução" até que pelo menos um filho reporte estar pronto.

## Carregador de bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Carrega o `bootstrapPath` explícito declarado em `IEcosystemAppEntry.bootstrap`.
Em produção, quando `bootstrapPath` aponta para `/src/<rel>.ts` e o artefato de build
correspondente `/dist/<rel>.js` existe, `bootstrap-loader.ts` mapeia para esse
arquivo compilado automaticamente (`toCompiledPath()`); ele não descobre automaticamente
arquivos `<cwd>/dist/bootstrap.js` ou `<cwd>/src/bootstrap.ts` não declarados.

Quando o arquivo resolvido é TypeScript, ele passa pelo compilador
TS embutido. Quando já é JS compilado, ele faz o `import` diretamente.

## Compilador TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

O leitor de declarações compila definições de bootstrap em TypeScript com esbuild para que
o Node puro possa inspecionar a topologia atualizada antes de iniciar os workers. Leituras de declaração,
builds de workers e rebuilds observados compartilham `runtime-package-resolution.ts`:

- Dependências de workspace em TypeScript são compiladas com seus imports relativos,
  decorators e propriedades de parâmetro de construtor. Exports de pacotes somente ESM funcionam.
- Pacotes compilados de SDK e registro permanecem externos, preservando suas identidades
  de módulo e DI instaladas. Cada import mantém a dependência selecionada a partir do seu
  pacote original, incluindo a versão de dependência privada de uma biblioteca.
- Caminhos externos são relativos ao **diretório de saída físico**. Um projeto
  registrado pode ser um symlink de diretório; o Node resolve esse symlink ao importar
  a saída. Usar sua profundidade léxica produziria um caminho de dependência inválido.
  Caminhos ESM também preservam espaços, `#` e `%` por meio de codificação de URL.

Qualifique uma stack de desenvolvimento pelo seu caminho registrado, incluindo qualquer symlink,
não apenas pelo checkout físico. Verifique uma inicialização inicial, uma edição em biblioteca
compartilhada que dispara um rebuild observado e uma reinicialização manual limpa após desativar
a observação. Isso verifica a mesma política de compilação usada pelo proprietário residente.

| Comportamento                      | Quando                                          |
| ---------------------------------- | ----------------------------------------------- |
| Compilação limpa                   | A cada chamada de `compileBootstrap` (sem cache de mtime ou reutilização entre inicializações) |
| Erros de compilação                | Lançados como exceção — expostos ao chamador    |
| Source maps                        | Externos (`sourcemap: 'external'`) quando `onInputs` é fornecido; caso contrário, `false` |
| Local de saída                     | Ao lado do código-fonte como um dotfile exclusivo `0o600` `.${name}.<uuid>.omnitron-compiled.mjs` (ignorado pelo git), removido na liberação / encerramento do processo — sem diretório de cache global |

## Resolvedor de dependências — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Lê o grafo de topologia implícito nas declarações `topology` de cada processo
(`expose` / `access`). Calcula uma ordem de inicialização de modo
que os **provedores** iniciem antes dos **consumidores**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Um processo que declara `topology: { access: ['SomeService'] }`
aguarda o processo que declara `topology: { expose: true }` em
`SomeService` ficar pronto. Ciclos são detectados e reportados como
erros de configuração no boot.

## Roteador de serviços — `service-router.ts` {#service-router--service-routerts}

Roteia chamadas RPC entre o orquestrador e os processos individuais dos
apps. Quando a chamada `exec({name, service, method, args})` do daemon
chega, o roteador:

1. Busca o `AppHandle` pelo nome do app.
2. Localiza o processo dentro do app que executa o serviço
   solicitado (por meio do mapa de serviços descoberto).
3. Encaminha a chamada via proxy pelo transporte Netron desse processo.
4. Retorna o resultado.

No modo pool (`instances > 1`), o roteador despacha por meio do
`execute()` do pool do PM, que faz balanceamento de carga entre as instâncias
usando uma política power-of-two-choices (P2C).

## Observador de arquivos — `file-watcher.ts` {#file-watcher--file-watcherts}

Em modo dev (ou quando `watch` está habilitado em um app), o
orquestrador executa um `FileWatcher` por app baseado no `fs.watch({ recursive: true })`
nativo do Node (não usa chokidar). Ao alterar um arquivo:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heurísticas:

- **Apps em modo bootstrap ignoram o `fs.watch` por completo.** Seu grafo
  de imports é observado com precisão pelo `BuildService` (`context.watch` do
  esbuild), que sabe exatamente quais arquivos contribuem para
  o bundle — executar `fs.watch` na mesma árvore por cima disso
  produzia gatilhos de reinicialização duplicados e escalonados (uma causa primária
  de tempestades de reinicialização em modo dev).
- **Apps clássicos / não-bootstrap** recebem o observador `fs.watch`,
  que, ao detectar uma alteração, aplica debounce e chama `restartApp`.
- Um diretório de observação ausente é registrado em nível **error** (caso contrário,
  o hot reload falha silenciosamente), não em warn.
- **Compilar antes de parar e incidentes de observação:** antes de parar a geração em execução,
  o proprietário de execução prepara todos os bundles dos processos (ou compila TypeScript clássico /
  executa uma verificação de sintaxe do Node em JavaScript clássico). Uma falha de build mantém o PID
  em execução e o registro de observação intactos, registra uma leitura estruturada `SourceWatchReading`
  (`build.state`, `attempt`, `accepted` e `issue` sanitizado exposto por
  `omnitron watch status` e pelo Console) e remove pontos de entrada compilados temporários próprios
  na saída do processo filho.

O debounce padrão é de **300 ms**, substituível por app por meio da
configuração `watch`; salvamentos de editor frequentemente geram múltiplos eventos, portanto
o observador colapsa uma rajada em uma única reinicialização por janela.

## Inicializador clássico — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Faz fork de `entry.script` diretamente em um grupo de processos desanexado (compilando `.ts` via
esbuild com fallback para `tsx`) e aguarda prontidão. Gerencia:

- redirecionamento de stdio para coleta de logs.
- encaminhamento de sinais (`SIGTERM` → processo filho).
- detecção de falhas pela observação do código de saída e limpeza de pontos de entrada compilados temporários próprios na saída do processo filho (ignorados pelo observador de arquivos; os timers de backoff de cooldown de reinicialização após falha no modo clássico são gerenciados por `OrchestratorService.coolDownTimers`).

## Ponto de entrada do module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

A classe genérica compatível com `@Process` que o runtime de workers do PM
instancia para cada entrada de topologia baseada em módulo (uma por
`IProcessEntry`). O orquestrador conecta essas instâncias por meio de um
`ProcessSupervisor` do PM, em vez de fazer fork deste arquivo diretamente. Cada
worker:

1. Recebe seu `bootstrapPath` + `processName` via
   `init(bootstrapPath, processName)`.
2. Carrega a definição de bootstrap para encontrar o
   `IProcessEntry` correspondente.
3. Importa o arquivo `module` do processo.
4. Descobre o provider decorado com `@Service` nos metadados do
   módulo.
5. Cria uma `Application` do Titan com o módulo da entrada.
6. Executa o ciclo de vida (`onInit` → `onStart`; quando `activation: 'after-ready'` é declarado,
   `hooks.prepare(app, signal)` retorna uma `PreparedOperation`, e o proprietário verifica
   todos os workers e probes antes de chamar `claim` e novamente antes de `activate`, drenando
   o trabalho preparado antes do descarte do provider).
7. Expõe os métodos do serviço via RPC do Netron e reporta
   prontidão.

Uma invariante fundamental: o processo filho importa o **único arquivo de módulo**
declarado em `IProcessEntry.module` — não o bootstrap inteiro —
de modo que um app com 10 processos carrega 10 subconjuntos disjuntos de código.

## Identidade do Titan e caminhos de aplicações instaladas {#titan-identity-and-installed-application-paths}

A aplicação e seu adaptador de bootstrap devem resolver a mesma instalação física do Titan. Duas cópias da mesma versão exportam classes `Container` diferentes. Se a injeção de dependências relatar uma incompatibilidade de identidade, verifique ambos os caminhos no diagnóstico de inicialização e restaure a instalação congelada da aplicação.

Tanto daemons acoplados quanto residentes resolvem o adaptador a partir das dependências atuais da aplicação. Um leitor novo é executado uma vez por geração da aplicação, portanto processos únicos e workers de pool compartilham o adaptador escolhido. Um adaptador danificado ou uma instalação diferente do Titan impede a inicialização. Quando apenas o Titan está instalado, a aplicação pode usar um adaptador do owner que resolva esse mesmo Titan.

O modo acoplado também aceita um bootstrap simples sem nenhum pacote de framework instalado ou declarado. Nesse caso, o daemon fornece seu próprio adaptador.

Esse comportamento é anunciado como a capacidade do owner `applicationRuntimeResolution: 1`, relatada em `execution.ownerCapabilities` por `omnitron status --json` e pela API compartilhada de status do daemon. Owners mais antigos podem reter resoluções de pacotes do Node entre reinicializações da aplicação. Substituir `node_modules` sob o mesmo caminho absoluto de bootstrap pode então iniciar o adaptador anterior com a nova aplicação. Atualizar apenas o backend não atualiza o resolvedor do owner. Restaure o SDK anterior coerente da aplicação ou prepare uma transição qualificada do owner com pausa da aplicação e rollback.

Para uma atualização do SDK de desenvolvimento, pause apenas os observadores de código-fonte e as aplicações afetadas, execute a instalação normal de dependências congeladas e, em seguida, reinicie essas aplicações pelo Omnitron para reconstruir seus pontos de entrada. Preserve as seleções de observadores de outros projetos. Verifique a prontidão antes de restaurar a seleção original. A qualificação deve exercitar a atualização e o rollback sob um único owner residente; uma importação bem-sucedida a partir de um shell novo não cobre seu histórico de resolução em cache.

Para uma aplicação instalada, mantenha cada revisão de código e suas dependências em um diretório físico distinto. Preserve os caminhos de registro e estado do projeto. Verifique a nova inicialização por meio do owner existente, repita a inicialização comum da aplicação e teste o retorno à instalação anterior. Verifique os comandos de jobs separadamente quando um job agendado iniciar seu próprio interpretador. Uma stack de desenvolvimento local comum executa sua árvore de trabalho.

## Zelador de processos — `process-janitor.ts` {#process-janitor--process-janitorts}

Varredura em segundo plano que coleta:

- **Órfãos** — processos filhos cujo `AppHandle` não existe mais (por exemplo, o daemon foi encerrado no meio do spawn).
- **Zumbis** — filhos encerrados cujo status de saída ainda não foi coletado.

É executado periodicamente; nunca é agressivo a ponto de encerrar filhos legítimos. A existência do zelador garante que uma reinicialização do daemon não deixe um vazamento de PIDs filhos órfãos.

## Serviço de build — `build-service.ts` {#build-service--build-servicets}

Pré-empacota cada ponto de entrada de processo (via esbuild) no diretório `.omnitron-build/` da aplicação para que o daemon importe um único `bootstrap.js` compilado em vez de recompilar o código-fonte a cada inicialização. Esse é o caminho de empacotamento em tempo de execução; ele também aciona o observador do grafo de importações do esbuild usado para hot reload no modo bootstrap.

> O **tarball** de implantação para `omnitron deploy build <app>` segue um caminho separado: ele passa pelo `ArtifactBuilder` (`src/project/artifact-builder.ts`), que executa o `pnpm build` da aplicação, resolve as dependências do workspace e grava `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. A CLI informa o caminho, a versão, o tamanho e o checksum do artefato.

## Semântica de recarregamento {#reload-semantics}

`omnitron reload <app>` aciona um recarregamento contínuo (rolling reload) quando suportado:

- No **modo module-worker**: `ProcessSupervisor.restartChild()` reinicia cada processo filho declarado sequencialmente, **interrompendo na primeira falha de filho, alteração de identidade ou timeout de saúde de 30 segundos**, em vez de continuar para os filhos seguintes. Pools com múltiplas instâncias (`instances > 1`) drenam os workers enquanto preparam substitutos prontos; filhos de instância única param e reiniciam com um breve intervalo.
- No **modo clássico** (ou em qualquer app sem supervisor): recorre diretamente a `restartApp(name)` (para e depois inicia — sem fork lado a lado).

(Omitir `<app>` em `omnitron reload` chama `restartAll()`.)

## Controle de observação (API do operador) {#watch-control-operator-api}

O serviço `OmnitronDaemon` expõe:

| Método                                                            | Efeito                                                                                                                                    |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `enableWatch({apps?})`                                            | Inicia a observação das aplicações listadas (todas, se omitido) → `{ watching: WatchedApplication[] }`                                    |
| `disableWatch()`                                                  | Para todos os observadores de arquivos                                                                                                    |
| `getWatchStatus()`                                                | `{ enabled, watching, reason?, apps: WatchedApplication[] }` em que cada entrada contém `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Inspeciona, pausa ou retoma a observação de código-fonte por aplicação com recibos                                                        |

A CLI expõe esses controles implicitamente por meio da flag `--no-watch` em `omnitron up` — em tempo de execução, você pode alternar sem reiniciar.

## Observabilidade por aplicação {#per-app-observability}

Cada aplicação iniciada relata:

- **logs de stdio** → ingeridos pelo serviço coletor de logs do daemon.
- **Métricas de processo** são amostradas pelo daemon. As amostras dos workers chegam ao controlador por meio do outbox de replicação autenticado.
- **Sondas de saúde** → coletadas pelo agendador de saúde do daemon.
- **Prontidão / encerramento** → handshake IPC no canal do fork.

O orquestrador instrumenta cada fork para que esses sinais sejam automáticos — as aplicações não precisam conectar nada explicitamente além de carregar os módulos `titan-health` / `titan-metrics`.

## Recuperação de falhas {#failure-recovery}

| Sintoma                                                | Resposta do orquestrador                                                        |
| ------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Filho encerra com código diferente de zero             | Aplica a política de reinicialização; backoff; persiste `restarts++`            |
| Filho excede o tempo limite no handshake de prontidão  | Trata como falha de inicialização; backoff; tenta novamente até `maxRestarts`   |
| Incompatibilidade de identidade do container           | Expõe o erro; marca o app como `crashed`; sem nova tentativa automática         |
| Erro de compilação TS                                  | Expõe o erro; em modo dev, o observador tentará novamente ao salvar             |
| Módulo de bootstrap não encontrado                     | Marca como `crashed`; expõe o erro do carregador                                |
| Zelador encontra órfão                                 | Envia `SIGKILL` ao órfão; registra em log                                       |

## Antipadrões {#anti-patterns}

- **Único bootstrap gigante com muitos `@Module`s no modo clássico.** Carrega tudo em um único processo. Prefira o modo module-worker com um processo por responsabilidade.
- **Alterar diretamente o banco de estado do daemon para excluir um app travado.** Use `omnitron stop project/stack/app` para lidar com a aplicação afetada.
- **Observador de arquivos em produção.** Desperdiça CPU e gera o risco de executar hot reload acidentalmente em produção ao enviar uma configuração. Ecossistemas de produção devem definir `watch: false` na entrada da stack ou da aplicação (ou iniciar o daemon com `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Declarações de topologia cíclicas.** O resolvedor de dependências detecta ciclos e recusa a inicialização. Refatore para quebrar o ciclo (muitas vezes: introduza um módulo de interface compartilhado que ambos os lados importem).
- **Misturar modo clássico e modo worker em uma mesma aplicação.** Escolha um. O orquestrador pode executar ambos os modos lado a lado, mas apenas entre aplicações diferentes — dentro de uma aplicação, o modo é global.

## Confirmações de parada {#stop-acknowledgements}

Uma aplicação é marcada como `stopped` somente depois que seu supervisor, grupo de processos clássico e pools de topologia confirmam o encerramento. Pools que falharam mantêm seus handles para recuperação. O inicializador clássico usa o auxiliar de encerramento de processos do Titan; um sinal enviado ou uma espera expirada não pode se tornar uma parada bem-sucedida.

A desmontagem da infraestrutura relata containers que falharam e retém a propriedade da stack e as reservas de portas até que a remoção seja bem-sucedida. O adaptador Docker do Xec resolve um nome para um ID de container imutável e verifica a ausência após a remoção. Um nome substituído, daemon indisponível ou solicitação negada constitui uma falha explícita.

O adaptador Docker do Xec preserva o período de carência de parada solicitado e concede tempo para a confirmação do transporte. Se o prazo expirar, o resultado é desconhecido. Inspecione o container pelo seu ID original antes de tentar novamente ou escalar.

A retirada do serviço RPC faz parte da confirmação. Uma retirada malsucedida retém seu roteador para nova tentativa enquanto o encerramento do processo continua em execução. Pools destruídos rejeitam spawns tardios em segundo plano; a destruição é terminal.

O owner armazena uma cerca (fence) SQLite de durabilidade FULL por projeto/stack. Ela vincula a parada a gerações exatas de handles e a uma identidade de operação. A retomada automática não pode limpar uma parada deliberada. Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops) para recibos de controlador/nó, pré-requisitos de implantação e limites restantes de alocação.

## Veja também {#see-also}

- [Daemon](./daemon.md) — o que invoca o orquestrador
- [Arquitetura](./architecture.md) — onde o orquestrador se encaixa
- [titan-pm](../titan/modules/pm.mdx) — o gerenciador de processos sobre o qual o orquestrador é construído
- [Referência de serviços](./services-reference.md) — `OmnitronDaemon.exec` roteia através do roteador de serviços
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
