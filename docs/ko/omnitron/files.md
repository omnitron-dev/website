---
id: "ko/omnitron/files"
slug: "/ko/docs/omnitron/files"
title: "파일 워크스페이스"
description: "동일한 감사된 Console 및 CLI 계약을 통해 Omnitron 노드 간에 파일을 탐색하고, 편집하며, 전송합니다."
locale: "ko"
canonicalId: "omnitron/files"
canonicalSha256: "6c07a0cf0c1b5f45"
---

# 파일 워크스페이스 {#file-workspace}

Console에서 **파일(Files)**을 엽니다. **A** 패널과 **B** 패널 모두 로컬 데몬에서 열립니다. 각 패널에는 로컬 및 원격 위치에 대한 탭을 배치할 수 있습니다. 파일을 열어도 원격 파일시스템에 바로 연결되지는 않습니다. 노드에서는 호환되는 Omnitron 데몬이 실행 중이어야 합니다. 노드를 업그레이드하거나 정책을 변경한 후에는 패널의 **새로고침(Refresh)** 버튼을 사용하여 사용 가능한 루트와 디렉터리 목록을 다시 불러오세요. 연결 및 권한 오류는 재시도가 성공할 때까지 계속 표시되며, 사용할 수 없는 노드는 빈 파일시스템으로 취급되지 않습니다. 파일 작업은 인증된 Netron 메시를 사용하므로 SFTP 서버나 브라우저에 저장된 SSH 자격 증명이 필요하지 않습니다.

**로컬은 데몬 호스트를 의미합니다.** 업로드와 다운로드는 브라우저가 실행 중인 컴퓨터를 기준으로 합니다. 프로젝트를 선택해도 파일시스템 권한이 제한되지 않으며, 이 화면은 관리자 워크스페이스입니다.

## 위치 선택으로 시작하기 {#start-with-a-location}

1. 로컬에서 작업하려면 두 패널 중 하나에서 바로 탐색하세요. 다른 위치를 열려면 해당 패널에서 **+**를 누르고 노드를 선택하세요. 같은 노드의 두 디렉터리를 비교하려면 해당 노드를 다시 선택하세요. Escape 키를 누르면 탭을 열거나 원격 파일시스템을 읽지 않고 취소됩니다.
2. 하나의 파일 영역만 내보내는 노드는 해당 영역을 바로 엽니다. 기본 **파일시스템(Filesystem)**은 운영체제 권한 범위 내의 데몬 호스트 `/`입니다. 노드가 여러 영역을 내보내는 경우 그중 하나를 선택하세요. 읽기 전용 영역은 별도로 표시됩니다. 탭은 노드, 영역 및 디렉터리 기록을 유지합니다. 노드나 영역을 변경하려면 다른 탭을 여세요. 영역에 대한 접근 권한이 해지되면 탭이 이를 알리며, 다른 영역으로 자동 전환하지 않습니다.
3. 디렉터리 이름을 클릭하거나 Enter 또는 오른쪽 방향키(Right)로 디렉터리를 엽니다. 루트가 아닌 모든 목록에는 **..** 항목이 포함되며, 해당 항목에서 Enter를 누르거나 왼쪽 방향키(Left)를 누르면 상위 디렉터리로 이동합니다. 상위 디렉터리 행은 비어 있거나 필터링된 디렉터리에서도 계속 사용할 수 있으며, 선택이나 변경 대상이 되지 않습니다. 이동 시 경로 브레드크럼, 뒤로/앞으로, 상위 디렉터리 또는 경로 편집기를 사용하세요. 각 패널은 독립적으로 탐색할 수 있는 최대 8개의 탭을 지원합니다.
4. 체크박스나 Space 키로 항목을 선택하세요. Shift+클릭으로 범위를 선택할 수 있습니다. 간결한 탐색 도구 모음은 복사 방향을 **A → B** 또는 **B → A**로 계속 표시하며, 새 폴더, 업로드, 패널 포커스를 위한 이름 있는 아이콘 동작을 제공합니다. 복사는 데몬 작업을 시작하기 전에 정확한 원본과 대상을 검토하는 단계를 거칩니다.
5. 단계, 파일/바이트 진행률, 현재 경로, 실패 내역 및 일시 중지/재개/취소 기능을 확인하려면 **전송(Transfers)**을 여세요. 선택한 디렉터리에 대해서는 복사 대화상자에서 아카이브(Archive) 및 패키징 및 복원(Pack & restore) 옵션도 제공합니다. 대기열은 원본 스냅샷, 인코딩, 인코딩된 바이트 전송, 복원, 게시 단계를 구분하므로 바이트 전송이 완료되었다고 해서 대상이 즉시 준비된 것은 아닙니다.

