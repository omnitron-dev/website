---
id: "ko/omnitron/files"
slug: "/ko/docs/omnitron/files"
title: "파일 작업 공간"
description: "감사가 적용된 동일한 Console 및 CLI 계약을 통해 Omnitron 노드 간 파일을 탐색, 편집 및 전송합니다."
locale: "ko"
canonicalId: "omnitron/files"
canonicalSha256: "360aee628c3d4629"
---

# 파일 작업 공간 {#file-workspace}

Console에서 **Files**를 엽니다. **A** 패널과 **B** 패널은 모두 로컬 데몬에서 열립니다. 각 패널은 로컬 및 원격 위치에 대한 탭을 보유할 수 있습니다. Files를 여는 것만으로는 원격 파일시스템에 연결하지 않습니다. 노드에는 호환되는 Omnitron 데몬이 실행 중이어야 합니다. 노드 업그레이드 또는 정책 변경 후에는 패널의 **Refresh** 버튼을 사용하여 사용 가능한 루트와 디렉터리 목록을 다시 불러옵니다. 연결 및 권한 오류는 재시도가 성공할 때까지 계속 표시되며, 사용할 수 없는 노드를 빈 파일시스템으로 취급하지 않습니다. 파일 작업은 인증된 Netron 메시를 사용하므로 SFTP 서버나 브라우저에 저장된 SSH 자격 증명이 필요하지 않습니다.

**로컬은 데몬 호스트를 의미합니다.** 업로드(Upload)와 다운로드(Download)는 브라우저를 실행 중인 컴퓨터를 기준으로 합니다. 프로젝트를 선택해도 파일시스템 권한은 제한되지 않으며, 이 공간은 관리자 작업 공간입니다.

## 위치에서 시작하기 {#start-with-a-location}

1. 로컬에서 작업하려면 두 패널 중 하나에서 바로 탐색합니다. 다른 위치를 열려면 해당 패널에서 **+**를 누르고 노드를 선택합니다. 같은 노드의 두 디렉터리를 비교하려면 해당 노드를 다시 선택합니다. Escape를 누르면 탭을 열거나 원격 파일시스템을 읽지 않고 취소됩니다.
2. 하나의 파일 영역을 내보내는 노드는 해당 영역을 바로 엽니다. 기본 **Filesystem**은 데몬 호스트의 `/`이며 운영체제 권한 범위 내에서 동작합니다. 노드가 여러 영역을 내보내는 경우 그중 하나를 선택합니다. 읽기 전용 영역은 별도로 표시됩니다. 탭에는 노드, 영역 및 디렉터리 기록이 유지됩니다. 노드나 영역을 변경하려면 다른 탭을 엽니다. 영역에 대한 접근 권한이 해지되면 탭이 이를 알리고 다른 영역으로 전환하지 않습니다.
3. 디렉터리는 이름 클릭, Enter 또는 Right 키로 엽니다. 루트가 아닌 모든 목록에는 **..** 항목이 포함되며, 이 항목에서 Enter를 누르거나 Left 키를 누르면 상위 디렉터리로 이동합니다. 상위 디렉터리 행은 비어 있거나 필터링된 디렉터리에서도 계속 표시되며, 선택 또는 변경 대상이 되지 않습니다. 탐색에는 경로 이동 경로(breadcrumbs), 뒤로/앞으로(Back/Forward), 상위(Parent) 또는 경로 편집기를 사용할 수 있습니다. 각 패널은 독립적으로 탐색 가능한 탭을 최대 8개까지 지원합니다.
4. 체크박스 또는 Space 키로 항목을 선택하며, Shift+클릭으로 범위를 선택할 수 있습니다. 간결한 탐색 도구 모음은 복사 방향을 **A → B** 또는 **B → A**로 표시하며, 새 폴더(New folder), 업로드(Upload) 및 패널 포커스를 위한 이름 있는 아이콘 동작을 제공합니다. 복사(Copy)는 데몬 작업을 시작하기 전에 정확한 원본과 대상을 검토합니다.
5. 단계, 파일/바이트 진행률, 현재 경로, 실패 내역 및 일시 중지/재개/취소(Pause/Resume/Cancel)를 확인하려면 **Transfers**를 엽니다. 선택한 디렉터리의 경우 복사 대화상자에서 Archive 및 Pack & restore 옵션도 제공합니다. 대기열은 원본 스냅샷, 인코딩, 인코딩된 바이트 전송, 복원 및 게시를 구분하므로, 바이트 전송이 완료되었다고 해서 대상이 즉시 준비된 것은 아닙니다.

