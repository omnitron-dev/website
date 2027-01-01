---
sidebar_position: 5
id: "pt-br/omnitron/orchestrator"
slug: "/pt-br/docs/omnitron/orchestrator"
title: "Orquestrador"
description: "O pipeline de inicialização por app — bootstrap, fork, observação e transferência de controle."
locale: "pt-br"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "08c870760fea48af"
---

# Orquestrador {#orchestrator}

O orquestrador é o pipeline de inicialização por app do daemon. O
daemon decide **quando** iniciar um app; o orquestrador cuida de
**como** — localizar o bootstrap, compilar TypeScript se necessário,
resolver dependências, criar os processos filhos adequados via fork, conectar a DI,
anexar um observador de arquivos em desenvolvimento, supervisionar falhas e encerrar
de forma limpa.

Verificado em relação a `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — serviço de nível superior
- `app-handle.ts` — estado do supervisor por app
- `bootstrap-loader.ts` — localiza e carrega bootstrap.{js,ts}
- `bootstrap-process.ts` — ponto de entrada do bootstrap por app (clássico)
- `module-worker-process.ts` — ponto de entrada por processo (modo worker)
- `classic-launcher.ts` — fork do bootstrap em modo clássico
- `ts-compiler.ts` — compilação TypeScript JIT
- `file-watcher.ts` — hot reload em desenvolvimento
- `dependency-resolver.ts` — ordenação de inicialização por topologia
- `service-router.ts` — roteamento RPC para apps
- `process-janitor.ts` — coleta de processos órfãos e zumbis
- `build-service.ts` — bundle / tarball de produção
:::

## Dois modos de inicialização {#two-launch-modes}

O orquestrador oferece suporte a dois formatos distintos de inicialização de apps. O modo é selecionado
estritamente a partir da declaração `IEcosystemAppEntry`: entradas que definem `bootstrap`
executam no **modo bootstrap (module-worker)**, enquanto entradas que definem `script` executam no
**modo clássico**.

### Modo clássico {#classic-mode}

Um único processo filho executa diretamente o arquivo `script` da entrada em um grupo
de processos isolado (detached). Esse ponto de entrada é responsável por criar cada
`Application`, cada `@Module` e qualquer gerenciamento interno de
subprocessos.

| Característica                 | Comportamento                                                 |
| ------------------------------ | ------------------------------------------------------------- |
| Forks                          | 1 por app                                                     |
| Memória                        | Todos os módulos Titan em um único processo                   |
| Tempo de inicialização         | Maior — carrega tudo                                          |
| Caso de uso                    | Apps legados, serviços em estilo monolítico                   |
| Semântica de falhas            | Global ao app; o processo inteiro morre e o daemon o reinicia |

### Modo module-worker (padrão para novos apps) {#module-worker-mode-default-for-new-apps}

Um processo filho para cada `IProcessEntry` declarado em
`defineSystem({processes: [...]})`. Cada filho importa **apenas**
o arquivo de módulo daquele processo e executa `Application.create(module)`
diretamente.

| Característica                 | Comportamento                                                           |
| ------------------------------ | ----------------------------------------------------------------------- |
| Forks                          | N — um por `IProcessEntry` (× `instances`)                              |
| Memória                        | Mínima por processo — apenas o que aquele módulo utiliza                |
| Tempo de inicialização         | Menor por processo; o total pode ser semelhante, mas é paralelizável    |
| Caso de uso                    | Apps modernos multiprocesso, pools de workers, requisitos de isolamento |
| Semântica de falhas            | Por processo; o daemon reinicia apenas o processo que falhou            |

Defina `bootstrap` em `IEcosystemAppEntry` para o modo module-worker (`defineSystem`
com `processes: [...]`) ou `script` para o modo clássico de processo único.

## Handle do app {#app-handle}

`AppHandle` é o registro de supervisão por app mantido dentro do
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

Há um `AppHandle` por app. O handle sobrevive a reinicializações; a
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
um app "em execução" até que pelo menos um processo filho reporte que está pronto.

## Carregador de bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Carrega o `bootstrapPath` explícito declarado em `IEcosystemAppEntry.bootstrap`.
Em produção, quando `bootstrapPath` aponta para `/src/<rel>.ts` e a saída de build
correspondente `/dist/<rel>.js` existe, `bootstrap-loader.ts` mapeia para esse
arquivo compilado automaticamente (`toCompiledPath()`); ele não descobre automaticamente
arquivos `<cwd>/dist/bootstrap.js` ou `<cwd>/src/bootstrap.ts` não declarados.

Quando o arquivo resolvido é TypeScript, ele passa pelo compilador
TS embutido. Quando já é JS compilado, ele faz `import` diretamente.

## Compilador TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

O leitor de declarações compila definições de bootstrap em TypeScript com o esbuild para que
o Node puro possa inspecionar a topologia atualizada antes de iniciar os workers. Leituras de declarações,
builds de workers e recompilações observadas compartilham `runtime-package-resolution.ts`:

- Dependências TypeScript do workspace são compiladas com suas importações relativas,
  decoradores e propriedades de parâmetro de construtor. Exportações de pacotes exclusivamente ESM funcionam.
- Pacotes compilados de SDK e do registry permanecem externos, preservando suas identidades
  de módulo instalado e de DI. Cada importação mantém a dependência selecionada a partir de seu
  pacote original, incluindo a versão de dependência privada de uma biblioteca.
- Caminhos externos são relativos ao **diretório de saída físico**. Um projeto registrado
  pode ser um symlink de diretório; o Node resolve esse symlink ao importar
  a saída. Usar sua profundidade lexical produziria um caminho de dependência inválido.
  Caminhos ESM também preservam espaços, `#` e `%` por meio de codificação de URL.

