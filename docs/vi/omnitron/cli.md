---
sidebar_position: 3
id: "vi/omnitron/cli"
slug: "/vi/docs/omnitron/cli"
title: "Tài liệu tham khảo CLI"
description: "Tra cứu lệnh theo tác vụ, kiểm tra những gì bản rà soát cho phép và tìm hướng dẫn vận hành tương ứng."
locale: "vi"
canonicalId: "omnitron/cli"
canonicalSha256: "b20025e1f6757a5e"
---

# Tài liệu tham khảo CLI {#cli-reference}

`omnitron <command>` là tệp thực thi duy nhất. Các lệnh quản lý sử dụng Netron RPC
thông qua `~/.omnitron/daemon.sock`. Các lệnh build, cấu hình và di trú
cục bộ thực thi trong tiến trình CLI; việc di trú ứng dụng có thể chạy mà không
cần daemon đang hoạt động.

Sử dụng `omnitron <group> <command> --help` để kiểm tra các tùy chọn trong bản cài đặt của bạn. Trang này bám theo [phiên bản mã nguồn trong chỉ mục API](../reference/api-index.mdx). Một số lệnh yêu cầu controller mới hơn phiên bản có trong gói đã phát hành.

## Kiểm tra một node đang chạy {#check-a-running-node}

Bắt đầu với các bước kiểm tra chỉ đọc. Thay `edge` bằng một tên từ danh sách.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Bạn muốn biết điều gì | Xem ở đâu |
| --- | --- |
| Mã nguồn nào đã gửi yêu cầu? | Phiên bản CLI thuộc về máy đang chạy lệnh, ngay cả đối với yêu cầu từ xa. |
| Toàn bộ node đã được cập nhật chưa? | So sánh gói và Git commit trong từng hàng backend, owner và guardian. Việc chuyển giao backend có thể để lại các vai trò khác ở bản dựng cũ hơn. |
| Dữ liệu quan sát có còn mới không? | Kiểm tra **Owner RPC**, độ trễ của dữ liệu quan sát và owner epoch trước khi diễn giải trạng thái tiến trình. |
| Tại sao một ứng dụng đang chạy lại không có PID? | Một nhóm có thể có nhiều tiến trình. Hãy mở rộng terminal của bạn và đọc các hàng tiến trình được thụt lề để xem tên, trạng thái và PID của chúng. Dấu gạch ngang có nghĩa là không có PID nào được cung cấp cho hàng đó. |
| Ứng dụng đã sẵn sàng phục vụ yêu cầu chưa? | Sử dụng `omnitron stack status <project> <stack>` để xác nhận tình trạng hoạt động và bản phát hành. Một tiến trình đang trực tuyến vẫn có thể đang chờ một thành phần phụ thuộc. |

Các peer cũ hơn có thể bỏ qua phiên bản hoặc các tiến trình con. Hãy coi `not reported` là thiếu bằng chứng. Đối với tự động hóa, hãy gọi `omnitron --json remote status edge` và kiểm tra các vai trò cùng thế hệ ứng dụng được trả về.

## Kiểm tra một stack {#inspect-one-stack}

Chọn một câu hỏi và nhập các tên từ `omnitron stack list`. Trình tạo này
chỉ định dạng các lệnh chỉ đọc. Các tên sẽ lưu lại trong trình duyệt của bạn.
Hãy tự chạy lệnh kết quả đối với controller mong muốn.

<StackInspection hydrate="visible" locale="vi" />

Ví dụ, bắt đầu bằng một ảnh chụp nhanh (snapshot), sau đó chờ hai lần quan sát khỏe mạnh
của cùng các tiến trình đó. Đổi `reports` và `dev` thành dự án và stack của bạn.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Tại sao phải chờ hai lần?** Một bản thay thế có thể trực tuyến giữa các lần quan sát.
CLI kiểm tra thế hệ, PID và số lần khởi động lại của từng tiến trình, cùng với
bằng chứng về bản phát hành, khởi chạy và hạ tầng. Sự thay đổi về danh tính
sẽ bắt đầu một cặp quan sát mới. Việc hết thời gian chờ (timeout) sẽ giữ nguyên stack không thay đổi.

