---
sidebar_position: 3
id: "vi/omnitron/cli"
slug: "/vi/docs/omnitron/cli"
title: "Tham chiếu CLI"
description: "Tra cứu lệnh theo tác vụ, kiểm tra những gì bản rà soát cho phép và tìm hướng dẫn vận hành tương ứng."
locale: "vi"
canonicalId: "omnitron/cli"
canonicalSha256: "d7475a74676f2bf3"
---

# Tham chiếu CLI {#cli-reference}

`omnitron <command>` là tệp nhị phân duy nhất. Các lệnh quản lý sử dụng Netron RPC
thông qua `~/.omnitron/daemon.sock`. Các lệnh build cục bộ, cấu hình và migration
thực thi trong tiến trình CLI; migration của ứng dụng có thể chạy mà không cần
daemon đang hoạt động.

Sử dụng `omnitron <group> <command> --help` để kiểm tra các tùy chọn trong bản cài đặt của bạn. Trang này bám theo [bản sửa đổi mã nguồn trong chỉ mục API](../reference/api-index.mdx). Một số lệnh yêu cầu controller mới hơn phiên bản có trong gói đã phát hành.

## Kiểm tra một node đang chạy {#check-a-running-node}

Bắt đầu với các kiểm tra chỉ đọc. Thay `edge` bằng một tên trong danh sách.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Điều bạn muốn biết | Nơi cần xem |
| --- | --- |
| Mã nào đã gửi yêu cầu? | Phiên bản CLI thuộc về máy chạy lệnh, ngay cả đối với yêu cầu từ xa. |
| Toàn bộ node đã được cập nhật chưa? | So sánh gói và Git commit trong từng hàng backend, owner và guardian. Quá trình chuyển giao backend có thể khiến các vai trò khác vẫn ở bản build trước đó. |
| Quan sát có còn mới không? | Kiểm tra **Owner RPC**, độ tuổi của quan sát và owner epoch trước khi diễn giải trạng thái tiến trình. |
| Tại sao một ứng dụng đang chạy lại không có PID? | Một nhóm có thể có nhiều tiến trình. Mở rộng terminal của bạn và đọc các hàng tiến trình thụt lề để xem tên, trạng thái và PID của chúng. Dấu gạch ngang nghĩa là không có PID nào được cung cấp cho hàng đó. |
| Ứng dụng đã sẵn sàng phục vụ yêu cầu chưa? | Dùng `omnitron stack status <project> <stack>` để xác nhận trạng thái sức khỏe và bản phát hành. Một tiến trình đang online vẫn có thể đang chờ một phụ thuộc. |

Các peer cũ hơn có thể bỏ qua phiên bản hoặc các tiến trình con. Coi `not reported` như bằng chứng bị thiếu. Để tự động hóa, hãy gọi `omnitron --json remote status edge` và kiểm tra các vai trò cùng các thế hệ ứng dụng được trả về.

## Kiểm tra một stack {#inspect-one-stack}

Chọn một câu hỏi và nhập các tên từ `omnitron stack list`. Trình tạo này chỉ
định dạng các lệnh chỉ đọc. Các tên chỉ nằm trong trình duyệt của bạn. Hãy tự
chạy lệnh kết quả trên controller mục tiêu.

<StackInspection hydrate="visible" locale="vi" />

Ví dụ, hãy bắt đầu với một snapshot, sau đó chờ hai lần quan sát khỏe mạnh liên
tiếp của cùng các tiến trình đó. Thay `reports` và `dev` bằng project và stack của bạn.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Tại sao phải chờ hai lần?** Một tiến trình thay thế có thể chuyển sang online giữa hai lần quan sát.
CLI kiểm tra thế hệ (generation), PID và số lần khởi động lại của từng tiến trình,
cùng với bằng chứng về bản phát hành, khởi chạy và hạ tầng. Nếu danh tính thay đổi,
một cặp quan sát mới sẽ bắt đầu. Khi hết thời gian chờ, stack sẽ không bị tác động.

