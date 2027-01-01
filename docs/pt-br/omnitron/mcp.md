---
sidebar_position: 15
id: "pt-br/omnitron/mcp"
slug: "/pt-br/docs/omnitron/mcp"
title: "MCP + Base de conhecimento"
description: "Integração de agentes de IA via Model Context Protocol — base de conhecimento e ferramentas de gerenciamento."
locale: "pt-br"
canonicalId: "omnitron/mcp"
canonicalSha256: "7a96ace1f055a34c"
---

# MCP + base de conhecimento {#mcp-knowledge-base}

O Omnitron inclui um servidor Model Context Protocol que expõe
**duas superfícies** para agentes de IA (Claude, assistentes de IDE, bots de CI,
agentes de revisão de código):

1. **Base de conhecimento** — busca semântica + busca de texto completo em toda a
   base de código, além de acesso estruturado a superfícies de API, módulos,
   padrões e armadilhas conhecidas (gotchas).
2. **Plano de gerenciamento** — aplicações, infraestrutura, monitoramento, segredos,
   backups, implantações e pipelines por meio do catálogo de ferramentas MCP implementado. Operações exclusivas da CLI continuam sendo exclusivas da CLI.

Verificado em `apps/omnitron/src/mcp/` e
`apps/omnitron/src/commands/kb.ts`.

O servidor de gerenciamento stdio atual se conecta por meio do socket Unix administrativo do proprietário do daemon. Ele é adequado apenas para um host de agente local confiável. Filtrar as ferramentas visíveis nesse host não equivale a delegação no lado do servidor. Consulte [Agentes e operações delegadas](./agents.md) antes de incorporar um agente em um Console multiusuário.

## Iniciando o servidor {#starting-the-server}

```bash
omnitron kb mcp
```

É só isso. O servidor é executado em stdio (o formato de transmissão do MCP) e
continua em execução até que o cliente feche o stream. A configuração do host do agente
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
| -------------------- | ------ | ------------------- |
| `kb.*` | KB indexada (`omnitron kb index`) | "Execute `omnitron kb index` primeiro" |
| `apps.*` | Daemon em execução | "Execute `omnitron up` para iniciar o daemon" |
| `infra.*` | Daemon em execução | (o mesmo) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon em execução | (o mesmo) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon em execução | (o mesmo) |

Quando uma dependência está indisponível, os nomes das ferramentas correspondentes permanecem visíveis como stubs **UNAVAILABLE**. Chamar uma delas retorna um erro explicando como iniciar o daemon ou indexar a KB. Dados ausentes não são apresentados como um resultado vazio bem-sucedido.

## Ferramentas da KB {#kb-tools}

| Ferramenta | Finalidade |
| ---------- | ---------- |
| `kb.query` | Busca híbrida semântica + texto completo sobre o conhecimento do código. Perguntas abertas. |
| `kb.get_api` | Superfície de API de uma classe / interface / tipo — assinaturas, decorators, membros, herança |
| `kb.get_module` | Informações do módulo: visão geral, especificações, dependências, dependentes, armadilhas conhecidas |
| `kb.repo_map` | Mapa de arquitetura comprimido (2-5K tokens). **Comece por aqui para se orientar.** |
| `kb.get_pattern` | Um padrão de desenvolvimento nomeado com código |
| `kb.list_patterns` | Todos os padrões disponíveis |
| `kb.get_gotchas` | Armadilhas conhecidas e avisos críticos (essencial antes de modificar código desconhecido) |
| `kb.search_symbols` | Busca classes / interfaces / tipos por nome ou tipo de símbolo |
| `kb.dependencies` | Grafo de dependências de um módulo — dependências diretas + dependentes |
| `kb.index` | Dispara uma reindexação (incremental ou completa) a partir do agente |
| `kb.status` | Saúde do índice e contagens de entradas |

Os agentes normalmente começam com `kb.repo_map` (para se orientar), depois usam
`kb.query` (para localizar) e então `kb.get_api` (para verificar a assinatura) antes de
fazer alterações.

