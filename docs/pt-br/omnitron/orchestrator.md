---
sidebar_position: 5
id: "pt-br/omnitron/orchestrator"
slug: "/pt-br/docs/omnitron/orchestrator"
title: "Orquestrador"
description: "O pipeline de inicialização por app — bootstrap, fork, observação e transferência."
locale: "pt-br"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "616b8d8d033c30ca"
---

# Orquestrador {#orchestrator}

O orquestrador é o pipeline de inicialização por app do daemon. O
daemon decide **quando** iniciar um app; o orquestrador cuida de
**como** fazer isso — localiza o bootstrap, compila TypeScript se necessário,
resolve dependências, cria via fork o(s) processo(s)-filho(s) correto(s), conecta a DI,
anexa um observador de arquivos em desenvolvimento, supervisiona falhas e encerra tudo
de forma limpa.

Verificado em `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — serviço de nível superior
- `app-handle.ts` — estado do supervisor por app
- `bootstrap-loader.ts` — localiza e carrega bootstrap.{js,ts}
- `bootstrap-process.ts` — ponto de entrada de bootstrap por app (clássico)
- `module-worker-process.ts` — ponto de entrada por processo (modo worker)
- `classic-launcher.ts` — faz fork do bootstrap no modo clássico
- `ts-compiler.ts` — compilação TypeScript JIT
- `file-watcher.ts` — hot reload em desenvolvimento
- `dependency-resolver.ts` — ordenação de inicialização por topologia
- `service-router.ts` — roteamento RPC para apps
- `process-janitor.ts` — limpeza de processos órfãos e zumbis
- `build-service.ts` — bundle / tarball de produção
:::

## Dois modos de inicialização {#two-launch-modes}

O orquestrador oferece suporte a dois formatos distintos de inicialização de apps. O modo é selecionado
estritamente a partir da declaração `IEcosystemAppEntry`: entradas que definem `bootstrap`
executam no **modo bootstrap (module-worker)**, enquanto entradas que definem `script` executam no
**modo clássico**.

### Modo clássico {#classic-mode}

Um único processo-filho executa o arquivo `script` da entrada diretamente em um grupo de processos
desacoplado. Esse ponto de entrada é responsável por criar cada
`Application`, cada `@Module` e qualquer gerenciamento interno
de subprocessos.

| Característica                 | Comportamento                                                |
| ------------------------------ | ------------------------------------------------------------ |
| Forks                          | 1 por app                                                    |
| Memória                        | Todos os módulos Titan em um único processo                  |
| Tempo de boot                  | Maior — carrega tudo                                         |
| Caso de uso                    | Apps legados, serviços em estilo monolítico                  |
| Semântica de falha             | Em todo o app; o processo inteiro morre e o daemon o reinicia |

### Modo module-worker (padrão para novos apps) {#module-worker-mode-default-for-new-apps}

Um processo-filho por `IProcessEntry` declarado em
`defineSystem({processes: [...]})`. Cada filho importa **apenas**
o arquivo de módulo daquele processo e executa `Application.create(module)`
diretamente.

| Característica                 | Comportamento                                                           |
| ------------------------------ | ----------------------------------------------------------------------- |
| Forks                          | N — um por `IProcessEntry` (× `instances`)                              |
| Memória                        | Mínima por processo — apenas o que aquele módulo usa                    |
| Tempo de boot                  | Menor por processo; o total pode ser semelhante, mas é paralelizável    |
| Caso de uso                    | Apps modernos multiprocesso, pools de workers, requisitos de isolamento |
| Semântica de falha             | Por processo; o daemon reinicia apenas o processo que falhou            |

Defina `bootstrap` em `IEcosystemAppEntry` para o modo module-worker (`defineSystem`
com `processes: [...]`), ou `script` para o modo clássico de processo único.

## Handle do app {#app-handle}

`AppHandle` é o registro do supervisor por app mantido dentro do
orquestrador. Ele carrega:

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

Um `AppHandle` por app. O handle sobrevive a reinicializações; a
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
    Orch->>CL: fork entry.script (detached group)
    CL-->>Child: spawn
    Child->>Child: run script
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

O handshake de prontidão é obrigatório — o daemon não considera
um app "em execução" até que pelo menos um filho reporte prontidão.

## Carregador de bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Carrega o `bootstrapPath` explícito declarado em `IEcosystemAppEntry.bootstrap`.
Em produção, quando `bootstrapPath` aponta para `/src/<rel>.ts` e a saída de build
`/dist/<rel>.js` correspondente existe, `bootstrap-loader.ts` faz o mapeamento para esse
arquivo compilado automaticamente (`toCompiledPath()`); ele não descobre automaticamente
arquivos `<cwd>/dist/bootstrap.js` ou `<cwd>/src/bootstrap.ts` não declarados.

Quando o arquivo resolvido é TypeScript, ele é encaminhado para o compilador TS
embutido. Quando já é JS compilado, ele faz `import` diretamente.

## Compilador TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

O leitor de declarações compila definições de bootstrap em TypeScript com esbuild para que
o Node puro possa inspecionar a topologia atualizada antes de iniciar os workers. Leituras de declarações,
builds de workers e recompilações observadas compartilham `runtime-package-resolution.ts`:

- Dependências de workspace em TypeScript são compiladas com seus imports relativos,
  decorators e propriedades de parâmetro de construtor. Exports de pacotes apenas ESM funcionam.
- Pacotes compilados de SDK e registro permanecem externos, preservando suas identidades
  de módulo e DI instaladas. Cada import mantém a dependência selecionada a partir do seu
  pacote original, incluindo a versão de dependência privada de uma biblioteca.
- Caminhos externos são relativos ao **diretório físico de saída**. Um projeto registrado
  pode ser um link simbólico de diretório; o Node resolve esse link simbólico ao importar
  a saída. Usar sua profundidade lexical produziria um caminho de dependência inválido.
  Caminhos ESM também preservam espaços, `#` e `%` por meio de codificação de URL.

