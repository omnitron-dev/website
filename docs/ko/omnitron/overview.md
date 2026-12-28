---
sidebar_position: 1
id: "ko/omnitron/overview"
slug: "/ko/docs/omnitron/overview"
title: "운영 개요"
description: "직접 제어하는 인프라에서 슈퍼바이저를 사용하여 프로젝트를 실행하고, 노드를 관리하며, 작업을 자동화하고, 애플리케이션을 복구할 수 있습니다."
locale: "ko"
canonicalId: "omnitron/overview"
canonicalSha256: "d710821fb1806973"
---

# Omnitron으로 운영하기 {#operating-with-omnitron}

Omnitron의 슈퍼바이저는 사용자가 제어하는 머신에서 프로젝트, 프로세스, 릴리스 및 인프라를 관리합니다. CLI, Console, 에이전트 통합 모두 동일한 컨트롤 플레인을 사용합니다. Titan 애플리케이션은 Node.js 환경에서 직접 실행할 수도 있습니다. [런타임 및 슈퍼바이저 역할](../foundations/titan-vs-omnitron.md)

상주(resident) 모드에서는 백엔드, 오너(owner), 가디언(guardian)이 각기 다른 역할을 담당합니다. [아키텍처 도해](./architecture.md)에서는 이 구성 요소들을 거치는 명령의 흐름을 따라가고, Console의 실행 필드를 설명하며, 노드들이 프라이빗 플리트(private fleet)를 구성하는 방식을 보여 줍니다. 데이터 경계는 [소유권 가이드](../foundations/privacy.md)에서 설명합니다.