Qualifique uma stack de desenvolvimento por meio de seu caminho registrado, incluindo qualquer symlink,
não apenas pelo checkout físico. Verifique uma inicialização inicial, uma edição em biblioteca compartilhada
que acione uma recompilação observada e uma reinicialização manual limpa após desabilitar
a observação. Isso valida a mesma política de compilação usada pelo proprietário residente.

> Este módulo está `@deprecated` — substituído pelo `BuildService`,
> que faz o pré-empacotamento de cada ponto de entrada. Ele é mantido como
> fallback do bootstrap-loader e para compatibilidade com o classic-launcher.

| Comportamento                      | Quando                                                        |
| ---------------------------------- | ------------------------------------------------------------- |
| Compilação limpa                   | Cold start; cache miss (pelo mtime do arquivo-fonte)          |
| Saída em cache reutilizada         | `mtime` do arquivo-fonte inalterado desde a última compilação |
| Erros de compilação                | Lançados — expostos ao chamador                               |
| Source maps                        | Não emitidos (`sourcemap: false`)                             |
| Localização da saída               | Ao lado do código-fonte como `<name>.omnitron-compiled.mjs` (ignorado pelo git), removido após o import no caminho do daemon — sem diretório global de cache |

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
erros de configuração na inicialização.

## Roteador de serviços — `service-router.ts` {#service-router--service-routerts}

Roteia chamadas RPC entre o orquestrador e os processos individuais dos
apps. Quando a chamada `exec({name, service, method,
args})` do daemon chega, o roteador:

1. Busca o `AppHandle` pelo nome do app.
2. Localiza, dentro do app, o processo responsável pelo serviço
   solicitado (por meio do mapa de serviços descobertos).
3. Encaminha a chamada via proxy pelo transporte Netron desse processo.
4. Retorna o resultado.

No modo pool (`instances > 1`), o roteador despacha por meio
do `execute()` do pool do PM, que distribui a carga entre as instâncias
usando uma política de escolha entre duas opções aleatórias (power-of-two-choices, P2C).

## Observador de arquivos — `file-watcher.ts` {#file-watcher--file-watcherts}

Em modo de desenvolvimento (ou quando `watch` de um app está habilitado), o
orquestrador executa um `FileWatcher` por app baseado no `fs.watch({ recursive: true })`
nativo do Node (não usa chokidar). Ao detectar alteração em arquivo:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heurísticas:

- **Apps em modo bootstrap ignoram o `fs.watch` completamente.** Seu grafo de
  importações é observado com precisão pelo `BuildService` (`context.watch` do
  esbuild), que sabe exatamente quais arquivos contribuem para o
  bundle — executar `fs.watch` na mesma árvore além disso
  produzia gatilhos de reinicialização duplicados e escalonados (uma causa primária
  de tempestades de reinicialização em modo dev).
- **Apps clássicos / não bootstrap** recebem o observador `fs.watch`,
  que, após uma alteração, aplica debounce e chama `restartApp`.
