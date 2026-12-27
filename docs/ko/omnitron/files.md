---
id: "ko/omnitron/files"
slug: "/ko/docs/omnitron/files"
title: "파일 작업 공간"
description: "동일한 감사 기반 Console 및 CLI 계약을 통해 Omnitron 노드 전반의 파일을 탐색, 편집 및 전송합니다."
locale: "ko"
canonicalId: "omnitron/files"
canonicalSha256: "22694c56932a3b14"
---

# 파일 작업 공간 {#file-workspace}

Console에서 **Files**를 여세요. 패널 **A**와 **B**는 모두 로컬 데몬에서 열립니다. 각 패널에는 로컬 및 원격 위치에 대한 탭을 열 수 있습니다. Files를 열어도 원격 파일 시스템에 연결하지는 않습니다. 노드에는 호환되는 Omnitron 데몬이 실행 중이어야 합니다. 노드 업그레이드 또는 정책 변경 후에는 패널의 **Refresh** 버튼을 사용하여 사용 가능한 루트와 디렉터리 목록을 다시 불러오세요. 연결 및 권한 오류는 재시도가 성공할 때까지 계속 표시되며, 사용할 수 없는 노드는 빈 파일 시스템으로 취급되지 않습니다. 파일 작업은 인증된 Netron 메시를 사용하므로 SFTP 서버나 브라우저에 저장된 SSH 자격 증명이 필요하지 않습니다.

**로컬은 데몬 호스트를 의미합니다.** Upload와 Download는 브라우저가 실행 중인 컴퓨터를 기준으로 합니다. 프로젝트를 선택해도 파일 시스템 권한은 제한되지 않으며, 이 공간은 관리자 작업 공간입니다.

## 위치에서 시작하기 {#start-with-a-location}

1. 로컬에서 작업하려면 두 패널 중 하나에서 바로 탐색하세요. 다른 위치를 열려면 해당 패널에서 **+**를 누르고 노드를 선택하세요. 같은 노드의 두 디렉터리를 비교하려면 해당 노드를 다시 선택하면 됩니다. Escape 키를 누르면 탭을 열거나 원격 파일 시스템을 읽지 않고 취소됩니다.
2. 하나의 파일 영역을 내보내는 노드는 해당 영역을 바로 엽니다. 기본 **Filesystem**은 운영 체제 권한 범위 내에서 데몬 호스트의 `/`입니다. 노드가 여러 영역을 내보내는 경우 하나를 선택하세요. 읽기 전용 영역은 별도로 표시됩니다. 탭은 해당 노드, 영역 및 디렉터리 기록을 유지합니다. 노드나 영역을 변경하려면 다른 탭을 여세요. 영역에 대한 접근 권한이 취소되면 탭이 이를 알리며 다른 영역으로 전환하지 않습니다.
3. 디렉터리 이름, Enter 키 또는 Right 키로 디렉터리를 엽니다. 루트가 아닌 각 목록에는 **..**가 포함되며, 이 항목에서 Enter 키를 누르거나 Left 키를 누르면 상위 디렉터리로 돌아갑니다. 상위 디렉터리 행은 비어 있거나 필터링된 디렉터리에서도 계속 표시되며 선택 또는 변경 대상이 되지 않습니다. 탐색 시 경로 이동 경로(breadcrumbs), Back/Forward, Parent 또는 경로 편집기를 사용하세요. 각 패널은 독립적으로 탐색 가능한 최대 8개의 탭을 지원합니다.
4. 확인란이나 Space 키로 항목을 선택하고, Shift+클릭으로 범위를 선택합니다. 간소화된 탐색 도구 모음에는 복사 방향이 **A → B** 또는 **B → A**로 계속 표시되며, New folder, Upload 및 패널 포커스를 위한 이름 있는 아이콘 작업이 제공됩니다. Copy는 데몬 작업을 시작하기 전에 정확한 원본과 대상을 검토합니다.
5. 단계, 파일/바이트 진행률, 현재 경로, 실패 내역 및 Pause/Resume/Cancel을 확인하려면 **Transfers**를 여세요. 선택한 디렉터리에 대해 복사 대화 상자는 Archive 및 Pack & restore 옵션도 제공합니다. 대기열은 원본 스냅샷, 인코딩, 인코딩된 바이트 전송, 복원 및 게시 단계를 구분하므로 전송된 바이트만으로는 대상이 준비되었다고 볼 수 없습니다.

