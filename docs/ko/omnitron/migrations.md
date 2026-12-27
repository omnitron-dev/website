---
id: "ko/omnitron/migrations"
slug: "/ko/docs/omnitron/migrations"
title: "데이터베이스 마이그레이션"
description: "공유 Omnitron API와 CLI를 통해 데이터베이스 마이그레이션을 정의, 검사 및 실행합니다."
locale: "ko"
canonicalId: "omnitron/migrations"
canonicalSha256: "762a339a356e5260"
---

# 데이터베이스 마이그레이션 {#database-migrations}

마이그레이션의 정의, 실행 및 검사에는 `@omnitron-dev/omnitron/migration`을 사용합니다. `omnitron migrate` 역시 동일한 API를 사용합니다. 애플리케이션은 별도의 Kysera 의존성이나 두 번째 마이그레이션 CLI를 필요로 하지 않습니다.

## 단일 구성으로 시작하기 {#start-with-one-configuration}

Omnitron과 애플리케이션이 사용하는 드라이버를 설치합니다. 다음 PostgreSQL 예제는 좁은 어댑터를 통해 풀을 빌려 오며, Titan DI를 초기화하거나 데몬을 시작하지 않습니다.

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

`--config path/to/config.ts`는 다른 구성을 선택합니다. 기본 명령은 `status`이며, 검사는 마이그레이션을 적용하지 않습니다. `--daemon`은 데몬의 레지스트리와 데이터베이스를 명시적으로 선택하며, `--config`와 함께 사용할 수 없습니다. `--to NAME`은 지정한 이름까지 포함하는 접두사 범위를 적용하며, `--steps N`은 `down`에서만 유효합니다. 잘못되었거나 충돌하는 인수는 데이터베이스를 열기 전에 실패합니다.

