---
sidebar_position: 2
id: "pt-br/reference/glossary"
slug: "/pt-br/docs/reference/glossary"
title: "Glossário"
description: "Todos os termos usados em toda a stack, com referências cruzadas."
locale: "pt-br"
canonicalId: "reference/glossary"
canonicalSha256: "1e1b60c60f53123b"
---

# Glossário {#glossary}

Termos usados em toda a stack. Com referências cruzadas; clique para ir à página mais aprofundada.

## A {#a}

**Application** — O objeto raiz do Titan criado por
`Application.create(module, options)`. Gerencia o contêiner de DI,
os transportes do Netron e os hooks de ciclo de vida.
→ [Application](../titan/application)

**`@Auth(opts)`** — Decorator de método de `@omnitron-dev/titan/decorators`
que restringe uma chamada RPC do Netron por papel/permissão/política.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` fornece os decorators
separados `@RequireAuth` / `@RequireRole`.)
→ [Autenticação do Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Gerenciador de estado de autenticação no navegador
(de `@omnitron-dev/netron-browser`): armazena tokens,
faz renovação automática e sincroniza entre abas.
→ [Autenticação do netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Escalonador integrado de pool de workers do `titan-pm`.
Ajusta `instances` com base em CPU / profundidade da fila / memória.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Atraso exponencial entre tentativas de repetição.
`computeBackoff()` é a primitiva compartilhada.

**`BackendPool`** — Cliente RPC multi-backend; roteia chamadas para
diferentes servidores Netron por padrão de nome de serviço.
→ [Multi-backend](../frontend/netron/multi-backend.md)

**Block** — Componente composto de alto nível do Prism — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Blocos do Prism](../frontend/prism/blocks.md)

**Bootstrap** — O ponto de entrada por aplicação que exporta
`defineSystem({...})`. O orquestrador o importa para conhecer
a topologia de processos de uma aplicação.
→ [Configuração](../omnitron/configuration.md)

## C {#c}

**Cache key** (Chave de cache) — `[service, method, args]` para `useQuery`.
Os argumentos são comparados por igualdade profunda (deep-equal).

**`@Cacheable`** — Memoriza o valor de retorno de um método no `titan-cache`.

**`cuid`** — Gerador de IDs resistentes a colisões e seguros para URL.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Dispara após N falhas consecutivas;
falha rapidamente (fail-fast) durante o período de cooldown. Entra em estado semiaberto (half-open) com uma sondagem.
→ [Cliente de navegador / Interface HTTP fluente](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** (Modo clássico) — Modo de inicialização por aplicação em que um único fork executa o
bootstrap completo de ponta a ponta. Compare com **module-worker mode**.

**Cluster** — Conjunto de daemons do Omnitron com eleição de líder +
replicação de estado. Diferente de **fleet** (sem eleição).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Claim JWT que vincula um token de acesso de curta duração a
um ID de refresh token de longa duração via HMAC. Invalida o token de
acesso imediatamente quando a cadeia de refresh é rotacionada.

**Codegen** — Etapa de tradução entre servidor e cliente (ex.:
OpenAPI → TS, protobuf → TS). Esta stack usa **zero** codegen.

**Container** — O registro de DI; resolve e armazena providers em cache.
Construído sobre a primitiva Nexus.

**Container identity check** (Verificação de identidade do contêiner) — Proteção no boot que garante que a
classe `Container` importada pelos módulos de uma aplicação seja fisicamente
a mesma classe do daemon. Versões diferentes causam um
erro explícito em vez de uma falha misteriosa.

**Contextual injection** (Injeção contextual) — Mesmo token de DI, diferentes providers
selecionados por contexto de requisição (multi-tenant, multiambiente).

**Contract** (Contrato) — A interface de serviço TypeScript. O contrato
entre servidor e cliente.

## D {#d}

**Daemon** — O processo supervisor de longa duração do Omnitron.
Sempre ativo; todo o resto (CLI, webapp) é transiente.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Sintaxe de metadados do TypeScript. `@Service`,
`@Public`, `@Inject`, etc. Conduz a gramática de DI + Netron.
→ [Catálogo de decorators](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Função em `omnitron.config.ts`
que declara o ecossistema (aplicações, stacks, infraestrutura,
supervisão).

**`defineSystem(definition)`** — Função no `bootstrap.ts` de cada aplicação
que declara a topologia de processos (`IProcessEntry[]`).

**DI** — Injeção de dependência (Dependency Injection). O contêiner resolve dependências
declaradas via construtor ou `@Inject(token)`.

**Discovery** — Primitiva de descoberta de serviços (`titan-discovery`).
Registro baseado em Redis com heartbeats; compatível com múltiplos pods.

**DLQ** — Dead-letter queue (fila de mensagens mortas). Notificações que falharam vão parar aqui para
inspeção manual.

**DTO** — Data Transfer Object. Uma estrutura tipada retornada por um
método RPC.

## E {#e}

**Ecosystem** (Ecossistema) — Configuração de nível superior do projeto (`omnitron.config.ts`).
Lista aplicações, stacks, supervisão e infraestrutura.

**Edge** — Runtimes projetados para requisições de curta duração próximas aos usuários
(Cloudflare Workers, Deno Deploy). Não suportado pelo daemon do Omnitron
(somente Node).

**Event-bus** (Barramento de eventos) — Distribuição de eventos entre serviços. `titan-events`
fornece um barramento em processo; `titan-notifications` adiciona entrega durável
entre processos.

## F {#f}

**Fan-out architecture** (Arquitetura fan-out) — Formato de produção: uma aplicação de identidade
+ N aplicações especialistas compartilhando JWT + registro de sessões no Redis.

**`<Field>`** — Namespace de campos de formulário do Prism vinculados ao RHF (`Field.Text`,
`Field.Select`, …), pareado com `zodResolver` e builders opcionais de validação
localizada de `<SchemaProvider>`.

**Fleet** — Inventário de daemons remotos endereçados por alias.
Separado de **cluster** (que adiciona eleição de líder).

**`forFeature(...)`** — Factory de módulo que adiciona configurações extras
por funcionalidade (repositórios, indicadores, clientes nomeados) após
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Factory de módulo de nível superior. Configuração síncrona vs assíncrona.

**`forWorker(...)`** — Factory específica de `titan-notifications` para
o pod worker (em oposição ao pod produtor).

## G {#g}

**Gateway** — Proxy reverso OpenResty/Lua empacotado com o Omnitron.
Provisionado por stack; suporta modo de manutenção em Lua.

**Glossary** (Glossário) — Esta página.

## H {#h}

**Health probe** (Sonda de integridade) — Verificação Live/Ready que retorna o
status do serviço. Alimentada pelos indicadores do `titan-health`.

**Hook** — Callback de ciclo de vida (`beforeStart`, `afterStart`,
`onHealthCheck`, etc.) declarado em `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** (Subsistema de infraestrutura) — Provisionador declarativo do Omnitron
para Postgres / Redis / S3 / contêineres personalizados.
→ [Infraestrutura](../omnitron/infrastructure.md)

