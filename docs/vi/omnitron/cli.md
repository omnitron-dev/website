---
sidebar_position: 3
id: "vi/omnitron/cli"
slug: "/vi/docs/omnitron/cli"
title: "Tham chiếu CLI"
description: "Tra cứu lệnh theo tác vụ, kiểm tra những gì bản đánh giá cho phép và tìm hướng dẫn vận hành tương ứng."
locale: "vi"
canonicalId: "omnitron/cli"
canonicalSha256: "2dc8f639fefc6903"
---

# Tham chiếu CLI {#cli-reference}

`omnitron <command>` là tệp nhị phân duy nhất. Các lệnh quản lý sử dụng Netron RPC
thông qua `~/.omnitron/daemon.sock`. Các lệnh build, cấu hình và migration cục bộ
thực thi trong tiến trình CLI; các tác vụ migration của ứng dụng có thể chạy mà không cần
daemon đang hoạt động.

Sử dụng `omnitron <group> <command> --help` để kiểm tra các tùy chọn trong bản cài đặt của bạn. Trang này bám theo [bản sửa đổi nguồn trong chỉ mục API](../reference/api-index.mdx). Một số lệnh yêu cầu controller mới hơn phiên bản có trong gói đã phát hành.

## Kiểm tra một nút đang chạy {#check-a-running-node}

Bắt đầu với các bước kiểm tra chỉ đọc. Thay `edge` bằng một tên trong danh sách.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Điều bạn muốn biết | Nơi cần kiểm tra |
| --- | --- |
| Mã nguồn nào đã gửi yêu cầu? | Phiên bản CLI thuộc về máy đang chạy lệnh, ngay cả đối với yêu cầu từ xa. |
| Toàn bộ nút đã cập nhật chưa? | So sánh gói và Git commit trong từng hàng backend, owner và guardian. Việc bàn giao backend có thể khiến các vai trò khác vẫn ở bản dựng cũ hơn. |
| Dữ liệu quan sát có mới không? | Kiểm tra **Owner RPC**, độ tuổi của dữ liệu quan sát và owner epoch trước khi diễn giải trạng thái tiến trình. |
| Tại sao một ứng dụng đang chạy không có PID? | Một nhóm có thể có nhiều tiến trình. Hãy mở rộng cửa sổ terminal và đọc các hàng tiến trình thụt lề để xem tên, trạng thái và PID của chúng. Dấu gạch ngang nghĩa là không có PID nào được cung cấp cho hàng đó. |
| Ứng dụng đã sẵn sàng phục vụ yêu cầu chưa? | Dùng `omnitron stack status <project> <stack>` để xác nhận tình trạng sức khỏe và bản phát hành. Một tiến trình đang trực tuyến vẫn có thể đang chờ một thành phần phụ thuộc. |

Các peer cũ hơn có thể bỏ qua phiên bản hoặc các tiến trình con. Hãy coi `not reported` là thiếu bằng chứng. Để tự động hóa, hãy gọi `omnitron --json remote status edge` và kiểm tra các vai trò cùng thế hệ ứng dụng được trả về.

## Kiểm tra một stack {#inspect-one-stack}

Chọn một câu hỏi và nhập các tên từ `omnitron stack list`. Trình tạo này
chỉ định dạng các lệnh chỉ đọc. Các tên được giữ nguyên trong trình duyệt của bạn.
Tự chạy lệnh kết quả đối với controller dự định.

<StackInspection hydrate="visible" locale="vi" />

Ví dụ: bắt đầu với một ảnh chụp nhanh, sau đó chờ hai lần quan sát khỏe mạnh
của cùng các tiến trình đó. Đổi `reports` và `dev` thành dự án và stack của bạn.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Tại sao phải chờ hai lần?** Một tiến trình thay thế có thể lên trực tuyến giữa các lần quan sát.
CLI kiểm tra thế hệ, PID và số lần khởi động lại của từng tiến trình, cùng
với bằng chứng về bản phát hành, khởi chạy và hạ tầng. Việc thay đổi danh tính
sẽ bắt đầu một cặp quan sát mới. Nếu hết thời gian chờ, stack sẽ được giữ nguyên không thay đổi.