## Ferramentas de gerenciamento — aplicações {#management-tools--apps}

| Ferramenta | Efeito |
| ---------- | ------ |
| `apps.list` | Inventário de aplicações gerenciadas |
| `apps.start` | Inicia uma aplicação pelo nome |
| `apps.stop` | Para uma aplicação (encerramento gracioso + força opcional) |
| `apps.restart` | Para + inicia |
| `apps.status` | Visão geral de todo o daemon |
| `apps.logs` | Acompanha logs recentes (linhas + nível + grep) |
| `apps.scale` | Redimensiona o pool explícito `process` em `name` para `count` instâncias até a reinicialização |
| `apps.inspect` | Diagnóstico aprofundado de uma aplicação |

`apps.scale` exige todos os três campos: `name`, `process` e um inteiro positivo
`count`. Ele altera apenas um pool declarado existente; aplicações clássicas e
singletons recusam a operação. O `ProcessInfoDto.processes` retornado contém o tamanho
observado do pool selecionado. A configuração permanece inalterada, a reinicialização restaura seu
tamanho inicial e o escalonamento automático pode ajustá-lo posteriormente. O proprietário atual
precisa oferecer suporte a `processPoolResize@1`; uma atualização apenas do backend não atualiza
esse proprietário. Se o resultado de uma RPC for desconhecido, inspecione o processo antes de tentar novamente.

## Ferramentas de gerenciamento — infraestrutura {#management-tools--infra}

| Ferramenta | Efeito |
| ---------- | ------ |
| `infra.status` | Estado completo da infraestrutura: contêineres, imagens, portas, integridade |
| `infra.containers` | Inventário de contêineres gerenciados |
| `infra.connection` | Host / porta / credenciais resolvidos para um serviço lógico |
| `infra.start` / `infra.stop` | Inicia ou para um contêiner gerenciado |
| `infra.logs` | Acompanha os logs de um contêiner |
| `infra.log_stats` | Contadores de ingestão de logs (armazenados, descartados, em buffer) |

> Não existem `infra.psql` nem `infra.redis`. Ambos eram listados aqui
> e ambos chamavam RPCs que não existem; não há nenhum serviço que
> execute uma instrução SQL ou comando Redis arbitrário, e adicionar
> um que seja acessível por quem quer que o agente converse é uma decisão de um
> operador, e não uma lacuna a preencher. Use `omnitron infra psql` no
> host, onde o raio de impacto se limita à pessoa que está digitando.
>
> O provisionamento (`infra.up` / `infra.down`) também é exclusivo da CLI:
> ele inicia e para contêineres de uma stack inteira, o que não é
> algo para entregar a um agente por padrão.

## Ferramentas de gerenciamento — monitoramento {#management-tools--monitoring}

| Ferramenta | Efeito |
| ---------- | ------ |
| `monitoring.snapshot` | Métricas limitadas, resumo de alertas e evidências de perda de ingestão; fontes parciais são explícitas |
| `metrics.series` | Nomes explícitos de aplicações/métricas e uma janela histórica limitada |
| `alerts.active` | Lê até 100 alertas disparando sem reconhecê-los |
| `health.check` | Sondas ativas para uma aplicação, ou para toda a plataforma quando `app` é omitido |
| `metrics.get` | Instantâneo agregado de métricas |
| `metrics.app` | Métricas por aplicação |
| `logs.query` | Logs armazenados. O filtro de texto completo é `search`; pague com `limit` / `offset` |
| `logs.tail` | As entradas mais recentes, da mais antiga para a mais nova — consulte periodicamente para quase tempo real |
| `logs.stats` | Contagens exatas de registros armazenados; pode varrer um arquivo morto grande, portanto evite consultas frequentes |

## Ferramentas de gerenciamento — plano de controle {#management-tools--control-plane}