좁은 창에서는 A/B 스위치를 통해 다른 패널을 닫지 않고 한 번에 하나의 패널만 표시합니다. 넓은 창에서는 구분선을 드래그하거나 구분선에 포커스를 맞춘 상태에서 Left/Right 키를 눌러 너비를 조정할 수 있습니다. 목록은 패널 내부에서 스크롤됩니다. 디렉터리 페이지에는 최대 200개의 항목이 포함되며 **Load next 200 entries**로 현재 목록을 확장할 수 있습니다. 필터링과 정렬은 불러온 항목에 적용되며 디렉터리가 먼저 정렬됩니다. 숨겨진 항목은 패널 메뉴에서 확인할 수 있습니다.

| 패널 내부에 포커스가 있을 때의 단축키 | 동작 |
| --- | --- |
| Tab / Shift+Tab | 키보드 또는 포인터로 진입한 후 파일 패널 전환 |
| Escape | 목록과 패널 도구 간 전환(도구 내에서는 Tab이 일반 컨트롤 순서를 따름) |
| F6 / Shift+F6 | 패널을 벗어나 다음/이전 Console 영역으로 이동 |
| Enter / Space | 포커스된 항목 열기 / 선택 |
| Left / Right | 상위 디렉터리로 이동 / 포커스된 디렉터리 열기 |
| Up / Down | 행 포커스 이동 |
| Alt+Left / Alt+Right / Alt+Up | 뒤로 / 앞으로 / 상위 디렉터리 |
| Ctrl/Command+L | 루트 상대 경로 편집 |
| F2 / F4 / F5 | 이름 변경 / 편집 / 다른 패널로의 복사 검토 |
| Delete | 선택한 항목을 휴지통으로 이동 검토 |

사이드바에서 키보드로 진입해도 포인터로 진입할 때와 동일한 목록 포커스 대상에 위치합니다. 필드나 선택기를 클릭하면 기본 입력 동작이 유지되며, 대화 상자와 편집기는 자체 키 입력을 처리합니다. 활성 커서는 선택한 파일과 무관하게 해당 커서가 속한 패널에만 표시됩니다. 탐색 키를 길게 누르면 행 이동이 반복됩니다.

패널 메뉴에서는 New file, New folder, Upload, Download 및 Restore from trash도 제공합니다. 심볼릭 링크는 표시되지만 따라가지 않으므로 실제 대상 경로로 직접 탐색해야 합니다. 특수 파일, 소켓 및 디바이스는 일반 콘텐츠로 열리지 않습니다.

## 다른 작성자의 변경 사항을 손실하지 않고 편집하기 {#edit-without-losing-another-writers-change}

편집기는 필요 시 로드되며 최대 1 MiB의 UTF-8 파일, 8개의 버퍼, 찾기/바꾸기, 실행 취소, 줄 번호 및 JSON/JavaScript/TypeScript 구문 강조를 지원합니다. Ctrl/Command+S는 변경된 쓰기 가능 버퍼를 저장합니다. 테마, 줄 바꿈, 언어 레이블 및 읽기 전용 설정을 변경해도 CodeMirror 인스턴스, 커서 및 실행 취소 기록은 유지됩니다. 편집기는 활성 문서에 포커스를 맞추고 줄/열 및 선택 길이를 표시하며 긴 줄을 위한 Wrap 컨트롤을 제공합니다. F6 키는 대화 상자 내의 탭, 도구 및 문서를 순환하며, Escape 키로 버퍼를 버리지 않고 편집기를 최소화할 수 있습니다. 편집기를 최소화하거나 다른 Console 섹션으로 이동해도 버퍼는 메모리에 유지되며, 페이지를 떠날 때는 저장되지 않은 버퍼가 있음을 경고합니다. 버퍼는 로그아웃 시 지워지며 브라우저 스토리지에는 저장되지 않습니다.

