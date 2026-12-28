---
sidebar_position: 3
id: "vi/omnitron/cli"
slug: "/vi/docs/omnitron/cli"
title: "Tham chiếu CLI"
description: "Tra cứu lệnh theo tác vụ, kiểm tra phạm vi cấp phép của bản rà soát và tìm hướng dẫn vận hành tương ứng."
locale: "vi"
canonicalId: "omnitron/cli"
canonicalSha256: "01331071f3733e12"
---

# Tham chiếu CLI {#cli-reference}

`omnitron <command>` là tệp nhị phân duy nhất. Các lệnh quản lý sử dụng Netron RPC
thông qua `~/.omnitron/daemon.sock`. Các lệnh build cục bộ, cấu hình và migration
thực thi trong tiến trình CLI; các migration của ứng dụng có thể chạy mà không cần
daemon đang hoạt động.

Dùng `omnitron <group> <command> --help` để kiểm tra các tùy chọn trong bản cài đặt của bạn. Trang này bám theo [bản sửa đổi nguồn trong chỉ mục API](../reference/api-index.mdx). Một số lệnh yêu cầu controller mới hơn phiên bản nằm trong gói đã phát hành.

## Kiểm tra một node đang chạy {#check-a-running-node}

Bắt đầu với các kiểm tra chỉ đọc. Thay `edge` bằng một tên trong danh sách.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Điều bạn muốn biết | Xem ở đâu |
| --- | --- |
| Mã nguồn nào đã gửi yêu cầu? | Phiên bản CLI thuộc về máy đang chạy lệnh, ngay cả đối với yêu cầu từ xa. |
| Toàn bộ node đã được cập nhật chưa? | So sánh gói và Git commit ở từng hàng backend, owner và guardian. Quá trình chuyển giao backend có thể để các vai trò khác ở bản build cũ hơn. |
| Dữ liệu quan sát có còn mới không? | Kiểm tra **Owner RPC**, thời gian tồn tại của dữ liệu quan sát và owner epoch trước khi diễn giải trạng thái tiến trình. |
| Tại sao một ứng dụng đang chạy lại không có PID? | Một nhóm có thể có nhiều tiến trình. Mở rộng cửa sổ terminal và đọc các hàng tiến trình thụt lề để xem tên, trạng thái và PID của chúng. Dấu gạch ngang nghĩa là không có PID nào được cung cấp cho hàng đó. |
| Ứng dụng đã sẵn sàng phục vụ yêu cầu chưa? | Dùng `omnitron stack status <project> <stack>` để xác nhận trạng thái sức khỏe và bản phát hành. Một tiến trình đang trực tuyến vẫn có thể đang chờ một thành phần phụ thuộc. |

Các peer cũ hơn có thể lược bỏ phiên bản hoặc tiến trình con. Hãy coi `not reported` là thiếu bằng chứng. Đối với tự động hóa, hãy gọi `omnitron --json remote status edge` và kiểm tra các vai trò cùng thế hệ ứng dụng được trả về.

## Kiểm tra một stack {#inspect-one-stack}

Chọn một câu hỏi và nhập các tên từ `omnitron stack list`. Trình tạo này
chỉ định dạng các lệnh chỉ đọc. Các tên được giữ nguyên trong trình duyệt của bạn.
Hãy tự chạy lệnh thu được trên controller đích.

<StackInspection hydrate="visible" locale="vi" />

Ví dụ: bắt đầu với một ảnh chụp nhanh, sau đó chờ hai lần quan sát khỏe mạnh
của cùng các tiến trình đó. Đổi `reports` và `dev` thành project và stack của bạn.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Tại sao phải chờ hai lần?** Một tiến trình thay thế có thể trực tuyến giữa hai lần quan sát.
CLI kiểm tra thế hệ, PID và số lần khởi động lại của từng tiến trình, cùng với
bằng chứng về bản phát hành, khởi chạy và hạ tầng. Một thay đổi về danh tính
sẽ bắt đầu một cặp quan sát mới. Nếu hết thời gian chờ, stack vẫn giữ nguyên không thay đổi.