| Ferramenta | Efeito |
| ---------- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Ciclo de vida da stack |
| `project.list` / `project.scan` / `project.apps` | Registro de projetos |
| `secret.list` / `secret.get` / `secret.set` | Gerenciamento de segredos |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Backup de banco de dados |
| `deploy.history` | Registros legados retidos de operações de aplicação; faça deploy por meio de `stack.start` com um `release` explícito |
| `fleet.status` / `fleet.summary` | Nós da frota e contagens |
| `k8s.pods` / `k8s.scale` | Pods Kubernetes + escalonamento |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Automação Xec de administrador; `pipeline.run` e `pipeline.prepare` exigem `expectedRevision` da definição revisada |

Não oferecidas, e deliberadamente: `stack.create` (a criação de stack é
`omnitron stack create`, e errar nisso deixa a infraestrutura em estado inconsistente),
`deploy.build`, `cluster.status`,
`fleet.health` e as duas ferramentas `webapp.*` — o console é
gerenciado por um comando da CLI que executa o Docker localmente, sem nenhum
serviço por trás dele.

Use a resposta registrada de `tools/list` como o catálogo ativo. Ela depende dos serviços de daemon e KB disponíveis para este processo. Os handlers tipados chamam métodos RPC existentes em vez de presumir que todo comando da CLI tenha um endpoint de serviço.

Consulte [evidências limitadas de monitoramento](./observability.md#bounded-queries-and-agent-evidence) e [automação Xec](./automation.md) para limites, autoridade e comportamento de cancelamento.

## Ciclo de vida do índice da KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

O índice fica em `~/.omnitron/kb.db` (SurrealKV). Esquema:

- **Symbols** — classes, interfaces, tipos, funções, enums
- **Modules** — pacotes com visão geral, dependências, armadilhas conhecidas
- **Patterns** — receitas canônicas de desenvolvimento
- **Gotchas** — armadilhas conhecidas por módulo
- **Docs** — markdown longo indexado junto com os símbolos

A busca híbrida combina:
- BM25 de texto completo em nomes + documentos
- Embeddings semânticos (quando disponíveis) para perguntas abertas

Ambos os índices são atualizados durante `omnitron kb index`.

## Estratégia de indexação para um monorepo {#indexing-strategy-for-a-monorepo}

A reindexação é incremental por padrão (com cache de manifesto), então um
simples `omnitron kb index` após um lote de edições é barato — conecte-o
a um hook de pre-commit ou execute-o manualmente quando tiver alterado
superfícies públicas. Para leituras de CI / produção:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

A reindexação completa é idempotente e limitada — normalmente leva minutos
mesmo em bases de código grandes.

A variável de ambiente `OMNITRON_ROOT` escolhe a raiz indexada (o padrão é `cwd`).
Útil ao executar o servidor MCP de fora do diretório do
projeto.

## Criação de ferramentas (estender o MCP) {#tool-authoring-extend-mcp}

As ferramentas ficam em `apps/omnitron/src/mcp/tool-groups/`. Cada
grupo exporta uma factory:

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { IMcpToolDef } from '../types.js';

export function createMyTools(daemonClient: any): IMcpToolDef[] {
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
      return daemonClient.someService.someMethod({ target });
    },
  }];
}
```

Registre no comando `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

A interface de definição de ferramenta é `IMcpToolDef` (em
`apps/omnitron/src/mcp/types.ts`); as factories de grupo existentes
(`createKbTools`, `createAppsTools`, …) todas recebem o cliente/serviço
relevante como um `any` pouco tipado. Os handlers retornam um objeto ou string
brutos — o `McpBridge` executa `JSON.stringify` nele e o envolve
no envelope `{ content: [...] }`; não construa esse envelope
você mesmo ou haverá codificação dupla.

O campo `description` é **o que o agente lê para decidir
se deve chamar a ferramenta**. Seja específico.

## Boas práticas para ferramentas invocáveis por agentes {#best-practices-for-agent-callable-tools}

- **Operações atômicas.** Uma ferramenta, um resultado — não agrupe
  "deploy + scale + restart" em uma única ferramenta.
- **Idempotentes sempre que possível.** Agentes tentam novamente em falhas
  transitórias; ferramentas não idempotentes causam bugs de execução duplicada.