- Um diretório de observação ausente é registrado no nível **error** (caso contrário, o
  hot reload falha silenciosamente), e não como warn.
- **Compilar antes de parar e incidentes de observação:** antes de parar a geração em atendimento,
  o proprietário de execução prepara todos os bundles de processo (ou compila TypeScript clássico /
  executa uma verificação de sintaxe Node em JavaScript clássico). Uma falha de build mantém intactos o
  PID em atendimento e o registro de observação, registra uma `SourceWatchReading` estruturada
  (`build.state`, `attempt`, `accepted` e `issue` sanitizado expostos por
  `omnitron watch status` e pelo Console) e remove pontos de entrada compilados temporários de sua propriedade
  na saída do processo filho.

O debounce padrão é de **300 ms**, podendo ser sobrescrito por app por meio da
configuração `watch`; salvamentos de editor frequentemente geram múltiplos eventos, portanto
o observador agrupa uma rajada em uma única reinicialização por janela.

## Inicializador clássico — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Faz o fork de `entry.script` diretamente em um grupo de processos isolado (detached), compilando `.ts` via
esbuild com fallback para `tsx`, e aguarda a prontidão. Gerencia:

- Redirecionamento de stdio para coleta de logs.
- Encaminhamento de sinais (`SIGTERM` → filho).
- Detecção de falhas pela observação do código de saída e limpeza de pontos de entrada compilados temporários próprios na saída do processo filho (ignorados pelo observador de arquivos).
- Temporizador de backoff para reinicialização após falha por app.

## Ponto de entrada module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

A classe genérica compatível com `@Process` que o worker-runtime do PM
instancia para cada entrada de topologia baseada em módulos (uma por
`IProcessEntry`). O orquestrador conecta essas instâncias por meio de um
`ProcessSupervisor` do PM em vez de fazer fork diretamente deste arquivo. Cada
worker:

1. Recebe seu `bootstrapPath` + `processName` por meio de
   `init(bootstrapPath, processName)`.
2. Carrega a definição de bootstrap para encontrar a
   `IProcessEntry` correspondente.
3. Importa o arquivo `module` do processo.
4. Descobre o provedor decorado com `@Service` nos metadados
   do módulo.
5. Cria uma `Application` Titan com o módulo da entrada.
6. Executa o ciclo de vida (`onInit` → `onStart`; quando `activation: 'after-ready'` é declarado,
   `hooks.prepare(app, signal)` retorna uma `PreparedOperation`, e o proprietário verifica
   todos os workers e sondas antes de chamar `claim` e novamente antes de `activate`, drenando
   o trabalho preparado antes do descarte do provedor).
7. Expõe os métodos do serviço via Netron RPC e reporta
   prontidão.

Uma invariante fundamental: o processo filho importa **apenas o único arquivo de módulo**
declarado em `IProcessEntry.module` — não todo o bootstrap —
portanto, um app com 10 processos carrega 10 subconjuntos disjuntos de código.

## Identidade do Titan e caminhos de aplicação instalada {#titan-identity-and-installed-application-paths}

A aplicação e seu adaptador de bootstrap precisam resolver a mesma instalação física do Titan. Duas cópias da mesma versão exportam classes `Container` diferentes. Se a injeção de dependência reportar uma incompatibilidade de identidade, verifique ambos os caminhos no diagnóstico de inicialização e restaure a instalação congelada da aplicação.

Tanto os daemons acoplados quanto os residentes resolvem o adaptador a partir das dependências atuais da aplicação. Um leitor novo é executado uma vez por geração da aplicação, de modo que processos únicos e workers de pool compartilham o adaptador escolhido. Um adaptador danificado ou uma instalação diferente do Titan impede o lançamento. Quando apenas o Titan está instalado, a aplicação pode usar um adaptador do proprietário que resolva esse mesmo Titan.

O modo acoplado também aceita um bootstrap simples sem nenhum pacote de framework instalado ou declarado. Nesse caso, o daemon fornece seu próprio adaptador.