Qualifique uma stack de desenvolvimento por meio do seu caminho registrado, incluindo qualquer link simbólico,
não apenas pelo checkout físico. Verifique uma inicialização inicial, uma edição em biblioteca
compartilhada que dispara uma recompilação observada e uma reinicialização manual limpa após desativar
o watch. Isso verifica a mesma política de compilação usada pelo proprietário residente.

| Comportamento       | Quando                                                                                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compilação limpa    | Toda chamada a `compileBootstrap` (sem cache de mtime ou reutilização entre inicializações)                                                                                                             |
| Erros de compilação | Lançados — expostos ao chamador                                                                                                                                                                         |
| Source maps         | Externos (`sourcemap: 'external'`) quando `onInputs` é fornecido; caso contrário, `false`                                                                                                               |
| Local de saída      | Ao lado do código-fonte como um dotfile exclusivo `0o600` `.${name}.<uuid>.omnitron-compiled.mjs` (ignorado pelo Git), removido na liberação / encerramento do processo — sem diretório de cache global |

## Resolvedor de dependências — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Lê o grafo de topologia implícito nas declarações `topology` de cada processo
(`expose` / `access`). Calcula uma ordem de inicialização tal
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
erros de configuração na inicialização.

## Roteador de serviços — `service-router.ts` {#service-router--service-routerts}

Roteia chamadas RPC entre o orquestrador e os processos individuais do
app. Quando o `exec({name, service, method, args})` do daemon chega, o roteador:

1. Localiza o `AppHandle` pelo nome do app.
2. Encontra o processo dentro do app que provê o serviço
   solicitado (por meio do mapa de serviços descoberto).
3. Encaminha a chamada via proxy pelo transporte Netron desse processo.
4. Retorna o resultado.

No modo pool (`instances > 1`), o roteador despacha por meio do
`execute()` do pool do PM, que balanceia a carga entre as instâncias
usando uma política power-of-two-choices (P2C).