좁은 창에서는 A/B 전환을 통해 다른 패널을 닫지 않고 한 번에 하나의 패널만 표시합니다. 넓은 창에서는 구분선을 드래그하거나 구분선에 포커스를 맞춘 뒤 Left/Right 키를 눌러 너비를 조절할 수 있습니다. 목록은 패널 내부에서 스크롤됩니다. 디렉터리 페이지는 최대 200개의 항목을 포함하며, **Load next 200 entries**로 현재 목록을 확장할 수 있습니다. 필터링과 정렬은 불러온 항목에 적용되며, 디렉터리가 먼저 정렬됩니다. 숨겨진 항목은 패널 메뉴에서 확인할 수 있습니다.

| 패널 내부에 포커스가 있을 때의 단축키 | 동작 |
| --- | --- |
| Tab / Shift+Tab | 키보드 또는 포인터로 진입한 후 파일 패널 전환 |
| Escape | 목록과 패널 도구 간 전환; 도구에서 Tab을 누르면 일반 컨트롤 순서를 따름 |
| F6 / Shift+F6 | 패널을 벗어나 다음/이전 Console 영역으로 이동 |
| Enter / Space | 포커스된 항목 열기 / 선택 |
| Left / Right | 상위 디렉터리로 이동 / 포커스된 디렉터리 열기 |
| Up / Down | 행 포커스 이동 |
| Alt+Left / Alt+Right / Alt+Up | 뒤로 / 앞으로 / 상위 디렉터리 |
| Ctrl/Command+L | 루트 기준 상대 경로 편집 |
| F2 / F4 / F5 | 이름 바꾸기 / 편집 / 다른 패널로 복사 검토 |
| Delete | 선택한 항목을 휴지통으로 이동 검토 |

사이드바에서 키보드로 진입하면 포인터로 진입할 때와 동일한 목록 포커스 대상으로 이동합니다. 필드나 선택기를 클릭하면 기본 입력 동작이 유지되며, 대화상자와 편집기는 자체 키 입력을 처리합니다. 활성 커서는 선택한 파일과 무관하게 해당 커서가 속한 패널에만 표시됩니다. 탐색 키를 누르고 있으면 행 이동이 반복됩니다.

패널 메뉴는 New file, New folder, Upload, Download 및 Restore from trash 기능도 제공합니다. 심볼릭 링크는 표시되지만 따라가지 않으므로 실제 대상 경로로 이동해야 합니다. 특수 파일, 소켓 및 장치는 일반 콘텐츠로 열리지 않습니다.

## 다른 작성자의 변경 사항을 잃지 않고 편집하기 {#edit-without-losing-another-writers-change}

편집기는 필요할 때 로드되며 최대 1 MiB의 UTF-8 파일, 8개의 버퍼, 찾기/바꾸기, 실행 취소, 줄 번호 및 JSON/JavaScript/TypeScript 구문 강조를 지원합니다. Ctrl/Command+S를 누르면 변경된 쓰기 가능 버퍼를 저장합니다. 테마, 줄 바꿈, 언어 레이블 및 읽기 전용 상태를 변경해도 CodeMirror 인스턴스, 커서 위치 및 실행 취소 기록은 유지됩니다. 편집기는 활성 문서에 포커스를 맞추고 줄/열 번호와 선택 길이를 표시하며, 긴 줄을 위한 Wrap 컨트롤을 제공합니다. F6 키는 대화상자 내부의 탭, 도구 및 문서를 순환하며, Escape 키로 버퍼를 버리지 않고 편집기를 최소화할 수 있습니다. 편집기를 최소화하거나 다른 Console 섹션으로 이동해도 버퍼는 메모리에 유지되며, 페이지를 벗어날 때 저장되지 않은 버퍼가 있으면 경고가 표시됩니다. 버퍼는 로그아웃 시 지워지며 브라우저 스토리지에 저장되지 않습니다.

