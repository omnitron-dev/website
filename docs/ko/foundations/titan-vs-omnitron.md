---
sidebar_position: 4
id: "ko/foundations/titan-vs-omnitron"
slug: "/ko/docs/foundations/titan-vs-omnitron"
title: "Titan과 Omnitron 비교"
description: "Titan은 단독으로 실행됩니다. Omnitron은 그 위에 선택적으로 도입하는 상위 플랫폼입니다."
locale: "ko"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "d88e485425a78122"
---

# Titan과 Omnitron 비교 {#titan-vs-omnitron}

이 두 가지는 **서로 다른 두 개의 레이어**입니다. 대부분의 프로젝트는 **Titan만 단독으로** 사용합니다. Titan은 그 자체로 완전한 백엔드 프레임워크이기 때문입니다. **Omnitron은 선택적 도입(opt-in)** 대상이며, 여러 Titan 앱을 함께 감독(supervise), 배포, 운영하는 상위 플랫폼입니다.

이 페이지에서는 무엇을 설치하고 무엇을 건너뛰어야 하는지 명확히 알 수 있도록 두 레이어의 경계를 정확히 짚어드립니다.

## 한눈에 보기 {#at-a-glance}

```mermaid
flowchart TB
  subgraph Titan["Titan — backend framework (always)"]
    direction LR
    App["Application.create(module)"]
    DI[Nexus DI container]
    Net[Netron RPC<br/>HTTP / WS / TCP / Unix]
    Lif[Lifecycle hooks]
    Mods[Modules: auth, cache, db, ...]
  end

  subgraph Omnitron["Omnitron — supervisor + control plane (opt-in)"]
    direction LR
    Daemon[Long-running daemon]
    CLI[75+ CLI commands]
    Console[Web console]
    Infra[Declarative infra provisioning]
    Cluster[Cluster + fleet]
    MCP[MCP server for AI agents]
  end

  Titan -. you can use this alone .-> Run1[node dist/index.js]
  Titan --> Omnitron
  Omnitron --> Run2[omnitron up — supervises N Titan apps]

  classDef titan fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  classDef omni fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  class Titan titan
  class Omnitron omni
```

**Titan = 런타임.** 백엔드를 구축하고, RPC를 노출하며, 이를 실행합니다.

**Omnitron = 운영자(오퍼레이터).** 여러 백엔드를 감독하고, 운영자 UI / CLI / 에이전트 인터페이스를 제공합니다.

## Titan 단독 사용 (Omnitron 없이) {#titan-alone-no-omnitron}

`@omnitron-dev/titan`은 **독립 실행이 가능한(self-contained) 백엔드 프레임워크**입니다.
Titan과 필요한 모듈만 조합하여 완전한 프로덕션 서비스를 구축할 수 있습니다. 데몬도, 추가 런타임도, 운영 도구에 의한 오버헤드도 필요 없는 순수한 Node 프로세스입니다.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanAuthModule }     from '@omnitron-dev/titan-auth';

@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { /* ... */ }
}

@Module({
  imports: [
    TitanDatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
  ],
  providers: [UsersService],
})
class AppModule {}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', {
  name: 'api',
  options: { host: '0.0.0.0', port: 3000 },
});