좁은 창에서는 A/B 전환 버튼을 통해 다른 패널을 닫지 않고 한 번에 하나의 패널만 표시합니다. 넓은 창에서는 구분선을 드래그하거나 구분선에 포커스를 둔 상태에서 Left/Right 키를 눌러 너비를 조절할 수 있습니다. 목록은 패널 내부에서 스크롤됩니다. 디렉터리 페이지에는 최대 200개의 항목이 표시되며, **다음 200개 항목 불러오기(Load next 200 entries)**로 현재 목록을 확장할 수 있습니다. 필터링과 정렬은 불러온 항목에 적용되며, 디렉터리가 먼저 정렬됩니다. 숨김 항목은 패널 메뉴에서 확인할 수 있습니다.

| 패널 내부에 포커스가 있을 때의 단축키 | 동작 |
| --- | --- |
| Tab / Shift+Tab | 키보드 또는 포인터로 진입한 후 파일 패널 전환 |
| Escape | 목록과 패널 도구 간 전환; 도구에서는 Tab 키가 일반 컨트롤 순서를 따름 |
| F6 / Shift+F6 | 패널을 벗어나 다음/이전 Console 영역으로 이동 |
| Enter / Space | 포커스된 항목 열기 / 선택 |
| Left / Right | 상위 디렉터리로 이동 / 포커스된 디렉터리 열기 |
| Up / Down | 행 포커스 이동 |
| Alt+Left / Alt+Right / Alt+Up | 뒤로 / 앞으로 / 상위 디렉터리 |
| Ctrl/Command+L | 루트 기준 상대 경로 편집 |
| F2 / F4 / F5 | 이름 변경 / 편집 / 다른 패널로 복사 검토 |
| Delete | 선택한 항목의 휴지통 이동 검토 |

사이드바에서 키보드로 진입하면 포인터로 진입할 때와 동일한 목록 포커스 위치로 이동합니다. 입력 필드나 선택기를 클릭하면 기본 입력 동작이 유지되며, 대화상자와 편집기는 자체 키 입력을 처리합니다. 활성 커서는 선택한 파일과 무관하게 해당 커서가 속한 패널에만 표시됩니다. 탐색 키를 길게 누르면 행 이동이 반복됩니다.

패널 메뉴에서는 새 파일, 새 폴더, 업로드, 다운로드, 휴지통에서 복원 기능도 제공합니다. 심볼릭 링크는 표시되지만 따라가지 않으므로 실제 대상 경로로 직접 이동해야 합니다. 특수 파일, 소켓, 장치 파일은 일반 콘텐츠로 열리지 않습니다.

## 다른 작성자의 변경 사항을 잃지 않고 편집하기 {#edit-without-losing-another-writers-change}

편집기는 필요 시 로드되며 최대 1 MiB 크기의 UTF-8 파일, 8개의 버퍼, 찾기/바꾸기, 실행 취소, 줄 번호 및 JSON/JavaScript/TypeScript 구문 강조를 지원합니다. Ctrl/Command+S는 변경된 쓰기 가능 버퍼를 저장합니다. 테마, 줄 바꿈, 언어 레이블 및 읽기 전용 설정을 변경해도 CodeMirror 인스턴스, 커서 위치 및 실행 취소 기록은 유지됩니다. 편집기는 활성 문서에 포커스를 맞추고 줄/열 번호와 선택 길이를 표시하며, 긴 줄을 위한 줄 바꿈(Wrap) 컨트롤을 제공합니다. F6 키는 대화상자 내부의 탭, 도구 및 문서를 순환하며, Escape 키는 버퍼를 버리지 않고 편집기를 최소화할 수 있습니다. 편집기를 최소화하거나 다른 Console 섹션으로 이동해도 버퍼는 메모리에 유지되며, 페이지를 벗어나려 할 때 저장되지 않은 버퍼가 있으면 경고를 표시합니다. 버퍼는 로그아웃 시 지워지며 브라우저 스토리지에는 저장되지 않습니다.

저장하려면 읽기 시점에 반환된 버전이 필요합니다. 오래된 버전으로 저장을 시도하면 거부되며 버퍼는 그대로 유지됩니다. **사본 저장(Save copy)**은 기존 파일을 덮어쓰지 않고 다른 파일 이름으로 저장합니다. **다시 불러오기(Reload)**는 현재 버퍼를 교체하기 전에 확인을 요청합니다. 수정된 버퍼를 닫을 때도 확인이 필요합니다. 워크스페이스 내에서 파일이나 상위 디렉터리의 이름을 변경하면 저장되지 않은 텍스트를 잃지 않고 열린 버퍼의 위치가 업데이트되지만, 이미 오래된 상태인 버전은 계속 오래된 상태로 남습니다. UTF-8 BOM과 일관된 LF/CRLF/CR 줄 바꿈 문자는 보존됩니다. 줄 바꿈 문자가 혼용된 파일은 읽기 전용으로 미리 봅니다. 바이너리 데이터와 더 큰 파일은 대신 전송/다운로드 기능을 사용합니다.

