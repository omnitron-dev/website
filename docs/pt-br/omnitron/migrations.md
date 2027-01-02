---
id: "pt-br/omnitron/migrations"
slug: "/pt-br/docs/omnitron/migrations"
title: "Migrações de banco de dados"
description: "Defina, inspecione e execute migrações de banco de dados por meio da API compartilhada e da CLI do Omnitron."
locale: "pt-br"
canonicalId: "omnitron/migrations"
canonicalSha256: "99f600798d795dd6"
---

# Migrações de banco de dados {#database-migrations}

Use `@omnitron-dev/omnitron/migration` para definição, execução e inspeção de
migrações. `omnitron migrate` usa essa mesma API. As aplicações não precisam de
uma dependência separada do Kysera nem de uma segunda CLI de migração.

## Comece com uma configuração {#start-with-one-configuration}

Instale o Omnitron e o driver usado pela sua aplicação. Este exemplo com
PostgreSQL obtém um pool por meio de um adaptador enxuto; ele não inicializa a
DI do Titan nem inicia o daemon.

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

`--config path/to/config.ts` seleciona outra configuração. O comando padrão é
`status`; a inspeção nunca aplica migrações. `--daemon` seleciona
explicitamente o registro e o banco de dados do daemon. Não pode ser combinado
com `--config`. `--to NAME` aplica um prefixo inclusivo; `--steps N` é válido
apenas para `down`. Argumentos inválidos ou conflitantes falham antes de abrir
um banco de dados.

`verify` sai com código 2 para definições alteradas, arquivos ausentes **ou
checksums desconhecidos**. Uma operação bem-sucedida sai com código 0; outras
falhas usam um código de saída diferente de zero e incluem a causa e orientações
de recuperação. A saída JSON usa o contrato normal do Omnitron `{ ok, data }` /
`{ ok: false, error, diagnostic }`.