await app.start();
// Application.create() installs graceful SIGTERM/SIGINT shutdown handlers automatically
// (pass `processHandlers: false` only when a host manages signals itself).
```

다음 명령으로 실행합니다:

```bash
node dist/main.js
```

이를 통해 **모든 기능**을 사용할 수 있습니다:

| 기능 | 제공 위치 |
| --- | --- |
| 데코레이터 기반 DI | 코어 Titan |
| 4가지 트랜스포트(HTTP/WS/TCP/Unix)를 모두 지원하는 **서버 측 Netron RPC** | 코어 Titan (서브패스 내보내기: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| 서버 측 인증 미들웨어 (JWT, RLS 컨텍스트, 속도 제한) | 코어 Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| 멀티 백엔드 서버 측 라우팅 | 코어 Titan (`titan/netron/multi-backend`) |
| 모듈 시스템 | 코어 Titan |
| 라이프사이클 훅 (`onInit` / `onStart` / `onStop` / `onDestroy`) | 코어 Titan |
| 우아한 종료(Graceful shutdown) | 코어 Titan |
| 유효성 검사(Validation) | 코어 Titan + zod |
| 네트워크 전송 시 타입이 지정된 오류(Typed errors) | 코어 Titan |
| 구조화된 로깅 | `LoggerModule` (내장) |
| 스키마 검증 설정(Config) | `ConfigModule` (내장) |
| JWT 인증 + JWKS | `titan-auth` |
| 데이터베이스 + RLS + 마이그레이션 | `titan-database` |
| 멀티 티어 캐시 | `titan-cache` |
| Cron / 인터벌 / 타임아웃 | `titan-scheduler` |
| k8s용 헬스 프로브 | `titan-health` |
| 분산 락 | `titan-lock` |
| 속도 제한(Rate limiting) | `titan-ratelimit` |
| 워커 풀 / 프로세스 관리 | `titan-pm` |
| 메트릭 레지스트리, 히스토리 및 선택적 텍스트 내보내기 | `titan-metrics` |
| 알림 채널 및 확장 계약(Extension contracts) | `titan-notifications` |
| 서비스 디스커버리 | `titan-discovery` |
| 인프로세스 이벤트 버스 | `titan-events` |
| 관리형 Redis 클라이언트 | `titan-redis` |
| 로컬 및 S3 객체 스토리지 | `titan-storage` |
| SMTP 메일러 및 SQL 아웃박스 | `titan-mailer` |
| 문서 서비스 및 MCP 어댑터 | `titan-lumen` |
| WAL 기반 텔레메트리 릴레이 | `titan-telemetry-relay` |
| 크로스 탭 브라우저 인증 | `netron-browser` + `AuthenticationClient` |
| RPC용 React 훅 | `netron-react` |
| UI 디자인 시스템 | `prism` |

**이것만으로도 완전한 스택입니다.** Titan은 단순한 Node 프로세스이므로 PM2, systemd, Docker, Kubernetes, Fly, Railway, Render 등 어떤 프로세스 슈퍼바이저 아래에서도 실행할 수 있습니다.

## Omnitron이 추가하는 기능 {#what-omnitron-adds}

`@omnitron-dev/omnitron`은 내부적으로 **Titan을 사용**하면서(그 자체로 하나의 Titan 앱입니다) **다른 Titan 앱들을 감독**하는 **선택적 상위 플랫폼**입니다.

Titan이 이미 제공하는 기능 **위에** 다음 기능을 추가합니다:

| 역량 | 수행하는 작업 |
| --- | --- |
| **감독(Supervision)** | 상주(resident) 모드에서 오너(owner)가 애플리케이션을 관리하고 가디언(guardian)이 백엔드를 감독합니다. [역할 경계](../omnitron/architecture.md#component-map) |
| **멀티 앱 라이프사이클** | `omnitron up`이 선언적 순서(`dependsOn`)에 따라 여러 Titan 앱 묶음(fleet)을 시작합니다 |
| **75개 이상의 CLI 하위 명령** | 모든 앱을 대상으로 `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` 실행 |
| **웹 콘솔 (Omnitron Console)** | React + Vite + Prism UI: 대시보드, 로그, 메트릭, 트레이스, 플릿 뷰, Agent Studio, 플로우, 배포, 백업 — `http://localhost:9800`에서 제공 |
| **20개 이상의 관리용 RPC 서비스** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **선언적 인프라** | 앱별 `omnitronConfig`에 Postgres/Redis/S3/커스텀 데몬을 선언하면, 리컨사일러가 Docker(개발) 또는 베어메탈 훅(프로덕션)을 통해 프로비저닝합니다 |
| **프로젝트 + 스택 모델** | 다수의 프로젝트 × 다수의 환경(dev/staging/prod)을 나란히 두고 감독합니다 |
| **클러스터 모드** | PostgreSQL 임대 기반 리더 선출(`leaseTtlMs` 15초, `heartbeatInterval` 2초) + 상태 복제를 지원하는 멀티 노드 |
| **플릿(Fleet)** | 원격 데몬 인벤토리 + 크로스 노드 작업 |
| **개발 환경 핫 리로드** | 파일 워처가 저장 시 앱을 재빌드 및 재시작합니다 |
| **앱별 로그 집계** | 로테이션, 보존(retention), 구조화된 쿼리 — `omnitron logs api -f -g error -l warn` |
| **영속적 상태(Persistent state)** | 선택된 릴리스와 관리자 중지 상태가 데몬 재시작 후에도 유지됩니다. [스택 관리](../omnitron/cli.md#stack-management) |
| **암호화된 시크릿 스토어** | 저장 시 암호화(at-rest encryption)를 지원하는 `omnitron secret set/get/list/delete` |
| **백업 서비스** | 관리형 데이터베이스용 `omnitron backup create/restore` |
| **배포 워크플로우** | 등록된 스택에 대한 [릴리스 미리보기 및 검증](../deployment/index.md#preview-the-change) |
| **CI/CD 파이프라인** | 일급(first-class) 파이프라인 정의 + 실행 |
| **Kubernetes 통합** | 동일한 CLI에서 `omnitron k8s pods/deploy scale` 실행 |
| **노드 인벤토리 + 헬스 모니터** | SSH 기반 헬스 체크, 90일 가동 시간 바 |
| **AI 에이전트용 MCP 서버** | `omnitron kb mcp`가 에이전트에 62개의 타입 지정 도구(데몬 도구 51개 + KB 도구 11개)를 노출합니다 |
| **지식 베이스(Knowledge base)** | 코드베이스에 대한 하이브리드 전문 검색 + 시맨틱 검색 |
| **API 게이트웨이** | Lua 유지보수 모드를 지원하는 선택적 OpenResty 게이트웨이 |
| **Tor 히든 서비스** | 운영자 인터페이스를 위한 선택적 `.onion` 노출 |

Omnitron은 단순히 "추가 기능이 붙은 Titan"이 아닙니다. Titan을 런타임 기반(substrate)으로 *사용*하는 별도의 플랫폼입니다.

## Omnitron이 필요한 경우 {#when-you-need-omnitron}

다음 조건 중 **하나라도** 해당된다면 Omnitron을 도입하세요:

- 함께 시작, 중지, 점검해야 하는 **2개 이상의 Titan 앱**이 있는 경우.
- **멀티 환경** — 컨테이너 오케스트레이션 없이 동일한 호스트에서 dev / staging / prod 스택을 운영해야 하는 경우.
- **멀티 노드 플릿** — 단일 운영자 인터페이스에서 여러 머신에 걸친 앱들을 조율해야 하는 경우.
- **웹 콘솔** — CLI뿐만 아니라 운영을 위한 UI가 필요한 경우.
- **선언적 인프라** — `omnitronConfig: { database: true, redis: true, s3: true }`만 선언하고 프로비저닝은 신경 쓰지 않고 싶은 경우.
- **AI 에이전트 통합** — 에이전트가 플랫폼을 제어할 수 있도록 `omnitron kb mcp`가 필요한 경우.
- **운영자 수준 RBAC** — 앱의 사용자 인증 위에 3가지 역할(viewer / operator / admin)이 필요한 경우.

## Omnitron이 필요하지 않은 경우 {#when-you-dont}

다음과 같은 경우에는 Omnitron이 **과도한 선택(overkill)**입니다:

- 한 대의 머신에서 실행되는 **단일 Titan 앱** — `node dist/main.js`로 충분합니다.
- **이미 컨테이너화된 환경** — Docker Compose / Kubernetes / Fly가 이미 슈퍼바이저 역할을 하고 있다면 Omnitron의 감독 기능과 겹칩니다. Titan 앱을 컨테이너 안에서 직접 실행하세요.
- **엣지 / 서버리스** — Cloudflare Workers, Deno Deploy, AWS Lambda 환경. Omnitron 데몬은 Node와 Unix 소켓을 전제로 하므로 이러한 런타임에는 맞지 않습니다.
- **단일 목적 마이크로서비스** — 하나의 팀, 하나의 서비스, 하나의 배포로 구성되는 경우. 플랫폼 도입에 따른 오버헤드 대비 이점이 크지 않습니다.
- **소규모 프로젝트 (2개 이하의 앱, 단일 팀)** — Titan과 선호하는 프로세스 매니저를 조합하는 편이 더 간단합니다.

## 마이그레이션 경로 {#migration-paths}

### Titan 단독으로 시작하기 {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### 나중에 Omnitron 추가하기 {#add-omnitron-later}

동일한 Titan 앱이 Omnitron 아래에서도 **수정 없이 그대로 실행됩니다**. 에코시스템 설정 파일만 추가하면 됩니다:

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

`main.ts`를 `bootstrap.ts`로 변환합니다:

```typescript
// apps/api/src/bootstrap.ts — was main.ts
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './app.module.js',
      transports: { http: { port: 3000 } },
    },
  ],
});
```

다음 명령으로 실행합니다:

```bash
omnitron up                      # starts daemon + api
```

`@Service`, `@Module`, `@Public`, 비즈니스 로직, 모듈 등 Titan 앱의 소스는 **변경되지 않습니다**. 동일한 Netron 엔드포인트가 그대로 동작하며, 클라이언트 역시 수정 없이 계속 작동합니다.

### 나중에 Omnitron 제거하기 {#drop-omnitron-later}

반대 방향도 똑같이 간단합니다. `omnitron up`을 `node dist/main.js`(기존 `main.ts` 방식의 부팅 사용)나 사용 중인 컨테이너 오케스트레이터로 교체하기만 하면 됩니다. Titan은 그대로 계속 실행됩니다.

## 비용 비교 {#cost-comparison}

| 고려 항목 | Titan 단독 | Titan + Omnitron |
| --- | --- | --- |
| 런타임 번들 크기 | 앱당 상주 메모리 ~5–15 MB | + 데몬 ~50 MB |
| 부팅 시간 | 수 초 (모듈에 따라 다름) | + 데몬 ~1–2초 |
| 운영자 학습 곡선 | Titan 문서 숙지 | Titan + Omnitron CLI 숙지 |
| 운영 인터페이스 | 프로세스 매니저 + DB/Redis 호스팅 | 데몬 + 운영 UI |
| 개발 핫 리로드 | `tsx watch` / `nodemon` | `omnitron up`에 내장 |
| 로그 집계 | stdout → 로그 수집기(shipper) | 내장 링 버퍼 + 로테이션 |
| 멀티 앱 감독 | 사용하는 컨테이너 오케스트레이터 | 내장 |
| 설정 관리 | `omnitron.config.ts` 불필요 | `omnitron.config.ts`에 에코시스템 선언 |

## 각 레이어별 문서 범위 {#what-the-docs-cover-for-each}

| 섹션 | 레이어 |
| --- | --- |
| [Titan 개요](../titan/overview.md) | Titan 코어 |
| [Titan 모듈](../titan/modules) | 공식 모듈 패키지 — 모두 Omnitron 없이도 사용 가능 |
| [프론트엔드 / Netron](../frontend/netron) | 브라우저 측; 백엔드가 Titan 단독이든 Omnitron 감독하에 있든 동일하게 작동 |
| [Omnitron 개요](../omnitron/overview.md) | Omnitron 전용 |
| [Omnitron CLI](../omnitron/cli.md) | 75개 이상의 명령어 — Omnitron을 사용하는 경우에만 해당 |
| [배포 가이드](../deployment) | 두 레이어 모두 — Titan 단독 및 Omnitron 감독 방식의 설치 경로 |
| [튜토리얼](../tutorial) | Titan으로 구축하며, 마지막 단계에서는 Docker Compose로 배포하고 독립형 마이그레이션(Omnitron 데몬 없음)을 위해 `@omnitron-dev/omnitron/migration`을 사용합니다 |

## 실제 수치 예시 {#real-numbers}

소규모 프로젝트(Titan 앱 1개, 단일 Postgres, HTTP 라우트 2개)에 대한 참고용 기준선입니다(실제 사이징 전에는 본인의 워크로드와 하드웨어에서 직접 측정하시기 바랍니다):

| 구성 | 참고 RAM | 참고 부팅 시간 | 설정 줄 수 |
| --- | --- | --- | --- |
| Titan 단독, `node dist/main.js` | ~80 MB | ~1.5초 | ~15줄 (`main.ts`) |
| Titan + Omnitron 데몬 | ~130 MB (앱 + 데몬) | ~2.5초 | + 20줄 (`omnitron.config.ts` + `bootstrap.ts`) |

단일 앱에서는 데몬의 오버헤드가 눈에 띄지만, 한 호스트에서 여러 앱을 실행할 때는 서비스마다 감독 도구를 중복 실행하는 대신 하나의 데몬이 모든 앱을 함께 감독합니다.

## 요약 (TL;DR) {#tldr}

**Titan은 프레임워크입니다. 아마도 필요할 것입니다.**

**Omnitron은 플랫폼입니다. 필요해지기 전까지는 아마 필요하지 않을 것입니다.**

| 보유한 환경… | 권장 선택 |
| --- | --- |
| 단일 Titan 앱 | Titan 단독 + 선호하는 프로세스 매니저 |
| 단일 저장소 내 2–5개의 Titan 앱 | Titan + (PM2 또는 Docker Compose 또는 Omnitron) |
| 멀티 환경 / 멀티 노드 | Omnitron |
| 운영 UI + CLI + 에이전트용 MCP 필요 | Omnitron |
| 엣지 / 서버리스 | Titan 단독 (Omnitron은 적합하지 않음) |
| 가능한 최대 규모 | Titan + Kubernetes (k8s 내부에서 Omnitron은 선택 사항) |

## 함께 보기 {#see-also}

- [아키텍처](./architecture.md) — Titan의 구성 방식
- [원칙](./principles.md) — 두 레이어를 뒷받침하는 규칙
- [비교](../comparison.md) — 전체 스택과 대안 기술들의 비교
- [Omnitron 개요](../omnitron/overview.md) — Omnitron을 사용하기로 결정한 경우
- [배포](../deployment) — 두 방식 모두에서의 배포 방법
