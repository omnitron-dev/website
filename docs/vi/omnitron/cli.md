---
sidebar_position: 3
id: "vi/omnitron/cli"
slug: "/vi/docs/omnitron/cli"
title: "Tham chiếu CLI"
description: "Tra cứu lệnh theo tác vụ, kiểm tra phạm vi ủy quyền của một bản xem xét và tìm hướng dẫn vận hành tương ứng."
locale: "vi"
canonicalId: "omnitron/cli"
canonicalSha256: "56c1cffdd8b6b771"
---

# Tham chiếu CLI {#cli-reference}

`omnitron <command>` là tệp nhị phân duy nhất. Các lệnh quản lý sử dụng Netron RPC
thông qua `~/.omnitron/daemon.sock`. Các lệnh build cục bộ, cấu hình và migration
được thực thi ngay trong tiến trình CLI; migration của ứng dụng có thể chạy mà không cần
daemon đang hoạt động.

Sử dụng `omnitron <group> <command> --help` để kiểm tra các tùy chọn trong bản cài đặt của bạn. Trang này bám theo [bản sửa đổi nguồn trong chỉ mục API](../reference/api-index.mdx). Một số lệnh yêu cầu controller mới hơn phiên bản có trong gói đã phát hành.

## Kiểm tra một node đang chạy {#check-a-running-node}

Bắt đầu với các thao tác kiểm tra chỉ đọc. Thay `edge` bằng một tên trong danh sách.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Bạn muốn biết điều gì | Xem ở đâu |
| --- | --- |
| Mã nào đã gửi yêu cầu? | Phiên bản CLI thuộc về máy đang chạy lệnh, kể cả với yêu cầu từ xa. |
| Toàn bộ node đã được cập nhật chưa? | So sánh gói và Git commit trong từng hàng backend, owner và guardian. Việc chuyển giao backend có thể để lại các vai trò khác trên bản build cũ hơn. |
| Dữ liệu quan sát có còn mới không? | Kiểm tra **Owner RPC**, tuổi của dữ liệu quan sát và owner epoch trước khi diễn giải trạng thái tiến trình. |
| Tại sao một ứng dụng đang chạy lại không có PID? | Một nhóm có thể chứa nhiều tiến trình. Hãy mở rộng terminal và đọc các hàng tiến trình thụt lề để xem tên, trạng thái và PID của chúng. Dấu gạch ngang nghĩa là không có PID nào được cung cấp cho hàng đó. |
| Ứng dụng đã sẵn sàng phục vụ yêu cầu chưa? | Dùng `omnitron stack status <project> <stack>` để xác nhận trạng thái health và bản phát hành. Một tiến trình đang online vẫn có thể đang chờ một thành phần phụ thuộc. |

Các peer cũ hơn có thể bỏ qua phiên bản hoặc các tiến trình con. Hãy xem `not reported` là thiếu bằng chứng. Đối với tự động hóa, hãy gọi `omnitron --json remote status edge` và kiểm tra các vai trò cùng thế hệ ứng dụng được trả về.

## Kiểm tra một stack {#inspect-one-stack}

Chọn một câu hỏi và nhập các tên từ `omnitron stack list`. Công cụ tạo lệnh
này chỉ định dạng các lệnh chỉ đọc. Các tên chỉ nằm trong trình duyệt của bạn.
Hãy tự chạy lệnh kết quả trên controller mong muốn.

<StackInspection hydrate="visible" locale="vi" />

Ví dụ, bắt đầu bằng một ảnh chụp trạng thái, sau đó chờ hai lần quan sát đạt trạng thái khỏe mạnh
của cùng các tiến trình đó. Đổi `reports` và `dev` thành project và stack của bạn.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Tại sao phải chờ hai lần?** Một tiến trình thay thế có thể chuyển sang online giữa các lần quan sát.
CLI kiểm tra thế hệ, PID và số lần khởi động lại của từng tiến trình, cùng với
bằng chứng về bản phát hành, khởi chạy và hạ tầng. Mọi thay đổi về danh tính
sẽ bắt đầu một cặp quan sát mới. Khi hết thời gian chờ, stack vẫn được giữ nguyên.