Escritas diretas de migração via CLI exigem autoridade de ciclo de vida
autônoma. Em um controlador registrado, use o [plano de schema do backend](./cli.md#backend-replacement)
para alterações de schema do daemon. Para um ecossistema autônomo que fornece
scripts de migração de pacotes, `omnitron infra migrate --dry-run` lista os
pacotes resolvidos em ordem de dependência.

## Garantias e limites {#guarantees-and-limits}

| Mecanismo | Comportamento |
| --- | --- |
| Execução | O Kysera controla o mecanismo único, incluindo a CLI e as APIs de compatibilidade do Titan |
| Bloqueio no PostgreSQL | Uma conexão fixada mantém o advisory lock e executa as migrações; um pool de uma conexão funciona |
| Atomicidade padrão | Cada corpo de migração, linha de histórico e checksum são confirmados juntos |
| Atomicidade em lote | `transactionMode: 'batch'` confirma toda a operação em conjunto; exige transações e parada em caso de erros |
| Inspeção | `status`, `inspect` e execuções de simulação (dry runs) não criam tabelas nem adotam histórico |
| Integridade | Definições SQL possuem digests de conteúdo; callbacks arbitrários devem fornecer um `checksum` estável |
| Rollback | Definições ausentes ou handlers `down` ausentes rejeitam todo o plano antes de qualquer rollback |
| Nova tentativa | Nenhuma nova tentativa cega após uma falha de conexão ambígua; inspecione o histórico durável primeiro |
| Limpeza | Os comandos fecham as conexões que possuem e preservam tanto falhas da operação quanto falhas de limpeza |

Novas execuções de migração em PostgreSQL do daemon e SQLite local registram
checksums por meio desse mesmo mecanismo. As definições procedurais mais antigas
do daemon carregam digests de código-fonte SHA-256 declarados, verificados em
CI contra seus arquivos-fonte imutáveis; caminhos de transpilação e instalação
não os alteram. Novas definições SQL usam `defineSqlMigration` para derivar seu
digest diretamente do SQL.

Um banco de dados novo deve passar em `omnitron --json migrate up --daemon`
seguido por `omnitron --json migrate verify --daemon`. Linhas de histórico mais
antigas sem checksums permanecem como `unverified`: nem a inspeção nem outro
`up` inventam integridade histórica ou substituem tempos de execução registrados.
Corpos de migração e histórico existentes não são reescritos ao adicionar uma
declaração de checksum. Atualizar um daemon com essas declarações exige um
guardian compatível com a [transição de metadados verificada](./backend-handoff.md#checksum-metadata-on-existing-migrations).
A CLI candidata reporta um guardian mais antigo antes de alterar o estado do
ciclo de vida; isso é separado da aplicação de uma migração de schema ou da
adoção de hashes históricos.

PostgreSQL e SQLite oferecem suporte a alterações de schema transacionais. DDL
no MySQL pode confirmar implicitamente, portanto o modo em lote recusa MySQL. O
SQLite não possui advisory lock entre processos: gravadores simultâneos podem
falhar com erro de ocupado (busy). Serialize as implantações e trate essa
falha explicitamente. Um processo que possui um pool de driver deve observar
seus eventos de erro assíncronos, bem como promises de consulta rejeitadas.

O modo em lote recebe um handle raiz de banco de dados, não uma transação de
propriedade do chamador. Hooks de conclusão de plugins são executados após a
confirmação do lote. `MigrationHookError.applied` significa que a alteração no
banco de dados foi confirmada mesmo embora seu observador tenha falhado: não
execute novamente o corpo da migração para reparar um observador.

## Adote uma aplicação existente {#adopt-an-existing-application}

Preserve o histórico (journal) implantado, os nomes de versão, a codificação de
checksum e a identidade de bloqueio. Não crie um segundo histórico nem infira a
execução a partir da existência de tabelas.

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

Identidades de bloqueio em texto usam `hashtext` do PostgreSQL, compatível com
aplicações que anteriormente usavam `pg_advisory_xact_lock(hashtext(...))`.
Mantenha a identidade inalterada durante uma implantação contínua (rolling
deployment). Novas aplicações usam um checksum em linha (inline) e um
`execution_order` monotônico; históricos existentes devem optar explicitamente
por seu layout real. O adaptador recusa uma coluna de ordenação solicitada que
não exista. A consulta ao histórico do PostgreSQL segue o `search_path` da
conexão; um `schema` explícito fixa o histórico naquele schema. Um sidecar de
checksum configurado é criado apenas em escritas; a inspeção nunca o cria.
Métodos personalizados de `MigrationHistory` dão suporte a restrições de
armazenamento existentes sem reimplementar execução, transações ou bloqueio.

Uma linha histórica sem checksum é **não verificada** (`unverified`), não uma
prova de código-fonte inalterado. Após revisar os artefatos aplicados, use as
APIs explícitas `adoptChecksums()` ou `baseline(names)` do runner. Ambas obtêm
o bloqueio de migração; nenhuma sobrescreve um digest existente. Um baseline
registra a execução sem rodar o corpo da migração, portanto exige evidência de
que o schema já corresponde.

`createHardenedRunner` e `runMigrationCli` preservam o formato anterior de
histórico, bloqueio e checksum de código-fonte de função do Titan para
implantações existentes. Seu comportamento de confiança no primeiro uso
(trust-on-first-use) e de desvio de rollback permanece como política de
compatibilidade; novas aplicações devem usar `createMigrationRunner`.
Construtores de erro legados são exportados como `LegacyMigrationLockError` e
`LegacyMigrationChecksumError`.

## Migrações pertencentes à stack {#stack-owned-migrations}

Uma dependência de banco de dados não autoriza alterações de schema. Declare um
proprietário de migração pelo alias da sua aplicação; o nome do banco de dados
e o diretório do pacote podem diferir:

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

Um único vínculo (binding) pode ser um objeto em vez de um array. O tipo
`MigrationBinding` é exportado de `@omnitron-dev/omnitron`. Cada módulo exporta
o `defineMigrationConfig` existente mostrado acima. Seu adaptador de histórico,
codificação de checksum e bloqueio permanecem independentes; o array especifica
a ordem de execução, não um histórico mesclado.

`config` é relativo ao `cwd` declarado da aplicação. O build normal do pacote
deve emitir `releaseConfig` dentro de seu payload compilado. Releases locais
selecionadas e implantações remotas usam esse membro exato do artefato
verificado. Membros ausentes, alterados ou que escapam do escopo recusam a
execução; um alias importado mantém o pacote de seu produtor. Não há fallback
para um checkout de código-fonte ou outro migrador.

O mesmo plano normalizado conduz a inicialização local, a implantação remota e
o diagnóstico. Antes do provisionamento, a stack local valida propriedade,
caminhos e destinos de conexão resolvidos. Antes da primeira conexão de
migração, toda config é importada e suas definições são resolvidas em um
processo filho isolado. Fábricas de definição devem apenas carregar definições;
`connect()` é responsável por criar a conexão. A execução então usa
`executeMigrationOperation` do próprio SDK da aplicação. Callbacks de SQL e de
conexão ainda podem falhar em tempo de execução; a verificação prévia
(preflight) não é prova de que uma migração será bem-sucedida.

Uma config recebe a `DATABASE_URL` completa resolvida, incluindo opções de TLS e
sessão. O caminho do banco de dados deve corresponder ao banco de dados
declarado. Opções de query não podem substituir host, porta, banco de dados ou
credenciais da URL. Proprietários conflitantes do mesmo destino resolvido
recusam o plano. A resolução gerenciada de cofre (vault) permanece parte do
contrato de ambiente existente da stack; segredos nunca trafegam como argumentos
de comando.

A preparação da migração valida `settings.appEnv` contra todas as aplicações na
stack antes de selecionar os proprietários de migração. Aplicações que não
realizam migração podem ter suas próprias substituições de ambiente; um nome de
aplicação desconhecido ainda recusa o plano. Cada migrador selecionado recebe
apenas seu próprio ambiente de aplicação resolvido, incluindo segredos
gerenciados, em vez do ambiente de outros membros da stack.

Todos os programas solicitados são preparados antes de executar qualquer um.
Uma migração falhada bloqueia a ativação da aplicação candidata, e uma migração
interrompida nunca é tentada novamente de forma automática. Registros confirmados
anteriormente permanecem confirmados: não há transação global entre registros
ou bancos de dados. Use alterações de schema compatíveis, backups e
`status`/`verify` antes de decidir como retomar.

Proprietários explícitos de migração em stacks remotas devem ocupar um nó
inequívoco, processado antes dos consumidores. Vários proprietários distribuídos
por nós diferentes são recusados antes do provisionamento: o caminho de
implantação atual não possui barreira global de migração. Uma aplicação replicada
não é reduzida silenciosamente a um proprietário de migração arbitrário.

### Scripts existentes {#existing-scripts}

`migrate: true` preserva o programa convencional `src/database/migrate.ts` →
`dist/database/migrate.js`, com o nome do banco de dados como seu alias de
aplicação. Para essa grafia de compatibilidade, um `cwd` omitido/raiz mantém
`apps/<database>`; outro `cwd` declarado tem precedência. O script recebe
`DATABASE_URL` e os campos de conexão com prefixo de app do produtor original.
Esse contrato legado não consegue preservar opções de query da URL e as recusa
em vez de descartar configurações de TLS ou roteamento. `migrationDir`, que
nunca controlou a execução, é recusado com a orientação de declarar um vínculo
explícito.

Opt-in ausente ou falso significa nenhuma migração. Nós remotos não inferem
mais permissão a partir de `DATABASE_URL` nem da presença de um script
convencional. Vínculos booleanos legados descrevem o banco de dados local de
cada nó; use um proprietário explícito para um banco de dados compartilhado.
Alocações de nós não proprietários nunca provisionam nem migram os serviços de
seu controlador.

### Pré-visualização e diagnóstico {#preview-and-diagnosis}

Para uma stack registrada, as migrações são executadas por meio do contrato de
revisão e execução `OmnitronProject` do daemon (`reviewStackMigrations`,
`migrateStack`, `getStackMigration`):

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

# 5. Review and execute prepared local release migrations with a per-program ledger:
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json --dry-run
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json \
  --review <migration-digest> --request-id <operation-uuid>
```

Adicionar `--release <id> --ledger <file>` (array JSON ordenado de até 512 KiB
por programa de migração) encaminha por meio de
`OmnitronProject.reviewReleaseMigrations` e `migrateRelease`, validando o ledger
de cada programa contra os vínculos PostgreSQL retidos, revisando no máximo uma
alteração de montagem de gateway somente leitura (`gatewayTransition`,
`activationAuthorized: false`), reportando conflitos ativos de recursos *antes*
do desligamento da aplicação (e verificando novamente imediatamente antes da
execução) e admitindo contorno revisado de dump desconhecido apenas em um
contêiner PostgreSQL comprovadamente aposentado (`retiredBackup`).

Um `omnitron infra migrate --stack <project>/<stack>` simples sem `--dry-run`,
`--status` ou ambos `--review <sha256>` e `--request-id <uuid>` é recusado antes
de abrir qualquer conexão com o banco de dados. Reutilizar um `--request-id`
existente nunca executa novamente uma migração; em vez disso, inspecione seu
estado com `--status <uuid>`. Um `[app]` opcional restringe a revisão ou
execução a um alias de aplicação. `--status` sai com código diferente de zero
sempre que o `state` do recibo não for `succeeded`.

Sem `--stack`, em um ecossistema autônomo sem política de migração de stack
registrada, `omnitron infra migrate [app] [--dry-run]` resolve os pacotes do
workspace com um script `migrate` e executa `pnpm run migrate` uma vez por
pacote em ordem de dependência. Uma política explícita `migrate: false` nunca
recorre aos scripts do workspace.

O diagnóstico de stack no Console e na CLI mostra proprietários e
disponibilidade de programas sem executar configs nem abrir uma conexão com o
banco de dados. Acesso ao banco de dados, compatibilidade de schema e conclusão
de migração permanecem evidências separadas. Workers de tempo de execução devem
inspecionar seu schema necessário por meio da API somente leitura do runner, em
vez de aplicar DDL na inicialização.

## Verifique uma versão de retorno antes da primeira escrita {#post-write-recovery}

Suponha que uma nova versão adicione uma coluna e comece a gravar nela. A aplicação que estava em execução anteriormente pode não compreender mais as linhas armazenadas. Revise três versões emitidas antes de agendar um ensaio.

| Papel | Pergunta |
| --- | --- |
| `incumbent` | Qual versão atende ao tráfego atualmente? |
| `candidate` | Quais arquivos de migração a versão proposta adiciona? |
| `recovery` | Qual versão de retorno pode preservar esse histórico após o início das escritas? |

O ponto de entrada do lado do servidor `@omnitron-dev/omnitron/recovery-review` lê fontes Git locais, manifestos e arquivos compactados. Esse auxiliar retorna os caminhos de migração a serem examinados em QA.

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

Informe `registeredRoot` como o diretório físico absoluto de configuração e `apps` como a lista completa de aliases de artefatos, incluindo payloads estáticos. Cada papel precisa de seus próprios `release`, `manifestSha256`, `storeRoot` e `sourceRoot`. Use os bytes do manifesto emitido e um checkout limpo do código-fonte com o mesmo prefixo de configuração do projeto registrado.

Uma incompatibilidade pode identificar arquivos não registrados, fontes ausentes ou checksums alterados. Mantenha os inventários originais e investigue o papel afetado. `reviewHistoricalMigrationScope` pode explicar o limite histórico do produtor para um empacotador compatível. Ele não concede permissão para implantar.

O mesmo ponto de entrada `@omnitron-dev/omnitron/recovery-review` também exporta os auxiliares de recuperação de handlers e de verificação de transcrição usados durante a qualificação offline:

- `prepareHandlerRecovery(request)` e `stageHandlerRecoveryInputs(request, staging)` validam e preparam entradas de alteração de handlers nos três papéis.
- `reviewHandlerRecovery(request, proof)` verifica o plano de recuperação preparado em relação às evidências de replay capturadas (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` valida entradas de perfil esbuild fixadas (`EsbuildProfile`, `EsbuildPins`) entre os artefatos da versão.
- `verifyRecoveryTranscript(input)` verifica uma transcrição de recuperação registrada em relação aos resultados esperados de qualificação (`RecoveryQualificationExpected`).

Uma revisão bem-sucedida do código-fonte ainda deixa uma questão de compatibilidade de dados. Execute o Pipeline de qualificação de recuperação em QA isolado, exercite as novas escritas e verifique a versão de retorno em relação a essas linhas. Guarde o ID da execução bem-sucedida e o commit de sondagem (`probeCommit` aceita OIDs Git completos em minúsculas, SHA-1 de 40 caracteres ou SHA-256 de 64 caracteres, tanto no Console quanto em `reviewedDeploymentRecovery`). Consulte os [requisitos de evidência de versão](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/README.md#check-three-issued-releases-offline).

## Migrações aditivas revisadas do PostgreSQL e proprietário de dados {#reviewed-additive-postgres-migrations}

As verificações comuns de implantação `preserve` e `seamless` rejeitam adições ao histórico de migrações. Para aplicar uma migração aditiva revisada do PostgreSQL entre uma versão ativa imutável **A** (em operação), uma candidata preparada **B** e uma versão de retorno preparada distinta **C** (que compartilha o histórico de migrações e os arquivos estáticos de B, sendo capaz de atender dados gravados por B), use `pnpm exec xec migrate-release` em conjunto com um proprietário de dados PostgreSQL instalado de forma independente no destinatário.

### Pré-requisitos {#reviewed-additive-prerequisites}

- Logins separados de banco de dados para aplicação e migração, com controle externo sobre todos os gravadores.
- Um ponto de restauração verificado e armazenamento de auditoria no controlador.
- Evidências isoladas de ensaio completo e interrompido em QA (incluindo replay) produzidas por uma definição de Pipeline revisada e verificadas antes do registro.
- Implantações existentes mantêm sua política de migração atual até serem explicitamente registradas; a CLI não pode registrar um proprietário de dados em um host.

### Fluxo de trabalho do operador {#reviewed-additive-workflow}

1. **Prepare uma versão de retorno com o mesmo SDK (quando necessário):** use `pnpm exec xec recovery-handlers --dry-run` (e depois `--review <digest>`) para preparar substituições revisadas de handlers TypeScript em relação ao commit B em uma referência Git privada (`refs/omnitron/recovery/handlers-<review>`), exporte com `xec recovery-export` e emita com `xec recovery-issue`. Verifique os programas históricos de migração em operação de forma independente com `reviewRegistryCliRelease` de `@omnitron-dev/omnitron/recovery-review`.
2. **Qualifique o conjunto de versões:** `pnpm exec xec migrate-release plan` grava uma definição manual de Pipeline para as versões A, B e C e o commit de sondagem do protocolo 3 (adicione `--approval` e `--approval-sha256` de forma consistente em `plan`, `enrollment`, `review` e `apply` ao usar um delta de handler).
3. **Exporte e compare as entradas de registro:** após o sucesso do Pipeline de QA, `pnpm exec xec migrate-release enrollment` exporta o digest de qualificação e a impressão digital do proprietário (`deploymentAuthorized: false`) antes de vincular o proprietário de dados do host.
4. **Revise e aplique:** execute `pnpm exec xec migrate-release review`, inspecione o `digest` retornado e, em seguida, execute `pnpm exec xec migrate-release apply` com `--review <digest>` e um novo `--operation-id <uuid>` em minúsculas.

| Disposição | Significado |
| --- | --- |
| `accepted` | A candidata B passou na verificação e atingiu prontidão estável (`3` janelas íntegras consecutivas). |
| `returned` | A versão em operação A retomou no esquema verificado original, ou a versão de retorno C passou na verificação no esquema avançado. |
| `cancelled` | A barreira inicial de gravadores foi recusada com comprovação de ausência de alterações. |
| `held` | Não existe nenhuma próxima ação comprovada; preserve a reserva e inspecione via `xec migrate-release status --operation-id <uuid>`. |

### API do proprietário de dados — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` exporta as primitivas do proprietário de dados PostgreSQL no lado do host usadas pelos destinatários registrados (`OmnitronPreservedDataOwner` sobre um socket Unix privado `0600` em `$OMNITRON_HOME/migration-owner/owner.sock`):

| Exportação | Responsabilidade |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Vincula um `MigrationContext` aprovado (`qualification`, `layout`), o UUID da operação, `MigrationDataHost` e `PostgresMigrationStore` ao socket local autenticado do proprietário Netron |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Bloqueia papéis gravadores do PostgreSQL entre bancos de dados e lê o estado da barreira |
| `PostgresMigrationStore` / `observePostgresMigration` | Persiste recibos de comando duráveis, verifica partições mensais e observa o estado físico do esquema e do histórico |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Executa transições revisadas de migração preservada e calcula digests canônicos SHA-256 de revisão |
| `reviewRegistryCliRelease` | Verifica programas históricos de migração emitidos pelo registro em relação às fixações de código-fonte, SDK e lockfile (`RegistryCliReleaseRequest`) |

Consulte o [contrato do proprietário de dados instalado](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/PRESERVED-MIGRATIONS.md) para modos de falha, regras de reconciliação e limites de recuperação.

## Uso programático e limites de responsabilidade {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` é a camada de operação reutilizável da CLI. Ela é responsável pela limpeza da conexão e retorna informações de integridade. Os executores diretos expõem `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` e `adoptChecksums`. `createMigrationRunnerWithPlugins` adiciona hooks de ciclo de vida sem alterar o motor de execução. Use `migrationSqlClient(db)` para SQL parametrizado na conexão atual do executor. `loadMigrationFiles(directory)` compartilha o carregador de arquivos Node com a CLI de compatibilidade e preserva os checksums explícitos exportados. `migrationLockKey(databaseName)` reproduz a identidade histórica de bloqueio dessa CLI para hooks de inicialização; mantenha a mesma identidade em todos os pontos de entrada.

O Kysera permanece instalável de forma independente e é responsável pelos mecanismos de persistência. O Titan adiciona DI, ciclo de vida de conexão e contexto de transação ambiente. O Omnitron adiciona padrões operacionais, comandos e diagnósticos. As aplicações são responsáveis pelas alterações de esquema e pelas transformações de dados específicas de domínio. O Console consome resultados RPC; ele não possui motor de migração e nunca detém credenciais de banco de dados.

Para recuperação e entrega de notificações, consulte [Diagnósticos operacionais](diagnostics.md).
