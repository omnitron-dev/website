---
sidebar_position: 5
id: "pt-br/omnitron/orchestrator"
slug: "/pt-br/docs/omnitron/orchestrator"
title: "Orquestrador"
description: "O pipeline de inicialização por aplicação — bootstrap, fork, watch e transferência."
locale: "pt-br"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "663ff1f555d764bb"
---

# Orquestrador {#orchestrator}

O orquestrador é o pipeline de inicialização por aplicação do daemon. O
daemon decide **quando** iniciar uma aplicação; o orquestrador cuida do
**como** — localizar o bootstrap, compilar TypeScript se necessário,
resolver dependências, fazer o fork do(s) processo(s) filho(s) correto(s),
conectar a DI, anexar um observador de arquivos em desenvolvimento,
supervisionar falhas e encerrar de forma limpa.

Verificado com base em `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — serviço de nível superior
- `app-handle.ts` — estado do supervisor por aplicação
- `bootstrap-loader.ts` — localiza e carrega bootstrap.{js,ts}
- `bootstrap-process.ts` — ponto de entrada de bootstrap por aplicação (clássico)
- `module-worker-process.ts` — ponto de entrada por processo (modo worker)
- `classic-launcher.ts` — faz o fork do bootstrap em modo clássico
- `ts-compiler.ts` — compilação JIT de TypeScript
- `file-watcher.ts` — hot reload em desenvolvimento
- `dependency-resolver.ts` — ordenação de inicialização por topologia
- `service-router.ts` — roteamento RPC para aplicações
- `process-janitor.ts` — coleta de processos órfãos e zumbis
- `build-service.ts` — bundle de produção / tarball
:::

## Dois modos de inicialização {#two-launch-modes}

O orquestrador oferece suporte a dois formatos distintos de inicialização de aplicação. O
modo é determinado pelo formato de `defineSystem(...)` da aplicação e pelas
exportações de `bootstrap.{js,ts}`.

### Modo clássico {#classic-mode}

Um único processo filho executa o `bootstrap.{js,ts}` da aplicação de ponta a
ponta. O bootstrap é responsável por criar cada
`Application`, cada `@Module` e qualquer gerenciamento interno de
subprocessos.

| Característica                 | Comportamento                                                             |
| ------------------------------ | ------------------------------------------------------------------------- |
| Forks                          | 1 por aplicação                                                           |
| Memória                        | Todos os módulos do Titan em um único processo                            |
| Tempo de inicialização         | Maior — carrega tudo                                                      |
| Caso de uso                    | Aplicações legadas, serviços em estilo monolítico                         |
| Semântica de falha             | Em toda a aplicação; o bootstrap inteiro morre, e o daemon o reinicia     |

### Modo module-worker (padrão para novas aplicações) {#module-worker-mode-default-for-new-apps}

Um processo filho por `IProcessEntry` declarado em
`defineSystem({processes: [...]})`. Cada processo filho importa **apenas**
o arquivo de módulo daquele processo e executa `Application.create(module)`
diretamente.

| Característica                 | Comportamento                                                                          |
| ------------------------------ | -------------------------------------------------------------------------------------- |
| Forks                          | N — um por `IProcessEntry` (× `instances`)                                             |
| Memória                        | Mínima por processo — apenas o que aquele módulo utiliza                               |
| Tempo de inicialização         | Menor por processo; o total pode ser semelhante, porém paralelizável                   |
| Caso de uso                    | Aplicações multiprocesso modernas, pools de workers, requisitos de isolamento          |
| Semântica de falha             | Por processo; o daemon reinicia apenas o processo que falhou                           |

O orquestrador seleciona o modo automaticamente conforme o
bootstrap exporte um resultado de `defineSystem()` com `processes: [...]`
(modo module-worker) ou um módulo clássico de aplicação única (modo clássico).

## Handle da aplicação {#app-handle}

`AppHandle` é o registro de supervisor por aplicação mantido dentro do
orquestrador. Ele armazena:

```typescript
class AppHandle {
  readonly entry:      IEcosystemAppEntry;
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;        // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Timer for classic-mode crash restart backoff (cleared on explicit stop)
  crashRestartTimer:   ReturnType<typeof setTimeout> | null;
  // Restart accounting
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

Há um `AppHandle` por aplicação. O handle sobrevive a reinicializações; a
referência `childProcess` / `supervisor` é substituída a cada
reinício.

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
    Orch->>CL: fork bootstrap-process.js
    CL-->>Child: spawn
    Child->>Child: import(bootstrap)
    Child->>Child: run app
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

O handshake de prontidão é obrigatório — o daemon não considera
uma aplicação como "em execução" até que pelo menos um processo filho reporte estar pronto.

## Carregador de bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Localiza e carrega o módulo de bootstrap da aplicação. Ordem de resolução:

1. Caminho explícito de `IEcosystemAppEntry.bootstrap`.
2. `<cwd>/dist/bootstrap.js` (builds de produção).
3. `<cwd>/src/bootstrap.ts` (modo de desenvolvimento — requer o compilador TS).

Quando o código-fonte é TypeScript, o carregamento passa pelo compilador
TS embutido. Quando já é JS compilado, ele faz o `import`
diretamente.

## Compilador TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

O leitor de declarações compila definições de bootstrap em TypeScript com esbuild para que
o Node puro possa inspecionar a topologia atualizada antes de iniciar os workers. Leituras de declarações,
builds de workers e recompilações observadas compartilham `runtime-package-resolution.ts`:

- Dependências TypeScript do workspace são compiladas com suas importações relativas,
  decorators e propriedades de parâmetros de construtor. Exportações de pacotes exclusivamente ESM funcionam.
- Pacotes compilados de SDK e de registro permanecem externos, preservando suas identidades instaladas
  de módulo e DI. Cada importação mantém a dependência selecionada a partir do seu
  pacote original, incluindo a versão de dependência privada de uma biblioteca.
- Caminhos externos são relativos ao **diretório físico de saída**. Um projeto registrado
  pode ser um symlink de diretório; o Node resolve esse symlink ao importar
  a saída. Usar sua profundidade lexical produziria um caminho de dependência inválido.
  Caminhos ESM também preservam espaços, `#` e `%` por meio de codificação de URL.

Qualifique uma stack de desenvolvimento por meio do seu caminho registrado, incluindo qualquer symlink,
e não apenas pelo checkout físico. Verifique uma inicialização inicial, uma edição em biblioteca compartilhada
que acione uma recompilação observada e uma reinicialização manual limpa após desabilitar
o watch. Isso valida a mesma política de compilação usada pelo proprietário residente.

> Este módulo está `@deprecated` — substituído pelo `BuildService`,
> que pré-empacota todos os pontos de entrada. Ele é mantido como
> fallback do bootstrap-loader e para compatibilidade com o classic-launcher.

| Comportamento                      | Quando                                                                                                                                         |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Compilação nova                    | Inicialização a frio; cache miss (por `mtime` do código-fonte)                                                                                 |
| Saída em cache reutilizada         | O `mtime` do código-fonte não mudou desde a última compilação                                                                                  |
| Erros de compilação                | Lançados — expostos ao chamador                                                                                                                |
| Source maps                        | Não emitidos (`sourcemap: false`)                                                                                                              |
| Localização da saída               | Ao lado do código-fonte como `<name>.omnitron-compiled.mjs` (ignorado pelo git), removido via unlink após a importação no caminho do daemon — sem diretório de cache global |

## Resolvedor de dependências — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Lê o grafo de topologia implícito nas declarações `topology`
(`expose` / `access`) de cada processo. Calcula uma ordem de inicialização de modo
que os **provedores** iniciem antes dos **consumidores**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Um processo que declara `topology: { access: ['SomeService'] }`
aguarda até que o processo que declara `topology: { expose: true }` para
`SomeService` esteja pronto. Ciclos são detectados e reportados como
erros de configuração na inicialização.

## Roteador de serviços — `service-router.ts` {#service-router--service-routerts}

Roteia chamadas RPC entre o orquestrador e processos individuais da
aplicação. Quando chega `exec({name, service, method,
args})` do daemon, o roteador:

1. Busca o `AppHandle` pelo nome da aplicação.
2. Localiza, na aplicação, o processo responsável pelo serviço
   requisitado (por meio do mapa de serviços descobertos).
3. Encaminha a chamada via proxy pelo transporte Netron desse processo.
4. Retorna o resultado.

No modo pool (`instances > 1`), o roteador despacha por meio
de `execute()` do pool do PM, que balanceia a carga entre as instâncias
usando uma política de escolha entre duas opções (power-of-two-choices, P2C).

## Observador de arquivos — `file-watcher.ts` {#file-watcher--file-watcherts}

Em modo de desenvolvimento (ou quando `watch` está habilitado para uma aplicação), o
orquestrador executa um `FileWatcher` por aplicação construído sobre o
`fs.watch({ recursive: true })` nativo do Node (e não chokidar). Ao detectar alteração de arquivo:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heurísticas:

- **Aplicações em modo bootstrap ignoram completamente o `fs.watch`.** Seu grafo
  de importação é observado com precisão pelo `BuildService` (`context.watch` do
  esbuild), que sabe exatamente quais arquivos contribuem para
  o bundle — executar `fs.watch` sobre a mesma árvore além disso
  produzia gatilhos de reinicialização duplicados e defasados (uma das principais causas
  de tempestades de reinicialização em modo de desenvolvimento).
- **Aplicações clássicas / sem bootstrap** recebem o observador `fs.watch`,
  que, ao detectar uma alteração, aplica debounce e chama `restartApp`.
- Um diretório de observação ausente é registrado no nível **error** (caso contrário, o hot reload
  falha silenciosamente), e não warn.

O debounce padrão é de **300 ms**, podendo ser sobrescrito por aplicação pela
configuração `watch`; salvamentos em editores costumam gerar múltiplos eventos, portanto
o observador consolida uma rajada em uma única reinicialização por janela.

## Inicializador clássico — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Faz o fork de `bootstrap-process.js` (um wrapper fino) e aguarda o handshake
de prontidão. Gerencia:

- Encaminhamento de stdio para coleta de logs.
- Repasse de sinais (`SIGTERM` → processo filho).
- Detecção de falhas por meio da observação do código de saída.
- Temporizador de backoff para reinicialização após falha por aplicação.

## Ponto de entrada module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

A classe genérica compatível com `@Process` que o worker-runtime do PM
instancia para cada entrada de topologia baseada em módulo (uma por
`IProcessEntry`). O orquestrador conecta essas instâncias por meio de um
`ProcessSupervisor` do PM em vez de fazer o fork deste arquivo diretamente. Cada
worker:

1. Recebe seu `bootstrapPath` + `processName` via
   `init(bootstrapPath, processName)`.
2. Carrega a definição de bootstrap para encontrar a
   `IProcessEntry` correspondente.
3. Importa o arquivo `module` do processo.
4. Descobre o provedor decorado com `@Service` nos metadados do
   módulo.
5. Cria uma `Application` do Titan com o módulo da entrada.
6. Executa o ciclo de vida (`onInit` → `onStart`).
7. Expõe os métodos do serviço via Netron RPC e reporta estar
   pronto.

Um invariante fundamental: o processo filho importa o **único arquivo de módulo**
declarado em `IProcessEntry.module` — e não o bootstrap inteiro —
de modo que uma aplicação com 10 processos carrega 10 subconjuntos disjuntos de código.

## Identidade do Titan e caminhos de aplicações instaladas {#titan-identity-and-installed-application-paths}

A aplicação e seu adaptador de bootstrap precisam resolver a mesma instalação física do Titan. Duas cópias da mesma versão exportam classes `Container` diferentes. Se a injeção de dependências reportar uma incompatibilidade de identidade, verifique ambos os caminhos no diagnóstico de inicialização e restaure a instalação congelada da aplicação.

Tanto daemons acoplados quanto residentes resolvem o adaptador a partir das dependências atuais da aplicação. Um leitor novo é executado uma vez por geração da aplicação, de modo que processos únicos e workers de pool compartilham o adaptador escolhido. Um adaptador danificado ou uma instalação diferente do Titan impede a inicialização. Quando apenas o Titan está instalado, a aplicação pode usar um adaptador do proprietário que resolva esse mesmo Titan.

O modo acoplado também aceita um bootstrap simples sem nenhum pacote de framework instalado ou declarado. Nesse caso, o daemon fornece seu próprio adaptador.

Esse comportamento é anunciado como a capacidade de proprietário `applicationRuntimeResolution: 1`, reportada em `execution.ownerCapabilities` por `omnitron status --json` e pela API compartilhada de status do daemon. Proprietários mais antigos podem reter resoluções de pacotes Node entre reinicializações da aplicação. Substituir `node_modules` sob o mesmo caminho absoluto de bootstrap pode então iniciar o adaptador anterior contra a nova aplicação. Atualizar apenas o backend não atualiza o resolvedor do proprietário. Restaure o SDK coerente anterior da aplicação ou prepare uma transição qualificada de proprietário com pausa da aplicação e rollback.

Para uma atualização de SDK de desenvolvimento, pause apenas os observadores de código-fonte e as aplicações afetadas, execute a instalação congelada normal de dependências e, em seguida, reinicie essas aplicações pelo Omnitron para reconstruir seus pontos de entrada. Preserve as seleções de observadores de outros projetos. Verifique a prontidão antes de restaurar a seleção original. A qualificação deve exercitar a atualização e o rollback sob um mesmo proprietário residente; uma importação bem-sucedida a partir de um shell limpo não cobre o histórico de resoluções em cache.

Para uma aplicação instalada, mantenha cada revisão de código e suas dependências em um diretório físico distinto. Preserve os caminhos de registro e de estado do projeto. Verifique a nova inicialização por meio do proprietário existente, repita o início comum da aplicação e teste o retorno à instalação anterior. Verifique comandos de jobs separadamente quando um job agendado inicia seu próprio interpretador. Uma stack comum de desenvolvimento local executa sua árvore de trabalho.

## Zelador de processos — `process-janitor.ts` {#process-janitor--process-janitorts}

Varredura em segundo plano que recolhe:

- **Órfãos** — processos filhos cujo `AppHandle` não existe
  mais (por exemplo, o daemon foi encerrado durante a criação).
- **Zumbis** — filhos encerrados cujo status de saída ainda não
  foi coletado.

Executa periodicamente; nunca é agressivo a ponto de encerrar filhos
legítimos. A existência do zelador garante que uma reinicialização do daemon
não deixe um vazamento de PIDs filhos órfãos.

## Serviço de build — `build-service.ts` {#build-service--build-servicets}

Faz o pré-empacotamento de cada ponto de entrada de processo (via esbuild) no
diretório `.omnitron-build/` do app para que o daemon importe um único
`bootstrap.js` compilado em vez de recompilar o código-fonte a cada inicialização.
Esse é o caminho de empacotamento em tempo de execução; ele também aciona o observador
de grafo de importações do esbuild usado para hot reload no modo bootstrap.

> O **tarball** de implantação para `omnitron deploy build <app>` segue
> um caminho separado: ele passa pelo `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), que executa o
> `pnpm build` do app, resolve as dependências do workspace e grava
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. A
> CLI informa o caminho, a versão, o tamanho e o checksum do artefato.

## Semântica de recarregamento {#reload-semantics}

`omnitron reload <app>` aciona uma reinicialização **graciosa**:

- No **modo module-worker**: os workers são reciclados um a um; o tamanho
  do pool é mantido durante todo o processo; não há perda de requisições.
- No **modo clássico**: um novo bootstrap é bifurcado lado a lado; o
  antigo recebe sinal para drenar (`SIGTERM`), e o novo assume
  assim que se reporta pronto.

O recarregamento difere da reinicialização: a reinicialização para tudo primeiro,
gerando uma janela de indisponibilidade; o recarregamento mantém a capacidade online
durante todo o processo.

## Controle de observação (API do operador) {#watch-control-operator-api}

O serviço `OmnitronDaemon` expõe:

| Método                                    | Efeito                                                |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Inicia a observação dos apps listados (todos se omitido) |
| `disableWatch()`                          | Interrompe todos os observadores de arquivos          |
| `getWatchStatus()`                        | `{ enabled, apps: [{name, directory}] }`              |

A CLI expõe esses controles implicitamente por meio da flag `--no-watch`
em `omnitron up` — em tempo de execução, você pode alternar sem reiniciar.

## Observabilidade por app {#per-app-observability}

Cada app iniciado reporta:

- **Logs stdio** → ingeridos pelo serviço coletor de logs do daemon.
- **Métricas de processo** são amostradas pelo daemon. As amostras dos workers chegam ao controlador por meio da outbox de replicação autenticada.
- **Sondas de saúde** → coletadas pelo agendador de saúde do daemon.
- **Prontidão / encerramento** → handshake IPC no canal de fork.

O orquestrador instrumenta cada fork para que esses sinais sejam
automáticos — os apps não precisam conectar nada explicitamente além de
carregar os módulos `titan-health` / `titan-metrics`.

## Recuperação de falhas {#failure-recovery}

| Sintoma                                     | Resposta do orquestrador                                                |
| ------------------------------------------- | ----------------------------------------------------------------------- |
| Filho encerra com código diferente de zero  | Aplica política de reinício; backoff; persiste `restarts++`             |
| Filho excede tempo limite no handshake de prontidão | Trata como erro de inicialização; backoff; tenta novamente até `maxRestarts` |
| Incompatibilidade de identidade do contêiner | Expõe o erro; marca o app como `crashed`; sem nova tentativa automática |
| Erro de compilação TS                       | Expõe o erro; em modo dev, o observador tentará novamente ao salvar     |
| Módulo bootstrap não encontrado             | Marca como `crashed`; expõe o erro do carregador                        |
| Zelador encontra órfão                      | Envia `SIGKILL` ao órfão; registra em log                               |

## Antipadrões {#anti-patterns}

- **Um único bootstrap enorme com muitos `@Module`s no modo clássico.**
  Carrega tudo em um único processo. Prefira o modo module-worker com
  um processo por responsabilidade.
- **Manipular diretamente o banco de dados de estado do daemon para excluir um app travado.**
  Use `omnitron stop project/stack/app` para tratar a aplicação afetada.
- **Observador de arquivos em produção.** Desperdiça CPU e corre o risco
  de acionar hot reload acidentalmente em produção ao enviar uma configuração. Ecossistemas
  de produção devem definir `watch.enabled: false`.
- **Declarações cíclicas de topologia.** O resolvedor de dependências
  detecta ciclos e se recusa a iniciar. Refatore para quebrar o
  ciclo (frequentemente: introduza um módulo de interface compartilhado que ambos os
  lados importam).
- **Misturar o modo clássico e o modo worker em um único app.** Escolha um. O
  orquestrador pode executar ambos os modos lado a lado, mas apenas entre
  apps distintos — dentro de um mesmo app, o modo é global.

## Confirmações de parada {#stop-acknowledgements}

Uma aplicação só é marcada como `stopped` depois que seu supervisor, grupo de processos
clássico e pools de topologia confirmam o encerramento. Pools com erro mantêm seus handles para
recuperação. O inicializador clássico usa o auxiliar de encerramento de processos do Titan; um sinal
enviado ou uma espera expirada não podem ser considerados uma parada bem-sucedida.

A desmontagem da infraestrutura reporta contêineres com erro e retém a propriedade da stack e
as reservas de portas até que a remoção seja concluída com êxito. O adaptador Docker do Xec resolve um nome
para um ID de contêiner imutável e verifica a ausência após a remoção. Um nome substituído,
daemon indisponível ou requisição negada constitui um erro explícito.

O adaptador Docker do Xec preserva o período de carência de parada solicitado e concede
tempo para a confirmação de transporte. Se o prazo expirar, o resultado
é desconhecido. Inspecione o contêiner pelo seu ID original antes de tentar novamente ou
escalar.

A retirada do serviço RPC faz parte da confirmação. Uma retirada malsucedida retém
seu roteador para nova tentativa enquanto o encerramento do processo continua em execução. Pools destruídos rejeitam
criações tardias em segundo plano; a destruição é terminal.

O proprietário armazena uma barreira SQLite com durabilidade FULL por projeto/stack. Ela vincula a parada
a gerações exatas de handles e a uma identidade de operação. A retomada automática não pode
limpar uma parada deliberada. Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops)
para recibos de controlador/nó, pré-requisitos de rollout e limites de alocação restantes.

## Veja também {#see-also}

- [Daemon](./daemon.md) — o que invoca o orquestrador
- [Arquitetura](./architecture.md) — onde o orquestrador se encaixa
- [titan-pm](../titan/modules/pm.mdx) — o gerenciador de processos sobre o qual o
  orquestrador é construído
- [Referência de serviços](./services-reference.md) — `OmnitronDaemon.exec`
  roteia pelo roteador de serviços
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