Nếu thiếu một điều kiện tiên quyết, hãy [kiểm tra các thay đổi dự kiến](#stack-management)
trước khi quyết định khởi động. Đối với truyền tải từ xa, hãy đối chiếu thao tác
với [bản ghi triển khai](#trace-a-deployment). Bạn cũng có thể
[kiểm tra cùng phạm vi trong Console](./console.md#workspace-and-stack-scope).

## Tùy chọn toàn cục {#global-options}

| Tùy chọn / Biến môi trường                | Tác dụng                                               |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | Đầu ra JSON cho máy đọc; tắt spinner và định dạng màu |
| `--version`                               | In phiên bản CLI                                       |
| `--help`                                  | Trợ giúp cho từng lệnh                                 |

Các lệnh hỗ trợ `--json` trả về một kết quả `{ "ok": true, "data": ... }`
trên stdout; lỗi dùng `{ "ok": false, "error": ... }` trên stderr. Đầu ra cho máy đọc
là một hợp đồng hành động tường minh. Các lệnh không hỗ trợ sẽ từ chối cờ này **trước khi
tải hoặc thực thi hành động của chúng**, với mã thoát `2`, mã lỗi
`JSON_OUTPUT_UNSUPPORTED` và `outcome: "not-started"`; chúng không thực hiện
thao tác rồi mới báo lỗi về đầu ra. Điều này cũng áp dụng cho
`OMNITRON_OUTPUT=json`, các lệnh lồng nhau và các bí danh.

Một lệnh JSON đã khai báo nhưng kết thúc mà không trả về kết quả sẽ báo
`JSON_OUTPUT_CONTRACT_VIOLATION` và `outcome: "unknown"`. Thao tác của nó có thể đã
hoàn tất: hãy kiểm tra trạng thái trước khi thử lại. Các lệnh hữu hạn sẽ xác thực đầu ra
và xả sạch stdout cùng stderr trước khi thoát, để các bản xuất nhật ký lớn vẫn toàn vẹn
khi được pipe sang tiến trình khác. Hãy kiểm tra cả kết quả JSON lẫn mã trạng thái thoát.

## Danh mục lệnh {#command-index}

| Nhóm | Lệnh |
| ---- | ---- |
| **Vòng đời daemon** | `up`, `down`, `ping`, `kill` |
| **Cài đặt và thay thế backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Cập nhật runtime cục bộ** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Giám sát cấp hệ điều hành** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Build & phát hành trên controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Chấp nhận bản phát hành** | `stack check-release <project> <stack> <id>` |
| **SDK phát triển** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Project** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topology** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Vòng đời ứng dụng & watch** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Thông tin & hệ thống** | `list` (bí danh `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Giám sát vận hành** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Mở rộng quy mô** | `scale` |
| **Chẩn đoán** | `doctor`, `inspect`, `exec`, `env` |
| **Schema cơ sở dữ liệu** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remote** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery), [chuẩn bị gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Secrets** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **Triển khai** | `deploy [project]`, `deploy build` |
| **Hạ tầng & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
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
phụ thuộc khi khởi tạo vào SQLite riêng tư mà không khởi động ứng dụng. Lệnh này yêu cầu quyền admin,
sử dụng các tiến trình đọc tách biệt có giới hạn và trả về lỗi theo từng ứng dụng trong khi
vẫn giữ lại siêu dữ liệu thành công gần nhất. Quyền đọc đồ thị vẫn khả dụng cho người xem.
Hãy làm mới sau khi build lại ứng dụng hoặc thành phần phụ thuộc; kiểm tra thời điểm nguồn/thu thập và
các cảnh báo độ phủ bằng `project topology` hoặc `topology show`.

Dùng `omnitron topology refresh <project> <stack> --release <id>` để đọc các khai báo
của một ứng viên đã chuẩn bị cho một stack cục bộ được sở hữu độc lập.
Quản trị viên có thể thu thập chúng trong khi bản phát hành trước đó vẫn đang chạy. Xem
[chuẩn bị bản phát hành cục bộ](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` đọc cấu hình đã thiết lập, vị trí đặt mong muốn và
vị trí đặt quan sát được. `export` ghi ra JSON khả chuyển; `draft <project> <stack> <file>` lưu một
bản nháp có bảo vệ phiên bản; `plan` xác thực bản nháp đó; `apply <project> <stack> <plan-id>`
chấp nhận đích đến đó. Việc chấp nhận không làm thay đổi cấu hình thực thi hay chạy
migration. Xem [rà soát topology, quyền hạn và giới hạn](./topology.md).

## Migration cơ sở dữ liệu {#database-migrations}

`omnitron migrate [status|verify|up|down]` sử dụng `omnitron.migrations.ts` theo
mặc định. `--config` chọn một tệp cấu hình; `--daemon` chỉ định rõ ràng
cơ sở dữ liệu daemon. `up --dry-run` xem trước, `up --to NAME` chọn một tiền tố, và
`down --steps N` hoàn tác một hậu tố. `verify` thoát với mã 2 khi tính toàn vẹn
không xác định hoặc không khớp. Việc chạy trực tiếp `up` và `down` yêu cầu bản cài đặt độc lập. Đối với thay đổi schema trên controller dạng cụm, hãy dùng quy trình backend schema đã qua rà soát. Xem [cấu hình và khôi phục migration](./migrations.md).

## Thay thế backend {#backend-replacement}

`backend status --json` báo cáo xem daemon đang chạy có hỗ trợ thực thi thường trú (resident execution) hay không. `backend upgrade <sealed-dist> --check` xác thực bản ứng viên và artifact rollback. Khi không có `--check`, lệnh này chỉ thay thế backend ở chế độ thường trú. `backend abort <checkpoint>` hủy quá trình chuẩn bị trước khi ngừng phiên bản cũ; `backend recover <checkpoint>` từ chối chiếm quyền một backend đang hoạt động không liên quan; lệnh này có thể đối soát phiên bản kế nhiệm đã được xác minh khi quá trình công bố lựa chọn khởi động bị gián đoạn.
Truyền `--check` (`omnitron --json backend recover <checkpoint> --check`) để kiểm tra chỉ đọc đối với một quá trình kích hoạt bị gián đoạn trong lúc API công khai của backend không khả dụng; `--check` không bao giờ cấp quyền điều khiển, ghi biên nhận hay khởi động backend.
Đối với cài đặt người dùng macOS được quản lý có nguồn chuẩn bị được khôi phục đã phát hành chứng chỉ sẵn sàng rồi thoát ở trạng thái giữ `unconfirmed`, hãy chạy `omnitron --json backend recover --certified-source --check` để kiểm tra bản ghi đã chứng nhận và `omnitron --json backend recover --certified-source --review <sha256>` để cấp phép tiếp tục trên cùng bản phát hành mà không kết hợp với tham số checkpoint hoặc các cờ khôi phục khác. Việc truyền `--review` cùng với một checkpoint theo vị trí sẽ bị từ chối để thao tác kiểm tra không vô tình thực thi việc khôi phục.

`omnitron backend install <sealed-runtime>` sao chép một bản phát hành đã xác minh vào bộ lưu trữ vĩnh viễn mà chưa kích hoạt. `omnitron backend installation --json` báo cáo lựa chọn khởi động và quá trình kích hoạt chưa hoàn tất của nó. `omnitron backend select <sha256>` chỉ chọn một bản phát hành đã cài đặt khi cả backend và execution owner đều đã dừng. Các cài đặt đang chạy sử dụng `backend upgrade`; lệnh này cam kết lựa chọn sau khi đã sẵn sàng và giữ lại bản rollback. Trình khởi chạy ổn định là `$OMNITRON_HOME/runtime/bin/omnitron`.

Trình khởi chạy đi theo CLI đã chọn trong khi vẫn giữ bootstrap quản lý riêng cho việc khôi phục. Nếu một lần cập nhật trước đó để lại trình khởi chạy ở bản phát hành cũ hơn, hãy chạy `omnitron backend launcher --json` bằng CLI hiện tại. Thao tác này xác minh runtime đã cài đặt được chọn và làm mới trình khởi chạy một cách nguyên tử dưới khóa cài đặt. Nó không chọn backend khác hay khởi động lại dịch vụ hoặc ứng dụng, đồng thời từ chối một quá trình kích hoạt chưa hoàn tất. Các lệnh gọi trợ giúp và phiên bản thông thường đọc lựa chọn riêng tư mà không lặp lại bước thẩm định đầy đủ artifact backend; việc khởi động và chuyển đổi backend vẫn xác minh toàn bộ sealed runtime.

Trước khi lên lịch khởi động lại owner, hãy cài đặt bản ứng viên, sau đó chạy CLI của bản đó đối chiếu với instance.

```sh
omnitron --json backend select <installed-sha256> --check
```

Kết quả sẽ xác định bản phát hành hiện tại, bản phát hành đề xuất và phạm vi migration. Bạn có thể chạy bước kiểm tra này khi các ứng dụng vẫn đang trực tuyến. Quá trình lựa chọn sẽ lặp lại các kiểm tra dưới khóa cài đặt sau khi backend và owner đã dừng. Một worker được giám sát độc lập với điều phối cụm bị tắt sẽ so sánh toàn bộ sổ đăng ký migration SQLite của mình ở cả hai bản phát hành. Các controller, worker đã ghi danh và các cài đặt chưa chứng minh được vai trò được quản lý sẽ so sánh cả hai sổ đăng ký. Các migration worker bị thay đổi đòi hỏi một bước chuyển đổi dữ liệu riêng biệt. Một lần kiểm tra lựa chọn nguội thành công không chứng minh tính tương thích của owner đang chạy. Hãy dùng `backend upgrade --check` cho quyết định đó.

Việc rà soát backend nóng yêu cầu `backendHandoffReviewProtocol: 1` trên controller và guardian. `backend upgrade <sealed-dist> --check --json` báo cáo controller đã được rà soát, bản tóm tắt cấu hình và các lượt sao lưu chính xác. Khi áp dụng, hệ thống chỉ có thể hủy các lượt thuộc quyền sở hữu đó thông qua revision nhật ký của chúng. Bản ứng viên vẫn xác thực checkpoint đã đóng băng trước khi ngừng phiên bản cũ; việc rà soát không phát hành chứng chỉ khôi phục. Các kết quả chưa rõ và các lượt sao lưu mới sẽ chặn quá trình chuyển đổi. Một lần nâng cấp độc lập thực hiện bước thẩm định mới ngay trong lệnh đó; lệnh `--check` riêng lẻ chỉ là kiểm tra, không phải sự phê duyệt lâu dài. Các kế hoạch fleet và local-sync giữ nguyên thẩm quyền đã được rà soát qua các lần gọi.

Đối với các dịch vụ độc lập được hỗ trợ, `omnitron backend guardian prepare <sealed-runtime>` ghi lại một kế hoạch chuyển đổi riêng tư. `omnitron backend guardian apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó trong khi vẫn giữ nguyên execution owner và các tiến trình ứng dụng. Bản phát hành backend hiện có được khôi phục dưới guardian đã cập nhật.

`omnitron backend schema prepare <sealed-runtime>` đọc cơ sở dữ liệu master và lưu một kế hoạch cho các phần bổ sung tương thích đã được rà soát tường minh. `omnitron backend schema apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó dưới khóa migration dùng chung. Sau khi rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` gắn chính phần mở rộng đã áp dụng đó vào một bản ứng viên đã sửa lỗi, đồng thời kiểm tra các runtime gốc và lịch sử cơ sở dữ liệu chính xác. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` yêu cầu chính xác kế hoạch đã áp dụng đó cho việc nâng cấp hoặc rollback giữa hai bản phát hành đóng gói (sealed release) của nó. Các cầu nối cũ, định nghĩa bị thay đổi, cơ sở dữ liệu lạ và chuyển đổi schema trên node cục bộ đều bị từ chối.

**Từ Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` chấp nhận một lựa chọn nguội sau khi phần mở rộng master đã được áp dụng từ trước. Lệnh này kiểm tra biên nhận riêng tư đã công bố, các bản phát hành đóng gói gốc, cơ sở dữ liệu thực tế và toàn bộ lịch sử migration. Một bản ứng viên sau đó phải có cây migration của master và node giống hệt với đích của kế hoạch. Lệnh này chỉ kiểm tra cơ sở dữ liệu; nó không áp dụng migration cũng như không phê duyệt một phần mở rộng mới. Việc lựa chọn thực tế vẫn yêu cầu backend và owner đã dừng. `--check` cũng thực hiện rà soát hạ tầng thông thường và có thể từ chối khi còn thao tác khác chưa được giải quyết.

Hãy sử dụng CLI của bản ứng viên cho lệnh `backend upgrade --check`. Lệnh này kiểm tra các hợp đồng vòng đời được owner khai báo trước khi rút tải (drain) hoặc ủy quyền; một owner không tương thích đòi hỏi phải có bước chuyển đổi owner được lên kế hoạch trước. `backend status --json` bao gồm `execution.ownerCapabilities` khi backend báo cáo thông tin này.

### Khôi phục sau sự cố execution owner {#recover-after-an-execution-owner-crash}

Việc owner thoát không sạch có thể khiến các tiến trình ứng dụng vẫn tiếp tục chạy. Một owner mới không thể tiếp nhận các handle tiến trình gốc của chúng, và quy trình khởi động thông thường sẽ từ chối một biên nhận thoát không sạch trong cùng lần khởi động máy (boot). Hãy bảo toàn bằng chứng sự cố và chuẩn bị quy trình rút tải cùng rollback riêng cho node trước khi dừng các ứng dụng còn sống.

Trên macOS dùng launchd hoặc Linux dùng các dịch vụ hệ thống systemd, `omnitron backend owner-reconcile prepare <worker-pids>` niêm phong một kế hoạch khôi phục riêng tư. Hãy cung cấp mọi PID của ứng dụng, worker và tiến trình con cháu đã được ghi nhận trước khi xảy ra sự cố dưới dạng danh sách phân tách bằng dấu phẩy, bao gồm cả các tiến trình không phải Node. Kế hoạch này gắn kết vòng đời tiến trình, phiên khởi động của máy chủ, các dịch vụ đã cấu hình, nhật ký controller và biên nhận owner thoát không sạch. Linux cũng ghi lại các cgroup đã cấu hình; macOS ghi lại domain launchd, phiên khởi động gốc, các tiến trình con cháu quan sát được và nhóm tiến trình được giữ lại của chúng. Lệnh này chỉ ghi các bản ghi kế hoạch/niêm phong riêng tư; nó không mở SQLite, không dừng dịch vụ hay gửi tín hiệu cho ứng dụng. Các kế hoạch đã thay đổi hoặc kế hoạch cũ chưa được niêm phong đòi hỏi phải chuẩn bị lại từ đầu.

Sau bước rút tải đã được phê duyệt riêng, `omnitron backend owner-reconcile acknowledge <absolute-plan>` yêu cầu các định danh owner cũ phải đã chết, cả hai dịch vụ đã cấu hình đều đã dừng, các nhóm sở hữu quan sát được phải trống, mọi vòng đời đã ghi nhận đều đã kết thúc và các socket thực thi không còn trong kernel. Các quan sát không rõ hoặc chưa đầy đủ, cũng như thay đổi về cấu hình, nhật ký, phiên khởi động hoặc kế hoạch sẽ khiến việc khôi phục bị từ chối. Chỉ socket owner đã được chứng minh là cũ hỏng mới có thể bị xóa. Biên nhận thoát không sạch ban đầu được lưu trữ lại; nó không bao giờ bị sửa đổi để khai báo là đã tắt máy sạch sẽ.

Trên macOS, bằng chứng này bao gồm các định danh được cung cấp, các tiến trình con cháu quan sát được và các nhóm tiến trình được giữ lại. Người dùng launchd thông thường không có cơ chế cô lập tương đương cgroup: một tiến trình đã tách rời và đổi tiến trình cha mà chưa từng được ghi nhận trong nhóm đó không thể được phát hiện một cách đáng tin cậy. Hãy bao gồm các tiến trình con cháu được ghi nhận độc lập và kiểm tra kỹ quá trình rút tải; đừng coi kết quả tìm kiếm tên tiến trình trống là bằng chứng. Các quan sát gốc từ `ps`, `launchctl`, `sysctl` và `lsof` đều phải thành công.

Rào chắn khởi động của macOS sử dụng `kern.bootsessionuuid`, dùng chung với bước kiểm tra vòng đời tiến trình. Chuỗi `kern.boottime` trước đây có thể bị trôi lệch trong khi cùng một kernel vẫn đang chạy; dấu thời gian thay đổi không bao giờ chứng minh được máy đã khởi động lại. Một biên nhận cũ không sạch cần được đối soát tường minh ngay cả khi văn bản của nó khác đi. Một kế hoạch mới sẽ gắn kết với UUID hiện tại trong khi vẫn bảo toàn toàn bộ biên nhận gốc và mã băm của nó. Các kế hoạch cũ dựa trên chuỗi thời gian khởi động phải được chuẩn bị lại. Các biên nhận cũ thực sự sạch vẫn đủ điều kiện cho quá trình khởi động bình thường. Các định danh trình ghi log cũ hoặc sai định dạng sẽ giữ trạng thái chưa xác nhận trong khi PID của chúng còn sống; thông tin chẩn đoán sẽ giải thích sự không chắc chắn này và việc khôi phục chỉ tiếp tục sau khi đã xác lập được tiến trình gốc thực sự chết.

Một owner thay thế tương thích chỉ tiêu thụ xác nhận này một lần dưới khóa kernel trước khi khởi động các ứng dụng. Linux dùng `flock`; macOS dùng `lockf` gốc. Node giữ lại bộ mô tả tệp đang khóa sau khi trình trợ giúp thoát; khi tiến trình chết, khóa sẽ tự giải phóng mà không cần xóa tệp khóa hay tin cậy vào một PID cũ. Một bản ghi tiêu thụ bền vững cũng ngăn việc phát lại khi bước công bố xác nhận cuối cùng bị lỗi. Các bản ghi riêng tư này bảo vệ khỏi tình trạng tranh chấp vô ý và quá trình khôi phục bị gián đoạn; chúng không phải là chứng thực bảo mật chống lại một tiến trình khác có cùng UID hệ thống tệp.

Một lần khởi động thất bại đòi hỏi kế hoạch mới và bằng chứng gốc mới. Một runtime cũ hơn không có hợp đồng khôi phục này chỉ có thể được khôi phục sau khi một bản thay thế đã hoàn tất một lần tắt máy thực sự sạch. Đừng hứa hẹn việc rollback không điều kiện về tệp nhị phân cũ sau một sự cố owner khác. Cơ chế tự động tiếp nhận các tiến trình mồ côi chưa được triển khai.

Xem [các yêu cầu, chuyển đổi lần đầu và khôi phục](./backend-handoff.md).

## Cập nhật runtime cục bộ {#local-runtime-updates}

`omnitron runtime` đảm nhận việc xác minh artifact gốc. `omnitron runtime update`
đảm nhận quá trình chuyển đổi được rà soát của hệ thống giám sát cục bộ, Console và các stack đã ghi nhận.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron runtime verify <directory>` | Xác minh các tệp đã niêm phong, liên kết, bit thực thi và tính tương thích của máy chủ mà không thực thi bản ứng viên |
| `omnitron runtime update prepare <runtime>` | Cài đặt bản ứng viên đã xác minh và ghi nhận bản cài đặt hiện tại, các lựa chọn stack, hạ tầng và kế hoạch khôi phục |
| `omnitron runtime update apply <digest>` | Kiểm tra lại và áp dụng chính xác kế hoạch SHA-256 đó một lần |
| `omnitron runtime update status [digest]` | Đọc biên nhận bền vững ở chế độ ngoại tuyến. Cung cấp digest cũng sẽ kiểm tra bản ứng viên đã cài đặt. |
| `omnitron runtime update reconcile <digest>` | Chấp nhận một bản ứng viên đang phục vụ đã được quan sát đầy đủ mà không dừng, khởi động hay phát lại thao tác |
| `omnitron runtime update recover <digest>` | Giải phóng quá trình tiếp nhận bị gián đoạn trước khi tắt, hoặc khôi phục và kiểm tra bản cài đặt trước đó sau khi chuyển đổi tiến trình |
| `omnitron runtime update reserve <directory>` | Đăng ký một workspace build tạm thời dưới khóa dọn dẹp cục bộ trước khi build |
| `omnitron runtime update discard <directory>` | Giải phóng và xóa một workspace build tạm thời đã đăng ký khi không còn cần thiết |

Đặt `OMNITRON_UPDATE_PROGRESS=1` để phát ra các sự kiện tiến trình phân tách bằng dòng mới trên
stderr trong quá trình chạy `omnitron --json runtime update`. Đối với phạm vi phát triển không thay đổi
trong một bản checkout Omnitron sạch, `pnpm exec xec update local-auto --status`
kiểm tra biên nhận hiện tại và `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
xem trước hoặc áp dụng commit đủ điều kiện tiếp theo thông qua `local-sync`.

Để theo dõi tiến trình trong quá trình cập nhật cục bộ, hãy chạy `omnitron runtime update status`.
Các agent có thể dùng `omnitron --json runtime update status --journal`
để đọc biên nhận ngay cả khi daemon đang dừng hoặc bản ứng viên không khả dụng.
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
`pnpm exec xec update local-sync --status` sau khi nhận được phản hồi bị gián đoạn; không
lặp lại một thao tác chưa chắc chắn. Nếu bản ứng viên đã phục vụ đúng trạng thái được rà soát,
hãy dùng `pnpm exec xec update local-sync --review <digest> --reconcile`.
Việc khôi phục sử dụng `pnpm exec xec update local-sync --review <digest> --rollback`.
Thư mục cache phải thuộc quyền riêng tư của người dùng hiện tại. Xec tái sử dụng một runtime
đã xác minh cho cùng một commit và trình tạo Node gốc; một bản checkout đã thay đổi yêu cầu
chuẩn bị mới. Trong bản checkout phát triển, nó cũng tự động phát hiện bản build phát hành
cục bộ đã hoàn tất cho chính xác commit, nền tảng, kiến trúc và phiên bản Node đó.
Các byte được xác minh cục bộ trước khi sử dụng, không cần thêm bản build, bản sao lưu trữ hay
yêu cầu CI nào khác. Một artifact được chọn không hợp lệ sẽ thất bại khi xác minh thay vì âm thầm
chuyển sang một bản build khác. Quá trình chuẩn bị không kích hoạt runtime.

**Từ Omnitron 0.4.13:** quá trình chuẩn bị trên máy chủ giữ lại bằng chứng hệ thống tệp
cục bộ theo tiến trình của mục tiêu đã xác minh. Việc tái sử dụng sẽ kiểm tra danh tính, quyền,
quyền sở hữu và thời gian thay đổi của từng mục mà không đọc lại cùng nội dung. Một tệp,
liên kết hoặc manifest bị thay đổi sẽ làm mất hiệu lực bằng chứng đó; việc khôi phục lại các byte cũ cũng không thể khôi phục hiệu lực của nó.
Một tiến trình mới hoặc một bản sao riêng biệt sẽ xác minh độc lập. Một đường dẫn và
SHA-256 đã tuần tự hóa không bao giờ cho phép bỏ qua bước xác minh.

Quá trình đóng gói sao chép đồng thời tối đa bốn gói độc lập. Quá trình cài đặt đẩy xuống đĩa
tối đa 16 tệp thông thường cùng lúc, sau đó mới đến các thư mục sau các phần tử con của chúng. Mỗi
giai đoạn chờ I/O đã tiếp nhận của mình hoàn tất trước khi trả về lỗi, và quá trình cài đặt
chỉ phát hành sau khi xác minh và tính bền vững thành công. Các giới hạn này giúp giảm công việc tuần tự
mà không làm thay đổi cơ chế sao lưu, trạng thái đang chạy hay việc tiếp nhận rollback.

Trong các bản build kho mã nguồn Omnitron có chứa `1ffcb13c`, `local-stage` trả về
biên nhận cài đặt ngay khi runtime niêm phong được cài đặt. `local-sync`
trả về kế hoạch đã chuẩn bị để rà soát. Một tiến trình riêng biệt sẽ thu hồi thư mục
build tạm thời. Giữ nguyên cùng `OMNITRON_DEV_CACHE` khi kiểm tra quá trình dọn dẹp.

Chạy `pnpm exec xec update local-cleanup --status` để xem từng workspace đã đăng ký,
lần thử xóa gần nhất và bất kỳ lỗi nào. Sau khi bị gián đoạn, chạy
`pnpm exec xec update local-cleanup` để tiếp tục. Worker sẽ kiểm tra danh tính của thư mục
và khóa build trước khi xóa. Runtime đã cài đặt và biên nhận cập nhật
vẫn luôn khả dụng trong suốt quá trình dọn dẹp.

Quá trình chuẩn bị là chỉ đọc đối với công việc đang chạy. Kế hoạch của nó nêu rõ các lần thử
sao lưu thuộc sở hữu cục bộ mà việc áp dụng bản cập nhật có thể hủy. Các thao tác khôi phục,
kết quả không xác định và các thao tác không có xác nhận sở hữu cục bộ vẫn chặn
việc tiếp nhận; chúng không bao giờ được coi là hủy thành công.

Tình trạng sức khỏe của ứng dụng đã chuẩn bị vẫn là ngưỡng chấp nhận cho đến bước xác minh cuối cùng.
Khi chạy `apply`, tình trạng sức khỏe kém hơn sẽ bị từ chối trước khi tiếp nhận hoặc thay đổi tiến trình;
kế hoạch đã rà soát không bị thay thế bằng một mức cơ sở yếu hơn. Chỉ riêng việc cải thiện
vẫn bảo toàn digest. Các thay đổi khác, bao gồm thế hệ ứng dụng,
cấu hình, vai trò và hạ tầng, vẫn yêu cầu các kiểm tra hiện có.
Điều này không làm cho một đợt xoay vòng worker tương thích với kế hoạch trước đó. Xem
[ranh giới triển khai và kích hoạt](./backend-handoff.md#choose-the-update-mechanism).

Ảnh chụp khởi động lại riêng tư giữ nguyên toàn bộ digest toàn vẹn của nó. Việc so sánh
ý định khởi động lại chỉ loại trừ dấu thời gian `loadedAt` của dự án, do đó việc tải lại các định nghĩa
giống hệt nhau không làm mất hiệu lực kế hoạch. Cấu hình, thứ tự khởi chạy, môi trường,
các lựa chọn phát hành và danh tính chủ sở hữu/danh mục tài nguyên vẫn được ràng buộc.

Bước chấp nhận cuối cùng quan sát các vai trò, ứng dụng, tình trạng sức khỏe, trình theo dõi mã nguồn, các định nghĩa
khởi chạy được giữ lại, Console và các container gốc dưới một thời hạn 15 phút duy nhất.
Một quan sát khởi động hoặc sẵn sàng đang chờ xử lý một cách rõ ràng có thể ổn định trong ngân sách thời gian đó.
Ý định thay đổi hoặc quyền sở hữu ngoại lai sẽ bị từ chối ngay lập tức. Một lượt đọc bị mất hoặc
quan sát hết hạn sẽ ghi nhận `recovery-required` mà không tự động loại bỏ một bản ứng viên có thể đang khỏe mạnh.
Kiểm tra biên nhận và đối soát trạng thái phục vụ hoàn chỉnh, hoặc yêu cầu khôi phục; cả hai thao tác đều không lặp lại một lần khởi động chưa chắc chắn.

Một CLI được build với `af43c7e3` báo cáo ngân sách thời gian đã hết hạn trong `details.timeoutMs`.
Khi một hệ thống con cung cấp một quan sát đang chờ xử lý, `details.lastObservation`
xác định giai đoạn, lý do và bất kỳ PID nào được báo cáo của nó. Lý do tương tự xuất hiện trong
`receipt.error` khi bạn kiểm tra bản cập nhật ngoại tuyến. Một quan sát `console`
có thể xác định một lần phát hành Console đang chờ xử lý. Một quan sát `applications` có thể
nêu tên ứng dụng đang chờ một thế hệ tiến trình mới.

Việc áp dụng digest đã rà soát trước tiên ghi nhận `draining`. Trong các bản build chứa
`d52ccdde`, một kế hoạch có `consolePublication` sẽ cấp phát container nginx mới
trong khi Console và các ứng dụng hiện tại vẫn đang phục vụ. ID gốc, cổng,
cấu hình và bản build được gắn của nó phải khớp với kế hoạch. Biên nhận ghi lại thời điểm
cấp phát bắt đầu và kết thúc trong `consoleAllocation.target`. Khi Console cũ
nhả địa chỉ của nó, controller sẽ khởi động chính container đó và đọc
dấu build của nó qua HTTP. Một phản hồi Docker bị mất sẽ được đối soát dựa trên ID đã ghi nhận.

Trên một phiên bản macOS chạy `d52ccdde`, launchd có thể hoàn tất việc dừng dịch vụ
trong khi container nginx ban đầu của nó vẫn giữ tên và cổng Console. Trong
trường hợp đó, bản cập nhật báo cáo `The canonical Console belongs to another
allocation` và tạm giữ việc khởi động ứng dụng. Lỗi tương tự có thể chặn quá trình khôi phục
trên bản build này. Kiểm tra ID ban đầu trong `plan.consolePublication.containerId`,
biên nhận cấp phát và bản build được phục vụ qua HTTP trước khi lên lịch
khôi phục có sự hỗ trợ của người vận hành. Bảo toàn container hiện có và cấu hình của nó
cho đến khi danh tính phục vụ được xác lập.

Trình điều phối được build với `d1068168` xác minh container nào đang giữ
tên công khai sau khi tắt có giám sát. Nó giải phóng bản tiền nhiệm đã rà soát
bằng ID Docker đầy đủ của nó trước khi khởi động controller được chọn. Nếu Docker làm mất
phản hồi, quá trình khôi phục sẽ quan sát ID đó bằng cùng một biên nhận loại bỏ. Một
container khác tại tên công khai sẽ chặn thao tác. Việc kiểm tra lại một bản cấp phát đã sẵn sàng
sẽ bảo toàn thời điểm đầu tiên nó trở nên sẵn sàng.

Khi tiếp nhận, controller tạm dừng các bản sao lưu mới và có thể hủy các lần thử
chưa hoàn thành được liệt kê trong kế hoạch. Một lần thử đã hoàn tất sẽ được quan sát mà không
phát lại nó. Controller
sau đó yêu cầu một chứng chỉ khôi phục mới và ý định khởi động lại không đổi
trước khi dừng bất kỳ tiến trình nào. Một lần thử sao lưu mới hoặc bản sửa đổi đang hoạt động bị thay đổi
sẽ yêu cầu một lượt rà soát mới. Controller đang phục vụ quảng bá
`runtimeRestartAdmissionProtocol: 1` cho hợp đồng tiếp nhận này.

Trạng thái tạm dừng tồn tại qua việc thay thế backend: controller mới đọc cùng biên nhận
cập nhật gốc trước khi khôi phục các lịch trình và tiếp nhận các hiệu ứng sao lưu. Các lịch trình đã lưu
tiếp tục hoạt động sau khi `accepted`, `rolled-back` hoặc `aborted` được lưu bền vững, ngay cả
khi phản hồi CLI bị mất. Trong khi bị giữ, một trình quan sát có phạm vi duy nhất sẽ kiểm tra lại
biên nhận sau một giây. Nó không bao giờ xóa các yêu cầu sao lưu không xác định hoặc ghi đè
lịch trình của người vận hành. `omnitron backup schedules` báo cáo trạng thái tạm dừng; trường JSON
`admission` của nó bao gồm digest/giai đoạn cập nhật hoặc lý do `unconfirmed` nếu
bằng chứng bị thiếu hoặc không hợp lệ.

Nếu quá trình tiếp nhận thất bại trước khi tắt, bản cập nhật giải phóng trạng thái tạm dừng của chính nó và ghi nhận
`aborted`; các ứng dụng tiếp tục chạy mà không cần khởi động lại để rollback. Một xác nhận giải phóng bị mất
sẽ để lại `draining` trong biên nhận. Việc khôi phục giai đoạn đó chỉ
giải phóng quyền tiếp nhận của chính kế hoạch đó, mà không dừng hay khôi phục các ứng dụng.
`omnitron backend status` tiếp tục báo cáo mọi hoạt động và các yếu tố chặn khôi phục.

Backend rollback cũng phải hỗ trợ khởi động stack đã rà soát, trừ khi mọi stack
đều đã có chính xác bản rà soát bảo toàn hạ tầng đã lưu. Việc cài đặt một bản ứng viên
mới không thêm khả năng này cho runtime trước đó. Đối với bản cài đặt cũ hơn,
trước tiên hãy kiểm tra chuyển đổi chỉ backend bằng
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Sau khi chuyển đổi đó được rà soát và kích hoạt, hãy chuẩn bị lại `local-sync`.
Bước chỉ backend bảo toàn owner và các ứng dụng; kế hoạch cục bộ tiếp theo
bao gồm việc khởi động lại chúng và giữ lại backend đã nâng cấp để rollback owner.
Xem [chuyển giao backend](./backend-handoff.md) để biết phạm vi và hợp đồng khôi phục của nó.

Các trình xác minh lập trình nhập `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` hoặc
`runtimeDigestRecord` từ `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` trả về một phép kiểm tra `assertUnchanged()` cho một ảnh chụp
hệ thống tệp đã xác minh (`RuntimeArtifact`). Một ảnh chụp bị thay đổi sẽ làm mất hiệu lực
bằng chứng; nó không phải là sự ủy quyền bền vững để thực thi hay kích hoạt.

## Truy vết quá trình triển khai {#trace-a-deployment}

Mở **Projects → Deployments** và chọn stack đích. Đối chiếu release ID và bên nhận với thao tác bạn đang theo dõi. Một lần truyền hoàn tất chỉ xác nhận việc đã gửi tới nơi. Hãy kiểm tra quá trình khởi chạy và tình trạng hoạt động của từng generation trước khi đóng cửa sổ.

| Giai đoạn | Lệnh và bằng chứng |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` ghi một định nghĩa Pipeline cho issuer đã chọn cùng các commit dự án và framework được ghim. Hãy xem xét tệp đầu ra trước khi lưu. |
| Kiểm tra | `omnitron pipeline show <id>` đọc một định nghĩa đã lưu, bao gồm cả các giá trị môi trường. Giữ bí mật đầu ra này. Sử dụng `omnitron pipeline status <runId>` cho một lần thực thi. |
| Xác minh bản sao khôi phục | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` xác minh bản sao PostgreSQL và MinIO đã dừng trên các node đã đăng ký. |
| Diễn tập migration | `omnitron stack prepare-rehearsal <project> <stack> <release>` sử dụng lượt chạy xác minh vật lý. Sau đó `omnitron stack rehearse-migrations <project> <stack> <release>` chạy registry ứng dụng đã được rà soát trên bản sao riêng tư đó. |
| Kiểm thử quay lui sau ghi | `omnitron stack plan-recovery <project> <stack> <release>` tạo ra một định nghĩa gắn với bản release quay lui, commit kiểm thử và node QA. Bước QA của nó chạy `omnitron pipeline qualify-recovery` với trình xác minh và đầu vào đã ghim. |
| Kiểm tra điều kiện tiếp nhận | `omnitron stack check-release <project> <stack> <release>` báo cáo liệu đích có chấp nhận bản release này hay không. Hãy xem xét các yếu tố chặn trước khi dừng bất cứ thứ gì. |

### Khôi phục phản hồi bị mất {#recover-a-lost-reply}

Trước tiên, hãy kiểm tra lượt chạy gốc bằng `omnitron pipeline reconcile <runId>`. Quá trình đối soát sẽ đọc các biên nhận. Chỉ riêng việc thiếu phản hồi không thể cho bạn biết liệu bên nhận đã hành động hay chưa.

- Đối với một bản release đã chọn, **xác nhận các generation đang chạy** bằng `omnitron stack confirm-start <project> <stack>`. Cung cấp `--release`, digest `--manifest` và `--node-id` ban đầu. Lệnh này kiểm tra các ứng dụng đang chạy mà không khởi chạy thêm bản sao nào khác.
- Đối với một lần dừng hoàn toàn, **xác nhận thao tác gốc** bằng `omnitron stack confirm-stop <project> <stack>`. Đối khớp `--operation`, `--source-node` và `--source-host` với lần dừng đã được rà soát.
- Đối với một bản cập nhật cục bộ bị gián đoạn, `omnitron runtime update resume-apps <digest> <project> <stack>` xem trước các ứng dụng bị bỏ qua sau khi một điều kiện tiên quyết thất bại. Xác minh danh sách được đề xuất trước khi truyền `--review`.

### Kiểm tra quá trình cài đặt bị gián đoạn {#inspect-an-interrupted-installation}

Đối với một giai đoạn thụ động bị gián đoạn, hãy sử dụng `omnitron fleet rollout inspect-stage-fence <node>` cùng một trình kiểm tra đủ điều kiện. Lệnh quản trị viên Linux tương ứng là `omnitron service inspect-stage-fence`. Lưu giữ kết quả quan sát và xác minh bằng chứng về host cũng như quá trình khởi động lại trước khi sử dụng `omnitron fleet rollout recover-stage-fence` hoặc lệnh tương ứng cục bộ là `omnitron service recover-stage-fence`.

`omnitron service recover-installation` rà soát một trình cài đặt đã ngừng hoạt động và lease của nó. Chỉ thu hồi lease đã được rà soát trên instance đã ghi danh. Bước nội bộ `omnitron fleet retain-bundles` thuộc về quy trình làm việc được quản lý. Hãy lưu giữ biên nhận của nó cùng với lượt chạy.

## Vòng đời daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Khởi chạy daemon ở chế độ nền. Tự động phát hiện
`omnitron.config.ts` tại thư mục làm việc hiện tại hoặc bất kỳ
thư mục cha nào.

| Tùy chọn                     | Tác dụng                                                |
| ---------------------------- | ------------------------------------------------------- |
| `-c, --config <path>`        | Đường dẫn tường minh tới `omnitron.config.ts`           |
| `-p, --project <name>`       | Tên dự án ban đầu (mặc định: tự động phát hiện từ CWD)  |
| `-f, --foreground`           | Chạy daemon gắn với terminal hoặc tiến trình giám sát   |
| `--no-infra`                 | Bỏ qua việc cấp phát hạ tầng Docker                     |
| `--no-watch`                 | Tắt tính năng theo dõi tệp trên toàn daemon             |
| `--master`                   | Lần chạy đầu: cấu hình làm master trong một cluster     |
| `--slave [host:port]`        | Lần chạy đầu: cấu hình làm slave; tùy chọn địa chỉ master |
| `--webapp` / `--no-webapp`   | Bật/tắt tự động khởi chạy giao diện Console             |

Khởi chạy ở chế độ foreground sẽ trao quyền điều khiển cho vòng đời daemon chứ không trả về trình xử lý thoát của CLI. Tiến trình tiếp tục phục vụ RPC sau khi khởi tạo; Titan đảm nhiệm việc tắt tiến trình. Nếu daemon đã đang chạy, một lệnh `up --foreground` khác sẽ báo cáo trạng thái đó và trả về mà không khởi chạy bộ điều khiển thứ hai.

### `omnitron down` {#omnitron-down}

Dừng daemon — dừng một cách tuần tự mọi dự án, stack và
container hạ tầng được quản lý thuộc quyền sở hữu của bản cài đặt độc lập này. Hỗ trợ cờ toàn cục
`--json` và thoát với mã khác 0 nếu việc tắt thất bại hoặc không thể kết nối tới daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Kiểm tra tính khả dụng của công cụ build, năng lực của builder đã cấu hình, các tác vụ đang chạy và đang chờ,
cùng khả năng hỗ trợ xuất bản lên kho lưu trữ dùng chung. Hỗ trợ `--json` cho các cổng kiểm tra CI hoặc
pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Liệt kê các tác vụ build của bộ điều khiển, có thể giới hạn theo một `[project]` đã đăng ký.
Hỗ trợ `--json` cho các client dạng agent hoặc CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Đọc một tác vụ build đơn lẻ theo ID, bao gồm các cổng kiểm tra, tiến độ và lỗi gần nhất.
Truyền `--follow` để theo dõi các chuyển đổi giai đoạn cho đến khi tác vụ ổn định; hỗ trợ
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Hủy một tác vụ build đang chờ hoặc đang thực thi theo ID mà không làm ảnh hưởng đến các slot
do những dự án khác nắm giữ. Hỗ trợ `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Đọc quyết định chấp thuận triển khai cho một stack cục bộ hoặc từ xa bằng chính
phương thức chỉ đọc giống như hộp thoại triển khai của Console. Hỗ trợ `--json` và
thoát với mã khác 0 khi bị từ chối.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: rà soát việc khởi động lại ứng dụng trên cùng owner và các container được giữ lại |
| `--prepared <digest>` | Kiểm tra lại một nguồn thay thế đã chuẩn bị chính xác |
| `--recovery-release <id>` | Rà soát một bản release quay lui đủ điều kiện cho các thao tác ghi trên schema đã migrate |
| `--recovery-run <uuid>` | ID lượt chạy thẩm định gốc cho bản release quay lui |
| `--recovery-probe <commit>` | Commit Git đầy đủ của probe khôi phục ứng dụng đã được thẩm định |
| `--first-write` | Kiểm tra các ứng dụng được giám sát và quyền chấp thuận ghi lần đầu cho một migration bổ sung |
| `--verify-run <uuid>` | Đọc lại một bản sao vật lý đã đóng gốc trong quá trình kiểm tra ghi lần đầu |

### `omnitron ping` {#omnitron-ping}

Thăm dò xem daemon có phản hồi trên socket của nó hay không. Mã thoát `0` nghĩa là có thể kết nối;
khác 0 nghĩa là daemon đang tắt hoặc không thể kết nối. Hỗ trợ `--json`.

### `omnitron kill` {#omnitron-kill}

Buộc dừng tiến trình daemon cục bộ khi `omnitron down` không phản hồi. Không
thực hiện rút tải ứng dụng an toàn; hãy kiểm tra các tiến trình đang chạy và biên nhận của owner
sau đó.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Đăng ký các tiến trình của nền tảng với hệ điều hành. Ở chế độ resident,
owner giữ cho các ứng dụng tiếp tục chạy trong khi guardian độc lập giám sát
backend. Ở chế độ coupled, daemon cũng sở hữu các tiến trình ứng dụng, vì vậy lỗi của nó
có thể làm gián đoạn chúng. Giám sát của hệ điều hành và giám sát ứng dụng có
trách nhiệm tách biệt nhau.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron service install` | Đăng ký giám sát của hệ điều hành; chế độ resident yêu cầu backend và owner đã dừng |
| `omnitron service install --prepare` | Chuẩn bị các định nghĩa dịch vụ owner/backend độc lập mà không dừng tiến trình |
| `omnitron service install --prepare --owner-runtime <sha256>` | Chuẩn bị một phiên bản owner đã cài đặt tách biệt với guardian/backend được chọn |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Tài khoản dịch vụ Linux chuyên dụng xuất bản bản ghi giám sát đã kiểm tra và giữ lại bản tiền nhiệm. |
| `omnitron service system-pair <action>` | Quản trị viên host rà soát, cài đặt hoặc khởi chạy cặp systemd chuyên dụng. Việc cài đặt và khởi chạy yêu cầu bản rà soát chính xác. |
| `omnitron service uninstall` | Dừng daemon được giám sát và gỡ bỏ dịch vụ |
| `omnitron service status` | Kiểm tra xem hệ điều hành có đang giám sát hay không và những gì nó báo cáo |

Quá trình chuẩn bị mặc định gán cả hai vai trò cho runtime đã niêm phong được chọn. `--owner-runtime`
chọn một owner khác đã được cài đặt và xác minh theo mã SHA-256 đầy đủ của nó. Tệp thực thi gốc
và các năng lực được khai báo của nó phải đáp ứng backend đã chọn. Cài đặt
với cùng mã băm owner, mã băm backend đã chọn và phạm vi dịch vụ sau lần tắt đã được
rà soát. Lặp lại `service install --prepare` trong khi đang dừng để rà soát các vai trò đã
cài đặt khác nhau. Kế hoạch đã lưu vẫn phải thuộc cùng một instance, thư mục thực thi,
phạm vi và các dịch vụ gốc; môi trường riêng tư đã xác thực của nó được bảo toàn
nguyên vẹn, bao gồm cả các secret không có trong shell hiện tại. Các bản ghi đã lưu không hợp lệ
sẽ bị từ chối chuẩn bị. Quá trình cài đặt duy trì đối khớp vai trò nghiêm ngặt dưới khóa
thao tác runtime và yêu cầu các tiến trình đã dừng cùng các dịch vụ gốc ở trạng thái tĩnh;
chỉ riêng việc thiếu PID là chưa đủ. Nó không tự động dừng dịch vụ, chọn phương án dự phòng hoặc
nâng cấp năng lực của một owner cũ. Các bản cập nhật chỉ dành cho backend sẽ sử dụng `backend upgrade` và giữ nguyên
owner hiện tại.

| Nền tảng | Phạm vi (`--scope user\|system`) | Những gì được ghi |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (mặc định cho master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ resident) |
| Linux | `system` (mặc định cho slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ resident) |

**Việc khởi động lại chỉ xảy ra khi gặp sự cố**, vì vậy `up` và `down` vẫn giữ nguyên ý nghĩa
như trước. Một lệnh `omnitron down` tuần tự sẽ thoát với mã 0 và giữ nguyên trạng thái tắt; một
sự cố hoặc `SIGKILL` thoát bất thường và sẽ được khởi chạy lại
(`KeepAlive={SuccessfulExit:false}` trên launchd, `Restart=on-failure`
trên systemd). Việc cài đặt dịch vụ không tước bỏ lệnh `down` của
bạn.

Ở chế độ coupled, tiến trình giám sát chạy cùng tệp `daemon-entry.js` mà `omnitron up`
fork ra — một đường dẫn mã daemon duy nhất với hai trình khởi chạy — và điểm vào đó
giữ một bộ bảo vệ PID đơn thể, vì vậy cả hai không bao giờ có thể cùng
liên kết.

## SDK phát triển {#development-sdk}

Từ Omnitron 0.4.9, việc khởi động hoặc khởi động lại một ứng dụng mã nguồn sẽ làm mới
các ngữ cảnh esbuild hiện có của nó trước khi chạy. Một bản cài đặt gói đã được sửa chữa
sẽ được phân giải lại ngay cả khi các tệp mã nguồn của ứng dụng không thay đổi. CLI và RPC
chỉ báo cáo thành công đối với các ứng dụng đã được xác nhận đang trực tuyến; hãy kiểm tra
lần khởi chạy bị lỗi hoặc đang diễn ra trước khi thử lại.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron sdk init` | Chuẩn bị pnpm hook cho workspace của consumer và lockfile phân phối |
| `omnitron sdk dev [checkout]` | Chọn một SDK cục bộ và theo dõi nó; `--stack <name>` bật tính năng làm mới các ứng dụng cục bộ đang được theo dõi; `--reuse-only <digest>` tái sử dụng một bản build đã xác minh mà không build lại |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Build SDK, khởi động một working tree cục bộ đã dừng trên hạ tầng đã được rà soát và tiếp tục theo dõi. Thêm `--no-watch` để chỉ chạy một lần. |
| `omnitron sdk status [--stack <name>]` | Xác minh các import và hiển thị nguồn đang hoạt động. Đối với một stack, so sánh các đầu ra SDK và các thế hệ owner hiện tại của nó với các biên nhận làm mới đã ghi lại. Hỗ trợ cờ toàn cục `--json`. |
| `omnitron sdk prepare [checkout] --check` | Kiểm tra xem lựa chọn phát triển tiếp theo có cần bản chụp khôi phục hay không. Bỏ qua `--check` để giữ lại bản chụp trong khi các consumer đang phục vụ. |
| `omnitron sdk reconcile --stack <name> --check` | Kiểm tra một lần khởi chạy SDK đã ghi lại đối chiếu với owner. Bỏ qua `--check` để xác nhận một lần khởi chạy đã được ghi nhận. |
| `omnitron sdk adopt --stack <name> --check` | Khi các consumer đã dừng, rà soát các tệp hiện tại. `--review <digest>` chấp nhận trạng thái đã rà soát và giữ lại lần thử không chắc chắn trước đó trong lịch sử. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Khôi phục hoặc chuẩn bị một quá trình chuyển đổi registry SDK cố định đã được rà soát cùng các artifact rollback tường minh |
| `omnitron sdk vendored` | Khôi phục các bản lưu trữ SDK đã commit và xác minh tính toàn vẹn của lockfile, các tệp đã cài đặt và các gói phụ thuộc bắc cầu |
| `omnitron sdk recover [--stack <name>]` | Khôi phục các byte SDK được giữ lại và các liên kết phụ thuộc mà không cần build lại hay cài đặt |

Mỗi lệnh đều chấp nhận `--project-dir <path>`. Lựa chọn của nhà phát triển chỉ có hiệu lực cục bộ trên máy.
Trình theo dõi chạy ở tiền cảnh của `sdk dev`; việc lưu lựa chọn không tạo ra
trình theo dõi chạy nền. Hãy giữ lệnh đó tiếp tục chạy hoặc chạy lại sau khi thoát.

`recover` yêu cầu một quá trình chuyển đổi được giữ lại với quyền sở hữu tệp đã được xác minh
và các ứng dụng mã nguồn đã dừng. Với `--stack`, lệnh cũng kiểm tra stack cục bộ được chỉ định tên.
Lệnh từ chối ghi đè các chỉnh sửa không liên quan hoặc các đầu ra mà quyền sở hữu chưa được ghi nhận
trước khi quá trình build hoặc cài đặt bị gián đoạn. Việc khôi phục chỉ phục hồi các byte và liên kết;
nó không khởi động lại ứng dụng hay chứng nhận trạng thái sẵn sàng của chúng. Hãy kiểm tra `sdk status`
và trạng thái stack đã rà soát trước khi tiếp tục công việc.

Từ Omnitron 0.4.9, `sdk status` cũng xác minh các đầu vào build Turbo hiện tại,
producer Node native và các giá trị digest đầu ra. Lệnh chỉ báo cáo bản build là mới nhất
khi chúng khớp với checkpoint build đã lưu. Mã nguồn hoặc phụ thuộc thay đổi, một
bản build chưa hoàn chỉnh hoặc một checkpoint cũ hơn đều yêu cầu chạy `sdk dev` để build lại;
việc kiểm tra không bao giờ cài đặt, build hay khởi động lại ứng dụng.

Việc theo dõi SDK sử dụng Xec Loader để quan sát hệ thống tệp. Từ Omnitron 0.4.9, các thư mục và tệp dùng chung được theo dõi tuân theo đồ thị tác vụ Turbo; các đầu vào Turbo quyết định liệu một thay đổi có yêu cầu build lại hay không. Hãy khai báo các đầu vào build trong Turbo, bao gồm cả các trình sinh mã và cấu hình dùng chung. Các thư mục gốc theo dõi không được hỗ trợ hoặc không giới hạn sẽ tạo ra lỗi tường minh. Các thao tác lưu nguyên tử được phát hiện, các thay đổi được gộp lại, và các chỉnh sửa thực hiện trong lúc đang build sẽ được xử lý sau đó. Đầu ra được sinh và các gói phụ thuộc đã cài đặt không kích hoạt vòng lặp build lại. Việc hủy bỏ sẽ đóng các trình theo dõi và chờ bản build đang chạy hoàn tất ổn định.
Xem [phát triển SDK cục bộ và triển khai registry](./releases.md#local-sdk-development-and-registry-deployments).

## Quản lý dự án {#project-management}

Một *dự án* là một kho lưu trữ duy nhất với nhiều stack được đặt tên. Đăng ký kho lưu trữ
một lần; các cấu hình trong thư mục con sẽ đóng góp các stack cho owner đó. Xem
[dự án và stack](./projects.md) để biết cách kết hợp và hợp nhất an toàn.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron project add <name> <path>` | Đăng ký một kho lưu trữ một lần |
| `omnitron project configuration list <project>` | Liệt kê các nguồn cấu hình thuộc quyền sở hữu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Nhập mọi stack nguồn; tùy chọn `--registration` giữ lại một namespace cũ hơn |
| `omnitron project configuration detach <project> <name>` | Khôi phục một nguồn đã nhập thành một bản đăng ký độc lập mà không khởi động lại ứng dụng |
| `omnitron project topology` (tùy chọn dự án, `--stack <name>`) | Các phụ thuộc đã cấu hình và cảnh báo độ bao phủ; hỗ trợ cờ toàn cục `--json` |
| `omnitron project list` (bí danh `proj list`) | Liệt kê các dự án đã đăng ký |
| `omnitron project remove <name>` | Hủy đăng ký (không xóa tệp) |
| `omnitron project scan` | Quét các bootstrap của ứng dụng và báo cáo các yêu cầu hạ tầng của chúng |

Bí danh: `omnitron proj` hoạt động giống như `omnitron project`.

## Quản lý stack {#stack-management}

Một *stack* là một môi trường được đặt tên trong một dự án (các giá trị
thường gặp: `dev`, `staging`, `prod`). Stack giới hạn phạm vi triển khai và
hạ tầng cho một tập con các ứng dụng của dự án.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron stack list [-p project]` (bí danh `stacks list`) | Tất cả stack trên tất cả dự án (lọc bằng `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tạo stack mới (`-t, --type local\|remote\|cluster`, mặc định `local`; `-a, --apps` là danh sách tên phân tách bằng dấu phẩy hoặc `all`, mặc định `all`) |
| `omnitron stack delete <project> <stack>` | Xóa một stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Trạng thái theo từng ứng dụng trong stack (và tùy chọn chờ xác nhận triển khai từ xa) |
| `omnitron stack progress <project> [stack]` | Quan sát truyền tải từ xa mới nhất theo từng stack, node và ứng dụng, bao gồm ID thao tác và ID bản phát hành (nếu có) |
| `omnitron stack diagnose <project> <stack>` | Kiểm tra điều kiện tiên quyết ở chế độ chỉ đọc và các thay đổi dự kiến trước khi khởi chạy |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Xem trước hoặc xác nhận của quản trị viên đối với [các quan sát container được bảo toàn](#revalidate-local). Giữ nguyên trạng thái dừng hoặc đang chạy của ứng dụng như hiện tại. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Xem trước hoặc xác nhận của quản trị viên đối với thao tác [nạp lại Lua của gateway cục bộ](#reload-local-gateway) trên một stack working-tree cục bộ đang chạy với các container được bảo toàn (`--revalidate` kiểm tra sau khi Docker khởi động lại). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Rà soát thay đổi gateway cục bộ sau khi khởi động nguội mà không khởi chạy ứng dụng.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Tải bản phát hành còn thiếu từ kho lưu trữ đã cấu hình, kiểm tra điều kiện tiếp nhận của đích và chuẩn bị sẵn các tệp nén lưu trữ trên stack cục bộ hoặc từ xa |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Khởi chạy stack. Một bản phát hành được chỉ định tường minh sẽ trở thành lựa chọn cục bộ bền vững. Các lần khởi chạy sau sẽ tái sử dụng lựa chọn này. |
| `omnitron stack start <project> <stack> --working-tree` | Khởi chạy một stack cục bộ đã dừng từ mã nguồn đã đăng ký của nó và xóa lựa chọn bản phát hành hiện tại. Các stack chỉ dùng bản phát hành sẽ từ chối tùy chọn này. |
| `omnitron stack resume <project> <stack>` | Tiếp tục chạy bản phát hành được giữ lại trên các node trong một lần dừng cụm đã xác nhận. Kết quả một phần và chưa được xác nhận sẽ thoát với mã khác 0. Kiểm tra từng node trong đầu ra `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Kiểm tra mọi đích bằng `--dry-run`. Mặc định sẽ dừng các ứng dụng và container, đồng thời giữ lại volume. Thêm `--keep-infrastructure` để dừng ứng dụng trong khi bảo toàn container và quyền sở hữu. Sử dụng cùng chế độ và digest đó khi thực thi. |
| `omnitron stack runtime <project> <stack>` | Hiển thị chi tiết runtime (container, cổng) |

Thao tác dừng bảo trì chỉ dành cho ứng dụng cũng vô hiệu hóa việc tự động
tiếp tục chạy ứng dụng và bảo toàn bản phát hành đã chọn. Việc khởi động lại
backend hoặc owner sẽ không tự động khởi chạy lại ứng dụng; hãy dùng lệnh
`stack start` tường minh. Cả hai chế độ dừng đều dùng chung quyền hạn,
quy trình rà soát, hàng rào thực thi và biên nhận theo từng node. Một node
từ xa cũ không thể xác nhận việc giữ lại sẽ chặn bước chuẩn bị thay vì nhận
một cơ chế dự phòng mang tính phá hủy. Xem [các lần dừng stack đã xác nhận](./projects.md#confirmed-stack-stops).

### Sau khi khởi động lại Docker cục bộ {#revalidate-local}

Nếu chính các container đó đã khỏe mạnh trở lại nhưng thế hệ quan sát được
của chúng đã thay đổi, quản trị viên có thể rà soát bằng chứng trên backend
đang chạy. Thao tác này yêu cầu một stack cục bộ đã đăng ký có quyền sở hữu
hạ tầng của chính nó, một cấp phát được giữ lại và một phê duyệt khởi chạy
bảo toàn hiện có.

```bash
omnitron --json stack revalidate sample dev
```

So sánh dự án, stack, các ID container và những thay đổi trong bản xem trước.
Kiểm tra `data.launch` trước khi quyết định có xác nhận hay không.

| Điều gì đã thay đổi? | `data.launch` | Tác động của việc xác nhận |
| --- | --- | --- |
| Phê duyệt vẫn khớp | `unchanged` | Phê duyệt khởi chạy đã lưu vẫn còn hiệu lực hiện hành. |
| Chỉ quan sát gốc (native) khác đi | `renew` | Omnitron gia hạn phê duyệt bằng quan sát đó. |
| Không thể tái tạo lần khởi chạy trước từ bằng chứng mới | `separate-review-required` | Hệ thống giám sát nhận quan sát mới. Lần khởi chạy đã lưu giữ nguyên không đổi. |

Nếu quá trình khởi chạy cần được rà soát riêng, hãy kiểm tra bằng lệnh
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Để xác nhận, hãy truyền chính xác giá trị `data.digest` vào lệnh
`omnitron stack revalidate sample dev --review <digest>`. Lệnh này sẽ kiểm
tra lại các container một lần nữa. Container thay thế hoặc sự thay đổi về
chủ sở hữu, cấu hình hay liên kết ingress sẽ chặn việc xác nhận. Không bước
nào khởi chạy ứng dụng, cấp phát container, chọn bản phát hành hay chạy migration.

### Nạp lại mô-đun Lua của gateway cục bộ {#reload-local-gateway}

Trên một stack working-tree cục bộ đang chạy, được sở hữu độc lập và có một
container gateway được bảo toàn, quản trị viên có thể rà soát và nạp lại
một tệp `lua/*.lua` duy nhất đang tồn tại (quyền `0644`) đã thay đổi giữa
hai commit Git 40 ký tự khác nhau mà không cần dừng ứng dụng hoặc thay thế
container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Chế độ xem trước đọc cả hai commit từ các đối tượng Git cục bộ, xác minh rằng
HEAD, Git index và các tệp đang mount trực tiếp khớp với `--to`, kiểm tra hợp lệ
bốn điểm mount chỉ đọc của gateway (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`), và trả về `operation: "reload"` (hoặc `"adopt"`
khi một lần nạp lại đã xác nhận trước đó chỉ còn chờ bộ giám sát đối soát)
cùng với một `digest` SHA-256 dài 64 ký tự. Xác nhận bằng `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Thao tác nạp lại sẽ kiểm thử cấu hình OpenResty, ghi lại một biên nhận ý định
riêng tư tại `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, gửi
một tín hiệu `HUP`, chờ các worker thay thế dưới cùng tiến trình master, và chỉ
gia hạn phê duyệt khởi chạy đã lưu khi `launch` là `renew`. Nếu mất xác nhận
phản hồi RPC trong khi xác nhận, CLI sẽ thoát với mã khác 0 cùng
`outcome: "unknown"` và không tự động thử lại; hãy kiểm tra stack và xem trước
lại trước khi thực hiện hành động khác.

Đối với stack cục bộ đang bị vô hiệu hóa, hãy dùng `--retained-stop <uuid>` với
lần dừng `--keep-infrastructure` đã hoàn tất hiện tại (một lần dừng gateway
nguội khi không có bộ giám sát hạ tầng đang hoạt động nào chạy sẽ đặt
`coldGateway: true` trong `stack stop --keep-infrastructure --dry-run` và yêu
cầu xác nhận kiểm kê độc lập cùng `--review <digest>` tường minh, ghi lại
`retainedGatewaySha256`). `--revalidate` và `--retained-stop` loại trừ lẫn nhau,
và `--retained-stop` phải là một UUID v4 viết thường. Hãy kiểm tra mọi ID
container được giữ lại, thời gian bắt đầu và mã băm Lua. Giữ nguyên các commit
và UUID dừng khi thêm `--review <digest>`. Cả bản xem trước và xác nhận đều báo
cáo `savedStart: null` và `launch: "separate-review-required"`. Các ứng dụng
vẫn ở trạng thái dừng. Biên nhận gateway không cấp quyền cho SDK, sao lưu hay
migration cơ sở dữ liệu.

### Khởi động lại với hạ tầng được bảo toàn {#restart-with-preserved-infrastructure}

Đối với bản phát hành được giữ lại, hãy kiểm tra quá trình khởi chạy bảo toàn
trước khi thực thi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Sau lần dừng đã được rà soát, hãy sử dụng digest trả về cho chính lần khởi chạy đó:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Khởi chạy bảo toàn sẽ kiểm tra lại điều kiện tiếp nhận bản phát hành và bằng
chứng hạ tầng gốc. Thao tác này bỏ qua việc cấp phát, thiết lập, migration,
tải lên tài nguyên tĩnh và cấp phát môi trường; bất kỳ sự không khớp nào cũng
sẽ từ chối khởi chạy. Một thay đổi về runtime hoặc đường dẫn cài đặt có thể
làm mất hiệu lực digest trước đó, đòi hỏi một lần rà soát mới.

`stack stop --keep-infrastructure` lựa chọn chính sách bảo toàn một cách bền
vững. Một lần khởi chạy thông thường hoặc tự động khởi chạy không thể âm thầm
thay thế nó bằng đối soát. Tùy chọn tường minh `--infrastructure reconcile` là
một thao tác cấp phát, thiết lập và migration được rà soát riêng. Xem
[quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership) để biết
ranh giới trách nhiệm.

Trước lần khởi chạy đầu tiên hoặc sau khi thay đổi môi trường:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Báo cáo tương tự cũng xuất hiện tại **Stacks → Diagnose** trong Console. Đầu
ra JSON bao gồm `checkedAt`, `durationMs`, `status`, các mục `checks` có cấu
trúc và phạm vi `deferred` tường minh. Mã thoát `0` nghĩa là các kiểm tra điều
kiện tiên quyết đã đạt, có thể kèm theo kế hoạch tạo mới/tải xuống; `1` nghĩa
là đã phát hiện yếu tố chặn; `2` nghĩa là bằng chứng chưa đầy đủ hoặc yêu cầu
thất bại. Việc kiểm tra điều kiện tiên quyết thành công không chứng nhận cho
quá trình migration cơ sở dữ liệu hay khởi chạy ứng dụng. Không có thao tác
cấp phát hay migration nào được thực hiện.

Các kiểm tra Docker cục bộ bao gồm quyền sở hữu container đã khai báo, thay
đổi đặc tả, tình trạng hoạt động (health), tính khả dụng của image và
named-volume, bind mount và xung đột cổng trên máy chủ. Các kiểm tra máy chủ
đích từ xa vẫn được đánh dấu tường minh là chưa đầy đủ; `infra inspect` và
`node check` cung cấp bằng chứng bổ sung. Cấu hình dự án là cấu hình đã được
nạp của daemon; hãy nạp lại cấu hình đó sau khi chỉnh sửa các tệp cấu hình dự án.

### Di chuyển một stack đã dừng sang node đã được rà soát {#move-a-stopped-stack}

| Lệnh | Nội dung thiết lập |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Thu thập các khai báo triển khai khả chuyển trên máy build đủ điều kiện. |
| `omnitron stack review-host-bindings <project> <stack>` | Đọc cấu hình máy chủ công khai và các digest đơn vị cho bản phát hành và máy nhận. |
| `omnitron host-config attest <profile>` và `omnitron host-config receive <ticket>` | Chứng thực một cấu hình riêng tư đã cài đặt và cấp quyền cài đặt thụ động ngắn hạn trên máy nhận Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Cài đặt các cấu hình máy chủ đã rà soát bằng ticket của máy nhận. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Kiểm tra các địa chỉ phụ Monero mainnet đã cấp đối chiếu với một ví bằng các dấu vân tay có salt đọc từ đầu vào chuẩn. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Rà soát bản phát hành và máy nhận của một stack đã dừng. Truyền digest trả về vào `--review` sẽ ghi nhận vị trí đặt đó (xác nhận khởi chạy bằng `stack confirm-start --journal-run <ids...>`). |

Quyết định vị trí đặt xác định đích đến. Hãy xác minh tình trạng runtime và dữ liệu ứng dụng sau khi khởi chạy. [Vòng đời bản phát hành](./releases.md)

## Vòng đời ứng dụng {#app-lifecycle}

`omnitron watch` điều khiển việc theo dõi mã nguồn cho một ứng dụng. Sử dụng `omnitron watch status <app>` để kiểm tra thông tin đăng ký của nó, `omnitron watch suspend <app>` để tạm giữ trạng thái theo dõi trong khi tiến trình đang chạy, và `omnitron watch resume <app> <receipt>` để khôi phục đăng ký đó cho các thay đổi trong tương lai.

Các lệnh này nhận một tham số `[app]`. Nếu không chỉ định ứng dụng, chúng sẽ thao tác trên **tất cả** các ứng dụng được quản lý.

Các lệnh `start`, `stop` và `restart` chỉ xuất kết quả dạng văn bản và sẽ từ chối `--json` cũng như `OMNITRON_OUTPUT=json` trước khi bắt đầu thực thi hành động. Hãy sử dụng `omnitron list --json` để quan sát có cấu trúc trạng thái ứng dụng sau khi thực hiện.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron start [app]` | Khởi động một ứng dụng được chỉ định thông qua daemon đang chạy. Thao tác khởi động toàn bộ hệ thống cũng có thể khởi động một daemon đang dừng. |
| `omnitron stop [app] [-f]` | Dừng các ứng dụng đã chọn. Truyền `--force` để yêu cầu dừng cưỡng bức. |
| `omnitron restart [app]` | Dừng + khởi động lại |
| `omnitron reload [app]` | Tải lại từng tiến trình con một của một ứng dụng được giám sát theo tên. Các ứng dụng dạng classic sẽ khởi động lại. Lệnh hàng loạt hiện tại sẽ gọi một lần khởi động lại toàn bộ. |

Hãy dùng tên ứng dụng đầy đủ như `omnitron start project/test/api` hoặc `omnitron stop project/test/api` để giới hạn yêu cầu trong một nhóm tiến trình. Một ứng dụng hiện có sẽ sử dụng định nghĩa khởi chạy đã đăng ký của nó, kể cả sau khi tải lại dự án. Nếu tên ngắn trùng nhau giữa hai stack, người vận hành bắt buộc phải chọn tên đầy đủ. Khi thiếu handle đã đăng ký, các lệnh start và restart sẽ chấp nhận khai báo từ dự án và stack tương ứng. Nếu lệnh khởi động theo tên không thể kết nối tới daemon, nó sẽ thoát với lỗi. Khởi động daemon bằng `omnitron up` cũng có thể khởi động các stack đã cấu hình của nó. Sử dụng `omnitron stop all` để áp dụng cho mọi ứng dụng được quản lý. Các thao tác này đòi hỏi một daemon có phản hồi. Luôn xác nhận trạng thái ứng dụng quan sát được bằng `omnitron list --json` sau khi nhận thông báo daemon không khả dụng hoặc mất kết nối thay vì thử lại một cách mù quáng. Sử dụng `omnitron down` để tắt daemon một cách tường minh.

Lệnh `stop` theo tên chỉ điều khiển nhóm tiến trình hiện tại; nó **không** lưu bền vững việc loại trừ ứng dụng trong một stack đang được bật. Một lần khởi động stack sau đó hoặc quá trình khôi phục khi khởi động hệ thống vẫn có thể khởi động lại ứng dụng đó. Không sử dụng biên nhận dừng thành công như một sự đảm bảo rằng cổng mạng hoặc danh tính workload vẫn trống cho tiến trình thay thế. `stack stop` ghi lại ý định bền vững cho **toàn bộ stack**; nó không thay thế cho việc loại trừ một ứng dụng trong khi các ứng dụng cùng stack vẫn hoạt động. [Hợp đồng owner có phạm vi](./backend-handoff.md#owner-compatibility) cung cấp rào chắn ở tầng thấp hơn, nhưng vòng đời công khai theo từng ứng dụng hiện chưa cung cấp đảm bảo đó.

## Thông tin {#information}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron list` (bí danh `ls`) | Một hàng cho mỗi ứng dụng, sau đó là một hàng cho mỗi tiến trình trong cấu trúc liên kết |
| `omnitron status` | Tổng quan toàn daemon (ứng dụng, thời gian hoạt động, leader, hạ tầng) |
| `omnitron config [--json]` | In ra cấu hình hệ sinh thái đã được phân giải |
| `omnitron init [--force]` | Tạo mẫu khởi đầu trong thư mục hiện tại. Việc ghi đè cấu hình hiện có đòi hỏi xác nhận hoặc truyền tường minh `--force`. |
| `omnitron init --existing --check` | Xem trước các khai báo framework và cấu hình cho một gói hoặc workspace hiện có. |
| `omnitron init --existing` | Ghi một cấu hình ứng dụng và stack trống để đăng ký. |

Việc hủy dấu nhắc ghi đè bằng Ctrl+C sẽ giữ nguyên cấu hình hiện có và thoát với mã trạng thái `130`. Thay thế không tương tác yêu cầu cờ `--force`. Từ phiên bản Omnitron 0.4.15, `--automation`, `--database` và `--service` chọn các khả năng độc lập cho một [mẫu khởi đầu dự án](./projects.md#choose-a-project) mới. Đối với các workspace hiện có, hãy làm theo [hướng dẫn đăng ký](./projects.md#bring-an-existing-project).

**Đọc các hàng con của `omnitron list`.** Mỗi hàng thụt lề là một mục trong cấu trúc liên kết tiến trình của ứng dụng, và hai trong số các cột của nó thể hiện thông tin mà một con số đơn lẻ không thể diễn tả hết.

Một mục pool — tức mục khai báo `instances > 1` — chạy nhiều tiến trình và hàng này in ra một trong các pid của chúng, vì vậy nó cũng in số lượng worker đang hoạt động: `transform (worker) ×2`. Khi số lượng đó bị lệch so với mức mà cấu trúc liên kết khai báo, nó được hiển thị dưới dạng `×1/2` màu vàng; `doctor` cũng báo cáo sự sai lệch tương tự như một phát hiện.

Cột `RST` hiển thị `-`, chứ không phải `0`, khi không có bộ đếm số lần khởi động lại cho hàng đó. Supervisor lưu số lần khởi động lại cho từng tiến trình con, và một pool không phải là một tiến trình con của supervisor, nên đối với hàng pool câu trả lời chính xác là nó không được theo dõi. Giá trị `0` sẽ khiến "chưa bao giờ khởi động lại" và "không được đếm" trông giống hệt nhau.

`UPTIME` là thời gian hoạt động của tiến trình có pid được in trên hàng đó — không phải của toàn ứng dụng. Một tiến trình con vừa khởi động lại một giờ trước thuộc một ứng dụng đã chạy suốt một tuần sẽ hiển thị một giờ.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Lệnh này sử dụng cùng các bộ thu thập có giới hạn như mục **System** trên Console. Một nút được chỉ định tên sẽ được truy vấn qua mạng lưới đã xác thực. Đầu ra JSON bao gồm mục tiêu, thời gian thu thập, mức độ đầy đủ và toàn bộ ảnh chụp nhanh. Hãy kiểm tra `snapshot.unanswered` để xem lỗi của từng bộ thu thập. Mã thoát 1 cho biết dữ liệu đọc không khả dụng, đã cũ hoặc không đầy đủ, hoặc đồng hồ máy chủ chạy nhanh quá mức. Đầu ra JSON vẫn chứa mọi phép đo thành công.

Thao tác khởi động stack cũng xuất kết quả dưới dạng JSON. `outcome: "confirmed"` yêu cầu stack đang chạy, mọi ứng dụng được báo cáo đều trực tuyến và không thiếu hạ tầng hay nút nào. Phản hồi một phần sẽ bao gồm các tài nguyên bị ảnh hưởng và đặt mã thoát là 1. Lỗi hết thời gian truyền tải sẽ khiến kết quả ở trạng thái chưa được xác nhận. Hãy kiểm tra stack và lịch sử triển khai trước khi gửi lại yêu cầu.

## Giám sát {#monitoring}

Chế độ thường trú sử dụng các dịch vụ owner và backend guardian độc lập. Xem [thay thế backend](./backend-handoff.md#independent-os-supervision) để biết các bước chuẩn bị, khôi phục sau sự cố, phạm vi hệ thống và ranh giới lỗi của owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Theo dõi nhật ký. Bỏ qua `[app]` để đọc nhật ký của chính daemon.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `-f, --follow` | Truyền phát các bản ghi mới theo thời gian thực |
| `-n, --lines <N>` | Hiển thị N bản ghi cuối cùng (mặc định `50`) |
| `-l, --level <lvl>` | Mức độ nghiêm trọng tối thiểu cho `trace`, `debug`, `info`, `warn`, `error` hoặc `fatal`. Sử dụng `unknown` hoặc mức do ứng dụng định nghĩa để khớp chính xác. |
| `-g, --grep <pattern>` | Lọc theo biểu thức chính quy của thông điệp |
| `--file` | Đọc từ các tệp nhật ký (tự động dự phòng khi daemon ngoại tuyến) |
| `--node <name-or-id>` | Đọc các bản ghi đã sao chép từ một nút từ xa đã đăng ký; không bao giờ dự phòng bằng các tệp cục bộ |

Sử dụng handle đầy đủ của ứng dụng để chẩn đoán trong môi trường production:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` phân giải tên nút hoặc tiền tố ID duy nhất thông qua registry và sử dụng cùng hợp đồng `OmnitronLogs.streamLogs` như Console. `--node` và `--file` loại trừ lẫn nhau. Bỏ qua `--node` cho máy cục bộ. Đầu ra JSON ghi lại nguồn và nút; kết quả rỗng không chứng minh rằng không có yêu cầu nào xảy ra.

### `omnitron monit` {#omnitron-monit}

Bảng điều khiển tương tác trên terminal hiển thị trực tiếp trạng thái từng tiến trình, CPU, bộ nhớ RSS và số lần khởi động lại. Nhấn `q` để thoát; từ chối `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Báo cáo tình trạng tổng hợp của daemon và ứng dụng từ các chỉ báo `titan-health`. Bỏ qua `[app]` để xem tóm tắt toàn bộ daemon; hỗ trợ `--json` và thoát với mã khác 0 khi trạng thái tổng thể bị suy giảm hoặc không khỏe mạnh.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Ảnh chụp nhanh các chỉ số CPU, bộ nhớ, độ trễ, bộ đếm RPC hiện tại và xác nhận lưu trữ chỉ số (`storage.status`). Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--local-postgres-waits` | Kiểm tra các lượt chờ tổng hợp và bộ đếm bảng bằng hồ sơ PostgreSQL của mặt phẳng điều khiển cục bộ |

### `omnitron telemetry reset` {#telemetry-reset}

Quản trị viên có thể đặt lại riêng biệt các chỉ số và nhật ký vận hành trong CLI hoặc Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Quản trị viên có thể xem trước dung lượng của lịch sử đã chọn bằng `--dry-run` (mặc định). `--scope` chấp nhận `metrics`, `logs` hoặc `both`. `--review` và `--receipt` yêu cầu một UUID v4 viết thường và không thể kết hợp với nhau hoặc với `--dry-run`; các cờ `--scope`, `--review` hoặc `--receipt` bị trùng lặp và các tham số vị trí dư thừa sẽ bị từ chối. Thao tác đặt lại sẽ xóa vĩnh viễn lịch sử đó đối với tất cả ứng dụng trong cơ sở dữ liệu PostgreSQL của bộ điều khiển (`public.metrics_samples` và/hoặc `public.logs`), bao gồm cả các bản sao đã đồng bộ hóa. Các bản ghi kiểm toán, biên nhận đồng bộ, tệp nhật ký, bản sao lưu và cơ sở dữ liệu từ xa vẫn được giữ nguyên vẹn. Các bản ghi đang chờ trong hàng đợi hoặc bản ghi mới có thể xuất hiện sau khi đặt lại.

Xác nhận một lần bằng `--review <uuid>` trong cùng phiên làm việc và phạm vi trong vòng hai phút. Các lỗi kiểm tra hợp lệ trước khi bắt đầu sẽ báo cáo `outcome: "not-started"`. Nếu phản hồi xác nhận bị mất, CLI sẽ thoát với mã trạng thái `1` và trả về `{ scope, outcome: "unknown", receiptCommand }`; hãy kiểm tra `--receipt <uuid>` với cùng phạm vi thay vì lặp lại thao tác đặt lại.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Kiểm tra tình trạng sức khỏe do ứng dụng báo cáo, trạng thái sẵn sàng đã khai báo và tính khả dụng HTTP/TCP. Một tiến trình đang chạy hoặc mã HTTP 200 không thể ghi đè lên một bài kiểm tra ứng dụng bị lỗi. Nếu không có tên ứng dụng, lệnh sẽ bao gồm mọi ứng dụng cục bộ và hạ tầng stack đã khai báo.

Sử dụng `omnitron --json health-check [app]` để nhận cùng báo cáo có cấu trúc đó. Cả chế độ dành cho người đọc và chế độ JSON đều thoát với mã trạng thái 1 khi bất kỳ kiểm tra nào bị suy giảm hoặc không khỏe mạnh; đầu ra JSON giữ nguyên từng kiểm tra riêng lẻ cùng lý do của chúng.

### `omnitron discover` {#omnitron-discover}

Quét các container Docker cục bộ và các máy chủ SSH đã đăng ký thông qua `OmnitronDiscovery.scanAll` để phát hiện các tiến trình và container do Omnitron quản lý nhưng chưa được theo dõi trong registry. Hữu ích khi tiếp quản một hệ thống hiện có.

## Mở rộng quy mô {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Thay đổi kích thước của một pool tiến trình đã khai báo trong một ứng dụng bootstrap đang chạy. Tên tiến trình là bắt buộc; các ứng dụng dạng classic và các tiến trình đơn lẻ không thể thay đổi kích thước. Số lượng phải là một số nguyên an toàn dương. Một pool cố định chấp nhận từ 1 đến giá trị `maxInstances` đã cấu hình (hoặc kích thước đã khai báo khi không cấu hình mức tối đa). Một pool tự động giữ nguyên kích thước ban đầu đã khai báo làm mức tối thiểu và sử dụng mức tối đa đã cấu hình, hoặc gấp bốn lần kích thước ban đầu nếu bị bỏ qua.

Thao tác này làm thay đổi số lượng thành viên lúc thực thi cho đến khi khởi động lại. Nó không ghi đè cấu hình ứng dụng; việc khởi động lại sẽ khôi phục kích thước đã khai báo và tính năng tự động mở rộng quy mô vẫn hoạt động. Kết quả sẽ báo cáo số lượng quan sát được của pool đã chọn. Đối với các agent, `omnitron --json scale <app> <count> --process <name>` trả về yêu cầu, kết quả quan sát và `lifetime: "until-restart"`. Nếu yêu cầu đã gửi bị hết thời gian hoặc kết quả không xác định, hãy kiểm tra pool đó trước khi thử lại.

Owner phải công bố `processPoolResize@1`. Một owner cũ hơn sẽ từ chối yêu cầu mà không thay đổi ứng dụng. Việc chỉ cập nhật backend sẽ không bổ sung khả năng này cho một owner đang chạy.

## Chẩn đoán {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Quét một lượt toàn bộ bản cài đặt, báo cáo các sự cố kèm theo bằng chứng
xác định chúng và câu lệnh để khắc phục.

Lệnh này đọc trực tiếp cơ sở dữ liệu thay vì đi qua daemon,
vì một daemon bị mất schema vẫn có thể trả lời các lời gọi RPC
hoàn toàn bình thường.

**Những gì lệnh kiểm tra.** Mỗi `id` của phát hiện (finding) đều bắt đầu bằng tên khu vực
xuất phát, do đó bảng sau chính là danh sách mà đầu ra sử dụng:

| Khu vực | Nội dung kiểm tra |
| ------- | ----------------- |
| `daemon` | Daemon có phản hồi hay không, tốc độ phản hồi, có vừa khởi động lại gần đây không, và có đang tổng hợp metrics không |
| `app` | Các ứng dụng được quản lý cùng tiến trình con của chúng, và đối chiếu cổng chúng đăng ký với cổng thực tế đang phản hồi |
| `disk` | Dung lượng trống trên hệ thống tệp của instance và tình trạng Linux RAID hoặc NVMe. [Kiểm tra cảnh báo lưu trữ](./diagnostics.md#host-storage-health). |
| `infra` | Các container hạ tầng, trạng thái hoạt động, các cổng được publish và các container bị tách khỏi stack |
| `db` | Khả năng kết nối, các bảng mà daemon cần, các migration đang chờ xử lý, và kích thước/độ phình bảng trên `public.logs` và `public.metrics_samples` (bao gồm tuổi của hàng dữ liệu cũ nhất và hướng dẫn xem trước `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Mã nguồn mới hơn sản phẩm build tương ứng, mã nguồn chưa từng được build, và daemon cũ hơn bản build mà nó đang chạy |
| `webapp` | Console có đang được phục vụ hay không và proxy của nó có kết nối tới được daemon không |
| `logs` | Một thông điệp chiếm phần lớn lỗi trong ngày; tình trạng lặp lại chiếm đa số dù không có thông điệp đơn lẻ nào nổi trội; các dòng log bị lưu hai lần; một thao tác bị thử lại không giới hạn |
| `alerts` | Các quy tắc cảnh báo đang bật nhưng biểu thức điều kiện không bao giờ có thể kích hoạt |
| `metrics` | Có bất kỳ chỉ số CPU hoặc bộ nhớ nào được ghi nhận hay không |
| `project` | Cấu hình của mọi dự án đã đăng ký, đọc trực tiếp từ tệp thay vì hỏi daemon |
| `auth` | Các phương thức RPC nào trả lời mà không cần thông tin xác thực, và daemon có thể truy cập từ bên ngoài host này hay không |
| `doctor` | Một bước kiểm tra tự gặp lỗi khi thực thi, nhằm đảm bảo không có khoảng trống kiểm tra nào bị bỏ qua âm thầm |

| Tùy chọn | Tác dụng |
| -------- | -------- |
| `--json` | Đầu ra có cấu trúc dành cho máy đọc (xem bên dưới) |

Mã thoát là `1` khi có bất kỳ phát hiện nào ở mức nghiêm trọng `error`,
nên lệnh này hoạt động tốt như một cổng kiểm tra (gate) trong CI.

**Ý nghĩa của "no problems found".** Một bước kiểm tra không thể chạy sẽ được
báo cáo tách biệt với bước đã chạy và không tìm thấy lỗi nào:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Một cơ sở dữ liệu không thể kết nối sẽ kéo theo năm bước kiểm tra bị bỏ qua, còn một
daemon không phản hồi sẽ kéo theo bảy bước. Nếu không có mục đó, một
khoảng trống âm thầm và một kết quả sạch sẽ sẽ hiển thị giống hệt nhau, và chúng đẩy
người vận hành đi theo hai hướng trái ngược nhau.

Ở chế độ `--json`, sự phân biệt tương tự được thể hiện bằng hai trường:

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

`ok` nghĩa là "không tìm thấy vấn đề gì"; `complete` nghĩa là "mọi thứ đều đã được
kiểm tra". Một cổng kiểm tra chỉ đọc mỗi `ok` sẽ không thể phân biệt được một bản cài đặt
khỏe mạnh với một bản cài đặt chưa được kiểm tra đầy đủ.

Các phát hiện mang một `id` ổn định — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, v.v. Một mục trong `skipped` ghi rõ
id mà bước kiểm tra đó sẽ dùng để báo cáo, hoặc `prefix.*` nếu bước kiểm tra
có thể báo cáo nhiều id khác nhau.

`project.config-unloadable` là mã đáng lưu ý trước khi bạn gặp phải:
daemon từ chối khởi động với một cấu hình không thể nạp được,
thay vì khởi động mà không có ứng dụng nào, vì vậy phát hiện này chính là điều mà lệnh
`omnitron up` thất bại trong thư mục dự án đó sẽ báo cho bạn biết. Bước
kiểm tra này đọc trực tiếp các tệp thay vì hỏi daemon, bởi vì một
daemon đang giữ cấu hình nạp từ nhiều giờ trước không thể cho bạn biết
rằng tệp đã bị chỉnh sửa kể từ lúc đó.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Chẩn đoán chuyên sâu cho một ứng dụng — các dịch vụ đang expose, phân bổ
bộ nhớ, các yêu cầu đang chờ xử lý.

| Tùy chọn | Tác dụng |
| -------- | -------- |
| `--graph` | Hiển thị đồ thị phụ thuộc DI trực tiếp thay cho thông tin bộ nhớ/dịch vụ |
| `--format <mermaid|dot|json>` | Định dạng đồ thị (mặc định `mermaid`) |
| `--focus <token>` | Giới hạn đồ thị vào một token và bao đóng (closure) của nó |
| `--direction <ancestors|descendants|both>` | Hướng của bao đóng (mặc định `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Gọi một phương thức RPC trên ứng dụng được quản lý:

```bash
omnitron exec api users findById u_42
```

Các tham số được phân tích cú pháp dưới dạng JSON nếu chúng có hình thức giống JSON, ngược lại
được xem là chuỗi.

### `omnitron env <app>` {#omnitron-env-app}

Hiển thị các biến môi trường đã được phân giải cho một ứng dụng (sau khi gộp các ghi đè
ở cấp dự án, stack và từng ứng dụng) với các giá trị bí mật được che mặc định. Hỗ trợ
`--json`.

| Tùy chọn | Tác dụng |
| -------- | -------- |
| `--reveal` | Hiển thị giá trị bí mật dưới dạng văn bản thuần (chỉ dành cho `admin`; gọi `OmnitronDaemon.revealEnv` và ghi lại một mục vào nhật ký kiểm toán) |

## Daemon từ xa {#remote-daemons}

Sử dụng cùng [các bước kiểm tra vai trò và tiến trình](#check-a-running-node) cho cả nút cục bộ và nút từ xa.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Đăng ký một remote (cổng mặc định `9700`) |
| `omnitron remote remove <alias>` | Hủy đăng ký |
| `omnitron remote list` | Liệt kê các remote đã đăng ký |
| `omnitron remote status <alias>` | Kiểm tra các vai trò đang chạy, quan sát của owner và tiến trình ứng dụng |

## Vận hành fleet {#fleet-operations}

Tổng hợp thông tin trên tất cả các remote (và daemon cục bộ).

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron fleet status` | Trạng thái trên toàn fleet |
| `omnitron fleet health` | Tình trạng sức khỏe trên toàn fleet |
| `omnitron fleet metrics` | Metrics tổng hợp trên toàn fleet |

Với một hệ thống Linux đã đăng ký, hãy làm theo [phân phối và chuyển đổi](./cluster.md#linux-system-delivery).
Với tài nguyên của ứng dụng, hãy xem [chuẩn bị và phát hành qua gateway](./releases.md#prepare-gateway).

## Cluster (bầu chọn leader) {#cluster-leader-election}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron cluster status` | Thẩm quyền đã xác nhận, lý do, độ tươi của lease, epoch và các thao tác bị giới hạn theo bên nhận (recipient-fenced). Hỗ trợ `--json` |
| `omnitron cluster step-down` | Giải phóng lease hiện tại với tư cách quản trị viên |

Các thao tác cluster yêu cầu `cluster.enabled: true` trong
cấu hình daemon.

## Secret (mã hóa khi lưu trữ) {#secrets-encrypted-at-rest}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron secret set <key>` | Lưu trữ một secret bằng cách nhập ẩn trên terminal hoặc qua stdin |
| `omnitron secret set <key> --stdin` | Nhận đầu vào từ stdin một cách tường minh phục vụ tự động hóa |
| `omnitron secret get <key>` | Đọc một secret đã giải mã |
| `omnitron secret list` | Liệt kê tất cả các khóa (giá trị được ẩn) |
| `omnitron secret delete <key>` | Xóa một secret |

Daemon lưu một phong bì mã hóa (encrypted envelope) trong kho trạng thái SQLite của nó; tệp
`~/.omnitron/secrets.enc` trước đây là nguồn di trú cũ. Daemon đang chạy giữ quyền
ghi vào vault. Một thao tác ghi RPC bị từ chối không bao giờ quay về việc sửa trực tiếp tệp của nó.

Bỏ qua giá trị để nhập không hiển thị ký tự trên terminal, hoặc truyền vào từ một nguồn
an toàn qua stdin. Đầu vào giới hạn ở 64 KiB; một ký tự LF hoặc CRLF cuối cùng sẽ bị loại bỏ.
Đầu vào rỗng và xung đột giữa nguồn tham số vị trí với `--stdin` sẽ bị từ chối. Giá trị truyền qua
tham số vị trí vẫn tương thích nhưng sẽ phát cảnh báo vì lịch sử shell và danh sách tham số tiến trình
có thể làm lộ chúng. `secret get` chủ đích in ra giá trị; chỉ sử dụng lệnh này
khi thực sự cần đầu ra đó.

Hãy giữ các tham chiếu trong cấu hình dự án, ví dụ:
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Các tham chiếu giúp giới hạn
ứng dụng nào được nhận giá trị. Không đặt thông tin xác thực trong tệp mã nguồn,
gói frontend hay tham số dòng lệnh. Mã hóa khi lưu trữ không loại bỏ
nhu cầu bảo vệ cụm mật khẩu vault, các bản sao lưu trạng thái và tài khoản host.

Quá trình triển khai từ xa gửi cấu hình đã phân giải và môi trường migration thông qua
kênh SSH stdin của Xec, thay vì nhúng thông tin xác thực vào tham số dòng lệnh.
Deployment lease hiện có vẫn kiểm soát rào chắn cho các thao tác đó. Cấu hình nút
được cụ thể hóa trong các tệp riêng tư (`0600`) để các ứng dụng có thể khởi động lại độc lập
với controller; quản trị viên của host đó có thể đọc tệp này. Đầu ra của migration
sử dụng bộ che giấu chẩn đoán chung, nhưng bản thân các ứng dụng vẫn phải tránh tự in ra
giá trị secret. Các migration bị lỗi hoặc bị gián đoạn không được tự động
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

Bạn cũng có thể triển khai hoặc rollback một bản phát hành đã build trực tiếp thông qua
`omnitron stack start <project> <stack> --release <id>`. Việc quay lại bản phát hành
trước đó sử dụng cùng quy trình đã qua rà soát với ID trước đó. Đối với stack cục bộ,
hãy xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack).

`omnitron deploy app` và `omnitron rollback` là các lệnh bị giữ lại ở trạng thái từ chối: chúng thoát
với mã khác 0 mà không thay đổi các ứng dụng vì đường dẫn theo từng ứng dụng trước đây của chúng
không thể cài đặt phiên bản được yêu cầu lẫn khôi phục artifact cũ hơn. Các
mutation RPC tương ứng cũng từ chối trước khi có bất kỳ thay đổi nào về cơ sở dữ liệu hay tiến trình.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Build artifact của một ứng dụng mà không phân phối hay khởi chạy nó. Để build một bản phát hành
kèm commit mã nguồn, manifest và các cổng kiểm tra, hãy sử dụng `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Hiển thị các địa chỉ onion của dịch vụ ẩn Tor cho mọi container Tor trên máy này,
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
| ---- | -------- |
| `omnitron infra up` | Cấp phát và khởi chạy tất cả dịch vụ hạ tầng |
| `omnitron infra down` | Xóa các container thuộc sở hữu của cấu hình độc lập hiện tại và giữ lại các volume của chúng. Tùy chọn `--volumes` cũ bị từ chối. |
| `omnitron infra status [--stack <project>/<stack>]` (bí danh `infra ps`) | Kiểm tra host này, hoặc phân giải một stack đã đăng ký để hiển thị các container cục bộ hoặc các quan sát từ xa trên từng nút. [Đọc danh sách tài nguyên](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Xem log của một hoặc tất cả dịch vụ hạ tầng |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy một câu lệnh SQL một lần. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Khi có `--stack`, xem trước (`--dry-run`), thực thi (`--review` + `--request-id` sau khi dừng ứng dụng với `--keep-infrastructure`) hoặc kiểm tra (`--status`) các migration thông qua owner của stack đã đăng ký (`OmnitronProject`). Khi không có `--stack` trên một hệ sinh thái độc lập, chạy các script `pnpm run migrate` trong workspace theo thứ tự phụ thuộc. Xem [Migration cơ sở dữ liệu](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Tạo lại các container đang sở hữu bằng cách sử dụng các volume hiện có của chúng. |

Các thay đổi hạ tầng trực tiếp yêu cầu một bản cài đặt độc lập. Đối với các dự án khai báo stack có đặt tên, hãy dùng vòng đời của dự án và stack để cấp phát hoặc gỡ bỏ container. Một nút đã gia nhập cần được phê duyệt gia nhập thông qua giao thức vòng đời cluster. Các thao tác trực tiếp trên container xác minh quyền sở hữu và sử dụng Docker ID quan sát được trước khi xóa.

## Pipeline (Tự động hóa Xec) {#pipelines-xec-automation}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron pipeline check <file>` | Kiểm tra hợp lệ định nghĩa JSON và đồ thị phụ thuộc của nó ngoại tuyến |
| `omnitron pipeline list` | Liệt kê tất cả pipeline |
| `omnitron pipeline show <id>` | Kiểm tra một định nghĩa và bản sửa đổi hiện tại của nó |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tạo một định nghĩa JSON, hoặc thay thế bản sửa đổi đã rà soát mà không ghi đè các chỉnh sửa đồng thời |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Lưu bền vững một yêu cầu đã rà soát ổn định mà không thực thi nó |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Chiếm giữ và khởi chạy một lần đối với một yêu cầu đã chuẩn bị |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tiếp tục từ một điểm kiểm tra đã rà soát mà không chạy lại công việc đã hoàn thành |
| `omnitron pipeline reconcile <runId>` | Kiểm tra biên nhận khởi chạy từ xa mà không điều phối công việc mới |
| `omnitron pipeline run <id> [--params-file <file>]` | Đọc bản sửa đổi hiện tại và gửi đi để thực thi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Kiểm tra các bước, lần thử, trạng thái, đầu ra được giữ lại và xác minh biên nhận shell tùy chọn |
| `omnitron pipeline cancel <runId>` | Yêu cầu hủy và chờ quá trình thực thi đang được sở hữu |

Tất cả các phương thức RPC của pipeline đều yêu cầu `admin`. Tham số là dữ liệu, không phải phép thay thế mã nguồn. Các lần chạy thất bại, bị hủy và bị gián đoạn sẽ trả về mã thoát khác 0 cho lệnh kiểm tra trạng thái. Xem [Tự động hóa Xec](./automation.md) để biết các định nghĩa, giới hạn và hành vi khôi phục.

## Sao lưu {#backups}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron backup create [database]` | Sao lưu một cơ sở dữ liệu, hoặc toàn bộ các cơ sở dữ liệu của stack được cấp phát cục bộ khi không truyền đối số |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Chụp lại nội dung đối tượng hiện tại của một bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Chụp lại danh tính onion của một stack |
| `omnitron backup full` | Duyệt qua các cơ sở dữ liệu của stack, các bucket MinIO đã khai báo, khóa Tor và trạng thái daemon trên host này |
| `omnitron backup list` | Liệt kê các bản sao lưu cùng với ID, stack, đích và bucket của chúng |
| `omnitron backup restore <id>` | Khôi phục về nguồn gốc đã ghi nhận |
| `omnitron backup schedule <target> <cron>` | Lập lịch cho một cơ sở dữ liệu, `all` cơ sở dữ liệu, hoặc một lượt `full` |
| `omnitron backup schedules` | Hiển thị các lịch đã cấu hình, kết quả gần nhất và lần chạy tiếp theo của chúng |
| `omnitron backup unschedule <target>` | Xóa một lịch sao lưu |

Để bỏ qua một cơ sở dữ liệu cục bộ khỏi lượt chạy định kỳ `all` hoặc `full`, hãy cấu hình
[loại trừ cơ sở dữ liệu theo lịch](./configuration.md#scheduled-database-exclusions)
trên daemon sở hữu lịch đó. `omnitron backup schedules` xác định các cơ sở dữ liệu
chỉ khả dụng cho việc sao lưu thủ công. Đầu ra JSON của lệnh này bao gồm
`scheduledDatabaseExclusions` đã nạp và `excludedDatabases` của mỗi lượt chạy. Lệnh
`omnitron backup create catalog/dev/cache` thủ công vẫn chụp lại cơ sở dữ liệu được chọn.

Hãy sử dụng project và stack tường minh cho các bản sao lưu tạo tác. Hạ tầng được giữ lại
trong khi các tiến trình ghi của ứng dụng đã dừng vẫn có thể được định địa chỉ. Daemon xác minh
quyền sở hữu container và sử dụng ID bất biến của nó. Chỉ mục lưu trữ ghi nhận
project, stack và bucket; thao tác khôi phục sẽ từ chối nếu nguồn gốc không khả dụng thay vì
chọn một stack khác. Các bản lưu trữ cũ không có siêu dữ liệu nguồn gốc yêu cầu phải có đúng
một đích cục bộ đủ điều kiện. Các bản lưu trữ đối tượng cũ tham chiếu đến bucket `storage`.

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

Một lượt `full` báo cáo độc lập từng đích, bao gồm danh sách kiểm kê bucket chưa khai báo
và các lỗi. Nó bao phủ các tài nguyên đã cấp phát trên daemon tiếp nhận;
nó không tự động liên hệ với các daemon từ xa. Danh sách kiểm kê bucket MinIO lấy từ các `buckets`
đã khai báo của stack. Thao tác chụp tạo tác tường minh có thể chỉ định một bucket khác
trên cùng dịch vụ đã cấp phát đó.

Nội dung đối tượng được truyền luồng qua pipeline sao lưu dùng chung với mức độ đồng thời giới hạn.
Mỗi thao tác sở hữu một thư mục thông tin xác thực riêng tư; thông tin xác thực không xuất hiện trong
các đối số lệnh trên host. Bản chụp chỉ được công bố sau khi quá trình truyền và xác thực lưu trữ
hoàn tất. Sự thay đổi danh sách kiểm kê trong quá trình sao chép, tên đối tượng không được hỗ trợ và các tên
xung đột trên hệ thống tệp khả chuyển sẽ gây ra lỗi tường minh.

Các bản lưu trữ đối tượng này bảo toàn các byte hiện tại, không bao gồm lịch sử phiên bản S3, chính sách,
siêu dữ liệu đối tượng hoặc thẻ. Một lượt chạy đầy đủ không phải là ảnh chụp nguyên tử xuyên suốt các dịch vụ.
Hãy tạm dừng các tiến trình ghi khi cần tính nhất quán ở mức ứng dụng. Thao tác khôi phục ghi đè
các khóa đã lưu trữ, giữ nguyên các khóa khác và yêu cầu bucket phải tồn tại sẵn. Nếu quá trình khôi phục
bị gián đoạn, hãy đối soát đích đến trước khi cho phép các tiến trình ghi chạy lại.

Các bản kết xuất cơ sở dữ liệu sử dụng một tệp tạm riêng tư và một hạn mức thời gian duy nhất cho tiến trình cục bộ,
quá trình nén, ghi tệp và công bố. Hạn mức truyền cơ sở dữ liệu mặc định là
30 phút cho mỗi lần kết xuất hoặc khôi phục. Cấu hình hạn mức này trên từng daemon, như mô tả trong
[chính sách sao lưu cơ sở dữ liệu](./configuration.md#database-backup-policy). Tệp đích
được tạo độc quyền; một tệp đã tồn tại sẽ không bao giờ bị ghi đè. Nội dung tệp và
thư mục chứa được đồng bộ hóa trước khi việc công bố thành công được xác nhận. Nếu không thể xác nhận việc công bố
hoặc lập chỉ mục, tệp đích hoàn chỉnh vẫn được giữ lại và thông báo lỗi
sẽ nêu tên tệp cùng tình trạng chưa chắc chắn đó. Hãy kiểm tra đường dẫn đó và chỉ mục sao lưu trước khi
lặp lại thao tác.

Các bản ghi `.meta.json` lịch sử chỉ bị xóa sau khi chỉ mục SQLite xác nhận bền vững
cùng danh tính và siêu dữ liệu đó. Lỗi cơ sở dữ liệu, bản ghi xung đột hoặc
lỗi xóa tệp sẽ giữ lại nguồn để thử lại sau. Cơ chế này bảo vệ chỉ mục;
nó không xác minh rằng một bản lưu trữ có thể khôi phục dữ liệu của ứng dụng hay không.

Các yêu cầu thất bại, chụp thiếu phần và lượt chụp rỗng đều trả về mã thoát CLI
khác 0. Các thay đổi về khôi phục và lịch sao lưu yêu cầu xác nhận tích cực.
Các lệnh đọc phân biệt giữa việc thiếu dữ liệu chẩn đoán với một chỉ mục trống và vẫn
hiển thị các stack chưa được bao phủ khi không có bản sao lưu hoặc lịch nào tồn tại. Một lượt chạy theo lịch
từng thất bại trước đó vẫn được giữ lại như một cảnh báo trong truy vấn trạng thái thành công.

`omnitron backup schedules` báo cáo hạn mức truyền cơ sở dữ liệu hiệu lực bên cạnh
các lịch và kết quả gần nhất của chúng; `--json` trả về cùng dữ liệu chẩn đoán đó.
Hạn mức hết hạn là một thao tác thất bại, không bao giờ được coi là một bản sao lưu một phần thành công.
Thao tác khôi phục PostgreSQL bỏ qua các tệp khởi động `psql` cá nhân và dừng ngay tại lỗi SQL
đầu tiên. Cả lỗi SQL lẫn quá thời hạn đều không hoàn tác các câu lệnh đã áp dụng lên
đích: thao tác khôi phục không phải là một giao dịch đơn lẻ. Hãy giữ các tiến trình ghi ở trạng thái dừng và
kiểm tra đích đến trước khi quyết định khôi phục lại hay phục hồi
theo cách khác.

Việc một client Docker cục bộ thoát ra không chứng minh rằng lệnh bên trong container của nó đã
dừng. Pipeline báo cáo phần dọn dẹp chưa giải quyết thay vì khẳng định đã chấm dứt.
Hạn mức cơ sở dữ liệu áp dụng cho từng lần kết xuất hoặc khôi phục PostgreSQL trên daemon này;
các lượt truyền S3 và lưu trữ Tor có giới hạn riêng. Ghi đè theo từng cơ sở dữ liệu và
cơ chế xác minh chấm dứt exec bên trong container hiện chưa được triển khai.

### Kiểm tra và đối soát một thao tác {#backup-operation-recovery}

**Khả dụng từ Omnitron 0.4.13.** Các lệnh này phơi bày hợp đồng thao tác
`OmnitronBackups` hiện có. Chúng sử dụng cùng các biên nhận như bộ điều khiển;
không có sổ đăng ký tác vụ CLI riêng biệt.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` liệt kê các lượt thử sao lưu và khôi phục chưa hoàn tất. Khi truyền kèm một UUID đầy đủ,
lệnh đọc lượt thử đó, bao gồm cả lịch sử kết thúc của nó. Việc kiểm tra chỉ có quyền đọc.
Thao tác hủy và đối soát yêu cầu quyền quản trị viên và đúng bản sửa đổi
đã được kiểm tra. Một bản sửa đổi cũ sẽ thất bại mà không tự động lấy bản mới hơn để
lặp lại hành động.

`reconcile` quan sát cùng quá trình thực thi đó; nó không bao giờ lặp lại một lần kết xuất hay khôi phục.
`cancel` yêu cầu bên sở hữu dừng lượt thử đó và chờ xác nhận có giới hạn thời gian.
Một lần đối soát thành công có thể trả về trạng thái sao lưu **thất bại**: điều đó có nghĩa là việc thực thi đã dừng
đã được xác nhận, chứ không phải một bản lưu trữ đã được tạo. Một kết quả chưa hoàn tất hoặc không xác định
trả về mã thoát khác 0 và `BACKUP_OUTCOME_UNCONFIRMED`, kèm theo toàn bộ
biên nhận trong lỗi JSON. Một lượt thử chưa được rà soát vẫn giữ quyền chiếm giữ tài nguyên của nó. Cả hai lệnh đều không nâng cấp
một bản lưu trữ chưa hoàn chỉnh hoặc tự bịa ra một ID container khi việc tạo nó chưa được xác nhận.

Trong một backend được build với `982499fb`, một lượt truyền cơ sở dữ liệu hết hạn sẽ mang
mã `BACKUP_DEADLINE_EXCEEDED`. Hãy đọc `state` của nó trước khi hành động. Biên nhận `failed`
xác nhận quá trình thực thi đã kết thúc. Biên nhận `unknown` nghĩa là hạn mức thời gian
đã trôi qua và quá trình thực thi vẫn cần đối soát. UUID thao tác liên kết
biên nhận với chẩn đoán của daemon kèm pha truyền tải và số byte lưu trữ.
Trên các bản build cũ hơn, hãy tra cứu lượt chạy theo lịch tương ứng hoặc lỗi của daemon
khi biên nhận chỉ báo cáo `BACKUP_FAILED`.

### Rà soát một bản sao lưu không xác định {#backup-unknown-review}

**Khả dụng từ Omnitron 0.4.13.** Khi quá trình đối soát của bộ thực thi không thể xác lập
kết quả của một lần sao lưu cơ sở dữ liệu, quản trị viên có thể dùng `omnitron backup acknowledge`
để cho phép một bản sao lưu mới mà không khẳng định bản cũ đã thành công, thất bại hay đã dừng:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Lệnh ghi nhận tác nhân đã xác thực, lý do, dấu thời gian và bản sửa đổi đã rà soát
vào biên nhận gốc. Trạng thái của nó vẫn là `unknown`; không có
bằng chứng hoàn tất hay bản lưu trữ được chứng nhận nào. Các bản lưu trữ hiện có và các tệp tạm chưa giải quyết
vẫn được giữ nguyên. ID thao tác cũ không thể chạy lại được nữa. Một ID sao lưu **mới** có thể
chiếm giữ cơ sở dữ liệu, trong khi việc khôi phục và các tác động khác lên tài nguyên đó vẫn bị chặn
cho đến khi quá trình đối soát gốc xác nhận lượt thực thi cũ đã dừng hoặc không còn tồn tại.
Bộ điều khiển từ chối rà soát khi nó vẫn đang sở hữu lượt thử hoặc đang chuẩn bị
bàn giao runtime. `backup operations` tiếp tục hiển thị các lượt thử `unknown` đã được rà soát.

Mã thoát bằng 0 chỉ xác nhận rằng việc rà soát đã được ghi nhận. Sau một phản hồi bị gián đoạn,
hãy kiểm tra biên nhận gốc thay vì lặp lại quyết định với một
bản sửa đổi mới hơn. Thao tác hủy và đối soát vẫn giữ các bước kiểm tra kết quả riêng của chúng.

Đối với bộ điều khiển có từ trước RPC này, `--offline` sử dụng cùng nhật ký thao tác đó.
Nó yêu cầu tất cả các dịch vụ được quản lý phải được dừng theo vòng đời bình thường,
bên sở hữu đã ghi nhận phải tắt sạch sẽ cùng bằng chứng tiến trình gốc, và runtime được chọn
phải hỗ trợ rà soát sao lưu. Bản thân lệnh này **không** tự dừng các dịch vụ. Hãy chuẩn bị
cửa sổ bảo trì và phương án hoàn tác trước khi đi theo luồng này; lệnh trực tuyến thông thường
không yêu cầu tắt dịch vụ trên một bộ điều khiển có hỗ trợ.

Một khi việc rà soát đã được ghi nhận, quá trình chọn runtime, thay thế backend và phục hồi
sẽ từ chối bất kỳ bộ điều khiển nào không thể bảo toàn lịch sử và hạn chế khôi phục của nó.
Việc hoàn tác phải giữ lại một backend tương thích, ngay cả khi các bản phát hành ứng dụng hoặc
bên sở hữu thực thi quay về các phiên bản trước đó. Đây là một quyết định tiếp nhận,
không phải bản sửa cho biên nhận thực thi bị thiếu.

Các lịch sao lưu được duy trì qua các lần khởi động lại daemon; chúng không chạy khi daemon đang tắt.
Hoạt động chụp đang diễn ra, khôi phục và việc giữ lại theo lịch sẽ chặn quá trình bàn giao backend. Giai đoạn chuẩn bị
tạm dừng việc tiếp nhận lịch, và một lần bàn giao bị hủy bỏ sẽ kích hoạt lại các lịch đã lưu.

Omnitron 0.4.9 cũng rào chắn các thao tác `OmnitronBackups.deleteBackup` tường minh.
Việc xóa bản lưu trữ diễn ra bất đồng bộ, nên việc xóa tệp lớn không làm dừng
RPC hay heartbeat. Thao tác khôi phục và xóa trên cùng một bản lưu trữ được tuần tự hóa; các bản lưu trữ độc lập
vẫn hoạt động độc lập. Một thao tác xóa chỉ được xác nhận sau khi các tệp và
mục chỉ mục của nó đã bị xóa bỏ. Khi gặp lỗi, hãy kiểm tra ID được báo cáo trước khi thử lại:
các tệp có thể đã không còn trong khi chỉ mục vẫn bảo toàn phần dọn dẹp chưa hoàn tất.
Lệnh liệt kê không bao giờ ngầm hoàn tất thao tác xóa đó.

## Kubernetes {#kubernetes}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Liệt kê các Kubernetes pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Mở rộng quy mô một deployment |

## Node (máy hạ tầng) {#nodes-infrastructure-machines}

Đăng ký các máy vật lý / máy ảo cho các tác vụ vận hành fleet và
triển khai từ xa. Khác với `remote daemons` — node là các đích SSH
có thể chạy hoặc không chạy daemon.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron node list` (bí danh `ls`) | Danh sách các node đã đăng ký và trạng thái kết nối được ghi nhận gần nhất. `--json` trả về ID đầy đủ trong `data.nodes`. |
| `omnitron node add ...` | Đăng ký một node (xem các cờ bên dưới) |
| `omnitron node update <id> ...` | Cập nhật một node |
| `omnitron node remove <id>` (bí danh `rm`) | Xóa một node |
| `omnitron node check [id]` | Kiểm tra kết nối (tất cả các node nếu bỏ trống) |
| `omnitron node ssh-keys` | Liệt kê các khóa SSH hiện có từ `~/.ssh/` |
| `omnitron node reconcile <node>` | Kiểm tra các metric lịch sử chưa được xác minh; chỉ dành cho quản trị viên |
| `omnitron node alert-drill <node> [--reconnect]` | Đưa vào hàng đợi và xác minh một [sự cố kiểm thử được đánh dấu](./observability.md#alert-drill) từ một worker đã đăng ký. Yêu cầu quyền quản trị viên. |

Sử dụng `omnitron --json node list` cho tự động hóa fleet. Mỗi node bao gồm ID đầy đủ, các endpoint, runtime, tag và trạng thái gần nhất. Trạng thái null có nghĩa là controller chưa có quan sát nào. Lệnh này cũng hoạt động với các controller phiên bản cũ hơn.

Các công cụ trình duyệt và CLI diễn giải kết quả kiểm tra node thô có thể import
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` và các kiểu `OmnitronCheck` /
`OmnitronFinding` từ `@omnitron-dev/omnitron/node-check`. Nó phân loại
mọi quan sát thành `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
để lỗi quá thời gian SSH hoặc đầu ra sai định dạng không bao giờ bị hiểu nhầm thành `not-installed` hoặc
`not-running`.

Đối với xác thực bằng khóa SSH, sổ đăng ký node lưu giữ tham chiếu tệp hoặc khóa riêng tư đã mã hóa. Khi đọc hoặc chỉnh sửa một node, hệ thống hiển thị **Keep stored key** đối với khóa nội tuyến (inline key). Việc thay đổi host, cổng hoặc tài khoản SSH của node yêu cầu chọn thông tin xác thực một cách tường minh. Các khóa nội tuyến hiện có sẽ được chuyển vào vault khi khởi động. Nếu vault không khả dụng, thông tin xác thực gốc sẽ được giữ lại để phục hồi và controller sẽ báo cáo quá trình di chuyển đang chờ xử lý.

`node reconcile` chỉ đọc trừ khi có tùy chọn `--restore`. Lệnh này so sánh các mẫu
nguồn được lưu giữ với PostgreSQL dựa trên dấu thời gian gốc, giá trị và các nhãn
đã chuẩn hóa. Các mẫu khớp sẽ được tái sử dụng; các mẫu bị thiếu sẽ được khôi phục thông qua
transaction lưu trữ bền vững của Titan. Nguồn chỉ chấp nhận bằng chứng sau khi commit đó hoàn tất.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` mặc định là `1` và chấp nhận giá trị `1..2000`; mỗi trang chứa tối đa 256 mục
và 2 MiB. Đầu ra JSON bao gồm số lượng, các hàng nguồn chưa được giải quyết và một đối tượng
`continuation`. Tiếp tục từ `after`, `through` và `epoch` của nó bằng cách dùng `--after`, `--through` và
`--epoch`. Sau khi xác nhận thất bại, hãy thử lại với cùng con trỏ đó. Việc lặp lại một
lần sửa chữa đã hoàn tất sẽ không tạo ra mẫu mới nào.

Nguồn phải hỗ trợ giao thức đối soát. Một node cũ không có
mục nào chưa xác minh sẽ phản hồi như một thao tác không thực hiện gì (no-op). Đối với node cũ có khoảng trống dữ liệu, hãy chuẩn bị
một bản cập nhật tương thích hoặc một maintenance worker đã được xem xét; lệnh này không âm thầm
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
| `--ssh-secret-stdin` | — | Dấu nhắc ẩn trên terminal, hoặc đọc từ pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Với `--ssh-secret-stdin`, một terminal tương tác sẽ hiển thị dấu nhắc ẩn ký tự: nhấn **Enter**
để gửi mật khẩu hoặc cụm mật khẩu khóa, và nhấn **Ctrl+C** để hủy mà không làm thay đổi node.
Dữ liệu từ pipe được đọc cho đến EOF; một ký tự xuống dòng LF/CRLF cuối cùng sẽ bị loại bỏ, trong khi khoảng trắng vẫn được giữ nguyên.
Đầu vào được giới hạn ở mức 64 KiB. Thông tin bí mật không bao giờ được truyền dưới dạng đối số dòng lệnh.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Với `node update`, thông tin bí mật thuộc về phương thức xác thực đã đăng ký của node trừ khi
`--ssh-auth` thay đổi phương thức đó một cách tường minh. Do đó, một node hiện đang xác thực bằng khóa sẽ nhận cụm mật khẩu khóa
mà không cần lặp lại `--ssh-auth key`.

## Webapp (giao diện console) {#webapp-console-ui}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron webapp build` | Build gói React + Vite |
| `omnitron webapp start [-f]` | Khởi động Console và bật tự động khởi động; `-f, --force` thay thế tường minh container thuộc sở hữu của instance này |
| `omnitron webapp stop` | Dừng Console của instance này và tắt tự động khởi động |
| `omnitron webapp status` | Đọc trạng thái của container và địa chỉ đã công bố |
| `omnitron webapp open` | Mở Console, tạm thời khởi động nếu cần mà không thay đổi cấu hình tự động khởi động |

Omnitron 0.4.13 cung cấp một vòng đời Console thống nhất cho CLI và daemon. Thao tác start sử dụng
socket quản trị viên cục bộ của daemon đang phục vụ cùng các cổng và
chính sách công bố đã cấu hình của nó. Thao tác status và stop kiểm tra Docker một cách độc lập, vì vậy
backend gặp lỗi cũng không ngăn cản việc dừng Console của nó. Một bản cập nhật runtime đã được xem xét đang hoạt động
sẽ giữ quyền đối với các thay đổi Console cho đến khi biên nhận của nó đạt trạng thái kết thúc.
Các thao tác vòng đời cục bộ này sử dụng cơ chế khóa gốc của macOS/Linux.

Cả năm lệnh đều hỗ trợ tùy chọn toàn cục `--json`. Đầu ra của lệnh build bao gồm `distPath` và
`durationMs`; đầu ra của tiến trình con trình build được ghi lại. Lệnh start báo cáo các giá trị quan sát được
`running`, `healthy`, `port`, `url` và `autoStart`; lệnh stop báo cáo `stopped` và
`autoStart`. Giá trị `autoStart` là null có nghĩa là không có cấu hình daemon đã lưu nào để
cập nhật. Lệnh open chờ trình khởi chạy trình duyệt của hệ thống và báo cáo `browserOpened`
cùng thông tin liệu nó có khởi động Console trước đó hay không.

Các lỗi vòng đời phân biệt giữa `outcome: "not-started"` (ví dụ: daemon
không tồn tại), `"unknown"` (thao tác container thất bại và có thể đã thực hiện một phần
thay đổi), và `"applied"` (thao tác với Console đã hoàn tất, nhưng một bước tiếp theo,
chẳng hạn như mở trình duyệt hệ thống, bị lỗi). Kết quả applied
không phải là một thao tác hoàn tác. Hãy kiểm tra `omnitron --json webapp status` trước khi thử lại.


## Cơ sở tri thức (MCP) {#knowledge-base-mcp}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron kb mcp` | Khởi động máy chủ MCP stdio cho các trợ lý AI |
| `omnitron kb index [--full] [--watch]` | Lập chỉ mục lại cơ sở tri thức |
| `omnitron kb status` | Tình trạng và số liệu thống kê chỉ mục KB |
| `omnitron kb query <question>` | Thử nghiệm một truy vấn đối với KB |

## Mã thoát {#exit-codes}

| Mã | Ý nghĩa |
| -- | ------- |
| `0`  | Thành công |
| `1`  | Lỗi chung (lỗi RPC, lỗi cấu hình, cổng kiểm tra thất bại hoặc tác nhân chặn) |
| `2`  | Không thể kết nối đến daemon, `JSON_OUTPUT_UNSUPPORTED`, không khớp checksum trong `migrate verify`, hoặc bằng chứng của `stack diagnose` / `release status` chưa đầy đủ |
| `3`  | Phân quyền thất bại |
| `130` | Bị ngắt bởi `Ctrl+C` (`SIGINT`) |

Kết hợp với đầu ra `--json`, các mã này đủ để điều khiển bất kỳ pipeline CI hoặc
agent nào.

## Mẹo {#tips}

- **`omnitron --json status | jq ...`** — đưa đầu ra qua jq cho mọi
  thao tác kiểm tra bằng script.
- **`omnitron logs my-app -f --grep error`** — thu hẹp việc theo dõi vào một
  mẫu lỗi cụ thể.
- **`omnitron exec my-app users findById '"u_42"'`** — lưu ý chuỗi JSON
  được bọc dấu nháy kép cho đối số.
- **`omnitron status` trước khi `up`** — kiểm tra những gì đang
  chạy giúp tránh vô tình khởi động trùng lặp.
- **`omnitron --json`** trong các quy trình agent — không bao giờ phân tích cú pháp
  đầu ra có định dạng; nó không ổn định.

## Bản phát hành {#releases}

`omnitron release` build và xác minh các artifact từ các commit của dự án và
runtime. Xem [Bản phát hành và xác minh](./releases.md) để biết các lệnh build, chứng thực,
truyền qua artifact-store và lưu giữ.

Sử dụng `omnitron release status <project>` để xem trạng thái stack hiện tại, khả năng
kết nối đến node và số lượng ứng dụng bên cạnh các lần triển khai được ghi nhận gần nhất.
`--json` mang theo cùng bằng chứng đó. Mã thoát `2` báo hiệu câu trả lời chưa đầy đủ,
bao gồm danh tính bản phát hành hiện tại chưa được báo cáo; không được hiểu nhầm là
"chưa có gì được triển khai". `release list` và `show` mô tả các artifact của controller
và lịch sử kiểm tra, chứ không khẳng định rằng các artifact đó hiện đang chạy.

`omnitron release status <project> --inspect-installed` bổ sung một bước kiểm tra chỉ đọc
tường minh đối với các bản lưu trữ được giữ lại, bootstrap và bản build framework
được báo cáo của từng stack. Nó không khởi động lại ứng dụng hay làm thay đổi bằng chứng khởi chạy của chúng. SHA-256
và số byte của bản lưu trữ xác định mọi bản phát hành danh mục khớp; các sửa đổi,
kết quả khớp mơ hồ và các backend node không khả dụng vẫn được hiển thị rõ. Đầu ra JSON giữ các
kết quả này trong `installed`, tách biệt khỏi các biên nhận khởi chạy đã xác minh và lịch sử kiểm tra.
Một bootstrap khớp chỉ là kiểm tra một phần, không phải bằng chứng về toàn bộ mã đã cài đặt hoặc đã nạp.
Thao tác này khả dụng cho người xem và bị giới hạn bởi số lượng node, bản lưu trữ và thời gian.

## Các lệnh vận hành bổ sung {#additional-operational-commands}

| Lệnh | Hành vi và các tùy chọn quan trọng |
| --- | --- |
| `omnitron stack account <project> <stack>` | Chạy công cụ quản lý tài khoản của dự án trên một stack từ xa. `--username` tạo tài khoản và lưu mật khẩu được sinh tự động vào vault; `--show` và `--census` dùng để kiểm tra. `--remove` yêu cầu ID tài khoản. Dự án tự cung cấp mô hình vai trò và phần triển khai công cụ của mình. |
| `omnitron stack maintenance <project> <stack> [action]` | Đọc khóa bảo trì của gateway theo mặc định. `on --minutes 15` thiết lập khóa có thời hạn; `off` giải phóng khóa. |
| `omnitron remote restart <alias> <app>` | Khởi động lại ứng dụng được chỉ định trên một daemon từ xa đã đăng ký. |
| `omnitron fleet rollout import <runtimes...>` | Tiếp nhận các bản build Linux đã niêm phong dưới tài khoản controller. Các lần nhập giống hệt nhau sẽ tái sử dụng mục danh mục bất biến. |
| `omnitron fleet rollout builds` | Liệt kê các commit, kiến trúc, phiên bản Node và digest trong danh mục. Hỗ trợ `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Lưu một batch và bắt đầu quá trình thẩm định (qualification). `--stage` phân phối các bản build khớp trong danh mục. `--apply` gửi kế hoạch sau khi mọi node đạt yêu cầu thẩm định. `--wait` theo dõi quá trình thẩm định hoặc kích hoạt. Dùng `--request-id <uuid>` để gửi yêu cầu đảm bảo tính lũy đẳng (idempotent). |
| `omnitron fleet rollout apply <id>` | Bắt đầu cập nhật backend được quản lý đã được rà soát theo đúng thứ tự trong kế hoạch. |
| `omnitron fleet rollout status [id]` | Đọc kế hoạch đã lưu và kết quả của từng máy chủ. Dùng `--wait` để theo dõi quá trình. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Đối chiếu một kết quả chưa chắc chắn với bằng chứng hiện tại trên node (dùng `--superseded-by` khi đối soát với một commit đã niêm phong mới hơn). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Giữ lại các pool tài nguyên tĩnh bất biến xuyên suốt các bản phát hành trên một node từ xa hoặc cục bộ (`--local`). Xem [Các pool tài nguyên tĩnh bất biến](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Quy trình lưu ký qua Unix-socket cục bộ để phê duyệt song phương bằng Ed25519 + X25519 đối với các binding hạ tầng kế thừa. Xem [Các binding hạ tầng được giữ lại](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Kiểm tra các CLI của nhà cung cấp Agent Studio đã cài đặt cục bộ và mức độ sẵn sàng của adapter. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Kết nối một subscription adapter cục bộ vào workspace của dự án hoặc phòng lập kế hoạch. Xem [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Build và cài đặt Omnitron trên các node đã đăng ký. Bắt đầu với `--dry-run`; `--keep` kiểm soát số phiên bản được giữ lại. Cây làm việc chưa sạch (dirty working tree) yêu cầu `--allow-dirty`. |
| `omnitron secret generate <key>` | Tạo một secret trong vault mà không in giá trị ra ngoài. `--bytes` nhận giá trị 16–1024, mặc định 32; `--encoding` nhận base64, base64url hoặc hex. |
| `omnitron secret copy <from> <to>` | Sao chép giá trị giữa các khóa trong vault mà không in giá trị ra ngoài. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Tạo cặp mật khẩu RPC và giá trị xác thực bitcoind. Yêu cầu `--user-key` và `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Kiểm tra các dịch vụ trên host từ xa mà không làm thay đổi chúng. Các bộ chọn tùy chọn có thể lặp lại: `--unit`, `--path`, `--snap`, `--config`. Các khóa cấu hình chứa thông tin xác thực sẽ bị từ chối. |
| `omnitron audit` | Liệt kê các thay đổi ở control plane, mới nhất trước. Lọc bằng `--action`, `--resource`, `--actor` và `--before`. Tiếp tục trang kế tiếp bằng `--before-id <entry-id>`; không kết hợp hai tùy chọn con trỏ này. `--limit` nhận giá trị 1–500, mặc định 50. |

Các chế độ dọn dẹp tài khoản thuộc về công cụ của dự án: `--leftovers` thực hiện kiểm kê (census), `--leftovers rehearse` xem trước việc xóa trong các transaction được rollback, và `--leftovers apply` yêu cầu xóa và commit chính thức. Hãy kiểm tra kết quả kiểm kê và chính sách của dự án trước khi áp dụng dọn dẹp.

Biên nhận kế hoạch fleet (fleet plan receipt) hiển thị `backupOperations` của từng đích. CLI và Console hiển thị ID, revision và tài nguyên của chúng trước khi áp dụng kế hoạch. Các bản lưu trữ đã hoàn tất vẫn khả dụng. Một lượt chạy đã kết thúc không cần hủy; các lượt chạy đang hoạt động mới hoặc đã thay đổi đòi hỏi phải rà soát lại. Quá trình rollback tự động không có quyền hủy các bản sao lưu được bắt đầu sau khi lập kế hoạch.

## Khôi phục fleet và ingress cấp host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` yêu cầu node được chọn khôi phục quá trình kích hoạt bundle từ biên nhận của nó. Hãy dùng biên nhận được tạo bởi thao tác tương ứng; khôi phục không phải là một bản phát hành mới hay một lệnh để triển khai các tệp tùy ý.

`omnitron infra ingress` quản lý ingress thuộc quyền sở hữu của host một cách độc lập với các stack ứng dụng. Các thao tác dựa trên manifest sử dụng `expectedGeneration` để kiểm tra compare-and-swap, nhờ đó một kế hoạch cũ không thể ghi đè lên trạng thái chủ sở hữu mới hơn:

- `omnitron --json infra ingress configure <host.json>` — thiết lập proxy host bất biến một lần duy nhất
- `omnitron --json infra ingress status` — đọc các generation đã cấu hình và đang quan sát được, `ownerRevisions` và `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kiểm tra tiếp nhận chỉ đọc (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — dàn dựng bất biến (immutable staging) + chạy `nginx -t` thực tế (`nativeConfigValidated: true`, trả về `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — xuất bản symlink nguyên tử + xác nhận qua loopback (hỗ trợ `preparedOwnerRevision` và `takeover` kế thừa ban đầu)
- `omnitron --json infra ingress remove <manifest.json>` — xóa một chủ sở hữu `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — rollback một chủ sở hữu bằng `fromGeneration`, `expectedGeneration` và `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — rollback quá trình bàn giao origin kế thừa sequence-1 ban đầu trước khi một tenant khác tham gia
- `omnitron --json infra ingress recover` — đối soát một nhật ký xuất bản hoặc takeover bị gián đoạn

Xem [Ingress công khai thuộc sở hữu của host](./infrastructure.md#host-owned-public-ingress) để biết schema manifest và các điều kiện tiên quyết khi takeover.

Đối với một khung thời gian bảo trì có kiểm soát, hãy giữ nguyên các domain, TLS và cổng đã đặt trước của chủ sở hữu, đồng thời sử dụng `[{ "path": "/", "deny": 503 }]` cho các location của từng route. Kiểm thử hợp lệ (validate) và áp dụng trước khi thay đổi dịch vụ hoặc các điểm gắn kết tĩnh (static mount) của nó. HTTPS sẽ trả về `503`, `Retry-After: 60` và `Cache-Control: no-store`; các chủ sở hữu khác vẫn giữ nguyên route của mình. Giữ lại generation trước đó và revision của chủ sở hữu bảo trì để dùng cho `infra ingress restore`. Chỉ mở lại lưu lượng truy cập sau khi các kiểm tra sẵn sàng nội bộ (private readiness check) đã đạt. Việc khôi phục ingress chỉ thay đổi định tuyến, không thay đổi tiến trình ứng dụng hay dữ liệu. Trạng thái bảo trì được duy trì qua các lần khởi động lại daemon cho đến khi có thao tác xuất bản hoặc khôi phục tường minh.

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
| `omnitron access sign-owner-recovery <manifest>` | Ký bản đăng ký đã được rà soát trên host vận hành ngoại tuyến (offline commissioning host). Cung cấp `--key-file` và `--output` để ghi bản đăng ký công khai đã ký. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Các quyền RPC hiệu lực từ daemon đang chạy |
| `omnitron access users` | Danh bạ tài khoản an toàn, có con trỏ phân trang tiếp theo (continuation cursor) |
| `omnitron access create` | Tạo tài khoản với mật khẩu được đọc từ dấu nhắc ẩn hoặc stdin |
| `omnitron access role` | Thay đổi vai trò theo cơ chế compare-and-swap và thu hồi phiên |
| `omnitron access revoke` | Thu hồi các phiên của một tài khoản |
| `omnitron node ssh-key` | Kiểm tra hoặc tin cậy tường minh một fingerprint của host |
| `omnitron node ssh` | Shell tương tác thông qua Xec |
| `omnitron terminal list` | Liệt kê các phiên thuộc quyền sở hữu của caller này |
| `omnitron terminal close` | Đóng một terminal thuộc quyền sở hữu |

## Không gian làm việc tệp {#file-workspace}

`omnitron files` dùng chung dịch vụ tệp được kiểm toán của Console. Các lệnh bao gồm `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` và `upload-abort`. Tất cả đều hỗ trợ `--json`; các thao tác thay đổi có kiểm tra sử dụng `--version` đã quan sát được. Đối với một thư mục, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` chọn tường minh một tệp nén hoặc thư mục được khôi phục; `archive-formats --node <source> --to-node <destination>` thăm dò cặp node. Xem [Không gian làm việc tệp](./files.md) để biết các cờ, ví dụ, quyền sở hữu, giới hạn và khôi phục.

JSON trạng thái/dừng stack bao gồm `stopOperation` bền vững với xác nhận theo từng node. Phản hồi bị thất lạc được coi là chưa được xác nhận, và CLI thoát với trạng thái lỗi cho đến khi mọi node bắt buộc xác nhận đã dừng. Xem [dừng stack có xác nhận](./projects.md#confirmed-stack-stops) để biết về cơ chế thử lại, các binding phân bổ hiện có và điều kiện tiên quyết khi nâng cấp.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — từng thành phần đảm nhiệm việc gì
- [Daemon](./daemon.md) — `up` / `down` thực sự làm gì
- [Tham chiếu dịch vụ](./services-reference.md) — bề mặt RPC mà mọi lệnh CLI nhắm tới
- [Console](./console.md) — giao diện đồ họa tương đương