저장하려면 읽기 시 반환된 버전이 필요합니다. 오래된 버전은 거부되며 버퍼는 그대로 유지됩니다. **Save copy**는 덮어쓰지 않고 다른 파일 이름으로 저장합니다. **Reload**는 현재 버퍼를 대체하기 전에 확인을 요구합니다. 수정된 버퍼를 닫을 때도 확인이 필요합니다. 작업 공간 내에서 파일이나 상위 디렉터리의 이름을 바꾸면 저장되지 않은 텍스트를 잃지 않고 열린 버퍼 위치가 업데이트되지만, 이미 오래된 버전은 여전히 오래된 상태로 유지됩니다. UTF-8 BOM과 일관된 LF/CRLF/CR 줄 바꿈 형식은 보존됩니다. 줄 바꿈 형식이 혼합된 파일은 읽기 전용으로 미리 봅니다. 바이너리 데이터와 더 큰 파일은 대신 전송/다운로드를 사용합니다.

스테이징된 일반 파일은 원자적 게시(atomic publication) 전에 동기화됩니다. 기존 텍스트 파일은 소유자/그룹 및 기본 권한 비트를 유지합니다. ACL, 확장 속성, 스파스(sparse) 레이아웃 및 하드 링크 관계는 텍스트 교체나 복사로 보존되지 않습니다. 버전 검사는 Omnitron 쓰기 작업을 직렬화할 뿐이며, 관련 없는 프로세스에 대한 운영체제 수준의 compare-and-swap(비교 후 교환)은 아닙니다. 다른 권한 있는 프로그램을 통해 파일을 동시에 편집하지 마십시오.

## 노드별 접근 권한 구성 {#configure-access-per-node}

기본 `/` 내보내기는 데몬 권한을 root로 승격하지 않습니다. 읽을 수 없는 디렉터리와 파일은 권한 오류를 반환합니다. `~/.omnitron/config.json`에서 각 노드를 독립적으로 구성하고 일반적인 제어된 롤아웃 절차로 재시작한 다음 **Files → Node → Root**에서 확인하십시오. 기존 JSON 객체에 `files` 필드를 병합하되 역할(role), 인증(authentication) 및 전송(transport) 설정은 그대로 유지하십시오. 이는 데몬 구성이며, 프로젝트의 `omnitron.config.ts`에 있는 `daemon` 블록이 아닙니다.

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
| `files` 생략 또는 `files: { enabled: true }` | `/` 파일시스템 루트에 대한 관리자 접근 권한 |
| `files.roots: [...]` | 기본 설정을 최대 32개의 명시적 내보내기 루트로 대체 |
| 루트에 `readOnly: true` 설정 | 편집, 업로드, 복사 대상 지정, 이름 바꾸기, 휴지통 이동 및 복원 거부 |
| `files.roots: []` 또는 `files.enabled: false` | 내보내는 디렉터리 없음 |

루트 ID는 안정적인 API 식별자이며 레이블은 화면 표시용입니다. 경로는 절대 경로여야 합니다. 루트 기준 상대 요청 경로에서는 상위 디렉터리 탐색(traversal), 예약된 스테이징 이름, 제어 문자 및 심볼릭 링크 구성 요소가 거부됩니다. 루트는 데몬 수명 동안 정식(canonical) 경로와 파일시스템 식별자에 고정됩니다. 고정된 디렉터리를 변경하려면 구성을 검토하고 재시작해야 합니다. 이러한 검사는 API 클라이언트를 제한하기 위한 것이며, 디렉터리 교체를 경합하는 권한 있는 로컬 프로세스에 대한 OS 샌드박스를 구성하지는 않습니다. 신뢰할 수 없는 로컬 워크로드에는 OS ID 또는 마운트 격리를 사용하십시오.

구조적 안전장치는 Console과 무관하게 각 노드에서 적용됩니다. 내보낸 루트와 고정된 중요 호스트 디렉터리(`/etc`, `/usr`, `/var`, macOS의 `/System` 및 `/Users`, 그리고 이들의 구조적 별칭/하위 디렉터리 포함)는 이름을 바꾸거나 휴지통으로 이동할 수 없습니다. 애플리케이션별 항목을 보호하려면 루트 기준 상대 경로를 사용하여 루트에 `protectedPaths`를 추가하십시오. 보호된 항목과 그 상위 디렉터리는 위치를 이동할 수 없으며, 일반 하위 항목은 기존 루트 권한에 따라 탐색, 편집 및 이름 바꾸기가 가능합니다. 이는 구조적 보호일 뿐 포괄적인 파일시스템 쓰기 잠금이나 OS 샌드박스가 아닙니다. 사용자 지정 경로는 고정된 안전장치에 추가로 적용됩니다.