[레지스트리는 공개 읽기를 허용합니다](../getting-started/package-registry.md#access). 전역 설치 시 레지스트리를 명시적으로 전달합니다.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

이미 실행 중인 컨트롤러가 있다면 [읽기 전용 상태 확인](./cli.md#check-a-running-node)부터 시작합니다. 새로 설치한 경우에는 `omnitron up`을 실행하기 전에 구성을 검토합니다. 데몬을 시작하면 구성된 스택도 함께 실행될 수 있습니다.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

[웹 콘솔](./console.md)이 실행 중일 때 `omnitron webapp open` 명령으로 콘솔을 열 수 있습니다. 새 로그 항목을 실시간으로 확인하려면 logs 명령에 `--follow` 옵션을 추가합니다.

## 제공 기능 {#what-you-get}

| 계층 | 역할 |
| ----- | -------------- |
| **CLI** | 애플리케이션, 스택, 배포, 인프라, 진단 및 백엔드 업데이트를 위한 단일 `omnitron` 진입점입니다. |
| **Daemon** | 영속적인 로컬 상태를 갖춘 타입 기반 Netron 컨트롤 플레인입니다. 결합(coupled) 모드에서는 애플리케이션을 직접 소유하고, 상주(resident) 모드에서는 독립적인 오너(owner) 프로세스에 애플리케이션을 유지합니다. |
| **Orchestrator** | 앱별 실행 파이프라인입니다: TS 컴파일 / 모듈 로드 / 프로세스 포크 / DI 연결 / 라이프사이클 시작 / 개발 모드 파일 감시 |
| **Process tree** | 선언한 `IProcessEntry`당 하나의 OS 프로세스를 생성하며, 프로세스당 1개 이상의 인스턴스를 유지하고 지수 백오프로 자동 재시작합니다. |
| **Services** | 인증, 배포, 플리트 인벤토리, 시크릿, 인프라 및 진단을 위한 역할 보호(role-protected) 데몬 RPC입니다. 사용 가능 여부는 데몬 역할에 따라 다릅니다. |
| **Agent Studio** | 어댑터를 프로젝트 룸에 연결하고, 작업을 할당하며, 공유 노트를 보존합니다. [팀과 협업하기](./studio.md#team-room) |
| **Flows** | 이벤트를 미리 보고, 그래프 리비전을 검토하며, 전달 내역을 검사합니다. [디스크 공간 모니터 구축하기](./flows.md#disk-space) |
| **Webapp** | React + Vite 기반 단일 페이지 콘솔입니다 — 동일한 RPC 인터페이스를 사용하며 `apps/omnitron/webapp/`에 위치합니다. |
| **Infrastructure** | Docker(개발) 또는 베어메탈 훅(프로덕션)을 통해 Postgres / Redis / S3 호환 스토리지 / 사용자 지정 컨테이너를 프로비저닝합니다. |
| **MCP** | 내장된 Model Context Protocol 인터페이스입니다 — 에이전트(IDE 어시스턴트, CI 봇)가 상태를 읽고 작업을 트리거할 수 있도록 합니다. |

## Omnitron을 사용하는 경우 {#when-you-reach-for-omnitron}

- **프로젝트 실행:** 저장소를 등록하고, 애플리케이션을 선택한 뒤, 환경별로 스택을 선언합니다. [프로젝트와 스택](./projects.md)
- **노드 또는 플리트 관리:** 백엔드와 오너를 거치는 라이프사이클 명령의 흐름을 추적하고, 실제로 명령을 실행한 호스트를 검사합니다. [노드 아키텍처](./architecture.md)
- **작업 위임 또는 자동화:** [Studio](./studio.md#team-room)에서 프로젝트 팀에 범위가 지정된 작업을 할당하거나, 호스트 이벤트를 명시적으로 검토된 [플로우](./flows.md)에 연결합니다.
- **장애 조사:** [Console에서 상태 경고 추적](./console.md#read-a-warning)을 수행하고, 애플리케이션을 가장 최근의 관측 결과와 비교합니다. [운영 진단](./diagnostics.md)

## 동작 모델 {#the-mental-model}

```mermaid
flowchart TB
  CLI["CLI"] -->|Unix socket| RPC
  Console["Console"] -->|Netron over HTTP / WebSocket| RPC
  Agent["Agent via MCP"] -->|MCP adapter and local RPC| RPC

  subgraph Instance["Omnitron instance (one per node)"]
    RPC["Backend: Netron RPC services"]
    State[("SQLite state and registries")]
    Guardian["Resident backend guardian"]
    Owner["Application owner"]
    RPC --> State
    Guardian -->|Supervise backend| RPC
    RPC -->|Lifecycle commands| Owner
  end

  Owner -->|Supervise| AppA["Application: API"]
  Owner -->|Supervise| AppB["Application: ingestion"]
  RPC -->|Provision declared resources| Infra
  subgraph Infra["Infrastructure (Docker / bare-metal)"]
    PG[("PostgreSQL")]
    Redis[("Redis")]
    S3[("S3-compatible storage")]
  end
  AppA -. Uses .-> PG
  AppA -. Uses .-> Redis
  AppB -. Uses .-> PG
  AppB -. Uses .-> S3
```

이 다이어그램은 **상주(resident) 모드**를 보여 줍니다. 가디언이 백엔드를 교체하는 동안 오너가 애플리케이션을 계속 유지합니다. 기본 결합(coupled) 모드에서는 백엔드가 애플리케이션 라이프사이클도 함께 소유합니다. 결합 모드에서 상주 모드로 전환할 때는 초기 애플리케이션 재시작이 필요하며, 이후 호환되는 백엔드 핸드오프(handoff)에서는 해당 프로세스를 그대로 유지할 수 있습니다. 자세한 내용은 [백엔드 교체](./backend-handoff.md)를 참고합니다.

일반적인 CLI 호출은 수명이 짧은 RPC 클라이언트입니다. follow 및 watch 명령은 운영자가 필요로 하는 동안 연결이나 폴링 루프를 유지합니다.

## 파일 시스템 구조 {#filesystem-layout}

기본적으로 Omnitron은 컨트롤 플레인 파일을 `~/.omnitron/`에 저장합니다. `OMNITRON_HOME`을 설정하면 다른 인스턴스 디렉터리를 선택할 수 있습니다. 주요 디렉터리 구성은 다음과 같습니다:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — 프라이빗 관리 소켓
- `daemon.pid` — 백엔드 프로세스 식별자
- `data/`
  - `daemon-state.db` — 레지스트리, 암호화된 시크릿 볼트(`state_kv`), 실행 의도(execution intent) 및 영속 상태
  - `application-logs.sqlite` — 애플리케이션 로그 전달 저널
  - `backend-logs.sqlite` — 백엔드 로그 전달 저널
- `runtime/`
  - `releases/` — 검증되어 설치된 백엔드 런타임
- `execution/` — 상주 오너 및 가디언 제어 파일
- `secrets.enc` — 레거시 일회성 시크릿 가져오기 파일(첫 로드 시 `daemon-state.db`로 마이그레이션된 후 연결 해제됨)
- `logs/`
  - `omnitron.log` — 백엔드 로그
  - `omnitron.error.log` — 백엔드 오류 로그
- `projects/` — 애플리케이션 로그 아카이브를 포함한 프로젝트 및 스택 상태
- `backups/` — 데이터베이스 덤프 및 캡처된 리소스 아카이브
:::

현재 상태 저장소는 SQLite이며, `state.json`은 이전 설치 환경에서 데이터를 가져오는 용도로만 사용됩니다. 백업은 선택된 `OMNITRON_HOME` 아래의 `backups/`를 사용하며, 별도의 백업 디렉터리 설정은 없습니다. 프로젝트 빌드, 컨테이너 볼륨 및 네이티브 서비스 정의는 각기 고유한 위치에 저장됩니다. [관측 가능성 가이드](./observability.md#putting-it-together--what-the-daemon-stores)에서는 쿼리 스토리지, 전달 저널 및 로그 아카이브의 차이를 설명합니다.

## 기본 엔드포인트 {#default-endpoints}

| 플레인 | 엔드포인트 | 용도 |
| ----- | -------- | ------- |
| 관리 | `unix://~/.omnitron/daemon.sock` (모드 `0o600`, 소유자 전용) | CLI ↔ 데몬 — `OmnitronDaemon` 서비스 및 나머지 내장 서비스 |
| TCP | 기본값 `tcp://127.0.0.1:9700` | 인증된 데몬 RPC; 원격 액세스를 위해서는 바인드 주소를 구성해야 함 |
| Console | 기본값 `http://localhost:9800` | 브라우저 인터페이스; 공개 주소와 백엔드 엔드포인트는 구성된 게이트웨이를 따름 |

Unix 소켓은 **신뢰 경계(trust boundary)** 역할을 합니다. 소유자 전용 파일 권한 덕분에 로컬 CLI 호출은 암묵적 인증(implicit-auth)으로 처리됩니다. TCP 및 HTTP에서는 JWT가 필요합니다.

## 최소 구성의 `omnitron.config.ts` {#a-minimal-omnitronconfigts}

저장소 루트에 위치하는 단일 구성 파일입니다:

```typescript
import { defineEcosystem } from '@omnitron-dev/omnitron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineEcosystem({
  apps: [
    {
      name:        'api',
      bootstrap:   path.join(__dirname, 'apps/api/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/api'),
      env:         { NODE_ENV: 'production' },
    },
    {
      name:        'worker',
      bootstrap:   path.join(__dirname, 'apps/worker/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/worker'),
    },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
});
```

각 앱의 `bootstrap.ts`는 **프로세스**(`IProcessEntry`당 하나의 OS 프로세스)를 선언하는 `defineSystem(...)`을 내보냅니다.

## 앱 실행 방식 {#how-an-app-launches}

```mermaid
sequenceDiagram
  participant Op as Operator (CLI)
  participant D  as Daemon
  participant Orch as Orchestrator
  participant Boot as bootstrap.js
  participant Child as Child process

  Op->>D: start api
  D->>Orch: launch(app: 'api')
  Orch->>Orch: locate bootstrap.js
  Orch->>Boot: import('bootstrap.js')
  Boot-->>Orch: defineSystem({processes: [...]})
  loop per process
    Orch->>Child: fork(module-worker-process.js)
    Child->>Child: Application.create(module)
    Child->>Child: onInit → onStart
    Child-->>Orch: ready handshake
  end
  Orch-->>D: ProcessInfoDto
  D-->>Op: { status: 'running', pid: 1234, ... }
```

`defineSystem(...)`에 선언된 각 `IProcessEntry`는 정확히 하나의 포크(또는 `instances > 1`인 경우 프로세스 풀)가 됩니다. 자식 프로세스는 전체 부트스트랩을 다시 로드하지 않고 **해당 모듈의 파일만** 임포트하므로, 의존성이 프로세스 단위로 격리됩니다.

## 멀티 프로젝트 / 멀티 스택 {#multi-project--multi-stack}

하나의 **프로젝트**는 하나 이상의 **스택**을 소유합니다. 각 스택은 특정 환경에 맞는 애플리케이션 구성, 인프라 및 배치를 선택합니다:

| 프로젝트 | 스택 | 애플리케이션 |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

스택 인식 명령(`omnitron stack status <project> <stack>`)은 해당 스택을 대상으로 동작합니다. 각 환경은 동일한 노드를 공유하거나 서로 다른 노드를 대상으로 지정할 수 있으며, 여전히 같은 프로젝트의 구성으로 유지됩니다. 배치 및 라이프사이클 명령에 대한 자세한 내용은 [프로젝트와 스택](./projects.md)을 참고합니다.

## 내장 관측 가능성 {#built-in-observability}

슈퍼바이저는 프로세스 상태와 출력을 수집합니다. 추가 신호는 애플리케이션 계측(instrumentation) 및 구성된 컬렉터에 따라 달라집니다:

| 신호 | 저장 및 노출 위치 |
| ------ | ----- |
| 애플리케이션 출력 및 구조화된 로그 | 지속적인 캡처 및 애플리케이션별 순환 파일 저장; [로그](./observability.md#logs) 참고 |
| 프로세스별 메트릭 | 데몬이 집계하여 RPC 및 Prometheus 텍스트 형식으로 노출 |
| 상태 프로브(Health probes) | 애플리케이션이 제공하는 검사 및 선언된 준비 상태 프로브(readiness probes) |
| 크래시 추적 | 재시작 횟수, 마지막 오류, 백오프 상태 |
| 분산 트레이스 | 구성된 애플리케이션 트레이싱 및 컬렉터 |

CLI와 웹앱 모두 데몬을 통해 이 데이터를 읽으므로, 별도의 메트릭 에이전트를 배포할 필요가 없습니다.

## 웹앱 (Omnitron Console) {#webapp-omnitron-console}

Console은 `apps/omnitron/webapp/`에 위치한 React + Vite + MUI 기반의 SPA(Single-Page Application)이며, `@omnitron-dev/netron-react` 통합 및 브라우저 클라이언트를 통해 데몬과 통신합니다. 주요 기능은 다음과 같습니다:

- 앱별 상태 카드를 포함한 프로젝트 및 스택 뷰
- 필터링을 지원하는 실시간 로그 스트림
- 메트릭 차트 (CPU / RSS / 이벤트 루프 지연 / RPC 지연 시간)
- 상태 프로브 및 재시작 이력
- 인프라 인벤토리 (Docker 컨테이너)
- 시크릿 편집기 (데몬의 암호화된 저장소 대상)
- 원격 데몬 전반의 플리트 뷰

배포된 패키지에는 Console 에셋이 포함되어 있습니다. `omnitron webapp start`는 서빙 게이트웨이를 조정(reconcile)하고, `omnitron webapp open`은 구성된 주소를 엽니다. `omnitron webapp build`는 소스 체크아웃 환경에서 사용합니다. 개발 시에는 `apps/omnitron/webapp/`에서 `pnpm dev`를 실행하여 HMR이 적용된 Vite 개발 서버를 구동합니다.

→ 전체 웹앱 레퍼런스: [Console](./console.md).

## 호환성 {#compatibility}

| 구성 요소 | 요구 사항 |
| --------- | ----------- |
| Node.js | [호환성 레퍼런스](../reference/compatibility.md)에 명시된 지원 런타임을 사용합니다. 네이티브 의존성은 대상 Node 및 OS에 맞게 검증되어 있습니다. |
| OS | macOS, Linux를 지원합니다. Windows는 CLI 및 비슈퍼바이저(non-supervisor) 명령에서 동작하며, 데몬은 Unix 소켓을 전제로 합니다. |
| Docker | `infra` 명령(Postgres / Redis 등 프로비저닝)에 필요합니다. |
| Bun / Deno | 개별 앱은 Bun이나 Deno에서 실행할 수 있지만, 데몬은 Node를 기대합니다. |

## 다음 단계 {#where-to-go-next}

- **아키텍처 심층 분석:** [아키텍처](./architecture.md) — 모든 구성 요소, 모든 플레인, 모든 데이터 흐름을 다룹니다.
- **CLI 레퍼런스:** [CLI](./cli.md) — 모든 명령과 플래그를 설명합니다.
- **데몬 내부 구조:** [데몬](./daemon.md) — PID, 상태 저장소, 스케줄러, 라이프사이클을 다룹니다.
- **오케스트레이터:** [오케스트레이터](./orchestrator.md) — 부트스트랩, 파일 감시기, 의존성 해결기(resolver)를 다룹니다.
- **RPC 서비스:** [서비스 레퍼런스](./services-reference.md) — 모든 내장 서비스와 해당 메서드를 안내합니다.
- **Console UI:** [Console](./console.md).
