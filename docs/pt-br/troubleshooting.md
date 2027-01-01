---
sidebar_position: 4
id: "pt-br/troubleshooting"
slug: "/pt-br/docs/troubleshooting"
title: "Perguntas frequentes + Solução de problemas"
description: "Dúvidas comuns e obstáculos frequentes em toda a stack."
locale: "pt-br"
canonicalId: "troubleshooting"
canonicalSha256: "bbb794b5c7288622"
---

# Perguntas frequentes + Solução de problemas {#faq-troubleshooting}

Para erros `E401`, versões de pacotes ausentes, integridade de lockfile ou erro de idade mínima de lançamento, comece pelo [diagnóstico do registro](./getting-started/package-registry.md#troubleshooting).

As dúvidas e os erros que surgem com mais frequência. Cada página de módulo
tem uma seção de "Antipadrões" — esta página reúne
os casos transversais.

## Perguntas frequentes {#faq}

### Por que usar decorators? {#why-decorators}

O Titan lê declarações de serviço, módulo e injeção a partir de decorators do TypeScript. Para a configuração publicada, habilite `experimentalDecorators` e `emitDecoratorMetadata` e importe `reflect-metadata` antes da inicialização. Tokens explícitos identificam interfaces em tempo de execução. [Início rápido](./getting-started/quickstart.md) · [Injeção de dependência](./titan/di/overview.md)

### Por que um contêiner de DI próprio (Nexus)? {#why-a-custom-di-container-nexus}

O Nexus gerencia provedores dentro do Titan. Um token identifica o que resolver, um provedor descreve como construí-lo e o escopo controla por quanto tempo a instância vive. Um pool de banco de dados pode viver durante todo o ciclo de vida da aplicação, enquanto um contexto de requisição pertence a uma única chamada. [Declarações de provedores](./titan/di/providers.md) · [Escopos](./titan/di/scopes.md)

### Por que MessagePack em vez de JSON no protocolo de rede? {#why-messagepack-over-json-for-the-wire}

O protocolo binário do Netron usa MessagePack. Ambas as pontas precisam concordar sobre os tipos de extensão quando um valor exige mais do que um número, string, objeto ou array simples. O Titan registra codecs para valores como `Date`, `Map` e `BigInt`. O tamanho codificado depende das mensagens reais. [Tipos de transmissão e códigos de extensão](./titan/netron/serialization.md)

### Por que um único daemon e não sidecars por aplicação? {#why-one-daemon-not-per-app-sidecars}

Cada nó expõe um único plano de controle para as aplicações registradas. A CLI e o Console usam o Netron para ler o status e solicitar operações de ciclo de vida. Com a execução residente, o owner mantém os processos da aplicação e o guardian supervisiona o backend. Isso permite que uma substituição de backend preserve as aplicações em execução. [Arquitetura ilustrada do nó](./omnitron/architecture.md) · [Substituição de backend](./omnitron/backend-handoff.md)

### Por que monorepo? {#why-monorepo}

O workspace permite que os mantenedores alterem um contrato de serviço, seu cliente e seus testes em conjunto. Aplicações em repositórios separados podem publicar seus tipos compartilhados como um pacote. Qualquer um dos formatos ainda precisa de um plano de compatibilidade quando cliente e servidor são implantados de forma independente. [Estrutura do workspace](./foundations/monorepo.md)

### O Titan está pronto para produção? {#is-titan-production-ready}

Avalie os caminhos dos quais sua aplicação depende. Exercite inicialização, encerramento gracioso, falhas de dependências, migrações e recuperação sob carga representativa. O guia de prontidão lista as verificações, e a página de compatibilidade identifica os runtimes suportados. [Prontidão para produção](./deployment/production-readiness.md) · [Compatibilidade](./reference/compatibility.md)

### Por que não existe o módulo X? {#why-isnt-there-x-module}

O [mapa de módulos](./titan/modules/module-map.mdx) lista as integrações publicadas e suas responsabilidades. Para uma capacidade específica da aplicação, declare seus provedores, dependências e ciclo de vida como um módulo do Titan. [Criando um módulo](./titan/modules-system/authoring-modules.md)

### Posso usar Bun ou Deno? {#can-i-use-bun-or-deno}

O daemon do Omnitron roda no Node.js. Alguns pacotes de biblioteca também testam APIs selecionadas no Bun e no Deno. Verifique o par pacote e runtime que sua aplicação importa. [Cobertura entre runtimes](./testing/cross-runtime.md) · [Compatibilidade](./reference/compatibility.md)

### Como funciona o licenciamento / preço? {#how-does-pricing--licensing-work}

O repositório público do Omnitron é licenciado sob a licença MIT. Sua licença define os termos para uso e distribuição do código. Hospedagem, domínios e quaisquer serviços externos que você habilitar são custos separados. [Licença](https://github.com/omnitron-dev/omni/blob/v0.4.45/LICENSE)

### Quando NÃO devo usar esta stack? {#when-should-i-not-use-this-stack}

Escolha os pacotes de que seu projeto precisa. O Lumen pode publicar um site estático em uma hospedagem web comum. O Xec pode executar uma única automação de forma independente. Um navegador pode chamar o Netron por meio do `netron-browser` sem React. O supervisor é relevante quando você deseja um plano de controle persistente para processos e infraestrutura. [Casos de uso do Lumen](./lumen/use-cases.md) · [Modelos iniciais de projeto](./omnitron/projects.md#choose-a-project) · [Compatibilidade](./reference/compatibility.md)

## Solução de problemas {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

O contêiner não conseguiu encontrar um provedor para o token `X`. Causas:

| Causa | Correção |
| ----- | -------- |
| Módulo não importado | Adicione-o a `imports: [...]` do módulo pai |
| Provedor ausente | Adicione `{provide: TOKEN, useClass: ...}` a `providers: [...]` |
| Dependência circular | Inspecione o caminho de dependências e extraia o provedor compartilhado ou introduza um limite explícito |
| Duas versões de `@omnitron-dev/titan` instaladas | `pnpm why @omnitron-dev/titan` — deve reportar uma única versão resolvida |
| Referência de módulo incorreta (por exemplo, importar o app `Foo` quando o serviço está em `Bar`) | Use `app.resolve(TOKEN)` para inspecionar e, em seguida, rastreie as declarações |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Você vê isso ao iniciar uma aplicação no modo module-worker do Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Causa: a aplicação fixou uma versão diferente de `@omnitron-dev/titan` em relação ao daemon, **ou** o workspace possui `node_modules` paralelos resolvendo de forma diferente.

Correção: execute `pnpm dedupe` e depois `pnpm why @omnitron-dev/titan` — deve retornar uma única versão resolvida. Caso contrário, alinhe os intervalos de `peerDependencies` entre os pacotes.

### A aplicação inicia, mas a primeira requisição trava {#app-boots-but-first-request-hangs}

Provavelmente um serviço pesado ainda não foi inicializado. Faça o carregamento antecipado em `afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Veja [Boas práticas / Carregamento antecipado de serviços pesados](./omnitron/best-practices.md#eager-loading-heavy-services).

### O watcher dispara constantemente em dev {#watcher-fires-constantly-in-dev}

Primeiro identifique o watcher. Aplicações bootstrap usam o grafo de importações do esbuild; aplicações baseadas em comandos usam o watcher do sistema de arquivos. Arquivos de teste, dependências e diretórios de saída gerados são ignorados por padrão pelo watcher do sistema de arquivos, incluindo `node_modules`, `dist`, `.turbo`, `coverage` e `.next`.

Exclusões adicionais são **segmentos de caminho**, e não expressões glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Não use `**/dist/**`: esse não é um segmento correspondente. Inspecione o caminho alterado no log e remova o watcher redundante em vez de observar saídas geradas de pacotes externos de uma aplicação bootstrap. Veja [desenvolvimento em workspace compartilhado](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Pacote de workspace com código-fonte falha ao ler uma definição de bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Se um pacote que exporta código-fonte importa um módulo `.js` irmão que existe apenas como TypeScript, o carregamento simples via Node não é suficiente. O leitor de definições deve compilar esse grafo de workspace com a mesma política do bundler da aplicação. Decorators e propriedades de parâmetro também exigem compilação; apenas alterar uma extensão de importação não resolve esse contrato.

Verifique o proprietário ativo bem como o backend com `omnitron backend status`. Uma transferência de backend preserva o código carregado pelo proprietário. Verifique o caminho do código-fonte de desenvolvimento em relação ao runtime exato do proprietário antes de iniciar cargas de trabalho; mantenha qualquer substituição necessária do proprietário protegida por um plano concreto de pausa e rollback. Não copie arquivos JavaScript para diretórios de código-fonte nem substitua por uma release fixa enquanto afirma que a observação de código-fonte do backend está ativada.

### "Daemon already running" {#daemon-already-running}

Execute `omnitron backend status` e `omnitron status` para identificar o backend em execução, seu proprietário e as aplicações em execução. Um identificador de processo sozinho não pode estabelecer a propriedade após uma reinicialização. Para uma atualização de runtime interrompida, inspecione o plano salvo com `omnitron runtime update status`; seu recibo identifica a ação de recuperação suportada. [Ciclo de vida do daemon](./omnitron/daemon.md) · [Atualizações de runtime](./omnitron/cli.md#local-runtime-updates)

### Oscilação de heartbeat / discovery {#heartbeat--discovery-flapping}

Identifique a camada que reportou a perda. `omnitron node check` testa a conexão do nó registrado. Uma aplicação usando Titan Discovery mantém seu próprio heartbeat e TTL em seu registro. Compare os intervalos reais de heartbeat, a latência do registro e o TTL configurado antes de alterar seus limites. [Ajuste de TTL do Discovery](./titan/modules/discovery.mdx#ttl-tuning-guide)

### O build falha com "broken anchor" {#build-fails-with-broken-anchor}

Os links Markdown do Lumen usam IDs de âncora derivados dos títulos. Se você criar um link para `#someAnchor`, mas o título for `## Some long heading`, a âncora será `#some-long-heading`.

Correção: utilize exatamente o slug gerado automaticamente. Execute o build; o aviso mostra o caminho resolvido.

### O componente React renderiza novamente com muita frequência {#react-component-re-renders-too-often}

Primeiro distinga uma renderização do React de uma requisição de rede usando o painel Network do navegador. O Netron React deriva a chave de cache a partir do serviço, do método e dos argumentos serializados. Um array recém-alocado contendo os mesmos valores ainda pode identificar a mesma query.

Se uma requisição se repetir, verifique a chave, remontagens do componente, `staleTime` e as configurações de invalidação e refetch. Se a chave e a contagem de requisições estiverem estáveis, use o React Profiler para encontrar o estado ou a renderização do componente pai que mudou. [Cache de queries e opções de refetch](./frontend/netron/caching.md#cache-key)

### Erro do TypeScript "Type X is not assignable to type Y" após alteração no servidor {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Compare os argumentos e o tipo de retorno do chamador com a nova declaração do serviço. Atualize o consumidor e seus testes de acordo com o contrato pretendido. Se clientes e servidores forem implantados separadamente, introduza uma transição compatível antes de exigir o novo formato. [Contratos de serviço](./titan/netron/services.md)

### "Maximum call stack exceeded" em middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware recursivo — geralmente um middleware chamando `next()` que entra novamente no mesmo middleware (guarda esquecida, repetição infinita).

Correção: limite as novas tentativas e garanta que `next()` seja chamado exatamente uma vez por invocação.

### A aplicação web exibe ChunkLoadError após o deploy {#webapp-shows-chunkloaderror-after-deploy}

HTML antigo em cache no navegador de um usuário tenta buscar chunks JS excluídos do build anterior.

Correções (combine ambas):
1. **Mantenha os chunks com hash anteriores online entre releases:** leve os ativos do build anterior adiante para o pool imutável de ativos estáticos do host via `omnitron --json fleet publish-assets` (ou `carryPreviousBuildForward` / `publishLocalAssets` — veja [Pools imutáveis de ativos estáticos](./omnitron/releases.md#immutable-static-asset-pools)), e sirva um `404` real com `Cache-Control: no-store` para ativos ausentes em vez de um fallback HTML da SPA.
2. **Recupere de forma limpa no navegador:** use `useUpdateMonitor` / `isChunkLoadError` do Prism (ou um listener global de `error`/`unhandledrejection`) para recarregar a página uma vez por sessão quando um bundle ativo for substituído.

### Ingress do host travado em `recoveryPending` ou conflito de geração {#host-ingress-recovery-pending}

Um `omnitron infra ingress apply`, `remove` ou `takeover` interrompido deixa um diário de publicação durável, ou outro operador avançou a geração do ingress do host antes da execução do seu `apply`.

- Inspecione o estado primeiro: `omnitron --json infra ingress status` (`generation`, `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Se `recoveryPending` for verdadeiro após uma falha ou recarregamento malsucedido, reconcilie explicitamente o diário com `omnitron --json infra ingress recover` antes de tentar novamente qualquer implantação.
- Em caso de conflito de geração, leia novamente o status, execute `infra ingress validate` novamente com o novo `expectedGeneration` e aplique apenas o seu manifesto de proprietário `(project, stack, app)`. Veja [Ingress público gerenciado pelo host](./omnitron/infrastructure.md#host-owned-public-ingress).

### Atualização de backend ou recarregamento local do gateway bloqueado após interrupção {#backend-upgrade-recovery}

- Se um backend candidato falhou após publicar seu certificado ou encerrou sob uma retenção `unconfirmed`, inspecione o plano de recuperação com `omnitron backend installation --recovery` e `omnitron backend recover <checkpoint> --certified-candidate --check` (ou `omnitron backend recover --current-state --check`), e então aplique apenas o digest de revisão correspondente (`--review <digest>`). Veja [Transferência de backend](./omnitron/backend-handoff.md).
- Se uma reinicialização local do Docker quebrou a fiação de upstream do gateway, verifique e recarregue com `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`.

### Erro "ECONNREFUSED" do Redis na inicialização em dev {#redis-econnrefused-on-dev-boot}

O contêiner de infraestrutura não está ativo. Escolha uma das opções:

- `omnitron up` (provisiona a infraestrutura automaticamente).
- `omnitron infra up` (apenas a infraestrutura).
- Verifique com `omnitron infra status` (alias `ps`).

### Migração de banco de dados bloqueada {#database-migration-locked}

O executor não conseguiu adquirir seu lock de migração. Verifique a implantação que já está em andamento e inspecione o status da migração para o mesmo banco de dados. No PostgreSQL, `pg_locks` identifica os detentores de advisory locks e `pg_stat_activity` identifica suas sessões. Advisory locks em nível de sessão são liberados quando a conexão detentora é encerrada. `pg_advisory_unlock_all()` afeta apenas a sessão que o chama.

Deixe a migração ativa terminar ou use o procedimento de recuperação da implantação proprietária. Assim que o detentor terminar, verifique o histórico de migrações e os checksums antes de tentar novamente. [Migrações do Omnitron](./omnitron/migrations.md) · [Advisory locks do PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

O endpoint de saúde leva mais tempo do que `health.timeout` (padrão de 5 s).

Causas:
- A sonda faz uma consulta real ao banco de dados — deveria usar o resumo de saúde em cache.
- Um indicador está travado — execute `omnitron health-check <app>` para obter o relatório detalhado por sonda e encontrar o indicador lento.

Correção: faça o pré-cache do resultado de saúde; defina timeouts por indicador.

### "JWT expired", mas acabei de fazer login {#jwt-expired-but-i-just-signed-in}

Verifique o relógio do verificador em relação ao serviço emissor e compare as claims de expiração e início de validade do token com a tolerância de desvio configurada. Mantenha o token nas ferramentas confiáveis da aplicação. Corrija primeiro o desvio de relógio e, em seguida, revise o tempo de vida do token de acesso e o tratamento de renovação. [Emissão e rotação de tokens](./auth/token-issuance.md)

### O comando da CLI não retorna nada {#cli-command-returns-nothing}

Use `--json` para ver a saída bruta. A maioria dos comandos suprime a saída se não houver nada para exibir.

```bash
omnitron --json status
```

### O pull request falha no CI em um teste não relacionado {#pull-request-fails-ci-on-unrelated-test}

Verifique se há estado compartilhado entre os testes. Culpados comuns:
- `vi.useFakeTimers()` não restaurado — vaza para o próximo teste.
- Estado de mock singleton — use `vi.clearAllMocks()` no `beforeEach`.
- Linha de banco de dados deixada por um teste sem rollback.
- Escritas no sistema de arquivos fora de `tmp/`.

Execute o teste com falha isoladamente: `vitest run path/to/file.test.ts -t 'test name'`.

## Onde procurar a seguir {#where-to-look-next}

Se a pergunta acima não ajudou:

| Sintoma | Página |
| ------- | ------ |
| Problema específico de módulo | A página do módulo → seção "Anti-patterns" |
| Problema de RPC / rede | [Transportes do Netron](./frontend/netron/transports.md) + [erros](./frontend/netron/errors.md) |
| Problema de autenticação | [Autenticação e RBAC](./omnitron/auth-rbac.md) |
| Daemon não inicia | [Daemon](./omnitron/daemon.md) |
| Problema de teste | [Testes](./testing/index.md) |
| Lentidão / uso elevado de CPU | [Observabilidade](./omnitron/observability.md) |
| Infraestrutura (Postgres/Redis) | [Infraestrutura](./omnitron/infrastructure.md) |
| Componente renderiza incorretamente | [Componentes do Prism](./frontend/prism/components.md) |
| Quer contribuir com uma correção | [Contribuindo](./community/contributing.md) |

## Veja também {#see-also}

- [Comparação](./comparison.md) — contexto para "por que esta stack"
- [Boas práticas](./omnitron/best-practices.md) — padrões que evitam a maioria dos problemas acima
- [Arquitetura](./foundations/architecture.md) — como as camadas se compõem