이름 바꾸기는 동일한 상위 디렉터리 내에서 하나의 이름만 변경합니다. UI와 노드 모두 빈 이름/예약된 이름, 슬래시, 제어 문자 및 255 UTF-8 바이트를 초과하는 이름을 거부합니다. 양식은 제출 전에 유효성을 검사하며, 직접적인 API/CLI 요청에도 동일한 노드 검사가 적용됩니다. 루트와 함께 반환되는 `protectedPaths`는 권한 부여가 아닌 UI 안내용 정보입니다. 이전 버전의 노드는 새 정책을 적용하기 위해 백엔드 업데이트가 필요합니다.

임시 쓰기와 복구 가능한 휴지통은 대상 파일시스템에 있는 항목의 상위 디렉터리 내 비공개 `.omnitron-files` 디렉터리에 저장됩니다. 이 디렉터리는 데몬 사용자 소유여야 하며 권한 모드는 0700이어야 합니다. 목록에는 표시되지 않으며 API를 통해 직접 접근할 수 없습니다. 이를 통해 `/`에 대한 쓰기 권한 없이도 `/` 내보내기를 허용하고, 파일시스템 간 원자적 이름 바꾸기 문제를 방지합니다.

## 전송 프로토콜 및 복구 {#transfer-protocol-and-recovery}

`OmnitronFiles`는 Console과 CLI가 공유하는 사용자 대면 서비스입니다. 모든 공개 메서드는 `admin` 권한을 요구하며, 민감한 호출은 캐시된 전송 인증과 독립적으로 현재 사용자 세션을 재검증합니다. 콘텐츠 읽기와 쓰기 의도는 감사(audit) 기록에 남습니다. 필수 의도 영속화가 실패하면 fail-closed(보안 우선 차단)로 동작합니다. 파일 콘텐츠와 청크 페이로드는 감사 세부 정보에 기록되지 않습니다.

`OmnitronFileNode`는 인증된 메시 엔드포인트입니다. `mesh:` 주체를 가진 서명된 `service_role` 신원이 필요하며, 타입이 지정된 v1 파일 요청 유니온만 수락하고 임의의 RPC 이름이나 셸 명령은 허용하지 않습니다. 컨트롤 플레인 피어는 행위자(actor) 신원에 네임스페이스를 지정하며, 업로드 영수증과 휴지통은 해당 행위자가 소유합니다. 마스터는 기존 `SlaveConnector`를 통해 등록된 노드 ID를 확인합니다. 사용자 브라우저 자격 증명으로는 이 내부 엔드포인트를 호출할 수 없습니다. 플릿 TCP 전송 계층은 검증된 피어 신원을 서비스 가드 및 감사에서 사용하는 동일한 호출 컨텍스트로 전달하며, 신원이 누락되면 fail-closed로 동작합니다.

업로드 허용(admission)에는 호출자가 생성한 멱등성 키가 사용되며, 원격 시작(begin) 요청 전에 영속화되므로 응답이 유실되더라도 다른 세션을 할당하지 않습니다. 복사는 먼저 범위가 제한된 매니페스트를 생성한 다음 검증된 블록을 한 번에 하나씩 전송합니다. 수신 노드는 내구성 있는 확인 응답(acknowledgement)을 진행하기 전에 바이트를 동기화합니다. 중복 프레임은 이미 확인된 콘텐츠와 일치할 때만 수락됩니다. SHA-256이 각 블록을 보호하며, 커밋 시 전체 대상 해시를 기록합니다. 일반 파일 게시는 비공개 스테이징에서 덮어쓰기 없는 링크(no-overwrite link)를 사용하므로 부분 파일이 최종 이름으로 노출되지 않습니다. 유실된 커밋 응답은 새 복사로 맹목적으로 재시도하지 않고 기록된 대상 inode 및 영수증과 대조하여 조정(reconcile)합니다.