스테이징된 일반 파일은 원자적 게시 전에 동기화됩니다. 기존 텍스트 파일은 소유자/그룹 및 기본 권한 비트를 유지합니다. ACL, 확장 속성, 스파스(sparse) 레이아웃 및 하드 링크 관계는 텍스트 교체나 복사 시 보존되지 않습니다. 버전 확인은 Omnitron 쓰기 작업을 직렬화하지만, 관련 없는 외부 프로세스에 대한 운영체제 수준의 비교 후 교환(compare-and-swap) 기능을 제공하지는 않습니다. 다른 권한 있는 프로그램을 통해 파일을 동시에 편집하지 마세요.

## 노드별 접근 권한 구성하기 {#configure-access-per-node}

기본 `/` 내보내기는 데몬 권한을 root로 상승시키지 않습니다. 읽을 수 없는 디렉터리와 파일은 권한 오류를 반환합니다. 각 노드를 `~/.omnitron/config.json`에서 독립적으로 구성하고 일반적인 제어된 롤아웃 절차를 통해 재시작한 뒤 **파일 → 노드 → 루트(Files → Node → Root)**에서 확인하세요. 기존 JSON 객체에 `files` 필드를 병합하되 역할, 인증 및 전송 설정은 유지해야 합니다. 이는 프로젝트의 `omnitron.config.ts`에 있는 `daemon` 블록이 아니라 데몬 구성입니다.

```json
{
  "files": {
    "enabled": true,
    "roots": [
      { "id": "projects", "label": "Projects", "path": "/srv/projects", "protectedPaths": ["production/shared-data"] },
      { "id": "logs", "label": "Logs", "path": "/var/log", "readOnly": true }
    ]
  }
}
```

| 구성 | 효과 |
| --- | --- |
| `files` 생략 또는 `files: { enabled: true }` | `/` 파일시스템 루트에 대한 관리자 접근 허용 |
| `files.roots: [...]` | 기본값을 명시적 내보내기로 대체(최대 32개 루트) |
| 루트에 `readOnly: true` 설정 | 편집, 업로드, 복사 대상 지정, 이름 변경, 휴지통 이동 및 복원 거부 |
| `files.roots: []` 또는 `files.enabled: false` | 어떤 디렉터리도 내보내지 않음 |

루트 ID는 안정적인 API 식별자이며 레이블은 표시용입니다. 경로는 반드시 절대 경로여야 합니다. 루트 기준 요청 경로에서는 상위 디렉터리 탐색, 예약된 스테이징 이름, 제어 문자 및 심볼릭 링크 구성 요소가 거부됩니다. 루트는 데몬 수명 주기 동안 정규(canonical) 경로와 파일시스템 ID에 고정됩니다. 고정된 디렉터리를 변경하려면 구성 검토 및 재시작이 필요합니다. 이러한 검사는 API 클라이언트를 제한하기 위한 것이며, 디렉터리 교체를 경합하는 권한 있는 로컬 프로세스에 대한 OS 샌드박스를 형성하지는 않습니다. 적대적인 로컬 워크로드에는 OS ID 격리 또는 마운트 격리를 사용하세요.

구조적 안전장치는 Console과 무관하게 각 노드에서 적용됩니다. 내보낸 루트와 고정된 주요 호스트 디렉터리(`/etc`, `/usr`, `/var`, macOS의 `/System` 및 `/Users`, 그리고 이들의 구조적 별칭/하위 디렉터리 포함)는 이름을 변경하거나 휴지통으로 이동할 수 없습니다. 애플리케이션별 항목을 보호하려면 루트 기준 상대 경로를 사용하여 루트에 `protectedPaths`를 추가하세요. 보호된 항목과 그 상위 디렉터리는 위치를 이동할 수 없지만, 일반 하위 항목은 기존 루트 권한에 따라 계속 탐색, 편집 및 이름 변경이 가능합니다. 이는 구조적 보호 장치이지 파일시스템 전체 쓰기 잠금이나 OS 샌드박스가 아닙니다. 사용자 지정 경로는 고정 안전장치에 추가로 적용됩니다.

