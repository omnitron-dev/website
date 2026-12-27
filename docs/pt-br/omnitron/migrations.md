---
id: "pt-br/omnitron/migrations"
slug: "/pt-br/docs/omnitron/migrations"
title: "Migrações de banco de dados"
description: "Defina, inspecione e execute migrações de banco de dados por meio da API e da CLI compartilhadas do Omnitron."
locale: "pt-br"
canonicalId: "omnitron/migrations"
canonicalSha256: "79d565c4817b41f0"
---

# Migrações de banco de dados {#database-migrations}

Use `@omnitron-dev/omnitron/migration` para definições, execução e inspeção de
migrações. `omnitron migrate` usa essa mesma API. As aplicações não precisam de
uma dependência separada do Kysera nem de uma segunda CLI de migração.

## Comece com uma configuração {#start-with-one-configuration}

Instale o Omnitron e o driver usado pela sua aplicação. Este exemplo com
PostgreSQL obtém um pool por meio de um adaptador enxuto; ele não inicializa o
Titan DI nem inicia o daemon.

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
o registro e o banco de dados do daemon. Ele não pode ser combinado com
`--config`. `--to NAME` aplica um prefixo inclusivo; `--steps N` é válido apenas
para `down`. Argumentos inválidos ou conflitantes falham antes da abertura de um
banco de dados.

`verify` encerra com código 2 para definições alteradas, arquivos ausentes **ou
checksums desconhecidos**. Uma operação bem-sucedida encerra com código 0; outras
falhas usam um código de saída diferente de zero e incluem a causa e orientações
de recuperação. A saída em JSON usa o contrato normal `{ ok, data }` /
`{ ok: false, error, diagnostic }` do Omnitron.

