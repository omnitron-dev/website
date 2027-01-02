---
sidebar_position: 15
id: "ko/omnitron/mcp"
slug: "/ko/docs/omnitron/mcp"
title: "MCP + 지식 베이스"
description: "Model Context Protocol을 통한 AI 에이전트 연동 — kb 및 관리 도구."
locale: "ko"
canonicalId: "omnitron/mcp"
canonicalSha256: "5171d08a67d3d47d"
---

# MCP + 지식 베이스 {#mcp-knowledge-base}

Omnitron은 AI 에이전트(Claude, IDE 어시스턴트, CI 봇, 코드 리뷰 에이전트)에 **두 가지 영역(surface)**을 노출하는 Model Context Protocol 서버를 기본 제공합니다:

1. **지식 베이스(Knowledge base)** — 코드베이스 전반에 대한 시맨틱 및 전체 텍스트 검색과 더불어 API 영역, 모듈, 패턴 및 주의 사항(gotcha)에 대한 구조화된 접근을 제공합니다.
2. **관리 플레인(Management plane)** — 구현된 MCP 도구 카탈로그를 통해 앱, 인프라, 모니터링, 시크릿, 백업, 배포 및 파이프라인을 제어합니다. CLI 전용 작업은 계속 CLI 전용으로 유지됩니다.

`apps/omnitron/src/mcp/` 및 `apps/omnitron/src/commands/kb.ts`를 기준으로 검증되었습니다.

현재 stdio 관리 서버는 데몬 소유자의 관리용 Unix 소켓을 통해 연결됩니다. 이는 신뢰할 수 있는 로컬 에이전트 호스트에만 적합합니다. 해당 호스트에서 표시되는 도구를 필터링하는 것은 서버 측 위임이 아닙니다. 다중 사용자 콘솔에 에이전트를 임베드하기 전에 [에이전트 및 위임 작업](./agents.md)을 참고하십시오.

## 서버 시작하기 {#starting-the-server}

```bash
omnitron kb mcp
```

그게 전부입니다. 서버는 stdio(MCP 와이어 포맷)로 실행되며 클라이언트가 스트림을 닫을 때까지 계속 실행됩니다. 에이전트 호스트 설정에서는 일반적으로 다음과 같이 연결합니다:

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

정확한 설정은 호스트(Claude Desktop, IDE 플러그인, 커스텀 에이전트)에 따라 다릅니다.

## 에이전트에게 노출되는 항목 {#what-the-agent-sees}

사용 가능한 항목에 따라 조건부로 등록되는 두 가지 영역입니다:

| 도구 그룹 | 필요 조건 | 사용 불가 시 |
| ---------- | -------- | ---------------- |
| `kb.*` | KB 인덱싱됨 (`omnitron kb index`) | "먼저 `omnitron kb index`를 실행하십시오" |
| `apps.*` | 데몬 실행 중 | "데몬을 시작하려면 `omnitron up`을 실행하십시오" |
| `infra.*` | 데몬 실행 중 | (동일) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | 데몬 실행 중 | (동일) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | 데몬 실행 중 | (동일) |

종속성을 사용할 수 없는 경우에도 해당 도구 이름은 **UNAVAILABLE** 스텁으로 계속 표시됩니다. 이를 호출하면 데몬을 시작하거나 KB를 인덱싱하는 방법을 설명하는 오류가 반환됩니다. 누락된 데이터는 성공적인 빈 결과로 표시되지 않습니다.

## KB 도구 {#kb-tools}