저장하려면 읽기 시 반환된 버전이 필요합니다. 오래된 버전은 거부되며 버퍼는 그대로 유지됩니다. **Save copy**는 덮어쓰지 않고 다른 파일 이름으로 저장합니다. **Reload**는 현재 버퍼를 교체하기 전에 확인을 요청합니다. 수정된 버퍼를 닫을 때도 확인이 필요합니다. 작업 공간 내에서 파일이나 상위 디렉터리의 이름을 변경하면 저장되지 않은 텍스트를 손실하지 않고 열린 버퍼 위치가 업데이트되지만, 이미 오래된 버전은 그대로 오래된 상태로 남습니다. UTF-8 BOM과 일관된 LF/CRLF/CR 줄 바꿈 문자는 보존됩니다. 줄 바꿈 문자가 혼합된 파일은 읽기 전용으로 미리 봅니다. 바이너리 데이터와 더 큰 파일은 대신 전송/다운로드를 사용합니다.

스테이징된 일반 파일은 원자적 게시 전에 동기화됩니다. 기존 텍스트 파일은 소유자/그룹 및 기본 권한 비트를 유지합니다. ACL, 확장 속성, 스파스 레이아웃 및 하드 링크 관계는 텍스트 교체나 복사로 보존되지 않습니다. 버전 확인은 Omnitron 쓰기 작업을 직렬화할 뿐, 관련 없는 프로세스에 대한 운영 체제 수준의 compare-and-swap(비교 후 교환)은 아닙니다. 다른 권한 있는 프로그램을 통해 파일을 동시에 편집하지 마세요.

## 노드별 접근 구성하기 {#configure-access-per-node}

기본 `/` 내보내기는 데몬 권한을 root로 상승시키지 않습니다. 읽을 수 없는 디렉터리와 파일은 권한 오류를 반환합니다. `~/.omnitron/config.json`에서 각 노드를 독립적으로 구성하고, 일반적인 제어 롤아웃을 통해 재시작한 다음, **Files → Node → Root**를 확인하세요. 기존 JSON 객체에 `files` 필드를 병합하고 역할, 인증 및 전송 설정을 유지하세요. 이는 프로젝트의 `omnitron.config.ts`에 있는 `daemon` 블록이 아니라 데몬 구성입니다.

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
| `files` 생략 또는 `files: { enabled: true }` | `/` 파일 시스템 루트에 대한 관리자 접근 |
| `files.roots: [...]` | 기본값을 최대 32개 루트까지의 명시적 내보내기로 대체 |
| 루트에 `readOnly: true` 설정 | 편집, 업로드, 복사 대상 지정, 이름 변경, 휴지통 이동 및 복원 거부 |
| `files.roots: []` 또는 `files.enabled: false` | 내보내는 디렉터리 없음 |

루트 ID는 안정적인 API 식별자이며, 레이블은 화면 표시용입니다. 경로는 절대 경로여야 합니다. 루트 상대 요청 경로는 경로 순회(traversal), 예약된 스테이징 이름, 제어 문자 및 심볼릭 링크 구성 요소를 거부합니다. 루트는 데몬 수명 동안 정규(canonical) 경로와 파일 시스템 ID에 고정됩니다. 고정된 디렉터리를 변경하려면 구성 검토와 재시작이 필요합니다. 이러한 검사는 API 클라이언트를 제한하는 것이며, 디렉터리 교체를 경합하는 권한 있는 로컬 프로세스에 대한 OS 샌드박스를 형성하지는 않습니다. 신뢰할 수 없는 로컬 워크로드에는 OS ID 또는 마운트 격리를 사용하세요.

구조적 안전성은 Console과 독립적으로 각 노드에서 적용됩니다. 내보낸 루트와 고정된 중요 호스트 디렉터리(`/etc`, `/usr`, `/var`, macOS `/System` 및 `/Users`, 그리고 그 구조적 별칭/하위 디렉터리 포함)는 이름을 변경하거나 휴지통으로 이동할 수 없습니다. 애플리케이션별 항목에는 루트 상대 경로를 사용하여 루트에 `protectedPaths`를 추가하세요. 보호된 항목과 그 상위 디렉터리는 위치를 이동할 수 없으며, 일반 하위 항목은 기존 루트 권한에 따라 탐색, 편집 및 이름 변경이 가능합니다. 이는 포괄적인 파일 시스템 쓰기 잠금이나 OS 샌드박스가 아닌 구조적 보호 기능입니다. 사용자 지정 경로는 고정된 안전장치에 추가로 적용됩니다.