## Observador de arquivos — `file-watcher.ts` {#file-watcher--file-watcherts}

No modo de desenvolvimento (ou quando o `watch` de um app está habilitado), o
orquestrador executa um `FileWatcher` por app construído sobre o
`fs.watch({ recursive: true })` nativo do Node (e não chokidar). Quando um arquivo é alterado:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heurísticas:

- **Apps em modo bootstrap ignoram totalmente o `fs.watch`.** Seu grafo de
  imports é observado com precisão pelo `BuildService` (esbuild
  `context.watch`), que sabe exatamente quais arquivos contribuem para
  o bundle — executar `fs.watch` na mesma árvore além disso
  produzia gatilhos de reinicialização duplicados e escalonados (uma das principais causas
  de tempestades de reinicialização em modo de desenvolvimento).
- **Apps clássicos / não bootstrap** usam o observador `fs.watch`,
  que, ao detectar uma alteração, aplica debounce e depois chama `restartApp`.
- Um diretório de observação ausente é registrado como **error** (caso contrário, o hot reload
  fica silenciosamente quebrado), e não como warn.
- **Compilar antes de parar e incidentes de watch:** antes de parar a geração em serviço,
  o proprietário da execução prepara todos os bundles de processo (ou compila o TypeScript clássico /
  executa uma verificação de sintaxe do Node no JavaScript clássico). Uma falha de build deixa o PID
  em serviço e o registro de watch intactos, registra um `SourceWatchReading` estruturado
  (`build.state`, `attempt`, `accepted` e `issue` sanitizado, expostos por
  `omnitron watch status` e pelo Console) e remove pontos de entrada compilados temporários de sua propriedade
  no encerramento do processo-filho.

O debounce padrão é **300 ms**, configurável por app por meio da
configuração `watch`; salvamentos no editor frequentemente produzem múltiplos eventos, portanto
o observador agrupa uma rajada em uma única reinicialização por janela.

## Inicializador clássico — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Faz fork de `entry.script` diretamente em um grupo de processos desacoplado (compilando `.ts` via
esbuild com fallback para `tsx`) e aguarda a prontidão. Gerencia:

- redirecionamento de stdio (piping) para coleta de logs.
- encaminhamento de sinais (`SIGTERM` → filho).
- detecção de falhas via observação de código de saída e limpeza de pontos de entrada compilados temporários de sua propriedade no encerramento do processo-filho (ignorados pelo observador de arquivos; temporizadores de backoff de cooldown para reinicialização após falha no modo clássico são gerenciados por `OrchestratorService.coolDownTimers`).

## Ponto de entrada de module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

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
4. Descobre o provedor decorado com `@Service` nos
   metadados do módulo.
5. Cria uma `Application` do Titan com o módulo da entrada.
6. Executa o ciclo de vida (`onInit` → `onStart`; quando `activation: 'after-ready'` é declarado,
   `hooks.prepare(app, signal)` retorna um `PreparedOperation`, e o proprietário verifica
   todos os workers e probes antes de chamar `claim` e novamente antes de `activate`, drenando
   o trabalho preparado antes do descarte do provedor).
7. Expõe os métodos do serviço via RPC do Netron e reporta
   prontidão.

Um invariante fundamental: o filho importa o **único arquivo de módulo**
declarado em `IProcessEntry.module` — não o bootstrap inteiro —
portanto, um app com 10 processos carrega 10 subconjuntos disjuntos de código.

## Observação de grupos de serviços internos {#internal-service-group-observation}