| 도구 | 목적 |
| ---- | ------- |
| `kb.query` | 코드 지식에 대한 시맨틱 + 전체 텍스트 하이브리드 검색. 개방형 질문에 적합합니다. |
| `kb.get_api` | 클래스 / 인터페이스 / 타입의 API 영역 — 시그니처, 데코레이터, 멤버, 상속 |
| `kb.get_module` | 모듈 정보: 개요, 스펙, 종속성, 종속 모듈, 주의 사항 |
| `kb.repo_map` | 압축된 아키텍처 맵(2-5K 토큰). **파악을 위해 여기부터 시작하십시오.** |
| `kb.get_pattern` | 코드가 포함된 명명된 단일 개발 패턴 |
| `kb.list_patterns` | 사용 가능한 모든 패턴 |
| `kb.get_gotchas` | 알려진 함정과 중요 경고(익숙하지 않은 코드를 수정하기 전에 필수) |
| `kb.search_symbols` | 이름 또는 종류로 클래스 / 인터페이스 / 타입 검색 |
| `kb.dependencies` | 모듈의 종속성 그래프 — 의존 대상(depends-on) + 종속 모듈(dependents) |
| `kb.index` | 에이전트에서 (증분 또는 전체) 재인덱싱 트리거 |
| `kb.status` | 인덱스 상태 및 항목 수 |

에이전트는 일반적으로 변경을 수행하기 전에 `kb.repo_map`(전체 파악)으로 시작한 다음 `kb.query`(탐색), `kb.get_api`(시그니처 검증) 순으로 진행합니다.

## 관리 도구 — apps {#management-tools--apps}

| 도구 | 동작 |
| ---- | ------ |
| `apps.list` | 관리되는 앱 목록 |
| `apps.start` | 이름으로 앱 시작 |
| `apps.stop` | 앱 중지(정상 종료 + 선택적 강제 종료) |
| `apps.restart` | 중지 + 시작 |
| `apps.status` | 데몬 전체 개요 |
| `apps.logs` | 로그 tail 조회(줄 수 + 레벨 + grep) |
| `apps.scale` | 재시작 전까지 `name`의 명시적 `process` 풀 크기를 `count` 인스턴스로 조정 |
| `apps.inspect` | 앱에 대한 심층 진단 |

`apps.scale`에는 `name`, `process` 및 양의 정수 `count` 세 필드가 모두 필요합니다. 이 도구는 선언된 기존 풀만 변경하며, 클래식 애플리케이션과 싱글톤에서는 거부됩니다. 반환된 `ProcessInfoDto.processes`에는 선택된 풀의 관측된 크기가 포함됩니다. 구성은 변경되지 않으며, 재시작 시 초기 크기가 복원되고, 이후 자동 스케일링에 의해 조정될 수 있습니다. 현재 소유자는 `processPoolResize@1`을 지원해야 하며, 백엔드 전용 업데이트로는 해당 소유자가 업그레이드되지 않습니다. RPC 결과를 알 수 없는 경우 재시도하기 전에 프로세스를 점검하십시오.

## 관리 도구 — infra {#management-tools--infra}

| 도구 | 동작 |
| ---- | ------ |
| `infra.status` | 전체 인프라 상태: 컨테이너, 이미지, 포트, 상태(health) |
| `infra.containers` | 관리되는 컨테이너 목록 |
| `infra.connection` | 논리적 서비스에 대해 확인된 호스트 / 포트 / 자격 증명 |
| `infra.start` / `infra.stop` | 관리되는 단일 컨테이너 시작 또는 중지 |
| `infra.logs` | 단일 컨테이너의 로그 tail 조회 |
| `infra.log_stats` | 로그 수집 카운터(저장됨, 드롭됨, 버퍼링됨) |

> `infra.psql`이나 `infra.redis`는 존재하지 않습니다. 과거에 두 도구가 여기에 나열되어 있었고 둘 다 존재하지 않는 RPC를 호출했습니다. 임의의 SQL 문이나 Redis 명령을 실행하는 서비스는 없으며, 에이전트와 대화하는 누구나 접근할 수 있도록 이를 추가하는 것은 메워야 할 공백이 아니라 운영자가 결정할 사안입니다. 영향 범위가 명령을 입력하는 본인으로 한정되는 호스트에서 `omnitron infra psql`을 사용하십시오.
>
> 프로비저닝(`infra.up` / `infra.down`) 역시 CLI 전용입니다. 이는 전체 스택의 컨테이너를 시작하고 중지하는 작업으로, 기본적으로 에이전트에게 맡길 만한 작업이 아닙니다.

## 관리 도구 — monitoring {#management-tools--monitoring}