현재 전송 계층은 기존 Netron RPC 위에서 256 KiB base64 프레임을 사용합니다. 약 1/3 수준의 인코딩 오버헤드로 제한된 메모리와 명시적 백프레셔(backpressure)를 제공합니다. 노드 간 바이트는 현재 브라우저가 아니라 조정(coordinating) 데몬을 통과합니다. 직접 피어 바이너리 스트림과 병렬 적응형 전송 레인은 향후 프로토콜 최적화 사항이며 현재 보장되는 기능은 아닙니다.

코디네이터는 기존 데몬 상태 저장소에 매니페스트와 진행 상황을 영속화합니다. 재시작된 작업은 **interrupted** 상태가 되며 명시적인 Resume(재개)이 필요합니다. 새 작업은 원래 요청을 영속화하므로 명시적 Resume으로 중단된 계획 수립 단계를 다시 시도할 수 있습니다. 해당 요청 정보가 없는 레거시 작업은 새로 복사해야 합니다. 이미 저장된 아카이브 계획은 변경된 원본 파일을 조용히 다시 캡처하지 않고 항상 허용된 불변 스냅샷을 재사용합니다. Pause(일시 중지)는 다음 체크포인트에서 적용되며, 전송 중인 블록은 완료될 수 있습니다. 계획 수립 중과 전송 블록 사이마다 현재 권한이 다시 확인됩니다. Cancel(취소)은 결과가 확인된 경우 완료되지 않은 스테이징을 제거하지만, 이미 게시된 파일은 절대 롤백하지 않습니다. 모호한 커밋은 취소 전에 반드시 조정(reconcile)되어야 합니다.

일반 **Files** 모드에서는 대상의 기존 파일을 절대 덮어쓰지 않으며, 기존 디렉터리에는 복사된 항목을 추가로 받을 수 있습니다. 복사는 트랜잭션 기반 트리 스냅샷이 아니라 파일 단위 작업입니다. 원본이 변경되면 해당 파일의 버전 검사에 실패하며, 이전에 완료된 파일은 그대로 유지됩니다. 매니페스트 생성 후 원본 디렉터리가 변경되더라도 매니페스트가 실시간 미러로 전환되지는 않습니다.

| 제한 항목 | 현재 값 |
| --- | --- |
| 텍스트 편집기 | 1 MiB UTF-8, 브라우저 버퍼 8개 |
| 디렉터리 | 항목 10,000개; 페이지당 200개 |
| 복사 매니페스트 | 선택된 원본 200개, 항목 10,000개, 경로 구성 요소 32개 |
| 파일 / 복사 페이로드 | 100 GiB |
| 동시 코디네이터 작업 | 4 |
| 노드당 아카이브 준비 / 복원 | 2 / 2 |
| 동시 노드 요청 / 미완료 쓰기 | 32 / 32 |
| 보존 작업 수 | 100; 정리가 확인된 완료/취소 작업은 공간을 비웁니다 |
| 노드 업로드/휴지통 영수증 | 각 1,000개; 미완료 쓰기와 미복원 휴지통 항목은 자동으로 만료되지 않습니다 |
| 포터블 브라우저 다운로드 | 32 MiB; 더 큰 파일은 CLI를 사용하세요 |

코디네이터는 다음 커서를 영속화한 후에만 최종 영수증을 확인 응답합니다. 이를 통해 게시된 파일을 삭제하지 않고도 영수증 용량을 확보합니다. 브라우저 및 CLI 업로드는 성공적인 커밋을 수신한 후 확인 응답합니다. 확인 응답되지 않은 완료/중단 영수증은 저널이 가득 찬 경우 30일 후에 회수할 수 있습니다. 복원된 휴지통 영수증은 가득 차면 회수할 수 있습니다. 회수 가능한 레코드 없이 한도에 도달하면 명시적으로 실패하며, 파일이 조용히 영구 삭제되지는 않습니다. 복원(Restore)은 저널 확인 응답이 실패하기 전에 성공한 이동 작업을 원래 파일 시스템 ID를 사용해 조정하며, 관련 없는 대상이 존재하면 충돌로 유지됩니다. 휴지통은 복원되거나 관리자가 작업 공간 외부에서 처리할 때까지 디스크 공간을 소비합니다. 영구 삭제(purge)와 구성 가능한 디스크 할당량은 아직 구현되지 않았습니다. 이 작업 공간을 백업 시스템으로 사용하지 마세요.