Esse comportamento é anunciado como a capacidade do proprietário `applicationRuntimeResolution: 1`, reportada em `execution.ownerCapabilities` por `omnitron status --json` e pela API compartilhada de status do daemon. Proprietários mais antigos podem reter resoluções de pacotes do Node entre reinicializações da aplicação. Substituir `node_modules` sob o mesmo caminho absoluto de bootstrap pode então lançar o adaptador anterior contra a nova aplicação. Atualizar apenas o backend não atualiza o resolvedor do proprietário. Restaure o SDK coerente anterior da aplicação ou prepare uma transição qualificada do proprietário com pausa e rollback da aplicação.

Para uma atualização do SDK em desenvolvimento, pause apenas os observadores de código-fonte e as aplicações afetados, execute a instalação normal de dependências congeladas e depois reinicie essas aplicações pelo Omnitron para recompilar seus pontos de entrada. Preserve as seleções de observadores de outros projetos. Verifique a prontidão antes de restaurar a seleção original. A qualificação deve exercitar a atualização e o rollback sob um único proprietário residente; uma importação bem-sucedida a partir de um shell novo não cobre seu histórico de resolução em cache.

Para uma aplicação instalada, mantenha cada revisão de código e suas dependências em um diretório físico distinto. Preserve os caminhos de registro e de estado do projeto. Verifique o novo lançamento por meio do proprietário existente, repita a inicialização comum da aplicação e teste o retorno à instalação anterior. Verifique os comandos de jobs separadamente quando um job agendado iniciar seu próprio interpretador. Uma stack de desenvolvimento local comum executa sua árvore de trabalho.

## Zelador de processos — `process-janitor.ts` {#process-janitor--process-janitorts}

Varredura em segundo plano que recolhe:

- **Órfãos** — processos filhos cujo `AppHandle` não existe
  mais (por exemplo, o daemon foi encerrado no meio do spawn).
- **Zumbis** — processos filhos encerrados cujo status de saída
  ainda não foi coletado.

Executa periodicamente; nunca é agressivo o suficiente para matar
filhos legítimos. A existência do zelador significa que reiniciar o
daemon não deixa um vazamento de PIDs filhos órfãos.

## Serviço de build — `build-service.ts` {#build-service--build-servicets}

Faz o pré-empacotamento de cada ponto de entrada de processo (via esbuild) no
diretório `.omnitron-build/` da app para que o daemon importe um único
`bootstrap.js` compilado em vez de recompilar o código-fonte a cada inicialização.
Esse é o caminho de empacotamento em tempo de execução; ele também aciona o observador
de grafo de importação do esbuild usado para hot reload no modo bootstrap.