이름 변경은 동일한 상위 디렉터리 내에서 하나의 이름을 변경합니다. UI와 노드 모두 빈 이름/예약된 이름, 슬래시, 제어 문자 및 255 UTF-8 바이트를 초과하는 이름을 거부합니다. 양식은 제출 전에 유효성을 검사하며, 직접적인 API/CLI 요청도 동일한 노드 검사를 거칩니다. 루트와 함께 반환되는 `protectedPaths`는 권한 부여가 아닌 UI 안내용 정보입니다. 이전 버전의 노드는 새 정책을 적용하려면 백엔드 업데이트가 필요합니다.

임시 쓰기와 복구 가능한 휴지통은 대상 파일 시스템 내 항목의 상위 디렉터리에 있는 비공개 `.omnitron-files` 디렉터리에 저장됩니다. 이 디렉터리는 데몬 사용자 소유여야 하며 권한 모드가 0700이어야 합니다. 목록에서는 숨겨지며 API를 통해 주소를 지정할 수 없습니다. 이를 통해 `/`에 대한 쓰기 권한 없이도 `/` 내보내기가 가능하며, 서로 다른 파일 시스템 간 원자적 이름 변경 문제를 방지합니다.

## 전송 프로토콜 및 복구 {#transfer-protocol-and-recovery}

`OmnitronFiles`는 Console과 CLI가 공유하는 사용자 대상 서비스입니다. 모든 공개 메서드는 `admin` 권한을 요구하며, 민감한 호출은 캐시된 전송 인가와 독립적으로 현재 사용자 세션을 재검증합니다. 콘텐츠 읽기 및 쓰기 의도는 감사(audit) 기록이 남습니다. 필수 의도 영속화(persistence)에 실패하면 안전하게 차단(fail-closed)됩니다. 파일 내용과 청크 페이로드는 감사 세부 정보에 기록되지 않습니다.

`OmnitronFileNode`는 인증된 메시 엔드포인트입니다. `mesh:` 주체(subject)를 가진 서명된 `service_role` ID가 필요하며, 임의의 RPC 이름이나 셸 명령이 아닌 타입이 지정된 v1 파일 요청 유니온만 허용합니다. 컨트롤 플레인 피어는 행위자(actor) ID에 네임스페이스를 지정하며, 업로드 영수증과 휴지통은 해당 행위자가 소유합니다. 마스터는 기존 `SlaveConnector`를 통해 등록된 노드 ID를 확인합니다. 사용자 브라우저 자격 증명으로는 이 내부 엔드포인트를 호출할 수 없습니다. 플릿(fleet) TCP 전송 계층은 검증된 피어 ID를 서비스 가드와 감사에서 사용하는 동일한 호출 컨텍스트로 전달하며, ID가 누락된 경우 안전하게 차단(fail-closed)됩니다.

업로드 허용(admission)에는 호출자가 생성한 멱등성 키(idempotency key)가 사용되며, 이 키는 원격 시작 요청 전에 영속화되므로 응답이 유실되더라도 다른 세션이 할당되지 않습니다. 복사는 먼저 범위가 제한된 매니페스트를 생성한 다음 검증된 블록을 한 번에 하나씩 전송합니다. 수신 노드는 내구성 있는 확인 응답(durable acknowledgement)을 진행하기 전에 바이트를 동기화합니다. 중복 프레임은 이미 확인된 내용과 일치하는 경우에만 수락됩니다. 각 블록은 SHA-256으로 보호되며, 커밋은 전체 대상 해시를 기록합니다. 일반 파일 게시(publication)는 비공개 스테이징 영역에서 덮어쓰기 없는 링크를 사용하므로 불완전한 파일이 최종 이름으로 노출되지 않습니다. 유실된 커밋 응답은 새 복사로 맹목적으로 반복 실행되지 않고, 기록된 대상 inode 및 영수증과 대조하여 조정(reconcile)됩니다.