브라우저 업로드/다운로드 진행 상태는 해당 페이지에 속하므로 페이지를 벗어나거나 닫으면 작업이 중단될 수 있습니다. 또한 작업 공간이 마운트 해제되면(접근 권한 철회 후 포함) 전송 허용을 동기적으로 닫아 대기 중인 프로미스가 후속 호출을 발행하지 않도록 합니다. 다중 항목 휴지통 이동 중 항목 하나가 실패하면 정확한 부분 진행 상태(`Moved to trash: X of Y confirmed... Z not attempted`)를 보고합니다. 브라우저 다운로드는 빈(0바이트) 파일에 대해서도 엄격한 EOF 및 크기 제한과 함께 초기 청크를 읽고 검증합니다. 노드 간 전송은 데몬이 소유합니다. 브라우저 업로드에서 게시 응답이 유실된 경우 다시 시도하기 전에 표시된 영수증을 확인하세요. 네트워크 오류가 파일이 게시되지 않았음을 의미한다고 가정하지 마세요.

## 아카이브를 통한 디렉터리 복사 {#copy-a-directory-through-an-archive}

디렉터리를 정확히 하나 선택하고, 다른 패널의 대상을 고른 다음 Copy(복사)를 엽니다.
출력 모드는 명시적입니다:

| 모드 | 결과 |
| --- | --- |
| **Files** | 일반 재귀 복사; 각 파일이 개별적으로 게시됩니다 |
| **Archive** | 압축을 풀지 않고 대상에 새 아카이브 파일을 생성합니다 |
| **Pack & restore** | 원본 아카이브를 전송하고 검증한 뒤 새 대상 폴더로 복원합니다 |

포맷 선택기는 선택한 노드에 대한 기능 프로브(capability probe) 후에 표시됩니다. 지원되는
어댑터는 필요한 코덱이 프로브를 통과할 때 TAR, gzip/bzip2/xz/Zstandard TAR, ZIP 및
7-Zip을 다룹니다. 아카이브 가용성은 원본에서 확인하며,
복원에는 대상의 디코더도 필요합니다. 현재 대상 프로브는 정상 작동하는 로컬 인코더/디코더
쌍을 요구하며, 디코더만 설치된 환경은 광고되지 않습니다. 7-Zip은 현재 아카이브 파일 생성만
지원합니다. 포맷은 파일 확장자에서 추론되거나 실행 파일이 존재한다는 이유만으로
사용 가능한 것으로 표시되지 않습니다. 선택한 아카이브 파일 이름은 해당 포맷의 확장자로
끝나야 하며, 복원되는 폴더는 검증된 일반 이름을 사용합니다. 기능 정보에는 관측 시간이
표시되며 노드를 사용할 수 없는 상태 이후 다시 시도할 수 있습니다. 일반 복사는 계속 사용할 수 있습니다.

원본 노드는 범위가 제한된 매니페스트와 함께 비공개 스냅샷을 생성하고, 각 파일을 검증하며
인코딩 전에 트리를 다시 확인합니다. 일반 파일과 디렉터리만 허용되며 심볼릭 링크, 장치 파일,
내보낸 루트 또는 보호된 구조적 트리는 허용되지 않습니다. 제한은 항목 10,000개, 경로 구성 요소
32개이며 원본 및 인코딩 바이트 각각 100 GiB입니다. 원본 스냅샷 스토리지와 인코딩된 데이터는
완료 또는 취소될 때까지 디스크 공간을 소비합니다. Pause(일시 중지)는 체크포인트에서 코디네이터
작업을 중지하며, 노드에서 이미 허용된 스냅샷/복원 작업은 완료될 수 있습니다. 활성 네이티브
아카이브 작업은 백엔드 핸드오프도 차단하며, 종료 시 저널을 해제하기 전에 해당 작업을 취소하고
드레인(drain)합니다. Cancel(취소)은 정리를 요청하고 미해결 게시 상태를 명시적 복구를 위해 보존합니다.