Nếu thiếu điều kiện tiên quyết, hãy [kiểm tra các thay đổi đã lên kế hoạch](#stack-management)
trước khi quyết định khởi động. Đối với truyền tải từ xa, hãy so sánh thao tác
với [bản ghi triển khai](#trace-a-deployment). Bạn cũng có thể
[kiểm tra cùng phạm vi trong Console](./console.md#workspace-and-stack-scope).

## Tùy chọn toàn cục {#global-options}

| Tùy chọn / Biến môi trường                | Tác dụng                                               |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON có thể đọc bằng máy; tắt spinner và định dạng màu |
| `--version`                               | In phiên bản CLI                                       |
| `--help`                                  | Trợ giúp theo từng lệnh                                |

Các lệnh hỗ trợ `--json` trả về một kết quả `{ "ok": true, "data": ... }`
trên stdout; lỗi sử dụng `{ "ok": false, "error": ... }` trên stderr. Đầu ra cho máy
là một hợp đồng hành động tường minh. Các lệnh không hỗ trợ sẽ từ chối cờ **trước khi
tải hoặc thực thi hành động của chúng**, với mã thoát `2`, mã lỗi
`JSON_OUTPUT_UNSUPPORTED` và `outcome: "not-started"`; chúng không thực hiện
thao tác rồi mới báo lỗi về đầu ra. Điều này cũng áp dụng cho
`OMNITRON_OUTPUT=json`, các lệnh lồng nhau và các bí danh.

Một lệnh JSON đã khai báo nhưng trả về mà không có kết quả sẽ báo
`JSON_OUTPUT_CONTRACT_VIOLATION` và `outcome: "unknown"`. Thao tác của nó có thể đã
hoàn tất: hãy kiểm tra trạng thái trước khi thử lại. Các lệnh hữu hạn xác thực đầu ra
của chúng và xả sạch stdout cùng stderr trước khi thoát, nhờ đó các bản xuất log lớn vẫn đầy đủ
khi truyền qua pipe sang một tiến trình khác. Hãy kiểm tra cả kết quả JSON lẫn mã trạng thái thoát.

## Chỉ mục lệnh {#command-index}

| Nhóm | Lệnh |
| ---- | ---- |
| **Vòng đời daemon** | `up`, `down`, `ping`, `kill` |
| **Cài đặt và thay thế backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Cập nhật runtime cục bộ** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Giám sát hệ điều hành** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Bản dựng & bản phát hành controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Phê duyệt bản phát hành** | `stack check-release <project> <stack> <id>` |
| **SDK phát triển** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Dự án** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topology** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Vòng đời ứng dụng & theo dõi** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Thông tin & hệ thống** | `list` (bí danh `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Giám sát** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Mở rộng quy mô** | `scale` |
| **Chẩn đoán & lưu trữ** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Lược đồ cơ sở dữ liệu** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Từ xa** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Đội máy (Fleet)** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [triển khai hệ thống Linux](./cluster.md#linux-system-delivery), [chuẩn bị gateway](./releases.md#prepare-gateway) |
| **Cụm (Cluster)** | `cluster status`, `cluster step-down` |
| **Bí mật (Secrets)** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Triển khai** | `deploy [project]`, `deploy build` |
| **Hạ tầng & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Sao lưu** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nút (Nodes)** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Truy cập & tệp** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Ứng dụng web (Webapp)** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Cơ sở tri thức** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Không gian làm việc topology {#topology-workspace}

`omnitron topology refresh <project> [stack]` ghi nhận tường minh các khai báo phụ thuộc
khởi tạo trong SQLite riêng mà không cần khởi động ứng dụng. Lệnh này yêu cầu quyền admin,
sử dụng các tiến trình đọc tách biệt có giới hạn và trả về lỗi theo từng ứng dụng trong khi vẫn
giữ lại siêu dữ liệu thành công gần nhất. Người xem vẫn có thể đọc đồ thị.
Hãy làm mới sau khi build lại ứng dụng hoặc thành phần phụ thuộc; kiểm tra thời gian nguồn/thu thập và
cảnh báo phạm vi bao phủ bằng `project topology` hoặc `topology show`.

Dùng `omnitron topology refresh <project> <stack> --release <id>` để đọc các
khai báo của một ứng viên đã chuẩn bị cho một stack cục bộ được sở hữu độc lập.
Quản trị viên có thể thu thập chúng trong khi bản phát hành trước đó đang chạy. Xem
[chuẩn bị bản phát hành cục bộ](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` so sánh chính sách
`capacity` đã khai báo của stack với các bản sao đã cấu hình, sẵn sàng và đã lên kế hoạch, đồng thời
tùy chọn đưa các phần bổ sung đủ điều kiện vào bản nháp topology.

`omnitron topology show <project> <stack>` đọc vị trí đã cấu hình, mong muốn và quan sát
được. `export` ghi ra JSON di động; `draft <project> <stack> <file>` lưu một
bản nháp được bảo vệ theo phiên bản; `plan` xác thực bản nháp đó; `apply <project> <stack> <plan-id>`
chấp nhận mục tiêu đó. Việc chấp nhận không làm thay đổi cấu hình thực thi hay chạy một
migration. Xem [đánh giá, quyền hạn và giới hạn topology](./topology.md).

## Migration cơ sở dữ liệu {#database-migrations}

`omnitron migrate [status|verify|up|down]` sử dụng `omnitron.migrations.ts` theo
mặc định. `--config` chọn một cấu hình; `--daemon` chọn tường minh
cơ sở dữ liệu daemon. `up --dry-run` xem trước, `up --to NAME` chọn một tiền tố và
`down --steps N` hoàn tác một hậu tố. `verify` thoát với mã 2 khi tính toàn vẹn
không xác định hoặc không khớp. Việc chạy trực tiếp `up` và `down` yêu cầu bản cài đặt độc lập. Đối với thay đổi lược đồ controller theo cụm, hãy sử dụng quy trình backend schema đã được đánh giá. Xem [cấu hình và khôi phục migration](./migrations.md).

## Thay thế backend {#backend-replacement}

`backend status --json` báo cáo xem daemon đang chạy có hỗ trợ thực thi thường trú (resident execution) hay không. `backend upgrade <sealed-dist> [--from-check <file>] --check` xác thực một bản ứng viên và artifact khôi phục (rollback). Nếu không có `--check`, lệnh chỉ thay thế backend ở chế độ thường trú.
`backend abort <checkpoint>` hủy bỏ quá trình chuẩn bị trước khi ngừng hoạt động;
`backend recover <checkpoint>` từ chối chiếm quyền một backend đang chạy không liên quan; lệnh này có thể đối soát một bản kế nhiệm đã được xác minh khi quá trình công bố lựa chọn khởi động bị gián đoạn.
Truyền `--check` (`omnitron --json backend recover <checkpoint> --check`) để kiểm tra ở chế độ chỉ đọc đối với một quá trình kích hoạt bị gián đoạn khi API backend công khai không khả dụng; `--check` không bao giờ cấp quyền điều khiển, ghi biên nhận hay khởi động backend.
Việc thực thi khôi phục đã qua xem xét (`--review <sha256>`) yêu cầu một chế độ rõ ràng:
`--certified-source` (không có checkpoint; dành cho bản cài đặt người dùng macOS được quản lý mà nguồn đã chuẩn bị được khôi phục của nó đã công bố chứng chỉ sẵn sàng rồi thoát dưới trạng thái giữ `unconfirmed`), `--current-state` (không có checkpoint), hoặc
`--certified-candidate` (yêu cầu cả tham số vị trí `<checkpoint>` và `--check` hoặc `--review <sha256>`). Việc truyền `--review` cùng tham số vị trí `<checkpoint>` trần mà không có `--certified-candidate` sẽ bị từ chối để một lần kiểm tra không thể vô tình thực thi khôi phục.

`omnitron backend install <sealed-runtime>` sao chép một bản phát hành đã xác minh vào bộ nhớ vĩnh viễn mà không kích hoạt (phát ra `receiverRetentionProtocol: 1` đối với các bản cài đặt receiver quản trị và JSON `RuntimeCopyRefused` với `kind: 'runtime-copy-refused'` khi các kiểm tra dự trữ trước khi sao chép từ chối thực hiện trước khi sao chép). `omnitron backend installation [--recovery] --json` báo cáo lựa chọn khởi động, quá trình kích hoạt chưa hoàn tất và (khi có `--recovery`) các bản ghi khôi phục của bản cài đặt. `omnitron backend select <sha256>` chỉ chọn một bản phát hành đã cài đặt khi cả backend và execution owner đều đã dừng. Các bản cài đặt đang chạy sử dụng `backend upgrade`; lệnh này cam kết lựa chọn sau khi đạt trạng thái sẵn sàng và giữ lại bản rollback. Trình khởi chạy ổn định nằm tại `$OMNITRON_HOME/runtime/bin/omnitron`.

Trình khởi chạy tuân theo CLI được chọn trong khi vẫn giữ lại bootstrap quản lý riêng biệt cho việc khôi phục. Nếu một bản cập nhật trước đó khiến trình khởi chạy vẫn ở bản phát hành cũ hơn, hãy chạy `omnitron backend launcher --json` bằng CLI hiện tại. Lệnh này xác minh runtime đã cài đặt được chọn và làm mới trình khởi chạy một cách nguyên tử dưới khóa cài đặt. Lệnh này không chọn backend khác hay khởi động lại dịch vụ hoặc ứng dụng, và từ chối nếu có quá trình kích hoạt chưa hoàn tất. Các lệnh trợ giúp và kiểm tra phiên bản thông thường đọc lựa chọn riêng tư mà không lặp lại toàn bộ quá trình kiểm duyệt artifact của backend; các lần khởi động và chuyển đổi backend vẫn xác minh toàn bộ sealed runtime.

Trước khi lên lịch khởi động lại owner, hãy cài đặt bản ứng viên, sau đó chạy CLI của bản đó đối với instance.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Kết quả xác định bản phát hành hiện tại, bản phát hành đề xuất và phạm vi di trú;
việc truyền `--check-return <selected-sha256>` (không tương thích với `--schema-plan`)
xác minh cả runtime triển khai và runtime quay lại, các bước di trú hai chiều và bản xem trước hạ tầng khởi động nguội trực tiếp trong một lần kiểm tra chỉ đọc (`returnCheck`).
JSON trả về cũng báo cáo `directPairRestartProtocol: 1` khi hỗ trợ thay thế nguội trực tiếp A→C và `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) cho các ứng dụng dịch vụ người dùng do controller quản lý cần gửi lại hoặc kiểm tra biên nhận mới trước khi chuyển đổi owner. Bạn có thể chạy kiểm tra này khi các ứng dụng đang trực tuyến. Quá trình lựa chọn sẽ lặp lại các kiểm tra này dưới khóa cài đặt sau khi backend và owner đã dừng. Một worker được giám sát độc lập với điều phối cụm bị tắt sẽ so sánh toàn bộ sổ đăng ký di trú SQLite của nó ở cả hai bản phát hành. Các controller, worker đã đăng ký và các bản cài đặt không có vai trò được quản lý đã chứng minh sẽ so sánh cả hai sổ đăng ký. Các thay đổi di trú worker đòi hỏi một quá trình chuyển đổi dữ liệu riêng biệt. Một lần kiểm tra lựa chọn nguội thành công không xác nhận tính tương thích của owner đang chạy. Hãy dùng `backend upgrade --check` cho quyết định đó.

Việc xem xét backend nóng (warm backend review) yêu cầu `backendHandoffReviewProtocol: 1` trên controller và guardian. `backend upgrade <sealed-dist> --check --json` báo cáo controller đã xem xét, mã băm cấu hình và chính xác các lượt sao lưu. Khi áp dụng, lệnh chỉ có thể hủy các lượt sao lưu thuộc quyền sở hữu đó thông qua các phiên bản nhật ký của chúng. Bản ứng viên vẫn xác thực checkpoint đã đóng băng trước khi ngừng hoạt động; việc xem xét không công bố chứng chỉ khôi phục. Các kết quả không xác định và các lượt sao lưu mới sẽ chặn quá trình chuyển đổi. Một lệnh nâng cấp độc lập sẽ thực hiện kiểm duyệt mới ngay trong lệnh đó; một lệnh `--check` riêng biệt chỉ là kiểm tra, không phải phê duyệt lâu dài. Các kế hoạch Fleet và local-sync giữ nguyên thẩm quyền đã xem xét của chúng qua các lần gọi.

Đối với các dịch vụ độc lập được hỗ trợ, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` ghi lại một kế hoạch chuyển đổi riêng tư. `omnitron backend guardian apply <plan> [--check]` xác thực hoặc áp dụng/tiếp tục kế hoạch đó trong khi vẫn giữ lại execution owner và các tiến trình ứng dụng. Bản phát hành backend hiện có được khôi phục dưới guardian đã cập nhật.

`omnitron backend schema prepare <sealed-runtime>` đọc cơ sở dữ liệu master và lưu một kế hoạch cho các bổ sung tương thích đã được xem xét tường minh. `omnitron backend schema apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó dưới khóa di trú dùng chung. Sau khi rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` gắn cùng phần mở rộng đã áp dụng đó vào một bản ứng viên đã sửa lỗi, đồng thời kiểm tra các runtime gốc và chính xác lịch sử cơ sở dữ liệu. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` yêu cầu chính xác kế hoạch đã áp dụng đó để nâng cấp hoặc rollback giữa hai bản phát hành niêm phong của nó. Các cầu nối cũ, định nghĩa bị thay đổi, cơ sở dữ liệu ngoại lai và các chuyển đổi schema nút cục bộ đều bị từ chối.

**Từ Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` chấp nhận lựa chọn nguội sau một lần mở rộng master đã được áp dụng trước đó. Lệnh này kiểm tra biên nhận riêng tư đã công bố, các bản phát hành niêm phong gốc, cơ sở dữ liệu thực tế và toàn bộ lịch sử di trú. Bản ứng viên về sau phải có cùng chính xác cây di trú master và node như mục tiêu của kế hoạch. Lệnh chỉ kiểm tra cơ sở dữ liệu; nó không áp dụng di trú cũng như không phê duyệt phần mở rộng mới. Việc lựa chọn thực tế vẫn yêu cầu backend và owner phải dừng. `--check` cũng thực hiện xem xét hạ tầng thông thường và có thể từ chối trong khi một thao tác khác vẫn chưa được giải quyết.

Hãy sử dụng CLI của bản ứng viên cho `backend upgrade --check`. Lệnh này kiểm tra các hợp đồng vòng đời được khai báo của owner trước khi rút tải hoặc ủy quyền; một owner không tương thích đòi hỏi một quá trình chuyển đổi owner có kế hoạch. `backend status --json` bao gồm `execution.ownerCapabilities` khi backend báo cáo chúng.

### Khôi phục sau khi execution owner gặp sự cố {#recover-after-an-execution-owner-crash}

Một lần thoát bất thường của owner có thể để lại các tiến trình ứng dụng vẫn đang chạy. Một owner mới không thể tiếp nhận các handle tiến trình gốc của chúng, và quá trình khởi động thông thường sẽ từ chối một biên nhận thoát bất thường trong cùng lần khởi động máy. Hãy bảo toàn bằng chứng sự cố và chuẩn bị một kế hoạch rút tải và rollback riêng cho từng node trước khi dừng các ứng dụng còn sống.

Trên macOS với launchd, hoặc Linux với dịch vụ hệ thống systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` niêm phong một kế hoạch khôi phục riêng tư. Hãy cung cấp mọi PID của ứng dụng, worker và tiến trình con đã ghi nhận trước sự cố dưới dạng danh sách phân tách bằng dấu phẩy, bao gồm cả các tiến trình không phải Node. Kế hoạch ràng buộc vòng đời tiến trình, lần khởi động máy chủ, các dịch vụ đã cấu hình, nhật ký controller và biên nhận owner thoát bất thường. Linux cũng ghi lại các cgroup đã cấu hình; macOS ghi lại launchd domain, phiên khởi động gốc, các tiến trình con quan sát được và nhóm tiến trình được giữ lại của chúng. Lệnh này chỉ ghi các bản ghi kế hoạch/niêm phong riêng tư; nó không mở SQLite, không dừng dịch vụ hay gửi tín hiệu tới ứng dụng. Các kế hoạch bị thay đổi hoặc kế hoạch cũ chưa niêm phong đòi hỏi phải chuẩn bị lại từ đầu.

Sau quá trình rút tải được phê duyệt riêng, `omnitron backend owner-reconcile acknowledge <absolute-plan>` yêu cầu các danh tính owner cũ phải đã kết thúc, cả hai dịch vụ đã cấu hình phải dừng, các nhóm sở hữu quan sát được phải trống, mọi vòng đời đã ghi nhận phải chấm dứt và các execution socket không còn tồn tại trong kernel. Các quan sát không xác định hoặc không đầy đủ, cấu hình bị thay đổi, nhật ký, phiên khởi động hoặc kế hoạch bị thay đổi sẽ từ chối khôi phục. Chỉ có socket owner cũ đã được chứng minh mới có thể bị xóa. Biên nhận thoát bất thường ban đầu được lưu trữ lại; nó không bao giờ bị sửa đổi để tuyên bố là đã tắt máy sạch.

Trên macOS, bằng chứng này bao gồm các danh tính được cung cấp, các tiến trình con quan sát được và các nhóm tiến trình được giữ lại. Người dùng launchd thông thường không có cơ chế cô lập tương đương cgroup: một tiến trình đã tách ra và đổi tiến trình cha chưa từng được ghi nhận trong tập hợp đó không thể được phát hiện một cách đáng tin cậy. Hãy đưa vào các tiến trình con được ghi nhận độc lập và kiểm toán quá trình rút tải; đừng coi một kết quả tìm kiếm tên tiến trình trống là bằng chứng.
Các quan sát gốc từ `ps`, `launchctl`, `sysctl` và `lsof` đều phải thành công.

Rào chắn khởi động trên macOS sử dụng `kern.bootsessionuuid`, được dùng chung với quá trình kiểm tra vòng đời tiến trình. Chuỗi văn bản `kern.boottime` lịch sử có thể trôi trong khi cùng một kernel vẫn đang chạy; một mốc thời gian thay đổi không bao giờ chứng minh được máy đã khởi động lại. Một biên nhận cũ bị bẩn cần được đối soát tường minh ngay cả khi văn bản của nó khác đi. Một kế hoạch mới sẽ ràng buộc UUID hiện tại trong khi vẫn giữ nguyên toàn bộ biên nhận gốc và mã băm của nó. Các kế hoạch cũ dựa trên chuỗi văn bản thời gian khởi động phải được chuẩn bị lại. Các biên nhận cũ thực sự sạch vẫn đủ điều kiện cho quá trình khởi động bình thường. Các danh tính log-writer cũ hoặc sai định dạng vẫn giữ trạng thái chưa được xác nhận khi PID của chúng còn sống; thông báo chẩn đoán sẽ giải thích sự không chắc chắn này và quá trình khôi phục chỉ tiếp tục sau khi xác nhận tiến trình gốc đã chết.

Một owner thay thế tương thích chỉ tiêu thụ xác nhận một lần duy nhất dưới khóa kernel trước khi khởi động các ứng dụng. Linux sử dụng `flock`; macOS sử dụng `lockf` gốc. Node giữ lại bộ mô tả tệp đang khóa sau khi helper thoát; việc tiến trình kết thúc sẽ tự động giải phóng khóa mà không cần xóa tệp khóa hay tin cậy vào một PID cũ. Một bản ghi tiêu thụ bền vững cũng ngăn chặn việc phát lại khi quá trình công bố xác nhận cuối cùng bị lỗi. Các bản ghi riêng tư này bảo vệ khỏi các xung đột tranh chấp ngoài ý muốn và quá trình khôi phục bị gián đoạn; chúng không phải là chứng thực chống lại một tiến trình khác có cùng UID hệ thống tệp.

Một lần khởi động thất bại đòi hỏi một kế hoạch mới và bằng chứng gốc mới. Một runtime cũ hơn không có hợp đồng khôi phục này chỉ có thể được khôi phục sau khi bản thay thế đã hoàn thành một lần tắt máy thực sự sạch. Đừng hứa hẹn việc rollback về bản nhị phân cũ vô điều kiện sau một sự cố owner khác. Việc tự động tiếp nhận các tiến trình mồ côi chưa được triển khai.

Xem [các yêu cầu, quá trình chuyển đổi đầu tiên và khôi phục](./backend-handoff.md).

## Cập nhật runtime cục bộ {#local-runtime-updates}

`omnitron runtime` đảm nhận việc xác minh artifact gốc. `omnitron runtime update`
đảm nhận quá trình chuyển đổi có rà soát đối với cơ chế giám sát cục bộ, Console và các stack đã ghi nhận.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron runtime verify <directory>` | Xác minh các tệp đã niêm phong, liên kết, bit thực thi và khả năng tương thích với máy chủ mà không thực thi ứng viên |
| `omnitron runtime update prepare <runtime>` | Cài đặt ứng viên đã được xác minh và ghi lại bản cài đặt hiện tại, các lựa chọn stack, hạ tầng và kế hoạch khôi phục |
| `omnitron runtime update apply <digest>` | Kiểm tra lại và áp dụng chính xác kế hoạch SHA-256 đó một lần |
| `omnitron runtime update status [digest]` | Đọc biên nhận bền vững ở chế độ ngoại tuyến. Cung cấp digest cũng sẽ kiểm tra ứng viên đã cài đặt. |
| `omnitron runtime update reconcile <digest>` | Chấp nhận một ứng viên đang phục vụ đã được quan sát đầy đủ mà không dừng, khởi động hoặc phát lại một thao tác |
| `omnitron runtime update recover <digest>` | Giải phóng quá trình tiếp nhận bị gián đoạn trước khi tắt, hoặc khôi phục và kiểm tra bản cài đặt trước đó sau một lần chuyển đổi tiến trình |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Xem trước hoặc tiếp tục các ứng dụng bị hoãn lại sau khi cập nhật runtime dựa trên digest kế hoạch đã ghi nhận của nó |
| `omnitron runtime update reserve <directory>` | Cấp phát trước container Console ứng viên mà không dừng các dịch vụ đang chạy |
| `omnitron runtime update discard <directory>` | Giải phóng một phần đặt trước container Console chưa sử dụng được ghi nhận bởi thực thể này |

Đặt `OMNITRON_UPDATE_PROGRESS=1` để phát ra các sự kiện tiến trình phân tách theo từng dòng trên
stderr trong quá trình chạy `omnitron --json runtime update`. Đối với một phạm vi phát triển
không đổi trong một bản checkout Omnitron sạch, `pnpm exec xec update local-auto --status`
kiểm tra biên nhận hiện tại và `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
xem trước hoặc áp dụng commit đủ điều kiện tiếp theo thông qua `local-sync` (tái sử dụng
runtime đã cài đặt được xác minh và kế hoạch đã chuẩn bị khớp từ lần chạy
`--dry-run` trước đó khi không có gì thay đổi). Đặt `OMNITRON_DEV_BUILD_ENV` để đưa các biến
môi trường trình biên dịch bổ sung vào danh sách cho phép trong các bản dựng cục bộ có thể tái sử dụng.

Để theo dõi tiến trình trong quá trình cập nhật cục bộ, hãy chạy `omnitron runtime update status`.
Các agent có thể dùng `omnitron --json runtime update status --journal`
để đọc biên nhận ngay cả khi daemon ngừng hoạt động hoặc ứng viên không khả dụng.
`receipt.phaseEnteredAt` ghi lại thời điểm đầu tiên trình cập nhật bước vào từng giai đoạn.
Để lấy đường dẫn thực thi đã xác minh, hãy gọi `omnitron --json runtime update status <digest>`.

Chạy Xec từ một bản checkout Omnitron sạch để chuẩn bị cập nhật.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Hãy xem xét phạm vi trả về, các điều kiện sẵn sàng và các giới hạn khôi phục trước khi
áp dụng. `pnpm exec xec update local-sync --review <digest>` thực hiện quá trình
chuyển đổi và có thể khởi động lại các ứng dụng được liệt kê. Kiểm tra
`pnpm exec xec update local-sync --status` sau khi nhận được phản hồi bị gián đoạn; không
lặp lại một thao tác không chắc chắn. Nếu ứng viên đã phục vụ trạng thái được
rà soát, hãy dùng `pnpm exec xec update local-sync --review <digest> --reconcile`.
Việc khôi phục sử dụng `pnpm exec xec update local-sync --review <digest> --rollback`.
Thư mục bộ nhớ đệm phải là thư mục riêng tư đối với người dùng hiện tại. Xec tái sử dụng một runtime đã được xác minh
cho cùng một commit và trình tạo Node gốc; một bản checkout đã thay đổi yêu cầu
một lần chuẩn bị mới. Trong bản checkout phát triển, công cụ cũng tự động phát hiện bản dựng
phát hành cục bộ đã hoàn tất cho đúng commit, nền tảng, kiến trúc và phiên bản Node đó.
Các byte được xác minh cục bộ trước khi sử dụng, mà không cần dựng lại, sao chép kho lưu trữ hay gửi
yêu cầu CI khác. Một artifact được chọn không hợp lệ sẽ thất bại ở bước xác minh thay vì âm thầm
chuyển sang một bản dựng khác. Việc chuẩn bị không kích hoạt runtime.

**Từ Omnitron 0.4.13:** quá trình chuẩn bị trên máy chủ giữ lại bằng chứng hệ thống tệp
cục bộ theo tiến trình của mục tiêu đã được xác minh. Việc tái sử dụng kiểm tra danh tính, quyền hạn,
quyền sở hữu và thời gian thay đổi của từng mục mà không đọc lại cùng một nội dung. Một tệp,
liên kết hoặc manifest bị thay đổi sẽ làm mất hiệu lực của bằng chứng đó; việc khôi phục lại các byte cũ không thể làm nó có hiệu lực trở lại.
Một tiến trình mới hoặc một bản sao riêng biệt sẽ xác minh độc lập. Một đường dẫn được tuần tự hóa và
giá trị SHA-256 không bao giờ là căn cứ để bỏ qua việc xác minh.

Quá trình đóng gói sao chép đồng thời tối đa bốn gói độc lập. Quá trình cài đặt ghi đẩy
đồng thời tối đa 16 tệp thông thường, sau đó đến các thư mục sau các mục con của chúng. Mỗi
giai đoạn sẽ đợi các thao tác I/O đã tiếp nhận hoàn tất trước khi trả về lỗi, và quá trình cài đặt
chỉ công bố kết quả sau khi việc xác minh và tính bền vững thành công. Các giới hạn này giúp giảm
tác vụ tuần tự mà không làm thay đổi cơ chế tiếp nhận sao lưu, trạng thái đang chạy hoặc rollback.

Trong các bản dựng kho lưu trữ Omnitron có chứa `1ffcb13c`, `local-stage` trả về biên nhận
cài đặt ngay khi runtime đã niêm phong được cài đặt. `local-sync`
trả về kế hoạch đã chuẩn bị để rà soát. Một tiến trình riêng biệt sẽ thu hồi thư mục
dựng tạm thời. Hãy giữ nguyên `OMNITRON_DEV_CACHE` khi kiểm tra việc dọn dẹp.

Chạy `pnpm exec xec update local-cleanup --status` để xem từng workspace đã đăng ký,
lần thử xóa gần nhất của nó, bất kỳ lỗi nào và trạng thái của worker dọn dẹp
hậu chấp nhận `automatic` từ `$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, cũng được hiển thị dưới dạng `cleanup` trong
`xec update local-sync --status` và `xec update local-auto --status`;
cơ chế thu hồi tự động giải phóng các tham chiếu vai trò lỗi thời trong
`runtime/local-updates/` chỉ trên một chuỗi bàn giao chủ sở hữu đã được chấp nhận
không bị đứt quãng), hoặc chạy
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
để kiểm tra và thu hồi các runtime đã cài đặt không còn được tham chiếu dưới
`$OMNITRON_HOME/runtime/releases/` (bảo vệ 5 phiên bản mới nhất, các cây thư mục
mới được chạm tới gần đây và các tham chiếu đang hoạt động/rollback/Docker). Sau khi bị gián đoạn, hãy chạy
`pnpm exec xec update local-cleanup` để tiếp tục. Các commit cục bộ sạch sẽ tái sử dụng một
cây `node_modules` đóng băng đã được xác minh dưới `.runtime-build.lock` (hoạt động xuyên suốt các
bản checkout `pnpm exec` độc lập, tái sử dụng các liên kết workspace đã niêm phong cho một
subpath export bổ sung duy nhất dưới chế độ nghiêm ngặt lồng nhau `verifyDepsBeforeRun=error`, thất bại
nhanh trước khi đọc payload khi thiếu liên kết hoặc có hard link bên ngoài, và đọc các
bản sao APFS theo thứ tự ghi vào store trên macOS), đồng thời các bước kiểm tra dung lượng
dựng tự động phát hiện các ổ đĩa hậu thuẫn bởi disk-image trên macOS (nâng ngưỡng sàn
dung lượng 1/64, giới hạn trong khoảng 1–8 GiB, với `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Các lệnh con cập nhật Xec hỗ trợ cũng bao gồm `xec update revalidate`,
`xec update reattest`, `xec update deploy` (hỗ trợ cả chính sách systemd trên Linux và
user-manager `kind: 'user'`), `xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(niêm phong một bản chuẩn bị trực tiếp chưa được xác nhận thông qua một operator độc lập đã xác minh),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(loại bỏ một mục nhật ký `pending: 'prepare'` đã cũ sau khi có một bản cài đặt trực tiếp
được chấp nhận hoặc một lần di dời lịch sử đã được xác minh; không bao giờ dùng cho một lần apply không chắc chắn),
`xec update fetch <commit> ... --baseline-catalog <file>`
(tách biệt việc tải xuống kho lưu trữ khỏi khóa trình đọc),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(tạo một Pipeline chỉ đọc đo lường dung lượng đĩa Linux đã cấp phát),
`xec host-operator <commit> ... --user-pair`
(đăng ký một kho lưu trữ user-manager đã xác minh dưới `$OMNITRON_HOME/user-pair-operators/<review>`),
và `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(tiếp tục một lần chuẩn bị phát hành GitHub bị gián đoạn với các lượt tải theo dải giới hạn).
Worker sẽ kiểm tra danh tính của thư mục
và khóa dựng trước khi xóa. Runtime đã cài đặt và biên nhận cập nhật
vẫn khả dụng trong suốt quá trình dọn dẹp.

Quá trình chuẩn bị là chỉ đọc đối với các tác vụ đang chạy. Kế hoạch của nó nêu rõ chính xác các
lượt sao lưu thuộc quyền sở hữu cục bộ mà việc áp dụng bản cập nhật có thể hủy bỏ. Các thao tác khôi phục,
kết quả không xác định và các thao tác chưa được xác nhận quyền sở hữu cục bộ vẫn chặn
quá trình tiếp nhận; chúng không bao giờ được coi là đã hủy bỏ thành công.

Tình trạng sức khỏe của ứng dụng đã chuẩn bị vẫn là ngưỡng chấp nhận tối thiểu cho đến bước
xác minh cuối cùng. Khi chạy `apply`, tình trạng sức khỏe kém hơn sẽ bị từ chối trước khi tiếp nhận hoặc thay đổi
tiến trình; kế hoạch đã rà soát không bị thay thế bằng một đường cơ sở yếu hơn. Riêng việc cải thiện
vẫn giữ nguyên digest. Các thay đổi khác, bao gồm thế hệ ứng dụng,
cấu hình, vai trò và hạ tầng, vẫn yêu cầu các bước kiểm tra hiện có.
Các bản xem trước hạ tầng khởi động nguội sẽ xác thực các thế hệ gateway của project-checkout
được giữ lại và gắn nhãn các trường hợp từ chối bằng các mã `issue` định kiểu
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), nhờ đó một
dịch vụ ngang hàng không khỏe mạnh hoặc chưa được xác minh được báo cáo tách biệt với chính gateway
(và `probe-pending` trên một phần cấp phát đang hoạt động không đổi có thể ổn định trong
thời hạn quan sát sau khởi động).
Điều này không làm cho việc xoay vòng worker trở nên tương thích với một kế hoạch trước đó. Xem
[ranh giới triển khai và kích hoạt](./backend-handoff.md#choose-the-update-mechanism).

Ảnh chụp nhanh khởi động lại riêng tư vẫn giữ nguyên toàn bộ digest toàn vẹn của nó. Việc so sánh
ý định khởi động lại của nó chỉ loại trừ các dấu thời gian `loadedAt` của dự án, do đó việc tải lại các định nghĩa
giống hệt nhau không làm mất hiệu lực một kế hoạch. Cấu hình, thứ tự khởi chạy, môi trường,
các lựa chọn phát hành và danh tính chủ sở hữu/kiểm kê vẫn được ràng buộc.

Bước chấp nhận cuối cùng quan sát các vai trò, ứng dụng, tình trạng sức khỏe, trình theo dõi mã nguồn, các
định nghĩa khởi chạy được giữ lại, Console và các container gốc dưới cùng một thời hạn 15 phút.
Một quá trình quan sát khởi động hoặc sẵn sàng đang ở trạng thái chờ rõ ràng có thể ổn định trong
ngân sách thời gian đó. Ý định bị thay đổi hoặc quyền sở hữu ngoại lai sẽ từ chối ngay lập tức. Một lượt đọc bị mất hoặc
quá trình quan sát hết hạn sẽ ghi nhận `recovery-required` mà không tự động thu hồi một
ứng viên có thể đang khỏe mạnh. Hãy kiểm tra biên nhận và đối chiếu trạng thái phục vụ hoàn chỉnh,
hoặc yêu cầu khôi phục; không thao tác nào trong số đó lặp lại một lần khởi động không chắc chắn.

Một CLI được build với `af43c7e3` sẽ báo cáo ngân sách thời gian đã hết hạn trong `details.timeoutMs`.
Khi một hệ thống con cung cấp quan sát đang chờ xử lý, `details.lastObservation`
sẽ xác định giai đoạn, lý do và bất kỳ PID nào được báo cáo. Lý do tương tự cũng xuất hiện trong
`receipt.error` khi bạn kiểm tra bản cập nhật ngoại tuyến. Một quan sát `console`
có thể xác định quá trình phát hành Console đang chờ xử lý. Một quan sát `applications` có thể
nêu tên ứng dụng đang chờ một thế hệ tiến trình mới.

Việc áp dụng digest đã rà soát trước tiên sẽ ghi nhận trạng thái `draining`. Trong các bản build chứa
`d52ccdde`, một kế hoạch có `consolePublication` sẽ cấp phát container nginx mới
trong khi Console và các ứng dụng hiện tại vẫn đang phục vụ. ID gốc, cổng,
cấu hình và bản build được mount của nó phải khớp với kế hoạch. Biên nhận ghi lại thời điểm
quá trình cấp phát bắt đầu và kết thúc trong `consoleAllocation.target`. Sau khi Console cũ
giải phóng địa chỉ của mình, bộ điều khiển sẽ khởi động chính container đó và đọc
dấu bản build của nó qua HTTP. Phản hồi Docker bị mất sẽ được đối soát dựa trên ID đã ghi nhận.

Trên một thực thể macOS đang chạy `d52ccdde`, launchd có thể hoàn tất việc dừng dịch vụ
trong khi container nginx ban đầu của nó vẫn giữ tên và cổng của Console. Trong
trường hợp đó, bản cập nhật sẽ báo lỗi `The canonical Console belongs to another
allocation` và tạm giữ quá trình khởi động ứng dụng. Lỗi tương tự có thể chặn quá trình khôi phục
trên bản build này. Hãy kiểm tra ID ban đầu trong `plan.consolePublication.containerId`,
biên nhận cấp phát và bản build đang được phục vụ qua HTTP trước khi lên lịch
khôi phục có sự hỗ trợ của người vận hành. Giữ nguyên container hiện có và cấu hình của nó
cho đến khi danh tính phục vụ đã được xác định.

Bộ điều phối được build với `d1068168` sẽ xác minh container nào đang giữ
tên công khai sau khi tắt máy có giám sát. Nó giải phóng bản tiền nhiệm đã được rà soát
bằng Docker ID đầy đủ của container đó trước khi khởi động bộ điều khiển đã chọn. Nếu Docker làm mất
phản hồi, quá trình khôi phục sẽ quan sát ID đó bằng chính biên nhận thu hồi tương ứng. Một
container khác tại tên công khai sẽ chặn thao tác này. Việc kiểm tra lại một cấp phát đã sẵn sàng
sẽ giữ nguyên thời điểm lần đầu tiên nó chuyển sang trạng thái sẵn sàng.

Khi tiếp nhận, bộ điều khiển tạm dừng các bản sao lưu mới và có thể hủy những lần thử chưa hoàn tất
được liệt kê trong kế hoạch. Một lần thử đã hoàn tất sẽ được ghi nhận mà không
chạy lại. Bộ điều khiển sau đó yêu cầu chứng chỉ khôi phục mới và ý định khởi động lại không đổi
trước khi dừng bất kỳ tiến trình nào. Một lần thử sao lưu mới hoặc bản sửa đổi đang hoạt động bị thay đổi đều yêu cầu một lượt rà soát mới. Bộ điều khiển đang phục vụ công bố
`runtimeRestartAdmissionProtocol: 1` cho giao ước tiếp nhận này.

Trạng thái tạm dừng này được duy trì qua quá trình thay thế backend: bộ điều khiển mới đọc cùng một
biên nhận cập nhật gốc trước khi khôi phục các lịch trình và cho phép các tác động sao lưu. Các lịch trình
đã lưu sẽ tiếp tục sau khi `accepted`, `rolled-back` hoặc `aborted` được lưu bền vững, ngay cả
khi phản hồi CLI bị mất. Trong thời gian bị giữ, một trình quan sát có phạm vi đơn sẽ kiểm tra lại
biên nhận sau một giây. Nó không bao giờ xóa các yêu cầu sao lưu không xác định hoặc ghi đè
lịch trình của người vận hành. `omnitron backup schedules` báo cáo trạng thái tạm dừng; trường JSON
`admission` của nó bao gồm digest/pha cập nhật hoặc lý do `unconfirmed` nếu
bằng chứng bị thiếu hoặc không hợp lệ.

Nếu quá trình tiếp nhận thất bại trước khi tắt, bản cập nhật sẽ tự giải phóng trạng thái tạm dừng và ghi nhận
`aborted`; các ứng dụng tiếp tục chạy mà không cần khởi động lại để rollback. Xác nhận giải phóng bị mất sẽ để lại `draining` trong biên nhận. Việc khôi phục pha đó chỉ
giải phóng quyền tiếp nhận của chính kế hoạch đó, mà không dừng hay khôi phục các ứng dụng.
`omnitron backend status` tiếp tục báo cáo mọi hoạt động và các yếu tố chặn khôi phục.

Backend rollback cũng phải hỗ trợ khởi động stack đã rà soát, trừ khi mọi stack
đều đã có sẵn bản rà soát bảo toàn hạ tầng được lưu chính xác. Việc cài đặt một ứng viên mới
không bổ sung khả năng này cho runtime trước đó. Đối với bản cài đặt cũ hơn,
trước tiên hãy kiểm tra quá trình chuyển đổi chỉ dành cho backend bằng
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Sau khi quá trình chuyển đổi đó được rà soát và kích hoạt, hãy chuẩn bị lại `local-sync`.
Bước chỉ dành cho backend sẽ giữ nguyên chủ sở hữu và các ứng dụng; kế hoạch cục bộ tiếp theo
sẽ bao gồm việc khởi động lại chúng và giữ lại backend đã nâng cấp để phục vụ rollback chủ sở hữu.
Xem [bàn giao backend](./backend-handoff.md) để biết phạm vi và giao ước khôi phục của nó.

Các trình xác minh lập trình sẽ import `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` hoặc
`runtimeDigestRecord` từ `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` trả về một hàm kiểm tra `assertUnchanged()` cho một snapshot hệ thống tệp đã xác minh
(`RuntimeArtifact`) và nhận một callback `readDetails` tùy chọn được thực thi giữa bước xác minh digest và bước kiểm tra độ mới một lượt cuối cùng. Một snapshot bị thay đổi sẽ làm mất hiệu lực
bằng chứng; nó không phải là ủy quyền lâu dài để thực thi hoặc kích hoạt.

## Truy vết một lượt triển khai {#trace-a-deployment}

Mở **Projects → Deployments** và chọn stack đích. Đối chiếu ID bản phát hành và bên nhận với thao tác bạn đang theo dõi. Một lượt truyền hoàn tất chỉ xác nhận việc đã gửi tới nơi. Hãy kiểm tra quá trình khởi chạy và tình trạng hoạt động của từng thế hệ trước khi đóng cửa sổ.

| Giai đoạn | Lệnh và bằng chứng |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` ghi một định nghĩa Pipeline cho bên phát hành đã chọn cùng các commit dự án và framework được ghim. Rà soát tệp đầu ra của nó trước khi lưu. |
| Kiểm tra | `omnitron pipeline show <id>` đọc một định nghĩa đã lưu, bao gồm các giá trị môi trường. Giữ bí mật đầu ra này. Dùng `omnitron pipeline status <runId>` cho một lượt thực thi. |
| Xác minh bản sao khôi phục | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` xác minh bản sao PostgreSQL và MinIO đã dừng trên các node đã đăng ký. |
| Diễn tập migration | `omnitron stack prepare-rehearsal <project> <stack> <release>` sử dụng lượt xác minh vật lý. Sau đó `omnitron stack rehearse-migrations <project> <stack> <release>` chạy app registry đã rà soát trên bản sao riêng tư đó. |
| Kiểm thử quay lui sau khi ghi | `omnitron stack plan-recovery <project> <stack> <release>` tạo một định nghĩa gắn với bản phát hành quay lui, probe commit và node QA. Bước QA của nó chạy `omnitron pipeline qualify-recovery` với trình xác minh và đầu vào đã ghim. |
| Kiểm tra tiếp nhận | `omnitron stack check-release <project> <stack> <release>` báo cáo xem đích có chấp nhận bản phát hành này hay không. Rà soát các yếu tố chặn của nó trước khi dừng bất kỳ thành phần nào. |

### Khôi phục phản hồi bị mất {#recover-a-lost-reply}

Trước tiên, hãy kiểm tra lượt chạy ban đầu bằng `omnitron pipeline reconcile <runId>`. Quá trình đối soát đọc các biên nhận. Chỉ riêng việc thiếu phản hồi không thể cho bạn biết bên nhận đã hành động hay chưa.

- Đối với bản phát hành đã chọn, **xác nhận các thế hệ đang chạy** bằng `omnitron stack confirm-start <project> <stack>`. Cung cấp `--release`, digest `--manifest` và `--node-id` ban đầu. Thao tác này kiểm tra các ứng dụng đang chạy mà không khởi chạy thêm bản sao nào khác.
- Đối với việc dừng toàn bộ, **xác nhận thao tác ban đầu** bằng `omnitron stack confirm-stop <project> <stack>`. Đối khớp `--operation`, `--source-node` và `--source-host` với lượt dừng đã rà soát.
- Đối với bản cập nhật cục bộ bị gián đoạn, `omnitron runtime update resume-apps <digest> <project> <stack>` xem trước các ứng dụng bị bỏ qua sau khi một điều kiện tiên quyết thất bại. Xác minh danh sách được đề xuất trước khi truyền `--review`.

### Kiểm tra bản cài đặt bị gián đoạn {#inspect-an-interrupted-installation}

Đối với một giai đoạn thụ động bị gián đoạn, hãy dùng `omnitron fleet rollout inspect-stage-fence <node>` với một trình kiểm tra đủ điều kiện. Lệnh quản trị viên Linux tương ứng là `omnitron service inspect-stage-fence`. Lưu giữ quan sát và xác minh bằng chứng máy chủ cùng bằng chứng khởi động lại trước khi dùng `omnitron fleet rollout recover-stage-fence` hoặc lệnh cục bộ tương ứng `omnitron service recover-stage-fence`.

`omnitron service recover-installation` rà soát một trình cài đặt đã ngừng hoạt động và lease của nó. Chỉ thu hồi lease đã rà soát trên thực thể đã đăng ký. Bước nội bộ `omnitron fleet retain-bundles` thuộc về quy trình làm việc được quản lý. Hãy lưu giữ biên nhận của nó cùng với lượt chạy.

## Vòng đời daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Khởi chạy daemon ở chế độ nền. Tự động phát hiện
`omnitron.config.ts` tại thư mục làm việc hiện tại hoặc bất kỳ
thư mục cha nào.

| Tùy chọn                     | Tác dụng                                                  |
| ---------------------------- | --------------------------------------------------------- |
| `-c, --config <path>`        | Đường dẫn tường minh tới `omnitron.config.ts`             |
| `-p, --project <name>`       | Tên dự án ban đầu (mặc định: tự động phát hiện từ CWD)    |
| `-f, --foreground`           | Chạy daemon gắn với terminal hoặc supervisor              |
| `--no-infra`                 | Bỏ qua việc cấp phát hạ tầng Docker                       |
| `--no-watch`                 | Tắt theo dõi tệp trên toàn daemon                         |
| `--master`                   | Lần chạy đầu: cấu hình làm master trong một cluster       |
| `--slave [host:port]`        | Lần chạy đầu: cấu hình làm slave; tùy chọn địa chỉ master |
| `--webapp` / `--no-webapp`   | Bật/tắt tự động khởi động giao diện console UI            |

Khởi chạy ở chế độ foreground trả quyền điều khiển về cho vòng đời daemon, không phải cho trình xử lý thoát của CLI. Tiến trình tiếp tục phục vụ RPC sau khi khởi tạo; Titan đảm nhiệm việc tắt tiến trình. Nếu daemon đang chạy sẵn, một lệnh `up --foreground` khác sẽ báo cáo trạng thái đó và trả về mà không khởi chạy bộ điều khiển thứ hai.

### `omnitron down` {#omnitron-down}

Dừng daemon — dừng một cách chuẩn mực mọi dự án được quản lý, stack và
container hạ tầng thuộc sở hữu của bản cài đặt độc lập này. Chỉ xuất đầu ra
dạng văn bản (từ chối `--json` và `OMNITRON_OUTPUT=json` với mã thoát `2`
trước khi bắt đầu) và thoát với mã khác 0 nếu việc tắt thất bại hoặc không thể
kết nối tới daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Kiểm tra tính khả dụng của công cụ build, năng lực builder đã cấu hình, các tác vụ
đang hoạt động và đang chờ, cũng như hỗ trợ xuất bản lên kho lưu trữ dùng chung.
Hỗ trợ `--json` cho CI hoặc các cổng kiểm soát pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Liệt kê các tác vụ build của bộ điều khiển, tùy chọn giới hạn cho một `[project]` đã đăng ký.
Hỗ trợ `--json` cho agent hoặc client CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Đọc một tác vụ build duy nhất theo ID, bao gồm các gate, tiến độ và lỗi gần nhất của nó.
Truyền `--follow` để theo dõi quá trình chuyển đổi pha cho đến khi tác vụ hoàn tất;
hỗ trợ `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Hủy một tác vụ build đang chờ hoặc đang thực thi theo ID mà không làm ảnh hưởng đến
các slot do những dự án khác nắm giữ. Hỗ trợ `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Đọc quyết định chấp nhận triển khai cho một stack cục bộ hoặc từ xa bằng cùng
phương thức chỉ đọc như hộp thoại triển khai của Console. Hỗ trợ `--json` và
thoát với mã khác 0 khi bị từ chối.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: rà soát việc khởi động lại ứng dụng trên cùng owner và các container được giữ lại |
| `--add-application <name>` | Dùng cùng `--infrastructure preserve`, rà soát việc thêm một ứng dụng độc lập (không có phụ thuộc khởi động hay migration) trên một bên nhận hỗ trợ `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Dùng cùng `--infrastructure preserve`, rà soát việc quay lại từ một lần mở rộng ứng dụng đơn (truyền kết quả rà soát thu được cho `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Kiểm tra lại một nguồn thay thế đã chuẩn bị chính xác |
| `--recovery-release <id>` | Rà soát một bản phát hành khôi phục đủ điều kiện ghi trên schema đã migrate |
| `--recovery-run <uuid>` | ID lượt kiểm chuẩn gốc cho bản phát hành khôi phục |
| `--recovery-probe <commit>` | Commit Git đầy đủ của probe khôi phục ứng dụng đã được kiểm chuẩn |
| `--first-write` | Kiểm tra các ứng dụng được giám sát và điều kiện chấp nhận lần ghi đầu tiên cho một migration bổ sung |
| `--verify-run <uuid>` | Đọc lại một bản sao vật lý đã đóng gốc trong quá trình kiểm tra lần ghi đầu tiên |

### `omnitron ping` {#omnitron-ping}

Thăm dò xem daemon có phản hồi trên socket của nó hay không. Mã thoát `0` nghĩa là có thể kết nối;
mã khác 0 nghĩa là daemon đã dừng hoặc không thể kết nối. Chỉ xuất đầu ra dạng văn bản
(từ chối `--json` và `OMNITRON_OUTPUT=json` với mã thoát `2`; hãy dùng
`omnitron --json status` hoặc `omnitron --json health` cho các kiểm tra hoạt động
có cấu trúc).

### `omnitron kill` {#omnitron-kill}

Buộc dừng tiến trình daemon cục bộ khi `omnitron down` không phản hồi. Không
thực hiện rút tải ứng dụng một cách chuẩn mực; hãy kiểm tra các tiến trình đang chạy và
biên nhận của owner sau đó.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Đăng ký các tiến trình của nền tảng với hệ điều hành. Ở chế độ resident,
owner giữ cho các ứng dụng tiếp tục chạy trong khi guardian độc lập giám sát
backend. Ở chế độ coupled, daemon cũng sở hữu các tiến trình ứng dụng, vì vậy
lỗi của nó có thể làm gián đoạn chúng. Giám sát của hệ điều hành và giám sát ứng dụng
có trách nhiệm tách biệt.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron service install` | Đăng ký giám sát ở cấp hệ điều hành; chế độ resident yêu cầu backend và owner đã dừng |
| `omnitron service install --prepare` | Chuẩn bị các định nghĩa dịch vụ owner/backend độc lập mà không dừng các tiến trình |
| `omnitron service install --prepare --owner-runtime <sha256>` | Chuẩn bị một phiên bản owner đã cài đặt tách biệt với guardian/backend được chọn |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Tài khoản dịch vụ Linux chuyên dụng xuất bản bản ghi giám sát đã kiểm tra của mình và giữ lại bản tiền nhiệm. |
| `omnitron service system-pair <action>` | Quản trị viên máy chủ rà soát, cài đặt hoặc khởi động cặp systemd chuyên dụng. Việc cài đặt và khởi động yêu cầu đúng bản rà soát đó. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Đọc cả hai bản xem trước runtime được giữ lại dưới danh tính dịch vụ Linux chuyên dụng. |
| `omnitron service system-transition <operation>` | Giám sát quá trình chuyển đổi cặp systemd đã rà soát (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` cũng chấp nhận mã SHA-256 của tệp `prepared.json` trước đó khi thay thế một operator trực tiếp không tương thích đã bị từ chối (lệnh ẩn `omnitron service system-seal` niêm phong một bản chuẩn bị trực tiếp chưa được xác nhận). |
| `omnitron service receiver-completion --request <base64url>` | Hoàn tất một cài đặt bộ nhận thụ động chưa được giải quyết từ nguồn đã xác minh được giữ lại thông qua một trình kiểm tra độc lập mà không cần phát lại quá trình tải lên. |
| `omnitron service receiver-retention --request <base64url>` | Chỉ loại bỏ `source/` và `runtime.tgz` trùng lặp đã xác minh từ một giai đoạn bộ nhận thụ động trước đó sau một lần cài đặt kế tiếp thông thường. |
| `omnitron service user-enrollment --request <input>` | Kiểm tra ghi danh trình quản lý người dùng Linux ở chế độ chỉ đọc (yêu cầu `--json`; không phát hành thử thách lease hay thực hiện thay đổi). |
| `omnitron service user-operator <operation> --review <digest>` | Tiếp nhận hoặc kiểm tra một operator trình quản lý người dùng Linux đã kiểm chuẩn nhưng chưa kích hoạt (`inbox`, `place`, `inspect`) theo lease Fleet đang hoạt động. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Chuẩn bị một đề xuất trình quản lý người dùng Linux theo lease Fleet đang hoạt động mà không phát hành bất kỳ thay đổi nào. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Gắn kết một operator đã xác minh và kế hoạch người dùng Fleet trên máy chủ đã ghi danh (hoặc kiểm tra chấp thuận được giữ lại). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Thực thi một lần (`execute`) hoặc quan sát (`observe`) chính xác lệnh trình quản lý người dùng đã được phê duyệt theo lease Fleet đang hoạt động (worker ẩn `omnitron service user-pair-maintenance --selector <hex>` xử lý các lệnh giữ gateway đã được rà soát). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Kiểm tra hoặc khôi phục một stage fence thụ động cũ trong quá trình chuyển đổi phân phối hệ thống Linux |
| `omnitron service recover-installation` | Kiểm tra hoặc khôi phục một quá trình cài đặt dịch vụ hệ điều hành bị gián đoạn |
| `omnitron service uninstall` | Dừng daemon đang được giám sát và gỡ bỏ dịch vụ |
| `omnitron service status` | Cho biết hệ điều hành có đang giám sát hay không và thông tin trạng thái mà nó báo cáo |

Quá trình chuẩn bị mặc định gán cả hai vai trò cho runtime đã niêm phong được chọn. `--owner-runtime`
chọn một owner khác đã được cài đặt và xác minh theo mã SHA-256 đầy đủ của nó. Tệp thực thi gốc
và các năng lực đã khai báo của nó phải đáp ứng được backend đã chọn. Hãy cài đặt
với cùng mã băm owner, mã băm backend đã chọn và phạm vi dịch vụ sau khi tắt máy đã được
rà soát. Lặp lại `service install --prepare` trong khi đã dừng để rà soát các vai trò
đã cài đặt khác nhau. Kế hoạch đã lưu vẫn phải thuộc về cùng một thực thể, thư mục
thực thi, phạm vi và các dịch vụ gốc; môi trường riêng tư đã xác thực của nó được bảo toàn
chính xác, bao gồm các secret không có mặt trong shell hiện tại. Các bản ghi đã lưu không hợp lệ
sẽ từ chối việc chuẩn bị. Quá trình cài đặt duy trì đối khớp vai trò nghiêm ngặt dưới khóa
thao tác runtime và yêu cầu các tiến trình đã dừng cùng các dịch vụ gốc ở trạng thái tĩnh;
chỉ riêng việc thiếu PID là không đủ. Lệnh này không tự động dừng dịch vụ, không chọn phương án dự phòng
hay nâng cấp năng lực của owner cũ. Các bản cập nhật chỉ dành cho backend sử dụng `backend upgrade` và giữ nguyên
owner hiện tại.

| Nền tảng | Phạm vi (`--scope user\|system`) | Tệp được ghi |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (mặc định cho master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ resident) |
| Linux | `system` (mặc định cho slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ resident) |

**Khởi động lại chỉ xảy ra khi gặp sự cố**, vì vậy `up` và `down` vẫn giữ nguyên ý nghĩa
ban đầu. Một lệnh `omnitron down` chuẩn mực sẽ thoát với mã 0 và duy trì trạng thái tắt; một
sự cố sập hoặc `SIGKILL` sẽ thoát bất thường và được khởi chạy lại
(`KeepAlive={SuccessfulExit:false}` trên launchd, `Restart=on-failure`
trên systemd). Việc cài đặt dịch vụ không làm mất đi khả năng sử dụng lệnh `down` của
bạn.

Ở chế độ coupled, supervisor chạy cùng một tệp `daemon-entry.js` mà `omnitron up`
fork ra — một luồng mã daemon duy nhất với hai trình khởi chạy — và điểm vào đó
giữ một cơ chế bảo vệ PID đơn thực thể, nên cả hai không bao giờ có thể cùng
bind.

## SDK phát triển {#development-sdk}

Từ Omnitron 0.4.9, việc khởi động hoặc khởi động lại một ứng dụng mã nguồn sẽ làm mới các ngữ cảnh esbuild hiện có của nó trước khi chạy. Một bản cài đặt gói đã được sửa chữa sẽ được phân giải lại ngay cả khi các tệp mã nguồn ứng dụng không thay đổi. CLI và RPC chỉ báo cáo thành công đối với các ứng dụng đã được xác nhận trực tuyến; hãy kiểm tra lần khởi chạy thất bại hoặc đang tiến hành trước khi thử lại.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron sdk init` | Chuẩn bị pnpm hook cho workspace tiêu thụ và lockfile phân phối |
| `omnitron sdk dev [checkout]` | Chọn một SDK cục bộ và theo dõi nó; `--stack <name>` bật tính năng làm mới các ứng dụng cục bộ đang được theo dõi; `--reuse-only <digest>` tái sử dụng bản dựng đã được xác minh mà không dựng lại |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Dựng SDK, khởi động một cây làm việc cục bộ đang dừng trên hạ tầng đã được rà soát và tiếp tục theo dõi. Thêm `--no-watch` để chạy một lần duy nhất. |
| `omnitron sdk status [--stack <name>] [--explain]` | Xác minh các import và hiển thị nguồn đang hoạt động. Đối với một stack, so sánh đầu ra SDK và các thế hệ owner hiện tại của nó với các biên nhận làm mới đã ghi nhận. `--explain` chạy chẩn đoán ngoại tuyến cho siêu dữ liệu registry cục bộ, bản sửa đổi/cây checkout, lockfile/đầu vào, các phiên bản SDK đã phân giải và `previous.identity` (`device-changed-without-uuid`; các biên nhận macOS mới gắn kết APFS volume UUID + inode) mà không cần liên hệ với owner (`admission: "not-checked"`). Hỗ trợ cờ toàn cục `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Xác nhận một lần khởi chạy `preserve` mới (hoặc một thay đổi chỉ giới hạn trong `staticCheckoutFiles` đã khai báo) trên một registry SDK đã được chấp nhận không đổi mà không chạm tới các stack khác. Chấp nhận ID commit tiêu thụ dạng chữ thường đầy đủ SHA-1 (40 ký tự hex) hoặc SHA-256 (64 ký tự hex) khớp với định dạng đối tượng của kho lưu trữ. |
| `omnitron sdk prepare [checkout] --check` | Kiểm tra xem lựa chọn phát triển tiếp theo có cần bản chụp khôi phục hay không. Bỏ qua `--check` để giữ lại bản chụp trong khi các bên tiêu thụ đang phục vụ. |
| `omnitron sdk reconcile --stack <name> --check` | Kiểm tra một lần khởi chạy SDK đã ghi nhận đối chiếu với owner. Bỏ qua `--check` để xác nhận một lần khởi chạy đã được tiếp nhận. |
| `omnitron sdk adopt --stack <name> --check` | Khi các bên tiêu thụ đã dừng, rà soát các tệp hiện tại. `--review <digest>` chấp nhận trạng thái đã rà soát và giữ lại lần thử không chắc chắn trước đó trong lịch sử. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Khôi phục hoặc chuẩn bị một quá trình chuyển đổi registry SDK đóng băng đã rà soát kèm các tạo phẩm hoàn tác tường minh (xác minh đầy đủ ID đối tượng tiêu thụ SHA-1/SHA-256; ở lần chuyển đổi đầu tiên chưa có biên nhận SDK trước đó, có thể giữ lại một bản vá `@omnitron-dev/prism` đã commit chính xác để hoàn tác dưới `plan.before.rollbackPatch`; đặt `OMNITRON_SDK_INSPECTION_PNPM` thành đường dẫn tuyệt đối tới tệp nhị phân pnpm khi kiểm tra một dự án cục bộ ngang hàng đang ghim phiên bản pnpm khác) |
| `omnitron sdk vendored` | Khôi phục các gói lưu trữ SDK đã commit và xác minh tính toàn vẹn của lockfile, các tệp đã cài đặt và các gói bắc cầu |
| `omnitron sdk recover [--stack <name>]` | Khôi phục các byte SDK đã giữ lại và các liên kết phụ thuộc mà không cần dựng lại hoặc cài đặt lại |

Mỗi lệnh đều chấp nhận `--project-dir <path>`. Lựa chọn của nhà phát triển mang tính cục bộ trên từng máy. Trình theo dõi chạy ở tiền cảnh của `sdk dev`; việc lưu lựa chọn không tạo ra trình theo dõi chạy nền. Hãy giữ lệnh đó tiếp tục chạy hoặc khởi động lại nó sau khi thoát.

`recover` yêu cầu một quá trình chuyển đổi đã được giữ lại với quyền sở hữu tệp đã xác minh và các ứng dụng mã nguồn đang dừng. Với `--stack`, lệnh cũng kiểm tra stack cục bộ được chỉ định. Lệnh sẽ từ chối ghi đè các chỉnh sửa không liên quan hoặc các đầu ra chưa được ghi nhận quyền sở hữu trước khi quá trình dựng hoặc cài đặt bị gián đoạn. Quá trình khôi phục chỉ phục hồi các byte và liên kết; nó không khởi động lại ứng dụng hay chứng nhận mức độ sẵn sàng của chúng. Hãy kiểm tra `sdk status` và trạng thái stack đã rà soát trước khi tiếp tục công việc.

Từ Omnitron 0.4.9, `sdk status` cũng xác minh các đầu vào dựng Turbo hiện tại, trình tạo Node gốc và các mã băm đầu ra. Lệnh chỉ báo cáo bản dựng hiện hành khi chúng khớp với điểm kiểm tra bản dựng đã lưu. Mã nguồn hoặc phần phụ thuộc bị thay đổi, bản dựng chưa hoàn tất hoặc điểm kiểm tra cũ hơn đều yêu cầu chạy `sdk dev` để dựng lại; việc kiểm tra không bao giờ cài đặt, dựng hoặc khởi động lại ứng dụng.

Đối với một stack đang chạy bản cài đặt registry SDK đã được xác nhận, `sdk status --stack` cũng xác minh các thế hệ ứng dụng mới được tạo ra bởi chuỗi các bản cập nhật runtime `local-sync` đã được chấp nhận (sử dụng đường cơ sở `registrySdk` chỉ đọc do `runtime update prepare` đính kèm khi một `registeredPath` được liên kết phân giải về `root` vật lý của nó và các thế hệ đang phục vụ, ID owner, ID dừng đã giữ lại và danh mục khớp nhau xuyên suốt các bước prepare, admit, restore và accept). `registrySdk` chỉ là bằng chứng đường cơ sở cho `sdk status --stack` — nó không bao giờ làm thay đổi các biên nhận cài đặt hay cấp quyền cho việc chọn SDK, khôi phục, đối soát hoặc di chuyển, và không thể được cấp bởi một kế hoạch bị hủy bỏ, hoàn tác, dừng/khởi động thông thường, `preservationRenewal` hoặc checkout đã thay đổi. Trong quá trình giữ lại SDK, các dòng tiến trình báo cáo số tệp thông thường, liên kết tượng trưng và MiB logic đã hoàn thành tối đa một lần mỗi 2 giây (và một lần tại bước `verify`).

Việc theo dõi SDK sử dụng Xec Loader để quan sát hệ thống tệp. Từ Omnitron 0.4.9, các thư mục và tệp dùng chung được theo dõi sẽ tuân theo đồ thị tác vụ Turbo; các đầu vào Turbo quyết định xem một thay đổi có yêu cầu dựng lại hay không. Hãy khai báo các đầu vào dựng trong Turbo, bao gồm cả các trình sinh mã và cấu hình dùng chung. Các thư mục gốc theo dõi không được hỗ trợ hoặc không giới hạn sẽ tạo ra lỗi tường minh. Các thao tác lưu nguyên tử được phát hiện, các thay đổi được gộp lại, và các chỉnh sửa thực hiện trong khi đang dựng sẽ được xử lý sau đó. Đầu ra được sinh ra và các phần phụ thuộc đã cài đặt không kích hoạt vòng lặp dựng lại. Việc hủy bỏ sẽ đóng các trình theo dõi và chờ bản dựng đang hoạt động ổn định.
Xem [phát triển SDK cục bộ và triển khai registry](./releases.md#local-sdk-development-and-registry-deployments).

## Quản lý dự án {#project-management}

Một *dự án* là một kho lưu trữ chứa nhiều stack được đặt tên. Hãy đăng ký kho lưu trữ một lần; các cấu hình trong thư mục con sẽ đóng góp các stack cho owner đó. Xem [dự án và các stack](./projects.md) để biết cách kết hợp và hợp nhất an toàn.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron project add <name> <path>` | Đăng ký kho lưu trữ một lần |
| `omnitron project configuration list <project>` | Liệt kê các nguồn cấu hình thuộc quyền sở hữu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Nhập mọi stack nguồn; tùy chọn `--registration` giữ lại không gian tên cũ hơn |
| `omnitron project configuration detach <project> <name>` | Khôi phục một nguồn đã nhập thành đăng ký độc lập mà không cần khởi động lại ứng dụng |
| `omnitron project topology` (tùy chọn dự án, `--stack <name>`) | Các phần phụ thuộc đã cấu hình và cảnh báo độ bao phủ; hỗ trợ cờ toàn cục `--json` |
| `omnitron project list` (bí danh `proj list`) | Liệt kê các dự án đã đăng ký |
| `omnitron project remove <name>` | Hủy đăng ký (không xóa tệp) |
| `omnitron project scan` | Quét quá trình khởi tạo ứng dụng và báo cáo các yêu cầu hạ tầng của chúng |

Bí danh: `omnitron proj` hoạt động giống như `omnitron project`.

## Quản lý stack {#stack-management}

*Stack* là một môi trường được đặt tên trong một dự án (các giá trị thường
gặp: `dev`, `staging`, `prod`). Stack giới hạn phạm vi triển khai và
hạ tầng cho một tập hợp con các ứng dụng của dự án.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron stack list [-p project]` (bí danh `stacks list`) | Liệt kê tất cả các stack trên mọi dự án (lọc bằng `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tạo stack mới (`-t, --type local\|remote\|cluster`, mặc định `local`; `-a, --apps` là danh sách tên phân tách bằng dấu phẩy hoặc `all`, mặc định `all`) |
| `omnitron stack delete <project> <stack>` | Xóa bỏ một stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Trạng thái theo từng ứng dụng trong stack (và tùy chọn chờ xác nhận triển khai từ xa) |
| `omnitron stack progress <project> [stack]` | Quan sát truyền tải từ xa mới nhất theo từng stack, node và ứng dụng, bao gồm ID thao tác và ID bản phát hành (nếu có) |
| `omnitron stack diagnose <project> <stack>` | Kiểm tra điều kiện tiên quyết ở chế độ chỉ đọc và các thay đổi dự kiến trước khi khởi động |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Bản xem trước hoặc xác nhận của quản trị viên đối với [các quan sát container được bảo toàn](#revalidate-local) (`--checkout-restart` làm cầu nối cho backend cục bộ trước đây vốn có trước cơ chế khôi phục khởi động lại gateway checkout). Giữ nguyên trạng thái dừng hoặc đang chạy của các ứng dụng như hiện tại. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Bản xem trước hoặc xác nhận của quản trị viên cho việc [tải lại Lua của gateway cục bộ](#reload-local-gateway) trên một stack working-tree cục bộ đang chạy với các container được bảo toàn (`--revalidate` kiểm tra lại sau khi khởi động lại Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Kiểm duyệt thay đổi gateway cục bộ sau lần khởi động nguội mà không khởi chạy ứng dụng.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Tải về bản phát hành còn thiếu từ kho lưu trữ đã cấu hình, kiểm tra điều kiện tiếp nhận của đích đến và chuẩn bị sẵn các tệp lưu trữ trên stack cục bộ hoặc từ xa |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Khởi động stack. Một bản phát hành được chỉ định tường minh sẽ trở thành lựa chọn cục bộ bền vững và các lần khởi động sau sẽ dùng lại nó. Khi đi kèm `--infrastructure preserve`, `--add-application` / `--return-expansion` áp dụng hoặc đảo ngược việc mở rộng một ứng dụng đơn lẻ. |
| `omnitron stack start <project> <stack> --working-tree` | Khởi động một stack cục bộ đã dừng từ mã nguồn đã đăng ký của nó và xóa lựa chọn bản phát hành hiện tại. Các stack chỉ chạy bản phát hành (release-only) sẽ từ chối tùy chọn này. |
| `omnitron stack resume <project> <stack>` | Tiếp tục chạy bản phát hành được giữ lại trên các node trong một lần dừng cluster có xác nhận. Kết quả từng phần hoặc chưa xác nhận sẽ thoát với mã khác 0. Kiểm tra từng node trong đầu ra `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Kiểm tra mọi đích đến bằng `--dry-run`. Mặc định sẽ dừng các ứng dụng và container, đồng thời giữ lại các volume. Thêm `--keep-infrastructure` để dừng ứng dụng nhưng bảo toàn container và quyền sở hữu. Sử dụng cùng chế độ và digest đó khi thực thi. |
| `omnitron stack runtime <project> <stack>` | Hiển thị thông tin chi tiết về runtime (các container, cổng mạng) |

Thao tác dừng bảo trì chỉ dành cho ứng dụng cũng vô hiệu hóa cơ chế tự động khôi phục
ứng dụng và bảo toàn bản phát hành đã chọn. Việc khởi động lại backend hoặc owner
sẽ không khởi động lại stack; hãy dùng lệnh `stack start` tường minh. Cả hai chế độ dừng
đều dùng chung quyền hạn, bước kiểm duyệt, hàng rào thực thi và biên nhận theo từng node.
Một node từ xa đời cũ không thể xác nhận việc giữ lại sẽ chặn quá trình chuẩn bị thay vì
nhận phương án dự phòng mang tính phá hủy.
Xem [dừng stack có xác nhận](./projects.md#confirmed-stack-stops).

### Sau khi khởi động lại Docker cục bộ {#revalidate-local}

Nếu các container cũ đã khỏe mạnh trở lại nhưng thế hệ (generation) quan sát được
của chúng đã thay đổi, quản trị viên có thể kiểm duyệt bằng chứng trên backend đang chạy.
Thao tác này yêu cầu một stack cục bộ đã đăng ký sở hữu hạ tầng của chính nó,
một phân bổ được giữ lại và một phê duyệt khởi động bảo toàn đang tồn tại.

```bash
omnitron --json stack revalidate sample dev
```

So sánh dự án, stack, các container ID và các thay đổi trong bản xem trước.
Kiểm tra `data.launch` trước khi quyết định có xác nhận hay không.

| Điều gì đã thay đổi? | `data.launch` | Tác dụng khi xác nhận |
| --- | --- | --- |
| Phê duyệt vẫn khớp | `unchanged` | Phê duyệt khởi chạy đã lưu vẫn còn hiệu lực hiện hành. |
| Chỉ quan sát gốc (native observation) khác biệt | `renew` | Omnitron gia hạn phê duyệt bằng quan sát đó. |
| Không thể tái lập lần khởi chạy trước từ bằng chứng mới | `separate-review-required` | Hệ thống giám sát nhận quan sát mới. Lần khởi chạy đã lưu giữ nguyên không đổi. |

Nếu việc khởi động cần một bước kiểm duyệt riêng, hãy kiểm tra bằng lệnh
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Để xác nhận, truyền chính xác `data.digest` vào lệnh
`omnitron stack revalidate sample dev --review <digest>`. Lệnh này sẽ kiểm tra
lại các container một lần nữa. Nếu có container thay thế hoặc owner, cấu hình
hay liên kết ingress đã thay đổi, việc xác nhận sẽ bị chặn. Cả hai bước này đều không
khởi động ứng dụng, không cấp phát container, không chọn bản phát hành và không chạy migration.

### Tải lại module Lua của gateway cục bộ {#reload-local-gateway}

Trên một stack working-tree cục bộ đang chạy, được sở hữu độc lập và có container
gateway được bảo toàn, quản trị viên có thể kiểm duyệt và tải lại một tệp `lua/*.lua`
hiện có duy nhất (quyền `0644`) đã thay đổi giữa hai Git commit 40 ký tự phân biệt
mà không cần dừng ứng dụng hay thay thế container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Chế độ xem trước đọc cả hai commit từ các đối tượng Git cục bộ, xác minh rằng HEAD, Git
index và các tệp đang mount trực tiếp khớp với `--to`, kiểm tra hợp lệ bốn điểm mount
chỉ đọc của gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`),
và trả về `operation: "reload"` (hoặc `"adopt"` khi một lần tải lại đã xác nhận trước đó
chỉ đang chờ bộ giám sát đối soát) cùng với `digest` SHA-256 dài 64 ký tự.
Xác nhận bằng `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Thao tác tải lại sẽ kiểm thử cấu hình OpenResty, ghi nhận biên nhận ý định riêng tư tại
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, gửi một tín hiệu `HUP`,
chờ các worker thay thế khởi tạo dưới cùng tiến trình master, và chỉ gia hạn phê duyệt
khởi động đã lưu khi `launch` là `renew`. Nếu xác nhận RPC bị mất trong quá trình xác nhận,
CLI sẽ thoát với mã khác 0 kèm `outcome: "unknown"` và không tự động thử lại;
hãy kiểm tra stack và chạy xem trước lại trước khi thực hiện hành động khác.

Đối với một stack cục bộ đang bị vô hiệu hóa, hãy dùng `--retained-stop <uuid>` với lần dừng `--keep-infrastructure` hiện tại đã hoàn tất (một lần dừng gateway nguội khi không có bộ giám sát hạ tầng nào đang hoạt động sẽ đặt `coldGateway: true` trong `stack stop --keep-infrastructure --dry-run` và yêu cầu xác nhận kiểm kê độc lập cùng `--review <digest>` tường minh, ghi lại `retainedGatewaySha256`). `--revalidate` và `--retained-stop` loại trừ lẫn nhau, và `--retained-stop` phải là một UUID v4 chữ thường. Hãy kiểm tra mọi container ID được giữ lại, thời điểm khởi động và mã băm Lua. Giữ nguyên các commit và UUID dừng khi thêm `--review <digest>`. Cả bản xem trước và xác nhận đều báo cáo `savedStart: null` và `launch: "separate-review-required"`. Các ứng dụng vẫn ở trạng thái dừng. Biên nhận của gateway không cấp quyền cho SDK, sao lưu hay database migration.

### Khởi động lại với hạ tầng được bảo toàn {#restart-with-preserved-infrastructure}

Đối với bản phát hành được giữ lại, hãy kiểm tra quá trình khởi động bảo toàn trước khi thực thi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Sau lần dừng đã kiểm duyệt, sử dụng digest được trả về cho đúng lần khởi động đó:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Khởi động bảo toàn kiểm tra lại điều kiện tiếp nhận bản phát hành và bằng chứng hạ tầng gốc.
Thao tác này bỏ qua việc cấp phát, thiết lập, migration, tải lên tệp tĩnh và cấp phát
môi trường; bất kỳ sự không khớp nào sẽ từ chối khởi động. Thay đổi về runtime hoặc
đường dẫn cài đặt có thể làm mất hiệu lực digest trước đó, đòi hỏi phải kiểm duyệt lại từ đầu.

`stack stop --keep-infrastructure` chọn chính sách bảo toàn một cách bền vững. Một lần
khởi động thông thường hoặc tự động khởi động không thể âm thầm thay thế nó bằng việc đối soát.
Tùy chọn tường minh `--infrastructure reconcile` là một thao tác cấp phát, thiết lập và
migration được kiểm duyệt riêng biệt. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership)
để biết ranh giới trách nhiệm.

Trước lần khởi động đầu tiên hoặc sau khi thay đổi môi trường:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Báo cáo tương tự xuất hiện trong mục **Stacks → Diagnose** trên Console. Đầu ra JSON bao gồm
`checkedAt`, `durationMs`, `status`, cấu trúc `checks` và phạm vi `deferred` tường minh.
Mã thoát `0` nghĩa là các kiểm tra điều kiện tiên quyết đã đạt, có thể kèm theo các thao tác
tạo/tải xuống dự kiến; `1` nghĩa là phát hiện tác nhân chặn; `2` nghĩa là bằng chứng chưa đầy đủ
hoặc yêu cầu thất bại. Việc kiểm tra điều kiện tiên quyết thành công không chứng nhận cho database
migration hay quá trình khởi động ứng dụng. Không có thao tác cấp phát hoặc migration nào được thực hiện.

Các kiểm tra Docker cục bộ bao gồm quyền sở hữu container đã khai báo, thay đổi đặc tả,
tình trạng hoạt động (health), tính khả dụng của image và named-volume, bind mount và xung đột
cổng trên máy chủ. Các kiểm tra trên máy chủ đích từ xa vẫn được đánh dấu rõ ràng là chưa đầy đủ;
`infra inspect` và `node check` cung cấp bằng chứng bổ sung. Cấu hình dự án là cấu hình đang
được daemon nạp; hãy tải lại cấu hình sau khi chỉnh sửa các tệp cấu hình dự án.

### Di chuyển stack đã dừng sang node đã kiểm duyệt {#move-a-stopped-stack}

| Lệnh | Tác dụng thiết lập |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Thu thập các khai báo triển khai di động trên máy build đạt chuẩn. |
| `omnitron stack review-host-bindings <project> <stack>` | Đọc cấu hình máy chủ công khai và các digest của unit cho bản phát hành và node tiếp nhận. |
| `omnitron host-config attest <profile>` và `omnitron host-config receive <ticket>` | Chứng thực cấu hình riêng tư đã cài đặt và cấp quyền cài đặt thụ động ngắn hạn trên node Linux tiếp nhận. |
| `omnitron stack install-host-configs <project> <stack>` | Cài đặt các cấu hình máy chủ đã kiểm duyệt bằng ticket của node tiếp nhận. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Kiểm tra các địa chỉ phụ Monero mainnet đã phát hành đối chiếu với ví bằng các dấu vân tay có muối (salted fingerprints) đọc từ standard input. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Kiểm duyệt bản phát hành và node tiếp nhận của một stack đã dừng. Truyền digest trả về vào `--review` để ghi nhận vị trí đặt đó (xác nhận khởi chạy bằng `stack confirm-start --journal-run <ids...>`). |

Quyết định vị trí đặt (placement) xác định đích đến. Hãy xác minh tình trạng runtime và dữ liệu ứng dụng sau khi khởi chạy. [Vòng đời bản phát hành](./releases.md)

## Vòng đời ứng dụng {#app-lifecycle}

`omnitron watch` điều khiển việc theo dõi mã nguồn cho một ứng dụng. Dùng `omnitron watch status <app>` để kiểm tra trạng thái đăng ký của nó (hiển thị `Source build <state> · attempt <N> · accepted <N|none>` khi có), `omnitron watch suspend <app>` để tạm giữ trong khi tiến trình đang chạy, và `omnitron watch resume <app> <receipt>` để khôi phục đăng ký đó cho các thay đổi sau này.

Các lệnh này nhận tham số `[app]`. Khi không chỉ định ứng dụng, chúng sẽ tác động lên **tất cả** ứng dụng đang được quản lý.

`start`, `stop` và `restart` chỉ xuất kết quả dạng văn bản thuần túy và từ chối `--json` cũng như `OMNITRON_OUTPUT=json` trước khi thực thi hành động. Hãy dùng `omnitron list --json` để quan sát trạng thái ứng dụng kết quả dưới dạng có cấu trúc.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron start [app]` | Khởi động một ứng dụng theo tên thông qua daemon đang chạy. Lệnh start trên toàn fleet cũng có thể khởi động một daemon đang dừng. |
| `omnitron stop [app] [-f]` | Dừng các ứng dụng được chọn. Truyền `--force` để yêu cầu dừng cưỡng bức. |
| `omnitron restart [app]` | Dừng + khởi động lại |
| `omnitron reload [app]` | Tải lại tuần tự các tiến trình con được giám sát cho một ứng dụng bootstrap theo tên, dừng lại ngay khi gặp lỗi tiến trình con đầu tiên, thay đổi danh tính hoặc hết thời gian chờ kiểm tra sức khỏe 30 giây. Các ứng dụng classic sẽ khởi động lại. Lệnh hàng loạt hiện tại sẽ kích hoạt khởi động lại toàn bộ. |

Dùng tên ứng dụng đầy đủ như `omnitron start project/test/api` hoặc `omnitron stop project/test/api` để giới hạn yêu cầu trong một nhóm tiến trình. Một ứng dụng đã tồn tại sẽ dùng định nghĩa khởi chạy đã đăng ký của nó, kể cả sau khi tải lại dự án. Nếu một tên ngắn được dùng chung bởi hai stack, người vận hành bắt buộc phải chọn tên đầy đủ. Khi thiếu handle đã đăng ký, start và restart sẽ chấp nhận khai báo từ dự án và stack tương ứng. Nếu một lệnh start theo tên không thể kết nối tới daemon, lệnh sẽ thoát với mã lỗi. Khởi động daemon bằng `omnitron up` cũng có thể khởi động các stack đã cấu hình của nó. Dùng `omnitron stop all` để tác động lên mọi ứng dụng đang được quản lý. Các thao tác này đòi hỏi daemon phải phản hồi. Luôn xác nhận trạng thái ứng dụng quan sát được bằng `omnitron list --json` sau khi nhận thông báo daemon không khả dụng hoặc mất kết nối, thay vì thử lại một cách mù quáng. Dùng `omnitron down` để tắt daemon một cách tường minh.

Lệnh `stop` theo tên điều khiển nhóm tiến trình hiện tại; nó **không** lưu bền vững việc loại trừ ứng dụng trong một stack đang bật. Một lần khởi động stack sau đó hoặc quá trình khôi phục khi boot có thể khởi động lại ứng dụng đó. Không sử dụng biên nhận dừng thành công như một đảm bảo rằng cổng mạng hoặc danh tính workload sẽ tiếp tục khả dụng cho tiến trình thay thế. `stack stop` ghi nhận ý định bền vững cho **toàn bộ stack**; nó không thay thế cho việc loại trừ một ứng dụng trong khi các ứng dụng cùng cấp vẫn hoạt động. [Hợp đồng owner theo phạm vi](./backend-handoff.md#owner-compatibility) cung cấp rào chắn ở tầng thấp hơn, nhưng vòng đời công khai theo từng ứng dụng hiện chưa cung cấp đảm bảo đó.

## Thông tin {#information}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron list` (bí danh `ls`) | Một hàng cho mỗi ứng dụng, sau đó một hàng cho mỗi tiến trình trong cấu trúc liên kết (topology) |
| `omnitron status` | Tổng quan toàn daemon (ứng dụng, thời gian hoạt động, leader, hạ tầng) |
| `omnitron config [--json]` | In cấu hình hệ sinh thái đã được phân giải |
| `omnitron init [--force]` | Tạo tệp khởi tạo mẫu trong thư mục hiện tại. Việc ghi đè cấu hình hiện có yêu cầu xác nhận hoặc truyền tường minh `--force`. |
| `omnitron init --existing --check` | Xem trước các khai báo framework và cấu hình cho một package hoặc workspace hiện có. |
| `omnitron init --existing` | Tạo một cấu hình ứng dụng và stack trống để đăng ký. |

Hủy lời nhắc ghi đè bằng Ctrl+C sẽ giữ nguyên cấu hình hiện có và thoát với mã trạng thái `130`. Việc thay thế không tương tác yêu cầu `--force`. Từ Omnitron 0.4.15, `--automation`, `--database` và `--service` chọn các năng lực độc lập cho một [mẫu dự án khởi tạo mới](./projects.md#choose-a-project). Đối với các workspace hiện có, hãy làm theo [hướng dẫn đăng ký dự án](./projects.md#bring-an-existing-project).

**Cách đọc các hàng con của `omnitron list`.** Mỗi hàng thụt lề là một mục trong cấu trúc liên kết tiến trình (process topology) của ứng dụng, và hai cột của nó biểu thị thông tin mà một con số đơn lẻ không thể thể hiện.

Một mục pool — tức mục khai báo `instances > 1` — chạy nhiều tiến trình và hàng đó in ra một trong các pid của chúng, vì vậy nó cũng hiển thị số lượng worker đang hoạt động: `transform (worker) ×2`. Khi số lượng đó lệch khỏi mức mà topology khai báo, nó được hiển thị là `×1/2` màu vàng; `doctor` cũng báo cáo sự sai lệch này như một phát hiện.

`RST` hiển thị `-`, chứ không phải `0`, khi không có gì đếm số lần khởi động lại của hàng đó. Supervisor giữ bộ đếm số lần khởi động lại cho từng tiến trình con, và một pool không phải là một tiến trình con của supervisor, nên đối với hàng pool thì câu trả lời trung thực là không được theo dõi. Nếu hiển thị `0`, trạng thái "chưa từng khởi động lại" và "không được đếm" sẽ trông giống hệt nhau.

`UPTIME` là thời gian hoạt động của tiến trình có pid được in trên hàng đó — không phải của toàn bộ ứng dụng. Một tiến trình con vừa khởi động lại một giờ trước thuộc một ứng dụng đã chạy một tuần sẽ hiển thị một giờ.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Lệnh này sử dụng cùng các bộ thu thập có giới hạn như mục **System** trên Console. Một node được chỉ định theo tên sẽ được truy vấn qua mesh đã xác thực. Đầu ra JSON bao gồm mục tiêu, thời gian thu thập, mức độ đầy đủ và toàn bộ ảnh chụp nhanh (snapshot). Kiểm tra `snapshot.unanswered` để xem lỗi của từng bộ thu thập. Mã thoát 1 cho biết kết quả đo không khả dụng, đã cũ hoặc không đầy đủ, hoặc đồng hồ máy chủ chạy nhanh quá mức. Đầu ra JSON vẫn chứa mọi phép đo đã thu thập thành công.

Lệnh khởi động stack cũng xuất kết quả dưới dạng JSON. `outcome: "confirmed"` yêu cầu stack đang chạy, mọi ứng dụng được báo cáo đều trực tuyến và không thiếu hạ tầng hay node nào. Phản hồi không đầy đủ sẽ bao gồm các tài nguyên bị ảnh hưởng và đặt mã thoát 1. Hết thời gian chờ truyền tải sẽ khiến kết quả ở trạng thái chưa được xác nhận. Hãy kiểm tra stack và lịch sử triển khai trước khi lặp lại yêu cầu.

## Giám sát {#monitoring}

Chế độ thường trú sử dụng các dịch vụ owner và backend guardian độc lập. Xem [thay thế backend](./backend-handoff.md#independent-os-supervision) để biết về khâu chuẩn bị, khôi phục sau sự cố, phạm vi hệ thống và các ranh giới lỗi của owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Theo dõi nhật ký (log). Bỏ qua `[app]` để đọc nhật ký của chính daemon.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `-f, --follow` | Truyền trực tiếp các bản ghi mới |
| `-n, --lines <N>` | Hiển thị N bản ghi gần nhất (mặc định `50`) |
| `-l, --level <lvl>` | Mức độ nghiêm trọng tối thiểu cho `trace`, `debug`, `info`, `warn`, `error` hoặc `fatal`. Dùng `unknown` hoặc một mức do ứng dụng định nghĩa để khớp chính xác. |
| `-g, --grep <pattern>` | Lọc thông điệp bằng biểu thức chính quy (regex) |
| `--file` | Đọc từ các tệp nhật ký (tự động dự phòng khi daemon ngoại tuyến) |
| `--status` | Hiển thị trạng thái thu thập cục bộ, hàng đợi bền vững và ghi nhận vào cơ sở dữ liệu |
| `--node <name-or-id>` | Đọc các bản ghi đã sao chép từ một node từ xa đã đăng ký; không bao giờ dự phòng sang tệp cục bộ |

Dùng handle ứng dụng đầy đủ để chẩn đoán trên môi trường production:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` phân giải tên node hoặc tiền tố ID duy nhất thông qua registry và sử dụng cùng hợp đồng `OmnitronLogs.streamLogs` như Console. `--node` và `--file` loại trừ lẫn nhau. Bỏ qua `--node` để dùng máy cục bộ. Đầu ra JSON ghi lại nguồn và node; kết quả rỗng không đồng nghĩa với việc không có yêu cầu nào xảy ra.

### `omnitron monit` {#omnitron-monit}

Bảng điều khiển tương tác trên terminal hiển thị trạng thái trực tiếp theo từng tiến trình, CPU, bộ nhớ RSS và số lần khởi động lại. Nhấn `q` để thoát; từ chối `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Báo cáo sức khỏe tổng hợp của daemon và ứng dụng từ các chỉ báo `titan-health`. Bỏ qua `[app]` để xem tóm tắt toàn bộ daemon; hỗ trợ `--json` và thoát với mã khác 0 khi trạng thái tổng thể bị suy giảm hoặc không khỏe mạnh.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Ảnh chụp nhanh về CPU, bộ nhớ, độ trễ, bộ đếm RPC hiện tại và xác nhận lưu trữ chỉ số (`storage.status`). Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--local-postgres-waits` | Kiểm tra các điểm chờ tổng hợp, bộ đếm bảng, `databaseBytes` toàn cơ sở dữ liệu, kích thước các quan hệ (`metrics_samples`, `logs`, `sync_ingested`) và kích thước/lượt quét chỉ mục của `metrics_samples` bằng hồ sơ PostgreSQL của control-plane cục bộ |

### `omnitron telemetry reset` {#telemetry-reset}

Quản trị viên có thể đặt lại riêng biệt các chỉ số (metrics) và nhật ký vận hành trong CLI hoặc Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Quản trị viên có thể xem trước dung lượng của phần lịch sử đã chọn bằng `--dry-run` (mặc định). `--scope` chấp nhận `metrics`, `logs` hoặc `both`. `--review` và `--receipt` yêu cầu một UUID v4 chữ thường và không thể kết hợp với nhau hoặc với `--dry-run`; các cờ `--scope`, `--review` hoặc `--receipt` bị trùng lặp và các tham số vị trí dư thừa sẽ bị từ chối. Thao tác đặt lại sẽ xóa vĩnh viễn phần lịch sử đó cho mọi ứng dụng trong cơ sở dữ liệu PostgreSQL của controller (`public.metrics_samples` và/hoặc `public.logs`), bao gồm cả các bản sao đã đồng bộ hóa. Bản ghi kiểm toán, biên nhận đồng bộ, tệp nhật ký, bản sao lưu và các cơ sở dữ liệu từ xa vẫn được giữ nguyên vẹn. Các bản ghi đang chờ trong hàng đợi hoặc mới phát sinh vẫn có thể xuất hiện sau khi đặt lại.

Xác nhận một lần bằng `--review <uuid>` trong cùng phiên và phạm vi trong vòng hai phút. Lỗi xác thực trước khi bắt đầu sẽ báo cáo `outcome: "not-started"`. Nếu phản hồi xác nhận bị thất lạc, CLI sẽ thoát với mã trạng thái `1` và trả về `{ scope, outcome: "unknown", receiptCommand }`; hãy kiểm tra `--receipt <uuid>` với cùng phạm vi thay vì lặp lại lệnh đặt lại.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Kiểm tra sức khỏe do ứng dụng báo cáo, trạng thái sẵn sàng đã khai báo và tính khả dụng HTTP/TCP. Một tiến trình đang chạy hoặc mã HTTP 200 không thể ghi đè lên một kiểm tra thất bại của ứng dụng. Khi không có tên ứng dụng, lệnh sẽ bao gồm mọi ứng dụng cục bộ và hạ tầng stack đã khai báo.

Dùng `omnitron --json health-check [app]` để nhận cùng báo cáo dưới dạng có cấu trúc. Cả chế độ cho người đọc và JSON đều thoát với mã trạng thái 1 khi có bất kỳ kiểm tra nào bị suy giảm hoặc không khỏe mạnh; đầu ra JSON giữ lại từng kiểm tra riêng lẻ và lý do của chúng.

### `omnitron discover` {#omnitron-discover}

Quét các container Docker cục bộ và các máy chủ SSH đã đăng ký thông qua `OmnitronDiscovery.scanAll` để phát hiện các tiến trình và container do Omnitron quản lý nhưng chưa được theo dõi trong registry. Hữu ích khi tiếp nhận một fleet hiện có.

## Mở rộng quy mô {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Thay đổi kích thước một process pool đã khai báo trong một ứng dụng bootstrap đang chạy. Tên tiến trình là bắt buộc; các ứng dụng classic và tiến trình đơn lẻ (singleton) không thể thay đổi kích thước. Số lượng phải là một số nguyên an toàn dương. Một pool cố định chấp nhận giá trị từ 1 đến `maxInstances` đã cấu hình (hoặc kích thước đã khai báo khi không cấu hình giá trị tối đa). Một pool tự động giữ kích thước ban đầu đã khai báo làm mức tối thiểu và dùng mức tối đa đã cấu hình, hoặc gấp bốn lần kích thước ban đầu nếu bỏ qua.

Thao tác này thay đổi thành viên lúc chạy (runtime) cho đến khi khởi động lại. Nó không ghi đè cấu hình ứng dụng; khi khởi động lại, kích thước đã khai báo sẽ được khôi phục và cơ chế mở rộng quy mô tự động vẫn duy trì hoạt động. Kết quả báo cáo số lượng quan sát được của pool đã chọn. Đối với các agent, `omnitron --json scale <app> <count> --process <name>` trả về yêu cầu, kết quả quan sát và `lifetime: "until-restart"`. Nếu một yêu cầu đã gửi bị hết thời gian chờ hoặc không rõ kết quả, hãy kiểm tra pool đó trước khi thử lại.

Owner phải công bố năng lực `processPoolResize@1`. Một owner phiên bản cũ hơn sẽ từ chối yêu cầu mà không làm thay đổi ứng dụng. Chỉ cập nhật backend sẽ không bổ sung năng lực này cho một owner đang chạy.

## Chẩn đoán {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Chạy một lượt kiểm tra toàn bộ bản cài đặt, báo cáo các sự cố kèm bằng chứng nhận diện và câu lệnh để khắc phục.

Lệnh này đọc trực tiếp từ cơ sở dữ liệu thay vì thông qua daemon, vì một daemon bị thiếu schema vẫn có thể trả lời các RPC hoàn toàn bình thường.

**Những gì lệnh kiểm tra.** Mỗi `id` của kết quả phát hiện đều bắt đầu bằng khu vực mà nó xuất phát, do đó bảng dưới đây chính là danh sách mà đầu ra sử dụng:

| Khu vực | Nội dung kiểm tra |
| ---- | ---------------- |
| `daemon` | Daemon có phản hồi hay không, tốc độ nhanh hay chậm, có vừa khởi động lại gần đây không, có đang tổng hợp metrics không |
| `app` | Các ứng dụng được quản lý và tiến trình con của chúng, cùng các cổng mà chúng khai báo so với các cổng thực tế đang phản hồi |
| `disk` | Dung lượng trống trên hệ thống tệp của instance và tình trạng Linux RAID hoặc NVMe. [Kiểm tra cảnh báo lưu trữ](./diagnostics.md#host-storage-health). |
| `infra` | Các container hạ tầng, độ mới của probe gốc (`infra.health-probe`), biên dung lượng lưu trữ/MinIO và phạm vi bao phủ của job policy (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), các cổng đã publish và các container bị tách khỏi stack |
| `db` | Khả năng kết nối, các bảng mà daemon cần, các migration đang chờ xử lý, cũng như kích thước/độ phình bảng trên `public.logs` và `public.metrics_samples` (bao gồm tuổi của bản ghi cũ nhất và hướng dẫn xem trước với `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Mã nguồn mới hơn bản build đầu ra, mã nguồn chưa từng được build và daemon cũ hơn bản build mà nó đang chạy |
| `webapp` | Console có đang được phục vụ hay không và proxy của nó có kết nối tới được daemon hay không |
| `logs` | Một thông điệp chiếm phần lớn lỗi trong ngày; tình trạng lặp lại chiếm đa số dù không có một thông điệp đơn lẻ nào nổi trội; các dòng bị lưu hai lần; một thao tác đang bị thử lại không giới hạn |
| `alerts` | Các quy tắc cảnh báo đang bật nhưng biểu thức của chúng không bao giờ có thể kích hoạt |
| `metrics` | Có bất kỳ dữ liệu đo CPU hoặc bộ nhớ nào đang được gửi về hay không |
| `project` | Cấu hình của mọi dự án đã đăng ký, được đọc trực tiếp từ tệp thay vì từ daemon |
| `auth` | Những phương thức RPC nào phản hồi mà không cần thông tin xác thực, và daemon có thể truy cập từ bên ngoài host này hay không |
| `doctor` | Một bước kiểm tra tự gặp lỗi trong quá trình chạy, để không bao giờ có khoảng trống bị bỏ qua âm thầm |

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--json` | Đầu ra dạng máy đọc được (xem bên dưới) |
| `--volumes-only` | Kiểm tra các volume đã mount theo yêu cầu (nhóm theo dấu vân tay socket, ID thiết bị và hệ thống tệp, phát hiện `capacityVaries`) |
| `--compare-volumes <file>` | So sánh các quan sát volume đang mount hiện tại với một bản chụp JSON `--volumes-only` đã lưu |
| `--storage-job <file>` | Kiểm tra một tệp JSON `StorageJobPolicy` cục bộ (`<= 128 KiB`, thuộc quyền sở hữu của người gọi, không có liên kết/quyền ghi cho group/world; loại trừ lẫn nhau với `--compare-volumes`) đối chiếu với `OmnitronInfra.observeStorage()` mà không giữ chỗ dung lượng hay xác minh ghi (`data.jobCoverage`, `writeVerified: false`, phát sinh kết quả `infra.storage-job` nếu phạm vi bao phủ chưa đầy đủ) |

Mã thoát là `1` khi có bất kỳ phát hiện nào ở mức độ nghiêm trọng `error`, nên lệnh này hoạt động tốt như một cổng kiểm soát trong CI.

**"Không phát hiện vấn đề" có nghĩa là gì.** Một bước kiểm tra không thể chạy sẽ được báo cáo tách biệt với một bước kiểm tra đã chạy và không phát hiện gì:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Một cơ sở dữ liệu không thể kết nối sẽ kéo theo năm bước kiểm tra bị vô hiệu hóa, còn một daemon không phản hồi sẽ kéo theo bảy bước. Nếu không có phần đó, một khoảng trống bị bỏ sót âm thầm và một kết quả hoàn toàn sạch sẽ được in ra giống hệt nhau, dẫn người vận hành đi theo hai hướng trái ngược.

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

`ok` có nghĩa là "không phát hiện gì"; `complete` có nghĩa là "mọi thứ đều đã được kiểm tra". Một cổng kiểm tra chỉ đọc `ok` sẽ không thể phân biệt giữa một bản cài đặt khỏe mạnh và một bản cài đặt chưa được kiểm tra.

Các phát hiện mang một `id` ổn định — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable`, v.v. Một mục `skipped` sẽ ghi tên `id` mà bước kiểm tra đó đáng lẽ báo cáo, hoặc `prefix.*` đối với bước kiểm tra báo cáo nhiều mục.

`project.config-unloadable` rất đáng để bạn biết trước khi cần đến: daemon sẽ từ chối khởi động nếu gặp cấu hình không thể nạp, thay vì khởi động mà không có ứng dụng nào, vì vậy phát hiện này chính là thông tin mà một lần chạy `omnitron up` thất bại trong thư mục dự án đó sẽ báo cho bạn. Bước kiểm tra này đọc trực tiếp từ các tệp thay vì hỏi daemon, bởi một daemon đang giữ cấu hình đã nạp từ nhiều giờ trước không thể cho bạn biết rằng tệp đã bị chỉnh sửa sau đó.

### `omnitron storage roots` {#omnitron-storage-roots}

Xem trước hoặc lưu các định danh hệ thống tệp cục bộ trên instance (`device` + `inode`) cho tính năng giữ chỗ lưu trữ theo lô tùy chọn của controller (có thể khởi tạo sẵn qua `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` và `OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Thêm `--native` để nhắm trực tiếp tới host cục bộ gốc. Trên một master daemon được quản lý đã cấu hình các virtual root, các root này cũng kích hoạt [cơ chế bảo vệ dự trữ metrics của controller](./observability.md#virtual-host-reserve-protection). Xem [Storage roots và giữ chỗ theo lô](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Chẩn đoán chuyên sâu cho một ứng dụng — các service được expose, phân bổ bộ nhớ, các request đang chờ xử lý.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--graph` | Kết xuất đồ thị phụ thuộc DI trực tiếp thay cho thông tin bộ nhớ/service |
| `--format <mermaid|dot|json>` | Định dạng đồ thị (mặc định `mermaid`) |
| `--focus <token>` | Giới hạn đồ thị trong một token + bao đóng của nó |
| `--direction <ancestors|descendants|both>` | Hướng bao đóng (mặc định `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Gọi một phương thức RPC trên một ứng dụng được quản lý:

```bash
omnitron exec api users findById u_42
```

Các tham số được phân tích cú pháp dưới dạng JSON nếu có cấu trúc giống JSON, ngược lại sẽ được coi là chuỗi.

### `omnitron env <app>` {#omnitron-env-app}

Hiển thị các biến môi trường đã được phân giải cho một ứng dụng (sau khi gộp các phần ghi đè ở cấp dự án, stack và từng ứng dụng) với các giá trị bí mật được ẩn mặc định. Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--reveal` | Hiển thị các giá trị bí mật ở dạng văn bản rõ (chỉ dành cho `admin`; gọi `OmnitronDaemon.revealEnv` và ghi một bản ghi vào nhật ký kiểm toán) |

## Daemon từ xa {#remote-daemons}

Sử dụng cùng các [kiểm tra vai trò và tiến trình](#check-a-running-node) cho cả node cục bộ và node từ xa.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Đăng ký một remote (cổng mặc định `9700`) |
| `omnitron remote remove <alias>` | Hủy đăng ký |
| `omnitron remote list` | Liệt kê các remote đã đăng ký |
| `omnitron remote status <alias\|uuid> [--health]` | Kiểm tra các vai trò đang chạy, quan sát owner và các tiến trình ứng dụng theo alias hoặc UUID node đã đăng ký chính xác (truyền `--health` để bao gồm tình trạng sức khỏe hiện tại của daemon/ứng dụng kèm mã lỗi giới hạn) |

## Vận hành Fleet {#fleet-operations}

Tổng hợp trên tất cả các remote (và daemon cục bộ).

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron fleet status` | Trạng thái trên toàn fleet |
| `omnitron fleet health` | Tình trạng sức khỏe trên toàn fleet |
| `omnitron fleet metrics` | Metrics tổng hợp trên toàn fleet |
| `omnitron fleet list` | Liệt kê các thành viên fleet kèm độ mới của heartbeat và các revision đang giữ đặt lịch |
| `omnitron fleet drain <member-id> [--apply]` | Xem trước (mặc định) hoặc đặt lệnh tạm ngưng phân bổ (placement hold) theo đúng endpoint; các tiến trình đang chạy vẫn tiếp tục hoạt động |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Xem trước hoặc gỡ bỏ lệnh tạm ngưng phân bổ khi thành viên có heartbeat còn mới (`<= 30s`) và khớp revision |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Xem trước hoặc gỡ bỏ lệnh tạm ngưng phân bổ trên một thành viên ngoại tuyến và đánh dấu thành viên đó là ngoại tuyến (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Xác minh một pool tài nguyên tĩnh cục bộ đã xuất bản trước đó đối chiếu với các byte yêu cầu và biên nhận đã ghim |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Quan sát một quá trình chuyển đổi hệ thống Linux trực tiếp và bản xem trước khởi động rollback đã lưu mà không dừng các workload |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Điều phối hoặc kiểm tra một quá trình chuyển đổi hệ thống Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` yêu cầu `--review <sha256>` từ digest biên nhận `runtime update status --journal` đã được chấp nhận của host để đối soát một bản cài đặt trực tiếp đã hoàn tất độc lập trên một kế hoạch schema-5 chưa thực thi |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Niêm phong một quá trình chuẩn bị Linux trực tiếp chưa được xác nhận thông qua một operator đã xác minh độc lập mà không khởi chạy bản thay thế |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Hoàn tất hoặc kiểm tra một bản cài đặt receiver thụ động chưa được giải quyết bằng một inspector đã cài đặt độc lập |
| `omnitron fleet rollout user-enrollment <file>` | Kiểm tra ở chế độ chỉ đọc một trình quản lý người dùng Linux đã đăng ký trước khi khởi tạo `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Đặt hoặc kiểm tra một gói lưu trữ operator của trình quản lý người dùng Linux đã được rà soát mà không kích hoạt |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Quan sát một trình quản lý người dùng Linux đã đăng ký và trả về một kế hoạch để phê duyệt riêng |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Chuyển giao một kế hoạch trình quản lý người dùng đã được rà soát tới bên nhận đã đăng ký mà không áp dụng |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Thực thi một lần (`execute`) hoặc quan sát (`observe`) chính xác lệnh trình quản lý người dùng đã được phê duyệt |

Đối với một hệ thống Linux đã đăng ký, hãy làm theo [phân phối và chuyển đổi](./cluster.md#linux-system-delivery).
Đối với tài nguyên ứng dụng, xem [dàn dựng và xuất bản gateway](./releases.md#prepare-gateway).

## Cluster (bầu chọn leader) {#cluster-leader-election}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron cluster status` | Thẩm quyền đã xác nhận, lý do, độ mới của lease, epoch và các thao tác bị cô lập theo bên nhận. Hỗ trợ `--json` |
| `omnitron cluster step-down` | Giải phóng lease hiện tại với tư cách quản trị viên |

Các thao tác cluster yêu cầu bật `cluster.enabled: true` trong cấu hình daemon.

## Secrets (mã hóa khi lưu trữ) {#secrets-encrypted-at-rest}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron secret set <key>` | Lưu một secret bằng đầu vào terminal ẩn hoặc stdin |
| `omnitron secret set <key> --stdin` | Đầu vào stdin tường minh cho tự động hóa |
| `omnitron secret get <key>` | Đọc một secret đã giải mã |
| `omnitron secret list` | Liệt kê tất cả các khóa (giá trị được ẩn) |
| `omnitron secret delete <key>` | Xóa một secret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Tạo mới hoặc xoay vòng một cách nguyên tử tệp `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` bên trong `0700`) từ một secret JSON trong vault `{ "user", "password" }` cho [kiểm tra trạng thái JSON-RPC có giới hạn](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` kết nối tới controller cục bộ đang hoạt động được chọn,
thực hiện một lần đọc vault, kiểm tra hợp lệ `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) và
các token thông tin xác thực ASCII in được (từ chối `"`, `#`, `\`, và `:` trong `user`),
tuần tự hóa các tiến trình ghi đồng thời thông qua thư mục tạm `.{name}.pending` có quyền `0700`,
`fsync` tệp và thư mục cha, rồi đổi tên `health.netrc` vào đúng vị trí một cách nguyên tử.
Lệnh này từ chối symlink, hardlink, tệp không do hệ thống quản lý, mode/UID sai hoặc
kích thước > 4096 byte; một tiến trình ghi bị ngắt quãng sẽ để lại `.{name}.pending` chặn các lần
đồng bộ mới cho đến khi người vận hành xác minh tiến trình đã thoát và dọn thư mục tạm. Hãy mount
thư mục cha ở chế độ chỉ đọc vào container thay vì bind trực tiếp tệp.

Daemon lưu trữ một envelope đã mã hóa trong SQLite state store của nó; tệp
`~/.omnitron/secrets.enc` trước đây là nguồn di chuyển dữ liệu cũ. Một daemon đang chạy nắm quyền
ghi vào vault. Một thao tác ghi RPC bị từ chối không bao giờ fallback sang việc thay đổi các tệp của nó.

Bỏ qua giá trị để nhập không hiển thị trên terminal, hoặc truyền từ một nguồn
bảo mật qua stdin. Đầu vào bị giới hạn ở 64 KiB; một ký tự LF hoặc CRLF cuối cùng sẽ bị loại bỏ.
Đầu vào rỗng và xung đột giữa nguồn đối số vị trí/`--stdin` đều bị từ chối. Giá trị theo vị trí
vẫn được hỗ trợ để tương thích, nhưng sẽ phát ra cảnh báo vì lịch sử shell và tham số tiến trình
có thể làm lộ chúng. `secret get` chủ ý in ra giá trị; chỉ sử dụng
khi thực sự muốn có đầu ra đó.

Giữ các tham chiếu trong cấu hình dự án, ví dụ
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Tham chiếu giúp giới hạn
ứng dụng nào được nhận giá trị. Không đặt thông tin xác thực trong tệp mã nguồn,
bundle frontend hoặc tham số dòng lệnh. Mã hóa khi lưu trữ không loại bỏ
nhu cầu bảo vệ passphrase của vault, bản sao lưu trạng thái và tài khoản máy chủ.

Triển khai từ xa gửi cấu hình đã phân giải và môi trường migration thông qua
kênh SSH stdin của Xec, thay vì nhúng thông tin xác thực vào tham số dòng lệnh.
Deployment lease hiện tại vẫn bảo vệ các thao tác đó. Cấu hình node
được ghi ra các tệp riêng tư (0600) để ứng dụng có thể khởi động lại độc lập
với controller; quản trị viên của máy chủ đó có thể đọc được tệp này. Đầu ra của migration
sử dụng bộ ẩn thông tin chẩn đoán chung, nhưng bản thân các ứng dụng vẫn phải tránh tự in ra
giá trị secret. Các migration thất bại hoặc bị gián đoạn không được tự động
thử lại: hãy kiểm tra ledger của chúng trước khi quyết định có chạy lại hay không.

## Triển khai {#deployment}

### Triển khai dự án — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` thực thi một pipeline triển khai một bước đã đăng ký
(được kiểm tra đối chiếu với `OMNITRON_DEPLOYMENT_TARGET` — xem
[Xác minh biên nhận triển khai](./releases.md#deployment-target)) hoặc một quy trình
thay thế bản phát hành bất biến được rà soát tự nhiên:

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

Bạn cũng có thể triển khai hoặc khôi phục (roll back) một bản phát hành đã build trực tiếp thông qua
`omnitron stack start <project> <stack> --release <id>`. Việc quay lại bản phát hành trước đó
sử dụng cùng quy trình được rà soát với ID trước đó. Đối với stack cục bộ,
hãy xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack).

`omnitron deploy app` và `omnitron rollback` được giữ lại dưới dạng lệnh từ chối: chúng thoát
với mã khác 0 mà không làm thay đổi ứng dụng vì luồng theo từng ứng dụng trước đây của chúng
không thể cài đặt phiên bản được yêu cầu cũng như không thể khôi phục artifact cũ hơn. Các
mutation RPC tương ứng cũng từ chối trước khi có bất kỳ thay đổi nào đối với cơ sở dữ liệu hoặc tiến trình.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Build một artifact ứng dụng mà không phân phối hay khởi chạy nó. Để build một bản phát hành
kèm theo commit mã nguồn, manifest và các gate, hãy dùng `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Hiển thị địa chỉ onion của dịch vụ ẩn Tor cho mọi container Tor trên máy này,
hoặc thu hẹp phạm vi theo một `[project]` và `[stack]` cụ thể. Hỗ trợ cờ toàn cục `--json`.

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
| `omnitron infra up` | Cấp phát và khởi chạy tất cả dịch vụ hạ tầng |
| `omnitron infra down` | Gỡ bỏ các container thuộc quyền sở hữu của cấu hình standalone hiện tại và giữ lại các volume của chúng. Tùy chọn `--volumes` cũ bị từ chối. |
| `omnitron infra status [--stack <project>/<stack>]` (bí danh `infra ps`) | Kiểm tra máy chủ này, hoặc phân giải một stack đã đăng ký và hiển thị các container cục bộ hoặc các quan sát theo từng node từ xa của nó. [Đọc bảng kiểm kê](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Xem log của một hoặc tất cả dịch vụ hạ tầng |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy SQL một lần. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Với `--stack`, rà soát (`--dry-run`), thực thi (`--review` + `--request-id` sau khi dừng các ứng dụng bằng `--keep-infrastructure`) hoặc kiểm tra (`--status`) các migration thông qua chủ sở hữu stack đã đăng ký (`OmnitronProject`); thêm `--release <id> --ledger <file>` cho các migration bản phát hành cục bộ đã chuẩn bị với ledger theo từng chương trình. Khi không có `--stack` trên hệ sinh thái standalone, chạy các script `pnpm run migrate` của workspace theo thứ tự phụ thuộc. Xem [Migration cơ sở dữ liệu](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Tạo lại các container thuộc quyền sở hữu sử dụng các volume hiện có của chúng. |

Các thay đổi hạ tầng trực tiếp yêu cầu một bản cài đặt standalone. Đối với các dự án khai báo stack có tên, hãy dùng vòng đời dự án và stack để cấp phát hoặc gỡ bỏ container. Một node đã đăng ký yêu cầu chấp thuận thông qua giao thức vòng đời cụm. Các thao tác container trực tiếp xác minh quyền sở hữu và sử dụng Docker ID quan sát được trước khi gỡ bỏ.

## Pipeline (tự động hóa Xec) {#pipelines-xec-automation}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron pipeline check <file>` | Kiểm tra hợp lệ một định nghĩa JSON và đồ thị phụ thuộc của nó ngoại tuyến |
| `omnitron pipeline list` | Liệt kê tất cả các pipeline |
| `omnitron pipeline show <id>` | Kiểm tra một định nghĩa và bản sửa đổi hiện tại của nó |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tạo một định nghĩa JSON, hoặc thay thế bản sửa đổi đã rà soát của nó mà không ghi đè các chỉnh sửa đồng thời |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Lưu bền vững một yêu cầu đã rà soát ổn định mà không thực thi nó |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Nhận quyền thực thi và bắt đầu một yêu cầu đã chuẩn bị một lần |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tiếp tục từ một điểm kiểm tra đã rà soát mà không chạy lại công việc đã hoàn thành |
| `omnitron pipeline reconcile <runId>` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối công việc mới |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Đọc bản sửa đổi hiện tại và gửi để thực thi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Kiểm tra các bước, lần thử, trạng thái, đầu ra được giữ lại và tùy chọn xác minh biên nhận shell |
| `omnitron pipeline cancel <runId>` | Yêu cầu hủy bỏ và chờ tiến trình thực thi thuộc quyền sở hữu kết thúc |

Tất cả các phương thức RPC của pipeline đều yêu cầu quyền `admin`. Tham số là dữ liệu, không phải phép thay thế mã nguồn. Các lần chạy thất bại, bị hủy và bị gián đoạn sẽ trả về mã thoát khác 0 cho lệnh status. Xem [Tự động hóa Xec](./automation.md) để biết các định nghĩa, giới hạn và hành vi khôi phục.

## Sao lưu {#backups}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron backup create [database]` | Sao lưu một cơ sở dữ liệu, hoặc mọi cơ sở dữ liệu stack được cấp phát cục bộ nếu không truyền tham số |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Thu thập nội dung đối tượng hiện tại của một bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Thu thập danh tính onion của một stack |
| `omnitron backup full` | Quét các cơ sở dữ liệu stack, các bucket MinIO đã khai báo, khóa Tor và trạng thái daemon trên máy chủ này |
| `omnitron backup list` | Liệt kê các bản sao lưu kèm ID, stack, đích và bucket của chúng |
| `omnitron backup restore <id>` | Khôi phục về nguồn gốc đã ghi nhận |
| `omnitron backup schedule <target> <cron>` | Lập lịch cho một cơ sở dữ liệu, `all` cơ sở dữ liệu, hoặc một lượt `full` |
| `omnitron backup schedules` | Hiển thị các lịch đã cấu hình, kết quả gần nhất và lần chạy tiếp theo |
| `omnitron backup unschedule <target>` | Xóa một lịch chạy |

Để bỏ qua một cơ sở dữ liệu cục bộ khỏi lượt chạy định kỳ `all` hoặc `full`, hãy cấu hình
[loại trừ cơ sở dữ liệu theo lịch](./configuration.md#scheduled-database-exclusions)
trên daemon sở hữu lịch đó. `omnitron backup schedules` xác định các cơ sở dữ liệu
chỉ khả dụng cho sao lưu thủ công. Đầu ra JSON của lệnh bao gồm
`scheduledDatabaseExclusions` đã tải và `excludedDatabases` của từng lượt. Lệnh thủ công
`omnitron backup create catalog/dev/cache` vẫn thu thập cơ sở dữ liệu được chọn.

Sử dụng project và stack tường minh cho các bản sao lưu tài nguyên. Hạ tầng được giữ lại
trong khi các tiến trình ghi của ứng dụng đang dừng vẫn có thể được định địa chỉ. Daemon xác minh
quyền sở hữu container và sử dụng ID bất biến của nó. Chỉ mục lưu trữ ghi lại
project, stack và bucket; thao tác khôi phục sẽ từ chối một nguồn gốc không khả dụng thay vì
chọn một stack khác. Các bản lưu trữ cũ không có siêu dữ liệu nguồn gốc yêu cầu đúng
một đích cục bộ hợp lệ. Các bản lưu trữ đối tượng cũ tham chiếu đến bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Việc tạo và khôi phục yêu cầu quyền quản trị viên. Các client CLI và Console dùng chung
hợp đồng Netron `OmnitronBackups`; `createArtifactBackup` chấp nhận
`{ project, stack, kind: 'storage-objects', bucket }` hoặc
`{ project, stack, kind: 'tor-keys' }`.

Một lượt `full` báo cáo độc lập từng đích, bao gồm cả danh sách bucket chưa được khai báo
và các lỗi. Lượt này bao phủ các tài nguyên đã được cấp phát trên daemon tiếp nhận;
nó không tự động liên hệ với các daemon từ xa. Danh sách bucket MinIO lấy
từ trường `buckets` đã khai báo của stack. Thao tác thu thập artifact tường minh có thể chỉ định một
bucket khác trên cùng dịch vụ đã cấp phát đó.

Nội dung đối tượng được truyền luồng qua pipeline sao lưu dùng chung với mức độ đồng thời có giới hạn.
Mỗi thao tác sở hữu một thư mục thông tin xác thực riêng tư; thông tin xác thực không xuất hiện trong
các tham số lệnh trên máy chủ. Một snapshot chỉ được xuất bản sau khi hoàn tất việc truyền và xác thực
bản lưu trữ. Những thay đổi trong danh sách đối tượng khi đang sao chép, tên đối tượng không được hỗ trợ và tên
bị xung đột trên hệ thống tệp di động sẽ gây ra lỗi tường minh.

Các bản lưu trữ đối tượng này bảo toàn các byte hiện tại, không bao gồm lịch sử phiên bản S3, chính sách,
siêu dữ liệu đối tượng hoặc thẻ (tag). Một lượt chạy đầy đủ không phải là một snapshot nguyên tử trên toàn bộ các dịch vụ.
Hãy tạm dừng các tiến trình ghi (quiesce writers) khi cần tính nhất quán ở cấp ứng dụng. Thao tác khôi phục ghi đè lên
các khóa có trong bản lưu trữ, giữ nguyên các khóa khác và yêu cầu bucket phải tồn tại sẵn. Nếu quá trình khôi phục
bị gián đoạn, hãy đối soát đích trước khi cho các tiến trình ghi hoạt động trở lại.

Các bản dump cơ sở dữ liệu sử dụng một tệp tạm riêng tư và một thời hạn chung cho tiến trình cục bộ,
quá trình nén, ghi tệp và xuất bản. Ngân sách truyền dữ liệu cơ sở dữ liệu mặc định là
30 phút cho mỗi lần dump hoặc khôi phục. Hãy cấu hình thông số này trên từng daemon, như được mô tả trong
[chính sách sao lưu cơ sở dữ liệu](./configuration.md#database-backup-policy). Đích lưu trữ
được tạo độc quyền; tệp đã tồn tại không bao giờ bị ghi đè. Nội dung tệp và
thư mục chứa nó được đồng bộ hóa xuống đĩa trước khi xác nhận xuất bản thành công. Nếu không thể xác nhận việc xuất bản
hoặc đánh chỉ mục, một tệp đích hoàn chỉnh vẫn được giữ lại và thông báo lỗi sẽ
nêu rõ tên tệp cùng phần thông tin chưa chắc chắn. Hãy kiểm tra đường dẫn đó và chỉ mục sao lưu trước khi
lặp lại thao tác.

Các bản ghi `.meta.json` lịch sử chỉ bị xóa sau khi chỉ mục SQLite xác nhận bền vững
cùng danh tính và siêu dữ liệu đó. Lỗi cơ sở dữ liệu, bản ghi xung đột hoặc
việc xóa tệp thất bại sẽ giữ lại tệp nguồn để thử lại sau. Cơ chế này bảo vệ chỉ mục;
nó không xác minh rằng bản lưu trữ có thể khôi phục dữ liệu của ứng dụng hay không.

Các yêu cầu thất bại, thu thập một phần và lượt thu thập rỗng sẽ trả về mã thoát CLI
khác 0. Các thao tác khôi phục và thay đổi lịch yêu cầu xác nhận tích cực.
Các lệnh đọc phân biệt giữa dữ liệu chẩn đoán bị thiếu và chỉ mục rỗng, đồng thời vẫn
hiển thị các stack chưa được bảo phủ khi chưa có bản sao lưu hoặc lịch nào tồn tại. Một lượt chạy
theo lịch từng thất bại trước đó vẫn xuất hiện dưới dạng cảnh báo trong truy vấn trạng thái thành công.

`omnitron backup schedules` báo cáo ngân sách truyền dữ liệu cơ sở dữ liệu hiệu lực và
`databaseFreshness` (`source: 'postgres-index'`, phân loại các cơ sở dữ liệu PostgreSQL
cục bộ đã kiểm kê vào các nhóm `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, cộng với `unreachableStacks` và `inventoryIncomplete`,
cũng được bao gồm trong `omnitron backup list`) bên cạnh
các lịch và kết quả gần nhất của chúng; `--json` trả về cùng dữ liệu chẩn đoán đó.
Ngân sách hết hạn luôn là một thao tác thất bại, không bao giờ là một bản sao lưu một phần thành công.
Thao tác khôi phục PostgreSQL bỏ qua các tệp khởi động `psql` cá nhân và dừng lại ngay tại lỗi SQL
đầu tiên. Cả lỗi SQL lẫn hết thời gian chờ đều không hoàn tác (rollback) các câu lệnh đã được áp dụng lên
đích: quá trình khôi phục không phải là một giao dịch đơn lẻ. Hãy giữ các tiến trình ghi ở trạng thái dừng và
kiểm tra đích trước khi quyết định có khôi phục lại hay phục hồi bằng cách
khác.

Việc một Docker client cục bộ thoát không chứng minh rằng lệnh bên trong container đã
dừng. Pipeline sẽ báo cáo trạng thái dọn dẹp chưa được giải quyết thay vì khẳng định đã chấm dứt tiến trình.
Ngân sách cơ sở dữ liệu áp dụng cho từng lần dump hoặc khôi phục PostgreSQL trên daemon này;
các lượt truyền S3 và lưu trữ Tor có các giới hạn riêng. Cơ chế ghi đè theo từng cơ sở dữ liệu và
xác minh chấm dứt exec bên trong container chưa được triển khai.

### Kiểm tra và đối soát một thao tác {#backup-operation-recovery}

**Có sẵn từ Omnitron 0.4.13.** Các lệnh này phơi bày hợp đồng thao tác
`OmnitronBackups` hiện có. Chúng sử dụng cùng biên nhận (receipt) với controller;
không có sổ đăng ký tác vụ CLI riêng biệt.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` liệt kê các lần thử sao lưu và khôi phục chưa hoàn tất. Khi truyền một UUID đầy đủ, lệnh sẽ
đọc lần thử đó, bao gồm cả lịch sử kết thúc của nó. Thao tác kiểm tra là chỉ đọc.
Việc hủy và đối soát yêu cầu quyền quản trị viên và đúng phiên bản (revision)
đã được kiểm tra. Một phiên bản cũ sẽ thất bại mà không tự động lấy phiên bản mới hơn để
lặp lại hành động.

`reconcile` quan sát cùng một lượt thực thi đó; nó không bao giờ lặp lại một lần dump hay khôi phục.
`cancel` yêu cầu chủ sở hữu dừng lần thử đó và chờ xác nhận trong thời gian giới hạn.
Một lần đối soát thành công có thể trả về trạng thái sao lưu **thất bại** (`failed`): điều đó có nghĩa là quá trình thực thi
đã dừng của nó được xác nhận, chứ không phải một bản lưu trữ đã được tạo. Kết quả chưa hoàn tất hoặc không xác định
sẽ trả về mã thoát khác 0 và `BACKUP_OUTCOME_UNCONFIRMED`, kèm theo
biên nhận đầy đủ trong lỗi JSON. Một lần thử chưa được xem xét vẫn giữ nguyên quyền giữ tài nguyên của nó. Cả hai lệnh đều không nâng cấp
một bản lưu trữ chưa hoàn chỉnh hay tự tạo ra một ID container khi việc tạo container chưa được xác nhận.

Trong một backend được build với `982499fb`, một lượt truyền cơ sở dữ liệu quá hạn sẽ mang
mã `BACKUP_DEADLINE_EXCEEDED`. Hãy đọc trường `state` của nó trước khi hành động. Biên nhận `failed`
xác nhận rằng quá trình thực thi đã kết thúc. Biên nhận `unknown` có nghĩa là thời hạn đã
trôi qua và quá trình thực thi vẫn cần được đối soát. UUID của thao tác liên kết
biên nhận với thông tin chẩn đoán của daemon kèm theo giai đoạn truyền và số byte
của bản lưu trữ. Trên các bản build cũ hơn, hãy tra cứu lượt chạy theo lịch tương ứng hoặc lỗi daemon
khi biên nhận chỉ báo cáo `BACKUP_FAILED`.

### Xem xét một bản sao lưu chưa rõ trạng thái {#backup-unknown-review}

**Có sẵn từ Omnitron 0.4.13.** Khi việc đối soát của executor không thể xác định
kết quả của một bản sao lưu cơ sở dữ liệu, quản trị viên có thể sử dụng `omnitron backup acknowledge`
để cho phép một bản sao lưu mới mà không khẳng định bản cũ đã thành công, thất bại hay đã dừng:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Lệnh này ghi lại tác nhân đã xác thực, lý do, dấu thời gian và phiên bản đã xem xét
vào biên nhận gốc. Trạng thái của nó vẫn là `unknown`; không có
bằng chứng hoàn tất hay bản lưu trữ được chứng nhận nào. Các bản lưu trữ hiện có và các tệp tạm chưa được giải quyết
vẫn giữ nguyên. ID thao tác cũ không thể chạy lại nữa. Một ID sao lưu **mới** có thể
chiếm quyền trên cơ sở dữ liệu, trong khi thao tác khôi phục và các tác động khác lên tài nguyên đó vẫn bị chặn
cho đến khi việc đối soát gốc (native reconciliation) xác nhận quá trình thực thi cũ đã dừng hoặc không còn tồn tại.
Controller từ chối việc xem xét khi nó vẫn đang sở hữu lần thử đó hoặc đang chuẩn bị
bàn giao runtime. `backup operations` tiếp tục hiển thị các lần thử chưa rõ trạng thái đã được xem xét.

Mã thoát bằng 0 chỉ xác nhận rằng việc xem xét đã được ghi nhận (committed). Sau một phản hồi bị gián đoạn,
hãy kiểm tra biên nhận gốc thay vì lặp lại quyết định với một
phiên bản mới hơn. Thao tác hủy và đối soát vẫn giữ các bước kiểm tra kết quả riêng của chúng.

Đối với controller có trước RPC này, `--offline` sử dụng cùng nhật ký thao tác đó.
Nó yêu cầu tất cả các dịch vụ được quản lý phải dừng thông qua vòng đời thông thường,
chủ sở hữu đã ghi nhận phải tắt sạch sẽ kèm bằng chứng tiến trình gốc, và runtime được chọn
phải hỗ trợ xem xét bản sao lưu. Lệnh này **không** tự dừng các dịch vụ. Hãy chuẩn bị
khung thời gian bảo trì và phương án hoàn tác (rollback) trước khi đi theo nhánh này; lệnh trực tuyến thông thường
không yêu cầu tắt dịch vụ trên một controller có hỗ trợ.

Khi một bản xem xét đã được ghi nhận, quá trình chọn runtime, thay thế backend và phục hồi
sẽ từ chối bất kỳ controller nào không thể bảo toàn lịch sử và giới hạn khôi phục của nó.
Quá trình hoàn tác phải giữ lại một backend tương thích, ngay cả khi các bản phát hành ứng dụng hoặc
chủ sở hữu thực thi quay trở về phiên bản trước đó của chúng. Đây là một quyết định chấp nhận (admission decision),
không phải một bản sửa chữa cho biên nhận thực thi bị thiếu.

Các lịch chạy tồn tại bền vững qua các lần khởi động lại daemon; chúng không chạy trong khi daemon đang tắt.
Quá trình thu thập đang hoạt động, khôi phục và lưu giữ theo lịch sẽ chặn việc bàn giao backend. Quá trình chuẩn bị
sẽ tạm dừng việc tiếp nhận lịch, và một lần bàn giao bị hủy bỏ sẽ kích hoạt lại các lịch đã lưu.

Omnitron 0.4.9 cũng cô lập (fence) các thao tác `OmnitronBackups.deleteBackup`
tường minh. Việc xóa bản lưu trữ diễn ra bất đồng bộ, nên việc xóa tệp lớn không làm dừng
RPC hay heartbeat. Thao tác khôi phục và xóa trên cùng một bản lưu trữ được tuần tự hóa; các bản lưu trữ độc lập
vẫn hoạt động độc lập. Việc xóa chỉ được xác nhận sau khi cả các tệp và
mục chỉ mục của nó đều đã bị gỡ bỏ. Khi thất bại, hãy kiểm tra ID được báo cáo trước khi thử lại:
các tệp có thể đã không còn trong khi chỉ mục vẫn lưu giữ trạng thái dọn dẹp chưa hoàn tất.
Việc liệt kê không bao giờ tự động hoàn tất thao tác xóa đó một cách ngầm định.

## Kubernetes {#kubernetes}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Liệt kê các Kubernetes pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Thay đổi quy mô (scale) một deployment |

## Node (máy hạ tầng) {#nodes-infrastructure-machines}

Đăng ký các máy vật lý / máy ảo cho các thao tác toàn fleet và
triển khai từ xa. Khác với `remote daemons` — node là các đích SSH
có thể chạy hoặc không chạy daemon.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron node list` (bí danh `ls`) | Các node đã đăng ký và trạng thái kết nối quan sát được gần nhất. `--json` trả về ID đầy đủ trong `data.nodes`. |
| `omnitron node add ...` | Đăng ký một node (xem các cờ bên dưới) |
| `omnitron node update <id> ...` | Cập nhật một node |
| `omnitron node remove <id>` (bí danh `rm`) | Xóa một node |
| `omnitron node check [id]` | Kiểm tra kết nối (tất cả node nếu bỏ trống) |
| `omnitron node ssh-keys` | Liệt kê các SSH key khả dụng từ `~/.ssh/` |
| `omnitron node reconcile <node>` | Kiểm tra các metric lịch sử chưa được xác minh; chỉ dành cho quản trị viên |
| `omnitron node alert-drill <node> [--reconnect]` | Đưa vào hàng đợi và xác minh một [sự cố kiểm thử được đánh dấu](./observability.md#alert-drill) từ một worker đã đăng ký. Yêu cầu quyền quản trị viên. |

Sử dụng `omnitron --json node list` cho tự động hóa fleet. Mỗi node bao gồm ID đầy đủ, các endpoint, runtime, tag và trạng thái gần nhất. Trạng thái null có nghĩa là controller chưa có quan sát nào. Lệnh này cũng hoạt động với các controller cũ hơn.

Các công cụ trình duyệt và CLI diễn giải kết quả kiểm tra node thô có thể import
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` cùng các kiểu `OmnitronCheck` /
`OmnitronFinding` từ `@omnitron-dev/omnitron/node-check`. Nó phân loại
mọi quan sát thành `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
để tình trạng hết thời gian chờ SSH hoặc đầu ra sai định dạng không bao giờ bị hiểu nhầm là `not-installed` hoặc
`not-running`.

Đối với xác thực bằng SSH key, registry của node lưu giữ tham chiếu tệp hoặc một private key được mã hóa. Khi đọc hoặc chỉnh sửa một node, giao diện sẽ hiển thị **Keep stored key** (Giữ khóa đã lưu) đối với khóa nội tuyến. Việc thay đổi host, port hoặc tài khoản SSH của node yêu cầu lựa chọn thông tin xác thực một cách tường minh. Các khóa nội tuyến hiện có được chuyển vào vault khi khởi động. Nếu vault không khả dụng, thông tin xác thực gốc được giữ lại để phục hồi và controller sẽ báo cáo quá trình di chuyển đang chờ xử lý.

`node reconcile` ở chế độ chỉ đọc trừ khi có truyền `--restore`. Lệnh này so sánh
các mẫu nguồn được giữ lại với PostgreSQL dựa trên timestamp gốc, giá trị và các nhãn
đã chuẩn hóa. Các mẫu khớp nhau được tái sử dụng; các mẫu bị thiếu được khôi phục thông qua giao dịch
lưu trữ bền vững của Titan. Nguồn chỉ chấp nhận bằng chứng sau khi giao dịch đó commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` mặc định là `1` và chấp nhận `1..2000`; một trang chứa tối đa 256 mục
và 2 MiB. Đầu ra JSON bao gồm các bộ đếm, các hàng nguồn chưa được giải quyết và một đối tượng `continuation`.
Tiếp tục `after`, `through` và `epoch` của nó bằng cách dùng `--after`, `--through` và
`--epoch`. Sau một lần xác nhận thất bại, hãy thử lại với cùng con trỏ đó. Việc lặp lại một
quá trình sửa chữa đã hoàn tất sẽ không tạo thêm mẫu mới.

Nguồn phải hỗ trợ giao thức đối soát. Một node cũ hơn không có mục nào
chưa được xác minh sẽ trả lời như một thao tác không làm gì (no-op). Đối với node cũ hơn có khoảng trống dữ liệu, hãy chuẩn bị một
bản cập nhật tương thích hoặc một worker bảo trì đã được rà soát; lệnh này không âm thầm
thực thi mã SSH. Xem [đối soát lịch sử](./cluster.md#reconcile-historical-metric-receipts).

### Các cờ của `omnitron node add` {#omnitron-node-add-flags}

| Cờ | Bắt buộc | Mặc định |
| ---- | -------- | ------- |
| `--name <name>` | có | — |
| `--host <host>` | có | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (hoặc `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Lời nhắc ẩn trên terminal, hoặc đọc từ pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Với `--ssh-secret-stdin`, một terminal tương tác sẽ hiển thị lời nhắc có che ký tự: **Enter**
gửi mật khẩu hoặc passphrase của khóa, và **Ctrl+C** hủy bỏ mà không làm thay đổi node.
Một pipe được đọc cho đến EOF; một ký tự LF/CRLF cuối cùng được loại bỏ, trong khi khoảng trắng được giữ nguyên.
Đầu vào giới hạn ở 64 KiB. Bí mật không bao giờ là tham số dòng lệnh.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Với `node update`, bí mật thuộc về phương thức xác thực đã đăng ký của node trừ khi
`--ssh-auth` thay đổi phương thức đó một cách tường minh. Do đó, một node đang xác thực bằng khóa có thể nhận passphrase của khóa
mà không cần phải lặp lại `--ssh-auth key`.

## Webapp (giao diện console) {#webapp-console-ui}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Build gói React + Vite |
| `omnitron webapp start [-f]` | Khởi động Console và bật tự động khởi động; `-f, --force` thay thế tường minh container thuộc quyền sở hữu của thực thể này |
| `omnitron webapp stop` | Dừng Console của thực thể này và tắt tự động khởi động |
| `omnitron webapp status` | Đọc trạng thái của container và địa chỉ đã công bố |
| `omnitron webapp open` | Mở Console, tạm thời khởi động nó nếu cần mà không thay đổi cấu hình tự động khởi động |

Omnitron 0.4.13 cung cấp một vòng đời Console thống nhất cho CLI và daemon. Lệnh start sử dụng
socket quản trị viên cục bộ của daemon đang phục vụ cùng các cổng và chính sách
công bố đã cấu hình của nó. Lệnh status và stop kiểm tra Docker một cách độc lập, do đó một
backend bị lỗi không ngăn cản việc dừng Console của nó. Một bản cập nhật runtime đang hoạt động đã được rà soát
sẽ giữ chỗ các thay đổi Console cho đến khi biên nhận của nó đạt đến trạng thái kết thúc.
Các thao tác vòng đời cục bộ này sử dụng cơ chế khóa gốc của macOS/Linux.

Cả năm lệnh đều hỗ trợ cờ toàn cục `--json`. Đầu ra của build bao gồm `distPath` và
`durationMs`; đầu ra của tiến trình con thực hiện build được ghi lại. Lệnh start báo cáo các giá trị quan sát được gồm
`running`, `healthy`, `port`, `url` và `autoStart`; lệnh stop báo cáo `stopped` và
`autoStart`. Giá trị `autoStart` là null có nghĩa là không tồn tại cấu hình daemon đã lưu nào để
cập nhật. Lệnh open chờ trình khởi chạy trình duyệt của hệ thống và báo cáo `browserOpened`
cũng như việc nó có khởi động Console trước đó hay không.

Các lỗi vòng đời phân biệt `outcome: "not-started"` (ví dụ: daemon
vắng mặt), `"unknown"` (thao tác container thất bại và có thể đã thực hiện các thay đổi
một phần), và `"applied"` (hành động Console đã hoàn tất, nhưng một bước tiếp theo,
như mở trình duyệt hệ thống, đã thất bại). Kết quả applied
không phải là một lần rollback. Hãy kiểm tra `omnitron --json webapp status` trước khi thử lại.


## Cơ sở tri thức (MCP) {#knowledge-base-mcp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron kb mcp` | Khởi động máy chủ stdio MCP cho các trợ lý AI |
| `omnitron kb index [--full]` | Lập chỉ mục lại cơ sở tri thức (`--watch` được trình phân tích cú pháp chấp nhận ở `v0.4.48` nhưng chỉ lập chỉ mục lại một lần rồi thoát) |
| `omnitron kb status` | Tình trạng sức khỏe và thống kê chỉ mục KB |
| `omnitron kb query <question>` | Thử nghiệm một truy vấn đối với KB |

## Mã thoát {#exit-codes}

| Mã | Ý nghĩa |
| ---- | ------- |
| `0`  | Thành công |
| `1`  | Lỗi chung (không thể kết nối tới daemon, lỗi ủy quyền/RPC, lỗi cấu hình, cổng kiểm tra thất bại hoặc tác nhân chặn) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, sai lệch checksum khi `migrate verify`, `OmnitronCluster` không khả dụng khi `cluster status`, hoặc bằng chứng `stack diagnose` / `release status` không đầy đủ |
| `130` | Bị ngắt bởi `Ctrl+C` (`SIGINT`) |

Kết hợp với đầu ra `--json`, thông tin này đủ để vận hành bất kỳ pipeline CI hay
agent nào.

## Mẹo {#tips}

- **`omnitron --json status | jq ...`** — dẫn đầu ra qua jq cho mọi
  kiểm tra có thể viết script.
- **`omnitron logs my-app -f --grep error`** — thu hẹp việc theo dõi vào một
  mẫu nóng.
- **`omnitron exec my-app users findById '"u_42"'`** — lưu ý
  chuỗi JSON được đặt trong dấu nháy cho tham số.
- **`omnitron status` trước khi `up`** — kiểm tra những gì đang
  chạy giúp tránh vô tình khởi động trùng lặp.
- **`omnitron --json`** trong các quy trình agent — không bao giờ phân tích cú pháp
  đầu ra đã định dạng kiểu hiển thị; định dạng đó không ổn định.

## Bản phát hành {#releases}

`omnitron release` xây dựng và xác minh các tạo phẩm từ commit của dự án và
runtime. Xem [Bản phát hành và xác minh](./releases.md) để biết các lệnh build, chứng thực,
chuyển giao artifact-store và lưu giữ.

Sử dụng `omnitron release status <project>` để xem trạng thái stack hiện tại, khả năng kết nối tới
node và số lượng ứng dụng bên cạnh các lần triển khai được ghi nhận gần nhất của chúng.
`--json` mang theo cùng bằng chứng đó. Mã thoát `2` báo hiệu một câu trả lời chưa đầy đủ,
bao gồm cả trường hợp danh tính bản phát hành hiện tại không được báo cáo; không được coi đó là
"chưa triển khai gì". `release list` và `show` mô tả các tạo phẩm của controller
và lịch sử kiểm toán, không phải là khẳng định rằng các tạo phẩm đó hiện đang chạy.

`omnitron release status <project> --inspect-installed` bổ sung bước kiểm tra chỉ đọc tường minh
đối với các tệp lưu trữ được giữ lại, bootstrap và bản build framework được báo cáo của từng stack.
Thao tác này không khởi động lại ứng dụng hay thay đổi bằng chứng khởi chạy của chúng. Giá trị
SHA-256 của tệp lưu trữ và số byte giúp nhận diện mọi bản phát hành khớp trong catalog; các sửa đổi,
các trường hợp khớp mơ hồ và các backend node không khả dụng vẫn hiển thị rõ ràng. JSON lưu giữ các kết quả này trong `installed`, tách biệt với biên nhận khởi chạy đã xác minh và lịch sử kiểm toán.
Một bootstrap khớp nhau chỉ là kiểm tra một phần, không phải bằng chứng cho toàn bộ mã đã cài đặt hoặc đã nạp.
Thao tác này khả dụng cho người xem (viewer) và bị giới hạn bởi các ngưỡng về node, tệp lưu trữ và thời gian.

## Các lệnh vận hành bổ sung {#additional-operational-commands}

| Lệnh | Hành vi và các tùy chọn quan trọng |
| --- | --- |
| `omnitron stack account <project> <stack>` | Chạy công cụ quản lý tài khoản của dự án trên một stack từ xa. `--username` tạo tài khoản và lưu mật khẩu được sinh ra vào vault; `--show` và `--census` dùng để kiểm tra. `--remove` yêu cầu ID tài khoản. Dự án tự cung cấp mô hình vai trò (role model) và phần triển khai công cụ của mình. |
| `omnitron stack maintenance <project> <stack> [action]` | Mặc định truy vấn trực tiếp khóa bảo trì của gateway (phân biệt lỗi truyền tải, kênh dữ liệu, lệnh và JSON mà không đọc biến môi trường của container). `on --minutes 15` thiết lập khóa có thời hạn và `off` giải phóng khóa đó (tách biệt các gateway đã dừng khỏi các lần inspect container thất bại). Truyền `--user-hold <hex>` cùng `--json` (không cho phép `--minutes`, gắn chặt vào bản phát hành từ xa đã chọn của stack và recipient đã đăng ký) cho các hành động bảo trì cặp người dùng đã được rà soát gồm `review`, `hold`, `verify` và `release`. |
| `omnitron remote restart <alias> <app>` | Khởi động lại ứng dụng được chỉ định trên một daemon từ xa đã đăng ký. |
| `omnitron fleet rollout import <runtimes...>` | Tiếp nhận các bản build Linux đã niêm phong (sealed) dưới tài khoản bộ điều khiển. Các lần import giống hệt nhau sẽ tái sử dụng mục danh mục bất biến (immutable catalog entry) sẵn có. |
| `omnitron fleet rollout builds` | Liệt kê các commit, kiến trúc, phiên bản Node và digest trong danh mục. Hỗ trợ `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Lưu một batch và bắt đầu quá trình thẩm định (qualification). `--stage` phân phối các bản build tương ứng trong danh mục. `--apply` gửi kế hoạch sau khi mọi node đạt chuẩn. `--wait` theo dõi quá trình thẩm định hoặc kích hoạt. Dùng `--request-id <uuid>` để gửi yêu cầu có tính lũy đẳng (idempotent). |
| `omnitron fleet rollout apply <id>` | Bắt đầu cập nhật backend được quản lý đã rà soát theo đúng thứ tự trong kế hoạch. |
| `omnitron fleet rollout status [id]` | Đọc kế hoạch đã lưu (bao gồm `Selection revision at preflight <N>` / `preflightSelectionRevision`) và kết quả của từng máy chủ. Dùng `--wait` để theo dõi tiến trình. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Đối chiếu kết quả chưa chắc chắn với bằng chứng hiện tại trên node (dùng `--superseded-by` khi đối chiếu với một commit đã niêm phong mới hơn). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | Các lệnh phân phối hệ thống Linux đã đăng ký, tiếp nhận/hoàn tất ở phía receiver, niêm phong chuẩn bị và khôi phục stage-fence thụ động. Xem [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Các lệnh đăng ký chỉ đọc của trình quản lý người dùng Linux, phân phối cặp, ràng buộc kế hoạch và bàn giao resident dùng một lần. Xem [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Giữ lại các pool tài nguyên tĩnh bất biến xuyên suốt các bản phát hành trên một node từ xa hoặc cục bộ (`--local`). Xem [Pool tài nguyên tĩnh bất biến](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Quy trình custodian qua Unix-socket cục bộ để phê duyệt song phương Ed25519 + X25519 cho các binding hạ tầng kế thừa. Xem [Các binding hạ tầng được giữ lại](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Kiểm tra các CLI nhà cung cấp Agent Studio đã cài đặt cục bộ và mức độ sẵn sàng của adapter. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Kết nối một adapter gói đăng ký cục bộ tới workspace của dự án hoặc phòng lập kế hoạch (planning room). Xem [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Build và cài đặt Omnitron trên các node đã đăng ký. Bắt đầu với `--dry-run`; `--keep` điều khiển số phiên bản được giữ lại. Cây làm việc có thay đổi chưa commit yêu cầu `--allow-dirty`. |
| `omnitron secret generate <key>` | Tạo một secret trong vault mà không in giá trị ra màn hình. `--bytes` nhận giá trị 16–1024, mặc định 32; `--encoding` nhận `base64`, `base64url` hoặc `hex`. |
| `omnitron secret copy <from> <to>` | Sao chép giá trị giữa các khóa trong vault mà không in giá trị ra màn hình. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Tạo cặp mật khẩu RPC và giá trị xác thực bitcoind. Yêu cầu `--user-key` và `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Kiểm tra các dịch vụ trên host từ xa mà không làm thay đổi chúng. Các bộ chọn tùy chọn có thể lặp lại: `--unit`, `--path`, `--snap`, `--config`. Các khóa cấu hình chứa thông tin xác thực (credential) sẽ bị từ chối. |
| `omnitron audit` | Liệt kê các thay đổi trên control-plane, mới nhất trước. Lọc bằng `--action`, `--resource`, `--actor` và `--before`. Chuyển tiếp trang bằng `--before-id <entry-id>`; không kết hợp cả hai tùy chọn con trỏ (cursor). `--limit` nhận giá trị 1–500, mặc định 50. |

Các chế độ dọn dẹp tài khoản thuộc về công cụ của dự án: `--leftovers` thực hiện
thống kê (census), `--leftovers rehearse` xem trước việc xóa trong các giao dịch
được rollback, và `--leftovers apply` yêu cầu thực hiện xóa và commit. Hãy kiểm tra
bản thống kê và chính sách của dự án trước khi áp dụng dọn dẹp.

Biên nhận kế hoạch fleet (fleet plan receipt) cung cấp trường `backupOperations`
của từng đích. CLI và Console hiển thị ID, bản sửa đổi (revision) và tài nguyên
của chúng trước khi áp dụng kế hoạch. Các bản lưu trữ đã hoàn tất vẫn tiếp tục khả
dụng. Một lần thử đã kết thúc không cần hủy; các lần thử đang hoạt động bị thay đổi
hoặc mới phát sinh đòi hỏi một lượt rà soát mới. Cơ chế rollback tự động không có
quyền hủy các bản sao lưu được bắt đầu sau khi lập kế hoạch.

## Khôi phục fleet và host ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` yêu cầu node được chọn khôi phục quá
trình kích hoạt một bundle từ biên nhận của nó. Hãy dùng biên nhận do thao tác
tương ứng tạo ra; khôi phục không phải là một bản phát hành mới hay một lệnh để
triển khai các tệp tùy ý.

`omnitron infra ingress` quản lý ingress do host sở hữu độc lập với các stack ứng
dụng. Các thao tác dựa trên manifest dùng `expectedGeneration` cho phép kiểm tra
compare-and-swap, nhờ đó một kế hoạch lỗi thời không thể ghi đè lên trạng thái
chủ sở hữu mới hơn:

- `omnitron --json infra ingress configure <host.json>` — thiết lập proxy bất biến một lần trên host
- `omnitron --json infra ingress status` — đọc thế hệ (generation) đã cấu hình và quan sát được, `ownerRevisions` và `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kiểm tra tiếp nhận chỉ đọc (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — dàn dựng bất biến (immutable staging) + chạy `nginx -t` thực tế (`nativeConfigValidated: true`, trả về `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — phát hành symlink nguyên tử + xác nhận qua loopback (hỗ trợ `preparedOwnerRevision` và `takeover` kế thừa ban đầu)
- `omnitron --json infra ingress remove <manifest.json>` — gỡ bỏ một chủ sở hữu `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — khôi phục (roll back) một chủ sở hữu bằng `fromGeneration`, `expectedGeneration` và `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — khôi phục một lượt bàn giao origin kế thừa sequence-1 ban đầu trước khi có tenant khác tham gia
- `omnitron --json infra ingress recover` — đối chiếu một nhật ký (journal) phát hành hoặc tiếp quản (takeover) bị gián đoạn

Xem [Ingress công khai do host sở hữu](./infrastructure.md#host-owned-public-ingress) để biết schema của manifest và các điều kiện tiên quyết cho takeover.

Đối với cửa sổ bảo trì có kiểm soát, hãy giữ nguyên các tên miền, TLS và cổng
đặt trước của chủ sở hữu, đồng thời dùng `[{ "path": "/", "deny": 503 }]` cho các
location của từng route. Hãy kiểm tra hợp lệ (validate) và áp dụng trước khi thay
đổi các dịch vụ hoặc mount tĩnh của nó. HTTPS trả về `503`, `Retry-After: 60` và
`Cache-Control: no-store`; các chủ sở hữu khác vẫn giữ nguyên route của mình. Giữ
lại thế hệ trước đó và bản sửa đổi chủ sở hữu bảo trì (maintenance owner revision)
cho `infra ingress restore`. Chỉ mở lại lưu lượng sau khi các kiểm tra sẵn sàng
nội bộ đạt yêu cầu. Việc khôi phục ingress chỉ thay đổi định tuyến, không thay đổi
tiến trình hay dữ liệu ứng dụng. Trạng thái bảo trì được duy trì qua các lần khởi
động lại daemon cho đến khi có một thao tác phát hành hoặc khôi phục tường minh.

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
| `omnitron access sign-owner-recovery <manifest>` | Ký hồ sơ đăng ký đã rà soát trên host khởi tạo ngoại tuyến (offline commissioning host). Cung cấp `--key-file` và `--output` để ghi bản đăng ký đã ký công khai. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Các quyền RPC hiệu lực từ daemon đang chạy |
| `omnitron access users` | Danh bạ tài khoản an toàn, có con trỏ tiếp tục (continuation cursor) |
| `omnitron access create` | Tạo tài khoản với mật khẩu đọc từ dấu nhắc ẩn hoặc stdin |
| `omnitron access role` | Thay đổi vai trò dạng compare-and-swap và thu hồi phiên |
| `omnitron access revoke` | Thu hồi các phiên của một tài khoản |
| `omnitron node ssh-key` | Kiểm tra hoặc tin cậy tường minh dấu vân tay (fingerprint) của một host |
| `omnitron node ssh` | Shell tương tác thông qua Xec |
| `omnitron terminal list` | Liệt kê các phiên thuộc quyền sở hữu của caller này |
| `omnitron terminal close` | Đóng một terminal thuộc quyền sở hữu |

## Không gian làm việc tệp {#file-workspace}

`omnitron files` dùng chung dịch vụ tệp có ghi nhật ký kiểm toán của Console. Các lệnh bao gồm `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` và `upload-abort`. Tất cả đều hỗ trợ `--json`; các thao tác thay đổi có kiểm tra sử dụng `--version` đã quan sát được. Đối với một thư mục, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` chọn tường minh tệp lưu trữ hoặc thư mục được khôi phục; `archive-formats --node <source> --to-node <destination>` thăm dò cặp node. Xem [Không gian làm việc tệp](./files.md) để biết các cờ, ví dụ, quyền sở hữu, giới hạn và khôi phục.

JSON của lệnh dừng/trạng thái stack bao gồm một `stopOperation` bền vững kèm xác nhận
theo từng node. Phản hồi bị mất được coi là chưa xác nhận, và CLI sẽ thoát với mã
lỗi cho đến khi mọi node bắt buộc xác nhận việc dừng. Xem [dừng stack có xác nhận](./projects.md#confirmed-stack-stops)
để biết về cơ chế thử lại, các binding phân bổ hiện có và điều kiện tiên quyết khi nâng cấp.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — từng thành phần làm gì
- [Daemon](./daemon.md) — `up` / `down` thực sự làm gì
- [Tham chiếu dịch vụ](./services-reference.md) — bề mặt RPC mà mọi lệnh CLI nhắm tới
- [Console](./console.md) — giao diện đồ họa tương đương