**`@Inject(token)`** — Decorator de DI que marca um parâmetro ou
propriedade para resolução baseada em token.

**`@Injectable()`** — Decorator de classe que marca uma classe como
instanciável por DI.

**`IProcessEntry`** — Especificação por processo em `defineSystem`.
Torna-se exatamente um fork (ou N se `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Chaves públicas usadas para verificar JWTs
RS256; rotacionadas por URL.

**JWT** — JSON Web Token. A credencial de autenticação padrão.

## K {#k}

**Kb** — Framework de base de conhecimento que alimenta `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + plugins incluídos em `titan-database` —
RLS, soft-delete, timestamps e auditoria.

## L {#l}

**L1 / L2 cache** (Cache L1 / L2) — Cache em duas camadas: L1 em processo (LRU/LFU),
L2 no Redis (durável).

**Leader election** (Eleição de líder) — Coordenação baseada em lease do PostgreSQL para modo cluster
(`discovery: 'postgres'`, `leaseTtlMs` padrão 15 s, `heartbeatInterval`
padrão 2 s).

**Lifecycle** (Ciclo de vida) — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` em providers; `onStart`/`onStop` em classes `@Module` e hooks de `Application`).

**Logger** — Logger estruturado baseado em pino; módulo integrado.

**Lua maintenance flag** (Flag de manutenção Lua) — Alternador em nível de gateway no Redis; ative
para retornar 503 com página de manutenção sem reiniciar.

**Lumen** — Sistema de compilação e publicação de documentos (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Visão geral do Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Padrão para que agentes de IA
descubram e chamem ferramentas. O servidor MCP do Omnitron expõe 62 ferramentas tipadas
(51 ferramentas de daemon + 11 ferramentas de KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Formato de serialização binária. Formato de transmissão padrão do Netron;
preserva Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook plugável por chamada. Três estágios:
pré-requisição / pós-resposta / erro.
→ [Middleware](../frontend/netron/middleware.md)

**Module** (Módulo) — Uma unidade de composição. Classe com `@Module({...})`.
Declara providers + imports + exports.

**Module-worker mode** (Modo module-worker) — Modo de inicialização por aplicação em que cada
`IProcessEntry` é um fork separado importando apenas o
arquivo de módulo daquele processo. Compare com **classic mode**.

## N {#n}

**Nexus** — O contêiner de DI personalizado que o Titan usa. Baseado em tokens de
classe; suporta injeção contextual.

**Netron** — O plano de RPC do Titan. Mesmo `@Service` sobre quatro
transportes. → [Netron](../titan/netron)

**Node** — Ou um processo Node.js OU um nó de frota (máquina).
Desambiguado pelo contexto.

**`NodeInfo`** — Metadados por nó do Discovery: ID, endereço,
serviços, timestamp.

## O {#o}

**`OmnitronDaemon`** — O serviço RPC principal do daemon.
32 métodos: start/stop/restart/scale/inspect/watch/etc.
→ [Referência de serviços](../omnitron/services-reference.md)

**Operator** (Operador) — Humano / agente que opera a plataforma via CLI /
console / MCP. Também: papel intermediário de RBAC
(`viewer < operator < admin`).

**Orchestrator** (Orquestrador) — Subsistema dentro do daemon que cuida da
inicialização por aplicação (carregador de bootstrap, ts-compiler, file-watcher,
dependency-resolver, …).
→ [Orquestrador](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Balanceamento de carga Power-of-two-choices. Escolhe 2 workers
aleatórios; despacha para o menos carregado. Balanceamento quase ótimo.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Decorators de ciclo de vida
em métodos.

**`@Process()`** — Marca uma classe como um processo worker do `titan-pm`.

**`@Public()`** — Expõe um método no Netron (núcleo);
marcador de bypass de autenticação (titan-auth); marcador de IPC de worker (titan-pm).
Três decorators, efeitos diferentes — distinguidos pelo import.

**Pillar** (Pilar) — Camada de nível superior da stack: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Provider raiz para componentes do Prism;
configura tema MUI, snackbar, etc.

## Q {#q}

**Query cache** — Cache com reconhecimento de React do netron-react construído sobre
QueryCache. Alimenta `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Role-Based Access Control (Controle de acesso baseado em papéis). Três papéis integrados:
viewer, operator, admin.

**Reconciler** (Reconciliador) — Loop do subsistema de infraestrutura: serviços declarados
vs contêineres reais; criar / recriar / reiniciar /
remover.

**RLS** — Row-Level Security (Segurança em nível de linha). Recurso do Postgres; o plugin
Kysera do `titan-database` aplica isolamento de tenants na camada SQL.

**Route** (Rota) — Em RPC: nada (serviços possuem métodos, não URLs).
No webapp: caminho do react-router-dom.

## S {#s}

**Sandbox** — Escopo de DI isolado por contexto. Usado para
tratamento de requisições multi-tenant.

**Schema-aware form** (Formulário orientado por schema) — Padrão `<SchemaProvider>` + `<Field>`
do Prism. O schema define tipo de entrada, obrigatoriedade e restrições.

**Service** (Serviço) — Classe com `@Service('name@version')`. Expõe
métodos `@Public()` pelo Netron.

**Service descriptor** (Descritor de serviço) — Metadados em tempo de execução sobre um serviço:
nome, versão, métodos, schemas. Retornado por
`getServiceDescriptor`.

**Session** (Sessão) — Sessão de autenticação do usuário. ID armazenado no Redis em
`omni:session:{sid}`; revogação instantânea via exclusão.

**Stack** — Ambiente nomeado em um projeto (dev / staging /
prod). Cada um pode ter suas próprias sobrescritas de infraestrutura.

**Stale-while-revalidate** — Estratégia de cache: servir dados expirados (stale) e atualizar
em segundo plano. As opções do `titan-cache` com esse nome são declaradas, mas não
consumidas pela sua implementação atual.

## T {#t}

**TTL** — Time-to-live. Usado para entradas de cache, registros de
sessão e heartbeats de discovery.

**`titan-X`** — Pacote oficial do workspace instalável separadamente (ex.:
`titan-auth`, `titan-cache`).

**Topology** (Topologia) — Declaração por processo de `expose` /
`access` controlando a malha de serviços entre processos.

**Transport** (Transporte) — Formato de transmissão. O Netron fala quatro: HTTP, WS, TCP,
Unix.

**Tutorial** — O passo a passo em 6 etapas.
→ [Tutorial](../tutorial)

## U {#u}

**Unix socket** — Mecanismo de IPC local. Plano de gerenciamento padrão do
daemon do Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** (Barra de uptime) — Visualização de 90 dias em verde/amarelo/vermelho por nó
no webapp.

## V {#v}

**`@Validate({ input: schema })`** — Decorator que executa um schema zod antes
do corpo do método. Entrada inválida lança `Errors.validation`.

**Viewer** — Menor papel de RBAC. Somente leitura: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log. Usado pelo `titan-telemetry-relay` para
buffering durável.

**Worker pool** — Grupo de processos multi-instância com balanceamento
de carga P2C; gerenciado pelo `titan-pm`.

## Z {#z}

**Zod** — Biblioteca de schemas. Usada em toda a plataforma para
validação, configuração e tipos de contrato. Reexportada de
`@omnitron-dev/titan/validation`.

**Zero codegen** — A propriedade característica da stack: nenhum código
gerado entre servidor e cliente; o compilador TypeScript é a única fonte
da verdade.

## Veja também {#see-also}

- [Referência de pacotes](./packages.md) — todos os pacotes npm
- [Arquitetura](../foundations/architecture.md) — o que se encaixa onde
- [Comparação](../comparison.md) — termos no contexto de alternativas