아카이브 파일은 일반 원자적 파일 게시 영수증을 사용합니다. 복원된 디렉터리는 배타적 대상
예약과 기록된 파일 시스템 ID를 사용합니다. 기존 항목은 절대 교체되지 않으며, 검증된
콘텐츠가 게시되는 동안 폴더가 보일 수 있습니다. 이는 원자적 트리 이름 변경(atomic tree
rename)이 **아닙니다**. 대기열은 불완전한 게시를 표시하며, Resume(재개)은 다른 복사를
시작하는 대신 동일한 영수증을 조정(reconcile)합니다. 소비자는 해당 폴더를 사용하기 전에
반드시 **completed** 상태가 될 때까지 기다려야 합니다. 아카이브 유틸리티는 바이트만 출력하며
파일 시스템 경로를 선택하거나 아카이브 항목을 공개 디렉터리에 추출하지 않습니다. 허용된
매니페스트가 경로, 길이 및 해시를 결정합니다. 복원된 파일은 매니페스트의 기본 권한 비트를
유지합니다. 포터블 아카이브 인코딩은 파일에 대한 소유자 읽기 권한과 디렉터리에 대한 소유자
읽기/쓰기/탐색 권한을 보장하면서 실행/그룹/기타(world) 비트를 보존합니다. 소유권, ACL 및
확장 속성은 전송되지 않습니다.

복사 또는 취소가 완료되었지만 원본 스냅샷 제거 또는 대상 영수증 정리를 확인할 수 없는 경우,
결과는 **cleanup pending**(정리 대기 중) 상태의 completed/cancelled로 남습니다.
**Retry cleanup**(CLI `files resume`)은 해당 정리만 다시 시도하며, 전송을 반복하거나
대상을 덮어쓰지 않습니다. 이러한 작업은 정리가 확인될 때까지 보존됩니다.

## CLI {#cli}

`omnitron files`는 동일한 서비스를 사용합니다. 모든 명령은 전역 `--json` 모드를 지원합니다. 로컬 CLI는 신뢰할 수 있는 로컬 소켓 신원을 가지며 브라우저 계정을 상속하지 않으므로 전송 및 휴지통 소유권이 별도로 분리됩니다.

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

`files list --after <name> --revision <version>`는 다음 디렉터리 페이지를 요청합니다. `files save <path> --from <local-file> --version <version>`은 버전 확인 저장(checked save)을 수행하며, `--version new`는 기존 파일을 대체하지 않고 새로 생성합니다. 성공적인 `omnitron --json files save` 호출은 새 리비전이 포함된 파일 메타데이터를 반환합니다. 다음 버전 확인 편집에는 해당 리비전을 사용하세요. `files rename <path> --to <root-relative-path> --version <version>`과 `files trash <path> --version <version>`은 명시적으로 관측된 버전을 요구하며, 이름 변경 대상은 동일한 상위 디렉터리를 유지해야 합니다. 복구에는 `files trash-list --root <id>`와 `files restore <trash-id> --node <id>`를 사용하세요. `files mkdir <path> --root <id>`는 디렉터리를 생성합니다.

`files upload <path> --from <local-file> --root <id>`는 검증된 청크를 스트리밍합니다. `files download <path> --to <new-local-file> --root <id>`는 로컬에 스테이징하며 덮어쓰기를 거부합니다. 모호한 업로드 이후에는 `files upload-status <id>`, `files upload-finish <id>`, `files upload-abort <id>`를 통해 선택한 `--node`에서 해당 영수증을 검사하거나 조정합니다. Finish는 불완전한 데이터를 게시할 수 없으며, abort는 해결되지 않은 커밋 중인 영수증을 폐기할 수 없습니다.

## 타입 지정 API 클라이언트 {#typed-api-clients}

동일한 인증 서비스는 `@omnitron-dev/omnitron/dto/services`의 `IOmnitronFilesService`를
통해서도 사용할 수 있습니다. 기존에 인증된 Netron 연결을 통해 `OmnitronFiles` 프록시를
가져오세요. 사용자 호출에는 Console과 동일한 활성 관리자 세션이 필요합니다. 내부 메시
엔드포인트는 직접 호출하지 마세요.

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

