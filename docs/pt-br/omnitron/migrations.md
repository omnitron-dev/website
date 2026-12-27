---
id: "pt-br/omnitron/migrations"
slug: "/pt-br/docs/omnitron/migrations"
title: "Migrações de banco de dados"
description: "Defina, inspecione e execute migrações de banco de dados por meio da API e da CLI compartilhadas do Omnitron."
locale: "pt-br"
canonicalId: "omnitron/migrations"
canonicalSha256: "762a339a356e5260"
---

# Migrações de banco de dados {#database-migrations}

Use `@omnitron-dev/omnitron/migration` para definir, executar e inspecionar
migrações. `omnitron migrate` usa essa mesma API. As aplicações não precisam de
uma dependência separada do Kysera nem de uma segunda CLI de migração.

## Comece com uma única configuração {#start-with-one-configuration}

Instale o Omnitron e o driver usado pela sua aplicação. Este exemplo com PostgreSQL
obtém um pool por meio de um adaptador enxuto; ele não inicializa a DI do Titan
nem inicia o daemon.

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
`status`; a inspeção nunca aplica migrações. `--daemon` seleciona explicitamente
o registro e o banco de dados do daemon e não pode ser combinado com `--config`.
`--to NAME` aplica um prefixo inclusivo; `--steps N` é válido apenas para `down`.
Argumentos inválidos ou conflitantes falham antes de abrir o banco de dados.

`verify` sai com código 2 quando há definições alteradas, arquivos ausentes **ou
checksums desconhecidos**. Uma operação bem-sucedida sai com código 0; outras
falhas retornam um código de saída diferente de zero e incluem a causa e orientações
de recuperação. A saída JSON segue o contrato padrão `{ ok, data }` /
`{ ok: false, error, diagnostic }` do Omnitron.

