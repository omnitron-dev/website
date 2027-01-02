---
sidebar_position: 3
id: "vi/omnitron/cli"
slug: "/vi/docs/omnitron/cli"
title: "Tài liệu tham khảo CLI"
description: "Tra cứu lệnh theo tác vụ, kiểm tra những gì bản rà soát phê duyệt và tìm hướng dẫn vận hành tương ứng."
locale: "vi"
canonicalId: "omnitron/cli"
canonicalSha256: "0751851854fd2d77"
---

# Tài liệu tham khảo CLI {#cli-reference}

`omnitron <command>` là tệp nhị phân duy nhất. Các lệnh quản lý sử dụng Netron RPC
thông qua `~/.omnitron/daemon.sock`. Các lệnh build cục bộ, cấu hình và di trú
(migration) thực thi trong tiến trình CLI; việc di trú ứng dụng có thể chạy mà
không cần daemon đang hoạt động.

Sử dụng `omnitron <group> <command> --help` để kiểm tra các tùy chọn trong bản cài đặt của bạn. Trang này bám sát [bản sửa đổi mã nguồn trong chỉ mục API](../reference/api-index.mdx). Một số lệnh yêu cầu controller mới hơn phiên bản có trong gói đã phát hành.

## Kiểm tra một node đang chạy {#check-a-running-node}

Bắt đầu với các bước kiểm tra chỉ đọc. Thay `edge` bằng một tên trong danh sách.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Điều bạn muốn biết | Xem ở đâu |
| --- | --- |
| Mã nào đã gửi yêu cầu? | Phiên bản CLI thuộc về máy đang chạy lệnh, ngay cả đối với một yêu cầu từ xa. |
| Toàn bộ node đã cập nhật chưa? | So sánh gói và Git commit ở từng hàng backend, owner và guardian. Việc bàn giao backend có thể khiến các vai trò khác vẫn ở bản build cũ hơn. |
| Dữ liệu quan sát có mới không? | Kiểm tra **Owner RPC**, độ trễ của dữ liệu quan sát và owner epoch trước khi diễn giải trạng thái tiến trình. |
| Tại sao một ứng dụng đang chạy không có PID? | Một nhóm có thể có nhiều tiến trình. Mở rộng cửa sổ terminal và đọc các hàng tiến trình thụt lề để xem tên, trạng thái và PID của chúng. Dấu gạch ngang nghĩa là không có PID nào được cung cấp cho hàng đó. |
| Ứng dụng đã sẵn sàng phục vụ yêu cầu chưa? | Dùng `omnitron stack status <project> <stack>` để xác nhận tình trạng hoạt động và bản phát hành. Một tiến trình đang online vẫn có thể đang chờ một thành phần phụ thuộc. |

Các peer cũ hơn có thể bỏ qua phiên bản hoặc tiến trình con. Hãy coi `not reported` là thiếu bằng chứng. Để tự động hóa, hãy gọi `omnitron --json remote status edge` và kiểm tra các vai trò cùng thế hệ ứng dụng được trả về.

## Kiểm tra một stack {#inspect-one-stack}

Chọn một câu hỏi và nhập các tên từ `omnitron stack list`. Trình tạo này chỉ định dạng
các lệnh chỉ đọc. Tên được giữ nguyên trong trình duyệt của bạn.
Hãy tự chạy lệnh kết quả đối với controller dự định.

<StackInspection hydrate="visible" locale="vi" />

Ví dụ, hãy bắt đầu bằng một ảnh chụp nhanh, sau đó chờ hai lần quan sát khỏe mạnh
liên tiếp của cùng các tiến trình đó. Đổi `reports` và `dev` thành dự án và stack của bạn.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Tại sao phải chờ hai lần?** Một tiến trình thay thế có thể chuyển sang online giữa hai lần quan sát.
CLI kiểm tra thế hệ, PID và số lần khởi động lại của từng tiến trình, cùng với
bằng chứng về bản phát hành, khởi chạy và hạ tầng. Một thay đổi về danh tính
sẽ bắt đầu một cặp quan sát mới. Nếu hết thời gian chờ, stack sẽ giữ nguyên không bị tác động.

