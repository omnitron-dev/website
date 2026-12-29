---
id: "pt-br/omnitron/migrations"
slug: "/pt-br/docs/omnitron/migrations"
title: "Migrações de banco de dados"
description: "Defina, inspecione e execute migrações de banco de dados por meio da API compartilhada e da CLI do Omnitron."
locale: "pt-br"
canonicalId: "omnitron/migrations"
canonicalSha256: "0d8607349b9e8d99"
---

# Migrações de banco de dados {#database-migrations}

Use `@omnitron-dev/omnitron/migration` para definições, execução e inspeção de migrações. `omnitron migrate` usa essa mesma API. As aplicações não precisam de uma dependência separada do Kysera nem de uma segunda CLI de migração.

## Comece com uma configuração {#start-with-one-configuration}

Instale o Omnitron e o driver que a sua aplicação utiliza. Este exemplo para PostgreSQL utiliza um pool por meio de um adaptador enxuto; ele não inicializa a DI do Titan nem inicia o daemon.

```typescript title="omnitron.migrations.ts"
import { Pool } from 'pg';
import {
  defineMigrationConfig, defineSqlMigration, createPostgresMigrationDatabase,
} from '@omnitron-dev/omnitron/migration';
import { describeError } from '@omnitron-dev/omnitron/diagnostics';

export default defineMigrationConfig({
  name: 'application',
  migrations: [
    defineSqlMigration('001_widgets',
      'CREATE TABLE widgets (id integer PRIMARY KEY, label text NOT NULL)',
      'DROP TABLE widgets'),
  ],
  async connect() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1,
      connectionTimeoutMillis: 5_000 });
    pool.on('error', error => console.error(describeError(error)));
    const db = createPostgresMigrationDatabase(pool);
    return { db, close: async () => { try { await db.destroy(); } finally { await pool.end(); } } };
  },
});
```

```bash
omnitron migrate status
omnitron migrate up --dry-run
omnitron migrate up
omnitron --json migrate verify
omnitron migrate down --steps 1
```

`--config path/to/config.ts` seleciona outra configuração. O comando padrão é `status`; a inspeção nunca aplica migrações. `--daemon` seleciona explicitamente o registro e o banco de dados do daemon. Ele não pode ser combinado com `--config`. `--to NAME` aplica um prefixo inclusivo; `--steps N` é válido apenas para `down`. Argumentos inválidos ou conflitantes falham antes mesmo de abrir um banco de dados.