| 도구 | 동작 |
| ---- | ------ |
| `monitoring.snapshot` | 제한된 메트릭, 경고 요약 및 수집 손실 증거; 부분 소스는 명시적으로 표시됨 |
| `metrics.series` | 명시적 앱/메트릭 이름과 제한된 과거 시간 범위 |
| `alerts.active` | 확인(acknowledge)하지 않고 발생 중인 경고를 최대 100개까지 조회 |
| `health.check` | 단일 앱에 대한 능동 프로브, 또는 `app`이 생략된 경우 전체 플랫폼 대상 프로브 |
| `metrics.get` | 집계된 메트릭 스냅샷 |
| `metrics.app` | 앱별 메트릭 |
| `logs.query` | 저장된 로그. 전체 텍스트 필터는 `search`이며 `limit` / `offset`으로 페이지네이션 |
| `logs.tail` | 가장 최근 항목을 오래된 순으로 조회 — 준실시간 확인을 위해 폴링 |
| `logs.stats` | 저장된 정확한 레코드 수; 대용량 아카이브를 스캔할 수 있으므로 잦은 폴링은 피하십시오 |

## 관리 도구 — 컨트롤 플레인 {#management-tools--control-plane}

| 도구 | 동작 |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | 스택 수명 주기 |
| `project.list` / `project.scan` / `project.apps` | 프로젝트 레지스트리 |
| `secret.list` / `secret.get` / `secret.set` | 시크릿 관리 |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | 데이터베이스 백업 |
| `deploy.history` | 보존된 레거시 앱 작업 레코드; 명시적 `release`를 지정하여 `stack.start`로 배포 |
| `fleet.status` / `fleet.summary` | 플릿 노드 및 수량 |
| `k8s.pods` / `k8s.scale` | Kubernetes 파드 + 스케일링 |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | 관리자 Xec 자동화; `pipeline.run` 및 `pipeline.prepare`는 검토된 정의의 `expectedRevision`이 필요함 |

의도적으로 제공되지 않는 도구: `stack.create`(스택 생성은 `omnitron stack create`이며, 잘못 실행하면 인프라가 고립될 수 있음), `deploy.build`, `cluster.status`, `fleet.health`, 그리고 두 개의 `webapp.*` 도구 — 콘솔은 백엔드 서비스 없이 로컬에서 Docker를 실행하는 CLI 명령으로 관리됩니다.

등록된 `tools/list` 응답을 라이브 카탈로그로 사용하십시오. 이는 이 프로세스에서 사용할 수 있는 데몬 및 KB 서비스에 따라 달라집니다. 타입이 지정된 핸들러는 모든 CLI 명령에 서비스 엔드포인트가 있다고 가정하는 대신 기존 RPC 메서드를 호출합니다.

