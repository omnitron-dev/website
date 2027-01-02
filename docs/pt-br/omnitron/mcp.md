---
sidebar_position: 15
id: "pt-br/omnitron/mcp"
slug: "/pt-br/docs/omnitron/mcp"
title: "MCP + Base de conhecimento"
description: "Integração de agentes de IA via Model Context Protocol — base de conhecimento + ferramentas de gerenciamento."
locale: "pt-br"
canonicalId: "omnitron/mcp"
canonicalSha256: "5171d08a67d3d47d"
---

# MCP + base de conhecimento {#mcp-knowledge-base}

O Omnitron inclui um servidor Model Context Protocol que expõe
**duas superfícies** para agentes de IA (Claude, assistentes de IDE, bots de CI,
agentes de revisão de código):

1. **Base de conhecimento** — busca semântica + busca de texto completo em toda a
   base de código, além de acesso estruturado a superfícies de API, módulos,
   padrões e armadilhas conhecidas (gotchas).
2. **Plano de gerenciamento** — apps, infraestrutura, monitoramento, segredos,
   backups, implantações e pipelines por meio do catálogo de ferramentas MCP implementado. Operações exclusivas da CLI permanecem exclusivas da CLI.

Verificado com base em `apps/omnitron/src/mcp/` e
`apps/omnitron/src/commands/kb.ts`.

O servidor de gerenciamento stdio atual conecta-se por meio do socket Unix administrativo do proprietário do daemon. Ele é adequado apenas para um host de agente local confiável. Filtrar ferramentas visíveis nesse host não equivale a delegação no lado do servidor. Consulte [Agentes e operações delegadas](./agents.md) antes de incorporar um agente em um Console multiusuário.

## Iniciando o servidor {#starting-the-server}

```bash
omnitron kb mcp
```

É isso. O servidor é executado em stdio (o formato de transmissão do MCP) e
permanece ativo até que o cliente feche o fluxo. A configuração do host do agente
normalmente o conecta assim:

```jsonc
{
  "mcpServers": {
    "omnitron": {
      "command": "omnitron",
      "args":    ["kb", "mcp"]
    }
  }
}
```

A configuração exata varia conforme o host (Claude Desktop, plugins de IDE,
agentes personalizados).

## O que o agente vê {#what-the-agent-sees}

Duas superfícies, registradas condicionalmente conforme o que está disponível:

| Grupo de ferramentas | Requer | Quando indisponível |
| ---------- | -------- | ---------------- |
| `kb.*` | KB indexada (`omnitron kb index`) | "Execute `omnitron kb index` primeiro" |
| `apps.*` | Daemon em execução | "Execute `omnitron up` para iniciar o daemon" |
| `infra.*` | Daemon em execução | (o mesmo) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon em execução | (o mesmo) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon em execução | (o mesmo) |

Quando uma dependência está indisponível, os nomes das ferramentas correspondentes permanecem visíveis como stubs **UNAVAILABLE**. Chamar uma delas retorna um erro explicando como iniciar o daemon ou indexar a KB. Dados ausentes não são apresentados como um resultado vazio bem-sucedido.

## Ferramentas da base de conhecimento {#kb-tools}

| Ferramenta | Finalidade |
| ---- | ------- |
| `kb.query` | Busca híbrida semântica + texto completo sobre o conhecimento do código. Perguntas abertas. |
| `kb.get_api` | Superfície de API de uma classe / interface / tipo — assinaturas, decoradores, membros, herança |
| `kb.get_module` | Informações do módulo: visão geral, especificações, dependências, dependentes, armadilhas (gotchas) |
| `kb.repo_map` | Mapa de arquitetura comprimido (2-5K tokens). **Comece por aqui para se orientar.** |
| `kb.get_pattern` | Um padrão de desenvolvimento nomeado com código |
| `kb.list_patterns` | Todos os padrões disponíveis |
| `kb.get_gotchas` | Armadilhas conhecidas e avisos críticos (essencial antes de modificar código desconhecido) |
| `kb.search_symbols` | Busca classes / interfaces / tipos por nome ou tipo |
| `kb.dependencies` | Grafo de dependências de um módulo — do que depende + dependentes |
| `kb.index` | Aciona uma reindexação (incremental ou completa) a partir do agente |
| `kb.status` | Integridade do índice e contagens de entradas |

Os agentes normalmente começam com `kb.repo_map` (orientação), depois
`kb.query` (localização) e, em seguida, `kb.get_api` (verificação da assinatura) antes
de fazer alterações.

