---
id: "ko/foundations/privacy"
slug: "/ko/docs/foundations/privacy"
title: "프라이버시와 소유권"
description: "셀프 호스팅 풀스택 플랫폼에서 코드, 운영 데이터, 자격 증명, 컨트롤 플레인이 위치하는 곳과 사용자가 선택하는 연결 방식을 설명합니다."
locale: "ko"
canonicalId: "foundations/privacy"
canonicalSha256: "6e225549c3965cca"
---

# 사용자의 시스템. 사용자의 경계. {#your-system-your-boundary}

Omnitron은 컨트롤 플레인이나 운영 데이터를 소프트웨어 벤더에 넘기지 않고 완전한 시스템을 구축하고 운영하고자 하는 분들을 위해 존재합니다. 시스템을 관리할 머신, 스토리지, 네트워크, 담당자를 직접 선택할 수 있습니다. 컨트롤 플레인은 사용자의 인프라에서 실행됩니다. SDK를 설치할 때 패키지 관리자는 [Omnitron 레지스트리](../getting-started/package-registry.md)로 패키지 요청을 보냅니다. 다운로드는 공개되어 있습니다. 배포 자격 증명은 설치 환경 및 런타임 환경과 분리해 보관하십시오.

이것이 풀스택을 구성하는 이유입니다. **Titan**은 애플리케이션 로직을 실행하고, **Netron**은 이를 연결하며, **Prism**은 인터페이스를 구축하고, **Lumen**은 문서를 발행하며, **Omnitron supervisor**는 프로세스와 인프라를 운영합니다. 동일한 시스템을 개발 머신, 프라이빗 서버 또는 사용자가 직접 관리하는 클라우드 머신에서 실행할 수 있습니다. 호스팅 선택권은 언제나 사용자에게 있습니다.

## 프라이버시는 아키텍처 경계입니다 {#privacy-is-an-architectural-boundary}

```mermaid
flowchart TB
  Engineer["Engineer or authorised agent"]
  Visitor["Application user"]
  subgraph Boundary["Infrastructure and access policies you control"]
    Control["Omnitron CLI, Console and backend"]
    Runtime["Titan applications and Netron services"]
    Data[("Application data")]
    Operations[("Operational logs, metrics and history")]
    Artifacts[("Releases and backups")]
    Docs["Lumen documentation and local search"]
    Control -->|Manage| Runtime
    Runtime -->|Read and write| Data
    Runtime -->|Operational signals| Operations
    Control --> Artifacts
  end
  Engineer -->|Authenticated management| Control
  Visitor -->|Your application interface| Runtime
  Visitor -->|Read and search| Docs
```

내장된 운영 텔레메트리는 애플리케이션 로그, 프로세스 측정값, 배포 이력 등 **사용자의 운영자**를 위한 것입니다. 로컬 릴레이는 구성된 Omnitron 로그 수집기에 기록합니다. 플릿(fleet) 복제는 사용자가 구성한 컨트롤러로 레코드를 전송합니다. 이러한 경로에는 제품 분석 계정이나 Omnitron이 운영하는 수집 엔드포인트가 필요하지 않습니다.

셀프 호스팅을 사용하면 이 경계를 직접 검사할 수 있지만, 모든 애플리케이션이 자동으로 비공개로 유지되는 것은 아닙니다. 나머지 데이터 흐름은 애플리케이션 코드, 외부 연동, 호스팅 제공업체, 네트워크 정책에 의해 결정됩니다.

## 각 데이터 유형의 이동 경로 파악하기 {#know-where-each-kind-of-data-goes}

| 데이터 | 소유자 및 대상 | 사용자 결정 사항 |
| --- | --- | --- |
| 애플리케이션 레코드 및 미디어 | 애플리케이션의 데이터베이스 및 오브젝트 스토리지 | 접근 제어, 보존 기간, 암호화 및 백업 |
| 애플리케이션 stdout, stderr 및 수명 주기 이벤트 | 로컬 전달 저널, 구성된 로그 스토리지 및 선택적 플릿 복제 | 애플리케이션이 출력하는 내용, 읽기 권한자 및 보존 기간 |
| 프로세스 메트릭 및 제어 이력 | 노드 스토리지 및 구성된 컨트롤러 데이터베이스 | 플릿 구성원, 접근 제어 및 보존 기간 |
| 소스 및 릴리스 아티팩트 | 작업 트리, 설치된 런타임 디렉터리 및 구성된 릴리스 스토리지 | 레지스트리, 빌드 머신, 아티팩트 접근 제어 및 릴리스 선택 |
| 백업 | 백업 구성에서 선택한 대상 | 일정, 보존 기간, 복구 접근 제어 및 삭제 |
| 자격 증명 | 구성된 시크릿 공급자 및 권한 있는 프로세스에 필요한 자격 증명 | 공급자, 키, 순환 주기 및 프로세스 접근 제어 |
| 문서 검색 | 독자의 브라우저에 있는 정적 검색 인덱스 | 게시할 콘텐츠 범위; 비공개 콘텐츠는 게시 전에 반드시 제외해야 함 |