현재 전송 방식은 기존 Netron RPC 위에서 256 KiB base64 프레임을 사용합니다. 이를 통해 약 3분의 1 수준의 인코딩 오버헤드와 함께 제한된 메모리 사용량과 명시적인 배압(backpressure)을 제공합니다. 노드 간 바이트는 현재 브라우저가 아닌 조정 데몬(coordinating daemon)을 통과합니다. 직접 피어 바이너리 스트림과 병렬 적응형 전송 레인은 향후 프로토콜 최적화 사항이며 현재 보장되는 기능은 아닙니다.

코디네이터는 기존 데몬 상태 저장소에 매니페스트와 진행 상황을 영속화합니다. 재시작된 작업은 **중단됨(interrupted)** 상태가 되며 명시적인 재개(Resume)가 필요합니다. 새 작업은 원래 요청을 영속화하므로 명시적인 재개를 통해 중단된 계획(planning) 단계를 다시 시도할 수 있습니다. 해당 요청 정보가 없는 레거시 작업은 새로 복사를 시작해야 합니다. 이미 저장된 아카이브 계획은 변경된 원본 파일을 조용히 다시 캡처하지 않고 항상 허용된 불변 스냅샷을 재사용합니다. 일시 중지(Pause)는 다음 체크포인트에서 적용되며, 전송 중인 블록은 완료될 수 있습니다. 현재 권한은 계획 단계와 전송 블록 사이에 다시 확인됩니다. 취소(Cancel)는 결과가 확인된 경우 완료되지 않은 스테이징을 제거하지만, 이미 게시된 파일은 절대 롤백하지 않습니다. 모호한 커밋은 취소하기 전에 반드시 조정(reconcile)해야 합니다.

일반 **Files** 모드에서는 대상의 기존 파일을 덮어쓰지 않으며, 기존 디렉터리에는 복사된 항목이 추가로 들어갈 수 있습니다. 복사는 트랜잭션 방식의 트리 스냅샷이 아니라 파일 단위 작업입니다. 원본이 변경되면 해당 파일의 버전 검사에 실패하고, 이전에 완료된 파일은 그대로 유지됩니다. 매니페스트 생성 이후 원본 디렉터리가 변경되더라도 매니페스트가 실시간 미러로 동작하지는 않습니다.

| 제한 항목 | 현재 값 |
| --- | --- |
| 텍스트 편집기 | 1 MiB UTF-8, 브라우저 버퍼 8개 |
| 디렉터리 | 항목 10,000개; 페이지당 200개 |
| 복사 매니페스트 | 선택된 원본 200개, 항목 10,000개, 경로 구성 요소 32개 |
| 파일 / 복사 페이로드 | 100 GiB |
| 동시 코디네이터 작업 | 4개 |
| 노드당 아카이브 준비 / 복원 | 2 / 2 |
| 동시 노드 요청 / 미완료 쓰기 | 32 / 32 |
| 보관 작업 수 | 100개; 정리가 확인된 완료/취소 작업은 공간을 비움 |
| 노드 업로드/휴지통 영수증 | 각각 1,000개; 미완료 쓰기와 미복원 휴지통 항목은 자동으로 만료되지 않음 |
| 이식 가능한 브라우저 다운로드 | 32 MiB; 더 큰 파일에는 CLI 사용 |

코디네이터는 다음 커서를 영속화한 후에만 최종 영수증을 확인 처리(acknowledge)합니다. 이를 통해 게시된 파일을 삭제하지 않고도 영수증 용량을 확보합니다. 브라우저 및 CLI 업로드는 성공적인 커밋을 수신한 후 확인 처리합니다. 저널이 가득 찬 경우 확인 처리되지 않은 완료/중단 영수증은 30일 후에 회수할 수 있습니다. 복원된 휴지통 영수증도 가득 차면 회수할 수 있습니다. 회수 가능한 레코드 없이 한도에 도달하면 명시적으로 실패하며, 파일이 조용히 영구 삭제되지는 않습니다. 복원(Restore)은 저널 확인 응답이 실패하기 전에 이미 성공한 이동 작업을 원래 파일시스템 ID를 사용하여 조정하며, 관련 없는 대상 경로가 있으면 충돌로 유지됩니다. 휴지통 항목은 복원되거나 관리자가 작업 공간 외부에서 처리할 때까지 디스크 공간을 차지합니다. 영구 삭제(permanent purge)와 구성 가능한 디스크 할당량은 아직 구현되어 있지 않습니다. 이 작업 공간을 백업 시스템으로 사용하지 마세요.