이름 변경은 동일한 상위 디렉터리 내에서 하나의 이름만 바꿉니다. UI와 노드 모두 빈 이름, 예약된 이름, 슬래시, 제어 문자 및 UTF-8 기준 255바이트를 초과하는 이름을 거부합니다. 폼은 제출 전에 유효성을 검사하며, 직접적인 API/CLI 요청도 동일한 노드 검사를 거칩니다. 루트와 함께 반환되는 `protectedPaths`는 권한 부여가 아니라 UI 참고용 프로젝션입니다. 구형 노드가 새 정책을 적용하려면 백엔드 업데이트가 필요합니다.

임시 쓰기와 복구 가능한 휴지통은 대상 파일시스템 내 항목의 상위 디렉터리에 있는 비공개 `.omnitron-files` 디렉터리에 저장됩니다. 이 디렉터리는 데몬 사용자 소유여야 하며 권한 모드는 0700이어야 합니다. 목록에서는 숨겨지며 API를 통해 직접 지정할 수 없습니다. 이를 통해 `/`에 대한 쓰기 권한 없이도 `/` 내보내기를 허용할 수 있으며, 파일시스템 간 원자적 이름 변경 문제를 방지합니다.

## 전송 프로토콜 및 복구 {#transfer-protocol-and-recovery}

`OmnitronFiles`는 Console과 CLI가 공유하는 사용자 대상 서비스입니다. 모든 공개 메서드는 `admin` 권한을 요구하며, 민감한 호출은 캐시된 전송 권한 부여와는 독립적으로 현재 사용자 세션을 재검증합니다. 콘텐츠 읽기 및 쓰기 인텐트(write intent)는 감사 로그에 기록됩니다. 필수 인텐트 영속화에 실패하면 안전하게 차단(fail closed)됩니다. 파일 내용과 청크 페이로드는 감사 세부 정보에 기록되지 않습니다.

`OmnitronFileNode`는 인증된 메시(mesh) 엔드포인트입니다. `mesh:` 주체(subject)를 가진 서명된 `service_role` 자격 증명을 요구하며, 임의의 RPC 이름이나 셸 명령이 아닌 타입이 지정된 v1 파일 요청 유니언만 허용합니다. 컨트롤 플레인 피어는 액터 자격 증명의 네임스페이스를 분리하며, 업로드 영수증과 휴지통은 해당 액터가 소유합니다. 마스터는 기존 `SlaveConnector`를 통해 등록된 노드 ID를 확인합니다. 일반 사용자의 브라우저 자격 증명으로는 이 내부 엔드포인트를 호출할 수 없습니다. 플릿(fleet) TCP 전송 계층은 검증된 피어 자격 증명을 서비스 가드 및 감사가 사용하는 동일한 호출 컨텍스트로 전달하며, 자격 증명이 누락되면 안전하게 차단(fail closed)됩니다.

업로드 승인에는 호출자가 생성한 멱등성 키(idempotency key)가 사용되며, 이 키는 원격 시작 요청 전에 영속화되므로 응답이 유실되더라도 새 세션이 할당되지 않습니다. 복사는 먼저 범위가 제한된 매니페스트를 생성한 다음, 검증된 블록을 한 번에 하나씩 전송합니다. 수신 노드는 영속적인 확인 응답(durable acknowledgement)을 진행하기 전에 바이트를 동기화합니다. 중복 프레임은 이미 확인 응답된 내용과 일치하는 경우에만 수락됩니다. SHA-256이 각 블록을 보호하며, 커밋 시 대상의 전체 해시가 기록됩니다. 일반 파일 게시는 비공개 스테이징 영역에서 덮어쓰기 방지 링크(no-overwrite link)를 사용하므로, 불완전한 파일이 최종 파일 이름으로 노출되지 않습니다. 커밋 응답이 유실된 경우 무작정 새 복사로 재시도하지 않고 기록된 대상 inode 및 영수증과 대조하여 조정(reconcile)합니다.

일반 파일 전송은 기존 Netron RPC(`capacity = 1`) 위에서 직렬 256 KiB base64 프레임을 사용하여 약 3분의 1 수준의 인코딩 오버헤드와 함께 제한된 메모리 사용량과 명시적인 백프레셔(backpressure)를 제공합니다. 승인된 로컬 불변 아카이브 전송은 최대 2 MiB base64 프레임(순서 보장형 영속 완료 처리와 함께 최대 `min(6, floor(4 MiB / limit))`개의 동시 진행 RPC 파이프라이닝)과 최대 8 MiB의 다이제스트 전용 수신자 측 TAR 멤버 재사용(`reuseArchiveChunk`)을 협상합니다. 노드 간 바이트 데이터는 현재 브라우저가 아닌 조정 데몬(coordinating daemon)을 통과합니다. 피어 간 직접 바이너리 스트림은 향후 프로토콜 최적화 과제이며 현재 보장되는 기능은 아닙니다.