Nếu thiếu điều kiện tiên quyết, hãy [kiểm tra các thay đổi dự kiến](#stack-management)
trước khi quyết định khởi động. Đối với một lần chuyển giao từ xa, hãy đối chiếu thao tác
với [bản ghi triển khai](#trace-a-deployment). Bạn cũng có thể
[kiểm tra cùng phạm vi đó trong Console](./console.md#workspace-and-stack-scope).

## Tùy chọn toàn cục {#global-options}

| Tùy chọn / Biến môi trường                | Tác dụng                                               |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON cho máy đọc; tắt spinner và định dạng kiểu dáng   |
| `--version`                               | In phiên bản CLI                                       |
| `--help`                                  | Trợ giúp cho từng lệnh                                 |

Các lệnh hỗ trợ `--json` trả về một kết quả `{ "ok": true, "data": ... }`
trên stdout; lỗi sử dụng `{ "ok": false, "error": ... }` trên stderr. Đầu ra cho máy
là một hợp đồng hành động tường minh. Các lệnh không hỗ trợ sẽ từ chối cờ này **trước khi
tải hoặc thực thi hành động của chúng**, với mã thoát `2`, mã lỗi
`JSON_OUTPUT_UNSUPPORTED` và `outcome: "not-started"`; chúng không thực hiện
thao tác rồi mới báo lỗi về đầu ra. Điều này cũng áp dụng cho
`OMNITRON_OUTPUT=json`, các lệnh lồng nhau và bí danh (alias).

Một lệnh JSON đã khai báo nhưng trả về mà không có kết quả sẽ báo
`JSON_OUTPUT_CONTRACT_VIOLATION` và `outcome: "unknown"`. Thao tác của nó có thể đã
hoàn tất: hãy kiểm tra trạng thái trước khi thử lại. Các lệnh hữu hạn sẽ xác thực đầu ra
và xả hết stdout và stderr trước khi thoát, nhờ đó các bản xuất log lớn vẫn nguyên vẹn
khi chuyển qua pipe sang tiến trình khác. Hãy kiểm tra cả kết quả JSON lẫn mã thoát.

## Chỉ mục lệnh {#command-index}

| Nhóm | Các lệnh |
| ----- | -------- |
| **Vòng đời daemon** | `up`, `down`, `ping`, `kill` |
| **Cài đặt và thay thế backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Cập nhật runtime cục bộ** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Giám sát cấp hệ điều hành** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Bản build & bản phát hành trên controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Phê duyệt bản phát hành** | `stack check-release <project> <stack> <id>` |
| **SDK phát triển** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Dự án** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topology** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Vòng đời ứng dụng & theo dõi** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Thông tin & hệ thống** | `list` (bí danh `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Giám sát** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Co giãn quy mô** | `scale` |
| **Chẩn đoán & lưu trữ** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Schema cơ sở dữ liệu** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Từ xa** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Đội máy (Fleet)** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [phân phối hệ thống Linux](./cluster.md#linux-system-delivery), [chuẩn bị gateway](./releases.md#prepare-gateway) |
| **Cụm (Cluster)** | `cluster status`, `cluster step-down` |
| **Bí mật (Secrets)** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Triển khai** | `deploy [project]`, `deploy build` |
| **Hạ tầng & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Sao lưu** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Node** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Truy cập & tệp** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Cơ sở tri thức** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Không gian làm việc topology {#topology-workspace}

`omnitron topology refresh <project> [stack]` chủ động thu thập các khai báo
phụ thuộc khi khởi tạo vào SQLite riêng mà không cần khởi động ứng dụng. Lệnh này yêu cầu quyền admin,
sử dụng các tiến trình đọc tách biệt có giới hạn và trả về lỗi theo từng ứng dụng trong khi
vẫn giữ lại siêu dữ liệu thành công gần nhất. Quyền đọc đồ thị vẫn khả dụng cho viewer.
Hãy làm mới sau khi build lại ứng dụng hoặc thành phần phụ thuộc; kiểm tra thời gian nguồn/thu thập và
các cảnh báo độ phủ bằng `project topology` hoặc `topology show`.

Sử dụng `omnitron topology refresh <project> <stack> --release <id>` để đọc các
khai báo của một bản ứng viên đã chuẩn bị cho một stack cục bộ được sở hữu độc lập.
Quản trị viên có thể thu thập chúng trong khi bản phát hành trước đó vẫn đang chạy. Xem
[chuẩn bị bản phát hành cục bộ](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` đối chiếu chính sách
`capacity` đã khai báo của stack với các bản sao đã cấu hình, đã sẵn sàng và dự kiến, đồng thời
tùy chọn đưa các bổ sung đủ điều kiện vào bản nháp topology.

`omnitron topology show <project> <stack>` đọc vị trí đặt đã cấu hình, mong muốn và quan sát được.
`export` ghi ra JSON di động; `draft <project> <stack> <file>` lưu một
bản nháp có bảo vệ phiên bản sửa đổi; `plan` xác thực bản nháp đó; `apply <project> <stack> <plan-id>`
chấp nhận mục tiêu đó. Việc chấp nhận không làm thay đổi cấu hình thực thi hay chạy một
lần di trú nào. Xem [rà soát topology, quyền hạn và giới hạn](./topology.md).

## Di trú cơ sở dữ liệu {#database-migrations}

`omnitron migrate [status|verify|up|down]` mặc định sử dụng `omnitron.migrations.ts`.
`--config` chọn một tệp cấu hình; `--daemon` chọn tường minh cơ sở dữ liệu daemon.
`up --dry-run` xem trước, `up --to NAME` chọn một tiền tố, và
`down --steps N` hoàn tác một hậu tố. `verify` thoát với mã 2 khi tính toàn vẹn
không xác định hoặc không khớp. Lệnh `up` và `down` trực tiếp yêu cầu một bản cài đặt độc lập. Đối với thay đổi schema trên controller dạng cụm, hãy sử dụng quy trình backend schema đã được rà soát. Xem [cấu hình và khôi phục di trú](./migrations.md).

## Thay thế backend {#backend-replacement}

`backend status --json` báo cáo xem daemon đang chạy có hỗ trợ thực thi thường trú (resident execution) hay không. `backend upgrade <sealed-dist> [--from-check <file>] --check` xác thực bản ứng viên và artifact khôi phục (rollback). Nếu không có `--check`, lệnh này chỉ thay thế backend ở chế độ thường trú. `backend abort <checkpoint>` hủy bỏ quá trình chuẩn bị trước khi cho ngừng hoạt động; `backend recover <checkpoint>` từ chối chiếm quyền của một backend đang hoạt động không liên quan; lệnh này có thể đối soát một bản kế nhiệm đã được xác minh khi quá trình công bố lựa chọn khởi động bị gián đoạn. Truyền `--check` (`omnitron --json backend recover <checkpoint> --check`) để kiểm tra chỉ đọc đối với một quá trình kích hoạt bị gián đoạn trong khi API backend công khai không khả dụng; `--check` không bao giờ cấp quyền điều khiển, ghi biên nhận hay khởi động backend. Việc thực thi khôi phục đã được rà soát (`--review <sha256>`) yêu cầu một chế độ tường minh: `--certified-source` (không cần checkpoint; dành cho bản cài đặt người dùng macOS được quản lý có nguồn chuẩn bị đã khôi phục công bố chứng chỉ sẵn sàng rồi thoát trong trạng thái giữ `unconfirmed`), `--current-state` (không cần checkpoint), hoặc `--certified-candidate` (yêu cầu cả tham số vị trí `<checkpoint>` lẫn `--check` hoặc `--review <sha256>`). Việc truyền `--review` kèm tham số vị trí `<checkpoint>` trần mà không có `--certified-candidate` sẽ bị từ chối để một lần kiểm tra không thể vô tình thực thi khôi phục.

`omnitron backend install <sealed-runtime>` sao chép một bản phát hành đã được xác minh vào vùng lưu trữ vĩnh viễn mà không kích hoạt (phát ra `receiverRetentionProtocol: 1` cho các lần cài đặt receiver quản trị và JSON `RuntimeCopyRefused` với `kind: 'runtime-copy-refused'` khi bước kiểm tra dự trữ trước khi sao chép từ chối trước lúc chép). `omnitron backend installation [--recovery] --json` báo cáo lựa chọn khởi động, quá trình kích hoạt chưa hoàn tất và (khi có `--recovery`) các bản ghi khôi phục. `omnitron backend select <sha256>` chỉ chọn một bản phát hành đã cài đặt khi cả backend và execution owner đều đã dừng. Các bản cài đặt đang chạy dùng `backend upgrade`; lệnh này chốt lựa chọn sau khi đạt trạng thái sẵn sàng và bảo toàn bản khôi phục. Trình khởi chạy ổn định là `$OMNITRON_HOME/runtime/bin/omnitron`.

Trình khởi chạy (launcher) đi theo CLI đã chọn trong khi vẫn giữ lại bootstrap quản lý tách biệt cho việc khôi phục. Nếu một lần cập nhật trước đó để lại trình khởi chạy ở bản phát hành cũ hơn, hãy chạy `omnitron backend launcher --json` bằng CLI hiện tại. Lệnh này xác minh runtime đã cài đặt được chọn và làm mới trình khởi chạy một cách nguyên tử dưới khóa cài đặt. Nó không chọn backend khác hay khởi động lại dịch vụ hoặc ứng dụng, và từ chối một quá trình kích hoạt chưa hoàn tất. Các lệnh gọi help và version thông thường đọc lựa chọn riêng tư mà không lặp lại toàn bộ bước tiếp nhận artifact backend; việc khởi động và chuyển tiếp backend vẫn xác minh đầy đủ sealed runtime.

Trước khi lên lịch khởi động lại owner, hãy cài đặt bản ứng viên, sau đó chạy CLI của nó nhắm tới instance.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Kết quả xác định bản phát hành hiện tại, bản phát hành đề xuất và phạm vi migration; việc truyền `--check-return <selected-sha256>` (không tương thích với `--schema-plan`) xác minh cả runtime triển khai lẫn runtime quay về, các migration hai chiều và bản xem trước hạ tầng khởi động nguội (cold-start) trực tiếp trong một lần kiểm tra chỉ đọc (`returnCheck`). JSON của nó cũng báo cáo `directPairRestartProtocol: 1` khi hỗ trợ thay thế nguội trực tiếp A→C và `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) cho các ứng dụng được controller dịch vụ người dùng quản lý cần gửi lại mới hoặc kiểm tra biên nhận trước khi chuyển đổi owner. Bạn có thể chạy bước kiểm tra này khi các ứng dụng đang trực tuyến. Bước chọn bản phát hành sẽ lặp lại các kiểm tra này dưới khóa cài đặt sau khi backend và owner đã dừng. Một worker được giám sát độc lập với điều phối cụm bị tắt sẽ so sánh toàn bộ sổ đăng ký migration SQLite của nó ở cả hai bản phát hành. Các controller, worker đã tham gia cụm và các bản cài đặt chưa được chứng minh vai trò được quản lý sẽ so sánh cả hai sổ đăng ký. Các migration worker bị thay đổi đòi hỏi một bước chuyển tiếp dữ liệu riêng biệt. Một lần kiểm tra chọn bản phát hành nguội thành công không chứng minh tính tương thích của owner đang chạy. Hãy dùng `backend upgrade --check` để đưa ra quyết định đó.

Việc rà soát backend nóng (warm backend) yêu cầu `backendHandoffReviewProtocol: 1` trên controller và guardian. `backend upgrade <sealed-dist> --check --json` báo cáo controller đã rà soát, bản tóm lược cấu hình (configuration digest) và các lượt sao lưu chính xác. Khi áp dụng, hệ thống chỉ có thể hủy các lượt thuộc sở hữu đó thông qua các bản sửa đổi journal của chúng. Bản ứng viên vẫn xác thực checkpoint đã đóng băng trước khi cho ngừng hoạt động; bước rà soát không công bố chứng chỉ khôi phục. Các kết quả không xác định và các lượt sao lưu mới sẽ chặn quá trình chuyển tiếp. Một lệnh nâng cấp độc lập thực hiện bước tiếp nhận mới ngay trong lệnh đó; một lệnh `--check` tách biệt chỉ là kiểm tra, không phải phê duyệt lâu dài. Các kế hoạch fleet và local-sync vẫn giữ nguyên thẩm quyền đã rà soát của chúng qua các lần gọi.

Đối với các dịch vụ độc lập được hỗ trợ, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` ghi lại một kế hoạch chuyển tiếp riêng tư. `omnitron backend guardian apply <plan> [--check]` xác thực hoặc áp dụng/tiếp tục kế hoạch đó trong khi vẫn giữ lại execution owner và các tiến trình ứng dụng. Bản phát hành backend hiện có được khôi phục dưới guardian đã cập nhật.

`omnitron backend schema prepare <sealed-runtime>` đọc cơ sở dữ liệu chính (master database) và lưu một kế hoạch cho các bổ sung tương thích đã được rà soát tường minh. `omnitron backend schema apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó dưới khóa migration dùng chung. Sau khi rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` gắn cùng phần mở rộng đã áp dụng đó vào một bản ứng viên đã chỉnh sửa, đồng thời kiểm tra các runtime gốc và lịch sử cơ sở dữ liệu chính xác. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` yêu cầu chính xác kế hoạch đã áp dụng đó cho việc nâng cấp hoặc rollback giữa hai bản phát hành đóng gói (sealed release) của nó. Các cầu nối cũ (legacy bridges), định nghĩa bị thay đổi, cơ sở dữ liệu lạ và các chuyển tiếp schema node cục bộ đều bị từ chối.

**Từ Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` cho phép chọn bản phát hành nguội sau một lần mở rộng cơ sở dữ liệu chính đã được áp dụng trước đó. Lệnh này kiểm tra biên nhận đã công bố riêng tư, các bản phát hành đóng gói gốc, cơ sở dữ liệu thực tế và toàn bộ lịch sử migration. Bản ứng viên sau đó phải có cây migration master và node giống hệt mục tiêu của kế hoạch. Lệnh chỉ kiểm tra cơ sở dữ liệu; nó không áp dụng migration cũng như không phê duyệt mở rộng mới. Việc chọn thực tế vẫn yêu cầu backend và owner đã dừng. `--check` cũng thực hiện rà soát hạ tầng thông thường và có thể từ chối khi vẫn còn thao tác khác chưa được giải quyết.

Hãy dùng CLI của bản ứng viên cho `backend upgrade --check`. Lệnh này kiểm tra các hợp đồng vòng đời được khai báo của owner trước khi rút tải (drain) hoặc ủy quyền; một owner không tương thích đòi hỏi một bước chuyển tiếp owner có kế hoạch. `backend status --json` bao gồm `execution.ownerCapabilities` khi backend báo cáo thông tin này.

### Khôi phục sau sự cố sập execution owner {#recover-after-an-execution-owner-crash}

Việc owner thoát không sạch sẽ có thể để lại các tiến trình ứng dụng vẫn đang chạy. Một owner mới không thể nhận lại handle tiến trình gốc của chúng, và quy trình khởi động thông thường sẽ từ chối một biên nhận không sạch sẽ trong cùng lần khởi động máy (same-boot). Hãy bảo toàn bằng chứng sự cố và chuẩn bị quy trình rút tải cũng như rollback riêng cho từng node trước khi dừng các ứng dụng còn sống.

Trên macOS với launchd, hoặc Linux với các dịch vụ hệ thống systemd, `omnitron backend owner-reconcile prepare <worker-pids>` niêm phong một kế hoạch khôi phục riêng tư. Hãy cung cấp mọi PID của ứng dụng, worker và tiến trình con cháu trước khi sập đã được ghi nhận dưới dạng danh sách phân tách bằng dấu phẩy, bao gồm cả các tiến trình không phải Node. Kế hoạch này gắn kết vòng đời tiến trình, lần khởi động máy chủ, các dịch vụ đã cấu hình, controller journal và biên nhận owner không sạch sẽ. Linux cũng ghi lại các cgroup đã cấu hình; macOS ghi lại domain launchd, phiên khởi động gốc, các tiến trình con cháu quan sát được và các nhóm tiến trình được giữ lại của chúng. Lệnh này chỉ ghi các bản ghi kế hoạch/niêm phong riêng tư; nó không mở SQLite, không dừng dịch vụ và không gửi tín hiệu tới ứng dụng. Các kế hoạch đã thay đổi hoặc kế hoạch cũ chưa được niêm phong đòi hỏi phải chuẩn bị lại mới.

Sau bước rút tải đã được phê duyệt riêng, `omnitron backend owner-reconcile acknowledge <absolute-plan>` yêu cầu các danh tính owner cũ phải đã chết, cả hai dịch vụ đã cấu hình đều đã dừng, các nhóm sở hữu quan sát được đều trống, mọi vòng đời đã ghi nhận đều đã kết thúc và các socket thực thi không còn trong kernel. Các quan sát không xác định hoặc không đầy đủ, cấu hình, journal, phiên khởi động hoặc kế hoạch bị thay đổi sẽ khiến việc khôi phục bị từ chối. Chỉ socket owner cũ đã được chứng minh là hết hiệu lực mới được phép xóa. Biên nhận không sạch sẽ ban đầu được lưu trữ lại; nó không bao giờ bị sửa đổi để giả mạo một lần tắt máy sạch sẽ.

Trên macOS, bằng chứng này bao phủ các danh tính được cung cấp, các tiến trình con cháu quan sát được và các nhóm tiến trình được giữ lại. Người dùng launchd thông thường không có cơ chế cô lập tương đương cgroup: một tiến trình đã tách nhánh và đổi tiến trình cha (reparented) mà chưa từng được ghi nhận trong nhóm đó sẽ không thể được phát hiện một cách đáng tin cậy. Hãy bao gồm cả các tiến trình con cháu được ghi nhận độc lập và kiểm tra kỹ quá trình rút tải; đừng coi kết quả tìm kiếm tên tiến trình trống là bằng chứng. Các quan sát gốc từ `ps`, `launchctl`, `sysctl` và `lsof` đều phải thành công.

Rào chắn khởi động (boot fence) trên macOS sử dụng `kern.bootsessionuuid`, dùng chung với cơ chế kiểm tra vòng đời tiến trình. Chuỗi `kern.boottime` cũ có thể bị trôi trong khi cùng một kernel vẫn đang chạy; một mốc thời gian thay đổi không bao giờ chứng minh được máy đã khởi động lại. Một biên nhận cũ không sạch sẽ cần được đối soát tường minh ngay cả khi nội dung văn bản của nó khác đi. Một kế hoạch mới gắn kết UUID hiện tại trong khi vẫn bảo toàn toàn bộ biên nhận gốc và mã băm của nó. Các kế hoạch cũ dựa trên chuỗi boot-time phải được chuẩn bị lại. Các biên nhận cũ thực sự sạch sẽ vẫn đủ điều kiện cho khởi động bình thường. Các danh tính log-writer cũ hoặc sai định dạng vẫn ở trạng thái chưa xác nhận khi PID của chúng còn sống; thông tin chẩn đoán sẽ giải thích sự không chắc chắn đó và việc khôi phục chỉ tiếp tục sau khi xác lập được tiến trình đã chết ở cấp hệ điều hành gốc.

Một owner thay thế tương thích sẽ tiêu thụ xác nhận (acknowledgment) một lần duy nhất dưới khóa kernel trước khi khởi động các ứng dụng. Linux dùng `flock`; macOS dùng `lockf` gốc của hệ điều hành. Node giữ nguyên file descriptor đã khóa sau khi tiến trình helper thoát; khi tiến trình chết, khóa sẽ tự được giải phóng mà không cần xóa tệp khóa hay tin cậy vào một PID cũ. Một bản ghi tiêu thụ bền vững cũng ngăn chặn việc phát lại (replay) khi quá trình công bố xác nhận cuối cùng bị lỗi. Các bản ghi riêng tư này bảo vệ khỏi tình trạng tranh chấp ngẫu nhiên và khôi phục bị gián đoạn; chúng không phải là chứng thực chống lại một tiến trình khác có cùng UID hệ thống tệp.

Một lần khởi động thất bại đòi hỏi một kế hoạch mới và bằng chứng gốc mới. Một runtime cũ hơn không có hợp đồng khôi phục này chỉ có thể được khôi phục sau khi một bản thay thế đã hoàn tất một lần tắt máy thực sự sạch sẽ. Không được hứa hẹn khả năng rollback vô điều kiện về tệp thực thi cũ sau một sự cố sập owner khác. Việc tự động tiếp nhận các tiến trình mồ côi hiện chưa được triển khai.

Xem [các yêu cầu, chuyển tiếp lần đầu và khôi phục](./backend-handoff.md).

## Cập nhật runtime cục bộ {#local-runtime-updates}

`omnitron runtime` phụ trách xác minh artifact native. `omnitron runtime update`
phụ trách quá trình chuyển đổi đã được rà soát đối với cơ chế giám sát cục bộ, Console và các stack đã ghi nhận.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron runtime verify <directory>` | Xác minh các tệp đã niêm phong, liên kết, bit thực thi và tính tương thích với máy chủ mà không thực thi bản ứng viên |
| `omnitron runtime update prepare <runtime>` | Cài đặt bản ứng viên đã xác minh và ghi lại bản cài đặt hiện tại, các lựa chọn stack, hạ tầng và kế hoạch khôi phục |
| `omnitron runtime update apply <digest>` | Kiểm tra lại và áp dụng đúng kế hoạch SHA-256 đó một lần |
| `omnitron runtime update status [digest]` | Đọc biên nhận bền vững ở chế độ ngoại tuyến. Cung cấp digest cũng sẽ kiểm tra bản ứng viên đã cài đặt. |
| `omnitron runtime update reconcile <digest>` | Chấp nhận bản ứng viên đang phục vụ đã được quan sát đầy đủ mà không dừng, khởi động hay phát lại thao tác |
| `omnitron runtime update recover <digest>` | Giải phóng tiếp nhận bị gián đoạn trước khi tắt, hoặc khôi phục và kiểm tra bản cài đặt trước đó sau quá trình chuyển đổi tiến trình |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Xem trước hoặc tiếp tục các ứng dụng bị trì hoãn sau bản cập nhật runtime theo digest kế hoạch đã ghi nhận |
| `omnitron runtime update reserve <directory>` | Cấp phát trước container Console ứng viên mà không dừng các dịch vụ đang chạy |
| `omnitron runtime update discard <directory>` | Giải phóng phần giữ chỗ container Console chưa sử dụng do thực thể này ghi nhận |

Đặt `OMNITRON_UPDATE_PROGRESS=1` để phát các sự kiện tiến trình phân tách theo dòng mới trên
stderr trong quá trình chạy `omnitron --json runtime update`. Với phạm vi phát triển không đổi
trong một bản checkout Omnitron sạch, `pnpm exec xec update local-auto --status`
kiểm tra biên nhận hiện tại và `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
xem trước hoặc áp dụng commit đạt chuẩn tiếp theo thông qua `local-sync` (chờ
các worktree consumer đã đăng ký đang có thay đổi chưa commit trở về trạng thái sạch trước khi chuẩn bị khởi chạy cục bộ được ghim, đồng thời tái sử dụng runtime đã cài đặt được xác minh và kế hoạch đã chuẩn bị khớp từ lần chạy `--dry-run` trước đó khi không có gì thay đổi). Đặt
`OMNITRON_DEV_BUILD_ENV` để đưa thêm các biến môi trường trình biên dịch vào danh sách cho phép
trong các bản build cục bộ có thể tái sử dụng.

Để theo dõi tiến trình trong quá trình cập nhật cục bộ, hãy chạy `omnitron runtime update status`.
Các agent có thể dùng `omnitron --json runtime update status --journal`
để đọc biên nhận ngay cả khi daemon ngừng hoạt động hoặc bản ứng viên không khả dụng.
`receipt.phaseEnteredAt` ghi lại thời điểm đầu tiên trình cập nhật bước vào mỗi pha.
Để lấy đường dẫn thực thi đã xác minh, hãy yêu cầu `omnitron --json runtime update status <digest>`.

Chạy Xec từ một bản checkout Omnitron sạch để chuẩn bị cập nhật.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Hãy rà soát phạm vi trả về, các điều kiện sẵn sàng và các giới hạn khôi phục trước khi
áp dụng. `pnpm exec xec update local-sync --review <digest>` thực hiện quá trình
chuyển đổi và có thể khởi động lại các ứng dụng được liệt kê. Kiểm tra
`pnpm exec xec update local-sync --status` sau một phản hồi bị gián đoạn; không
lặp lại một thao tác chưa chắc chắn. Nếu bản ứng viên đã phục vụ đúng trạng thái được rà soát,
hãy dùng `pnpm exec xec update local-sync --review <digest> --reconcile`.
Việc khôi phục sử dụng `pnpm exec xec update local-sync --review <digest> --rollback`.
Thư mục bộ nhớ đệm phải ở chế độ riêng tư cho người dùng hiện tại. Xec tái sử dụng runtime đã xác minh
cho cùng một commit và native Node producer; một bản checkout đã thay đổi sẽ yêu cầu
chuẩn bị mới. Trong bản checkout phát triển, nó cũng tự phát hiện bản build phát hành cục bộ đã hoàn tất
cho đúng commit, nền tảng, kiến trúc và phiên bản Node đó.
Các byte được xác minh cục bộ trước khi sử dụng, không cần build lại, sao chép tệp lưu trữ hay
gửi yêu cầu CI. Một artifact được chọn không hợp lệ sẽ thất bại ở bước xác minh thay vì âm thầm
dự phòng sang một bản build khác. Quá trình chuẩn bị không kích hoạt runtime.

**Từ Omnitron 0.4.13:** quá trình chuẩn bị trên máy chủ giữ lại bằng chứng hệ thống tệp
cục bộ theo tiến trình của đích đã xác minh. Việc tái sử dụng kiểm tra danh tính, quyền,
quyền sở hữu và thời gian thay đổi của mọi mục mà không cần đọc lại cùng nội dung. Một tệp,
liên kết hoặc manifest bị thay đổi sẽ làm mất hiệu lực bằng chứng đó; việc khôi phục lại các byte cũ không thể phục hồi nó.
Một tiến trình mới hoặc bản sao riêng biệt sẽ xác minh độc lập. Một đường dẫn đã tuần tự hóa và
SHA-256 không bao giờ cho phép bỏ qua bước xác minh.

Quá trình đóng gói sao chép đồng thời tối đa bốn gói độc lập. Quá trình cài đặt đồng bộ (flush)
tối đa 16 tệp thông thường cùng lúc, sau đó đến các thư mục sau khi đã xử lý các mục con bên trong. Mỗi
pha chờ phần I/O đã tiếp nhận của mình hoàn tất trước khi trả về lỗi, và quá trình cài đặt
chỉ công bố sau khi bước xác minh và tính bền vững thành công. Các giới hạn này giúp giảm
tác vụ tuần tự mà không làm thay đổi điều kiện tiếp nhận sao lưu, trạng thái đang chạy hoặc rollback.

Trong các bản build kho lưu trữ Omnitron có chứa `1ffcb13c`, `local-stage` trả về
biên nhận cài đặt ngay khi runtime đã niêm phong được cài đặt. `local-sync`
trả về kế hoạch đã chuẩn bị để rà soát. Một tiến trình riêng biệt sẽ thu hồi thư mục
build tạm thời. Hãy giữ nguyên cùng giá trị `OMNITRON_DEV_CACHE` khi kiểm tra quá trình dọn dẹp.

Chạy `pnpm exec xec update local-cleanup --status` để xem từng workspace đã đăng ký,
lần thử gỡ bỏ gần nhất, mọi lỗi phát sinh và trạng thái worker dọn dẹp sau chấp nhận `automatic`
từ `$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, cũng được hiển thị dưới dạng `cleanup` trong
`xec update local-sync --status` và `xec update local-auto --status`;
cơ chế loại bỏ tự động chỉ giải phóng các tham chiếu vai trò lỗi thời trong
`runtime/local-updates/` qua một chuỗi bàn giao chủ sở hữu đã được chấp nhận không bị đứt đoạn), hoặc
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
để kiểm tra và loại bỏ các runtime đã cài đặt không còn được tham chiếu trong
`$OMNITRON_HOME/runtime/releases/` (bảo vệ 5 phiên bản mới nhất, các cây thư mục được chạm tới gần đây
và các tham chiếu đang hoạt động/rollback/Docker, báo cáo lý do giữ lại có cấu trúc
dưới `policy` / `reasons`, đồng thời loại bỏ các tham chiếu Console đã bị thay thế
sau khi xác minh). Sau khi bị gián đoạn, hãy chạy
`pnpm exec xec update local-cleanup` để tiếp tục. Các commit cục bộ sạch sẽ tái sử dụng một
cây `node_modules` đóng băng đã xác minh dưới `.runtime-build.lock` (hoạt động xuyên suốt
các bản checkout `pnpm exec` độc lập, làm mới các phiên bản bản vá trên các phụ thuộc workspace
đã xác minh mà không cần cài đặt lại toàn bộ, báo cáo thời gian cài đặt đã trôi qua
và các nhóm đầu vào bộ nhớ đệm đã thay đổi tách biệt với bước xác minh, tái sử dụng các liên kết
workspace đã niêm phong cho một subpath export bổ sung đơn lẻ dưới chế độ lồng nhau nghiêm ngặt
`verifyDepsBeforeRun=error`, báo lỗi nhanh trước khi đọc payload khi thiếu liên kết
hoặc có hard link bên ngoài, và đọc các bản sao APFS theo thứ tự ghi vào store trên macOS),
còn các bước kiểm tra dung lượng build sẽ tự động phát hiện các ổ đĩa lưu trữ tệp ảnh đĩa macOS
(nâng mức sàn dung lượng 1/64, giới hạn trong khoảng 1–8 GiB, bằng
`OMNITRON_DEV_CACHE_RESERVE_MIB`). Các lệnh con cập nhật Xec hỗ trợ cũng
bao gồm `xec update revalidate`, `xec update reattest`, `xec update deploy`
(hỗ trợ cả chính sách Linux systemd và user-manager `kind: 'user'`),
`xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(niêm phong một bản chuẩn bị trực tiếp chưa được xác nhận thông qua một operator độc lập đã xác minh),
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`
(gia hạn một lần lựa chọn khởi chạy stack được bảo toàn đã niêm phong thông qua một renewal operator độc lập),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(loại bỏ một mục nhật ký `pending: 'prepare'` đã cũ sau khi cài đặt trực tiếp được chấp nhận
hoặc di dời lịch sử đã xác minh; không bao giờ dùng cho một lần áp dụng chưa chắc chắn),
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
(tách biệt việc tải xuống tệp lưu trữ khỏi khóa đọc và tái sử dụng một tệp ZIP GitHub Actions riêng tư đã xác minh sau khi truyền tải thất bại),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(tạo một Pipeline chỉ đọc để đo dung lượng đĩa Linux đã cấp phát; `capacity`
xuất báo cáo dung lượng `df` và inode chỉ đọc cho `/` và `/home` mà không
quét cây tệp),
`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`
(đăng ký một tệp lưu trữ user-manager đã xác minh trong `$OMNITRON_HOME/user-pair-operators/<review>`
với tùy chọn tái sử dụng tệp ZIP cục bộ),
và `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(tiếp tục quá trình chuẩn bị phát hành GitHub bị gián đoạn với tải xuống theo dải giới hạn).
Worker kiểm tra danh tính thư mục
và khóa build trước khi gỡ bỏ. Runtime đã cài đặt và biên nhận cập nhật
vẫn khả dụng trong suốt quá trình dọn dẹp.

Quá trình chuẩn bị chỉ ở chế độ đọc đối với công việc đang chạy. Kế hoạch của nó nêu đích danh
các lần thử sao lưu thuộc quyền sở hữu cục bộ mà việc áp dụng bản cập nhật có thể hủy bỏ. Các tác vụ khôi phục,
kết quả không xác định và thao tác chưa được xác nhận quyền sở hữu cục bộ vẫn chặn
tiếp nhận; chúng không bao giờ được coi là đã hủy thành công.

Tình trạng sức khỏe của ứng dụng đã chuẩn bị vẫn là mức sàn chấp nhận cho đến bước xác minh cuối cùng.
Khi `apply`, tình trạng sức khỏe kém hơn bị từ chối trước khi tiếp nhận hoặc thay đổi tiến trình;
kế hoạch đã rà soát không bị thay thế bằng một mốc cơ sở yếu hơn. Riêng sự cải thiện
sẽ giữ nguyên digest. Các thay đổi khác, bao gồm thế hệ ứng dụng,
cấu hình, vai trò và hạ tầng, vẫn yêu cầu các bước kiểm tra hiện có.
Các bản xem trước hạ tầng khởi động nguội (cold-start) xác thực các thế hệ gateway checkout dự án được giữ lại
và gắn nhãn các trường hợp từ chối bằng các mã `issue` có kiểu rõ ràng
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), nhờ đó một
dịch vụ ngang hàng không khỏe mạnh hoặc chưa được xác minh được báo cáo tách biệt khỏi chính gateway
(và `probe-pending` trên một cấp phát đang chạy không đổi có thể ổn định trong
thời hạn quan sát sau khi khởi động).
Điều này không làm cho việc luân chuyển worker tương thích với kế hoạch trước đó. Xem
[ranh giới triển khai và kích hoạt](./backend-handoff.md#choose-the-update-mechanism).

Ảnh chụp khởi động lại riêng tư vẫn giữ nguyên mã băm toàn vẹn đầy đủ. Việc so sánh ý định khởi động lại của nó chỉ loại trừ dấu thời gian `loadedAt` của dự án, nhờ đó việc tải lại các định nghĩa giống hệt nhau sẽ không làm mất hiệu lực của kế hoạch. Cấu hình, thứ tự khởi chạy, môi trường, các bản phát hành được chọn và danh tính owner/inventory vẫn giữ nguyên ràng buộc.

Bước nghiệm thu cuối cùng theo dõi các vai trò, ứng dụng, trạng thái sức khỏe, trình theo dõi mã nguồn, các định nghĩa khởi chạy được giữ lại, Console và các container gốc trong cùng một giới hạn thời gian 15 phút. Một quan sát khởi động hoặc sẵn sàng đang chờ xử lý một cách tường minh có thể hoàn tất trong khoảng thời gian cho phép đó. Ý định bị thay đổi hoặc quyền sở hữu ngoại lai sẽ bị từ chối ngay lập tức. Việc mất kết quả đọc hoặc quan sát hết hạn sẽ ghi nhận `recovery-required` mà không tự động loại bỏ một ứng viên có khả năng đang khỏe mạnh. Hãy kiểm tra biên nhận và đối soát toàn bộ trạng thái đang phục vụ, hoặc yêu cầu khôi phục; cả hai thao tác đều không lặp lại một lần khởi động chưa chắc chắn.

CLI được build với `af43c7e3` sẽ báo cáo thời lượng đã hết hạn trong `details.timeoutMs`. Khi một hệ thống con cung cấp quan sát đang chờ xử lý, `details.lastObservation` sẽ xác định giai đoạn, lý do và bất kỳ PID nào được báo cáo. Lý do tương tự cũng xuất hiện trong `receipt.error` khi bạn kiểm tra bản cập nhật ngoại tuyến. Một quan sát `console` có thể xác định quá trình xuất bản Console đang chờ. Một quan sát `applications` có thể nêu tên ứng dụng đang chờ thế hệ tiến trình mới.

Việc áp dụng mã băm đã duyệt trước tiên sẽ ghi nhận `draining`. Trong các bản build có chứa `d52ccdde`, một kế hoạch có `consolePublication` sẽ cấp phát container nginx mới trong khi Console và các ứng dụng hiện tại vẫn đang phục vụ. ID gốc, cổng, cấu hình và bản build được gắn vào của nó phải khớp với kế hoạch. Biên nhận ghi lại thời điểm cấp phát bắt đầu và kết thúc trong `consoleAllocation.target`. Ngay khi Console cũ giải phóng địa chỉ của mình, bộ điều khiển sẽ khởi động chính container đó và đọc dấu bản build của nó qua HTTP. Phản hồi Docker bị mất sẽ được đối soát dựa trên ID đã ghi nhận.

Trên một phiên bản macOS chạy `d52ccdde`, launchd có thể dừng dịch vụ xong trong khi container nginx ban đầu của nó vẫn đang giữ tên và cổng của Console. Trong trường hợp đó, quá trình cập nhật báo lỗi `The canonical Console belongs to another allocation` và tạm giữ việc khởi động ứng dụng. Lỗi tương tự cũng có thể chặn quá trình khôi phục trên bản build này. Hãy kiểm tra ID gốc trong `plan.consolePublication.containerId`, biên nhận cấp phát và bản build đang được phục vụ qua HTTP trước khi lên lịch khôi phục có sự hỗ trợ của người vận hành. Giữ nguyên container hiện có và cấu hình của nó cho đến khi danh tính phục vụ được xác lập.

Bộ điều phối được build với `d1068168` sẽ xác minh container nào đang giữ tên công khai sau quá trình tắt có giám sát. Nó giải phóng bản tiền nhiệm đã duyệt theo Docker ID đầy đủ trước khi khởi động bộ điều khiển đã chọn. Nếu Docker làm mất phản hồi, quá trình khôi phục sẽ quan sát ID đó bằng chính biên nhận thu hồi đó. Một container khác đang chiếm tên công khai sẽ chặn thao tác này. Việc kiểm tra lại một cấp phát đã sẵn sàng vẫn giữ nguyên thời điểm lần đầu tiên nó chuyển sang trạng thái sẵn sàng.

Khi tiếp nhận, bộ điều khiển tạm dừng các bản sao lưu mới và có thể hủy những lần thử chưa hoàn tất được liệt kê trong kế hoạch. Một lần thử đã hoàn tất sẽ chỉ được quan sát mà không chạy lại. Sau đó, bộ điều khiển yêu cầu chứng chỉ khôi phục mới và ý định khởi động lại không thay đổi trước khi dừng bất kỳ tiến trình nào. Một lần thử sao lưu mới hoặc phiên bản đang hoạt động bị thay đổi sẽ đòi hỏi phải duyệt lại. Bộ điều khiển đang phục vụ công bố `runtimeRestartAdmissionProtocol: 1` cho hợp đồng tiếp nhận này.

Trạng thái tạm dừng được duy trì qua quá trình thay thế backend: bộ điều khiển mới đọc cùng biên nhận cập nhật gốc trước khi khôi phục các lịch trình và cho phép tác động của sao lưu. Các lịch trình đã lưu sẽ tiếp tục sau khi trạng thái `accepted`, `rolled-back` hoặc `aborted` được lưu bền vững, ngay cả khi phản hồi CLI bị mất. Trong thời gian bị giữ, một trình quan sát theo phạm vi đơn lẻ sẽ kiểm tra lại biên nhận sau mỗi một giây. Nó không bao giờ xóa các yêu cầu sao lưu không xác định hoặc ghi đè lịch trình của người vận hành. `omnitron backup schedules` báo cáo trạng thái tạm dừng này; trường JSON `admission` của nó bao gồm mã băm/giai đoạn cập nhật hoặc lý do `unconfirmed` nếu thiếu bằng chứng hoặc bằng chứng không hợp lệ.

Nếu quá trình tiếp nhận thất bại trước khi tắt, bản cập nhật sẽ giải phóng lệnh tạm dừng của chính nó và ghi nhận `aborted`; các ứng dụng tiếp tục chạy mà không cần khởi động lại để hoàn tác. Việc mất xác nhận giải phóng sẽ để lại `draining` trong biên nhận. Việc khôi phục giai đoạn đó chỉ giải phóng quyền tiếp nhận của chính kế hoạch đó, mà không dừng hay khôi phục các ứng dụng. `omnitron backend status` tiếp tục báo cáo mọi hoạt động và các yếu tố chặn khôi phục.

Backend hoàn tác cũng phải hỗ trợ khởi động stack đã duyệt, trừ khi mọi stack đã có sẵn bản duyệt bảo toàn hạ tầng được lưu chính xác. Việc cài đặt một ứng viên mới không bổ sung khả năng này vào runtime trước đó. Đối với bản cài đặt cũ hơn, trước tiên hãy kiểm tra chuyển đổi chỉ dành cho backend bằng lệnh `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Sau khi quá trình chuyển đổi đó được duyệt và kích hoạt, hãy chuẩn bị lại `local-sync`. Bước chỉ dành cho backend sẽ giữ nguyên owner và các ứng dụng; kế hoạch cục bộ tiếp theo sẽ bao gồm việc khởi động lại chúng và giữ lại backend đã nâng cấp để phục vụ việc hoàn tác owner. Xem [bàn giao backend](./backend-handoff.md) để biết phạm vi và hợp đồng khôi phục của nó.

Các trình xác minh theo chương trình import `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` hoặc `runtimeDigestRecord` từ `@omnitron-dev/omnitron/runtime-artifact`. `inspectRuntimeArtifact` trả về hàm kiểm tra `assertUnchanged()` cho một ảnh chụp hệ thống tệp đã xác minh (`RuntimeArtifact`) và nhận một callback `readDetails` tùy chọn được thực thi giữa bước xác minh mã băm và bước kiểm tra độ mới một lần cuối cùng. Một ảnh chụp bị thay đổi sẽ làm mất hiệu lực bằng chứng; đây không phải là ủy quyền lâu dài để thực thi hoặc kích hoạt.

## Theo dõi quá trình triển khai {#trace-a-deployment}

Mở **Projects → Deployments** và chọn stack mục tiêu. Đối chiếu ID bản phát hành và bên nhận với thao tác bạn đang theo dõi. Quá trình truyền hoàn tất chỉ xác nhận việc đã gửi tới nơi. Hãy kiểm tra quá trình khởi chạy và trạng thái sức khỏe của từng thế hệ trước khi đóng cửa sổ.

| Giai đoạn | Lệnh và bằng chứng |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` ghi một định nghĩa Pipeline cho bên phát hành đã chọn cùng các commit của dự án và framework đã được ghim. Kiểm tra tệp đầu ra trước khi lưu. |
| Kiểm tra | `omnitron pipeline show <id>` đọc một định nghĩa đã lưu, bao gồm các giá trị môi trường. Giữ bí mật đầu ra này. Dùng `omnitron pipeline status <runId>` cho một lần thực thi. |
| Xác minh bản sao khôi phục | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` xác minh bản sao PostgreSQL và MinIO đã dừng trên các node đã đăng ký. |
| Diễn tập migration | `omnitron stack prepare-rehearsal <project> <stack> <release>` sử dụng lượt chạy xác minh vật lý. Sau đó `omnitron stack rehearse-migrations <project> <stack> <release>` chạy sổ đăng ký ứng dụng đã duyệt trên bản sao riêng tư đó. |
| Kiểm thử quay lui sau khi ghi dữ liệu | `omnitron stack plan-recovery <project> <stack> <release>` tạo ra một định nghĩa gắn với bản phát hành quay lui, commit kiểm tra và node QA. Bước QA của nó chạy `omnitron pipeline qualify-recovery` với trình xác minh và đầu vào đã ghim. |
| Kiểm tra điều kiện tiếp nhận | `omnitron stack check-release <project> <stack> <release>` báo cáo liệu mục tiêu có chấp nhận bản phát hành này hay không. Kiểm tra các yếu tố chặn trước khi dừng bất kỳ thành phần nào. |

### Khôi phục khi mất phản hồi {#recover-a-lost-reply}

Trước tiên hãy kiểm tra lượt chạy gốc bằng `omnitron pipeline reconcile <runId>`. Quá trình đối soát sẽ đọc các biên nhận. Chỉ riêng việc thiếu phản hồi không thể cho bạn biết liệu bên nhận đã hành động hay chưa.

- Đối với một bản phát hành đã chọn, hãy **xác nhận các thế hệ đang chạy** bằng `omnitron stack confirm-start <project> <stack>`. Cung cấp `--release`, mã băm `--manifest` và `--node-id` ban đầu. Lệnh này kiểm tra các ứng dụng đang chạy mà không khởi chạy thêm một bản sao khác.
- Đối với việc dừng toàn bộ, hãy **xác nhận thao tác gốc** bằng `omnitron stack confirm-stop <project> <stack>`. Đối chiếu `--operation`, `--source-node` và `--source-host` với lệnh dừng đã duyệt.
- Đối với một bản cập nhật cục bộ bị gián đoạn, `omnitron runtime update resume-apps <digest> <project> <stack>` xem trước các ứng dụng đã bị bỏ qua sau khi một điều kiện tiên quyết thất bại. Hãy xác minh danh sách được đề xuất trước khi cung cấp `--review`.

### Kiểm tra quá trình cài đặt bị gián đoạn {#inspect-an-interrupted-installation}

Đối với một giai đoạn thụ động bị gián đoạn, hãy dùng `omnitron fleet rollout inspect-stage-fence <node>` với trình kiểm tra đủ điều kiện. Lệnh quản trị viên Linux tương ứng là `omnitron service inspect-stage-fence`. Giữ lại kết quả quan sát và xác minh bằng chứng trên máy chủ cũng như bằng chứng khởi động lại trước khi dùng `omnitron fleet rollout recover-stage-fence` hoặc lệnh cục bộ tương ứng `omnitron service recover-stage-fence`.

`omnitron service recover-installation` kiểm tra trình cài đặt đã ngừng hoạt động và hợp đồng thuê (lease) của nó. Chỉ thu hồi hợp đồng thuê đã duyệt trên phiên bản đã đăng ký. Bước nội bộ `omnitron fleet retain-bundles` thuộc về quy trình làm việc được quản lý. Hãy lưu giữ biên nhận của nó cùng với lượt chạy.

## Vòng đời daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Khởi động daemon ở chế độ nền. Tự động phát hiện
`omnitron.config.ts` tại thư mục làm việc hiện tại hoặc bất kỳ
thư mục cha nào.

| Tùy chọn                     | Tác dụng                                                                  |
| ---------------------------- | ------------------------------------------------------------------------- |
| `-c, --config <path>`        | Đường dẫn tường minh tới `omnitron.config.ts`                             |
| `-p, --project <name>`       | Tên dự án ban đầu (mặc định: tự động phát hiện từ CWD)                    |
| `-f, --foreground`           | Chạy daemon gắn với terminal hoặc trình giám sát                          |
| `--no-infra`                 | Bỏ qua bước cấp phát hạ tầng Docker                                       |
| `--no-watch`                 | Tắt theo dõi tệp trên toàn daemon                                         |
| `--master`                   | Lần chạy đầu: cấu hình làm master trong một cụm                           |
| `--slave [host:port]`        | Lần chạy đầu: cấu hình làm slave; địa chỉ master tùy chọn                 |
| `--webapp` / `--no-webapp`   | Bật/tắt tự động khởi động giao diện Console UI                            |

Khởi động ở chế độ foreground trao quyền điều khiển lại cho vòng đời daemon, không phải cho trình xử lý thoát của CLI. Tiến trình tiếp tục phục vụ RPC sau khi khởi tạo; Titan đảm nhiệm việc tắt tiến trình đó. Nếu daemon đã đang chạy, một lệnh `up --foreground` khác sẽ báo cáo trạng thái đó và trả về mà không khởi động bộ điều khiển thứ hai.

### `omnitron down` {#omnitron-down}

Dừng daemon — dừng một cách tuần tự mọi dự án được quản lý, stack và
container hạ tầng thuộc sở hữu của bản cài đặt độc lập này. Chỉ xuất kết quả dạng văn bản
(từ chối `--json` và `OMNITRON_OUTPUT=json` với mã thoát `2`
trước khi bắt đầu) và thoát với mã khác 0 nếu việc tắt thất bại hoặc không thể
kết nối tới daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Kiểm tra tính khả dụng của công cụ build, năng lực builder đã cấu hình, các tác vụ đang chạy và đang chờ,
cùng hỗ trợ xuất bản lên kho lưu trữ dùng chung. Hỗ trợ `--json` cho CI hoặc
các cổng pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Liệt kê các tác vụ build của bộ điều khiển, tùy chọn giới hạn theo một `[project]` đã đăng ký.
Hỗ trợ `--json` cho agent hoặc client CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Đọc một tác vụ build đơn lẻ theo ID, bao gồm các cổng kiểm tra, tiến độ và lỗi gần nhất.
Truyền `--follow` để theo dõi quá trình chuyển pha cho tới khi tác vụ hoàn tất; hỗ trợ
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Hủy một tác vụ build đang chờ hoặc đang thực thi theo ID mà không làm gián đoạn các slot do
những dự án khác đang giữ. Hỗ trợ `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Đọc quyết định chấp nhận triển khai cho một stack cục bộ hoặc từ xa bằng
cùng phương thức chỉ đọc như hộp thoại triển khai trên Console. Hỗ trợ `--json` và
thoát với mã khác 0 khi bị từ chối.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: rà soát việc khởi động lại ứng dụng trên cùng owner và các container được giữ lại |
| `--add-application <name>` | Với `--infrastructure preserve`, rà soát việc thêm một ứng dụng độc lập (không có phụ thuộc khởi động hay migration) trên bên nhận hỗ trợ `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Với `--infrastructure preserve`, rà soát việc quay lui từ một lần mở rộng ứng dụng đơn lẻ (truyền bản rà soát kết quả vào `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Kiểm tra lại một nguồn thay thế đã chuẩn bị chính xác |
| `--recovery-release <id>` | Rà soát một bản phát hành quay lui đủ điều kiện ghi trên schema đã migrate |
| `--recovery-run <uuid>` | ID lượt chạy thẩm định gốc cho bản phát hành khôi phục |
| `--recovery-probe <commit>` | Commit Git đầy đủ của probe khôi phục ứng dụng đã được thẩm định |
| `--first-write` | Kiểm tra các ứng dụng được giám sát và điều kiện chấp nhận ghi lần đầu cho một additive migration |
| `--verify-run <uuid>` | Đọc lại một bản sao vật lý đã đóng gốc trong quá trình kiểm tra ghi lần đầu |

### `omnitron ping` {#omnitron-ping}

Thăm dò xem daemon có phản hồi trên socket của nó hay không. Mã thoát `0` nghĩa là có thể kết nối;
mã khác 0 nghĩa là daemon đang tắt hoặc không thể kết nối. Chỉ xuất kết quả dạng văn bản
(từ chối `--json` và `OMNITRON_OUTPUT=json` với mã thoát `2`; hãy dùng
`omnitron --json status` hoặc `omnitron --json health` cho các kiểm tra liveness có cấu trúc).

### `omnitron kill` {#omnitron-kill}

Buộc dừng tiến trình daemon cục bộ khi `omnitron down` không phản hồi. Không
thực hiện rút cạn ứng dụng một cách tuần tự; hãy kiểm tra các tiến trình đang chạy và biên nhận của owner
sau đó.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Đăng ký các tiến trình của nền tảng với hệ điều hành. Ở chế độ resident,
owner giữ cho các ứng dụng luôn chạy trong khi guardian độc lập giám sát
backend. Ở chế độ coupled, daemon cũng sở hữu các tiến trình ứng dụng, nên việc nó
gặp sự cố có thể làm gián đoạn chúng. Giám sát ở cấp hệ điều hành và giám sát ứng dụng có
trách nhiệm tách biệt nhau.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron service install` | Đăng ký giám sát của hệ điều hành; chế độ resident yêu cầu backend và owner đã dừng |
| `omnitron service install --prepare` | Chuẩn bị các định nghĩa dịch vụ owner/backend độc lập mà không dừng tiến trình |
| `omnitron service install --prepare --owner-runtime <sha256>` | Chuẩn bị một phiên bản owner đã cài đặt tách biệt với guardian/backend được chọn |
| `omnitron service initialize-system-slave [review] [--check]` | Kiểm tra (`--check`) hoặc chỉ khởi tạo chính sách slave ở chế độ resident (`config.json` với `executionHost.enabled: true`) của một bản cài đặt Linux trống khi cả trình quản lý systemd hệ thống và người dùng đều báo cáo vắng mặt cả hai vai trò |
| `omnitron service publish-initial-system-plan [review] [--check]` | Kiểm tra (`--check`) hoặc xuất bản bản ghi giám sát resident riêng tư đầu tiên (`supervision.json` và `execution/`) trên một bản cài đặt Linux trống sau lệnh `service install --scope system --prepare` |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | Lệnh dành cho người vận hành có quyền root (trong môi trường sạch không có `OMNITRON_HOME`, `NODE_OPTIONS` hoặc `NODE_PATH`) để rà soát, cài đặt hoặc quan sát cặp unit `/etc/systemd/system` đang dừng đầu tiên; thoát với mã `1` ở trạng thái `partial` |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Tài khoản dịch vụ Linux chuyên trách xuất bản bản ghi giám sát đã kiểm tra của mình và giữ lại bản ghi tiền nhiệm. |
| `omnitron service system-pair <action>` | Quản trị viên máy chủ rà soát, cài đặt hoặc khởi động cặp systemd chuyên trách. Thao tác cài đặt và khởi động yêu cầu bản rà soát khớp chính xác. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Đọc cả hai bản xem trước runtime được giữ lại dưới danh tính dịch vụ Linux chuyên trách. |
| `omnitron service system-transition <operation>` | Giám sát quá trình chuyển đổi cặp systemd đã được rà soát (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`, `retire`); `--recovery-review` nhận mã SHA-256 của tệp `prepared.json` trước đó khi thay thế một operator trực tiếp không tương thích bị từ chối, và `--retention <hex>` điều khiển `retire` để gỡ bỏ runtime đã bị thay thế sau một bản cập nhật nguội được xác nhận (lệnh ẩn `omnitron service system-seal` niêm phong một bản chuẩn bị trực tiếp chưa xác nhận; lệnh ẩn `omnitron service system-revalidate` gia hạn hoặc quan sát một lần lựa chọn khởi chạy stack được bảo toàn đã niêm phong). |
| `omnitron service receiver-completion --request <base64url>` | Hoàn tất một bản cài đặt bên nhận thụ động chưa hoàn chỉnh từ nguồn đã xác minh được giữ lại thông qua trình kiểm tra độc lập mà không cần phát lại quá trình tải lên. |
| `omnitron service receiver-retention --request <base64url>` | Chỉ thu hồi `source/` và `runtime.tgz` trùng lặp đã xác minh từ giai đoạn bên nhận thụ động trước đó sau một lần cài đặt kế tiếp thông thường. |
| `omnitron service user-enrollment --request <input>` | Kiểm tra chỉ đọc quá trình đăng ký user-manager trên Linux (bắt buộc `--json`; không phát hành thử thách lease hay thực hiện thay đổi trạng thái). |
| `omnitron service user-operator <operation> --review <digest>` | Tiếp nhận hoặc kiểm tra một operator user-manager trên Linux đã được thẩm định nhưng chưa kích hoạt (`inbox`, `place`, `inspect`) trong phạm vi Fleet lease đang hoạt động. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Chuẩn bị một đề xuất user-manager trên Linux trong phạm vi Fleet lease đang hoạt động mà không phát hành bất kỳ thay đổi trạng thái nào. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Gắn kết một operator đã xác minh và kế hoạch người dùng Fleet trên máy chủ đã đăng ký (hoặc kiểm tra phê duyệt được giữ lại). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Thực thi một lần (`execute`) hoặc quan sát (`observe`) chính xác lệnh user-manager đã được phê duyệt trong phạm vi Fleet lease đang hoạt động (lệnh ẩn `omnitron service user-pair-maintenance --selector <hex>` xử lý các trạng thái giữ cổng đã được rà soát; lệnh ẩn `omnitron service user-pair-retention --request <hex>` thu hồi một runtime phạm vi người dùng Linux đã bị thay thế sau một bản cập nhật nguội được xác nhận). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Kiểm tra hoặc khôi phục hàng rào staging thụ động cũ trong quá trình chuyển giao phân phối hệ thống Linux |
| `omnitron service recover-installation` | Kiểm tra hoặc khôi phục một lần cài đặt dịch vụ hệ điều hành bị gián đoạn |
| `omnitron service uninstall` | Dừng daemon đang được giám sát và gỡ bỏ dịch vụ |
| `omnitron service status` | Hệ điều hành có đang giám sát hay không và báo cáo trạng thái gì |

Quá trình chuẩn bị mặc định gán cả hai vai trò cho runtime đã niêm phong được chọn. `--owner-runtime`
chọn một owner khác đã được cài đặt và xác minh theo mã SHA-256 đầy đủ của nó. Tệp thực thi gốc
và các capability được khai báo của nó phải đáp ứng được backend đã chọn. Cài đặt
với cùng mã băm owner, mã băm backend đã chọn và phạm vi dịch vụ sau bước tắt đã được
rà soát. Lặp lại `service install --prepare` khi đang dừng để rà soát các vai trò
đã cài đặt khác nhau. Kế hoạch đã lưu vẫn phải thuộc cùng một instance, thư mục
thực thi, phạm vi và các dịch vụ gốc; môi trường riêng tư đã xác thực của nó được bảo toàn
nguyên vẹn, bao gồm các secret không có trong shell hiện tại. Các bản ghi đã lưu không hợp lệ
sẽ bị từ chối chuẩn bị. Quá trình cài đặt duy trì đối khớp vai trò nghiêm ngặt dưới khóa thao tác
runtime và yêu cầu các tiến trình đã dừng cùng các dịch vụ gốc ở trạng thái tĩnh; chỉ thiếu
PID thôi là chưa đủ. Nó không tự động dừng dịch vụ, chọn phương án dự phòng hay
nâng cấp capability của một owner cũ. Các bản cập nhật chỉ dành cho backend sử dụng `backend upgrade` và giữ nguyên
owner hiện tại.

| Nền tảng | Phạm vi (`--scope user\|system`) | Tệp được ghi |
| -------- | -------------------------------- | ------------ |
| macOS | `user` (mặc định cho master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ resident) |
| Linux | `system` (mặc định cho slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ resident) |

**Khởi động lại chỉ xảy ra khi sập (crash-only)**, nên `up` và `down` vẫn giữ nguyên ý nghĩa
ban đầu. Một lệnh `omnitron down` tuần tự thoát với mã 0 và giữ nguyên trạng thái tắt; một
sự cố sập hoặc `SIGKILL` thoát bất thường và được khởi động lại tự động
(`KeepAlive={SuccessfulExit:false}` trên launchd, `Restart=on-failure`
trên systemd). Việc cài đặt dịch vụ không tước đi quyền sử dụng lệnh `down` của
bạn.

Ở chế độ coupled, trình giám sát chạy cùng tệp `daemon-entry.js` mà `omnitron up`
fork ra — một luồng mã daemon duy nhất với hai trình khởi chạy — và điểm vào đó
giữ một bộ bảo vệ pid đơn thực thể (single-instance pid guard), nên cả hai không bao giờ có thể cùng
liên kết cổng/socket.

## SDK phát triển {#development-sdk}

Từ Omnitron 0.4.9, việc khởi động hoặc khởi động lại một ứng dụng mã nguồn sẽ làm mới
các context esbuild hiện có của nó trước khi chạy. Một bản cài đặt gói đã được sửa chữa sẽ
được phân giải lại ngay cả khi các tệp mã nguồn ứng dụng không thay đổi. CLI và RPC
chỉ báo cáo thành công cho các ứng dụng đã xác nhận trực tuyến; hãy kiểm tra một lần khởi chạy thất bại hoặc
đang tiến hành trước khi thử lại.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron sdk init` | Chuẩn bị pnpm hook và tệp khóa phân phối cho workspace tiêu dùng |
| `omnitron sdk dev [checkout]` | Chọn một SDK cục bộ và theo dõi nó; `--stack <name>` bật tính năng làm mới các ứng dụng cục bộ đang theo dõi; `--reuse-only <digest>` tái sử dụng bản dựng đã được xác minh mà không dựng lại |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Dựng SDK, khởi động một cây làm việc cục bộ đã dừng trên hạ tầng đã được rà soát và tiếp tục theo dõi. Thêm `--no-watch` để chạy một lần duy nhất. |
| `omnitron sdk status [--stack <name>] [--explain]` | Xác minh các import và hiển thị nguồn đang hoạt động. Đối với một stack, so sánh đầu ra SDK của nó và các thế hệ owner hiện tại với các biên nhận làm mới đã ghi nhận. `--explain` chạy chẩn đoán ngoại tuyến đối với siêu dữ liệu registry cục bộ, bản sửa đổi/cây checkout, tệp khóa/đầu vào, các phiên bản SDK đã phân giải và `previous.identity` (`device-changed-without-uuid`; các biên nhận mới trên macOS gắn kết APFS volume UUID + inode) mà không liên hệ tới owner (`admission: "not-checked"`). Hỗ trợ `--json` toàn cục. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Xác nhận một lần khởi chạy `preserve` mới (hoặc một thay đổi giới hạn trong `staticCheckoutFiles` đã khai báo) trên một registry SDK đã được chấp nhận không đổi mà không chạm tới các stack khác. Chấp nhận ID commit bên tiêu dùng dạng chữ thường đầy đủ SHA-1 (40 ký tự hex) hoặc SHA-256 (64 ký tự hex) khớp với định dạng đối tượng của repository. |
| `omnitron sdk prepare [checkout] --check` | Kiểm tra xem lựa chọn phát triển tiếp theo có cần một ảnh chụp khôi phục hay không. Bỏ `--check` để lưu giữ nó trong khi các ứng dụng tiêu dùng đang phục vụ. |
| `omnitron sdk reconcile --stack <name> --check` | Kiểm tra một lần khởi chạy SDK đã ghi nhận so với owner. Bỏ `--check` để xác nhận một lần khởi chạy đã được báo nhận. |
| `omnitron sdk adopt --stack <name> --check` | Khi các ứng dụng tiêu dùng đã dừng, rà soát các tệp hiện tại. `--review <digest>` chấp nhận trạng thái đã rà soát và giữ lại lần thử chưa chắc chắn trước đó trong lịch sử. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Khôi phục hoặc chuẩn bị một quá trình chuyển đổi registry SDK đóng băng đã rà soát với các tạo phẩm khôi phục tường minh (xác minh đầy đủ ID đối tượng bên tiêu dùng SHA-1/SHA-256; ở lần chuyển đổi đầu tiên chưa có biên nhận SDK trước đó, có thể lưu giữ một bản vá `@omnitron-dev/prism` đã commit chính xác để khôi phục dưới `plan.before.rollbackPatch`; đặt `OMNITRON_SDK_INSPECTION_PNPM` thành đường dẫn tuyệt đối của tệp thực thi pnpm khi kiểm tra một dự án cục bộ ngang hàng đang ghim phiên bản pnpm khác) |
| `omnitron sdk vendored` | Khôi phục các tệp lưu trữ SDK đã commit và xác minh tính toàn vẹn của tệp khóa, các tệp đã cài đặt và các gói bắc cầu |
| `omnitron sdk recover [--stack <name>]` | Khôi phục các byte SDK đã lưu giữ và các liên kết phụ thuộc mà không cần dựng lại hoặc cài đặt lại |

Mỗi lệnh đều chấp nhận `--project-dir <path>`. Lựa chọn của nhà phát triển là cục bộ trên máy.
Trình theo dõi chạy ở tiến trình tiền cảnh của `sdk dev`; việc lưu lựa chọn không
tạo ra trình theo dõi chạy nền. Hãy giữ lệnh đó tiếp tục chạy hoặc chạy lại nó sau khi thoát.

`recover` yêu cầu một quá trình chuyển đổi đã được lưu giữ với quyền sở hữu tệp đã xác minh và các ứng dụng
mã nguồn đã dừng. Với `--stack`, nó cũng kiểm tra stack cục bộ được chỉ định. Nó
từ chối ghi đè các chỉnh sửa không liên quan hoặc các đầu ra có quyền sở hữu chưa được ghi nhận
trước khi quá trình dựng hoặc cài đặt bị gián đoạn. Quá trình khôi phục chỉ phục hồi các byte và liên kết; nó
không khởi động lại ứng dụng hay chứng nhận mức độ sẵn sàng của chúng. Hãy kiểm tra `sdk status`
và trạng thái stack đã rà soát trước khi tiếp tục công việc.

Từ Omnitron 0.4.9, `sdk status` cũng xác minh các đầu vào dựng Turbo hiện tại,
trình tạo Node gốc và các digest đầu ra. Nó chỉ báo cáo bản dựng hiện hành
khi chúng khớp với điểm kiểm tra bản dựng đã lưu. Mã nguồn hoặc phần phụ thuộc bị thay đổi, một
bản dựng chưa hoàn chỉnh hoặc điểm kiểm tra cũ hơn sẽ yêu cầu `sdk dev` dựng lại; việc kiểm tra
không bao giờ cài đặt, dựng hoặc khởi động lại ứng dụng.

Đối với một stack đang chạy bản cài đặt registry SDK đã được xác nhận, `sdk status --stack`
cũng xác minh các thế hệ ứng dụng mới được tạo ra bởi chuỗi các bản cập nhật runtime
`local-sync` đã được chấp nhận (sử dụng đường cơ sở chỉ đọc `registrySdk`
được gắn bởi `runtime update prepare` khi một `registeredPath` được liên kết phân giải tới
`root` vật lý của nó và các thế hệ đang phục vụ, ID owner, ID dừng được lưu giữ và
danh mục kiểm kê khớp nhau xuyên suốt các bước prepare, admit, restore và accept). `registrySdk` chỉ là
bằng chứng đường cơ sở cho `sdk status --stack` — nó không bao giờ làm thay đổi các biên nhận
cài đặt hay cấp phép cho việc chọn SDK, khôi phục, đối soát hoặc di trú, và
không thể được cấp bởi một kế hoạch bị hủy bỏ, khôi phục ngược, dừng/khởi động thông thường,
`preservationRenewal` hoặc checkout đã thay đổi. Trong quá trình lưu giữ SDK, các dòng tiến trình
báo cáo số tệp thông thường, liên kết tượng trưng và MiB logic đã hoàn thành tối đa một lần
mỗi 2 giây (và một lần tại bước `verify`).

Việc theo dõi SDK sử dụng Xec Loader để quan sát hệ thống tệp. Từ Omnitron 0.4.9, các thư mục được theo dõi và các tệp dùng chung tuân theo đồ thị tác vụ Turbo; các đầu vào Turbo quyết định liệu một thay đổi có yêu cầu dựng lại hay không. Hãy khai báo các đầu vào dựng trong Turbo, bao gồm các trình sinh mã và cấu hình dùng chung. Các thư mục gốc theo dõi không được hỗ trợ hoặc không giới hạn sẽ tạo ra một lỗi tường minh. Các thao tác lưu nguyên tử được phát hiện, các thay đổi được gộp lại, và các chỉnh sửa thực hiện trong khi đang dựng sẽ được xử lý sau đó. Đầu ra được sinh ra và các phần phụ thuộc được cài đặt không kích hoạt vòng lặp dựng lại. Việc hủy bỏ sẽ đóng các trình theo dõi và đợi bản dựng đang chạy ổn định hoàn tất.
Xem [phát triển SDK cục bộ và triển khai registry](./releases.md#local-sdk-development-and-registry-deployments).

## Quản lý dự án {#project-management}

Một *dự án* là một repository có nhiều stack được đặt tên. Đăng ký repository
một lần; các cấu hình ở thư mục con sẽ đóng góp các stack cho owner đó. Xem
[dự án và stack](./projects.md) để biết cách kết hợp và hợp nhất an toàn.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron project add <name> <path>` | Đăng ký một repository một lần |
| `omnitron project configuration list <project>` | Liệt kê các nguồn cấu hình thuộc quyền sở hữu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Nhập mọi stack nguồn; tùy chọn `--registration` giữ nguyên không gian tên cũ hơn |
| `omnitron project configuration detach <project> <name>` | Khôi phục một nguồn đã nhập thành một bản đăng ký độc lập mà không cần khởi động lại các ứng dụng |
| `omnitron project topology` (dự án tùy chọn, `--stack <name>`) | Các phần phụ thuộc đã cấu hình và cảnh báo độ bao phủ; hỗ trợ `--json` toàn cục |
| `omnitron project list` (bí danh `proj list`) | Liệt kê các dự án đã đăng ký |
| `omnitron project remove <name>` | Hủy đăng ký (không xóa tệp) |
| `omnitron project scan` | Quét quá trình khởi tạo ứng dụng và báo cáo các yêu cầu hạ tầng của chúng |

Bí danh: `omnitron proj` hoạt động tương tự như `omnitron project`.

## Quản lý stack {#stack-management}

Một *stack* là một môi trường được đặt tên trong một dự án (các giá trị thường gặp: `dev`, `staging`, `prod`). Các stack giới hạn phạm vi triển khai và hạ tầng cho một tập con các ứng dụng của dự án.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron stack list [-p project]` (bí danh `stacks list`) | Tất cả các stack trên mọi dự án (lọc bằng `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tạo một stack mới (`-t, --type local\|remote\|cluster`, mặc định `local`; `-a, --apps` các tên phân tách bằng dấu phẩy hoặc `all`, mặc định `all`) |
| `omnitron stack delete <project> <stack>` | Xóa một stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Trạng thái từng ứng dụng trong stack (và tùy chọn chờ xác nhận triển khai từ xa) |
| `omnitron stack progress <project> [stack]` | Quan sát truyền tải từ xa mới nhất theo từng stack, node và ứng dụng, bao gồm ID thao tác và ID bản phát hành nếu có |
| `omnitron stack diagnose <project> <stack>` | Kiểm tra điều kiện tiên quyết ở chế độ chỉ đọc và các thay đổi dự kiến trước khi khởi chạy |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Xem trước hoặc xác nhận của quản trị viên đối với [các quan sát container được bảo toàn](#revalidate-local) (`--checkout-restart` bắc cầu cho một backend cục bộ trước đó có từ trước cơ chế khôi phục khởi động lại gateway của checkout). Giữ nguyên trạng thái dừng hoặc đang chạy của các ứng dụng như hiện tại. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Xem trước hoặc xác nhận của quản trị viên cho một lần [tải lại Lua gateway cục bộ](#reload-local-gateway) trên một stack working-tree cục bộ đang chạy với các container được bảo toàn (`--revalidate` kiểm tra sau khi khởi động lại Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Xem xét thay đổi gateway cục bộ sau lần khởi động nguội mà không khởi chạy các ứng dụng.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Tải một bản phát hành còn thiếu từ kho lưu trữ đã cấu hình, kiểm tra điều kiện tiếp nhận của đích và chuẩn bị sẵn các gói lưu trữ trên một stack cục bộ hoặc từ xa |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Khởi chạy stack. Một bản phát hành được chỉ định tường minh sẽ trở thành lựa chọn cục bộ bền vững. Các lần khởi chạy sau sẽ tái sử dụng lựa chọn đó. Với `--infrastructure preserve`, `--add-application` / `--return-expansion` áp dụng hoặc hoàn tác việc mở rộng một ứng dụng đơn lẻ. |
| `omnitron stack start <project> <stack> --working-tree` | Khởi chạy một stack cục bộ đang dừng từ mã nguồn đã đăng ký của nó và xóa lựa chọn bản phát hành. Các stack chỉ chạy bản phát hành từ chối tùy chọn này. |
| `omnitron stack resume <project> <stack>` | Tiếp tục chạy bản phát hành được giữ lại trên các node trong một lần dừng cụm đã được xác nhận. Các kết quả một phần và chưa được xác nhận sẽ thoát với mã khác 0. Kiểm tra từng node trong đầu ra `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Kiểm tra mọi đích bằng `--dry-run`. Mặc định sẽ dừng các ứng dụng và container nhưng giữ lại các volume. Thêm `--keep-infrastructure` để dừng các ứng dụng trong khi bảo toàn các container và quyền sở hữu. Sử dụng cùng chế độ và digest đó khi thực thi. |
| `omnitron stack runtime <project> <stack>` | Hiển thị chi tiết runtime (container, cổng) |

Một lần dừng bảo trì chỉ dừng ứng dụng cũng vô hiệu hóa việc tự động tiếp tục ứng dụng và bảo toàn bản phát hành đã chọn. Việc khởi động lại backend hoặc owner sẽ không khởi chạy lại stack; hãy dùng lệnh `stack start` tường minh. Cả hai chế độ dừng đều dùng chung quyền hạn, bước xem xét, hàng rào thực thi và biên nhận theo từng node. Một node từ xa kế thừa không thể xác nhận việc giữ lại sẽ chặn bước chuẩn bị thay vì nhận cơ chế dự phòng mang tính phá hủy. Xem [các lần dừng stack đã xác nhận](./projects.md#confirmed-stack-stops).

### Sau khi khởi động lại Docker cục bộ {#revalidate-local}

Nếu các container đó khỏe mạnh trở lại nhưng thế hệ được quan sát (observed generation) của chúng đã thay đổi, quản trị viên có thể xem xét bằng chứng trên backend đang chạy. Thao tác này yêu cầu một stack cục bộ đã đăng ký sở hữu hạ tầng của riêng nó, một cấp phát được giữ lại và một phê duyệt khởi động bảo toàn hiện có.

```bash
omnitron --json stack revalidate sample dev
```

So sánh dự án, stack, các ID container và những thay đổi trong bản xem trước. Kiểm tra `data.launch` trước khi quyết định có xác nhận hay không.

| Điều gì đã thay đổi? | `data.launch` | Tác dụng của việc xác nhận |
| --- | --- | --- |
| Phê duyệt vẫn khớp | `unchanged` | Phê duyệt khởi chạy đã lưu vẫn còn hiệu lực. |
| Chỉ quan sát gốc (native observation) khác đi | `renew` | Omnitron gia hạn phê duyệt bằng quan sát đó. |
| Không thể tái tạo lần khởi chạy trước đó từ bằng chứng mới | `separate-review-required` | Hệ thống giám sát nhận quan sát mới. Lần khởi chạy đã lưu được giữ nguyên. |

Nếu quá trình khởi động cần được xem xét riêng, hãy kiểm tra bằng `omnitron stack start sample dev --infrastructure preserve --dry-run`.

Để xác nhận, hãy truyền chính xác `data.digest` vào `omnitron stack revalidate sample dev --review <digest>`. Lệnh này sẽ kiểm tra lại các container. Một container thay thế hoặc việc thay đổi owner, cấu hình hay ràng buộc ingress sẽ chặn quá trình xác nhận. Không có bước nào trong số này khởi chạy ứng dụng, cấp phát container, chọn bản phát hành hay chạy migration.

### Tải lại module Lua của gateway cục bộ {#reload-local-gateway}

Trên một stack working-tree cục bộ đang chạy, được sở hữu độc lập với một container gateway được bảo toàn, quản trị viên có thể xem xét và tải lại một tệp `lua/*.lua` hiện có duy nhất (chế độ `0644`) đã thay đổi giữa hai Git commit 40 ký tự phân biệt mà không cần dừng ứng dụng hay thay thế container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Bước xem trước đọc cả hai commit từ các đối tượng Git cục bộ, xác minh rằng HEAD, chỉ mục Git và các tệp đang được mount trực tiếp khớp với `--to`, kiểm tra hợp lệ bốn mount chỉ đọc của gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`), và trả về `operation: "reload"` (hoặc `"adopt"` khi một lần tải lại đã xác nhận trước đó chỉ đang chờ đối soát từ bộ giám sát) cùng với một `digest` SHA-256 dài 64 ký tự. Xác nhận bằng `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Thao tác tải lại kiểm thử cấu hình OpenResty, ghi một biên nhận ý định riêng tư tại `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, gửi một tín hiệu `HUP`, chờ các worker thay thế dưới cùng tiến trình master và chỉ gia hạn phê duyệt khởi chạy đã lưu khi `launch` là `renew`. Nếu gói xác nhận RPC bị mất trong quá trình xác nhận, CLI sẽ thoát với mã khác 0 kèm `outcome: "unknown"` và không tự động thử lại; hãy kiểm tra stack và xem trước lại trước khi thực hiện hành động khác.

Đối với một stack cục bộ đang bị vô hiệu hóa, hãy dùng `--retained-stop <uuid>` cùng với lần dừng `--keep-infrastructure` hiện tại đã hoàn tất (một lần dừng gateway nguội khi không có bộ giám sát hạ tầng nào đang hoạt động sẽ đặt `coldGateway: true` trong `stack stop --keep-infrastructure --dry-run` và yêu cầu xác nhận kiểm kê độc lập cùng `--review <digest>` tường minh, ghi lại `retainedGatewaySha256`). `--revalidate` và `--retained-stop` loại trừ lẫn nhau, và `--retained-stop` phải là một UUID v4 chữ thường. Hãy kiểm tra mọi ID container được giữ lại, thời gian khởi chạy và mã băm Lua. Giữ nguyên các commit và UUID dừng khi thêm `--review <digest>`. Bản xem trước và bước xác nhận báo cáo `savedStart: null` và `launch: "separate-review-required"`. Các ứng dụng vẫn ở trạng thái dừng. Biên nhận gateway không cấp quyền cho SDK, sao lưu hay database migration.

### Khởi động lại với hạ tầng được bảo toàn {#restart-with-preserved-infrastructure}

Đối với một bản phát hành được giữ lại, hãy kiểm tra lần khởi chạy bảo toàn trước khi thực thi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Sau lần dừng đã được xem xét, hãy dùng digest trả về cho chính xác lần khởi chạy đó:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Lần khởi chạy bảo toàn kiểm tra lại điều kiện tiếp nhận bản phát hành và bằng chứng hạ tầng gốc. Nó bỏ qua bước cấp phát, thiết lập, migration, tải lên tài nguyên tĩnh và cấp phát môi trường; bất kỳ sự không khớp nào cũng sẽ từ chối khởi chạy. Việc thay đổi runtime hoặc đường dẫn cài đặt có thể làm mất hiệu lực của digest trước đó, đòi hỏi phải xem xét lại từ đầu.

`stack stop --keep-infrastructure` lựa chọn bền vững chính sách bảo toàn. Một lần khởi chạy thông thường hoặc tự động khởi chạy không thể âm thầm thay thế nó bằng bước đối soát. Tùy chọn tường minh `--infrastructure reconcile` là một thao tác cấp phát, thiết lập và migration được xem xét riêng biệt. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership) để biết ranh giới trách nhiệm.

Trước lần khởi chạy đầu tiên hoặc sau khi thay đổi một môi trường:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Báo cáo tương tự cũng xuất hiện trong mục **Stacks → Diagnose** trên Console. Dữ liệu JSON bao gồm `checkedAt`, `durationMs`, `status`, các mục `checks` có cấu trúc và phạm vi `deferred` tường minh. Mã thoát `0` có nghĩa là các kiểm tra điều kiện tiên quyết đã đạt, có thể kèm theo các thao tác tạo mới/tải xuống dự kiến; `1` có nghĩa là đã phát hiện yếu tố cản trở; `2` có nghĩa là bằng chứng chưa đầy đủ hoặc yêu cầu thất bại. Một lần kiểm tra điều kiện tiên quyết thành công không chứng nhận cho database migration hay quá trình khởi động ứng dụng. Không có thao tác cấp phát hay migration nào được thực hiện.

Các kiểm tra Docker cục bộ bao gồm quyền sở hữu container đã khai báo, thay đổi đặc tả, tình trạng hoạt động, tính khả dụng của image và named volume, bind mount và xung đột cổng trên host. Các kiểm tra máy chủ đích từ xa vẫn được đánh dấu tường minh là chưa đầy đủ; `infra inspect` và `node check` cung cấp bằng chứng bổ sung. Cấu hình dự án là cấu hình mà daemon đã nạp; hãy nạp lại nó sau khi chỉnh sửa các tệp cấu hình dự án.

### Di chuyển một stack đã dừng sang một node đã được xem xét {#move-a-stopped-stack}

| Lệnh | Điều mà lệnh thiết lập |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Thu thập các khai báo triển khai khả chuyển trên máy build đủ điều kiện. |
| `omnitron stack review-host-bindings <project> <stack>` | Đọc cấu hình host công khai và các digest đơn vị cho bản phát hành và máy nhận. |
| `omnitron host-config attest <profile>` và `omnitron host-config receive <ticket>` | Chứng thực một cấu hình riêng tư đã cài đặt và cấp quyền cài đặt thụ động ngắn hạn trên máy nhận Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Cài đặt các cấu hình host đã xem xét bằng ticket của máy nhận. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Kiểm tra các subaddress Monero mainnet đã cấp phát đối chiếu với một ví bằng các dấu vân tay có salt được đọc từ đầu vào chuẩn. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Xem xét bản phát hành và máy nhận của một stack đã dừng. Việc truyền digest trả về vào `--review` sẽ ghi nhận vị trí đặt đó (xác nhận khởi chạy bằng `stack confirm-start --journal-run <ids...>`). |

Quyết định đặt vị trí xác định đích đến. Hãy xác minh tình trạng runtime và dữ liệu ứng dụng sau khi khởi chạy. [Vòng đời bản phát hành](./releases.md)

## Vòng đời ứng dụng {#app-lifecycle}

`omnitron watch` điều khiển việc theo dõi mã nguồn cho một ứng dụng. Dùng `omnitron watch status <app>` để kiểm tra thông tin đăng ký của nó (in ra `Source build <state> · attempt <N> · accepted <N|none>` khi có), `omnitron watch suspend <app>` để tạm giữ trong khi tiến trình vẫn chạy, và `omnitron watch resume <app> <receipt>` để khôi phục thông tin đăng ký đó cho các thay đổi về sau.

Các lệnh này nhận tham số `[app]`. Khi không chỉ định ứng dụng, chúng tác động lên **tất cả** ứng dụng được quản lý.

`start`, `stop` và `restart` chỉ xuất đầu ra dạng văn bản và từ chối `--json` cũng như `OMNITRON_OUTPUT=json` trước khi bắt đầu hành động. Dùng `omnitron list --json` để quan sát trạng thái ứng dụng kết quả dưới dạng có cấu trúc.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron start [app]` | Khởi chạy một ứng dụng theo tên thông qua daemon đang chạy. Lệnh khởi chạy trên toàn đội máy (fleet) cũng có thể khởi động một daemon đang dừng. |
| `omnitron stop [app] [-f]` | Dừng các ứng dụng đã chọn. Truyền `--force` để yêu cầu dừng cưỡng bức. |
| `omnitron restart [app]` | Dừng + khởi chạy lại |
| `omnitron reload [app]` | Tải lại tuần tự các tiến trình con được giám sát cho một ứng dụng bootstrap theo tên, dừng lại ngay khi tiến trình con đầu tiên lỗi, thay đổi định danh hoặc quá thời gian kiểm tra sức khỏe 30 giây. Các ứng dụng classic sẽ khởi động lại (restart). Lệnh hàng loạt hiện tại thực hiện khởi động lại toàn bộ. |

Dùng tên ứng dụng đầy đủ như `omnitron start project/test/api` hoặc `omnitron stop project/test/api` để giới hạn yêu cầu trong một nhóm tiến trình. Một ứng dụng đang tồn tại sẽ sử dụng định nghĩa khởi chạy đã đăng ký của nó, kể cả sau khi tải lại dự án. Một tên ngắn được dùng chung bởi hai stack sẽ yêu cầu người vận hành chọn tên đầy đủ. Khi thiếu handle đã đăng ký, start và restart chấp nhận khai báo từ project và stack tương ứng. Nếu lệnh start theo tên không thể kết nối tới daemon, lệnh sẽ thoát với lỗi. Việc khởi động daemon bằng `omnitron up` cũng có thể khởi chạy các stack đã cấu hình của nó. Dùng `omnitron stop all` để áp dụng cho mọi ứng dụng được quản lý. Các thao tác này đòi hỏi daemon phải phản hồi. Luôn xác nhận trạng thái ứng dụng quan sát được bằng `omnitron list --json` sau khi nhận thông báo daemon không khả dụng hoặc mất kết nối thay vì thử lại một cách mù quáng. Dùng `omnitron down` để tắt daemon một cách tường minh.

Một lệnh `stop` theo tên điều khiển nhóm tiến trình hiện tại; nó **không** lưu bền vững việc loại trừ ứng dụng trong một stack đang bật. Một lần khởi chạy stack sau đó hoặc khôi phục khi khởi động hệ thống có thể chạy lại ứng dụng đó. Không dùng biên nhận dừng thành công làm đảm bảo rằng một cổng hoặc định danh workload sẽ vẫn khả dụng cho tiến trình thay thế. `stack stop` ghi nhận ý định bền vững cho **toàn bộ stack**; nó không thay thế cho việc loại trừ một ứng dụng trong khi các ứng dụng cùng cấp vẫn hoạt động. [Hợp đồng owner theo phạm vi](./backend-handoff.md#owner-compatibility) cung cấp rào chắn ở tầng thấp hơn, nhưng vòng đời công khai theo từng ứng dụng hiện chưa cung cấp đảm bảo đó.

## Thông tin {#information}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron list` (bí danh `ls`) | Một hàng cho mỗi ứng dụng, sau đó một hàng cho mỗi tiến trình trong topology |
| `omnitron status` | Tổng quan toàn daemon (ứng dụng, thời gian hoạt động, leader, hạ tầng) |
| `omnitron config [--json]` | In cấu hình hệ sinh thái đã phân giải |
| `omnitron init [--force]` | Ghi cấu hình khởi tạo mẫu vào thư mục hiện tại. Việc ghi đè cấu hình hiện có yêu cầu xác nhận hoặc chỉ định tường minh `--force`. |
| `omnitron init --existing --check` | Xem trước các khai báo framework và cấu hình cho một gói hoặc workspace hiện có. |
| `omnitron init --existing` | Ghi cấu hình ứng dụng và stack trống để đăng ký. |

Hủy lời nhắc ghi đè bằng Ctrl+C sẽ giữ nguyên cấu hình hiện có và thoát với mã trạng thái `130`. Việc thay thế không tương tác đòi hỏi `--force`. Từ Omnitron 0.4.15, `--automation`, `--database` và `--service` chọn các năng lực độc lập cho một [khởi tạo mẫu dự án](./projects.md#choose-a-project) mới. Đối với các workspace hiện có, hãy làm theo [hướng dẫn đăng ký](./projects.md#bring-an-existing-project).

**Đọc các hàng con của `omnitron list`.** Mỗi hàng thụt lề là một mục trong topology tiến trình của ứng dụng, và hai cột của nó thể hiện điều mà một con số đơn lẻ không thể diễn tả.

Một mục pool — tức mục khai báo `instances > 1` — chạy nhiều tiến trình và hàng đó in ra một trong các pid của chúng, vì vậy nó cũng in ra số lượng worker đang hoạt động: `transform (worker) ×2`. Khi số lượng đó bị lệch so với những gì topology khai báo, nó hiển thị là `×1/2` màu vàng; `doctor` cũng báo cáo cùng độ lệch này như một phát hiện.

`RST` hiển thị `-`, chứ không phải `0`, khi không có gì đếm số lần khởi động lại của hàng đó. Bộ giám sát giữ bộ đếm khởi động lại cho từng tiến trình con, và một pool không phải là tiến trình con của bộ giám sát, nên đối với hàng pool câu trả lời trung thực là nó không được theo dõi. Giá trị `0` sẽ khiến "chưa từng khởi động lại" và "không được đếm" trông giống hệt nhau.

`UPTIME` là thời gian hoạt động của tiến trình có pid được in trên hàng đó — không phải của ứng dụng. Một tiến trình con vừa khởi động lại một giờ trước thuộc một ứng dụng đã chạy suốt một tuần sẽ hiển thị một giờ.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Lệnh này sử dụng cùng các bộ thu thập có giới hạn như mục **System** trên Console. Một node theo tên được truy vấn qua mạng lưới (mesh) đã xác thực. JSON bao gồm mục tiêu, thời gian thu thập, mức độ đầy đủ và toàn bộ ảnh chụp (snapshot). Kiểm tra `snapshot.unanswered` để xem lỗi của từng bộ thu thập. Mã thoát 1 cho biết số liệu không khả dụng, đã cũ hoặc chỉ thu thập được một phần, hoặc đồng hồ máy chủ chạy nhanh quá mức. JSON vẫn chứa mọi phép đo thành công.

Một lần khởi chạy stack cũng xuất kết quả của nó ở dạng JSON. `outcome: "confirmed"` đòi hỏi một stack đang chạy, mọi ứng dụng được báo cáo đều trực tuyến và không thiếu hạ tầng hoặc node nào. Phản hồi một phần sẽ bao gồm các tài nguyên bị ảnh hưởng và đặt mã thoát 1. Hết thời gian chờ truyền tải (transport timeout) khiến kết quả chưa được xác nhận. Hãy kiểm tra stack và lịch sử triển khai trước khi lặp lại yêu cầu.

## Giám sát {#monitoring}

Chế độ thường trú (resident mode) sử dụng các dịch vụ owner và backend guardian độc lập. Xem [thay thế backend](./backend-handoff.md#independent-os-supervision) để biết cách chuẩn bị, khôi phục sau sự cố, phạm vi hệ thống và ranh giới lỗi của owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Theo dõi log theo thời gian thực. Bỏ trống `[app]` để đọc log của chính daemon.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `-f, --follow` | Truyền phát các mục log mới |
| `-n, --lines <N>` | Hiển thị N mục gần nhất (mặc định `50`) |
| `-l, --level <lvl>` | Mức độ nghiêm trọng tối thiểu cho `trace`, `debug`, `info`, `warn`, `error` hoặc `fatal`. Dùng `unknown` hoặc một mức do ứng dụng định nghĩa để khớp chính xác. |
| `-g, --grep <pattern>` | Lọc theo biểu thức chính quy trên nội dung thông điệp |
| `--file` | Đọc từ các tệp log (tự động dự phòng khi daemon ngoại tuyến) |
| `--status` | Hiển thị trạng thái thu thập cục bộ, hàng đợi bền vững và ghi nhận vào cơ sở dữ liệu |
| `--node <name-or-id>` | Đọc các bản ghi đã sao chép từ một node từ xa đã đăng ký; không bao giờ dự phòng về tệp cục bộ |

Dùng handle ứng dụng đầy đủ để chẩn đoán môi trường production:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` phân giải tên node hoặc tiền tố ID duy nhất thông qua registry và sử dụng cùng hợp đồng `OmnitronLogs.streamLogs` như Console. `--node` và `--file` loại trừ lẫn nhau. Bỏ qua `--node` để chọn máy cục bộ. Đầu ra JSON ghi lại nguồn và node; kết quả rỗng không chứng minh rằng không có yêu cầu nào xảy ra.

### `omnitron monit` {#omnitron-monit}

Bảng điều khiển terminal tương tác hiển thị trạng thái trực tiếp theo từng tiến trình, CPU, bộ nhớ RSS và số lần khởi động lại. Nhấn `q` để thoát; từ chối `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Báo cáo sức khỏe tổng hợp của daemon và ứng dụng từ các chỉ báo `titan-health`. Bỏ trống `[app]` để xem tóm tắt toàn daemon; hỗ trợ `--json` và thoát với mã khác 0 khi trạng thái tổng thể bị suy giảm (degraded) hoặc không khỏe mạnh (unhealthy).

### `omnitron metrics [app]` {#omnitron-metrics-app}

Ảnh chụp nhanh hiện tại về CPU, bộ nhớ, độ trễ, bộ đếm RPC và xác nhận lưu trữ chỉ số (`storage.status`). Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--local-postgres-waits` | Kiểm tra tổng hợp thời gian chờ (waits), bộ đếm bảng, `databaseBytes` toàn cơ sở dữ liệu, kích thước relation (`metrics_samples`, `logs`, `sync_ingested`) và kích thước/lượt quét chỉ mục của `metrics_samples` bằng hồ sơ PostgreSQL của control-plane cục bộ |

### `omnitron telemetry reset` {#telemetry-reset}

Quản trị viên có thể đặt lại riêng rẽ chỉ số (metrics) và log vận hành trong CLI hoặc Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Quản trị viên có thể xem trước kích thước của phần lịch sử đã chọn bằng `--dry-run` (mặc định). `--scope` chấp nhận `metrics`, `logs` hoặc `both`. `--review` và `--receipt` yêu cầu một UUID v4 chữ thường và không thể kết hợp với nhau hoặc với `--dry-run`; các cờ `--scope`, `--review` hoặc `--receipt` bị trùng lặp và các tham số vị trí dư thừa sẽ bị từ chối. Thao tác đặt lại sẽ xóa vĩnh viễn phần lịch sử đó của tất cả ứng dụng trong cơ sở dữ liệu PostgreSQL của controller (`public.metrics_samples` và/hoặc `public.logs`), bao gồm các bản sao đã đồng bộ hóa. Bản ghi kiểm toán (audit), biên nhận đồng bộ, tệp log, bản sao lưu và cơ sở dữ liệu từ xa vẫn còn nguyên vẹn. Các mục đang nằm trong hàng đợi hoặc mục mới có thể xuất hiện sau khi đặt lại.

Xác nhận một lần bằng `--review <uuid>` trong cùng phiên và phạm vi trong vòng hai phút. Lỗi xác thực trước khi bắt đầu sẽ báo cáo `outcome: "not-started"`. Nếu phản hồi xác nhận bị mất, CLI thoát với mã trạng thái `1` và trả về `{ scope, outcome: "unknown", receiptCommand }`; hãy kiểm tra `--receipt <uuid>` với cùng phạm vi thay vì lặp lại thao tác đặt lại.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Kiểm tra sức khỏe do ứng dụng báo cáo, trạng thái sẵn sàng (readiness) đã khai báo và tính khả dụng HTTP/TCP. Một tiến trình đang sống hoặc mã HTTP 200 không thể ghi đè một kiểm tra ứng dụng thất bại. Khi không có tên ứng dụng, lệnh sẽ bao gồm mọi ứng dụng cục bộ và hạ tầng stack đã khai báo.

Dùng `omnitron --json health-check [app]` để nhận cùng báo cáo có cấu trúc đó. Cả hai chế độ cho người đọc và JSON đều thoát với mã trạng thái 1 khi bất kỳ kiểm tra nào bị suy giảm hoặc không khỏe mạnh; đầu ra JSON giữ nguyên từng kiểm tra riêng lẻ và lý do của chúng.

### `omnitron discover` {#omnitron-discover}

Quét các container Docker cục bộ và các máy chủ SSH đã đăng ký thông qua `OmnitronDiscovery.scanAll` để phát hiện các tiến trình và container do Omnitron quản lý nhưng chưa được theo dõi trong registry. Hữu ích khi tiếp nhận một đội máy (fleet) hiện có.

## Mở rộng quy mô {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Thay đổi kích thước của một process pool đã khai báo trong một ứng dụng bootstrap đang chạy. Tên tiến trình là bắt buộc; các ứng dụng classic và tiến trình singleton không thể thay đổi kích thước. Số lượng phải là một số nguyên an toàn dương. Một pool cố định chấp nhận từ 1 đến giá trị `maxInstances` đã cấu hình (hoặc kích thước đã khai báo khi không cấu hình mức tối đa). Một pool tự động giữ nguyên kích thước ban đầu đã khai báo làm mức tối thiểu và sử dụng mức tối đa đã cấu hình, hoặc gấp bốn lần kích thước ban đầu khi bỏ trống.

Thao tác này thay đổi tập thành viên tại thời điểm chạy cho đến khi khởi động lại. Nó không ghi đè cấu hình ứng dụng; việc khởi động lại sẽ khôi phục kích thước đã khai báo, và chế độ tự động mở rộng quy mô vẫn hoạt động. Kết quả báo cáo số lượng quan sát được của pool đã chọn. Đối với các agent, `omnitron --json scale <app> <count> --process <name>` trả về yêu cầu, kết quả quan sát và `lifetime: "until-restart"`. Nếu một yêu cầu đã gửi bị hết thời gian chờ hoặc không rõ kết quả, hãy kiểm tra pool đó trước khi thử lại.

Owner phải công bố năng lực `processPoolResize@1`. Một owner cũ hơn sẽ từ chối yêu cầu mà không làm thay đổi ứng dụng. Chỉ cập nhật riêng backend sẽ không thêm năng lực này vào một owner đang chạy.

## Chẩn đoán {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Kiểm tra toàn bộ bản cài đặt trong một lượt, báo cáo các sự cố kèm bằng chứng nhận diện và lệnh khắc phục tương ứng.

Lệnh này đọc trực tiếp từ cơ sở dữ liệu thay vì thông qua daemon, bởi vì một daemon bị thiếu schema vẫn có thể trả lời các RPC bình thường.

**Nội dung kiểm tra.** Mỗi `id` của phát hiện đều bắt đầu bằng tên lĩnh vực phát sinh, do đó bảng sau chính là danh sách được sử dụng trong kết quả đầu ra:

| Lĩnh vực | Nội dung kiểm tra |
| -------- | ----------------- |
| `daemon` | Liệu daemon có phản hồi không, tốc độ phản hồi ra sao, gần đây có khởi động lại không và có đang tổng hợp metrics không |
| `app` | Các ứng dụng được quản lý cùng tiến trình con của chúng, và đối chiếu cổng chúng khai báo với cổng thực tế đang phản hồi |
| `disk` | Dung lượng trống trên hệ thống tệp của instance và tình trạng Linux RAID hoặc NVMe. [Kiểm tra cảnh báo lưu trữ](./diagnostics.md#host-storage-health). |
| `infra` | Các container hạ tầng, độ mới của probe gốc (`infra.health-probe`), biên dung lượng lưu trữ/MinIO và phạm vi áp dụng chính sách tác vụ (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), các cổng đã publish, và các container bị tách khỏi stack |
| `db` | Khả năng kết nối, các bảng mà daemon cần, các migration đang chờ, và kích thước/mức phình bảng trên `public.logs` và `public.metrics_samples` (bao gồm tuổi của dòng dữ liệu cũ nhất và hướng dẫn chạy thử `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Mã nguồn mới hơn kết quả build của nó, mã nguồn chưa từng được build, và daemon cũ hơn bản build mà nó đang chạy |
| `webapp` | Liệu console có đang được phục vụ hay không và proxy của nó có kết nối tới được daemon không |
| `logs` | Một thông điệp chiếm phần lớn lỗi trong ngày; sự lặp lại chiếm ưu thế dù không có thông điệp đơn lẻ nào nổi bật; các dòng bị lưu hai lần; một thao tác bị thử lại không giới hạn |
| `alerts` | Các quy tắc cảnh báo đang bật nhưng biểu thức của chúng không bao giờ có thể kích hoạt |
| `metrics` | Liệu có bất kỳ chỉ số CPU hoặc bộ nhớ nào đang được gửi về hay không |
| `project` | Cấu hình của từng dự án đã đăng ký, được đọc trực tiếp từ tệp thay vì từ daemon |
| `auth` | Các phương thức RPC nào trả lời mà không cần thông tin xác thực, và liệu daemon có thể truy cập từ bên ngoài host này không |
| `doctor` | Một bước kiểm tra tự gặp lỗi trong quá trình chạy, đảm bảo không có khoảng trống kiểm tra nào bị bỏ qua âm thầm |

| Tùy chọn | Tác dụng |
| -------- | -------- |
| `--json` | Đầu ra dạng máy đọc được (xem bên dưới) |
| `--volumes-only` | Kiểm tra các volume đang gắn theo yêu cầu (nhóm theo socket fingerprint, thiết bị và ID hệ thống tệp, phát hiện `capacityVaries`) |
| `--compare-volumes <file>` | So sánh các quan sát volume đang gắn hiện tại với một bản chụp JSON `--volumes-only` đã lưu |
| `--storage-job <file>` | Kiểm tra một tệp JSON `StorageJobPolicy` cục bộ (`<= 128 KiB`, thuộc sở hữu của bên gọi, không có liên kết hay quyền ghi cho group/world; loại trừ lẫn nhau với `--compare-volumes`) đối chiếu với `OmnitronInfra.observeStorage()` mà không giữ chỗ dung lượng hay xác minh ghi (`data.jobCoverage`, `writeVerified: false`, phát hiện `infra.storage-job` khi phạm vi bao phủ chưa đầy đủ) |

Mã thoát là `1` khi bất kỳ phát hiện nào có mức độ nghiêm trọng `error`, nên có thể dùng làm cổng kiểm tra trong CI.

**Ý nghĩa của "no problems found".** Một bước kiểm tra không thể chạy sẽ được báo cáo tách biệt với bước kiểm tra đã chạy và không phát hiện vấn đề gì:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Một cơ sở dữ liệu không thể kết nối khiến năm bước kiểm tra không thể chạy theo, còn một daemon không phản hồi làm bảy bước bị ảnh hưởng. Nếu không có phần đó, một khoảng trống kiểm tra âm thầm và một kết quả sạch sẽ được in ra giống hệt nhau, khiến người vận hành đi theo hai hướng hoàn toàn trái ngược.

Với `--json`, sự phân biệt tương tự được thể hiện bằng hai trường:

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

`ok` nghĩa là "không phát hiện lỗi nào"; `complete` nghĩa là "mọi thứ đều đã được kiểm tra". Một cổng kiểm tra chỉ đọc `ok` không thể phân biệt được một bản cài đặt khỏe mạnh với một bản cài đặt chưa được kiểm tra.

Các phát hiện mang một `id` ổn định — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable`, v.v. Một mục `skipped` nêu rõ `id` mà bước kiểm tra đó lẽ ra đã báo cáo, hoặc `prefix.*` nếu một bước kiểm tra báo cáo nhiều mục.

`project.config-unloadable` rất đáng biết trước khi bạn gặp phải: daemon sẽ từ chối khởi động với một cấu hình không thể tải được, thay vì khởi động mà không có ứng dụng nào, vì vậy phát hiện này chính là điều mà một lệnh `omnitron up` thất bại trong thư mục dự án đó sẽ báo cho bạn. Bước kiểm tra này đọc trực tiếp các tệp thay vì hỏi daemon, vì một daemon đang giữ cấu hình đã tải từ nhiều giờ trước không thể cho bạn biết tệp đó đã bị chỉnh sửa sau đó hay chưa.

### `omnitron storage roots` {#omnitron-storage-roots}

Xem trước hoặc lưu các định danh hệ thống tệp cục bộ của instance (`device` + `inode`) cho tính năng giữ chỗ lưu trữ theo lô tùy chọn trên controller (có thể khởi tạo qua `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` và `OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Thêm `--native` để nhắm trực tiếp vào host cục bộ gốc. Trên một master daemon được quản lý có cấu hình các virtual root, những root này cũng kích hoạt [bảo vệ dự phòng metrics của controller](./observability.md#virtual-host-reserve-protection). Xem [Các root lưu trữ và giữ chỗ theo lô](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Chẩn đoán chuyên sâu cho một ứng dụng — các dịch vụ được expose, phân bổ bộ nhớ chi tiết và các yêu cầu đang chờ xử lý.

| Tùy chọn | Tác dụng |
| -------- | -------- |
| `--graph` | Hiển thị đồ thị phụ thuộc DI trực tiếp thay vì bộ nhớ/dịch vụ |
| `--format <mermaid|dot|json>` | Định dạng đồ thị (mặc định `mermaid`) |
| `--focus <token>` | Giới hạn đồ thị trong một token và bao đóng phụ thuộc của nó |
| `--direction <ancestors|descendants|both>` | Hướng bao đóng (mặc định `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Gọi một phương thức RPC trên một ứng dụng được quản lý:

```bash
omnitron exec api users findById u_42
```

Các tham số sẽ được phân tích cú pháp dưới dạng JSON nếu có dạng JSON, ngược lại sẽ được xem là chuỗi.

### `omnitron env <app>` {#omnitron-env-app}

Hiển thị các biến môi trường đã phân giải cho một ứng dụng (sau khi gộp các cấu hình ghi đè ở cấp dự án, stack và từng ứng dụng) với các giá trị bí mật được che ẩn theo mặc định. Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--reveal` | Hiển thị rõ giá trị bí mật dưới dạng văn bản thuần (chỉ dành cho `admin`; gọi `OmnitronDaemon.revealEnv` và ghi lại một mục vào nhật ký kiểm toán) |

## Các daemon từ xa {#remote-daemons}

Sử dụng cùng [các bước kiểm tra vai trò và tiến trình](#check-a-running-node) cho cả nút cục bộ và nút từ xa.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Đăng ký một máy từ xa (cổng mặc định `9700`) |
| `omnitron remote remove <alias>` | Hủy đăng ký |
| `omnitron remote list` | Liệt kê các máy từ xa đã đăng ký |
| `omnitron remote status <alias\|uuid> [--health]` | Kiểm tra các vai trò đang chạy, quan sát của owner và tiến trình ứng dụng theo alias hoặc UUID nút đã đăng ký chính xác (truyền `--health` để kèm tình trạng sức khỏe hiện tại của daemon/ứng dụng với các mã lỗi giới hạn) |

## Thao tác trên fleet {#fleet-operations}

Tổng hợp trên tất cả các máy từ xa (và daemon cục bộ).

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron fleet status` | Trạng thái trên toàn fleet |
| `omnitron fleet health` | Tình trạng sức khỏe trên toàn fleet |
| `omnitron fleet metrics` | Metrics tổng hợp trên toàn fleet |
| `omnitron fleet list` | Liệt kê các thành viên trong fleet kèm độ mới của heartbeat và các revision giữ chỗ điều phối (placement-hold) đang hoạt động |
| `omnitron fleet drain <member-id> [--apply]` | Xem trước (mặc định) hoặc đặt giữ chỗ điều phối theo endpoint chính xác; các tiến trình đang chạy vẫn tiếp tục hoạt động |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Xem trước hoặc xóa giữ chỗ điều phối khi thành viên có heartbeat mới (`<= 30s`) và khớp revision |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Xem trước hoặc xóa giữ chỗ điều phối trên một thành viên ngoại tuyến và đánh dấu thành viên đó là ngoại tuyến (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Xác minh một pool tài nguyên tĩnh cục bộ đã xuất bản trước đó đối chiếu với các byte yêu cầu và biên nhận đã ghim |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Quan sát một quá trình chuyển đổi hệ thống Linux trực tiếp và bản xem trước khởi động khôi phục đã lưu mà không dừng các workload |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Điều phối hoặc kiểm tra một quá trình chuyển đổi hệ thống Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` yêu cầu `--review <sha256>` từ digest biên nhận `runtime update status --journal` đã được host chấp nhận để đối soát một bản cài đặt trực tiếp đã hoàn tất độc lập trên kế hoạch schema-5 chưa từng thực thi |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Niêm phong một bản chuẩn bị Linux trực tiếp chưa được xác nhận thông qua một operator độc lập đã xác minh mà không khởi chạy bản thay thế |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | Xem xét, áp dụng một lần hoặc quan sát việc gia hạn dùng một lần đối với lựa chọn khởi chạy stack được bảo toàn đã niêm phong thông qua một operator gia hạn độc lập |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Hoàn tất hoặc kiểm tra một bản cài đặt receiver thụ động chưa được phân giải bằng một inspector đã cài đặt độc lập |
| `omnitron fleet rollout user-enrollment <file>` | Kiểm tra chỉ đọc một trình quản lý người dùng Linux đã đăng ký trước khi xây dựng `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Đặt hoặc kiểm tra một gói lưu trữ operator của trình quản lý người dùng Linux đã được xem xét mà không kích hoạt |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Quan sát một trình quản lý người dùng Linux đã đăng ký và trả về một kế hoạch để phê duyệt riêng |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Phân phối một kế hoạch trình quản lý người dùng đã được xem xét tới người nhận đã đăng ký mà không áp dụng |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Thực thi một lần (`execute`) hoặc quan sát (`observe`) chính xác lệnh trình quản lý người dùng đã được phê duyệt |

Đối với hệ thống Linux đã đăng ký, hãy làm theo [phân phối và chuyển đổi](./cluster.md#linux-system-delivery).
Đối với tài nguyên ứng dụng, hãy xem [chuẩn bị và xuất bản qua gateway](./releases.md#prepare-gateway).

## Cluster (bầu chọn leader) {#cluster-leader-election}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron cluster status` | Thẩm quyền đã xác nhận, lý do, độ mới của lease, epoch và các thao tác giới hạn theo người nhận. Hỗ trợ `--json` |
| `omnitron cluster step-down` | Giải phóng lease hiện tại với tư cách quản trị viên |

Các thao tác cluster yêu cầu `cluster.enabled: true` trong cấu hình daemon.

## Secrets (mã hóa khi lưu trữ) {#secrets-encrypted-at-rest}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron secret set <key>` | Lưu một secret bằng đầu vào terminal ẩn hoặc stdin |
| `omnitron secret set <key> --stdin` | Đầu vào stdin tường minh dành cho tự động hóa |
| `omnitron secret get <key>` | Đọc một secret đã được giải mã |
| `omnitron secret list` | Liệt kê tất cả các khóa (ẩn giá trị) |
| `omnitron secret delete <key>` | Xóa một secret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Khởi tạo vật lý hoặc xoay vòng một cách nguyên tử `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` bên trong `0700`) từ một secret JSON trong vault `{ "user", "password" }` cho [kiểm tra trạng thái JSON-RPC có giới hạn](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` kết nối tới bộ điều khiển cục bộ đang hoạt động đã chọn, thực hiện một lượt đọc vault, xác thực `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) và các token thông tin xác thực ASCII in được (từ chối `"`, `#`, `\`, và `:` trong `user`), tuần tự hóa các tiến trình ghi đồng thời thông qua thư mục tạm `.{name}.pending` có quyền `0700`, gọi `fsync` trên tệp và thư mục cha, rồi đổi tên nguyên tử tệp `health.netrc` vào đúng vị trí. Lệnh này từ chối symlink, hardlink, tệp không được quản lý, mode/UID sai hoặc kích thước > 4096 byte; một tiến trình ghi bị gián đoạn sẽ để lại `.{name}.pending` chặn các lần đồng bộ mới cho đến khi người vận hành xác minh tiến trình đã thoát và dọn dẹp thư mục tạm. Hãy mount thư mục cha ở chế độ chỉ đọc vào container thay vì bind trực tiếp tệp.

Daemon lưu trữ một phong bì (envelope) đã mã hóa trong kho lưu trữ trạng thái SQLite của nó; tệp `~/.omnitron/secrets.enc` trước đây là nguồn di chuyển dữ liệu cũ (legacy). Một daemon đang chạy nắm quyền ghi vào vault. Một thao tác ghi RPC bị từ chối sẽ không bao giờ quay về thay đổi các tệp của nó.

Bỏ qua giá trị để nhập không hiển thị (echo) trên terminal, hoặc truyền từ một nguồn bảo mật qua stdin. Đầu vào được giới hạn ở mức 64 KiB; một ký tự xuống dòng LF hoặc CRLF cuối cùng sẽ bị loại bỏ. Đầu vào rỗng và xung đột giữa nguồn tham số vị trí/`--stdin` sẽ bị từ chối. Giá trị theo vị trí vẫn được giữ tương thích, nhưng sẽ phát ra cảnh báo vì lịch sử shell và đối số tiến trình có thể làm lộ chúng. `secret get` cố tình in ra giá trị; chỉ sử dụng khi bạn thực sự muốn có đầu ra đó.

Giữ các tham chiếu trong cấu hình dự án, ví dụ `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Các tham chiếu giúp giới hạn ứng dụng nào được nhận giá trị. Không đặt thông tin xác thực trong tệp mã nguồn, bundle frontend hoặc đối số câu lệnh. Việc mã hóa khi lưu trữ không loại bỏ nhu cầu bảo vệ passphrase của vault, các bản sao lưu trạng thái và tài khoản máy chủ.

Triển khai từ xa gửi cấu hình đã phân giải và môi trường migration thông qua kênh SSH stdin của Xec, thay vì nhúng thông tin xác thực vào đối số câu lệnh. Lease triển khai hiện có vẫn rào chắn các thao tác đó. Cấu hình node được hiện thực hóa trong các tệp riêng tư (0600) để ứng dụng có thể khởi động lại độc lập với bộ điều khiển; quản trị viên của máy chủ đó có thể đọc các tệp này. Đầu ra của migration sử dụng bộ ẩn thông tin chẩn đoán dùng chung, nhưng bản thân ứng dụng vẫn phải tránh tự in ra các giá trị secret. Các lượt migration thất bại hoặc bị gián đoạn không được tự động thử lại: hãy kiểm tra sổ cái (ledger) của chúng trước khi quyết định có chạy lại hay không.

## Triển khai {#deployment}

### Triển khai dự án — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` thực thi một pipeline triển khai đơn bước đã đăng ký (được kiểm tra đối chiếu với `OMNITRON_DEPLOYMENT_TARGET` — xem [Xác minh biên nhận triển khai](./releases.md#deployment-target)) hoặc một quy trình thay thế bản phát hành bất biến nguyên bản đã được xem xét:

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

Bạn cũng có thể triển khai hoặc khôi phục (rollback) trực tiếp một bản phát hành đã build thông qua `omnitron stack start <project> <stack> --release <id>`. Việc quay lại một bản phát hành trước sử dụng cùng quy trình đã xem xét đó với ID trước đó. Đối với stack cục bộ, xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack).

`omnitron deploy app` và `omnitron rollback` là các lệnh từ chối được giữ lại: chúng thoát với mã khác 0 mà không thay đổi ứng dụng vì đường dẫn theo từng ứng dụng trước đây của chúng không thể cài đặt một phiên bản được yêu cầu cũng như không thể khôi phục một artifact cũ hơn. Các mutation RPC tương ứng cũng từ chối trước khi thay đổi cơ sở dữ liệu hoặc tiến trình.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Build một artifact ứng dụng mà không phát hành hay khởi động nó. Để build một bản phát hành kèm theo commit mã nguồn, manifest và các gate, hãy dùng `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Hiển thị các địa chỉ onion của dịch vụ ẩn Tor cho mọi container Tor trên máy này, hoặc thu hẹp xuống một `[project]` và `[stack]` cụ thể. Hỗ trợ cờ toàn cục `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Hạ tầng {#infrastructure}

Quản lý các container hạ tầng (Postgres / Redis / MinIO / tùy chỉnh) được cấp phát theo `omnitronConfig.infrastructure` của từng ứng dụng.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron infra up` | Cấp phát và khởi động tất cả dịch vụ hạ tầng |
| `omnitron infra down` | Xóa các container thuộc sở hữu của cấu hình độc lập hiện tại và giữ nguyên các volume của chúng. Tùy chọn cũ `--volumes` bị từ chối. |
| `omnitron infra status [--stack <project>/<stack>]` (bí danh `infra ps`) | Kiểm tra máy chủ này, hoặc phân giải một stack đã đăng ký và hiển thị các container cục bộ hoặc các quan sát từ xa theo từng node. [Đọc bảng kiểm kê](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Xem log cho một hoặc tất cả dịch vụ hạ tầng |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy SQL một lần. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Với `--stack`, xem trước (`--dry-run`), thực thi (`--review` + `--request-id` sau khi dừng ứng dụng với `--keep-infrastructure`) hoặc kiểm tra (`--status`) các lượt migration thông qua chủ sở hữu stack đã đăng ký (`OmnitronProject`); thêm `--release <id> --ledger <file>` cho các lượt migration bản phát hành cục bộ đã chuẩn bị với sổ cái riêng cho từng chương trình. Khi không có `--stack` trên một hệ sinh thái độc lập, chạy các script `pnpm run migrate` của workspace theo thứ tự phụ thuộc. Xem [Di chuyển cơ sở dữ liệu](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Tạo lại các container thuộc quyền sở hữu sử dụng các volume hiện có của chúng. |

Các thay đổi hạ tầng trực tiếp yêu cầu một bản cài đặt độc lập. Đối với các dự án khai báo các stack được đặt tên, hãy sử dụng vòng đời dự án và stack để cấp phát hoặc xóa container. Một node đã ghi danh yêu cầu được chấp thuận thông qua giao thức vòng đời cụm. Các thao tác container trực tiếp xác minh quyền sở hữu và sử dụng ID Docker quan sát được trước khi xóa.

## Pipeline (tự động hóa Xec) {#pipelines-xec-automation}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron pipeline check <file>` | Kiểm tra hợp lệ một định nghĩa JSON và đồ thị phụ thuộc của nó ở chế độ ngoại tuyến |
| `omnitron pipeline list` | Liệt kê tất cả pipeline |
| `omnitron pipeline show <id>` | Kiểm tra một định nghĩa và bản sửa đổi (revision) hiện tại của nó |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tạo một định nghĩa JSON, hoặc thay thế bản sửa đổi đã xem xét của nó mà không ghi đè các chỉnh sửa đồng thời |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Lưu trữ bền vững một yêu cầu đã xem xét ổn định mà không thực thi nó |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Nhận quyền và khởi chạy một lần một yêu cầu đã chuẩn bị |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tiếp tục một checkpoint đã xem xét mà không chạy lại các công việc đã hoàn thành |
| `omnitron pipeline reconcile <runId>` | Kiểm tra biên nhận khởi chạy từ xa mà không điều phối công việc mới |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Đọc bản sửa đổi hiện tại và gửi đi để thực thi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Kiểm tra các bước, số lần thử, trạng thái, kết quả `· remote command <unconfirmed\|completed>` theo từng bước, cảnh báo công việc từ xa đối với các lượt chạy `cancelling`/`cancelled`/`interrupted`, đầu ra được lưu giữ và tùy chọn xác minh biên nhận shell |
| `omnitron pipeline cancel <runId>` | Yêu cầu hủy và chờ quá trình thực thi thuộc quyền sở hữu kết thúc (cảnh báo xác minh công việc từ xa trước khi thử lại; in ra `status` và cảnh báo về các bước `unconfirmed`; khi phản hồi RPC bị mất hoặc thất bại, đọc `getRunStatus` và phát ra `{ runId, outcome: 'unconfirmed', observedStatus }` với mã thoát `1`) |

Tất cả các phương thức RPC của pipeline đều yêu cầu quyền `admin`. Tham số là dữ liệu, không phải phép thay thế mã nguồn. Các lượt chạy thất bại, bị hủy và bị gián đoạn tạo ra mã thoát khác 0 cho lệnh status. Xem [Tự động hóa Xec](./automation.md) để biết các định nghĩa, giới hạn và hành vi khôi phục.

## Sao lưu {#backups}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron backup create [database]` | Sao lưu một cơ sở dữ liệu, hoặc toàn bộ các cơ sở dữ liệu stack được cấp phát cục bộ nếu không có đối số |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Thu thập nội dung đối tượng hiện tại của một bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Thu thập danh tính onion của một stack |
| `omnitron backup full` | Duyệt qua các cơ sở dữ liệu stack, các bucket MinIO đã khai báo, các khóa Tor và trạng thái daemon trên máy chủ này |
| `omnitron backup list` | Liệt kê các bản sao lưu cùng với ID, stack, đích và bucket của chúng |
| `omnitron backup restore <id>` | Khôi phục về nguồn gốc đã được ghi nhận |
| `omnitron backup schedule <target> <cron>` | Lập lịch cho một cơ sở dữ liệu, `all` cơ sở dữ liệu, hoặc một lượt chạy `full` |
| `omnitron backup schedules` | Hiển thị các lịch trình đã cấu hình, kết quả mới nhất và lần chạy tiếp theo |
| `omnitron backup unschedule <target>` | Xóa một lịch trình |

Để loại trừ một cơ sở dữ liệu cục bộ khỏi lượt chạy định kỳ `all` hoặc `full`, hãy cấu hình một
[loại trừ cơ sở dữ liệu theo lịch](./configuration.md#scheduled-database-exclusions)
trên daemon sở hữu lịch trình đó. `omnitron backup schedules` xác định các cơ sở dữ liệu
chỉ khả dụng cho sao lưu thủ công. Đầu ra JSON của lệnh này bao gồm `scheduledDatabaseExclusions` đã tải
và `excludedDatabases` của từng lượt chạy. Một lệnh thủ công
`omnitron backup create catalog/dev/cache` vẫn sao lưu cơ sở dữ liệu đã chọn.

Hãy chỉ định rõ project và stack khi sao lưu tài nguyên. Hạ tầng được giữ lại
trong khi các writer của ứng dụng đã dừng vẫn có thể được định địa chỉ. Daemon xác minh
quyền sở hữu container và sử dụng ID bất biến của nó. Chỉ mục lưu trữ ghi lại
project, stack và bucket; thao tác khôi phục sẽ từ chối nguồn gốc không khả dụng thay vì
tự chọn một stack khác. Các bản lưu trữ cũ không có metadata nguồn gốc yêu cầu phải có chính xác
một đích cục bộ hợp lệ. Các bản lưu trữ đối tượng cũ tham chiếu đến bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Việc tạo mới và khôi phục yêu cầu quyền quản trị viên. Các client CLI và Console dùng chung
hợp đồng Netron `OmnitronBackups`; `createArtifactBackup` chấp nhận
`{ project, stack, kind: 'storage-objects', bucket }` hoặc
`{ project, stack, kind: 'tor-keys' }`.

Một lượt chạy `full` báo cáo từng đích một cách độc lập, bao gồm danh mục bucket chưa khai báo
và các lỗi. Nó bao phủ các tài nguyên đã cấp phát trên daemon tiếp nhận;
nó không tự động liên hệ với các daemon từ xa. Danh mục bucket MinIO lấy từ
trường `buckets` đã khai báo của stack. Thao tác thu thập artifact tường minh có thể chỉ định một
bucket khác trên cùng dịch vụ đã cấp phát đó.

Nội dung đối tượng được truyền luồng qua pipeline sao lưu dùng chung với mức độ đồng thời có giới hạn.
Mỗi thao tác sở hữu một thư mục thông tin xác thực riêng; thông tin xác thực không xuất hiện trong
các đối số lệnh trên máy chủ. Một snapshot chỉ được xuất bản sau khi hoàn tất truyền tải và xác thực
bản lưu trữ. Các thay đổi danh mục trong khi sao chép, tên đối tượng không được hỗ trợ và các tên
xung đột trên hệ thống tệp khả chuyển sẽ gây ra lỗi tường minh.

Các bản lưu trữ đối tượng này bảo toàn dữ liệu byte hiện tại, không bao gồm lịch sử phiên bản S3, chính sách,
metadata của đối tượng hoặc thẻ (tag). Một lượt chạy toàn phần không phải là một snapshot nguyên tử trên nhiều dịch vụ.
Hãy tạm dừng (quiesce) các writer khi cần tính nhất quán ở mức ứng dụng. Thao tác khôi phục ghi đè các
key đã lưu trữ, giữ nguyên các key khác và yêu cầu một bucket đã tồn tại. Nếu quá trình khôi phục
bị gián đoạn, hãy đối soát đích đến trước khi cho các writer hoạt động trở lại.

Các bản dump cơ sở dữ liệu sử dụng một tệp staging riêng và một thời hạn duy nhất cho tiến trình cục bộ,
quá trình nén, ghi tệp và xuất bản. Ngân sách thời gian truyền tải cơ sở dữ liệu mặc định là
30 phút cho mỗi lần dump hoặc khôi phục. Cấu hình giá trị này trên từng daemon, như được mô tả trong
[chính sách sao lưu cơ sở dữ liệu](./configuration.md#database-backup-policy). Tệp đích
được tạo ở chế độ độc quyền; một tệp đã tồn tại sẽ không bao giờ bị ghi đè. Nội dung tệp và
thư mục chứa nó được đồng bộ hóa xuống đĩa trước khi xác nhận xuất bản thành công. Nếu không thể xác nhận
việc xuất bản hoặc lập chỉ mục, tệp đích hoàn chỉnh sẽ được giữ lại và lỗi sẽ chỉ rõ tên tệp cùng
trạng thái chưa chắc chắn. Hãy kiểm tra đường dẫn đó và chỉ mục sao lưu trước khi
thực hiện lại thao tác.

Các bản ghi `.meta.json` lịch sử chỉ bị xóa sau khi chỉ mục SQLite xác nhận bền vững
cùng danh tính và metadata. Lỗi cơ sở dữ liệu, bản ghi xung đột hoặc
lỗi xóa tệp sẽ giữ lại tệp nguồn để thử lại sau. Điều này bảo vệ chỉ mục;
nó không xác minh rằng một bản lưu trữ có thể khôi phục được dữ liệu của ứng dụng hay không.

Các yêu cầu thất bại, thu thập một phần và lượt thu thập rỗng sẽ trả về mã thoát CLI
khác không. Các thao tác thay đổi khôi phục và lịch trình yêu cầu xác nhận thành công rõ ràng.
Các lệnh đọc phân biệt giữa dữ liệu chẩn đoán bị thiếu với chỉ mục rỗng và vẫn
hiển thị các stack chưa được bao phủ khi chưa có bản sao lưu hoặc lịch trình nào tồn tại. Một lượt chạy theo lịch
bị lỗi trước đó vẫn hiển thị dưới dạng cảnh báo trong một truy vấn trạng thái thành công.

`omnitron backup schedules` báo cáo ngân sách thời gian truyền tải cơ sở dữ liệu hiệu lực và
`databaseFreshness` (`source: 'postgres-index'`, phân nhóm các cơ sở dữ liệu PostgreSQL cục bộ đã kiểm kê
vào `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, cùng với `unreachableStacks` và `inventoryIncomplete`,
cũng có trong `omnitron backup list`) bên cạnh
các lịch trình và kết quả gần nhất của chúng; `--json` trả về cùng dữ liệu chẩn đoán đó.
Ngân sách thời gian hết hạn là một thao tác thất bại, không bao giờ là một bản sao lưu một phần thành công.
Thao tác khôi phục PostgreSQL bỏ qua các tệp khởi động `psql` cá nhân và dừng lại ở lỗi SQL
đầu tiên. Cả lỗi SQL lẫn hết thời gian chờ đều không rollback các câu lệnh đã được áp dụng lên
đích: quá trình khôi phục không phải là một transaction duy nhất. Hãy giữ các writer ở trạng thái dừng và
kiểm tra đích đến trước khi quyết định khôi phục lại hay phục hồi
theo cách khác.

Việc Docker client cục bộ thoát không chứng minh rằng lệnh bên trong container của nó đã
dừng. Pipeline báo cáo trạng thái dọn dẹp chưa được giải quyết thay vì khẳng định đã chấm dứt.
Ngân sách thời gian cơ sở dữ liệu áp dụng cho từng lần dump hoặc khôi phục PostgreSQL trên daemon này;
việc truyền tải S3 và lưu trữ Tor có các giới hạn riêng biệt. Cơ chế ghi đè theo từng cơ sở dữ liệu và
xác minh việc chấm dứt lệnh exec bên trong container chưa được triển khai.

### Kiểm tra và đối soát một thao tác {#backup-operation-recovery}

**Có từ Omnitron 0.4.13.** Các lệnh này hiển thị hợp đồng thao tác
`OmnitronBackups` hiện có. Chúng sử dụng cùng các biên nhận (receipt) như controller;
không có bộ đăng ký tác vụ CLI riêng biệt.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` liệt kê các lần thử sao lưu và khôi phục chưa hoàn tất. Khi truyền một UUID đầy đủ, lệnh sẽ
đọc lần thử đó, bao gồm cả lịch sử trạng thái kết thúc của nó. Việc kiểm tra chỉ có quyền đọc.
Thao tác hủy và đối soát yêu cầu quyền quản trị viên và đúng phiên bản (revision)
đã được kiểm tra. Một revision cũ sẽ thất bại mà không tự lấy revision mới hơn để
lặp lại hành động.

`reconcile` quan sát cùng tiến trình thực thi đó; nó không bao giờ lặp lại một lần dump hoặc khôi phục.
`cancel` yêu cầu bên sở hữu dừng lần thử đó và chờ xác nhận trong thời gian giới hạn.
Một lượt đối soát thành công có thể trả về một bản sao lưu **failed**: điều đó có nghĩa là quá trình thực thi đã dừng
được xác nhận, chứ không phải một bản lưu trữ đã được tạo. Kết quả chưa hoàn tất hoặc không xác định
trả về mã thoát khác không và `BACKUP_OUTCOME_UNCONFIRMED`, kèm theo biên nhận đầy đủ
trong lỗi JSON. Một lần thử chưa được xem xét vẫn giữ quyền chiếm giữ tài nguyên của nó. Không lệnh nào nâng cấp
một bản lưu trữ chưa hoàn chỉnh hoặc tự tạo ra ID container khi việc tạo container chưa được xác nhận.

Trong một backend được dựng với `982499fb`, quá trình truyền tải cơ sở dữ liệu bị hết hạn sẽ mang
mã `BACKUP_DEADLINE_EXCEEDED`. Hãy đọc `state` của nó trước khi hành động. Biên nhận `failed`
xác nhận rằng quá trình thực thi đã kết thúc. Biên nhận `unknown` có nghĩa là thời hạn đã
trôi qua và quá trình thực thi vẫn cần được đối soát. UUID của thao tác liên kết
biên nhận với thông tin chẩn đoán của daemon kèm theo giai đoạn truyền tải và số byte
của bản lưu trữ. Trên các bản dựng cũ hơn, hãy tra cứu lượt chạy theo lịch tương ứng hoặc lỗi của daemon
khi một biên nhận chỉ báo cáo `BACKUP_FAILED`.

### Xem xét một bản sao lưu có trạng thái không xác định {#backup-unknown-review}

**Có từ Omnitron 0.4.13.** Khi việc đối soát của executor không thể xác định được
kết quả của một bản sao lưu cơ sở dữ liệu, quản trị viên có thể dùng `omnitron backup acknowledge`
để cho phép một bản sao lưu mới mà không khẳng định bản cũ đã thành công, thất bại hay đã dừng:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Lệnh này ghi lại tác nhân đã xác thực, lý do, dấu thời gian và revision đã xem xét
vào biên nhận gốc. Trạng thái của nó vẫn là `unknown`; không có bằng chứng hoàn tất
hay bản lưu trữ được chứng nhận nào. Các bản lưu trữ hiện có và các tệp staging chưa được giải quyết
vẫn giữ nguyên. ID thao tác cũ không thể chạy lại. Một ID sao lưu **mới** có thể
giành quyền trên cơ sở dữ liệu, trong khi thao tác khôi phục và các tác động khác lên tài nguyên đó vẫn bị chặn
cho đến khi việc đối soát gốc (native reconciliation) xác nhận tiến trình thực thi cũ đã dừng hoặc không còn tồn tại.
Controller từ chối việc xem xét khi nó vẫn đang sở hữu lần thử hoặc đang chuẩn bị
chuyển giao runtime. `backup operations` vẫn tiếp tục hiển thị các lần thử `unknown` đã được xem xét.

Mã thoát bằng không chỉ xác nhận rằng việc xem xét đã được ghi nhận. Sau một phản hồi
bị gián đoạn, hãy kiểm tra biên nhận gốc thay vì lặp lại quyết định với một
revision mới hơn. Thao tác hủy và đối soát vẫn giữ nguyên các bước kiểm tra kết quả riêng của chúng.

Đối với controller có trước RPC này, `--offline` sử dụng cùng nhật ký thao tác (operation journal).
Nó yêu cầu tất cả các dịch vụ được quản lý phải được dừng thông qua vòng đời thông thường, bên sở hữu
được ghi nhận phải tắt sạch sẽ cùng bằng chứng tiến trình gốc, và một runtime được chọn
hỗ trợ xem xét sao lưu. Bản thân lệnh này **không** tự dừng các dịch vụ. Hãy chuẩn bị
khung thời gian bảo trì và phương án rollback trước khi dùng hướng này; lệnh trực tuyến thông thường
không yêu cầu tắt dịch vụ trên một controller có hỗ trợ.

Một khi việc xem xét đã được ghi nhận, việc chọn runtime, thay thế backend và khôi phục
sẽ từ chối một controller không thể bảo toàn lịch sử và giới hạn khôi phục của nó.
Việc rollback phải giữ lại một backend tương thích, ngay cả khi các bản phát hành ứng dụng hoặc
bên sở hữu thực thi quay về phiên bản trước đó. Đây là một quyết định tiếp nhận (admission decision),
không phải là việc sửa chữa biên nhận thực thi bị thiếu.

Các lịch trình được lưu bền vững qua các lần khởi động lại daemon; chúng không chạy khi daemon ngừng hoạt động.
Việc thu thập, khôi phục và lưu giữ theo lịch đang hoạt động sẽ chặn quá trình chuyển giao backend. Quá trình chuẩn bị
tạm dừng tiếp nhận lịch trình, và một lần chuyển giao bị hủy bỏ sẽ kích hoạt lại các lịch trình đã lưu.

Omnitron 0.4.9 cũng rào chắn (fence) các thao tác `OmnitronBackups.deleteBackup` tường minh.
Việc xóa bản lưu trữ diễn ra bất đồng bộ, vì vậy việc xóa tệp lớn không làm gián đoạn
RPC hoặc heartbeat. Thao tác khôi phục và xóa trên cùng một bản lưu trữ được tuần tự hóa; các bản lưu trữ
độc lập vẫn hoạt động độc lập với nhau. Việc xóa chỉ được xác nhận sau khi các tệp và
mục chỉ mục của nó đã bị xóa bỏ. Khi có lỗi, hãy kiểm tra ID được báo cáo trước khi thử lại:
các tệp có thể đã không còn trong khi chỉ mục vẫn giữ trạng thái dọn dẹp chưa hoàn tất.
Thao tác liệt kê không bao giờ ngầm hoàn tất việc xóa đó.

## Kubernetes {#kubernetes}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Liệt kê các pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Điều chỉnh số bản sao (scale) của một deployment |

## Node (máy hạ tầng) {#nodes-infrastructure-machines}

Đăng ký máy vật lý / máy ảo cho các thao tác trên toàn cụm máy và
triển khai từ xa. Khác với `remote daemons` — node là các đích SSH
có thể chạy hoặc không chạy daemon.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron node list` (bí danh `ls`) | Các node đã đăng ký và trạng thái kết nối quan sát được gần nhất. `--json` trả về đầy đủ ID trong `data.nodes`. |
| `omnitron node add ...` | Đăng ký một node (xem các cờ bên dưới) |
| `omnitron node update <id> ...` | Cập nhật một node |
| `omnitron node remove <id>` (bí danh `rm`) | Xóa một node |
| `omnitron node check [id]` | Kiểm tra kết nối (tất cả node nếu bỏ qua `id`) |
| `omnitron node ssh-keys` | Liệt kê các SSH key hiện có từ `~/.ssh/` |
| `omnitron node reconcile <node>` | Kiểm tra các metric lịch sử chưa được xác minh; chỉ dành cho quản trị viên |
| `omnitron node alert-drill <node> [--reconnect]` | Đưa vào hàng đợi và xác minh một [sự cố kiểm thử được đánh dấu](./observability.md#alert-drill) từ một worker đã đăng ký. Yêu cầu quyền quản trị viên. |

Sử dụng `omnitron --json node list` cho tự động hóa cụm máy. Mỗi node bao gồm đầy đủ ID, các endpoint, runtime, tag và trạng thái gần nhất. Trạng thái null nghĩa là controller chưa có quan sát nào. Lệnh này cũng hoạt động với các controller cũ hơn.

Các công cụ trình duyệt và CLI diễn giải kết quả kiểm tra node thô có thể import
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` và các kiểu `OmnitronCheck` /
`OmnitronFinding` từ `@omnitron-dev/omnitron/node-check`. Nó phân loại
mọi quan sát thành `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
để lỗi quá thời gian chờ SSH hoặc đầu ra sai định dạng không bao giờ bị hiểu nhầm là `not-installed` hoặc
`not-running`.

Đối với xác thực bằng SSH key, sổ đăng ký node lưu giữ một tham chiếu tệp hoặc một private key đã mã hóa. Khi đọc hoặc chỉnh sửa một node, giao diện sẽ hiển thị **Keep stored key** cho khóa nội tuyến (inline key). Việc thay đổi host, cổng hoặc tài khoản SSH của node yêu cầu lựa chọn thông tin xác thực một cách tường minh. Các khóa nội tuyến hiện có sẽ được chuyển vào vault khi khởi động. Nếu vault không khả dụng, thông tin xác thực gốc được giữ lại để phục hồi và controller sẽ báo cáo quá trình di chuyển đang chờ xử lý.

`node reconcile` là thao tác chỉ đọc trừ khi có truyền `--restore`. Lệnh này so sánh
các mẫu nguồn được giữ lại với PostgreSQL bằng dấu thời gian gốc, giá trị và các nhãn
đã chuẩn hóa. Các mẫu khớp sẽ được tái sử dụng; các mẫu bị thiếu sẽ được khôi phục thông qua
giao dịch lưu trữ bền vững của Titan. Nguồn chỉ chấp nhận bằng chứng sau khi giao dịch đó được commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` mặc định là `1` và chấp nhận giá trị `1..2000`; mỗi trang chứa tối đa 256 mục
và 2 MiB. Đầu ra JSON bao gồm các bộ đếm, các hàng nguồn chưa được giải quyết và một đối tượng
`continuation`. Tiếp tục từ `after`, `through` và `epoch` của nó bằng `--after`, `--through` và
`--epoch`. Sau khi xác nhận thất bại, hãy thử lại với cùng con trỏ đó. Lặp lại một
thao tác sửa chữa đã hoàn tất sẽ không tạo thêm mẫu mới.

Nguồn phải hỗ trợ giao thức đối soát. Một node cũ hơn không có
mục nào chưa xác minh sẽ phản hồi như một thao tác không làm gì (no-op). Đối với node cũ hơn bị thiếu dữ liệu, hãy chuẩn bị
bản cập nhật tương thích hoặc một maintenance worker đã được kiểm duyệt; lệnh này không âm thầm
thực thi mã qua SSH. Xem [đối soát lịch sử](./cluster.md#reconcile-historical-metric-receipts).

### Các cờ của `omnitron node add` {#omnitron-node-add-flags}

| Cờ | Bắt buộc | Mặc định |
| -- | -------- | -------- |
| `--name <name>` | có | — |
| `--host <host>` | có | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (hoặc `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Nhắc nhập ẩn trên terminal, hoặc đọc từ pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Với `--ssh-secret-stdin`, terminal tương tác sẽ hiển thị lời nhắc ẩn ký tự: nhấn **Enter**
để gửi mật khẩu hoặc cụm mật khẩu của key, và **Ctrl+C** để hủy mà không làm thay đổi node.
Dữ liệu từ pipe được đọc cho đến EOF; một ký tự LF/CRLF cuối cùng sẽ bị loại bỏ, trong khi các khoảng trắng vẫn được giữ nguyên.
Dữ liệu đầu vào giới hạn ở mức 64 KiB. Bí mật không bao giờ được truyền dưới dạng đối số dòng lệnh.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Trên `node update`, bí mật thuộc về phương thức xác thực đã đăng ký của node trừ khi
`--ssh-auth` thay đổi nó một cách tường minh. Do đó, một node hiện tại đang xác thực bằng key sẽ nhận
cụm mật khẩu của key mà không cần phải lặp lại `--ssh-auth key`.

## Webapp (giao diện Console) {#webapp-console-ui}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron webapp build` | Build gói React + Vite |
| `omnitron webapp start [-f]` | Khởi động Console và bật tự động khởi động; `-f, --force` thay thế tường minh container thuộc sở hữu của instance này |
| `omnitron webapp stop` | Dừng Console của instance này và tắt tự động khởi động |
| `omnitron webapp status` | Đọc trạng thái của container và địa chỉ đã công bố |
| `omnitron webapp open` | Mở Console, khởi động tạm thời nếu cần mà không làm thay đổi cấu hình tự động khởi động |

Omnitron 0.4.13 cung cấp một vòng đời Console thống nhất cho CLI và daemon. Lệnh start sử dụng
socket quản trị cục bộ của daemon đang phục vụ cùng các cổng và
chính sách công bố đã cấu hình của nó. Lệnh status và stop kiểm tra Docker độc lập, do đó một backend gặp sự cố
không ngăn cản việc dừng Console của nó. Một bản cập nhật runtime đã kiểm duyệt đang hoạt động
sẽ giữ quyền đối với các thay đổi Console cho đến khi biên nhận của nó đạt trạng thái kết thúc.
Các thao tác vòng đời cục bộ này sử dụng cơ chế khóa gốc của macOS/Linux.

Cả năm lệnh đều hỗ trợ cờ toàn cục `--json`. Đầu ra build bao gồm `distPath` và
`durationMs`; đầu ra tiến trình con của trình build cũng được thu lại. Lệnh start báo cáo các giá trị quan sát được gồm
`running`, `healthy`, `port`, `url` và `autoStart`; lệnh stop báo cáo `stopped` và
`autoStart`. Giá trị null ở `autoStart` nghĩa là không có cấu hình daemon đã lưu nào tồn tại để
cập nhật. Lệnh open chờ trình khởi chạy trình duyệt hệ thống và báo cáo `browserOpened`
cùng việc nó có khởi động Console trước đó hay không.

Các lỗi vòng đời phân biệt `outcome: "not-started"` (ví dụ: daemon
không có mặt), `"unknown"` (thao tác container thất bại và có thể đã thực hiện một phần
thay đổi), và `"applied"` (hành động Console đã hoàn tất, nhưng một bước tiếp theo,
chẳng hạn như mở trình duyệt hệ thống, bị thất bại). Một kết quả applied
không phải là một thao tác khôi phục (rollback). Hãy kiểm tra `omnitron --json webapp status` trước khi thử lại.


## Cơ sở tri thức (MCP) {#knowledge-base-mcp}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron kb mcp` | Khởi động máy chủ MCP stdio cho các trợ lý AI |
| `omnitron kb index [--full]` | Lập chỉ mục lại cơ sở tri thức (`--watch` được trình phân tích cú pháp chấp nhận trong `v0.4.49` nhưng chỉ thực hiện lập chỉ mục lại một lần rồi thoát) |
| `omnitron kb status` | Tình trạng sức khỏe và số liệu thống kê chỉ mục KB |
| `omnitron kb query <question>` | Kiểm thử một truy vấn đối với KB |

## Mã thoát {#exit-codes}

| Mã | Ý nghĩa |
| -- | ------- |
| `0`  | Thành công |
| `1`  | Lỗi chung (không thể kết nối daemon, lỗi phân quyền/RPC, lỗi cấu hình, cổng kiểm soát thất bại hoặc có yếu tố chặn) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, checksum của `migrate verify` không khớp, `OmnitronCluster` không khả dụng trên `cluster status`, hoặc bằng chứng của `stack diagnose` / `release status` chưa đầy đủ |
| `130` | Bị ngắt bởi `Ctrl+C` (`SIGINT`) |

Kết hợp với đầu ra `--json`, điều này là đủ để điều phối bất kỳ pipeline CI hoặc
agent nào.

## Mẹo sử dụng {#tips}

- **`omnitron --json status | jq ...`** — chuyển hướng (pipe) sang jq cho bất kỳ
  tác vụ kiểm tra bằng script nào.
- **`omnitron logs my-app -f --grep error`** — thu hẹp luồng theo dõi log theo một
  mẫu nóng.
- **`omnitron exec my-app users findById '"u_42"'`** — lưu ý
  chuỗi JSON được đặt trong dấu nháy cho đối số.
- **`omnitron status` trước `up`** — kiểm tra những gì đang
  chạy giúp tránh vô tình khởi động hai lần.
- **`omnitron --json`** trong các quy trình agent — không bao giờ phân tích cú pháp
  đầu ra có định dạng giao diện; định dạng đó không ổn định.

## Bản phát hành {#releases}

`omnitron release` build và xác minh các artifact từ các commit của dự án và
runtime. Khi gọi `omnitron release build <project> --issuer <node> --run-id <id>`,
`--run-id` được xác thực trước khi phân giải các đường cơ sở kiểm thử (ID không hợp lệ hoặc rỗng
sẽ thất bại ngay lập tức với `outcome: 'not-started'` và mã thoát `1`). Xem
[Bản phát hành và xác minh](./releases.md) để biết các lệnh build, chứng thực,
truyền qua artifact-store và lưu giữ.

Sử dụng `omnitron release status <project>` để xem trạng thái stack hiện tại, khả năng kết nối
tới node và số lượng ứng dụng bên cạnh các lần triển khai được ghi nhận gần nhất.
`--json` mang theo cùng bằng chứng đó. Mã thoát `2` báo hiệu câu trả lời chưa đầy đủ,
bao gồm trường hợp danh tính bản phát hành hiện tại chưa được báo cáo; không được xem đó là
"chưa triển khai gì". `release list` và `show` mô tả các artifact của controller
và lịch sử kiểm toán, không phải là khẳng định rằng các artifact đó hiện đang chạy.

`omnitron release status <project> --inspect-installed` bổ sung thao tác kiểm tra chỉ đọc
một cách tường minh đối với các gói lưu trữ được giữ lại, bootstrap và bản build framework
được báo cáo của từng stack. Nó không khởi động lại ứng dụng hay làm thay đổi bằng chứng khởi chạy của chúng. Mã SHA-256
của gói lưu trữ và số byte giúp nhận diện mọi bản phát hành khớp trong danh mục; các chỉnh sửa,
kết quả khớp mơ hồ và backend node không khả dụng vẫn được hiển thị rõ. Đầu ra JSON giữ các kết quả này
trong `installed`, tách biệt với các biên nhận khởi chạy đã xác minh và lịch sử kiểm toán.
Một bootstrap khớp chỉ là bước kiểm tra từng phần, không phải bằng chứng cho toàn bộ mã đã cài đặt hoặc đã nạp.
Thao tác này khả dụng cho quyền xem (viewer) và bị giới hạn theo node, gói lưu trữ và thời gian.

## Các lệnh vận hành bổ sung {#additional-operational-commands}

| Lệnh | Hành vi và các tùy chọn quan trọng |
| --- | --- |
| `omnitron stack account <project> <stack>` | Chạy công cụ tài khoản của dự án trên một stack từ xa. `--username` tạo một tài khoản và lưu mật khẩu được sinh ra vào vault; `--show` và `--census` kiểm tra nó. `--remove` yêu cầu ID tài khoản. Dự án cung cấp mô hình vai trò và phần triển khai công cụ riêng. |
| `omnitron stack maintenance <project> <stack> [action]` | Truy vấn trực tiếp khóa bảo trì của gateway theo mặc định (phân biệt lỗi transport, data-channel, lệnh và JSON mà không cần đọc biến môi trường của container). `on --minutes 15` thiết lập khóa có thời hạn và `off` giải phóng khóa đó (tách biệt các gateway đã dừng khỏi các lần inspect container thất bại). Truyền `--user-hold <hex>` cùng với `--json` (không cho phép `--minutes`, gắn chặt với bản phát hành từ xa đã chọn của stack và người nhận đã đăng ký) cho các hành động bảo trì cặp người dùng đã được xem xét gồm `review`, `hold`, `verify` và `release`. |
| `omnitron remote restart <alias> <app>` | Khởi động lại ứng dụng được chỉ định trên một daemon từ xa đã đăng ký. |
| `omnitron fleet rollout import <runtimes...>` | Tiếp nhận các bản build Linux đã đóng dấu dưới tài khoản controller. Các lần import giống hệt nhau sẽ tái sử dụng mục danh mục bất biến. |
| `omnitron fleet rollout builds` | Liệt kê các commit, kiến trúc, phiên bản Node và digest trong danh mục. Hỗ trợ `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Lưu một batch và bắt đầu quá trình thẩm định. `--stage` phân phối các bản build tương ứng trong danh mục. `--apply` gửi kế hoạch sau khi mọi node đều đạt thẩm định. `--wait` theo dõi quá trình thẩm định hoặc kích hoạt. Dùng `--request-id <uuid>` để gửi yêu cầu mang tính idempotent. |
| `omnitron fleet rollout apply <id>` | Bắt đầu cập nhật backend được quản lý đã xem xét theo đúng thứ tự đã lập kế hoạch. |
| `omnitron fleet rollout status [id]` | Đọc kế hoạch đã lưu (bao gồm `Selection revision at preflight <N>` / `preflightSelectionRevision`) và kết quả của từng máy chủ. Dùng `--wait` để theo dõi. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Kiểm tra kết quả chưa chắc chắn đối chiếu với bằng chứng hiện tại trên node (dùng `--superseded-by` khi đối chiếu với một commit mới hơn đã đóng dấu). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | Các lệnh phân phối hệ thống Linux đã đăng ký, tiếp nhận/hoàn tất receiver, đóng dấu chuẩn bị, xác thực lại lựa chọn khởi chạy dùng một lần và khôi phục stage-fence thụ động. Xem [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Các lệnh đăng ký chỉ đọc của trình quản lý người dùng Linux, phân phối cặp, gắn kết kế hoạch và bàn giao resident dùng một lần. Xem [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Giữ lại các nhóm tài nguyên tĩnh bất biến qua các bản phát hành trên một node từ xa hoặc cục bộ (`--local`). Xem [Nhóm tài nguyên tĩnh bất biến](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Quy trình giám sát qua Unix-socket cục bộ để phê duyệt song phương Ed25519 + X25519 cho các liên kết hạ tầng kế thừa. Xem [Liên kết hạ tầng được giữ lại](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Kiểm tra các CLI nhà cung cấp Agent Studio đã cài đặt cục bộ và mức độ sẵn sàng của adapter. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Kết nối một adapter đăng ký cục bộ tới workspace dự án hoặc phòng lập kế hoạch. Xem [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Build và cài đặt Omnitron trên các node đã đăng ký. Bắt đầu với `--dry-run`; `--keep` kiểm soát số phiên bản được giữ lại. Working tree chưa sạch yêu cầu `--allow-dirty`. |
| `omnitron secret generate <key>` | Tạo một secret trong vault mà không in giá trị ra ngoài. `--bytes` nhận giá trị 16–1024, mặc định 32; `--encoding` nhận base64, base64url hoặc hex. |
| `omnitron secret copy <from> <to>` | Sao chép giá trị giữa các khóa trong vault mà không in ra giá trị đó. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Tạo một cặp mật khẩu RPC và giá trị xác thực bitcoind. Yêu cầu `--user-key` và `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Kiểm tra các dịch vụ trên máy chủ từ xa mà không làm thay đổi chúng. Các bộ chọn tùy chọn có thể lặp lại: `--unit`, `--path`, `--snap`, `--config`. Các khóa cấu hình thông tin xác thực sẽ bị từ chối. |
| `omnitron audit` | Liệt kê các thay đổi trên control plane, mới nhất trước. Lọc bằng `--action`, `--resource`, `--actor` và `--before`. Tiếp tục trang bằng `--before-id <entry-id>`; không kết hợp hai tùy chọn con trỏ này. `--limit` nhận giá trị 1–500, mặc định 50. |

Các chế độ dọn dẹp tài khoản thuộc về công cụ của dự án: `--leftovers` thực hiện kiểm kê,
`--leftovers rehearse` xem trước quá trình gỡ bỏ trong các transaction được rollback,
và `--leftovers apply` yêu cầu gỡ bỏ được commit. Hãy kiểm tra kết quả kiểm kê và
chính sách dự án trước khi áp dụng dọn dẹp.

Biên nhận kế hoạch fleet hiển thị `backupOperations` của từng đích. CLI và Console
hiển thị ID, revision và tài nguyên của chúng trước khi áp dụng kế hoạch. Các bản lưu trữ
đã hoàn tất vẫn sẵn dùng. Một lần thử đã kết thúc không cần hủy; các lần thử đang hoạt động
mới hoặc đã thay đổi yêu cầu xem xét lại. Rollback tự động không có quyền hủy các bản
sao lưu được bắt đầu sau khi lập kế hoạch.

## Khôi phục fleet và host ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` yêu cầu node đã chọn khôi phục quá trình
kích hoạt bundle từ biên nhận của nó. Hãy dùng biên nhận được tạo bởi thao tác tương ứng;
khôi phục không phải là một bản phát hành mới hay lệnh để triển khai các tệp tùy ý.

`omnitron infra ingress` quản lý ingress thuộc sở hữu của host một cách độc lập với các stack
ứng dụng. Các thao tác dựa trên manifest sử dụng `expectedGeneration` để kiểm tra compare-and-swap,
nhờ đó một kế hoạch cũ không thể ghi đè lên trạng thái chủ sở hữu mới hơn:

- `omnitron --json infra ingress configure <host.json>` — thiết lập proxy bất biến một lần cho host
- `omnitron --json infra ingress status` — đọc các generation đã cấu hình và quan sát được, `ownerRevisions` và `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kiểm tra tiếp nhận chỉ đọc (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging bất biến + chạy `nginx -t` thực tế (`nativeConfigValidated: true`, trả về `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — xuất bản symlink nguyên tử + xác nhận loopback (hỗ trợ `preparedOwnerRevision` và `takeover` kế thừa ban đầu)
- `omnitron --json infra ingress remove <manifest.json>` — xóa một chủ sở hữu `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — rollback một chủ sở hữu bằng `fromGeneration`, `expectedGeneration` và `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — rollback một lần bàn giao origin kế thừa sequence-1 ban đầu trước khi tenant khác tham gia
- `omnitron --json infra ingress recover` — đối chiếu một nhật ký xuất bản hoặc tiếp quản bị gián đoạn

Xem [Ingress công khai thuộc sở hữu của host](./infrastructure.md#host-owned-public-ingress) để biết schema manifest và các điều kiện tiên quyết khi tiếp quản.

Đối với khoảng thời gian bảo trì có kiểm soát, hãy giữ nguyên các tên miền, TLS và
cổng đặt trước của chủ sở hữu, đồng thời sử dụng `[{ "path": "/", "deny": 503 }]` cho các location của từng route.
Hãy xác thực và áp dụng trước khi thay đổi các dịch vụ hoặc static mount của nó. HTTPS sẽ trả về
`503`, `Retry-After: 60` và `Cache-Control: no-store`; các chủ sở hữu khác vẫn giữ nguyên
route của họ. Giữ lại generation trước đó và owner revision bảo trì cho
`infra ingress restore`. Chỉ mở lưu lượng sau khi các kiểm tra sẵn sàng nội bộ đạt yêu cầu.
Việc khôi phục ingress chỉ thay đổi định tuyến, không thay đổi tiến trình hoặc dữ liệu ứng dụng. Trạng thái bảo trì
được duy trì qua các lần khởi động lại daemon cho đến khi có lệnh xuất bản hoặc khôi phục rõ ràng.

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

Xem [Truy cập Console](./access.md) để biết cách nhập mật khẩu, phân trang tài khoản và thay đổi vai trò nguyên tử. Xem [Workspace SSH](./terminal.md) để biết về ghim host được xác minh độc lập, quyền sở hữu phiên và ngắt kết nối bằng `Ctrl+]`.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Ký bản đăng ký đã xem xét trên máy chủ commissioning ngoại tuyến. Cung cấp `--key-file` và `--output` để ghi bản đăng ký công khai đã ký. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Các quyền RPC hiệu lực từ daemon đang chạy |
| `omnitron access users` | Danh bạ tài khoản an toàn, có con trỏ tiếp tục |
| `omnitron access create` | Tạo tài khoản với mật khẩu được đọc từ dấu nhắc ẩn hoặc stdin |
| `omnitron access role` | Thay đổi vai trò theo cơ chế compare-and-swap và thu hồi phiên |
| `omnitron access revoke` | Thu hồi các phiên của một tài khoản |
| `omnitron node ssh-key` | Kiểm tra hoặc tin cậy rõ ràng dấu vân tay của host |
| `omnitron node ssh` | Shell tương tác thông qua Xec |
| `omnitron terminal list` | Liệt kê các phiên thuộc sở hữu của caller này |
| `omnitron terminal close` | Đóng một terminal thuộc sở hữu |

## Workspace tệp {#file-workspace}

`omnitron files` dùng chung dịch vụ tệp Console có ghi nhật ký kiểm toán. Các lệnh bao gồm `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` và `upload-abort`. Tất cả đều hỗ trợ `--json`; các thao tác thay đổi có kiểm tra sử dụng `--version` đã quan sát. Đối với một thư mục, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` chọn rõ ràng tệp lưu trữ hoặc thư mục được khôi phục; `archive-formats --node <source> --to-node <destination>` thăm dò cặp node. Xem [Workspace tệp](./files.md) để biết các cờ, ví dụ, quyền sở hữu, giới hạn và khôi phục.

JSON dừng/trạng thái stack bao gồm một `stopOperation` bền vững với xác nhận theo từng node.
Phản hồi bị mất được coi là chưa xác nhận, và CLI sẽ thoát với trạng thái lỗi cho đến khi mọi node
bắt buộc xác nhận việc dừng. Xem [dừng stack có xác nhận](./projects.md#confirmed-stack-stops)
để biết về cơ chế thử lại, các liên kết cấp phát hiện có và điều kiện tiên quyết khi nâng cấp.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — chức năng của từng thành phần
- [Daemon](./daemon.md) — điều `up` / `down` thực sự thực hiện
- [Tham chiếu dịch vụ](./services-reference.md) — bề mặt RPC mà mọi
  lệnh CLI nhắm tới
- [Console](./console.md) — giao diện đồ họa tương đương