브라우저 업로드/다운로드 진행 상태는 해당 페이지에 종속되므로 페이지를 떠나거나 닫으면 작업이 중단될 수 있습니다. 노드 간 전송은 데몬이 소유합니다. 브라우저 업로드에서 게시 응답이 유실된 경우 다시 시도하기 전에 화면에 표시된 영수증을 먼저 확인하세요. 네트워크 오류가 발생했다고 해서 파일이 게시되지 않았다고 가정하지 마세요.

## 아카이브를 통해 디렉터리 복사하기 {#copy-a-directory-through-an-archive}

디렉터리를 정확히 하나 선택하고 다른 패널에서 대상을 고른 뒤 복사를 엽니다.
출력 모드는 명시적으로 선택합니다.

| 모드 | 결과 |
| --- | --- |
| **Files** | 일반 재귀 복사; 각 파일이 개별적으로 게시됨 |
| **Archive** | 대상 위치에 압축 해제 없이 새 아카이브 파일 생성 |
| **Pack & restore** | 원본 아카이브를 전송 및 검증한 뒤 대상의 새 폴더로 복원 |

선택한 노드에 대한 기능 프로브(capability probe)가 완료되면 형식 선택기가 표시됩니다. 필요한 코덱이 프로브를 통과한 경우 지원되는 어댑터에는 TAR, gzip/bzip2/xz/Zstandard TAR, ZIP 및 7-Zip이 포함됩니다. 아카이브 생성 가능 여부는 원본 노드에서 확인하며, 복원에는 대상 노드의 디코더도 필요합니다. 현재 대상 노드의 프로브는 로컬에서 정상 작동하는 인코더/디코더 쌍을 요구하며, 디코더만 설치된 환경은 지원 목록에 표시되지 않습니다. 7-Zip은 현재 아카이브 파일 생성만 지원합니다. 형식은 파일 확장자로 추론하거나 실행 파일이 존재한다는 이유만으로 사용 가능으로 표시하지 않습니다. 선택한 아카이브 파일 이름은 해당 형식의 확장자로 끝나야 하며, 복원되는 폴더는 검증된 일반 이름을 사용합니다. 기능 정보에는 관측 시각이 표시되며, 노드를 사용할 수 없는 상태였다가 복구된 경우 다시 시도할 수 있습니다. 일반 복사는 계속 사용할 수 있습니다.

원본 노드는 범위가 제한된 매니페스트와 함께 비공개 스냅샷을 생성하고, 인코딩 전에 각 파일을 검증하며 트리를 다시 확인합니다. 일반 파일과 디렉터리만 허용되며 심볼릭 링크, 장치 파일, 내보낸 루트 또는 보호된 구조 트리는 허용되지 않습니다. 제한은 항목 10,000개, 경로 구성 요소 32개이며 원본 바이트와 인코딩된 바이트 각각 100 GiB입니다. 원본 스냅샷 저장소와 인코딩된 데이터는 완료되거나 취소될 때까지 디스크 공간을 차지합니다. 일시 중지(Pause)는 체크포인트에서 코디네이터 작업을 멈추며, 노드에서 이미 허용된 스냅샷/복원 작업은 완료될 수 있습니다. 활성화된 네이티브 아카이브 작업은 백엔드 핸드오프도 차단하며, 종료 시에는 저널을 해제하기 전에 해당 작업을 취소하고 드레인(drain)합니다. 취소(Cancel)는 정리를 요청하고 해결되지 않은 게시는 명시적 복구를 위해 보존합니다.