`verify` encerra com código 2 para definições alteradas, arquivos ausentes **ou checksums desconhecidos**. Uma operação bem-sucedida encerra com código 0; outras falhas usam um código de saída diferente de zero e incluem a causa e orientações de recuperação. A saída JSON segue o contrato padrão do Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Gravações diretas de migração via CLI exigem autoridade de ciclo de vida autônoma (standalone). Em um controlador registrado, use o [plano de schema do backend](./cli.md#backend-replacement) para alterações de schema do daemon. Para um ecossistema autônomo que fornece scripts de migração de pacotes, `omnitron infra migrate --dry-run` lista os pacotes resolvidos em ordem de dependência.

## Garantias e limites {#guarantees-and-limits}

| Mecanismo | Comportamento |
| --- | --- |
| Execução | O Kysera detém o motor único, incluindo a CLI e as APIs de compatibilidade do Titan |
| Travamento (locking) no PostgreSQL | Uma única conexão fixada mantém o advisory lock e executa as migrações; um pool de uma conexão funciona |
| Atomicidade padrão | O corpo de cada migração, a linha de histórico e o checksum são confirmados (commit) juntos |
| Atomicidade em lote | `transactionMode: 'batch'` confirma toda a operação em conjunto; exige transações e interrupção em caso de erros |
| Inspeção | `status`, `inspect` e execuções de simulação (dry run) não criam tabelas nem adotam histórico |
| Integridade | Definições SQL possuem digests de conteúdo; callbacks arbitrários devem fornecer um `checksum` estável |
| Reversão (rollback) | Definições ausentes ou handlers `down` ausentes rejeitam todo o plano antes de qualquer rollback |
| Nova tentativa (retry) | Nenhuma nova tentativa cega após uma falha de conexão ambígua; inspecione o histórico durável primeiro |
| Limpeza | Os comandos fecham suas próprias conexões e preservam tanto falhas da operação quanto falhas de limpeza |

Novas execuções de migração em PostgreSQL do daemon e SQLite local registram checksums por meio desse mesmo motor. As definições procedurais mais antigas do daemon carregam digests SHA-256 de código-fonte declarados, verificados em relação aos seus arquivos-fonte imutáveis no CI; caminhos de transpilação e instalação não os alteram. Novas definições SQL usam `defineSqlMigration` para derivar seu digest diretamente do SQL.

Um banco de dados novo deve passar por `omnitron --json migrate up --daemon` seguido de `omnitron --json migrate verify --daemon`. Linhas mais antigas do diário (journal) sem checksums permanecem como `unverified`: nem a inspeção nem outro `up` inventam integridade histórica ou substituem os tempos de execução registrados. Corpos de migração e históricos existentes não são reescritos ao adicionar uma declaração de checksum. Atualizar um daemon com essas declarações requer um guardian que ofereça suporte à [transição verificada de metadados](./backend-handoff.md#checksum-metadata-on-existing-migrations). A CLI candidata relata um guardian mais antigo antes de alterar o estado do ciclo de vida; isso é separado da aplicação de uma migração de schema ou da adoção de hashes históricos.

PostgreSQL e SQLite oferecem suporte a alterações transacionais de schema. A DDL do MySQL pode realizar commit implicitamente, portanto o modo em lote recusa o MySQL. O SQLite não possui advisory lock entre processos: gravadores concorrentes podem falhar com um erro de ocupado (busy). Serialize as implantações e trate essa falha explicitamente. Um processo que detém um pool de driver deve observar seus eventos de erro assíncronos, bem como promises de consulta rejeitadas.

O modo em lote recebe um identificador raiz do banco de dados, não uma transação pertencente ao chamador. Hooks de conclusão de plugins são executados após o commit do lote. `MigrationHookError.applied` significa que a alteração no banco de dados foi confirmada mesmo que seu observador tenha falhado: não execute novamente o corpo da migração para reparar um observador.

## Adote uma aplicação existente {#adopt-an-existing-application}

Preserve o diário implantado, os nomes de versão, a codificação de checksum e a identidade de bloqueio (lock). Não crie um segundo diário nem infira a execução a partir de tabelas existentes.

```typescript
import { createMigrationRunner, createMigrationHistory } from '@omnitron-dev/omnitron/migration';

const runner = createMigrationRunner(db, migrations, {
  advisoryLockKey: 'application.schema',
  history: createMigrationHistory({
    tableName: 'schema_migrations', keyColumn: 'version', keyType: 'integer',
    executedAtColumn: 'applied_at', checksumTable: 'schema_migration_checksums',
  }),
});
```

Identidades de bloqueio em texto usam `hashtext` do PostgreSQL, compatível com aplicações que anteriormente usavam `pg_advisory_xact_lock(hashtext(...))`. Mantenha a identidade inalterada durante uma implantação contínua (rolling deployment). Novas aplicações usam um checksum embutido e uma `execution_order` monotônica; diários existentes devem optar explicitamente pelo seu layout real. O adaptador recusa uma coluna de ordenação solicitada que não exista. A consulta de histórico no PostgreSQL segue o `search_path` da conexão; um `schema` explícito fixa o diário nesse schema. Um sidecar de checksum configurado é criado apenas em gravações; a inspeção nunca o cria. Métodos personalizados de `MigrationHistory` oferecem suporte a restrições de armazenamento existentes sem reimplementar execução, transações ou bloqueio.

Uma linha histórica sem checksum é **não verificada** (**unverified**), não prova de código-fonte inalterado. Após revisar os artefatos aplicados, use as APIs explícitas do executor `adoptChecksums()` ou `baseline(names)`. Ambas adquirem o bloqueio de migração; nenhuma sobrescreve um digest existente. Um baseline registra a execução sem executar o corpo da migração, portanto exige evidência de que o schema já corresponde ao esperado.

`createHardenedRunner` e `runMigrationCli` preservam o formato anterior de diário, bloqueio e checksum de código-fonte de função do Titan para implantações existentes. Seus comportamentos de confiança no primeiro uso (trust-on-first-use) e desvio de reversão (rollback-drift) permanecem como políticas de compatibilidade; novas aplicações devem usar `createMigrationRunner`. Construtores de erro legados são exportados como `LegacyMigrationLockError` e `LegacyMigrationChecksumError`.

## Migrações pertencentes à stack {#stack-owned-migrations}

Uma dependência de banco de dados não autoriza alterações de schema. Declare um proprietário de migração pelo seu alias de aplicação; o nome do banco de dados e o diretório do pacote podem diferir:

```typescript
apps: [{ name: 'api-service', cwd: 'apps/api', bootstrap: 'src/bootstrap.ts' }],
infrastructure: {
  services: {
    postgres: {
      preset: 'postgres',
      config: {
        databases: {
          api: {
            migrate: [
              {
                app: 'api-service',
                config: 'src/database/portal.migrations.ts',
                releaseConfig: 'dist/database/portal.migrations.js',
              },
              {
                app: 'api-service',
                config: 'src/database/market.migrations.ts',
                releaseConfig: 'dist/database/market.migrations.js',
              },
            ],
          },
        },
      },
    },
  },
}
```

Um único vínculo (binding) pode ser um objeto em vez de um array. O tipo `MigrationBinding` é exportado de `@omnitron-dev/omnitron`. Cada módulo exporta o `defineMigrationConfig` existente mostrado acima. Seu adaptador de histórico, codificação de checksum e bloqueio permanecem independentes; o array especifica a ordem de execução, não um diário mesclado.

`config` é relativo ao `cwd` declarado pela aplicação. A compilação comum do pacote deve emitir `releaseConfig` dentro de seu payload compilado. Releases locais selecionadas e implantações remotas usam exatamente esse membro do artefato verificado. Membros ausentes, alterados ou que escapam do escopo recusam a execução; um alias importado mantém o pacote de seu produtor. Não há fallback para um checkout de código-fonte nem para outro migrador.

O mesmo plano normalizado orienta a inicialização local, a implantação remota e o diagnóstico. Antes do provisionamento, a stack local valida a propriedade, os caminhos e os destinos de conexão resolvidos. Antes da primeira conexão de migração, cada configuração é importada e suas definições são resolvidas em um processo filho isolado. As fábricas de definição devem apenas carregar definições; `connect()` detém a criação da conexão. A execução então usa `executeMigrationOperation` a partir do próprio SDK da aplicação. Callbacks SQL e de conexão ainda podem falhar em tempo de execução; a verificação prévia (preflight) não é garantia de que uma migração terá sucesso.

Uma configuração recebe a `DATABASE_URL` completa e resolvida, incluindo opções de TLS e sessão. O caminho do banco de dados deve corresponder ao banco de dados declarado. Opções de consulta (query) não podem substituir o host, porta, banco de dados ou credenciais da URL. Proprietários conflitantes do mesmo destino resolvido recusam o plano. A resolução gerenciada de cofre (vault) permanece parte do contrato de ambiente existente da stack; segredos nunca trafegam como argumentos de comando.

A preparação da migração valida `settings.appEnv` em relação a cada aplicação na stack antes de selecionar os proprietários de migração. Aplicações que não realizam migrações podem ter suas próprias substituições de ambiente; um nome de aplicação desconhecido ainda recusa o plano. Cada migrador selecionado recebe apenas o seu próprio ambiente de aplicação resolvido, incluindo segredos gerenciados, em vez do ambiente de outros membros da stack.

Todos os programas solicitados são preparados antes de executar qualquer um deles. Uma migração com falha bloqueia a ativação da aplicação candidata, e uma migração interrompida nunca é repetida automaticamente. Registros confirmados anteriormente permanecem confirmados: não existe transação global entre registros ou bancos de dados. Use alterações de schema compatíveis, backups e `status`/`verify` antes de decidir como retomar.

Proprietários explícitos de migração em stacks remotas devem ocupar um único nó inequívoco, processado antes dos consumidores. Vários proprietários espalhados por nós diferentes são recusados antes do provisionamento: o caminho de implantação atual não possui barreira global de migração. Uma aplicação replicada não é reduzida silenciosamente a um proprietário de migração arbitrário.

### Scripts existentes {#existing-scripts}

`migrate: true` preserva o programa convencional `src/database/migrate.ts` → `dist/database/migrate.js`, com o nome do banco de dados como seu alias de aplicação. Para essa grafia de compatibilidade, um `cwd` omitido ou raiz mantém `apps/<database>`; outro `cwd` declarado tem precedência. O script recebe `DATABASE_URL` e os campos de conexão prefixados pela aplicação do produtor original. Esse contrato legado não consegue preservar opções de consulta da URL e as recusa em vez de descartar configurações de TLS ou roteamento. `migrationDir`, que nunca controlou a execução, é recusado com a orientação de declarar um vínculo explícito.

Adesão ausente ou definida como false significa ausência de migração. Nós remotos não inferem mais permissão a partir de `DATABASE_URL` ou da presença de um script convencional. Vínculos booleanos legados descrevem o banco de dados local de cada nó; use um proprietário explícito para um banco de dados compartilhado. Alocações de nós não proprietários nunca provisionam nem migram os serviços de seu controlador.

### Pré-visualização e diagnóstico {#preview-and-diagnosis}

Para uma stack registrada, as migrações são executadas por meio do contrato de revisão e execução `OmnitronProject` do daemon (`reviewStackMigrations`, `migrateStack`, `getStackMigration`):

```bash
# 1. Inspect resolved owners, migration bindings and review digest without DB writes:
omnitron --json infra migrate --stack sample/dev --dry-run

# 2. Stop applications while keeping database infrastructure online:
omnitron --json stack stop sample dev --keep-infrastructure --dry-run
omnitron --json stack stop sample dev --keep-infrastructure --review <stop-digest>

# 3. Execute that exact reviewed plan with a fresh operation UUID:
omnitron --json infra migrate --stack sample/dev \
  --review <migration-digest> \
  --request-id <operation-uuid>

# 4. Inspect an existing operation receipt without executing or releasing it:
omnitron --json infra migrate --stack sample/dev --status <operation-uuid>
```

Um comando `omnitron infra migrate --stack <project>/<stack>` isolado, sem `--dry-run`, `--status`, ou ambos `--review <sha256>` e `--request-id <uuid>`, é recusado antes de abrir qualquer conexão com o banco de dados. Reutilizar um `--request-id` existente nunca reproduz novamente uma migração; em vez disso, inspecione seu estado com `--status <uuid>`. O argumento opcional `[app]` restringe a revisão ou execução a um alias de aplicação. `--status` encerra com código diferente de zero sempre que o `state` do recibo não for `succeeded`.

Sem `--stack`, em um ecossistema autônomo sem política de migração de stack registrada, `omnitron infra migrate [app] [--dry-run]` resolve pacotes do workspace com um script `migrate` e executa `pnpm run migrate` uma vez por pacote em ordem de dependência. Uma política explícita `migrate: false` nunca recorre aos scripts do workspace.

O diagnóstico de stack no Console e na CLI mostra os proprietários e a disponibilidade de programas sem executar configurações nem abrir uma conexão com o banco de dados. Acesso ao banco de dados, compatibilidade de schema e conclusão da migração permanecem como evidências separadas. Workers em tempo de execução devem inspecionar o schema exigido por meio da API somente leitura do executor, em vez de aplicar DDL na inicialização.

## Verifique uma versão de retorno antes da primeira escrita {#post-write-recovery}

Suponha que uma nova versão adicione uma coluna e comece a escrever nela. A
aplicação que estava em execução anteriormente pode não compreender mais as
linhas armazenadas. Revise três versões emitidas antes de agendar um ensaio.

| Papel | Pergunta |
| --- | --- |
| `incumbent` | Qual versão atende ao tráfego atualmente? |
| `candidate` | Quais arquivos de migração a versão proposta adiciona? |
| `recovery` | Qual versão de retorno pode preservar esse histórico após o início das escritas? |

O ponto de entrada do lado do servidor `@omnitron-dev/omnitron/recovery-review`
lê fontes Git locais, manifestos e arquivos empacotados. Esse auxiliar retorna
os caminhos de migração a serem examinados em QA.

```typescript
import {
  reviewPostWriteRecovery,
  type RecoveryReviewRequest,
} from '@omnitron-dev/omnitron/recovery-review';

export async function migrationsToRehearse(input: RecoveryReviewRequest) {
  const review = await reviewPostWriteRecovery(input);
  return review.addedMigrations;
}
```

Forneça `registeredRoot` como o diretório de configuração físico absoluto e
`apps` como a lista completa de aliases de artefatos, incluindo payloads
estáticos. Cada papel precisa de seus próprios `release`, `manifestSha256`,
`storeRoot` e `sourceRoot`. Use os bytes do manifesto emitido e um checkout de
código-fonte limpo com o mesmo prefixo de configuração do projeto registrado.

Uma incompatibilidade pode identificar arquivos não registrados, fontes ausentes
ou checksums alterados. Mantenha os inventários originais e investigue o papel
afetado. `reviewHistoricalMigrationScope` pode explicar o limite histórico do
produtor para um empacotador suportado. Ele não concede permissão para
implantação.

O mesmo ponto de entrada `@omnitron-dev/omnitron/recovery-review` também exporta
os auxiliares de recuperação de handlers e verificação de transcrição usados
durante a qualificação offline:

- `prepareHandlerRecovery(request)` e `stageHandlerRecoveryInputs(request, staging)`
  validam e preparam entradas de alteração de handlers entre os três papéis.
- `reviewHandlerRecovery(request, proof)` verifica o plano de recuperação
  preparado em relação às evidências de replay capturadas
  (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` valida entradas de perfil esbuild fixadas
  (`EsbuildProfile`, `EsbuildPins`) entre os artefatos da versão.
- `verifyRecoveryTranscript(input)` verifica uma transcrição de recuperação
  registrada em relação aos resultados esperados da qualificação
  (`RecoveryQualificationExpected`).

Uma revisão bem-sucedida do código-fonte ainda deixa uma questão de
compatibilidade de dados. Execute o Pipeline de qualificação de recuperação em
QA isolado, exercite as novas escritas e verifique a versão de retorno em
relação a essas linhas. Guarde o ID da execução bem-sucedida e o commit de
sondagem. Consulte os
[requisitos de evidência de versão](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/README.md#check-three-issued-releases-offline).

## Migrações PostgreSQL aditivas revisadas e proprietário de dados {#reviewed-additive-postgres-migrations}

As verificações comuns de implantação `preserve` e `seamless` rejeitam adições
ao histórico de migrações. Para aplicar uma migração PostgreSQL aditiva revisada
entre uma versão ativa imutável **A** (incumbente), uma candidata preparada **B**
e uma versão de retorno preparada distinta **C** (compartilhando o histórico de
migrações e os arquivos estáticos de B enquanto é capaz de servir dados escritos
por B), use `pnpm exec xec migrate-release` em conjunto com um proprietário de
dados PostgreSQL instalado de forma independente no destinatário.

### Pré-requisitos {#reviewed-additive-prerequisites}

- Logins de banco de dados separados para aplicação e migração, com controle
  externo sobre todos os gravadores.
- Um ponto de restauração verificado e armazenamento de auditoria no
  controlador.
- Evidências isoladas de ensaio em QA completo e interrompido (incluindo replay)
  produzidas por uma definição de Pipeline revisada e verificadas antes do
  registro.
- Implantações existentes mantêm sua política de migração atual até serem
  explicitamente registradas; a CLI não pode registrar um proprietário de dados
  em um host.

### Fluxo de trabalho do operador {#reviewed-additive-workflow}

1. **Prepare uma versão de retorno com o mesmo SDK (quando necessário):** use
   `pnpm exec xec recovery-handlers --dry-run` (e depois `--review <digest>`)
   para preparar substituições de handlers TypeScript revisadas em relação ao
   commit B em uma ref Git privada (`refs/omnitron/recovery/handlers-<review>`),
   exporte com `xec recovery-export` e emita com `xec recovery-issue`.
   Verifique os programas de migração históricos da versão incumbente de forma
   independente com `reviewRegistryCliRelease` de
   `@omnitron-dev/omnitron/recovery-review`.
2. **Qualifique o conjunto de versões:** `pnpm exec xec migrate-release plan`
   grava uma definição manual de Pipeline para as versões A, B e C e o commit de
   sondagem do protocolo 3 (adicione `--approval` e `--approval-sha256` de forma
   consistente em `plan`, `enrollment`, `review` e `apply` ao usar um delta de
   handler).
3. **Exporte e compare as entradas de registro:** após o sucesso do Pipeline de
   QA, `pnpm exec xec migrate-release enrollment` exporta o digest de
   qualificação e a impressão digital do proprietário
   (`deploymentAuthorized: false`) antes de vincular o proprietário de dados do
   host.
4. **Revise e aplique:** execute `pnpm exec xec migrate-release review`,
   inspecione o `digest` retornado e, em seguida, execute
   `pnpm exec xec migrate-release apply` com `--review <digest>` e um novo
   `--operation-id <uuid>` em minúsculas.

| Disposição | Significado |
| --- | --- |
| `accepted` | A candidata B passou na verificação e na prontidão estável (`3` janelas saudáveis consecutivas). |
| `returned` | A incumbente A retomou no esquema original verificado, ou a versão de retorno C passou na verificação no esquema avançado. |
| `cancelled` | A cerca inicial de gravadores foi recusada com prova de ausência de alterações. |
| `held` | Não existe próxima ação comprovada; preserve a reserva e inspecione via `xec migrate-release status --operation-id <uuid>`. |

### API do proprietário de dados — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` exporta as primitivas do proprietário de
dados PostgreSQL do lado do host usadas por destinatários registrados
(`OmnitronPreservedDataOwner` sobre um socket Unix privado `0600` em
`$OMNITRON_HOME/migration-owner/owner.sock`):

| Exportação | Responsabilidade |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Vincular um `MigrationContext` aprovado (`qualification`, `layout`), UUID da operação, `MigrationDataHost` e `PostgresMigrationStore` ao socket local autenticado do proprietário Netron |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Cercar papéis de gravadores PostgreSQL entre bancos de dados e ler o estado da barreira |
| `PostgresMigrationStore` / `observePostgresMigration` | Persistir recibos de comandos duráveis, verificar partições mensais e observar o estado físico de esquema/histórico |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Executar transições revisadas de migração preservada e calcular digests canônicos SHA-256 de revisão |
| `reviewRegistryCliRelease` | Verificar programas de migração históricos emitidos pelo registro em relação aos pinos de fonte, SDK e lockfile (`RegistryCliReleaseRequest`) |

Consulte o
[contrato do proprietário de dados instalado](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/PRESERVED-MIGRATIONS.md)
para modos de falha, regras de reconciliação e limites de recuperação.

## Uso programático e limites de responsabilidade {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` é a camada de operação
reutilizável da CLI. Ela é responsável pela limpeza da conexão e retorna
informações de integridade. Runners diretos expõem `up`, `upTo`, `down`,
`reset`, `inspect`, `baseline` e `adoptChecksums`.
`createMigrationRunnerWithPlugins` adiciona hooks de ciclo de vida sem alterar o
motor de execução. Use `migrationSqlClient(db)` para SQL parametrizado na
conexão atual do runner. `loadMigrationFiles(directory)` compartilha o
carregador de arquivos Node com a CLI de compatibilidade e preserva checksums
exportados explicitamente. `migrationLockKey(databaseName)` reproduz a
identidade de lock histórica dessa CLI para hooks de inicialização; mantenha a
mesma identidade em todos os pontos de entrada.

Kysera permanece instalável de forma independente e é responsável pelos
mecanismos de persistência. Titan adiciona DI, ciclo de vida de conexão e
contexto de transação ambiente. Omnitron adiciona padrões operacionais,
comandos e diagnósticos. As aplicações são responsáveis pelas alterações de
esquema e transformações de dados específicas de domínio. A Console consome
resultados de RPC; ela não possui motor de migração e nunca detém credenciais de
banco de dados.

Para recuperação e entrega de notificações, consulte
[Diagnósticos operacionais](diagnostics.md).