Escritas diretas de migração via CLI exigem autoridade de ciclo de vida autônoma
(standalone). Em um controlador registrado, use o
[plano de schema do backend](./cli.md#backend-replacement) para alterações de
schema do daemon. Para um ecossistema standalone que fornece scripts de migração
de pacotes, `omnitron infra migrate --dry-run` lista os pacotes resolvidos em
ordem de dependência.

## Garantias e limites {#guarantees-and-limits}

| Mecanismo | Comportamento |
| --- | --- |
| Execução | O Kysera mantém o motor único, incluindo a CLI e as APIs de compatibilidade do Titan |
| Bloqueio no PostgreSQL | Uma conexão fixada mantém o advisory lock e executa as migrações; um pool de uma conexão funciona |
| Atomicidade padrão | O corpo de cada migração, a linha de histórico e o checksum são confirmados (commit) juntos |
| Atomicidade em lote | `transactionMode: 'batch'` faz commit de toda a operação em conjunto; exige transações e interrupção em caso de erros |
| Inspeção | `status`, `inspect` e execuções simuladas (dry runs) não criam tabelas nem adotam histórico |
| Integridade | Definições SQL possuem digests de conteúdo; callbacks arbitrários devem fornecer um `checksum` estável |
| Rollback | Definições ausentes ou handlers `down` ausentes rejeitam todo o plano antes de qualquer rollback |
| Nova tentativa | Nenhuma nova tentativa cega após uma falha de conexão ambígua; inspecione o histórico durável primeiro |
| Limpeza | Os comandos encerram as conexões sob sua posse e preservam tanto falhas da operação quanto falhas de limpeza |

Novas execuções de migração em PostgreSQL do daemon e em SQLite local registram
checksums por meio desse mesmo motor. As definições procedurais mais antigas do
daemon carregam digests de origem SHA-256 declarados, verificados em relação aos
seus arquivos-fonte imutáveis no CI; caminhos de transpilação e instalação não os
alteram. Novas definições SQL usam `defineSqlMigration` para derivar seu digest
diretamente do SQL.

Um banco de dados novo deve passar por `omnitron --json migrate up --daemon`
seguido de `omnitron --json migrate verify --daemon`. Linhas antigas do journal
sem checksums permanecem como `unverified`: nem a inspeção nem outro `up` inventam
integridade histórica ou substituem os horários de execução registrados. Corpos
de migração e históricos existentes não são reescritos ao adicionar uma
declaração de checksum. Atualizar um daemon com essas declarações exige um
guardian que suporte a
[transição verificada de metadados](./backend-handoff.md#checksum-metadata-on-existing-migrations).
A CLI candidata reporta um guardian mais antigo antes de alterar o estado do
ciclo de vida; isso é separado da aplicação de uma migração de schema ou da
adoção de hashes históricos.

PostgreSQL e SQLite oferecem suporte a alterações transacionais de schema. A DDL
do MySQL pode realizar commit implícito, portanto o modo em lote recusa o MySQL.
O SQLite não possui advisory lock entre processos: gravadores concorrentes podem
falhar com um erro de ocupado (busy). Serialize as implantações e trate essa
falha explicitamente. Um processo que detém um pool de driver deve observar seus
eventos de erro assíncronos, bem como promises de consulta rejeitadas.

O modo em lote recebe um handle raiz do banco de dados, e não uma transação
pertencente ao chamador. Os hooks de conclusão de plugins são executados após o
commit do lote. `MigrationHookError.applied` significa que a alteração no banco
de dados foi confirmada mesmo que seu observador tenha falhado: não execute
novamente o corpo da migração para reparar um observador.

## Adote uma aplicação existente {#adopt-an-existing-application}

Preserve o journal implantado, os nomes de versão, a codificação de checksum e a
identidade do lock. Não crie um segundo journal nem infira a execução a partir
da existência de tabelas.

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

Identidades de lock em texto usam `hashtext` do PostgreSQL, compatível com
aplicações que anteriormente usavam `pg_advisory_xact_lock(hashtext(...))`.
Mantenha a identidade inalterada durante uma implantação gradual (rolling
deployment). Novas aplicações usam um checksum inline e uma coluna monotônica
`execution_order`; journals existentes devem optar explicitamente pelo seu
layout real. O adaptador recusa uma coluna de ordenação solicitada que não
exista. A consulta de histórico no PostgreSQL segue o `search_path` da conexão;
um `schema` explícito fixa o journal a esse schema. Um sidecar de checksum
configurado é criado apenas em escritas; a inspeção nunca o cria. Métodos
personalizados de `MigrationHistory` dão suporte a restrições de armazenamento
existentes sem reimplementar execução, transações ou bloqueio.

Uma linha histórica sem checksum é **não verificada**, não prova de
código-fonte inalterado. Após revisar os artefatos aplicados, use as APIs
explícitas `adoptChecksums()` ou `baseline(names)` do executor (runner). Ambas
adquirem o lock de migração; nenhuma delas sobrescreve um digest existente. Um
baseline registra a execução sem executar o corpo da migração, portanto exige
evidências de que o schema já corresponde.

`createHardenedRunner` e `runMigrationCli` preservam o formato anterior de
journal, lock e checksum de código de função do Titan para implantações
existentes. Seu comportamento de trust-on-first-use e desvio de rollback
(rollback-drift) permanecem como políticas de compatibilidade; novas aplicações
devem usar `createMigrationRunner`. Construtores de erro legados são exportados
como `LegacyMigrationLockError` e `LegacyMigrationChecksumError`.

## Migrações pertencentes à stack {#stack-owned-migrations}

Uma dependência de banco de dados não autoriza alterações de schema. Declare um
proprietário de migração pelo seu alias de aplicação; o nome do banco de dados e
o diretório do pacote podem diferir:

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

Um único vínculo pode ser um objeto em vez de um array. O tipo
`MigrationBinding` é exportado de `@omnitron-dev/omnitron`. Cada módulo exporta o
`defineMigrationConfig` existente mostrado acima. Seu adaptador de histórico,
codificação de checksum e lock permanecem independentes; o array especifica a
ordem de execução, não um journal mesclado.

`config` é relativo ao `cwd` declarado da aplicação. O build normal do pacote
deve emitir `releaseConfig` dentro de seu payload compilado. Releases locais
selecionados e implantações remotas usam exatamente esse membro do artefato
verificado. Membros ausentes, alterados ou que escapem do diretório recusam a
execução; um alias importado mantém o pacote de seu produtor. Não há fallback
para um checkout do código-fonte ou para outro migrador.

O mesmo plano normalizado orienta a inicialização local, a implantação remota e
o diagnóstico. Antes do provisionamento, a stack local valida a propriedade, os
caminhos e os destinos de conexão resolvidos. Antes da primeira conexão de
migração, cada configuração é importada e suas definições são resolvidas em um
processo filho isolado. As fábricas de definição devem apenas carregar
definições; `connect()` é responsável pela criação da conexão. A execução então
usa `executeMigrationOperation` do próprio SDK da aplicação. Callbacks de SQL e
de conexão ainda podem falhar em tempo de execução; a verificação prévia
(preflight) não é prova de que uma migração terá sucesso.

Uma configuração recebe a `DATABASE_URL` resolvida completa, incluindo opções de
TLS e de sessão. O caminho do banco de dados deve corresponder ao banco de dados
declarado. Opções de consulta (query) não podem substituir o host, a porta, o
banco de dados ou as credenciais da URL. Proprietários conflitantes do mesmo
destino resolvido recusam o plano. A resolução de cofre gerenciado (managed
vault) permanece parte do contrato de ambiente existente da stack; segredos
nunca trafegam como argumentos de comando.

A preparação da migração valida `settings.appEnv` em relação a cada aplicação na
stack antes de selecionar os proprietários de migração. Aplicações que não
executam migrações podem ter suas próprias substituições de ambiente; um nome de
aplicação desconhecido ainda recusa o plano. Cada migrador selecionado recebe
apenas seu próprio ambiente de aplicação resolvido, incluindo segredos
gerenciados, em vez do ambiente de outros membros da stack.

Todos os programas solicitados são preparados antes de executar qualquer um
deles. Uma migração com falha bloqueia a ativação da aplicação candidata, e uma
migração interrompida nunca é repetida automaticamente. Registros confirmados
(committed) anteriormente permanecem confirmados: não há transação global entre
registros ou bancos de dados. Use alterações de schema compatíveis, backups e
`status`/`verify` antes de decidir como retomar.

Proprietários de migração explícitos em stacks remotas devem ocupar um único nó
inequívoco, processado antes dos consumidores. Vários proprietários espalhados
por nós diferentes são recusados antes do provisionamento: o fluxo de
implantação atual não possui uma barreira global de migração. Uma aplicação
replicada não é reduzida silenciosamente a um proprietário de migração
arbitrário.

### Scripts existentes {#existing-scripts}

`migrate: true` preserva o programa convencional `src/database/migrate.ts` →
`dist/database/migrate.js`, com o nome do banco de dados como seu alias de
aplicação. Para essa grafia de compatibilidade, um `cwd` omitido ou na raiz
mantém `apps/<database>`; outro `cwd` declarado tem precedência. O script recebe
`DATABASE_URL` e os campos de conexão prefixados pela aplicação do produtor
original. Esse contrato legado não consegue preservar opções de consulta (query)
da URL e as recusa em vez de descartar configurações de TLS ou roteamento.
`migrationDir`, que nunca controlou a execução, é recusado com a orientação de
declarar um vínculo explícito.

Ausência de opt-in ou valor falso significa nenhuma migração. Nós remotos não
inferem mais permissão a partir de `DATABASE_URL` ou da presença de um script
convencional. Vínculos booleanos legados descrevem o banco de dados local de
cada nó; use um proprietário explícito para um banco de dados compartilhado.
Alocações de nós não proprietários nunca provisionam ou migram os serviços de seu
controlador.

### Pré-visualização e diagnóstico {#preview-and-diagnosis}

```bash
omnitron infra migrate --stack dev --dry-run
omnitron infra migrate --stack dev
```

O comando standalone usa os mesmos destinos declarados e configurações
ordenadas. Ele lê o ambiente explícito da aplicação e da stack, ou o ambiente
invocador; ele não inventa padrões de conexão nem recupera um cofre gerenciado.
Uma stack registrada ou remota exige o controlador eleito. Se não existir nenhuma
política de migração de banco de dados, o caminho mais antigo `infra migrate`,
quando invocado explicitamente, ainda executa os scripts `migrate` dos pacotes
do workspace em ordem de dependência. Uma política explícita com valor false
nunca recorre a esses scripts.

No Omnitron 0.4.12 e 0.4.13, selecionar uma stack declarada não torna o
ambiente de aplicação resolvido do proprietário disponível para esse comando
standalone. Se a URL do banco de dados existir apenas nesse ambiente gerenciado,
o planejamento recusa antes que qualquer SQL de migração seja executado. O
proprietário de migração declarado e a capacidade da CLI de resolver sua conexão
são verificações separadas.

O diagnóstico de stack no Console e na CLI mostra proprietários e
disponibilidade de programas sem executar configurações nem abrir uma conexão
com o banco de dados. O acesso ao banco de dados, a compatibilidade de schema e
a conclusão da migração permanecem como evidências separadas. Workers em tempo
de execução devem inspecionar o schema exigido por meio da API somente leitura do
runner, em vez de aplicar DDL na inicialização.

## Verifique uma versão de retorno antes da primeira escrita {#post-write-recovery}

Suponha que uma nova versão adicione uma coluna e comece a gravar nela. A aplicação
que estava em execução anteriormente pode não entender mais as linhas armazenadas. Revise três
versões emitidas antes de agendar um ensaio.

| Papel | Pergunta |
| --- | --- |
| `incumbent` | Qual versão atende ao tráfego atualmente? |
| `candidate` | Quais arquivos de migração a versão proposta adiciona? |
| `recovery` | Qual versão de retorno consegue preservar esse histórico depois que as escritas começarem? |

O ponto de entrada no lado do servidor `@omnitron-dev/omnitron/recovery-review` lê
fontes Git locais, manifestos e arquivos compactados. Esse utilitário retorna os caminhos
de migração a serem examinados em QA.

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

Forneça `registeredRoot` como o diretório físico absoluto de configuração
e `apps` como a lista completa de aliases de artefatos, incluindo payloads estáticos.
Cada papel precisa de seus próprios `release`, `manifestSha256`, `storeRoot` e
`sourceRoot`. Use os bytes do manifesto emitido e um checkout limpo do código-fonte
com o mesmo prefixo de configuração do projeto registrado.

Uma divergência pode identificar arquivos não registrados, fontes ausentes ou checksums alterados.
Mantenha os inventários originais e investigue o papel afetado.
`reviewHistoricalMigrationScope` pode explicar o limite histórico do produtor
para um packer compatível. Isso não concede permissão para realizar o deploy.

Uma revisão de código-fonte bem-sucedida ainda deixa uma questão de compatibilidade de dados.
Execute o Pipeline de qualificação de recuperação em um ambiente de QA isolado, exercite as novas
escritas e verifique a versão de retorno em relação a essas linhas. Guarde o ID da execução
bem-sucedida e o commit de sonda. Consulte os
[requisitos de evidência de versão](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline).

## Uso programático e limites de responsabilidade {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` é a camada de operação reutilizável
da CLI. Ela é responsável pela limpeza da conexão e retorna informações de integridade. Runners
diretos expõem `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` e
`adoptChecksums`. `createMigrationRunnerWithPlugins` adiciona hooks de ciclo de vida sem
alterar o motor de execução. Use `migrationSqlClient(db)` para SQL parametrizado
na conexão atual do runner. `loadMigrationFiles(directory)` compartilha o
carregador de arquivos Node com a CLI de compatibilidade e preserva checksums exportados
explicitamente. `migrationLockKey(databaseName)` reproduz a identidade histórica de bloqueio
dessa CLI para hooks de inicialização; mantenha a mesma identidade em todos os pontos de entrada.

O Kysera continua instalável de forma independente e é responsável pelos mecanismos de persistência.
O Titan adiciona DI, ciclo de vida de conexão e contexto de transação ambiente. O Omnitron
adiciona padrões operacionais, comandos e diagnósticos. As aplicações são responsáveis pelas alterações de esquema
e pelas transformações de dados específicas do domínio. O Console consome resultados de RPC;
ele não possui motor de migração e nunca detém credenciais de banco de dados.

Para recuperação e entrega de notificações, consulte [Diagnósticos operacionais](diagnostics.md).