아카이브 파일은 일반 원자적 파일 게시 영수증을 사용합니다. 복원된 디렉터리는 배타적 대상 예약과 기록된 파일시스템 ID를 사용합니다. 기존 항목은 절대 대체되지 않으며, 검증된 내용이 게시되는 동안 폴더가 보일 수 있습니다. 이는 원자적 트리 이름 바꾸기가 **아닙니다**. 대기열은 불완전한 게시를 표시하며, 재개(Resume)는 새 복사를 시작하는 대신 동일한 영수증을 대조하여 조정합니다. 소비자는 해당 폴더를 사용하기 전에 반드시 **완료됨(completed)** 상태가 될 때까지 기다려야 합니다. 아카이브 유틸리티는 바이트만 출력하며 파일시스템 경로를 선택하거나 아카이브 항목을 공개 디렉터리에 직접 추출하지 않습니다. 허용된 매니페스트가 경로, 길이 및 해시를 결정합니다. 복원된 파일은 매니페스트의 기본 권한 비트를 유지합니다. 이식 가능한 아카이브 인코딩은 파일의 소유자 읽기 권한과 디렉터리의 소유자 읽기/쓰기/탐색 권한을 보장하면서 실행/그룹/기타(world) 비트를 보존하며, 소유권, ACL 및 확장 속성은 전송되지 않습니다.

복사나 취소가 완료되었더라도 원본 스냅샷 제거 또는 대상 영수증 정리가 확인되지 않으면 결과는 **정리 대기 중(cleanup pending)** 상태의 완료됨/취소됨으로 남습니다. **정리 재시도(Retry cleanup)**(CLI `files resume`)는 해당 정리 작업만 다시 시도합니다. 전송을 반복하거나 대상을 덮어쓰지 않습니다. 이러한 작업은 정리가 확인될 때까지 보관됩니다.

## CLI {#cli}

`omnitron files`는 동일한 서비스를 사용합니다. 모든 명령은 전역 `--json` 모드를 지원합니다. 로컬 CLI는 신뢰할 수 있는 로컬 소켓 ID를 가지며 브라우저 계정을 상속하지 않으므로 전송/휴지통 소유권이 별도로 관리됩니다.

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

`files list --after <name> --revision <version>`은 다음 디렉터리 페이지를 요청합니다. `files save <path> --from <local-file> --version <version>`은 버전 확인 저장(checked save)을 수행하며, `--version new`는 기존 파일을 대체하지 않고 새로 생성합니다. 성공한 `omnitron --json files save`는 새 리비전(revision)이 포함된 파일 메타데이터를 반환합니다. 다음 버전 확인 편집에는 이 리비전을 사용하세요. `files rename <path> --to <root-relative-path> --version <version>` 및 `files trash <path> --version <version>`은 관측된 명시적 버전을 요구하며, 이름 변경 대상은 동일한 상위 디렉터리를 유지해야 합니다. 복구에는 `files trash-list --root <id>`와 `files restore <trash-id> --node <id>`를 사용합니다. `files mkdir <path> --root <id>`는 디렉터리를 생성합니다.

`files upload <path> --from <local-file> --root <id>`는 검증된 청크를 스트리밍합니다. `files download <path> --to <new-local-file> --root <id>`는 로컬에 스테이징하며 덮어쓰기를 거부합니다. 모호한 업로드 이후에는 `files upload-status <id>`, `files upload-finish <id>`, `files upload-abort <id>`로 선택한 `--node`의 영수증을 검사 및 조정할 수 있습니다. finish는 불완전한 데이터를 게시할 수 없으며, abort는 커밋 중인 미해결 영수증을 폐기할 수 없습니다.

## 타입이 지정된 API 클라이언트 {#typed-api-clients}

동일한 인증 서비스는 `@omnitron-dev/omnitron/dto/services`의 `IOmnitronFilesService`를 통해 사용할 수 있습니다. 기존 인증된 Netron 연결을 통해 `OmnitronFiles` 프록시를 가져오세요. 사용자 호출에는 Console과 동일한 활성 관리자 세션이 필요합니다. 내부 메시 엔드포인트를 직접 호출하지 마세요.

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