Nếu thiếu điều kiện tiên quyết, hãy [kiểm tra các thay đổi dự kiến](#stack-management)
trước khi quyết định khởi chạy. Với thao tác truyền tải từ xa, hãy đối chiếu tác vụ
với [bản ghi triển khai](#trace-a-deployment). Bạn cũng có thể
[kiểm tra cùng phạm vi đó trong Console](./console.md#workspace-and-stack-scope).

## Tùy chọn toàn cục {#global-options}

| Tùy chọn / Biến môi trường                | Tác dụng                                                 |
| ----------------------------------------- | -------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON cho máy đọc; tắt spinner và định dạng hiển thị      |
| `--version`                               | In phiên bản CLI                                         |
| `--help`                                  | Trợ giúp cho từng lệnh                                   |

Các lệnh hỗ trợ `--json` trả về một kết quả `{ "ok": true, "data": ... }` duy nhất
trên stdout; lỗi sử dụng `{ "ok": false, "error": ... }` trên stderr. Đầu ra cho máy
là một hợp đồng hành động tường minh. Các lệnh không hỗ trợ sẽ từ chối cờ này **trước khi
tải hoặc thực thi hành động**, với mã thoát `2`, mã lỗi
`JSON_OUTPUT_UNSUPPORTED` và `outcome: "not-started"`; chúng không thực hiện
tác vụ rồi mới báo lỗi về đầu ra. Điều này cũng áp dụng cho
`OMNITRON_OUTPUT=json`, các lệnh lồng nhau và bí danh (alias).

Một lệnh có khai báo JSON nhưng trả về không có kết quả sẽ báo
`JSON_OUTPUT_CONTRACT_VIOLATION` và `outcome: "unknown"`. Tác vụ của lệnh có thể đã
hoàn tất: hãy kiểm tra trạng thái trước khi thử lại. Các lệnh hữu hạn sẽ xác thực đầu ra
và xả hết stdout cùng stderr trước khi thoát, nhờ đó các bản xuất log lớn vẫn toàn vẹn
khi truyền qua pipe sang tiến trình khác. Hãy kiểm tra cả kết quả JSON lẫn mã trạng thái thoát.

## Danh mục lệnh {#command-index}

| Nhóm | Lệnh |
| ----- | -------- |
| **Vòng đời daemon** | `up`, `down`, `ping`, `kill` |
| **Cài đặt và thay thế backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Cập nhật runtime cục bộ** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Giám sát cấp hệ điều hành** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Build và phát hành trên controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Tiếp nhận bản phát hành** | `stack check-release <project> <stack> <id>` |
| **SDK phát triển** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Dự án (Project)** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Cấu trúc liên kết (Topology)** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Vòng đời ứng dụng và theo dõi** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Thông tin và hệ thống** | `list` (bí danh `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Giám sát** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Mở rộng quy mô (Scaling)** | `scale` |
| **Chẩn đoán và lưu trữ** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Schema cơ sở dữ liệu** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Từ xa (Remote)** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Đội máy (Fleet)** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery), [chuẩn bị gateway](./releases.md#prepare-gateway) |
| **Cụm (Cluster)** | `cluster status`, `cluster step-down` |
| **Secrets** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Triển khai (Deployment)** | `deploy [project]`, `deploy build` |
| **Hạ tầng và ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Sao lưu (Backup)** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodes** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Truy cập và tệp** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH và Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Cơ sở tri thức (Knowledge base)** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Không gian làm việc topology {#topology-workspace}

`omnitron topology refresh <project> [stack]` thu thập tường minh các khai báo phụ thuộc
khởi động (bootstrap) vào SQLite riêng mà không cần khởi chạy ứng dụng. Lệnh này yêu cầu quyền admin,
sử dụng các tiến trình đọc tách biệt có giới hạn và trả về lỗi theo từng ứng dụng trong khi
vẫn giữ lại siêu dữ liệu thành công gần nhất. Quyền đọc đồ thị vẫn khả dụng cho người xem (viewer).
Hãy làm mới sau khi build lại ứng dụng hoặc phần phụ thuộc; kiểm tra thời gian nguồn/thu thập và
cảnh báo độ phủ bằng `project topology` hoặc `topology show`.

Sử dụng `omnitron topology refresh <project> <stack> --release <id>` để đọc các
khai báo của một bản ứng viên đã chuẩn bị cho stack cục bộ được sở hữu độc lập.
Quản trị viên có thể thu thập chúng trong khi bản phát hành trước đó đang chạy. Xem
[chuẩn bị bản phát hành cục bộ](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` so sánh chính sách
`capacity` đã khai báo của stack với các bản sao (replica) đã cấu hình, sẵn sàng và dự kiến, đồng thời
tùy chọn đưa các bổ sung đủ điều kiện vào bản nháp topology.

`omnitron topology show <project> <stack>` đọc vị trí đặt (placement) đã cấu hình, mong muốn và quan sát được.
`export` ghi ra JSON di động; `draft <project> <stack> <file>` lưu một bản nháp
được bảo vệ theo phiên bản sửa đổi; `plan` xác thực bản nháp đó; `apply <project> <stack> <plan-id>`
chấp nhận mục tiêu đó. Việc chấp nhận không làm thay đổi cấu hình thực thi hay chạy
migration. Xem [xem xét topology, quyền hạn và giới hạn](./topology.md).

## Migration cơ sở dữ liệu {#database-migrations}

`omnitron migrate [status|verify|up|down]` mặc định sử dụng `omnitron.migrations.ts`.
`--config` chọn một cấu hình; `--daemon` chọn tường minh cơ sở dữ liệu của daemon.
`up --dry-run` xem trước, `up --to NAME` chọn tiền tố các bước, và
`down --steps N` hoàn tác hậu tố các bước. `verify` thoát với mã 2 khi tính toàn vẹn
không xác định hoặc không khớp. Chạy trực tiếp `up` và `down` yêu cầu bản cài đặt độc lập (standalone). Đối với thay đổi schema trên controller dạng cụm, hãy sử dụng quy trình backend schema đã qua xem xét. Xem [cấu hình và khôi phục migration](./migrations.md).

## Thay thế backend {#backend-replacement}

`backend status --json` báo cáo xem daemon đang chạy có hỗ trợ thực thi thường trú (resident execution) hay không. `backend upgrade <sealed-dist> [--from-check <file>] --check` xác thực bản ứng viên và artifact khôi phục (rollback). Khi không có `--check`, lệnh này chỉ thay thế backend ở chế độ thường trú. `backend abort <checkpoint>` hủy quá trình chuẩn bị trước khi cho ngừng hoạt động; `backend recover <checkpoint>` từ chối chiếm quyền một backend đang chạy không liên quan; lệnh này có thể đối soát (reconcile) một bản kế nhiệm đã được xác minh khi quá trình công bố lựa chọn khởi động bị gián đoạn. Truyền `--check` (`omnitron --json backend recover <checkpoint> --check`) để kiểm tra chỉ đọc đối với một quá trình kích hoạt bị gián đoạn trong khi API backend công khai không khả dụng; `--check` không bao giờ cấp quyền điều khiển, ghi biên nhận hay khởi động backend. Việc thực thi một quá trình khôi phục đã được rà soát (`--review <sha256>`) yêu cầu một chế độ tường minh: `--certified-source` (không có checkpoint; dành cho bản cài đặt người dùng macOS được quản lý có nguồn đã chuẩn bị được khôi phục đã công bố chứng chỉ sẵn sàng rồi thoát ở trạng thái tạm giữ `unconfirmed`), `--current-state` (không có checkpoint), hoặc `--certified-candidate` (yêu cầu cả tham số vị trí `<checkpoint>` và `--check` hoặc `--review <sha256>`). Việc truyền `--review` cùng tham số vị trí `<checkpoint>` trần mà không có `--certified-candidate` sẽ bị từ chối để một thao tác kiểm tra không thể vô tình thực thi việc khôi phục.

`omnitron backend install <sealed-runtime>` sao chép một bản phát hành đã được xác minh vào bộ nhớ cố định mà không kích hoạt (phát ra `receiverRetentionProtocol: 1` đối với các bản cài đặt trình tiếp nhận quản trị và JSON `RuntimeCopyRefused` với `kind: 'runtime-copy-refused'` khi bước kiểm tra dự trữ trước khi sao chép từ chối trước lúc sao chép). `omnitron backend installation [--recovery] --json` báo cáo lựa chọn khởi động, quá trình kích hoạt chưa hoàn tất và (khi có `--recovery`) các bản ghi khôi phục của bản cài đặt đó. `omnitron backend select <sha256>` chỉ chọn một bản phát hành đã cài đặt khi cả backend và execution owner đều đã dừng. Các bản cài đặt đang chạy sử dụng `backend upgrade`; lệnh này cam kết lựa chọn sau khi đạt trạng thái sẵn sàng và giữ nguyên bản khôi phục. Trình khởi chạy ổn định là `$OMNITRON_HOME/runtime/bin/omnitron`.

Trình khởi chạy đi theo CLI đã chọn trong khi vẫn giữ bootstrap quản lý riêng cho quá trình khôi phục. Nếu một bản cập nhật trước đó khiến trình khởi chạy còn ở bản phát hành cũ hơn, hãy chạy `omnitron backend launcher --json` bằng CLI hiện tại. Thao tác này xác minh runtime đã cài đặt được chọn và làm mới trình khởi chạy một cách nguyên tử dưới khóa cài đặt. Lệnh này không chọn backend khác hay khởi động lại các dịch vụ hoặc ứng dụng, đồng thời từ chối khi có quá trình kích hoạt chưa hoàn tất. Các lệnh gọi trợ giúp và phiên bản thông thường đọc lựa chọn riêng tư mà không lặp lại toàn bộ bước tiếp nhận artifact backend; các lần khởi động và chuyển đổi backend vẫn xác minh đầy đủ sealed runtime.

Trước khi lên lịch khởi động lại owner, hãy cài đặt bản ứng viên, sau đó chạy CLI của bản đó đối với thực thể.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Kết quả xác định bản phát hành hiện tại, bản phát hành đề xuất và phạm vi migration; truyền `--check-return <selected-sha256>` (không tương thích với `--schema-plan`) sẽ xác minh cả runtime triển khai lẫn runtime quay lui, các migration hai chiều và bản xem trước hạ tầng khởi động nguội trực tiếp trong một lần kiểm tra chỉ đọc (`returnCheck`). JSON của lệnh này cũng báo cáo `directPairRestartProtocol: 1` khi hỗ trợ thay thế nguội trực tiếp A→C và `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) đối với các ứng dụng dịch vụ người dùng do controller quản lý cần phân phối lại hoặc kiểm tra biên nhận mới trước khi chuyển đổi owner. Bạn có thể chạy kiểm tra này khi các ứng dụng đang trực tuyến. Bước chọn sẽ lặp lại các kiểm tra dưới khóa cài đặt sau khi backend và owner đã dừng. Một worker được giám sát độc lập với điều phối cụm bị tắt sẽ so sánh toàn bộ registry migration SQLite của nó ở cả hai bản phát hành. Các controller, worker đã đăng ký và các bản cài đặt không có vai trò được quản lý đã chứng minh sẽ so sánh cả hai registry. Các migration worker bị thay đổi yêu cầu một quá trình chuyển đổi dữ liệu riêng. Một lần kiểm tra chọn nguội thành công không chứng minh tính tương thích của owner đang chạy. Hãy dùng `backend upgrade --check` cho quyết định đó.

Rà soát backend nóng yêu cầu `backendHandoffReviewProtocol: 1` trên controller và guardian. `backend upgrade <sealed-dist> --check --json` báo cáo controller đã được rà soát, bản tóm tắt cấu hình (digest) và chính xác các lần thử sao lưu. Việc áp dụng chỉ có thể hủy những lần thử thuộc quyền sở hữu đó thông qua các bản sửa đổi journal của chúng. Bản ứng viên vẫn xác thực checkpoint đã đóng băng trước khi cho ngừng hoạt động; việc rà soát không công bố chứng chỉ khôi phục. Các kết quả không xác định và các lần thử sao lưu mới sẽ chặn quá trình chuyển đổi. Một lần nâng cấp độc lập thực hiện một bước tiếp nhận mới ngay trong lệnh đó; một lệnh `--check` riêng chỉ mang tính kiểm tra, không phải phê duyệt lâu dài. Các kế hoạch fleet và local-sync vẫn giữ thẩm quyền đã được rà soát xuyên suốt các lần gọi.

Đối với các dịch vụ độc lập được hỗ trợ, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` ghi lại một kế hoạch chuyển đổi riêng tư. `omnitron backend guardian apply <plan> [--check]` xác thực hoặc áp dụng/tiếp tục kế hoạch đó trong khi vẫn giữ nguyên execution owner và các tiến trình ứng dụng. Bản phát hành backend hiện có được khôi phục dưới guardian đã cập nhật.

`omnitron backend schema prepare <sealed-runtime>` đọc cơ sở dữ liệu master và lưu một kế hoạch cho các phần bổ sung tương thích đã được rà soát tường minh. `omnitron backend schema apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó dưới khóa migration dùng chung. Sau khi khôi phục (rollback), `prepare <sealed-runtime> --from-plan <applied-plan>` gắn cùng phần mở rộng đã áp dụng trước đó vào một bản ứng viên đã sửa lỗi, kiểm tra các runtime gốc và chính xác lịch sử cơ sở dữ liệu. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` yêu cầu chính xác kế hoạch đã áp dụng đó cho một lần nâng cấp hoặc khôi phục giữa hai bản phát hành sealed của nó. Các cầu nối cũ, định nghĩa bị thay đổi, cơ sở dữ liệu ngoại lai và các chuyển đổi schema node cục bộ đều bị từ chối.

**Từ Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` tiếp nhận một lựa chọn nguội sau một lần mở rộng master đã được áp dụng trước đó. Lệnh này kiểm tra biên nhận riêng tư đã công bố, các bản phát hành sealed gốc, cơ sở dữ liệu thực tế và toàn bộ lịch sử migration. Một bản ứng viên sau này phải có cùng cây migration master và node chính xác như mục tiêu của kế hoạch. Lệnh chỉ kiểm tra cơ sở dữ liệu; nó không áp dụng migration cũng không phê duyệt một phần mở rộng mới. Việc chọn thực tế vẫn yêu cầu backend và owner đã dừng. `--check` cũng thực hiện bước rà soát hạ tầng thông thường và có thể từ chối khi vẫn còn thao tác khác chưa được giải quyết.

Hãy dùng CLI của bản ứng viên cho `backend upgrade --check`. Lệnh này kiểm tra các hợp đồng vòng đời được khai báo của owner trước khi rút tải (drain) hoặc ủy quyền; một owner không tương thích yêu cầu một quá trình chuyển đổi owner có kế hoạch. `backend status --json` bao gồm `execution.ownerCapabilities` khi backend báo cáo thông tin này.

### Khôi phục sau sự cố của execution owner {#recover-after-an-execution-owner-crash}

Việc owner thoát không sạch có thể để lại các tiến trình ứng dụng còn sống. Một owner mới không thể tiếp quản các handle tiến trình gốc của chúng, và quá trình khởi động thông thường sẽ từ chối một biên nhận không sạch thuộc cùng lần khởi động máy. Hãy bảo toàn bằng chứng sự cố và chuẩn bị quy trình rút tải cùng khôi phục riêng cho node trước khi dừng các ứng dụng còn sống.

Trên macOS với launchd, hoặc Linux với các dịch vụ hệ thống systemd, `omnitron backend owner-reconcile prepare <worker-pids>` niêm phong một kế hoạch khôi phục riêng tư. Hãy cung cấp mọi PID của ứng dụng, worker và tiến trình con cháu đã ghi nhận trước sự cố dưới dạng danh sách phân tách bằng dấu phẩy, bao gồm cả các tiến trình không phải Node. Kế hoạch ràng buộc vòng đời tiến trình, lần khởi động máy chủ, các dịch vụ đã cấu hình, journal của controller và biên nhận owner không sạch. Linux cũng ghi lại các cgroup đã cấu hình; macOS ghi lại domain launchd, phiên khởi động gốc, các tiến trình con cháu được quan sát và các nhóm tiến trình được giữ lại của chúng. Lệnh này chỉ ghi các bản ghi kế hoạch/niêm phong riêng tư; nó không mở SQLite, không dừng dịch vụ hay gửi tín hiệu tới ứng dụng. Các kế hoạch đã thay đổi hoặc kế hoạch cũ chưa được niêm phong yêu cầu phải chuẩn bị lại từ đầu.

Sau bước rút tải đã được phê duyệt riêng, `omnitron backend owner-reconcile acknowledge <absolute-plan>` yêu cầu các danh tính owner cũ phải đã chết, cả hai dịch vụ đã cấu hình đều đã dừng, các nhóm sở hữu được quan sát đều trống, mọi vòng đời đã ghi nhận đều không còn và các socket thực thi không còn tồn tại trong kernel. Các quan sát không rõ hoặc không đầy đủ, cấu hình, journal, phiên khởi động hoặc kế hoạch bị thay đổi sẽ khiến việc khôi phục bị từ chối. Chỉ một socket owner cũ đã được chứng minh mới có thể bị xóa. Biên nhận không sạch ban đầu được lưu trữ lại; nó không bao giờ bị sửa đổi để giả mạo một lần tắt sạch.

Trên macOS, bằng chứng này bao phủ các danh tính được cung cấp, các tiến trình con cháu được quan sát và các nhóm tiến trình được giữ lại. Người dùng launchd thông thường không có cơ chế cô lập tương đương cgroup: một tiến trình đã tách ra và đổi tiến trình cha mà chưa từng được ghi nhận trong nhóm đó thì không thể được phát hiện một cách đáng tin cậy. Hãy bao gồm các tiến trình con cháu được ghi nhận độc lập và kiểm toán quá trình rút tải; đừng coi một kết quả tìm kiếm tên tiến trình trống là bằng chứng. Các quan sát gốc bằng `ps`, `launchctl`, `sysctl` và `lsof` đều phải thành công.

Hàng rào khởi động của macOS sử dụng `kern.bootsessionuuid`, dùng chung với quá trình kiểm tra vòng đời tiến trình. Chuỗi văn bản `kern.boottime` trước đây có thể bị trôi trong khi cùng một kernel vẫn đang chạy; dấu thời gian thay đổi không bao giờ chứng minh rằng máy đã khởi động lại. Một biên nhận cũ không sạch cần được đối soát tường minh ngay cả khi nội dung văn bản của nó khác. Một kế hoạch mới sẽ ràng buộc UUID hiện tại trong khi vẫn bảo toàn toàn bộ biên nhận gốc và mã băm của nó. Các kế hoạch cũ dựa trên văn bản thời gian khởi động phải được chuẩn bị lại. Các biên nhận cũ thực sự sạch vẫn đủ điều kiện cho quá trình khởi động bình thường. Các danh tính trình ghi log cũ hoặc sai định dạng vẫn ở trạng thái chưa được xác nhận khi PID của chúng còn sống; thông tin chẩn đoán sẽ giải thích sự không chắc chắn này và quá trình khôi phục chỉ tiếp tục sau khi xác định chắc chắn tiến trình gốc đã chết.

Một owner thay thế tương thích sẽ tiêu thụ xác nhận này một lần duy nhất dưới khóa kernel trước khi khởi động các ứng dụng. Linux dùng `flock`; macOS dùng `lockf` gốc của hệ điều hành. Node giữ lại file descriptor đang khóa sau khi helper thoát; khi tiến trình chết, khóa sẽ được giải phóng mà không cần xóa tệp khóa hay tin cậy vào một PID cũ. Một bản ghi tiêu thụ bền vững cũng ngăn việc phát lại khi quá trình công bố xác nhận cuối cùng thất bại. Các bản ghi riêng tư này bảo vệ khỏi các xung đột tranh chấp ngoài ý muốn và quá trình khôi phục bị gián đoạn; chúng không phải là chứng thực bảo mật chống lại một tiến trình khác có cùng filesystem UID.

Một lần khởi động thất bại đòi hỏi một kế hoạch mới và bằng chứng gốc mới. Một runtime cũ hơn không có hợp đồng khôi phục này chỉ có thể được khôi phục sau khi một bản thay thế đã hoàn tất một lần tắt thực sự sạch. Không được hứa hẹn việc khôi phục vô điều kiện về tệp nhị phân cũ sau một sự cố owner khác. Cơ chế tự động tiếp quản các tiến trình mồ côi chưa được triển khai.

Xem [yêu cầu, lần chuyển đổi đầu tiên và khôi phục](./backend-handoff.md).

## Cập nhật runtime cục bộ {#local-runtime-updates}

`omnitron runtime` đảm nhiệm việc xác minh artifact gốc. `omnitron runtime update`
đảm nhiệm quá trình chuyển đổi đã được rà soát cho hệ thống giám sát cục bộ, Console và các stack đã ghi nhận.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron runtime verify <directory>` | Xác minh các tệp đã niêm phong, liên kết, bit thực thi và khả năng tương thích với máy chủ mà không thực thi bản ứng viên |
| `omnitron runtime update prepare <runtime>` | Cài đặt bản ứng viên đã xác minh và ghi nhận bản cài đặt hiện tại, các lựa chọn stack, hạ tầng và kế hoạch khôi phục |
| `omnitron runtime update apply <digest>` | Kiểm tra lại và áp dụng chính xác kế hoạch SHA-256 đó một lần |
| `omnitron runtime update status [digest]` | Đọc biên nhận bền vững ở chế độ ngoại tuyến. Nếu cung cấp digest, lệnh cũng kiểm tra bản ứng viên đã cài đặt. |
| `omnitron runtime update reconcile <digest>` | Chấp nhận bản ứng viên đang phục vụ đã được quan sát đầy đủ mà không dừng, khởi động hay phát lại thao tác nào |
| `omnitron runtime update recover <digest>` | Giải phóng phiên tiếp nhận bị gián đoạn trước khi tắt máy, hoặc khôi phục và kiểm tra bản cài đặt trước đó sau một lần chuyển đổi tiến trình |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Xem trước hoặc tiếp tục các ứng dụng bị hoãn sau khi cập nhật runtime dựa trên digest kế hoạch đã ghi nhận |
| `omnitron runtime update reserve <directory>` | Cấp phát trước container Console ứng viên mà không dừng các dịch vụ đang chạy |
| `omnitron runtime update discard <directory>` | Giải phóng phần đặt trước container Console chưa sử dụng được ghi nhận bởi phiên bản này |

Đặt `OMNITRON_UPDATE_PROGRESS=1` để xuất các sự kiện tiến trình phân tách bằng dòng mới ra
stderr trong quá trình chạy `omnitron --json runtime update`. Đối với phạm vi phát triển không thay đổi
trong một checkout Omnitron sạch, `pnpm exec xec update local-auto --status`
kiểm tra biên nhận hiện tại và `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
xem trước hoặc áp dụng commit đạt chuẩn tiếp theo thông qua `local-sync` (chờ
các worktree consumer đã đăng ký đang có thay đổi chưa commit trở nên sạch trước khi chuẩn bị một lần khởi chạy cục bộ được ghim, tái sử dụng runtime đã cài đặt được xác minh và kế hoạch đã chuẩn bị khớp
từ lần chạy `--dry-run` trước đó khi không có gì thay đổi, và — khi một stack `scopedReview` đã được chấp nhận
tiến tới một commit sạch mới — xác minh bàn giao `stack-reattest` được chấp nhận độc lập cho chính xác commit đó và thao tác dừng/khởi động bảo toàn mới nhất thông qua `omnitron --json sdk status --project-dir <root> --stack <stack>`
trước khi chuẩn bị và một lần nữa trước khi kích hoạt, trong khi vẫn chặn các thay đổi chưa commit
hoặc các lần khởi động lại chưa được phê duyệt). Đặt
`OMNITRON_DEV_BUILD_ENV` để cho phép thêm các biến môi trường trình biên dịch
trong các bản dựng cục bộ có thể tái sử dụng.

Để xem tiến trình trong khi cập nhật cục bộ, hãy chạy `omnitron runtime update status`.
Các agent có thể dùng `omnitron --json runtime update status --journal`
để đọc biên nhận ngay cả khi daemon ngừng hoạt động hoặc bản ứng viên không khả dụng.
`receipt.phaseEnteredAt` ghi lại thời điểm đầu tiên trình cập nhật bước vào từng giai đoạn.
Để lấy đường dẫn thực thi đã xác minh, hãy truy vấn `omnitron --json runtime update status <digest>`.

Chạy Xec từ một checkout Omnitron sạch để chuẩn bị bản cập nhật.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Hãy rà soát phạm vi trả về, các điều kiện sẵn sàng và các giới hạn khôi phục trước khi
áp dụng. `pnpm exec xec update local-sync --review <digest>` thực hiện quá trình
chuyển đổi và có thể khởi động lại các ứng dụng được liệt kê. Kiểm tra
`pnpm exec xec update local-sync --status` sau khi nhận phản hồi bị gián đoạn; không
lặp lại một thao tác không chắc chắn. Nếu bản ứng viên đã phục vụ đúng trạng thái
được rà soát, hãy dùng `pnpm exec xec update local-sync --review <digest> --reconcile`.
Để khôi phục, sử dụng `pnpm exec xec update local-sync --review <digest> --rollback`.
Thư mục cache phải là thư mục riêng tư của người dùng hiện tại. Xec tái sử dụng một runtime
đã xác minh cho cùng một commit và trình tạo Node gốc; một checkout đã thay đổi yêu cầu
một lần chuẩn bị mới. Trong checkout phát triển, nó cũng phát hiện bản dựng phát hành
cục bộ đã hoàn tất cho chính xác commit, nền tảng, kiến trúc và phiên bản Node đó.
Các byte được xác minh cục bộ trước khi sử dụng, mà không cần bản dựng khác, bản sao lưu trữ hay
yêu cầu CI. Một artifact được chọn không hợp lệ sẽ thất bại xác minh thay vì âm thầm
quay về một bản dựng khác. Bước chuẩn bị không kích hoạt runtime.

**Từ Omnitron 0.4.13:** quá trình chuẩn bị trên máy chủ giữ lại bằng chứng hệ thống tệp cục bộ theo tiến trình của mục tiêu đã xác minh. Việc tái sử dụng kiểm tra danh tính, quyền hạn,
quyền sở hữu và thời gian thay đổi của từng mục mà không đọc lại cùng nội dung đó. Một tệp,
liên kết hoặc manifest bị thay đổi sẽ làm mất hiệu lực bằng chứng đó; việc khôi phục lại các byte cũ cũng không thể làm nó có hiệu lực trở lại.
Một tiến trình mới hoặc một bản sao riêng biệt sẽ xác minh độc lập. Một đường dẫn đã tuần tự hóa và
SHA-256 không bao giờ cho phép bỏ qua bước xác minh.

Quá trình đóng gói sao chép tối đa bốn gói độc lập cùng lúc. Quá trình cài đặt đẩy ghi
tối đa 16 tệp thông thường cùng lúc, sau đó mới đến các thư mục sau các phần tử con của chúng. Mỗi
giai đoạn đều chờ I/O đã tiếp nhận của mình hoàn tất trước khi trả về lỗi, và quá trình cài đặt
chỉ phát hành sau khi xác minh và tính bền vững thành công. Các giới hạn này giúp giảm
công việc tuần tự mà không làm thay đổi cơ chế sao lưu, trạng thái đang chạy hoặc điều kiện tiếp nhận rollback.

Trong các bản dựng kho lưu trữ Omnitron có chứa `1ffcb13c`, `local-stage` trả về
biên nhận cài đặt ngay khi runtime đã niêm phong được cài đặt. `local-sync`
trả về kế hoạch đã chuẩn bị để rà soát. Một tiến trình riêng biệt sẽ thu hồi thư mục dựng
tạm thời. Hãy giữ nguyên cùng giá trị `OMNITRON_DEV_CACHE` khi kiểm tra việc dọn dẹp.

Chạy `pnpm exec xec update local-cleanup --status` để xem từng workspace đã đăng ký,
lần thử xóa gần nhất của nó, mọi lỗi phát sinh và trạng thái worker dọn dẹp `automatic` sau khi chấp nhận
từ `$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, cũng được hiển thị dưới dạng `cleanup` trong
`xec update local-sync --status` và `xec update local-auto --status`;
việc thu hồi tự động chỉ giải phóng các tham chiếu vai trò lỗi thời trong
`runtime/local-updates/` qua một chuỗi bàn giao chủ sở hữu đã được chấp nhận không đứt quãng), hoặc
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
để kiểm tra và thu hồi các runtime đã cài đặt không còn được tham chiếu bên dưới
`$OMNITRON_HOME/runtime/releases/` (bảo vệ 5 phiên bản mới nhất, các cây thư mục được chạm tới gần đây,
và các tham chiếu đang hoạt động/rollback/Docker, báo cáo các lý do giữ lại có cấu trúc
dưới `policy` / `reasons`, đồng thời thu hồi các tham chiếu Console đã bị thay thế
sau khi xác minh). Sau khi bị gián đoạn, chạy
`pnpm exec xec update local-cleanup` để tiếp tục. Các commit cục bộ sạch sẽ tái sử dụng một
cây `node_modules` đóng băng đã xác minh bên dưới `.runtime-build.lock` (hoạt động xuyên suốt
các checkout `pnpm exec` độc lập, làm mới các phiên bản patch trên các dependency workspace đã xác minh
mà không cần cài đặt lại toàn bộ, báo cáo thời gian cài đặt đã trôi qua
và các nhóm đầu vào cache đã thay đổi tách biệt với phần xác minh, tái sử dụng các liên kết workspace
đã niêm phong cho một subpath export bổ sung đơn lẻ dưới chế độ lồng nghiêm ngặt
`verifyDepsBeforeRun=error`, báo lỗi nhanh trước khi đọc payload khi phát hiện liên kết bị thiếu
hoặc hard link bên ngoài, và đọc các bản nhân bản APFS theo thứ tự ghi của store trên macOS),
và các kiểm tra dung lượng dựng tự động phát hiện các ổ đĩa backing từ ảnh đĩa trên macOS
(nâng mức sàn dung lượng 1/64, giới hạn trong khoảng 1–8 GiB, bằng
`OMNITRON_DEV_CACHE_RESERVE_MIB`). Các lệnh con cập nhật hỗ trợ của Xec cũng
bao gồm `xec update revalidate`, `xec update reattest`, `xec update deploy`
(hỗ trợ cả chính sách systemd của Linux và trình quản lý người dùng `kind: 'user'`),
`xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(niêm phong một lần chuẩn bị trực tiếp chưa được xác nhận thông qua một operator độc lập đã xác minh),
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`
(gia hạn một lần lựa chọn khởi chạy stack được bảo toàn đã niêm phong thông qua một operator gia hạn độc lập),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(thu hồi một mục nhật ký `pending: 'prepare'` cũ sau khi cài đặt trực tiếp đã được chấp nhận
hoặc di dời lịch sử đã được xác minh; không bao giờ áp dụng cho một lần apply không chắc chắn),
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
(tách biệt việc tải xuống bản lưu trữ khỏi các khóa đọc và tái sử dụng tệp ZIP GitHub Actions riêng tư đã xác minh sau một lần truyền thất bại),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(tạo một Pipeline chỉ đọc đo lường mức sử dụng đĩa Linux đã cấp phát; `capacity`
xuất báo cáo dung lượng `df` và inode chỉ đọc cho `/` và `/home` mà không
quét cây tệp),
`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`
(đăng ký một bản lưu trữ trình quản lý người dùng đã xác minh dưới `$OMNITRON_HOME/user-pair-operators/<review>`
với tùy chọn tái sử dụng tệp ZIP cục bộ; ghi tiến trình tải xuống ra `stderr` và kết quả JSON
ra `stdout`),
`xec publish-initial-runtime <commit> (--previous <commit> --work <dir> | --source <dir> --artifact <sha256>) --reader-artifact <sha256> --linux-fs <tgz>`
(đạt chuẩn/tiếp tục hoặc nhập một bản phân phối cài đặt ban đầu Linux x64 `v24.10.0` đã xác minh
với `@xec-sh/linux-fs` được ghim ở phiên bản `0.13.10` vào
`$OMNITRON_HOME/initial-node-catalog/<artifact>` cho mục **Install Omnitron** trên Console),
và `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(tiếp tục quá trình chuẩn bị phát hành GitHub bị gián đoạn với các lần tải xuống theo dải giới hạn).
Worker kiểm tra danh tính của thư mục
và khóa dựng trước khi xóa. Runtime đã cài đặt và biên nhận cập nhật
vẫn khả dụng trong suốt quá trình dọn dẹp.

Bước chuẩn bị là chỉ đọc đối với các công việc đang chạy. Kế hoạch của nó nêu rõ chính xác các lần thử sao lưu
thuộc sở hữu cục bộ mà việc áp dụng bản cập nhật có thể hủy bỏ. Các thao tác khôi phục,
kết quả không xác định và các thao tác chưa được xác nhận quyền sở hữu cục bộ vẫn chặn
quyền tiếp nhận; chúng không bao giờ được coi là đã hủy thành công.

Trạng thái sức khỏe của ứng dụng đã chuẩn bị vẫn là ngưỡng chấp nhận tối thiểu xuyên suốt quá trình xác minh cuối cùng. Khi chạy `apply`, tình trạng sức khỏe kém hơn sẽ bị từ chối trước khi tiếp nhận hoặc thay đổi tiến trình; kế hoạch đã được rà soát không bị thay thế bằng một đường cơ sở yếu hơn. Riêng sự cải thiện vẫn giữ nguyên digest. Các thay đổi khác, bao gồm thế hệ ứng dụng, cấu hình, vai trò và hạ tầng, vẫn yêu cầu các bước kiểm tra hiện có.
Bản xem trước hạ tầng khởi động nguội xác thực các thế hệ gateway được giữ lại từ bản checkout dự án và gắn nhãn các trường hợp từ chối bằng các mã `issue` định kiểu
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), nhờ đó một dịch vụ ngang hàng không khỏe mạnh hoặc chưa được xác minh sẽ được báo cáo tách biệt với chính gateway (và `probe-pending` trên một phân bổ đang chạy không đổi có thể ổn định trong thời hạn quan sát sau khởi động).
Điều này không làm cho việc luân chuyển worker tương thích với kế hoạch trước đó. Xem
[ranh giới triển khai và kích hoạt](./backend-handoff.md#choose-the-update-mechanism).

Snapshot khởi động lại riêng tư vẫn giữ nguyên toàn bộ digest toàn vẹn của nó. Việc so sánh ý định khởi động lại chỉ loại trừ dấu thời gian `loadedAt` của dự án, do đó việc tải lại các định nghĩa giống hệt nhau sẽ không làm mất hiệu lực của kế hoạch. Cấu hình, thứ tự khởi chạy, môi trường, lựa chọn bản phát hành và danh tính chủ sở hữu/kiểm kê vẫn được ràng buộc.

Quá trình nghiệm thu cuối cùng quan sát các vai trò, ứng dụng, sức khỏe, theo dõi mã nguồn, các định nghĩa khởi chạy được giữ lại, Console và các container gốc trong cùng một giới hạn thời gian 15 phút. Một quan sát khởi động hoặc sẵn sàng đang chờ xử lý tường minh có thể ổn định trong hạn mức đó. Ý định bị thay đổi hoặc quyền sở hữu bên ngoài sẽ bị từ chối ngay lập tức. Việc mất lượt đọc hoặc hết hạn quan sát sẽ ghi nhận `recovery-required` mà không tự động loại bỏ một ứng viên có khả năng đang khỏe mạnh. Hãy kiểm tra biên nhận và đối soát toàn bộ trạng thái phục vụ, hoặc yêu cầu khôi phục; không thao tác nào lặp lại một lần khởi động chưa chắc chắn.

Một CLI được build với `af43c7e3` sẽ báo cáo hạn mức đã hết hạn trong `details.timeoutMs`.
Khi một phân hệ cung cấp quan sát đang chờ xử lý, `details.lastObservation` sẽ xác định giai đoạn, lý do và mọi PID được báo cáo. Lý do tương tự xuất hiện trong `receipt.error` khi bạn kiểm tra bản cập nhật ngoại tuyến. Một quan sát `console` có thể xác định việc phát hành Console đang chờ xử lý. Một quan sát `applications` có thể nêu tên ứng dụng đang chờ thế hệ tiến trình mới.

Việc áp dụng digest đã rà soát trước tiên sẽ ghi nhận `draining`. Trong các bản build có chứa `d52ccdde`, một kế hoạch có `consolePublication` sẽ cấp phát container nginx mới trong khi Console và các ứng dụng hiện tại vẫn đang phục vụ. ID gốc, cổng, cấu hình và bản build được gắn kết của nó phải khớp với kế hoạch. Biên nhận ghi lại thời điểm bắt đầu và kết thúc cấp phát trong `consoleAllocation.target`. Khi Console cũ giải phóng địa chỉ của mình, bộ điều khiển sẽ khởi động chính container đó và đọc dấu bản build của nó qua HTTP. Phản hồi Docker bị mất sẽ được đối soát dựa trên ID đã ghi nhận.

Trên một phiên bản macOS chạy `d52ccdde`, launchd có thể hoàn tất việc dừng dịch vụ trong khi container nginx ban đầu của nó vẫn giữ tên và cổng của Console. Trong trường hợp đó, bản cập nhật báo cáo `The canonical Console belongs to another
allocation` và tạm giữ việc khởi động ứng dụng. Lỗi tương tự cũng có thể chặn quá trình khôi phục trên bản build này. Hãy kiểm tra ID ban đầu trong `plan.consolePublication.containerId`, biên nhận cấp phát và bản build đang được phục vụ qua HTTP trước khi lên lịch khôi phục có sự hỗ trợ của người vận hành. Giữ nguyên container hiện có và cấu hình của nó cho đến khi danh tính đang phục vụ được xác lập.

Trình điều phối được build với `d1068168` xác minh container nào đang giữ tên công khai sau khi tắt có giám sát. Nó giải phóng tiền nhiệm đã rà soát theo đầy đủ Docker ID của nó trước khi khởi động bộ điều khiển đã chọn. Nếu Docker làm mất phản hồi, quá trình khôi phục sẽ quan sát ID đó bằng chính biên nhận loại bỏ đó. Một container khác ở tên công khai sẽ chặn thao tác này. Việc kiểm tra lại một phân bổ đã sẵn sàng vẫn giữ nguyên thời điểm lần đầu tiên nó trở nên sẵn sàng.

Khi tiếp nhận, bộ điều khiển tạm dừng các bản sao lưu mới và có thể hủy các lượt thử chưa hoàn tất được liệt kê trong kế hoạch. Một lượt thử đã hoàn tất trước đó sẽ được ghi nhận quan sát mà không chạy lại. Sau đó, bộ điều khiển yêu cầu một chứng chỉ khôi phục mới và ý định khởi động lại không thay đổi trước khi dừng bất kỳ tiến trình nào. Một lượt sao lưu mới hoặc bản sửa đổi đang hoạt động bị thay đổi đều yêu cầu một lần rà soát mới. Bộ điều khiển đang phục vụ công bố `runtimeRestartAdmissionProtocol: 1` cho hợp đồng tiếp nhận này.

Trạng thái tạm dừng được duy trì qua quá trình thay thế backend: bộ điều khiển mới đọc cùng một biên nhận cập nhật gốc trước khi khôi phục lịch trình và cho phép các tác vụ sao lưu. Các lịch trình đã lưu sẽ tiếp tục sau khi trạng thái `accepted`, `rolled-back` hoặc `aborted` được lưu bền vững, ngay cả khi phản hồi CLI bị mất. Trong khi bị giữ, một trình quan sát theo phạm vi duy nhất sẽ kiểm tra lại biên nhận sau một giây. Nó không bao giờ xóa các yêu cầu sao lưu không xác định hoặc viết lại lịch trình của người vận hành. `omnitron backup schedules` báo cáo trạng thái tạm dừng; trường `admission` dạng JSON của nó bao gồm digest/pha cập nhật hoặc lý do `unconfirmed` nếu bằng chứng bị thiếu hoặc không hợp lệ.

Nếu việc tiếp nhận thất bại trước khi tắt, bản cập nhật tự giải phóng trạng thái tạm dừng của mình và ghi nhận `aborted`; các ứng dụng tiếp tục chạy mà không cần khởi động lại để hoàn tác. Một xác nhận giải phóng bị mất sẽ để lại trạng thái `draining` trong biên nhận. Việc khôi phục pha đó chỉ giải phóng lượt tiếp nhận của chính kế hoạch đó, mà không dừng hay khôi phục ứng dụng. `omnitron backend status` tiếp tục báo cáo mọi hoạt động và các yếu tố chặn khôi phục.

Backend hoàn tác cũng phải hỗ trợ khởi động stack đã được rà soát, trừ khi mọi stack đã có sẵn bản rà soát bảo toàn hạ tầng chính xác được lưu lại. Việc cài đặt một ứng viên mới không bổ sung khả năng này cho runtime trước đó. Đối với bản cài đặt cũ hơn, trước tiên hãy kiểm tra quá trình chuyển đổi chỉ dành cho backend bằng lệnh
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Sau khi quá trình chuyển đổi đó được rà soát và kích hoạt, hãy chuẩn bị lại `local-sync`.
Bước chỉ dành cho backend bảo toàn chủ sở hữu và các ứng dụng; kế hoạch cục bộ tiếp theo sẽ bao gồm việc khởi động lại chúng và giữ lại backend đã nâng cấp để hoàn tác chủ sở hữu.
Xem [bàn giao backend](./backend-handoff.md) để biết phạm vi và hợp đồng khôi phục của nó.

Các trình xác minh theo lập trình import `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` hoặc
`runtimeDigestRecord` từ `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` trả về một hàm kiểm tra `assertUnchanged()` cho một snapshot hệ thống tệp đã được xác minh (`RuntimeArtifact`) và chấp nhận một callback tùy chọn `readDetails` được thực thi giữa bước xác minh digest và bước kiểm tra độ mới một lượt cuối cùng. Một snapshot đã thay đổi sẽ làm mất hiệu lực của bằng chứng; đây không phải là quyền lâu dài để thực thi hoặc kích hoạt.

## Theo dõi một lần triển khai {#trace-a-deployment}

Mở **Projects → Deployments** và chọn stack mục tiêu. Đối chiếu ID bản phát hành và bên nhận với thao tác bạn đang theo dõi. Một lần truyền tải hoàn tất chỉ xác nhận việc đã gửi tới nơi. Hãy kiểm tra quá trình khởi chạy và sức khỏe của từng thế hệ trước khi đóng cửa sổ.

| Giai đoạn | Lệnh và bằng chứng |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` ghi một định nghĩa Pipeline cho đơn vị phát hành đã chọn cùng các commit dự án và framework đã ghim. Rà soát tệp đầu ra trước khi lưu. |
| Kiểm tra | `omnitron pipeline show <id>` đọc một định nghĩa đã lưu, bao gồm cả các giá trị môi trường. Giữ bí mật đầu ra này. Sử dụng `omnitron pipeline status <runId>` cho một lần thực thi. |
| Xác minh bản sao khôi phục | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` xác minh bản sao PostgreSQL và MinIO đã dừng trên các node đã đăng ký. |
| Diễn tập di trú | `omnitron stack prepare-rehearsal <project> <stack> <release>` sử dụng lần chạy xác minh vật lý. Sau đó `omnitron stack rehearse-migrations <project> <stack> <release>` chạy registry ứng dụng đã rà soát trên bản sao riêng tư đó. |
| Kiểm thử quay lui sau khi ghi | `omnitron stack plan-recovery <project> <stack> <release>` tạo ra một định nghĩa gắn với bản phát hành quay lui, commit thăm dò và node QA. Bước QA của nó chạy `omnitron pipeline qualify-recovery` với trình xác minh và đầu vào đã ghim. |
| Kiểm tra tiếp nhận | `omnitron stack check-release <project> <stack> <release>` báo cáo xem mục tiêu có chấp nhận bản phát hành này hay không. Rà soát các yếu tố chặn trước khi dừng bất kỳ thứ gì. |

### Khôi phục phản hồi bị mất {#recover-a-lost-reply}

Trước tiên hãy kiểm tra lần chạy ban đầu bằng `omnitron pipeline reconcile <runId>`. Việc đối soát sẽ đọc các biên nhận. Chỉ riêng việc thiếu phản hồi không thể cho bạn biết bên nhận đã hành động hay chưa.

- Đối với một bản phát hành đã chọn, **xác nhận các thế hệ đang chạy** bằng `omnitron stack confirm-start <project> <stack>`. Cung cấp `--release`, digest `--manifest` và `--node-id` ban đầu. Thao tác này kiểm tra các ứng dụng đang chạy mà không khởi chạy thêm bản sao nào khác.
- Đối với việc dừng toàn bộ, **xác nhận thao tác ban đầu** bằng `omnitron stack confirm-stop <project> <stack>`. Đối chiếu `--operation`, `--source-node` và `--source-host` khớp với lần dừng đã rà soát.
- Đối với một bản cập nhật cục bộ bị gián đoạn, `omnitron runtime update resume-apps <digest> <project> <stack>` xem trước các ứng dụng bị bỏ qua sau khi một điều kiện tiên quyết thất bại. Hãy xác minh danh sách được đề xuất trước khi cung cấp `--review`.

### Kiểm tra một cài đặt bị gián đoạn {#inspect-an-interrupted-installation}

Đối với một giai đoạn thụ động bị gián đoạn, hãy sử dụng `omnitron fleet rollout inspect-stage-fence <node>` với một trình kiểm tra đủ điều kiện. Lệnh quản trị viên Linux tương ứng là `omnitron service inspect-stage-fence`. Hãy lưu giữ quan sát và xác minh bằng chứng máy chủ cũng như khởi động lại trước khi sử dụng `omnitron fleet rollout recover-stage-fence` hoặc lệnh cục bộ tương ứng `omnitron service recover-stage-fence`.

`omnitron service recover-installation` rà soát một trình cài đặt đã ngừng hoạt động và hợp đồng thuê (lease) của nó. Chỉ thu hồi hợp đồng thuê đã được rà soát trên phiên bản đã đăng ký. Bước nội bộ `omnitron fleet retain-bundles` thuộc về quy trình làm việc được quản lý. Hãy lưu giữ biên nhận của nó cùng với lần chạy.

## Vòng đời daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Khởi chạy daemon ở chế độ nền. Tự động phát hiện `omnitron.config.ts` tại thư mục làm việc hiện tại hoặc bất kỳ thư mục cha nào.

| Tùy chọn                     | Tác dụng                                                               |
| ---------------------------- | ---------------------------------------------------------------------- |
| `-c, --config <path>`        | Đường dẫn tường minh đến `omnitron.config.ts`                          |
| `-p, --project <name>`       | Tên dự án ban đầu (mặc định: tự động phát hiện từ CWD)                 |
| `-f, --foreground`           | Chạy daemon gắn trực tiếp với terminal hoặc supervisor                 |
| `--no-infra`                 | Bỏ qua bước cấp phát hạ tầng Docker                                    |
| `--no-watch`                 | Tắt theo dõi tệp trên toàn daemon                                      |
| `--master`                   | Lần chạy đầu: cấu hình làm master trong một cluster                    |
| `--slave [host:port]`        | Lần chạy đầu: cấu hình làm slave; tùy chọn địa chỉ master              |
| `--webapp` / `--no-webapp`   | Bật/tắt tự động khởi chạy giao diện Console UI                         |

Khởi chạy ở chế độ tiền cảnh (foreground) trả quyền điều khiển về cho vòng đời daemon, không trả về cho trình xử lý thoát của CLI. Tiến trình tiếp tục phục vụ RPC sau khi khởi tạo; Titan đảm nhiệm việc tắt tiến trình. Nếu daemon đang chạy, một lệnh `up --foreground` khác sẽ báo cáo trạng thái đó và kết thúc mà không khởi chạy bộ điều khiển thứ hai.

### `omnitron down` {#omnitron-down}

Dừng daemon — dừng nhẹ nhàng mọi dự án, stack và container hạ tầng được quản lý thuộc bản cài đặt độc lập này. Chỉ xuất đầu ra dạng văn bản (từ chối `--json` và `OMNITRON_OUTPUT=json` với mã thoát `2` trước khi bắt đầu) và trả về mã thoát khác 0 nếu việc tắt thất bại hoặc không thể kết nối đến daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Kiểm tra tính sẵn sàng của công cụ build, năng lực builder đã cấu hình, các tác vụ đang chạy và đang chờ trong hàng đợi, cũng như hỗ trợ phát hành qua shared-store. Hỗ trợ `--json` cho CI hoặc các cổng kiểm soát pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Liệt kê các tác vụ build của controller, có thể giới hạn theo một `[project]` đã đăng ký. Hỗ trợ `--json` cho agent hoặc các client CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Đọc thông tin một tác vụ build đơn lẻ theo ID, bao gồm các gate, tiến độ và lỗi gần nhất. Truyền `--follow` để theo dõi quá trình chuyển pha cho đến khi tác vụ hoàn tất; hỗ trợ `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Hủy một tác vụ build đang chờ hoặc đang thực thi theo ID mà không làm ảnh hưởng đến các slot đang được giữ bởi những dự án khác. Hỗ trợ `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Đọc quyết định chấp nhận triển khai cho một stack cục bộ hoặc từ xa bằng cùng phương thức chỉ đọc như hộp thoại triển khai trên Console. Hỗ trợ `--json` và trả về mã thoát khác 0 nếu bị từ chối.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: rà soát việc khởi động lại ứng dụng trên cùng owner và các container được giữ lại |
| `--add-application <name>` | Dùng cùng `--infrastructure preserve`, rà soát việc thêm một ứng dụng độc lập (không có phụ thuộc khởi động hoặc migration) trên bên nhận hỗ trợ `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Dùng cùng `--infrastructure preserve`, rà soát việc quay lui từ một lần mở rộng ứng dụng đơn lẻ (truyền bản rà soát kết quả vào `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Kiểm tra lại một nguồn thay thế đã chuẩn bị chính xác |
| `--recovery-release <id>` | Rà soát một bản phát hành quay lui đã đủ điều kiện ghi trên schema đã migrate |
| `--recovery-run <uuid>` | ID lượt chạy kiểm định gốc (native qualification run) cho bản phát hành khôi phục |
| `--recovery-probe <commit>` | Mã commit Git đầy đủ của probe khôi phục ứng dụng đã được kiểm định |
| `--first-write` | Kiểm tra các ứng dụng được giám sát và quyền chấp nhận ghi lần đầu cho một migration bổ sung |
| `--verify-run <uuid>` | Đọc lại một bản sao vật lý đã đóng gốc trong quá trình kiểm tra ghi lần đầu |

### `omnitron ping` {#omnitron-ping}

Kiểm tra xem daemon có phản hồi trên socket của nó hay không. Mã thoát `0` nghĩa là có thể kết nối; khác 0 nghĩa là daemon đang tắt hoặc không thể truy cập. Chỉ xuất đầu ra dạng văn bản (từ chối `--json` và `OMNITRON_OUTPUT=json` với mã thoát `2`; dùng `omnitron --json status` hoặc `omnitron --json health` để kiểm tra trạng thái hoạt động có cấu trúc).

### `omnitron kill` {#omnitron-kill}

Buộc dừng tiến trình daemon cục bộ khi `omnitron down` không phản hồi. Không thực hiện rút tải (draining) ứng dụng nhẹ nhàng; hãy kiểm tra các tiến trình đang chạy và biên nhận của owner sau đó.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Đăng ký các tiến trình của nền tảng với hệ điều hành. Ở chế độ thường trú (resident mode), owner giữ cho các ứng dụng tiếp tục chạy trong khi guardian độc lập giám sát backend. Ở chế độ gắn kết (coupled mode), daemon cũng sở hữu các tiến trình ứng dụng, nên sự cố ở daemon có thể làm gián đoạn chúng. Giám sát ở cấp hệ điều hành và giám sát ứng dụng có các trách nhiệm tách biệt nhau.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron service install` | Đăng ký giám sát cấp hệ điều hành; chế độ thường trú yêu cầu backend và owner phải đang dừng |
| `omnitron service install --prepare` | Chuẩn bị các định nghĩa dịch vụ owner/backend độc lập mà không dừng tiến trình |
| `omnitron service install --prepare --owner-runtime <sha256>` | Chuẩn bị một phiên bản owner đã cài đặt tách biệt với guardian/backend được chọn |
| `omnitron service initialize-system-slave [review] [--check]` | Kiểm tra (`--check`) hoặc chỉ khởi tạo chính sách slave thường trú (`config.json` với `executionHost.enabled: true`) trên một bản cài đặt Linux trống khi cả trình quản lý systemd hệ thống và người dùng đều báo vắng mặt cả hai vai trò |
| `omnitron service publish-initial-system-plan [review] [--check]` | Kiểm tra (`--check`) hoặc phát hành bản ghi giám sát thường trú riêng tư đầu tiên (`supervision.json` và `execution/`) trên một bản cài đặt Linux trống sau lệnh `service install --scope system --prepare` |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | Lệnh dành cho quản trị viên root (trong môi trường sạch không có `OMNITRON_HOME`, `NODE_OPTIONS` hoặc `NODE_PATH`) để rà soát, cài đặt hoặc quan sát cặp unit `/etc/systemd/system` đầu tiên đang dừng; trả về mã thoát `1` khi ở trạng thái `partial` |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Tài khoản dịch vụ Linux chuyên trách phát hành bản ghi giám sát đã kiểm tra của mình và giữ lại bản ghi tiền nhiệm. |
| `omnitron service system-pair <action>` | Quản trị viên máy chủ rà soát, cài đặt hoặc khởi động cặp systemd chuyên trách. Thao tác cài đặt và khởi động yêu cầu bản rà soát khớp chính xác. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Đọc cả hai bản xem trước runtime được giữ lại dưới danh tính dịch vụ Linux chuyên trách. |
| `omnitron service system-transition <operation>` | Giám sát quá trình chuyển đổi cặp systemd đã được rà soát (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`, `retire`); `--recovery-review` nhận mã SHA-256 của tệp `prepared.json` trước đó khi thay thế một direct operator không tương thích bị từ chối, và `--retention <hex>` điều khiển `retire` để gỡ bỏ runtime đã bị thay thế sau một bản cập nhật nguội được xác nhận (lệnh ẩn `omnitron service system-seal` niêm phong một bản chuẩn bị trực tiếp chưa được xác nhận; lệnh ẩn `omnitron service system-revalidate` gia hạn hoặc quan sát một lần lựa chọn khởi chạy stack được bảo toàn đã niêm phong). |
| `omnitron service receiver-completion --request <base64url>` | Hoàn tất một bản cài đặt bộ nhận thụ động chưa được giải quyết từ nguồn đã xác minh được giữ lại thông qua trình kiểm tra độc lập mà không cần phát lại quá trình tải lên. |
| `omnitron service receiver-retention --request <base64url>` | Chỉ loại bỏ phần `source/` và `runtime.tgz` trùng lặp đã xác minh từ giai đoạn bộ nhận thụ động trước đó sau một lần cài đặt kế tiếp thông thường. |
| `omnitron service user-enrollment --request <input>` | Kiểm tra đăng ký user-manager trên Linux ở chế độ chỉ đọc (bắt buộc `--json`; không phát hành thử thách lease hay thực hiện thay đổi). |
| `omnitron service user-operator <operation> --review <digest>` | Tiếp nhận hoặc kiểm tra một operator user-manager trên Linux đã đạt chuẩn và đang không hoạt động (`inbox`, `place`, `inspect`) theo Fleet lease đang hiệu lực. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Chuẩn bị một đề xuất user-manager trên Linux theo Fleet lease đang hiệu lực mà không thực hiện bất kỳ thay đổi nào. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Gắn kết một operator đã xác minh và kế hoạch người dùng Fleet trên máy chủ đã đăng ký (hoặc kiểm tra phê duyệt đang lưu giữ). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Thực thi một lần (`execute`) hoặc quan sát (`observe`) chính xác lệnh user-manager đã được phê duyệt theo Fleet lease đang hiệu lực (lệnh ẩn `omnitron service user-pair-maintenance --selector <hex>` xử lý các trạng thái giữ cổng đã rà soát; lệnh ẩn `omnitron service user-pair-retention --request <hex>` loại bỏ runtime phạm vi người dùng Linux đã bị thay thế sau một bản cập nhật nguội được xác nhận). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Kiểm tra hoặc khôi phục một hàng rào dàn dựng thụ động kế thừa trong quá trình chuyển đổi phân phối hệ thống Linux |
| `omnitron service recover-installation` | Kiểm tra hoặc khôi phục một lần cài đặt dịch vụ hệ điều hành bị gián đoạn |
| `omnitron service uninstall` | Dừng daemon đang được giám sát và gỡ bỏ dịch vụ |
| `omnitron service status` | Cho biết hệ điều hành có đang giám sát hay không và thông tin báo cáo từ hệ điều hành |

Quá trình chuẩn bị mặc định gán cả hai vai trò cho runtime đã niêm phong được chọn. `--owner-runtime` chọn một owner khác đã được cài đặt và xác minh thông qua mã SHA-256 đầy đủ của nó. Tệp thực thi gốc và các năng lực được khai báo của owner đó phải đáp ứng yêu cầu của backend đã chọn. Hãy cài đặt với cùng mã băm owner, mã băm backend đã chọn và phạm vi dịch vụ sau khi tắt máy đã được rà soát. Lặp lại `service install --prepare` trong khi đang dừng để rà soát các vai trò đã cài đặt khác nhau. Kế hoạch đã lưu vẫn phải thuộc cùng một thực thể, thư mục thực thi, phạm vi và các dịch vụ gốc; môi trường riêng tư đã xác thực của nó được bảo toàn nguyên vẹn, bao gồm cả các bí mật không có mặt trong shell hiện tại. Các bản ghi đã lưu không hợp lệ sẽ từ chối quá trình chuẩn bị. Quá trình cài đặt duy trì đối khớp vai trò nghiêm ngặt dưới khóa thao tác runtime và yêu cầu các tiến trình đã dừng cùng các dịch vụ gốc đang ở trạng thái tĩnh; chỉ thiếu PID thôi là chưa đủ. Lệnh này không tự động dừng dịch vụ, không chọn phương án dự phòng và không tự nâng cấp năng lực của owner cũ. Các bản cập nhật chỉ dành cho backend sử dụng `backend upgrade` và giữ nguyên owner hiện tại.

| Nền tảng | Phạm vi (`--scope user\|system`) | Tệp được ghi |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (mặc định cho master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ thường trú) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ thường trú) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ thường trú) |
| Linux | `system` (mặc định cho slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ thường trú) |

**Cơ chế khởi động lại chỉ kích hoạt khi gặp sự cố**, vì vậy `up` và `down` vẫn giữ nguyên ý nghĩa ban đầu. Một lệnh `omnitron down` nhẹ nhàng thoát với mã 0 và giữ nguyên trạng thái dừng; sự cố sập tiến trình hoặc tín hiệu `SIGKILL` thoát bất thường và sẽ được khởi chạy lại (`KeepAlive={SuccessfulExit:false}` trên launchd, `Restart=on-failure` trên systemd). Việc cài đặt dịch vụ không làm mất đi khả năng sử dụng `down` của bạn.

Ở chế độ gắn kết, supervisor chạy chính tệp `daemon-entry.js` mà `omnitron up` fork ra — một luồng mã daemon duy nhất với hai trình khởi chạy — và điểm vào đó giữ một cơ chế bảo vệ PID đơn thực thể (single-instance pid guard), nên cả hai không bao giờ có thể cùng lúc gắn kết (bind).

## SDK phát triển {#development-sdk}

Từ Omnitron 0.4.9, việc khởi chạy hoặc khởi động lại một ứng dụng mã nguồn sẽ làm mới
các esbuild context hiện có trước khi khởi chạy. Một bản cài đặt gói đã được sửa chữa sẽ được
phân giải lại ngay cả khi các tệp mã nguồn của ứng dụng không thay đổi. CLI và RPC
chỉ báo cáo thành công đối với các ứng dụng đã được xác nhận trực tuyến; hãy kiểm tra quá trình khởi chạy bị lỗi hoặc
đang diễn ra trước khi thử lại.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron sdk init` | Chuẩn bị pnpm hook cho workspace của consumer và lockfile phân phối |
| `omnitron sdk dev [checkout]` | Chọn một SDK cục bộ và theo dõi nó; `--stack <name>` bật tính năng làm mới các ứng dụng cục bộ đang được theo dõi; `--reuse-only <digest>` tái sử dụng một bản dựng đã xác minh mà không dựng lại |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Dựng SDK, khởi động một working tree cục bộ đang dừng trên hạ tầng đã được rà soát và tiếp tục theo dõi. Thêm `--no-watch` để chạy một lần. |
| `omnitron sdk status [--stack <name>] [--explain]` | Xác minh các import và hiển thị nguồn đang hoạt động. Đối với một stack, so sánh các đầu ra SDK và các thế hệ owner hiện tại của nó với các biên nhận làm mới đã ghi lại. `--explain` chạy chẩn đoán ngoại tuyến đối với siêu dữ liệu registry cục bộ, bản sửa đổi/cây checkout, lockfile/đầu vào, các phiên bản SDK đã phân giải và `previous.identity` (`device-changed-without-uuid`; các biên nhận macOS mới ràng buộc APFS volume UUID + inode) mà không liên hệ với owner (`admission: "not-checked"`). Hỗ trợ cờ toàn cục `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Xác nhận một lần khởi chạy `preserve` mới (hoặc một thay đổi giới hạn trong `staticCheckoutFiles` đã khai báo) trên một registry SDK đã được chấp nhận không thay đổi mà không đụng tới các stack khác. Chấp nhận ID commit consumer đầy đủ dạng chữ thường SHA-1 (40 ký tự hex) hoặc SHA-256 (64 ký tự hex) khớp với định dạng đối tượng của kho lưu trữ. |
| `omnitron sdk prepare [checkout] --check` | Kiểm tra xem lựa chọn phát triển tiếp theo có cần ảnh chụp khôi phục hay không. Bỏ qua `--check` để lưu giữ nó trong khi các consumer đang phục vụ. |
| `omnitron sdk reconcile --stack <name> --check` | Kiểm tra một lần khởi chạy SDK đã ghi lại đối chiếu với owner. Bỏ qua `--check` để xác nhận một lần khởi chạy đã được ghi nhận. |
| `omnitron sdk adopt --stack <name> --check` | Khi các consumer đã dừng, rà soát các tệp hiện tại. `--review <digest>` chấp nhận trạng thái đã rà soát và giữ lại lần thử chưa chắc chắn trước đó trong lịch sử. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Khôi phục hoặc chuẩn bị một quá trình chuyển đổi registry SDK đóng băng đã được rà soát cùng các tạo phẩm khôi phục tường minh (xác minh đầy đủ các ID đối tượng consumer SHA-1/SHA-256; trong lần chuyển đổi đầu tiên chưa có biên nhận SDK trước đó, có thể giữ lại một bản vá `@omnitron-dev/prism` đã commit chính xác để khôi phục dưới `plan.before.rollbackPatch`; đặt `OMNITRON_SDK_INSPECTION_PNPM` thành đường dẫn tuyệt đối tới tệp nhị phân pnpm khi kiểm tra một dự án cục bộ ngang hàng đang ghim phiên bản pnpm khác) |
| `omnitron sdk vendored` | Khôi phục các tệp lưu trữ SDK đã commit và xác minh tính toàn vẹn lockfile, các tệp đã cài đặt và các gói bắc cầu của chúng |
| `omnitron sdk recover [--stack <name>]` | Khôi phục các byte SDK và các liên kết phụ thuộc đã được lưu giữ mà không cần dựng lại hay cài đặt |

Mỗi lệnh đều chấp nhận `--project-dir <path>`. Lựa chọn của nhà phát triển mang tính cục bộ trên máy.
Trình theo dõi chạy ở tiền cảnh của `sdk dev`; việc lưu lựa chọn không
tạo ra trình theo dõi chạy nền. Hãy giữ lệnh đó tiếp tục chạy hoặc chạy lại nó sau khi thoát.

`recover` yêu cầu một quá trình chuyển đổi đã được lưu giữ với quyền sở hữu tệp đã xác minh và các ứng dụng
mã nguồn đã dừng. Với `--stack`, lệnh cũng kiểm tra stack cục bộ được chỉ định. Nó
từ chối ghi đè các chỉnh sửa không liên quan hoặc các đầu ra có quyền sở hữu chưa được ghi lại
trước khi quá trình dựng hoặc cài đặt bị gián đoạn. Việc khôi phục sẽ phục hồi các byte và liên kết; nó
không khởi động lại ứng dụng hoặc chứng nhận trạng thái sẵn sàng của chúng. Hãy kiểm tra `sdk status`
và trạng thái stack đã rà soát trước khi tiếp tục công việc.

Từ Omnitron 0.4.9, `sdk status` cũng xác minh các đầu vào dựng Turbo hiện tại,
trình tạo Node gốc và các mã băm đầu ra. Nó chỉ báo cáo bản dựng hiện tại
khi chúng khớp với điểm kiểm tra bản dựng đã lưu. Mã nguồn hoặc phần phụ thuộc đã thay đổi, một
bản dựng chưa hoàn tất hoặc điểm kiểm tra cũ hơn yêu cầu dùng `sdk dev` để dựng lại; việc kiểm tra
không bao giờ cài đặt, dựng hoặc khởi động lại ứng dụng.

Đối với một stack đang chạy bản cài đặt registry SDK đã được xác nhận, `sdk status --stack`
cũng xác minh các thế hệ ứng dụng mới được tạo ra bởi một chuỗi các bản cập nhật runtime `local-sync`
đã được chấp nhận (sử dụng đường cơ sở `registrySdk` chỉ đọc
được đính kèm bởi `runtime update prepare` khi một `registeredPath` được liên kết phân giải tới
`root` vật lý của nó và các thế hệ đang phục vụ, owner ID, retained stop ID và
bảng kê khớp nhau xuyên suốt các bước prepare, admit, restore và accept). `registrySdk`
chỉ là bằng chứng cơ sở cho `sdk status --stack` — nó không bao giờ làm thay đổi các biên nhận
cài đặt hoặc cấp quyền cho việc lựa chọn, khôi phục, đối soát hay di chuyển SDK, và
không thể được cấp bởi một kế hoạch bị hủy bỏ, khôi phục (rollback), dừng/khởi động thông thường,
`preservationRenewal` hoặc checkout đã thay đổi. Trong quá trình lưu giữ SDK, các dòng tiến trình
báo cáo số tệp thông thường đã hoàn tất, các liên kết tượng trưng và số MiB logic tối đa một lần
mỗi 2 giây (và một lần tại bước `verify`). Các lỗi rà soát khởi chạy phát ra thông tin chẩn đoán
có cấu trúc `[<code>]` (`native-probe-failed`, `infrastructure.preservation-blocked`,
`infrastructure-review-changed`, `infrastructure-review-unavailable`,
`infrastructure-review-invalid`, `infrastructure-review-required`), và bước xác minh
checkout nêu tên `<project>/<stack>` bị ảnh hưởng đồng thời phân biệt rõ giữa
`SDK consumer` với `SDK rollback checkout (--previous)` và các thay đổi chưa commit
với một commit `scopedReview` không khớp.

Việc theo dõi SDK sử dụng Xec Loader để quan sát hệ thống tệp. Từ Omnitron 0.4.9, các thư mục được theo dõi và các tệp dùng chung tuân theo đồ thị tác vụ Turbo; các đầu vào Turbo quyết định xem một thay đổi có yêu cầu dựng lại hay không. Hãy khai báo các đầu vào dựng trong Turbo, bao gồm các trình sinh mã và cấu hình dùng chung. Các thư mục gốc theo dõi không được hỗ trợ hoặc không giới hạn sẽ tạo ra lỗi tường minh. Các thao tác lưu nguyên tử (atomic save) được phát hiện, các thay đổi được gộp lại, và các chỉnh sửa thực hiện trong lúc dựng sẽ được xử lý sau đó. Đầu ra được sinh ra và các phần phụ thuộc đã cài đặt không kích hoạt vòng lặp dựng lại. Việc hủy bỏ sẽ đóng các trình theo dõi và chờ bản dựng đang hoạt động hoàn tất ổn định.
Xem [phát triển SDK cục bộ và triển khai registry](./releases.md#local-sdk-development-and-registry-deployments).

## Quản lý dự án {#project-management}

Một *dự án* (project) là một kho lưu trữ với nhiều stack được đặt tên. Hãy đăng ký kho lưu trữ
một lần; các cấu hình trong thư mục con sẽ đóng góp các stack cho owner đó. Xem
[dự án và stack](./projects.md) để biết cách kết hợp và hợp nhất an toàn.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron project add <name> <path>` | Đăng ký một kho lưu trữ một lần |
| `omnitron project configuration list <project>` | Liệt kê các nguồn cấu hình thuộc quyền sở hữu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Nhập mọi stack nguồn; tùy chọn `--registration` giữ lại không gian tên cũ hơn |
| `omnitron project configuration detach <project> <name>` | Khôi phục một nguồn đã nhập thành bản đăng ký độc lập mà không khởi động lại ứng dụng |
| `omnitron project topology` (tùy chọn project, `--stack <name>`) | Các phần phụ thuộc đã cấu hình và cảnh báo phạm vi bao phủ; hỗ trợ cờ toàn cục `--json` |
| `omnitron project list` (bí danh `proj list`) | Liệt kê các dự án đã đăng ký |
| `omnitron project remove <name>` | Hủy đăng ký (không xóa tệp) |
| `omnitron project scan` | Quét phần khởi tạo ứng dụng (bootstrap) và báo cáo các yêu cầu hạ tầng của chúng |

Bí danh: `omnitron proj` hoạt động giống như `omnitron project`.

## Quản lý stack {#stack-management}

*Stack* là một môi trường được đặt tên trong một dự án (các giá trị
thường gặp: `dev`, `staging`, `prod`). Các stack giới hạn phạm vi triển khai và
hạ tầng cho một tập con các ứng dụng của dự án.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron stack list [-p project]` (bí danh `stacks list`) | Tất cả các stack trên mọi dự án (lọc bằng `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tạo một stack mới (`-t, --type local\|remote\|cluster`, mặc định `local`; `-a, --apps` danh sách tên phân tách bằng dấu phẩy hoặc `all`, mặc định `all`) |
| `omnitron stack delete <project> <stack>` | Xóa bỏ một stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Trạng thái từng ứng dụng trong stack (và tùy chọn chờ xác nhận triển khai từ xa) |
| `omnitron stack progress <project> [stack]` | Quan sát truyền tải từ xa mới nhất theo từng stack, node và ứng dụng, bao gồm ID thao tác và ID bản phát hành (nếu có) |
| `omnitron stack diagnose <project> <stack>` | Kiểm tra điều kiện tiên quyết chỉ đọc và các thay đổi dự kiến trước khi khởi động |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Bản xem trước hoặc xác nhận của quản trị viên đối với [các quan sát container được bảo toàn](#revalidate-local) (`--checkout-restart` bắc cầu cho một backend cục bộ trước đó có từ trước tính năng khôi phục khi khởi động lại gateway của checkout). Giữ nguyên trạng thái đang dừng hoặc đang chạy của các ứng dụng như hiện trạng. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Bản xem trước hoặc xác nhận của quản trị viên cho việc [nạp lại Lua gateway cục bộ](#reload-local-gateway) trên một stack working-tree cục bộ đang chạy có các container được bảo toàn (`--revalidate` kiểm tra sau khi Docker khởi động lại). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Xem xét thay đổi gateway cục bộ sau khi khởi động nguội mà không khởi chạy ứng dụng.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Tải bản phát hành còn thiếu từ kho lưu trữ đã cấu hình, kiểm tra điều kiện chấp nhận ở đích và chuẩn bị sẵn các gói lưu trữ trên stack cục bộ hoặc từ xa |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Khởi động stack. Một bản phát hành được chỉ định tường minh sẽ trở thành lựa chọn cục bộ bền vững. Các lần khởi động sau sẽ tái sử dụng nó. Với `--infrastructure preserve`, `--add-application` / `--return-expansion` áp dụng hoặc hoàn tác việc mở rộng một ứng dụng đơn lẻ. |
| `omnitron stack start <project> <stack> --working-tree [--infrastructure preserve --review <digest> --wait-healthy <1-3600>]` | Khởi động một stack cục bộ đã dừng từ mã nguồn đã đăng ký của nó và xóa lựa chọn bản phát hành hiện tại. Các stack chỉ chạy bản phát hành (release-only) sẽ từ chối tùy chọn này. Sau một lần dừng `--keep-infrastructure` đã được xác nhận, việc truyền `--infrastructure preserve --review <digest> --wait-healthy <seconds>` sẽ chờ hai quan sát khỏe mạnh riêng biệt của cùng các thế hệ tiến trình đã được xác nhận (`stopOperationId` và `infrastructureReview` trong đầu ra `--json`; không tương thích với `--dry-run`, `--release`, `--prepared`, `--reinstall`, `--allow-dirty` và `--deployment-review`). Khi bị mất phản hồi hoặc hết thời gian chờ, hãy kiểm tra `omnitron stack status <project> <stack> --json` trước khi thực hiện hành động tiếp theo. |
| `omnitron stack resume <project> <stack>` | Tiếp tục chạy bản phát hành được giữ lại trên các node trong một lần dừng cluster đã được xác nhận. Các kết quả một phần hoặc chưa được xác nhận sẽ thoát với mã khác 0. Kiểm tra từng node trong đầu ra `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Kiểm tra mọi đích đến bằng `--dry-run`. Chế độ mặc định sẽ dừng cả ứng dụng và container nhưng giữ lại volume. Thêm `--keep-infrastructure` để dừng ứng dụng trong khi vẫn bảo toàn container và quyền sở hữu. Sử dụng cùng chế độ và mã băm (digest) khi thực thi. |
| `omnitron stack runtime <project> <stack>` | Hiển thị chi tiết runtime (các container, cổng) |

Một lần dừng bảo trì chỉ dành cho ứng dụng cũng vô hiệu hóa việc tự động tiếp tục
ứng dụng và bảo toàn bản phát hành đã chọn. Việc khởi động lại backend hoặc owner sẽ không khởi động
lại ứng dụng; hãy dùng lệnh `stack start` tường minh. Cả hai chế độ dừng đều dùng chung quyền hạn,
bước rà soát, hàng rào thực thi và biên nhận trên từng node. Một node từ xa cũ không thể
xác nhận việc giữ lại sẽ chặn bước chuẩn bị thay vì nhận phương án dự phòng mang tính phá hủy.
Xem [các lần dừng stack đã xác nhận](./projects.md#confirmed-stack-stops).

### Sau khi khởi động lại Docker cục bộ {#revalidate-local}

Nếu chính các container đó khỏe mạnh trở lại nhưng thế hệ quan sát được của chúng
đã thay đổi, quản trị viên có thể rà soát bằng chứng trên backend đang chạy.
Điều này đòi hỏi một stack cục bộ đã đăng ký sở hữu hạ tầng của riêng nó, một
phân bổ được giữ lại và một phê duyệt khởi động bảo toàn (preserve) hiện có.

```bash
omnitron --json stack revalidate sample dev
```

Đối chiếu dự án, stack, ID container và các thay đổi trong bản xem trước.
Kiểm tra `data.launch` trước khi quyết định có xác nhận hay không.

| Điều gì đã thay đổi? | `data.launch` | Tác dụng của việc xác nhận |
| --- | --- | --- |
| Phê duyệt vẫn khớp | `unchanged` | Phê duyệt khởi chạy đã lưu vẫn còn hiệu lực. |
| Chỉ quan sát gốc (native observation) khác biệt | `renew` | Omnitron gia hạn phê duyệt bằng quan sát đó. |
| Không thể tái lập lần khởi chạy trước từ bằng chứng mới | `separate-review-required` | Hệ thống giám sát nhận quan sát mới. Lần khởi chạy đã lưu vẫn giữ nguyên. |

Nếu việc khởi động cần được rà soát riêng, hãy kiểm tra bằng lệnh
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Để xác nhận, hãy truyền chính xác `data.digest` vào
`omnitron stack revalidate sample dev --review <digest>`. Lệnh này sẽ kiểm tra lại
các container một lần nữa. Một container thay thế hoặc chủ sở hữu, cấu hình
hay liên kết ingress bị thay đổi sẽ chặn việc xác nhận. Không có bước nào trong số này khởi động ứng dụng,
cấp phát container, chọn bản phát hành hay chạy migration.

### Nạp lại module Lua của gateway cục bộ {#reload-local-gateway}

Trên một stack working-tree cục bộ đang chạy, được sở hữu độc lập với một container
gateway được bảo toàn, quản trị viên có thể rà soát và nạp lại một tệp
`lua/*.lua` hiện có duy nhất (quyền `0644`) đã thay đổi giữa hai commit Git 40 ký tự riêng biệt
mà không cần dừng ứng dụng hoặc thay thế container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Chế độ xem trước đọc cả hai commit từ các đối tượng Git cục bộ, xác minh rằng HEAD, Git
index và các tệp được gắn (mount) trực tiếp khớp với `--to`, kiểm tra hợp lệ bốn mount chỉ đọc
của gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`),
và trả về `operation: "reload"` (hoặc `"adopt"` khi một lần nạp lại đã xác nhận trước đó
chỉ đang chờ đối soát từ trình giám sát) cùng với một `digest` SHA-256 dài 64 ký tự.
Xác nhận bằng `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Lệnh nạp lại sẽ kiểm thử cấu hình OpenResty, ghi lại biên nhận ý định riêng tư tại
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, gửi một tín hiệu `HUP`,
chờ các worker thay thế dưới cùng một tiến trình master và chỉ gia hạn phê duyệt khởi động đã lưu
khi `launch` là `renew`. Nếu xác nhận RPC bị mất trong quá trình xác nhận,
CLI sẽ thoát với mã khác 0 cùng `outcome: "unknown"` và không
tự động thử lại; hãy kiểm tra stack và xem trước lại trước khi thực hiện
hành động tiếp theo.

Đối với một stack cục bộ đang bị vô hiệu hóa, hãy dùng `--retained-stop <uuid>` với lần dừng `--keep-infrastructure` đã hoàn tất hiện tại (một lần dừng gateway nguội khi không có trình giám sát hạ tầng nào đang chạy sẽ đặt `coldGateway: true` trong `stack stop --keep-infrastructure --dry-run` và yêu cầu xác nhận kiểm kê độc lập cùng một `--review <digest>` tường minh, đồng thời ghi nhận `retainedGatewaySha256`). `--revalidate` và `--retained-stop` loại trừ lẫn nhau, và `--retained-stop` phải là một UUID v4 viết thường. Hãy kiểm tra mọi ID container được giữ lại, thời gian khởi động và mã băm Lua. Giữ nguyên các commit và UUID dừng khi thêm `--review <digest>`. Bản xem trước và xác nhận đều báo cáo `savedStart: null` và `launch: "separate-review-required"`. Các ứng dụng vẫn ở trạng thái dừng. Biên nhận gateway không cấp quyền cho SDK, sao lưu hay database migration.

### Khởi động lại với hạ tầng được bảo toàn {#restart-with-preserved-infrastructure}

Đối với bản phát hành được giữ lại, hãy kiểm tra quá trình khởi động bảo toàn trước khi thực thi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Sau lần dừng đã được rà soát, hãy dùng mã băm (digest) trả về cho chính lần khởi động đó:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Khởi động bảo toàn sẽ kiểm tra lại điều kiện chấp nhận bản phát hành và bằng chứng hạ tầng gốc.
Nó bỏ qua việc cấp phát, thiết lập, migration, tải lên tệp tĩnh và cấp phát môi trường;
nếu có sự không khớp, quá trình khởi động sẽ bị từ chối. Một thay đổi về runtime hoặc đường dẫn cài đặt
có thể làm mất hiệu lực mã băm trước đó, đòi hỏi phải rà soát lại từ đầu.

`stack stop --keep-infrastructure` lựa chọn chính sách bảo toàn một cách bền vững. Một lần khởi động thông thường
hoặc tự động khởi động không thể âm thầm thay thế nó bằng việc đối soát (reconciliation). Tùy chọn tường minh
`--infrastructure reconcile` là một thao tác cấp phát, thiết lập và migration được rà soát riêng.
Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership)
để biết ranh giới trách nhiệm.

Trước lần khởi động đầu tiên hoặc sau khi thay đổi môi trường:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Báo cáo tương tự cũng xuất hiện trong **Stacks → Diagnose** trên Console. Đầu ra JSON bao gồm
`checkedAt`, `durationMs`, `status`, trường `checks` có cấu trúc và phạm vi `deferred` tường minh.
Mã thoát `0` nghĩa là các kiểm tra điều kiện tiên quyết đã đạt, có thể kèm theo các thao tác tạo/tải xuống dự kiến;
`1` nghĩa là đã phát hiện yếu tố chặn; `2` nghĩa là bằng chứng chưa đầy đủ
hoặc yêu cầu thất bại. Việc kiểm tra điều kiện tiên quyết thành công không chứng nhận cho database
migration hay việc khởi động ứng dụng. Không có thao tác cấp phát hay migration nào được thực hiện.

Các kiểm tra Docker cục bộ bao gồm quyền sở hữu container đã khai báo, các thay đổi về đặc tả,
tình trạng hoạt động (health), tính khả dụng của image và named volume, bind mount và xung đột cổng trên máy chủ.
Các kiểm tra máy chủ đích từ xa vẫn được đánh dấu rõ ràng là chưa đầy đủ; `infra inspect` và
`node check` cung cấp bằng chứng bổ sung. Cấu hình dự án là cấu hình mà daemon đã nạp;
hãy nạp lại sau khi chỉnh sửa các tệp cấu hình dự án.

### Chuyển một stack đã dừng sang một node đã rà soát {#move-a-stopped-stack}

| Lệnh | Nội dung thiết lập |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Ghi lại các khai báo triển khai khả chuyển trên máy build đủ điều kiện. |
| `omnitron stack review-host-bindings <project> <stack>` | Đọc cấu hình máy chủ công khai và các mã băm unit cho bản phát hành và máy nhận. |
| `omnitron host-config attest <profile>` và `omnitron host-config receive <ticket>` | Chứng thực một cấu hình riêng tư đã cài đặt và ủy quyền cài đặt thụ động ngắn hạn trên máy nhận Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Cài đặt các cấu hình máy chủ đã được rà soát bằng ticket của máy nhận. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Kiểm tra các subaddress mạng chính Monero đã cấp phát đối chiếu với một ví bằng các dấu vân tay có salt được đọc từ đầu vào chuẩn (stdin). |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Rà soát bản phát hành và máy nhận của một stack đã dừng. Truyền mã băm (digest) trả về vào `--review` để ghi nhận vị trí đặt (placement) đó (xác nhận khởi chạy bằng `stack confirm-start --journal-run <ids...>`). |

Quyết định vị trí đặt (placement) sẽ xác định đích đến. Hãy xác minh tình trạng runtime và dữ liệu ứng dụng sau khi khởi chạy. [Vòng đời bản phát hành](./releases.md)

## Vòng đời ứng dụng {#app-lifecycle}

`omnitron watch` điều khiển việc theo dõi mã nguồn cho một ứng dụng. Dùng `omnitron watch status <app>` để kiểm tra thông tin đăng ký của ứng dụng (in ra `Source build <state> · attempt <N> · accepted <N|none>` nếu có), `omnitron watch suspend <app>` để tạm giữ trong khi tiến trình đang chạy và `omnitron watch resume <app> <receipt>` để khôi phục đăng ký đó cho các thay đổi sau này.

Các lệnh này nhận tham số `[app]`. Nếu không chỉ định ứng dụng, chúng sẽ
thao tác trên **tất cả** ứng dụng đang được quản lý.

`start`, `stop` và `restart` chỉ xuất kết quả dạng văn bản và từ chối `--json` cũng như
`OMNITRON_OUTPUT=json` trước khi bắt đầu thao tác. Hãy dùng `omnitron list --json`
để quan sát có cấu trúc trạng thái ứng dụng sau thao tác.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron start [app]` | Khởi động ứng dụng được chỉ định thông qua daemon đang chạy. Thao tác khởi động toàn bộ fleet cũng có thể khởi động lại một daemon đã dừng. |
| `omnitron stop [app] [-f]` | Dừng các ứng dụng đã chọn. Truyền `--force` để yêu cầu dừng cưỡng bức. |
| `omnitron restart [app]` | Dừng + khởi động lại |
| `omnitron reload [app]` | Tải lại tuần tự các tiến trình con được giám sát cho một ứng dụng bootstrap được chỉ định, dừng lại ngay khi tiến trình con đầu tiên lỗi, thay đổi định danh hoặc quá thời gian kiểm tra sức khỏe 30 giây. Các ứng dụng classic sẽ được khởi động lại. Lệnh hàng loạt hiện tại sẽ thực hiện khởi động lại toàn bộ. |

Hãy dùng tên đầy đủ của ứng dụng như `omnitron start project/test/api` hoặc `omnitron stop project/test/api` để giới hạn yêu cầu cho một nhóm tiến trình. Một ứng dụng đã tồn tại sẽ dùng định nghĩa khởi chạy đã đăng ký của nó, kể cả sau khi tải lại dự án. Nếu hai stack dùng chung một tên ngắn, người vận hành cần chỉ định tên đầy đủ. Khi thiếu handle đã đăng ký, `start` và `restart` chấp nhận khai báo từ dự án và stack tương ứng. Nếu lệnh khởi động theo tên không thể kết nối tới daemon, lệnh sẽ thoát với mã lỗi. Khởi động daemon bằng `omnitron up` cũng có thể khởi động các stack đã cấu hình. Dùng `omnitron stop all` để tác động đến mọi ứng dụng đang được quản lý. Các thao tác này đòi hỏi daemon phải phản hồi. Luôn xác nhận lại trạng thái ứng dụng thực tế bằng `omnitron list --json` sau thông báo daemon không khả dụng hoặc mất kết nối thay vì thử lại một cách mù quáng. Dùng `omnitron down` để tắt daemon một cách tường minh.

Lệnh `stop` theo tên điều khiển nhóm tiến trình hiện tại; nó **không** lưu trữ việc loại trừ
ứng dụng trong một stack đang bật. Một lần khởi động stack sau đó hoặc quá trình khôi phục khi khởi động
hệ thống vẫn có thể khởi động lại ứng dụng đó. Không coi biên nhận dừng thành công là sự
đảm bảo rằng cổng hoặc định danh workload sẽ tiếp tục trống cho tiến trình thay thế.
`stack stop` ghi lại ý định bền vững cho **toàn bộ stack**; nó không thay thế cho
việc loại trừ một ứng dụng trong khi các ứng dụng anh em vẫn hoạt động.
[Hợp đồng owner theo phạm vi](./backend-handoff.md#owner-compatibility) cung cấp
rào chắn ở tầng thấp hơn, nhưng vòng đời công khai theo từng ứng dụng hiện chưa cung cấp
đảm bảo đó.

## Thông tin {#information}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron list` (bí danh `ls`) | Một hàng cho mỗi ứng dụng, sau đó một hàng cho mỗi tiến trình trong tôpô |
| `omnitron status` | Tổng quan toàn daemon (ứng dụng, thời gian hoạt động, leader, hạ tầng) |
| `omnitron config [--json]` | In cấu hình hệ sinh thái đã được phân giải |
| `omnitron init [--force]` | Ghi một cấu hình khởi tạo vào thư mục hiện tại. Việc ghi đè cấu hình hiện có yêu cầu xác nhận hoặc dùng tùy chọn `--force` tường minh. |
| `omnitron init --existing --check` | Xem trước các khai báo framework và cấu hình cho một package hoặc workspace hiện có. |
| `omnitron init --existing` | Ghi cấu hình ứng dụng và stack rỗng để phục vụ việc đăng ký. |

Hủy lời nhắc ghi đè bằng Ctrl+C sẽ giữ nguyên cấu hình hiện có và thoát với mã trạng thái `130`. Việc thay thế không tương tác yêu cầu `--force`. Từ Omnitron 0.4.15, `--automation`, `--database` và `--service` chọn các khả năng độc lập cho một [mẫu khởi tạo dự án](./projects.md#choose-a-project) mới. Đối với các workspace hiện có, hãy làm theo [hướng dẫn đăng ký](./projects.md#bring-an-existing-project).

**Cách đọc các hàng con của `omnitron list`.** Mỗi hàng thụt lề là
một mục trong tôpô tiến trình của ứng dụng, và hai trong số các cột của nó thể hiện
những thông tin mà một con số đơn lẻ không thể diễn đạt hết.

Một mục pool — tức mục khai báo `instances > 1` — chạy nhiều
tiến trình và hàng đó chỉ in ra một trong các pid của chúng, vì vậy nó cũng in
số lượng worker đang hoạt động: `transform (worker) ×2`. Khi số lượng đó bị
lệch so với mức tôpô khai báo, nó hiển thị là `×1/2` màu
vàng; `doctor` cũng báo cáo sự sai lệch tương tự dưới dạng một phát hiện.

`RST` hiển thị `-`, chứ không phải `0`, khi không có bộ đếm số lần khởi động lại cho hàng đó.
Supervisor lưu bộ đếm khởi động lại cho từng tiến trình con, và một pool không phải là
một tiến trình con của supervisor, nên với một hàng pool thì câu trả lời trung thực là không được
theo dõi. Nếu hiển thị `0`, trạng thái "chưa từng khởi động lại" và "không được đếm"
sẽ trông giống hệt nhau.

`UPTIME` là thời gian hoạt động của tiến trình có pid được in trên hàng đó —
không phải của toàn bộ ứng dụng. Một tiến trình con mới khởi động lại cách đây một giờ trong một ứng dụng
đã chạy suốt một tuần sẽ hiển thị một giờ.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Lệnh này sử dụng cùng các bộ thu thập có giới hạn như mục **System** trong Console. Một node được chỉ định sẽ được truy vấn qua mạng mesh đã xác thực. Đầu ra JSON bao gồm mục tiêu, thời gian thu thập, mức độ đầy đủ và toàn bộ ảnh chụp nhanh (snapshot). Kiểm tra `snapshot.unanswered` để xem lỗi theo từng bộ thu thập. Mã thoát 1 cho biết kết quả đọc không khả dụng, đã cũ, chỉ đầy đủ một phần hoặc đồng hồ máy chủ chạy nhanh quá mức. Đầu ra JSON vẫn chứa mọi phép đo thành công.

Thao tác khởi động stack cũng xuất kết quả ở định dạng JSON. `outcome: "confirmed"` yêu cầu stack đang chạy, mọi ứng dụng được báo cáo đều trực tuyến và không thiếu hạ tầng hoặc node nào. Phản hồi một phần sẽ bao gồm các tài nguyên bị ảnh hưởng và đặt mã thoát 1. Lỗi quá thời gian truyền tải sẽ khiến kết quả ở trạng thái chưa được xác nhận. Hãy kiểm tra stack và lịch sử triển khai trước khi gửi lại yêu cầu.

## Giám sát {#monitoring}

Chế độ thường trú sử dụng các dịch vụ owner và backend guardian độc lập. Xem [thay thế backend](./backend-handoff.md#independent-os-supervision) để biết thông tin về chuẩn bị, khôi phục sau sự cố, phạm vi hệ thống và ranh giới lỗi của owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Theo dõi nhật ký (log). Bỏ qua `[app]` để đọc nhật ký của chính daemon.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `-f, --follow` | Truyền trực tuyến các bản ghi mới |
| `-n, --lines <N>` | Hiển thị N bản ghi gần nhất (mặc định `50`) |
| `-l, --level <lvl>` | Mức độ nghiêm trọng tối thiểu cho `trace`, `debug`, `info`, `warn`, `error` hoặc `fatal`. Dùng `unknown` hoặc một mức do ứng dụng định nghĩa để khớp chính xác. |
| `-g, --grep <pattern>` | Lọc theo biểu thức chính quy của thông điệp |
| `--file` | Đọc từ tệp nhật ký (tự động dự phòng khi daemon ngoại tuyến) |
| `--status` | Hiển thị trạng thái thu thập cục bộ, hàng đợi bền vững và trạng thái ghi vào cơ sở dữ liệu |
| `--node <name-or-id>` | Đọc các bản ghi đã sao chép từ một node từ xa đã đăng ký; không bao giờ quay về đọc tệp cục bộ |

Sử dụng handle đầy đủ của ứng dụng để chẩn đoán trong môi trường production:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` phân giải tên node hoặc tiền tố ID duy nhất thông qua registry và sử dụng
cùng hợp đồng `OmnitronLogs.streamLogs` như Console. `--node` và `--file`
loại trừ lẫn nhau. Bỏ qua `--node` để đọc trên máy cục bộ. Đầu ra JSON ghi lại
nguồn và node; kết quả rỗng không chứng minh rằng không có yêu cầu nào đã xảy ra.

### `omnitron monit` {#omnitron-monit}

Bảng điều khiển tương tác trên terminal hiển thị trạng thái trực tiếp theo từng tiến trình, CPU, bộ nhớ RSS
và số lần khởi động lại. Nhấn `q` để thoát; từ chối `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Báo cáo sức khỏe tổng hợp của daemon và ứng dụng từ các chỉ báo `titan-health`.
Bỏ qua `[app]` để xem tóm tắt toàn bộ daemon; hỗ trợ `--json` và thoát với mã khác 0
khi trạng thái tổng thể bị suy giảm (degraded) hoặc không khỏe mạnh (unhealthy).

### `omnitron metrics [app]` {#omnitron-metrics-app}

Ảnh chụp nhanh hiện tại về CPU, bộ nhớ, độ trễ, bộ đếm RPC và xác nhận lưu trữ
chỉ số (`storage.status`). Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--local-postgres-waits` | Kiểm tra các trạng thái chờ tổng hợp, bộ đếm bảng, `databaseBytes` toàn cơ sở dữ liệu, kích thước các quan hệ (`metrics_samples`, `logs`, `sync_ingested`) và kích thước/lượt quét chỉ mục của `metrics_samples` bằng hồ sơ PostgreSQL của control-plane cục bộ |

### `omnitron telemetry reset` {#telemetry-reset}

Quản trị viên có thể đặt lại riêng biệt các chỉ số (metrics) và nhật ký vận hành trong CLI hoặc Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Quản trị viên có thể xem trước dung lượng của lịch sử đã chọn bằng `--dry-run` (mặc định). `--scope` chấp nhận `metrics`, `logs` hoặc `both`. `--review` và `--receipt` yêu cầu một UUID v4 chữ thường và không thể kết hợp với nhau hoặc với `--dry-run`; các cờ `--scope`, `--review` hoặc `--receipt` trùng lặp và các đối số vị trí dư thừa sẽ bị từ chối. Thao tác đặt lại sẽ xóa vĩnh viễn phần lịch sử đó cho tất cả ứng dụng trong cơ sở dữ liệu PostgreSQL của controller (`public.metrics_samples` và/hoặc `public.logs`), bao gồm cả các bản sao đã đồng bộ. Bản ghi kiểm toán (audit), biên nhận đồng bộ, tệp nhật ký, bản sao lưu và cơ sở dữ liệu từ xa vẫn được giữ nguyên. Các bản ghi đang chờ trong hàng đợi hoặc bản ghi mới vẫn có thể xuất hiện sau khi đặt lại.

Xác nhận một lần bằng `--review <uuid>` trong cùng phiên và phạm vi trong vòng hai phút. Các lỗi kiểm tra hợp lệ trước khi bắt đầu sẽ báo cáo `outcome: "not-started"`. Nếu phản hồi xác nhận bị mất, CLI thoát với mã trạng thái `1` và trả về `{ scope, outcome: "unknown", receiptCommand }`; hãy kiểm tra `--receipt <uuid>` với cùng phạm vi thay vì lặp lại thao tác đặt lại.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Kiểm tra sức khỏe do ứng dụng báo cáo, trạng thái sẵn sàng (readiness) đã khai báo và tính khả dụng HTTP/TCP.
Một tiến trình đang chạy hoặc mã HTTP 200 không thể ghi đè lên một kiểm tra ứng dụng đã thất bại. Nếu không có tên
ứng dụng, lệnh sẽ bao gồm mọi ứng dụng cục bộ và hạ tầng stack đã khai báo.

Dùng `omnitron --json health-check [app]` để nhận cùng báo cáo có cấu trúc. Cả
chế độ hiển thị cho người đọc và chế độ JSON đều thoát với mã trạng thái 1 khi bất kỳ kiểm tra nào bị suy giảm (degraded) hoặc không khỏe mạnh (unhealthy);
đầu ra JSON giữ lại từng kiểm tra riêng lẻ cùng lý do của chúng.

### `omnitron discover` {#omnitron-discover}

Quét các container Docker cục bộ và các máy chủ SSH đã đăng ký thông qua
`OmnitronDiscovery.scanAll` để phát hiện các tiến trình và container do Omnitron quản lý
nhưng chưa được theo dõi trong registry. Hữu ích khi tiếp nhận một fleet hiện có.

## Mở rộng quy mô {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Thay đổi kích thước của một pool tiến trình đã khai báo trong ứng dụng bootstrap đang chạy. Tên tiến trình
là bắt buộc; các ứng dụng classic và tiến trình đơn lẻ (singleton) không thể thay đổi kích thước.
Số lượng phải là một số nguyên an toàn dương. Một pool cố định chấp nhận từ 1 đến
giá trị `maxInstances` đã cấu hình (hoặc kích thước đã khai báo nếu không cấu hình giá trị tối đa).
Một pool tự động giữ nguyên kích thước ban đầu đã khai báo làm mức tối thiểu và sử dụng mức tối đa
đã cấu hình, hoặc gấp bốn lần kích thước ban đầu nếu bỏ qua cấu hình tối đa.

Thao tác này chỉ thay đổi số lượng thành viên tại thời điểm chạy cho đến khi khởi động lại. Nó không ghi đè cấu hình
ứng dụng; việc khởi động lại sẽ khôi phục kích thước đã khai báo và tính năng tự động mở rộng vẫn tiếp tục
hoạt động. Kết quả báo cáo số lượng quan sát được của pool đã chọn. Đối với các agent,
`omnitron --json scale <app> <count> --process <name>` trả về yêu cầu,
quan sát và `lifetime: "until-restart"`. Nếu yêu cầu đã gửi bị quá thời gian hoặc
chưa rõ kết quả, hãy kiểm tra pool đó trước khi thử lại.

Owner phải công bố khả năng `processPoolResize@1`. Owner cũ hơn sẽ từ chối yêu cầu
mà không thay đổi ứng dụng. Chỉ cập nhật backend sẽ không bổ sung khả năng này
cho một owner đang chạy.

## Chẩn đoán {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Một lượt kiểm tra toàn bộ bản cài đặt, báo cáo các sự cố kèm bằng chứng nhận diện và lệnh khắc phục.

Công cụ đọc trực tiếp cơ sở dữ liệu thay vì qua daemon, vì một daemon bị mất schema vẫn có thể trả lời RPC bình thường.

**Những gì công cụ kiểm tra.** `id` của mỗi phát hiện bắt đầu bằng khu vực phát sinh, nên bảng này chính là danh sách được dùng trong đầu ra:

| Khu vực | Nội dung kiểm tra |
| ---- | ---------------- |
| `daemon` | Daemon có phản hồi không, tốc độ phản hồi ra sao, có mới khởi động lại gần đây không, và có đang tổng hợp metrics không |
| `app` | Các ứng dụng được quản lý cùng tiến trình con của chúng, và các cổng chúng đăng ký so với các cổng chúng thực tế phản hồi |
| `disk` | Dung lượng trống trên hệ thống tệp của instance và tình trạng Linux RAID hoặc NVMe. [Kiểm tra cảnh báo lưu trữ](./diagnostics.md#host-storage-health). |
| `infra` | Các container hạ tầng, độ mới của probe gốc (`infra.health-probe`), biên dung lượng lưu trữ/MinIO và phạm vi áp dụng chính sách job (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), các cổng đã publish và các container bị tách khỏi stack |
| `db` | Khả năng kết nối, các bảng daemon cần, các migration đang chờ, và kích thước/độ phình (bloat) của bảng `public.logs` và `public.metrics_samples` (bao gồm tuổi của hàng cũ nhất và hướng dẫn xem trước `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Mã nguồn mới hơn kết quả build, mã nguồn chưa từng được build, và daemon cũ hơn bản build mà nó đang chạy |
| `webapp` | Console có đang được phục vụ không và proxy của nó có kết nối tới daemon được không |
| `logs` | Một thông điệp chiếm phần lớn lỗi trong ngày; sự lặp lại chiếm ưu thế dù không có một thông điệp đơn lẻ nào nổi trội; các dòng bị lưu hai lần; một thao tác bị thử lại không giới hạn |
| `alerts` | Các quy tắc cảnh báo đang bật nhưng biểu thức của chúng không bao giờ có thể kích hoạt |
| `metrics` | Có bất kỳ chỉ số CPU hoặc bộ nhớ nào đang được gửi về hay không |
| `project` | Cấu hình của mọi dự án đã đăng ký, đọc trực tiếp từ tệp thay vì từ daemon |
| `auth` | Những phương thức RPC nào phản hồi không cần thông tin xác thực, và liệu có thể truy cập daemon từ bên ngoài máy chủ này hay không |
| `doctor` | Một bước kiểm tra tự gặp lỗi trong quá trình chạy, đảm bảo khoảng trống kiểm tra không bao giờ bị bỏ qua trong im lặng |

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--json` | Đầu ra có cấu trúc máy đọc được (xem bên dưới) |
| `--volumes-only` | Kiểm tra các volume đang được mount theo yêu cầu (nhóm theo dấu vân tay socket, ID thiết bị và ID hệ thống tệp, phát hiện `capacityVaries`) |
| `--compare-volumes <file>` | So sánh các quan sát volume đang được mount hiện tại với một bản chụp JSON `--volumes-only` đã lưu |
| `--storage-job <file>` | Kiểm tra tệp JSON `StorageJobPolicy` cục bộ (`<= 128 KiB`, thuộc sở hữu của người gọi, không có liên kết/quyền ghi group/world; loại trừ lẫn nhau với `--compare-volumes`) đối chiếu với `OmnitronInfra.observeStorage()` mà không giữ chỗ dung lượng hay xác minh ghi (`data.jobCoverage`, `writeVerified: false`, phát hiện `infra.storage-job` khi phạm vi bao phủ chưa đầy đủ) |

Mã thoát là `1` khi có bất kỳ phát hiện nào ở mức độ nghiêm trọng `error`, nhờ đó có thể dùng làm cổng kiểm tra CI.

**Ý nghĩa của "no problems found".** Một bước kiểm tra không thể chạy sẽ được báo cáo tách biệt với một bước kiểm tra đã chạy và không phát hiện vấn đề nào:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Một cơ sở dữ liệu không thể truy cập sẽ kéo theo năm bước kiểm tra ngừng theo, và một daemon không phản hồi sẽ kéo theo bảy bước. Nếu không có phần báo cáo đó, một khoảng trống kiểm tra im lặng và một kết quả sạch sẽ sẽ in ra giống hệt nhau, dù chúng dẫn người vận hành theo hai hướng trái ngược nhau.

Trong `--json`, sự phân biệt tương tự được thể hiện qua hai trường:

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok` nghĩa là "không tìm thấy vấn đề gì"; `complete` nghĩa là "mọi thứ đều đã được kiểm tra". Một cổng kiểm tra chỉ đọc `ok` sẽ không thể phân biệt được một bản cài đặt khỏe mạnh với một bản cài đặt chưa được kiểm tra.

Các phát hiện mang một `id` ổn định — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable`, v.v. Một mục `skipped` nêu tên `id` mà bước kiểm tra đó lẽ ra đã dùng để báo cáo, hoặc `prefix.*` khi một bước kiểm tra báo cáo nhiều mã.

`project.config-unloadable` là lỗi đáng biết trước khi bạn gặp phải: daemon từ chối khởi động với một cấu hình mà nó không thể nạp, thay vì khởi động mà không có ứng dụng nào, nên phát hiện này chính là điều mà lệnh `omnitron up` thất bại trong thư mục dự án đó sẽ báo cho bạn biết. Bước kiểm tra đọc trực tiếp các tệp thay vì hỏi daemon, vì một daemon đang giữ cấu hình đã nạp từ nhiều giờ trước không thể cho bạn biết tệp đó đã bị chỉnh sửa kể từ lúc ấy.

### `omnitron storage roots` {#omnitron-storage-roots}

Xem trước hoặc lưu định danh hệ thống tệp cục bộ của instance (`device` + `inode`) cho các lệnh giữ chỗ lưu trữ theo lô tùy chọn trên controller (có thể khởi tạo qua `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` và `OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Thêm `--native` để nhắm trực tiếp tới máy chủ cục bộ gốc. Trên master daemon được quản lý có cấu hình các root ảo, các root này cũng kích hoạt [cơ chế bảo vệ dự trữ metrics của controller](./observability.md#virtual-host-reserve-protection). Xem [Các storage root và giữ chỗ theo lô](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Chẩn đoán chuyên sâu cho một ứng dụng — các service đang mở, phân bổ bộ nhớ, các yêu cầu đang chờ.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--graph` | Kết xuất đồ thị phụ thuộc DI trực tiếp thay vì bộ nhớ/service |
| `--format <mermaid|dot|json>` | Định dạng đồ thị (mặc định `mermaid`) |
| `--focus <token>` | Giới hạn đồ thị trong một token + bao đóng (closure) của nó |
| `--direction <ancestors|descendants|both>` | Hướng của bao đóng (mặc định `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Gọi một phương thức RPC trên ứng dụng được quản lý:

```bash
omnitron exec api users findById u_42
```

Các đối số được phân tích dưới dạng JSON nếu chúng có dạng JSON, ngược lại sẽ là chuỗi.

### `omnitron env <app>` {#omnitron-env-app}

Hiển thị các biến môi trường đã phân giải cho một ứng dụng (sau khi gộp cấu hình dự án, stack và ghi đè theo từng ứng dụng) với các giá trị bí mật được che mặc định. Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--reveal` | Hiển thị các giá trị bí mật ở dạng văn bản thuần (chỉ `admin`; gọi `OmnitronDaemon.revealEnv` và ghi một mục vào nhật ký kiểm toán) |

## Các daemon từ xa {#remote-daemons}

Dùng cùng [các bước kiểm tra vai trò và tiến trình](#check-a-running-node) cho cả node cục bộ và node từ xa.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Đăng ký một remote (cổng mặc định `9700`) |
| `omnitron remote remove <alias>` | Hủy đăng ký |
| `omnitron remote list` | Liệt kê các remote đã đăng ký |
| `omnitron remote status <alias\|uuid> [--health]` | Kiểm tra các vai trò đang chạy, quan sát owner và tiến trình ứng dụng theo alias hoặc UUID node đã đăng ký chính xác (truyền `--health` để bao gồm tình trạng sức khỏe hiện tại của daemon/ứng dụng kèm mã lỗi giới hạn) |

## Vận hành fleet {#fleet-operations}

Tổng hợp trên tất cả các remote (và daemon cục bộ).

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron fleet status` | Trạng thái trên toàn fleet |
| `omnitron fleet health` | Tình trạng sức khỏe trên toàn fleet |
| `omnitron fleet metrics` | Metrics tổng hợp trên toàn fleet |
| `omnitron fleet list` | Liệt kê các thành viên fleet kèm độ mới của heartbeat và các revision đang giữ placement-hold |
| `omnitron fleet drain <member-id> [--apply]` | Xem trước (mặc định) hoặc đặt placement-hold theo endpoint chính xác; các tiến trình đang chạy vẫn hoạt động |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Xem trước hoặc gỡ placement-hold khi thành viên có heartbeat mới (`<= 30s`) và khớp revision |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Xem trước hoặc gỡ placement-hold trên một thành viên ngoại tuyến và đánh dấu nó ngoại tuyến (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Xác minh một pool tài nguyên tĩnh cục bộ đã xuất bản trước đó đối chiếu với các byte request và receipt đã ghim |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Quan sát quá trình chuyển đổi hệ thống Linux trực tiếp và bản xem trước khởi động rollback đã lưu mà không dừng workload |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Điều khiển hoặc kiểm tra quá trình chuyển đổi hệ thống Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` yêu cầu `--review <sha256>` từ digest biên nhận `runtime update status --journal` đã được chấp nhận trên host để đối soát một bản cài đặt trực tiếp đã hoàn tất độc lập trên kế hoạch schema-5 chưa được thử |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Niêm phong một bước chuẩn bị Linux trực tiếp chưa được xác nhận thông qua một operator độc lập đã xác minh mà không khởi động bản thay thế |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | Xem xét, áp dụng một lần hoặc quan sát việc gia hạn dùng một lần đối với lựa chọn khởi chạy stack được bảo toàn đã niêm phong thông qua một operator gia hạn độc lập |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Hoàn tất hoặc kiểm tra một bản cài đặt receiver thụ động chưa được giải quyết bằng một inspector độc lập đã cài đặt |
| `omnitron fleet rollout user-enrollment <file>` | Kiểm tra chỉ-đọc một trình quản lý người dùng Linux đã đăng ký trước khi xây dựng `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Đặt hoặc kiểm tra một tệp lưu trữ operator của trình quản lý người dùng Linux đã được xem xét mà không kích hoạt |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Quan sát một trình quản lý người dùng Linux đã đăng ký và trả về kế hoạch để phê duyệt riêng |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Chuyển giao kế hoạch trình quản lý người dùng đã được xem xét tới người nhận đã đăng ký mà không áp dụng |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Thực thi một lần (`execute`) hoặc quan sát (`observe`) chính xác lệnh trình quản lý người dùng đã được phê duyệt |

Đối với hệ thống Linux đã đăng ký, hãy làm theo [phân phối và chuyển đổi](./cluster.md#linux-system-delivery).
Đối với tài nguyên ứng dụng, hãy xem [dàn dựng và xuất bản gateway](./releases.md#prepare-gateway).

## Cụm (bầu chọn leader) {#cluster-leader-election}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron cluster status` | Quyền hạn đã xác nhận, lý do, độ mới của lease, epoch và các thao tác bị giới hạn theo người nhận. Hỗ trợ `--json` |
| `omnitron cluster step-down` | Giải phóng lease hiện tại với tư cách quản trị viên |

Các thao tác cụm yêu cầu `cluster.enabled: true` trong cấu hình daemon.

## Secrets (mã hóa khi lưu trữ) {#secrets-encrypted-at-rest}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron secret set <key>` | Lưu một secret bằng cách nhập ẩn trên terminal hoặc qua stdin |
| `omnitron secret set <key> --stdin` | Nhập tường minh qua stdin phục vụ tự động hóa |
| `omnitron secret get <key>` | Đọc một secret đã được giải mã |
| `omnitron secret list` | Liệt kê tất cả các khóa (giá trị được ẩn) |
| `omnitron secret delete <key>` | Xóa một secret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Tạo mới hoặc xoay vòng một cách nguyên tử `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` bên trong `0700`) từ một vault JSON secret `{ "user", "password" }` cho [kiểm tra trạng thái JSON-RPC có giới hạn](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` kết nối tới controller cục bộ đang hoạt động đã chọn,
thực hiện một lần đọc vault, kiểm tra hợp lệ `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`)
và các token thông tin xác thực ASCII in được (từ chối `"`, `#`, `\` và `:` trong `user`),
tuần tự hóa các tiến trình ghi đồng thời thông qua thư mục staging `0700` `.{name}.pending`,
gọi `fsync` cho tệp và thư mục cha, rồi đổi tên `health.netrc` vào đúng vị trí
một cách nguyên tử. Lệnh từ chối symlink, hardlink, các tệp không được quản lý,
sai mode/UID hoặc kích thước > 4096 byte; một tiến trình ghi bị gián đoạn sẽ để lại
`.{name}.pending` chặn các lần đồng bộ mới cho đến khi người vận hành xác minh
tiến trình đã thoát và dọn dẹp thư mục staging. Hãy mount thư mục cha ở chế độ
chỉ đọc vào container thay vì bind trực tiếp tệp.

Daemon lưu trữ một envelope đã mã hóa trong kho trạng thái SQLite của nó; tệp
`~/.omnitron/secrets.enc` trước đây là nguồn di chuyển dữ liệu kế thừa. Một daemon
đang chạy nắm quyền ghi vào vault. Một lời gọi ghi RPC bị từ chối không bao giờ
fallback sang việc thay đổi các tệp của nó.

Bỏ qua giá trị để nhập không hiển thị ký tự trên terminal, hoặc truyền giá trị
từ một nguồn an toàn qua stdin. Dữ liệu đầu vào được giới hạn ở mức 64 KiB; một
ký tự LF hoặc CRLF cuối cùng sẽ bị loại bỏ. Đầu vào rỗng và việc xung đột giữa
nguồn tham số vị trí/`--stdin` đều bị từ chối. Các giá trị truyền theo vị trí vẫn
tương thích nhưng sẽ phát cảnh báo vì lịch sử shell và tham số tiến trình có thể
làm lộ chúng. `secret get` cố ý in giá trị ra; chỉ sử dụng lệnh này khi bạn thực
sự muốn xuất giá trị đó.

Giữ các tham chiếu trong cấu hình dự án, ví dụ
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Các tham chiếu giúp
giới hạn ứng dụng nào được nhận giá trị. Không đặt thông tin xác thực trong mã
nguồn, bundle frontend hoặc tham số dòng lệnh. Mã hóa khi lưu trữ không loại bỏ
nhu cầu bảo vệ passphrase của vault, các bản sao lưu trạng thái và tài khoản máy chủ.

Quá trình triển khai từ xa gửi cấu hình đã phân giải và môi trường migration thông qua
kênh SSH stdin của Xec, thay vì nhúng thông tin xác thực vào tham số dòng lệnh.
Deployment lease hiện có vẫn rào chắn các thao tác đó. Cấu hình node được hiện
thực hóa thành các tệp riêng tư (0600) để các ứng dụng có thể khởi động lại độc lập
với controller; quản trị viên của máy chủ đó có thể đọc tệp này. Đầu ra của
migration sử dụng bộ ẩn thông tin chẩn đoán chung, nhưng các ứng dụng vẫn phải tránh
tự in ra các giá trị secret. Các migration thất bại hoặc bị gián đoạn không được
tự động thử lại: hãy kiểm tra sổ cái của chúng trước khi quyết định có chạy lại hay không.

## Triển khai {#deployment}

### Triển khai dự án — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` thực thi một pipeline triển khai một bước đã đăng ký
(được kiểm tra đối chiếu với `OMNITRON_DEPLOYMENT_TARGET` — xem
[Xác minh biên nhận triển khai](./releases.md#deployment-target)) hoặc một lần
thay thế bản phát hành bất biến nguyên bản đã được xem xét:

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

Bạn cũng có thể triển khai hoặc rollback trực tiếp một bản phát hành đã build
thông qua `omnitron stack start <project> <stack> --release <id>`. Việc quay lại
bản phát hành trước đó sử dụng cùng quy trình đã xem xét với ID trước đó. Đối với
một stack cục bộ, hãy xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack).

`omnitron deploy app` và `omnitron rollback` được giữ lại dưới dạng lệnh từ chối:
chúng thoát với mã khác không mà không làm thay đổi ứng dụng vì luồng theo từng
ứng dụng trước đây của chúng không thể cài đặt phiên bản được yêu cầu lẫn khôi phục
artifact trước đó. Các mutation RPC tương ứng cũng từ chối trước khi thực hiện
thay đổi cơ sở dữ liệu hoặc tiến trình.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Build một artifact ứng dụng mà không phát hành hay khởi chạy nó. Để build một bản
phát hành kèm theo source commit, manifest và các gate, hãy sử dụng
`omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Hiển thị các địa chỉ onion dịch vụ ẩn Tor cho mọi container Tor trên máy này,
hoặc thu hẹp phạm vi về một `[project]` và `[stack]` cụ thể. Hỗ trợ cờ toàn cục `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Hạ tầng {#infrastructure}

Quản lý các container hạ tầng (Postgres / Redis / MinIO /
tùy chỉnh) được cấp phát theo `omnitronConfig.infrastructure` của từng ứng dụng.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron infra up` | Cấp phát và khởi chạy tất cả các dịch vụ hạ tầng |
| `omnitron infra down` | Xóa các container thuộc cấu hình độc lập hiện tại và giữ nguyên các volume của chúng. Tùy chọn kế thừa `--volumes` bị từ chối. |
| `omnitron infra status [--stack <project>/<stack>]` (bí danh `infra ps`) | Kiểm tra máy chủ này, hoặc phân giải một stack đã đăng ký và hiển thị các container cục bộ hoặc các quan sát theo từng node từ xa của nó. [Đọc bảng kiểm kê](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Xem log của một hoặc tất cả các dịch vụ hạ tầng |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy một câu lệnh SQL. Lệnh này trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Khi có `--stack`, xem trước (`--dry-run`), thực thi (`--review` + `--request-id` sau khi dừng các ứng dụng với `--keep-infrastructure`) hoặc kiểm tra (`--status`) các migration thông qua chủ sở hữu stack đã đăng ký (`OmnitronProject`); thêm `--release <id> --ledger <file>` cho các migration bản phát hành cục bộ đã chuẩn bị sẵn với sổ cái theo từng chương trình. Khi không có `--stack` trên một hệ sinh thái độc lập, chạy các script `pnpm run migrate` của workspace theo thứ tự phụ thuộc. Xem [Di chuyển cơ sở dữ liệu](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Tạo lại các container thuộc quyền sở hữu bằng các volume hiện có của chúng. |

Các thao tác thay đổi hạ tầng trực tiếp yêu cầu một bản cài đặt độc lập. Đối với
các dự án khai báo stack có tên, hãy sử dụng vòng đời dự án và stack để cấp phát
hoặc gỡ bỏ container. Một node đã tham gia cần được chấp nhận thông qua giao thức
vòng đời cụm. Các thao tác container trực tiếp sẽ xác minh quyền sở hữu và sử
dụng Docker ID quan sát được trước khi gỡ bỏ.

## Pipeline (tự động hóa Xec) {#pipelines-xec-automation}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron pipeline check <file>` | Kiểm tra hợp lệ một định nghĩa JSON và đồ thị phụ thuộc của nó ngoại tuyến |
| `omnitron pipeline list` | Liệt kê tất cả các pipeline |
| `omnitron pipeline show <id>` | Kiểm tra một định nghĩa và bản sửa đổi hiện tại của nó |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tạo một định nghĩa JSON, hoặc thay thế bản sửa đổi đã được xem xét của nó mà không ghi đè các chỉnh sửa đồng thời |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Lưu trữ bền vững một yêu cầu ổn định đã được xem xét mà chưa thực thi nó |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Tiếp nhận và khởi chạy một yêu cầu đã chuẩn bị đúng một lần |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tiếp tục một điểm kiểm tra đã được xem xét mà không chạy lại các công việc đã hoàn thành |
| `omnitron pipeline reconcile <runId>` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối công việc mới |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Đọc bản sửa đổi hiện tại và gửi nó đi thực thi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Kiểm tra các bước, số lần thử, trạng thái, kết quả từng bước `· remote command <unconfirmed\|completed>`, cảnh báo công việc từ xa trên các lần chạy `cancelling`/`cancelled`/`interrupted`, đầu ra được lưu giữ và xác minh biên nhận shell tùy chọn |
| `omnitron pipeline cancel <runId>` | Yêu cầu hủy và chờ quá trình thực thi thuộc quyền sở hữu (cảnh báo xác minh công việc từ xa trước khi thử lại; in `status` và cảnh báo về các bước `unconfirmed`; khi phản hồi RPC bị mất hoặc thất bại, đọc `getRunStatus` và xuất ra `{ runId, outcome: 'unconfirmed', observedStatus }` với mã thoát `1`) |

Tất cả các phương thức RPC của pipeline đều yêu cầu quyền `admin`. Tham số là dữ liệu,
không phải phép thay thế mã nguồn. Các lần chạy thất bại, bị hủy và bị gián đoạn sẽ
trả về mã thoát khác không cho lệnh kiểm tra trạng thái. Xem [Tự động hóa Xec](./automation.md)
để biết các định nghĩa, giới hạn và hành vi khôi phục.

## Sao lưu {#backups}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron backup create [database]` | Sao lưu một cơ sở dữ liệu, hoặc toàn bộ cơ sở dữ liệu của stack được cấp phát cục bộ nếu không truyền tham số |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Chụp lại nội dung các object hiện tại của một bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Chụp lại danh tính onion của một stack |
| `omnitron backup full` | Duyệt qua các cơ sở dữ liệu của stack, các MinIO bucket đã khai báo, khóa Tor và trạng thái daemon trên host này |
| `omnitron backup list` | Liệt kê các bản sao lưu kèm ID, stack, đích và bucket của chúng |
| `omnitron backup restore <id>` | Khôi phục về nguồn gốc đã ghi nhận |
| `omnitron backup schedule <target> <cron>` | Lập lịch cho một cơ sở dữ liệu, `all` cơ sở dữ liệu, hoặc một lượt `full` |
| `omnitron backup schedules` | Hiển thị các lịch đã cấu hình, kết quả gần nhất và lần chạy tiếp theo của chúng |
| `omnitron backup unschedule <target>` | Xóa một lịch |

Để bỏ qua một cơ sở dữ liệu cục bộ khỏi lượt chạy định kỳ `all` hoặc `full`, hãy cấu hình
[loại trừ cơ sở dữ liệu theo lịch](./configuration.md#scheduled-database-exclusions)
trên daemon sở hữu lịch đó. `omnitron backup schedules` xác định các cơ sở dữ liệu chỉ
khả dụng cho việc sao lưu thủ công. Đầu ra JSON của lệnh này bao gồm
`scheduledDatabaseExclusions` đã nạp và `excludedDatabases` của từng lượt chạy. Lệnh thủ công
`omnitron backup create catalog/dev/cache` vẫn chụp lại cơ sở dữ liệu đã chọn.

Hãy chỉ định rõ project và stack khi sao lưu tài nguyên. Hạ tầng được giữ lại
trong khi các tiến trình ghi của ứng dụng bị dừng vẫn có thể định địa chỉ được. Daemon
xác minh quyền sở hữu container và sử dụng ID bất biến của nó. Chỉ mục lưu trữ ghi nhận
project, stack và bucket; thao tác khôi phục sẽ từ chối nguồn gốc không khả dụng thay vì
chọn một stack khác. Các bản lưu trữ cũ không có metadata nguồn gốc yêu cầu phải có đúng
một đích cục bộ hợp lệ. Các bản lưu trữ object cũ tham chiếu tới bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Việc tạo và khôi phục yêu cầu quyền quản trị viên. Client CLI và Console dùng chung
hợp đồng Netron `OmnitronBackups`; `createArtifactBackup` chấp nhận
`{ project, stack, kind: 'storage-objects', bucket }` hoặc
`{ project, stack, kind: 'tor-keys' }`.

Một lượt `full` báo cáo độc lập từng đích, bao gồm cả danh sách kiểm kê các bucket
chưa khai báo và các lỗi. Lượt này bao phủ các tài nguyên đã cấp phát trên daemon tiếp nhận;
nó không tự động liên hệ với các daemon từ xa. Danh sách kiểm kê bucket MinIO lấy
từ trường `buckets` đã khai báo của stack. Thao tác chụp artifact tường minh có thể chỉ định
một bucket khác trên cùng dịch vụ đã cấp phát đó.

Nội dung object được truyền luồng qua pipeline sao lưu dùng chung với mức độ đồng thời bị giới hạn.
Mỗi thao tác sở hữu một thư mục thông tin xác thực riêng tư; thông tin xác thực không xuất hiện
trong các tham số lệnh trên host. Một snapshot chỉ được công bố sau khi truyền tải và xác thực
bản lưu trữ hoàn tất. Các thay đổi về danh sách kiểm kê trong quá trình sao chép, tên object không
được hỗ trợ và các tên xung đột trên hệ thống tệp di động sẽ gây ra lỗi tường minh.

Các bản lưu trữ object này bảo toàn các byte hiện tại, không lưu lịch sử phiên bản S3, chính sách,
metadata của object hay thẻ (tag). Một lượt chạy đầy đủ không phải là snapshot nguyên tử xuyên suốt các dịch vụ.
Hãy tạm dừng các tiến trình ghi khi cần tính nhất quán ở tầng ứng dụng. Thao tác khôi phục sẽ ghi đè
các khóa có trong bản lưu trữ, giữ nguyên các khóa khác và yêu cầu bucket phải tồn tại sẵn. Nếu quá trình
khôi phục bị gián đoạn, hãy đối soát đích trước khi cho các tiến trình ghi chạy lại.

Các bản dump cơ sở dữ liệu sử dụng một tệp tạm riêng tư và một hạn mức thời gian duy nhất cho tiến trình cục bộ,
quá trình nén, ghi tệp và công bố. Hạn mức truyền tải cơ sở dữ liệu mặc định là
30 phút cho mỗi lần dump hoặc khôi phục. Hãy cấu hình nó trên từng daemon, như được mô tả trong
[chính sách sao lưu cơ sở dữ liệu](./configuration.md#database-backup-policy). Đích đến
được tạo theo chế độ độc quyền; tệp đã tồn tại sẽ không bao giờ bị ghi đè. Nội dung tệp và
thư mục chứa được đồng bộ xuống đĩa trước khi xác nhận công bố thành công. Nếu không thể xác nhận
việc công bố hoặc lập chỉ mục, tệp đích hoàn chỉnh sẽ được giữ lại và thông báo lỗi
sẽ nêu rõ tên tệp cùng tình trạng chưa chắc chắn. Hãy kiểm tra đường dẫn đó và chỉ mục sao lưu
trước khi lặp lại thao tác.

Các bản ghi `.meta.json` lịch sử chỉ bị xóa sau khi chỉ mục SQLite xác nhận bền vững
cùng danh tính và metadata đó. Lỗi cơ sở dữ liệu, bản ghi xung đột hoặc việc xóa tệp
thất bại sẽ giữ lại tệp nguồn để thử lại sau. Cơ chế này bảo vệ chỉ mục;
nó không xác minh rằng bản lưu trữ có thể khôi phục được dữ liệu của ứng dụng hay không.

Các yêu cầu thất bại, chụp không trọn vẹn và một lượt chụp rỗng sẽ trả về mã thoát CLI
khác 0. Các thay đổi về khôi phục và lịch biểu yêu cầu xác nhận thành công rõ ràng.
Các lệnh đọc phân biệt giữa dữ liệu chẩn đoán bị thiếu với chỉ mục rỗng, đồng thời vẫn
hiển thị các stack chưa được bao phủ khi không có bản sao lưu hay lịch nào tồn tại. Một lượt chạy
theo lịch từng thất bại trước đó vẫn tiếp tục hiển thị như một cảnh báo trong truy vấn trạng thái thành công.

`omnitron backup schedules` báo cáo hạn mức truyền tải cơ sở dữ liệu hiệu lực và
`databaseFreshness` (`source: 'postgres-index'`, phân chia các cơ sở dữ liệu PostgreSQL
cục bộ đã kiểm kê thành `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, cùng với `unreachableStacks` và `inventoryIncomplete`,
cũng được bao gồm trong `omnitron backup list`) bên cạnh
các lịch và kết quả gần nhất của chúng; `--json` trả về cùng dữ liệu chẩn đoán đó.
Hạn mức hết hạn được tính là một thao tác thất bại, không bao giờ là bản sao lưu một phần thành công.
Quá trình khôi phục PostgreSQL bỏ qua các tệp khởi động `psql` cá nhân và dừng lại ngay tại lỗi SQL
đầu tiên. Cả lỗi SQL lẫn quá thời gian đều không hoàn tác (rollback) các câu lệnh đã được áp dụng lên
đích: thao tác khôi phục không phải là một giao dịch đơn lẻ. Hãy giữ các tiến trình ghi ở trạng thái dừng
và kiểm tra đích trước khi quyết định khôi phục lại hay phục hồi theo cách khác.

Việc Docker client cục bộ thoát không chứng minh được rằng lệnh bên trong container của nó đã
dừng. Pipeline sẽ báo cáo việc dọn dẹp chưa hoàn tất thay vì khẳng định đã chấm dứt tiến trình.
Hạn mức cơ sở dữ liệu áp dụng cho từng lần dump hoặc khôi phục PostgreSQL trên daemon này;
các lượt truyền tải S3 và bản lưu trữ Tor có giới hạn riêng. Ghi đè theo từng cơ sở dữ liệu và
cơ chế xác minh chấm dứt exec bên trong container chưa được triển khai.

### Kiểm tra và đối soát một thao tác {#backup-operation-recovery}

**Có từ Omnitron 0.4.13.** Các lệnh này công khai hợp đồng thao tác
`OmnitronBackups` hiện có. Chúng sử dụng cùng biên nhận (receipt) với controller;
không có sổ đăng ký tác vụ CLI riêng biệt.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` liệt kê các lần thử sao lưu và khôi phục chưa hoàn tất. Khi truyền một UUID đầy đủ,
lệnh sẽ đọc lần thử đó, bao gồm cả lịch sử kết thúc của nó. Thao tác kiểm tra chỉ có quyền đọc.
Việc hủy và đối soát yêu cầu quyền quản trị viên và đúng phiên bản (revision)
đã kiểm tra. Một revision cũ sẽ thất bại mà không tự động lấy revision mới hơn để
lặp lại hành động.

`reconcile` quan sát cùng một lượt thực thi đó; nó không bao giờ lặp lại một lần dump hay khôi phục.
`cancel` yêu cầu bên sở hữu dừng lần thử đó và chờ xác nhận trong khoảng thời gian giới hạn.
Một lần đối soát thành công có thể trả về bản sao lưu **failed**: điều đó có nghĩa là việc dừng
thực thi đã được xác nhận, chứ không phải một bản lưu trữ đã được tạo. Kết quả chưa hoàn tất hoặc chưa rõ
trả về mã thoát khác 0 và `BACKUP_OUTCOME_UNCONFIRMED`, kèm theo toàn bộ
biên nhận trong lỗi JSON. Một lần thử chưa được xem xét vẫn giữ quyền chiếm giữ tài nguyên của nó. Cả hai lệnh đều không nâng cấp
bản lưu trữ chưa hoàn chỉnh hay tự tạo container ID khi việc tạo container chưa được xác nhận.

Trong backend được build với `982499fb`, một lượt truyền tải cơ sở dữ liệu hết hạn sẽ mang
mã `BACKUP_DEADLINE_EXCEEDED`. Hãy đọc trường `state` của nó trước khi hành động. Biên nhận `failed`
xác nhận rằng quá trình thực thi đã kết thúc. Biên nhận `unknown` có nghĩa là đã quá hạn mức
và quá trình thực thi vẫn cần được đối soát. UUID của thao tác liên kết biên nhận với chẩn đoán
của daemon kèm theo pha truyền tải và số byte của bản lưu trữ. Ở các bản build cũ hơn, hãy tra cứu
lượt chạy theo lịch tương ứng hoặc lỗi của daemon khi biên nhận chỉ báo cáo `BACKUP_FAILED`.

### Xem xét bản sao lưu chưa rõ trạng thái {#backup-unknown-review}

**Có từ Omnitron 0.4.13.** Khi việc đối soát trên executor không thể xác định kết quả của
một bản sao lưu cơ sở dữ liệu, quản trị viên có thể dùng `omnitron backup acknowledge`
để cho phép thực hiện một bản sao lưu mới mà không khẳng định bản sao lưu cũ đã thành công, thất bại hay đã dừng:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Lệnh này ghi nhận tác nhân đã xác thực, lý do, dấu thời gian và revision đã xem xét
vào biên nhận gốc. Trạng thái của nó vẫn là `unknown`; không có bằng chứng hoàn tất
hay bản lưu trữ được chứng nhận nào. Các bản lưu trữ hiện có và các tệp tạm chưa giải quyết
vẫn được giữ nguyên. ID thao tác cũ không thể chạy lại. Một ID sao lưu **mới** có thể
chiếm quyền thao tác trên cơ sở dữ liệu, trong khi việc khôi phục và các tác động khác lên tài nguyên đó vẫn bị chặn
cho đến khi quá trình đối soát gốc xác nhận lượt thực thi cũ đã dừng hoặc không còn tồn tại.
Controller từ chối việc xem xét khi nó vẫn đang sở hữu lần thử đó hoặc đang chuẩn bị
bàn giao runtime. `backup operations` tiếp tục hiển thị các lần thử chưa rõ trạng thái đã được xem xét.

Mã thoát bằng 0 chỉ xác nhận rằng quyết định xem xét đã được ghi nhận. Sau một phản hồi bị gián đoạn,
hãy kiểm tra biên nhận gốc thay vì lặp lại quyết định với một revision mới hơn.
Thao tác hủy và đối soát vẫn giữ các bước kiểm tra kết quả riêng của chúng.

Đối với controller có phiên bản trước khi có RPC này, `--offline` sử dụng cùng nhật ký thao tác (operation journal).
Tùy chọn này yêu cầu toàn bộ các dịch vụ được quản lý phải được dừng theo vòng đời bình thường,
bên sở hữu đã ghi nhận phải tắt sạch sẽ cùng bằng chứng tiến trình gốc, và runtime được chọn
phải hỗ trợ xem xét sao lưu. Bản thân lệnh này **không** tự dừng các dịch vụ. Hãy chuẩn bị
khung thời gian bảo trì và phương án hoàn tác (rollback) trước khi đi theo luồng này; lệnh trực tuyến thông thường
không yêu cầu tắt dịch vụ trên một controller có hỗ trợ.

Một khi quyết định xem xét đã được ghi nhận, việc lựa chọn runtime, thay thế backend và phục hồi
sẽ từ chối bất kỳ controller nào không thể bảo toàn lịch sử đó và các giới hạn khôi phục.
Quá trình rollback phải giữ lại một backend tương thích, ngay cả khi bản phát hành ứng dụng hoặc
bên sở hữu thực thi quay về phiên bản trước đó. Đây là một quyết định cấp phép (admission),
không phải là việc sửa chữa biên nhận thực thi bị thiếu.

Các lịch biểu được lưu bền vững qua các lần khởi động lại daemon; chúng không chạy khi daemon ngừng hoạt động.
Các thao tác chụp đang chạy, khôi phục và lưu giữ theo lịch sẽ chặn việc bàn giao backend. Giai đoạn chuẩn bị
sẽ tạm dừng việc tiếp nhận lịch biểu, và một lần bàn giao bị hủy bỏ sẽ kích hoạt lại các lịch biểu đã lưu.

Omnitron 0.4.9 cũng cô lập các thao tác `OmnitronBackups.deleteBackup` tường minh.
Việc xóa bản lưu trữ diễn ra bất đồng bộ, vì vậy việc xóa tệp lớn không làm dừng
RPC hay heartbeat. Thao tác khôi phục và xóa trên cùng một bản lưu trữ được tuần tự hóa; các bản lưu trữ độc lập
vẫn hoạt động độc lập. Một thao tác xóa chỉ được xác nhận sau khi cả tệp và
mục chỉ mục của nó đều đã bị gỡ bỏ. Khi gặp lỗi, hãy kiểm tra ID được báo cáo trước khi thử lại:
các tệp có thể đã không còn trong khi chỉ mục vẫn giữ trạng thái dọn dẹp dang dở.
Việc liệt kê không bao giờ ngầm hoàn tất thao tác xóa đó.

## Kubernetes {#kubernetes}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Liệt kê các Kubernetes pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Thay đổi số lượng bản sao (scale) của một deployment |

## Node (máy chủ hạ tầng) {#nodes-infrastructure-machines}

Đăng ký các máy vật lý / máy ảo cho các tác vụ fleet và triển khai từ xa. Khác với `remote daemons` — node là các đích SSH có thể chạy hoặc không chạy daemon.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron node list` (bí danh `ls`) | Danh sách các node đã đăng ký và kết nối quan sát gần nhất. `--json` trả về ID đầy đủ trong `data.nodes`. |
| `omnitron node add ...` | Đăng ký một node (xem các cờ bên dưới) |
| `omnitron node update <id> ...` | Cập nhật một node |
| `omnitron node remove <id>` (bí danh `rm`) | Xóa một node |
| `omnitron node check [id]` | Kiểm tra kết nối (tất cả node nếu bỏ trống) |
| `omnitron node ssh-keys` | Liệt kê các SSH key hiện có từ `~/.ssh/` |
| `omnitron node reconcile <node>` | Kiểm tra các metric lịch sử chưa được xác minh; chỉ dành cho quản trị viên |
| `omnitron node alert-drill <node> [--reconnect]` | Đưa vào hàng đợi và xác minh một [sự cố thử nghiệm được đánh dấu](./observability.md#alert-drill) từ một worker đã ghi danh. Yêu cầu quyền quản trị viên. |

Sử dụng `omnitron --json node list` cho tự động hóa fleet. Mỗi node bao gồm ID đầy đủ, các endpoint, runtime, tag và trạng thái gần nhất. Trạng thái null có nghĩa là controller chưa có quan sát nào. Lệnh tương tự cũng hoạt động với các controller cũ hơn.

Công cụ trình duyệt và CLI diễn giải kết quả node-check thô có thể import `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` và các kiểu `OmnitronCheck` / `OmnitronFinding` từ `@omnitron-dev/omnitron/node-check`. Nó phân loại mọi quan sát thành `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` để tình trạng hết thời gian chờ SSH hoặc đầu ra sai định dạng không bao giờ bị hiểu nhầm là `not-installed` hoặc `not-running`.

Đối với xác thực bằng SSH key, registry của node lưu trữ tham chiếu tệp hoặc private key đã mã hóa. Khi đọc hoặc chỉnh sửa một node, giao diện sẽ hiển thị **Keep stored key** đối với key nội tuyến. Việc thay đổi host, port hoặc tài khoản SSH của node yêu cầu lựa chọn thông tin xác thực một cách tường minh. Các key nội tuyến hiện có được chuyển vào vault trong quá trình khởi động. Nếu vault không khả dụng, thông tin xác thực ban đầu được giữ lại để khôi phục và controller báo cáo quá trình di trú đang chờ xử lý.

`node reconcile` là thao tác chỉ đọc trừ khi cung cấp `--restore`. Lệnh so sánh các mẫu nguồn được giữ lại với PostgreSQL bằng timestamp gốc, giá trị và các nhãn đã chuẩn hóa. Các mẫu khớp sẽ được tái sử dụng; các mẫu bị thiếu được khôi phục thông qua giao dịch lưu trữ bền vững của Titan. Nguồn chỉ chấp nhận bằng chứng sau khi commit đó hoàn tất.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` mặc định là `1` và chấp nhận `1..2000`; một trang chứa tối đa 256 mục và 2 MiB. Đầu ra JSON bao gồm số lượng, các hàng nguồn chưa được giải quyết và một đối tượng `continuation`. Tiếp tục `after`, `through` và `epoch` của nó bằng cách sử dụng `--after`, `--through` và `--epoch`. Sau khi xác nhận (acknowledgement) thất bại, hãy thử lại cùng một con trỏ (cursor). Việc lặp lại một bản sửa lỗi đã hoàn tất sẽ không tạo ra mẫu mới.

Nguồn phải hỗ trợ giao thức đối soát (reconciliation protocol). Một node cũ hơn không có mục chưa được xác minh sẽ phản hồi như một thao tác không làm gì (no-op). Đối với một node cũ hơn bị thiếu dữ liệu, hãy chuẩn bị bản cập nhật tương thích hoặc một worker bảo trì đã được duyệt; lệnh này không âm thầm thực thi mã SSH. Xem [đối soát lịch sử](./cluster.md#reconcile-historical-metric-receipts).

### Các cờ của `omnitron node add` {#omnitron-node-add-flags}

| Cờ | Bắt buộc | Mặc định |
| ---- | -------- | ------- |
| `--name <name>` | có | — |
| `--host <host>` | có | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (hoặc `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Dấu nhắc terminal ẩn, hoặc đọc từ pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Với `--ssh-secret-stdin`, một terminal tương tác sẽ hiển thị dấu nhắc được che: **Enter** gửi mật khẩu hoặc cụm mật khẩu key, và **Ctrl+C** hủy bỏ mà không thay đổi node. Pipe được đọc cho đến EOF; một ký tự LF/CRLF cuối cùng được loại bỏ, trong khi khoảng trắng được giữ nguyên. Đầu vào giới hạn ở 64 KiB. Secret không bao giờ là đối số dòng lệnh.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Trên `node update`, secret thuộc về phương thức xác thực đã đăng ký của node trừ khi `--ssh-auth` thay đổi nó một cách tường minh. Do đó, một node hiện có đang xác thực bằng key có thể nhận cụm mật khẩu key mà không cần lặp lại `--ssh-auth key`.

## Webapp (giao diện Console) {#webapp-console-ui}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Build gói React + Vite |
| `omnitron webapp start [-f]` | Khởi động Console và bật tự động khởi động (autostart); `-f, --force` thay thế tường minh container thuộc sở hữu của instance này |
| `omnitron webapp stop` | Dừng Console của instance này và tắt tự động khởi động |
| `omnitron webapp status` | Đọc trạng thái container và địa chỉ được công bố |
| `omnitron webapp open` | Mở Console, tạm thời khởi động nếu cần mà không thay đổi tự động khởi động |

Omnitron 0.4.13 cung cấp một vòng đời Console duy nhất cho CLI và daemon. Lệnh start sử dụng socket quản trị viên cục bộ của daemon đang phục vụ cùng các cổng và chính sách công bố đã cấu hình của nó. Lệnh status và stop kiểm tra Docker một cách độc lập, do đó một backend bị lỗi không ngăn cản việc dừng Console của nó. Một bản cập nhật runtime đã được duyệt đang hoạt động sẽ giữ quyền đối với các thay đổi Console cho đến khi biên nhận của nó đạt trạng thái kết thúc. Các thao tác vòng đời cục bộ này sử dụng cơ chế khóa gốc của macOS/Linux.

Cả năm lệnh đều hỗ trợ cờ toàn cục `--json`. Đầu ra của build bao gồm `distPath` và `durationMs`; đầu ra tiến trình con của trình build được ghi lại. Lệnh start báo cáo `running`, `healthy`, `port`, `url` và `autoStart` được quan sát; lệnh stop báo cáo `stopped` và `autoStart`. Giá trị `autoStart` là null nghĩa là không có cấu hình daemon đã lưu nào tồn tại để cập nhật. Lệnh open đợi trình khởi chạy trình duyệt hệ thống và báo cáo `browserOpened` cùng việc nó có khởi động Console trước đó hay không.

Các lỗi vòng đời phân biệt `outcome: "not-started"` (ví dụ, daemon vắng mặt), `"unknown"` (thao tác container thất bại và có thể đã tạo ra các thay đổi cục bộ), và `"applied"` (hành động Console đã hoàn tất, nhưng một bước tiếp theo, chẳng hạn như mở trình duyệt hệ thống, đã thất bại). Kết quả applied không phải là rollback. Hãy kiểm tra `omnitron --json webapp status` trước khi thử lại.


## Cơ sở tri thức (MCP) {#knowledge-base-mcp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron kb mcp` | Khởi động máy chủ MCP stdio cho các trợ lý AI |
| `omnitron kb index [--full]` | Lập lại chỉ mục cơ sở tri thức (`--watch` được bộ phân tích cú pháp chấp nhận trong `v0.4.51` nhưng chỉ thực hiện lập lại chỉ mục một lần rồi thoát) |
| `omnitron kb status` | Tình trạng và thống kê chỉ mục KB |
| `omnitron kb query <question>` | Kiểm thử một truy vấn đối với KB |

## Mã thoát {#exit-codes}

| Mã | Ý nghĩa |
| ---- | ------- |
| `0`  | Thành công |
| `1`  | Lỗi chung (không thể kết nối daemon, lỗi ủy quyền/RPC, lỗi cấu hình, gate thất bại hoặc có blocker) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, không khớp checksum của `migrate verify`, `OmnitronCluster` không khả dụng trên `cluster status`, hoặc bằng chứng `stack diagnose` / `release status` không đầy đủ |
| `130` | Bị ngắt bởi `Ctrl+C` (`SIGINT`) |

Kết hợp với đầu ra `--json`, điều này đủ để điều khiển bất kỳ pipeline CI hoặc agent nào.

## Mẹo {#tips}

- **`omnitron --json status | jq ...`** — pipe sang jq cho bất kỳ kiểm tra có thể viết script nào.
- **`omnitron logs my-app -f --grep error`** — thu hẹp theo dõi trên một mẫu nóng (hot pattern).
- **`omnitron exec my-app users findById '"u_42"'`** — lưu ý chuỗi JSON được đặt trong dấu ngoặc kép cho đối số.
- **`omnitron status` trước `up`** — kiểm tra những gì đang chạy giúp tránh vô tình khởi động trùng.
- **`omnitron --json`** trong các quy trình agent — không bao giờ phân tích cú pháp đầu ra có định dạng hiển thị; nó không ổn định.

## Bản phát hành (Releases) {#releases}

`omnitron release` build và xác minh các artifact từ các commit của dự án và runtime. Khi gọi `omnitron release build <project> --issuer <node> --run-id <id>`, `--run-id` được xác thực trước khi phân giải các baseline kiểm thử (các ID không hợp lệ hoặc rỗng sẽ thất bại ngay lập tức với `outcome: 'not-started'` và mã thoát `1`). Xem [Bản phát hành và xác minh](./releases.md) để biết các lệnh build, chứng thực (attestation), truyền artifact-store và lưu giữ.

Sử dụng `omnitron release status <project>` để xem trạng thái stack hiện tại, khả năng kết nối node và số lượng ứng dụng bên cạnh các lần triển khai được ghi nhận gần nhất của chúng. `--json` mang cùng bằng chứng đó. Mã thoát `2` báo hiệu một câu trả lời chưa đầy đủ, bao gồm danh tính bản phát hành hiện tại chưa được báo cáo; không được coi đó là "không có gì được triển khai". `release list` và `show` mô tả các artifact của controller và lịch sử kiểm toán, không phải là khẳng định rằng các artifact đó hiện đang chạy.

`omnitron release status <project> --inspect-installed` bổ sung một kiểm tra chỉ đọc tường minh đối với các kho lưu trữ được giữ lại của từng stack, bootstrap và bản build framework được báo cáo. Thao tác này không khởi động lại các ứng dụng hay thay đổi bằng chứng khởi chạy của chúng. Mã SHA-256 của kho lưu trữ và số byte xác định mọi bản phát hành khớp trong danh mục; các sửa đổi, các trường hợp khớp mơ hồ và các backend node không khả dụng vẫn được hiển thị. JSON lưu giữ các kết quả này trong `installed`, tách biệt với các biên nhận khởi chạy đã xác minh và lịch sử kiểm toán. Một bootstrap khớp là một kiểm tra một phần, không phải bằng chứng về toàn bộ mã đã cài đặt hoặc đã nạp. Thao tác này khả dụng cho người xem (viewer) và bị giới hạn bởi các giới hạn về node, kho lưu trữ và thời gian.

## Các lệnh vận hành bổ sung {#additional-operational-commands}

| Lệnh | Hành vi và các tùy chọn quan trọng |
| --- | --- |
| `omnitron stack account <project> <stack>` | Chạy công cụ tài khoản của dự án trên một stack từ xa. `--username` tạo tài khoản và lưu mật khẩu được sinh ra vào vault; `--show` và `--census` kiểm tra tài khoản đó. `--remove` yêu cầu ID tài khoản. Dự án tự cung cấp mô hình vai trò và phần triển khai công cụ của mình. |
| `omnitron stack maintenance <project> <stack> [action]` | Mặc định truy vấn trực tiếp khóa bảo trì của gateway (phân biệt các lỗi truyền tải, kênh dữ liệu, lệnh và JSON mà không cần đọc biến môi trường của container). `on --minutes 15` thiết lập khóa có thời hạn và `off` giải phóng khóa đó (tách biệt các gateway đã dừng khỏi các lần inspect container thất bại). Truyền `--user-hold <hex>` cùng `--json` (không cho phép `--minutes`, được ghim chặt chẽ vào bản phát hành từ xa đã chọn của stack và người nhận đã đăng ký) cho các hành động bảo trì cặp người dùng đã được rà soát gồm `review`, `hold`, `verify` và `release`. |
| `omnitron remote restart <alias> <app>` | Khởi động lại ứng dụng được chỉ định trên một daemon từ xa đã đăng ký. |
| `omnitron fleet rollout import <runtimes...>` | Tiếp nhận các bản build Linux đã niêm phong dưới tài khoản controller. Các lần nhập giống hệt nhau sẽ tái sử dụng mục danh mục bất biến. |
| `omnitron fleet rollout builds` | Liệt kê các commit trong danh mục, kiến trúc, phiên bản Node và digest. Hỗ trợ `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Lưu một batch và bắt đầu quá trình thẩm định. `--stage` phân phối các bản build khớp trong danh mục. `--apply` gửi kế hoạch sau khi mọi node đạt yêu cầu thẩm định. `--wait` theo dõi quá trình thẩm định hoặc kích hoạt. Dùng `--request-id <uuid>` để gửi lệnh theo cách lũy đẳng. |
| `omnitron fleet rollout apply <id>` | Bắt đầu cập nhật backend được quản lý đã rà soát theo đúng thứ tự đã lập kế hoạch. |
| `omnitron fleet rollout status [id]` | Đọc kế hoạch đã lưu (bao gồm `Selection revision at preflight <N>` / `preflightSelectionRevision`) và kết quả của từng máy chủ. Dùng `--wait` để theo dõi. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Kiểm tra một kết quả chưa chắc chắn dựa trên bằng chứng hiện tại của node (dùng `--superseded-by` khi đối soát với một commit đã niêm phong mới hơn). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | Các lệnh phân phối hệ thống Linux đã đăng ký, tiếp nhận/hoàn tất ở phía receiver, niêm phong chuẩn bị, tái xác thực lựa chọn khởi chạy dùng một lần và khôi phục stage-fence thụ động. Xem [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Các lệnh đăng ký chỉ đọc của trình quản lý người dùng Linux, phân phối cặp, gắn kết kế hoạch và bàn giao tiến trình thường trú dùng một lần. Xem [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Lưu giữ các pool tài nguyên tĩnh bất biến qua nhiều bản phát hành trên một node từ xa hoặc cục bộ (`--local`). Xem [Pool tài nguyên tĩnh bất biến](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Quy trình người giám hộ qua Unix socket cục bộ để phê duyệt song phương Ed25519 + X25519 cho các binding hạ tầng kế thừa. Xem [Binding hạ tầng được lưu giữ](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Kiểm tra các CLI provider của Agent Studio đã cài đặt cục bộ và mức độ sẵn sàng của adapter. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Kết nối một adapter thuê bao cục bộ vào không gian làm việc dự án hoặc phòng lập kế hoạch. Xem [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Build và cài đặt Omnitron trên các node đã đăng ký. Bắt đầu với `--dry-run`; `--keep` kiểm soát số phiên bản được giữ lại. Cây làm việc có thay đổi chưa commit yêu cầu `--allow-dirty`. |
| `omnitron secret generate <key>` | Sinh một secret trong vault mà không in giá trị của nó. `--bytes` chấp nhận 16–1024, mặc định 32; `--encoding` chấp nhận base64, base64url hoặc hex. |
| `omnitron secret copy <from> <to>` | Sao chép giá trị giữa các khóa trong vault mà không in ra màn hình. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Sinh cặp mật khẩu RPC và giá trị xác thực bitcoind. Yêu cầu `--user-key` và `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Kiểm tra các dịch vụ trên máy chủ từ xa mà không làm thay đổi chúng. Các bộ chọn tùy chọn có thể lặp lại: `--unit`, `--path`, `--snap`, `--config`. Các khóa cấu hình thông tin xác thực sẽ bị từ chối. |
| `omnitron audit` | Liệt kê các thay đổi ở control plane, mới nhất trước. Lọc bằng `--action`, `--resource`, `--actor` và `--before`. Tiếp tục sang trang tiếp theo với `--before-id <entry-id>`; không kết hợp cả hai tùy chọn con trỏ. `--limit` chấp nhận 1–500, mặc định 50. |

Các chế độ dọn dẹp tài khoản thuộc về công cụ của dự án: `--leftovers` thực hiện kiểm kê, `--leftovers rehearse` xem trước việc xóa trong các transaction được rollback, và `--leftovers apply` yêu cầu xóa và commit chính thức. Hãy kiểm tra kết quả kiểm kê và chính sách của dự án trước khi áp dụng dọn dẹp.

Biên nhận kế hoạch fleet cung cấp `backupOperations` của từng đích. CLI và Console hiển thị ID, revision và tài nguyên của chúng trước khi áp dụng kế hoạch. Các bản lưu trữ đã hoàn tất vẫn khả dụng. Một lần thử đã kết thúc không cần hủy; các lần thử đang hoạt động mới hoặc đã thay đổi cần được rà soát lại. Cơ chế rollback tự động không có quyền hủy các bản sao lưu được bắt đầu sau khi lập kế hoạch.

## Khôi phục fleet và ingress của máy chủ {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` yêu cầu node được chọn khôi phục quá trình kích hoạt bundle từ biên nhận của nó. Hãy sử dụng biên nhận do thao tác liên quan tạo ra; khôi phục không phải là một bản phát hành mới hay một lệnh để triển khai các tệp tùy ý.

`omnitron infra ingress` quản lý ingress thuộc sở hữu của máy chủ một cách độc lập với các stack ứng dụng. Các thao tác điều khiển bằng manifest sử dụng `expectedGeneration` cho các kiểm tra compare-and-swap, nhờ đó một kế hoạch lỗi thời không thể ghi đè trạng thái chủ sở hữu mới hơn:

- `omnitron --json infra ingress configure <host.json>` — thiết lập proxy máy chủ bất biến một lần
- `omnitron --json infra ingress status` — đọc các generation đã cấu hình và quan sát được, `ownerRevisions` và `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kiểm tra tiếp nhận chỉ đọc (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging bất biến + chạy `nginx -t` thực tế (`nativeConfigValidated: true`, trả về `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — phát hành symlink nguyên tử + xác nhận qua loopback (hỗ trợ `preparedOwnerRevision` và `takeover` kế thừa ban đầu)
- `omnitron --json infra ingress remove <manifest.json>` — gỡ bỏ một chủ sở hữu `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — khôi phục một chủ sở hữu bằng `fromGeneration`, `expectedGeneration` và `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — hoàn tác lần bàn giao origin kế thừa ban đầu ở sequence-1 trước khi một tenant khác tham gia
- `omnitron --json infra ingress recover` — đối soát một nhật ký phát hành hoặc tiếp quản bị gián đoạn

Xem [Ingress công khai thuộc sở hữu máy chủ](./infrastructure.md#host-owned-public-ingress) để biết schema manifest và các điều kiện tiên quyết khi tiếp quản.

Đối với một khung thời gian bảo trì có kiểm soát, hãy giữ nguyên tên miền, TLS và các cổng đặt trước của chủ sở hữu, đồng thời dùng `[{ "path": "/", "deny": 503 }]` cho các location của từng route. Xác thực và áp dụng trước khi thay đổi dịch vụ hoặc các điểm gắn kết tĩnh của nó. HTTPS sẽ trả về `503`, `Retry-After: 60` và `Cache-Control: no-store`; các chủ sở hữu khác vẫn giữ nguyên route của họ. Lưu giữ generation trước đó và revision chủ sở hữu bảo trì để dùng cho `infra ingress restore`. Chỉ mở lại lưu lượng sau khi các kiểm tra sẵn sàng nội bộ đạt yêu cầu. Việc khôi phục ingress chỉ thay đổi định tuyến, không thay đổi tiến trình ứng dụng hay dữ liệu. Trạng thái bảo trì được duy trì qua các lần khởi động lại daemon cho đến khi có một lần phát hành hoặc khôi phục rõ ràng.

## Truy cập Console và SSH tương tác {#console-access-and-interactive-ssh}

`omnitron access` và `omnitron terminal` sử dụng cùng các dịch vụ và chính sách như Console.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

Xem [Truy cập Console](./access.md) để biết cách nhập mật khẩu, phân trang tài khoản và thay đổi vai trò nguyên tử. Xem [Không gian làm việc SSH](./terminal.md) để biết về host pin được xác minh độc lập, quyền sở hữu phiên và ngắt kết nối bằng `Ctrl+]`.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Ký bản đăng ký đã rà soát trên máy chủ khởi tạo ngoại tuyến. Cung cấp `--key-file` và `--output` để ghi bản đăng ký đã ký công khai. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Các quyền RPC hiệu lực từ daemon đang chạy |
| `omnitron access users` | Danh bạ tài khoản an toàn, có con trỏ tiếp tục |
| `omnitron access create` | Tạo tài khoản với mật khẩu được đọc từ lời nhắc ẩn hoặc stdin |
| `omnitron access role` | Thay đổi vai trò dạng compare-and-swap và thu hồi phiên |
| `omnitron access revoke` | Thu hồi các phiên của một tài khoản |
| `omnitron node ssh-key` | Kiểm tra hoặc tin cậy tường minh dấu vân tay máy chủ |
| `omnitron node ssh` | Shell tương tác thông qua Xec |
| `omnitron terminal list` | Liệt kê các phiên thuộc sở hữu của người gọi này |
| `omnitron terminal close` | Đóng một terminal đang sở hữu |

## Không gian làm việc tệp {#file-workspace}

`omnitron files` dùng chung dịch vụ tệp được kiểm toán của Console. Các lệnh bao gồm `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` và `upload-abort`. Tất cả đều hỗ trợ `--json`; các thao tác ghi có kiểm tra sử dụng một `--version` đã quan sát. Đối với một thư mục, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` chọn tường minh tệp lưu trữ hoặc thư mục đã khôi phục; `archive-formats --node <source> --to-node <destination>` thăm dò cặp node. Xem [Không gian làm việc tệp](./files.md) để biết các cờ, ví dụ, quyền sở hữu, giới hạn và cách khôi phục.

JSON của lệnh dừng/trạng thái stack bao gồm một `stopOperation` bền vững với xác nhận theo từng node. Một phản hồi bị mất được coi là chưa xác nhận, và CLI sẽ thoát với mã lỗi cho đến khi mọi node bắt buộc xác nhận đã dừng. Xem [dừng stack có xác nhận](./projects.md#confirmed-stack-stops) để biết về cơ chế thử lại, các binding cấp phát hiện có và điều kiện tiên quyết khi nâng cấp.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — nhiệm vụ của từng thành phần
- [Daemon](./daemon.md) — `up` / `down` thực sự làm gì
- [Tham chiếu dịch vụ](./services-reference.md) — bề mặt RPC mà mọi lệnh CLI nhắm tới
- [Console](./console.md) — giao diện đồ họa tương đương