코디네이터는 기존 데몬 상태 저장소에 매니페스트와 진행 상황을 영속화합니다. 재시작된 작업은 **중단됨(interrupted)** 상태가 되며 명시적인 재개(Resume)가 필요합니다. 새 작업은 원본 요청을 영속화하므로 명시적인 재개를 통해 중단된 계획 수립 단계를 다시 시도할 수 있습니다. 해당 요청 정보가 없는 레거시 작업은 새로 복사를 시작해야 합니다. 이미 저장된 아카이브 계획은 변경된 원본 파일을 임의로 다시 캡처하지 않고 승인된 불변 스냅샷을 항상 재사용합니다. 일시 중지(Pause)는 다음 체크포인트에서 적용되며, 전송 중인 블록은 완료될 수 있습니다. 현재 권한은 계획 수립 중 및 전송 블록 사이에서 다시 확인됩니다. 취소(Cancel)는 결과가 확인된 경우 완료되지 않은 스테이징 파일을 제거하며, 이미 게시된 파일은 절대 롤백하지 않습니다. 모호한 상태의 커밋은 취소하기 전에 먼저 조정(reconcile)해야 합니다.

일반 **Files** 모드에서는 기존 대상 파일을 절대 덮어쓰지 않으며, 기존 디렉터리에 추가 복사 항목을 받을 수 있습니다. 복사는 트랜잭션 기반의 트리 스냅샷이 아니라 파일 단위 작업입니다. 원본이 변경되면 해당 파일의 버전 검사에서 실패하며, 그 이전에 완료된 파일은 그대로 유지됩니다. 매니페스트가 생성된 후 원본 디렉터리가 변경되더라도 매니페스트가 실시간 미러로 바뀌지는 않습니다.

| 제한 항목 | 현재 값 |
| --- | --- |
| 텍스트 편집기 | 1 MiB UTF-8, 브라우저 버퍼 8개 |
| 디렉터리 | 항목 10,000개; 페이지당 200개 |
| 복사 매니페스트 | 선택된 원본 200개, 항목 10,000개, 경로 구성 요소 32개 |
| 파일 / 복사 페이로드 | 100 GiB |
| 동시 코디네이터 작업 | 4개 |
| 노드당 아카이브 준비 / 복원 | 2 / 2 |
| 동시 노드 요청 / 미완료 쓰기 | 32 / 32 |
| 보존되는 작업 | 100개; 정리가 확인된 완료/취소 작업은 공간을 비움 |
| 노드 업로드/휴지통 영수증 | 각 1,000개; 미완료 쓰기 및 복원되지 않은 휴지통 항목은 자동으로 만료되지 않음 |
| 포터블 브라우저 다운로드 | 32 MiB; 더 큰 파일에는 CLI 사용 |

코디네이터는 다음 커서를 영속화한 후에만 최종 영수증을 확인 응답(acknowledge)합니다. 이를 통해 게시된 파일을 삭제하지 않고도 영수증 용량을 확보합니다. 브라우저 및 CLI 업로드는 커밋 성공 응답을 받은 후 확인 응답을 보냅니다. 확인 응답되지 않은 완료/중단 영수증은 저널이 가득 찬 경우 30일 후에 회수할 수 있습니다. 복원된 휴지통 영수증은 공간이 가득 차면 회수할 수 있습니다. 회수 가능한 레코드 없이 한도에 도달하면 명시적으로 실패하며, 파일이 임의로 영구 삭제되지는 않습니다. 복원(Restore)은 저널 확인 응답이 실패하기 전에 이미 성공한 이동 작업을 원래 파일 시스템 식별자를 사용하여 조정(reconcile)하며, 무관한 대상이 존재하면 충돌 상태로 남습니다. 휴지통은 복원되거나 관리자가 워크스페이스 외부에서 처리할 때까지 디스크 공간을 사용합니다. 영구 삭제(permanent purge)와 구성 가능한 디스크 할당량은 아직 구현되지 않았습니다. 이 워크스페이스를 백업 시스템으로 사용하지 마십시오.