Nếu thiếu điều kiện tiên quyết, hãy [kiểm tra các thay đổi dự kiến](#stack-management)
trước khi quyết định khởi động. Đối với việc truyền tải từ xa, hãy đối chiếu thao tác
với [nhật ký triển khai](#trace-a-deployment). Bạn cũng có thể
[kiểm tra cùng phạm vi đó trong Console](./console.md#workspace-and-stack-scope).

## Tùy chọn toàn cục {#global-options}

| Tùy chọn / Biến môi trường                | Tác dụng                                               |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON dễ đọc cho máy; ẩn spinner và định dạng hiển thị  |
| `--version`                               | In ra phiên bản CLI                                    |
| `--help`                                  | Trợ giúp cho từng lệnh                                 |

Các lệnh hỗ trợ `--json` trả về một kết quả `{ "ok": true, "data": ... }`
trên stdout; lỗi sử dụng `{ "ok": false, "error": ... }` trên stderr. Đầu ra cho máy
là một hợp đồng hành động tường minh. Các lệnh không hỗ trợ sẽ từ chối cờ này **trước
khi tải hoặc thực thi hành động của chúng**, với mã thoát `2`, mã lỗi
`JSON_OUTPUT_UNSUPPORTED` và `outcome: "not-started"`; chúng không thực hiện
thao tác rồi mới báo lỗi về đầu ra. Điều này cũng áp dụng cho
`OMNITRON_OUTPUT=json`, các lệnh lồng nhau và bí danh (alias).

Một lệnh JSON đã khai báo nhưng trả về mà không có kết quả sẽ báo cáo
`JSON_OUTPUT_CONTRACT_VIOLATION` và `outcome: "unknown"`. Thao tác của nó có thể đã
hoàn tất: hãy kiểm tra trạng thái trước khi thử lại. Các lệnh hữu hạn xác thực đầu ra
và xả hết stdout và stderr trước khi thoát, nhờ vậy các bản xuất nhật ký lớn vẫn toàn vẹn
khi được pipe sang tiến trình khác. Hãy kiểm tra cả kết quả JSON lẫn trạng thái thoát.

## Chỉ mục lệnh {#command-index}

| Nhóm | Các lệnh |
| ----- | -------- |
| **Vòng đời daemon** | `up`, `down`, `ping`, `kill` |
| **Cài đặt và thay thế backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Cập nhật runtime cục bộ** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Giám sát ở cấp HĐH** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Bản dựng & phát hành trên controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Phê duyệt phát hành** | `stack check-release <project> <stack> <id>` |
| **SDK phát triển** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Dự án** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Cấu trúc liên kết (Topology)** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Vòng đời ứng dụng & theo dõi** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Thông tin & hệ thống** | `list` (bí danh `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Giám sát** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Mở rộng quy mô** | `scale` |
| **Chẩn đoán & lưu trữ** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Lược đồ cơ sở dữ liệu** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Từ xa (Remote)** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Đội máy (Fleet)** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [phân phối hệ thống Linux](./cluster.md#linux-system-delivery), [chuẩn bị gateway](./releases.md#prepare-gateway) |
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
| **Ứng dụng web** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Cơ sở tri thức** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Không gian làm việc topology {#topology-workspace}

`omnitron topology refresh <project> [stack]` ghi nhận tường minh các khai báo phụ thuộc khởi động
vào SQLite riêng mà không cần khởi chạy ứng dụng. Lệnh này yêu cầu quyền admin,
sử dụng các tiến trình đọc tách biệt có giới hạn và trả về lỗi cho từng ứng dụng trong khi
vẫn giữ lại siêu dữ liệu thành công gần nhất. Quyền đọc đồ thị vẫn khả dụng cho người xem (viewer).
Hãy làm mới sau khi build lại ứng dụng hoặc thành phần phụ thuộc; kiểm tra thời gian nguồn/ghi nhận và
các cảnh báo độ bao phủ bằng `project topology` hoặc `topology show`.

Sử dụng `omnitron topology refresh <project> <stack> --release <id>` để đọc các
khai báo của một ứng viên đã chuẩn bị cho một stack cục bộ được sở hữu độc lập.
Quản trị viên có thể ghi nhận chúng trong khi bản phát hành trước đó đang chạy. Xem
[chuẩn bị bản phát hành cục bộ](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` so sánh chính sách
`capacity` đã khai báo của stack với số replica đã cấu hình, đã sẵn sàng và đã lên kế hoạch, đồng thời
tùy chọn đưa các bổ sung đủ điều kiện vào bản nháp topology.

`omnitron topology show <project> <stack>` đọc vị trí đặt (placement) đã cấu hình, mong muốn và quan sát được.
`export` ghi ra JSON khả chuyển; `draft <project> <stack> <file>` lưu một
bản nháp được bảo vệ theo phiên bản chỉnh sửa; `plan` xác thực bản nháp đó; `apply <project> <stack> <plan-id>`
chấp nhận mục tiêu đó. Việc chấp nhận không làm thay đổi cấu hình thực thi hay chạy một
cuộc di trú. Xem [rà soát, quyền hạn và giới hạn topology](./topology.md).

## Di trú cơ sở dữ liệu {#database-migrations}

`omnitron migrate [status|verify|up|down]` mặc định sử dụng `omnitron.migrations.ts`.
`--config` chọn tệp cấu hình; `--daemon` chọn tường minh cơ sở dữ liệu của
daemon. `up --dry-run` xem trước, `up --to NAME` chọn tiền tố và
`down --steps N` hoàn tác hậu tố. `verify` thoát với mã 2 khi tính toàn vẹn
không xác định hoặc không khớp. Việc chạy trực tiếp `up` và `down` yêu cầu bản cài đặt độc lập. Đối với thay đổi lược đồ controller theo cụm, hãy sử dụng quy trình lược đồ backend đã qua rà soát. Xem [cấu hình và khôi phục di trú](./migrations.md).

## Thay thế backend {#backend-replacement}

`backend status --json` báo cáo liệu daemon đang chạy có hỗ trợ thực thi thường trú (resident execution) hay không. `backend upgrade <sealed-dist> [--from-check <file>] --check` xác thực bản ứng viên và artifact khôi phục (rollback). Khi không có `--check`, lệnh này chỉ thay thế backend ở chế độ thường trú. `backend abort <checkpoint>` hủy bỏ quá trình chuẩn bị trước khi ngừng hoạt động phiên bản cũ; `backend recover <checkpoint>` từ chối chiếm quyền một backend đang chạy không liên quan; lệnh này có thể đối soát một bản kế nhiệm đã được xác minh khi quá trình công bố lựa chọn khởi động (startup-selection) bị gián đoạn. Truyền `--check` (`omnitron --json backend recover <checkpoint> --check`) để kiểm tra chỉ đọc đối với một quá trình kích hoạt bị gián đoạn trong khi public backend API không khả dụng; `--check` không bao giờ cấp quyền điều khiển, ghi biên nhận hay khởi chạy backend. Việc thực thi một khôi phục đã được rà soát (`--review <sha256>`) yêu cầu một chế độ rõ ràng: `--certified-source` (không có checkpoint; dành cho bản cài đặt người dùng macOS được quản lý có nguồn đã chuẩn bị được khôi phục đã công bố chứng chỉ sẵn sàng rồi thoát dưới trạng thái giữ `unconfirmed`), `--current-state` (không có checkpoint), hoặc `--certified-candidate` (yêu cầu cả tham số vị trí `<checkpoint>` và `--check` hoặc `--review <sha256>`). Việc truyền `--review` cùng một tham số vị trí `<checkpoint>` trần mà không có `--certified-candidate` sẽ bị từ chối để thao tác kiểm tra không vô tình thực thi khôi phục.

`omnitron backend install <sealed-runtime>` sao chép một bản phát hành đã xác minh vào bộ nhớ cố định mà không kích hoạt. `omnitron backend installation [--recovery] --json` báo cáo lựa chọn khởi động, quá trình kích hoạt chưa hoàn tất và (khi có `--recovery`) các bản ghi khôi phục của bản cài đặt. `omnitron backend select <sha256>` chỉ chọn một bản phát hành đã cài đặt khi cả backend và execution owner đều đã dừng. Các bản cài đặt đang chạy sử dụng `backend upgrade`; lệnh này xác nhận lựa chọn sau khi đạt trạng thái sẵn sàng và giữ lại bản khôi phục. Trình khởi chạy ổn định là `$OMNITRON_HOME/runtime/bin/omnitron`.

Trình khởi chạy tuân theo CLI đã chọn trong khi vẫn giữ lại bootstrap quản lý riêng biệt cho việc khôi phục. Nếu một bản cập nhật trước đó để lại trình khởi chạy ở phiên bản cũ hơn, hãy chạy `omnitron backend launcher --json` bằng CLI hiện tại. Thao tác này sẽ xác minh runtime đã cài đặt được chọn và làm mới trình khởi chạy một cách nguyên tử dưới khóa cài đặt. Lệnh này không chọn một backend khác hay khởi động lại các dịch vụ hoặc ứng dụng, đồng thời từ chối một quá trình kích hoạt chưa hoàn tất. Các lệnh gọi trợ giúp và xem phiên bản thông thường đọc lựa chọn riêng tư mà không lặp lại toàn bộ quy trình tiếp nhận artifact backend; các thao tác khởi động và chuyển đổi backend vẫn xác minh toàn bộ sealed runtime.

Trước khi lên lịch khởi động lại owner, hãy cài đặt bản ứng viên, sau đó chạy CLI của bản đó đối với instance.

```sh
omnitron --json backend select <installed-sha256> --check
```

Kết quả sẽ xác định bản phát hành hiện tại, bản đề xuất và phạm vi migration; đầu ra JSON của lệnh cũng báo cáo `directPairRestartProtocol: 1` khi việc thay thế nguội trực tiếp A→C được hỗ trợ và `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) đối với các ứng dụng do controller dịch vụ người dùng quản lý cần một lượt chuyển giao mới hoặc kiểm tra biên nhận trước khi chuyển đổi owner. Bạn có thể chạy kiểm tra này khi các ứng dụng đang trực tuyến. Quá trình lựa chọn sẽ lặp lại các bước kiểm tra dưới khóa cài đặt sau khi backend và owner đã dừng. Một worker được giám sát độc lập với điều phối cụm bị vô hiệu hóa sẽ so sánh toàn bộ sổ đăng ký migration SQLite của nó ở cả hai bản phát hành. Các controller, worker đã đăng ký và các bản cài đặt không có vai trò được quản lý đã được chứng minh sẽ so sánh cả hai sổ đăng ký. Các migration worker bị thay đổi yêu cầu một bước chuyển đổi dữ liệu riêng biệt. Một bước kiểm tra cold-selection thành công không khẳng định khả năng tương thích của owner đang chạy. Hãy sử dụng `backend upgrade --check` cho quyết định đó.

Việc rà soát backend nóng yêu cầu `backendHandoffReviewProtocol: 1` trên controller và guardian. `backend upgrade <sealed-dist> --check --json` báo cáo controller đã rà soát, bản tóm lược cấu hình (configuration digest) và các lần thử sao lưu chính xác. Việc áp dụng chỉ có thể hủy các lần thử thuộc quyền sở hữu đó thông qua các bản sửa đổi nhật ký (journal revision) của chúng. Bản ứng viên vẫn xác thực checkpoint đã đóng băng trước khi ngừng hoạt động phiên bản cũ; việc rà soát không công bố chứng chỉ khôi phục. Các kết quả không xác định và các lần thử sao lưu mới sẽ chặn quá trình chuyển đổi. Một lệnh nâng cấp độc lập thực hiện một lượt tiếp nhận mới ngay trong lệnh đó; một lệnh `--check` riêng biệt chỉ là bước kiểm tra, không phải phê duyệt lâu dài. Các kế hoạch fleet và local-sync vẫn giữ nguyên thẩm quyền đã được rà soát qua các lần gọi.

Đối với các dịch vụ độc lập được hỗ trợ, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` ghi lại một kế hoạch chuyển đổi riêng tư. `omnitron backend guardian apply <plan> [--check]` xác thực hoặc áp dụng/tiếp tục kế hoạch đó trong khi vẫn giữ lại execution owner và các tiến trình ứng dụng. Bản phát hành backend hiện có sẽ được khôi phục dưới guardian đã cập nhật.

`omnitron backend schema prepare <sealed-runtime>` đọc cơ sở dữ liệu chính (master database) và lưu một kế hoạch cho các phần bổ sung tương thích đã được rà soát rõ ràng. `omnitron backend schema apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó dưới khóa migration dùng chung. Sau khi khôi phục (rollback), `prepare <sealed-runtime> --from-plan <applied-plan>` gắn cùng phần mở rộng đã áp dụng đó vào một bản ứng viên đã sửa lỗi, kiểm tra các runtime gốc và lịch sử cơ sở dữ liệu chính xác. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` yêu cầu chính xác kế hoạch đã áp dụng đó để nâng cấp hoặc khôi phục giữa hai bản phát hành đóng gói (sealed release) của nó. Các cầu nối cũ, định nghĩa bị thay đổi, cơ sở dữ liệu ngoại lai và các chuyển đổi schema node cục bộ đều bị từ chối.

**Từ Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` cho phép một lượt cold selection sau một đợt mở rộng master đã được áp dụng. Lệnh này kiểm tra biên nhận riêng tư đã công bố, các bản phát hành đóng gói gốc, cơ sở dữ liệu thực tế và toàn bộ lịch sử migration. Một bản ứng viên sau đó phải có cây migration của master và node giống hệt với đích của kế hoạch. Lệnh chỉ kiểm tra cơ sở dữ liệu; nó không áp dụng migration cũng như không phê duyệt phần mở rộng mới. Việc lựa chọn thực tế vẫn yêu cầu backend và owner đã dừng. `--check` cũng thực hiện bước rà soát hạ tầng thông thường và có thể từ chối khi một thao tác khác vẫn chưa được giải quyết.

Hãy sử dụng CLI của bản ứng viên cho `backend upgrade --check`. Lệnh này kiểm tra các hợp đồng vòng đời đã khai báo của owner trước khi rút tải (drain) hoặc ủy quyền; một owner không tương thích đòi hỏi phải có quá trình chuyển đổi owner theo kế hoạch. `backend status --json` bao gồm `execution.ownerCapabilities` khi backend báo cáo các năng lực này.

### Khôi phục sau sự cố execution-owner {#recover-after-an-execution-owner-crash}

Việc owner thoát không sạch sẽ có thể để lại các tiến trình ứng dụng còn sống. Một owner mới không thể tiếp nhận các handle tiến trình gốc của chúng, và quy trình khởi động thông thường sẽ từ chối một biên nhận không sạch sẽ trong cùng lần khởi động máy (same-boot). Hãy bảo toàn bằng chứng sự cố và chuẩn bị quy trình rút tải (drain) và khôi phục (rollback) riêng cho node trước khi dừng các ứng dụng còn tồn tại.

Trên macOS với launchd, hoặc Linux với các dịch vụ hệ thống systemd, `omnitron backend owner-reconcile prepare <worker-pids>` niêm phong một kế hoạch khôi phục riêng tư. Hãy cung cấp mọi PID của ứng dụng, worker và tiến trình con cháu đã được ghi nhận trước khi xảy ra sự cố dưới dạng danh sách phân tách bằng dấu phẩy, bao gồm cả các tiến trình không phải Node. Kế hoạch gắn kết vòng đời tiến trình, lần khởi động máy chủ, các dịch vụ đã cấu hình, nhật ký controller và biên nhận owner không sạch sẽ. Linux cũng ghi nhận các cgroup đã cấu hình; macOS ghi nhận miền launchd, phiên khởi động gốc, các tiến trình con cháu được quan sát và các nhóm tiến trình được giữ lại của chúng. Lệnh này chỉ ghi các bản ghi kế hoạch/niêm phong riêng tư; nó không mở SQLite, không dừng dịch vụ hay gửi tín hiệu tới các ứng dụng. Các kế hoạch đã bị thay đổi hoặc kế hoạch cũ chưa niêm phong đều yêu cầu chuẩn bị lại từ đầu.

Sau bước rút tải đã được phê duyệt riêng, `omnitron backend owner-reconcile acknowledge <absolute-plan>` yêu cầu các danh tính owner cũ phải đã chết, cả hai dịch vụ đã cấu hình phải dừng, các nhóm sở hữu được quan sát phải trống, mọi vòng đời đã ghi nhận phải không còn và các execution socket phải vắng mặt trong kernel. Các quan sát không rõ hoặc chưa đầy đủ, cũng như cấu hình, nhật ký, phiên khởi động hoặc kế hoạch bị thay đổi sẽ từ chối việc khôi phục. Chỉ một owner socket đã được chứng minh là cũ hỏng (stale) mới được phép xóa. Biên nhận không sạch sẽ ban đầu được lưu trữ lại; nó không bao giờ bị sửa đổi để tuyên bố là đã tắt máy sạch sẽ.

Trên macOS, bằng chứng này bao gồm các danh tính đã cung cấp, các tiến trình con cháu được quan sát và các nhóm tiến trình được giữ lại. Người dùng launchd thông thường không có cơ chế cô lập tương đương cgroup: một tiến trình đã tách rời và đổi tiến trình cha (reparented) mà chưa từng được ghi nhận trong nhóm đó sẽ không thể được phát hiện một cách đáng tin cậy. Hãy đưa vào các tiến trình con cháu được ghi nhận độc lập và kiểm tra kỹ quá trình rút tải; không coi một kết quả tìm kiếm tên tiến trình trống là bằng chứng. Các quan sát gốc từ `ps`, `launchctl`, `sysctl` và `lsof` đều phải thành công.

Rào chắn khởi động (boot fence) của macOS sử dụng `kern.bootsessionuuid`, dùng chung với cơ chế kiểm tra vòng đời tiến trình. Chuỗi văn bản `kern.boottime` trước đây có thể bị trôi lệch trong khi cùng một kernel vẫn đang chạy; dấu thời gian thay đổi không bao giờ chứng minh được rằng máy đã khởi động lại. Một biên nhận cũ bị bẩn (dirty legacy receipt) cần được đối soát tường minh ngay cả khi văn bản của nó khác đi. Một kế hoạch mới sẽ gắn với UUID hiện tại trong khi vẫn bảo toàn toàn bộ biên nhận gốc và mã băm của nó. Các kế hoạch cũ dựa trên văn bản thời điểm khởi động phải được chuẩn bị lại. Các biên nhận cũ thực sự sạch sẽ vẫn đủ điều kiện để khởi động bình thường. Các danh tính log-writer cũ hoặc sai định dạng vẫn ở trạng thái chưa được xác nhận khi PID của chúng còn sống; thông tin chẩn đoán sẽ giải thích sự không chắc chắn này và quá trình khôi phục chỉ tiếp tục sau khi trạng thái chết ở mức hệ điều hành gốc được xác lập.

Một owner thay thế tương thích chỉ tiêu thụ xác nhận này một lần dưới một khóa kernel trước khi khởi chạy các ứng dụng. Linux sử dụng `flock`; macOS sử dụng `lockf` gốc của nó. Node giữ lại bộ mô tả tệp (file descriptor) đang bị khóa sau khi trình trợ giúp thoát; khi tiến trình chết, khóa sẽ được giải phóng mà không cần xóa tệp khóa hay tin cậy vào một PID cũ hỏng. Một bản ghi tiêu thụ bền vững cũng ngăn chặn việc phát lại (replay) khi quá trình công bố xác nhận cuối cùng thất bại. Các bản ghi riêng tư này bảo vệ khỏi các xung đột tranh chấp (race) vô tình và quá trình khôi phục bị gián đoạn; chúng không phải là chứng thực chống lại một tiến trình khác có cùng filesystem UID.

Một lần khởi động thất bại đòi hỏi một kế hoạch mới và bằng chứng gốc mới. Một runtime cũ hơn không có hợp đồng khôi phục này chỉ có thể được khôi phục sau khi một bản thay thế đã hoàn tất một lần tắt máy thực sự sạch sẽ. Không hứa hẹn khả năng khôi phục về tệp nhị phân cũ một cách vô điều kiện sau một sự cố owner khác. Tính năng tự động tiếp nhận các tiến trình mồ côi chưa được triển khai.

Xem [các yêu cầu, quá trình chuyển đổi đầu tiên và khôi phục](./backend-handoff.md).

## Cập nhật runtime cục bộ {#local-runtime-updates}

`omnitron runtime` đảm nhận việc xác minh artifact gốc. `omnitron runtime update`
đảm nhận quá trình chuyển đổi đã được rà soát đối với cơ chế giám sát cục bộ, Console và các stack đã ghi nhận.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron runtime verify <directory>` | Xác minh các tệp đã niêm phong, liên kết, bit thực thi và khả năng tương thích với máy chủ mà không thực thi bản ứng viên |
| `omnitron runtime update prepare <runtime>` | Cài đặt bản ứng viên đã xác minh và ghi nhận bản cài đặt hiện tại, các lựa chọn stack, hạ tầng và kế hoạch khôi phục |
| `omnitron runtime update apply <digest>` | Kiểm tra lại và áp dụng chính xác kế hoạch SHA-256 đó một lần |
| `omnitron runtime update status [digest]` | Đọc biên nhận bền vững ở chế độ ngoại tuyến. Cung cấp digest cũng đồng thời kiểm tra bản ứng viên đã cài đặt. |
| `omnitron runtime update reconcile <digest>` | Chấp nhận một bản ứng viên đang phục vụ đã được quan sát đầy đủ mà không dừng, khởi động hoặc phát lại thao tác |
| `omnitron runtime update recover <digest>` | Giải phóng quá trình tiếp nhận bị gián đoạn trước khi tắt, hoặc khôi phục và kiểm tra bản cài đặt trước đó sau khi chuyển đổi tiến trình |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Xem trước hoặc tiếp tục các ứng dụng bị trì hoãn sau khi cập nhật runtime dựa trên digest kế hoạch đã ghi nhận |
| `omnitron runtime update reserve` | Cấp phát trước container Console ứng viên mà không dừng các dịch vụ đang chạy |
| `omnitron runtime update discard` | Giải phóng phần đặt trước container Console chưa sử dụng được ghi nhận bởi thực thể này |

Đặt `OMNITRON_UPDATE_PROGRESS=1` để phát ra các sự kiện tiến trình phân tách theo dòng mới trên
stderr trong quá trình chạy `omnitron --json runtime update`. Đối với phạm vi phát triển không thay đổi
trong một bản checkout Omnitron sạch, `pnpm exec xec update local-auto --status`
kiểm tra biên nhận hiện tại và `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
xem trước hoặc áp dụng commit đủ điều kiện tiếp theo thông qua `local-sync`.

Để theo dõi tiến trình trong quá trình cập nhật cục bộ, hãy chạy `omnitron runtime update status`.
Các agent có thể dùng `omnitron --json runtime update status --journal`
để đọc biên nhận ngay cả khi daemon đang tắt hoặc bản ứng viên không khả dụng.
`receipt.phaseEnteredAt` ghi lại thời điểm đầu tiên trình cập nhật bước vào mỗi pha.
Để có đường dẫn thực thi đã xác minh, hãy yêu cầu `omnitron --json runtime update status <digest>`.

Chạy Xec từ một bản checkout Omnitron sạch để chuẩn bị bản cập nhật.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Hãy xem xét phạm vi trả về, các điều kiện sẵn sàng và các giới hạn khôi phục trước khi
áp dụng. `pnpm exec xec update local-sync --review <digest>` thực hiện quá trình
chuyển đổi và có thể khởi động lại các ứng dụng được liệt kê. Kiểm tra
`pnpm exec xec update local-sync --status` sau một phản hồi bị gián đoạn; không
lặp lại một thao tác chưa chắc chắn. Nếu bản ứng viên đã phục vụ đúng trạng thái
được rà soát, hãy dùng `pnpm exec xec update local-sync --review <digest> --reconcile`.
Việc khôi phục sử dụng `pnpm exec xec update local-sync --review <digest> --rollback`.
Thư mục bộ nhớ đệm phải thuộc quyền riêng tư của người dùng hiện tại. Xec tái sử dụng một runtime
đã xác minh cho cùng commit và trình tạo Node gốc; một bản checkout có thay đổi đòi hỏi
một lần chuẩn bị mới. Trong bản checkout phát triển, nó cũng tự động phát hiện bản dựng phát hành
cục bộ đã hoàn tất cho đúng commit, nền tảng, kiến trúc và phiên bản Node đó.
Các byte được xác minh cục bộ trước khi sử dụng, không cần dựng lại, sao chép tệp lưu trữ hay
gửi yêu cầu CI. Một artifact được chọn không hợp lệ sẽ thất bại khi xác minh thay vì âm thầm
lùi về sử dụng bản dựng khác. Quá trình chuẩn bị không kích hoạt runtime.

**Từ Omnitron 0.4.13:** quá trình chuẩn bị trên máy chủ giữ lại bằng chứng hệ thống tệp
cục bộ theo tiến trình của mục tiêu đã xác minh. Việc tái sử dụng sẽ kiểm tra định danh, quyền,
quyền sở hữu và thời gian thay đổi của từng mục mà không cần đọc lại cùng nội dung đó. Một tệp,
liên kết hoặc manifest bị thay đổi sẽ làm mất hiệu lực bằng chứng này; việc khôi phục lại các byte cũ cũng không thể khôi phục hiệu lực cho nó.
Một tiến trình mới hoặc một bản sao riêng biệt sẽ xác minh độc lập. Một đường dẫn đã tuần tự hóa và
giá trị SHA-256 không bao giờ cho phép bỏ qua bước xác minh.

Quá trình đóng gói sao chép đồng thời tối đa bốn gói độc lập. Quá trình cài đặt xả bộ đệm
đồng thời tối đa 16 tệp thông thường, sau đó đến các thư mục sau các phần tử con của chúng. Mỗi
pha sẽ đợi các thao tác I/O đã tiếp nhận hoàn tất trước khi trả về lỗi, và quá trình cài đặt chỉ công bố sau khi việc xác minh và tính bền vững thành công. Các giới hạn này giúp giảm
công việc tuần tự mà không làm thay đổi cơ chế sao lưu, trạng thái đang chạy hoặc điều kiện chấp nhận rollback.

Trong các bản dựng kho lưu trữ Omnitron có chứa `1ffcb13c`, `local-stage` trả về
biên nhận cài đặt ngay khi runtime đã niêm phong được cài đặt. `local-sync`
trả về kế hoạch đã chuẩn bị để rà soát. Một tiến trình riêng biệt sẽ thu hồi thư mục
dựng tạm thời. Hãy giữ nguyên cùng `OMNITRON_DEV_CACHE` khi kiểm tra quá trình dọn dẹp.

Chạy `pnpm exec xec update local-cleanup --status` để xem từng không gian làm việc
đã đăng ký, lần thử xóa gần nhất và bất kỳ lỗi nào, hoặc
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
để kiểm tra và loại bỏ các runtime đã cài đặt không còn được tham chiếu dưới
`$OMNITRON_HOME/runtime/releases/` (vẫn bảo vệ 5 phiên bản mới nhất, các cây thư mục
được chạm tới gần đây, và các tham chiếu đang hoạt động/rollback/Docker). Sau khi bị gián đoạn, chạy
`pnpm exec xec update local-cleanup` để tiếp tục. Các commit cục bộ sạch sẽ tái sử dụng một
cây `node_modules` đóng băng đã xác minh dưới `.runtime-build.lock`, và các bước kiểm tra dung lượng dựng
sẽ tự động phát hiện ổ đĩa đệm dạng disk-image trên macOS (nâng ngưỡng dung lượng
tối thiểu 1/64, giới hạn trong khoảng 1–8 GiB, với `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Các lệnh con cập nhật Xec hỗ trợ khác còn bao gồm `xec update revalidate`,
`xec update reattest`, `xec update deploy` và `xec update host-auto`. Worker kiểm tra
định danh của thư mục và khóa dựng trước khi xóa. Runtime đã cài đặt và biên nhận cập nhật
vẫn sẵn sàng trong suốt quá trình dọn dẹp.

Quá trình chuẩn bị chỉ ở chế độ chỉ đọc đối với các tác vụ đang chạy. Kế hoạch của nó nêu rõ tên các lượt thử
sao lưu thuộc sở hữu cục bộ mà việc áp dụng bản cập nhật có thể hủy bỏ. Các lượt khôi phục,
kết quả không xác định và các thao tác không có quyền sở hữu cục bộ được xác nhận vẫn chặn
quá trình tiếp nhận; chúng không bao giờ được coi là đã hủy thành công.

Tình trạng của ứng dụng đã chuẩn bị vẫn là ngưỡng chấp nhận tối thiểu xuyên suốt quá trình
xác minh cuối cùng. Khi chạy `apply`, tình trạng kém hơn sẽ bị từ chối trước khi tiếp nhận hoặc thay đổi
tiến trình; kế hoạch đã rà soát không bị thay thế bằng một đường cơ sở yếu hơn. Riêng sự cải thiện
vẫn giữ nguyên digest. Các thay đổi khác, bao gồm thế hệ ứng dụng,
cấu hình, vai trò và hạ tầng, vẫn yêu cầu các bước kiểm tra hiện có.
Bản xem trước hạ tầng khởi động nguội xác thực các thế hệ gateway từ bản checkout dự án được giữ lại
và gắn nhãn các trường hợp từ chối bằng các mã `issue` có kiểu định sẵn
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), nhờ đó một dịch vụ ngang hàng không khỏe mạnh hoặc chưa xác minh
được báo cáo tách biệt với chính gateway.
Điều này không khiến việc luân chuyển worker trở nên tương thích với một kế hoạch trước đó. Xem
[ranh giới triển khai và kích hoạt](./backend-handoff.md#choose-the-update-mechanism).

Ảnh chụp khởi động lại riêng tư giữ nguyên toàn bộ digest toàn vẹn của nó. Việc so sánh ý định
khởi động lại của nó chỉ loại trừ các dấu thời gian `loadedAt` của dự án, vì vậy việc nạp lại các định nghĩa
giống hệt nhau không làm mất hiệu lực của kế hoạch. Cấu hình, thứ tự khởi chạy, môi trường,
các lựa chọn bản phát hành và định danh chủ sở hữu/tồn kho vẫn bị ràng buộc chặt chẽ.

Quá trình chấp nhận cuối cùng quan sát các vai trò, ứng dụng, tình trạng hoạt động, trình theo dõi nguồn, các định nghĩa
khởi chạy được giữ lại, Console và các container gốc dưới cùng một thời hạn 15 phút.
Một quan sát khởi động hoặc sẵn sàng đang ở trạng thái chờ tường minh có thể ổn định trong
hạn mức thời gian đó. Ý định bị thay đổi hoặc quyền sở hữu ngoại lai sẽ bị từ chối ngay lập tức. Một lượt đọc bị mất hoặc
quan sát hết hạn sẽ ghi nhận `recovery-required` mà không tự động loại bỏ một bản ứng viên
có khả năng đang khỏe mạnh. Hãy kiểm tra biên nhận và đối soát toàn bộ trạng thái
đang phục vụ, hoặc yêu cầu khôi phục; cả hai thao tác đều không lặp lại một lượt khởi động chưa chắc chắn.

Một CLI được dựng với `af43c7e3` sẽ báo cáo hạn mức đã hết hạn trong `details.timeoutMs`.
Khi một hệ thống con cung cấp một quan sát đang chờ, `details.lastObservation`
xác định giai đoạn, lý do và bất kỳ PID nào được báo cáo. Cùng lý do đó xuất hiện trong
`receipt.error` khi bạn kiểm tra bản cập nhật ngoại tuyến. Một quan sát `console` có thể
xác định một lần công bố Console đang chờ. Một quan sát `applications` có thể
nêu tên ứng dụng đang chờ một thế hệ tiến trình mới.

Việc áp dụng digest đã rà soát trước tiên sẽ ghi nhận `draining`. Trong các bản dựng chứa
`d52ccdde`, một kế hoạch có `consolePublication` sẽ cấp phát container nginx mới
trong khi Console hiện tại và các ứng dụng vẫn đang phục vụ. ID gốc, cổng,
cấu hình và bản dựng được gắn kết của nó phải khớp với kế hoạch. Biên nhận ghi lại thời điểm
bắt đầu và kết thúc cấp phát trong `consoleAllocation.target`. Ngay khi Console cũ
giải phóng địa chỉ của mình, bộ điều khiển sẽ khởi động chính container đó và đọc
dấu bản dựng của nó qua HTTP. Một phản hồi Docker bị mất sẽ được đối soát theo ID đã ghi nhận.

Trên một thực thể macOS chạy `d52ccdde`, launchd có thể dừng xong dịch vụ
trong khi container nginx ban đầu của nó vẫn đang giữ tên và cổng của Console. Trong
trường hợp đó bản cập nhật báo lỗi `The canonical Console belongs to another allocation` và giữ lại quá trình khởi động ứng dụng. Cùng lỗi này có thể chặn việc khôi phục
trên bản dựng này. Hãy kiểm tra ID gốc trong `plan.consolePublication.containerId`,
biên nhận cấp phát và bản dựng đang phục vụ qua HTTP trước khi lên lịch
khôi phục có sự hỗ trợ của người vận hành. Bảo toàn container hiện có và cấu hình của nó
cho đến khi xác định được danh tính đang phục vụ.

Bộ điều phối được dựng với `d1068168` xác minh container nào đang giữ
tên công khai sau khi tắt dưới sự giám sát. Nó giải phóng container tiền nhiệm đã được rà soát
theo đầy đủ Docker ID của nó trước khi khởi động bộ điều khiển đã chọn. Nếu Docker làm mất
phản hồi, quá trình khôi phục sẽ quan sát ID đó bằng chính biên nhận thu hồi tương tự. Một
container khác đang giữ tên công khai sẽ chặn thao tác. Việc kiểm tra lại một lần cấp phát đã sẵn sàng
vẫn giữ nguyên thời điểm lần đầu nó trở nên sẵn sàng.

Khi tiếp nhận, bộ điều khiển tạm dừng các bản sao lưu mới và có thể hủy các lượt thử chưa hoàn thành
được liệt kê trong kế hoạch. Một lượt thử đã hoàn thành sẽ được quan sát mà không
phát lại nó. Sau đó bộ điều khiển
yêu cầu một chứng chỉ khôi phục mới và ý định khởi động lại không đổi
trước khi dừng bất kỳ tiến trình nào. Một lượt thử sao lưu mới hoặc bản sửa đổi đang hoạt động bị thay đổi
đòi hỏi một lượt rà soát mới. Bộ điều khiển đang phục vụ quảng bá
`runtimeRestartAdmissionProtocol: 1` cho hợp đồng tiếp nhận này.

Trạng thái tạm dừng tồn tại qua việc thay thế backend: bộ điều khiển mới đọc cùng biên nhận
cập nhật gốc trước khi khôi phục các lịch trình và tiếp nhận các tác vụ sao lưu. Các lịch trình
đã lưu sẽ tiếp tục sau khi `accepted`, `rolled-back` hoặc `aborted` được lưu bền vững, ngay cả
khi phản hồi CLI bị mất. Trong khi bị giữ, một trình quan sát có phạm vi đơn lẻ sẽ kiểm tra lại
biên nhận sau một giây. Nó không bao giờ xóa các yêu cầu sao lưu không xác định hoặc ghi đè
các lịch trình của người vận hành. `omnitron backup schedules` báo cáo trạng thái tạm dừng; trường JSON
`admission` của nó bao gồm digest/pha cập nhật hoặc lý do `unconfirmed` nếu
bằng chứng bị thiếu hoặc không hợp lệ.

Nếu quá trình tiếp nhận thất bại trước khi tắt, bản cập nhật sẽ tự giải phóng trạng thái tạm dừng của chính nó và ghi nhận
`aborted`; các ứng dụng tiếp tục chạy mà không cần khởi động lại để rollback. Một xác nhận giải phóng
bị mất sẽ để lại `draining` trong biên nhận. Việc khôi phục pha đó chỉ
giải phóng lượt tiếp nhận của chính kế hoạch đó, mà không dừng hoặc khôi phục các ứng dụng.
`omnitron backend status` tiếp tục báo cáo mọi hoạt động và các yếu tố chặn khôi phục.

Backend rollback cũng phải hỗ trợ khởi động stack đã rà soát, trừ khi mọi stack
đã có sẵn bản rà soát bảo toàn hạ tầng đã lưu chính xác tương ứng. Việc cài đặt một bản
ứng viên mới không bổ sung khả năng này cho runtime trước đó. Đối với bản cài đặt cũ hơn,
trước tiên hãy kiểm tra quá trình chuyển đổi chỉ dành cho backend bằng lệnh
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Sau khi quá trình chuyển đổi đó được rà soát và kích hoạt, hãy chuẩn bị lại `local-sync`.
Bước chỉ dành cho backend sẽ bảo toàn chủ sở hữu và các ứng dụng; kế hoạch cục bộ tiếp theo
sẽ bao gồm việc khởi động lại chúng và giữ lại backend đã nâng cấp cho việc rollback chủ sở hữu.
Xem [chuyển giao backend](./backend-handoff.md) để biết phạm vi và hợp đồng khôi phục của nó.

Các trình xác minh theo chương trình nhập `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` hoặc
`runtimeDigestRecord` từ `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` trả về hàm kiểm tra `assertUnchanged()` cho một ảnh chụp
hệ thống tệp đã xác minh (`RuntimeArtifact`). Một ảnh chụp bị thay đổi sẽ làm mất hiệu lực
bằng chứng; đó không phải là sự ủy quyền bền vững để thực thi hoặc kích hoạt.

## Theo dõi một lần triển khai {#trace-a-deployment}

Mở **Projects → Deployments** và chọn stack đích. Đối chiếu ID bản phát hành và nút nhận với thao tác bạn đang theo dõi. Quá trình truyền tải hoàn tất chỉ xác nhận việc giao nhận thành công. Hãy kiểm tra trạng thái khởi chạy và tình trạng hoạt động (health) của từng thế hệ (generation) trước khi đóng cửa sổ.

| Giai đoạn | Lệnh và bằng chứng |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` ghi một định nghĩa Pipeline cho bên phát hành được chọn cùng các commit đã ghim của dự án và framework. Hãy xem xét tệp đầu ra trước khi lưu. |
| Kiểm tra | `omnitron pipeline show <id>` đọc một định nghĩa đã lưu, bao gồm các giá trị môi trường. Hãy giữ bí mật đầu ra này. Dùng `omnitron pipeline status <runId>` cho một lần thực thi. |
| Xác minh bản sao khôi phục | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` xác minh bản sao PostgreSQL và MinIO đã dừng trên các nút đã đăng ký. |
| Diễn tập migration | `omnitron stack prepare-rehearsal <project> <stack> <release>` sử dụng lượt chạy xác minh vật lý. Sau đó `omnitron stack rehearse-migrations <project> <stack> <release>` chạy app registry đã được rà soát trên bản sao riêng tư đó. |
| Kiểm thử quay lui sau khi ghi | `omnitron stack plan-recovery <project> <stack> <release>` tạo một định nghĩa gắn với bản phát hành quay lui, commit thăm dò (probe) và nút QA. Bước QA của nó chạy `omnitron pipeline qualify-recovery` với trình xác minh và đầu vào đã ghim. |
| Kiểm tra điều kiện tiếp nhận | `omnitron stack check-release <project> <stack> <release>` báo cáo liệu đích có chấp nhận bản phát hành này hay không. Hãy xem xét các yếu tố chặn trước khi dừng bất kỳ thành phần nào. |

### Khôi phục phản hồi bị thất lạc {#recover-a-lost-reply}

Trước tiên hãy kiểm tra lượt chạy ban đầu bằng `omnitron pipeline reconcile <runId>`. Quá trình đối soát sẽ đọc các biên nhận (receipt). Chỉ riêng việc thiếu phản hồi không thể cho bạn biết nút nhận đã hành động hay chưa.

- Đối với một bản phát hành đã chọn, **xác nhận các thế hệ đang chạy** bằng `omnitron stack confirm-start <project> <stack>`. Cung cấp `--release`, digest `--manifest` và `--node-id` ban đầu. Thao tác này kiểm tra các ứng dụng đang chạy mà không khởi chạy thêm bản sao nào khác.
- Đối với thao tác dừng hoàn toàn, **xác nhận thao tác ban đầu** bằng `omnitron stack confirm-stop <project> <stack>`. Khớp `--operation`, `--source-node` và `--source-host` với lệnh dừng đã rà soát.
- Đối với bản cập nhật cục bộ bị gián đoạn, `omnitron runtime update resume-apps <digest> <project> <stack>` xem trước các ứng dụng bị bỏ qua sau khi một điều kiện tiên quyết thất bại. Hãy xác minh danh sách được đề xuất trước khi cung cấp `--review`.

### Kiểm tra quá trình cài đặt bị gián đoạn {#inspect-an-interrupted-installation}

Đối với giai đoạn thụ động (passive stage) bị gián đoạn, hãy dùng `omnitron fleet rollout inspect-stage-fence <node>` với một trình kiểm tra đủ điều kiện. Lệnh quản trị viên Linux tương ứng là `omnitron service inspect-stage-fence`. Lưu giữ kết quả quan sát và xác minh bằng chứng về máy chủ cũng như lần khởi động lại trước khi dùng `omnitron fleet rollout recover-stage-fence` hoặc lệnh cục bộ tương ứng `omnitron service recover-stage-fence`.

`omnitron service recover-installation` rà soát một trình cài đặt đã ngừng hoạt động và lease của nó. Chỉ thu hồi lease đã được rà soát trên instance đã đăng ký. Bước nội bộ `omnitron fleet retain-bundles` thuộc về quy trình làm việc được quản lý. Hãy giữ biên nhận của nó cùng với lượt chạy.

## Vòng đời daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Khởi chạy daemon ở chế độ nền. Tự động phát hiện
`omnitron.config.ts` tại thư mục làm việc hiện tại hoặc bất kỳ
thư mục cha nào.

| Tùy chọn | Tác dụng |
| --- | --- |
| `-c, --config <path>` | Đường dẫn tường minh tới `omnitron.config.ts` |
| `-p, --project <name>` | Tên dự án ban đầu (mặc định: tự động phát hiện từ CWD) |
| `-f, --foreground` | Chạy daemon gắn với terminal hoặc supervisor |
| `--no-infra` | Bỏ qua việc cấp phát hạ tầng Docker |
| `--no-watch` | Tắt tính năng theo dõi tệp trên toàn daemon |
| `--master` | Lần chạy đầu: cấu hình làm master trong một cluster |
| `--slave [host:port]` | Lần chạy đầu: cấu hình làm slave; tùy chọn địa chỉ master |
| `--webapp` / `--no-webapp` | Bật/tắt tự động khởi chạy giao diện console UI |

Khởi chạy ở chế độ foreground sẽ trao quyền điều khiển cho vòng đời daemon chứ không phải trình xử lý thoát của CLI. Tiến trình tiếp tục phục vụ RPC sau khi khởi tạo; Titan đảm nhiệm việc tắt tiến trình. Nếu daemon đang chạy, một lệnh `up --foreground` khác sẽ báo cáo trạng thái đó và kết thúc mà không khởi chạy bộ điều khiển thứ hai.

### `omnitron down` {#omnitron-down}

Dừng daemon — dừng nhẹ nhàng (gracefully) mọi dự án, stack và
container hạ tầng được quản lý thuộc bản cài đặt độc lập này. Hỗ trợ cờ toàn cục
`--json` và thoát với mã khác 0 nếu việc tắt thất bại hoặc không thể kết nối tới daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Kiểm tra tính khả dụng của công cụ build, năng lực builder đã cấu hình, các tác vụ đang hoạt động và đang chờ,
cũng như khả năng hỗ trợ xuất bản lên kho lưu trữ dùng chung (shared-store). Hỗ trợ `--json` cho các cổng kiểm tra CI hoặc
pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Liệt kê các tác vụ build của bộ điều khiển, tùy chọn giới hạn trong một `[project]` đã đăng ký.
Hỗ trợ `--json` cho các client agent hoặc CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Đọc thông tin một tác vụ build theo ID, bao gồm các cổng kiểm tra, tiến độ và lỗi gần nhất.
Truyền `--follow` để theo dõi các chuyển pha cho đến khi tác vụ hoàn tất; hỗ trợ
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Hủy một tác vụ build đang chờ hoặc đang thực thi theo ID mà không ảnh hưởng đến các slot đang được
dự án khác nắm giữ. Hỗ trợ `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Đọc quyết định tiếp nhận triển khai cho một stack cục bộ hoặc từ xa bằng cùng
phương thức chỉ đọc như hộp thoại triển khai trên Console. Hỗ trợ `--json` và
thoát với mã khác 0 nếu bị từ chối.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: rà soát việc khởi động lại ứng dụng trên cùng owner và các container được giữ lại |
| `--add-application <name>` | Khi dùng cùng `--infrastructure preserve`, rà soát việc thêm một ứng dụng độc lập (không có phụ thuộc khởi động hoặc migration) trên nút nhận có hỗ trợ `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Khi dùng cùng `--infrastructure preserve`, rà soát việc quay lui từ một lần mở rộng đơn ứng dụng (truyền bản rà soát kết quả vào `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Kiểm tra lại chính xác một nguồn thay thế đã được chuẩn bị sẵn |
| `--recovery-release <id>` | Rà soát một bản phát hành quay lui đã đủ điều kiện ghi trên schema đã được migrate |
| `--recovery-run <uuid>` | ID lượt chạy kiểm định gốc (native) cho bản phát hành khôi phục |
| `--recovery-probe <commit>` | Git commit đầy đủ của probe khôi phục ứng dụng đã được kiểm định |
| `--first-write` | Kiểm tra các ứng dụng được giám sát và điều kiện tiếp nhận ghi lần đầu cho một migration bổ sung |
| `--verify-run <uuid>` | Đọc lại một bản sao vật lý đã đóng gốc trong quá trình kiểm tra ghi lần đầu |

### `omnitron ping` {#omnitron-ping}

Thăm dò xem daemon có phản hồi trên socket của nó hay không. Mã thoát `0` nghĩa là có thể kết nối;
khác 0 nghĩa là daemon đã dừng hoặc không thể kết nối. Hỗ trợ `--json`.

### `omnitron kill` {#omnitron-kill}

Buộc kết thúc tiến trình daemon cục bộ khi `omnitron down` không phản hồi. Không
thực hiện xả kết nối ứng dụng nhẹ nhàng (graceful draining); hãy kiểm tra các tiến trình đang chạy và biên nhận của owner
sau đó.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Đăng ký các tiến trình của nền tảng với hệ điều hành. Ở chế độ thường trú (resident mode),
owner giữ cho các ứng dụng chạy trong khi guardian độc lập giám sát
backend. Ở chế độ ghép nối (coupled mode), daemon cũng sở hữu các tiến trình ứng dụng, do đó lỗi
của nó có thể làm gián đoạn ứng dụng. Giám sát cấp hệ điều hành và giám sát ứng dụng có
trách nhiệm tách biệt.

| Lệnh | Tác dụng |
| --- | --- |
| `omnitron service install` | Đăng ký giám sát cấp hệ điều hành; chế độ thường trú yêu cầu backend và owner phải đang dừng |
| `omnitron service install --prepare` | Chuẩn bị các định nghĩa dịch vụ owner/backend độc lập mà không cần dừng tiến trình |
| `omnitron service install --prepare --owner-runtime <sha256>` | Chuẩn bị một phiên bản owner đã cài đặt tách biệt với guardian/backend được chọn |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Tài khoản dịch vụ Linux chuyên dụng xuất bản bản ghi giám sát đã được kiểm tra và giữ lại bản ghi tiền nhiệm. |
| `omnitron service system-pair <action>` | Quản trị viên máy chủ rà soát, cài đặt hoặc khởi chạy cặp systemd chuyên dụng. Thao tác cài đặt và khởi chạy yêu cầu bản rà soát chính xác. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Đọc cả hai bản xem trước runtime được giữ lại dưới danh tính dịch vụ Linux chuyên dụng. |
| `omnitron service system-transition <operation>` | Giám sát quá trình chuyển đổi cặp systemd đã được rà soát (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` cũng chấp nhận mã SHA-256 của tệp `prepared.json` trước đó khi thay thế một toán tử trực tiếp không tương thích đã bị từ chối. |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Kiểm tra hoặc khôi phục hàng rào staging thụ động cũ (legacy) trong quá trình chuyển đổi phân phối hệ thống Linux |
| `omnitron service recover-installation` | Kiểm tra hoặc khôi phục quá trình cài đặt dịch vụ hệ điều hành bị gián đoạn |
| `omnitron service uninstall` | Dừng daemon đang được giám sát và gỡ bỏ dịch vụ |
| `omnitron service status` | Kiểm tra xem hệ điều hành có đang giám sát hay không và thông tin báo cáo |

Quá trình chuẩn bị mặc định gán cả hai vai trò cho runtime đóng kín (sealed runtime) đã chọn. `--owner-runtime`
chọn một owner khác đã được cài đặt và xác minh bằng mã SHA-256 đầy đủ của nó. Tệp thực thi gốc (native executable)
và các khả năng được khai báo của nó phải đáp ứng backend đã chọn. Hãy cài đặt
với cùng mã băm owner, mã băm backend đã chọn và phạm vi dịch vụ sau khi tắt máy chủ theo đúng
bản rà soát. Lặp lại `service install --prepare` trong khi đang dừng để rà soát các
vai trò đã cài đặt khác nhau. Kế hoạch đã lưu vẫn phải thuộc về cùng một instance, thư mục
thực thi, phạm vi và các dịch vụ gốc; môi trường riêng tư đã xác thực của nó được bảo toàn
chính xác, bao gồm cả các secret không có trong shell hiện tại. Các bản ghi đã lưu không hợp lệ
sẽ từ chối quá trình chuẩn bị. Việc cài đặt duy trì đối khớp vai trò nghiêm ngặt dưới khóa
thao tác runtime và yêu cầu các tiến trình đã dừng cùng các dịch vụ gốc ở trạng thái tĩnh (quiescent);
chỉ riêng việc thiếu PID là chưa đủ. Nó không tự động dừng dịch vụ, chọn phương án dự phòng hoặc
nâng cấp khả năng của owner cũ. Các bản cập nhật chỉ dành cho backend sử dụng `backend upgrade` và giữ nguyên
owner hiện tại.

| Nền tảng | Phạm vi (`--scope user\|system`) | Thành phần được ghi |
| --- | --- | --- |
| macOS | `user` (mặc định cho master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ thường trú) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ thường trú) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ thường trú) |
| Linux | `system` (mặc định cho slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ thường trú) |

**Việc khởi động lại chỉ diễn ra khi gặp sự cố (crash-only)**, vì vậy `up` và `down` vẫn giữ nguyên ý nghĩa
ban đầu. Một lệnh `omnitron down` nhẹ nhàng sẽ thoát với mã 0 và giữ nguyên trạng thái dừng; một
sự cố hoặc tín hiệu `SIGKILL` thoát bất thường và sẽ được khởi chạy lại
(`KeepAlive={SuccessfulExit:false}` trên launchd, `Restart=on-failure`
trên systemd). Việc cài đặt dịch vụ không làm mất đi khả năng sử dụng `down` của
bạn.

Ở chế độ ghép nối, trình giám sát chạy cùng tệp `daemon-entry.js` mà `omnitron up`
fork ra — một luồng mã daemon duy nhất với hai trình khởi chạy — và điểm vào
đó giữ một cơ chế bảo vệ PID đơn thể (single-instance pid guard), do đó cả hai không bao giờ có thể cùng
bind một lúc.

## SDK phát triển {#development-sdk}

Từ phiên bản Omnitron 0.4.9, việc khởi chạy hoặc khởi động lại ứng dụng nguồn sẽ làm mới
các ngữ cảnh esbuild hiện có của nó trước khi chạy. Một bản cài đặt gói đã được sửa chữa sẽ
được phân giải lại ngay cả khi các tệp mã nguồn ứng dụng không thay đổi. CLI và RPC chỉ
báo cáo thành công cho các ứng dụng đã được xác nhận trực tuyến; hãy kiểm tra lần khởi chạy bị lỗi hoặc
đang diễn ra trước khi thử lại.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron sdk init` | Chuẩn bị hook pnpm cho workspace tiêu thụ và lockfile phân phối |
| `omnitron sdk dev [checkout]` | Chọn một SDK cục bộ và theo dõi nó; `--stack <name>` bật tính năng làm mới các ứng dụng cục bộ đang được theo dõi; `--reuse-only <digest>` tái sử dụng bản dựng đã xác minh mà không dựng lại |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Dựng SDK, khởi chạy một working tree cục bộ đã dừng trên hạ tầng đã được xem xét và tiếp tục theo dõi. Thêm `--no-watch` để chạy một lần duy nhất. |
| `omnitron sdk status [--stack <name>] [--explain]` | Xác minh các import và hiển thị nguồn đang hoạt động. Đối với một stack, so sánh các đầu ra SDK và các thế hệ owner hiện tại của nó với biên nhận làm mới đã ghi nhận. `--explain` chạy chẩn đoán ngoại tuyến đối với siêu dữ liệu registry cục bộ, bản sửa đổi/cây checkout, lockfile/đầu vào, các phiên bản SDK đã phân giải và `previous.identity` (`device-changed-without-uuid`; các biên nhận macOS mới ràng buộc APFS volume UUID + inode) mà không liên hệ với owner (`admission: "not-checked"`). Hỗ trợ cờ toàn cục `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Xác nhận một lần khởi chạy `preserve` mới (hoặc một thay đổi giới hạn trong `staticCheckoutFiles` đã khai báo) trên một registry SDK đã được chấp nhận và không thay đổi mà không chạm tới các stack khác. Chấp nhận ID commit của consumer dạng SHA-1 (40 ký tự hex) hoặc SHA-256 (64 ký tự hex) viết thường đầy đủ khớp với định dạng đối tượng của repository. |
| `omnitron sdk prepare [checkout] --check` | Kiểm tra xem lựa chọn phát triển tiếp theo có cần một snapshot khôi phục hay không. Bỏ `--check` để giữ lại snapshot đó trong khi các consumer đang phục vụ. |
| `omnitron sdk reconcile --stack <name> --check` | Kiểm tra một lần khởi chạy SDK đã ghi nhận đối chiếu với owner. Bỏ `--check` để xác nhận một lần khởi chạy đã được ghi nhận. |
| `omnitron sdk adopt --stack <name> --check` | Khi các consumer đã dừng, xem xét các tệp hiện tại. `--review <digest>` chấp nhận trạng thái đã xem xét và lưu giữ lần thử chưa chắc chắn trước đó trong lịch sử. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Khôi phục hoặc chuẩn bị một chuyển đổi registry SDK đóng băng đã được xem xét kèm theo các tạo phẩm khôi phục rõ ràng (xác minh đầy đủ ID đối tượng consumer SHA-1/SHA-256; ở lần chuyển đổi đầu tiên khi chưa có biên nhận SDK trước đó, có thể giữ lại chính xác một bản vá `@omnitron-dev/prism` đã commit để khôi phục trong `plan.before.rollbackPatch`; đặt `OMNITRON_SDK_INSPECTION_PNPM` thành đường dẫn tuyệt đối tới tệp thực thi pnpm khi kiểm tra một dự án cục bộ ngang hàng đang ghim phiên bản pnpm khác) |
| `omnitron sdk vendored` | Khôi phục các tệp lưu trữ SDK đã commit và xác minh tính toàn vẹn của lockfile, các tệp đã cài đặt và các gói bắc cầu |
| `omnitron sdk recover [--stack <name>]` | Khôi phục các byte SDK và liên kết phụ thuộc đã được giữ lại mà không cần dựng lại hoặc cài đặt lại |

Mỗi lệnh đều chấp nhận `--project-dir <path>`. Lựa chọn của nhà phát triển chỉ có hiệu lực cục bộ trên máy.
Trình theo dõi chạy ở tiền cảnh của `sdk dev`; việc lưu lựa chọn không
tạo ra trình theo dõi chạy nền. Hãy giữ lệnh đó tiếp tục chạy hoặc chạy lại nó sau khi thoát.

`recover` yêu cầu một chuyển đổi đã được giữ lại với quyền sở hữu tệp đã xác minh và các ứng dụng
nguồn đã dừng. Với `--stack`, lệnh này cũng kiểm tra stack cục bộ được đặt tên. Nó
từ chối ghi đè các chỉnh sửa không liên quan hoặc các đầu ra có quyền sở hữu chưa được ghi nhận
trước khi quá trình dựng hoặc cài đặt bị gián đoạn. Quá trình khôi phục chỉ phục hồi các byte và liên kết; nó
không khởi động lại ứng dụng hoặc chứng nhận trạng thái sẵn sàng của chúng. Hãy kiểm tra `sdk status`
và trạng thái stack đã xem xét trước khi tiếp tục công việc.

Từ phiên bản Omnitron 0.4.9, `sdk status` cũng xác minh các đầu vào dựng Turbo hiện tại,
trình tạo Node gốc và các digest đầu ra. Lệnh chỉ báo cáo bản dựng hiện tại
khi chúng khớp với điểm kiểm tra bản dựng đã lưu. Mã nguồn hoặc phần phụ thuộc bị thay đổi, bản dựng
chưa hoàn tất hoặc điểm kiểm tra cũ hơn sẽ yêu cầu chạy `sdk dev` để dựng lại; việc kiểm tra
không bao giờ cài đặt, dựng hoặc khởi động lại ứng dụng.

Đối với một stack đang chạy bản cài đặt registry SDK đã được xác nhận, `sdk status --stack`
cũng xác minh các thế hệ ứng dụng mới được tạo ra bởi một chuỗi các bản cập nhật runtime
`local-sync` đã được chấp nhận (sử dụng đường cơ sở `registrySdk` chỉ đọc
được đính kèm bởi `runtime update prepare` khi một `registeredPath` được liên kết phân giải về
`root` vật lý của nó và các thế hệ đang phục vụ, ID owner, ID dừng được giữ lại và
danh mục khớp nhau qua các bước chuẩn bị, tiếp nhận, khôi phục và chấp nhận). `registrySdk` chỉ là
bằng chứng đường cơ sở cho `sdk status --stack` — nó không bao giờ thay đổi các biên nhận
cài đặt hoặc ủy quyền lựa chọn SDK, khôi phục, đối chiếu hay di chuyển, và
không thể được cấp bởi một kế hoạch bị hủy bỏ, hoàn tác, dừng/khởi động thông thường,
`preservationRenewal` hoặc checkout đã thay đổi. Trong quá trình giữ lại SDK, các dòng tiến trình
báo cáo số tệp thông thường, liên kết tượng trưng và MiB logic đã hoàn thành tối đa một lần
mỗi 2 giây (và một lần tại `verify`).

Việc theo dõi SDK sử dụng Xec Loader để quan sát hệ thống tệp. Từ phiên bản Omnitron 0.4.9, các thư mục được theo dõi và tệp dùng chung tuân theo đồ thị tác vụ Turbo; các đầu vào của Turbo quyết định liệu một thay đổi có yêu cầu dựng lại hay không. Hãy khai báo các đầu vào dựng trong Turbo, bao gồm cả các trình sinh mã và cấu hình dùng chung. Các thư mục gốc theo dõi không được hỗ trợ hoặc không giới hạn sẽ tạo ra lỗi rõ ràng. Các thao tác lưu nguyên tử được phát hiện, các thay đổi được gộp lại, và các chỉnh sửa thực hiện trong khi đang dựng sẽ được xử lý sau đó. Đầu ra được tạo ra và các phần phụ thuộc đã cài đặt không kích hoạt vòng lặp dựng lại. Việc hủy bỏ sẽ đóng các trình theo dõi và đợi bản dựng đang chạy ổn định xong.
Xem [phát triển SDK cục bộ và triển khai registry](./releases.md#local-sdk-development-and-registry-deployments).

## Quản lý dự án {#project-management}

Một *dự án* là một repository chứa nhiều stack được đặt tên. Hãy đăng ký repository
một lần; các cấu hình trong thư mục con sẽ đóng góp các stack cho owner đó. Xem
[dự án và stack](./projects.md) để biết cách kết hợp và hợp nhất an toàn.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron project add <name> <path>` | Đăng ký một repository một lần |
| `omnitron project configuration list <project>` | Liệt kê các nguồn cấu hình thuộc sở hữu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Nhập mọi stack nguồn; tùy chọn `--registration` giữ nguyên một namespace cũ hơn |
| `omnitron project configuration detach <project> <name>` | Khôi phục một nguồn đã nhập thành một đăng ký độc lập mà không cần khởi động lại ứng dụng |
| `omnitron project topology` (dự án tùy chọn, `--stack <name>`) | Các phần phụ thuộc đã cấu hình và cảnh báo phạm vi bao phủ; hỗ trợ cờ toàn cục `--json` |
| `omnitron project list` (bí danh `proj list`) | Liệt kê các dự án đã đăng ký |
| `omnitron project remove <name>` | Hủy đăng ký (không xóa tệp) |
| `omnitron project scan` | Quét quá trình khởi tạo ứng dụng và báo cáo các yêu cầu hạ tầng của chúng |

Bí danh: `omnitron proj` hoạt động giống hệt `omnitron project`.

## Quản lý stack {#stack-management}

Một *stack* là một môi trường được đặt tên bên trong một dự án (các giá trị điển hình: `dev`, `staging`, `prod`). Stack giới hạn phạm vi triển khai và hạ tầng cho một tập con các ứng dụng của dự án.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron stack list [-p project]` (bí danh `stacks list`) | Tất cả các stack trên mọi dự án (lọc bằng `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tạo một stack mới (`-t, --type local\|remote\|cluster`, mặc định `local`; `-a, --apps` danh sách tên phân tách bằng dấu phẩy hoặc `all`, mặc định `all`) |
| `omnitron stack delete <project> <stack>` | Xóa một stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Trạng thái theo từng ứng dụng bên trong stack (và tùy chọn chờ xác nhận triển khai từ xa) |
| `omnitron stack progress <project> [stack]` | Quan sát truyền tải từ xa mới nhất theo từng stack, nút và ứng dụng, bao gồm ID thao tác và mọi ID bản phát hành |
| `omnitron stack diagnose <project> <stack>` | Kiểm tra điều kiện tiên quyết ở chế độ chỉ đọc và các thay đổi dự kiến trước khi khởi động |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Xem trước hoặc xác nhận của quản trị viên đối với [các quan sát container được giữ lại](#revalidate-local) (`--checkout-restart` làm cầu nối với một backend cục bộ trước đó có từ trước khi có cơ chế khôi phục khởi động lại gateway theo checkout). Giữ nguyên trạng thái đang dừng hoặc đang chạy của các ứng dụng như hiện tại. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Xem trước hoặc xác nhận của quản trị viên đối với một thao tác [tải lại Lua của gateway cục bộ](#reload-local-gateway) trên một stack working-tree cục bộ đang chạy với các container được giữ lại (`--revalidate` kiểm tra sau khi Docker khởi động lại). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Xem xét thay đổi gateway cục bộ sau khi khởi động nguội mà không khởi chạy ứng dụng.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Tải bản phát hành còn thiếu từ kho lưu trữ đã cấu hình, kiểm tra điều kiện chấp nhận ở đích và chuẩn bị các tệp lưu trữ trên stack cục bộ hoặc từ xa |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Khởi động stack. Một bản phát hành được chỉ định tường minh sẽ trở thành lựa chọn cục bộ bền vững. Các lần khởi động sau sẽ tái sử dụng nó. Với `--infrastructure preserve`, `--add-application` / `--return-expansion` áp dụng hoặc hoàn tác việc mở rộng một ứng dụng đơn lẻ. |
| `omnitron stack start <project> <stack> --working-tree` | Khởi động một stack cục bộ đang dừng từ mã nguồn đã đăng ký của nó và xóa lựa chọn bản phát hành của nó. Các stack chỉ dùng bản phát hành sẽ từ chối tùy chọn này. |
| `omnitron stack resume <project> <stack>` | Tiếp tục chạy bản phát hành được giữ lại trên các nút trong một lần dừng cụm đã xác nhận. Kết quả một phần hoặc chưa được xác nhận sẽ thoát với mã khác 0. Kiểm tra từng nút trong đầu ra `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Kiểm tra mọi đích bằng `--dry-run`. Mặc định sẽ dừng các ứng dụng và container, giữ lại các volume. Thêm `--keep-infrastructure` để dừng ứng dụng trong khi vẫn giữ lại container và quyền sở hữu. Dùng cùng chế độ và digest đó khi thực thi. |
| `omnitron stack runtime <project> <stack>` | Hiển thị chi tiết runtime (các container, cổng) |

Thao tác dừng bảo trì chỉ dành cho ứng dụng cũng vô hiệu hóa việc tự động tiếp tục ứng dụng và giữ lại bản phát hành đã chọn. Việc khởi động lại backend hoặc owner sẽ không khởi động lại ứng dụng; hãy dùng lệnh `stack start` tường minh. Cả hai chế độ dừng đều dùng chung quyền hạn, bước xem xét, hàng rào thực thi và biên nhận theo từng nút. Một nút từ xa đời cũ không thể xác nhận việc giữ lại sẽ chặn bước chuẩn bị thay vì nhận phương án dự phòng mang tính phá hủy. Xem [các thao tác dừng stack đã xác nhận](./projects.md#confirmed-stack-stops).

### Sau khi Docker cục bộ khởi động lại {#revalidate-local}

Nếu chính các container đó khỏe mạnh trở lại nhưng thế hệ quan sát được của chúng đã thay đổi, quản trị viên có thể xem xét bằng chứng trên backend đang chạy. Việc này yêu cầu một stack cục bộ đã đăng ký sở hữu hạ tầng của riêng nó, một cấp phát được giữ lại và một phê duyệt khởi động bảo toàn hiện có.

```bash
omnitron --json stack revalidate sample dev
```

So sánh dự án, stack, các ID container và những thay đổi trong bản xem trước. Kiểm tra `data.launch` trước khi quyết định có xác nhận hay không.

| Điều gì đã thay đổi? | `data.launch` | Tác dụng của việc xác nhận |
| --- | --- | --- |
| Phê duyệt vẫn khớp | `unchanged` | Phê duyệt khởi chạy đã lưu vẫn còn hiệu lực. |
| Chỉ quan sát gốc khác đi | `renew` | Omnitron gia hạn phê duyệt bằng quan sát đó. |
| Không thể tái tạo lần khởi chạy trước từ bằng chứng mới | `separate-review-required` | Hệ thống giám sát nhận quan sát mới. Phê duyệt khởi chạy đã lưu giữ nguyên không đổi. |

Nếu quá trình khởi động cần một bước xem xét riêng, hãy kiểm tra bằng
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Để xác nhận, hãy truyền chính xác `data.digest` vào
`omnitron stack revalidate sample dev --review <digest>`. Lệnh này sẽ kiểm tra lại các container. Một container thay thế hoặc chủ sở hữu, cấu hình hay ràng buộc ingress bị thay đổi sẽ chặn việc xác nhận. Không bước nào trong số này khởi động ứng dụng, cấp phát container, chọn bản phát hành hay chạy migration.

### Tải lại mô-đun Lua của gateway cục bộ {#reload-local-gateway}

Trên một stack working-tree cục bộ đang chạy, được sở hữu độc lập với một container gateway được giữ lại, quản trị viên có thể xem xét và tải lại một tệp `lua/*.lua` hiện có duy nhất (quyền `0644`) đã thay đổi giữa hai Git commit 40 ký tự phân biệt mà không cần dừng ứng dụng hay thay thế container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Chế độ xem trước đọc cả hai commit từ các đối tượng Git cục bộ, xác minh rằng HEAD, Git index và các tệp đang mount trực tiếp khớp với `--to`, xác thực bốn mount chỉ đọc của gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`), và trả về `operation: "reload"` (hoặc `"adopt"` khi một lần tải lại đã xác nhận trước đó chỉ đang chờ đối soát của bộ giám sát) cùng với một `digest` SHA-256 dài 64 ký tự. Xác nhận bằng `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Thao tác tải lại kiểm thử cấu hình OpenResty, ghi một biên nhận ý định riêng tại `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, gửi một tín hiệu `HUP`, chờ các worker thay thế dưới cùng tiến trình master, và chỉ gia hạn phê duyệt khởi động đã lưu khi `launch` là `renew`. Nếu xác nhận RPC bị mất trong quá trình xác nhận, CLI sẽ thoát với mã khác 0 kèm `outcome: "unknown"` và không tự động thử lại; hãy kiểm tra stack và xem trước lại trước khi thực hiện hành động khác.

Đối với stack cục bộ đã tắt, hãy dùng `--retained-stop <uuid>` cùng lần dừng `--keep-infrastructure` hiện tại đã hoàn tất (một lần dừng gateway nguội khi không có bộ giám sát hạ tầng nào đang chạy sẽ đặt `coldGateway: true` trong `stack stop --keep-infrastructure --dry-run` và yêu cầu xác nhận kiểm kê độc lập cùng `--review <digest>` tường minh, ghi nhận `retainedGatewaySha256`). `--revalidate` và `--retained-stop` loại trừ lẫn nhau, và `--retained-stop` phải là một UUID v4 viết thường. Hãy kiểm tra mọi ID container được giữ lại, thời gian khởi động và mã băm Lua. Giữ nguyên các commit và UUID dừng khi thêm `--review <digest>`. Bản xem trước và xác nhận báo cáo `savedStart: null` và `launch: "separate-review-required"`. Các ứng dụng vẫn ở trạng thái dừng. Biên nhận gateway không cấp quyền cho SDK, sao lưu hay migration cơ sở dữ liệu.

### Khởi động lại với hạ tầng được bảo toàn {#restart-with-preserved-infrastructure}

Đối với bản phát hành được giữ lại, hãy kiểm tra khởi động bảo toàn trước khi thực thi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Sau lần dừng đã được xem xét, hãy dùng digest trả về cho chính lần khởi động đó:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Khởi động bảo toàn kiểm tra lại điều kiện chấp nhận bản phát hành và bằng chứng hạ tầng gốc. Nó bỏ qua bước cấp phát, thiết lập, migration, tải lên tài nguyên tĩnh và cấp phát môi trường; bất kỳ sai lệch nào đều khiến lần khởi động bị từ chối. Thay đổi về runtime hoặc đường dẫn cài đặt có thể làm mất hiệu lực của digest trước đó, đòi hỏi phải xem xét lại từ đầu.

`stack stop --keep-infrastructure` chọn bền vững chính sách bảo toàn. Một lần khởi động thông thường hoặc tự động khởi động không thể âm thầm thay thế nó bằng đối soát. Tùy chọn `--infrastructure reconcile` tường minh là một thao tác cấp phát, thiết lập và migration được xem xét riêng biệt. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership) để biết ranh giới trách nhiệm.

Trước lần khởi động đầu tiên hoặc sau khi thay đổi môi trường:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Báo cáo tương tự xuất hiện trong **Stacks → Diagnose** trên Console. JSON bao gồm `checkedAt`, `durationMs`, `status`, `checks` có cấu trúc và phạm vi `deferred` tường minh. Mã thoát `0` nghĩa là các kiểm tra điều kiện tiên quyết đã đạt, có thể kèm theo việc tạo mới/tải xuống dự kiến; `1` nghĩa là phát hiện yếu tố chặn; `2` nghĩa là bằng chứng chưa đầy đủ hoặc yêu cầu thất bại. Việc kiểm tra điều kiện tiên quyết thành công không chứng nhận cho migration cơ sở dữ liệu hay quá trình khởi động ứng dụng. Không có thao tác cấp phát hay migration nào được thực hiện.

Các kiểm tra Docker cục bộ bao gồm quyền sở hữu container đã khai báo, thay đổi đặc tả, tình trạng hoạt động, tính khả dụng của image và named volume, bind mount và xung đột cổng trên máy chủ. Các kiểm tra trên máy chủ đích từ xa vẫn được đánh dấu là chưa đầy đủ một cách tường minh; `infra inspect` và `node check` cung cấp bằng chứng bổ sung. Cấu hình dự án là cấu hình đã được daemon nạp; hãy tải lại cấu hình sau khi chỉnh sửa các tệp cấu hình dự án.

### Di chuyển một stack đang dừng sang một nút đã được xem xét {#move-a-stopped-stack}

| Lệnh | Điều mà lệnh thiết lập |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Thu thập các khai báo triển khai có tính di động trên máy build đạt chuẩn. |
| `omnitron stack review-host-bindings <project> <stack>` | Đọc cấu hình máy chủ công khai và digest của các unit cho bản phát hành và máy nhận. |
| `omnitron host-config attest <profile>` và `omnitron host-config receive <ticket>` | Chứng thực một cấu hình riêng tư đã cài đặt và cấp quyền cài đặt thụ động ngắn hạn trên máy nhận Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Cài đặt các cấu hình máy chủ đã xem xét bằng ticket của máy nhận. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Kiểm tra các địa chỉ phụ Monero mainnet đã cấp phát với một ví bằng dấu vân tay có salt đọc từ đầu vào chuẩn. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Xem xét bản phát hành và máy nhận của một stack đang dừng. Truyền digest trả về vào `--review` để ghi nhận vị trí đặt đó (xác nhận khởi chạy bằng `stack confirm-start --journal-run <ids...>`). |

Quyết định đặt vị trí xác định đích đến. Hãy xác minh tình trạng runtime và dữ liệu ứng dụng sau khi khởi chạy. [Vòng đời bản phát hành](./releases.md)

## Vòng đời ứng dụng {#app-lifecycle}

`omnitron watch` điều khiển việc theo dõi mã nguồn cho một ứng dụng. Sử dụng `omnitron watch status <app>` để kiểm tra thông tin đăng ký của ứng dụng (in ra `Source build <state> · attempt <N> · accepted <N|none>` khi có), `omnitron watch suspend <app>` để tạm giữ trong khi tiến trình đang chạy và `omnitron watch resume <app> <receipt>` để khôi phục đăng ký đó cho các thay đổi trong tương lai.

Các lệnh này nhận tham số `[app]`. Khi không truyền tên ứng dụng, chúng sẽ
tác động lên **tất cả** các ứng dụng đang được quản lý.

`start`, `stop` và `restart` chỉ xuất đầu ra dạng văn bản và sẽ từ chối `--json` cũng như
`OMNITRON_OUTPUT=json` trước khi bắt đầu hành động. Hãy sử dụng `omnitron list --json`
để quan sát có cấu trúc trạng thái ứng dụng thu được.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron start [app]` | Khởi động một ứng dụng theo tên thông qua daemon đang chạy. Thao tác khởi động toàn hệ thống (fleet-wide) cũng có thể khởi động một daemon đang dừng. |
| `omnitron stop [app] [-f]` | Dừng các ứng dụng đã chọn. Truyền `--force` để yêu cầu dừng cưỡng bức. |
| `omnitron restart [app]` | Dừng + khởi động lại |
| `omnitron reload [app]` | Tải lại tuần tự các tiến trình con được giám sát cho một ứng dụng bootstrap theo tên, dừng lại ngay khi tiến trình con đầu tiên gặp lỗi, thay đổi danh tính hoặc hết thời gian chờ kiểm tra sức khỏe 30 giây. Các ứng dụng cổ điển (classic) sẽ khởi động lại. Lệnh hàng loạt hiện tại thực hiện khởi động lại toàn bộ. |

Hãy sử dụng tên ứng dụng đầy đủ như `omnitron start project/test/api` hoặc `omnitron stop project/test/api` để giới hạn yêu cầu cho một nhóm tiến trình duy nhất. Một ứng dụng hiện có sẽ sử dụng định nghĩa khởi chạy đã đăng ký của nó, kể cả sau khi tải lại dự án. Nếu hai stack dùng chung một tên ngắn, người vận hành bắt buộc phải chọn tên đầy đủ. Khi thiếu handle đã đăng ký, `start` và `restart` sẽ chấp nhận khai báo từ dự án và stack tương ứng. Nếu lệnh khởi động theo tên không thể kết nối tới daemon, lệnh sẽ thoát với mã lỗi. Việc khởi động daemon bằng `omnitron up` cũng có thể khởi động các stack đã cấu hình của nó. Dùng `omnitron stop all` để tác động tới mọi ứng dụng đang được quản lý. Các thao tác này đòi hỏi daemon phải phản hồi. Luôn xác nhận lại trạng thái ứng dụng quan sát được bằng `omnitron list --json` sau khi gặp thông báo daemon không khả dụng hoặc mất kết nối thay vì thử lại một cách mù quáng. Dùng `omnitron down` để tắt daemon một cách tường minh.

Một lệnh `stop` theo tên chỉ điều khiển nhóm tiến trình hiện tại; nó **không** lưu bền vững
việc loại trừ ứng dụng trong một stack đang bật. Một lần khởi động stack sau đó hoặc quá trình
khôi phục khi khởi động máy có thể khởi động lại ứng dụng đó. Không sử dụng biên nhận dừng thành công
như một sự đảm bảo rằng cổng (port) hoặc danh tính workload vẫn còn trống cho tiến trình thay thế.
`stack stop` ghi lại ý định bền vững cho **toàn bộ stack**; nó không thay thế cho việc loại trừ
một ứng dụng trong khi các ứng dụng cùng stack vẫn hoạt động.
[Hợp đồng owner theo phạm vi](./backend-handoff.md#owner-compatibility) cung cấp hàng rào bảo vệ
ở mức thấp hơn, nhưng vòng đời công khai theo từng ứng dụng hiện chưa cung cấp đảm bảo đó.

## Thông tin {#information}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron list` (bí danh `ls`) | Một hàng cho mỗi ứng dụng, sau đó một hàng cho mỗi tiến trình trong topology |
| `omnitron status` | Tổng quan toàn daemon (ứng dụng, thời gian hoạt động, leader, hạ tầng) |
| `omnitron config [--json]` | In cấu hình hệ sinh thái đã được phân giải |
| `omnitron init [--force]` | Tạo cấu hình khởi tạo trong thư mục hiện tại. Việc ghi đè cấu hình hiện có yêu cầu xác nhận hoặc truyền `--force` một cách tường minh. |
| `omnitron init --existing --check` | Xem trước các khai báo framework và cấu hình cho một gói hoặc workspace hiện có. |
| `omnitron init --existing` | Ghi một cấu hình ứng dụng và stack trống để đăng ký. |

Việc hủy lời nhắc ghi đè bằng Ctrl+C sẽ giữ nguyên cấu hình hiện có và thoát với mã trạng thái `130`. Việc thay thế không tương tác (noninteractive) yêu cầu `--force`. Từ Omnitron 0.4.15, `--automation`, `--database` và `--service` chọn các năng lực độc lập cho một [dự án khởi tạo mới](./projects.md#choose-a-project). Đối với các workspace hiện có, hãy làm theo [hướng dẫn đăng ký](./projects.md#bring-an-existing-project).

**Cách đọc các hàng con của `omnitron list`.** Mỗi hàng thụt lề là
một mục trong topology tiến trình của ứng dụng, và hai cột của nó truyền tải
thông tin mà một con số đơn lẻ không thể thể hiện được.

Một mục pool — mục khai báo `instances > 1` — chạy nhiều
tiến trình và hàng đó in ra một trong các pid của chúng, vì vậy nó cũng in ra
số lượng worker đang chạy thực tế: `transform (worker) ×2`. Khi số lượng đó bị
lệch so với khai báo trong topology, nó được hiển thị là `×1/2` màu
vàng; `doctor` cũng báo cáo sự sai lệch tương tự như một phát hiện (finding).

`RST` hiển thị `-`, chứ không phải `0`, khi không có gì đếm số lần khởi động lại của hàng đó.
Supervisor lưu bộ đếm khởi động lại cho từng tiến trình con, và một pool không phải là
một tiến trình con của supervisor, vì vậy đối với hàng của pool, câu trả lời trung thực là
nó không được theo dõi. Hiển thị `0` sẽ khiến "chưa từng khởi động lại" và "không được đếm"
trông giống hệt nhau.

`UPTIME` là thời gian hoạt động của tiến trình có pid được in trên hàng đó —
không phải của toàn ứng dụng. Một tiến trình con vừa khởi động lại một giờ trước thuộc một ứng dụng
đã chạy được một tuần sẽ hiển thị một giờ.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Lệnh này sử dụng cùng các bộ thu thập có giới hạn (bounded collectors) như Console **System**. Một node theo tên được truy vấn qua mạng mesh đã xác thực. JSON bao gồm mục tiêu, thời gian thu thập, mức độ đầy đủ và toàn bộ ảnh chụp nhanh (snapshot). Kiểm tra `snapshot.unanswered` để xem lỗi của từng bộ thu thập. Mã thoát 1 cho biết kết quả đọc không khả dụng, đã cũ hoặc không đầy đủ, hoặc đồng hồ máy chủ chạy nhanh quá mức. JSON vẫn chứa mọi phép đo thành công.

Thao tác khởi động stack cũng trả về kết quả ở định dạng JSON. `outcome: "confirmed"` yêu cầu stack đang chạy, mọi ứng dụng được báo cáo đều trực tuyến và không thiếu hạ tầng hay node nào. Phản hồi một phần sẽ bao gồm các tài nguyên bị ảnh hưởng và đặt mã thoát là 1. Hết thời gian chờ truyền tải (transport timeout) khiến kết quả ở trạng thái chưa được xác nhận. Hãy kiểm tra stack và lịch sử triển khai trước khi lặp lại yêu cầu.

## Giám sát {#monitoring}

Chế độ thường trú (resident mode) sử dụng các dịch vụ owner và backend guardian độc lập. Xem [thay thế backend](./backend-handoff.md#independent-os-supervision) để biết quy trình chuẩn bị, khôi phục sau sự cố, phạm vi hệ thống và ranh giới lỗi của owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Theo dõi nhật ký (logs). Bỏ qua `[app]` để đọc nhật ký của chính daemon.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `-f, --follow` | Truyền trực tuyến (stream) các bản ghi mới |
| `-n, --lines <N>` | Hiển thị N bản ghi cuối cùng (mặc định `50`) |
| `-l, --level <lvl>` | Mức độ nghiêm trọng tối thiểu cho `trace`, `debug`, `info`, `warn`, `error` hoặc `fatal`. Dùng `unknown` hoặc một mức do ứng dụng định nghĩa để khớp chính xác. |
| `-g, --grep <pattern>` | Lọc theo biểu thức chính quy (regex) của thông điệp |
| `--file` | Đọc từ các tệp nhật ký (tự động dự phòng khi daemon ngoại tuyến) |
| `--status` | Hiển thị trạng thái thu thập cục bộ, hàng đợi bền vững và ghi nhận vào cơ sở dữ liệu |
| `--node <name-or-id>` | Đọc các bản ghi được nhân bản từ một node từ xa đã đăng ký; không bao giờ quay về đọc tệp cục bộ |

Sử dụng handle ứng dụng đầy đủ để chẩn đoán trong môi trường production:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` phân giải tên node hoặc tiền tố ID duy nhất thông qua registry và sử dụng
cùng hợp đồng `OmnitronLogs.streamLogs` như Console. `--node` và `--file`
loại trừ lẫn nhau. Bỏ qua `--node` để thao tác trên máy cục bộ. Đầu ra JSON ghi lại
nguồn và node; kết quả rỗng không chứng minh rằng không có yêu cầu nào xảy ra.

### `omnitron monit` {#omnitron-monit}

Bảng điều khiển tương tác trên terminal hiển thị trạng thái trực tiếp theo từng tiến trình, CPU, bộ nhớ RSS
và số lần khởi động lại. Nhấn `q` để thoát; từ chối `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Báo cáo sức khỏe tổng hợp của daemon và ứng dụng từ các chỉ báo `titan-health`.
Bỏ qua `[app]` để xem tóm tắt toàn bộ daemon; hỗ trợ `--json` và thoát với mã khác 0
khi trạng thái tổng thể bị suy giảm (degraded) hoặc không khỏe mạnh (unhealthy).

### `omnitron metrics [app]` {#omnitron-metrics-app}

Ảnh chụp nhanh về CPU, bộ nhớ, độ trễ, bộ đếm RPC hiện tại và xác nhận lưu trữ chỉ số
(`storage.status`). Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--local-postgres-waits` | Kiểm tra tổng hợp thời gian chờ (aggregate waits), bộ đếm bảng, `databaseBytes` của toàn cơ sở dữ liệu, kích thước relation (`metrics_samples`, `logs`, `sync_ingested`) và kích thước/số lần quét chỉ mục `metrics_samples` bằng hồ sơ PostgreSQL của control-plane cục bộ |

### `omnitron telemetry reset` {#telemetry-reset}

Quản trị viên có thể đặt lại riêng biệt các chỉ số (metrics) và nhật ký vận hành (operational logs) trong CLI hoặc Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Quản trị viên có thể xem trước dung lượng lịch sử đã chọn bằng `--dry-run` (mặc định). `--scope` chấp nhận `metrics`, `logs` hoặc `both`. `--review` và `--receipt` yêu cầu một UUID v4 chữ thường và không thể kết hợp với nhau hoặc với `--dry-run`; các cờ `--scope`, `--review` hoặc `--receipt` trùng lặp và các tham số vị trí dư thừa sẽ bị từ chối. Thao tác đặt lại sẽ xóa vĩnh viễn lịch sử đó cho tất cả ứng dụng trong cơ sở dữ liệu PostgreSQL của controller (`public.metrics_samples` và/hoặc `public.logs`), bao gồm cả các bản sao đã đồng bộ. Bản ghi kiểm toán (audit records), biên nhận đồng bộ, tệp nhật ký, bản sao lưu và cơ sở dữ liệu từ xa vẫn còn nguyên vẹn. Các bản ghi đang xếp hàng hoặc bản ghi mới vẫn có thể xuất hiện sau khi đặt lại.

Xác nhận một lần bằng `--review <uuid>` trong cùng phiên và phạm vi trong vòng hai phút. Các lỗi xác thực trước khi bắt đầu sẽ báo cáo `outcome: "not-started"`. Nếu phản hồi xác nhận bị mất, CLI thoát với mã trạng thái `1` và trả về `{ scope, outcome: "unknown", receiptCommand }`; hãy kiểm tra `--receipt <uuid>` với cùng phạm vi thay vì lặp lại lệnh đặt lại.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Kiểm tra trạng thái sức khỏe do ứng dụng báo cáo, trạng thái sẵn sàng (readiness) đã khai báo và tính khả dụng HTTP/TCP.
Một tiến trình đang chạy hoặc mã HTTP 200 không thể ghi đè một kiểm tra ứng dụng bị lỗi. Khi không có tên ứng dụng,
lệnh sẽ bao gồm mọi ứng dụng cục bộ và hạ tầng stack đã khai báo.

Dùng `omnitron --json health-check [app]` để nhận cùng báo cáo có cấu trúc. Cả chế độ
cho người đọc và JSON đều thoát với mã trạng thái 1 khi bất kỳ kiểm tra nào bị suy giảm hoặc không khỏe mạnh;
đầu ra JSON giữ nguyên từng kiểm tra riêng lẻ và lý do của chúng.

### `omnitron discover` {#omnitron-discover}

Quét các container Docker cục bộ và các máy chủ SSH đã đăng ký thông qua
`OmnitronDiscovery.scanAll` để phát hiện các tiến trình và container do Omnitron quản lý
nhưng chưa được theo dõi trong registry. Hữu ích khi tiếp nhận một hệ thống hiện có.

## Mở rộng quy mô {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Thay đổi kích thước một pool tiến trình đã khai báo trong một ứng dụng bootstrap đang chạy. Tên tiến trình
là bắt buộc; các ứng dụng cổ điển (classic) và tiến trình singleton không thể thay đổi kích thước.
Số lượng (`count`) phải là một số nguyên dương an toàn. Một pool cố định chấp nhận từ 1 đến
`maxInstances` đã cấu hình của nó (hoặc kích thước đã khai báo khi không cấu hình giá trị tối đa).
Một pool tự động giữ nguyên kích thước ban đầu đã khai báo làm mức tối thiểu và sử dụng mức tối đa
đã cấu hình, hoặc gấp bốn lần kích thước ban đầu nếu bỏ qua.

Thao tác này thay đổi thành phần runtime cho đến khi khởi động lại. Nó không viết lại cấu hình
ứng dụng; việc khởi động lại sẽ khôi phục kích thước đã khai báo và chế độ tự động mở rộng vẫn
tiếp tục hoạt động. Kết quả trả về số lượng quan sát được của pool đã chọn. Đối với các agent,
`omnitron --json scale <app> <count> --process <name>` trả về yêu cầu,
kết quả quan sát và `lifetime: "until-restart"`. Nếu một yêu cầu đã gửi bị hết thời gian chờ hoặc
kết quả không rõ ràng, hãy kiểm tra pool đó trước khi thử lại.

Owner phải công bố năng lực `processPoolResize@1`. Một owner cũ hơn sẽ từ chối yêu cầu
mà không làm thay đổi ứng dụng. Việc chỉ cập nhật backend sẽ không bổ sung năng lực này
cho một owner đang chạy.

## Chẩn đoán {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Quét một lượt toàn bộ bản cài đặt, báo cáo các sự cố kèm bằng chứng
nhận diện và câu lệnh để khắc phục.

Lệnh này đọc trực tiếp cơ sở dữ liệu thay vì đi qua daemon,
vì một daemon bị mất schema vẫn có thể phản hồi RPC bình thường.

**Những gì lệnh kiểm tra.** Mỗi `id` của kết quả phát hiện đều bắt đầu bằng khu vực
mà nó xuất phát, nên bảng này chính là danh sách mà đầu ra sử dụng:

| Khu vực | Nội dung kiểm tra |
| ---- | ---------------- |
| `daemon` | Liệu daemon có phản hồi không, tốc độ ra sao, có vừa khởi động lại gần đây không, có đang tổng hợp metrics không |
| `app` | Các ứng dụng được quản lý cùng các tiến trình con của chúng, và đối chiếu các cổng mà chúng khai báo với các cổng mà chúng thực sự phản hồi |
| `disk` | Dung lượng trống trên hệ thống tệp của instance và tình trạng Linux RAID hoặc NVMe. [Kiểm tra cảnh báo lưu trữ](./diagnostics.md#host-storage-health). |
| `infra` | Các container hạ tầng, độ tươi mới của probe gốc (`infra.health-probe`), biên độ dung lượng lưu trữ/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), các cổng đã công bố và các container bị tách khỏi stack |
| `db` | Khả năng kết nối, các bảng mà daemon cần, các migration đang chờ xử lý, và kích thước/mức phình to (bloat) của bảng trên `public.logs` và `public.metrics_samples` (bao gồm tuổi của hàng cũ nhất và hướng dẫn xem trước `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Mã nguồn mới hơn đầu ra build của chúng, mã nguồn chưa từng được build, và daemon cũ hơn bản build mà nó đang chạy |
| `webapp` | Liệu console có đang được phục vụ hay không và proxy của nó có kết nối tới daemon được không |
| `logs` | Một thông báo chiếm đa số các lỗi trong ngày; tình trạng lặp lại chiếm ưu thế dù không có thông báo đơn lẻ nào nổi trội; các dòng bị lưu hai lần; một thao tác đang được thử lại vô hạn |
| `alerts` | Các quy tắc cảnh báo đang bật nhưng biểu thức của chúng không bao giờ có thể kích hoạt |
| `metrics` | Liệu có bất kỳ số liệu CPU hoặc bộ nhớ nào được gửi về hay không |
| `project` | Cấu hình của mọi project đã đăng ký, đọc từ tệp thay vì từ daemon |
| `auth` | Các phương thức RPC nào phản hồi mà không cần thông tin xác thực, và liệu daemon có thể truy cập từ bên ngoài host này hay không |
| `doctor` | Một bước kiểm tra tự bị lỗi trong quá trình chạy, để khoảng trống kiểm tra không bao giờ bị bỏ qua trong im lặng |

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--json` | Đầu ra ở định dạng máy đọc được (xem bên dưới) |
| `--volumes-only` | Kiểm tra các volume đang được mount theo yêu cầu (nhóm theo dấu vân tay socket, thiết bị và ID hệ thống tệp, phát hiện `capacityVaries`) |
| `--compare-volumes <file>` | So sánh các quan sát volume đang mount hiện tại với một bản chụp JSON `--volumes-only` đã lưu |

Mã thoát là `1` khi có bất kỳ phát hiện nào có mức độ nghiêm trọng là `error`, nên
lệnh hoạt động tốt như một cổng kiểm tra (gate) trong CI.

**"Không tìm thấy sự cố nào" có nghĩa là gì.** Một bước kiểm tra không thể chạy sẽ được
báo cáo tách biệt với một bước kiểm tra đã chạy và không tìm thấy gì:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Một cơ sở dữ liệu không thể kết nối sẽ kéo theo năm bước kiểm tra không thể chạy, và một
daemon không phản hồi sẽ kéo theo bảy bước. Nếu không có phần báo cáo đó, một
khoảng trống im lặng và một kết quả sạch sẽ in ra giống hệt nhau, trong khi chúng lại dẫn
người vận hành đi theo hai hướng trái ngược nhau.

Trong `--json`, sự phân biệt tương tự được thể hiện bằng hai trường:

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

`ok` nghĩa là "không tìm thấy gì"; `complete` nghĩa là "mọi thứ đều đã được
kiểm tra". Một cổng kiểm tra chỉ đọc `ok` sẽ không thể phân biệt được một bản cài đặt
khỏe mạnh với một bản cài đặt chưa được kiểm tra.

Các phát hiện mang một `id` ổn định — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, v.v. Một mục `skipped` nêu tên
id mà bước kiểm tra của nó lẽ ra đã dùng để báo cáo, hoặc `prefix.*` nếu bước kiểm tra
báo cáo nhiều mục.

`project.config-unloadable` rất đáng để biết trước khi bạn gặp phải:
daemon từ chối khởi động với một cấu hình mà nó không thể tải,
thay vì khởi động mà không có ứng dụng nào, vì vậy phát hiện này chính là điều mà một lệnh
`omnitron up` thất bại trong thư mục của project đó sẽ báo cho bạn biết. Bước
kiểm tra đọc trực tiếp các tệp thay vì hỏi daemon, bởi vì một
daemon đang giữ cấu hình mà nó đã tải từ nhiều giờ trước không thể cho bạn biết rằng
tệp đó đã được chỉnh sửa kể từ lúc đó.

### `omnitron storage roots` {#omnitron-storage-roots}

Xem trước hoặc lưu các định danh hệ thống tệp cục bộ trên instance (`device` + `inode`) cho
các lượt đặt trước lưu trữ theo lô tùy chọn của controller (có thể khởi tạo sẵn qua
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` và
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Thêm `--native` để nhắm trực tiếp tới host cục bộ gốc. Trên một master
daemon được quản lý có cấu hình các root ảo, các root này cũng kích hoạt
[bảo vệ dự trữ metrics của controller](./observability.md#virtual-host-reserve-protection).
Xem [Các root lưu trữ và đặt trước theo lô](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Chẩn đoán chuyên sâu cho một ứng dụng — các dịch vụ được công bố, phân tích chi tiết
bộ nhớ, các yêu cầu đang chờ xử lý.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--graph` | Kết xuất đồ thị phụ thuộc DI trực tiếp thay cho bộ nhớ/dịch vụ |
| `--format <mermaid|dot|json>` | Định dạng đồ thị (mặc định `mermaid`) |
| `--focus <token>` | Giới hạn đồ thị vào một token và bao đóng (closure) của nó |
| `--direction <ancestors|descendants|both>` | Hướng của bao đóng (mặc định `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Gọi một phương thức RPC trên một ứng dụng được quản lý:

```bash
omnitron exec api users findById u_42
```

Các tham số được phân tích cú pháp dưới dạng JSON khi chúng có dạng JSON, nếu không thì
được hiểu là chuỗi.

### `omnitron env <app>` {#omnitron-env-app}

Hiển thị các biến môi trường đã phân giải cho một ứng dụng (sau khi gộp các ghi đè ở cấp project,
stack và từng ứng dụng) với giá trị secret được ẩn mặc định. Hỗ trợ
`--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--reveal` | Hiển thị giá trị secret ở dạng văn bản thuần (chỉ dành cho `admin`; gọi `OmnitronDaemon.revealEnv` và ghi lại một mục trong nhật ký kiểm toán) |

## Daemon từ xa {#remote-daemons}

Sử dụng cùng [các bước kiểm tra vai trò và tiến trình](#check-a-running-node) cho cả node cục bộ và node từ xa.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Đăng ký một remote (cổng mặc định `9700`) |
| `omnitron remote remove <alias>` | Hủy đăng ký |
| `omnitron remote list` | Liệt kê các remote đã đăng ký |
| `omnitron remote status <alias\|uuid> [--health]` | Kiểm tra các vai trò đang chạy, các quan sát từ owner và các tiến trình ứng dụng theo alias hoặc UUID node đã đăng ký chính xác (truyền `--health` để bao gồm tình trạng sức khỏe hiện tại của daemon/ứng dụng kèm mã lỗi giới hạn) |

## Vận hành fleet {#fleet-operations}

Tổng hợp trên toàn bộ các remote (và daemon cục bộ).

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron fleet status` | Trạng thái trên toàn bộ fleet |
| `omnitron fleet health` | Tình trạng sức khỏe trên toàn bộ fleet |
| `omnitron fleet metrics` | Các metrics được tổng hợp trên toàn bộ fleet |
| `omnitron fleet list` | Liệt kê các thành viên fleet kèm độ tươi mới của heartbeat và các phiên bản giữ chỗ phân bổ (placement-hold) đang hoạt động |
| `omnitron fleet drain <member-id> [--apply]` | Xem trước (mặc định) hoặc đặt lệnh giữ chỗ phân bổ theo endpoint chính xác; các tiến trình đang chạy vẫn tiếp tục hoạt động |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Xem trước hoặc gỡ bỏ lệnh giữ chỗ phân bổ khi thành viên có heartbeat mới (`<= 30s`) và phiên bản khớp |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Xem trước hoặc gỡ bỏ lệnh giữ chỗ phân bổ trên một thành viên ngoại tuyến và đánh dấu nó là ngoại tuyến (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Xác minh một pool tài nguyên tĩnh cục bộ đã xuất bản trước đó đối chiếu với các byte yêu cầu và biên nhận đã ghim |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Quan sát một quá trình chuyển đổi hệ thống Linux trực tiếp mà không làm dừng các workload |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Điều khiển hoặc kiểm tra một quá trình chuyển đổi hệ thống Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Đối với một hệ thống Linux đã đăng ký, hãy làm theo [phân phối và chuyển đổi](./cluster.md#linux-system-delivery).
Đối với tài nguyên ứng dụng, xem [dàn dựng và xuất bản gateway](./releases.md#prepare-gateway).

## Cluster (bầu chọn leader) {#cluster-leader-election}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron cluster status` | Quyền hạn đã xác nhận, lý do, độ tươi mới của lease, epoch và các thao tác được rào chắn theo bên nhận. Hỗ trợ `--json` |
| `omnitron cluster step-down` | Giải phóng lease hiện tại với tư cách quản trị viên |

Các thao tác cluster yêu cầu `cluster.enabled: true` trong
cấu hình daemon.

## Secret (mã hóa khi lưu trữ) {#secrets-encrypted-at-rest}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron secret set <key>` | Lưu một secret bằng cách nhập ẩn trên terminal hoặc qua stdin |
| `omnitron secret set <key> --stdin` | Chỉ định rõ đầu vào stdin cho tự động hóa |
| `omnitron secret get <key>` | Đọc một secret đã được giải mã |
| `omnitron secret list` | Liệt kê tất cả các khóa (giá trị được ẩn) |
| `omnitron secret delete <key>` | Xóa một secret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Hiện thực hóa hoặc xoay vòng nguyên tử `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` bên trong `0700`) từ một secret JSON trong vault `{ "user", "password" }` cho [các kiểm tra sức khỏe JSON-RPC có giới hạn](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` kết nối tới controller cục bộ đang hoạt động được chọn,
thực hiện một lần đọc vault, xác thực `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) và
các token thông tin xác thực ASCII in được (từ chối `"`, `#`, `\` và `:` trong `user`),
tuần tự hóa các tiến trình ghi đồng thời thông qua một thư mục dàn dựng `.{name}.pending` có quyền `0700`,
gọi `fsync` trên tệp và thư mục cha, rồi đổi tên `health.netrc` một cách nguyên tử
vào đúng vị trí. Lệnh từ chối symlink, hardlink, các tệp không được quản lý, sai mode/UID hoặc
kích thước > 4096 byte; một tiến trình ghi bị gián đoạn sẽ để lại `.{name}.pending` chặn các lần
đồng bộ mới cho tới khi người vận hành xác minh tiến trình đã thoát và dọn dẹp thư mục dàn dựng. Hãy mount thư mục
cha ở chế độ chỉ đọc vào container thay vì bind trực tiếp tệp đó.

Daemon lưu một phong bì (envelope) đã mã hóa trong kho lưu trữ trạng thái SQLite của nó; tệp
`~/.omnitron/secrets.enc` trước đây là một nguồn di trú cũ. Một daemon đang chạy nắm quyền
ghi vào vault. Một thao tác ghi RPC bị từ chối không bao giờ quay sang thay đổi các tệp của nó.

Bỏ qua giá trị để nhập không hiển thị ký tự trên terminal, hoặc truyền từ một nguồn an toàn
qua stdin. Đầu vào bị giới hạn ở 64 KiB; một ký tự LF hoặc CRLF cuối cùng sẽ bị loại bỏ.
Đầu vào rỗng và việc xung đột giữa nguồn vị trí/`--stdin` đều bị từ chối. Các giá trị truyền theo vị trí
vẫn được giữ tương thích, nhưng sẽ phát ra cảnh báo vì lịch sử shell và các tham số tiến trình
có thể làm lộ chúng. `secret get` cố ý in ra giá trị; chỉ dùng lệnh này
khi bạn thực sự có chủ đích lấy đầu ra đó.

Hãy giữ các tham chiếu trong cấu hình project, ví dụ
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Các tham chiếu giúp giới hạn
ứng dụng nào được nhận giá trị. Không đặt thông tin xác thực vào tệp mã nguồn,
bundle frontend hoặc tham số dòng lệnh. Việc mã hóa khi lưu trữ không loại bỏ
sự cần thiết phải bảo vệ cụm mật khẩu (passphrase) của vault, các bản sao lưu trạng thái và tài khoản host.

Việc triển khai từ xa gửi cấu hình đã phân giải và môi trường migration thông qua
kênh stdin SSH của Xec, thay vì nhúng thông tin xác thực vào tham số dòng lệnh.
Lease triển khai hiện có vẫn rào chắn các thao tác đó. Cấu hình node
được hiện thực hóa thành các tệp riêng tư (0600) để ứng dụng có thể khởi động lại độc lập
với controller; quản trị viên của host đó có thể đọc tệp này. Đầu ra của migration
sử dụng bộ ẩn thông tin chẩn đoán dùng chung, nhưng bản thân ứng dụng vẫn phải tránh tự in
giá trị secret ra ngoài. Các migration thất bại hoặc bị gián đoạn không được tự động
thử lại: hãy kiểm tra sổ cái (ledger) của chúng trước khi quyết định có chạy lại hay không.

## Triển khai {#deployment}

### Triển khai dự án — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` thực thi một pipeline triển khai một bước đã đăng ký
(được kiểm tra đối chiếu với `OMNITRON_DEPLOYMENT_TARGET` — xem
[Xác minh biên nhận triển khai](./releases.md#deployment-target)) hoặc một quy trình thay thế
bản phát hành bất biến nguyên bản đã qua rà soát:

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

Bạn cũng có thể triển khai hoặc khôi phục trực tiếp một bản phát hành đã dựng thông qua
`omnitron stack start <project> <stack> --release <id>`. Việc quay lại bản phát hành
trước đó sử dụng cùng quy trình đã rà soát với ID trước đó. Đối với stack cục bộ,
xem [Ghim stack cục bộ](./releases.md#pin-a-local-stack).

`omnitron deploy app` và `omnitron rollback` là các lệnh từ chối được giữ lại: chúng thoát
với mã khác 0 mà không thay đổi các ứng dụng vì đường dẫn theo từng ứng dụng trước đây của chúng
không thể cài đặt phiên bản được yêu cầu cũng như không thể khôi phục tạo phẩm trước đó. Các
RPC mutation tương ứng cũng từ chối trước khi có thay đổi về cơ sở dữ liệu hoặc tiến trình.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Dựng tạo phẩm ứng dụng mà không phân phối hoặc khởi động nó. Để dựng một bản phát hành
kèm commit mã nguồn, manifest và các cổng kiểm soát, hãy dùng `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Hiển thị các địa chỉ onion của dịch vụ ẩn Tor cho mọi container Tor trên máy này,
hoặc thu hẹp phạm vi xuống một `[project]` và `[stack]` cụ thể. Hỗ trợ cờ toàn cục `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Hạ tầng {#infrastructure}

Quản lý các container hạ tầng (Postgres / Redis / MinIO /
tùy chỉnh) được cấp phát theo cấu hình `omnitronConfig.infrastructure` của từng ứng dụng.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron infra up` | Cấp phát và khởi động tất cả dịch vụ hạ tầng |
| `omnitron infra down` | Xóa các container thuộc quyền sở hữu của cấu hình độc lập hiện tại và giữ lại các volume của chúng. Tùy chọn `--volumes` cũ bị từ chối. |
| `omnitron infra status [--stack <project>/<stack>]` (bí danh `infra ps`) | Kiểm tra máy chủ này, hoặc phân giải một stack đã đăng ký và hiển thị các container cục bộ hoặc các quan sát từ xa theo từng nút của nó. [Đọc danh mục kiểm kê](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Xem nhật ký của một hoặc tất cả dịch vụ hạ tầng |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy câu lệnh SQL một lần. Lệnh trả về mã trạng thái thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Khi có `--stack`, rà soát (`--dry-run`), thực thi (`--review` + `--request-id` sau khi dừng ứng dụng với `--keep-infrastructure`) hoặc kiểm tra (`--status`) các quá trình di trú thông qua chủ sở hữu stack đã đăng ký (`OmnitronProject`); thêm `--release <id> --ledger <file>` cho các lần di trú bản phát hành cục bộ đã chuẩn bị sẵn với sổ cái theo từng chương trình. Khi không có `--stack` trên hệ sinh thái độc lập, chạy các script `pnpm run migrate` trong workspace theo thứ tự phụ thuộc. Xem [Di trú cơ sở dữ liệu](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Tạo lại các container thuộc quyền sở hữu bằng các volume hiện có của chúng. |

Các thao tác thay đổi hạ tầng trực tiếp yêu cầu một bản cài đặt độc lập. Đối với các dự án khai báo các stack có tên, hãy sử dụng vòng đời dự án và stack để cấp phát hoặc xóa container. Một nút đã ghi danh cần được tiếp nhận thông qua giao thức vòng đời cụm. Các thao tác trực tiếp trên container sẽ xác minh quyền sở hữu và sử dụng Docker ID quan sát được trước khi xóa.

## Pipeline (Tự động hóa Xec) {#pipelines-xec-automation}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron pipeline check <file>` | Kiểm tra tính hợp lệ của định nghĩa JSON và đồ thị phụ thuộc của nó ở chế độ ngoại tuyến |
| `omnitron pipeline list` | Liệt kê tất cả các pipeline |
| `omnitron pipeline show <id>` | Kiểm tra một định nghĩa và phiên bản sửa đổi hiện tại của nó |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tạo một định nghĩa JSON, hoặc thay thế phiên bản sửa đổi đã rà soát của nó mà không ghi đè các chỉnh sửa đồng thời |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Lưu bền vững một yêu cầu đã rà soát ổn định mà không thực thi nó |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Nhận quyền xử lý và khởi chạy một lần yêu cầu đã được chuẩn bị |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tiếp tục một điểm kiểm tra đã rà soát mà không chạy lại phần công việc đã hoàn thành |
| `omnitron pipeline reconcile <runId>` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối công việc mới |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Đọc phiên bản sửa đổi hiện tại và gửi nó để thực thi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Kiểm tra các bước, số lần thử, trạng thái, đầu ra được lưu giữ và tùy chọn xác minh biên nhận shell |
| `omnitron pipeline cancel <runId>` | Yêu cầu hủy bỏ và chờ lượt thực thi thuộc quyền sở hữu hoàn tất việc dừng |

Tất cả các phương thức RPC của pipeline đều yêu cầu quyền `admin`. Tham số là dữ liệu, không phải phép thay thế mã nguồn. Các lượt chạy thất bại, bị hủy và bị gián đoạn sẽ tạo ra mã thoát khác 0 ở lệnh kiểm tra trạng thái. Xem [Tự động hóa Xec](./automation.md) để biết định nghĩa, giới hạn và hành vi khôi phục.

## Sao lưu {#backups}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron backup create [database]` | Sao lưu một cơ sở dữ liệu, hoặc mọi cơ sở dữ liệu của stack được cấp phát cục bộ nếu không có đối số |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Chụp lại nội dung object hiện tại của một bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Chụp lại định danh onion của một stack |
| `omnitron backup full` | Duyệt qua các cơ sở dữ liệu của stack, các MinIO bucket đã khai báo, các khóa Tor và trạng thái daemon trên host này |
| `omnitron backup list` | Liệt kê các bản sao lưu cùng với ID, stack, đích và bucket của chúng |
| `omnitron backup restore <id>` | Khôi phục về nguồn gốc đã ghi nhận |
| `omnitron backup schedule <target> <cron>` | Lập lịch cho một cơ sở dữ liệu, `all` cơ sở dữ liệu, hoặc một lượt chạy `full` |
| `omnitron backup schedules` | Hiển thị các lịch đã cấu hình, kết quả gần nhất và lần chạy tiếp theo của chúng |
| `omnitron backup unschedule <target>` | Xóa một lịch |

Để bỏ qua một cơ sở dữ liệu cục bộ khỏi lượt chạy định kỳ `all` hoặc `full`, hãy cấu hình [loại trừ cơ sở dữ liệu theo lịch](./configuration.md#scheduled-database-exclusions) trên daemon sở hữu lịch đó. `omnitron backup schedules` xác định các cơ sở dữ liệu chỉ khả dụng cho việc sao lưu thủ công. Đầu ra JSON của lệnh này bao gồm `scheduledDatabaseExclusions` đã nạp và `excludedDatabases` của từng lượt chạy. Lệnh thủ công `omnitron backup create catalog/dev/cache` vẫn chụp lại cơ sở dữ liệu được chọn.

Sử dụng project và stack tường minh khi sao lưu tài nguyên. Hạ tầng được giữ lại trong khi các tiến trình ghi của ứng dụng bị dừng vẫn có thể truy cập được. Daemon xác minh quyền sở hữu container và sử dụng ID bất biến của nó. Chỉ mục lưu trữ ghi lại project, stack và bucket; thao tác khôi phục sẽ từ chối một nguồn gốc không khả dụng thay vì tự chọn một stack khác. Các bản lưu trữ cũ không có siêu dữ liệu nguồn gốc yêu cầu phải có chính xác một đích cục bộ hợp lệ. Các bản lưu trữ object cũ tham chiếu tới bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Việc tạo và khôi phục yêu cầu quyền quản trị viên. Các client CLI và Console dùng chung contract Netron `OmnitronBackups`; `createArtifactBackup` chấp nhận `{ project, stack, kind: 'storage-objects', bucket }` hoặc `{ project, stack, kind: 'tor-keys' }`.

Một lượt chạy `full` báo cáo từng đích một cách độc lập, bao gồm cả danh sách kiểm kê các bucket chưa khai báo và các lỗi. Nó bao phủ các tài nguyên đã được cấp phát trên daemon tiếp nhận; nó không tự động liên hệ với các daemon từ xa. Danh sách kiểm kê bucket MinIO lấy từ mục `buckets` đã khai báo của stack. Thao tác chụp artifact tường minh có thể chỉ định một bucket khác trên cùng dịch vụ đã cấp phát đó.

Nội dung object được truyền theo luồng qua pipeline sao lưu dùng chung với mức độ đồng thời giới hạn. Mỗi thao tác sở hữu một thư mục thông tin xác thực riêng tư; thông tin xác thực không xuất hiện trong các đối số lệnh trên host. Một snapshot chỉ được công bố sau khi quá trình truyền và xác thực bản lưu trữ hoàn tất. Các thay đổi trong danh sách kiểm kê trong lúc sao chép, tên object không được hỗ trợ và các tên xung đột trên hệ thống tệp di động sẽ gây ra lỗi tường minh.

Các bản lưu trữ object này bảo toàn các byte hiện tại, không bao gồm lịch sử phiên bản S3, chính sách, siêu dữ liệu object hay thẻ (tag). Một lượt chạy full không phải là snapshot nguyên tử xuyên suốt các dịch vụ. Hãy tạm dừng các tiến trình ghi (quiesce) khi cần tính nhất quán ở mức ứng dụng. Thao tác khôi phục ghi đè các khóa đã lưu trữ, giữ nguyên các khóa khác và yêu cầu bucket phải tồn tại sẵn. Nếu quá trình khôi phục bị gián đoạn, hãy đối soát đích đến trước khi cho các tiến trình ghi chạy lại.

Các bản dump cơ sở dữ liệu sử dụng một tệp staging riêng tư và một thời hạn chung cho tiến trình cục bộ, quá trình nén, ghi tệp và công bố. Hạn mức truyền tải cơ sở dữ liệu mặc định là 30 phút cho mỗi lần dump hoặc khôi phục. Hãy cấu hình hạn mức này trên từng daemon, như được mô tả trong [chính sách sao lưu cơ sở dữ liệu](./configuration.md#database-backup-policy). Đích đến được tạo một cách độc quyền; một tệp đã tồn tại không bao giờ bị ghi đè. Nội dung tệp và thư mục chứa được đồng bộ hóa (sync) trước khi xác nhận công bố thành công. Nếu không thể xác nhận việc công bố hoặc lập chỉ mục, tệp đích hoàn chỉnh vẫn được giữ lại và thông báo lỗi sẽ nêu rõ tên tệp cùng trạng thái chưa chắc chắn đó. Hãy kiểm tra đường dẫn đó và chỉ mục sao lưu trước khi lặp lại thao tác.

Các bản ghi `.meta.json` cũ chỉ bị xóa sau khi chỉ mục SQLite xác nhận bền vững cùng định danh và siêu dữ liệu đó. Lỗi cơ sở dữ liệu, bản ghi xung đột hoặc lỗi xóa tệp sẽ giữ lại nguồn để thử lại sau. Cơ chế này bảo vệ chỉ mục; nó không xác minh rằng một bản lưu trữ có thể khôi phục dữ liệu của ứng dụng hay không.

Các yêu cầu thất bại, bản chụp dở dang và lượt chụp rỗng đều trả về mã thoát CLI khác 0. Các thay đổi về khôi phục và lịch trình yêu cầu xác nhận thành công rõ ràng. Các lệnh đọc phân biệt giữa dữ liệu chẩn đoán bị thiếu với chỉ mục trống và vẫn hiển thị các stack chưa được bao phủ khi không có bản sao lưu hoặc lịch nào tồn tại. Một lượt chạy theo lịch từng thất bại trước đó vẫn tiếp tục là cảnh báo trong một truy vấn trạng thái thành công bình thường.

`omnitron backup schedules` báo cáo hạn mức truyền tải cơ sở dữ liệu đang có hiệu lực và `databaseFreshness` (`source: 'postgres-index'`, phân nhóm các cơ sở dữ liệu PostgreSQL cục bộ đã kiểm kê thành `withinSchedule`, `overdue`, `missing`, `unscheduled`, `excluded`, `unconfirmed`, cộng với `unreachableStacks` và `inventoryIncomplete`, cũng có trong `omnitron backup list`) bên cạnh các lịch trình và kết quả gần nhất của chúng; cờ `--json` trả về cùng dữ liệu chẩn đoán đó. Hạn mức bị hết giờ là một thao tác thất bại, không bao giờ là một bản sao lưu từng phần thành công. Thao tác khôi phục PostgreSQL bỏ qua các tệp khởi động `psql` cá nhân và dừng ngay tại lỗi SQL đầu tiên. Cả lỗi SQL lẫn hết thời gian chờ đều không rollback các câu lệnh đã áp dụng vào đích: quá trình khôi phục không phải là một giao dịch đơn lẻ. Hãy giữ các tiến trình ghi ở trạng thái dừng và kiểm tra đích đến trước khi quyết định khôi phục lại hay phục hồi theo cách khác.

Việc một client Docker cục bộ thoát ra không chứng minh rằng lệnh bên trong container của nó đã dừng. Pipeline sẽ báo cáo việc dọn dẹp chưa hoàn tất thay vì khẳng định tiến trình đã kết thúc. Hạn mức cơ sở dữ liệu áp dụng cho mỗi lần dump hoặc khôi phục PostgreSQL trên daemon này; truyền tải S3 và lưu trữ Tor có các giới hạn riêng. Ghi đè theo từng cơ sở dữ liệu và xác minh kết thúc lệnh exec trong container hiện chưa được triển khai.

### Kiểm tra và đối soát một thao tác {#backup-operation-recovery}

**Có sẵn từ Omnitron 0.4.13.** Các lệnh này hiển thị contract thao tác `OmnitronBackups` hiện có. Chúng sử dụng cùng biên nhận với controller; không có sổ đăng ký tác vụ CLI riêng biệt.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` liệt kê các lượt sao lưu và khôi phục chưa hoàn thành. Khi truyền một UUID đầy đủ, lệnh sẽ đọc lượt thử đó, bao gồm cả lịch sử kết thúc của nó. Việc kiểm tra chỉ có quyền đọc. Hủy bỏ và đối soát yêu cầu quyền quản trị viên và đúng số phiên bản (revision) đã kiểm tra. Một phiên bản cũ sẽ thất bại mà không tự động lấy phiên bản mới hơn để lặp lại hành động.

`reconcile` quan sát cùng tiến trình thực thi đó; nó không bao giờ lặp lại một lần dump hoặc khôi phục. `cancel` yêu cầu bên sở hữu dừng lượt thử đó và chờ xác nhận trong thời gian giới hạn. Một lượt đối soát thành công có thể trả về kết quả sao lưu **thất bại**: điều đó có nghĩa là đã xác nhận tiến trình thực thi đã dừng, chứ không phải là một bản lưu trữ đã được tạo. Kết quả chưa hoàn thành hoặc không xác định trả về mã thoát khác 0 và `BACKUP_OUTCOME_UNCONFIRMED`, kèm theo toàn bộ biên nhận trong lỗi JSON. Một lượt thử chưa được xem xét vẫn giữ quyền chiếm giữ tài nguyên của nó. Cả hai lệnh đều không nâng cấp một bản lưu trữ chưa hoàn chỉnh hay tự tạo ra ID container khi việc tạo container chưa được xác nhận.

Trong backend được dựng từ bản `982499fb`, một lượt truyền tải cơ sở dữ liệu hết hạn mang mã `BACKUP_DEADLINE_EXCEEDED`. Hãy đọc `state` của nó trước khi hành động. Biên nhận `failed` xác nhận rằng quá trình thực thi đã kết thúc. Biên nhận `unknown` có nghĩa là đã quá thời hạn và quá trình thực thi vẫn cần được đối soát. UUID của thao tác liên kết biên nhận với chẩn đoán của daemon gồm giai đoạn truyền tải và số byte của bản lưu trữ. Trên các bản dựng cũ hơn, hãy tra cứu lượt chạy theo lịch tương ứng hoặc lỗi của daemon khi biên nhận chỉ báo `BACKUP_FAILED`.

### Xem xét một bản sao lưu không rõ trạng thái {#backup-unknown-review}

**Có sẵn từ Omnitron 0.4.13.** Khi việc đối soát của executor không thể xác định được kết quả của một bản sao lưu cơ sở dữ liệu, quản trị viên có thể dùng `omnitron backup acknowledge` để cho phép một bản sao lưu mới mà không khẳng định bản cũ đã thành công, thất bại hay đã dừng:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Lệnh này ghi lại tác nhân đã xác thực, lý do, dấu thời gian và phiên bản đã xem xét vào biên nhận gốc. Trạng thái của nó vẫn là `unknown`; không có bằng chứng hoàn tất hay bản lưu trữ được chứng nhận nào. Các bản lưu trữ hiện có và các tệp staging chưa được giải quyết vẫn giữ nguyên. ID thao tác cũ không thể chạy lại. Một ID sao lưu **mới** có thể chiếm quyền cơ sở dữ liệu, trong khi thao tác khôi phục và các tác động khác lên tài nguyên đó vẫn bị chặn cho đến khi việc đối soát gốc xác nhận tiến trình thực thi cũ đã dừng hoặc không còn tồn tại. Controller từ chối việc xem xét khi nó vẫn đang sở hữu lượt thử đó hoặc đang chuẩn bị chuyển giao runtime. `backup operations` tiếp tục hiển thị các lượt thử không rõ trạng thái đã được xem xét.

Mã thoát bằng 0 chỉ xác nhận rằng việc xem xét đã được ghi nhận. Sau một phản hồi bị gián đoạn, hãy kiểm tra biên nhận gốc thay vì lặp lại quyết định với một phiên bản mới hơn. Việc hủy bỏ và đối soát vẫn giữ nguyên các bước kiểm tra kết quả riêng của chúng.

Đối với một controller có trước RPC này, `--offline` sử dụng cùng nhật ký thao tác đó. Nó yêu cầu tất cả các dịch vụ được quản lý phải được dừng thông qua vòng đời bình thường, bằng chứng tắt sạch và tiến trình gốc của bên sở hữu đã ghi nhận, và một runtime được chọn có hỗ trợ xem xét sao lưu. Bản thân lệnh này **không** tự dừng các dịch vụ. Hãy chuẩn bị khung thời gian bảo trì và phương án rollback trước khi dùng hướng này; lệnh trực tuyến thông thường không yêu cầu tắt dịch vụ trên một controller có hỗ trợ.

Một khi việc xem xét đã được ghi nhận, quá trình chọn runtime, thay thế backend và phục hồi sẽ từ chối một controller không thể bảo toàn lịch sử và giới hạn khôi phục của nó. Việc rollback phải giữ lại một backend tương thích, ngay cả khi các bản phát hành ứng dụng hoặc bên sở hữu thực thi quay trở về các phiên bản trước đó. Đây là một quyết định chấp nhận (admission decision), không phải là việc sửa chữa biên nhận thực thi bị thiếu.

Các lịch trình được lưu giữ bền vững qua các lần khởi động lại daemon; chúng không chạy khi daemon ngừng hoạt động. Các thao tác chụp, khôi phục và lưu giữ theo lịch đang hoạt động sẽ chặn việc chuyển giao backend. Quá trình chuẩn bị sẽ tạm dừng tiếp nhận lịch trình, và một lượt chuyển giao bị hủy bỏ sẽ kích hoạt lại các lịch trình đã lưu.

Omnitron 0.4.9 cũng cô lập (fence) các thao tác `OmnitronBackups.deleteBackup` tường minh. Việc xóa bản lưu trữ diễn ra bất đồng bộ, nên việc xóa tệp lớn không làm dừng RPC hay heartbeat. Việc khôi phục và xóa của cùng một bản lưu trữ được tuần tự hóa; các bản lưu trữ độc lập vẫn hoạt động độc lập với nhau. Một lệnh xóa chỉ được xác nhận sau khi các tệp và mục chỉ mục của nó đã bị gỡ bỏ. Khi gặp lỗi, hãy kiểm tra ID được báo cáo trước khi thử lại: các tệp có thể đã không còn trong khi chỉ mục vẫn giữ trạng thái dọn dẹp chưa hoàn tất. Lệnh liệt kê không bao giờ âm thầm hoàn tất việc xóa đó.

## Kubernetes {#kubernetes}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Liệt kê các pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Thay đổi số lượng bản sao (scale) của một deployment |

## Node (máy hạ tầng) {#nodes-infrastructure-machines}

Đăng ký máy vật lý / máy ảo cho các thao tác toàn fleet và
triển khai từ xa. Khác với `remote daemons` — node là các đích SSH
có thể đang chạy hoặc không chạy daemon.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron node list` (alias `ls`) | Các node đã đăng ký và trạng thái kết nối quan sát được gần nhất. `--json` trả về các ID đầy đủ trong `data.nodes`. |
| `omnitron node add ...` | Đăng ký một node (xem các cờ bên dưới) |
| `omnitron node update <id> ...` | Cập nhật một node |
| `omnitron node remove <id>` (alias `rm`) | Xóa một node |
| `omnitron node check [id]` | Kiểm tra kết nối (tất cả node nếu bỏ trống) |
| `omnitron node ssh-keys` | Liệt kê các SSH key khả dụng từ `~/.ssh/` |
| `omnitron node reconcile <node>` | Kiểm tra các metric lịch sử chưa được xác minh; chỉ dành cho quản trị viên |
| `omnitron node alert-drill <node> [--reconnect]` | Đưa vào hàng đợi và xác minh một [sự cố kiểm thử được đánh dấu](./observability.md#alert-drill) từ một worker đã đăng ký. Yêu cầu quyền quản trị viên. |

Dùng `omnitron --json node list` cho tự động hóa toàn fleet. Mỗi node bao gồm ID đầy đủ, các endpoint, runtime, tag và trạng thái gần nhất. Trạng thái null nghĩa là controller chưa có quan sát nào. Lệnh này cũng hoạt động với các controller phiên bản cũ hơn.

Công cụ trình duyệt và CLI diễn giải kết quả node-check thô có thể import
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` cùng các kiểu `OmnitronCheck` /
`OmnitronFinding` từ `@omnitron-dev/omnitron/node-check`. Nó phân loại
mọi quan sát vào `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
để tình trạng hết thời gian chờ SSH hoặc đầu ra sai định dạng không bao giờ bị hiểu nhầm thành `not-installed` hoặc
`not-running`.

Đối với xác thực bằng SSH key, sổ đăng ký node lưu tham chiếu tệp hoặc private key đã mã hóa. Khi đọc hoặc chỉnh sửa một node, tùy chọn **Keep stored key** sẽ hiển thị đối với key nội tuyến. Việc thay đổi host, cổng hoặc tài khoản SSH của node yêu cầu chọn thông tin xác thực một cách tường minh. Các key nội tuyến hiện có được chuyển vào vault khi khởi động. Nếu vault không khả dụng, thông tin xác thực gốc sẽ được giữ lại để khôi phục và controller sẽ báo cáo quá trình di chuyển đang chờ xử lý.

`node reconcile` ở chế độ chỉ đọc trừ khi có `--restore`. Lệnh này so sánh các
mẫu nguồn được giữ lại với PostgreSQL bằng timestamp gốc, giá trị và các nhãn
đã chuẩn hóa. Các mẫu khớp được tái sử dụng; các mẫu bị thiếu được khôi phục thông qua
giao dịch lưu trữ bền vững của Titan. Nguồn chỉ chấp nhận bằng chứng sau khi giao dịch đó đã commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` mặc định là `1` và chấp nhận `1..2000`; mỗi trang chứa tối đa 256 mục
và 2 MiB. Đầu ra JSON bao gồm các bộ đếm, các hàng nguồn chưa được xử lý và một đối tượng `continuation`.
Tiếp tục với `after`, `through` và `epoch` của nó bằng `--after`, `--through` và
`--epoch`. Sau một xác nhận thất bại, hãy thử lại với cùng con trỏ đó. Lặp lại một
lần sửa chữa đã hoàn tất sẽ không tạo thêm mẫu mới.

Nguồn phải hỗ trợ giao thức đối soát. Một node cũ hơn không có mục nào
chưa xác minh sẽ phản hồi dưới dạng no-op. Đối với node cũ hơn có khoảng trống dữ liệu, hãy chuẩn bị một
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
| `--ssh-secret-stdin` | — | Dấu nhắc ẩn trên terminal, hoặc đọc từ pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Với `--ssh-secret-stdin`, một terminal tương tác sẽ hiển thị dấu nhắc được che ký tự: **Enter**
gửi mật khẩu hoặc passphrase của key, và **Ctrl+C** hủy bỏ mà không làm thay đổi node.
Pipe được đọc cho đến EOF; một ký tự LF/CRLF cuối cùng sẽ bị loại bỏ, trong khi khoảng trắng được giữ nguyên.
Đầu vào giới hạn ở 64 KiB. Bí mật không bao giờ là đối số dòng lệnh.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Trong `node update`, bí mật thuộc về phương thức xác thực đã đăng ký của node trừ khi
`--ssh-auth` thay đổi nó một cách tường minh. Do đó, một node hiện đang xác thực bằng key sẽ nhận passphrase của key
mà không cần lặp lại `--ssh-auth key`.

## Webapp (giao diện console) {#webapp-console-ui}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron webapp build` | Build gói React + Vite |
| `omnitron webapp start [-f]` | Khởi động Console và bật tự động khởi động; `-f, --force` thay thế tường minh container thuộc sở hữu của instance này |
| `omnitron webapp stop` | Dừng Console của instance này và tắt tự động khởi động |
| `omnitron webapp status` | Đọc trạng thái và địa chỉ được công bố của container |
| `omnitron webapp open` | Mở Console, tạm thời khởi động nó nếu cần mà không thay đổi cấu hình tự động khởi động |

Omnitron 0.4.13 cung cấp một vòng đời Console thống nhất cho CLI và daemon. Lệnh start sử dụng
socket quản trị cục bộ của daemon đang phục vụ cùng các cổng và
chính sách công bố đã cấu hình. Status và stop kiểm tra Docker độc lập, nên một backend
bị lỗi không ngăn cản việc dừng Console của nó. Một bản cập nhật runtime đang hoạt động đã được kiểm duyệt
sẽ giữ quyền thay đổi Console cho đến khi biên nhận của nó đạt trạng thái kết thúc.
Các thao tác vòng đời cục bộ này sử dụng cơ chế khóa gốc của macOS/Linux.

Cả năm lệnh đều hỗ trợ `--json` toàn cục. Đầu ra build bao gồm `distPath` và
`durationMs`; đầu ra tiến trình con của trình build được thu lại. Start báo cáo các giá trị quan sát được
`running`, `healthy`, `port`, `url` và `autoStart`; stop báo cáo `stopped` và
`autoStart`. Giá trị `autoStart` là null nghĩa là không có cấu hình daemon đã lưu nào tồn tại để
cập nhật. Open chờ trình khởi chạy trình duyệt hệ thống và báo cáo `browserOpened`
cùng việc nó có khởi động Console trước đó hay không.

Lỗi vòng đời phân biệt giữa `outcome: "not-started"` (ví dụ: không có daemon),
`"unknown"` (thao tác container thất bại và có thể đã gây ra thay đổi một phần),
và `"applied"` (hành động Console đã hoàn tất, nhưng một bước tiếp theo,
chẳng hạn như mở trình duyệt hệ thống, đã thất bại). Kết quả applied
không phải là rollback. Hãy kiểm tra `omnitron --json webapp status` trước khi thử lại.


## Cơ sở tri thức (MCP) {#knowledge-base-mcp}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron kb mcp` | Khởi động máy chủ MCP stdio cho các trợ lý AI |
| `omnitron kb index [--full] [--watch]` | Lập chỉ mục lại cơ sở tri thức |
| `omnitron kb status` | Tình trạng và thống kê chỉ mục KB |
| `omnitron kb query <question>` | Kiểm thử một truy vấn đối với KB |

## Mã thoát {#exit-codes}

| Mã | Ý nghĩa |
| -- | ------- |
| `0`  | Thành công |
| `1`  | Lỗi chung (không thể kết nối daemon, lỗi ủy quyền/RPC, lỗi cấu hình, cổng kiểm tra thất bại hoặc tác nhân chặn) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, sai lệch checksum của `migrate verify`, `OmnitronCluster` không khả dụng trên `cluster status`, hoặc bằng chứng `stack diagnose` / `release status` không đầy đủ |
| `130` | Bị ngắt bởi `Ctrl+C` (`SIGINT`) |

Kết hợp với đầu ra `--json`, điều này đủ để điều khiển bất kỳ pipeline CI hay
agent nào.

## Mẹo {#tips}

- **`omnitron --json status | jq ...`** — pipe sang jq cho mọi
  bước kiểm tra có thể viết kịch bản.
- **`omnitron logs my-app -f --grep error`** — thu hẹp theo dõi trên một
  mẫu hay gặp.
- **`omnitron exec my-app users findById '"u_42"'`** — lưu ý chuỗi JSON được đặt trong dấu ngoặc kép
  cho đối số.
- **`omnitron status` trước `up`** — kiểm tra những gì đang
  chạy giúp tránh khởi động trùng ngoài ý muốn.
- **`omnitron --json`** trong quy trình agent — đừng bao giờ phân tích cú pháp
  đầu ra có định dạng; nó không ổn định.

## Phát hành {#releases}

`omnitron release` build và xác minh các artifact từ các commit của dự án và runtime.
Xem [Phát hành và xác minh](./releases.md) để biết các lệnh build, chứng thực,
truyền tải artifact-store và lưu giữ.

Dùng `omnitron release status <project>` để xem trạng thái stack hiện tại, khả năng kết nối
tới node và số lượng ứng dụng bên cạnh các lần triển khai được ghi nhận gần nhất.
`--json` mang cùng bằng chứng đó. Mã thoát `2` báo hiệu câu trả lời chưa đầy đủ,
bao gồm danh tính bản phát hành hiện tại chưa được báo cáo; không được xem đây là
"chưa có gì được triển khai". `release list` và `show` mô tả các artifact của controller
và lịch sử kiểm toán, không phải là khẳng định rằng các artifact đó hiện đang chạy.

`omnitron release status <project> --inspect-installed` bổ sung bước kiểm tra chỉ đọc
tường minh đối với các tệp lưu trữ được giữ lại, bootstrap và bản build framework được báo cáo
của mỗi stack. Lệnh này không khởi động lại ứng dụng hay thay đổi bằng chứng khởi chạy của chúng.
SHA-256 và số byte của tệp lưu trữ xác định mọi bản phát hành danh mục khớp; các chỉnh sửa,
kết quả khớp mơ hồ và backend node không khả dụng vẫn được hiển thị. JSON giữ các
kết quả này trong `installed`, tách biệt với các biên nhận khởi chạy đã xác minh và lịch sử kiểm toán.
Một bootstrap khớp chỉ là kiểm tra một phần, không phải bằng chứng cho toàn bộ mã đã cài đặt hoặc đã nạp.
Thao tác này khả dụng cho người xem và bị giới hạn theo node, tệp lưu trữ và thời gian.

## Các lệnh vận hành bổ sung {#additional-operational-commands}

| Lệnh | Hành vi và các tùy chọn quan trọng |
| --- | --- |
| `omnitron stack account <project> <stack>` | Chạy công cụ tài khoản của dự án trên một stack từ xa. `--username` tạo một tài khoản và lưu mật khẩu được sinh ra vào vault; `--show` và `--census` kiểm tra tài khoản đó. `--remove` yêu cầu account id. Dự án cung cấp mô hình vai trò và phần triển khai công cụ của riêng mình. |
| `omnitron stack maintenance <project> <stack> [action]` | Đọc khóa bảo trì của gateway theo mặc định. `on --minutes 15` đặt một khóa có thời hạn; `off` giải phóng khóa. |
| `omnitron remote restart <alias> <app>` | Khởi động lại ứng dụng được chỉ định trên một daemon từ xa đã đăng ký. |
| `omnitron fleet rollout import <runtimes...>` | Tiếp nhận các bản dựng Linux đã niêm phong dưới tài khoản controller. Các lần nhập giống hệt nhau sẽ tái sử dụng mục danh mục bất biến. |
| `omnitron fleet rollout builds` | Liệt kê các commit trong danh mục, kiến trúc, phiên bản Node và digest. Hỗ trợ `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Lưu một đợt (batch) và bắt đầu quá trình kiểm định. `--stage` phân phối các bản dựng trong danh mục khớp điều kiện. `--apply` gửi kế hoạch sau khi mọi node đều đạt kiểm định. `--wait` theo dõi quá trình kiểm định hoặc kích hoạt. Dùng `--request-id <uuid>` để gửi yêu cầu lũy đẳng. |
| `omnitron fleet rollout apply <id>` | Bắt đầu bản cập nhật backend được quản lý đã được rà soát theo đúng thứ tự đã lập kế hoạch. |
| `omnitron fleet rollout status [id]` | Đọc kế hoạch đã lưu và kết quả của từng máy chủ. Dùng `--wait` để theo dõi. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Kiểm tra một kết quả chưa chắc chắn dựa trên bằng chứng hiện tại của node (dùng `--superseded-by` khi đối chiếu với một commit đã niêm phong mới hơn). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | Các lệnh phân phối hệ thống Linux đã ghi danh, tiếp nhận receiver và khôi phục stage-fence thụ động. Xem [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Lưu giữ các pool tài nguyên tĩnh bất biến qua các bản phát hành trên một node từ xa hoặc cục bộ (`--local`). Xem [Các pool tài nguyên tĩnh bất biến](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Quy trình giám hộ qua Unix-socket cục bộ để phê duyệt song phương Ed25519 + X25519 cho các ràng buộc hạ tầng kế thừa. Xem [Các ràng buộc hạ tầng được lưu giữ](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Kiểm tra các CLI của nhà cung cấp Agent Studio đã cài đặt cục bộ và mức độ sẵn sàng của adapter. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Kết nối một adapter gói đăng ký cục bộ tới workspace dự án hoặc phòng lập kế hoạch. Xem [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Biên dịch và cài đặt Omnitron trên các node đã đăng ký. Bắt đầu với `--dry-run`; `--keep` kiểm soát số phiên bản được giữ lại. Working tree đang có thay đổi chưa commit yêu cầu `--allow-dirty`. |
| `omnitron secret generate <key>` | Sinh một secret trong vault mà không in giá trị của nó ra màn hình. `--bytes` chấp nhận từ 16–1024, mặc định là 32; `--encoding` chấp nhận base64, base64url hoặc hex. |
| `omnitron secret copy <from> <to>` | Sao chép giá trị giữa các khóa trong vault mà không in ra màn hình. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Sinh một cặp mật khẩu RPC và giá trị xác thực bitcoind. Yêu cầu `--user-key` và `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Kiểm tra các dịch vụ trên host từ xa mà không làm thay đổi chúng. Các bộ chọn tùy chọn có thể lặp lại: `--unit`, `--path`, `--snap`, `--config`. Các khóa cấu hình chứa thông tin xác thực sẽ bị từ chối. |
| `omnitron audit` | Liệt kê các thay đổi của control-plane, mới nhất trước tiên. Lọc với `--action`, `--resource`, `--actor` và `--before`. Tiếp tục sang trang tiếp theo với `--before-id <entry-id>`; không kết hợp hai tùy chọn con trỏ này. `--limit` chấp nhận 1–500, mặc định là 50. |

Các chế độ dọn dẹp tài khoản thuộc về công cụ của dự án: `--leftovers` thực hiện một đợt kiểm kê, `--leftovers rehearse` xem trước việc xóa trong các giao dịch được rollback, và `--leftovers apply` yêu cầu xóa có commit. Hãy kiểm tra kết quả kiểm kê và chính sách của dự án trước khi áp dụng dọn dẹp.

Biên nhận kế hoạch fleet hiển thị `backupOperations` của từng đích. CLI và Console hiển thị ID, bản sửa đổi (revision) và tài nguyên của chúng trước khi áp dụng kế hoạch. Các bản lưu trữ đã hoàn tất vẫn khả dụng. Một lần thử đã kết thúc không cần hủy bỏ; các lần thử đang hoạt động mới hoặc đã thay đổi cần được rà soát lại. Cơ chế rollback tự động không có quyền hủy các bản sao lưu được bắt đầu sau khi lập kế hoạch.

## Khôi phục fleet và host ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` yêu cầu node được chọn khôi phục một lần kích hoạt bundle từ biên nhận của nó. Sử dụng biên nhận được tạo bởi thao tác tương ứng; khôi phục không phải là một bản phát hành mới hay lệnh để triển khai các tệp tùy ý.

`omnitron infra ingress` quản lý ingress thuộc sở hữu của host một cách độc lập với các stack ứng dụng. Các thao tác điều khiển bằng manifest sử dụng `expectedGeneration` để kiểm tra compare-and-swap, nhờ đó một kế hoạch lỗi thời không thể ghi đè trạng thái chủ sở hữu mới hơn:

- `omnitron --json infra ingress configure <host.json>` — thiết lập host proxy bất biến một lần duy nhất
- `omnitron --json infra ingress status` — đọc các thế hệ (generation) đã cấu hình và đã quan sát, `ownerRevisions` và `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kiểm tra tiếp nhận chỉ đọc (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging bất biến + chạy `nginx -t` thực tế (`nativeConfigValidated: true`, trả về `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — phát hành symlink nguyên tử + xác nhận loopback (hỗ trợ `preparedOwnerRevision` và `takeover` kế thừa ban đầu)
- `omnitron --json infra ingress remove <manifest.json>` — xóa một chủ sở hữu `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — khôi phục (roll back) một chủ sở hữu bằng `fromGeneration`, `expectedGeneration` và `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — khôi phục (roll back) một lần bàn giao nguồn gốc kế thừa sequence-1 ban đầu trước khi có tenant khác tham gia
- `omnitron --json infra ingress recover` — đối soát một nhật ký phát hành hoặc tiếp quản bị gián đoạn

Xem [Public ingress thuộc sở hữu của host](./infrastructure.md#host-owned-public-ingress) để biết schema manifest và các điều kiện tiên quyết khi tiếp quản.

Đối với một khung thời gian bảo trì có kiểm soát, hãy giữ nguyên các tên miền, TLS và các cổng đã đặt trước của chủ sở hữu, đồng thời sử dụng `[{ "path": "/", "deny": 503 }]` cho các location của từng route. Kiểm định (validate) và áp dụng trước khi thay đổi các dịch vụ hoặc static mount của nó. HTTPS trả về `503`, `Retry-After: 60` và `Cache-Control: no-store`; các chủ sở hữu khác vẫn giữ nguyên route của họ. Giữ lại thế hệ trước đó và bản sửa đổi chủ sở hữu bảo trì cho `infra ingress restore`. Chỉ mở lại lưu lượng sau khi các kiểm tra sẵn sàng nội bộ đạt yêu cầu. Việc khôi phục ingress chỉ thay đổi định tuyến, không thay đổi tiến trình ứng dụng hay dữ liệu. Trạng thái bảo trì được duy trì qua các lần khởi động lại daemon cho đến khi có một lần phát hành hoặc khôi phục tường minh.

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

Xem [Truy cập Console](./access.md) để biết cách nhập mật khẩu, phân trang tài khoản và thay đổi vai trò nguyên tử. Xem [Workspace SSH](./terminal.md) để biết các ghim host (host pin) được xác minh độc lập, quyền sở hữu phiên và ngắt kết nối bằng `Ctrl+]`.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Ký bản ghi danh đã rà soát trên host khởi tạo ngoại tuyến (offline commissioning host). Cung cấp `--key-file` và `--output` để ghi bản ghi danh công khai đã ký. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Các quyền RPC hiệu lực từ daemon đang chạy |
| `omnitron access users` | Danh bạ tài khoản an toàn, kèm con trỏ tiếp tục |
| `omnitron access create` | Tạo một tài khoản với mật khẩu được đọc từ dấu nhắc ẩn hoặc stdin |
| `omnitron access role` | Thay đổi vai trò kiểu compare-and-swap và thu hồi phiên |
| `omnitron access revoke` | Thu hồi các phiên của một tài khoản |
| `omnitron node ssh-key` | Kiểm tra hoặc tin cậy tường minh dấu vân tay của host |
| `omnitron node ssh` | Shell tương tác thông qua Xec |
| `omnitron terminal list` | Liệt kê các phiên thuộc sở hữu của người gọi này |
| `omnitron terminal close` | Đóng một terminal thuộc quyền sở hữu |

## Workspace tệp {#file-workspace}

`omnitron files` dùng chung dịch vụ tệp có ghi nhật ký kiểm toán của Console. Các lệnh bao gồm `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` và `upload-abort`. Tất cả đều hỗ trợ `--json`; các thao tác ghi có kiểm tra sử dụng `--version` đã quan sát được. Đối với một thư mục, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` chọn tường minh tệp lưu trữ hoặc thư mục được khôi phục; `archive-formats --node <source> --to-node <destination>` thăm dò cặp node. Xem [Workspace tệp](./files.md) để biết các cờ, ví dụ, quyền sở hữu, giới hạn và khôi phục.

JSON của lệnh dừng/trạng thái stack bao gồm một `stopOperation` bền vững với xác nhận theo từng node. Một phản hồi bị mất được coi là chưa xác nhận, và CLI sẽ thoát với mã lỗi cho đến khi mọi node bắt buộc xác nhận việc dừng. Xem [dừng stack đã xác nhận](./projects.md#confirmed-stack-stops) để biết cách thử lại, các ràng buộc cấp phát hiện có và các điều kiện tiên quyết khi nâng cấp.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — từng thành phần đảm nhiệm việc gì
- [Daemon](./daemon.md) — `up` / `down` thực sự làm gì
- [Tham chiếu dịch vụ](./services-reference.md) — bề mặt RPC mà mọi lệnh CLI nhắm tới
- [Console](./console.md) — giao diện đồ họa tương đương