## Ferramentas de gerenciamento — apps {#management-tools--apps}

| Ferramenta | Efeito |
| ---- | ------ |
| `apps.list` | Inventário dos apps gerenciados |
| `apps.start` | Inicia um app pelo nome |
| `apps.stop` | Para um app (encerramento gracioso + opção de força) |
| `apps.restart` | Para + inicia |
| `apps.status` | Visão geral de todo o daemon |
| `apps.logs` | Acompanha os logs (linhas + nível + grep) |
| `apps.scale` | Redimensiona o pool explícito `process` em `name` para `count` instâncias até a reinicialização |
| `apps.inspect` | Diagnóstico aprofundado de um app |

`apps.scale` exige todos os três campos: `name`, `process` e um inteiro positivo
`count`. Ele altera apenas um pool declarado existente; aplicações clássicas e
singletons recusam a operação. O `ProcessInfoDto.processes` retornado contém o tamanho
observado do pool selecionado. A configuração permanece inalterada, a reinicialização restaura seu
tamanho inicial e o escalonamento automático pode ajustá-lo posteriormente. O proprietário
atual precisa oferecer suporte a `processPoolResize@1`; uma atualização apenas do backend não atualiza
esse proprietário. Se o resultado de uma RPC for desconhecido, inspecione o processo antes de tentar novamente.

## Ferramentas de gerenciamento — infra {#management-tools--infra}

| Ferramenta | Efeito |
| ---- | ------ |
| `infra.status` | Estado completo da infraestrutura: contêineres, imagens, portas, integridade |
| `infra.containers` | Inventário de contêineres gerenciados |
| `infra.connection` | Host / porta / credenciais resolvidos para um serviço lógico |
| `infra.start` / `infra.stop` | Inicia ou para um contêiner gerenciado |
| `infra.logs` | Acompanha os logs de um contêiner |
| `infra.log_stats` | Contadores de ingestão de logs (armazenados, descartados, em buffer) |

> Não existem `infra.psql` nem `infra.redis`. Ambos estavam listados aqui
> e ambos chamavam RPCs que não existem; não há nenhum serviço que
> execute uma instrução SQL ou comando Redis arbitrário, e adicionar
> um acessível por quem quer que interaja com o agente é uma decisão do
> operador, e não uma lacuna a ser preenchida. Use `omnitron infra psql` no
> host, onde o raio de impacto é apenas a pessoa que o digita.
>
> O provisionamento (`infra.up` / `infra.down`) também é exclusivo da CLI:
> ele inicia e para contêineres de uma stack inteira, o que não é
> algo para entregar a um agente por padrão.

## Ferramentas de gerenciamento — monitoramento {#management-tools--monitoring}

| Ferramenta | Efeito |
| ---- | ------ |
| `monitoring.snapshot` | Métricas limitadas, resumo de alertas e evidências de perda na ingestão; fontes parciais são explícitas |
| `metrics.series` | Nomes explícitos de apps/métricas e uma janela histórica limitada |
| `alerts.active` | Lê até 100 alertas disparados sem confirmá-los |
| `health.check` | Sondagens ativas para um app, ou toda a plataforma quando `app` é omitido |
| `metrics.get` | Snapshot agregado de métricas |
| `metrics.app` | Métricas por app |
| `logs.query` | Logs armazenados. O filtro de texto completo é `search`; pagine com `limit` / `offset` |
| `logs.tail` | As entradas mais recentes, das mais antigas para as mais novas — faça polling para quase tempo real |
| `logs.stats` | Contagens exatas de registros armazenados; pode varrer um arquivo grande, portanto evite polling frequente |

## Ferramentas de gerenciamento — plano de controle {#management-tools--control-plane}

| Ferramenta | Efeito |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Ciclo de vida da stack |
| `project.list` / `project.scan` / `project.apps` | Registro de projetos |
| `secret.list` / `secret.get` / `secret.set` | Gerenciamento de segredos |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Backup de banco de dados |
| `deploy.history` | Registros legados retidos de operações de app; faça deploy por `stack.start` com um `release` explícito |
| `fleet.status` / `fleet.summary` | Nós e contagens da frota |
| `k8s.pods` / `k8s.scale` | Pods + escalonamento no Kubernetes |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Automação Xec de administrador; `pipeline.run` e `pipeline.prepare` exigem `expectedRevision` da definição revisada |

