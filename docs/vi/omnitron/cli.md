---
sidebar_position: 3
id: "vi/omnitron/cli"
slug: "/vi/docs/omnitron/cli"
title: "Tham chiếu CLI"
description: "Tra cứu lệnh theo tác vụ, kiểm tra những gì bản rà soát cho phép và tìm hướng dẫn vận hành tương ứng."
locale: "vi"
canonicalId: "omnitron/cli"
canonicalSha256: "fcd251b3df3a9498"
---

# Tham chiếu CLI {#cli-reference}

`omnitron <command>` là tệp nhị phân duy nhất. Các lệnh quản lý sử dụng Netron RPC
thông qua `~/.omnitron/daemon.sock`. Các lệnh dựng cục bộ, cấu hình và di trú
thực thi ngay trong tiến trình CLI; các tác vụ di trú ứng dụng có thể chạy mà
không cần daemon đang hoạt động.

Sử dụng `omnitron <group> <command> --help` để kiểm tra các tùy chọn trong bản cài đặt của bạn. Trang này bám theo [bản sửa đổi nguồn trong chỉ mục API](../reference/api-index.mdx). Một số lệnh yêu cầu controller mới hơn phiên bản có trong gói đã phát hành.

## Kiểm tra một node đang chạy {#check-a-running-node}

Bắt đầu với các kiểm tra chỉ đọc. Thay `edge` bằng một tên trong danh sách.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Điều bạn muốn biết | Nơi cần xem |
| --- | --- |
| Mã nào đã gửi yêu cầu? | Phiên bản CLI thuộc về máy đang chạy lệnh, ngay cả đối với yêu cầu từ xa. |
| Toàn bộ node đã cập nhật chưa? | So sánh gói và Git commit trong từng hàng backend, owner và guardian. Việc bàn giao backend có thể khiến các vai trò khác vẫn ở bản dựng cũ hơn. |
| Dữ liệu quan sát có mới không? | Kiểm tra **Owner RPC**, độ tuổi của quan sát và owner epoch trước khi diễn giải trạng thái tiến trình. |
| Tại sao một ứng dụng đang chạy lại không có PID? | Một nhóm có thể có nhiều tiến trình. Mở rộng terminal và đọc các hàng tiến trình thụt lề để xem tên, trạng thái và PID của chúng. Dấu gạch ngang nghĩa là không có PID nào được cung cấp cho hàng đó. |
| Ứng dụng đã sẵn sàng phục vụ yêu cầu chưa? | Dùng `omnitron stack status <project> <stack>` để xác nhận trạng thái sức khỏe và bản phát hành. Một tiến trình đang trực tuyến vẫn có thể đang chờ một thành phần phụ thuộc. |

Các peer cũ hơn có thể bỏ qua phiên bản hoặc các tiến trình con. Hãy coi `not reported` là thiếu bằng chứng. Đối với tự động hóa, hãy gọi `omnitron --json remote status edge` và kiểm tra các vai trò cùng thế hệ ứng dụng được trả về.

## Kiểm tra một stack {#inspect-one-stack}

Chọn một câu hỏi và nhập các tên từ `omnitron stack list`. Trình tạo này chỉ
định dạng các lệnh chỉ đọc. Các tên chỉ lưu trong trình duyệt của bạn.
Tự chạy lệnh thu được trên controller dự kiến.

<StackInspection hydrate="visible" locale="vi" />

Ví dụ: bắt đầu bằng một bản chụp nhanh, sau đó chờ hai lần quan sát khỏe mạnh
của cùng các tiến trình đó. Đổi `reports` và `dev` thành project và stack của bạn.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Tại sao phải chờ hai lần?** Một bản thay thế có thể chuyển sang trực tuyến giữa các lần quan sát.
CLI kiểm tra thế hệ, PID và số lần khởi động lại của từng tiến trình, cùng với
bằng chứng về bản phát hành, khởi chạy và hạ tầng. Mọi thay đổi về danh tính sẽ
bắt đầu một cặp quan sát mới. Nếu hết thời gian chờ, stack vẫn được giữ nguyên.

