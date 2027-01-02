---
sidebar_position: 4
id: "pt-br/troubleshooting"
slug: "/pt-br/docs/troubleshooting"
title: "Perguntas frequentes + Solução de problemas"
description: "Dúvidas comuns e obstáculos frequentes em toda a stack."
locale: "pt-br"
canonicalId: "troubleshooting"
canonicalSha256: "c2d91064f6c61db0"
---

# Perguntas frequentes + Solução de problemas {#faq-troubleshooting}

Para `E401`, versões de pacotes ausentes, erros de integridade do lockfile ou de idade mínima de lançamento, comece pelo [diagnóstico do registro](./getting-started/package-registry.md#troubleshooting).

As perguntas e os erros que surgem com mais frequência. As páginas de cada módulo
têm sua própria seção de "Antipadrões" — esta página reúne
os problemas transversais.

## Perguntas frequentes {#faq}

### Por que decorators? {#why-decorators}

O Titan lê declarações de serviço, módulo e injeção a partir de decorators do TypeScript. Para a configuração publicada, habilite `experimentalDecorators` e `emitDecoratorMetadata` e importe `reflect-metadata` antes da inicialização. Tokens explícitos identificam interfaces em tempo de execução. [Início rápido](./getting-started/quickstart.md) · [Injeção de dependências](./titan/di/overview.md)

### Por que um contêiner de DI personalizado (Nexus)? {#why-a-custom-di-container-nexus}

O Nexus gerencia os provedores dentro do Titan. Um token identifica o que resolver, um provedor descreve como construí-lo e o escopo controla por quanto tempo a instância vive. Um pool de banco de dados pode viver durante todo o ciclo de vida da aplicação, enquanto um contexto de requisição pertence a uma única chamada. [Declarações de provedores](./titan/di/providers.md) · [Escopos](./titan/di/scopes.md)

### Por que MessagePack em vez de JSON no protocolo de rede? {#why-messagepack-over-json-for-the-wire}

O protocolo binário do Netron usa MessagePack. Ambas as pontas precisam concordar sobre os tipos de extensão quando um valor exige mais do que um número, string, objeto ou array simples. O Titan registra codecs para valores como `Date`, `Map` e `BigInt`. O tamanho codificado depende das mensagens reais. [Tipos de transmissão e códigos de extensão](./titan/netron/serialization.md)

### Por que um único daemon e não sidecars por aplicação? {#why-one-daemon-not-per-app-sidecars}

Cada nó expõe um único plano de controle para as aplicações registradas. A CLI e o Console usam o Netron para ler o status e solicitar operações de ciclo de vida. Com a execução residente, o owner mantém os processos das aplicações e o guardian supervisiona o backend. Isso permite que a substituição do backend preserve as aplicações em execução. [Arquitetura ilustrada do nó](./omnitron/architecture.md) · [Substituição do backend](./omnitron/backend-handoff.md)

### Por que monorepo? {#why-monorepo}

O workspace permite que os mantenedores alterem um contrato de serviço, seu cliente e seus testes juntos. Aplicações em repositórios separados podem publicar seus tipos compartilhados como um pacote. Qualquer uma das organizações ainda precisa de um plano de compatibilidade quando o cliente e o servidor são implantados de forma independente. [Estrutura do workspace](./foundations/monorepo.md)

### O Titan está pronto para produção? {#is-titan-production-ready}

Avalie os fluxos dos quais a sua aplicação depende. Teste a inicialização, o encerramento gracioso, falhas de dependências, migrações e recuperação sob uma carga representativa. O guia de prontidão lista as verificações, e a página de compatibilidade identifica os runtimes suportados. [Prontidão para produção](./deployment/production-readiness.md) · [Compatibilidade](./reference/compatibility.md)

### Por que não existe o módulo X? {#why-isnt-there-x-module}

O [mapa de módulos](./titan/modules/module-map.mdx) lista as integrações publicadas e suas responsabilidades. Para uma funcionalidade específica da aplicação, declare seus provedores, dependências e ciclo de vida como um módulo do Titan. [Criar um módulo](./titan/modules-system/authoring-modules.md)

### Posso usar Bun ou Deno? {#can-i-use-bun-or-deno}

O daemon do Omnitron roda em Node.js. Alguns pacotes de biblioteca também testam APIs selecionadas no Bun e no Deno. Verifique a combinação de pacote e runtime que a sua aplicação importa. [Cobertura entre runtimes](./testing/cross-runtime.md) · [Compatibilidade](./reference/compatibility.md)

### Como funcionam os preços e o licenciamento? {#how-does-pricing--licensing-work}

O repositório público do Omnitron é licenciado sob a licença MIT. A licença estabelece os termos para usar e distribuir o código. Hospedagem, domínios e quaisquer serviços externos que você habilitar são custos separados. [Licença](https://github.com/omnitron-dev/omni/blob/v0.4.51/LICENSE)

### Quando NÃO devo usar esta stack? {#when-should-i-not-use-this-stack}

Escolha os pacotes de que o seu projeto precisa. O Lumen pode publicar um site estático em uma hospedagem web comum. O Xec pode executar uma única automação de forma independente. Um navegador pode chamar o Netron via `netron-browser` sem React. O supervisor é relevante quando você precisa de um plano de controle persistente para processos e infraestrutura. [Casos de uso do Lumen](./lumen/use-cases.md) · [Modelos de projeto](./omnitron/projects.md#choose-a-project) · [Compatibilidade](./reference/compatibility.md)

## Solução de problemas {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

O contêiner não conseguiu encontrar um provedor para o token `X`. Causas:

| Causa | Solução |
| ----- | ------- |
| Módulo não importado | Adicione-o a `imports: [...]` do módulo pai |
| Provedor ausente | Adicione `{provide: TOKEN, useClass: ...}` a `providers: [...]` |
| Dependência circular | Inspecione o caminho de dependências e extraia o provedor compartilhado ou introduza um limite explícito |
| Duas versões de `@omnitron-dev/titan` instaladas | `pnpm why @omnitron-dev/titan` — deve relatar uma única versão resolvida |
| Referência de módulo incorreta (por exemplo, importar o app `Foo` quando o serviço está em `Bar`) | Use `app.resolve(TOKEN)` para inspecionar e, em seguida, rastreie as declarações |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Você vê este erro ao iniciar um aplicativo no modo
module-worker do Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Causa: o aplicativo fixou uma versão diferente de `@omnitron-dev/titan`
em relação ao daemon, **ou** o workspace possui `node_modules`
paralelos resolvendo de forma diferente.

Solução: execute `pnpm dedupe` e depois `pnpm why @omnitron-dev/titan` — deve
retornar uma única versão resolvida. Caso contrário, alinhe os intervalos de
peer-dependency entre os pacotes.

### O aplicativo inicializa, mas a primeira requisição trava {#app-boots-but-first-request-hangs}

Provavelmente um serviço pesado ainda não foi inicializado. Faça o carregamento antecipado em
`afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Consulte [Boas práticas / Carregamento antecipado de serviços pesados](./omnitron/best-practices.md#eager-loading-heavy-services).

### O watcher dispara constantemente em dev {#watcher-fires-constantly-in-dev}

Primeiro identifique o watcher. Aplicativos bootstrap usam o grafo de importação do esbuild;
aplicativos baseados em comandos usam o watcher do sistema de arquivos. Arquivos de teste, dependências
e diretórios de saída gerados são ignorados pelo watcher do sistema de arquivos por
padrão, incluindo `node_modules`, `dist`, `.turbo`, `coverage` e `.next`.

Exclusões adicionais são **segmentos de caminho**, não expressões glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Não use `**/dist/**`: não é um segmento correspondente. Inspecione o caminho alterado no
log e remova um watcher redundante em vez de observar a saída gerada
de pacotes externos de um aplicativo bootstrap. Consulte
[desenvolvimento em workspace compartilhado](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Pacote de código-fonte do workspace falha ao ler uma definição de bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Se um pacote que exporta código-fonte importa um módulo `.js` irmão que existe apenas como
TypeScript, o carregamento simples em Node é insuficiente. O leitor de definições precisa
compilar esse grafo de workspace com a mesma política do bundler do aplicativo.
Decorators e propriedades de parâmetro também exigem compilação; apenas alterar
uma extensão de importação não resolve esse contrato.

Verifique o proprietário ativo bem como o backend com `omnitron backend status`.
Uma transferência de backend preserva o código carregado do proprietário. Verifique o caminho
do código-fonte de desenvolvimento em relação ao runtime exato do proprietário antes de iniciar cargas de trabalho; mantenha qualquer
substituição necessária do proprietário protegida por um plano concreto de pausa e rollback. Não
copie arquivos JavaScript para diretórios de código-fonte nem substitua por uma release fixa enquanto
afirma que a observação de código-fonte do backend está habilitada.

### "Daemon already running" {#daemon-already-running}

Execute `omnitron backend status` e `omnitron status` para identificar o backend em execução, seu proprietário e os aplicativos ativos. Um identificador de processo por si só não pode estabelecer a propriedade após uma reinicialização. Para uma atualização de runtime interrompida, inspecione o plano salvo com `omnitron runtime update status`; seu recibo identifica a ação de recuperação suportada. [Ciclo de vida do daemon](./omnitron/daemon.md) · [Atualizações de runtime](./omnitron/cli.md#local-runtime-updates)

### Oscilação (flapping) de heartbeat / discovery {#heartbeat--discovery-flapping}

Identifique a camada que relatou a perda. `omnitron node check` testa a conexão do nó registrado. Um aplicativo usando Titan Discovery mantém seu próprio heartbeat e TTL em seu registro. Compare os intervalos reais de heartbeat, a latência do registro e o TTL configurado antes de alterar seus limites. [Ajuste de TTL do Discovery](./titan/modules/discovery.mdx#ttl-tuning-guide)

### O build falha com "broken anchor" {#build-fails-with-broken-anchor}

Links Markdown do Lumen usam IDs de âncora de cabeçalho derivados
dos próprios cabeçalhos. Se você apontar para `#someAnchor`, mas o cabeçalho for
`## Some long heading`, a âncora será `#some-long-heading`.

Solução: corresponda ao slug gerado automaticamente. Execute o build; o aviso
mostra o caminho resolvido.

### Componente React re-renderiza com muita frequência {#react-component-re-renders-too-often}

Primeiro diferencie uma renderização do React de uma requisição de rede usando o painel Network do navegador. O Netron React deriva a chave de cache a partir do serviço, do método e dos argumentos serializados. Um array recém-alocado contendo os mesmos valores ainda pode identificar a mesma consulta.

Se uma requisição se repetir, verifique a chave, remontagens de componente, `staleTime`, invalidação e configurações de refetch. Se a chave e a contagem de requisições estiverem estáveis, use o React profiler para encontrar o estado ou a renderização do componente pai que mudou. [Cache de consultas e opções de refetch](./frontend/netron/caching.md#cache-key)

### TypeScript "Type X is not assignable to type Y" após alteração no servidor {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Compare os argumentos e o tipo de retorno do chamador com a nova declaração do serviço. Atualize o consumidor e seus testes de acordo com o contrato pretendido. Se clientes e servidores forem implantados separadamente, introduza uma transição compatível antes de exigir o novo formato. [Contratos de serviço](./titan/netron/services.md)

### "Maximum call stack exceeded" em middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware recursivo — geralmente um middleware chamando `next()`
que entra novamente no mesmo middleware (guarda esquecida, nova tentativa
infinita).

Solução: limite as novas tentativas e garanta que `next()` seja chamado exatamente uma vez por
invocação.

### Aplicativo web exibe ChunkLoadError após deploy {#webapp-shows-chunkloaderror-after-deploy}

HTML antigo em cache no navegador de um usuário tenta buscar chunks JS excluídos do
build anterior.

Soluções (combine ambas):
1. **Mantenha os chunks com hash anteriores online entre releases:** leve os ativos
   do build anterior adiante para o pool imutável de ativos estáticos do host via
   `omnitron --json fleet publish-assets` (ou `carryPreviousBuildForward` /
   `publishLocalAssets` — consulte [Pools imutáveis de ativos estáticos](./omnitron/releases.md#immutable-static-asset-pools)),
   e sirva um `404` real com `Cache-Control: no-store` para ativos ausentes em vez
   de um fallback HTML de SPA.
2. **Recupere-se de forma limpa no navegador:** use `useUpdateMonitor` /
   `isChunkLoadError` do Prism (ou um listener global de `error`/`unhandledrejection`) para
   recarregar a página uma vez por sessão quando um bundle ativo for substituído.

### Ingress do host preso em `recoveryPending` ou conflito de geração {#host-ingress-recovery-pending}

Um comando `omnitron infra ingress configure`, `apply`, `restore`,
`rollback-takeover` ou `remove` interrompido deixa um diário de publicação durável, ou
outro operador avançou a geração do ingress do host antes da execução do seu `apply`.

- Inspecione o estado primeiro: `omnitron --json infra ingress status` (`generation`,
  `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Se `recoveryPending` for verdadeiro após uma falha ou recarregamento mal-sucedido, reconcilie
  explicitamente o diário com `omnitron --json infra ingress recover` antes de
  tentar qualquer implantação novamente.
- Em caso de conflito de geração, releia o status, execute novamente `infra ingress validate` com
  o novo `expectedGeneration` e aplique apenas o manifesto do seu proprietário `(project, stack, app)`.
  Consulte [Ingress público de propriedade do host](./omnitron/infrastructure.md#host-owned-public-ingress).

### Atualização de backend ou recarregamento de gateway local bloqueado após interrupção {#backend-upgrade-recovery}

- Se um backend candidato falhou após publicar seu certificado ou encerrou
  sob uma retenção `unconfirmed`, inspecione o plano de recuperação com
  `omnitron backend installation --recovery` e
  `omnitron backend recover <checkpoint> --certified-candidate --check` (ou
  `omnitron backend recover --current-state --check`) e, em seguida, aplique apenas o
  resumo de revisão correspondente (`--review <digest>`). Consulte
  [Transferência de backend](./omnitron/backend-handoff.md).
- Se uma reinicialização local do Docker quebrou a fiação de upstream do gateway em um
  checkout inalterado, visualize a recuperação com `omnitron stack revalidate <project> <stack> --checkout-restart`
  e aplique o resumo de revisão correspondente (`--review <sha256>`). Ao aplicar também
  uma alteração em `lua/*.lua` entre dois SHAs Git completos distintos, visualize
  com `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`
  e aplique com `--review <sha256>`.

### Redis "ECONNREFUSED" na inicialização em dev {#redis-econnrefused-on-dev-boot}

O contêiner de infraestrutura não está em execução. Execute uma das opções:

- `omnitron up` (provisiona automaticamente a infraestrutura).
- `omnitron infra up` (apenas a infraestrutura).
- Verifique `omnitron infra status` (alias `ps`).

### Migração de banco de dados bloqueada {#database-migration-locked}

O executor não conseguiu adquirir seu bloqueio de migração. Verifique a implantação já em andamento e inspecione o status da migração para o mesmo banco de dados. No PostgreSQL, `pg_locks` identifica os detentores de bloqueios consultivos (advisory locks) e `pg_stat_activity` identifica suas sessões. Bloqueios consultivos em nível de sessão são liberados quando a conexão detentora é encerrada. `pg_advisory_unlock_all()` afeta apenas a sessão que o chama.

Aguarde a conclusão da migração ativa ou use o procedimento de recuperação da implantação proprietária. Assim que o detentor terminar, verifique o histórico de migrações e os checksums antes de tentar novamente. [Migrações do Omnitron](./omnitron/migrations.md) · [Bloqueios consultivos do PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

O endpoint de saúde leva mais tempo do que `health.timeout`
(padrão de 5 s).

Causas:
- A sonda faz uma consulta real ao banco de dados — deveria usar o resumo de saúde
  em cache.
- Um indicador trava — execute `omnitron health-check <app>` para obter o
  relatório detalhado por sonda e encontrar o indicador lento.

Solução: armazene previamente o resultado de saúde em cache; defina timeouts por indicador.

### "JWT expired", mas acabei de entrar {#jwt-expired-but-i-just-signed-in}

Verifique o relógio do verificador em relação ao serviço emissor e compare as declarações de expiração e início de validade do token com a tolerância de desvio configurada. Mantenha o token nas ferramentas confiáveis do aplicativo. Corrija o desvio de relógio primeiro e depois revise o tempo de vida do token de acesso e o tratamento de renovação. [Emissão e rotação de tokens](./auth/token-issuance.md)

### Comando da CLI não retorna nada {#cli-command-returns-nothing}

Use `--json` para ver a saída bruta. A maioria dos comandos suprime
a saída se não houver nada para exibir.

```bash
omnitron --json status
```

### Pull request falha na CI em um teste não relacionado {#pull-request-fails-ci-on-unrelated-test}

Verifique se há estado compartilhado entre os testes. Culpados comuns:
- `vi.useFakeTimers()` não restaurado — vaza para o próximo teste.
- Estado de mock singleton — `vi.clearAllMocks()` em `beforeEach`.
- Linha no banco de dados deixada por um teste sem rollback.
- Escritas no sistema de arquivos fora de `tmp/`.

Execute o teste com falha isoladamente: `vitest run path/to/file.test.ts -t 'test name'`.

## Para onde ir a seguir {#where-to-look-next}

Se a pergunta acima não ajudou:

| Sintoma | Página |
| ------- | ------ |
| Problema específico de módulo | A página do módulo → seção "Anti-patterns" |
| Problema de RPC / rede | [Transportes do Netron](./frontend/netron/transports.md) + [erros](./frontend/netron/errors.md) |
| Problema de autenticação | [Autenticação e RBAC](./omnitron/auth-rbac.md) |
| O daemon não inicia | [Daemon](./omnitron/daemon.md) |
| Problema de teste | [Testes](./testing/index.md) |
| Lentidão / alto uso de CPU | [Observabilidade](./omnitron/observability.md) |
| Infraestrutura (Postgres/Redis) | [Infraestrutura](./omnitron/infrastructure.md) |
| Componente renderiza incorretamente | [Componentes do Prism](./frontend/prism/components.md) |
| Quer contribuir com uma correção | [Contribuindo](./community/contributing.md) |

## Veja também {#see-also}

- [Comparação](./comparison.md) — contexto para "por que esta stack"
- [Boas práticas](./omnitron/best-practices.md) — padrões que
  previnem a maioria dos problemas acima
- [Arquitetura](./foundations/architecture.md) — como as camadas se compõem