Não são oferecidas, e deliberadamente: `stack.create` (a criação de stack é feita com
`omnitron stack create`, e errar nisso deixa a infraestrutura
órfã), `deploy.build`, `cluster.status`,
`fleet.health` e as duas ferramentas `webapp.*` — o console é
gerenciado por um comando da CLI que executa o Docker localmente, sem nenhum
serviço por trás dele.

Use a resposta registrada de `tools/list` como o catálogo ativo. Ela depende dos serviços do daemon e da KB disponíveis para este processo. Os handlers tipados chamam métodos RPC existentes em vez de presumir que todo comando da CLI tem um endpoint de serviço.

Consulte [evidências limitadas de monitoramento](./observability.md#bounded-queries-and-agent-evidence) e [automação com Xec](./automation.md) para limites, autoridade e comportamento de cancelamento.

## Ciclo de vida do índice da KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

O índice fica em `~/.omnitron/kb.db` (SurrealKV). Esquema:

- **Symbols** — classes, interfaces, tipos, funções, enums
- **Modules** — pacotes com visão geral, dependências, armadilhas (gotchas)
- **Patterns** — receitas canônicas de desenvolvimento
- **Gotchas** — armadilhas conhecidas por módulo
- **Docs** — markdown longo indexado junto aos símbolos

A busca híbrida combina:
- BM25 de texto completo em nomes + documentos
- Embeddings semânticos (quando disponíveis) para perguntas em formato
  aberto

Ambos os índices são atualizados durante `omnitron kb index`.

## Estratégia de indexação para um monorepo {#indexing-strategy-for-a-monorepo}

A reindexação é incremental por padrão (com cache de manifesto), portanto um
simples `omnitron kb index` após um lote de edições é barato — conecte-o
a um hook de pre-commit ou execute-o manualmente quando alterar
superfícies públicas. Para leituras em CI / produção:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

A reindexação completa é idempotente e limitada — normalmente leva minutos
mesmo em bases de código grandes.

A variável de ambiente `OMNITRON_ROOT` escolhe a raiz indexada (padrão `cwd`).
Útil ao executar o servidor MCP fora do diretório do
projeto.

## Criação de ferramentas (estender o MCP) {#tool-authoring-extend-mcp}

As ferramentas ficam em `apps/omnitron/src/mcp/tool-groups/`. Cada
grupo exporta uma factory:

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { DaemonClient } from '../../daemon/daemon-client.js';
import type { IMcpToolDef } from '../types.js';

interface IMyService {
  someMethod(input: { target: string }): Promise<unknown>;
}

export function createMyTools(client: DaemonClient): IMcpToolDef[] {
  return [{
    name: 'mything.do',
    description: 'Do the thing. Use when X.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'What to target' },
      },
      required: ['target'],
    },
    // Return a raw value — the bridge wraps it into the
    // MCP { content: [{ type: 'text', text }] } envelope for you.
    handler: async ({ target }) => {
      const svc = await client.service<IMyService>('OmnitronMyService');
      return svc.someMethod({ target: String(target) });
    },
  }];
}
```

Registre no comando `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

A interface de definição de ferramenta é `IMcpToolDef` (em
`apps/omnitron/src/mcp/types.ts`). As factories de grupos de ferramentas do daemon
(`createAppsTools`, `createInfraTools`, `createMonitoringTools`,
`createManagementTools`) recebem um `DaemonClient` tipado e resolvem os serviços RPC
de destino via `await client.service<T>(serviceName)` (apenas `createKbTools` recebe
um `kbService: any` sem tipagem estrita). Os handlers retornam um objeto
ou string bruto — o `McpBridge` aplica `JSON.stringify` e o envolve
no envelope `{ content: [...] }`; não construa esse envelope
manualmente ou você fará codificação dupla.

O campo `description` é **o que o agente lê para decidir
se deve chamar a ferramenta**. Seja específico.

## Boas práticas para ferramentas invocáveis por agentes {#best-practices-for-agent-callable-tools}

- **Operações atômicas.** Uma ferramenta, um resultado — não agrupe
  "deploy + scale + restart" em uma única ferramenta.
- **Idempotentes sempre que possível.** Agentes tentam novamente em falhas
  transitórias; ferramentas não idempotentes causam bugs de execução duplicada.
- **Esquemas de entrada estritos.** JSON schema com restrições `required` e
  `enum` — reduz os modos de falha do agente.