Nếu thiếu điều kiện tiên quyết, hãy [kiểm tra các thay đổi dự kiến](#stack-management)
trước khi quyết định khởi chạy. Đối với một quá trình chuyển giao từ xa, hãy đối chiếu thao tác
với [bản ghi triển khai](#trace-a-deployment). Bạn cũng có thể
[kiểm tra cùng phạm vi đó trong Console](./console.md#workspace-and-stack-scope).

## Tùy chọn toàn cục {#global-options}

| Tùy chọn / Biến môi trường                | Tác dụng                                               |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON cho máy đọc; tắt spinner và định dạng trang trí   |
| `--version`                               | In ra phiên bản CLI                                    |
| `--help`                                  | Trợ giúp cho từng lệnh                                 |

Các lệnh hỗ trợ `--json` trả về một kết quả `{ "ok": true, "data": ... }`
trên stdout; lỗi sử dụng `{ "ok": false, "error": ... }` trên stderr. Đầu ra cho máy đọc
là một hợp đồng hành động tường minh. Các lệnh không hỗ trợ sẽ từ chối cờ này **trước
khi nạp hoặc thực thi hành động của chúng**, với mã thoát `2`, mã lỗi
`JSON_OUTPUT_UNSUPPORTED` và `outcome: "not-started"`; chúng không thực hiện
thao tác rồi mới báo lỗi về định dạng đầu ra. Điều này cũng áp dụng cho
`OMNITRON_OUTPUT=json`, các lệnh lồng nhau và alias.

Một lệnh đã khai báo JSON nhưng kết thúc mà không trả về kết quả sẽ báo
`JSON_OUTPUT_CONTRACT_VIOLATION` và `outcome: "unknown"`. Thao tác của nó có thể đã
hoàn tất: hãy kiểm tra trạng thái trước khi thử lại. Các lệnh hữu hạn xác thực đầu ra
và xả hết stdout và stderr trước khi thoát, nhờ đó các bản xuất log lớn vẫn nguyên vẹn
khi được pipe sang tiến trình khác. Hãy kiểm tra cả kết quả JSON lẫn mã trạng thái thoát.

## Chỉ mục lệnh {#command-index}

| Nhóm | Lệnh |
| ----- | -------- |
| **Vòng đời daemon** | `up`, `down`, `ping`, `kill` |
| **Cài đặt và thay thế backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Cập nhật runtime cục bộ** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Giám sát cấp OS** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition` |
| **Build & phát hành trên controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Tiếp nhận bản phát hành** | `stack check-release <project> <stack> <id>` |
| **SDK phát triển** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Dự án** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topology** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Vòng đời ứng dụng & watch** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Thông tin & hệ thống** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Giám sát** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Mở rộng quy mô** | `scale` |
| **Chẩn đoán & lưu trữ** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Schema cơ sở dữ liệu** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Từ xa** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery), [Chuẩn bị gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Secrets** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Triển khai** | `deploy [project]`, `deploy build` |
| **Hạ tầng & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipelines** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Sao lưu** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodes** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Truy cập & tệp** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Cơ sở tri thức** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Không gian làm việc topology {#topology-workspace}

`omnitron topology refresh <project> [stack]` thu thập tường minh các khai báo phụ thuộc
khởi động (bootstrap) vào SQLite riêng mà không cần khởi chạy ứng dụng. Lệnh này yêu cầu quyền admin,
sử dụng các tiến trình đọc tách biệt có giới hạn và trả về lỗi theo từng ứng dụng trong khi
vẫn giữ lại metadata thành công gần nhất. Quyền đọc đồ thị vẫn khả dụng cho viewer.
Hãy làm mới sau khi build lại ứng dụng hoặc phụ thuộc; kiểm tra thời gian nguồn/thu thập và
các cảnh báo độ phủ bằng `project topology` hoặc `topology show`.

Sử dụng `omnitron topology refresh <project> <stack> --release <id>` để đọc các
khai báo của một ứng viên đã chuẩn bị cho một stack cục bộ được sở hữu độc lập.
Quản trị viên có thể thu thập chúng trong khi bản phát hành trước đó vẫn đang chạy. Xem
[chuẩn bị bản phát hành cục bộ](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` so sánh chính sách
`capacity` đã khai báo của stack với các replica đã cấu hình, đã sẵn sàng và dự kiến, đồng thời
tùy chọn đưa các phần bổ sung đủ điều kiện vào bản nháp topology.

`omnitron topology show <project> <stack>` đọc vị trí đặt (placement) đã cấu hình, mong muốn và quan sát được.
`export` ghi ra JSON khả chuyển; `draft <project> <stack> <file>` lưu một
bản nháp có bảo vệ phiên bản sửa đổi; `plan` xác thực bản nháp đó; `apply <project> <stack> <plan-id>`
chấp nhận mục tiêu đó. Việc chấp nhận không làm thay đổi cấu hình thực thi hay chạy
migration. Xem [rà soát, phân quyền và giới hạn topology](./topology.md).

## Migration cơ sở dữ liệu {#database-migrations}

`omnitron migrate [status|verify|up|down]` sử dụng `omnitron.migrations.ts` theo
mặc định. `--config` chọn một cấu hình; `--daemon` chọn tường minh
cơ sở dữ liệu của daemon. `up --dry-run` xem trước, `up --to NAME` chọn một tiền tố, và
`down --steps N` hoàn tác một hậu tố. `verify` thoát với mã 2 khi tính toàn vẹn
không xác định hoặc không khớp. Chạy trực tiếp `up` và `down` yêu cầu bản cài đặt độc lập. Đối với thay đổi schema controller theo cụm, hãy sử dụng quy trình schema backend có rà soát. Xem [cấu hình và khôi phục migration](./migrations.md).

## Thay thế backend {#backend-replacement}

`backend status --json` báo cáo xem daemon đang chạy có hỗ trợ thực thi thường trú (resident execution) hay không. `backend upgrade <sealed-dist> --check` xác thực bản ứng viên và artifact khôi phục (rollback). Khi không có `--check`, lệnh này chỉ thay thế một backend ở chế độ thường trú. `backend abort <checkpoint>` hủy bỏ quá trình chuẩn bị trước khi ngừng hoạt động (retirement); `backend recover <checkpoint>` từ chối chiếm quyền của một backend đang chạy không liên quan; lệnh này có thể đối soát một bản kế nhiệm đã được xác minh khi quá trình công bố lựa chọn khởi động bị gián đoạn. Truyền `--check` (`omnitron --json backend recover <checkpoint> --check`) để kiểm tra chỉ đọc đối với một quá trình kích hoạt bị gián đoạn trong khi API backend công khai không khả dụng; `--check` không bao giờ cấp quyền điều khiển, ghi biên nhận hay khởi động backend. Đối với một bản cài đặt người dùng macOS được quản lý mà nguồn chuẩn bị đã khôi phục của nó đã công bố chứng chỉ sẵn sàng rồi thoát dưới trạng thái giữ `unconfirmed`, hãy chạy `omnitron --json backend recover --certified-source --check` để kiểm tra bản ghi đã chứng nhận và `omnitron --json backend recover --certified-source --review <sha256>` để cấp phép tiếp tục cùng bản phát hành mà không kết hợp với đối số checkpoint hoặc các cờ khôi phục khác. Việc truyền `--review` cùng với một checkpoint theo vị trí sẽ bị từ chối để một thao tác kiểm tra không thể vô tình thực thi khôi phục.

`omnitron backend install <sealed-runtime>` sao chép một bản phát hành đã xác minh vào bộ nhớ vĩnh viễn mà không kích hoạt. `omnitron backend installation --json` báo cáo lựa chọn khởi động và quá trình kích hoạt chưa hoàn tất của nó. `omnitron backend select <sha256>` chỉ chọn một bản phát hành đã cài đặt khi cả backend và execution owner đều đã dừng. Các bản cài đặt đang chạy sử dụng `backend upgrade`; lệnh này cam kết lựa chọn sau khi sẵn sàng và bảo toàn bản khôi phục. Trình khởi chạy ổn định là `$OMNITRON_HOME/runtime/bin/omnitron`.

Trình khởi chạy tuân theo CLI đã chọn trong khi vẫn giữ lại bootstrap quản lý riêng biệt cho việc khôi phục. Nếu một bản cập nhật trước đó để lại trình khởi chạy ở một bản phát hành cũ hơn, hãy chạy `omnitron backend launcher --json` với CLI hiện tại. Thao tác này xác minh runtime đã cài đặt được chọn và làm mới trình khởi chạy một cách nguyên tử dưới khóa cài đặt. Lệnh này không chọn một backend khác hay khởi động lại các dịch vụ hoặc ứng dụng, và từ chối một quá trình kích hoạt chưa hoàn tất. Các lệnh gọi trợ giúp và phiên bản thông thường đọc lựa chọn riêng tư mà không lặp lại toàn bộ quy trình tiếp nhận artifact backend; việc khởi động và chuyển đổi backend vẫn xác minh đầy đủ sealed runtime.

Trước khi lên lịch khởi động lại owner, hãy cài đặt bản ứng viên, sau đó chạy CLI của nó đối với thực thể (instance) đó.

```sh
omnitron --json backend select <installed-sha256> --check
```

Kết quả xác định các bản phát hành hiện tại và đề xuất cùng phạm vi di trú (migration); đầu ra JSON của nó cũng báo cáo `directPairRestartProtocol: 1` khi hỗ trợ thay thế nguội trực tiếp A→C và `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) cho các ứng dụng do controller dịch vụ người dùng quản lý cần phân phối lại hoặc kiểm tra biên nhận mới trước khi chuyển đổi owner. Bạn có thể chạy kiểm tra này trong khi các ứng dụng đang trực tuyến. Quá trình chọn lặp lại các kiểm tra dưới khóa cài đặt sau khi backend và owner đã dừng. Một worker được giám sát độc lập với điều phối cụm bị tắt sẽ so sánh toàn bộ sổ đăng ký di trú SQLite của nó ở cả hai bản phát hành. Các controller, worker đã đăng ký và các bản cài đặt không có vai trò được quản lý đã xác minh sẽ so sánh cả hai sổ đăng ký. Các di trú worker bị thay đổi đòi hỏi một quá trình chuyển đổi dữ liệu riêng biệt. Một kiểm tra chọn nguội thành công không xác lập khả năng tương thích với owner đang chạy. Hãy dùng `backend upgrade --check` cho quyết định đó.

Đánh giá backend ấm yêu cầu `backendHandoffReviewProtocol: 1` trên controller và guardian. `backend upgrade <sealed-dist> --check --json` báo cáo controller đã được đánh giá, mã băm (digest) cấu hình và các lần thử sao lưu chính xác. Khi áp dụng chỉ có thể hủy các lần thử thuộc quyền sở hữu đó thông qua các bản sửa đổi nhật ký (journal revision) của chúng. Bản ứng viên vẫn xác thực checkpoint đã đóng băng trước khi ngừng hoạt động; việc đánh giá không công bố chứng chỉ khôi phục. Các kết quả không xác định và các lần thử sao lưu mới sẽ chặn quá trình chuyển đổi. Một lần nâng cấp độc lập thực hiện tiếp nhận mới ngay trong lệnh đó; một lệnh `--check` riêng biệt chỉ là kiểm tra, không phải phê duyệt bền vững. Các kế hoạch fleet và local-sync giữ lại thẩm quyền đã đánh giá của chúng qua các lần gọi.

Đối với các dịch vụ độc lập được hỗ trợ, `omnitron backend guardian prepare <sealed-runtime>` ghi lại một kế hoạch chuyển đổi riêng tư. `omnitron backend guardian apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó trong khi vẫn giữ lại execution owner và các tiến trình ứng dụng. Bản phát hành backend hiện có được khôi phục dưới guardian đã cập nhật.

`omnitron backend schema prepare <sealed-runtime>` đọc cơ sở dữ liệu chính (master database) và lưu một kế hoạch cho các phần bổ sung tương thích đã được xem xét rõ ràng. `omnitron backend schema apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó dưới khóa di trú dùng chung. Sau khi khôi phục (rollback), `prepare <sealed-runtime> --from-plan <applied-plan>` gắn cùng phần mở rộng đã áp dụng đó vào một bản ứng viên đã sửa lỗi, kiểm tra các runtime gốc và lịch sử cơ sở dữ liệu chính xác. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` yêu cầu chính xác kế hoạch đã áp dụng đó cho việc nâng cấp hoặc khôi phục giữa hai bản phát hành được niêm phong (sealed release) của nó. Các cầu nối cũ, định nghĩa bị thay đổi, cơ sở dữ liệu ngoại lai và chuyển đổi lược đồ node cục bộ đều bị từ chối.

**Từ Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` tiếp nhận một lựa chọn nguội sau một phần mở rộng master đã được áp dụng trước đó. Lệnh này kiểm tra biên nhận đã công bố riêng tư, các bản phát hành niêm phong gốc, cơ sở dữ liệu thực tế và toàn bộ lịch sử di trú. Một bản ứng viên sau này phải có cùng cây di trú master và node chính xác như mục tiêu của kế hoạch. Lệnh chỉ kiểm tra cơ sở dữ liệu; nó không áp dụng di trú cũng không phê duyệt phần mở rộng mới. Việc chọn thực tế vẫn yêu cầu backend và owner đã dừng. `--check` cũng thực hiện đánh giá hạ tầng thông thường và có thể từ chối trong khi một thao tác khác vẫn chưa được giải quyết.

Hãy dùng CLI của bản ứng viên cho `backend upgrade --check`. Lệnh này kiểm tra các hợp đồng vòng đời đã khai báo của owner trước khi rút tải (drain) hoặc ủy quyền; một owner không tương thích đòi hỏi một quá trình chuyển đổi owner có kế hoạch. `backend status --json` bao gồm `execution.ownerCapabilities` khi backend báo cáo chúng.

### Khôi phục sau sự cố execution-owner {#recover-after-an-execution-owner-crash}

Việc owner thoát không sạch sẽ có thể để lại các tiến trình ứng dụng đang chạy. Một owner mới không thể tiếp quản các handle tiến trình gốc của chúng, và quá trình khởi động thông thường sẽ từ chối một biên nhận không sạch sẽ trong cùng phiên khởi động máy. Hãy bảo toàn bằng chứng sự cố và chuẩn bị quy trình rút tải (drain) cùng khôi phục riêng cho từng node trước khi dừng các ứng dụng còn sống sót.

Trên macOS với launchd, hoặc Linux với các dịch vụ hệ thống systemd, `omnitron backend owner-reconcile prepare <worker-pids>` niêm phong một kế hoạch khôi phục riêng tư. Cung cấp mọi PID ứng dụng, worker và tiến trình con cháu đã được ghi nhận trước sự cố dưới dạng danh sách phân tách bằng dấu phẩy, bao gồm cả các tiến trình không phải Node. Kế hoạch gắn kết vòng đời tiến trình, phiên khởi động máy chủ, các dịch vụ đã cấu hình, nhật ký controller và biên nhận owner không sạch sẽ. Linux cũng ghi lại các cgroup đã cấu hình; macOS ghi lại miền launchd, phiên khởi động gốc, các tiến trình con cháu được quan sát và các nhóm tiến trình được giữ lại của chúng. Lệnh này chỉ ghi các bản ghi kế hoạch/niêm phong riêng tư; nó không mở SQLite, không dừng dịch vụ hay gửi tín hiệu tới ứng dụng. Các kế hoạch đã thay đổi hoặc kế hoạch cũ chưa được niêm phong đòi hỏi chuẩn bị mới.

Sau quá trình rút tải được phê duyệt riêng, `omnitron backend owner-reconcile acknowledge <absolute-plan>` yêu cầu các định danh owner cũ phải đã chết, cả hai dịch vụ đã cấu hình phải đã dừng, các nhóm sở hữu được quan sát phải trống, mọi vòng đời đã ghi nhận phải kết thúc và các socket thực thi không còn tồn tại trong kernel. Các quan sát không xác định hoặc không đầy đủ, cấu hình, nhật ký, phiên khởi động hoặc kế hoạch bị thay đổi đều khiến việc khôi phục bị từ chối. Chỉ có socket owner cũ đã được chứng minh mới được phép xóa. Biên nhận không sạch sẽ ban đầu được lưu trữ lại; nó không bao giờ bị sửa đổi để giả định một lần tắt máy sạch sẽ.

Trên macOS, bằng chứng này bao gồm các định danh được cung cấp, các tiến trình con cháu được quan sát và các nhóm tiến trình được giữ lại. Người dùng launchd thông thường không có cơ chế cô lập tương đương cgroup: một tiến trình đã tách rời và được gán lại tiến trình cha từ trước mà chưa từng được ghi nhận trong nhóm đó không thể được phát hiện một cách đáng tin cậy. Hãy bao gồm các tiến trình con cháu được ghi nhận độc lập và kiểm tra kỹ quá trình rút tải; không coi một kết quả tìm kiếm tên tiến trình trống là bằng chứng. Tất cả các quan sát gốc bằng `ps`, `launchctl`, `sysctl` và `lsof` đều phải thành công.

Hàng rào khởi động (boot fence) trên macOS sử dụng `kern.bootsessionuuid`, được chia sẻ với quá trình kiểm tra vòng đời tiến trình. Chuỗi văn bản `kern.boottime` trước đây có thể bị trôi trong khi cùng một kernel vẫn tiếp tục chạy; một dấu thời gian bị thay đổi không bao giờ chứng minh được việc đã khởi động lại máy. Một biên nhận cũ bị bẩn cần được đối soát rõ ràng ngay cả khi văn bản của nó khác đi. Một kế hoạch mới sẽ gắn UUID hiện tại trong khi bảo toàn toàn bộ biên nhận gốc và mã băm của nó. Các kế hoạch cũ dựa trên văn bản thời gian khởi động phải được chuẩn bị lại. Các biên nhận cũ thực sự sạch sẽ vẫn đủ điều kiện để khởi động bình thường. Các định danh trình ghi nhật ký (log-writer) cũ hoặc sai định dạng vẫn ở trạng thái chưa xác nhận trong khi PID của chúng còn sống; thông tin chẩn đoán sẽ giải thích sự không chắc chắn này và việc khôi phục chỉ tiếp tục sau khi xác lập được tiến trình gốc đã chết.

Một owner thay thế tương thích chỉ tiêu thụ xác nhận này một lần duy nhất dưới khóa kernel trước khi khởi động các ứng dụng. Linux sử dụng `flock`; macOS sử dụng `lockf` gốc của hệ điều hành. Node giữ lại bộ mô tả tệp (file descriptor) đã khóa sau khi tiến trình trợ giúp thoát; khi tiến trình chết, khóa sẽ tự được giải phóng mà không cần xóa tệp khóa hay tin cậy vào một PID cũ. Một bản ghi tiêu thụ bền vững cũng ngăn việc phát lại (replay) khi quá trình công bố xác nhận cuối cùng bị lỗi. Các bản ghi riêng tư này bảo vệ khỏi các xung đột ngẫu nhiên (race condition) và quá trình khôi phục bị gián đoạn; chúng không phải là chứng thực chống lại một tiến trình khác có cùng UID hệ thống tệp.

Một lần khởi động thất bại đòi hỏi một kế hoạch mới và bằng chứng gốc mới. Một runtime cũ hơn không có hợp đồng khôi phục này chỉ có thể được khôi phục sau khi một bản thay thế đã hoàn tất một lần tắt máy thực sự sạch sẽ. Không cam kết khôi phục về tệp nhị phân cũ một cách vô điều kiện sau một sự cố owner khác. Tính năng tự động tiếp nhận các tiến trình mồ côi (orphan process) chưa được triển khai.

Xem [các yêu cầu, lần chuyển đổi đầu tiên và khôi phục](./backend-handoff.md).

## Cập nhật runtime cục bộ {#local-runtime-updates}

`omnitron runtime` chịu trách nhiệm xác minh artifact native. `omnitron runtime update` quản lý quá trình chuyển đổi đã được xem xét đối với giám sát cục bộ, Console và các stack đã ghi nhận.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron runtime verify <directory>` | Xác minh các tệp đã niêm phong, liên kết, bit thực thi và khả năng tương thích của máy chủ mà không thực thi ứng viên |
| `omnitron runtime update prepare <runtime>` | Cài đặt ứng viên đã xác minh và ghi lại bản cài đặt hiện tại, các lựa chọn stack, hạ tầng và kế hoạch khôi phục |
| `omnitron runtime update apply <digest>` | Kiểm tra lại và áp dụng chính xác kế hoạch SHA-256 đó một lần |
| `omnitron runtime update status [digest]` | Đọc biên nhận bền vững ở chế độ ngoại tuyến. Cung cấp digest cũng sẽ kiểm tra ứng viên đã cài đặt. |
| `omnitron runtime update reconcile <digest>` | Chấp nhận một ứng viên đang phục vụ đã được quan sát đầy đủ mà không dừng, khởi động hoặc phát lại thao tác |
| `omnitron runtime update recover <digest>` | Giải phóng quá trình tiếp nhận bị gián đoạn trước khi tắt, hoặc khôi phục và kiểm tra bản cài đặt trước đó sau quá trình chuyển đổi tiến trình |
| `omnitron runtime update reserve <directory>` | Đăng ký thư mục làm việc build tạm thời dưới khóa dọn dẹp cục bộ trước khi build |
| `omnitron runtime update discard <directory>` | Giải phóng và xóa thư mục làm việc build tạm thời đã đăng ký khi không còn cần thiết |

Đặt `OMNITRON_UPDATE_PROGRESS=1` để phát các sự kiện tiến độ phân tách bằng dấu xuống dòng trên stderr trong quá trình chạy `omnitron --json runtime update`. Đối với phạm vi phát triển không thay đổi trong một bản checkout Omnitron sạch, `pnpm exec xec update local-auto --status` kiểm tra biên nhận hiện tại và `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` xem trước hoặc áp dụng commit đủ điều kiện tiếp theo thông qua `local-sync`.

Để theo dõi tiến độ trong quá trình cập nhật cục bộ, hãy chạy `omnitron runtime update status`. Các agent có thể dùng `omnitron --json runtime update status --journal` để đọc biên nhận ngay cả khi daemon ngừng hoạt động hoặc ứng viên không khả dụng. `receipt.phaseEnteredAt` ghi lại thời điểm đầu tiên trình cập nhật bước vào từng giai đoạn. Để lấy đường dẫn tệp thực thi đã được xác minh, hãy yêu cầu `omnitron --json runtime update status <digest>`.

Chạy Xec từ một bản checkout Omnitron sạch để chuẩn bị bản cập nhật.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Hãy xem xét phạm vi trả về, các điều kiện sẵn sàng và giới hạn khôi phục trước khi áp dụng. `pnpm exec xec update local-sync --review <digest>` thực hiện quá trình chuyển đổi và có thể khởi động lại các ứng dụng được liệt kê. Kiểm tra `pnpm exec xec update local-sync --status` sau khi có phản hồi bị gián đoạn; không lặp lại thao tác không chắc chắn. Nếu ứng viên đã phục vụ trạng thái được xem xét, hãy dùng `pnpm exec xec update local-sync --review <digest> --reconcile`. Quá trình khôi phục sử dụng `pnpm exec xec update local-sync --review <digest> --rollback`. Thư mục cache phải là thư mục riêng tư của người dùng hiện tại. Xec tái sử dụng runtime đã xác minh cho cùng một commit và trình tạo Node native; một bản checkout đã thay đổi yêu cầu một lần chuẩn bị mới. Trong bản checkout phát triển, Xec cũng phát hiện bản build phát hành cục bộ đã hoàn tất cho đúng commit, nền tảng, kiến trúc và phiên bản Node đó. Các byte được xác minh cục bộ trước khi sử dụng mà không cần một lần build khác, bản sao lưu trữ hay yêu cầu CI nào. Một artifact được chọn không hợp lệ sẽ thất bại ở bước xác minh thay vì âm thầm chuyển sang bản build khác. Quá trình chuẩn bị không kích hoạt runtime.

**Từ Omnitron 0.4.13:** quá trình chuẩn bị trên máy chủ lưu giữ bằng chứng hệ thống tệp cục bộ theo tiến trình của đích đã được xác minh. Việc tái sử dụng sẽ kiểm tra danh tính, quyền, quyền sở hữu và thời gian thay đổi của mọi mục mà không cần đọc lại cùng nội dung đó. Một tệp, liên kết hoặc manifest bị thay đổi sẽ làm mất hiệu lực bằng chứng đó; việc khôi phục các byte cũ cũng không thể làm nó có hiệu lực trở lại. Một tiến trình mới hoặc một bản sao riêng biệt sẽ xác minh độc lập. Một đường dẫn đã tuần tự hóa và mã SHA-256 không bao giờ cho phép bỏ qua bước xác minh.

Quá trình đóng gói sao chép tối đa bốn gói độc lập cùng lúc. Quá trình cài đặt flush tối đa 16 tệp thông thường cùng lúc, sau đó đến các thư mục sau các phần tử con của chúng. Mỗi giai đoạn đợi các thao tác I/O đã tiếp nhận hoàn tất trước khi trả về lỗi, và quá trình cài đặt chỉ công bố sau khi bước xác minh và đảm bảo độ bền vững thành công. Các giới hạn này giúp giảm công việc tuần tự mà không làm thay đổi cơ chế tiếp nhận sao lưu, trạng thái đang chạy hoặc rollback.

Trong các bản build kho lưu trữ Omnitron có chứa `1ffcb13c`, `local-stage` trả về biên nhận cài đặt ngay khi runtime đã niêm phong được cài đặt. `local-sync` trả về kế hoạch đã chuẩn bị để xem xét. Một tiến trình riêng biệt sẽ thu hồi thư mục build tạm thời. Hãy giữ nguyên giá trị `OMNITRON_DEV_CACHE` khi kiểm tra quá trình dọn dẹp.

Chạy `pnpm exec xec update local-cleanup --status` để xem từng không gian làm việc đã đăng ký, lần thử xóa gần nhất và bất kỳ lỗi nào, hoặc chạy `pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>` để kiểm tra và loại bỏ các runtime đã cài đặt không còn được tham chiếu trong `$OMNITRON_HOME/runtime/releases/` (bảo vệ 5 phiên bản mới nhất, các cây thư mục mới chạm tới gần đây, và các tham chiếu đang hoạt động/rollback/Docker). Sau khi bị gián đoạn, chạy `pnpm exec xec update local-cleanup` để tiếp tục. Các commit cục bộ sạch sẽ tái sử dụng cây `node_modules` cố định đã được xác minh dưới `.runtime-build.lock`, và các bước kiểm tra dung lượng build tự động phát hiện ổ đĩa ảnh macOS nền tảng (tăng ngưỡng dung lượng tối thiểu 1/64, giới hạn trong khoảng 1–8 GiB, bằng biến `OMNITRON_DEV_CACHE_RESERVE_MIB`). Các lệnh con cập nhật Xec hỗ trợ cũng bao gồm `xec update revalidate`, `xec update reattest`, `xec update deploy` và `xec update host-auto`. Worker kiểm tra danh tính của thư mục và khóa build trước khi xóa. Runtime đã cài đặt và biên nhận cập nhật vẫn khả dụng trong suốt quá trình dọn dẹp.

Quá trình chuẩn bị chỉ đọc đối với các công việc đang chạy. Kế hoạch của nó nêu chính xác các lần thử sao lưu thuộc quyền sở hữu cục bộ mà việc áp dụng bản cập nhật có thể hủy bỏ. Các thao tác khôi phục, kết quả không xác định và các thao tác chưa được xác nhận quyền sở hữu cục bộ vẫn chặn quá trình tiếp nhận; chúng không bao giờ được coi là đã hủy thành công.

Tình trạng sức khỏe của ứng dụng đã chuẩn bị vẫn là ngưỡng chấp nhận tối thiểu xuyên suốt quá trình xác minh cuối cùng. Khi chạy `apply`, tình trạng sức khỏe kém hơn sẽ bị từ chối trước khi tiếp nhận hoặc thay đổi tiến trình; kế hoạch đã xem xét không bị thay thế bằng một đường cơ sở yếu hơn. Riêng sự cải thiện vẫn giữ nguyên digest. Các thay đổi khác, bao gồm thế hệ ứng dụng, cấu hình, vai trò và hạ tầng, vẫn yêu cầu các bước kiểm tra hiện có. Các bản xem trước hạ tầng khởi động nguội xác thực các thế hệ gateway từ bản checkout dự án được giữ lại và gắn nhãn các lần từ chối bằng các mã `issue` định kiểu (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `peer-unverified`, `peer-unhealthy`), nhờ đó một dịch vụ ngang hàng không khỏe mạnh hoặc chưa được xác minh được báo cáo tách biệt với chính gateway. Điều này không làm cho việc luân chuyển worker tương thích với một kế hoạch trước đó. Xem [ranh giới triển khai và kích hoạt](./backend-handoff.md#choose-the-update-mechanism).

Snapshot khởi động lại riêng tư giữ nguyên toàn bộ digest toàn vẹn của nó. Việc so sánh ý định khởi động lại chỉ loại trừ dấu thời gian `loadedAt` của dự án, vì vậy việc nạp lại các định nghĩa giống hệt nhau không làm mất hiệu lực của kế hoạch. Cấu hình, thứ tự khởi chạy, môi trường, các lựa chọn bản phát hành và danh tính chủ sở hữu/kiểm kê vẫn được ràng buộc.

Bước chấp nhận cuối cùng quan sát các vai trò, ứng dụng, sức khỏe, trình theo dõi mã nguồn, định nghĩa khởi chạy được giữ lại, Console và các container native trong một giới hạn thời gian 15 phút duy nhất. Một quan sát khởi động hoặc sẵn sàng đang ở trạng thái chờ tường minh có thể ổn định trong khoảng ngân sách thời gian đó. Ý định bị thay đổi hoặc quyền sở hữu bên ngoài sẽ bị từ chối ngay lập tức. Việc mất dữ liệu đọc hoặc quan sát hết hạn sẽ ghi lại `recovery-required` mà không tự động loại bỏ một ứng viên có thể đang khỏe mạnh. Hãy kiểm tra biên nhận và đối soát trạng thái phục vụ hoàn chỉnh, hoặc yêu cầu khôi phục; cả hai thao tác đều không lặp lại một lần khởi động không chắc chắn.

Một CLI được build với `af43c7e3` báo cáo ngân sách thời gian đã hết hạn trong `details.timeoutMs`. Khi một hệ thống con cung cấp quan sát đang chờ, `details.lastObservation` xác định giai đoạn, lý do và bất kỳ PID nào được báo cáo. Lý do tương tự xuất hiện trong `receipt.error` khi bạn kiểm tra bản cập nhật ở chế độ ngoại tuyến. Một quan sát `console` có thể xác định việc công bố Console đang chờ. Một quan sát `applications` có thể nêu tên ứng dụng đang chờ một thế hệ tiến trình mới.

Việc áp dụng digest đã xem xét trước tiên sẽ ghi lại trạng thái `draining`. Trong các bản build có chứa `d52ccdde`, một kế hoạch có `consolePublication` sẽ cấp phát container nginx mới trong khi Console hiện tại và các ứng dụng vẫn đang phục vụ. ID native, cổng, cấu hình và bản build được gắn vào của nó phải khớp với kế hoạch. Biên nhận ghi lại thời điểm bắt đầu và hoàn tất cấp phát trong `consoleAllocation.target`. Ngay khi Console cũ giải phóng địa chỉ của mình, bộ điều khiển sẽ khởi động chính container đó và đọc dấu bản build của nó qua HTTP. Một phản hồi Docker bị mất sẽ được đối soát dựa trên ID đã ghi lại.

Trên một máy macOS chạy `d52ccdde`, launchd có thể hoàn tất việc dừng dịch vụ trong khi container nginx ban đầu của nó vẫn giữ tên và cổng của Console. Trong trường hợp đó, bản cập nhật báo cáo `The canonical Console belongs to another allocation` và tạm giữ việc khởi động ứng dụng. Lỗi tương tự có thể chặn quá trình khôi phục trên bản build này. Hãy kiểm tra ID ban đầu trong `plan.consolePublication.containerId`, biên nhận cấp phát và bản build được phục vụ qua HTTP trước khi lên lịch khôi phục có sự hỗ trợ của người vận hành. Giữ nguyên container hiện có và cấu hình của nó cho đến khi danh tính đang phục vụ được xác lập.

Trình điều phối được build với `d1068168` xác minh container nào đang giữ tên công khai sau khi tắt dưới sự giám sát. Nó giải phóng phiên bản tiền nhiệm đã xem xét theo đầy đủ Docker ID của phiên bản đó trước khi khởi động bộ điều khiển đã chọn. Nếu Docker làm mất phản hồi, quá trình khôi phục sẽ quan sát ID đó bằng chính biên nhận loại bỏ tương tự. Một container khác đang giữ tên công khai sẽ chặn thao tác này. Việc kiểm tra lại một cấp phát đã sẵn sàng vẫn giữ nguyên thời điểm lần đầu tiên nó chuyển sang trạng thái sẵn sàng.

Khi tiếp nhận, bộ điều khiển tạm dừng các bản sao lưu mới và có thể hủy các lần thử chưa hoàn tất được liệt kê trong kế hoạch. Một lần thử đã hoàn tất sẽ được quan sát mà không phát lại. Sau đó, bộ điều khiển yêu cầu một chứng chỉ khôi phục mới và ý định khởi động lại không thay đổi trước khi dừng bất kỳ tiến trình nào. Một lần thử sao lưu mới hoặc bản sửa đổi đang hoạt động bị thay đổi sẽ yêu cầu một lần xem xét mới. Bộ điều khiển đang phục vụ công bố `runtimeRestartAdmissionProtocol: 1` cho hợp đồng tiếp nhận này.

Việc tạm dừng được duy trì qua quá trình thay thế backend: bộ điều khiển mới đọc cùng biên nhận cập nhật native đó trước khi khôi phục các lịch trình và tiếp nhận các hiệu ứng sao lưu. Các lịch trình đã lưu sẽ tiếp tục chạy sau khi trạng thái `accepted`, `rolled-back` hoặc `aborted` được lưu bền vững, ngay cả khi phản hồi CLI bị mất. Trong khi đang bị giữ, một trình quan sát đơn lẻ theo phạm vi sẽ kiểm tra lại biên nhận sau một giây. Nó không bao giờ xóa các yêu cầu sao lưu không xác định hoặc viết lại lịch trình của người vận hành. `omnitron backup schedules` báo cáo trạng thái tạm dừng; trường JSON `admission` của nó bao gồm digest/giai đoạn cập nhật hoặc lý do `unconfirmed` nếu bằng chứng bị thiếu hoặc không hợp lệ.

Nếu quá trình tiếp nhận thất bại trước khi tắt, bản cập nhật sẽ giải phóng lệnh tạm dừng của chính nó và ghi lại `aborted`; các ứng dụng tiếp tục chạy mà không cần khởi động lại để rollback. Việc mất xác nhận giải phóng sẽ để lại trạng thái `draining` trong biên nhận. Việc khôi phục giai đoạn đó chỉ giải phóng quyền tiếp nhận của cùng kế hoạch đó, mà không dừng hoặc khôi phục các ứng dụng. `omnitron backend status` tiếp tục báo cáo mọi hoạt động và các yếu tố chặn khôi phục.

Backend rollback cũng phải hỗ trợ khởi động stack đã xem xét, trừ khi mọi stack đều đã có bản xem xét bảo toàn hạ tầng được lưu chính xác. Việc cài đặt một ứng viên mới không bổ sung khả năng này cho runtime trước đó. Đối với một bản cài đặt cũ hơn, trước tiên hãy kiểm tra quá trình chuyển đổi chỉ dành cho backend bằng `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Sau khi quá trình chuyển đổi đó được xem xét và kích hoạt, hãy chuẩn bị lại `local-sync`. Bước chỉ dành cho backend sẽ giữ nguyên tiến trình sở hữu và các ứng dụng; kế hoạch cục bộ tiếp theo sẽ bao gồm việc khởi động lại chúng và giữ lại backend đã nâng cấp cho việc rollback tiến trình sở hữu. Xem [chuyển giao backend](./backend-handoff.md) để biết phạm vi và hợp đồng khôi phục của nó.

Các trình xác minh bằng chương trình import `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` hoặc `runtimeDigestRecord` từ `@omnitron-dev/omnitron/runtime-artifact`. `inspectRuntimeArtifact` trả về một hàm kiểm tra `assertUnchanged()` cho một snapshot hệ thống tệp đã được xác minh (`RuntimeArtifact`). Một snapshot bị thay đổi sẽ làm mất hiệu lực bằng chứng; đây không phải là sự ủy quyền lâu dài để thực thi hoặc kích hoạt.

## Truy vết quá trình triển khai {#trace-a-deployment}

Mở **Projects → Deployments** và chọn stack đích. Đối chiếu release ID và bên nhận với thao tác bạn đang theo dõi. Quá trình truyền tải hoàn tất chỉ xác nhận việc đã gửi tới nơi. Hãy kiểm tra trạng thái khởi chạy và sức khỏe của từng generation trước khi đóng cửa sổ.

| Giai đoạn | Lệnh và bằng chứng |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` tạo một định nghĩa Pipeline cho bên phát hành đã chọn cùng các commit dự án và framework được ghim cố định. Hãy rà soát tệp đầu ra của nó trước khi lưu. |
| Kiểm tra | `omnitron pipeline show <id>` đọc một định nghĩa đã lưu, bao gồm cả các giá trị môi trường. Hãy giữ kín đầu ra này. Dùng `omnitron pipeline status <runId>` để xem một lượt thực thi. |
| Xác minh bản sao khôi phục | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` xác minh bản sao PostgreSQL và MinIO đã dừng trên các node đã đăng ký. |
| Diễn tập migration | `omnitron stack prepare-rehearsal <project> <stack> <release>` sử dụng lượt xác minh vật lý. Sau đó `omnitron stack rehearse-migrations <project> <stack> <release>` chạy app registry đã được rà soát trên bản sao riêng tư đó. |
| Kiểm thử hoàn nguyên sau ghi | `omnitron stack plan-recovery <project> <stack> <release>` tạo một định nghĩa gắn với release hoàn nguyên, commit probe và node QA. Bước QA của nó chạy `omnitron pipeline qualify-recovery` với trình xác minh và đầu vào được ghim cố định. |
| Kiểm tra tiếp nhận | `omnitron stack check-release <project> <stack> <release>` báo cáo liệu đích đến có chấp nhận release này hay không. Hãy xem xét các yếu tố chặn trước khi dừng bất kỳ thành phần nào. |

### Khôi phục phản hồi bị mất {#recover-a-lost-reply}

Trước tiên, hãy kiểm tra lượt chạy gốc bằng `omnitron pipeline reconcile <runId>`. Quá trình đối soát sẽ đọc các biên nhận. Chỉ riêng việc thiếu phản hồi không thể cho bạn biết bên nhận đã hành động hay chưa.

- Đối với một release đã chọn, **xác nhận các generation đang chạy** bằng `omnitron stack confirm-start <project> <stack>`. Cung cấp `--release`, digest `--manifest` và `--node-id` gốc. Thao tác này kiểm tra các ứng dụng đang chạy mà không khởi chạy thêm bản sao khác.
- Đối với thao tác dừng hoàn toàn, **xác nhận thao tác gốc** bằng `omnitron stack confirm-stop <project> <stack>`. Đối chiếu `--operation`, `--source-node` và `--source-host` khớp với lần dừng đã được rà soát.
- Đối với bản cập nhật cục bộ bị gián đoạn, `omnitron runtime update resume-apps <digest> <project> <stack>` xem trước các ứng dụng đã bị bỏ qua sau khi một điều kiện tiên quyết thất bại. Hãy xác minh danh sách được đề xuất trước khi cung cấp `--review`.

### Kiểm tra cài đặt bị gián đoạn {#inspect-an-interrupted-installation}

Đối với một giai đoạn thụ động bị gián đoạn, hãy dùng `omnitron fleet rollout inspect-stage-fence <node>` với trình kiểm tra đủ điều kiện. Lệnh quản trị viên Linux tương ứng là `omnitron service inspect-stage-fence`. Hãy lưu giữ kết quả quan sát, đồng thời xác minh host và bằng chứng khởi động lại trước khi sử dụng `omnitron fleet rollout recover-stage-fence` hoặc lệnh cục bộ tương ứng `omnitron service recover-stage-fence`.

`omnitron service recover-installation` xem xét trình cài đặt đã chết và lease của nó. Chỉ thu hồi lease đã được rà soát trên instance đã ghi danh. Bước nội bộ `omnitron fleet retain-bundles` thuộc về quy trình làm việc được quản lý. Hãy lưu giữ biên nhận của nó cùng với lượt chạy.

## Vòng đời daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Khởi động daemon ở chế độ nền. Tự động phát hiện
`omnitron.config.ts` tại thư mục làm việc hiện tại hoặc bất kỳ
thư mục cha nào.

| Tùy chọn                     | Tác dụng                                              |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Đường dẫn tường minh tới `omnitron.config.ts`         |
| `-p, --project <name>`       | Tên dự án ban đầu (mặc định: tự động phát hiện từ CWD) |
| `-f, --foreground`           | Chạy daemon gắn trực tiếp với terminal hoặc trình giám sát |
| `--no-infra`                 | Bỏ qua việc cấp phát hạ tầng Docker                    |
| `--no-watch`                 | Tắt tính năng theo dõi tệp trên toàn daemon           |
| `--master`                   | Lần chạy đầu tiên: cấu hình làm master trong một cluster |
| `--slave [host:port]`        | Lần chạy đầu tiên: cấu hình làm slave; địa chỉ master là tùy chọn |
| `--webapp` / `--no-webapp`   | Bật hoặc tắt việc tự động khởi động giao diện console UI |

Việc khởi động ở chế độ foreground trả quyền điều khiển về cho vòng đời daemon, không phải trình xử lý thoát của CLI. Tiến trình tiếp tục phục vụ RPC sau khi khởi tạo; Titan sẽ xử lý việc tắt tiến trình. Nếu daemon đang chạy sẵn, một lệnh `up --foreground` khác sẽ báo cáo trạng thái đó và thoát ra mà không khởi động controller thứ hai.

### `omnitron down` {#omnitron-down}

Dừng daemon — dừng một cách tuần tự mọi dự án, stack được quản lý và
container hạ tầng thuộc sở hữu của bản cài đặt độc lập này. Hỗ trợ cờ
toàn cục `--json` và trả về mã thoát khác 0 nếu quá trình tắt thất bại hoặc không thể kết nối tới daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Kiểm tra tính khả dụng của công cụ build, năng lực builder đã cấu hình, các tác vụ đang chạy
và đang chờ trong hàng đợi, cũng như hỗ trợ xuất bản lên kho lưu trữ dùng chung. Hỗ trợ `--json` cho các cổng kiểm soát CI hoặc
pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Liệt kê các tác vụ build của controller, có thể tùy chọn giới hạn trong một `[project]` đã đăng ký.
Hỗ trợ `--json` cho các client agent hoặc CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Đọc một tác vụ build đơn lẻ theo ID, bao gồm các cổng kiểm soát, tiến độ và lỗi gần nhất.
Truyền `--follow` để theo dõi các bước chuyển giai đoạn cho đến khi tác vụ hoàn tất; hỗ trợ
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Hủy một tác vụ build đang xếp hàng hoặc đang thực thi theo ID mà không làm gián đoạn các slot do
các dự án khác nắm giữ. Hỗ trợ `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Đọc quyết định tiếp nhận triển khai cho một stack cục bộ hoặc từ xa bằng
cùng phương thức chỉ đọc như hộp thoại triển khai trên Console. Hỗ trợ `--json` và
trả về mã thoát khác 0 nếu bị từ chối.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: xem xét việc khởi động lại ứng dụng trên cùng owner và các container được giữ lại |
| `--add-application <name>` | Dùng kèm `--infrastructure preserve`, xem xét việc thêm một ứng dụng độc lập (không có phụ thuộc khởi động hoặc migration) trên bên nhận có hỗ trợ `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Dùng kèm `--infrastructure preserve` và `--deployment-review`, xem xét việc hoàn nguyên từ một lần mở rộng đơn ứng dụng |
| `--prepared <digest>` | Kiểm tra lại một nguồn thay thế đã chuẩn bị chính xác |
| `--recovery-release <id>` | Xem xét một release hoàn nguyên đủ điều kiện cho các thao tác ghi trên schema đã migrate |
| `--recovery-run <uuid>` | ID lượt chạy đánh giá gốc cho release hoàn nguyên |
| `--recovery-probe <commit>` | Commit Git đầy đủ của probe khôi phục ứng dụng đủ điều kiện |
| `--first-write` | Kiểm tra các ứng dụng được giám sát và điều kiện tiếp nhận ghi lần đầu cho một migration bổ sung |
| `--verify-run <uuid>` | Đọc lại một bản sao vật lý đã đóng gốc trong quá trình kiểm tra ghi lần đầu |

### `omnitron ping` {#omnitron-ping}

Thăm dò xem daemon có phản hồi trên socket của nó hay không. Mã thoát `0` nghĩa là có thể kết nối;
khác 0 nghĩa là daemon đã tắt hoặc không thể truy cập. Hỗ trợ `--json`.

### `omnitron kill` {#omnitron-kill}

Buộc dừng tiến trình daemon cục bộ khi `omnitron down` không phản hồi. Lệnh này
không thực hiện xả ứng dụng tuần tự; hãy kiểm tra các tiến trình đang chạy và biên nhận của owner
sau đó.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Đăng ký các tiến trình của nền tảng với hệ điều hành. Ở chế độ resident,
owner giữ cho các ứng dụng tiếp tục chạy trong khi guardian độc lập giám sát
backend. Ở chế độ coupled, daemon cũng sở hữu các tiến trình ứng dụng, nên
lỗi của nó có thể làm gián đoạn chúng. Giám sát ở cấp hệ điều hành và giám sát ứng dụng có
các trách nhiệm tách biệt.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron service install` | Đăng ký giám sát với hệ điều hành; chế độ resident yêu cầu backend và owner phải đang dừng |
| `omnitron service install --prepare` | Chuẩn bị các định nghĩa dịch vụ owner/backend độc lập mà không dừng các tiến trình |
| `omnitron service install --prepare --owner-runtime <sha256>` | Chuẩn bị một phiên bản owner đã cài đặt tách biệt với guardian/backend đã chọn |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Tài khoản dịch vụ Linux chuyên dụng công bố bản ghi giám sát đã kiểm tra của nó và giữ lại bản ghi tiền nhiệm. |
| `omnitron service system-pair <action>` | Quản trị viên host rà soát, cài đặt hoặc khởi động cặp systemd chuyên dụng. Việc cài đặt và khởi động yêu cầu bản rà soát chính xác. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Đọc cả hai bản xem trước runtime được giữ lại dưới danh tính dịch vụ Linux chuyên dụng. |
| `omnitron service system-transition <operation>` | Giám sát quá trình chuyển đổi cặp systemd đã rà soát (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`); `--recovery-review` cũng chấp nhận mã SHA-256 của một tệp `prepared.json` trước đó khi thay thế một toán tử trực tiếp không tương thích đã bị từ chối. |
| `omnitron service uninstall` | Dừng daemon đang được giám sát và gỡ bỏ dịch vụ |
| `omnitron service status` | Cho biết hệ điều hành có đang giám sát hay không và trạng thái mà nó báo cáo |

Quá trình chuẩn bị mặc định gán cả hai vai trò cho sealed runtime đã chọn. `--owner-runtime`
chọn một owner khác đã được cài đặt và xác minh theo mã SHA-256 đầy đủ của nó. Tệp thực thi
gốc và các năng lực đã khai báo của nó phải đáp ứng backend đã chọn. Hãy cài đặt
với cùng mã băm owner, mã băm backend đã chọn và phạm vi dịch vụ sau khi tắt máy đã được
rà soát. Lặp lại `service install --prepare` trong khi đang dừng để xem xét các vai trò đã cài đặt
khác nhau. Kế hoạch đã lưu vẫn phải thuộc về cùng một instance, thư mục thực thi,
phạm vi và các dịch vụ gốc; môi trường riêng tư đã xác thực của nó được bảo toàn
nguyên vẹn, bao gồm cả các secret không có mặt trong shell hiện tại. Các bản ghi đã lưu không hợp lệ
sẽ bị từ chối chuẩn bị. Quá trình cài đặt duy trì đối khớp vai trò nghiêm ngặt dưới khóa thao tác
runtime và yêu cầu các tiến trình đã dừng cùng các dịch vụ gốc ở trạng thái tĩnh; chỉ riêng việc thiếu PID
là không đủ. Nó không tự động dừng dịch vụ, chọn phương án dự phòng hoặc
nâng cấp năng lực của một owner cũ. Các bản cập nhật chỉ dành cho backend sử dụng `backend upgrade` và giữ nguyên
owner hiện tại.

| Nền tảng | Phạm vi (`--scope user\|system`) | Tệp được ghi |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (mặc định cho master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ resident) |
| Linux | `system` (mặc định cho slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ resident) |

**Cơ chế khởi động lại chỉ kích hoạt khi gặp sự cố (crash-only)**, vì vậy `up` và `down` vẫn giữ nguyên
ý nghĩa ban đầu. Lệnh `omnitron down` tuần tự thoát với mã 0 và giữ nguyên trạng thái tắt;
sự cố sập hoặc tín hiệu `SIGKILL` thoát bất thường và sẽ được khởi động lại
(`KeepAlive={SuccessfulExit:false}` trên launchd, `Restart=on-failure`
trên systemd). Việc cài đặt dịch vụ không làm mất đi tác dụng của lệnh `down`.

Ở chế độ coupled, trình giám sát chạy cùng tệp `daemon-entry.js` mà `omnitron up`
phân nhánh — một luồng mã daemon với hai trình khởi chạy — và điểm vào
đó giữ một cơ chế bảo vệ PID đơn thể, nên cả hai không bao giờ có thể cùng
bind vào một lúc.

## SDK phát triển {#development-sdk}

Từ Omnitron 0.4.9, việc khởi động hoặc khởi động lại một ứng dụng nguồn sẽ làm mới
các ngữ cảnh esbuild hiện có của nó trước khi chạy. Một bản cài đặt gói đã được sửa chữa
sẽ được phân giải lại ngay cả khi các tệp mã nguồn ứng dụng không thay đổi. CLI và RPC
chỉ báo cáo thành công đối với các ứng dụng đã xác nhận đang trực tuyến; hãy kiểm tra lần khởi chạy
thất bại hoặc đang diễn ra trước khi thử lại.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron sdk init` | Chuẩn bị pnpm hook cho workspace của consumer và lockfile phân phối |
| `omnitron sdk dev [checkout]` | Chọn một SDK cục bộ và theo dõi nó; `--stack <name>` bật tính năng làm mới các ứng dụng cục bộ đang được theo dõi; `--reuse-only <digest>` tái sử dụng bản build đã xác minh mà không cần build lại |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Build SDK, khởi động một working tree cục bộ đang dừng trên hạ tầng đã được rà soát và tiếp tục theo dõi. Thêm `--no-watch` để chỉ chạy một lần. |
| `omnitron sdk status [--stack <name>] [--explain]` | Xác minh các import và hiển thị nguồn đang hoạt động. Đối với một stack, so sánh các đầu ra SDK và các generation của owner hiện tại với các biên nhận làm mới đã ghi nhận. `--explain` chạy chẩn đoán ngoại tuyến cho siêu dữ liệu registry cục bộ, revision/tree của checkout, lockfile/inputs, các phiên bản SDK đã phân giải và `previous.identity` (`device-changed-without-uuid`; các biên nhận macOS mới ràng buộc APFS volume UUID + inode) mà không liên hệ với owner (`admission: "not-checked"`). Hỗ trợ cờ toàn cục `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Xác nhận một lần khởi chạy `preserve` mới (hoặc một thay đổi chỉ giới hạn trong `staticCheckoutFiles` đã khai báo) trên một SDK từ registry đã được chấp nhận và không thay đổi mà không chạm tới các stack khác. Chấp nhận đầy đủ ID commit của consumer dạng SHA-1 chữ thường (40 ký tự hex) hoặc SHA-256 (64 ký tự hex) khớp với định dạng đối tượng của repository. |
| `omnitron sdk prepare [checkout] --check` | Kiểm tra xem lựa chọn phát triển tiếp theo có cần một snapshot khôi phục hay không. Bỏ qua `--check` để giữ lại snapshot đó trong khi các consumer đang phục vụ. |
| `omnitron sdk reconcile --stack <name> --check` | Kiểm tra một lần khởi chạy SDK đã ghi nhận đối chiếu với owner. Bỏ qua `--check` để xác nhận một lần khởi chạy đã được ghi nhận tiếp nhận. |
| `omnitron sdk adopt --stack <name> --check` | Khi các consumer đã dừng, rà soát các tệp hiện tại. `--review <digest>` chấp nhận trạng thái đã rà soát và giữ lại lần thử không chắc chắn trước đó trong lịch sử. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Khôi phục hoặc chuẩn bị một quá trình chuyển đổi SDK registry cố định đã được rà soát cùng với các artifact rollback tường minh (xác minh đầy đủ ID đối tượng consumer SHA-1/SHA-256; trong lần chuyển đổi đầu tiên khi chưa có biên nhận SDK trước đó, có thể giữ lại chính xác một bản vá `@omnitron-dev/prism` đã commit để rollback dưới `plan.before.rollbackPatch`; đặt `OMNITRON_SDK_INSPECTION_PNPM` thành đường dẫn tuyệt đối tới tệp thực thi pnpm khi kiểm tra một dự án cục bộ ngang hàng đang ghim phiên bản pnpm khác) |
| `omnitron sdk vendored` | Khôi phục các bản lưu trữ SDK đã commit và xác minh tính toàn vẹn lockfile, các tệp đã cài đặt và các gói bắc cầu của chúng |
| `omnitron sdk recover [--stack <name>]` | Khôi phục các byte SDK đã giữ lại và các ràng buộc phụ thuộc mà không cần build lại hay cài đặt lại |

Mỗi lệnh đều chấp nhận `--project-dir <path>`. Lựa chọn của nhà phát triển mang tính cục bộ trên máy.
Trình theo dõi chạy ở tiến trình tiền cảnh của `sdk dev`; việc lưu lựa chọn không
tạo ra một trình theo dõi chạy nền. Hãy giữ lệnh đó tiếp tục chạy hoặc khởi động lại nó sau khi thoát.

`recover` yêu cầu một quá trình chuyển đổi đã được giữ lại với quyền sở hữu tệp đã xác minh và các ứng dụng
nguồn đã dừng. Với `--stack`, lệnh cũng kiểm tra stack cục bộ được chỉ định tên. Lệnh
từ chối ghi đè các chỉnh sửa không liên quan hoặc các đầu ra mà quyền sở hữu của chúng chưa được ghi nhận
trước khi một quá trình build hoặc cài đặt bị gián đoạn. Quá trình khôi phục phục hồi các byte và các ràng buộc;
nó không khởi động lại ứng dụng hoặc chứng nhận trạng thái sẵn sàng của chúng. Hãy kiểm tra `sdk status`
và trạng thái stack đã rà soát trước khi tiếp tục công việc.

Từ Omnitron 0.4.9, `sdk status` cũng xác minh các đầu vào build Turbo hiện tại,
producer Node gốc và các digest đầu ra. Lệnh chỉ báo cáo bản build là mới nhất
khi chúng khớp với checkpoint build đã lưu. Các thay đổi về mã nguồn hoặc phần phụ thuộc, một
bản build chưa hoàn tất hoặc một checkpoint cũ hơn sẽ yêu cầu chạy `sdk dev` để build lại; việc kiểm tra
không bao giờ cài đặt, build hay khởi động lại ứng dụng.

Đối với một stack đang chạy bản cài đặt SDK từ registry đã được xác nhận, `sdk status --stack`
cũng xác minh các generation ứng dụng mới được tạo ra bởi một chuỗi các bản cập nhật runtime
`local-sync` đã được chấp nhận (sử dụng baseline `registrySdk` chỉ đọc
được đính kèm bởi `runtime update prepare` khi một `registeredPath` được liên kết phân giải tới
`root` vật lý của nó và các generation đang phục vụ, owner ID, stop ID đã giữ lại và
danh mục kiểm kê khớp nhau qua các bước prepare, admit, restore và accept). `registrySdk` chỉ là
bằng chứng baseline cho `sdk status --stack` — nó không bao giờ làm biến đổi biên nhận cài đặt
hoặc cấp phép cho việc lựa chọn, khôi phục, đối soát hay di chuyển SDK, và
không thể được cấp bởi một kế hoạch bị hủy bỏ, rollback, thao tác dừng/khởi động thông thường,
`preservationRenewal` hoặc một checkout đã thay đổi. Trong quá trình giữ lại SDK, các dòng tiến trình
báo cáo số lượng tệp thông thường đã hoàn thành, liên kết tượng trưng và MiB logic tối đa
mỗi 2 giây một lần (và một lần tại bước `verify`).

Việc theo dõi SDK sử dụng Xec Loader để quan sát hệ thống tệp. Từ Omnitron 0.4.9, các thư mục được theo dõi và các tệp dùng chung tuân theo đồ thị tác vụ Turbo; các đầu vào Turbo quyết định liệu một thay đổi có yêu cầu build lại hay không. Hãy khai báo các đầu vào build trong Turbo, bao gồm các generator và cấu hình dùng chung. Các thư mục gốc theo dõi không được hỗ trợ hoặc không có giới hạn sẽ phát sinh lỗi tường minh. Các thao tác lưu nguyên tử được phát hiện, các thay đổi được gộp lại, và các chỉnh sửa thực hiện trong lúc đang build sẽ được xử lý sau đó. Đầu ra được tạo sinh và các phần phụ thuộc đã cài đặt không kích hoạt vòng lặp build lại. Việc hủy bỏ sẽ đóng các trình theo dõi và chờ bản build đang chạy ổn định.
Xem [phát triển SDK cục bộ và triển khai qua registry](./releases.md#local-sdk-development-and-registry-deployments).

## Quản lý dự án {#project-management}

Một *project* (dự án) là một repository chứa nhiều stack được đặt tên. Chỉ cần đăng ký repository
một lần; các cấu hình ở thư mục con sẽ đóng góp các stack cho owner đó. Xem
[dự án và stack](./projects.md) để biết cách kết hợp và hợp nhất an toàn.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron project add <name> <path>` | Đăng ký một repository một lần |
| `omnitron project configuration list <project>` | Liệt kê các nguồn cấu hình thuộc sở hữu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Nhập toàn bộ các stack nguồn; tùy chọn `--registration` giữ lại namespace cũ hơn |
| `omnitron project configuration detach <project> <name>` | Khôi phục một nguồn đã nhập thành đăng ký độc lập mà không khởi động lại ứng dụng |
| `omnitron project topology` (dự án tùy chọn, `--stack <name>`) | Các phần phụ thuộc đã cấu hình và cảnh báo phạm vi bao phủ; hỗ trợ cờ toàn cục `--json` |
| `omnitron project list` (bí danh `proj list`) | Liệt kê các dự án đã đăng ký |
| `omnitron project remove <name>` | Hủy đăng ký (không xóa tệp) |
| `omnitron project scan` | Quét các bootstrap của ứng dụng và báo cáo các yêu cầu hạ tầng của chúng |

Bí danh: `omnitron proj` hoạt động tương tự như `omnitron project`.

## Quản lý stack {#stack-management}

Một *stack* là một môi trường được đặt tên trong dự án (các giá trị phổ biến: `dev`, `staging`, `prod`). Các stack giới hạn phạm vi triển khai và hạ tầng cho một tập con các ứng dụng của dự án.

| Lệnh | Tác dụng |
| --- | --- |
| `omnitron stack list [-p project]` (bí danh `stacks list`) | Liệt kê tất cả các stack trên mọi dự án (lọc bằng `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tạo một stack mới (`-t, --type local\|remote\|cluster`, mặc định `local`; `-a, --apps` danh sách tên phân tách bằng dấu phẩy hoặc `all`, mặc định `all`) |
| `omnitron stack delete <project> <stack>` | Xóa một stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Trạng thái từng ứng dụng trong stack (và tùy chọn chờ xác nhận triển khai từ xa) |
| `omnitron stack progress <project> [stack]` | Quan sát truyền tải từ xa mới nhất theo từng stack, node và ứng dụng, bao gồm ID thao tác và ID bản phát hành (nếu có) |
| `omnitron stack diagnose <project> <stack>` | Kiểm tra điều kiện tiên quyết ở chế độ chỉ đọc và các thay đổi dự kiến trước khi khởi chạy |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Xem trước hoặc xác nhận bởi quản trị viên đối với [các quan sát container được bảo toàn](#revalidate-local) (`--checkout-restart` làm cầu nối cho backend cục bộ trước đó vốn có từ trước khi có cơ chế khôi phục khởi động lại gateway của checkout). Giữ nguyên trạng thái đang dừng hoặc đang chạy của các ứng dụng như hiện tại. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Xem trước hoặc xác nhận bởi quản trị viên đối với thao tác [tải lại mô-đun Lua của gateway cục bộ](#reload-local-gateway) trên một stack working-tree cục bộ đang chạy có các container được bảo toàn (`--revalidate` kiểm tra sau khi Docker khởi động lại). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Xem xét thay đổi gateway cục bộ sau khi khởi động nguội mà không khởi chạy ứng dụng.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Tải bản phát hành còn thiếu từ kho lưu trữ đã cấu hình, kiểm tra điều kiện chấp nhận của đích đến và chuẩn bị sẵn các tệp lưu trữ trên stack cục bộ hoặc từ xa |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Khởi chạy stack. Một bản phát hành được chỉ định tường minh sẽ trở thành lựa chọn cục bộ bền vững. Các lần khởi chạy sau sẽ tái sử dụng lựa chọn này. Khi dùng với `--infrastructure preserve`, `--add-application` / `--return-expansion` sẽ áp dụng hoặc đảo ngược việc mở rộng một ứng dụng đơn lẻ. |
| `omnitron stack start <project> <stack> --working-tree` | Khởi chạy một stack cục bộ đã dừng từ mã nguồn đã đăng ký và xóa lựa chọn bản phát hành của nó. Các stack chỉ chạy theo bản phát hành sẽ từ chối tùy chọn này. |
| `omnitron stack resume <project> <stack>` | Tiếp tục chạy bản phát hành được giữ lại trên các node trong một lần dừng cụm đã được xác nhận. Các kết quả một phần hoặc chưa được xác nhận sẽ thoát với mã khác 0. Kiểm tra từng node trong đầu ra `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Kiểm tra mọi đích đến bằng `--dry-run`. Mặc định sẽ dừng cả ứng dụng và container, giữ lại các volume. Thêm `--keep-infrastructure` để dừng ứng dụng trong khi vẫn bảo toàn các container và quyền sở hữu. Sử dụng cùng một chế độ và mã digest đó để thực thi. |
| `omnitron stack runtime <project> <stack>` | Hiển thị chi tiết runtime (các container, cổng) |

Việc dừng bảo trì chỉ dành cho ứng dụng cũng vô hiệu hóa cơ chế tự động khôi phục ứng dụng và bảo toàn bản phát hành đã chọn. Việc khởi động lại backend hoặc chủ sở hữu sẽ không tự khởi chạy lại ứng dụng; hãy dùng lệnh `stack start` tường minh. Cả hai chế độ dừng đều dùng chung quyền hạn, quy trình xem xét, rào chắn thực thi và biên nhận trên từng node. Một node từ xa cũ không thể xác nhận việc giữ lại sẽ chặn quá trình chuẩn bị thay vì nhận phương án dự phòng mang tính hủy dữ liệu. Xem thêm [dừng stack đã xác nhận](./projects.md#confirmed-stack-stops).

### Sau khi khởi động lại Docker cục bộ {#revalidate-local}

Nếu chính các container đó khỏe mạnh trở lại nhưng thế hệ (generation) quan sát được của chúng đã thay đổi, quản trị viên có thể xem xét bằng chứng trên backend đang chạy. Điều này đòi hỏi một stack cục bộ đã đăng ký tự sở hữu hạ tầng của mình, một phần cấp phát được giữ lại và một phê duyệt khởi chạy bảo toàn hiện có.

```bash
omnitron --json stack revalidate sample dev
```

So sánh dự án, stack, các ID container và những thay đổi trong bản xem trước. Kiểm tra `data.launch` trước khi quyết định có xác nhận hay không.

| Điều gì đã thay đổi? | `data.launch` | Tác dụng của việc xác nhận |
| --- | --- | --- |
| Phê duyệt vẫn khớp | `unchanged` | Phê duyệt khởi chạy đã lưu vẫn còn hiệu lực. |
| Chỉ khác biệt ở quan sát gốc (native observation) | `renew` | Omnitron gia hạn phê duyệt dựa trên quan sát đó. |
| Không thể tái lập lần khởi chạy trước đó từ bằng chứng mới | `separate-review-required` | Hệ thống giám sát nhận quan sát mới. Phê duyệt khởi chạy đã lưu giữ nguyên không đổi. |

Nếu quá trình khởi chạy cần được xem xét riêng, hãy kiểm tra bằng
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Để xác nhận, hãy truyền chính xác `data.digest` vào
`omnitron stack revalidate sample dev --review <digest>`. Thao tác này sẽ kiểm tra lại các container. Một container thay thế hoặc chủ sở hữu, cấu hình hay liên kết ingress bị thay đổi sẽ chặn việc xác nhận. Cả hai bước đều không khởi chạy ứng dụng, không cấp phát container, không chọn bản phát hành và không chạy migration.

### Tải lại mô-đun Lua của gateway cục bộ {#reload-local-gateway}

Trên một stack working-tree cục bộ đang chạy, được sở hữu độc lập và có container gateway được bảo toàn, quản trị viên có thể xem xét và tải lại một tệp `lua/*.lua` hiện có duy nhất (quyền `0644`) đã thay đổi giữa hai commit Git 40 ký tự phân biệt mà không cần dừng ứng dụng hoặc thay thế container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Chế độ xem trước đọc cả hai commit từ các đối tượng Git cục bộ, xác minh rằng HEAD, Git index và các tệp đang được gắn trực tiếp khớp với `--to`, kiểm tra tính hợp lệ của bốn điểm gắn gateway chỉ đọc (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`), rồi trả về `operation: "reload"` (hoặc `"adopt"` khi một lần tải lại đã xác nhận trước đó chỉ đang chờ bộ giám sát đối soát) cùng với một `digest` SHA-256 dài 64 ký tự. Xác nhận bằng `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Thao tác tải lại sẽ kiểm thử cấu hình OpenResty, ghi lại một biên nhận ý định riêng tư tại `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, gửi một tín hiệu `HUP`, chờ các worker thay thế dưới cùng tiến trình master và chỉ gia hạn phê duyệt khởi chạy đã lưu khi `launch` là `renew`. Nếu xác nhận phản hồi RPC bị mất trong quá trình xác nhận, CLI sẽ thoát với mã khác 0 cùng `outcome: "unknown"` và không tự động thử lại; hãy kiểm tra stack và xem trước lại trước khi thực hiện hành động khác.

Đối với một stack cục bộ đã tắt, hãy dùng `--retained-stop <uuid>` cùng với lần dừng `--keep-infrastructure` đã hoàn tất hiện tại (một lần dừng gateway nguội khi không có bộ giám sát hạ tầng nào đang chạy sẽ đặt `coldGateway: true` trong `stack stop --keep-infrastructure --dry-run` và yêu cầu xác nhận kiểm kê độc lập cùng một `--review <digest>` tường minh, đồng thời ghi nhận `retainedGatewaySha256`). `--revalidate` và `--retained-stop` loại trừ lẫn nhau, và `--retained-stop` phải là một UUID v4 chữ thường. Hãy kiểm tra mọi ID container được giữ lại, thời gian khởi động và mã băm Lua. Giữ nguyên các commit và UUID của lần dừng khi thêm `--review <digest>`. Cả bước xem trước và xác nhận đều báo cáo `savedStart: null` và `launch: "separate-review-required"`. Các ứng dụng vẫn ở trạng thái dừng. Biên nhận gateway không cấp quyền cho SDK, bản sao lưu hay migration cơ sở dữ liệu.

### Khởi động lại với hạ tầng được bảo toàn {#restart-with-preserved-infrastructure}

Đối với một bản phát hành được giữ lại, hãy kiểm tra lần khởi chạy bảo toàn trước khi thực thi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Sau lần dừng đã được xem xét, hãy sử dụng mã digest được trả về cho đúng lần khởi chạy đó:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Khởi chạy bảo toàn sẽ kiểm tra lại điều kiện chấp nhận bản phát hành và bằng chứng hạ tầng gốc. Quá trình này bỏ qua việc cấp phát, thiết lập, migration, tải lên tệp tĩnh và cấp phát môi trường; bất kỳ sự không khớp nào đều sẽ từ chối khởi chạy. Sự thay đổi về runtime hoặc đường dẫn cài đặt có thể làm mất hiệu lực mã digest trước đó, đòi hỏi phải xem xét lại từ đầu.

`stack stop --keep-infrastructure` chọn chính sách bảo toàn một cách bền vững. Một lệnh khởi chạy thông thường hoặc tự động khởi chạy không thể âm thầm thay thế nó bằng cơ chế đối soát. Tùy chọn `--infrastructure reconcile` tường minh là một thao tác cấp phát, thiết lập và migration được xem xét riêng biệt. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership) để biết ranh giới trách nhiệm.

Trước lần khởi chạy đầu tiên hoặc sau khi thay đổi môi trường:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Báo cáo tương tự cũng xuất hiện trong **Stacks → Diagnose** trên Console. Đầu ra JSON bao gồm `checkedAt`, `durationMs`, `status`, các mục `checks` có cấu trúc và phạm vi `deferred` được liệt kê rõ ràng. Mã thoát `0` có nghĩa là các kiểm tra điều kiện tiên quyết đã đạt, có thể kèm theo việc tạo mới/tải xuống dự kiến; `1` có nghĩa là đã phát hiện yếu tố cản trở; `2` có nghĩa là bằng chứng chưa đầy đủ hoặc yêu cầu thất bại. Việc kiểm tra điều kiện tiên quyết thành công không chứng thực cho quá trình migration cơ sở dữ liệu hay khởi chạy ứng dụng. Không có thao tác cấp phát hay migration nào được thực hiện.

Các kiểm tra Docker cục bộ bao gồm quyền sở hữu container đã khai báo, thay đổi đặc tả, tình trạng hoạt động (health), tính khả dụng của image và named volume, bind mount và xung đột cổng trên máy chủ. Các kiểm tra máy chủ đích từ xa vẫn được đánh dấu rõ là chưa đầy đủ; `infra inspect` và `node check` cung cấp bằng chứng bổ sung. Cấu hình dự án là cấu hình mà daemon đã nạp; hãy nạp lại nó sau khi chỉnh sửa các tệp cấu hình dự án.

### Di chuyển một stack đã dừng sang node đã được xem xét {#move-a-stopped-stack}

| Lệnh | Nội dung thiết lập |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Thu thập các khai báo triển khai khả chuyển trên máy build đủ điều kiện. |
| `omnitron stack review-host-bindings <project> <stack>` | Đọc cấu hình máy chủ công khai và các mã digest của unit cho bản phát hành và bên nhận. |
| `omnitron host-config attest <profile>` và `omnitron host-config receive <ticket>` | Chứng thực một cấu hình riêng tư đã cài đặt và cấp quyền cài đặt thụ động ngắn hạn trên bên nhận Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Cài đặt các cấu hình máy chủ đã được xem xét bằng ticket của bên nhận. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Kiểm tra các địa chỉ phụ Monero mainnet đã cấp đối chiếu với một ví bằng các dấu vân tay có salt đọc từ đầu vào chuẩn. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Xem xét bản phát hành và bên nhận của một stack đã dừng. Việc truyền mã digest trả về vào `--review` sẽ ghi nhận vị trí đặt đó (xác nhận khởi chạy bằng `stack confirm-start --journal-run <ids...>`). |

Quyết định vị trí đặt xác định đích đến. Hãy xác minh tình trạng runtime và dữ liệu ứng dụng sau khi khởi chạy. [Vòng đời bản phát hành](./releases.md)

## Vòng đời ứng dụng {#app-lifecycle}

`omnitron watch` điều khiển việc theo dõi mã nguồn cho một ứng dụng. Dùng `omnitron watch status <app>` để kiểm tra thông tin đăng ký của ứng dụng (in ra `Source build <state> · attempt <N> · accepted <N|none>` khi có), `omnitron watch suspend <app>` để tạm giữ trong khi tiến trình đang chạy, và `omnitron watch resume <app> <receipt>` để khôi phục đăng ký đó cho các thay đổi trong tương lai.

Các lệnh này nhận đối số `[app]`. Nếu không truyền tên ứng dụng, chúng sẽ
tác động lên **tất cả** các ứng dụng đang được quản lý.

`start`, `stop` và `restart` chỉ xuất kết quả dạng văn bản và sẽ từ chối `--json` cùng
`OMNITRON_OUTPUT=json` trước khi bắt đầu hành động. Hãy dùng `omnitron list --json`
để quan sát trạng thái ứng dụng kết quả ở dạng có cấu trúc.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron start [app]` | Khởi động một ứng dụng theo tên thông qua daemon đang chạy. Lệnh start trên toàn fleet cũng có thể khởi động một daemon đang dừng. |
| `omnitron stop [app] [-f]` | Dừng các ứng dụng đã chọn. Truyền `--force` để yêu cầu dừng cưỡng bức. |
| `omnitron restart [app]` | Dừng + khởi động lại |
| `omnitron reload [app]` | Tải lại tuần tự các tiến trình con được giám sát cho một ứng dụng bootstrap theo tên, dừng lại ngay khi có tiến trình con đầu tiên gặp lỗi, thay đổi định danh hoặc quá thời gian kiểm tra sức khỏe 30 giây. Các ứng dụng classic sẽ khởi động lại. Lệnh hàng loạt hiện tại thực hiện khởi động lại toàn bộ. |

Hãy dùng tên ứng dụng đầy đủ như `omnitron start project/test/api` hoặc `omnitron stop project/test/api` để giới hạn yêu cầu vào một nhóm tiến trình. Một ứng dụng đã tồn tại sẽ dùng định nghĩa khởi chạy đã đăng ký của nó, kể cả sau khi tải lại dự án. Một tên ngắn dùng chung bởi hai stack sẽ yêu cầu người vận hành chọn tên đầy đủ. Khi thiếu handle đã đăng ký, `start` và `restart` sẽ chấp nhận khai báo từ dự án và stack tương ứng. Nếu một lệnh start theo tên không thể kết nối tới daemon, nó sẽ thoát với lỗi. Việc khởi động daemon bằng `omnitron up` cũng có thể khởi động các stack đã cấu hình của nó. Dùng `omnitron stop all` để nhắm tới mọi ứng dụng đang được quản lý. Các thao tác này yêu cầu một daemon đang phản hồi. Luôn xác nhận trạng thái ứng dụng quan sát được bằng `omnitron list --json` sau khi nhận thông báo daemon không khả dụng hoặc mất kết nối thay vì thử lại một cách mù quáng. Dùng `omnitron down` để tắt daemon một cách tường minh.

Một lệnh `stop` theo tên chỉ điều khiển nhóm tiến trình hiện tại; nó **không** lưu bền vững
một ngoại lệ cho ứng dụng trong một stack đang bật. Một lần khởi động stack sau đó hoặc quá trình khôi phục khi khởi động lại hệ thống
có thể khởi động lại ứng dụng đó. Không dùng biên nhận dừng thành công như một
bảo đảm rằng cổng (port) hoặc định danh workload vẫn sẵn sàng cho tiến trình thay thế.
`stack stop` ghi lại ý định bền vững cho **toàn bộ stack**; nó không thay thế
cho việc loại trừ một ứng dụng trong khi các ứng dụng cùng cấp vẫn đang hoạt động.
[Hợp đồng owner có phạm vi](./backend-handoff.md#owner-compatibility) cung cấp
rào chắn ở tầng thấp hơn, nhưng vòng đời công khai theo từng ứng dụng hiện chưa cung cấp
bảo đảm đó.

## Thông tin {#information}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron list` (bí danh `ls`) | Một hàng cho mỗi ứng dụng, sau đó một hàng cho mỗi tiến trình trong topology |
| `omnitron status` | Tổng quan toàn daemon (ứng dụng, thời gian hoạt động, leader, hạ tầng) |
| `omnitron config [--json]` | In ra cấu hình hệ sinh thái đã phân giải |
| `omnitron init [--force]` | Tạo một bản khởi tạo mẫu trong thư mục hiện tại. Việc ghi đè cấu hình hiện có yêu cầu xác nhận hoặc chỉ định tường minh `--force`. |
| `omnitron init --existing --check` | Xem trước các khai báo framework và cấu hình cho một package hoặc workspace hiện có. |
| `omnitron init --existing` | Tạo một cấu hình ứng dụng và stack trống để đăng ký. |

Việc hủy lời nhắc ghi đè bằng Ctrl+C sẽ giữ nguyên cấu hình hiện có và thoát với mã trạng thái `130`. Việc thay thế không tương tác yêu cầu `--force`. Từ Omnitron 0.4.15, `--automation`, `--database` và `--service` chọn các năng lực độc lập cho một [khởi tạo dự án](./projects.md#choose-a-project) mới. Đối với các workspace hiện có, hãy làm theo [hướng dẫn đăng ký](./projects.md#bring-an-existing-project).

**Cách đọc các hàng con của `omnitron list`.** Mỗi hàng thụt lề là
một mục trong topology tiến trình của ứng dụng, và hai cột của nó cho biết
những thông tin mà một con số đơn lẻ không thể thể hiện hết.

Một mục pool — mục khai báo `instances > 1` — chạy nhiều
tiến trình và hàng đó in ra một trong các pid của chúng, đồng thời nó cũng in
số lượng worker đang chạy thực tế: `transform (worker) ×2`. Khi số lượng đó bị
lệch so với khai báo trong topology, nó được hiển thị là `×1/2` bằng màu
vàng; `doctor` cũng báo cáo sự sai lệch tương tự như một phát hiện (finding).

`RST` hiển thị `-`, chứ không phải `0`, khi không có gì đếm số lần khởi động lại của hàng đó.
Supervisor giữ bộ đếm khởi động lại cho từng tiến trình con, và một pool không phải là một
tiến trình con của supervisor, nên đối với hàng pool, câu trả lời chính xác là nó
không được theo dõi. Hiển thị `0` sẽ khiến "chưa từng khởi động lại" và "không được đếm"
trông giống hệt nhau.

`UPTIME` là thời gian hoạt động của tiến trình có pid được in trên hàng đó —
không phải của toàn ứng dụng. Một tiến trình con vừa khởi động lại một giờ trước thuộc một ứng dụng
đã chạy được một tuần sẽ hiển thị một giờ.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Lệnh này sử dụng cùng các bộ thu thập giới hạn (bounded collectors) như mục **System** trên Console. Một node được chỉ định tên sẽ được truy vấn qua mesh đã xác thực. JSON bao gồm mục tiêu, thời gian thu thập, mức độ đầy đủ và snapshot hoàn chỉnh. Kiểm tra `snapshot.unanswered` để xem lỗi của từng bộ thu thập. Mã thoát 1 cho biết dữ liệu đọc không khả dụng, đã cũ hoặc không đầy đủ, hoặc đồng hồ máy chủ chạy nhanh hơn quá nhiều. JSON vẫn chứa mọi số đo đã thu thập thành công.

Một lệnh khởi động stack cũng xuất kết quả của nó ở dạng JSON. `outcome: "confirmed"` yêu cầu stack đang chạy, mọi ứng dụng được báo cáo đều trực tuyến và không thiếu hạ tầng hay node nào. Phản hồi một phần sẽ bao gồm các tài nguyên bị ảnh hưởng và đặt mã thoát là 1. Lỗi hết thời gian truyền tải (transport timeout) khiến kết quả ở trạng thái chưa được xác nhận. Hãy kiểm tra stack và lịch sử triển khai trước khi gửi lại yêu cầu.

## Giám sát {#monitoring}

Chế độ thường trú (resident mode) sử dụng các dịch vụ owner và backend guardian độc lập. Xem [thay thế backend](./backend-handoff.md#independent-os-supervision) để biết về việc chuẩn bị, khôi phục sau sự cố, phạm vi hệ thống và ranh giới lỗi của owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Theo dõi log ở phần cuối. Bỏ qua `[app]` để đọc log của chính daemon.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `-f, --follow` | Truyền trực tiếp (stream) các bản ghi mới |
| `-n, --lines <N>` | Hiển thị N bản ghi gần nhất (mặc định `50`) |
| `-l, --level <lvl>` | Mức độ nghiêm trọng tối thiểu trong các mức `trace`, `debug`, `info`, `warn`, `error` hoặc `fatal`. Dùng `unknown` hoặc mức do ứng dụng định nghĩa để khớp chính xác. |
| `-g, --grep <pattern>` | Lọc theo biểu thức chính quy trên nội dung thông điệp |
| `--file` | Đọc từ các tệp log (tự động dự phòng khi daemon ngoại tuyến) |
| `--node <name-or-id>` | Đọc các bản ghi đã sao chép từ một node từ xa đã đăng ký; không bao giờ quay về đọc tệp cục bộ |

Sử dụng handle đầy đủ của ứng dụng để chẩn đoán trên môi trường production:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` phân giải tên node hoặc tiền tố ID duy nhất thông qua registry và sử dụng
cùng hợp đồng `OmnitronLogs.streamLogs` như Console. `--node` và `--file`
loại trừ lẫn nhau. Bỏ qua `--node` để đọc trên máy cục bộ. Đầu ra JSON ghi nhận
nguồn và node; kết quả rỗng không chứng minh rằng không có yêu cầu nào xảy ra.

### `omnitron monit` {#omnitron-monit}

Bảng điều khiển tương tác trên terminal hiển thị trạng thái trực tiếp theo từng tiến trình, CPU, bộ nhớ RSS
và số lần khởi động lại. Nhấn `q` để thoát; từ chối `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Báo cáo sức khỏe tổng hợp của daemon và ứng dụng từ các chỉ báo `titan-health`.
Bỏ qua `[app]` để xem tóm tắt toàn bộ daemon; hỗ trợ `--json` và thoát với mã khác 0
khi trạng thái tổng thể bị suy giảm (degraded) hoặc không khỏe mạnh (unhealthy).

### `omnitron metrics [app]` {#omnitron-metrics-app}

Ảnh chụp tức thời (snapshot) của CPU, bộ nhớ, độ trễ, bộ đếm RPC hiện tại và xác nhận lưu trữ
metrics (`storage.status`). Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--local-postgres-waits` | Kiểm tra tổng hợp thời gian chờ (waits), bộ đếm bảng, `databaseBytes` của toàn cơ sở dữ liệu, kích thước các relation (`metrics_samples`, `logs`, `sync_ingested`) và kích thước/số lần quét chỉ mục của `metrics_samples` bằng hồ sơ PostgreSQL của control-plane cục bộ |

### `omnitron telemetry reset` {#telemetry-reset}

Quản trị viên có thể đặt lại riêng biệt metrics và log vận hành trong CLI hoặc trên Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Quản trị viên có thể xem trước kích thước của lịch sử đã chọn bằng `--dry-run` (mặc định). `--scope` chấp nhận `metrics`, `logs` hoặc `both`. `--review` và `--receipt` yêu cầu một UUID v4 viết thường và không thể kết hợp với nhau hoặc với `--dry-run`; các cờ `--scope`, `--review` hoặc `--receipt` trùng lặp và các đối số vị trí dư thừa sẽ bị từ chối. Thao tác đặt lại sẽ xóa vĩnh viễn lịch sử đó cho tất cả ứng dụng trong cơ sở dữ liệu PostgreSQL của controller (`public.metrics_samples` và/hoặc `public.logs`), bao gồm cả các bản sao đã đồng bộ. Bản ghi kiểm toán (audit), biên nhận đồng bộ, tệp log, bản sao lưu và các cơ sở dữ liệu từ xa vẫn còn nguyên vẹn. Các bản ghi đang xếp hàng hoặc bản ghi mới có thể xuất hiện sau khi đặt lại.

Xác nhận một lần với `--review <uuid>` trong cùng phiên và phạm vi trong vòng hai phút. Lỗi xác thực trước khi bắt đầu sẽ báo cáo `outcome: "not-started"`. Nếu phản hồi xác nhận bị mất, CLI sẽ thoát với trạng thái `1` và trả về `{ scope, outcome: "unknown", receiptCommand }`; hãy kiểm tra `--receipt <uuid>` với cùng phạm vi thay vì lặp lại lệnh đặt lại.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Kiểm tra sức khỏe do ứng dụng báo cáo, trạng thái sẵn sàng (readiness) đã khai báo và tính khả dụng HTTP/TCP.
Một tiến trình đang chạy hoặc HTTP 200 không thể ghi đè lên một kiểm tra ứng dụng bị lỗi. Khi không có
tên ứng dụng, lệnh sẽ bao gồm mọi ứng dụng cục bộ và hạ tầng stack đã khai báo.

Dùng `omnitron --json health-check [app]` để nhận cùng báo cáo ở dạng có cấu trúc. Cả
chế độ cho người đọc và JSON đều thoát với mã 1 khi có bất kỳ kiểm tra nào bị suy giảm hoặc không khỏe mạnh;
đầu ra JSON giữ nguyên từng kiểm tra riêng lẻ và lý do của chúng.

### `omnitron discover` {#omnitron-discover}

Quét các container Docker cục bộ và các máy chủ SSH đã đăng ký thông qua
`OmnitronDiscovery.scanAll` để phát hiện các tiến trình và container do Omnitron quản lý
nhưng chưa được theo dõi trong registry. Hữu ích khi tiếp nhận một fleet sẵn có.

## Mở rộng quy mô {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Thay đổi kích thước một pool tiến trình đã khai báo trong một ứng dụng bootstrap đang chạy. Tên
tiến trình là bắt buộc; các ứng dụng classic và tiến trình singleton không thể thay đổi kích thước.
Số lượng phải là một số nguyên dương an toàn. Một pool cố định chấp nhận từ 1 đến giá trị
`maxInstances` đã cấu hình (hoặc kích thước đã khai báo khi không cấu hình giá trị tối đa).
Một pool tự động giữ nguyên kích thước ban đầu đã khai báo làm mức tối thiểu và dùng giá trị
tối đa đã cấu hình, hoặc gấp bốn lần kích thước ban đầu nếu bị bỏ qua.

Thao tác này thay đổi thành phần runtime cho đến khi khởi động lại. Nó không ghi đè cấu hình
ứng dụng; việc khởi động lại sẽ khôi phục kích thước đã khai báo và cơ chế tự động co giãn vẫn tiếp tục
hoạt động. Kết quả báo cáo số lượng quan sát được của pool đã chọn. Đối với các agent,
`omnitron --json scale <app> <count> --process <name>` trả về yêu cầu,
kết quả quan sát và `lifetime: "until-restart"`. Nếu một yêu cầu đã gửi bị hết thời gian chờ hoặc
kết quả không xác định, hãy kiểm tra pool đó trước khi thử lại.

Owner phải công bố năng lực `processPoolResize@1`. Một owner cũ hơn sẽ từ chối yêu cầu
mà không thay đổi ứng dụng. Việc chỉ cập nhật backend sẽ không bổ sung năng lực này
cho một owner đang chạy.

## Chẩn đoán {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Một lượt kiểm tra toàn bộ bản cài đặt, báo cáo các sự cố kèm bằng chứng
nhận diện chúng và lệnh khắc phục tương ứng.

Lệnh này đọc trực tiếp cơ sở dữ liệu thay vì đi qua daemon,
vì một daemon bị mất schema vẫn có thể trả lời các RPC
hoàn toàn bình thường.

**Những gì lệnh kiểm tra.** Mỗi `id` của phát hiện bắt đầu bằng khu vực
mà nó xuất phát, vì vậy bảng này chính là danh sách mà đầu ra sử dụng:

| Khu vực | Nội dung kiểm tra |
| ---- | ---------------- |
| `daemon` | Liệu daemon có phản hồi không, nhanh cỡ nào, có mới khởi động lại gần đây không, và có đang tổng hợp metrics không |
| `app` | Các ứng dụng được quản lý và các tiến trình con của chúng, cùng các port chúng đăng ký so với các port thực tế đang phản hồi |
| `disk` | Dung lượng trống trên filesystem của instance và tình trạng RAID hoặc NVMe trên Linux. [Kiểm tra cảnh báo lưu trữ](./diagnostics.md#host-storage-health). |
| `infra` | Các container hạ tầng, độ mới của probe gốc (`infra.health-probe`), biên độ dung lượng lưu trữ/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), các port đã publish, và các container bị tách khỏi stack |
| `db` | Khả năng kết nối, các bảng mà daemon cần, các migration đang chờ xử lý, và kích thước/độ phình của bảng trên `public.logs` và `public.metrics_samples` (bao gồm tuổi của dòng dữ liệu cũ nhất và hướng dẫn xem trước với `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Mã nguồn mới hơn bản build đầu ra, mã nguồn chưa từng được build, và daemon cũ hơn bản build mà nó đang chạy |
| `webapp` | Liệu console có đang được phục vụ không và proxy của nó có kết nối được tới daemon không |
| `logs` | Một thông điệp chiếm đa số lỗi trong ngày; sự lặp lại chiếm đa số khi không có thông điệp đơn lẻ nào nổi trội; các dòng được lưu hai lần; một thao tác bị thử lại không giới hạn |
| `alerts` | Các quy tắc cảnh báo đang bật nhưng biểu thức của chúng không bao giờ có thể kích hoạt |
| `metrics` | Liệu có bất kỳ số đo CPU hoặc bộ nhớ nào đang được gửi về hay không |
| `project` | Cấu hình của mọi project đã đăng ký, được đọc từ file thay vì từ daemon |
| `auth` | Những phương thức RPC nào phản hồi khi không có thông tin xác thực, và liệu daemon có thể truy cập từ bên ngoài host này không |
| `doctor` | Một bước kiểm tra tự gặp lỗi trong quá trình chạy, để không bao giờ có khoảng trống bị bỏ qua âm thầm |

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--json` | Đầu ra ở định dạng máy có thể đọc (xem bên dưới) |
| `--volumes-only` | Kiểm tra các volume đã mount theo yêu cầu (nhóm theo dấu vân tay socket, thiết bị và ID filesystem, phát hiện `capacityVaries`) |
| `--compare-volumes <file>` | So sánh các quan sát volume đã mount hiện tại với một snapshot JSON `--volumes-only` đã lưu |

Mã thoát là `1` khi có bất kỳ phát hiện nào ở mức độ nghiêm trọng `error`, nên nó
hoạt động tốt như một cổng kiểm tra trong CI.

**Ý nghĩa của "no problems found".** Một bước kiểm tra không thể chạy sẽ được
báo cáo tách biệt với một bước kiểm tra đã chạy và không phát hiện vấn đề gì:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Một cơ sở dữ liệu không thể kết nối sẽ kéo theo năm bước kiểm tra bị ảnh hưởng và một
daemon không phản hồi sẽ làm gián đoạn bảy bước. Nếu không có phần đó, một
khoảng trống im lặng và một kết quả sạch sẽ in ra giống hệt nhau, trong khi chúng lại dẫn
người vận hành đi theo hai hướng trái ngược nhau.

Với `--json`, sự phân biệt tương tự nằm ở hai trường:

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
kiểm tra". Một cổng kiểm tra chỉ đọc `ok` sẽ không thể phân biệt được một bản cài đặt khỏe mạnh
với một bản cài đặt chưa được kiểm tra.

Các phát hiện mang một `id` ổn định — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` v.v. Một mục `skipped` sẽ nêu tên
id mà bước kiểm tra đó lẽ ra đã dùng để báo cáo, hoặc `prefix.*` nếu bước kiểm tra
báo cáo nhiều mục.

`project.config-unloadable` là mục đáng biết trước khi bạn gặp phải:
daemon từ chối khởi động với một cấu hình không thể tải,
thay vì khởi động mà không có ứng dụng nào, nên phát hiện này chính là điều mà một lệnh
`omnitron up` thất bại trong thư mục của project đó sẽ báo cho bạn. Bước
kiểm tra này đọc trực tiếp các file thay vì hỏi daemon, vì một
daemon đang giữ cấu hình đã tải từ nhiều giờ trước không thể cho bạn biết
file đó đã bị chỉnh sửa kể từ lúc ấy.

### `omnitron storage roots` {#omnitron-storage-roots}

Xem trước hoặc lưu các định danh filesystem cục bộ của instance (`device` + `inode`) cho
tính năng đặt trước theo lô lưu trữ của controller tùy chọn (có thể khởi tạo sẵn qua
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` và
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Thêm `--native` để nhắm trực tiếp tới host cục bộ gốc. Trên một master
daemon được quản lý có cấu hình virtual roots, các root này cũng kích hoạt
[bảo vệ dự trữ metrics của controller](./observability.md#virtual-host-reserve-protection).
Xem [Storage roots và đặt trước theo lô](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Chẩn đoán chuyên sâu cho một ứng dụng — các service đang mở, chi tiết mức sử dụng
bộ nhớ, các request đang chờ xử lý.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--graph` | Hiển thị đồ thị phụ thuộc DI trực tiếp thay vì bộ nhớ/service |
| `--format <mermaid|dot|json>` | Định dạng đồ thị (mặc định `mermaid`) |
| `--focus <token>` | Giới hạn đồ thị vào một token + bao đóng (closure) của nó |
| `--direction <ancestors|descendants|both>` | Hướng bao đóng (mặc định `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Gọi một phương thức RPC trên một ứng dụng được quản lý:

```bash
omnitron exec api users findById u_42
```

Các tham số được phân tích cú pháp dưới dạng JSON khi chúng có dạng JSON, ngược lại sẽ coi là
chuỗi.

### `omnitron env <app>` {#omnitron-env-app}

Hiển thị các biến môi trường đã phân giải cho một ứng dụng (sau khi gộp các phần ghi đè cấp project,
stack và từng ứng dụng) với các giá trị bí mật được che theo mặc định. Hỗ trợ
`--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--reveal` | Hiển thị các giá trị bí mật dưới dạng văn bản thuần (chỉ dành cho `admin`; gọi `OmnitronDaemon.revealEnv` và ghi lại một mục trong audit trail) |

## Remote daemon {#remote-daemons}

Sử dụng cùng các [kiểm tra vai trò và tiến trình](#check-a-running-node) cho cả node cục bộ và node từ xa.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Đăng ký một remote (port mặc định `9700`) |
| `omnitron remote remove <alias>` | Hủy đăng ký |
| `omnitron remote list` | Liệt kê các remote đã đăng ký |
| `omnitron remote status <alias\|uuid> [--health]` | Kiểm tra các vai trò đang chạy, quan sát của owner và các tiến trình ứng dụng theo alias hoặc UUID node đã đăng ký chính xác (truyền `--health` để bao gồm trạng thái sức khỏe daemon/ứng dụng hiện tại kèm các mã lỗi giới hạn) |

## Thao tác trên Fleet {#fleet-operations}

Tổng hợp trên toàn bộ các remote (và daemon cục bộ).

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron fleet status` | Trạng thái trên toàn fleet |
| `omnitron fleet health` | Tình trạng sức khỏe trên toàn fleet |
| `omnitron fleet metrics` | Metrics tổng hợp trên toàn fleet |
| `omnitron fleet list` | Liệt kê các thành viên fleet kèm độ mới của heartbeat và các revision placement-hold đang hoạt động |
| `omnitron fleet drain <member-id> [--apply]` | Xem trước (mặc định) hoặc đặt một placement hold theo đúng endpoint; các tiến trình đang chạy vẫn tiếp tục hoạt động |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Xem trước hoặc xóa một placement hold khi thành viên có heartbeat còn mới (`<= 30s`) và khớp revision |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Xem trước hoặc xóa một placement hold trên một thành viên đang ngoại tuyến và đánh dấu nó là ngoại tuyến (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Xác minh một pool static asset cục bộ đã xuất bản trước đó dựa trên các byte request và receipt đã ghim |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Quan sát trực tiếp một quá trình chuyển đổi hệ thống Linux mà không dừng các workload |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Điều khiển hoặc kiểm tra một quá trình chuyển đổi hệ thống Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Đối với một hệ thống Linux đã đăng ký, hãy làm theo [phân phối và chuyển đổi](./cluster.md#linux-system-delivery).
Đối với các asset của ứng dụng, hãy xem [chuẩn bị và xuất bản gateway](./releases.md#prepare-gateway).

## Cluster (bầu chọn leader) {#cluster-leader-election}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron cluster status` | Quyền điều phối đã xác nhận, lý do, độ mới của lease, epoch và các thao tác bị giới hạn theo bên nhận. Hỗ trợ `--json` |
| `omnitron cluster step-down` | Giải phóng lease hiện tại với tư cách quản trị viên |

Các thao tác cluster yêu cầu bật `cluster.enabled: true` trong
cấu hình daemon.

## Secrets (mã hóa khi lưu trữ) {#secrets-encrypted-at-rest}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron secret set <key>` | Lưu một secret bằng cách nhập ẩn trên terminal hoặc qua stdin |
| `omnitron secret set <key> --stdin` | Chỉ định rõ đầu vào qua stdin cho tự động hóa |
| `omnitron secret get <key>` | Đọc một secret đã giải mã |
| `omnitron secret list` | Liệt kê tất cả các key (giá trị được ẩn) |
| `omnitron secret delete <key>` | Xóa một secret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Tạo mới hoặc xoay vòng một cách nguyên tử file `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` bên trong `0700`) từ một JSON secret trong vault `{ "user", "password" }` cho các [kiểm tra sức khỏe JSON-RPC giới hạn](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` kết nối tới controller cục bộ đang hoạt động đã chọn,
thực hiện một lượt đọc vault, kiểm tra tính hợp lệ của `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) và
các token thông tin xác thực ASCII in được (từ chối `"`, `#`, `\`, và `:` trong `user`),
tuần tự hóa các tiến trình ghi đồng thời thông qua thư mục tạm `.{name}.pending` có quyền `0700`,
gọi `fsync` lên file và thư mục cha, rồi đổi tên nguyên tử `health.netrc`
vào đúng vị trí. Lệnh này từ chối symlink, hardlink, file không được quản lý, sai mode/UID hoặc
kích thước > 4096 byte; một tiến trình ghi bị gián đoạn sẽ để lại `.{name}.pending` chặn các lần
đồng bộ mới cho đến khi người vận hành xác nhận tiến trình đã thoát và dọn thư mục tạm. Hãy mount thư mục
cha ở chế độ chỉ đọc vào trong container thay vì bind trực tiếp file.

Daemon lưu một gói dữ liệu đã mã hóa trong kho trạng thái SQLite của nó; file
`~/.omnitron/secrets.enc` trước đây chỉ là nguồn di chuyển dữ liệu cũ. Một daemon đang chạy nắm toàn quyền
ghi vào vault. Một lượt ghi RPC bị từ chối sẽ không bao giờ quay về thay đổi các file của nó.

Bỏ trống giá trị để nhập không hiển thị trên terminal, hoặc truyền từ một nguồn
an toàn qua stdin. Đầu vào bị giới hạn ở 64 KiB; một ký tự LF hoặc CRLF cuối cùng sẽ bị loại bỏ.
Đầu vào rỗng và việc dùng xung đột cả tham số vị trí lẫn `--stdin` đều bị từ chối. Truyền giá trị theo vị trí
vẫn tương thích, nhưng sẽ phát cảnh báo vì lịch sử shell và tham số
tiến trình có thể làm lộ chúng. `secret get` chủ đích in ra giá trị; chỉ sử dụng lệnh này
khi thực sự cần đầu ra đó.

Hãy giữ các tham chiếu trong cấu hình project, ví dụ
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Việc tham chiếu giúp giới hạn
ứng dụng nào được nhận giá trị. Không đặt thông tin xác thực trong file mã nguồn,
bundle frontend hoặc tham số dòng lệnh. Việc mã hóa khi lưu trữ không loại bỏ
nhu cầu bảo vệ passphrase của vault, các bản sao lưu trạng thái và tài khoản host.

Quá trình triển khai từ xa gửi cấu hình đã phân giải và môi trường migration thông qua
kênh stdin SSH của Xec, thay vì nhúng thông tin xác thực vào tham số dòng lệnh.
Lease triển khai hiện có vẫn rào chắn các thao tác đó. Cấu hình node
được hiện thực hóa trong các file riêng tư (0600) để các ứng dụng có thể khởi động lại độc lập
với controller; quản trị viên của host đó có thể đọc chúng. Đầu ra của migration
sử dụng bộ che dữ liệu chẩn đoán chung, nhưng các ứng dụng vẫn phải tránh tự in ra
các giá trị secret. Các migration bị thất bại hoặc gián đoạn sẽ không được tự động
thử lại: hãy kiểm tra ledger của chúng trước khi quyết định có chạy lại hay không.

## Triển khai {#deployment}

### Triển khai dự án — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` thực thi một pipeline triển khai một bước đã đăng ký
(được kiểm tra đối chiếu với `OMNITRON_DEPLOYMENT_TARGET` — xem
[Xác minh biên nhận triển khai](./releases.md#deployment-target)) hoặc thay thế
bản phát hành bất biến nguyên bản đã được xem xét:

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

Bạn cũng có thể triển khai hoặc khôi phục (roll back) trực tiếp một bản phát hành
đã dựng thông qua `omnitron stack start <project> <stack> --release <id>`. Việc
quay lại bản phát hành trước đó sử dụng cùng quy trình đã được xem xét với ID
trước đó. Đối với stack cục bộ, xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack).

`omnitron deploy app` và `omnitron rollback` được giữ lại dưới dạng lệnh từ chối:
chúng thoát với mã khác 0 mà không thay đổi ứng dụng vì đường dẫn theo từng ứng dụng
trước đây của chúng không thể cài đặt phiên bản được yêu cầu cũng như không thể khôi
phục tạo tác (artifact) trước đó. Các RPC mutation tương ứng cũng từ chối trước
khi có bất kỳ thay đổi nào đối với cơ sở dữ liệu hoặc tiến trình.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Dựng tạo tác (artifact) ứng dụng mà không phân phối hoặc khởi chạy nó. Để dựng
một bản phát hành kèm theo commit mã nguồn, manifest và các cổng kiểm tra (gate),
hãy dùng `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Hiển thị địa chỉ onion của dịch vụ ẩn Tor cho mọi container Tor trên máy này, hoặc
thu hẹp phạm vi về một `[project]` và `[stack]` duy nhất. Hỗ trợ cờ toàn cục `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Hạ tầng {#infrastructure}

Quản lý các container hạ tầng (Postgres / Redis / MinIO / tùy chỉnh) được cấp
phát theo cấu hình `omnitronConfig.infrastructure` của từng ứng dụng.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron infra up` | Cấp phát và khởi động tất cả dịch vụ hạ tầng |
| `omnitron infra down` | Xóa các container thuộc quyền sở hữu của cấu hình độc lập (standalone) hiện tại và giữ lại các volume của chúng. Tùy chọn cũ `--volumes` bị từ chối. |
| `omnitron infra status [--stack <project>/<stack>]` (bí danh `infra ps`) | Kiểm tra máy chủ này, hoặc phân giải một stack đã đăng ký và hiển thị các container cục bộ hoặc các quan sát từ xa theo từng nút (node). [Đọc bản kiểm kê](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Xem nhật ký (log) cho một hoặc tất cả dịch vụ hạ tầng |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy SQL một lần. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Với `--stack`, xem xét (`--dry-run`), thực thi (`--review` + `--request-id` sau khi dừng ứng dụng với `--keep-infrastructure`) hoặc kiểm tra (`--status`) các migration thông qua chủ sở hữu stack đã đăng ký (`OmnitronProject`); thêm `--release <id> --ledger <file>` cho các migration bản phát hành cục bộ đã chuẩn bị với sổ cái (ledger) theo từng chương trình. Không có `--stack` trên một hệ sinh thái độc lập, chạy các script `pnpm run migrate` của workspace theo thứ tự phụ thuộc. Xem [Migration cơ sở dữ liệu](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Tạo lại các container thuộc quyền sở hữu bằng các volume hiện có của chúng. |

Các thay đổi hạ tầng trực tiếp yêu cầu một bản cài đặt độc lập (standalone). Đối
với các dự án khai báo các stack có tên, hãy sử dụng vòng đời dự án và stack để
cấp phát hoặc xóa container. Một nút (node) đã gia nhập yêu cầu được tiếp nhận
thông qua giao thức vòng đời cụm (cluster lifecycle protocol). Các thao tác
container trực tiếp sẽ xác minh quyền sở hữu và sử dụng Docker ID quan sát được
trước khi xóa.

## Pipeline (tự động hóa Xec) {#pipelines-xec-automation}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron pipeline check <file>` | Xác thực định nghĩa JSON và đồ thị phụ thuộc của nó ngoại tuyến |
| `omnitron pipeline list` | Liệt kê tất cả pipeline |
| `omnitron pipeline show <id>` | Kiểm tra một định nghĩa và phiên bản sửa đổi (revision) hiện tại của nó |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tạo định nghĩa JSON, hoặc thay thế phiên bản sửa đổi đã xem xét của nó mà không ghi đè các chỉnh sửa đồng thời |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Lưu trữ bền vững một yêu cầu đã xem xét ổn định mà không thực thi nó |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Nhận quyền và khởi chạy một yêu cầu đã chuẩn bị một lần |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tiếp tục một điểm kiểm tra (checkpoint) đã xem xét mà không chạy lại phần việc đã hoàn thành |
| `omnitron pipeline reconcile <runId>` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối thêm tác vụ mới |
| `omnitron pipeline run <id> [--params-file <file>]` | Đọc phiên bản sửa đổi hiện tại và gửi nó để thực thi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Kiểm tra các bước, số lần thử, trạng thái, đầu ra được giữ lại và xác minh biên nhận shell tùy chọn |
| `omnitron pipeline cancel <runId>` | Yêu cầu hủy bỏ và chờ quá trình thực thi thuộc quyền sở hữu kết thúc |

Tất cả các phương thức RPC của pipeline đều yêu cầu quyền `admin`. Tham số là dữ
liệu, không phải phép thay thế mã nguồn. Các lần chạy thất bại, bị hủy hoặc bị
gián đoạn sẽ tạo ra mã thoát khác 0 cho lệnh kiểm tra trạng thái. Xem
[Tự động hóa Xec](./automation.md) để biết các định nghĩa, giới hạn và hành vi
khôi phục.

## Sao lưu {#backups}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron backup create [database]` | Sao lưu một cơ sở dữ liệu, hoặc mọi cơ sở dữ liệu stack được cấp phát cục bộ nếu không truyền tham số |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Chụp nội dung đối tượng hiện tại của một bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Chụp danh tính onion của một stack |
| `omnitron backup full` | Duyệt qua các cơ sở dữ liệu stack, bucket MinIO đã khai báo, khóa Tor và trạng thái daemon trên máy chủ này |
| `omnitron backup list` | Liệt kê các bản sao lưu kèm ID, stack, đích và bucket |
| `omnitron backup restore <id>` | Khôi phục về nguồn gốc đã ghi nhận |
| `omnitron backup schedule <target> <cron>` | Lập lịch cho một cơ sở dữ liệu, `all` cơ sở dữ liệu, hoặc một lượt `full` |
| `omnitron backup schedules` | Hiển thị các lịch trình đã cấu hình, kết quả gần nhất và lần chạy tiếp theo |
| `omnitron backup unschedule <target>` | Xóa một lịch trình |

Để bỏ qua một cơ sở dữ liệu cục bộ khỏi lượt chạy định kỳ `all` hoặc `full`, hãy cấu hình một
[mục loại trừ cơ sở dữ liệu theo lịch](./configuration.md#scheduled-database-exclusions)
trên daemon sở hữu lịch trình đó. `omnitron backup schedules` chỉ ra các
cơ sở dữ liệu chỉ dành cho sao lưu thủ công. Đầu ra JSON của lệnh này bao gồm
`scheduledDatabaseExclusions` đã tải và `excludedDatabases` của từng lượt chạy. Lệnh thủ công
`omnitron backup create catalog/dev/cache` vẫn sao lưu cơ sở dữ liệu đã chọn.

Hãy chỉ định rõ project và stack khi sao lưu tài nguyên. Hạ tầng được giữ lại
trong khi các tiến trình ghi của ứng dụng bị dừng vẫn có thể truy cập được. Daemon xác minh
quyền sở hữu container và sử dụng ID bất biến của container đó. Chỉ mục lưu trữ ghi lại
project, stack và bucket; thao tác khôi phục sẽ từ chối một nguồn gốc không khả dụng thay vì
chọn một stack khác. Các bản lưu trữ cũ không có siêu dữ liệu nguồn gốc yêu cầu phải có đúng
một đích cục bộ hợp lệ. Các bản lưu trữ đối tượng cũ tham chiếu đến bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Thao tác tạo và khôi phục yêu cầu quyền quản trị viên. Các client CLI và Console dùng chung
hợp đồng Netron `OmnitronBackups`; `createArtifactBackup` chấp nhận
`{ project, stack, kind: 'storage-objects', bucket }` hoặc
`{ project, stack, kind: 'tor-keys' }`.

Một lượt `full` báo cáo độc lập từng đích, bao gồm danh mục bucket chưa khai báo
và các lỗi. Lượt này bao phủ các tài nguyên đã cấp phát trên daemon tiếp nhận;
nó không tự động liên hệ với các daemon từ xa. Danh mục bucket MinIO lấy từ
trường `buckets` đã khai báo của stack. Thao tác chụp artifact tường minh có thể chỉ định
một bucket khác trên cùng dịch vụ đã cấp phát đó.

Nội dung đối tượng được truyền trực tiếp qua pipeline sao lưu dùng chung với mức độ đồng thời có giới hạn.
Mỗi thao tác sở hữu một thư mục thông tin xác thực riêng tư; thông tin xác thực không xuất hiện trong
các tham số lệnh trên máy chủ. Một bản chụp nhanh chỉ được công bố sau khi quá trình truyền và xác thực
bản lưu trữ hoàn tất. Thay đổi danh mục trong khi sao chép, tên đối tượng không được hỗ trợ và các tên
xung đột trên hệ thống tệp khả chuyển sẽ gây ra lỗi tường minh.

Các bản lưu trữ đối tượng này bảo toàn dữ liệu byte hiện tại, không bao gồm lịch sử phiên bản S3, chính sách,
siêu dữ liệu đối tượng hay thẻ. Một lượt `full` không phải là ảnh chụp nhanh nguyên tử trên toàn bộ các dịch vụ.
Hãy tạm dừng các tiến trình ghi khi cần tính nhất quán ở mức ứng dụng. Thao tác khôi phục sẽ ghi đè các khóa
có trong bản lưu trữ, giữ nguyên các khóa khác và yêu cầu bucket phải tồn tại sẵn. Nếu quá trình khôi phục
bị gián đoạn, hãy đối soát đích trước khi cho các tiến trình ghi chạy lại.

Các bản kết xuất cơ sở dữ liệu sử dụng một tệp trung gian riêng tư và một thời hạn duy nhất cho tiến trình cục bộ,
quá trình nén, ghi tệp và công bố. Hạn mức thời gian truyền cơ sở dữ liệu mặc định là
30 phút cho mỗi lần kết xuất hoặc khôi phục. Hãy cấu hình thông số này trên từng daemon, như được mô tả trong
[chính sách sao lưu cơ sở dữ liệu](./configuration.md#database-backup-policy). Đích đến
được tạo theo chế độ độc quyền; tệp đã tồn tại không bao giờ bị ghi đè. Nội dung tệp và
thư mục chứa được đồng bộ hóa xuống đĩa trước khi xác nhận công bố thành công. Nếu không thể xác nhận
việc công bố hoặc lập chỉ mục, tệp đích hoàn chỉnh sẽ được giữ lại và thông báo lỗi
sẽ nêu rõ tên tệp cùng tình trạng chưa xác định. Hãy kiểm tra đường dẫn đó và chỉ mục sao lưu trước khi
lặp lại thao tác.

Các bản ghi `.meta.json` lịch sử chỉ bị xóa sau khi chỉ mục SQLite xác nhận bền vững
cùng danh tính và siêu dữ liệu đó. Lỗi cơ sở dữ liệu, bản ghi xung đột hoặc
việc xóa tệp thất bại sẽ giữ lại tệp nguồn để thử lại sau. Cơ chế này bảo vệ chỉ mục;
nó không xác minh rằng một bản lưu trữ có thể khôi phục được dữ liệu của ứng dụng.

Các yêu cầu thất bại, lượt chụp một phần và lượt chụp rỗng đều trả về mã thoát CLI
khác 0. Các thao tác khôi phục và thay đổi lịch trình yêu cầu xác nhận thành công rõ ràng.
Các lệnh đọc phân biệt giữa dữ liệu chẩn đoán bị thiếu với chỉ mục rỗng và vẫn
hiển thị các stack chưa được bảo vệ khi chưa có bản sao lưu hoặc lịch trình nào. Một lượt chạy theo lịch
từng thất bại trước đó vẫn hiển thị dưới dạng cảnh báo trong truy vấn trạng thái thành công.

`omnitron backup schedules` báo cáo hạn mức thời gian truyền cơ sở dữ liệu đang có hiệu lực và
`databaseFreshness` (`source: 'postgres-index'`, phân loại các cơ sở dữ liệu PostgreSQL cục bộ
đã kiểm kê thành `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, cùng với `unreachableStacks` và `inventoryIncomplete`,
cũng được bao gồm trong `omnitron backup list`) bên cạnh
các lịch trình và kết quả gần nhất của chúng; `--json` trả về cùng dữ liệu chẩn đoán đó.
Hạn mức bị hết hạn là một thao tác thất bại, không bao giờ được coi là sao lưu một phần thành công.
Thao tác khôi phục PostgreSQL bỏ qua các tệp khởi động `psql` cá nhân và dừng lại ngay tại lỗi SQL
đầu tiên. Cả lỗi SQL lẫn quá thời gian chờ đều không hoàn tác các câu lệnh đã áp dụng vào
đích: quá trình khôi phục không phải là một giao dịch đơn lẻ. Hãy giữ các tiến trình ghi ở trạng thái dừng và
kiểm tra đích trước khi quyết định khôi phục lại hay phục hồi bằng cách
khác.

Việc client Docker cục bộ thoát không chứng minh rằng lệnh bên trong container đã
dừng. Pipeline sẽ báo cáo trạng thái dọn dẹp chưa được giải quyết thay vì khẳng định đã chấm dứt.
Hạn mức cơ sở dữ liệu áp dụng cho từng lần kết xuất hoặc khôi phục PostgreSQL trên daemon này;
truyền dữ liệu S3 và bản lưu trữ Tor có các giới hạn riêng. Ghi đè theo từng cơ sở dữ liệu và
cơ chế xác minh chấm dứt exec bên trong container chưa được triển khai.

### Kiểm tra và đối soát một thao tác {#backup-operation-recovery}

**Có từ Omnitron 0.4.13.** Các lệnh này cung cấp trực tiếp hợp đồng thao tác
`OmnitronBackups` hiện có. Chúng sử dụng cùng biên nhận với controller;
không có sổ đăng ký tác vụ CLI riêng biệt.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` liệt kê các lượt sao lưu và khôi phục chưa hoàn tất. Khi truyền một UUID đầy đủ, lệnh sẽ
đọc lượt thử đó, bao gồm cả lịch sử trạng thái kết thúc của nó. Thao tác kiểm tra chỉ có quyền đọc.
Thao tác hủy và đối soát yêu cầu quyền quản trị viên và đúng phiên bản revision
đã kiểm tra. Một revision cũ sẽ thất bại mà không tự động lấy phiên bản mới hơn để
lặp lại hành động.

`reconcile` quan sát cùng lần thực thi đó; nó không bao giờ lặp lại thao tác kết xuất hay khôi phục.
`cancel` yêu cầu bên sở hữu dừng lượt thử đó và chờ xác nhận trong thời gian giới hạn.
Một lần đối soát thành công có thể trả về bản sao lưu **failed**: điều đó có nghĩa là việc thực thi
đã dừng được xác nhận, chứ không phải bản lưu trữ đã được tạo. Kết quả chưa hoàn tất hoặc không xác định
trả về mã thoát khác 0 và `BACKUP_OUTCOME_UNCONFIRMED`, kèm đầy đủ
biên nhận trong lỗi JSON. Một lượt thử chưa được xem xét vẫn giữ quyền chiếm giữ tài nguyên của nó. Cả hai lệnh đều không thăng cấp
một bản lưu trữ chưa hoàn chỉnh hay tự tạo một container ID khi việc tạo container chưa được xác nhận.

Trong backend được dựng từ bản `982499fb`, một lần truyền cơ sở dữ liệu hết hạn sẽ mang
mã `BACKUP_DEADLINE_EXCEEDED`. Hãy đọc trường `state` trước khi hành động. Biên nhận `failed`
xác nhận quá trình thực thi đã kết thúc. Biên nhận `unknown` có nghĩa là thời hạn đã
trôi qua và quá trình thực thi vẫn cần đối soát. UUID của thao tác liên kết biên nhận với
thông tin chẩn đoán của daemon kèm pha truyền dữ liệu và số byte của bản lưu trữ.
Trên các bản dựng cũ hơn, hãy tra cứu lượt chạy theo lịch tương ứng hoặc lỗi daemon
khi biên nhận chỉ báo `BACKUP_FAILED`.

### Xem xét một bản sao lưu chưa xác định {#backup-unknown-review}

**Có từ Omnitron 0.4.13.** Khi quá trình đối soát của executor không thể xác định
kết quả của một bản sao lưu cơ sở dữ liệu, quản trị viên có thể dùng `omnitron backup acknowledge`
để cho phép chạy bản sao lưu mới mà không khẳng định bản cũ đã thành công, thất bại hay đã dừng:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Lệnh này ghi lại tác nhân đã xác thực, lý do, dấu thời gian và revision đã xem xét
vào biên nhận gốc. Trạng thái của nó vẫn là `unknown`; không có bằng chứng hoàn tất
hay bản lưu trữ được chứng nhận nào. Các bản lưu trữ hiện có và tệp trung gian chưa được xử lý
vẫn được giữ nguyên vẹn. ID thao tác cũ không thể chạy lại. Một ID sao lưu **mới** có thể
chiếm quyền trên cơ sở dữ liệu, trong khi thao tác khôi phục và các tác động khác lên tài nguyên đó vẫn bị chặn
cho đến khi quá trình đối soát gốc xác nhận lượt thực thi cũ đã dừng hoặc không còn tồn tại.
Controller từ chối việc xem xét trong khi vẫn sở hữu lượt thử hoặc đang chuẩn bị
bàn giao runtime. `backup operations` tiếp tục hiển thị các lượt thử `unknown` đã được xem xét.

Mã thoát bằng 0 chỉ xác nhận rằng việc xem xét đã được ghi nhận. Sau một phản hồi
bị gián đoạn, hãy kiểm tra biên nhận gốc thay vì lặp lại quyết định với một
revision mới hơn. Thao tác hủy và đối soát vẫn giữ nguyên các bước kiểm tra kết quả riêng của chúng.

Đối với controller có phiên bản trước RPC này, `--offline` sử dụng cùng nhật ký thao tác đó.
Tùy chọn này yêu cầu tất cả các dịch vụ được quản lý phải được dừng thông qua vòng đời thông thường,
bên sở hữu đã ghi nhận phải tắt sạch sẽ kèm bằng chứng tiến trình gốc, và runtime được chọn
phải hỗ trợ xem xét sao lưu. Bản thân lệnh này **không** tự dừng các dịch vụ. Hãy chuẩn bị
khung thời gian bảo trì và phương án khôi phục trước khi đi theo nhánh này; lệnh trực tuyến thông thường
không yêu cầu tắt dịch vụ trên một controller có hỗ trợ.

Một khi kết quả xem xét đã được ghi nhận, việc chọn runtime, thay thế backend và phục hồi
sẽ từ chối bất kỳ controller nào không thể bảo toàn lịch sử và giới hạn khôi phục của nó.
Quá trình hoàn tác phải giữ lại một backend tương thích, ngay cả khi các bản phát hành ứng dụng hoặc
execution owner quay về phiên bản trước đó. Đây là một quyết định chấp thuận điều kiện tiếp nhận,
không phải là sửa chữa biên nhận thực thi bị thiếu.

Các lịch trình được lưu bền vững qua các lần khởi động lại daemon; chúng không chạy khi daemon đang tắt.
Thao tác chụp đang hoạt động, khôi phục và lưu giữ theo lịch sẽ chặn việc bàn giao backend. Giai đoạn chuẩn bị
sẽ tạm dừng tiếp nhận lịch trình, và một quá trình bàn giao bị hủy bỏ sẽ kích hoạt lại các lịch trình đã lưu.

Omnitron 0.4.9 cũng cô lập các thao tác `OmnitronBackups.deleteBackup`
tường minh. Việc xóa bản lưu trữ diễn ra bất đồng bộ, nên việc xóa tệp lớn không làm nghẽn
RPC hay heartbeat. Thao tác khôi phục và xóa trên cùng một bản lưu trữ được tuần tự hóa; các bản lưu trữ độc lập
vẫn hoạt động độc lập. Một thao tác xóa chỉ được xác nhận sau khi các tệp và
mục chỉ mục của nó đã bị gỡ bỏ. Khi gặp lỗi, hãy kiểm tra ID được báo cáo trước khi thử lại:
các tệp có thể đã không còn trong khi chỉ mục vẫn lưu giữ trạng thái dọn dẹp chưa hoàn tất.
Thao tác liệt kê không bao giờ âm thầm hoàn tất việc xóa đó.

## Kubernetes {#kubernetes}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Liệt kê các pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Thay đổi số lượng bản sao của một deployment |

## Node (máy hạ tầng) {#nodes-infrastructure-machines}

Đăng ký máy vật lý hoặc máy ảo cho các thao tác trên toàn cụm (fleet) và
triển khai từ xa. Khác với `remote daemons` — node là các đích SSH
có thể đang chạy daemon hoặc không.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron node list` (bí danh `ls`) | Danh sách các node đã đăng ký và trạng thái kết nối ghi nhận gần nhất. `--json` trả về đầy đủ ID trong `data.nodes`. |
| `omnitron node add ...` | Đăng ký một node (xem các cờ bên dưới) |
| `omnitron node update <id> ...` | Cập nhật một node |
| `omnitron node remove <id>` (bí danh `rm`) | Gỡ bỏ một node |
| `omnitron node check [id]` | Kiểm tra kết nối (tất cả node nếu bỏ trống) |
| `omnitron node ssh-keys` | Liệt kê các khóa SSH khả dụng từ `~/.ssh/` |
| `omnitron node reconcile <node>` | Kiểm tra các metric lịch sử chưa được xác minh; chỉ dành cho quản trị viên |
| `omnitron node alert-drill <node> [--reconnect]` | Đưa vào hàng đợi và xác minh một [sự cố kiểm thử được đánh dấu](./observability.md#alert-drill) từ một worker đã ghi danh. Yêu cầu quyền quản trị viên. |

Dùng `omnitron --json node list` cho tự động hóa trên toàn cụm. Mỗi node bao gồm đầy đủ ID, các endpoint, runtime, thẻ (tag) và trạng thái gần nhất. Trạng thái null có nghĩa là controller chưa có dữ liệu quan sát nào. Lệnh tương tự cũng hoạt động với các controller cũ hơn.

Công cụ trình duyệt và CLI diễn giải kết quả kiểm tra node thô có thể import
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` và các kiểu `OmnitronCheck` /
`OmnitronFinding` từ `@omnitron-dev/omnitron/node-check`. Module này phân loại
mọi kết quả quan sát thành `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
để tình trạng hết thời gian chờ SSH hoặc đầu ra sai định dạng không bao giờ bị hiểu nhầm là `not-installed` hay
`not-running`.

Đối với xác thực bằng khóa SSH, sổ đăng ký node lưu tham chiếu tệp hoặc khóa riêng tư đã mã hóa. Khi đọc hoặc chỉnh sửa một node, hệ thống hiển thị **Giữ khóa đã lưu** đối với khóa nội tuyến (inline key). Việc thay đổi host, cổng hoặc tài khoản SSH của node đòi hỏi lựa chọn thông tin xác thực rõ ràng. Các khóa nội tuyến hiện có được chuyển vào vault khi khởi động. Nếu vault không khả dụng, thông tin xác thực gốc vẫn được giữ lại để phục hồi và controller sẽ báo cáo quá trình di chuyển đang chờ xử lý.

`node reconcile` ở chế độ chỉ đọc trừ khi truyền cờ `--restore`. Lệnh này so sánh các mẫu
dữ liệu nguồn được giữ lại với PostgreSQL bằng dấu thời gian gốc, giá trị và các nhãn đã
chuẩn hóa. Các mẫu khớp nhau được tái sử dụng; các mẫu bị thiếu được khôi phục thông qua giao dịch
lưu trữ bền vững của Titan. Nguồn chỉ chấp nhận bằng chứng sau khi giao dịch đó commit thành công.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` mặc định là `1` và nhận giá trị `1..2000`; mỗi trang chứa tối đa 256 mục
và 2 MiB. Đầu ra JSON bao gồm các bộ đếm, các hàng nguồn chưa được giải quyết và một đối tượng `continuation`.
Tiếp tục từ các giá trị `after`, `through` và `epoch` của đối tượng này bằng `--after`, `--through` và
`--epoch`. Sau một lần xác nhận thất bại, hãy thử lại với cùng con trỏ đó. Việc lặp lại một
lần sửa chữa đã hoàn tất sẽ không tạo thêm mẫu mới nào.

Nguồn phải hỗ trợ giao thức đối soát. Một node cũ hơn không có mục nào chưa được
xác minh sẽ trả lời như một thao tác không làm gì (no-op). Đối với node cũ có khoảng trống dữ liệu, hãy chuẩn bị một
bản cập nhật tương thích hoặc một worker bảo trì đã được rà soát; lệnh này không âm thầm
thực thi mã SSH. Xem [đối soát lịch sử](./cluster.md#reconcile-historical-metric-receipts).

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

Với `--ssh-secret-stdin`, một terminal tương tác sẽ hiển thị lời nhắc được che ký tự: nhấn **Enter**
để gửi mật khẩu hoặc cụm mật khẩu khóa, và nhấn **Ctrl+C** để hủy mà không làm thay đổi node.
Pipe được đọc cho đến EOF; một ký tự LF/CRLF cuối cùng được loại bỏ, trong khi khoảng trắng vẫn được giữ nguyên.
Đầu vào được giới hạn ở 64 KiB. Bí mật không bao giờ là đối số dòng lệnh.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Khi dùng `node update`, bí mật thuộc về phương thức xác thực đã đăng ký của node trừ khi
`--ssh-auth` thay đổi phương thức đó một cách tường minh. Do đó, một node đang xác thực bằng khóa có thể nhận cụm mật khẩu khóa
mà không cần lặp lại `--ssh-auth key`.

## Webapp (giao diện Console) {#webapp-console-ui}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron webapp build` | Build gói React + Vite |
| `omnitron webapp start [-f]` | Khởi động Console và bật tự động khởi động; `-f, --force` thay thế tường minh container thuộc về instance này |
| `omnitron webapp stop` | Dừng Console của instance này và tắt tự động khởi động |
| `omnitron webapp status` | Đọc trạng thái của container và địa chỉ đã công bố |
| `omnitron webapp open` | Mở Console, tự khởi động tạm thời nếu cần mà không làm thay đổi thiết lập tự động khởi động |

Omnitron 0.4.13 cung cấp một vòng đời Console thống nhất cho CLI và daemon. Lệnh start sử dụng
socket quản trị cục bộ của daemon đang phục vụ cùng các cổng và chính sách công bố
đã cấu hình. Lệnh status và stop kiểm tra Docker một cách độc lập, vì vậy một backend
gặp lỗi không ngăn cản việc dừng Console của nó. Một bản cập nhật runtime đang hoạt động đã được rà soát
sẽ giữ quyền đối với các thay đổi Console cho đến khi biên nhận của nó đạt trạng thái kết thúc.
Các thao tác vòng đời cục bộ này sử dụng cơ chế khóa gốc của macOS/Linux.

Cả năm lệnh đều hỗ trợ cờ toàn cục `--json`. Đầu ra của lệnh build bao gồm `distPath` và
`durationMs`; đầu ra của tiến trình con trình build cũng được ghi nhận. Lệnh start báo cáo các giá trị quan sát được
`running`, `healthy`, `port`, `url` và `autoStart`; lệnh stop báo cáo `stopped` và
`autoStart`. Giá trị `autoStart` là null có nghĩa là không có cấu hình daemon đã lưu nào tồn tại để
cập nhật. Lệnh open chờ trình khởi chạy trình duyệt hệ thống và báo cáo `browserOpened`
cùng việc nó có khởi động Console trước đó hay không.

Các lỗi vòng đời phân biệt giữa `outcome: "not-started"` (ví dụ: daemon
vắng mặt), `"unknown"` (thao tác container thất bại và có thể đã thực hiện các thay đổi
một phần), và `"applied"` (thao tác Console đã hoàn tất, nhưng một bước tiếp theo,
chẳng hạn như mở trình duyệt hệ thống, bị thất bại). Kết quả applied
không phải là hoàn tác (rollback). Hãy kiểm tra `omnitron --json webapp status` trước khi thử lại.


## Cơ sở tri thức (MCP) {#knowledge-base-mcp}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron kb mcp` | Khởi động máy chủ MCP stdio cho các trợ lý AI |
| `omnitron kb index [--full] [--watch]` | Lập chỉ mục lại cơ sở tri thức |
| `omnitron kb status` | Trạng thái hoạt động và thống kê chỉ mục KB |
| `omnitron kb query <question>` | Kiểm thử một truy vấn đối với KB |

## Mã thoát {#exit-codes}

| Mã | Ý nghĩa |
| -- | ------- |
| `0`  | Thành công |
| `1`  | Lỗi chung (lỗi RPC, lỗi cấu hình, điều kiện kiểm tra thất bại hoặc tác nhân chặn) |
| `2`  | Không thể kết nối daemon, `JSON_OUTPUT_UNSUPPORTED`, sai lệch checksum của `migrate verify`, hoặc bằng chứng của `stack diagnose` / `release status` không đầy đủ |
| `3`  | Xác thực quyền thất bại |
| `130` | Bị ngắt bởi `Ctrl+C` (`SIGINT`) |

Kết hợp với đầu ra `--json`, các mã này đủ để điều khiển bất kỳ quy trình CI hoặc
agent pipeline nào.

## Mẹo {#tips}

- **`omnitron --json status | jq ...`** — pipe sang jq cho bất kỳ
  kiểm tra dạng script nào.
- **`omnitron logs my-app -f --grep error`** — theo dõi thu hẹp theo một
  mẫu lỗi thường gặp.
- **`omnitron exec my-app users findById '"u_42"'`** — lưu ý chuỗi
  JSON được đặt trong dấu ngoặc kép cho đối số.
- **`omnitron status` trước `up`** — kiểm tra những gì đang chạy
  giúp tránh vô tình khởi động trùng lặp.
- **`omnitron --json`** trong các luồng làm việc của agent — tuyệt đối không phân tích cú pháp
  đầu ra có định dạng giao diện; đầu ra đó không ổn định.

## Bản phát hành {#releases}

`omnitron release` build và xác minh các artifact từ các commit của dự án và
runtime. Xem [Bản phát hành và xác minh](./releases.md) để biết các lệnh build, chứng thực,
chuyển giao artifact-store và lưu giữ.

Dùng `omnitron release status <project>` để xem trạng thái stack hiện tại, khả năng
kết nối node và số lượng ứng dụng bên cạnh các lần triển khai được ghi nhận gần nhất.
`--json` mang cùng bằng chứng đó. Mã thoát `2` báo hiệu một câu trả lời chưa đầy đủ,
bao gồm danh tính bản phát hành hiện tại chưa được báo cáo; không được coi đó là
"chưa có gì được triển khai". `release list` và `show` mô tả các artifact của controller
và lịch sử kiểm toán, không phải khẳng định rằng các artifact đó đang chạy.

`omnitron release status <project> --inspect-installed` bổ sung bước kiểm tra
chỉ đọc tường minh đối với các tệp lưu trữ được giữ lại của từng stack, phần bootstrap và bản build framework
được báo cáo. Lệnh này không khởi động lại ứng dụng hay làm thay đổi bằng chứng khởi chạy của chúng. Giá trị
SHA-256 của tệp lưu trữ và số byte giúp nhận diện mọi bản phát hành khớp trong danh mục; các sửa đổi,
trường hợp khớp mơ hồ và các backend node không khả dụng vẫn được hiển thị rõ ràng. JSON giữ các kết quả này
trong `installed`, tách biệt với biên nhận khởi chạy đã xác minh và lịch sử kiểm toán.
Một phần bootstrap khớp chỉ là bước kiểm tra từng phần, không phải bằng chứng cho toàn bộ mã đã cài đặt hoặc đã nạp.
Thao tác này khả dụng cho người xem (viewer) và bị giới hạn bởi các ngưỡng về node, tệp lưu trữ và thời gian.

## Các lệnh vận hành bổ sung {#additional-operational-commands}

| Lệnh | Hành vi và các tùy chọn quan trọng |
| --- | --- |
| `omnitron stack account <project> <stack>` | Chạy công cụ tài khoản của dự án trên một stack từ xa. `--username` tạo tài khoản và lưu mật khẩu được tạo vào vault; `--show` và `--census` dùng để kiểm tra. `--remove` yêu cầu ID tài khoản. Dự án tự cung cấp mô hình vai trò và phần triển khai công cụ. |
| `omnitron stack maintenance <project> <stack> [action]` | Mặc định đọc khóa bảo trì của gateway. `on --minutes 15` thiết lập khóa có thời hạn; `off` giải phóng khóa đó. |
| `omnitron remote restart <alias> <app>` | Khởi động lại ứng dụng được chỉ định trên một daemon từ xa đã đăng ký. |
| `omnitron fleet rollout import <runtimes...>` | Tiếp nhận các bản dựng Linux đã niêm phong dưới tài khoản controller. Các lần nhập giống hệt nhau sẽ tái sử dụng mục danh mục bất biến. |
| `omnitron fleet rollout builds` | Liệt kê các commit trong danh mục, kiến trúc, phiên bản Node và digest. Hỗ trợ `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Lưu một lô và bắt đầu thẩm định. `--stage` phân phối các bản dựng danh mục phù hợp. `--apply` gửi kế hoạch sau khi mọi node đạt chuẩn. `--wait` theo dõi quá trình thẩm định hoặc kích hoạt. Dùng `--request-id <uuid>` để gửi lệnh bảo đảm tính lũy đẳng. |
| `omnitron fleet rollout apply <id>` | Bắt đầu cập nhật backend được quản lý đã rà soát theo đúng thứ tự đã lập kế hoạch. |
| `omnitron fleet rollout status [id]` | Đọc kế hoạch đã lưu và kết quả của từng máy chủ. Dùng `--wait` để theo dõi quá trình. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Kiểm tra kết quả chưa chắc chắn dựa trên bằng chứng hiện tại của node (dùng `--superseded-by` khi đối soát với một commit đã niêm phong mới hơn). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Lưu giữ các pool tài nguyên tĩnh bất biến qua các bản phát hành trên một node từ xa hoặc cục bộ (`--local`). Xem [Pool tài nguyên tĩnh bất biến](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Quy trình người giám hộ qua Unix-socket cục bộ để phê duyệt song phương Ed25519 + X25519 cho các liên kết hạ tầng kế thừa. Xem [Liên kết hạ tầng được giữ lại](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Kiểm tra các CLI nhà cung cấp Agent Studio đã cài đặt cục bộ và mức độ sẵn sàng của adapter. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Kết nối một adapter gói đăng ký cục bộ tới workspace dự án hoặc phòng lập kế hoạch. Xem [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Biên dịch và cài đặt Omnitron trên các node đã đăng ký. Bắt đầu với `--dry-run`; `--keep` kiểm soát số phiên bản được giữ lại. Cây làm việc có thay đổi chưa commit đòi hỏi `--allow-dirty`. |
| `omnitron secret generate <key>` | Tạo một secret trong vault mà không in giá trị của nó ra. `--bytes` nhận 16–1024, mặc định 32; `--encoding` nhận base64, base64url hoặc hex. |
| `omnitron secret copy <from> <to>` | Sao chép giá trị giữa các khóa vault mà không in giá trị đó ra. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Tạo cặp mật khẩu RPC và giá trị xác thực bitcoind. Yêu cầu `--user-key` và `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Kiểm tra các dịch vụ trên máy chủ từ xa mà không làm thay đổi chúng. Các bộ chọn tùy chọn có thể lặp lại: `--unit`, `--path`, `--snap`, `--config`. Các khóa cấu hình thông tin xác thực sẽ bị từ chối. |
| `omnitron audit` | Liệt kê các thay đổi của control-plane, mới nhất trước. Lọc bằng `--action`, `--resource`, `--actor` và `--before`. Tiếp tục sang trang kế tiếp bằng `--before-id <entry-id>`; không kết hợp cả hai tùy chọn con trỏ. `--limit` nhận 1–500, mặc định 50. |

Các chế độ dọn dẹp tài khoản thuộc về công cụ của dự án: `--leftovers` thực hiện
kiểm kê, `--leftovers rehearse` xem trước việc xóa trong các giao dịch được hoàn tác,
và `--leftovers apply` yêu cầu xóa và xác nhận giao dịch. Hãy kiểm tra kết quả kiểm kê và
chính sách dự án trước khi áp dụng dọn dẹp.

Biên nhận kế hoạch fleet để lộ `backupOperations` của từng mục tiêu. CLI và Console
hiển thị ID, phiên bản và tài nguyên của chúng trước khi áp dụng kế hoạch. Các bản lưu trữ
đã hoàn tất vẫn khả dụng. Một lượt chạy đã kết thúc không cần hủy; các lượt chạy đang hoạt động
bị thay đổi hoặc mới phát sinh đòi hỏi một lần rà soát mới. Cơ chế hoàn tác tự động không có quyền
hủy các bản sao lưu được bắt đầu sau khi lập kế hoạch.

## Khôi phục fleet và ingress của máy chủ {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` yêu cầu node được chọn khôi phục quá trình
kích hoạt gói từ biên nhận của nó. Hãy dùng biên nhận do thao tác tương ứng
tạo ra; khôi phục không phải là một bản phát hành mới hay lệnh để triển khai các tệp tùy ý.

`omnitron infra ingress` quản lý ingress do máy chủ sở hữu độc lập với các stack
ứng dụng. Các thao tác điều khiển bằng manifest dùng `expectedGeneration` cho các kiểm tra
compare-and-swap, nhờ đó một kế hoạch cũ không thể ghi đè lên trạng thái chủ sở hữu mới hơn:

- `omnitron --json infra ingress configure <host.json>` — thiết lập proxy máy chủ bất biến một lần
- `omnitron --json infra ingress status` — đọc các generation đã cấu hình và đã quan sát, `ownerRevisions` và `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kiểm tra tiếp nhận chỉ đọc (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — chuẩn bị dàn dựng bất biến + chạy `nginx -t` thực tế (`nativeConfigValidated: true`, trả về `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — công bố symlink nguyên tử + xác nhận qua loopback (hỗ trợ `preparedOwnerRevision` và `takeover` kế thừa ban đầu)
- `omnitron --json infra ingress remove <manifest.json>` — gỡ bỏ một chủ sở hữu `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — hoàn tác một chủ sở hữu bằng `fromGeneration`, `expectedGeneration` và `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — hoàn tác quá trình bàn giao nguồn gốc kế thừa ban đầu ở sequence-1 trước khi một tenant khác tham gia
- `omnitron --json infra ingress recover` — đối soát nhật ký công bố hoặc tiếp quản bị gián đoạn

Xem [Ingress công khai do máy chủ sở hữu](./infrastructure.md#host-owned-public-ingress) để biết schema của manifest và các điều kiện tiên quyết cho việc tiếp quản.

Đối với cửa sổ bảo trì có kiểm soát, hãy giữ nguyên các tên miền, TLS và
cổng đặt trước của chủ sở hữu, đồng thời dùng `[{ "path": "/", "deny": 503 }]` cho từng location của route.
Xác thực và áp dụng trước khi thay đổi các dịch vụ hoặc điểm gắn kết tĩnh của nó. HTTPS trả về
`503`, `Retry-After: 60` và `Cache-Control: no-store`; các chủ sở hữu khác vẫn giữ nguyên
route của họ. Giữ lại generation trước đó và phiên bản chủ sở hữu bảo trì cho
`infra ingress restore`. Chỉ mở lại lưu lượng sau khi các kiểm tra sẵn sàng nội bộ đạt yêu cầu.
Việc khôi phục ingress chỉ thay đổi định tuyến, không thay đổi tiến trình ứng dụng hay dữ liệu. Trạng thái bảo trì
được duy trì qua các lần khởi động lại daemon cho tới khi có một lần công bố hoặc khôi phục tường minh.

## Truy cập Console và SSH tương tác {#console-access-and-interactive-ssh}

`omnitron access` và `omnitron terminal` sử dụng cùng dịch vụ và chính sách như Console.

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

Xem [Truy cập Console](./access.md) để biết cách nhập mật khẩu, phân trang tài khoản và thay đổi vai trò nguyên tử. Xem [Không gian làm việc SSH](./terminal.md) để biết về ghim máy chủ được xác minh độc lập, quyền sở hữu phiên và ngắt kết nối bằng `Ctrl+]`.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Ký bản đăng ký đã rà soát trên máy chủ vận hành ngoại tuyến. Cung cấp `--key-file` và `--output` để ghi bản đăng ký công khai đã ký. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Các quyền RPC hiệu lực từ daemon đang chạy |
| `omnitron access users` | Danh bạ tài khoản an toàn, kèm con trỏ tiếp nối |
| `omnitron access create` | Tạo tài khoản với mật khẩu được đọc từ dấu nhắc ẩn hoặc stdin |
| `omnitron access role` | Thay đổi vai trò theo cơ chế compare-and-swap và thu hồi phiên |
| `omnitron access revoke` | Thu hồi các phiên của một tài khoản |
| `omnitron node ssh-key` | Kiểm tra hoặc tin cậy tường minh dấu vân tay máy chủ |
| `omnitron node ssh` | Shell tương tác thông qua Xec |
| `omnitron terminal list` | Liệt kê các phiên thuộc quyền sở hữu của người gọi này |
| `omnitron terminal close` | Đóng một terminal đang sở hữu |

## Không gian làm việc tệp {#file-workspace}

`omnitron files` dùng chung dịch vụ tệp được kiểm toán của Console. Các lệnh bao gồm `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` và `upload-abort`. Tất cả đều hỗ trợ `--json`; các thao tác thay đổi có kiểm tra sử dụng một `--version` đã quan sát. Đối với một thư mục, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` chọn tường minh tệp lưu trữ hoặc thư mục được khôi phục; `archive-formats --node <source> --to-node <destination>` thăm dò cặp node. Xem [Không gian làm việc tệp](./files.md) để biết các cờ, ví dụ, quyền sở hữu, giới hạn và khôi phục.

JSON trạng thái/dừng stack bao gồm một `stopOperation` bền vững với xác nhận theo từng node.
Phản hồi bị mất được coi là chưa xác nhận, và CLI thoát với mã lỗi cho tới khi mọi node bắt buộc
xác nhận dừng. Xem [dừng stack có xác nhận](./projects.md#confirmed-stack-stops)
để biết về thử lại, các liên kết cấp phát hiện có và điều kiện tiên quyết khi nâng cấp.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — từng thành phần đảm nhiệm gì
- [Daemon](./daemon.md) — `up` / `down` thực sự làm gì
- [Tham chiếu dịch vụ](./services-reference.md) — bề mặt RPC mà mọi lệnh
  CLI nhắm tới
- [Console](./console.md) — giao diện đồ họa tương đương