브라우저 업로드/다운로드 진행 상황은 해당 페이지에 종속되므로 페이지를 벗어나거나 닫으면 작업이 중단될 수 있으며, 워크스페이스가 마운트 해제되면(접근 권한 철회 후 포함) 전송 승인이 동기적으로 닫혀 대기 중인 프로미스가 후속 호출을 실행하지 않습니다. 다중 항목 휴지통 이동 중 특정 항목이 배치 중간에 실패하면 정확한 부분 진행 상황(`Moved to trash: X of Y confirmed... Z not attempted`)을 보고합니다. 브라우저 다운로드는 엄격한 EOF 및 크기 제한을 적용하여 빈 파일(0바이트)에 대해서도 초기 청크를 읽고 검증합니다. 노드 간 전송은 데몬이 소유합니다. 브라우저 업로드에서 게시 응답이 유실된 경우 재시도하기 전에 화면에 표시된 영수증을 확인하십시오. 네트워크 오류가 발생했다고 해서 파일이 게시되지 않았다고 단정해서는 안 됩니다.

## 아카이브를 통해 디렉터리 복사하기 {#copy-a-directory-through-an-archive}

정확히 하나의 디렉터리를 선택하고, 다른 패널에서 대상을 고른 다음 복사를 엽니다.
출력 모드는 다음과 같이 명시적으로 구분됩니다:

| 모드 | 결과 |
| --- | --- |
| **Files** | 일반 재귀 복사; 각 파일이 개별적으로 게시됨 |
| **Archive** | 압축을 풀지 않고 대상 위치에 새 아카이브 파일 생성 |
| **Pack & restore** | 원본 아카이브를 전송 및 검증한 후 새 대상 폴더로 복원 |

선택한 노드에서 기능 프로브(capability probe)를 완료하면 포맷 선택기가 표시됩니다. 필요한 코덱이 프로브를 통과하면 지원 어댑터는 TAR, gzip/bzip2/xz/Zstandard TAR, ZIP 및 7-Zip을 포괄합니다. 아카이브 생성 가능 여부는 원본 노드에서 확인하며, 복원에는 대상 노드의 디코더도 필요합니다. 현재 대상 프로브는 정상 작동하는 로컬 인코더/디코더 쌍을 요구하며, 디코더만 설치된 환경은 지원 대상으로 표시되지 않습니다. 7-Zip은 현재 아카이브 파일 생성만 지원합니다. 포맷은 파일 확장자로 추론되거나 단순히 실행 파일이 존재한다는 이유만으로 사용 가능한 것으로 표시되지 않습니다. 선택한 아카이브 파일 이름은 해당 포맷의 확장자로 끝나야 하며, 복원된 폴더는 검증된 일반 이름을 사용합니다. 기능 정보에는 관측 시각이 표시되며 사용할 수 없던 노드가 복구된 후 다시 시도할 수 있습니다. 일반 복사는 계속 사용할 수 있습니다.

원본 노드는 범위가 제한된 매니페스트와 함께 비공개 스냅샷을 생성하고, 각 파일을 검증하며, 인코딩 전에 트리를 다시 확인합니다. 일반 파일과 디렉터리만 허용되며, 심볼릭 링크, 장치 파일, 내보낸 루트 또는 보호된 구조적 트리는 허용되지 않습니다. 제한은 항목 10,000개, 경로 구성 요소 32개이며 원본 바이트와 인코딩된 바이트 각각 100 GiB입니다. 원본 스냅샷 저장소와 인코딩된 데이터는 완료되거나 취소될 때까지 디스크 공간을 사용합니다. 일시 중지(Pause)는 체크포인트에서 코디네이터 작업을 멈추며, 노드에서 이미 승인된 스냅샷/복원 작업은 완료될 수 있습니다. 활성 상태의 네이티브 아카이브 작업은 백엔드 핸드오프(handoff)도 차단하며, 종료 시에는 저널을 해제하기 전에 해당 작업을 취소하고 드레인(drain)합니다. 취소(Cancel)는 정리를 요청하고 미해결 게시는 명시적 복구를 위해 보존합니다.

아카이브 파일은 일반 원자적 파일 게시 영수증을 사용합니다. 복원된 디렉터리는 배타적 대상 예약과 기록된 파일 시스템 식별자를 사용하므로 기존 항목은 절대 덮어쓰이지 않으며, 검증된 내용이 게시되는 동안 폴더가 보일 수 있습니다. 이는 원자적 트리 이름 변경이 **아닙니다**. 대기열은 불완전한 게시를 표시하며, 재개(Resume)는 새 복사를 시작하지 않고 동일한 영수증을 조정(reconcile)합니다. 소비자는 해당 폴더를 사용하기 전에 반드시 **completed** 상태가 될 때까지 기다려야 합니다. 아카이브 유틸리티는 바이트만 출력할 뿐 파일 시스템 경로를 선택하거나 공개 디렉터리에 아카이브 항목을 직접 압축 해제하지 않습니다. 승인된 매니페스트가 경로, 길이 및 해시를 결정합니다. 복원된 파일은 매니페스트의 기본 권한 비트를 유지합니다. 포터블 아카이브 인코딩은 파일의 소유자 읽기 권한과 디렉터리의 소유자 읽기/쓰기/탐색 권한을 보장하면서 실행/그룹/기타 사용자 비트를 보존합니다. 소유권, ACL 및 확장 속성은 전송되지 않습니다.