반환된 작업은 완료 영수증이 아니라 허용(admission) 결과입니다. `transfers`를 읽고 `controlTransfer`를 사용하여 일시 중지, 재개 또는 취소하세요. **완료됨(completed)** 상태를 기다린 뒤 `cleanupPending`을 별도로 확인해야 합니다. `bytes === totalBytes`만으로는 복원이나 게시가 완료되었음을 보장하지 않습니다. 기능 정보는 관측 이후 변경될 수 있으므로 허용 및 실행 단계에서 선택한 형식을 다시 검증합니다.

| 계약(Contract) | 의미 |
| --- | --- |
| `FileLocation` | 등록된 노드, 내보낸 루트 및 루트 기준 상대 경로 |
| `FileRoot`, `FileEntry` | 루트 정책 및 관측된 메타데이터/버전; 메타데이터는 권한을 부여하지 않음 |
| `FileDocument` | 버전 확인 저장에 사용되는 제한된 UTF-8 콘텐츠, BOM 및 버전 |
| `FileArchiveCapabilities` | 관측된 노드 형식, 지원되는 출력 모드 및 제한 사항 |
| `FileTransfer` | 내구성 단계, 진행 상황, 게시 증거, 오류 및 정리 상태 |

`FILE_ARCHIVE_FORMATS`는 프로토콜 형식을 나열할 뿐 해당 형식이 노드에 설치되어 있음을 보장하지 않습니다. `fileNameError`와 `fileStructureError`는 UI용 안내성 유효성 검사를 지원하며, 노드는 이름, 구조 및 권한 검사를 독립적으로 강제합니다.

## 설계 레퍼런스 및 확장 포인트 {#design-references-and-extension-points}

이 상호작용 모델은 데스크톱, 터미널, 브라우저 환경의 대표적인 파일 관리자를 비교하여 도출했으며, 모든 파일 관리자를 망라하겠다는 의미는 아닙니다.

| 레퍼런스 | 적용된 원칙 |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) 및 [전송 대기열](https://winscp.net/eng/docs/ui_queue) | 독립적인 창(Pane), 명시적 원본/대상 지정, 백그라운드 진행률 |
| [Total Commander](https://www.ghisler.com/featurel.htm) | 2패널 작업 및 서버 간 작업 |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | 생산적인 키보드 탐색 및 통합 편집 |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | 탭, 빠른 탐색 및 점진적 세부 정보 표시 |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | 원본/대상 명확성 및 독립 뷰 |
| [File Browser](https://github.com/filebrowser/filebrowser) 및 [Filestash](https://www.filestash.app/sftp-client.html) | 탐색, 전송, 편집을 결합한 브라우저 워크스페이스 |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | 편집 중 원격 식별 정보 가시성 |

Prism은 개별 닫기 컨트롤이 있는 탭, 테이블 뷰포트, 확인 대화 상자, 테마 및 애플리케이션 레이아웃을 제공합니다. MUI는 테이블, 메뉴, 브레드크럼(Breadcrumbs), 반응형 대화 상자 및 접근성 컨트롤을 제공합니다. CodeMirror는 별도의 서식 있는 텍스트 편집기 대신 지연 로드(Lazy-load)되는 코드 편집 엔진을 제공합니다. 워크스페이스를 추가하기 위해 공유 Titan/Prism 패키지를 다시 빌드할 필요는 없습니다.

향후 과제는 v1 계약과 의도적으로 분리되어 있습니다. 직접 인증된 바이너리 전송, 영속적인 브라우저 업로드 조정(Reconciliation), 디렉터리 비교/동기화, 재귀적 색인 검색, 구성 가능한 휴지통 보관 기간/할당량, 더 풍부한 미리 보기 코덱, 그리고 선택적 루트별 위임 에이전트 권한 부여가 이에 해당합니다. 에이전트 액세스는 프로바이더 SDK에 전달되는 관리자 토큰이 아니라, 인간 권한을 명시적으로 축소(Attenuation)한 형태여야 합니다. [에이전트 아키텍처](./agents.md) 및 [액세스](./access.md)를 참고하세요.

활성 아카이브 스냅샷 및 복원 작업은 완료될 때까지 백엔드 핸드오프를 차단합니다. 데몬 종료 시에는 비공개 스테이징 저장소를 닫기 전에 해당 하위 프로세스를 취소하고 드레인(Drain)합니다.