> O **tarball** de implantação de `omnitron deploy build <app>` segue
> um caminho separado: ele passa pelo `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), que executa o `pnpm build`
> da app, resolve as dependências do workspace e grava
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. A
> CLI reporta o caminho do artefato, a versão, o tamanho e o checksum.

## Semântica de recarregamento {#reload-semantics}

`omnitron reload <app>` aciona um recarregamento gradual quando houver suporte:

- No **modo module-worker**: `ProcessSupervisor.restartChild()` reinicia cada
  processo filho declarado sequencialmente, **parando na primeira falha de processo filho,
  mudança de identidade ou timeout de saúde de 30 segundos** em vez de continuar para os
  filhos seguintes. Pools com múltiplas instâncias (`instances > 1`)
  drenam os workers enquanto deixam os substitutos prontos; filhos de instância única param
  e reiniciam com um breve intervalo.
- No **modo clássico** (ou em qualquer app sem supervisor): recorre diretamente a
  `restartApp(name)` (parar e depois iniciar — sem fork lado a lado).

(Omitir `<app>` em `omnitron reload` chama `restartAll()`.)

## Controle de observação (API do operador) {#watch-control-operator-api}

O serviço `OmnitronDaemon` expõe:

| Método                                    | Efeito                                                |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Inicia a observação das apps listadas (todas, se omitido) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Para todos os observadores de arquivos                |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }`, onde cada entrada traz `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Inspeciona, pausa ou retoma a observação de código-fonte por app com recibos |

A CLI expõe esses controles implicitamente por meio da flag `--no-watch`
em `omnitron up` — em tempo de execução, você pode alternar sem reiniciar.

## Observabilidade por app {#per-app-observability}

Cada app iniciada reporta:

- **Logs de stdio** → ingeridos pelo serviço coletor de logs do daemon.
- **Métricas de processo** são amostradas pelo daemon. Amostras de workers chegam ao controlador por meio da caixa de saída de replicação autenticada.
- **Sondas de saúde** → coletadas pelo agendador de saúde do daemon.
- **Prontidão / encerramento** → handshake IPC no canal de fork.

O orquestrador instrumenta cada fork para que esses sinais sejam
automáticos — as apps não precisam conectar nada explicitamente além de
carregar os módulos `titan-health` / `titan-metrics`.

## Recuperação de falhas {#failure-recovery}

| Sintoma                            | Resposta do orquestrador                                          |
| ---------------------------------- | ----------------------------------------------------------------- |
| Filho sai com código diferente de zero | Aplica política de reinício; backoff; persiste `restarts++`   |
| Filho expira no handshake de prontidão | Trata como falha de inicialização; backoff; tenta novamente até `maxRestarts` |
| Incompatibilidade de identidade do Container | Expõe o erro; marca a app como `crashed`; sem nova tentativa automática |
| Erro de compilação TS              | Expõe o erro; em modo dev, o observador tentará novamente no próximo salvamento |
| Módulo de bootstrap não encontrado | Marca como `crashed`; expõe o erro do carregador                  |
| Zelador encontra órfão             | Envia `SIGKILL` ao órfão; registra em log                         |

## Antipadrões {#anti-patterns}

- **Um único bootstrap enorme com muitos `@Module`s no modo clássico.**
  Carrega tudo em um único processo. Prefira o modo module-worker com
  um processo por responsabilidade.
- **Alterar diretamente o banco de estado do daemon para excluir uma app travada.** Use
  `omnitron stop project/stack/app` para lidar com a aplicação afetada.
- **Observador de arquivos em produção.** Desperdiça CPU e gera risco de
  recarregar produção acidentalmente em um push de configuração. Ecossistemas de
  produção devem definir `watch: false` na entrada da stack ou da app
  (ou iniciar o daemon com `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Declarações de topologia cíclicas.** O resolvedor de dependências
  detecta ciclos e se recusa a iniciar. Refatore para quebrar o
  ciclo (frequentemente: introduzindo um módulo de interface compartilhado que ambos
  os lados importam).
- **Misturar o modo clássico e o modo worker em uma mesma app.** Escolha um. O
  orquestrador pode executar ambos os modos lado a lado, mas apenas entre
  apps diferentes — dentro de uma mesma app, o modo é global.

## Confirmações de parada {#stop-acknowledgements}

Uma aplicação é marcada como `stopped` somente depois que seu supervisor, grupo de processos
clássico e pools de topologia confirmam o encerramento. Pools que falharam retêm seus handles para
recuperação. O lançador clássico usa o auxiliar de encerramento de processos do Titan; um sinal
enviado ou uma espera expirada não pode se tornar uma parada bem-sucedida.

O desmonte da infraestrutura reporta contêineres que falharam e mantém a posse da stack e
as reservas de porta até que a remoção seja concluída com sucesso. O adaptador Docker do Xec resolve um nome
para um ID de contêiner imutável e verifica sua ausência após a remoção. Um nome substituído,
daemon indisponível ou solicitação negada constitui uma falha explícita.

O adaptador Docker do Xec preserva o período de tolerância de parada solicitado e reserva
tempo para a confirmação de transporte. Se o prazo expirar, o resultado
é desconhecido. Inspecione o contêiner pelo seu ID original antes de tentar novamente ou
escalar.

A retirada do serviço RPC faz parte da confirmação. Uma retirada malsucedida mantém
seu roteador para nova tentativa enquanto o encerramento do processo continua em execução. Pools destruídos rejeitam
spawns tardios em segundo plano; a destruição é terminal.

O proprietário armazena uma cerca SQLite de durabilidade FULL por projeto/stack. Ela vincula a parada
a gerações exatas de handles e a uma identidade de operação. A retomada automática não pode
limpar uma parada deliberada. Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops)
para recibos de controlador/nó, pré-requisitos de implantação e limites de alocação restantes.

## Veja também {#see-also}

- [Daemon](./daemon.md) — o que invoca o orquestrador
- [Arquitetura](./architecture.md) — onde o orquestrador se encaixa
- [titan-pm](../titan/modules/pm.mdx) — o gerenciador de processos sobre o qual o
  orquestrador é construído
- [Referência de serviços](./services-reference.md) — `OmnitronDaemon.exec`
  faz o roteamento através do roteador de serviços
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