복사 또는 취소가 완료되었으나 원본 스냅샷 제거 또는 대상 영수증 정리를 확인할 수 없는 경우, 결과는 **cleanup pending** 상태로 완료/취소(completed/cancelled) 상태로 남습니다. **Retry cleanup**(CLI `files resume`)은 해당 정리 작업만 다시 시도합니다. 전송을 반복하거나 대상 파일을 덮어쓰지 않습니다. 이러한 작업은 정리가 확인될 때까지 보존됩니다.

## CLI {#cli}

`omnitron files`는 동일한 서비스를 사용합니다. 모든 명령은 전역 `--json` 모드를 지원합니다. 로컬 CLI는 신뢰할 수 있는 로컬 소켓 자격 증명을 사용하며 브라우저 계정을 상속하지 않으므로 전송 및 휴지통 소유권이 별도로 관리됩니다.

```bash
omnitron --json files roots --node local
omnitron --json files list srv --node local --root system
omnitron --json files stat srv/project/config.json --root system
omnitron --json files read srv/project/config.json --root system
omnitron --json files copy srv/project --root system \
  --to-node <registered-node-id> --to-root system --to-path srv/staging
omnitron --json files archive-formats --node <source-node> --to-node <destination-node>
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output archive --archive-name project.tar.gz
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output directory --archive-name restored-project
omnitron --json files transfers
omnitron --json files pause <transfer-id>
omnitron --json files resume <transfer-id>
omnitron --json files cancel <transfer-id>
```

`files list --after <name> --revision <version>`은 다음 디렉터리 페이지를 요청합니다. `files save <path> --from <local-file> --version <version>`은 버전 검사 기반 저장을 수행하며, `--version new`는 기존 파일을 대체하지 않고 새로 생성합니다. `omnitron --json files save`가 성공하면 새 리비전이 포함된 파일 메타데이터를 반환합니다. 다음 검사 기반 편집에는 이 리비전을 사용하십시오. `files rename <path> --to <root-relative-path> --version <version>` 및 `files trash <path> --version <version>`은 명시적으로 관측된 버전을 요구하며, 이름 변경 대상은 동일한 상위 디렉터리를 유지해야 합니다. 복구에는 `files trash-list --root <id>`와 `files restore <trash-id> --node <id>`를 사용하십시오. `files mkdir <path> --root <id>`는 디렉터리를 생성합니다.

`files upload <path> --from <local-file> --root <id>`는 검증된 청크를 스트리밍합니다. `files download <path> --to <new-local-file> --root <id>`는 로컬에 스테이징하며 덮어쓰기를 거부합니다. 업로드 결과가 모호한 경우 `files upload-status <id>`, `files upload-finish <id>` 및 `files upload-abort <id>`를 사용하여 선택한 `--node`에서 해당 영수증을 검사하거나 조정할 수 있습니다. finish는 불완전한 데이터를 게시할 수 없으며, abort는 커밋 중인 미해결 영수증을 폐기할 수 없습니다.

## 타입 지정 API 클라이언트 {#typed-api-clients}

동일한 인증된 서비스는 `@omnitron-dev/omnitron/dto/services`의 `IOmnitronFilesService`를 통해서도 사용할 수 있습니다. 기존에 인증된 Netron 연결을 통해 `OmnitronFiles` 프록시를 가져오십시오. 사용자 호출에는 Console과 동일한 활성 관리자 세션이 필요합니다. 내부 메시 엔드포인트를 직접 호출하지 마십시오.

```typescript
import type {
  IOmnitronFilesService,
  FileLocation,
  FileArchiveFormat,
  FileArchiveOptions,
  FileTransfer,
} from '@omnitron-dev/omnitron/dto/services';

async function copyFolder(
  files: IOmnitronFilesService,
  source: FileLocation,
  destination: FileLocation,
  format: FileArchiveFormat,
  name: string,
  output: FileArchiveOptions['output'],
): Promise<FileTransfer> {
  const entry = await files.stat(source);
  if (entry.kind !== 'directory') throw new Error('Select one directory');
  const capabilities = await files.archiveFormats({
    nodeId: source.nodeId, destinationNodeId: destination.nodeId,
  });
  if (!capabilities.formats.some(item => item.format === format && item.outputs.includes(output))) {
    throw new Error('The selected node pair does not support this format and output');
  }
  return files.copy({
    sources: [{ ...source, version: entry.version }],
    destination,
    archive: { format, name, output },
  });
}
```