Gravações diretas de migração via CLI exigem autoridade de ciclo de vida autônoma (standalone). Em um controlador registrado, use o [plano de esquema de backend](./cli.md#backend-replacement) para alterações de esquema do daemon. Para um ecossistema standalone que fornece scripts de migração de pacotes, `omnitron infra migrate --dry-run` lista os pacotes resolvidos na ordem de dependência.

## Garantias e limites {#guarantees-and-limits}

| Mecanismo | Comportamento |
| --- | --- |
| Execução | O Kysera controla o mecanismo único, incluindo a CLI e as APIs de compatibilidade do Titan |
| Bloqueio no PostgreSQL | Uma única conexão fixada mantém o advisory lock e executa as migrações; um pool de uma conexão funciona |
| Atomicidade padrão | O corpo de cada migração, a linha de histórico e o checksum são confirmados juntos |
| Atomicidade em lote | `transactionMode: 'batch'` confirma toda a operação em conjunto; exige transações e interrupção em caso de erro |
| Inspeção | `status`, `inspect` e execuções de simulação (`dry run`) não criam tabelas nem adotam histórico |
| Integridade | Definições SQL possuem digests de conteúdo; callbacks arbitrários devem fornecer um `checksum` estável |
| Rollback | Definições ausentes ou handlers `down` ausentes rejeitam todo o plano antes de qualquer rollback |
| Nova tentativa | Não há nova tentativa cega após uma falha ambígua de conexão; inspecione primeiro o histórico persistente |
| Limpeza | Os comandos fecham as conexões que possuem e preservam tanto falhas da operação quanto falhas de limpeza |

Novas execuções de migração em PostgreSQL do daemon e em SQLite local registram
checksums por meio desse mesmo mecanismo. As definições procedurais mais antigas
do daemon carregam digests de origem SHA-256 declarados, verificados em relação
aos seus arquivos-fonte imutáveis no CI; os caminhos de transpilação e instalação
não os alteram. Novas definições SQL usam `defineSqlMigration` para derivar seu
digest diretamente do SQL.

Um banco de dados novo deve passar por `omnitron --json migrate up --daemon` seguido
de `omnitron --json migrate verify --daemon`. Linhas de registro (journal) mais
antigas sem checksums permanecem como `unverified`: nem a inspeção nem outro `up`
inventam integridade histórica ou substituem os horários de execução registrados.
Os corpos de migração e o histórico existentes não são reescritos ao adicionar uma
declaração de checksum. Atualizar um daemon com essas declarações exige um guardian
que suporte a
[transição verificada de metadados](./backend-handoff.md#checksum-metadata-on-existing-migrations).
A CLI candidata relata um guardian mais antigo antes de alterar o estado do ciclo
de vida; isso é separado da aplicação de uma migração de esquema ou da adoção de
hashes históricos.

PostgreSQL e SQLite suportam alterações de esquema transacionais. A DDL do MySQL
pode realizar commit implícito, portanto o modo em lote recusa MySQL. O SQLite não
possui advisory lock entre processos: gravadores simultâneos podem falhar com erro
de banco ocupado (busy). Serialize as implantações e trate essa falha explicitamente.
Um processo que detém um pool de driver deve observar seus eventos de erro
assíncronos, bem como promises de consulta rejeitadas.

O modo em lote recebe um handle raiz do banco de dados, não uma transação
pertencente ao chamador. Os hooks de conclusão de plugin são executados após o
commit do lote. `MigrationHookError.applied` significa que a alteração no banco
de dados foi confirmada mesmo que seu observador tenha falhado: não execute
novamente o corpo da migração para reparar um observador.

## Adote uma aplicação existente {#adopt-an-existing-application}

Preserve o registro (journal) implantado, os nomes de versão, a codificação de
checksum e a identidade de bloqueio. Não crie um segundo registro nem infira a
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
Mantenha a identidade inalterada durante uma implantação contínua (rolling deployment).
Novas aplicações usam um checksum em linha e uma `execution_order` monotônica;
registros existentes devem optar explicitamente pelo seu layout real. O adaptador
recusa uma coluna de ordenação solicitada que não exista. A consulta ao histórico
no PostgreSQL segue o `search_path` da conexão; um `schema` explícito fixa o
registro naquele esquema. Um sidecar de checksum configurado é criado apenas em
gravações; a inspeção nunca o cria. Métodos personalizados de `MigrationHistory`
dão suporte a restrições de armazenamento existentes sem reimplementar execução,
transações ou bloqueios.

Uma linha histórica sem checksum é **não verificada**, não uma prova de que o
código-fonte não foi alterado. Após revisar os artefatos aplicados, use as APIs
explícitas `adoptChecksums()` ou `baseline(names)` do runner. Ambas adquirem o
bloqueio de migração e nenhuma delas sobrescreve um digest existente. Uma linha de
base (baseline) registra a execução sem rodar o corpo da migração, portanto exige
evidência de que o esquema já corresponde.

`createHardenedRunner` e `runMigrationCli` preservam o formato anterior de
registro, bloqueio e checksum de código-fonte de função do Titan para implantações
existentes. Seu comportamento de trust-on-first-use e rollback-drift permanece como
política de compatibilidade; novas aplicações devem usar `createMigrationRunner`.
Os construtores de erro legados são exportados como `LegacyMigrationLockError` e
`LegacyMigrationChecksumError`.

## Migrações de propriedade da stack {#stack-owned-migrations}

Uma dependência de banco de dados não autoriza alterações de esquema. Declare um
proprietário de migração pelo seu alias de aplicação; o nome do banco de dados e
o diretório do pacote podem ser diferentes:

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

Uma única vinculação pode ser um objeto em vez de um array. O tipo
`MigrationBinding` é exportado de `@omnitron-dev/omnitron`. Cada módulo exporta o
`defineMigrationConfig` existente mostrado acima. Seu adaptador de histórico,
codificação de checksum e bloqueio permanecem independentes; o array especifica a
ordem de execução, não um registro mesclado.

`config` é relativo ao `cwd` declarado da aplicação. O build comum do pacote deve
emitir `releaseConfig` dentro de seu payload compilado. Releases locais selecionados
e implantações remotas usam exatamente esse membro do artefato verificado. Membros
ausentes, alterados ou que escapem do diretório recusam a execução; um alias
importado mantém o pacote de seu produtor. Não há fallback para um checkout de
código-fonte ou para outro migrador.

O mesmo plano normalizado conduz a inicialização local, a implantação remota e o
diagnóstico. Antes do provisionamento, a stack local valida a propriedade, os
caminhos e os destinos de conexão resolvidos. Antes da primeira conexão de
migração, cada configuração é importada e suas definições são resolvidas em um
processo filho isolado. As fábricas de definição devem apenas carregar definições;
`connect()` é responsável por criar a conexão. A execução então usa
`executeMigrationOperation` do próprio SDK da aplicação. Callbacks de SQL e de
conexão ainda podem falhar em tempo de execução; a verificação prévia não garante
que uma migração terá sucesso.

Uma configuração recebe a `DATABASE_URL` completa resolvida, incluindo opções de
TLS e de sessão. O caminho do banco de dados deve corresponder ao banco de dados
declarado. Opções de query não podem substituir o host, a porta, o banco de dados
ou as credenciais da URL. Proprietários conflitantes do mesmo destino resolvido
recusam o plano. A resolução gerenciada de cofre (vault) permanece parte do contrato
de ambiente existente da stack; segredos nunca trafegam como argumentos de comando.

A preparação da migração valida `settings.appEnv` em relação a todas as aplicações
na stack antes de selecionar os proprietários de migração. Aplicações que não
executam migrações podem ter suas próprias substituições de ambiente; um nome de
aplicação desconhecido ainda recusa o plano. Cada migrador selecionado recebe
apenas seu próprio ambiente de aplicação resolvido, incluindo segredos gerenciados,
em vez do ambiente de outros membros da stack.

Todos os programas solicitados são preparados antes da execução de qualquer um
deles. Uma migração com falha bloqueia a ativação da aplicação candidata, e uma
migração interrompida nunca é tentada novamente de forma automática. Registros
previamente confirmados permanecem confirmados: não existe transação global entre
registros ou bancos de dados. Use alterações de esquema compatíveis, backups e
`status`/`verify` antes de decidir como retomar.

Proprietários explícitos de migração em stacks remotas devem ocupar um único nó
inequívoco, processado antes dos consumidores. Múltiplos proprietários distribuídos
em nós diferentes são recusados antes do provisionamento: o caminho atual de
implantação não possui uma barreira global de migração. Uma aplicação replicada não
é reduzida silenciosamente a um proprietário de migração arbitrário.

### Scripts existentes {#existing-scripts}

`migrate: true` preserva o programa convencional `src/database/migrate.ts` →
`dist/database/migrate.js`, com o nome do banco de dados como seu alias de
aplicação. Para essa grafia de compatibilidade, um `cwd` omitido ou raiz mantém
`apps/<database>`; outro `cwd` declarado tem precedência. O script recebe
`DATABASE_URL` e os campos de conexão com prefixo da aplicação do produtor
original. Esse contrato legado não consegue preservar opções de query da URL e as
recusa em vez de descartar configurações de TLS ou de roteamento. `migrationDir`,
que nunca controlou a execução, é recusado com a orientação de declarar uma
vinculação explícita.

A ausência de opção explícita ou um valor `false` significa que não há migração.
Nós remotos não inferem mais permissão a partir de `DATABASE_URL` ou da presença de
um script convencional. Vinculações booleanas legadas descrevem o banco de dados
local de cada nó; use um proprietário explícito para um banco de dados compartilhado.
Alocações de nós não proprietários nunca provisionam ou migram os serviços de seu
controlador.

### Pré-visualização e diagnóstico {#preview-and-diagnosis}

Para uma stack registrada, as migrações são executadas por meio do contrato de
revisão e execução do `OmnitronProject` do daemon (`reviewStackMigrations`,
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
```

Um comando `omnitron infra migrate --stack <project>/<stack>` isolado, sem
`--dry-run`, `--status` ou ambos `--review <sha256>` e `--request-id <uuid>`, é
recusado antes de abrir qualquer conexão com o banco de dados. Reutilizar um
`--request-id` existente nunca executa uma migração novamente; em vez disso,
inspecione seu estado com `--status <uuid>`. O argumento opcional `[app]` restringe
a revisão ou execução a um único alias de aplicação. `--status` sai com código
diferente de zero sempre que o campo `state` do recibo não for `succeeded`.

Sem `--stack`, em um ecossistema standalone sem política de migração de stack
registrada, `omnitron infra migrate [app] [--dry-run]` resolve os pacotes do
workspace com um script `migrate` e executa `pnpm run migrate` uma vez por pacote
na ordem de dependência. Uma política explícita `migrate: false` nunca recorre aos
scripts do workspace.

O diagnóstico de stack no Console e na CLI exibe os proprietários e a disponibilidade
de programas sem executar configurações nem abrir uma conexão com o banco de dados.
O acesso ao banco de dados, a compatibilidade de esquema e a conclusão da migração
permanecem como evidências separadas. Workers em tempo de execução devem inspecionar
o esquema necessário por meio da API somente leitura do runner, em vez de aplicar
DDL na inicialização.

## Verifique uma versão de retorno antes da primeira escrita {#post-write-recovery}

Suponha que uma nova versão adicione uma coluna e comece a gravar nela. A aplicação que estava em execução anteriormente pode não compreender mais as linhas armazenadas. Revise três versões emitidas antes de agendar um ensaio.

| Papel | Pergunta |
| --- | --- |
| `incumbent` | Qual versão atende ao tráfego atualmente? |
| `candidate` | Quais arquivos de migração a versão proposta adiciona? |
| `recovery` | Qual versão de retorno consegue preservar esse histórico após o início das escritas? |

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

Forneça `registeredRoot` como o diretório físico absoluto de configuração e `apps` como a lista completa de aliases de artefatos, incluindo cargas úteis estáticas. Cada papel precisa de seu próprio `release`, `manifestSha256`, `storeRoot` e `sourceRoot`. Use os bytes do manifesto emitido e um checkout limpo do código-fonte com o mesmo prefixo de configuração do projeto registrado.

Uma incompatibilidade pode identificar arquivos não registrados, fontes ausentes ou checksums alterados. Mantenha os inventários originais e investigue o papel afetado. `reviewHistoricalMigrationScope` pode explicar o limite histórico do produtor para um empacotador suportado. Ele não concede permissão para implantar.

O mesmo ponto de entrada `@omnitron-dev/omnitron/recovery-review` também exporta os auxiliares de recuperação de handlers e verificação de transcrições usados durante a qualificação offline:

- `prepareHandlerRecovery(request)` e `stageHandlerRecoveryInputs(request, staging)`
  validam e preparam entradas de alteração de handlers nos três papéis.
- `reviewHandlerRecovery(request, proof)` verifica o plano de recuperação preparado
  em relação às evidências de replay capturadas (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` valida entradas fixadas de perfil do esbuild
  (`EsbuildProfile`, `EsbuildPins`) entre os artefatos da versão.
- `verifyRecoveryTranscript(input)` verifica uma transcrição de recuperação gravada
  em relação aos resultados de qualificação esperados (`RecoveryQualificationExpected`).

Uma revisão bem-sucedida do código-fonte ainda deixa uma questão de compatibilidade de dados em aberto.
Execute o Pipeline de qualificação de recuperação em um ambiente de QA isolado, exercite as novas
escritas e verifique a versão de retorno em relação a essas linhas. Guarde o ID da execução
bem-sucedida e o commit de verificação. Consulte os
[requisitos de evidência de versão](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline).

## Uso programático e limites de responsabilidade {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` é a camada de operação reutilizável
da CLI. Ela é responsável pela limpeza da conexão e retorna informações de integridade.
Os executores diretos expõem `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` e
`adoptChecksums`. `createMigrationRunnerWithPlugins` adiciona hooks de ciclo de vida sem
alterar o mecanismo de execução. Use `migrationSqlClient(db)` para SQL parametrizado
na conexão atual do executor. `loadMigrationFiles(directory)` compartilha o carregador
de arquivos Node com a CLI de compatibilidade e preserva checksums explícitos exportados.
`migrationLockKey(databaseName)` reproduz a identidade histórica de bloqueio dessa CLI
para hooks de inicialização; mantenha a mesma identidade em todos os pontos de entrada.

O Kysera permanece instalável de forma independente e é responsável pelos mecanismos de persistência.
O Titan adiciona DI, ciclo de vida de conexão e contexto de transação ambiente. O Omnitron
adiciona padrões operacionais, comandos e diagnósticos. As aplicações são responsáveis pelas
alterações de esquema e transformações de dados específicas do domínio. O Console consome
resultados de RPC; ele não possui mecanismo de migração e nunca detém credenciais de banco de dados.

Para recuperação e entrega de notificações, consulte [Diagnósticos operacionais](diagnostics.md).