운영 레코드에는 민감한 데이터가 포함될 수 있습니다. 전송 대상이 비공개라고 해서 비밀번호를 로그에 남겨도 안전한 것은 아닙니다. 소스 단계에서 수집을 제한하고 진단 접근 권한을 신중하게 부여하십시오. 자세한 내용은 [관찰 가능성](../omnitron/observability.md), [시크릿](../omnitron/cli.md#secrets-encrypted-at-rest), [백업](../omnitron/cli.md#backups)을 참조하십시오.

## 연결은 설계의 일부입니다 {#connections-are-part-of-the-design}

컨트롤 플레인을 실행하는 데 Omnitron 클라우드와의 통신은 필요하지 않습니다. 그 외의 연결에는 각각 구체적인 목적이 있습니다:

- **설치 및 프로비저닝** 단계에서는 구성된 레지스트리와 업스트림 배포 서비스로부터 패키지, Node.js, 소스 또는 컨테이너 이미지를 다운로드할 수 있습니다. 셀프 호스팅 런타임은 오프라인 설치 프로그램과 다릅니다.
- **원격 관리**는 사용자가 등록한 노드에 연결합니다. SSH 호스트 신원 확인과 RPC 권한 검사는 별개로 동작합니다. SSH 로그인에 성공했다는 것만으로 Console의 모든 작업이 승인되는 것은 아닙니다.
- **플릿 관찰 가능성**은 노드를 사용자가 구성한 컨트롤러 및 스토리지에 연결합니다. 컨트롤러는 워크스테이션일 수도 있고 관리 네트워크 내의 서버일 수도 있으며, 소프트웨어 벤더가 그 위치를 강제하지 않습니다.
- **선택적 연동**을 구성하면 외부 메일, 스토리지, 모니터링 또는 애플리케이션 서비스에 연결할 수 있습니다. 배포 과정의 일부로 이러한 연결 대상을 검토하십시오.

이 매뉴얼은 폰트와 검색 인덱스를 사이트와 함께 제공합니다. 검색은 로컬에서 실행됩니다. 외부 소스 링크를 따라가면 사이트를 벗어나게 되며, 지도 예제를 열면 해당 예제에서 선택한 타일 제공업체에 연결할 수 있습니다. 정적 호스팅에도 자체적인 접근 로그 정책이 적용됩니다.

## 제어에는 책임 추적성이 유지되어야 합니다 {#control-must-remain-accountable}

프라이버시, 보안, 신뢰성은 각각 서로 다른 질문을 다룹니다:

| 질문 | 메커니즘 |
| --- | --- |
| 누가 데이터를 수신하는가? | 사용자가 제어하는 명시적 스토리지 및 네트워크 대상 |
| 누가 시스템을 변경할 수 있는가? | 인증된 RPC, 운영자 역할, 비공개 로컬 소켓 및 신뢰할 수 있는 노드 ID |
| 작업이 실제로 무엇을 변경했는가? | 범위가 지정된 계획, 기록된 리비전, 릴리스 ID 및 작업 영수증 |
| 컨트롤 플레인이 중단되어도 무엇이 유지되는가? | 상주(resident) 모드에서의 독립적인 애플리케이션 소유권, 영속 저널 및 감독되는 백엔드 복구 |
| 업데이트 이후 어떻게 복구하는가? | 보존된 아티팩트, 검토된 롤백 및 관찰된 준비 상태; 애플리케이션 데이터 마이그레이션에는 별도의 복구 계획이 필요함 |

CLI, Console, 에이전트 연동은 모두 동일한 백엔드 서비스를 사용합니다. 에이전트에는 수행할 작업에 적합한 권한만 부여해야 합니다. 에이전트를 연결하거나 타입이 지정된 RPC를 사용한다고 해서 그 지시가 신뢰할 수 있다거나 동작에 오류가 없다는 뜻은 아닙니다. 구체적인 경계는 [접근 모델](../omnitron/auth-rbac.md)과 [작업 범위](../omnitron/projects.md)에서 정의합니다.

## 모든 계층을 의무적으로 도입하지 않아도 되는 풀스택 {#full-stack-without-mandatory-adoption-of-every-layer}

애플리케이션 코드부터 운영까지 하나의 일관된 경로를 원한다면 전체 플랫폼을 사용하십시오. 더 좁은 범위의 문제를 해결하고자 할 때는 개별 패키지만 사용할 수 있습니다. 예를 들어 Titan 서비스는 Node.js에서 직접 실행할 수 있고, Lumen 매뉴얼은 정적 파일로 제공할 수 있습니다. 이러한 용도에서는 supervisor가 선택 사항입니다.

이 플랫폼은 오픈소스 의존성과 시스템 기능을 사용하며, 소프트웨어 공급망 위험이나 호스트 보안 유지의 필요성을 없애준다고 주장하지 않습니다. 플랫폼의 책임은 자체 경계를 명확하고 검토 가능하게 만드는 것입니다. 패키지들이 어떻게 결합되는지는 [풀스택 맵](./architecture.md)에서, 제어와 실행이 어디에 위치하는지는 [노드 내부 구조](../omnitron/architecture.md)에서 확인할 수 있습니다.