- **Erros descritivos.** Quando uma ferramenta falhar, retorne uma mensagem
  clara para que o agente possa se recuperar (ex.: "App not found.
  Available: api, worker, scheduler.").
- **Padrão leitura-antes-de-escrita.** Exponha um `list` / `status` para
  cada ação de escrita — agentes verificam antes de agir.
- **Limite efeitos colaterais perigosos.** Ferramentas que alteram ou sobrescrevem
  dados persistentes (`backup.restore`, `stack.stop`) devem exigir
  flags de confirmação explícitas ou digests revisados.

## Modelo de autenticação {#auth-model}

O servidor MCP **herda a confiança do socket Unix local**. O
comando `kb mcp` não aceita flags de conexão — ele sempre cria um
cliente de daemon local (`createDaemonClient()`) que conversa com
`~/.omnitron/daemon.sock`. Se o processo do agente puder acessar esse
socket, ele será executado como administrador (mesmo modelo da CLI). Outro
processo em execução como outro usuário do SO → outro daemon →
outro escopo.

> **Não existe transporte MCP remoto/TCP atualmente.** `kb mcp` não tem
> opção `--daemon-url` nem `--token`; o servidor não consegue apontar para um
> daemon remoto. Para controlar um host remoto, execute o servidor MCP **nesse
> host** (por uma sessão SSH ou dentro do seu contêiner) para que ele
> alcance o socket local lá, e restrinja o acesso do agente em nível de SO
> adequadamente.

Alinhe o poder do agente ao seu escopo esperado. Como o acesso ao socket local
equivale efetivamente a acesso administrativo, o controle mais forte é *onde*
você executa o servidor MCP e o daemon de *qual* host ele consegue alcançar.

## Fluxos de trabalho comuns de agentes {#common-agent-workflows}

### "O que X faz?" {#what-does-x-do}

1. `kb.repo_map` → orientar-se
2. `kb.query "X"` → encontrar entradas relevantes
3. `kb.get_api "X"` ou `kb.get_module "X"` → detalhes
4. O agente responde a partir dos resultados

### "A plataforma está saudável?" {#is-the-platform-healthy}

1. `apps.status` → visão geral do daemon
2. `health.check` → saúde composta
3. `metrics.get` → agregado de CPU/memória
4. `apps.logs` → filtro de erros recentes
5. O agente resume

### "Corrigir este deploy com falha" {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (e `stack.status` para o estado da stack em execução) → o que falhou
2. `apps.logs <appName> --level error --grep deploy` → contexto
3. `kb.get_gotchas <appName>` → problemas conhecidos
4. `apps.inspect <appName>` → estado ativo
5. O agente propõe a correção; o operador confirma

### "Criar a estrutura de uma nova aplicação" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → estrutura canônica
2. `kb.get_module "<related-app>"` → exemplo semelhante
3. O agente gera os arquivos; o operador revisa

## Custo e latência {#cost-and-latency}

- **Chamadas de ferramentas** para o daemon são praticamente gratuitas (RPC por socket Unix).
- **Consultas à KB** com busca semântica carregam modelos de embedding — o cold start adiciona de 1 a 2s; consultas subsequentes levam menos de um segundo.
- **O próprio servidor MCP** é leve (~50-100 MB residentes).

Execute-o como um processo contínuo acompanhando sua sessão de agente; reiniciá-lo a cada prompt adiciona latência perceptível.

## Antipadrões {#anti-patterns}

- **Executar o servidor MCP ao lado de um socket de daemon de produção** sem pensar. O acesso por socket local é administrativo — mantenha o servidor em hosts de desenvolvimento/staging ou proteja ferramentas destrutivas exigindo confirmação do operador, já que atualmente não há escopo de função por token para a superfície MCP.
- **Pular `kb index`** no CI antes da revisão de código baseada em MCP. Uma KB desatualizada faz com que os agentes errem com confiança.
- **Ferramentas que executam múltiplas ações atomicamente.** O agente não consegue tentar novamente sucessos parciais; o daemon acaba ficando com o estado aplicado pela metade.
- **Ferramentas que fazem mutações sem listar antes.** Os agentes funcionam melhor quando conseguem ver o estado atual antes de agir.
- **Ferramentas genéricas de "executar SQL" / "executar comando".** Raio de impacto amplo, difíceis de auditar e difíceis para o agente usar corretamente. Ferramentas específicas e restritas ao domínio vencem.

## Veja também {#see-also}

- [CLI / Base de conhecimento](./cli.md#knowledge-base-mcp)
- [Configuração](./configuration.md) — configuração do daemon
- [Daemon / Fluxo de autenticação](./daemon.md#auth-flow) — modelo de confiança local por socket Unix
- [Boas práticas](./best-practices.md)