제한 사항, 권한 및 취소 동작에 대해서는 [제한된 모니터링 증거](./observability.md#bounded-queries-and-agent-evidence) 및 [Xec 자동화](./automation.md)를 참조하십시오.

## KB 인덱스 수명 주기 {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

인덱스는 `~/.omnitron/kb.db`(SurrealKV)에 저장됩니다. 스키마:

- **Symbols** — 클래스, 인터페이스, 타입, 함수, 열거형
- **Modules** — 개요, 종속성, 주의 사항이 포함된 패키지
- **Patterns** — 표준 개발 레시피
- **Gotchas** — 모듈별 알려진 함정
- **Docs** — 심볼과 함께 인덱싱되는 긴 형식의 마크다운 문서

하이브리드 검색은 다음을 결합합니다:
- 이름 + 문서에 대한 전체 텍스트 BM25
- "개방형 질문" 성향의 질의를 위한 시맨틱 임베딩(사용 가능한 경우)

두 인덱스 모두 `omnitron kb index` 실행 시 업데이트됩니다.

## 모노레포 인덱싱 전략 {#indexing-strategy-for-a-monorepo}

재인덱싱은 기본적으로 증분 방식(매니페스트 캐시 사용)이므로, 일련의 편집 후 단순한 `omnitron kb index` 실행은 비용이 적게 듭니다 — pre-commit 훅에 연결하거나 공개 영역을 변경했을 때 수동으로 실행하십시오. CI / 프로덕션 읽기용:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

전체 재인덱싱은 멱등적이며 범위가 제한되어 있어 대규모 코드베이스에서도 일반적으로 수 분 내에 완료됩니다.

`OMNITRON_ROOT` 환경 변수는 인덱싱할 루트를 지정합니다(기본값 `cwd`). 프로젝트 디렉터리 외부에서 MCP 서버를 실행할 때 유용합니다.

## 도구 작성 (MCP 확장) {#tool-authoring-extend-mcp}

도구는 `apps/omnitron/src/mcp/tool-groups/` 아래에 위치합니다. 각 그룹은 팩토리를 내보냅니다:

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

`kb mcp` 명령(`apps/omnitron/src/commands/kb.ts`)에 등록합니다:

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

도구 정의 인터페이스는 `IMcpToolDef`(`apps/omnitron/src/mcp/types.ts`)입니다. 데몬 도구 그룹 팩토리(`createAppsTools`, `createInfraTools`, `createMonitoringTools`, `createManagementTools`)는 타입이 지정된 `DaemonClient`를 받아 `await client.service<T>(serviceName)`를 통해 대상 RPC 서비스를 확인합니다(`createKbTools`만 느슨한 타입의 `kbService: any`를 받음). 핸들러는 원시 객체나 문자열을 반환하며, `McpBridge`가 이를 `JSON.stringify`로 직렬화하고 `{ content: [...] }` 엔벨로프로 감쌉니다. 직접 엔벨로프를 구성하면 이중 인코딩이 발생하므로 주의하십시오.

`description` 필드는 **에이전트가 도구를 호출할지 결정하기 위해 읽는 내용**입니다. 구체적으로 작성하십시오.

## 에이전트 호출 가능 도구 모범 사례 {#best-practices-for-agent-callable-tools}

- **원자적 작업.** 하나의 도구, 하나의 결과 — "배포 + 스케일링 + 재시작"을 하나의 도구로 묶지 마십시오.
- **가능한 경우 멱등성 유지.** 에이전트는 일시적 실패 시 재시도하므로, 멱등성이 없는 도구는 이중 실행 버그를 유발합니다.
- **엄격한 입력 스키마.** `required` 및 `enum` 제약 조건이 포함된 JSON 스키마는 에이전트의 실패 모드를 좁혀 줍니다.
- **설명적인 오류.** 도구가 실패할 때 에이전트가 복구할 수 있도록 명확한 메시지를 반환하십시오(예: "App not found. Available: api, worker, scheduler.").
- **읽기 후 쓰기 패턴.** 모든 `do` 작업에 대응하는 `list` / `status`를 노출하십시오 — 에이전트는 작업 전에 상태를 확인합니다.
- **위험한 부작용 제한.** 영구 데이터를 변경하거나 덮어쓰는 도구(`backup.restore`, `stack.stop`)는 명시적 확인 플래그나 검토된 다이제스트를 요구해야 합니다.

## 인증 모델 {#auth-model}

MCP 서버는 **로컬 Unix 소켓 신뢰 모델을 그대로 상속**합니다. `kb mcp` 명령은 연결 플래그를 받지 않으며, 항상 `~/.omnitron/daemon.sock`과 통신하는 로컬 데몬 클라이언트(`createDaemonClient()`)를 생성합니다. 에이전트 프로세스가 해당 소켓에 접근할 수 있다면 관리자 권한으로 실행됩니다(CLI와 동일한 모델). 다른 OS 사용자로 실행되는 다른 프로세스 → 다른 데몬 → 다른 범위를 갖습니다.

> **현재 원격/TCP MCP 전송은 지원되지 않습니다.** `kb mcp`에는 `--daemon-url` 또는 `--token` 옵션이 없으며, 서버가 원격 데몬을 가리킬 수 없습니다. 원격 호스트를 제어하려면 해당 호스트의 로컬 소켓에 접근할 수 있도록 **그 호스트 위에서**(SSH 세션이나 컨테이너 내부에서) MCP 서버를 실행하고, 그에 맞게 에이전트의 OS 수준 접근 권한을 제한하십시오.

에이전트의 권한을 예상 범위에 맞게 일치시키십시오. 로컬 소켓 접근은 사실상 관리자 권한이므로, 가장 강력한 통제 수단은 MCP 서버를 *어디서* 실행하고 *어느* 호스트의 데몬에 접근할 수 있게 할지 결정하는 것입니다.

## 일반적인 에이전트 워크플로 {#common-agent-workflows}

### "X는 어떤 역할을 하나요?" {#what-does-x-do}

1. `kb.repo_map` → 전체 구조 파악
2. `kb.query "X"` → 관련 항목 검색
3. `kb.get_api "X"` 또는 `kb.get_module "X"` → 세부 정보 확인
4. 에이전트가 결과를 바탕으로 답변

### "플랫폼 상태는 정상인가요?" {#is-the-platform-healthy}

1. `apps.status` → 데몬 개요 확인
2. `health.check` → 종합 상태 확인
3. `metrics.get` → CPU/메모리 집계 확인
4. `apps.logs` → 최근 오류 필터링
5. 에이전트가 요약 보고

### "실패한 배포를 수정해 주세요" {#fix-this-failing-deploy}

1. `pipeline.status <runId>`(및 라이브 스택 상태 확인을 위한 `stack.status`) → 실패 원인 확인
2. `apps.logs <appName> --level error --grep deploy` → 컨텍스트 확인
3. `kb.get_gotchas <appName>` → 알려진 이슈 확인
4. `apps.inspect <appName>` → 라이브 상태 확인
5. 에이전트가 수정 사항을 제안하고 운영자가 승인

### "새 앱 스캐폴딩하기" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → 표준 스캐폴드 확인
2. `kb.get_module "<related-app>"` → 유사한 예제 확인
3. 에이전트가 파일을 생성하고 운영자가 검토

## 비용 및 지연 시간 {#cost-and-latency}

- 데몬에 대한 **도구 호출**은 사실상 무료입니다(Unix 소켓 RPC).
- 시맨틱 검색을 사용하는 **KB 쿼리**는 임베딩 모델을 로드하므로 콜드 스타트 시 1~2초가 추가되며, 이후 쿼리는 1초 미만으로 처리됩니다.
- **MCP 서버 자체**는 가볍습니다(상주 메모리 약 50~100 MB).

에이전트 세션과 함께 상시 실행되는 동반 프로세스로 유지하세요. 프롬프트마다 재시작하면 눈에 띄는 지연 시간이 발생합니다.

## 안티패턴 {#anti-patterns}

- **별다른 고려 없이 프로덕션 데몬 소켓 옆에서 MCP 서버를 실행하는 행위.** 로컬 소켓 접근은 관리자 권한을 가지므로, 현재 MCP 표면에 토큰별 역할 범위 지정(role scoping) 기능이 없다는 점을 고려하여 서버를 개발/스테이징 호스트에만 두거나 파괴적인 도구 실행 전 운영자 확인 절차를 두세요.
- **MCP 기반 코드 리뷰 전에 CI에서 `kb index`를 건너뛰는 행위.** 오래된 KB는 에이전트가 확신을 가지고 잘못된 답을 내놓게 만듭니다.
- **여러 작업을 원자적(atomically)으로 수행하는 도구.** 일부만 성공했을 때 에이전트가 재시도할 수 없으며, 데몬이 절반만 적용된 상태에 놓이게 됩니다.
- **먼저 목록을 조회하지 않고 상태를 변경하는 도구.** 에이전트는 작업을 수행하기 전에 현재 상태를 확인할 수 있을 때 더 정확하게 동작합니다.
- **범용 "SQL 실행" / "명령 실행" 도구.** 영향 범위(blast radius)가 넓고 감사하기 어려우며 에이전트가 올바르게 사용하기 힘듭니다. 범위가 좁은 도메인 특화 도구가 훨씬 효과적입니다.

## 참고 항목 {#see-also}

- [CLI / 지식 베이스](./cli.md#knowledge-base-mcp)
- [구성](./configuration.md) — 데몬 설정
- [데몬 / 인증 흐름](./daemon.md#auth-flow) — 로컬 Unix 소켓 신뢰 모델
- [모범 사례](./best-practices.md)