반환된 작업 객체는 완료 영수증이 아니라 승인 결과입니다. `transfers`를 읽고 `controlTransfer`를 사용하여 일시 중지, 재개 또는 취소하십시오. **completed** 상태가 될 때까지 기다린 후 `cleanupPending`을 별도로 확인하십시오. `bytes === totalBytes`가 복원 또는 게시 완료를 보장하지는 않습니다. 기능 지원 여부는 관측 이후 변경될 수 있으므로 승인과 실행 단계에서 선택한 포맷을 다시 검증합니다.

| 계약 | 의미 |
| --- | --- |
| `FileLocation` | 등록된 노드, 내보낸 루트 및 루트 기준 상대 경로 |
| `FileRoot`, `FileEntry` | 루트 정책 및 관측된 메타데이터/버전; 메타데이터는 권한을 부여하지 않음 |
| `FileDocument` | 검사 기반 저장에 사용되는 크기 제한 UTF-8 콘텐츠, BOM 및 버전 |
| `FileArchiveCapabilities` | 관측된 노드 포맷, 지원되는 출력 모드 및 제한 사항 |
| `FileTransfer` | 영속적 단계, 진행률, 게시 증거, 오류 및 정리 상태 |

`FILE_ARCHIVE_FORMATS`는 프로토콜 포맷을 나열할 뿐 해당 포맷이 노드에 설치되어 있음을 의미하지는 않습니다. `fileNameError`와 `fileStructureError`는 권고용 UI 유효성 검사를 지원하며, 노드는 이름, 구조 및 권한 검사를 독립적으로 강제 적용합니다.

## 설계 참조 및 확장 지점 {#design-references-and-extension-points}

이 상호작용 모델은 데스크톱, 터미널, 브라우저 환경 전반의 대표적인 파일 관리자를 비교한 것이며, 모든 파일 관리자를 망라하려는 것은 아닙니다.

| 참조 | 적용된 원칙 |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) 및 [전송 대기열](https://winscp.net/eng/docs/ui_queue) | 독립적인 창, 명시적인 원본/대상, 백그라운드 진행률 표시 |
| [Total Commander](https://www.ghisler.com/featurel.htm) | 2패널 작업 및 서버 간 작업 |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | 생산적인 키보드 탐색 및 통합 편집 |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | 탭, 빠른 탐색 및 점진적 세부 정보 표시 |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | 원본/대상의 명확성 및 독립적인 뷰 |
| [File Browser](https://github.com/filebrowser/filebrowser) 및 [Filestash](https://www.filestash.app/sftp-client.html) | 탐색, 전송 및 편집을 결합한 브라우저 작업 공간 |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | 편집 중 원격 식별 정보 표시 |

Prism은 개별 닫기 컨트롤이 있는 탭, 테이블 뷰포트, 확인 대화상자, 테마 및 애플리케이션 레이아웃을 제공합니다. MUI는 테이블, 메뉴, 브레드크럼, 반응형 대화상자 및 접근성 있는 컨트롤을 제공합니다. CodeMirror는 별도의 리치 텍스트 편집기 대신 지연 로드되는 코드 편집 엔진을 제공합니다. 작업 공간을 추가하기 위해 공유 Titan/Prism 패키지를 다시 빌드하지 않습니다.

향후 작업은 v1 계약에서 의도적으로 분리되어 있습니다. 여기에는 직접 인증된 바이너리 전송, 영구 브라우저 업로드 조정(reconciliation), 디렉터리 비교/동기화, 재귀 인덱스 검색, 구성 가능한 휴지통 보존 기간/할당량, 더욱 풍부한 미리보기 코덱, 그리고 선택적 루트별 위임 에이전트 권한 부여가 포함됩니다. 에이전트 액세스는 공급자 SDK에 전달되는 관리자 토큰이 아니라 인간 권한을 명시적으로 축소한 형태여야 합니다. [에이전트 아키텍처](./agents.md) 및 [액세스](./access.md)를 참조하십시오.

활성 아카이브 스냅샷 및 복원 작업은 완료될 때까지 백엔드 핸드오프를 차단합니다. 데몬 종료 시에는 프라이빗 스테이징 저장소를 닫기 전에 해당 하위 프로세스를 취소하고 드레인합니다.