반환된 작업은 완료 영수증이 아니라 허용(admission) 결과입니다. `transfers`를 읽고
`controlTransfer`를 사용하여 일시 중지, 재개 또는 취소하세요. **completed** 상태가 될 때까지
기다린 후 `cleanupPending`을 별도로 확인하세요. `bytes === totalBytes`가 복원이나 게시를
확정하는 것은 아닙니다. 기능은 관측 이후 변경될 수 있으므로 허용 단계와 실행 단계에서
선택한 포맷을 다시 검증합니다.

| 계약 | 의미 |
| --- | --- |
| `FileLocation` | 등록된 노드, 내보낸 루트 및 루트 기준 상대 경로 |
| `FileRoot`, `FileEntry` | 루트 정책 및 관측된 메타데이터/버전; 메타데이터가 권한을 부여하지는 않습니다 |
| `FileDocument` | 버전 확인 저장에 사용되는 제한된 UTF-8 콘텐츠, BOM 및 버전 |
| `FileArchiveCapabilities` | 관측된 노드 포맷, 지원되는 출력 모드 및 제한 사항 |
| `FileTransfer` | 영속 단계, 진행률, 게시 증거, 오류 및 정리 상태 |

`FILE_ARCHIVE_FORMATS`는 프로토콜 포맷을 나열할 뿐 해당 포맷이 노드에 설치되어 있음을
보장하지 않습니다. `fileNameError`와 `fileStructureError`는 권고 수준의 UI 유효성 검사를
지원하며, 이름, 구조 및 권한 검사는 노드가 독립적으로 강제 적용합니다.

## 설계 참고 자료 및 확장 지점 {#design-references-and-extension-points}

상호작용 모델은 데스크톱, 터미널, 브라우저 환경 전반의 대표적인 파일 관리자들을 비교한 결과이며, 모든 파일 관리자를 빠짐없이 목록화하려는 것은 아닙니다.

| 참고 자료 | 적용된 원칙 |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) 및 [전송 대기열](https://winscp.net/eng/docs/ui_queue) | 독립적인 창(pane), 명시적인 원본/대상 구분, 백그라운드 진행 표시 |
| [Total Commander](https://www.ghisler.com/featurel.htm) | 2패널 기반 작업 및 서버 간 작업 |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | 생산적인 키보드 탐색 및 통합 편집 |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | 탭, 빠른 탐색 및 점진적 상세 정보 표시 |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | 원본/대상 명확성 및 독립적인 뷰 |
| [File Browser](https://github.com/filebrowser/filebrowser) 및 [Filestash](https://www.filestash.app/sftp-client.html) | 탐색, 전송, 편집을 결합한 브라우저 워크스페이스 |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | 편집 중 원격 식별 정보 상시 표시 |

Prism은 개별 닫기 컨트롤이 포함된 탭, 테이블 뷰포트, 확인 대화상자, 테마 및 애플리케이션 레이아웃을 제공합니다. MUI는 테이블, 메뉴, 브레드크럼, 반응형 대화상자 및 접근성 있는 컨트롤을 제공합니다. CodeMirror는 별도의 두 번째 리치 텍스트 편집기 대신 지연 로딩되는 코드 편집 엔진을 제공합니다. 워크스페이스를 추가하기 위해 공유 Titan/Prism 패키지를 다시 빌드하지는 않습니다.

향후 과제는 v1 계약에서 의도적으로 분리되어 있습니다. 여기에는 직접 인증된 바이너리 전송, 영구적인 브라우저 업로드 조정(reconciliation), 디렉터리 비교/동기화, 재귀적 인덱스 검색, 구성 가능한 휴지통 보관 기간/할당량, 더 풍부한 미리보기 코덱, 그리고 루트별 선택적 에이전트 위임 권한 부여가 포함됩니다. 에이전트 접근 권한은 공급자 SDK에 전달되는 관리자 토큰이 아니라, 사용자 권한을 명시적으로 축소 위임한 형태여야 합니다. [에이전트 아키텍처](./agents.md) 및 [접근 제어](./access.md)를 참조하십시오.

진행 중인 아카이브 스냅샷 및 복원 작업은 완료될 때까지 백엔드 핸드오프를 차단합니다. 데몬이 종료될 때는 비공개 스테이징 저장소를 닫기 전에 해당 하위 프로세스를 취소하고 드레인합니다.