`verify`는 정의가 변경되었거나 파일이 누락되었거나 **또는 알 수 없는 체크섬**이 있는 경우 종료 코드 2로 종료합니다. 작업이 성공하면 0으로 종료하며, 그 외의 실패는 0이 아닌 종료 코드를 사용하고 원인과 복구 안내를 포함합니다. JSON 출력은 일반적인 Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }` 규약을 따릅니다.

직접적인 CLI 마이그레이션 쓰기 작업에는 독립 실행형 수명 주기 권한이 필요합니다. 등록된 컨트롤러에서 데몬 스키마를 변경하려면 [백엔드 스키마 계획](./cli.md#backend-replacement)을 사용하십시오. 패키지 마이그레이션 스크립트를 제공하는 독립 실행형 에코시스템의 경우 `omnitron infra migrate --dry-run`이 해석된 패키지를 의존성 순서대로 나열합니다.

## 보장 사항 및 제한 사항 {#guarantees-and-limits}

| 메커니즘 | 동작 |
| --- | --- |
| 실행 | CLI 및 Titan 호환 API를 포함하여 Kysera가 단일 엔진을 소유합니다 |
| PostgreSQL 잠금 | 고정된 단일 연결이 권고 잠금(advisory lock)을 보유하고 마이그레이션을 실행합니다. 단일 연결 풀에서도 동작합니다 |
| 기본 원자성 | 각 마이그레이션 본문, 이력 행, 체크섬이 함께 커밋됩니다 |
| 배치 원자성 | `transactionMode: 'batch'`는 전체 작업을 함께 커밋합니다. 트랜잭션 지원 및 오류 시 중단이 필요합니다 |
| 검사 | `status`, `inspect` 및 드라이런은 테이블을 생성하거나 이력을 채택하지 않습니다 |
| 무결성 | SQL 정의에는 콘텐츠 다이제스트가 있으며, 임의의 콜백에는 안정적인 `checksum`을 제공해야 합니다 |
| 롤백 | 누락된 정의나 누락된 `down` 핸들러가 있으면 롤백을 시작하기 전에 전체 계획을 거부합니다 |
| 재시도 | 모호한 연결 실패 후에는 무조건 재시도하지 않으며, 먼저 영구 이력을 검사합니다 |
| 정리 | 명령은 자신이 소유한 연결을 닫고 작업 실패와 정리 실패를 모두 보존합니다 |

새로운 데몬 PostgreSQL 및 로컬 SQLite 마이그레이션 실행은 동일한 엔진을 통해 체크섬을 기록합니다. 이전의 절차적 데몬 정의는 선언된 SHA-256 소스 다이제스트를 포함하며, CI에서 불변 소스 파일과 대조하여 검증됩니다. 트랜스파일 및 설치 경로는 이를 변경하지 않습니다. 새로운 SQL 정의는 `defineSqlMigration`을 사용하여 SQL에서 직접 다이제스트를 파생합니다.

새 데이터베이스는 `omnitron --json migrate up --daemon`을 실행한 뒤 `omnitron --json migrate verify --daemon`을 통과해야 합니다. 체크섬이 없는 이전 저널 행은 `unverified` 상태로 남으며, 검사나 추가 `up` 실행이 과거 무결성을 임의로 생성하거나 기록된 실행 시간을 대체하지 않습니다. 체크섬 선언을 추가해도 기존 마이그레이션 본문과 이력은 다시 작성되지 않습니다. 이러한 선언으로 데몬을 업데이트하려면 [검사된 메타데이터 전환](./backend-handoff.md#checksum-metadata-on-existing-migrations)을 지원하는 가디언이 필요합니다. 후보 CLI는 수명 주기 상태를 변경하기 전에 이전 버전의 가디언을 보고하며, 이는 스키마 마이그레이션을 적용하거나 과거 해시를 채택하는 작업과는 별개입니다.

PostgreSQL과 SQLite는 트랜잭션 기반 스키마 변경을 지원합니다. MySQL DDL은 암시적으로 커밋될 수 있으므로 배치 모드는 MySQL을 거부합니다. SQLite에는 프로세스 간 권고 잠금이 없으므로 동시 쓰기 작업이 busy 오류로 실패할 수 있습니다. 배포를 직렬화하고 해당 실패를 명시적으로 처리하십시오. 드라이버 풀을 소유한 프로세스는 거부된 쿼리 프로미스뿐만 아니라 비동기 오류 이벤트도 관찰해야 합니다.

배치 모드는 호출자가 소유한 트랜잭션이 아니라 루트 데이터베이스 핸들을 받습니다. 플러그인 완료 훅은 배치가 커밋된 후에 실행됩니다. `MigrationHookError.applied`는 옵저버가 실패했더라도 데이터베이스 변경 사항이 커밋되었음을 의미하므로, 옵저버를 복구하기 위해 마이그레이션 본문을 다시 실행하지 마십시오.

## 기존 애플리케이션에 도입하기 {#adopt-an-existing-application}

배포된 저널, 버전 이름, 체크섬 인코딩 및 잠금 식별자를 그대로 유지하십시오. 두 번째 저널을 생성하거나 기존 테이블의 존재 여부로 실행 여부를 추론하지 마십시오.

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

텍스트 잠금 식별자는 PostgreSQL `hashtext`를 사용하며, 이전에 `pg_advisory_xact_lock(hashtext(...))`를 사용하던 애플리케이션과 호환됩니다. 롤링 배포 중에는 이 식별자를 변경하지 마십시오. 새 애플리케이션은 인라인 체크섬과 단조 증가하는 `execution_order`를 사용하며, 기존 저널은 실제 레이아웃에 맞게 옵트인해야 합니다. 어댑터는 요청된 정렬 열이 존재하지 않으면 거부합니다. PostgreSQL 이력 조회는 연결의 `search_path`를 따르며, 명시적 `schema`는 저널을 해당 스키마에 고정합니다. 구성된 체크섬 사이드카는 쓰기 시에만 생성되며, 검사 시에는 절대 생성되지 않습니다. 사용자 지정 `MigrationHistory` 메서드는 실행, 트랜잭션 또는 잠금을 다시 구현하지 않고도 기존 스토리지 제약을 지원합니다.

체크섬이 없는 과거 행은 변경되지 않은 소스의 증명이 아니라 **미검증(unverified)** 상태입니다. 적용된 아티팩트를 검토한 후 러너의 명시적인 `adoptChecksums()` 또는 `baseline(names)` API를 사용하십시오. 두 API 모두 마이그레이션 잠금을 획득하며, 기존 다이제스트를 덮어쓰지 않습니다. 베이스라인은 마이그레이션 본문을 실행하지 않고 실행 이력만 기록하므로 스키마가 이미 일치한다는 근거가 필요합니다.

`createHardenedRunner`와 `runMigrationCli`는 기존 배포를 위해 이전 Titan 저널, 잠금 및 함수 소스 체크섬 형식을 유지합니다. 최초 사용 시 신뢰(trust-on-first-use) 및 롤백 드리프트 동작은 호환성 정책으로 유지되며, 새 애플리케이션은 `createMigrationRunner`를 사용해야 합니다. 레거시 오류 생성자는 `LegacyMigrationLockError` 및 `LegacyMigrationChecksumError`로 내보내집니다.

## 스택 소유 마이그레이션 {#stack-owned-migrations}

데이터베이스 의존성이 스키마 변경 권한을 부여하지는 않습니다. 애플리케이션 별칭으로 하나의 마이그레이션 소유자를 선언하십시오. 데이터베이스 이름과 패키지 디렉터리는 다를 수 있습니다.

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

단일 바인딩은 배열 대신 객체일 수 있습니다. `MigrationBinding` 타입은 `@omnitron-dev/omnitron`에서 내보내집니다. 각 모듈은 위에 표시된 기존 `defineMigrationConfig`를 내보냅니다. 해당 모듈의 이력 어댑터, 체크섬 인코딩 및 잠금은 독립적으로 유지되며, 배열은 병합된 저널이 아니라 실행 순서를 지정합니다.

`config`는 애플리케이션에 선언된 `cwd`를 기준으로 하는 상대 경로입니다. 일반 패키지 빌드는 컴파일된 페이로드 내부에 `releaseConfig`를 생성해야 합니다. 선택된 로컬 릴리스와 원격 배포는 검증된 아티팩트의 정확한 멤버를 사용합니다. 누락되거나 변경되었거나 경로를 벗어난 멤버는 실행이 거부되며, 가져온 별칭은 프로듀서의 패키지를 유지합니다. 소스 체크아웃이나 다른 마이그레이터로의 폴백은 없습니다.

동일하게 정규화된 계획이 로컬 시작, 원격 배포 및 진단을 구동합니다. 프로비저닝 전에 로컬 스택은 소유권, 경로 및 해석된 연결 대상을 검증합니다. 첫 번째 마이그레이션 연결 전에 모든 구성을 가져오고 격리된 자식 프로세스에서 정의를 해석합니다. 정의 팩토리는 정의만 로드해야 하며, 연결 생성은 `connect()`가 소유합니다. 이후 실행에서는 애플리케이션 자체 SDK의 `executeMigrationOperation`을 사용합니다. SQL 및 연결 콜백은 런타임에 여전히 실패할 수 있으므로, 사전 점검이 마이그레이션 성공을 보장하는 것은 아닙니다.

구성은 TLS 및 세션 옵션을 포함하여 완전히 해석된 `DATABASE_URL`을 수신합니다. 데이터베이스 경로는 선언된 데이터베이스와 일치해야 합니다. 쿼리 옵션은 URL의 호스트, 포트, 데이터베이스 또는 자격 증명을 대체할 수 없습니다. 동일한 해석 대상에 대해 소유자가 충돌하면 계획이 거부됩니다. 관리형 볼트 해석은 스택의 기존 환경 규약의 일부로 유지되며, 시크릿은 절대 명령 인수로 전달되지 않습니다.

마이그레이션 준비 단계에서는 마이그레이션 소유자를 선택하기 전에 스택의 모든 애플리케이션에 대해 `settings.appEnv`를 검증합니다. 마이그레이션하지 않는 애플리케이션도 자체 환경 재정의를 가질 수 있으며, 알 수 없는 애플리케이션 이름이 있으면 계획이 거부됩니다. 선택된 각 마이그레이터는 다른 스택 멤버의 환경이 아니라 관리형 시크릿을 포함한 자체 해석된 애플리케이션 환경만 수신합니다.

요청된 모든 프로그램은 어떤 프로그램도 실행하기 전에 준비됩니다. 실패한 마이그레이션은 후보 애플리케이션 활성화를 차단하며, 중단된 마이그레이션은 자동으로 재시도되지 않습니다. 이전에 커밋된 레지스트리는 커밋된 상태로 유지되며, 레지스트리나 데이터베이스 전반에 걸친 전역 트랜잭션은 없습니다. 재개 방법을 결정하기 전에 호환 가능한 스키마 변경, 백업 및 `status`/`verify`를 사용하십시오.

원격 스택의 명시적 마이그레이션 소유자는 모호하지 않은 단일 노드를 차지해야 하며, 컨슈머보다 먼저 처리됩니다. 서로 다른 노드에 분산된 여러 소유자는 프로비저닝 전에 거부됩니다. 현재 배포 경로에는 전역 마이그레이션 장벽이 없기 때문입니다. 복제된 애플리케이션이 임의의 마이그레이션 소유자로 조용히 축소되지는 않습니다.

### 기존 스크립트 {#existing-scripts}

`migrate: true`는 데이터베이스 이름을 애플리케이션 별칭으로 사용하여 기존의 `src/database/migrate.ts` → `dist/database/migrate.js` 프로그램을 유지합니다. 이 호환성 표기에서는 생략되거나 루트인 `cwd`가 `apps/<database>`를 유지하며, 다른 선언된 `cwd`가 우선합니다. 스크립트는 `DATABASE_URL`과 원래 프로듀서의 앱 접두사가 붙은 연결 필드를 수신합니다. 이 레거시 규약은 URL 쿼리 옵션을 보존할 수 없으므로 TLS 또는 라우팅 설정을 누락하는 대신 해당 옵션을 거부합니다. 실행을 제어한 적이 없는 `migrationDir`은 명시적 바인딩을 선언하라는 해결 안내와 함께 거부됩니다.

옵트인이 없거나 `false`이면 마이그레이션이 실행되지 않습니다. 원격 노드는 더 이상 `DATABASE_URL`이나 기존 스크립트의 존재 여부로 권한을 추론하지 않습니다. 레거시 불리언 바인딩은 각 노드의 로컬 데이터베이스를 설명하며, 공유 데이터베이스에는 명시적 소유자를 사용하십시오. 비소유 노드 할당은 해당 컨트롤러의 서비스를 프로비저닝하거나 마이그레이션하지 않습니다.

### 미리 보기 및 진단 {#preview-and-diagnosis}

등록된 스택의 경우 마이그레이션은 데몬의 `OmnitronProject` 검토 및 실행 규약(`reviewStackMigrations`, `migrateStack`, `getStackMigration`)을 통해 실행됩니다.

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

`--dry-run`, `--status`, 또는 `--review <sha256>`과 `--request-id <uuid>` 둘 다 없이 `omnitron infra migrate --stack <project>/<stack>`만 단독으로 실행하면 데이터베이스 연결을 열기 전에 거부됩니다. 기존 `--request-id`를 재사용해도 마이그레이션이 다시 실행되지 않으므로, 대신 `--status <uuid>`로 상태를 검사하십시오. 선택적 `[app]`은 검토 또는 실행 범위를 단일 애플리케이션 별칭으로 좁힙니다. `--status`는 영수증의 `state`가 `succeeded`가 아닐 때마다 0이 아닌 종료 코드로 종료합니다.

`--stack` 없이 등록된 스택 마이그레이션 정책이 없는 독립 실행형 에코시스템에서는 `omnitron infra migrate [app] [--dry-run]`이 `migrate` 스크립트가 있는 워크스페이스 패키지를 해석하고 의존성 순서대로 패키지당 한 번씩 `pnpm run migrate`를 실행합니다. 명시적인 `migrate: false` 정책은 절대 워크스페이스 스크립트로 폴백되지 않습니다.

Console 및 CLI 스택 진단은 구성을 실행하거나 데이터베이스 연결을 열지 않고도 소유자와 프로그램 가용성을 표시합니다. 데이터베이스 액세스, 스키마 호환성 및 마이그레이션 완료는 별도의 근거로 유지됩니다. 런타임 워커는 시작 시 DDL을 적용하는 대신 읽기 전용 러너 API를 통해 필요한 스키마를 검사해야 합니다.

## 첫 번째 쓰기 전에 복귀 릴리스 확인하기 {#post-write-recovery}

새 릴리스가 컬럼을 추가하고 해당 컬럼에 데이터를 쓰기 시작했다고 가정해 보겠습니다. 이전에 실행 중이던 애플리케이션은 저장된 행을 더 이상 이해하지 못할 수 있습니다. 리허설을 예약하기 전에 배포된 세 가지 릴리스를 검토해야 합니다.

| 역할 | 질문 |
| --- | --- |
| `incumbent` | 현재 트래픽을 처리하고 있는 릴리스는 무엇인가요? |
| `candidate` | 제안된 릴리스에서 추가하는 마이그레이션 파일은 무엇인가요? |
| `recovery` | 쓰기가 시작된 후 해당 이력을 유지할 수 있는 복귀 릴리스는 무엇인가요? |

서버 측 진입점 `@omnitron-dev/omnitron/recovery-review`는 로컬 Git 소스, 매니페스트 및 아카이브를 읽습니다. 이 헬퍼는 QA에서 검토해야 할 마이그레이션 경로를 반환합니다.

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

`registeredRoot`에는 절대 물리적 구성 디렉터리를 전달하고, `apps`에는 정적 페이로드를 포함한 전체 아티팩트 별칭 목록을 전달합니다. 각 역할에는 고유한 `release`, `manifestSha256`, `storeRoot` 및 `sourceRoot`가 필요합니다. 발급된 매니페스트 바이트와 등록된 프로젝트와 동일한 구성 접두사를 가진 깨끗한 소스 체크아웃을 사용합니다.

불일치가 발생하면 기록되지 않은 파일, 누락된 소스 또는 변경된 체크섬을 식별할 수 있습니다. 원본 인벤토리를 보존하고 영향을 받는 역할을 조사합니다. `reviewHistoricalMigrationScope`는 지원되는 패커(packer)에 대한 과거 생성자(producer) 경계를 설명할 수 있지만, 배포 권한을 부여하지는 않습니다.

동일한 `@omnitron-dev/omnitron/recovery-review` 진입점은 오프라인 적격성 검증 중에 사용되는 핸들러 복구 및 트랜스크립트(transcript) 검증 헬퍼도 내보냅니다:

- `prepareHandlerRecovery(request)` 및 `stageHandlerRecoveryInputs(request, staging)`은 세 역할 전반에 걸쳐 핸들러 변경 입력을 검증하고 스테이징합니다.
- `reviewHandlerRecovery(request, proof)`는 캡처된 재생 증빙(`HandlerReplayEvidence`)과 대조하여 스테이징된 복구 계획을 확인합니다.
- `reviewEsbuildInputs(request)`는 릴리스 아티팩트 전반에서 고정된 esbuild 프로파일 입력(`EsbuildProfile`, `EsbuildPins`)을 검증합니다.
- `verifyRecoveryTranscript(input)`은 기록된 복구 트랜스크립트를 예상 적격성 검증 결과(`RecoveryQualificationExpected`)와 대조하여 검증합니다.

소스 검토가 성공적으로 끝나더라도 데이터 호환성 문제는 여전히 남습니다. 격리된 QA 환경에서 복구 적격성 검증 Pipeline을 실행하여 새로운 쓰기 작업을 테스트하고, 해당 행들에 대해 복귀 릴리스를 확인합니다. 성공한 실행 ID와 프로브 커밋을 보관합니다. [릴리스 증빙 요구 사항](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline)을 참조합니다.

## 프로그래밍 방식 사용 및 책임 경계 {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)`는 CLI의 재사용 가능한 작업 계층입니다. 연결 정리를 담당하며 무결성 정보를 반환합니다. 직접 러너(direct runner)는 `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` 및 `adoptChecksums`를 노출합니다. `createMigrationRunnerWithPlugins`는 실행 엔진을 변경하지 않고 수명 주기 훅을 추가합니다. 러너의 현재 연결에서 매개변수화된 SQL을 실행하려면 `migrationSqlClient(db)`를 사용합니다. `loadMigrationFiles(directory)`는 호환성 CLI와 Node 파일 로더를 공유하며 명시적으로 내보낸 체크섬을 보존합니다. `migrationLockKey(databaseName)`는 시작 훅을 위해 해당 CLI의 기존 잠금 식별자를 재현하며, 모든 진입점에서 동일한 식별자를 유지해야 합니다.

Kysera는 독립적으로 설치 가능한 상태를 유지하며 영속성 메커니즘을 담당합니다. Titan은 DI, 연결 수명 주기 및 주변(ambient) 트랜잭션 컨텍스트를 추가합니다. Omnitron은 운영 기본값, 명령어 및 진단을 추가합니다. 애플리케이션은 스키마 변경과 도메인별 데이터 변환을 담당합니다. Console은 RPC 결과를 소비할 뿐이며, 마이그레이션 엔진을 보유하지 않고 데이터베이스 자격 증명도 절대 소유하지 않습니다.

복구 및 알림 전달에 대해서는 [운영 진단](diagnostics.md)을 참조합니다.