- **Esquemas de entrada estritos.** JSON Schema com restrições `required` e
  `enum` — reduz os modos de falha do agente.
- **Erros descritivos.** Quando uma ferramenta falha, retorne uma mensagem
  clara para que o agente possa se recuperar (ex.: "App not found.
  Available: api, worker, scheduler.").
- **Padrão leitura-antes-de-escrita.** Exponha um `list` / `status` para
  cada `do` — os agentes verificam antes de agir.
- **Limite efeitos colaterais perigosos.** Ferramentas que modificam ou sobrescrevem
  dados persistentes (`backup.restore`, `stack.stop`) devem exigir
  flags explícitas de confirmação ou digests revisados.

## Modelo de autenticação {#auth-model}

O servidor MCP **herda a confiança do socket Unix local**. O
comando `kb mcp` não recebe flags de conexão — ele sempre cria um
cliente de daemon local (`createDaemonClient()`) que conversa com
`~/.omnitron/daemon.sock`. Se o processo do agente puder alcançar esse
socket, ele é executado como admin (mesmo modelo da CLI). Um processo diferente
executado como um usuário diferente do SO → daemon diferente →
escopo diferente.

> **Não há transporte MCP remoto/TCP hoje.** `kb mcp` não tem
> opção `--daemon-url` ou `--token`; o servidor não pode apontar para um
> daemon remoto. Para operar um host remoto, execute o servidor MCP **nesse
> host** (por meio de uma sessão SSH ou dentro do seu contêiner) para que ele
> alcance o socket local lá, e restrinja o acesso do agente no nível do SO
> de acordo.

Ajuste o poder do agente ao escopo esperado. Como o acesso ao socket local
é efetivamente administrativo, o controle mais forte é *onde*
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
4. `apps.inspect <appName>` → estado em tempo real
5. O agente propõe a correção; o operador confirma

### "Criar o scaffold de um novo app" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → scaffold canônico
2. `kb.get_module "<related-app>"` → exemplo semelhante
3. O agente gera os arquivos; o operador revisa

## Custo e latência {#cost-and-latency}

- **Chamadas de ferramentas** para o daemon são praticamente gratuitas (RPC
  via socket Unix).
- **Consultas à KB** com busca semântica carregam modelos de embedding —
  o cold start adiciona de 1 a 2s; consultas subsequentes levam menos de um segundo.
- **O servidor MCP em si** é leve (~50-100 MB em memória residente).

Execute-o como um processo auxiliar contínuo para a sua sessão de agente;
reiniciá-lo a cada prompt adiciona uma latência perceptível.

## Antipadrões {#anti-patterns}

- **Executar o servidor MCP ao lado de um socket de daemon de produção**
  sem pensar duas vezes. O acesso via socket local tem nível de administrador — mantenha o
  servidor em hosts de dev/staging ou proteja ferramentas destrutivas atrás da
  confirmação do operador, já que hoje não há escopo de papéis por token
  para a superfície MCP.
- **Pular o `kb index`** no CI antes da revisão de código baseada em MCP.
  Uma KB desatualizada faz os agentes errarem com total confiança.
- **Ferramentas que executam múltiplas ações de forma atômica.** O agente
  não consegue repetir sucessos parciais; o daemon acaba ficando com um
  estado aplicado pela metade.
- **Ferramentas que fazem mutações sem listar antes.** Agentes funcionam melhor
  quando conseguem ver o estado atual antes de agir.
- **Ferramentas genéricas de "executar SQL" / "executar comando".** Raio de impacto
  amplo, difíceis de auditar e difíceis para o agente usar corretamente.
  Ferramentas específicas de domínio com escopo restrito são muito melhores.

## Veja também {#see-also}

- [CLI / Base de conhecimento](./cli.md#knowledge-base-mcp)
- [Configuração](./configuration.md) — configuração do daemon
- [Daemon / Fluxo de autenticação](./daemon.md#auth-flow) — modelo de confiança via socket Unix local
- [Boas práticas](./best-practices.md)