Quando uma aplicação bootstrap instalada depende de um
[grupo isolado de serviços internos](./infrastructure.md#isolated-internal-service-groups)
(`docker.network: { name, internal: true }`), o controlador propaga
`managedServiceGroups` para a alocação do nó e o proprietário de execução
anexa um `internalServices` (`InternalServicePlan`) gerado pelo próprio
proprietário antes de iniciar os workers (rejeitado se declarado diretamente na
entrada do projeto):

- **Fixação e criticidade forçada:** antes de iniciar os workers, o proprietário
  fixa os contêineres, os volumes rootless, o comando de sondagem e os
  endpoints de loopback de cada grupo interno, e força todo processo
  supervisionado nessa aplicação para `critical: true`. A mesma fixação é
  reverificada antes de `claim` e `activate` em `activation: 'after-ready'`.
- **IPC de worker no escopo do proprietário (`RUNTIME_CONTEXT.observeInternalGroup`):**
  workers instalados verificados recebem
  `observeInternalGroup(group): Promise<RuntimeInternalGroupObservation>` em
  `InstalledRuntimeContext` (`@omnitron-dev/omnitron/runtime`), com suporte de
  IPC pai-filho reservado (`omnitron:observe-internal-services`, uma única
  requisição em voo por worker, tempo limite de 12 segundos, abortado no
  encerramento e restrito estritamente ao fork proprietário).
- **Prontidão confirmada dos pares (`workersReady`):** `workersReady` é `true`
  somente quando o worker solicitante, todos os workers irmãos em todos os pools
  de processos e a versão de inicialização verificada estiverem confirmados
  como online tanto antes quanto depois da inspeção do grupo interno,
  permitindo que os workers retenham tarefas em segundo plano até que toda a
  geração esteja ativa. Proprietários que suportam esse contrato anunciam
  `internalServiceObservation: 1` em `execution.ownerCapabilities`.

## Identidade do Titan e caminhos de aplicações instaladas {#titan-identity-and-installed-application-paths}

A aplicação e seu adaptador de bootstrap devem resolver a mesma instalação física do Titan. Duas cópias da mesma versão exportam classes `Container` diferentes. Se a injeção de dependência reportar uma incompatibilidade de identidade, verifique ambos os caminhos no diagnóstico de inicialização e restaure a instalação congelada da aplicação.

Tanto os daemons acoplados quanto os residentes resolvem o adaptador a partir das dependências atuais da aplicação. Um leitor novo é executado uma vez por geração da aplicação, de modo que processos únicos e workers de pool compartilham o adaptador escolhido. Um adaptador danificado ou uma instalação diferente do Titan impede a inicialização. Quando apenas o Titan está instalado, a aplicação pode usar um adaptador do proprietário que resolva esse mesmo Titan.

O modo acoplado também aceita um bootstrap simples sem nenhum pacote de framework instalado ou declarado. Nesse caso, o daemon fornece seu próprio adaptador.

Esse comportamento é anunciado como a capacidade do proprietário `applicationRuntimeResolution: 1`, reportada em `execution.ownerCapabilities` por `omnitron status --json` e pela API compartilhada de status do daemon. Proprietários mais antigos podem reter resoluções de pacotes do Node entre reinicializações da aplicação. Substituir `node_modules` sob o mesmo caminho absoluto de bootstrap pode então iniciar o adaptador anterior contra a nova aplicação. Atualizar apenas o backend não atualiza o resolvedor do proprietário. Restaure o SDK coerente anterior da aplicação ou prepare uma transição qualificada do proprietário com pausa da aplicação e rollback.

Para uma atualização de SDK de desenvolvimento, pause apenas os monitores de código-fonte e as aplicações afetadas, execute a instalação congelada normal de dependências e depois reinicie essas aplicações pelo Omnitron para recompilar seus pontos de entrada. Preserve as seleções de monitoramento de outros projetos. Verifique a prontidão antes de restaurar a seleção original. A qualificação deve exercitar a atualização e o rollback sob um único proprietário residente; uma importação bem-sucedida em um shell novo não cobre seu histórico de resoluções em cache.

Para uma aplicação instalada, mantenha cada revisão de código e suas dependências em um diretório físico distinto. Preserve os caminhos de registro e de estado do projeto. Verifique a nova inicialização pelo proprietário existente, repita a inicialização normal da aplicação e teste o retorno à instalação anterior. Verifique os comandos de job separadamente quando um job agendado inicia seu próprio interpretador. Uma stack comum de desenvolvimento local executa sua árvore de trabalho.

## Zelador de processos — `process-janitor.ts` {#process-janitor--process-janitorts}

Varredura em segundo plano que recolhe:

- **Órfãos** — processos filhos cujo `AppHandle` não existe mais
  (por exemplo, o daemon foi encerrado no meio da inicialização).
- **Zumbis** — filhos encerrados cujo status de saída ainda não foi
  coletado.

Executa periodicamente e nunca é agressivo o suficiente para encerrar filhos
legítimos. A existência do zelador significa que uma reinicialização do daemon
não deixa vazamentos de PIDs filhos órfãos.

## Serviço de build — `build-service.ts` {#build-service--build-servicets}

Pré-empacota cada ponto de entrada de processo (via esbuild) no diretório
`.omnitron-build/` da aplicação para que o daemon importe um único
`bootstrap.js` compilado em vez de recompilar o código-fonte a cada
inicialização. Esse é o caminho de empacotamento em tempo de execução; ele
também conduz o monitor do grafo de importação do esbuild usado para hot reload
no modo bootstrap.

> O **tarball** de implantação para `omnitron deploy build <app>` segue um
> caminho separado: ele passa pelo `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), que executa o `pnpm build` da aplicação,
> resolve as dependências do workspace e grava
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. A CLI informa o
> caminho do artefato, a versão, o tamanho e o checksum.

## Semântica de recarga {#reload-semantics}

`omnitron reload <app>` aciona uma recarga gradual onde houver suporte:

- No **modo module-worker**: `ProcessSupervisor.restartChild()` reinicia cada
  processo filho declarado sequencialmente, **parando na primeira falha de
  filho, mudança de identidade ou tempo limite de saúde de 30 segundos** em vez
  de prosseguir para os filhos subsequentes. Pools de múltiplas instâncias
  (`instances > 1`) drenam os workers enquanto deixam os substitutos prontos;
  filhos de instância única param e reiniciam com uma breve lacuna.
- No **modo clássico** (ou em qualquer aplicação sem supervisor): recorre
  diretamente a `restartApp(name)` (parar e depois iniciar — sem fork lado a
  lado).

(Omitir `<app>` em `omnitron reload` chama `restartAll()`.)

## Controle de monitoramento (API do operador) {#watch-control-operator-api}

O serviço `OmnitronDaemon` expõe:

| Método | Efeito |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})` | Inicia o monitoramento das aplicações listadas (todas se omitido) → `{ watching: WatchedApplication[] }` |
| `disableWatch()` | Interrompe todos os monitores de arquivos |
| `getWatchStatus()` | `{ enabled, watching, reason?, apps: WatchedApplication[] }` em que cada entrada carrega `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Inspeciona, pausa ou retoma o monitoramento de código-fonte por aplicação com recibos |

A CLI expõe esses controles implicitamente por meio da flag `--no-watch` em
`omnitron up` — em tempo de execução, você pode alternar sem reiniciar.

## Observabilidade por aplicação {#per-app-observability}

Cada aplicação iniciada reporta:

- **logs stdio** → ingeridos pelo serviço coletor de logs do daemon.
- **Métricas de processo** são amostradas pelo daemon. As amostras dos workers chegam ao controlador pela caixa de saída de replicação autenticada.
- **Sondagens de saúde** → coletadas pelo agendador de saúde do daemon.
- **Ready / shutdown** → handshake IPC no canal do fork.

O orquestrador instrumenta cada fork para que esses sinais sejam automáticos —
as aplicações não precisam conectar nada explicitamente além de carregar os
módulos `titan-health` / `titan-metrics`.

## Recuperação de falhas {#failure-recovery}

| Sintoma | Resposta do orquestrador |
| ---------------------------------- | -------------------------------------------------------------- |
| Filho encerra com código diferente de zero | Aplica a política de reinício; backoff; persiste `restarts++` |
| Filho excede o tempo limite no handshake de prontidão | Trata como falha de inicialização; backoff; tenta novamente até `maxRestarts` |
| Incompatibilidade de identidade do contêiner | Expõe o erro; marca a aplicação como `crashed`; sem nova tentativa automática |
| Erro de compilação TS | Expõe o erro; no modo de desenvolvimento, o monitor tenta novamente ao salvar |
| Módulo de bootstrap não encontrado | Marca como `crashed`; expõe o erro do carregador |
| Zelador encontra processo órfão | Envia `SIGKILL` ao órfão; registra em log |

## Antipadrões {#anti-patterns}

- **Um único bootstrap enorme com muitos `@Module`s no modo clássico.**
  Carrega tudo em um só processo. Prefira o modo module-worker com um processo
  por responsabilidade.
- **Intervir diretamente no banco de estado do daemon a fim de retirar uma aplicação com falha.** Use
  `omnitron stop project/stack/app` para tratar a aplicação afetada.
- **Monitor de arquivos em produção.** Desperdiça CPU e corre o risco de
  executar hot reload acidentalmente em produção durante um envio de
  configuração. Ecossistemas de produção devem definir `watch: false` na
  entrada da stack ou da aplicação (ou iniciar o daemon com
  `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Declarações de topologia cíclicas.** O resolvedor de dependências detecta
  ciclos e recusa a inicialização. Refatore para quebrar o ciclo (muitas vezes:
  introduza um módulo de interface compartilhado importado por ambos os lados).
- **Misturar modo clássico e modo worker em uma mesma aplicação.** Escolha um.
  O orquestrador pode executar ambos os modos lado a lado, mas apenas entre
  aplicações diferentes — dentro de uma aplicação, o modo é global.

## Confirmações de parada {#stop-acknowledgements}

Uma aplicação é marcada como `stopped` somente depois que seu supervisor, grupo
de processos clássico e pools de topologia confirmarem o encerramento. Pools que
falham mantêm seus handles para recuperação. O inicializador clássico usa o
auxiliar de encerramento de processos do Titan; um sinal enviado ou uma espera
expirada não pode se tornar uma parada bem-sucedida.

O encerramento de infraestrutura reporta contêineres que falharam e mantém a
posse da stack e as reservas de porta até que a remoção tenha sucesso. O
adaptador Docker do Xec resolve um nome para um ID de contêiner imutável e
verifica a ausência após a remoção. Um nome substituído, daemon indisponível ou
requisição negada constitui uma falha explícita.

O adaptador Docker do Xec preserva o período de tolerância de parada solicitado
e concede tempo para a confirmação de transporte. Se o prazo expirar, o
resultado é desconhecido. Inspecione o contêiner pelo seu ID original antes de
tentar novamente ou escalar a ação.

A retirada de serviços RPC faz parte da confirmação. Uma retirada com falha
mantém seu roteador para nova tentativa enquanto o encerramento de processos
continua em execução. Pools destruídos rejeitam inicializações tardias em
segundo plano; a destruição é terminal.

O proprietário armazena uma barreira (fence) SQLite de durabilidade FULL por
projeto/stack. Ela vincula a parada a gerações exatas de handle e a uma
identidade de operação. A retomada automática não consegue limpar uma parada
deliberada. Veja [paradas confirmadas de stack](./projects.md#confirmed-stack-stops)
para recibos de controlador/nó, pré-requisitos de implantação e limites
restantes de alocação.

## Veja também {#see-also}

- [Daemon](./daemon.md) — o que invoca o orquestrador
- [Arquitetura](./architecture.md) — onde o orquestrador se encaixa
- [titan-pm](../titan/modules/pm.mdx) — o gerenciador de processos sobre o qual
  o orquestrador é construído
- [Referência de serviços](./services-reference.md) — `OmnitronDaemon.exec`
  roteia pelo roteador de serviços
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
