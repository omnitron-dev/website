---
sidebar_position: 4
id: "pt-br/troubleshooting"
slug: "/pt-br/docs/troubleshooting"
title: "Perguntas frequentes + Solução de problemas"
description: "Dúvidas comuns e obstáculos frequentes em toda a stack."
locale: "pt-br"
canonicalId: "troubleshooting"
canonicalSha256: "1d66cc2830507be4"
---

# Perguntas frequentes + Solução de problemas {#faq-troubleshooting}

Para `E401`, versões de pacote ausentes, integridade do lockfile ou erro de idade mínima de lançamento, comece pelo [diagnóstico do registro](./getting-started/package-registry.md#troubleshooting).

As perguntas e os erros que surgem com mais frequência. As páginas
individuais de cada módulo têm uma seção "Antipadrões" — esta página reúne
os casos transversais.

## Perguntas frequentes {#faq}

### Por que decorators? {#why-decorators}

O Titan lê declarações de serviço, módulo e injeção a partir de decorators do TypeScript. Para a configuração publicada, habilite `experimentalDecorators` e `emitDecoratorMetadata` e importe `reflect-metadata` antes do bootstrap. Tokens explícitos identificam interfaces em tempo de execução. [Início rápido](./getting-started/quickstart.md) · [Injeção de dependências](./titan/di/overview.md)

### Por que um contêiner de DI próprio (Nexus)? {#why-a-custom-di-container-nexus}

O Nexus gerencia providers dentro do Titan. Um token identifica o que resolver, um provider descreve como construí-lo e o escopo controla por quanto tempo a instância vive. Um pool de banco de dados pode viver por todo o ciclo de vida da aplicação, enquanto um contexto de requisição pertence a uma única chamada. [Declarações de providers](./titan/di/providers.md) · [Escopos](./titan/di/scopes.md)

### Por que MessagePack em vez de JSON no transporte? {#why-messagepack-over-json-for-the-wire}

O protocolo binário do Netron usa MessagePack. Ambas as pontas devem concordar sobre os tipos de extensão quando um valor precisa de mais do que um número, string, objeto ou array simples. O Titan registra codecs para valores como `Date`, `Map` e `BigInt`. O tamanho codificado depende das mensagens reais. [Tipos de transporte e códigos de extensão](./titan/netron/serialization.md)

### Por que um único daemon, e não sidecars por aplicação? {#why-one-daemon-not-per-app-sidecars}

Cada nó expõe um único plano de controle para as aplicações registradas. A CLI e o Console usam o Netron para ler o status e solicitar operações de ciclo de vida. Com a execução residente, o owner mantém os processos da aplicação e o guardian supervisiona o backend. Isso permite que uma substituição do backend preserve as aplicações em execução. [Arquitetura ilustrada do nó](./omnitron/architecture.md) · [Substituição do backend](./omnitron/backend-handoff.md)

### Por que monorepo? {#why-monorepo}

O workspace permite que os mantenedores alterem juntos o contrato de um serviço, seu cliente e seus testes. Aplicações em repositórios separados podem publicar seus tipos compartilhados como um pacote. Qualquer uma das abordagens ainda exige um plano de compatibilidade quando o cliente e o servidor têm deploys independentes. [Estrutura do workspace](./foundations/monorepo.md)

### O Titan está pronto para produção? {#is-titan-production-ready}

Avalie os caminhos dos quais sua aplicação depende. Exercite inicialização, encerramento gracioso, falhas de dependências, migrações e recuperação sob carga representativa. O guia de prontidão lista as verificações, e a página de compatibilidade identifica os runtimes suportados. [Prontidão para produção](./deployment/production-readiness.md) · [Compatibilidade](./reference/compatibility.md)

### Por que não existe o módulo X? {#why-isnt-there-x-module}

O [mapa de módulos](./titan/modules/module-map.mdx) lista as integrações publicadas e suas responsabilidades. Para uma capacidade específica da aplicação, declare seus providers, dependências e ciclo de vida como um módulo Titan. [Como criar um módulo](./titan/modules-system/authoring-modules.md)

### Posso usar Bun ou Deno? {#can-i-use-bun-or-deno}

O daemon do Omnitron roda em Node.js. Alguns pacotes de biblioteca também testam APIs selecionadas no Bun e no Deno. Verifique o par pacote e runtime que sua aplicação importa. [Cobertura entre runtimes](./testing/cross-runtime.md) · [Compatibilidade](./reference/compatibility.md)

### Como funcionam os preços / o licenciamento? {#how-does-pricing--licensing-work}

O repositório público do Omnitron é licenciado sob a licença MIT. Sua licença define os termos para uso e distribuição do código. Hospedagem, domínios e quaisquer serviços externos que você habilitar têm custos separados. [Licença](https://github.com/omnitron-dev/omni/blob/v0.4.41/LICENSE)

### Quando NÃO devo usar esta stack? {#when-should-i-not-use-this-stack}

Escolha os pacotes de que seu projeto precisa. O Lumen pode publicar um site estático em um servidor web comum. O Xec pode executar uma única automação de forma independente. Um navegador pode chamar o Netron por meio de `netron-browser` sem React. O supervisor é relevante quando você quer um plano de controle persistente para processos e infraestrutura. [Casos de uso do Lumen](./lumen/use-cases.md) · [Modelos iniciais de projeto](./omnitron/projects.md#choose-a-project) · [Compatibilidade](./reference/compatibility.md)

## Solução de problemas {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

O contêiner não conseguiu encontrar um provider para o token `X`. Causas:

| Causa | Solução |
| ----- | ------- |
| Módulo não importado | Adicione-o a `imports: [...]` do módulo pai |
| Provider ausente | Adicione `{provide: TOKEN, useClass: ...}` a `providers: [...]` |
| Dependência circular | Inspecione o caminho de dependências e extraia o provider compartilhado ou introduza um limite explícito |
| Duas versões de `@omnitron-dev/titan` instaladas | `pnpm why @omnitron-dev/titan` — deve reportar uma única versão resolvida |
| Referência de módulo incorreta (por exemplo, importar a aplicação `Foo` quando o serviço está em `Bar`) | Use `app.resolve(TOKEN)` para inspecionar e, em seguida, rastreie as declarações |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Você vê isso ao iniciar uma aplicação no modo module-worker do Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Causa: a aplicação fixou uma versão diferente de `@omnitron-dev/titan`
em relação ao daemon, **ou** o workspace possui `node_modules` paralelos
resolvendo de forma diferente.

Solução: execute `pnpm dedupe` e depois `pnpm why @omnitron-dev/titan` — deve
retornar uma única versão resolvida. Caso contrário, alinhe os intervalos de
peer-dependency entre os pacotes.

### A aplicação inicializa, mas a primeira requisição trava {#app-boots-but-first-request-hangs}

Provavelmente um serviço pesado ainda não foi inicializado. Faça o eager-loading em
`afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Consulte [Boas práticas / Eager-loading de serviços pesados](./omnitron/best-practices.md#eager-loading-heavy-services).

### O watcher dispara constantemente em desenvolvimento {#watcher-fires-constantly-in-dev}

Primeiro identifique o watcher. Aplicações bootstrap usam o grafo de importações do esbuild;
aplicações baseadas em comandos usam o watcher do sistema de arquivos. Arquivos de teste, dependências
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
de pacotes externos de uma aplicação bootstrap. Consulte
[desenvolvimento com workspace compartilhado](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Pacote do workspace de código-fonte falha ao ler uma definição de bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Se um pacote que exporta código-fonte importa um módulo irmão `.js` que existe apenas como
TypeScript, o carregamento simples do Node não é suficiente. O leitor de definição precisa
compilar esse grafo do workspace com a mesma política do bundler da aplicação.
Decorators e propriedades de parâmetros também exigem compilação; apenas alterar
uma extensão de importação não resolve esse contrato.

Verifique o proprietário ativo, bem como o backend, com `omnitron backend status`.
Uma transferência de backend preserva o código carregado do proprietário. Verifique o caminho
de código-fonte de desenvolvimento em relação ao runtime exato do proprietário antes de iniciar cargas de trabalho; mantenha qualquer
substituição necessária do proprietário sob um plano concreto de pausa e rollback. Não
copie arquivos JavaScript para diretórios de código-fonte nem substitua por uma release fixa enquanto
afirma que a observação de código-fonte do backend está habilitada.

### "Daemon already running" {#daemon-already-running}

Execute `omnitron backend status` e `omnitron status` para identificar o backend em atendimento, seu proprietário e as aplicações em execução. Um identificador de processo por si só não consegue estabelecer a propriedade após uma reinicialização. Para uma atualização de runtime interrompida, inspecione o plano salvo com `omnitron runtime update status`; seu recibo identifica a ação de recuperação suportada. [Ciclo de vida do daemon](./omnitron/daemon.md) · [Atualizações de runtime](./omnitron/cli.md#local-runtime-updates)

### Oscilação de heartbeat / discovery {#heartbeat--discovery-flapping}

Identifique a camada que reportou a perda. `omnitron node check` testa a conexão do nó registrado. Uma aplicação usando Titan Discovery mantém seu próprio heartbeat e TTL em seu registro. Compare os intervalos reais de heartbeat, a latência do registro e o TTL configurado antes de alterar seus limites. [Guia de ajuste de TTL do Discovery](./titan/modules/discovery.mdx#ttl-tuning-guide)

### A compilação falha com "broken anchor" {#build-fails-with-broken-anchor}

Links Markdown do Lumen usam IDs de âncora de cabeçalho derivados
dos próprios cabeçalhos. Se você apontar para `#someAnchor`, mas o cabeçalho for
`## Some long heading`, a âncora será `#some-long-heading`.

Solução: corresponda ao slug gerado automaticamente. Execute a compilação; o aviso
mostra o caminho resolvido.

### Componente React re-renderiza com muita frequência {#react-component-re-renders-too-often}

Primeiro distinga uma renderização do React de uma requisição de rede usando o painel Network do navegador. O Netron React deriva a chave de cache a partir do serviço, do método e dos argumentos serializados. Um array recém-alocado contendo os mesmos valores ainda pode identificar a mesma consulta.

Se uma requisição se repetir, verifique a chave, remontagens do componente, `staleTime`, invalidação e configurações de refetch. Se a chave e a contagem de requisições estiverem estáveis, use o profiler do React para encontrar o estado ou a renderização do componente pai que mudou. [Cache de consultas e opções de refetch](./frontend/netron/caching.md#cache-key)

### TypeScript "Type X is not assignable to type Y" após alteração no servidor {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Compare os argumentos e o tipo de retorno do chamador com a nova declaração do serviço. Atualize o consumidor e seus testes de acordo com o contrato pretendido. Se clientes e servidores forem implantados separadamente, introduza uma transição compatível antes de exigir o novo formato. [Contratos de serviço](./titan/netron/services.md)

### "Maximum call stack exceeded" no middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware recursivo — normalmente um middleware chamando `next()`
que entra novamente no mesmo middleware (guarda esquecida, tentativa
infinita).

Solução: limite as tentativas e garanta que `next()` seja chamado exatamente uma vez por
invocação.

### Aplicação web exibe ChunkLoadError após o deploy {#webapp-shows-chunkloaderror-after-deploy}

HTML antigo armazenado em cache no navegador do usuário tenta buscar chunks JS excluídos.

Solução: capture `ChunkLoadError` no shell da aplicação (por exemplo, um listener global de
`error`/`unhandledrejection` ou um error boundary do React)
e recarregue a página uma vez por sessão para que o navegador busque o
novo HTML e o manifesto de chunks.

### "ECONNREFUSED" do Redis na inicialização em desenvolvimento {#redis-econnrefused-on-dev-boot}

O contêiner de infraestrutura não está ativo. Você pode:

- `omnitron up` (provisiona automaticamente a infraestrutura).
- `omnitron infra up` (apenas a infraestrutura).
- Verificar `omnitron infra status` (alias `ps`).

### Migração de banco de dados bloqueada {#database-migration-locked}

O executor não conseguiu adquirir seu bloqueio de migração. Verifique o deploy já em andamento e inspecione o status da migração para o mesmo banco de dados. No PostgreSQL, `pg_locks` identifica os detentores de advisory locks e `pg_stat_activity` identifica suas sessões. Advisory locks em nível de sessão são liberados quando a conexão detentora é encerrada. `pg_advisory_unlock_all()` afeta apenas a sessão que o chama.

Deixe a migração ativa terminar ou use o procedimento de recuperação do deploy proprietário. Assim que o detentor terminar, verifique o histórico de migrações e os checksums antes de tentar novamente. [Migrações do Omnitron](./omnitron/migrations.md) · [Advisory locks do PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

O endpoint de saúde leva mais tempo do que `health.timeout`
(padrão de 5 s).

Causas:
- A verificação faz uma consulta real ao banco de dados — deveria usar o resumo
  de saúde em cache.
- Um indicador trava — execute `omnitron health-check <app>` para obter o
  relatório detalhado por verificação e encontrar o indicador lento.

Solução: faça o pré-cache do resultado de saúde; defina timeouts por indicador.

### "JWT expired" logo após fazer login {#jwt-expired-but-i-just-signed-in}

Verifique o relógio do verificador em relação ao serviço emissor e compare as declarações de expiração e início de validade do token com a tolerância de skew configurada. Mantenha o token nas ferramentas confiáveis da aplicação. Corrija primeiro o desvio de relógio e, em seguida, revise o tempo de vida do token de acesso e o tratamento de renovação. [Emissão e rotação de tokens](./auth/token-issuance.md)

### Comando da CLI não retorna nada {#cli-command-returns-nothing}

Use `--json` para ver a saída bruta. A maioria dos comandos suprime a
saída se não houver nada a exibir.

```bash
omnitron --json status
```

### Pull request falha no CI em um teste não relacionado {#pull-request-fails-ci-on-unrelated-test}

Verifique se há estado compartilhado entre os testes. Culpados comuns:
- `vi.useFakeTimers()` não restaurado — vaza para o próximo teste.
- Estado de mock singleton — use `vi.clearAllMocks()` em `beforeEach`.
- Linha de banco de dados deixada por um teste sem rollback.
- Gravações no sistema de arquivos fora de `tmp/`.

Execute o teste que falhou isoladamente: `vitest run path/to/file.test.ts -t 'test name'`.

## Onde procurar em seguida {#where-to-look-next}

Se a pergunta acima não ajudou:

| Sintoma | Página |
| ------- | ------ |
| Problema específico de módulo | A página do módulo → seção "Anti-patterns" |
| Problema de RPC / wire | [Transportes do Netron](./frontend/netron/transports.md) + [erros](./frontend/netron/errors.md) |
| Problema de autenticação | [Autenticação e RBAC](./omnitron/auth-rbac.md) |
| Daemon não inicia | [Daemon](./omnitron/daemon.md) |
| Problema de teste | [Testes](./testing/index.md) |
| Lentidão / alto uso de CPU | [Observabilidade](./omnitron/observability.md) |
| Infraestrutura (Postgres/Redis) | [Infraestrutura](./omnitron/infrastructure.md) |
| Componente renderiza incorretamente | [Componentes do Prism](./frontend/prism/components.md) |
| Quer contribuir com uma correção | [Contribuindo](./community/contributing.md) |

## Veja também {#see-also}

- [Comparação](./comparison.md) — contexto sobre "por que esta stack"
- [Boas práticas](./omnitron/best-practices.md) — padrões que
  previnem a maioria dos problemas acima
- [Arquitetura](./foundations/architecture.md) — como as camadas se compõem