Nếu thiếu điều kiện tiên quyết, hãy [kiểm tra các thay đổi đã lên kế hoạch](#stack-management)
trước khi quyết định khởi chạy. Đối với truyền tải từ xa, hãy đối chiếu thao tác
với [bản ghi triển khai](#trace-a-deployment). Bạn cũng có thể
[kiểm tra cùng phạm vi trong Console](./console.md#workspace-and-stack-scope).

## Tùy chọn toàn cục {#global-options}

| Tùy chọn / Biến môi trường                | Tác dụng                                               |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON cho máy đọc; tắt spinner và định dạng hiển thị    |
| `--version`                               | In ra phiên bản CLI                                    |
| `--help`                                  | Trợ giúp cho từng lệnh                                 |

Các lệnh hỗ trợ `--json` trả về một kết quả `{ "ok": true, "data": ... }`
trên stdout; lỗi sử dụng `{ "ok": false, "error": ... }` trên stderr. Đầu ra cho máy
là một hợp đồng hành động tường minh. Các lệnh không hỗ trợ sẽ từ chối cờ này **trước
khi nạp hoặc thực thi hành động của chúng**, với mã thoát `2`, mã
`JSON_OUTPUT_UNSUPPORTED` và `outcome: "not-started"`; chúng không thực hiện
thao tác rồi mới báo lỗi về đầu ra. Điều này cũng áp dụng cho
`OMNITRON_OUTPUT=json`, các lệnh lồng nhau và alias.

Một lệnh JSON đã khai báo nhưng kết thúc mà không trả về kết quả sẽ báo
`JSON_OUTPUT_CONTRACT_VIOLATION` và `outcome: "unknown"`. Thao tác của nó có thể
đã hoàn tất: hãy kiểm tra trạng thái trước khi thử lại. Các lệnh hữu hạn xác thực đầu ra
của chúng và xả hết stdout và stderr trước khi thoát, nhờ vậy các bản xuất log lớn vẫn đầy đủ
khi được pipe sang tiến trình khác. Hãy kiểm tra cả kết quả JSON lẫn trạng thái thoát.

## Chỉ mục lệnh {#command-index}

| Nhóm | Lệnh |
| ----- | -------- |
| **Vòng đời daemon** | `up`, `down`, `ping`, `kill` |
| **Cài đặt và thay thế backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Cập nhật runtime cục bộ** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Giám sát cấp hệ điều hành** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Bản dựng & bản phát hành controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Chấp nhận bản phát hành** | `stack check-release <project> <stack> <id>` |
| **SDK phát triển** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Project** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topology** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Vòng đời ứng dụng & theo dõi** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Thông tin & hệ thống** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Giám sát** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Co giãn quy mô** | `scale` |
| **Chẩn đoán & lưu trữ** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Lược đồ cơ sở dữ liệu** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Từ xa** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Đội máy (Fleet)** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [phân phối hệ thống Linux](./cluster.md#linux-system-delivery), [dàn dựng gateway](./releases.md#prepare-gateway) |
| **Cụm (Cluster)** | `cluster status`, `cluster step-down` |
| **Bí mật (Secrets)** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Triển khai** | `deploy [project]`, `deploy build` |
| **Hạ tầng & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Sao lưu** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Node** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Quyền truy cập & tệp** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Ứng dụng web** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Cơ sở tri thức** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Không gian làm việc topology {#topology-workspace}

`omnitron topology refresh <project> [stack]` ghi nhận tường minh các khai báo phụ thuộc lúc khởi động
trong SQLite riêng mà không cần khởi chạy ứng dụng. Lệnh yêu cầu quyền admin,
sử dụng các tiến trình đọc tách biệt có giới hạn và trả về lỗi theo từng ứng dụng trong khi vẫn
giữ lại siêu dữ liệu thành công gần nhất. Các thao tác đọc đồ thị vẫn khả dụng cho người xem.
Hãy làm mới sau khi dựng lại ứng dụng hoặc thành phần phụ thuộc; kiểm tra thời gian nguồn/thu thập và
các cảnh báo độ bao phủ bằng `project topology` hoặc `topology show`.

Sử dụng `omnitron topology refresh <project> <stack> --release <id>` để đọc các
khai báo của một ứng viên đã được chuẩn bị cho một stack cục bộ sở hữu độc lập.
Quản trị viên có thể thu thập chúng trong khi bản phát hành trước vẫn đang chạy. Xem
[chuẩn bị bản phát hành cục bộ](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` so sánh chính sách
`capacity` được khai báo của stack với số replica đã cấu hình, sẵn sàng và đã lên kế hoạch,
đồng thời tùy chọn đưa các bổ sung đủ điều kiện vào bản nháp topology.

`omnitron topology show <project> <stack>` đọc vị trí đặt đã cấu hình, mong muốn và quan sát được.
`export` ghi ra JSON di động; `draft <project> <stack> <file>` lưu một
bản nháp có bảo vệ phiên bản sửa đổi; `plan` xác thực bản nháp đó; `apply <project> <stack> <plan-id>`
chấp nhận mục tiêu đó. Việc chấp nhận không làm thay đổi cấu hình thực thi hay chạy một
tác vụ di trú. Xem [rà soát, phân quyền và giới hạn topology](./topology.md).

## Di trú cơ sở dữ liệu {#database-migrations}

`omnitron migrate [status|verify|up|down]` mặc định sử dụng `omnitron.migrations.ts`.
`--config` chọn một cấu hình; `--daemon` chọn tường minh cơ sở dữ liệu
daemon. `up --dry-run` xem trước, `up --to NAME` chọn một tiền tố, và
`down --steps N` khôi phục lùi một hậu tố. `verify` thoát với mã 2 khi tính toàn vẹn
không xác định hoặc không khớp. Việc chạy trực tiếp `up` và `down` yêu cầu bản cài đặt độc lập. Đối với thay đổi lược đồ controller theo cụm, hãy sử dụng quy trình làm việc lược đồ backend đã được rà soát. Xem [cấu hình và khôi phục di trú](./migrations.md).

## Thay thế backend {#backend-replacement}

`backend status --json` báo cáo xem daemon đang chạy có hỗ trợ thực thi thường trú (resident execution) hay không. `backend upgrade <sealed-dist> [--from-check <file>] --check` xác thực một artifact ứng viên và artifact khôi phục (rollback). Khi không có `--check`, lệnh này chỉ thay thế một backend ở chế độ thường trú. `backend abort <checkpoint>` hủy quá trình chuẩn bị trước khi ngừng hoạt động phiên bản cũ; `backend recover <checkpoint>` từ chối chiếm quyền một backend đang chạy không liên quan; nó có thể đối soát (reconcile) một phiên bản kế nhiệm đã được xác minh khi quá trình công bố lựa chọn khởi động bị gián đoạn. Truyền `--check` (`omnitron --json backend recover <checkpoint> --check`) để kiểm tra chỉ đọc đối với một lần kích hoạt bị gián đoạn khi API backend công khai không khả dụng; `--check` không bao giờ cấp quyền điều khiển, ghi biên nhận (receipt) hoặc khởi động backend. Việc thực thi một lần khôi phục đã được rà soát (`--review <sha256>`) yêu cầu một chế độ rõ ràng: `--certified-source` (không cần checkpoint; dành cho bản cài đặt người dùng macOS được quản lý có nguồn chuẩn bị được khôi phục đã công bố chứng chỉ sẵn sàng rồi thoát dưới trạng thái giữ `unconfirmed`), `--current-state` (không cần checkpoint), hoặc `--certified-candidate` (yêu cầu cả tham số vị trí `<checkpoint>` và `--check` hoặc `--review <sha256>`). Việc truyền `--review` cùng tham số vị trí `<checkpoint>` đứng riêng mà không có `--certified-candidate` sẽ bị từ chối để một thao tác kiểm tra không thể vô tình thực thi khôi phục.

`omnitron backend install <sealed-runtime>` sao chép một bản phát hành đã được xác minh vào bộ nhớ lưu trữ lâu dài mà chưa kích hoạt (phát ra `receiverRetentionProtocol: 1` cho các lượt cài đặt phía nhận quản trị và JSON `RuntimeCopyRefused` với `kind: 'runtime-copy-refused'` khi các kiểm tra dự phòng trước khi sao chép từ chối trước lúc copy). `omnitron backend installation [--recovery] --json` báo cáo lựa chọn khởi động, quá trình kích hoạt chưa hoàn tất và (khi có `--recovery`) các bản ghi khôi phục của bản cài đặt đó. `omnitron backend select <sha256>` chỉ chọn một bản phát hành đã cài đặt khi cả backend và execution owner đều đã dừng. Các bản cài đặt đang chạy sử dụng `backend upgrade`; lệnh này ghi nhận (commit) lựa chọn sau khi đã sẵn sàng và giữ lại bản khôi phục (rollback). Trình khởi chạy ổn định là `$OMNITRON_HOME/runtime/bin/omnitron`.

Trình khởi chạy đi theo CLI được chọn trong khi vẫn giữ lại bootstrap quản lý riêng biệt cho việc khôi phục. Nếu một lần cập nhật trước đó khiến trình khởi chạy vẫn ở bản phát hành cũ hơn, hãy chạy `omnitron backend launcher --json` bằng CLI hiện tại. Thao tác này xác minh runtime đã cài đặt được chọn và làm mới trình khởi chạy một cách nguyên tử (atomically) dưới khóa cài đặt. Lệnh này không chọn một backend khác hay khởi động lại dịch vụ hoặc ứng dụng, đồng thời từ chối nếu có một quá trình kích hoạt chưa hoàn tất. Các lệnh gọi trợ giúp (help) và phiên bản (version) thông thường đọc lựa chọn riêng tư mà không lặp lại toàn bộ bước kiểm định artifact của backend; các lần khởi động và chuyển tiếp backend vẫn xác minh toàn bộ sealed runtime.

Trước khi lên lịch khởi động lại owner, hãy cài đặt bản ứng viên, sau đó chạy CLI của bản đó nhắm vào instance.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Kết quả xác định bản phát hành hiện tại, bản phát hành đề xuất và phạm vi migration; việc truyền `--check-return <selected-sha256>` (không tương thích với `--schema-plan`) xác minh cả runtime triển khai và runtime quay lại, các migration hai chiều và bản xem trước hạ tầng khởi động nguội (cold-start) trực tiếp trong một lần kiểm tra chỉ đọc (`returnCheck`). JSON của lệnh cũng báo cáo `directPairRestartProtocol: 1` khi việc thay thế nguội trực tiếp A→C được hỗ trợ và `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) đối với các ứng dụng user-service được controller quản lý cần một lượt phân phối mới hoặc kiểm tra biên nhận trước khi chuyển đổi owner. Bạn có thể chạy kiểm tra này trong khi các ứng dụng vẫn đang trực tuyến. Bước lựa chọn (selection) sẽ lặp lại các kiểm tra dưới khóa cài đặt sau khi backend và owner đã dừng. Một worker được giám sát độc lập với cơ chế điều phối cụm bị tắt sẽ so sánh toàn bộ registry migration SQLite của nó ở cả hai bản phát hành. Các controller, worker đã ghi danh (enrolled) và các bản cài đặt chưa có vai trò được quản lý được chứng minh sẽ so sánh cả hai registry. Các migration của worker bị thay đổi đòi hỏi một quá trình chuyển tiếp dữ liệu riêng biệt. Một lần kiểm tra lựa chọn nguội (cold-selection check) thành công không khẳng định khả năng tương thích của owner đang chạy. Hãy dùng `backend upgrade --check` cho quyết định đó.

Việc rà soát chuyển giao backend nóng (warm backend review) yêu cầu `backendHandoffReviewProtocol: 1` trên controller và guardian. `backend upgrade <sealed-dist> --check --json` báo cáo controller đã được rà soát, mã băm (digest) cấu hình và các lượt sao lưu (backup attempts) chính xác. Khi áp dụng, lệnh chỉ có thể hủy các lượt thử thuộc quyền sở hữu đó thông qua các phiên bản journal của chúng. Bản ứng viên vẫn xác thực checkpoint đã đóng băng trước khi ngừng hoạt động phiên bản cũ; bước rà soát không công bố chứng chỉ khôi phục. Các kết quả không xác định và các lượt sao lưu mới sẽ chặn quá trình chuyển tiếp. Một lệnh nâng cấp độc lập sẽ thực hiện bước kiểm định mới ngay trong lệnh đó; một lệnh `--check` riêng lẻ chỉ là kiểm tra, không phải phê duyệt lưu bền vững. Các kế hoạch fleet và local-sync vẫn giữ nguyên thẩm quyền đã rà soát xuyên suốt các lần gọi.

Đối với các dịch vụ độc lập được hỗ trợ, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` ghi lại một kế hoạch chuyển tiếp riêng tư. `omnitron backend guardian apply <plan> [--check]` xác thực hoặc áp dụng/tiếp tục kế hoạch đó trong khi vẫn giữ nguyên execution owner và các tiến trình ứng dụng. Bản phát hành backend hiện có sẽ được khôi phục dưới guardian đã cập nhật.

`omnitron backend schema prepare <sealed-runtime>` đọc cơ sở dữ liệu master và lưu một kế hoạch cho các phần bổ sung tương thích đã được rà soát rõ ràng. `omnitron backend schema apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó dưới khóa migration dùng chung. Sau khi khôi phục (rollback), `prepare <sealed-runtime> --from-plan <applied-plan>` gắn cùng phần mở rộng đã áp dụng đó vào một bản ứng viên đã sửa lỗi, đồng thời kiểm tra các runtime gốc và lịch sử cơ sở dữ liệu chính xác. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` yêu cầu chính xác kế hoạch đã áp dụng đó cho một lần nâng cấp hoặc khôi phục giữa hai bản phát hành đóng gói (sealed releases) của nó. Các cầu nối cũ (legacy bridges), định nghĩa bị thay đổi, cơ sở dữ liệu lạ và các chuyển đổi schema node cục bộ đều bị từ chối.

**Từ Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` chấp nhận một lựa chọn nguội (cold selection) sau khi phần mở rộng master đã được áp dụng từ trước. Lệnh kiểm tra biên nhận đã công bố riêng tư, các bản phát hành đóng gói gốc, cơ sở dữ liệu thực tế và toàn bộ lịch sử migration. Một bản ứng viên sau này phải có cùng chính xác cây migration master và node như đích của kế hoạch. Lệnh này chỉ kiểm tra cơ sở dữ liệu; nó không áp dụng migration cũng như không phê duyệt phần mở rộng mới. Việc lựa chọn thực tế vẫn yêu cầu backend và owner đã dừng. `--check` cũng thực hiện rà soát hạ tầng thông thường và có thể từ chối khi một thao tác khác vẫn chưa được giải quyết.

Hãy sử dụng CLI của bản ứng viên cho `backend upgrade --check`. Lệnh này kiểm tra các hợp đồng vòng đời (lifecycle contracts) đã khai báo của owner trước khi rút tải (drain) hoặc ủy thác; một owner không tương thích đòi hỏi một quá trình chuyển tiếp owner có kế hoạch. `backend status --json` bao gồm `execution.ownerCapabilities` khi backend báo cáo thông tin này.

### Khôi phục sau khi execution owner gặp sự cố {#recover-after-an-execution-owner-crash}

Việc owner thoát không sạch sẽ có thể để lại các tiến trình ứng dụng vẫn còn sống. Một owner mới không thể tiếp nhận (adopt) các handle tiến trình gốc (native) của chúng, và quá trình khởi động thông thường sẽ từ chối một biên nhận không sạch sẽ trong cùng phiên khởi động máy (same-boot). Hãy bảo toàn bằng chứng sự cố và chuẩn bị một kế hoạch rút tải (drain) và khôi phục (rollback) dành riêng cho node trước khi dừng các ứng dụng còn sống sót.

Trên macOS dùng launchd, hoặc Linux dùng các dịch vụ hệ thống systemd, `omnitron backend owner-reconcile prepare <worker-pids>` niêm phong (seal) một kế hoạch khôi phục riêng tư. Hãy cung cấp mọi PID của ứng dụng, worker và tiến trình con đã được ghi nhận trước sự cố dưới dạng danh sách phân tách bằng dấu phẩy, bao gồm cả các tiến trình không phải Node. Kế hoạch gắn kết vòng đời tiến trình, phiên khởi động máy chủ (host boot), các dịch vụ đã cấu hình, journal của controller và biên nhận owner không sạch sẽ. Linux cũng ghi lại các cgroup đã cấu hình; macOS ghi lại domain launchd, phiên khởi động gốc, các tiến trình con quan sát được và các nhóm tiến trình (process groups) còn được giữ lại của chúng. Lệnh này chỉ ghi các bản ghi kế hoạch/niêm phong riêng tư; nó không mở SQLite, không dừng dịch vụ hoặc gửi tín hiệu tới các ứng dụng. Các kế hoạch đã bị thay đổi hoặc kế hoạch cũ chưa niêm phong đều yêu cầu chuẩn bị lại từ đầu.

Sau bước rút tải (drain) đã được phê duyệt riêng, `omnitron backend owner-reconcile acknowledge <absolute-plan>` yêu cầu các danh tính owner cũ phải đã chết, cả hai dịch vụ được cấu hình đều đã dừng, các nhóm sở hữu quan sát được đều trống, mọi vòng đời đã ghi nhận đều không còn và các execution socket không còn tồn tại trong kernel. Các quan sát không rõ hoặc không đầy đủ, cấu hình, journal, phiên khởi động hoặc kế hoạch bị thay đổi sẽ khiến việc khôi phục bị từ chối. Chỉ một owner socket đã được chứng minh là cũ hỏng (stale) mới được phép xóa. Biên nhận không sạch sẽ ban đầu được lưu trữ lại; nó không bao giờ bị sửa đổi để khai báo là đã tắt máy sạch sẽ.

Trên macOS, bằng chứng này bao gồm các danh tính được cung cấp, các tiến trình con quan sát được và các nhóm tiến trình còn được giữ lại. Người dùng launchd thông thường không có cơ chế cô lập tương đương cgroup: một tiến trình đã tách nhánh (detached) và đổi tiến trình cha (reparented) mà chưa từng được ghi nhận trong nhóm đó thì không thể phát hiện một cách đáng tin cậy. Hãy đưa vào các tiến trình con được ghi nhận độc lập và kiểm toán quá trình rút tải; đừng coi một kết quả tìm kiếm tên tiến trình trống là bằng chứng. Các quan sát gốc qua `ps`, `launchctl`, `sysctl` và `lsof` đều phải thành công.

Hàng rào khởi động (boot fence) trên macOS sử dụng `kern.bootsessionuuid`, được chia sẻ với bước kiểm tra vòng đời tiến trình. Chuỗi `kern.boottime` trước đây có thể bị trôi lệch trong khi cùng một kernel vẫn tiếp tục chạy; dấu thời gian thay đổi không bao giờ chứng minh được máy đã khởi động lại. Một biên nhận cũ không sạch sẽ (dirty legacy receipt) cần được đối soát rõ ràng ngay cả khi nội dung chuỗi của nó khác nhau. Một kế hoạch mới gắn kết UUID hiện tại trong khi vẫn bảo toàn toàn bộ biên nhận gốc và mã băm của nó. Các kế hoạch cũ dựa trên chuỗi thời gian khởi động (boot-time text) phải được chuẩn bị lại. Các biên nhận cũ thực sự sạch sẽ vẫn đủ điều kiện để khởi động bình thường. Các danh tính trình ghi log cũ hoặc sai định dạng vẫn ở trạng thái chưa xác nhận trong khi PID của chúng còn sống; thông tin chẩn đoán sẽ giải thích sự không chắc chắn này và việc khôi phục chỉ tiếp tục sau khi đã xác lập tiến trình đó thực sự kết thúc ở cấp hệ điều hành.

Một owner thay thế tương thích chỉ tiêu thụ xác nhận (acknowledgment) đúng một lần dưới một khóa kernel trước khi khởi động các ứng dụng. Linux sử dụng `flock`; macOS sử dụng `lockf` gốc. Node giữ lại bộ mô tả tệp (file descriptor) đang bị khóa sau khi helper thoát; khi tiến trình chết, khóa sẽ được giải phóng mà không cần xóa tệp khóa hay tin cậy vào một PID cũ hỏng. Một bản ghi tiêu thụ bền vững cũng ngăn chặn việc phát lại (replay) khi bước công bố xác nhận cuối cùng bị lỗi. Các bản ghi riêng tư này bảo vệ khỏi các xung đột tranh chấp (race) ngoài ý muốn và quá trình khôi phục bị gián đoạn; chúng không phải là chứng thực chống lại một tiến trình khác có cùng UID hệ thống tệp.

Một lần khởi động thất bại đòi hỏi một kế hoạch mới và bằng chứng gốc mới. Một runtime cũ hơn không có hợp đồng khôi phục này chỉ có thể được khôi phục lại sau khi một bản thay thế đã hoàn tất một lần tắt máy thực sự sạch sẽ. Không được cam kết khôi phục tệp thực thi cũ (old-binary rollback) vô điều kiện sau một sự cố owner khác. Cơ chế tự động tiếp nhận các tiến trình mồ côi chưa được triển khai.

Xem [các yêu cầu, chuyển tiếp lần đầu và khôi phục](./backend-handoff.md).

## Cập nhật runtime cục bộ {#local-runtime-updates}

`omnitron runtime` phụ trách xác minh artifact native. `omnitron runtime update`
phụ trách quá trình chuyển đổi đã qua rà soát đối với tiến trình giám sát cục bộ, Console và các stack đã ghi nhận.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron runtime verify <directory>` | Xác minh các tệp đã niêm phong, liên kết, bit thực thi và tính tương thích với máy chủ mà không thực thi ứng viên |
| `omnitron runtime update prepare <runtime>` | Cài đặt ứng viên đã xác minh và ghi nhận bản cài đặt hiện tại, các lựa chọn stack, hạ tầng và kế hoạch khôi phục |
| `omnitron runtime update apply <digest>` | Kiểm tra lại và áp dụng chính xác kế hoạch SHA-256 đó một lần |
| `omnitron runtime update status [digest]` | Đọc biên nhận bền vững ngoại tuyến. Truyền thêm digest cũng sẽ kiểm tra ứng viên đã cài đặt. |
| `omnitron runtime update reconcile <digest>` | Chấp nhận một ứng viên đang phục vụ đã được quan sát đầy đủ mà không dừng, khởi động hay phát lại thao tác |
| `omnitron runtime update recover <digest>` | Giải phóng tiến trình tiếp nhận bị gián đoạn trước khi tắt, hoặc khôi phục và kiểm tra bản cài đặt trước đó sau khi chuyển đổi tiến trình |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Xem trước hoặc tiếp tục các ứng dụng bị hoãn sau khi cập nhật runtime dựa trên digest kế hoạch đã ghi nhận |
| `omnitron runtime update reserve` | Cấp phát trước container Console ứng viên mà không dừng các dịch vụ đang chạy |
| `omnitron runtime update discard` | Giải phóng phần đặt chỗ container Console chưa sử dụng được ghi nhận bởi thực thể này |

Đặt `OMNITRON_UPDATE_PROGRESS=1` để xuất các sự kiện tiến trình phân tách bằng dòng mới ra
stderr trong quá trình chạy `omnitron --json runtime update`. Với phạm vi phát triển không
thay đổi trong một bản checkout Omnitron sạch, `pnpm exec xec update local-auto --status`
kiểm tra biên nhận hiện tại và `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
xem trước hoặc áp dụng commit đạt chuẩn tiếp theo thông qua `local-sync` (tái sử dụng
runtime đã cài đặt được xác minh và kế hoạch đã chuẩn bị tương ứng từ lần chạy
`--dry-run` trước đó khi không có gì thay đổi). Đặt `OMNITRON_DEV_BUILD_ENV` để đưa thêm
các biến môi trường của trình biên dịch vào danh sách cho phép trong các bản dựng cục bộ có thể tái sử dụng.

Để theo dõi tiến trình trong lúc cập nhật cục bộ, hãy chạy `omnitron runtime update status`.
Các agent có thể dùng `omnitron --json runtime update status --journal`
để đọc biên nhận ngay cả khi daemon đang tắt hoặc ứng viên không khả dụng.
`receipt.phaseEnteredAt` ghi lại thời điểm đầu tiên trình cập nhật bước vào từng giai đoạn.
Để lấy đường dẫn thực thi đã xác minh, hãy yêu cầu `omnitron --json runtime update status <digest>`.

Chạy Xec từ một bản checkout Omnitron sạch để chuẩn bị bản cập nhật.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Hãy rà soát phạm vi trả về, các điều kiện sẵn sàng và các giới hạn khôi phục trước khi
áp dụng. `pnpm exec xec update local-sync --review <digest>` thực hiện quá trình
chuyển đổi và có thể khởi động lại các ứng dụng được liệt kê. Kiểm tra
`pnpm exec xec update local-sync --status` sau một phản hồi bị gián đoạn; không
lặp lại thao tác không chắc chắn. Nếu ứng viên đã phục vụ trạng thái được rà soát,
hãy dùng `pnpm exec xec update local-sync --review <digest> --reconcile`.
Thao tác khôi phục sử dụng `pnpm exec xec update local-sync --review <digest> --rollback`.
Thư mục bộ nhớ đệm phải là riêng tư đối với người dùng hiện tại. Xec tái sử dụng một runtime
đã xác minh cho cùng một commit và trình tạo Node native; bản checkout có thay đổi yêu cầu
chuẩn bị mới. Trong bản checkout phát triển, công cụ cũng tự phát hiện bản dựng phát hành
cục bộ đã hoàn tất khớp chính xác với commit, nền tảng, kiến trúc và phiên bản Node đó.
Các byte được xác minh cục bộ trước khi sử dụng, không cần dựng lại, sao chép kho lưu trữ hay
gửi yêu cầu CI. Một artifact được chọn không hợp lệ sẽ thất bại ở bước xác minh thay vì âm thầm
chuyển sang bản dựng khác. Bước chuẩn bị không kích hoạt runtime.

**Từ Omnitron 0.4.13:** quá trình chuẩn bị trên máy chủ giữ lại bằng chứng
hệ thống tệp cục bộ theo tiến trình của mục tiêu đã xác minh. Việc tái sử dụng kiểm tra danh tính,
quyền hạn, quyền sở hữu và thời gian thay đổi của mọi mục mà không cần đọc lại cùng nội dung.
Một tệp, liên kết hoặc manifest bị thay đổi sẽ làm mất hiệu lực bằng chứng đó; việc khôi phục
các byte cũ không thể làm nó có hiệu lực trở lại. Một tiến trình mới hoặc một bản sao riêng biệt
sẽ xác minh độc lập. Một đường dẫn đã tuần tự hóa và mã SHA-256 không bao giờ được phép bỏ qua bước xác minh.

Quá trình đóng gói sao chép đồng thời tối đa bốn gói độc lập. Quá trình cài đặt đồng bộ
(flush) tối đa 16 tệp thông thường cùng lúc, sau đó mới tới các thư mục sau các phần tử con của chúng.
Mỗi giai đoạn chờ I/O đã tiếp nhận hoàn tất trước khi trả về lỗi, và quá trình cài đặt chỉ công bố
sau khi bước xác minh và đảm bảo tính bền vững thành công. Các giới hạn này giúp giảm tác vụ tuần tự
mà không làm thay đổi quy trình tiếp nhận sao lưu, trạng thái đang chạy hoặc hoàn nguyên.

Trong các bản dựng kho mã nguồn Omnitron có chứa `1ffcb13c`, `local-stage` trả về
biên nhận cài đặt ngay khi runtime đã niêm phong được cài đặt. `local-sync`
trả về kế hoạch đã chuẩn bị để rà soát. Một tiến trình riêng biệt sẽ thu hồi thư mục
dựng tạm thời. Hãy giữ nguyên `OMNITRON_DEV_CACHE` khi kiểm tra quá trình dọn dẹp.

Chạy `pnpm exec xec update local-cleanup --status` để xem từng workspace đã
đăng ký, lần thử xóa gần nhất, mọi lỗi phát sinh và trạng thái worker dọn dẹp hậu chấp nhận
`automatic` từ `$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, cũng hiển thị dưới dạng `cleanup` trong
`xec update local-sync --status` và `xec update local-auto --status`;
việc thu hồi tự động chỉ giải phóng các tham chiếu vai trò lỗi thời trong
`runtime/local-updates/` qua một chuỗi bàn giao chủ sở hữu đã được chấp nhận không đứt quãng), hoặc
chạy `pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
để kiểm tra và thu hồi các runtime đã cài đặt không còn được tham chiếu bên dưới
`$OMNITRON_HOME/runtime/releases/` (bảo vệ 5 phiên bản mới nhất, các cây thư mục
mới được tác động gần đây và các tham chiếu đang hoạt động/hoàn nguyên/Docker). Sau khi bị gián đoạn,
chạy `pnpm exec xec update local-cleanup` để tiếp tục. Các commit cục bộ sạch tái sử dụng
cây `node_modules` đóng băng đã xác minh dưới `.runtime-build.lock` (hoạt động xuyên suốt các bản
checkout `pnpm exec` độc lập, tái sử dụng các liên kết workspace đã niêm phong cho một
subpath export bổ sung đơn lẻ dưới chế độ lồng nhau nghiêm ngặt `verifyDepsBeforeRun=error`, báo lỗi
nhanh trước khi đọc payload nếu thiếu liên kết hoặc có liên kết cứng bên ngoài, và đọc
các bản nhân bản APFS theo thứ tự ghi kho lưu trữ trên macOS), và các kiểm tra dung lượng dựng
tự động phát hiện các phân vùng nền ảnh đĩa macOS (tăng mức sàn dung lượng
1/64, giới hạn trong khoảng 1–8 GiB, bằng `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Các lệnh con cập nhật Xec hỗ trợ còn bao gồm `xec update revalidate`,
`xec update reattest`, `xec update deploy` (hỗ trợ cả chính sách systemd Linux và
user-manager `kind: 'user'`), `xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(niêm phong một bản chuẩn bị trực tiếp chưa xác nhận thông qua một operator độc lập đã xác minh),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(thu hồi mục nhật ký `pending: 'prepare'` đã cũ sau khi cài đặt trực tiếp được chấp nhận
hoặc di dời lịch sử đã xác minh; không bao giờ áp dụng cho một thao tác apply không chắc chắn),
`xec update fetch <commit> ... --baseline-catalog <file>`
(tách biệt việc tải xuống kho lưu trữ khỏi khóa đọc),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(tạo một Pipeline chỉ đọc để đo dung lượng đĩa Linux đã cấp phát),
`xec host-operator <commit> ... --user-pair`
(đăng ký một kho lưu trữ user-manager đã xác minh dưới `$OMNITRON_HOME/user-pair-operators/<review>`),
và `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(tiếp tục quá trình chuẩn bị phát hành GitHub bị gián đoạn với lượt tải dải byte có giới hạn).
Worker sẽ kiểm tra danh tính thư mục và khóa dựng trước khi xóa. Runtime đã cài đặt
và biên nhận cập nhật vẫn khả dụng trong suốt quá trình dọn dẹp.

Bước chuẩn bị chỉ đọc đối với các tác vụ đang chạy. Kế hoạch của nó nêu chính xác các lượt
sao lưu thuộc quyền sở hữu cục bộ mà việc áp dụng bản cập nhật có thể hủy. Các tác vụ khôi phục,
kết quả không xác định và các thao tác chưa xác nhận được quyền sở hữu cục bộ vẫn sẽ chặn
tiến trình tiếp nhận; chúng không bao giờ được coi là đã hủy thành công.

Tình trạng sức khỏe của ứng dụng đã chuẩn bị vẫn là mức sàn chấp nhận cho đến bước xác minh
cuối cùng. Khi chạy `apply`, tình trạng sức khỏe kém hơn sẽ bị từ chối trước khi tiếp nhận hoặc
thay đổi tiến trình; kế hoạch đã rà soát không bị thay thế bằng một đường cơ sở yếu hơn. Riêng sự cải thiện
sức khỏe vẫn giữ nguyên digest. Các thay đổi khác, bao gồm thế hệ ứng dụng,
cấu hình, vai trò và hạ tầng, vẫn yêu cầu các bước kiểm tra hiện có.
Các bản xem trước hạ tầng khởi động nguội (cold-start) sẽ xác thực các thế hệ gateway từ bản checkout dự án
được giữ lại và gắn nhãn các trường hợp từ chối bằng mã `issue` định kiểu
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), nhờ đó một
dịch vụ ngang hàng không khỏe mạnh hoặc chưa xác minh được báo cáo tách biệt với chính gateway
(và `probe-pending` trên một phần cấp phát đang chạy không thay đổi có thể ổn định trong
thời hạn quan sát sau khởi động).
Điều này không làm cho việc xoay vòng worker trở nên tương thích với một kế hoạch trước đó. Xem
[ranh giới triển khai và kích hoạt](./backend-handoff.md#choose-the-update-mechanism).

Ảnh chụp khởi động lại riêng tư giữ nguyên toàn vẹn digest toàn phần của nó. Việc so sánh
ý định khởi động lại chỉ loại trừ dấu thời gian `loadedAt` của dự án, do đó việc tải lại các định nghĩa
giống hệt nhau sẽ không làm mất hiệu lực kế hoạch. Cấu hình, thứ tự khởi chạy, môi trường,
các lựa chọn bản phát hành và danh tính chủ sở hữu/kiểm kê vẫn được ràng buộc.

Bước chấp nhận cuối cùng quan sát các vai trò, ứng dụng, tình trạng sức khỏe, trình theo dõi mã nguồn,
các định nghĩa khởi chạy được giữ lại, Console và các container native trong cùng một giới hạn thời gian 15 phút.
Một quan sát khởi động hoặc sẵn sàng đang ở trạng thái chờ rõ ràng có thể ổn định trong quỹ thời gian đó.
Ý định thay đổi hoặc quyền sở hữu bên ngoài sẽ bị từ chối ngay lập tức. Lỗi mất lượt đọc hoặc
quan sát hết hạn sẽ ghi nhận `recovery-required` mà không tự động thu hồi một
ứng viên có khả năng đang khỏe mạnh. Hãy kiểm tra biên nhận và đối soát trạng thái
phục vụ hoàn chỉnh, hoặc yêu cầu khôi phục; cả hai thao tác đều không lặp lại một lần khởi động không chắc chắn.

CLI được build với `af43c7e3` báo cáo ngân sách thời gian đã hết trong `details.timeoutMs`.
Khi một hệ thống con cung cấp quan sát đang chờ xử lý, `details.lastObservation`
xác định giai đoạn, lý do và bất kỳ PID nào được báo cáo. Lý do tương tự xuất hiện trong
`receipt.error` khi bạn kiểm tra bản cập nhật ngoại tuyến. Một quan sát `console`
có thể xác định một bản phát hành Console đang chờ. Một quan sát `applications` có thể
nêu tên ứng dụng đang chờ một thế hệ tiến trình mới.

Việc áp dụng digest đã xem xét trước tiên sẽ ghi nhận `draining`. Trong các bản build chứa
`d52ccdde`, một kế hoạch có `consolePublication` sẽ cấp phát container nginx mới
trong khi Console và các ứng dụng hiện tại vẫn đang phục vụ. ID gốc, cổng,
cấu hình và bản build được gắn kết của nó phải khớp với kế hoạch. Biên nhận ghi lại thời điểm
việc cấp phát bắt đầu và kết thúc trong `consoleAllocation.target`. Sau khi Console cũ
giải phóng địa chỉ của nó, controller sẽ khởi động chính container đó và đọc
dấu build của nó qua HTTP. Phản hồi Docker bị mất được đối soát dựa trên ID đã ghi nhận.

Trên một phiên bản macOS chạy `d52ccdde`, launchd có thể hoàn tất việc dừng dịch vụ
trong khi container nginx ban đầu của nó vẫn giữ tên và cổng Console. Trong
trường hợp đó, bản cập nhật báo lỗi `The canonical Console belongs to another
allocation` và tạm giữ việc khởi động ứng dụng. Lỗi tương tự có thể chặn quá trình khôi phục
trên bản build này. Hãy kiểm tra ID ban đầu trong `plan.consolePublication.containerId`,
biên nhận cấp phát và bản build được phục vụ qua HTTP trước khi lên lịch
khôi phục có sự hỗ trợ của người vận hành. Hãy giữ nguyên container hiện có và cấu hình của nó
cho đến khi danh tính đang phục vụ được xác lập.

Bộ điều phối được build với `d1068168` sẽ xác minh container nào đang giữ
tên công khai sau khi tắt có giám sát. Nó giải phóng phiên bản tiền nhiệm đã được xem xét
bằng Docker ID đầy đủ của nó trước khi khởi động controller đã chọn. Nếu Docker làm mất
phản hồi, quá trình khôi phục sẽ quan sát ID đó bằng chính biên nhận thu hồi đó. Một
container khác ở tên công khai sẽ chặn thao tác này. Việc kiểm tra lại một cấp phát đã sẵn sàng
vẫn giữ nguyên thời điểm nó lần đầu tiên sẵn sàng.

Khi tiếp nhận, controller tạm dừng các bản sao lưu mới và có thể hủy các lần thử chưa hoàn tất
được liệt kê trong kế hoạch. Một lần thử đã hoàn tất sẽ được quan sát mà không
phát lại. Sau đó, controller
yêu cầu một chứng chỉ khôi phục mới và ý định khởi động lại không đổi
trước khi dừng bất kỳ tiến trình nào. Một lần thử sao lưu mới hoặc bản sửa đổi đang hoạt động bị thay đổi
đều yêu cầu một lượt xem xét mới. Controller đang phục vụ quảng bá
`runtimeRestartAdmissionProtocol: 1` cho hợp đồng tiếp nhận này.

Trạng thái tạm dừng được duy trì qua quá trình thay thế backend: controller mới đọc cùng biên nhận
cập nhật gốc đó trước khi khôi phục các lịch trình và tiếp nhận các hiệu ứng sao lưu. Các lịch trình đã lưu
tiếp tục chạy sau khi `accepted`, `rolled-back` hoặc `aborted` được lưu bền vững, ngay cả
khi phản hồi CLI bị mất. Trong khi bị giữ, một trình quan sát theo phạm vi duy nhất sẽ kiểm tra lại
biên nhận sau một giây. Nó không bao giờ xóa các yêu cầu sao lưu không xác định hoặc viết lại
lịch trình của người vận hành. `omnitron backup schedules` báo cáo trạng thái tạm dừng; trường JSON
`admission` của nó bao gồm digest/giai đoạn cập nhật hoặc lý do `unconfirmed` nếu
bằng chứng bị thiếu hoặc không hợp lệ.

Nếu quá trình tiếp nhận thất bại trước khi tắt, bản cập nhật sẽ giải phóng trạng thái tạm dừng của chính nó và ghi nhận
`aborted`; các ứng dụng tiếp tục chạy mà không cần khởi động lại để khôi phục ngược. Việc mất xác nhận
giải phóng sẽ để lại `draining` trong biên nhận. Việc khôi phục giai đoạn đó chỉ
giải phóng phần tiếp nhận của cùng kế hoạch đó, mà không dừng hay khôi phục các ứng dụng.
`omnitron backend status` tiếp tục báo cáo mọi hoạt động và các yếu tố chặn khôi phục.

Backend khôi phục ngược cũng phải hỗ trợ khởi động stack đã được xem xét, trừ khi mọi stack
đều đã có chính xác bản xem xét bảo toàn hạ tầng được lưu sẵn. Việc cài đặt một ứng viên mới
không bổ sung khả năng này cho runtime trước đó. Đối với một bản cài đặt cũ hơn,
trước tiên hãy kiểm tra quá trình chuyển đổi chỉ dành cho backend bằng
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Sau khi quá trình chuyển đổi đó được xem xét và kích hoạt, hãy chuẩn bị lại `local-sync`.
Bước chỉ dành cho backend sẽ giữ nguyên chủ sở hữu và các ứng dụng; kế hoạch cục bộ tiếp theo
bao gồm việc khởi động lại chúng và giữ lại backend đã nâng cấp để khôi phục ngược chủ sở hữu.
Xem [chuyển giao backend](./backend-handoff.md) để biết phạm vi và hợp đồng khôi phục của nó.

Các trình xác minh theo chương trình nhập `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` hoặc
`runtimeDigestRecord` từ `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` trả về một kiểm tra `assertUnchanged()` cho một ảnh chụp nhanh
hệ thống tệp đã được xác minh (`RuntimeArtifact`) và chấp nhận một callback `readDetails` tùy chọn
được thực thi giữa bước xác minh digest và bước kiểm tra độ mới một lượt cuối cùng.
Một ảnh chụp nhanh bị thay đổi sẽ làm mất hiệu lực bằng chứng; đó không phải là giấy phép lâu dài để thực thi hoặc kích hoạt.

## Theo dõi một lần triển khai {#trace-a-deployment}

Mở **Projects → Deployments** và chọn stack đích. Đối chiếu ID bản phát hành và bên nhận với thao tác bạn đang theo dõi. Một lượt truyền hoàn tất chỉ xác nhận việc giao nhận. Hãy kiểm tra quá trình khởi chạy và tình trạng hoạt động của từng thế hệ trước khi đóng cửa sổ.

| Giai đoạn | Lệnh và bằng chứng |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` ghi một định nghĩa Pipeline cho bên phát hành đã chọn cùng các commit dự án và framework được ghim. Hãy xem xét tệp đầu ra của nó trước khi lưu. |
| Kiểm tra | `omnitron pipeline show <id>` đọc một định nghĩa đã lưu, bao gồm các giá trị môi trường. Hãy giữ kín đầu ra này. Sử dụng `omnitron pipeline status <runId>` cho một lần thực thi. |
| Xác minh bản sao khôi phục | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` xác minh bản sao PostgreSQL và MinIO đã dừng trên các node đã đăng ký. |
| Diễn tập di trú | `omnitron stack prepare-rehearsal <project> <stack> <release>` sử dụng lần chạy xác minh vật lý. Sau đó `omnitron stack rehearse-migrations <project> <stack> <release>` chạy sổ đăng ký ứng dụng đã được xem xét trên bản sao riêng tư đó. |
| Kiểm thử quay lại sau khi ghi | `omnitron stack plan-recovery <project> <stack> <release>` tạo một định nghĩa gắn với bản phát hành quay lại, commit thăm dò và node QA. Bước QA của nó chạy `omnitron pipeline qualify-recovery` với trình xác minh và đầu vào đã ghim. |
| Kiểm tra tiếp nhận | `omnitron stack check-release <project> <stack> <release>` báo cáo xem mục tiêu có chấp nhận bản phát hành này hay không. Hãy xem xét các yếu tố chặn của nó trước khi dừng bất cứ thứ gì. |

### Khôi phục phản hồi bị mất {#recover-a-lost-reply}

Trước tiên, hãy kiểm tra lần chạy ban đầu bằng `omnitron pipeline reconcile <runId>`. Quá trình đối soát sẽ đọc các biên nhận. Chỉ riêng việc thiếu phản hồi không thể cho bạn biết bên nhận đã hành động hay chưa.

- Đối với một bản phát hành đã chọn, **xác nhận các thế hệ đang chạy** bằng `omnitron stack confirm-start <project> <stack>`. Cung cấp `--release`, digest `--manifest` và `--node-id` ban đầu. Lệnh này kiểm tra các ứng dụng đang chạy mà không khởi chạy thêm bản sao khác.
- Đối với một lần dừng hoàn toàn, **xác nhận thao tác ban đầu** bằng `omnitron stack confirm-stop <project> <stack>`. Đối chiếu `--operation`, `--source-node` và `--source-host` với lần dừng đã được xem xét.
- Đối với một bản cập nhật cục bộ bị gián đoạn, `omnitron runtime update resume-apps <digest> <project> <stack>` xem trước các ứng dụng bị bỏ qua sau khi một điều kiện tiên quyết thất bại. Hãy xác minh danh sách được đề xuất trước khi cung cấp `--review`.

### Kiểm tra quá trình cài đặt bị gián đoạn {#inspect-an-interrupted-installation}

Đối với một giai đoạn thụ động bị gián đoạn, hãy sử dụng `omnitron fleet rollout inspect-stage-fence <node>` với trình kiểm tra đủ điều kiện. Lệnh quản trị viên Linux tương ứng là `omnitron service inspect-stage-fence`. Hãy lưu giữ quan sát và xác minh bằng chứng máy chủ cũng như lần khởi động lại trước khi sử dụng `omnitron fleet rollout recover-stage-fence` hoặc lệnh cục bộ tương ứng `omnitron service recover-stage-fence`.

`omnitron service recover-installation` xem xét một trình cài đặt đã ngừng hoạt động và hợp đồng thuê (lease) của nó. Chỉ thu hồi hợp đồng thuê đã được xem xét trên phiên bản đã đăng ký. Bước nội bộ `omnitron fleet retain-bundles` thuộc về quy trình làm việc được quản lý. Hãy lưu giữ biên nhận của nó cùng với lần chạy.

## Vòng đời daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Khởi động daemon ở chế độ nền. Tự động phát hiện
`omnitron.config.ts` tại thư mục làm việc hiện tại hoặc bất kỳ
thư mục cha nào.

| Tùy chọn                     | Tác dụng                                                                |
| ---------------------------- | ----------------------------------------------------------------------- |
| `-c, --config <path>`        | Đường dẫn tường minh tới `omnitron.config.ts`                           |
| `-p, --project <name>`       | Tên dự án ban đầu (mặc định: tự động phát hiện từ CWD)                  |
| `-f, --foreground`           | Chạy daemon gắn với terminal hoặc trình giám sát (supervisor)           |
| `--no-infra`                 | Bỏ qua việc cấp phát hạ tầng Docker                                     |
| `--no-watch`                 | Tắt theo dõi tệp trên toàn daemon                                       |
| `--master`                   | Chạy lần đầu: cấu hình làm master trong một cluster                     |
| `--slave [host:port]`        | Chạy lần đầu: cấu hình làm slave; tùy chọn địa chỉ master               |
| `--webapp` / `--no-webapp`   | Bật/tắt tự động khởi chạy giao diện Console                             |

Khởi động ở chế độ foreground trao quyền điều khiển cho vòng đời daemon, chứ không trả về trình xử lý thoát của CLI. Tiến trình tiếp tục phục vụ RPC sau khi khởi tạo; Titan đảm nhiệm việc tắt tiến trình đó. Nếu daemon đã đang chạy, một lệnh `up --foreground` khác sẽ báo cáo trạng thái đó và kết thúc mà không khởi động controller thứ hai.

### `omnitron down` {#omnitron-down}

Dừng daemon — dừng nhẹ nhàng (graceful stop) mọi dự án, stack và
container hạ tầng được quản lý thuộc bản cài đặt độc lập này. Hỗ trợ tham số toàn cục
`--json` và thoát với mã khác 0 nếu việc tắt thất bại hoặc không thể kết nối tới daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Kiểm tra tính sẵn sàng của công cụ build, năng lực builder đã cấu hình, các job đang chạy và đang chờ trong hàng đợi,
cũng như khả năng hỗ trợ xuất bản lên shared-store. Hỗ trợ `--json` cho CI hoặc
các cổng kiểm soát pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Liệt kê các build job của controller, tùy chọn giới hạn cho một `[project]` đã đăng ký.
Hỗ trợ `--json` cho các agent hoặc client CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Đọc thông tin một build job theo ID, bao gồm các gate, tiến độ và lỗi gần nhất.
Truyền `--follow` để theo dõi các chuyển trạng thái pha cho đến khi job hoàn tất; hỗ trợ
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Hủy một build job đang chờ hoặc đang thực thi theo ID mà không làm ảnh hưởng đến các slot do
những dự án khác đang giữ. Hỗ trợ `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Đọc quyết định chấp nhận triển khai cho một stack cục bộ hoặc từ xa bằng chính
phương thức chỉ đọc giống như hộp thoại triển khai của Console. Hỗ trợ `--json` và
thoát với mã khác 0 khi bị từ chối.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: xem xét khởi động lại ứng dụng trên cùng owner và giữ lại các container |
| `--add-application <name>` | Cùng với `--infrastructure preserve`, xem xét thêm một ứng dụng độc lập (không có phụ thuộc khởi động hoặc migration) trên bên nhận có hỗ trợ `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Cùng với `--infrastructure preserve`, xem xét quay lại từ một lần mở rộng đơn ứng dụng (truyền kết quả xem xét vào `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Kiểm tra lại chính xác một nguồn thay thế đã chuẩn bị sẵn |
| `--recovery-release <id>` | Xem xét một release quay lui (return release) đủ điều kiện ghi trên schema đã migrate |
| `--recovery-run <uuid>` | ID của lượt chạy kiểm định gốc (native qualification run) cho release khôi phục |
| `--recovery-probe <commit>` | Commit Git đầy đủ của probe khôi phục ứng dụng đã được kiểm định |
| `--first-write` | Kiểm tra các ứng dụng được giám sát và điều kiện chấp nhận lần ghi đầu tiên (first-write admission) cho một migration bổ sung |
| `--verify-run <uuid>` | Đọc lại một bản sao vật lý đã đóng gốc trong quá trình kiểm tra lần ghi đầu tiên |

### `omnitron ping` {#omnitron-ping}

Kiểm tra xem daemon có phản hồi trên socket của nó hay không. Mã thoát `0` nghĩa là có thể kết nối;
khác 0 nghĩa là daemon đã dừng hoặc không thể kết nối. Hỗ trợ `--json`.

### `omnitron kill` {#omnitron-kill}

Buộc dừng tiến trình daemon cục bộ khi `omnitron down` không phản hồi. Lệnh này không
thực hiện rút tải ứng dụng nhẹ nhàng (graceful draining); hãy kiểm tra các tiến trình đang chạy và biên nhận của owner
sau đó.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Đăng ký các tiến trình của nền tảng với hệ điều hành. Ở chế độ resident,
owner giữ cho các ứng dụng tiếp tục chạy trong khi guardian độc lập giám sát
backend. Ở chế độ coupled, daemon cũng sở hữu các tiến trình ứng dụng, nên nếu nó
gặp sự cố thì các ứng dụng đó có thể bị gián đoạn. Giám sát ở cấp hệ điều hành và giám sát ứng dụng có
trách nhiệm tách biệt nhau.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron service install` | Đăng ký giám sát cấp hệ điều hành; chế độ resident yêu cầu backend và owner đã dừng |
| `omnitron service install --prepare` | Chuẩn bị các định nghĩa dịch vụ owner/backend độc lập mà không dừng tiến trình |
| `omnitron service install --prepare --owner-runtime <sha256>` | Chuẩn bị một phiên bản owner đã cài đặt tách biệt với guardian/backend được chọn |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Tài khoản dịch vụ Linux chuyên dụng xuất bản bản ghi giám sát đã kiểm tra của mình và giữ lại bản tiền nhiệm. |
| `omnitron service system-pair <action>` | Quản trị viên máy chủ xem xét, cài đặt hoặc khởi động cặp systemd chuyên dụng. Cài đặt và khởi động yêu cầu đúng bản xem xét (review) tương ứng. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Đọc cả hai bản xem trước runtime được giữ lại dưới danh tính dịch vụ Linux chuyên dụng. |
| `omnitron service system-transition <operation>` | Giám sát một chuyển đổi cặp systemd đã được xem xét (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` cũng chấp nhận mã SHA-256 của một tệp `prepared.json` trước đó khi thay thế một operator trực tiếp không tương thích bị từ chối (lệnh ẩn `omnitron service system-seal` dùng để niêm phong một bản chuẩn bị trực tiếp chưa được xác nhận). |
| `omnitron service receiver-completion --request <base64url>` | Hoàn tất một cài đặt passive receiver chưa được giải quyết từ nguồn đã xác minh được giữ lại thông qua một trình kiểm tra độc lập mà không cần phát lại quá trình tải lên. |
| `omnitron service receiver-retention --request <base64url>` | Chỉ loại bỏ `source/` và `runtime.tgz` trùng lặp đã được xác minh từ một bước passive receiver trước đó sau khi một bản cài đặt kế nhiệm thông thường hoàn tất. |
| `omnitron service user-enrollment --request <input>` | Kiểm tra đăng ký user-manager trên Linux ở chế độ chỉ đọc (bắt buộc `--json`; không phát hành thử thách lease hay thực hiện thay đổi trạng thái). |
| `omnitron service user-operator <operation> --review <digest>` | Tiếp nhận hoặc kiểm tra một operator user-manager trên Linux đã được kiểm định, chưa kích hoạt (`inbox`, `place`, `inspect`) theo lease Fleet đang hoạt động. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Chuẩn bị một đề xuất user-manager trên Linux theo lease Fleet đang hoạt động mà không thực hiện bất kỳ thay đổi nào. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Gắn kết một operator đã xác minh và kế hoạch người dùng Fleet trên máy chủ đã đăng ký (hoặc kiểm tra phê duyệt được giữ lại). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Thực thi một lần (`execute`) hoặc theo dõi (`observe`) chính xác lệnh user-manager đã được phê duyệt theo lease Fleet đang hoạt động (worker ẩn `omnitron service user-pair-maintenance --selector <hex>` xử lý các lệnh giữ gateway đã được xem xét). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Kiểm tra hoặc khôi phục một stage fence thụ động cũ trong quá trình chuyển giao hệ thống Linux |
| `omnitron service recover-installation` | Kiểm tra hoặc khôi phục một lần cài đặt dịch vụ hệ điều hành bị gián đoạn |
| `omnitron service uninstall` | Dừng daemon được giám sát và gỡ bỏ dịch vụ |
| `omnitron service status` | Cho biết hệ điều hành có đang giám sát hay không và báo cáo trạng thái của nó |

Quá trình chuẩn bị mặc định gán cả hai vai trò cho runtime đã được niêm phong và lựa chọn. `--owner-runtime`
chọn một owner khác đã được cài đặt và xác minh thông qua mã SHA-256 đầy đủ của nó. Tệp thực thi gốc
và các năng lực được khai báo của nó phải đáp ứng backend đã chọn. Hãy cài đặt
với cùng mã băm owner, mã băm backend đã chọn và phạm vi dịch vụ sau khi thực hiện
tắt hệ thống đã được xem xét. Lặp lại `service install --prepare` trong khi đang dừng để xem xét các
vai trò đã cài đặt khác nhau. Kế hoạch đã lưu vẫn phải thuộc cùng instance, thư mục thực thi,
phạm vi và các dịch vụ gốc; môi trường riêng tư đã được xác thực của nó được giữ nguyên
chính xác, bao gồm cả các secret không có trong shell hiện tại. Các bản ghi đã lưu không hợp lệ
sẽ từ chối việc chuẩn bị. Quá trình cài đặt duy trì đối khớp vai trò nghiêm ngặt dưới khóa thao tác runtime
và yêu cầu các tiến trình đã dừng cùng các dịch vụ gốc ở trạng thái tĩnh; chỉ thiếu PID
thôi là chưa đủ. Nó không tự động dừng dịch vụ, chọn phương án dự phòng hay
nâng cấp năng lực của owner cũ. Các bản cập nhật chỉ dành cho backend sử dụng `backend upgrade` và giữ nguyên
owner hiện tại.

| Nền tảng | Phạm vi (`--scope user\|system`) | Tệp được ghi |
| -------- | -------------------------------- | ------------ |
| macOS | `user` (mặc định cho master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ resident) |
| Linux | `system` (mặc định cho slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ resident) |

**Cơ chế khởi động lại chỉ kích hoạt khi gặp sự cố (crash-only)**, nên `up` và `down` vẫn giữ nguyên
ý nghĩa ban đầu. Một lệnh `omnitron down` nhẹ nhàng thoát với mã 0 và giữ nguyên trạng thái tắt; một
sự cố crash hoặc `SIGKILL` thoát bất thường và sẽ được khởi động lại
(`KeepAlive={SuccessfulExit:false}` trên launchd, `Restart=on-failure`
trên systemd). Việc cài đặt dịch vụ không tước mất lệnh `down` của
bạn.

Ở chế độ coupled, trình giám sát chạy chính tệp `daemon-entry.js` mà `omnitron up`
fork — một đường dẫn mã daemon duy nhất với hai trình khởi chạy — và điểm vào
đó giữ một cơ chế bảo vệ PID đơn thực thể (single-instance pid guard), nên cả hai không bao giờ có thể cùng
gắn kết (bind).

## SDK phát triển {#development-sdk}

Từ Omnitron 0.4.9, việc khởi động hoặc khởi động lại một ứng dụng mã nguồn sẽ làm mới
các ngữ cảnh esbuild hiện có của ứng dụng đó trước khi khởi chạy. Một bản cài đặt gói
đã được sửa chữa sẽ được phân giải lại ngay cả khi các tệp mã nguồn của ứng dụng không thay đổi. CLI và RPC
chỉ báo cáo thành công cho các ứng dụng đã được xác nhận đang trực tuyến; hãy kiểm tra lần khởi chạy
bị lỗi hoặc đang tiến hành trước khi thử lại.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron sdk init` | Chuẩn bị pnpm hook cho workspace của consumer và lockfile phân phối |
| `omnitron sdk dev [checkout]` | Chọn một SDK cục bộ và theo dõi nó; `--stack <name>` bật tính năng làm mới các ứng dụng cục bộ đang được theo dõi; `--reuse-only <digest>` tái sử dụng một bản dựng đã xác minh mà không dựng lại |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Dựng SDK, khởi động một working tree cục bộ đã dừng trên hạ tầng đã được xem xét và tiếp tục theo dõi. Thêm `--no-watch` để chạy một lần duy nhất. |
| `omnitron sdk status [--stack <name>] [--explain]` | Xác minh các import và hiển thị nguồn đang hoạt động. Đối với một stack, so sánh các đầu ra SDK và các thế hệ owner hiện tại với các biên nhận làm mới đã ghi lại. `--explain` chạy chẩn đoán ngoại tuyến cho siêu dữ liệu registry cục bộ, revision/tree của checkout, lockfile/đầu vào, các phiên bản SDK đã phân giải và `previous.identity` (`device-changed-without-uuid`; các biên nhận macOS mới ràng buộc APFS volume UUID + inode) mà không liên hệ với owner (`admission: "not-checked"`). Hỗ trợ `--json` toàn cục. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Xác nhận một lần khởi chạy `preserve` mới (hoặc một thay đổi giới hạn trong `staticCheckoutFiles` đã khai báo) trên một registry SDK đã được chấp nhận không thay đổi mà không chạm tới các stack khác. Chấp nhận ID commit đầy đủ dạng chữ thường SHA-1 (40 ký tự hex) hoặc SHA-256 (64 ký tự hex) của consumer khớp với định dạng object của repository. |
| `omnitron sdk prepare [checkout] --check` | Kiểm tra xem lựa chọn phát triển tiếp theo có cần một snapshot khôi phục hay không. Bỏ qua `--check` để giữ lại snapshot đó trong khi các consumer đang phục vụ. |
| `omnitron sdk reconcile --stack <name> --check` | Kiểm tra một lần khởi chạy SDK đã ghi lại đối chiếu với owner. Bỏ qua `--check` để xác nhận một lần khởi chạy đã được ghi nhận. |
| `omnitron sdk adopt --stack <name> --check` | Khi các consumer đã dừng, xem xét các tệp hiện tại. `--review <digest>` chấp nhận trạng thái đã xem xét và giữ lại lần thử chưa chắc chắn trước đó trong lịch sử. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Khôi phục hoặc chuẩn bị một quá trình chuyển đổi registry SDK đóng băng đã được xem xét với các artifact hoàn nguyên rõ ràng (xác minh đầy đủ các object ID SHA-1/SHA-256 của consumer; ở lần chuyển đổi đầu tiên khi chưa có biên nhận SDK trước đó, có thể giữ lại một bản vá `@omnitron-dev/prism` đã commit chính xác để hoàn nguyên dưới `plan.before.rollbackPatch`; đặt `OMNITRON_SDK_INSPECTION_PNPM` thành đường dẫn tuyệt đối tới tệp nhị phân pnpm khi kiểm tra một dự án cục bộ ngang hàng đang ghim phiên bản pnpm khác) |
| `omnitron sdk vendored` | Khôi phục các tệp lưu trữ SDK đã commit và xác minh tính toàn vẹn lockfile, các tệp đã cài đặt và các gói bắc cầu của chúng |
| `omnitron sdk recover [--stack <name>]` | Khôi phục các byte SDK đã giữ lại và các ràng buộc phụ thuộc mà không cần dựng lại hay cài đặt lại |

Mỗi lệnh đều chấp nhận `--project-dir <path>`. Lựa chọn của nhà phát triển mang tính cục bộ trên máy.
Trình theo dõi chạy ở tiền cảnh của `sdk dev`; việc lưu lựa chọn không
tạo ra trình theo dõi chạy nền. Hãy giữ lệnh đó tiếp tục chạy hoặc chạy lại sau khi thoát.

`recover` yêu cầu một quá trình chuyển đổi đã được giữ lại với quyền sở hữu tệp đã được xác minh và các ứng dụng
mã nguồn đã dừng. Với `--stack`, lệnh cũng kiểm tra stack cục bộ được chỉ định tên. Lệnh
từ chối ghi đè các chỉnh sửa không liên quan hoặc các đầu ra có quyền sở hữu chưa được ghi nhận
trước khi quá trình dựng hoặc cài đặt bị gián đoạn. Quá trình khôi phục chỉ phục hồi các byte và các ràng buộc; nó
không khởi động lại ứng dụng hay chứng nhận trạng thái sẵn sàng của chúng. Hãy kiểm tra `sdk status`
và trạng thái stack đã xem xét trước khi tiếp tục công việc.

Từ Omnitron 0.4.9, `sdk status` cũng xác minh các đầu vào bản dựng Turbo hiện tại,
producer Node gốc và các bản tóm tắt (digest) đầu ra. Lệnh chỉ báo cáo bản dựng hiện hành
khi chúng khớp với điểm kiểm tra bản dựng đã lưu. Mã nguồn hoặc phần phụ thuộc đã thay đổi, một
bản dựng chưa hoàn tất hoặc điểm kiểm tra cũ hơn đòi hỏi phải chạy `sdk dev` để dựng lại; việc kiểm tra
không bao giờ cài đặt, dựng hoặc khởi động lại ứng dụng.

Đối với một stack đang chạy bản cài đặt registry SDK đã được xác nhận, `sdk status --stack`
cũng xác minh các thế hệ ứng dụng mới được tạo ra bởi một chuỗi các bản cập nhật runtime `local-sync`
đã được chấp nhận (sử dụng đường cơ sở `registrySdk` chỉ đọc được đính kèm bởi `runtime update prepare`
khi một `registeredPath` được liên kết phân giải tới `root` vật lý của nó và các thế hệ đang phục vụ,
owner ID, stop ID được giữ lại cùng danh mục kiểm kê khớp nhau qua các bước prepare, admit, restore và accept).
`registrySdk` chỉ là bằng chứng đường cơ sở cho `sdk status --stack` — nó không bao giờ làm thay đổi
các biên nhận cài đặt hoặc cấp quyền lựa chọn, khôi phục, đối chiếu hay di chuyển SDK, và
không thể được cấp bởi một kế hoạch bị hủy, hoàn nguyên, thao tác dừng/khởi động thông thường,
`preservationRenewal` hoặc checkout đã thay đổi. Trong quá trình giữ lại SDK, các dòng tiến trình
báo cáo số tệp thông thường, liên kết tượng trưng và MiB logic đã hoàn tất tối đa một lần
mỗi 2 giây (và một lần tại bước `verify`).

Tính năng theo dõi SDK sử dụng Xec Loader để quan sát hệ thống tệp. Từ Omnitron 0.4.9, các thư mục được theo dõi và các tệp dùng chung tuân theo đồ thị tác vụ Turbo; các đầu vào Turbo quyết định liệu một thay đổi có yêu cầu dựng lại hay không. Hãy khai báo các đầu vào bản dựng trong Turbo, bao gồm các trình sinh mã và cấu hình dùng chung. Các gốc theo dõi không được hỗ trợ hoặc không giới hạn sẽ tạo ra lỗi tường minh. Các thao tác lưu nguyên tử (atomic save) được phát hiện, các thay đổi được gộp lại, và các chỉnh sửa thực hiện trong khi đang dựng sẽ được xử lý sau đó. Đầu ra được sinh ra và các phần phụ thuộc đã cài đặt không kích hoạt vòng lặp dựng lại. Việc hủy bỏ sẽ đóng các trình theo dõi và chờ bản dựng đang chạy ổn định xong.
Xem [phát triển SDK cục bộ và triển khai registry](./releases.md#local-sdk-development-and-registry-deployments).

## Quản lý dự án {#project-management}

Một *dự án* (*project*) là một repository với nhiều stack được đặt tên. Hãy đăng ký repository
một lần; các cấu hình trong thư mục con sẽ đóng góp các stack cho owner đó. Xem
[dự án và stack](./projects.md) để biết cách kết hợp và hợp nhất an toàn.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron project add <name> <path>` | Đăng ký một repository một lần |
| `omnitron project configuration list <project>` | Liệt kê các nguồn cấu hình thuộc quyền sở hữu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Nhập mọi stack nguồn; tùy chọn `--registration` giữ lại một namespace cũ hơn |
| `omnitron project configuration detach <project> <name>` | Khôi phục một nguồn đã nhập thành đăng ký độc lập mà không khởi động lại ứng dụng |
| `omnitron project topology` (dự án tùy chọn, `--stack <name>`) | Các phần phụ thuộc đã cấu hình và cảnh báo độ bao phủ; hỗ trợ `--json` toàn cục |
| `omnitron project list` (bí danh `proj list`) | Liệt kê các dự án đã đăng ký |
| `omnitron project remove <name>` | Hủy đăng ký (không xóa tệp) |
| `omnitron project scan` | Quét quá trình khởi tạo ứng dụng và báo cáo các yêu cầu hạ tầng của chúng |

Bí danh: `omnitron proj` hoạt động giống như `omnitron project`.

## Quản lý stack {#stack-management}

Một *stack* là một môi trường được đặt tên trong một dự án (các giá trị điển hình: `dev`, `staging`, `prod`). Các stack giới hạn phạm vi triển khai và hạ tầng vào một tập hợp con gồm các ứng dụng của dự án.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron stack list [-p project]` (bí danh `stacks list`) | Liệt kê tất cả các stack trên mọi dự án (lọc bằng `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tạo một stack mới (`-t, --type local\|remote\|cluster`, mặc định `local`; `-a, --apps` là danh sách tên phân tách bằng dấu phẩy hoặc `all`, mặc định `all`) |
| `omnitron stack delete <project> <stack>` | Xóa một stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Trạng thái theo từng ứng dụng bên trong stack (và tùy chọn chờ xác nhận triển khai từ xa) |
| `omnitron stack progress <project> [stack]` | Quan sát truyền tải từ xa mới nhất theo từng stack, node và ứng dụng, bao gồm ID thao tác và ID bản phát hành (nếu có) |
| `omnitron stack diagnose <project> <stack>` | Kiểm tra điều kiện tiên quyết chỉ đọc và các thay đổi dự kiến trước khi khởi động |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Bản xem trước hoặc xác nhận của quản trị viên đối với [các quan sát container được bảo toàn](#revalidate-local) (`--checkout-restart` kết nối với một backend cục bộ trước đó có trước tính năng khôi phục khi khởi động lại gateway checkout). Giữ nguyên trạng thái đang dừng hoặc đang chạy của các ứng dụng như hiện tại. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Bản xem trước hoặc xác nhận của quản trị viên đối với thao tác [nạp lại Lua của gateway cục bộ](#reload-local-gateway) trên một stack cây làm việc cục bộ đang chạy với các container được bảo toàn (`--revalidate` kiểm tra sau khi khởi động lại Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Rà soát thay đổi gateway cục bộ sau khi khởi động nguội mà không khởi chạy ứng dụng.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Tải một bản phát hành còn thiếu từ kho lưu trữ đã cấu hình, kiểm tra điều kiện tiếp nhận của đích và chuẩn bị các tệp lưu trữ trên một stack cục bộ hoặc từ xa |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Khởi động stack. Một bản phát hành được chỉ định tường minh sẽ trở thành lựa chọn cục bộ bền vững. Các lần khởi động sau sẽ tái sử dụng lựa chọn đó. Với `--infrastructure preserve`, `--add-application` / `--return-expansion` áp dụng hoặc hoàn tác việc mở rộng một ứng dụng đơn lẻ. |
| `omnitron stack start <project> <stack> --working-tree` | Khởi động một stack cục bộ đã dừng từ mã nguồn đã đăng ký của nó và xóa lựa chọn bản phát hành. Các stack chỉ dùng bản phát hành sẽ từ chối tùy chọn này. |
| `omnitron stack resume <project> <stack>` | Tiếp tục chạy bản phát hành được giữ lại trên các node trong một lần dừng cluster đã được xác nhận. Các kết quả một phần và chưa được xác nhận sẽ thoát với mã khác 0. Kiểm tra từng node trong đầu ra `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Kiểm tra mọi đích bằng `--dry-run`. Mặc định sẽ dừng các ứng dụng và container, giữ lại các volume. Thêm `--keep-infrastructure` để dừng ứng dụng trong khi vẫn bảo toàn các container và quyền sở hữu. Dùng cùng chế độ và digest đó để thực thi. |
| `omnitron stack runtime <project> <stack>` | Hiển thị chi tiết runtime (container, cổng) |

Thao tác dừng bảo trì chỉ áp dụng cho ứng dụng cũng vô hiệu hóa tính năng tự động
khởi chạy lại ứng dụng và bảo toàn bản phát hành đã chọn. Việc khởi động lại
backend hoặc owner sẽ không khởi động lại stack; hãy dùng lệnh `stack start`
tường minh. Cả hai chế độ dừng đều dùng chung quyền hạn, bước rà soát, hàng rào
thực thi và biên nhận theo từng node. Một node từ xa đời cũ không thể xác nhận
việc giữ lại sẽ chặn bước chuẩn bị thay vì nhận phương án dự phòng mang tính phá
hủy. Xem [các lần dừng stack đã được xác nhận](./projects.md#confirmed-stack-stops).

### Sau khi khởi động lại Docker cục bộ {#revalidate-local}

Nếu các container giống nhau hoạt động lành mạnh trở lại nhưng thế hệ quan sát
của chúng đã thay đổi, quản trị viên có thể rà soát bằng chứng trên backend đang
chạy. Điều này đòi hỏi một stack cục bộ đã đăng ký sở hữu hạ tầng của chính nó,
một cấp phát được giữ lại và một phê duyệt khởi động bảo toàn hiện có.

```bash
omnitron --json stack revalidate sample dev
```

So sánh dự án, stack, ID container và các thay đổi trong bản xem trước. Kiểm tra
`data.launch` trước khi quyết định có xác nhận hay không.

| Điều gì đã thay đổi? | `data.launch` | Tác dụng của việc xác nhận |
| --- | --- | --- |
| Phê duyệt vẫn khớp | `unchanged` | Phê duyệt khởi chạy đã lưu vẫn còn hiệu lực. |
| Chỉ quan sát gốc (native) khác đi | `renew` | Omnitron gia hạn phê duyệt bằng quan sát đó. |
| Không thể tái tạo lần khởi chạy trước từ bằng chứng mới | `separate-review-required` | Hệ thống giám sát nhận quan sát mới. Lần khởi chạy đã lưu giữ nguyên không đổi. |

Nếu quá trình khởi động cần được rà soát riêng, hãy kiểm tra bằng
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Để xác nhận, hãy truyền chính xác `data.digest` vào lệnh
`omnitron stack revalidate sample dev --review <digest>`. Thao tác này kiểm tra
lại các container. Một container bị thay thế hoặc sự thay đổi về owner, cấu hình
hay liên kết ingress sẽ chặn việc xác nhận. Cả hai bước đều không khởi động ứng
dụng, cấp phát container, chọn bản phát hành hay chạy migration.

### Nạp lại mô-đun Lua của gateway cục bộ {#reload-local-gateway}

Trên một stack cây làm việc cục bộ đang chạy, thuộc quyền sở hữu độc lập với
một container gateway được bảo toàn, quản trị viên có thể rà soát và nạp lại
một tệp `lua/*.lua` duy nhất hiện có (chế độ `0644`) đã thay đổi giữa hai
commit Git 40 ký tự phân biệt mà không cần dừng ứng dụng hoặc thay thế container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Bản xem trước đọc cả hai commit từ các đối tượng Git cục bộ, xác minh rằng HEAD,
Git index và các tệp được mount trực tiếp khớp với `--to`, kiểm tra tính hợp lệ
của bốn mount gateway chỉ đọc (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`),
và trả về `operation: "reload"` (hoặc `"adopt"` khi một lần nạp lại đã xác nhận
trước đó chỉ đang chờ bộ giám sát đối soát) cùng với một chuỗi `digest` SHA-256
64 ký tự. Xác nhận bằng `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Thao tác nạp lại kiểm tra cấu hình OpenResty, ghi nhận một biên nhận ý định
riêng tư tại `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, gửi một
tín hiệu `HUP`, chờ các worker thay thế dưới cùng một tiến trình master và chỉ
gia hạn phê duyệt khởi động đã lưu khi `launch` là `renew`. Nếu xác nhận phản hồi
RPC bị mất trong quá trình xác nhận, CLI sẽ thoát với mã khác 0 kèm
`outcome: "unknown"` và không tự động thử lại; hãy kiểm tra stack và xem trước
lại trước khi thực hiện hành động khác.

Đối với một stack cục bộ đã bị vô hiệu hóa, hãy dùng `--retained-stop <uuid>`
với lần dừng `--keep-infrastructure` đã hoàn tất hiện tại (một lần dừng gateway
nguội khi không có bộ giám sát hạ tầng nào đang hoạt động sẽ đặt `coldGateway: true`
trong `stack stop --keep-infrastructure --dry-run` và yêu cầu xác nhận kiểm kê
độc lập cùng một `--review <digest>` tường minh, ghi nhận `retainedGatewaySha256`).
`--revalidate` và `--retained-stop` loại trừ lẫn nhau, và `--retained-stop` phải là
một UUID v4 viết thường. Kiểm tra mọi ID container được giữ lại, thời gian khởi
động và mã băm Lua. Giữ nguyên các commit và UUID dừng khi thêm `--review <digest>`.
Bản xem trước và xác nhận sẽ báo cáo `savedStart: null` và `launch: "separate-review-required"`.
Các ứng dụng vẫn ở trạng thái dừng. Biên nhận gateway không cấp quyền cho một SDK,
bản sao lưu hay migration cơ sở dữ liệu.

### Khởi động lại với hạ tầng được bảo toàn {#restart-with-preserved-infrastructure}

Đối với bản phát hành được giữ lại, hãy kiểm tra quá trình khởi động bảo toàn
trước khi thực thi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Sau lần dừng đã rà soát, hãy dùng digest trả về cho chính lần khởi động đó:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Khởi động bảo toàn kiểm tra lại điều kiện tiếp nhận bản phát hành và bằng chứng
hạ tầng gốc. Nó bỏ qua việc cấp phát, thiết lập, migration, tải lên tệp tĩnh và
cấp phát môi trường; bất kỳ sự không khớp nào cũng sẽ từ chối khởi động. Một
thay đổi về runtime hoặc đường dẫn cài đặt có thể làm mất hiệu lực digest trước
đó, đòi hỏi một lần rà soát mới.

`stack stop --keep-infrastructure` chọn bền vững chính sách bảo toàn. Một lệnh
start thông thường hoặc autostart không thể âm thầm thay thế nó bằng bước đối
soát. `--infrastructure reconcile` tường minh là một thao tác cấp phát, thiết lập
và migration được rà soát riêng. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership)
để biết ranh giới trách nhiệm.

Trước lần khởi động đầu tiên hoặc sau khi thay đổi môi trường:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Báo cáo tương tự cũng xuất hiện dưới mục **Stacks → Diagnose** trong Console.
JSON bao gồm `checkedAt`, `durationMs`, `status`, `checks` có cấu trúc và phạm vi
`deferred` tường minh. Mã thoát `0` nghĩa là các kiểm tra điều kiện tiên quyết đã
đạt, có thể kèm theo việc tạo mới/tải xuống dự kiến; `1` nghĩa là phát hiện các
yếu tố gây chặn; `2` nghĩa là bằng chứng chưa đầy đủ hoặc yêu cầu thất bại. Một
lần kiểm tra điều kiện tiên quyết thành công không chứng nhận cho migration cơ sở
dữ liệu hay quá trình khởi động ứng dụng. Không có thao tác cấp phát hay migration
nào được thực hiện.

Các kiểm tra Docker cục bộ bao gồm quyền sở hữu container đã khai báo, các thay
đổi đặc tả, tình trạng hoạt động (health), tính khả dụng của image và named volume,
các bind mount và xung đột cổng host. Các kiểm tra máy chủ đích từ xa vẫn chưa đầy
đủ một cách tường minh; `infra inspect` và `node check` cung cấp bằng chứng bổ sung.
Cấu hình dự án là cấu hình đang được nạp của daemon; hãy nạp lại nó sau khi chỉnh
sửa các tệp cấu hình dự án.

### Di chuyển một stack đã dừng sang một node đã rà soát {#move-a-stopped-stack}

| Lệnh | Nội dung thiết lập |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Thu thập các khai báo triển khai khả chuyển trên máy build đủ điều kiện. |
| `omnitron stack review-host-bindings <project> <stack>` | Đọc cấu hình host công khai và digest đơn vị cho bản phát hành và node nhận. |
| `omnitron host-config attest <profile>` và `omnitron host-config receive <ticket>` | Chứng thực một cấu hình riêng tư đã cài đặt và cấp phép một cài đặt thụ động ngắn hạn trên node nhận Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Cài đặt các cấu hình host đã rà soát bằng ticket của node nhận. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Kiểm tra các địa chỉ phụ Monero mainnet đã phát hành đối chiếu với một ví bằng các dấu vân tay có salt được đọc từ đầu vào chuẩn. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Rà soát bản phát hành và node nhận của một stack đã dừng. Việc truyền digest trả về vào `--review` sẽ ghi nhận vị trí đặt đó (xác nhận khởi chạy bằng `stack confirm-start --journal-run <ids...>`). |

Một quyết định đặt vị trí sẽ xác định đích đến. Hãy xác minh tình trạng runtime và dữ liệu ứng dụng sau khi khởi chạy. [Vòng đời bản phát hành](./releases.md)

## Vòng đời ứng dụng {#app-lifecycle}

`omnitron watch` điều khiển việc theo dõi mã nguồn cho một ứng dụng. Dùng `omnitron watch status <app>` để kiểm tra thông tin đăng ký của nó (in ra `Source build <state> · attempt <N> · accepted <N|none>` khi có mặt), `omnitron watch suspend <app>` để tạm giữ trong khi tiến trình đang chạy, và `omnitron watch resume <app> <receipt>` để khôi phục đăng ký đó cho các thay đổi trong tương lai.

Các lệnh này nhận tham số `[app]`. Khi không chỉ định ứng dụng, chúng
tác động lên **tất cả** ứng dụng được quản lý.

`start`, `stop` và `restart` chỉ xuất kết quả dạng văn bản và từ chối `--json` cũng như
`OMNITRON_OUTPUT=json` trước khi bắt đầu hành động. Dùng `omnitron list --json`
để quan sát có cấu trúc trạng thái ứng dụng thu được.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron start [app]` | Khởi động một ứng dụng theo tên thông qua daemon đang chạy. Lệnh start trên toàn fleet cũng có thể khởi động một daemon đang dừng. |
| `omnitron stop [app] [-f]` | Dừng các ứng dụng được chọn. Truyền `--force` để yêu cầu dừng cưỡng bức. |
| `omnitron restart [app]` | Dừng + khởi động lại |
| `omnitron reload [app]` | Tải lại tuần tự các tiến trình con được giám sát cho một ứng dụng bootstrap theo tên, dừng ngay khi tiến trình con đầu tiên gặp lỗi, thay đổi định danh hoặc quá thời gian kiểm tra sức khỏe 30 giây. Các ứng dụng classic sẽ khởi động lại. Lệnh hàng loạt hiện tại kích hoạt một lần khởi động lại toàn phần. |

Dùng tên ứng dụng đầy đủ như `omnitron start project/test/api` hoặc `omnitron stop project/test/api` để giới hạn yêu cầu trong một nhóm tiến trình. Một ứng dụng hiện có sẽ sử dụng định nghĩa khởi chạy đã đăng ký của nó, kể cả sau khi tải lại dự án. Tên ngắn dùng chung giữa hai stack đòi hỏi người vận hành phải chọn tên đầy đủ. Khi thiếu handle đã đăng ký, `start` và `restart` chấp nhận khai báo từ dự án và stack tương ứng. Nếu một lệnh start theo tên không thể kết nối tới daemon, nó sẽ thoát với lỗi. Khởi động daemon bằng `omnitron up` cũng có thể khởi động các stack đã cấu hình của nó. Dùng `omnitron stop all` để tác động đến mọi ứng dụng được quản lý. Các thao tác này đòi hỏi một daemon đang phản hồi. Luôn xác nhận trạng thái ứng dụng quan sát được bằng `omnitron list --json` sau khi nhận thông báo daemon không khả dụng hoặc mất kết nối thay vì thử lại một cách mù quáng. Dùng `omnitron down` để tắt daemon một cách tường minh.

Một lệnh `stop` theo tên chỉ điều khiển nhóm tiến trình hiện tại; nó **không** lưu bền vững việc loại trừ ứng dụng trong một stack đã bật. Một lần khởi động stack hoặc khôi phục khi boot sau đó có thể khởi động lại ứng dụng đó. Đừng xem biên nhận dừng thành công là lời đảm bảo rằng một cổng hoặc định danh workload vẫn sẵn sàng cho tiến trình thay thế. `stack stop` ghi nhận ý định bền vững cho **toàn bộ stack**; nó không thay thế cho việc loại trừ một ứng dụng trong khi các ứng dụng anh em của nó vẫn hoạt động. [Hợp đồng owner theo phạm vi](./backend-handoff.md#owner-compatibility) cung cấp hàng rào ở mức thấp hơn, nhưng vòng đời công khai theo từng ứng dụng hiện chưa công khai đảm bảo đó.

## Thông tin {#information}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron list` (bí danh `ls`) | Một hàng cho mỗi ứng dụng, sau đó một hàng cho mỗi tiến trình trong topology |
| `omnitron status` | Tổng quan toàn daemon (ứng dụng, thời gian hoạt động, leader, hạ tầng) |
| `omnitron config [--json]` | In cấu hình ecosystem đã được phân giải |
| `omnitron init [--force]` | Ghi tệp khởi tạo trong thư mục hiện tại. Việc ghi đè cấu hình hiện có yêu cầu xác nhận hoặc dùng cờ `--force` tường minh. |
| `omnitron init --existing --check` | Xem trước các khai báo framework và cấu hình cho một package hoặc workspace hiện có. |
| `omnitron init --existing` | Ghi cấu hình ứng dụng và stack trống để đăng ký. |

Việc hủy lời nhắc ghi đè bằng Ctrl+C sẽ giữ nguyên cấu hình hiện có và thoát với mã trạng thái `130`. Việc thay thế không tương tác yêu cầu `--force`. Từ Omnitron 0.4.15, `--automation`, `--database` và `--service` chọn các năng lực độc lập cho một [khởi tạo dự án](./projects.md#choose-a-project) mới. Đối với workspace hiện có, hãy làm theo [hướng dẫn đăng ký](./projects.md#bring-an-existing-project).

**Cách đọc các hàng con của `omnitron list`.** Mỗi hàng thụt lề là
một mục trong topology tiến trình của ứng dụng, và hai cột của nó cho biết
thông tin mà một con số đơn lẻ không thể thể hiện.

Một mục pool — tức mục khai báo `instances > 1` — chạy nhiều
tiến trình và hàng đó in ra một trong các pid của chúng, vì vậy nó cũng in
số lượng worker đang chạy: `transform (worker) ×2`. Khi số lượng đó bị
lệch so với khai báo của topology, nó được hiển thị là `×1/2` màu
vàng; `doctor` cũng báo cáo sự sai lệch tương tự dưới dạng một phát hiện.

`RST` hiển thị `-`, chứ không phải `0`, khi không có gì đếm số lần khởi động lại của hàng đó.
Supervisor duy trì bộ đếm khởi động lại cho từng tiến trình con, và một pool không phải là
một tiến trình con của supervisor, nên đối với hàng pool thì câu trả lời trung thực là nó
không được theo dõi. Hiển thị `0` sẽ khiến "chưa từng khởi động lại" và "không được đếm"
trông giống hệt nhau.

`UPTIME` là thời gian hoạt động của tiến trình có pid được in trên hàng đó —
không phải của cả ứng dụng. Một tiến trình con vừa khởi động lại một giờ trước thuộc một ứng dụng đã
chạy được một tuần sẽ hiển thị một giờ.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Lệnh này sử dụng cùng các bộ thu thập có giới hạn như mục **System** trên Console. Một node được chỉ định sẽ được truy vấn qua mesh đã xác thực. Đầu ra JSON bao gồm đích truy vấn, thời gian thu thập, mức độ đầy đủ và snapshot hoàn chỉnh. Kiểm tra `snapshot.unanswered` để xem lỗi theo từng bộ thu thập. Mã thoát 1 biểu thị dữ liệu đọc không khả dụng, đã cũ hoặc không đầy đủ, hoặc đồng hồ máy chủ chạy nhanh quá mức. JSON vẫn chứa mọi số đo đã thu thập thành công.

Lệnh khởi động stack cũng xuất kết quả ở dạng JSON. `outcome: "confirmed"` yêu cầu stack đang chạy, mọi ứng dụng được báo cáo đều trực tuyến và không thiếu hạ tầng hay node nào. Phản hồi một phần sẽ bao gồm các tài nguyên bị ảnh hưởng và đặt mã thoát là 1. Hết thời gian chờ truyền tải sẽ để kết quả ở trạng thái chưa được xác nhận. Hãy kiểm tra stack và lịch sử triển khai trước khi lặp lại yêu cầu.

## Giám sát {#monitoring}

Chế độ thường trú sử dụng các dịch vụ owner và backend guardian độc lập. Xem [thay thế backend](./backend-handoff.md#independent-os-supervision) để biết cách chuẩn bị, khôi phục sau sự cố, phạm vi hệ thống và ranh giới lỗi của owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Theo dõi nhật ký (tail logs). Bỏ qua `[app]` để đọc nhật ký của chính daemon.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `-f, --follow` | Truyền luồng các bản ghi mới |
| `-n, --lines <N>` | Hiển thị N bản ghi gần nhất (mặc định `50`) |
| `-l, --level <lvl>` | Mức độ nghiêm trọng tối thiểu cho `trace`, `debug`, `info`, `warn`, `error` hoặc `fatal`. Dùng `unknown` hoặc mức do ứng dụng định nghĩa để khớp chính xác. |
| `-g, --grep <pattern>` | Lọc theo biểu thức chính quy trên thông điệp |
| `--file` | Đọc từ tệp nhật ký (tự động dự phòng khi daemon ngoại tuyến) |
| `--status` | Hiển thị trạng thái thu thập cục bộ, hàng đợi bền vững và ghi nhận cơ sở dữ liệu |
| `--node <name-or-id>` | Đọc các bản ghi đã sao chép từ một node từ xa đã đăng ký; không bao giờ dự phòng sang tệp cục bộ |

Dùng handle ứng dụng đầy đủ cho chẩn đoán trên môi trường sản xuất:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` phân giải tên node hoặc tiền tố ID duy nhất thông qua registry và sử dụng
cùng hợp đồng `OmnitronLogs.streamLogs` như Console. `--node` và `--file`
loại trừ lẫn nhau. Bỏ qua `--node` cho máy cục bộ. Đầu ra JSON ghi lại
nguồn và node; kết quả rỗng không chứng minh rằng không có yêu cầu nào xảy ra.

### `omnitron monit` {#omnitron-monit}

Bảng điều khiển dòng lệnh tương tác hiển thị trạng thái trực tiếp theo từng tiến trình, CPU, bộ nhớ RSS
và số lần khởi động lại. Nhấn `q` để thoát; từ chối `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Báo cáo sức khỏe tổng hợp của daemon và ứng dụng từ các chỉ báo `titan-health`.
Bỏ qua `[app]` để xem tóm tắt toàn bộ daemon; hỗ trợ `--json` và thoát khác 0
khi trạng thái tổng thể bị suy giảm hoặc không khỏe mạnh.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot của CPU, bộ nhớ, độ trễ, bộ đếm RPC hiện tại và xác nhận lưu trữ
chỉ số (`storage.status`). Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--local-postgres-waits` | Kiểm tra các điểm chờ tổng hợp, bộ đếm bảng, `databaseBytes` toàn cơ sở dữ liệu, kích thước relation (`metrics_samples`, `logs`, `sync_ingested`) và kích thước/số lần quét chỉ mục `metrics_samples` bằng hồ sơ PostgreSQL control-plane cục bộ |

### `omnitron telemetry reset` {#telemetry-reset}

Quản trị viên có thể đặt lại riêng rẽ chỉ số và nhật ký vận hành trong CLI hoặc Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Quản trị viên có thể xem trước dung lượng của phần lịch sử được chọn bằng `--dry-run` (mặc định). `--scope` chấp nhận `metrics`, `logs` hoặc `both`. `--review` và `--receipt` yêu cầu một UUID v4 chữ thường và không thể kết hợp với nhau hoặc với `--dry-run`; các cờ `--scope`, `--review` hoặc `--receipt` trùng lặp và các tham số vị trí dư thừa sẽ bị từ chối. Thao tác đặt lại sẽ xóa vĩnh viễn lịch sử đó cho tất cả ứng dụng trong cơ sở dữ liệu PostgreSQL của controller (`public.metrics_samples` và/hoặc `public.logs`), bao gồm các bản sao đã đồng bộ. Bản ghi kiểm toán, biên nhận đồng bộ, tệp nhật ký, bản sao lưu và cơ sở dữ liệu từ xa vẫn được giữ nguyên. Các bản ghi đang xếp hàng hoặc bản ghi mới có thể xuất hiện sau khi đặt lại.

Xác nhận một lần với `--review <uuid>` trong cùng phiên và phạm vi trong vòng hai phút. Các lỗi kiểm tra trước khi bắt đầu báo cáo `outcome: "not-started"`. Nếu phản hồi xác nhận bị mất, CLI thoát với mã trạng thái `1` và trả về `{ scope, outcome: "unknown", receiptCommand }`; hãy kiểm tra `--receipt <uuid>` với cùng phạm vi thay vì lặp lại thao tác đặt lại.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Kiểm tra sức khỏe do ứng dụng báo cáo, mức độ sẵn sàng đã khai báo và tính khả dụng HTTP/TCP.
Một tiến trình đang chạy hoặc HTTP 200 không thể ghi đè lên một kiểm tra ứng dụng đã thất bại. Khi không có
tên ứng dụng, lệnh sẽ bao gồm mọi ứng dụng cục bộ và hạ tầng stack đã khai báo.

Dùng `omnitron --json health-check [app]` để nhận cùng báo cáo có cấu trúc. Cả hai
chế độ dành cho người đọc và JSON đều thoát với mã trạng thái 1 khi bất kỳ kiểm tra nào bị suy giảm hoặc không khỏe mạnh;
đầu ra JSON giữ lại từng kiểm tra riêng lẻ và lý do của chúng.

### `omnitron discover` {#omnitron-discover}

Quét các container Docker cục bộ và máy chủ SSH đã đăng ký thông qua
`OmnitronDiscovery.scanAll` để phát hiện các tiến trình và container do Omnitron quản lý
nhưng chưa được theo dõi trong registry. Hữu ích khi tiếp nhận một fleet hiện có.

## Mở rộng quy mô {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Thay đổi kích thước một pool tiến trình đã khai báo trong một ứng dụng bootstrap đang chạy. Tên
tiến trình là bắt buộc; các ứng dụng classic và tiến trình đơn lẻ (singleton) không thể thay đổi kích thước.
Số lượng phải là một số nguyên an toàn dương. Một pool cố định chấp nhận từ 1 đến
`maxInstances` đã cấu hình (hoặc kích thước đã khai báo khi không cấu hình giá trị tối đa).
Một pool tự động giữ nguyên kích thước ban đầu đã khai báo làm mức tối thiểu và sử dụng mức
tối đa đã cấu hình, hoặc gấp bốn lần kích thước ban đầu nếu bị lược bỏ.

Thao tác này thay đổi thành phần runtime cho đến khi khởi động lại. Nó không ghi lại cấu hình
ứng dụng; việc khởi động lại sẽ khôi phục kích thước đã khai báo, và cơ chế tự động mở rộng vẫn
tiếp tục hoạt động. Kết quả báo cáo số lượng quan sát được của pool đã chọn. Đối với agent,
`omnitron --json scale <app> <count> --process <name>` trả về yêu cầu,
quan sát và `lifetime: "until-restart"`. Nếu một yêu cầu đã gửi bị hết thời gian chờ hoặc
không rõ kết quả, hãy kiểm tra pool đó trước khi thử lại.

Owner phải quảng bá `processPoolResize@1`. Một owner cũ hơn sẽ từ chối yêu cầu
mà không làm thay đổi ứng dụng. Việc chỉ cập nhật backend sẽ không bổ sung năng lực này
cho một owner đang chạy.

## Chẩn đoán {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Kiểm tra toàn bộ hệ thống cài đặt trong một lượt, báo cáo các sự cố kèm
bằng chứng nhận diện và câu lệnh để khắc phục.

Lệnh này đọc trực tiếp cơ sở dữ liệu thay vì đi qua daemon,
vì một daemon bị mất schema vẫn có thể trả lời các RPC
hoàn toàn bình thường.

**Những gì lệnh kiểm tra.** Mọi `id` của phát hiện đều bắt đầu bằng khu vực
nơi nó phát sinh, vì vậy bảng dưới đây chính là danh sách mà đầu ra sử dụng:

| Khu vực | Nội dung kiểm tra |
| ---- | ---------------- |
| `daemon` | Trạng thái phản hồi, tốc độ phản hồi, có vừa khởi động lại gần đây không, và có đang tổng hợp metrics hay không |
| `app` | Các ứng dụng được quản lý cùng các tiến trình con, và các cổng mà chúng khai báo so với các cổng thực tế đang phản hồi |
| `disk` | Dung lượng trống trên hệ thống tệp của instance và tình trạng Linux RAID hoặc NVMe. [Kiểm tra cảnh báo lưu trữ](./diagnostics.md#host-storage-health). |
| `infra` | Các container hạ tầng, độ mới của probe gốc (`infra.health-probe`), biên dung lượng lưu trữ/MinIO và phạm vi bao phủ chính sách tác vụ (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), các cổng đã publish, và các container bị tách khỏi stack |
| `db` | Khả năng kết nối, các bảng mà daemon cần, các migration đang chờ xử lý, và kích thước/độ phình bảng trên `public.logs` và `public.metrics_samples` (bao gồm tuổi của hàng cũ nhất và hướng dẫn xem trước với `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Mã nguồn mới hơn đầu ra build, mã nguồn chưa từng được build, và daemon cũ hơn bản build mà nó đang chạy |
| `webapp` | Console có đang được phục vụ hay không và proxy của nó có kết nối tới daemon được hay không |
| `logs` | Một thông báo chiếm đa số lỗi trong ngày; tình trạng lặp lại chiếm đa số khi không có thông báo đơn lẻ nào nổi bật; các dòng bị lưu hai lần; một thao tác bị thử lại không giới hạn |
| `alerts` | Các quy tắc cảnh báo đang bật nhưng biểu thức của chúng không bao giờ có thể kích hoạt |
| `metrics` | Liệu có bất kỳ số đo CPU hoặc bộ nhớ nào đang được gửi về hay không |
| `project` | Cấu hình của từng dự án đã đăng ký, đọc trực tiếp từ tệp thay vì từ daemon |
| `auth` | Những phương thức RPC nào trả lời mà không cần thông tin xác thực, và daemon có thể truy cập được từ bên ngoài host này hay không |
| `doctor` | Một bước kiểm tra tự gặp lỗi trong quá trình chạy, để không bao giờ bỏ sót âm thầm |

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--json` | Đầu ra dạng machine-readable (xem bên dưới) |
| `--volumes-only` | Kiểm tra các volume đang gắn theo yêu cầu (nhóm theo dấu vân tay socket, thiết bị và ID hệ thống tệp, phát hiện `capacityVaries`) |
| `--compare-volumes <file>` | So sánh các quan sát volume đang gắn hiện tại với một bản chụp JSON `--volumes-only` đã lưu |
| `--storage-job <file>` | Kiểm tra tệp JSON `StorageJobPolicy` cục bộ (`<= 128 KiB`, thuộc sở hữu của người gọi, không chứa liên kết/quyền ghi nhóm/quyền ghi toàn cầu; loại trừ lẫn nhau với `--compare-volumes`) đối chiếu với `OmnitronInfra.observeStorage()` mà không đặt trước dung lượng hoặc xác minh ghi (`data.jobCoverage`, `writeVerified: false`, báo phát hiện `infra.storage-job` khi phạm vi bao phủ chưa đầy đủ) |

Mã thoát là `1` khi có bất kỳ phát hiện nào ở mức độ nghiêm trọng `error`, nên lệnh này
hoạt động tốt như một cổng kiểm tra trong CI.

**Ý nghĩa của "không phát hiện vấn đề".** Một bước kiểm tra không thể chạy sẽ được
báo cáo tách biệt với bước đã chạy và không tìm thấy gì:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Cơ sở dữ liệu không thể truy cập sẽ kéo theo năm bước kiểm tra bị dừng, và một
daemon không phản hồi sẽ kéo theo bảy bước. Nếu không có phần báo cáo đó, một
khoảng trống bị bỏ qua âm thầm và một kết quả sạch sẽ in ra giống hệt nhau, dù chúng dẫn
người vận hành theo hai hướng trái ngược nhau.

Trong chế độ `--json`, sự phân biệt tương tự được thể hiện qua hai trường:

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

`ok` có nghĩa là "không tìm thấy vấn đề gì"; `complete` có nghĩa là "mọi thứ đều đã được
xem xét". Một cổng kiểm tra chỉ đọc `ok` sẽ không thể phân biệt một hệ thống cài đặt khỏe mạnh
với một hệ thống chưa được kiểm tra.

Các phát hiện mang một `id` ổn định — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, v.v. Một mục `skipped` nêu rõ
id mà bước kiểm tra lẽ ra sẽ dùng để báo cáo, hoặc `prefix.*` nếu bước kiểm tra
báo cáo nhiều loại.

`project.config-unloadable` là mục đáng lưu ý trước khi bạn cần dùng đến:
daemon sẽ từ chối khởi động với một cấu hình không thể tải,
thay vì khởi động mà không có ứng dụng nào, nên phát hiện này chính là điều mà lệnh
`omnitron up` thất bại trong thư mục dự án đó sẽ báo cho bạn biết. Bước kiểm tra
này đọc trực tiếp các tệp thay vì hỏi daemon, vì một
daemon đang giữ cấu hình đã tải từ nhiều giờ trước không thể cho bạn biết
tệp đó đã bị chỉnh sửa kể từ lúc đó hay chưa.

### `omnitron storage roots` {#omnitron-storage-roots}

Xem trước hoặc lưu các định danh hệ thống tệp cục bộ của instance (`device` + `inode`) cho
tính năng đặt trước hàng loạt dung lượng lưu trữ tùy chọn của controller (có thể khởi tạo sẵn qua
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` và
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Thêm `--native` để nhắm trực tiếp tới host cục bộ gốc. Trên một master daemon
được quản lý có cấu hình các virtual root, những root này cũng kích hoạt
[cơ chế bảo vệ dự trữ metrics của controller](./observability.md#virtual-host-reserve-protection).
Xem [Các storage root và đặt trước hàng loạt](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Chẩn đoán chuyên sâu cho một ứng dụng — các service đang mở, chi tiết phân bổ bộ nhớ,
các request đang chờ xử lý.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--graph` | Kết xuất đồ thị phụ thuộc DI trực tiếp thay vì bộ nhớ/service |
| `--format <mermaid|dot|json>` | Định dạng đồ thị (mặc định `mermaid`) |
| `--focus <token>` | Giới hạn đồ thị trong một token + bao đóng của nó |
| `--direction <ancestors|descendants|both>` | Hướng bao đóng (mặc định `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Gọi một phương thức RPC trên một ứng dụng được quản lý:

```bash
omnitron exec api users findById u_42
```

Các tham số được phân tích cú pháp dưới dạng JSON nếu trông giống JSON, ngược lại
được xem là chuỗi.

### `omnitron env <app>` {#omnitron-env-app}

Hiển thị các biến môi trường đã phân giải cho một ứng dụng (sau khi hợp nhất các phần ghi đè cấp dự án,
stack và từng ứng dụng) với các giá trị bí mật được che mặc định. Hỗ trợ
`--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--reveal` | Hiển thị các giá trị bí mật ở dạng văn bản thuần (chỉ `admin`; gọi `OmnitronDaemon.revealEnv` và ghi lại một mục trong nhật ký kiểm toán) |

## Các daemon từ xa {#remote-daemons}

Sử dụng cùng [các bước kiểm tra vai trò và tiến trình](#check-a-running-node) cho cả node cục bộ và node từ xa.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Đăng ký một remote (cổng mặc định `9700`) |
| `omnitron remote remove <alias>` | Hủy đăng ký |
| `omnitron remote list` | Liệt kê các remote đã đăng ký |
| `omnitron remote status <alias\|uuid> [--health]` | Kiểm tra các vai trò đang chạy, quan sát của owner và tiến trình ứng dụng theo alias hoặc UUID node đã đăng ký chính xác (truyền `--health` để bao gồm trạng thái sức khỏe daemon/ứng dụng hiện tại kèm mã lỗi giới hạn) |

## Thao tác trên fleet {#fleet-operations}

Tổng hợp trên tất cả các remote (và daemon cục bộ).

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron fleet status` | Trạng thái trên toàn fleet |
| `omnitron fleet health` | Sức khỏe trên toàn fleet |
| `omnitron fleet metrics` | Metrics tổng hợp trên toàn fleet |
| `omnitron fleet list` | Liệt kê các thành viên fleet kèm độ mới của heartbeat và các revision giữ chỗ điều phối đang hoạt động |
| `omnitron fleet drain <member-id> [--apply]` | Xem trước (mặc định) hoặc đặt lệnh giữ chỗ điều phối theo endpoint chính xác; các tiến trình đang chạy vẫn tiếp tục hoạt động |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Xem trước hoặc xóa lệnh giữ chỗ điều phối khi thành viên có heartbeat mới (`<= 30s`) và revision khớp |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Xem trước hoặc xóa lệnh giữ chỗ điều phối trên một thành viên ngoại tuyến và đánh dấu nó ngoại tuyến (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Xác minh một pool tài nguyên tĩnh cục bộ đã xuất bản trước đó đối chiếu với các byte của yêu cầu và biên nhận đã ghim |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Quan sát một quá trình chuyển tiếp hệ thống Linux trực tiếp và bản xem trước khởi động rollback đã lưu mà không dừng các workload |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Điều khiển hoặc kiểm tra một quá trình chuyển tiếp hệ thống Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` yêu cầu `--review <sha256>` từ digest biên nhận `runtime update status --journal` được chấp nhận của host để đối soát một bản cài đặt trực tiếp đã hoàn tất độc lập trên một kế hoạch schema-5 chưa được thử |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Niêm phong một bản chuẩn bị Linux trực tiếp chưa được xác nhận thông qua một operator độc lập đã được xác minh mà không khởi chạy bản thay thế |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Hoàn tất hoặc kiểm tra một bản cài đặt bộ nhận thụ động chưa giải quyết xong bằng một inspector đã cài đặt độc lập |
| `omnitron fleet rollout user-enrollment <file>` | Kiểm tra chỉ đọc một user manager Linux đã đăng ký trước khi tạo `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Đặt hoặc kiểm tra một gói lưu trữ operator của user-manager Linux đã được duyệt mà không kích hoạt |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Quan sát một user manager Linux đã đăng ký và trả về một kế hoạch để phê duyệt riêng |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Chuyển giao một kế hoạch user-manager đã được duyệt tới bên nhận đã đăng ký mà không áp dụng nó |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Thực thi một lần (`execute`) hoặc quan sát (`observe`) chính xác lệnh user-manager đã được phê duyệt |

Đối với một hệ thống Linux đã đăng ký, hãy làm theo [phân phối và chuyển tiếp](./cluster.md#linux-system-delivery).
Đối với tài nguyên ứng dụng, xem [dàn dựng và xuất bản gateway](./releases.md#prepare-gateway).

## Cluster (bầu chọn leader) {#cluster-leader-election}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron cluster status` | Thẩm quyền đã xác nhận, lý do, độ mới của lease, epoch và các thao tác bị giới hạn theo bên nhận. Hỗ trợ `--json` |
| `omnitron cluster step-down` | Giải phóng lease hiện tại với tư cách quản trị viên |

Các thao tác cluster yêu cầu `cluster.enabled: true` trong
cấu hình daemon.

## Secrets (mã hóa khi lưu trữ) {#secrets-encrypted-at-rest}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron secret set <key>` | Lưu một secret bằng cách nhập ẩn trên terminal hoặc qua stdin |
| `omnitron secret set <key> --stdin` | Nhập tường minh qua stdin để dùng cho tự động hóa |
| `omnitron secret get <key>` | Đọc một secret đã giải mã |
| `omnitron secret list` | Liệt kê tất cả các khóa (ẩn giá trị) |
| `omnitron secret delete <key>` | Xóa một secret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Hiện thực hóa hoặc xoay vòng một cách nguyên tử tệp `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` bên trong `0700`) từ một secret JSON trong vault `{ "user", "password" }` cho [kiểm tra sức khỏe JSON-RPC có giới hạn](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` kết nối tới controller cục bộ đang hoạt động đã chọn,
thực hiện một lần đọc vault, xác thực `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) và
các token thông tin xác thực dạng ASCII có thể in được (từ chối `"`, `#`, `\`, và `:` trong `user`),
tuần tự hóa các tiến trình ghi đồng thời thông qua thư mục staging `.{name}.pending` có quyền `0700`,
gọi `fsync` cho tệp và thư mục cha, rồi đổi tên nguyên tử `health.netrc` vào đúng vị trí.
Lệnh này từ chối symlink, hardlink, các tệp không được quản lý, sai mode/UID hoặc kích thước > 4096 byte;
một tiến trình ghi bị gián đoạn sẽ để lại `.{name}.pending` chặn các lần đồng bộ mới
cho đến khi người vận hành xác minh tiến trình đã thoát và dọn sạch thư mục staging.
Hãy mount thư mục cha ở chế độ chỉ đọc vào container thay vì bind trực tiếp tệp.

Daemon lưu một envelope đã mã hóa trong kho trạng thái SQLite của nó; tệp
`~/.omnitron/secrets.enc` trước đây là nguồn di chuyển dữ liệu cũ. Một daemon đang chạy nắm quyền
ghi vào vault. Một thao tác ghi RPC bị từ chối sẽ không bao giờ quay về việc thay đổi trực tiếp các tệp của nó.

Bỏ qua giá trị để nhập không hiển thị ký tự trên terminal, hoặc truyền vào từ một nguồn
an toàn qua stdin. Đầu vào được giới hạn ở mức 64 KiB; một ký tự LF hoặc CRLF cuối cùng sẽ được loại bỏ.
Đầu vào rỗng và xung đột giữa nguồn đối số vị trí/`--stdin` sẽ bị từ chối. Các giá trị truyền theo vị trí
vẫn tương thích, nhưng sẽ phát ra cảnh báo vì lịch sử shell và đối số tiến trình
có thể làm lộ chúng. `secret get` cố ý in ra giá trị; chỉ sử dụng lệnh này
khi bạn thực sự muốn xuất giá trị đó ra.

Hãy lưu các tham chiếu trong cấu hình dự án, ví dụ
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Các tham chiếu giúp giới hạn
ứng dụng nào được nhận giá trị. Không đặt thông tin xác thực vào tệp mã nguồn,
bundle frontend hoặc đối số câu lệnh. Việc mã hóa khi lưu trữ không loại bỏ
nhu cầu bảo vệ passphrase của vault, các bản sao lưu trạng thái và tài khoản máy chủ.

Triển khai từ xa gửi cấu hình đã phân giải và môi trường migration thông qua
kênh SSH stdin của Xec, thay vì nhúng thông tin xác thực vào đối số câu lệnh.
Lease triển khai hiện có vẫn kiểm soát rào chắn cho các thao tác đó. Cấu hình node
được hiện thực hóa thành các tệp riêng tư (0600) để các ứng dụng có thể khởi động lại độc lập
với controller; quản trị viên của máy chủ đó có thể đọc các tệp này. Đầu ra của migration
sử dụng bộ ẩn thông tin chẩn đoán dùng chung, nhưng bản thân các ứng dụng vẫn phải tránh
tự in ra các giá trị secret. Các lần migration thất bại hoặc bị gián đoạn không được tự động
thử lại: hãy kiểm tra ledger của chúng trước khi quyết định có chạy lại hay không.

## Triển khai {#deployment}

### Triển khai dự án — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` thực thi một pipeline triển khai một bước đã đăng ký
(được kiểm tra đối chiếu với `OMNITRON_DEPLOYMENT_TARGET` — xem
[Xác minh biên nhận triển khai](./releases.md#deployment-target)) hoặc một thao tác
thay thế bản phát hành bất biến nguyên bản đã qua rà soát:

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

Bạn cũng có thể triển khai hoặc khôi phục trực tiếp một bản phát hành đã build thông qua
`omnitron stack start <project> <stack> --release <id>`. Việc quay lại bản phát hành
trước đó sử dụng cùng quy trình đã qua rà soát với ID trước đó. Đối với stack cục bộ,
xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack).

`omnitron deploy app` và `omnitron rollback` là các lệnh từ chối được giữ lại: chúng thoát
với mã khác 0 mà không thay đổi ứng dụng vì luồng theo từng ứng dụng trước đây của chúng
không thể cài đặt phiên bản được yêu cầu cũng như không thể khôi phục artifact trước đó. Các
RPC mutation tương ứng cũng từ chối trước khi có bất kỳ thay đổi nào đối với cơ sở dữ liệu hoặc tiến trình.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Build một artifact ứng dụng mà không phân phối hay khởi chạy nó. Để build một bản phát hành
kèm commit mã nguồn, manifest và các cổng kiểm soát, hãy dùng `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Hiển thị các địa chỉ onion của dịch vụ ẩn Tor cho mọi container Tor trên máy này,
hoặc thu hẹp phạm vi xuống một `[project]` và `[stack]` cụ thể. Hỗ trợ cờ `--json` toàn cục.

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
| `omnitron infra down` | Gỡ bỏ các container thuộc quyền sở hữu của cấu hình độc lập hiện tại và giữ nguyên volume của chúng. Tùy chọn `--volumes` cũ bị từ chối. |
| `omnitron infra status [--stack <project>/<stack>]` (bí danh `infra ps`) | Kiểm tra máy chủ này, hoặc phân giải một stack đã đăng ký và hiển thị các container cục bộ hoặc các quan sát theo từng node từ xa. [Đọc danh mục kiểm kê](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Xem nhật ký cho một hoặc tất cả dịch vụ hạ tầng |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy SQL một lần. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Khi dùng với `--stack`, xem trước (`--dry-run`), thực thi (`--review` + `--request-id` sau khi dừng ứng dụng bằng `--keep-infrastructure`) hoặc kiểm tra (`--status`) các migration thông qua chủ sở hữu stack đã đăng ký (`OmnitronProject`); thêm `--release <id> --ledger <file>` cho các migration bản phát hành cục bộ đã chuẩn bị sẵn với ledger theo từng chương trình. Khi không có `--stack` trên hệ sinh thái độc lập, chạy các script `pnpm run migrate` của workspace theo thứ tự phụ thuộc. Xem [Migration cơ sở dữ liệu](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Tạo lại các container thuộc quyền sở hữu bằng các volume hiện có của chúng. |

Các thay đổi hạ tầng trực tiếp yêu cầu một bản cài đặt độc lập. Đối với các dự án khai báo các stack có tên, hãy sử dụng vòng đời dự án và stack để cấp phát hoặc gỡ bỏ container. Một node đã tham gia yêu cầu được tiếp nhận thông qua giao thức vòng đời cụm. Các thao tác container trực tiếp sẽ xác minh quyền sở hữu và sử dụng Docker ID quan sát được trước khi gỡ bỏ.

## Pipelines (tự động hóa Xec) {#pipelines-xec-automation}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron pipeline check <file>` | Xác thực ngoại tuyến một định nghĩa JSON và đồ thị phụ thuộc của nó |
| `omnitron pipeline list` | Liệt kê tất cả các pipeline |
| `omnitron pipeline show <id>` | Kiểm tra một định nghĩa và phiên bản sửa đổi hiện tại của nó |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tạo một định nghĩa JSON, hoặc thay thế phiên bản sửa đổi đã được rà soát của nó mà không ghi đè các chỉnh sửa đồng thời |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Lưu bền vững một yêu cầu ổn định đã qua rà soát mà không thực thi nó |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Nhận quyền và khởi chạy một lần cho yêu cầu đã chuẩn bị |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tiếp tục từ một checkpoint đã qua rà soát mà không chạy lại các công việc đã hoàn thành |
| `omnitron pipeline reconcile <runId>` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối thêm công việc mới |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Đọc phiên bản sửa đổi hiện tại và gửi đi thực thi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Kiểm tra các bước, số lần thử, trạng thái, đầu ra được lưu giữ và xác minh biên nhận shell tùy chọn |
| `omnitron pipeline cancel <runId>` | Yêu cầu hủy bỏ và chờ quá trình thực thi thuộc quyền sở hữu kết thúc |

Mọi phương thức RPC của pipeline đều yêu cầu quyền `admin`. Tham số là dữ liệu, không phải phép thay thế mã nguồn. Các lần chạy thất bại, bị hủy hoặc bị gián đoạn sẽ tạo ra mã thoát khác 0 cho lệnh status. Xem [Tự động hóa Xec](./automation.md) để biết các định nghĩa, giới hạn và hành vi khôi phục.

## Sao lưu {#backups}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron backup create [database]` | Sao lưu một cơ sở dữ liệu, hoặc toàn bộ các cơ sở dữ liệu của stack được cấp phát cục bộ nếu không truyền tham số |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Thu thập nội dung đối tượng hiện tại của một bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Thu thập danh tính onion của một stack |
| `omnitron backup full` | Duyệt qua các cơ sở dữ liệu của stack, các bucket MinIO đã khai báo, khóa Tor và trạng thái daemon trên máy chủ này |
| `omnitron backup list` | Liệt kê các bản sao lưu kèm ID, stack, đích và bucket của chúng |
| `omnitron backup restore <id>` | Khôi phục về nguồn gốc đã ghi nhận |
| `omnitron backup schedule <target> <cron>` | Lập lịch cho một cơ sở dữ liệu, `all` cơ sở dữ liệu, hoặc một lượt `full` |
| `omnitron backup schedules` | Hiển thị các lịch đã cấu hình, kết quả gần nhất và lần chạy tiếp theo |
| `omnitron backup unschedule <target>` | Xóa một lịch |

Để bỏ qua một cơ sở dữ liệu cục bộ khỏi lượt chạy định kỳ `all` hoặc `full`, hãy cấu hình mục
[loại trừ cơ sở dữ liệu theo lịch](./configuration.md#scheduled-database-exclusions)
trên daemon sở hữu lịch của nó. `omnitron backup schedules` xác định các cơ sở dữ liệu
chỉ dành cho sao lưu thủ công. Đầu ra JSON của lệnh này bao gồm
`scheduledDatabaseExclusions` đã nạp và `excludedDatabases` của từng lượt chạy. Lệnh thủ công
`omnitron backup create catalog/dev/cache` vẫn sao lưu cơ sở dữ liệu được chọn.

Hãy chỉ định rõ project và stack cho các bản sao lưu tài nguyên. Hạ tầng được giữ lại
trong khi các tiến trình ghi của ứng dụng bị dừng vẫn có thể định địa chỉ được. Daemon xác minh
quyền sở hữu container và sử dụng ID bất biến của nó. Chỉ mục lưu trữ ghi nhận
project, stack và bucket; thao tác khôi phục sẽ từ chối một nguồn gốc không khả dụng thay vì
chọn một stack khác. Các bản lưu trữ cũ không có siêu dữ liệu nguồn gốc đòi hỏi phải có đúng
một đích cục bộ đủ điều kiện. Các bản lưu trữ đối tượng cũ tham chiếu đến bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Việc tạo và khôi phục yêu cầu quyền quản trị viên. Các client CLI và Console dùng chung hợp đồng
Netron `OmnitronBackups`; `createArtifactBackup` chấp nhận
`{ project, stack, kind: 'storage-objects', bucket }` hoặc
`{ project, stack, kind: 'tor-keys' }`.

Một lượt `full` báo cáo từng đích một cách độc lập, bao gồm cả danh sách kiểm kê bucket
chưa khai báo và các lỗi. Lượt này bao phủ các tài nguyên đã được cấp phát trên daemon tiếp nhận;
nó không tự động liên hệ với các daemon từ xa. Danh sách kiểm kê bucket MinIO lấy từ
mục `buckets` đã khai báo của stack. Thao tác thu thập artifact tường minh có thể chỉ định một
bucket khác trên cùng dịch vụ đã được cấp phát đó.

Nội dung đối tượng được truyền luồng qua pipeline sao lưu dùng chung với mức độ đồng thời có giới hạn.
Mỗi thao tác sở hữu một thư mục thông tin xác thực riêng tư; thông tin xác thực không xuất hiện trong
các tham số dòng lệnh của máy chủ. Một snapshot chỉ được công bố sau khi quá trình truyền tải và xác thực
bản lưu trữ hoàn tất. Thay đổi danh sách kiểm kê trong lúc sao chép, tên đối tượng không được hỗ trợ và các tên
gây xung đột trên hệ thống tệp khả chuyển sẽ gây ra lỗi tường minh.

Các bản lưu trữ đối tượng này bảo toàn các byte hiện tại, chứ không lưu lịch sử phiên bản S3, chính sách,
siêu dữ liệu đối tượng hoặc thẻ. Một lượt `full` không phải là một snapshot nguyên tử trên toàn bộ các dịch vụ.
Hãy tạm dừng các tiến trình ghi khi cần tính nhất quán ở cấp ứng dụng. Thao tác khôi phục ghi đè các
khóa đã lưu trữ, giữ nguyên các khóa khác và yêu cầu bucket phải tồn tại sẵn. Nếu quá trình khôi phục
bị gián đoạn, hãy đối soát đích trước khi cho phép các tiến trình ghi chạy lại.

Các bản dump cơ sở dữ liệu sử dụng một tệp tạm riêng tư và một thời hạn chung cho tiến trình cục bộ,
quá trình nén, ghi tệp và công bố. Ngân sách truyền tải cơ sở dữ liệu mặc định là
30 phút cho mỗi lần dump hoặc khôi phục. Cấu hình giá trị này trên từng daemon, như mô tả trong
[chính sách sao lưu cơ sở dữ liệu](./configuration.md#database-backup-policy). Tệp đích
được tạo độc quyền; một tệp đã tồn tại không bao giờ bị ghi đè. Nội dung tệp và
thư mục chứa nó được đồng bộ hóa xuống đĩa trước khi xác nhận công bố thành công. Nếu không thể xác nhận
việc công bố hoặc đánh chỉ mục, tệp đích hoàn chỉnh vẫn được giữ lại và thông báo lỗi
sẽ nêu rõ tên tệp cùng trạng thái chưa chắc chắn. Hãy kiểm tra đường dẫn đó và chỉ mục sao lưu trước khi
lặp lại thao tác.

Các bản ghi `.meta.json` lịch sử chỉ bị xóa sau khi chỉ mục SQLite xác nhận bền vững
cùng một danh tính và siêu dữ liệu đó. Lỗi cơ sở dữ liệu, bản ghi xung đột hoặc
lỗi xóa tệp sẽ giữ lại nguồn để thử lại sau. Cơ chế này bảo vệ chỉ mục;
nó không xác minh rằng bản lưu trữ có thể khôi phục được dữ liệu của ứng dụng hay không.

Yêu cầu thất bại, thu thập một phần và lượt thu thập rỗng đều trả về mã thoát CLI
khác 0. Các thao tác thay đổi khôi phục và lịch đòi hỏi xác nhận tích cực.
Các lệnh đọc phân biệt giữa việc thiếu dữ liệu chẩn đoán với chỉ mục rỗng và vẫn
hiển thị các stack chưa được bao phủ khi không có bản sao lưu hay lịch nào tồn tại. Một lượt chạy theo lịch
từng thất bại trước đó vẫn hiển thị dưới dạng cảnh báo trong truy vấn trạng thái thành công.

`omnitron backup schedules` báo cáo ngân sách truyền tải cơ sở dữ liệu hiệu lực và
`databaseFreshness` (`source: 'postgres-index'`, phân loại các cơ sở dữ liệu PostgreSQL cục bộ
đã kiểm kê thành `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, cùng với `unreachableStacks` và `inventoryIncomplete`,
vốn cũng có trong `omnitron backup list`) bên cạnh
các lịch và kết quả gần nhất của chúng; `--json` trả về cùng dữ liệu chẩn đoán đó.
Ngân sách hết hạn là một thao tác thất bại, không bao giờ là một bản sao lưu một phần thành công.
Thao tác khôi phục PostgreSQL bỏ qua các tệp khởi động `psql` cá nhân và dừng lại ngay ở lỗi SQL
đầu tiên. Cả lỗi SQL lẫn quá thời hạn đều không hoàn tác (rollback) các câu lệnh đã áp dụng vào
đích: quá trình khôi phục không phải là một giao dịch đơn lẻ. Hãy giữ các tiến trình ghi ở trạng thái dừng và
kiểm tra đích trước khi quyết định khôi phục lại hay phục hồi bằng
cách khác.

Việc một Docker client cục bộ thoát không chứng minh rằng lệnh bên trong container của nó đã
dừng. Pipeline báo cáo việc dọn dẹp chưa được giải quyết thay vì khẳng định đã kết thúc.
Ngân sách cơ sở dữ liệu áp dụng cho từng lần dump hoặc khôi phục PostgreSQL trên daemon này;
các lượt truyền tải S3 và bản lưu trữ Tor có các giới hạn riêng. Ghi đè theo từng cơ sở dữ liệu và
cơ chế xác minh kết thúc exec bên trong container chưa được triển khai.

### Kiểm tra và đối soát một thao tác {#backup-operation-recovery}

**Khả dụng từ Omnitron 0.4.13.** Các lệnh này cung cấp trực tiếp hợp đồng
thao tác `OmnitronBackups` hiện có. Chúng sử dụng cùng các biên nhận (receipt) với controller;
không có sổ đăng ký tác vụ CLI riêng biệt.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` liệt kê các lần thử sao lưu và khôi phục chưa hoàn thành. Khi truyền một UUID đầy đủ, lệnh sẽ
đọc lần thử đó, bao gồm cả lịch sử trạng thái kết thúc của nó. Việc kiểm tra chỉ có quyền đọc.
Việc hủy bỏ và đối soát yêu cầu quyền quản trị viên và đúng phiên bản (revision)
đã được kiểm tra. Một phiên bản cũ sẽ thất bại mà không tự động lấy phiên bản mới hơn để
lặp lại hành động.

`reconcile` quan sát cùng một phiên thực thi đó; nó không bao giờ lặp lại một lượt dump hoặc khôi phục.
`cancel` yêu cầu bên sở hữu dừng lần thử đó và chờ xác nhận có giới hạn thời gian.
Một lượt đối soát thành công có thể trả về một bản sao lưu **failed**: điều đó có nghĩa là quá trình thực thi
của nó đã được xác nhận dừng lại, chứ không phải một bản lưu trữ đã được tạo. Kết quả chưa hoàn thành hoặc không rõ ràng
trả về mã thoát khác 0 và `BACKUP_OUTCOME_UNCONFIRMED`, kèm theo toàn bộ
biên nhận trong lỗi JSON. Một lần thử chưa được xem xét vẫn giữ quyền chiếm giữ tài nguyên của nó. Cả hai lệnh đều không nâng cấp
một bản lưu trữ chưa hoàn chỉnh và không tự tạo ID container khi việc tạo container chưa được xác nhận.

Trong bản dựng backend có mã `982499fb`, một lượt truyền tải cơ sở dữ liệu bị quá hạn mang
mã `BACKUP_DEADLINE_EXCEEDED`. Hãy đọc `state` của nó trước khi hành động. Biên nhận `failed`
xác nhận quá trình thực thi đã kết thúc. Biên nhận `unknown` nghĩa là đã quá thời hạn
và quá trình thực thi vẫn cần đối soát. UUID của thao tác liên kết
biên nhận với thông tin chẩn đoán của daemon kèm pha truyền tải và số byte của
bản lưu trữ. Trên các bản dựng cũ hơn, hãy tra cứu lượt chạy theo lịch tương ứng hoặc lỗi của daemon
khi biên nhận chỉ báo `BACKUP_FAILED`.

### Xem xét một bản sao lưu không rõ trạng thái {#backup-unknown-review}

**Khả dụng từ Omnitron 0.4.13.** Khi việc đối soát ở executor không thể xác định được
kết quả của một bản sao lưu cơ sở dữ liệu, quản trị viên có thể dùng `omnitron backup acknowledge`
để cho phép một bản sao lưu mới mà không khẳng định bản cũ đã thành công, thất bại hay đã dừng:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Lệnh này ghi nhận tác nhân đã xác thực, lý do, dấu thời gian và phiên bản đã xem xét
vào biên nhận gốc. Trạng thái của nó vẫn là `unknown`; không có
bằng chứng hoàn tất hay bản lưu trữ được chứng nhận nào. Các bản lưu trữ hiện có và các tệp tạm chưa giải quyết
vẫn được giữ nguyên. ID thao tác cũ không thể chạy lại. Một ID sao lưu **mới** có thể
chiếm quyền thao tác trên cơ sở dữ liệu, trong khi thao tác khôi phục và các tác động khác lên tài nguyên đó vẫn bị chặn
cho đến khi việc đối soát gốc xác nhận phiên thực thi cũ đã dừng hoặc không còn tồn tại.
Controller từ chối việc xem xét khi nó vẫn đang sở hữu lần thử đó hoặc đang chuẩn bị
bàn giao runtime. `backup operations` vẫn tiếp tục hiển thị các lần thử không rõ trạng thái đã được xem xét.

Mã thoát bằng 0 chỉ xác nhận rằng việc xem xét đã được ghi nhận (commit). Sau một phản hồi bị gián đoạn,
hãy kiểm tra biên nhận gốc thay vì lặp lại quyết định với một
phiên bản mới hơn. Việc hủy bỏ và đối soát vẫn giữ nguyên các bước kiểm tra kết quả riêng của chúng.

Đối với controller có trước RPC này, `--offline` sử dụng cùng nhật ký thao tác đó.
Tùy chọn này yêu cầu tất cả dịch vụ được quản lý phải được dừng thông qua vòng đời thông thường,
bên sở hữu được ghi nhận phải tắt sạch sẽ cùng bằng chứng tiến trình gốc, và một runtime được chọn
có hỗ trợ xem xét sao lưu. Bản thân lệnh này **không** tự dừng các dịch vụ. Hãy chuẩn bị
khung thời gian bảo trì và phương án khôi phục trước khi đi theo nhánh này; lệnh trực tuyến thông thường
không yêu cầu tắt hệ thống trên một controller đủ khả năng.

Một khi việc xem xét đã được ghi nhận, quá trình chọn runtime, thay thế backend và phục hồi
sẽ từ chối bất kỳ controller nào không thể bảo toàn lịch sử và giới hạn khôi phục của nó.
Việc quay lui (rollback) phải giữ lại một backend tương thích, ngay cả khi các bản phát hành ứng dụng hoặc
bên sở hữu thực thi quay về phiên bản trước đó. Đây là một quyết định tiếp nhận (admission decision),
không phải là việc sửa chữa biên nhận thực thi bị thiếu.

Các lịch được lưu bền vững qua các lần khởi động lại daemon; chúng không chạy khi daemon đang tắt.
Hoạt động thu thập, khôi phục và lưu giữ theo lịch đang diễn ra sẽ chặn việc bàn giao backend. Giai đoạn chuẩn bị
sẽ tạm dừng việc tiếp nhận lịch mới, và một lượt bàn giao bị hủy bỏ sẽ kích hoạt lại các lịch đã lưu.

Omnitron 0.4.9 cũng cô lập (fence) các thao tác `OmnitronBackups.deleteBackup`
tường minh. Việc xóa bản lưu trữ diễn ra bất đồng bộ, nên việc xóa tệp lớn không làm dừng
RPC hay heartbeat. Thao tác khôi phục và xóa trên cùng một bản lưu trữ được tuần tự hóa; các bản lưu trữ độc lập
vẫn giữ tính độc lập. Một thao tác xóa chỉ được xác nhận sau khi cả các tệp và
mục chỉ mục của nó đều đã bị xóa. Khi gặp lỗi, hãy kiểm tra ID được báo cáo trước khi thử lại:
các tệp có thể đã không còn trong khi chỉ mục vẫn lưu giữ trạng thái dọn dẹp chưa hoàn tất.
Thao tác liệt kê không bao giờ âm thầm hoàn tất việc xóa đó.

## Kubernetes {#kubernetes}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Liệt kê các pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Điều chỉnh quy mô (scale) một deployment |

## Node (máy hạ tầng) {#nodes-infrastructure-machines}

Đăng ký các máy vật lý / máy ảo cho các thao tác fleet và triển khai từ xa. Khác với `remote daemons` — node là các đích SSH có thể đang chạy hoặc không chạy daemon.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron node list` (bí danh `ls`) | Các node đã đăng ký và trạng thái kết nối được ghi nhận gần nhất. `--json` trả về đầy đủ ID trong `data.nodes`. |
| `omnitron node add ...` | Đăng ký một node (xem các cờ bên dưới) |
| `omnitron node update <id> ...` | Cập nhật một node |
| `omnitron node remove <id>` (bí danh `rm`) | Xóa một node |
| `omnitron node check [id]` | Kiểm tra kết nối (tất cả node nếu bỏ trống) |
| `omnitron node ssh-keys` | Liệt kê các khóa SSH hiện có từ `~/.ssh/` |
| `omnitron node reconcile <node>` | Kiểm tra các metric lịch sử chưa được xác minh; chỉ dành cho quản trị viên |
| `omnitron node alert-drill <node> [--reconnect]` | Đưa vào hàng đợi và xác minh một [sự cố kiểm thử được đánh dấu](./observability.md#alert-drill) từ một worker đã ghi danh. Yêu cầu quyền quản trị viên. |

Sử dụng `omnitron --json node list` cho tự động hóa fleet. Mỗi node bao gồm ID đầy đủ, các endpoint, runtime, tag và trạng thái gần nhất. Trạng thái null nghĩa là controller chưa có quan sát nào. Lệnh tương tự cũng hoạt động với các controller cũ hơn.

Công cụ trình duyệt và CLI diễn giải kết quả node-check thô có thể import `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` và các kiểu `OmnitronCheck` / `OmnitronFinding` từ `@omnitron-dev/omnitron/node-check`. Nó phân loại mọi quan sát thành `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` để tình trạng hết thời gian chờ SSH hoặc đầu ra sai định dạng không bao giờ bị hiểu nhầm thành `not-installed` hay `not-running`.

Đối với xác thực bằng khóa SSH, sổ đăng ký node lưu một tham chiếu tệp hoặc một khóa riêng tư đã mã hóa. Khi đọc hoặc chỉnh sửa node sẽ hiển thị **Keep stored key** đối với khóa nhúng trực tiếp. Thay đổi host, cổng hoặc tài khoản SSH của node yêu cầu lựa chọn thông tin xác thực một cách tường minh. Các khóa nhúng trực tiếp hiện có sẽ được chuyển vào vault khi khởi động. Nếu vault không khả dụng, thông tin xác thực gốc sẽ được giữ lại để khôi phục và controller báo cáo quá trình di chuyển đang chờ xử lý.

`node reconcile` ở chế độ chỉ đọc trừ khi có `--restore`. Lệnh này so sánh các mẫu nguồn được giữ lại với PostgreSQL dựa trên dấu thời gian gốc, giá trị và các nhãn đã chuẩn hóa. Các mẫu khớp sẽ được tái sử dụng; các mẫu bị thiếu sẽ được khôi phục thông qua giao dịch lưu trữ bền vững của Titan. Nguồn chỉ chấp nhận bằng chứng sau khi giao dịch đó được commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` mặc định là `1` và chấp nhận `1..2000`; mỗi trang chứa tối đa 256 mục và 2 MiB. Đầu ra JSON bao gồm các bộ đếm, các hàng nguồn chưa được giải quyết và một đối tượng `continuation`. Tiếp tục từ `after`, `through` và `epoch` của nó bằng cách sử dụng `--after`, `--through` và `--epoch`. Sau khi xác nhận thất bại, hãy thử lại với cùng con trỏ đó. Lặp lại một lần sửa chữa đã hoàn tất sẽ không tạo thêm mẫu mới.

Nguồn phải hỗ trợ giao thức đối soát. Một node cũ hơn không có mục nào chưa xác minh sẽ phản hồi như một thao tác không làm gì (no-op). Đối với node cũ hơn bị thiếu dữ liệu, hãy chuẩn bị một bản cập nhật tương thích hoặc một worker bảo trì đã được duyệt; lệnh này không âm thầm thực thi mã SSH. Xem [đối soát lịch sử](./cluster.md#reconcile-historical-metric-receipts).

### Các cờ của `omnitron node add` {#omnitron-node-add-flags}

| Cờ | Bắt buộc | Mặc định |
| ---- | -------- | ------- |
| `--name <name>` | có | — |
| `--host <host>` | có | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (hoặc `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Lời nhắc terminal ẩn, hoặc đọc từ pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Với `--ssh-secret-stdin`, một terminal tương tác sẽ hiển thị lời nhắc ẩn ký tự: nhấn **Enter** để gửi mật khẩu hoặc cụm mật khẩu của khóa, và nhấn **Ctrl+C** để hủy mà không làm thay đổi node. Dữ liệu từ pipe được đọc cho đến EOF; một ký tự LF/CRLF cuối cùng được loại bỏ, trong khi các khoảng trắng vẫn được giữ nguyên. Dữ liệu đầu vào giới hạn ở mức 64 KiB. Các bí mật không bao giờ được truyền dưới dạng đối số dòng lệnh.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Trên `node update`, bí mật thuộc về phương thức xác thực đã đăng ký của node trừ khi `--ssh-auth` thay đổi nó một cách tường minh. Do đó, một node hiện đang xác thực bằng khóa sẽ nhận cụm mật khẩu của khóa mà không cần lặp lại `--ssh-auth key`.

## Webapp (giao diện console) {#webapp-console-ui}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Build bundle React + Vite |
| `omnitron webapp start [-f]` | Khởi động Console và bật tự động khởi chạy; `-f, --force` thay thế tường minh container thuộc sở hữu của phiên bản này |
| `omnitron webapp stop` | Dừng Console của phiên bản này và tắt tự động khởi chạy |
| `omnitron webapp status` | Đọc trạng thái của container và địa chỉ được công bố |
| `omnitron webapp open` | Mở Console, tạm thời khởi động nó nếu cần mà không làm thay đổi cấu hình tự động khởi chạy |

Omnitron 0.4.13 cung cấp một vòng đời Console thống nhất cho CLI và daemon. Lệnh start sử dụng socket quản trị cục bộ của daemon đang phục vụ cùng các cổng và chính sách công bố đã cấu hình. Các lệnh status và stop kiểm tra Docker một cách độc lập, do đó backend bị lỗi cũng không ngăn cản việc dừng Console của nó. Một bản cập nhật runtime đã được duyệt đang hoạt động sẽ giữ quyền đối với các thay đổi Console cho đến khi biên nhận của nó đạt trạng thái kết thúc. Các thao tác vòng đời cục bộ này sử dụng cơ chế khóa gốc của macOS/Linux.

Cả năm lệnh đều hỗ trợ tùy chọn toàn cục `--json`. Đầu ra của build bao gồm `distPath` và `durationMs`; đầu ra tiến trình con của trình build được ghi lại. Lệnh start báo cáo các giá trị quan sát được gồm `running`, `healthy`, `port`, `url` và `autoStart`; lệnh stop báo cáo `stopped` và `autoStart`. Giá trị `autoStart` là null nghĩa là không có cấu hình daemon đã lưu nào tồn tại để cập nhật. Lệnh open chờ trình khởi chạy trình duyệt hệ thống và báo cáo `browserOpened` cùng việc nó có khởi động Console trước đó hay không.

Các lỗi vòng đời phân biệt giữa `outcome: "not-started"` (ví dụ: daemon không tồn tại), `"unknown"` (thao tác container thất bại và có thể đã gây ra thay đổi một phần), và `"applied"` (hành động Console đã hoàn tất, nhưng một bước tiếp theo, chẳng hạn như mở trình duyệt hệ thống, bị lỗi). Kết quả đã áp dụng không phải là hoàn tác (rollback). Hãy kiểm tra `omnitron --json webapp status` trước khi thử lại.


## Cơ sở tri thức (MCP) {#knowledge-base-mcp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron kb mcp` | Khởi động MCP stdio server cho các trợ lý AI |
| `omnitron kb index [--full] [--watch]` | Lập chỉ mục lại cơ sở tri thức |
| `omnitron kb status` | Trạng thái hoạt động và số liệu thống kê chỉ mục KB |
| `omnitron kb query <question>` | Kiểm thử một truy vấn đối với KB |

## Mã thoát {#exit-codes}

| Mã | Ý nghĩa |
| ---- | ------- |
| `0`  | Thành công |
| `1`  | Lỗi chung (không thể kết nối daemon, lỗi ủy quyền/RPC, lỗi cấu hình, cổng kiểm tra hoặc yếu tố chặn thất bại) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, sai lệch checksum khi `migrate verify`, `OmnitronCluster` không khả dụng trên `cluster status`, hoặc bằng chứng `stack diagnose` / `release status` không đầy đủ |
| `130` | Bị ngắt bởi `Ctrl+C` (`SIGINT`) |

Kết hợp với đầu ra `--json`, điều này đủ để điều khiển bất kỳ pipeline CI hay agent nào.

## Mẹo {#tips}

- **`omnitron --json status | jq ...`** — truyền qua jq cho bất kỳ kiểm tra có thể viết script nào.
- **`omnitron logs my-app -f --grep error`** — thu hẹp theo dõi vào một mẫu lỗi nóng.
- **`omnitron exec my-app users findById '"u_42"'`** — lưu ý chuỗi JSON được đặt trong ngoặc kép cho đối số.
- **`omnitron status` trước `up`** — kiểm tra những gì đang chạy giúp tránh khởi động trùng ngoài ý muốn.
- **`omnitron --json`** trong các quy trình agent — không bao giờ phân tích đầu ra có định dạng hiển thị; định dạng đó không ổn định.

## Bản phát hành {#releases}

`omnitron release` build và xác minh các artifact từ các commit của dự án và runtime. Xem [Bản phát hành và xác minh](./releases.md) để biết các lệnh build, chứng thực, truyền tải kho artifact và lưu giữ.

Sử dụng `omnitron release status <project>` để xem trạng thái stack hiện tại, khả năng kết nối tới node và số lượng ứng dụng bên cạnh các lần triển khai được ghi nhận gần nhất. `--json` mang lại cùng bằng chứng đó. Mã thoát `2` báo hiệu một câu trả lời chưa đầy đủ, bao gồm danh tính bản phát hành hiện tại chưa được báo cáo; không được coi đó là "chưa triển khai gì". `release list` và `show` mô tả các artifact của controller và lịch sử kiểm toán, không phải là khẳng định rằng các artifact đó hiện đang chạy.

`omnitron release status <project> --inspect-installed` bổ sung bước kiểm tra chỉ đọc tường minh đối với các kho lưu trữ được giữ lại, bootstrap và bản build framework được báo cáo của từng stack. Thao tác này không khởi động lại ứng dụng hay thay đổi bằng chứng khởi chạy của chúng. SHA-256 của kho lưu trữ và số byte xác định mọi bản phát hành khớp trong danh mục; các sửa đổi, kết quả khớp mơ hồ và các backend node không khả dụng vẫn được hiển thị. JSON giữ các kết quả này trong `installed`, tách biệt với các biên nhận khởi chạy đã xác minh và lịch sử kiểm toán. Một bootstrap khớp chỉ là kiểm tra một phần, không phải bằng chứng cho toàn bộ mã đã cài đặt hoặc đã nạp. Thao tác này khả dụng cho người xem và bị giới hạn bởi các ngưỡng về node, kho lưu trữ và thời gian.

## Các lệnh vận hành bổ sung {#additional-operational-commands}

| Lệnh | Hành vi và các tùy chọn quan trọng |
| --- | --- |
| `omnitron stack account <project> <stack>` | Chạy công cụ tài khoản của dự án trên một stack từ xa. `--username` tạo tài khoản và lưu mật khẩu được sinh tự động vào vault; `--show` và `--census` dùng để kiểm tra. `--remove` yêu cầu ID tài khoản. Dự án tự cung cấp mô hình vai trò và phần triển khai công cụ của mình. |
| `omnitron stack maintenance <project> <stack> [action]` | Mặc định truy vấn trực tiếp khóa bảo trì của gateway (phân biệt lỗi transport, kênh dữ liệu, lệnh và JSON mà không cần đọc biến môi trường container). `on --minutes 15` đặt một khóa có thời hạn và `off` giải phóng khóa đó (tách biệt các gateway đã dừng khỏi các lần inspect container thất bại). Truyền `--user-hold <hex>` cùng `--json` (không cho phép `--minutes`, ghim chặt vào bản phát hành từ xa đã chọn của stack và người nhận đã đăng ký) cho các thao tác bảo trì cặp người dùng đã được rà soát `review`, `hold`, `verify` và `release`. |
| `omnitron remote restart <alias> <app>` | Khởi động lại ứng dụng được chỉ định trên một daemon từ xa đã đăng ký. |
| `omnitron fleet rollout import <runtimes...>` | Tiếp nhận các bản build Linux đã niêm phong dưới tài khoản controller. Các lần import giống hệt nhau sẽ tái sử dụng mục catalog bất biến hiện có. |
| `omnitron fleet rollout builds` | Liệt kê các commit, kiến trúc, phiên bản Node và digest trong catalog. Hỗ trợ `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Lưu một batch và bắt đầu quá trình kiểm định. `--stage` phân phối các bản build catalog khớp. `--apply` gửi kế hoạch sau khi mọi node đều đạt kiểm định. `--wait` theo dõi quá trình kiểm định hoặc kích hoạt. Dùng `--request-id <uuid>` để gửi yêu cầu có tính lũy đẳng. |
| `omnitron fleet rollout apply <id>` | Bắt đầu cập nhật backend được quản lý đã qua rà soát theo đúng thứ tự đã lập kế hoạch. |
| `omnitron fleet rollout status [id]` | Đọc kế hoạch đã lưu (bao gồm `Selection revision at preflight <N>` / `preflightSelectionRevision`) và kết quả của từng máy chủ. Dùng `--wait` để theo dõi tiến trình. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Đối chiếu một kết quả chưa chắc chắn với bằng chứng hiện tại trên node (dùng `--superseded-by` khi đối soát với một commit đã niêm phong mới hơn). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | Các lệnh phân phối hệ thống Linux đã đăng ký, tiếp nhận/hoàn tất phía receiver, niêm phong chuẩn bị và khôi phục stage-fence thụ động. Xem [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Các lệnh đăng ký chỉ đọc của trình quản lý người dùng Linux, phân phối cặp, ràng buộc kế hoạch và bàn giao resident dùng một lần. Xem [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Duy trì các pool tài nguyên tĩnh bất biến qua các bản phát hành trên node từ xa hoặc cục bộ (`--local`). Xem [Các pool tài nguyên tĩnh bất biến](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Quy trình giám hộ qua Unix-socket cục bộ để phê duyệt song phương Ed25519 + X25519 cho các binding hạ tầng kế thừa. Xem [Các binding hạ tầng được giữ lại](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Kiểm tra các CLI nhà cung cấp Agent Studio đã cài đặt cục bộ và mức độ sẵn sàng của adapter. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Kết nối một adapter gói thuê bao cục bộ tới không gian làm việc của dự án hoặc phòng lập kế hoạch. Xem [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Build và cài đặt Omnitron trên các node đã đăng ký. Bắt đầu với `--dry-run`; `--keep` điều chỉnh số phiên bản được giữ lại. Cây làm việc có thay đổi chưa commit yêu cầu `--allow-dirty`. |
| `omnitron secret generate <key>` | Sinh một secret trong vault mà không in giá trị ra màn hình. `--bytes` chấp nhận 16–1024, mặc định 32; `--encoding` chấp nhận base64, base64url hoặc hex. |
| `omnitron secret copy <from> <to>` | Sao chép giá trị giữa các khóa vault mà không in giá trị đó. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Sinh cặp mật khẩu RPC và giá trị xác thực bitcoind. Yêu cầu `--user-key` và `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Kiểm tra các dịch vụ trên máy chủ từ xa mà không làm thay đổi chúng. Các bộ chọn tùy chọn có thể lặp lại: `--unit`, `--path`, `--snap`, `--config`. Các khóa cấu hình thông tin xác thực sẽ bị từ chối. |
| `omnitron audit` | Liệt kê các thay đổi trên control-plane, mới nhất trước. Lọc bằng `--action`, `--resource`, `--actor` và `--before`. Tiếp tục trang bằng `--before-id <entry-id>`; không kết hợp hai tùy chọn con trỏ này với nhau. `--limit` chấp nhận 1–500, mặc định 50. |

Các chế độ dọn dẹp tài khoản thuộc về công cụ của dự án: `--leftovers` thực hiện kiểm kê, `--leftovers rehearse` xem trước việc xóa trong các transaction được rollback, và `--leftovers apply` yêu cầu xóa và commit chính thức. Hãy kiểm tra kết quả kiểm kê và chính sách của dự án trước khi áp dụng dọn dẹp.

Biên nhận kế hoạch fleet công khai trường `backupOperations` của từng mục tiêu. CLI và Console hiển thị ID, revision và tài nguyên của chúng trước khi áp dụng kế hoạch. Các bản lưu trữ đã hoàn tất vẫn tiếp tục khả dụng. Một lần thử đã kết thúc không cần hủy; các lần thử đang hoạt động bị thay đổi hoặc mới phát sinh đòi hỏi một lượt rà soát mới. Cơ chế rollback tự động không có quyền hủy các bản sao lưu được bắt đầu sau khi lập kế hoạch.

## Khôi phục fleet và ingress của máy chủ {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` yêu cầu node được chọn khôi phục quá trình kích hoạt bundle từ biên nhận của nó. Hãy dùng biên nhận do thao tác tương ứng tạo ra; khôi phục không phải là một bản phát hành mới hay lệnh để triển khai các tệp tùy ý.

`omnitron infra ingress` quản lý ingress thuộc quyền sở hữu của máy chủ một cách độc lập với các stack ứng dụng. Các thao tác dựa trên manifest sử dụng `expectedGeneration` để kiểm tra compare-and-swap, nhờ đó một kế hoạch cũ không thể ghi đè lên trạng thái chủ sở hữu mới hơn:

- `omnitron --json infra ingress configure <host.json>` — thiết lập proxy bất biến một lần cho máy chủ
- `omnitron --json infra ingress status` — đọc các generation đã cấu hình và đã ghi nhận, `ownerRevisions` và `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kiểm tra tiếp nhận chỉ đọc (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging bất biến + chạy `nginx -t` thực tế (`nativeConfigValidated: true`, trả về `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — phát hành symlink nguyên tử + xác nhận loopback (hỗ trợ `preparedOwnerRevision` và `takeover` kế thừa ban đầu)
- `omnitron --json infra ingress remove <manifest.json>` — gỡ bỏ một chủ sở hữu `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — khôi phục một chủ sở hữu bằng `fromGeneration`, `expectedGeneration` và `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — khôi phục bàn giao origin kế thừa ban đầu ở sequence-1 trước khi một tenant khác tham gia
- `omnitron --json infra ingress recover` — đối soát một nhật ký phát hành hoặc takeover bị gián đoạn

Xem [Ingress công khai thuộc sở hữu máy chủ](./infrastructure.md#host-owned-public-ingress) để biết schema của manifest và các điều kiện tiên quyết khi takeover.

Đối với cửa sổ bảo trì có kiểm soát, hãy giữ nguyên các tên miền, TLS và cổng dành riêng của chủ sở hữu và sử dụng `[{ "path": "/", "deny": 503 }]` cho các location của từng route. Kiểm định và áp dụng trước khi thay đổi dịch vụ hoặc các điểm gắn kết tĩnh của nó. HTTPS sẽ trả về `503`, `Retry-After: 60` và `Cache-Control: no-store`; các chủ sở hữu khác vẫn giữ nguyên route của họ. Lưu lại generation trước đó và owner revision bảo trì để dùng cho `infra ingress restore`. Chỉ mở lại lưu lượng sau khi các kiểm tra sẵn sàng nội bộ đạt yêu cầu. Việc khôi phục ingress chỉ thay đổi định tuyến, không làm thay đổi tiến trình ứng dụng hay dữ liệu. Trạng thái bảo trì được duy trì qua các lần khởi động lại daemon cho tới khi có một lệnh phát hành hoặc khôi phục tường minh.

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

Xem [Truy cập Console](./access.md) để biết cách nhập mật khẩu, phân trang tài khoản và thay đổi vai trò nguyên tử. Xem [Không gian làm việc SSH](./terminal.md) để biết về ghim khóa máy chủ được xác minh độc lập, quyền sở hữu phiên và ngắt kết nối bằng `Ctrl+]`.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Ký bản đăng ký đã rà soát trên máy chủ commissioning ngoại tuyến. Cung cấp `--key-file` và `--output` để ghi bản đăng ký công khai đã ký. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Các quyền RPC hiệu lực từ daemon đang chạy |
| `omnitron access users` | Danh mục tài khoản an toàn, kèm con trỏ tiếp tục |
| `omnitron access create` | Tạo tài khoản với mật khẩu đọc từ dấu nhắc ẩn hoặc stdin |
| `omnitron access role` | Thay đổi vai trò kiểu compare-and-swap và thu hồi phiên |
| `omnitron access revoke` | Thu hồi các phiên của một tài khoản |
| `omnitron node ssh-key` | Kiểm tra hoặc tin cậy tường minh dấu vân tay của máy chủ |
| `omnitron node ssh` | Shell tương tác thông qua Xec |
| `omnitron terminal list` | Liệt kê các phiên thuộc sở hữu của caller hiện tại |
| `omnitron terminal close` | Đóng một terminal thuộc quyền sở hữu |

## Không gian làm việc tệp {#file-workspace}

`omnitron files` dùng chung dịch vụ tệp được kiểm toán của Console. Các lệnh bao gồm `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` và `upload-abort`. Tất cả đều hỗ trợ `--json`; các thao tác ghi có kiểm tra sử dụng một `--version` đã ghi nhận. Đối với một thư mục, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` chọn tường minh một tệp nén hoặc thư mục được khôi phục; `archive-formats --node <source> --to-node <destination>` thăm dò cặp node. Xem [Không gian làm việc tệp](./files.md) để biết các cờ, ví dụ, quyền sở hữu, giới hạn và cách khôi phục.

JSON của lệnh stop/status stack bao gồm một trường `stopOperation` bền vững kèm xác nhận theo từng node. Một phản hồi bị mất được xem là chưa xác nhận, và CLI sẽ thoát với mã lỗi cho đến khi mọi node bắt buộc xác nhận đã dừng. Xem [dừng stack có xác nhận](./projects.md#confirmed-stack-stops) để biết về cơ chế thử lại, các allocation binding hiện có và các điều kiện tiên quyết khi nâng cấp.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — vai trò của từng thành phần
- [Daemon](./daemon.md) — những gì `up` / `down` thực sự thực hiện
- [Tham chiếu dịch vụ](./services-reference.md) — bề mặt RPC mà mọi lệnh CLI nhắm tới
- [Console](./console.md) — giao diện đồ họa tương đương
