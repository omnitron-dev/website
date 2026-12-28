---
sidebar_position: 3
id: "vi/omnitron/cli"
slug: "/vi/docs/omnitron/cli"
title: "Tài liệu tham khảo CLI"
description: "Tra cứu lệnh theo tác vụ, kiểm tra phạm vi được phê duyệt trong một bản rà soát và tìm hướng dẫn vận hành tương ứng."
locale: "vi"
canonicalId: "omnitron/cli"
canonicalSha256: "34a13716b7d844b9"
---

# Tài liệu tham khảo CLI {#cli-reference}

`omnitron <command>` là tệp nhị phân duy nhất. Các lệnh quản lý sử dụng Netron RPC
thông qua `~/.omnitron/daemon.sock`. Các lệnh build cục bộ, cấu hình và migration
thực thi ngay trong tiến trình CLI; các migration của ứng dụng có thể chạy mà không cần
daemon đang hoạt động.

Sử dụng `omnitron <group> <command> --help` để kiểm tra các tùy chọn trong bản cài đặt của bạn. Trang này bám theo [bản sửa đổi mã nguồn trong chỉ mục API](../reference/api-index.mdx). Một số lệnh yêu cầu controller mới hơn phiên bản có trong gói đã phát hành.

## Kiểm tra một node đang chạy {#check-a-running-node}

Bắt đầu với các bước kiểm tra chỉ đọc. Thay thế `edge` bằng một tên từ danh sách.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Điều bạn muốn biết | Nơi cần kiểm tra |
| --- | --- |
| Mã nguồn nào đã gửi yêu cầu? | Phiên bản CLI thuộc về máy đang chạy lệnh, kể cả đối với yêu cầu từ xa. |
| Toàn bộ node đã được cập nhật chưa? | So sánh gói và Git commit ở từng hàng backend, owner và guardian. Một lần chuyển giao backend có thể để lại các vai trò khác ở bản build cũ hơn. |
| Dữ liệu quan sát có còn mới không? | Kiểm tra **Owner RPC**, độ cũ của dữ liệu quan sát và epoch của owner trước khi diễn giải trạng thái tiến trình. |
| Tại sao một ứng dụng đang chạy lại không có PID? | Một nhóm có thể có nhiều tiến trình. Mở rộng cửa sổ terminal và đọc các hàng tiến trình thụt lề để xem tên, trạng thái và PID của chúng. Dấu gạch ngang nghĩa là không có PID nào được cung cấp cho hàng đó. |
| Ứng dụng đã sẵn sàng phục vụ yêu cầu chưa? | Dùng `omnitron stack status <project> <stack>` để xác nhận trạng thái sức khỏe và bản phát hành. Một tiến trình đang trực tuyến vẫn có thể đang chờ một phụ thuộc. |

Các peer cũ hơn có thể bỏ qua phiên bản hoặc các tiến trình con. Hãy coi `not reported` là thiếu bằng chứng. Đối với tự động hóa, hãy gọi `omnitron --json remote status edge` và kiểm tra các vai trò cùng các thế hệ ứng dụng được trả về.

## Kiểm tra một stack {#inspect-one-stack}

Chọn một câu hỏi và nhập các tên từ `omnitron stack list`. Công cụ tạo lệnh này
chỉ định dạng các lệnh chỉ đọc. Các tên vẫn giữ nguyên trong trình duyệt của bạn.
Hãy tự chạy lệnh thu được trên controller dự kiến.

<StackInspection hydrate="visible" locale="vi" />

Ví dụ, bắt đầu bằng một ảnh chụp nhanh, sau đó chờ hai lần quan sát khỏe mạnh
của cùng các tiến trình. Đổi `reports` và `dev` thành dự án và stack của bạn.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Tại sao phải chờ hai lần?** Một tiến trình thay thế có thể trực tuyến giữa hai lần quan sát.
CLI kiểm tra thế hệ, PID và số lần khởi động lại của từng tiến trình, cùng với
bằng chứng về bản phát hành, khởi chạy và hạ tầng. Một sự thay đổi danh tính
sẽ bắt đầu một cặp quan sát mới. Hết thời gian chờ sẽ giữ nguyên stack không đổi.

Nếu thiếu một điều kiện tiên quyết, hãy [kiểm tra các thay đổi dự kiến](#stack-management)
trước khi quyết định khởi động. Đối với truyền tải từ xa, hãy đối chiếu thao tác
với [bản ghi triển khai](#trace-a-deployment). Bạn cũng có thể
[kiểm tra cùng phạm vi trong Console](./console.md#workspace-and-stack-scope).

## Tùy chọn toàn cục {#global-options}

| Tùy chọn / Biến môi trường                | Tác dụng                                                   |
| ----------------------------------------- | ---------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON cho máy đọc; ẩn spinner và định dạng hiển thị         |
| `--version`                               | In phiên bản CLI                                           |
| `--help`                                  | Trợ giúp theo từng lệnh                                    |

Các lệnh hỗ trợ `--json` trả về một kết quả `{ "ok": true, "data": ... }`
trên stdout; lỗi sử dụng `{ "ok": false, "error": ... }` trên stderr. Đầu ra cho máy đọc
là một hợp đồng hành động tường minh. Các lệnh không hỗ trợ sẽ từ chối cờ này **trước khi
tải hoặc thực thi hành động của chúng**, với mã thoát `2`, mã lỗi
`JSON_OUTPUT_UNSUPPORTED` và `outcome: "not-started"`; chúng không thực hiện thao tác
rồi mới báo lỗi về đầu ra. Điều này cũng áp dụng cho
`OMNITRON_OUTPUT=json`, các lệnh lồng nhau và bí danh.

Một lệnh JSON đã khai báo nhưng trả về mà không có kết quả sẽ báo lỗi
`JSON_OUTPUT_CONTRACT_VIOLATION` và `outcome: "unknown"`. Thao tác của nó có thể đã
hoàn tất: hãy kiểm tra trạng thái trước khi thử lại. Các lệnh hữu hạn xác thực đầu ra của chúng
và xả hết stdout cùng stderr trước khi thoát, nhờ vậy các bản xuất log lớn vẫn nguyên vẹn
khi truyền qua pipe sang tiến trình khác. Hãy kiểm tra cả kết quả JSON lẫn mã thoát.

## Danh mục lệnh {#command-index}

| Nhóm | Các lệnh |
| ---- | -------- |
| **Vòng đời daemon** | `up`, `down`, `ping`, `kill` |
| **Cài đặt và thay thế backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Cập nhật runtime cục bộ** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Giám sát cấp hệ điều hành** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Build và phát hành trên controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Chấp nhận bản phát hành** | `stack check-release <project> <stack> <id>` |
| **SDK phát triển** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Dự án** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topology** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Vòng đời ứng dụng & theo dõi** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Thông tin & hệ thống** | `list` (bí danh `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Giám sát** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Mở rộng quy mô** | `scale` |
| **Chẩn đoán** | `doctor`, `inspect`, `exec`, `env` |
| **Lược đồ cơ sở dữ liệu** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Từ xa** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery), [chuẩn bị gateway](./releases.md#prepare-gateway) |
| **Cụm (Cluster)** | `cluster status`, `cluster step-down` |
| **Bí mật (Secrets)** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **Triển khai** | `deploy [project]`, `deploy build` |
| **Hạ tầng & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Sao lưu** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodes** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Truy cập & tệp** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Ứng dụng web** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Cơ sở tri thức** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Không gian làm việc topology {#topology-workspace}

`omnitron topology refresh <project> [stack]` thu thập tường minh các khai báo
phụ thuộc khởi tạo trong SQLite riêng mà không khởi động ứng dụng. Lệnh này yêu cầu quyền admin,
sử dụng các tiến trình đọc tách biệt có giới hạn và trả về lỗi theo từng ứng dụng trong khi vẫn
giữ lại siêu dữ liệu thành công gần nhất. Quyền đọc đồ thị vẫn khả dụng cho người xem.
Hãy làm mới sau khi build lại ứng dụng hoặc phụ thuộc; kiểm tra thời điểm nguồn/thu thập và
các cảnh báo phạm vi bằng `project topology` hoặc `topology show`.

Dùng `omnitron topology refresh <project> <stack> --release <id>` để đọc các
khai báo của một ứng viên đã chuẩn bị cho một stack cục bộ được sở hữu độc lập.
Quản trị viên có thể thu thập chúng trong khi bản phát hành trước đó đang chạy. Xem
[chuẩn bị bản phát hành cục bộ](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` đọc bố trí đã cấu hình, mong muốn và quan sát được.
`export` ghi JSON khả chuyển; `draft <project> <stack> <file>` lưu một bản nháp có bảo vệ
phiên bản sửa đổi; `plan` xác thực bản nháp đó; `apply <project> <stack> <plan-id>`
chấp nhận mục tiêu đó. Việc chấp nhận không làm thay đổi cấu hình thực thi hay chạy
migration. Xem [rà soát topology, quyền hạn và giới hạn](./topology.md).

## Migration cơ sở dữ liệu {#database-migrations}

`omnitron migrate [status|verify|up|down]` sử dụng `omnitron.migrations.ts` theo
mặc định. `--config` chọn một cấu hình; `--daemon` chọn tường minh cơ sở dữ liệu
của daemon. `up --dry-run` xem trước, `up --to NAME` chọn một tiền tố, và
`down --steps N` khôi phục lùi một hậu tố. `verify` thoát với mã 2 khi tính toàn vẹn
không xác định hoặc không khớp. Chạy trực tiếp `up` và `down` yêu cầu bản cài đặt độc lập. Đối với thay đổi lược đồ controller theo cụm, hãy sử dụng quy trình lược đồ backend đã được rà soát. Xem [cấu hình và khôi phục migration](./migrations.md).

## Thay thế backend {#backend-replacement}

`backend status --json` báo cáo liệu daemon đang chạy có hỗ trợ thực thi thường trú (resident execution) hay không. `backend upgrade <sealed-dist> --check` xác thực bản ứng viên và artifact khôi phục (rollback). Khi không có `--check`, lệnh chỉ thay thế một backend ở chế độ thường trú. `backend abort <checkpoint>` hủy quá trình chuẩn bị trước khi cho dừng bản cũ; `backend recover <checkpoint>` từ chối chiếm quyền một backend đang chạy không liên quan; lệnh này có thể đối soát một bản kế nhiệm đã xác minh khi việc công bố lựa chọn khởi động bị gián đoạn. Truyền `--check` (`omnitron --json backend recover <checkpoint> --check`) để kiểm tra chỉ đọc đối với một quá trình kích hoạt bị gián đoạn trong lúc API công khai của backend không khả dụng; `--check` không bao giờ cấp quyền điều khiển, ghi biên nhận hay khởi động backend. Đối với bản cài đặt người dùng được quản lý trên macOS có nguồn chuẩn bị đã khôi phục từng phát hành chứng chỉ sẵn sàng rồi thoát ở trạng thái giữ `unconfirmed`, hãy chạy `omnitron --json backend recover --certified-source --check` để kiểm tra bản ghi đã chứng nhận và `omnitron --json backend recover --certified-source --review <sha256>` để cấp phép tiếp tục cùng bản phát hành mà không kết hợp với tham số checkpoint hoặc các cờ khôi phục khác. Việc truyền `--review` cùng một checkpoint theo vị trí sẽ bị từ chối để tránh một thao tác kiểm tra vô tình thực thi khôi phục.

`omnitron backend install <sealed-runtime>` sao chép một bản phát hành đã xác minh vào bộ nhớ lưu trữ lâu dài mà không kích hoạt. `omnitron backend installation --json` báo cáo lựa chọn khởi động và quá trình kích hoạt chưa hoàn tất của bản cài đặt. `omnitron backend select <sha256>` chỉ chọn một bản phát hành đã cài đặt khi backend và execution owner đều đã dừng. Các bản cài đặt đang chạy sử dụng `backend upgrade`; lệnh này chốt lựa chọn sau khi sẵn sàng và giữ lại bản khôi phục. Trình khởi chạy ổn định nằm tại `$OMNITRON_HOME/runtime/bin/omnitron`.

Trình khởi chạy đi theo CLI đã chọn trong khi vẫn giữ bootstrap quản lý riêng cho việc khôi phục. Nếu một bản cập nhật trước đó để lại trình khởi chạy ở bản phát hành cũ hơn, hãy chạy `omnitron backend launcher --json` bằng CLI hiện tại. Lệnh này xác minh runtime đã cài đặt được chọn và làm mới trình khởi chạy một cách nguyên tử dưới khóa cài đặt. Nó không chọn backend khác hay khởi động lại các dịch vụ hoặc ứng dụng, và từ chối nếu có quá trình kích hoạt chưa hoàn tất. Các lệnh gọi trợ giúp và phiên bản thông thường đọc lựa chọn riêng tư mà không lặp lại toàn bộ bước xét duyệt artifact backend; các lần khởi động và chuyển đổi backend vẫn xác minh đầy đủ sealed runtime.

Trước khi lên lịch khởi động lại owner, hãy cài đặt bản ứng viên, sau đó chạy CLI của bản đó đối với instance.

```sh
omnitron --json backend select <installed-sha256> --check
```

Kết quả cho biết bản phát hành hiện tại, bản phát hành đề xuất và phạm vi migration. Bạn có thể chạy bước kiểm tra này khi các ứng dụng vẫn đang trực tuyến. Lệnh selection sẽ lặp lại các bước kiểm tra dưới khóa cài đặt sau khi backend và owner đã dừng. Một worker được giám sát độc lập có tắt điều phối cụm sẽ so sánh toàn bộ sổ đăng ký migration SQLite của nó ở cả hai bản phát hành. Controller, các worker đã đăng ký (enrolled) và các bản cài đặt không có vai trò được quản lý đã chứng minh sẽ so sánh cả hai sổ đăng ký. Các migration worker bị thay đổi đòi hỏi một quá trình chuyển đổi dữ liệu riêng biệt. Một bước kiểm tra lựa chọn nguội (cold-selection) thành công không đồng nghĩa với khả năng tương thích với owner đang chạy. Hãy dùng `backend upgrade --check` để đưa ra quyết định đó.

Việc rà soát backend nóng yêu cầu `backendHandoffReviewProtocol: 1` trên controller và guardian. `backend upgrade <sealed-dist> --check --json` báo cáo controller đã rà soát, bản tóm tắt (digest) cấu hình và chính xác các lượt sao lưu. Khi áp dụng, chỉ những lượt sao lưu thuộc quyền sở hữu đó mới có thể bị hủy thông qua các phiên bản journal của chúng. Bản ứng viên vẫn xác thực checkpoint đã đóng băng trước khi dừng bản cũ; việc rà soát không phát hành chứng chỉ khôi phục. Các kết quả không xác định và các lượt sao lưu mới sẽ chặn quá trình chuyển đổi. Một lần nâng cấp độc lập thực hiện bước xét duyệt mới ngay trong lệnh đó; một lệnh `--check` riêng lẻ chỉ là kiểm tra, không phải phê duyệt dài hạn. Các kế hoạch fleet và local-sync vẫn giữ nguyên thẩm quyền đã rà soát xuyên suốt các lần gọi.

Đối với các dịch vụ độc lập được hỗ trợ, `omnitron backend guardian prepare <sealed-runtime>` ghi lại một kế hoạch chuyển đổi riêng tư. `omnitron backend guardian apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó trong khi vẫn giữ nguyên execution owner và các tiến trình ứng dụng. Bản phát hành backend hiện có được khôi phục bên dưới guardian đã cập nhật.

`omnitron backend schema prepare <sealed-runtime>` đọc cơ sở dữ liệu master và lưu một kế hoạch cho các phần bổ sung tương thích đã được rà soát rõ ràng. `omnitron backend schema apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó dưới khóa migration dùng chung. Sau khi khôi phục (rollback), `prepare <sealed-runtime> --from-plan <applied-plan>` gắn chính phần mở rộng đã áp dụng đó vào một bản ứng viên đã sửa lỗi, đồng thời kiểm tra các runtime gốc và lịch sử cơ sở dữ liệu chính xác. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` yêu cầu chính xác kế hoạch đã áp dụng đó cho việc nâng cấp hoặc khôi phục giữa hai bản phát hành niêm phong (sealed) của nó. Các cầu nối kế thừa (legacy bridge), định nghĩa bị thay đổi, cơ sở dữ liệu lạ và các chuyển đổi schema node cục bộ đều bị từ chối.

**Từ Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` cho phép lựa chọn nguội sau một lần mở rộng master đã được áp dụng. Lệnh kiểm tra biên nhận đã công bố riêng tư, các bản phát hành niêm phong gốc, cơ sở dữ liệu thực tế và toàn bộ lịch sử migration. Một bản ứng viên về sau phải có cây migration master và node giống hệt bản đích của kế hoạch. Lệnh chỉ kiểm tra cơ sở dữ liệu; nó không áp dụng migration cũng như không phê duyệt một phần mở rộng mới. Việc lựa chọn thực tế vẫn yêu cầu backend và owner đã dừng. `--check` cũng thực hiện rà soát hạ tầng thông thường và có thể từ chối khi một thao tác khác vẫn chưa được giải quyết.

Sử dụng CLI của bản ứng viên cho `backend upgrade --check`. Lệnh này kiểm tra các hợp đồng vòng đời đã khai báo của owner trước khi rút tải (drain) hoặc ủy quyền; một owner không tương thích đòi hỏi một kế hoạch chuyển đổi owner. `backend status --json` bao gồm `execution.ownerCapabilities` khi backend báo cáo thông tin này.

### Khôi phục sau sự cố execution owner {#recover-after-an-execution-owner-crash}

Việc owner thoát bất thường có thể để lại các tiến trình ứng dụng vẫn đang chạy. Một owner mới không thể tiếp nhận handle tiến trình gốc (native) của chúng, và quy trình khởi động thông thường sẽ từ chối một biên nhận thoát bất thường cùng lần khởi động máy (same-boot). Hãy bảo toàn bằng chứng sự cố và chuẩn bị kế hoạch rút tải cùng khôi phục riêng cho từng node trước khi dừng các ứng dụng còn sống sót.

Trên macOS dùng launchd hoặc Linux dùng dịch vụ hệ thống systemd, `omnitron backend owner-reconcile prepare <worker-pids>` niêm phong một kế hoạch khôi phục riêng tư. Cung cấp mọi PID của ứng dụng, worker và tiến trình con đã ghi nhận trước sự cố dưới dạng danh sách phân tách bằng dấu phẩy, bao gồm cả các tiến trình không phải Node. Kế hoạch ràng buộc vòng đời tiến trình, lần khởi động của máy chủ, các dịch vụ đã cấu hình, journal của controller và biên nhận owner thoát bất thường. Linux cũng ghi nhận các cgroup đã cấu hình; macOS ghi nhận miền launchd, phiên khởi động gốc, các tiến trình con quan sát được và các nhóm tiến trình được giữ lại của chúng. Lệnh chỉ ghi các bản ghi kế hoạch/niêm phong riêng tư; nó không mở SQLite, không dừng dịch vụ và không gửi tín hiệu tới ứng dụng. Các kế hoạch bị thay đổi hoặc kế hoạch cũ chưa được niêm phong đòi hỏi phải chuẩn bị lại từ đầu.

Sau bước rút tải đã được phê duyệt riêng, `omnitron backend owner-reconcile acknowledge <absolute-plan>` yêu cầu các danh tính owner cũ phải đã chết, cả hai dịch vụ đã cấu hình đều đã dừng, các nhóm sở hữu quan sát được đều trống, mọi vòng đời đã ghi nhận đều kết thúc và các socket thực thi không còn trong kernel. Các quan sát không xác định hoặc chưa đầy đủ, cũng như thay đổi về cấu hình, journal, phiên khởi động hoặc kế hoạch sẽ làm quá trình khôi phục bị từ chối. Chỉ socket owner cũ đã được chứng minh là hết hiệu lực mới có thể bị xóa. Biên nhận thoát bất thường gốc được lưu trữ lại; nó không bao giờ bị sửa đổi để giả định một lần tắt sạch.

Trên macOS, bằng chứng này bao phủ các danh tính được cung cấp, các tiến trình con quan sát được và các nhóm tiến trình được giữ lại. Người dùng launchd thông thường không có cơ chế cô lập tương đương cgroup: một tiến trình đã tách ra và chuyển tiến trình cha (reparented) mà chưa từng được ghi nhận trong tập hợp đó không thể được phát hiện một cách đáng tin cậy. Hãy bao gồm các tiến trình con được ghi nhận độc lập và kiểm toán quá trình rút tải; không coi một kết quả tìm kiếm tên tiến trình trống là bằng chứng. Các quan sát gốc từ `ps`, `launchctl`, `sysctl` và `lsof` đều phải thành công.

Hàng rào khởi động (boot fence) trên macOS sử dụng `kern.bootsessionuuid`, được chia sẻ với bước kiểm tra vòng đời tiến trình. Chuỗi văn bản `kern.boottime` trước đây có thể bị trôi lệch trong khi cùng một kernel vẫn tiếp tục chạy; dấu thời gian thay đổi không bao giờ chứng minh rằng máy đã khởi động lại. Một biên nhận cũ không sạch cần được đối soát tường minh ngay cả khi văn bản của nó khác đi. Một kế hoạch mới ràng buộc UUID hiện tại trong khi vẫn bảo toàn toàn bộ biên nhận gốc và mã băm của nó. Các kế hoạch cũ dựa trên văn bản thời gian khởi động phải được chuẩn bị lại. Các biên nhận cũ thực sự sạch vẫn đủ điều kiện cho quá trình khởi động bình thường. Các danh tính log-writer cũ hoặc sai định dạng vẫn ở trạng thái chưa xác nhận khi PID của chúng còn sống; thông tin chẩn đoán sẽ giải thích sự không chắc chắn đó và việc khôi phục chỉ tiếp tục sau khi xác lập được tiến trình đã chết ở mức hệ thống gốc.

Một owner thay thế tương thích tiêu thụ xác nhận (acknowledgment) đúng một lần dưới một khóa kernel trước khi khởi động các ứng dụng. Linux sử dụng `flock`; macOS sử dụng `lockf` gốc. Node giữ lại bộ mô tả tệp đã khóa sau khi tiến trình trợ giúp thoát; khi tiến trình chết, khóa sẽ tự giải phóng mà không cần xóa tệp khóa hoặc tin tưởng vào một PID cũ. Một bản ghi tiêu thụ bền vững cũng ngăn việc phát lại (replay) khi bước công bố xác nhận cuối cùng bị lỗi. Những bản ghi riêng tư này bảo vệ khỏi các xung đột ngẫu nhiên và quá trình khôi phục bị gián đoạn; chúng không phải là chứng thực chống lại một tiến trình khác có cùng filesystem UID.

Một lần khởi động thất bại đòi hỏi một kế hoạch mới và bằng chứng gốc mới. Một runtime cũ hơn không có hợp đồng khôi phục này chỉ có thể được khôi phục sau khi một bản thay thế đã hoàn tất một lần tắt máy thực sự sạch. Không cam kết khả năng khôi phục về tệp nhị phân cũ vô điều kiện sau một sự cố owner khác. Cơ chế tự động tiếp nhận các tiến trình mồ côi hiện chưa được triển khai.

Xem [các yêu cầu, chuyển đổi lần đầu và khôi phục](./backend-handoff.md).

## Cập nhật runtime cục bộ {#local-runtime-updates}

`omnitron runtime` đảm nhiệm việc xác minh artifact gốc. `omnitron runtime update`
đảm nhiệm quá trình chuyển đổi có rà soát đối với hệ thống giám sát cục bộ, Console và các stack đã ghi nhận.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron runtime verify <directory>` | Xác minh các tệp đã niêm phong, liên kết, bit thực thi và khả năng tương thích máy chủ mà không thực thi ứng viên |
| `omnitron runtime update prepare <runtime>` | Cài đặt ứng viên đã xác minh và ghi nhận bản cài đặt hiện tại, các lựa chọn stack, hạ tầng và kế hoạch khôi phục |
| `omnitron runtime update apply <digest>` | Kiểm tra lại và áp dụng chính xác kế hoạch SHA-256 đó một lần |
| `omnitron runtime update status [digest]` | Đọc biên nhận bền vững ngoại tuyến. Việc cung cấp digest cũng sẽ kiểm tra ứng viên đã cài đặt. |
| `omnitron runtime update reconcile <digest>` | Chấp nhận một ứng viên đang phục vụ đã được quan sát đầy đủ mà không dừng, khởi động hoặc phát lại thao tác |
| `omnitron runtime update recover <digest>` | Giải phóng việc cấp phép bị gián đoạn trước khi tắt, hoặc khôi phục và kiểm tra bản cài đặt trước đó sau một lần chuyển đổi tiến trình |
| `omnitron runtime update reserve <directory>` | Đăng ký một không gian làm việc build tạm thời dưới khóa dọn dẹp cục bộ trước khi build |
| `omnitron runtime update discard <directory>` | Giải phóng và xóa không gian làm việc build tạm thời đã đăng ký khi không còn cần thiết |

Đặt `OMNITRON_UPDATE_PROGRESS=1` để xuất các sự kiện tiến trình phân tách theo dòng mới trên
stderr trong khi chạy `omnitron --json runtime update`. Đối với phạm vi phát triển không thay đổi
trong một bản checkout Omnitron sạch, `pnpm exec xec update local-auto --status`
kiểm tra biên nhận hiện tại và `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
xem trước hoặc áp dụng commit đủ điều kiện tiếp theo thông qua `local-sync`.

Để theo dõi tiến trình trong quá trình cập nhật cục bộ, hãy chạy `omnitron runtime update status`.
Các agent có thể dùng `omnitron --json runtime update status --journal`
để đọc biên nhận ngay cả khi daemon ngừng hoạt động hoặc ứng viên không khả dụng.
`receipt.phaseEnteredAt` ghi lại thời điểm đầu tiên trình cập nhật bước vào mỗi pha.
Để lấy đường dẫn thực thi đã xác minh, hãy yêu cầu `omnitron --json runtime update status <digest>`.

Chạy Xec từ một bản checkout Omnitron sạch để chuẩn bị cập nhật.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Xem xét phạm vi, các điều kiện sẵn sàng và giới hạn khôi phục được trả về trước khi
áp dụng. `pnpm exec xec update local-sync --review <digest>` thực hiện chuyển đổi
và có thể khởi động lại các ứng dụng được liệt kê. Kiểm tra
`pnpm exec xec update local-sync --status` sau khi nhận phản hồi bị gián đoạn; không
lặp lại một thao tác không chắc chắn. Nếu ứng viên đã phục vụ trạng thái được rà soát,
hãy dùng `pnpm exec xec update local-sync --review <digest> --reconcile`.
Việc khôi phục sử dụng `pnpm exec xec update local-sync --review <digest> --rollback`.
Thư mục bộ nhớ đệm phải là riêng tư đối với người dùng hiện tại. Xec tái sử dụng runtime đã xác minh
cho cùng một commit và trình tạo Node gốc; một bản checkout đã thay đổi yêu cầu
chuẩn bị lại từ đầu. Trong bản checkout phát triển, nó cũng phát hiện bản build phát hành
cục bộ đã hoàn tất cho đúng commit, nền tảng, kiến trúc và phiên bản Node đó.
Các byte được xác minh cục bộ trước khi sử dụng mà không cần build lại, sao chép tệp lưu trữ hay
yêu cầu CI khác. Một artifact được chọn không hợp lệ sẽ thất bại ở bước xác minh thay vì âm thầm
dự phòng sang một bản build khác. Quá trình chuẩn bị không kích hoạt runtime.

**Từ Omnitron 0.4.13:** việc chuẩn bị trên máy chủ lưu giữ bằng chứng hệ thống tệp
cục bộ theo tiến trình (process-local) của mục tiêu đã xác minh. Việc tái sử dụng kiểm tra danh tính,
quyền hạn, quyền sở hữu và thời gian thay đổi của mọi mục nhập mà không đọc lại cùng nội dung đó. Một tệp,
liên kết hoặc manifest bị thay đổi sẽ làm mất hiệu lực bằng chứng đó; việc khôi phục các byte cũ không thể phục hồi lại nó.
Một tiến trình mới hoặc một bản sao riêng biệt sẽ xác minh độc lập. Đường dẫn đã tuần tự hóa và
SHA-256 không bao giờ cho phép bỏ qua bước xác minh.

Quá trình đóng gói sao chép đồng thời tối đa bốn gói độc lập. Quá trình cài đặt đồng bộ (flush)
tối đa 16 tệp thông thường cùng lúc, sau đó là các thư mục sau các mục con của chúng. Mỗi
pha đều chờ phần I/O được cấp phép của nó trước khi trả về lỗi, và quá trình cài đặt chỉ công bố
sau khi việc xác minh và độ bền dữ liệu thành công. Các giới hạn này giúp giảm công việc tuần tự
mà không thay đổi việc cấp phép sao lưu, trạng thái trực tiếp hoặc khôi phục (rollback).

Trong các bản build kho lưu trữ Omnitron có chứa `1ffcb13c`, `local-stage` trả về
biên nhận cài đặt ngay khi runtime được niêm phong được cài đặt xong. `local-sync`
trả về kế hoạch đã chuẩn bị để rà soát. Một tiến trình riêng biệt sẽ thu hồi thư mục build
tạm thời. Hãy giữ nguyên `OMNITRON_DEV_CACHE` khi kiểm tra việc dọn dẹp.

Chạy `pnpm exec xec update local-cleanup --status` để xem từng không gian làm việc
đã đăng ký, lần thử xóa gần nhất và bất kỳ lỗi nào. Sau khi bị gián đoạn, chạy
`pnpm exec xec update local-cleanup` để tiếp tục. Worker sẽ kiểm tra danh tính của thư mục
và khóa build trước khi xóa. Runtime đã cài đặt và biên nhận cập nhật vẫn khả dụng
trong suốt quá trình dọn dẹp.

Quá trình chuẩn bị là chỉ đọc đối với công việc đang chạy. Kế hoạch của nó nêu chính xác
các lần thử sao lưu thuộc sở hữu cục bộ mà việc áp dụng bản cập nhật có thể hủy bỏ. Các lần khôi phục,
kết quả không xác định và các thao tác không có quyền sở hữu cục bộ được xác nhận vẫn chặn
việc cấp phép; chúng không bao giờ bị coi là hủy bỏ thành công.

Tình trạng của ứng dụng đã chuẩn bị vẫn là ngưỡng chấp nhận tối thiểu cho đến bước xác minh cuối cùng.
Khi chạy `apply`, tình trạng kém hơn sẽ bị từ chối trước khi cấp phép hoặc thay đổi tiến trình;
kế hoạch đã rà soát không bị thay thế bằng một đường cơ sở yếu hơn. Riêng việc cải thiện tình trạng
vẫn giữ nguyên digest. Các thay đổi khác, bao gồm thế hệ ứng dụng,
cấu hình, vai trò và hạ tầng, vẫn yêu cầu các bước kiểm tra hiện có.
Điều này không làm cho việc luân chuyển worker trở nên tương thích với một kế hoạch trước đó. Xem
[ranh giới triển khai và kích hoạt](./backend-handoff.md#choose-the-update-mechanism).

Bản chụp nhanh khởi động lại riêng tư giữ nguyên toàn bộ digest toàn vẹn của nó. Việc so sánh
ý định khởi động lại của bản chụp chỉ loại trừ các dấu thời gian `loadedAt` của dự án, do đó việc tải lại
các định nghĩa giống hệt nhau không làm mất hiệu lực kế hoạch. Cấu hình, thứ tự khởi chạy, môi trường,
các lựa chọn bản phát hành và danh tính chủ sở hữu/danh mục vẫn được ràng buộc.

Bước chấp nhận cuối cùng quan sát các vai trò, ứng dụng, tình trạng, theo dõi nguồn,
các định nghĩa khởi chạy được giữ lại, Console và các container gốc trong một thời hạn 15 phút duy nhất.
Một quan sát khởi động hoặc sẵn sàng đang ở trạng thái chờ rõ ràng có thể ổn định trong ngân sách
thời gian đó. Ý định bị thay đổi hoặc quyền sở hữu bên ngoài sẽ bị từ chối ngay lập tức. Một lần đọc bị mất hoặc
quan sát hết hạn sẽ ghi nhận `recovery-required` mà không tự động loại bỏ một
ứng viên có thể đang khỏe mạnh. Hãy kiểm tra biên nhận và đối chiếu toàn bộ trạng thái đang
phục vụ, hoặc yêu cầu khôi phục; cả hai thao tác này đều không lặp lại một lần khởi động không chắc chắn.

Một CLI được build với `af43c7e3` báo cáo ngân sách thời gian đã hết hạn trong `details.timeoutMs`.
Khi một hệ thống con cung cấp quan sát đang chờ, `details.lastObservation`
xác định giai đoạn, lý do và bất kỳ PID nào được báo cáo của nó. Lý do tương tự xuất hiện trong
`receipt.error` khi bạn kiểm tra bản cập nhật ngoại tuyến. Một quan sát `console`
có thể xác định việc công bố Console đang chờ. Một quan sát `applications` có thể nêu tên
ứng dụng đang chờ một thế hệ tiến trình mới.

Việc áp dụng digest đã rà soát trước tiên sẽ ghi nhận `draining`. Trong các bản build chứa
`d52ccdde`, một kế hoạch có `consolePublication` sẽ cấp phát container nginx mới
trong khi Console hiện tại và các ứng dụng vẫn đang phục vụ. ID gốc, cổng,
cấu hình và bản build được gắn kết của nó phải khớp với kế hoạch. Biên nhận ghi lại thời điểm
bắt đầu và kết thúc cấp phát trong `consoleAllocation.target`. Sau khi Console cũ
giải phóng địa chỉ của nó, controller sẽ khởi động chính container đó và đọc
dấu bản build của nó qua HTTP. Phản hồi Docker bị mất sẽ được đối chiếu dựa trên ID đã ghi nhận.

Trên một phiên bản macOS chạy `d52ccdde`, launchd có thể hoàn tất việc dừng dịch vụ
trong khi container nginx ban đầu của nó vẫn đang giữ tên và cổng của Console. Trong
trường hợp đó, bản cập nhật báo cáo `The canonical Console belongs to another
allocation` và giữ lại quá trình khởi động ứng dụng. Lỗi tương tự có thể chặn việc khôi phục
trên bản build này. Hãy kiểm tra ID ban đầu trong `plan.consolePublication.containerId`,
biên nhận cấp phát và bản build được phục vụ qua HTTP trước khi lên lịch
khôi phục có sự hỗ trợ của người vận hành. Bảo toàn container hiện có và cấu hình của nó
cho đến khi xác định được danh tính đang phục vụ.

Bộ điều phối được build với `d1068168` sẽ xác minh container nào đang giữ
tên công khai sau khi tắt có giám sát. Nó giải phóng container tiền nhiệm đã được rà soát
theo đầy đủ Docker ID của nó trước khi khởi động controller đã chọn. Nếu Docker làm mất
phản hồi, quá trình khôi phục sẽ quan sát ID đó bằng chính biên nhận thu hồi đó. Một
container khác nằm tại tên công khai sẽ chặn thao tác. Việc kiểm tra lại một cấp phát
đã sẵn sàng vẫn giữ nguyên thời điểm lần đầu nó trở nên sẵn sàng.

Khi cấp phép, controller sẽ tạm dừng các bản sao lưu mới và có thể hủy các lần thử chưa hoàn tất
được liệt kê trong kế hoạch. Một lần thử đã hoàn tất trước đó sẽ được quan sát mà không
phát lại. Sau đó, controller
yêu cầu một chứng chỉ khôi phục mới và ý định khởi động lại không thay đổi
trước khi dừng bất kỳ tiến trình nào. Một lần thử sao lưu mới hoặc bản sửa đổi đang hoạt động bị thay đổi
yêu cầu một đợt rà soát mới. Controller đang phục vụ quảng bá
`runtimeRestartAdmissionProtocol: 1` cho hợp đồng cấp phép này.

Trạng thái tạm dừng tồn tại qua việc thay thế backend: controller mới đọc cùng một biên nhận
cập nhật gốc trước khi khôi phục các lịch trình và cấp phép các hiệu ứng sao lưu. Các lịch trình
đã lưu sẽ tiếp tục sau khi `accepted`, `rolled-back` hoặc `aborted` được lưu bền vững, ngay cả
khi phản hồi CLI bị mất. Trong khi bị giữ, một trình quan sát có phạm vi duy nhất sẽ kiểm tra lại
biên nhận sau một giây. Nó không bao giờ xóa các yêu cầu sao lưu không xác định hoặc ghi đè các
lịch trình của người vận hành. `omnitron backup schedules` báo cáo trạng thái tạm dừng; trường JSON
`admission` của nó bao gồm digest/pha cập nhật hoặc lý do `unconfirmed` nếu
bằng chứng bị thiếu hoặc không hợp lệ.

Nếu việc cấp phép thất bại trước khi tắt, bản cập nhật sẽ giải phóng trạng thái tạm dừng của chính nó và ghi nhận
`aborted`; các ứng dụng tiếp tục chạy mà không cần khởi động lại để rollback. Việc mất xác nhận giải phóng
sẽ để lại `draining` trong biên nhận. Việc khôi phục pha đó chỉ giải phóng
phần cấp phép của chính kế hoạch đó mà không dừng hoặc khôi phục các ứng dụng.
`omnitron backend status` tiếp tục báo cáo mọi hoạt động và các yếu tố chặn khôi phục.

Backend phục vụ rollback cũng phải hỗ trợ khởi động stack có rà soát, trừ khi mọi stack
đã có sẵn đúng bản rà soát bảo toàn hạ tầng được lưu lại. Việc cài đặt một ứng viên
mới không bổ sung khả năng này cho runtime trước đó. Đối với bản cài đặt
cũ hơn, trước tiên hãy kiểm tra quá trình chuyển đổi chỉ dành cho backend bằng
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Sau khi quá trình chuyển đổi đó được rà soát và kích hoạt, hãy chuẩn bị lại `local-sync`.
Bước chỉ dành cho backend bảo toàn chủ sở hữu và các ứng dụng; kế hoạch cục bộ tiếp theo
bao gồm việc khởi động lại chúng và giữ lại backend đã nâng cấp để phục vụ rollback chủ sở hữu.
Xem [bàn giao backend](./backend-handoff.md) để biết phạm vi và hợp đồng khôi phục của nó.

Các trình xác minh theo chương trình nhập `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` hoặc
`runtimeDigestRecord` từ `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` trả về một kiểm tra `assertUnchanged()` cho một bản chụp nhanh
hệ thống tệp đã xác minh (`RuntimeArtifact`). Một bản chụp nhanh bị thay đổi sẽ làm mất hiệu lực
bằng chứng; nó không phải là sự ủy quyền bền vững để thực thi hoặc kích hoạt.

## Truy vết một lượt triển khai {#trace-a-deployment}

Mở **Projects → Deployments** và chọn stack mục tiêu. Đối chiếu mã bản phát hành và bên nhận với thao tác bạn đang theo dõi. Quá trình truyền hoàn tất chỉ xác nhận việc đã gửi tới nơi. Hãy kiểm tra trạng thái khởi chạy và tình trạng hoạt động của từng thế hệ trước khi đóng cửa sổ.

| Giai đoạn | Lệnh và bằng chứng |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` tạo một định nghĩa Pipeline cho bên phát hành đã chọn cùng các commit của dự án và framework đã được ghim. Hãy rà soát tệp đầu ra trước khi lưu. |
| Kiểm tra | `omnitron pipeline show <id>` đọc một định nghĩa đã lưu, bao gồm cả các giá trị biến môi trường. Hãy giữ kín đầu ra này. Dùng `omnitron pipeline status <runId>` để xem một lượt thực thi. |
| Xác minh bản sao khôi phục | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` xác minh bản sao PostgreSQL và MinIO đã dừng trên các node đã đăng ký. |
| Diễn tập migration | `omnitron stack prepare-rehearsal <project> <stack> <release>` sử dụng lượt chạy xác minh vật lý. Sau đó `omnitron stack rehearse-migrations <project> <stack> <release>` chạy registry ứng dụng đã được rà soát trên bản sao riêng tư đó. |
| Kiểm thử khôi phục sau khi ghi | `omnitron stack plan-recovery <project> <stack> <release>` tạo ra một định nghĩa gắn với bản phát hành hoàn trả, commit thăm dò và node QA. Bước QA của nó chạy `omnitron pipeline qualify-recovery` với trình xác minh và đầu vào đã được ghim. |
| Kiểm tra điều kiện tiếp nhận | `omnitron stack check-release <project> <stack> <release>` báo cáo liệu mục tiêu có chấp nhận bản phát hành này hay không. Hãy rà soát các yếu tố chặn trước khi dừng bất kỳ thành phần nào. |

### Khôi phục phản hồi bị mất {#recover-a-lost-reply}

Trước tiên hãy kiểm tra lượt chạy gốc bằng `omnitron pipeline reconcile <runId>`. Quá trình đối soát sẽ đọc các biên nhận. Chỉ riêng việc thiếu phản hồi không thể cho bạn biết liệu bên nhận đã hành động hay chưa.

- Đối với một bản phát hành đã chọn, hãy **xác nhận các thế hệ đang chạy** bằng `omnitron stack confirm-start <project> <stack>`. Cung cấp `--release`, digest `--manifest` và `--node-id` ban đầu. Lệnh này kiểm tra các ứng dụng đang chạy mà không khởi chạy thêm bản sao nào khác.
- Đối với việc dừng toàn bộ, hãy **xác nhận thao tác gốc** bằng `omnitron stack confirm-stop <project> <stack>`. Khớp `--operation`, `--source-node` và `--source-host` với thao tác dừng đã được rà soát.
- Đối với bản cập nhật cục bộ bị gián đoạn, `omnitron runtime update resume-apps <digest> <project> <stack>` xem trước các ứng dụng bị bỏ qua sau khi một điều kiện tiên quyết thất bại. Hãy xác minh danh sách được đề xuất trước khi cung cấp `--review`.

### Kiểm tra quá trình cài đặt bị gián đoạn {#inspect-an-interrupted-installation}

Đối với một giai đoạn thụ động bị gián đoạn, hãy dùng `omnitron fleet rollout inspect-stage-fence <node>` với một trình kiểm tra đạt chuẩn. Lệnh quản trị viên Linux tương ứng là `omnitron service inspect-stage-fence`. Hãy lưu giữ kết quả quan sát và xác minh bằng chứng về host cũng như việc khởi động lại trước khi dùng `omnitron fleet rollout recover-stage-fence` hoặc lệnh cục bộ tương ứng `omnitron service recover-stage-fence`.

`omnitron service recover-installation` rà soát một trình cài đặt đã ngừng hoạt động và lease của nó. Chỉ thu hồi lease đã được rà soát trên instance đã ghi danh. Bước nội bộ `omnitron fleet retain-bundles` thuộc về quy trình làm việc được quản lý. Hãy lưu giữ biên nhận của nó cùng với lượt chạy.

## Vòng đời daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Khởi chạy daemon ở chế độ nền. Tự động phát hiện `omnitron.config.ts` tại thư mục làm việc hiện tại hoặc bất kỳ thư mục cha nào.

| Tùy chọn | Tác dụng |
| --- | --- |
| `-c, --config <path>` | Đường dẫn tường minh tới `omnitron.config.ts` |
| `-p, --project <name>` | Tên dự án ban đầu (mặc định: tự động phát hiện từ CWD) |
| `-f, --foreground` | Chạy daemon gắn với terminal hoặc supervisor |
| `--no-infra` | Bỏ qua việc cấp phát hạ tầng Docker |
| `--no-watch` | Tắt theo dõi tệp trên toàn daemon |
| `--master` | Lần chạy đầu: cấu hình làm master trong một cluster |
| `--slave [host:port]` | Lần chạy đầu: cấu hình làm slave; tùy chọn địa chỉ master |
| `--webapp` / `--no-webapp` | Bật hoặc tắt tự động khởi chạy giao diện Console |

Khởi chạy ở chế độ foreground trả quyền điều khiển về cho vòng đời của daemon chứ không trả về trình xử lý thoát của CLI. Tiến trình tiếp tục phục vụ RPC sau khi khởi tạo; Titan đảm nhiệm việc tắt tiến trình này. Nếu daemon đã đang chạy, một lệnh `up --foreground` khác sẽ báo cáo trạng thái đó và kết thúc mà không khởi chạy thêm controller thứ hai.

### `omnitron down` {#omnitron-down}

Dừng daemon — dừng nhẹ nhàng mọi dự án, stack và container hạ tầng được quản lý thuộc bản cài đặt độc lập này. Hỗ trợ cờ toàn cục `--json` và thoát với mã khác 0 nếu việc tắt thất bại hoặc không thể kết nối tới daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Kiểm tra mức độ sẵn sàng của công cụ build, năng lực builder đã cấu hình, các tác vụ đang chạy và đang chờ trong hàng đợi, cũng như hỗ trợ xuất bản lên kho lưu trữ dùng chung. Hỗ trợ `--json` cho các cổng kiểm tra CI hoặc pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Liệt kê các tác vụ build của controller, tùy chọn giới hạn cho một `[project]` đã đăng ký. Hỗ trợ `--json` cho các client agent hoặc CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Đọc thông tin một tác vụ build theo ID, bao gồm các cổng kiểm tra, tiến độ và lỗi gần nhất của nó. Truyền `--follow` để theo dõi các lần chuyển pha cho đến khi tác vụ hoàn tất; hỗ trợ `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Hủy một tác vụ build đang chờ hoặc đang thực thi theo ID mà không làm ảnh hưởng đến các slot do các dự án khác nắm giữ. Hỗ trợ `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Đọc quyết định tiếp nhận triển khai cho một stack cục bộ hoặc từ xa bằng cùng phương thức chỉ đọc như hộp thoại triển khai trên Console. Hỗ trợ `--json` và thoát với mã khác 0 khi bị từ chối.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: rà soát việc khởi động lại ứng dụng trên cùng owner và các container được giữ lại |
| `--prepared <digest>` | Kiểm tra lại chính xác một nguồn thay thế đã được chuẩn bị |
| `--recovery-release <id>` | Rà soát một bản phát hành hoàn trả đạt chuẩn cho các thao tác ghi trên schema đã migrate |
| `--recovery-run <uuid>` | ID lượt chạy kiểm định gốc cho bản phát hành khôi phục |
| `--recovery-probe <commit>` | Git commit đầy đủ của thăm dò khôi phục ứng dụng đã đạt chuẩn |
| `--first-write` | Kiểm tra các ứng dụng được giám sát và điều kiện tiếp nhận lần ghi đầu tiên cho một migration bổ sung |
| `--verify-run <uuid>` | Đọc lại một bản sao vật lý đã đóng gốc trong quá trình kiểm tra lần ghi đầu tiên |

### `omnitron ping` {#omnitron-ping}

Thăm dò xem daemon có phản hồi trên socket của nó hay không. Mã thoát `0` nghĩa là có thể kết nối; khác 0 nghĩa là daemon đã dừng hoặc không thể kết nối. Hỗ trợ `--json`.

### `omnitron kill` {#omnitron-kill}

Buộc dừng tiến trình daemon cục bộ khi `omnitron down` không phản hồi. Lệnh này không thực hiện rút tải ứng dụng một cách nhẹ nhàng; hãy kiểm tra các tiến trình đang chạy và biên nhận của owner sau đó.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Đăng ký các tiến trình của nền tảng với hệ điều hành. Ở chế độ resident, owner duy trì các ứng dụng chạy liên tục trong khi guardian độc lập giám sát backend. Ở chế độ coupled, daemon cũng sở hữu các tiến trình ứng dụng, vì vậy sự cố của daemon có thể làm gián đoạn chúng. Giám sát của hệ điều hành và giám sát ứng dụng có các trách nhiệm tách biệt.

| Lệnh | Tác dụng |
| --- | --- |
| `omnitron service install` | Đăng ký giám sát của hệ điều hành; chế độ resident yêu cầu backend và owner phải đang dừng |
| `omnitron service install --prepare` | Chuẩn bị các định nghĩa dịch vụ owner/backend độc lập mà không dừng các tiến trình |
| `omnitron service install --prepare --owner-runtime <sha256>` | Chuẩn bị một phiên bản owner đã cài đặt tách biệt khỏi guardian/backend đã chọn |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Tài khoản dịch vụ Linux chuyên dụng công bố bản ghi giám sát đã kiểm tra của mình và giữ lại bản tiền nhiệm. |
| `omnitron service system-pair <action>` | Quản trị viên host rà soát, cài đặt hoặc khởi động cặp systemd chuyên dụng. Thao tác cài đặt và khởi động yêu cầu bản rà soát khớp chính xác. |
| `omnitron service uninstall` | Dừng daemon được giám sát và gỡ bỏ dịch vụ |
| `omnitron service status` | Cho biết hệ điều hành có đang giám sát hay không và thông tin nó báo cáo |

Quá trình chuẩn bị mặc định gán cả hai vai trò cho runtime đã niêm phong được chọn. `--owner-runtime` chọn một owner khác đã được cài đặt và xác minh thông qua mã SHA-256 đầy đủ của nó. Tệp thực thi gốc và các năng lực được khai báo của nó phải đáp ứng yêu cầu của backend đã chọn. Hãy cài đặt với cùng mã hash của owner, mã hash của backend đã chọn và phạm vi dịch vụ sau lần tắt máy đã được rà soát. Lặp lại `service install --prepare` trong khi các tiến trình đang dừng để rà soát các vai trò đã cài đặt khác nhau. Kế hoạch đã lưu vẫn phải thuộc về cùng một instance, thư mục thực thi, phạm vi và các dịch vụ gốc; môi trường riêng tư đã được xác thực của nó được giữ nguyên chính xác, bao gồm cả các secret không có trong shell hiện tại. Các bản ghi đã lưu không hợp lệ sẽ từ chối việc chuẩn bị. Quá trình cài đặt duy trì đối khớp vai trò nghiêm ngặt dưới khóa thao tác runtime và yêu cầu các tiến trình đã dừng cùng các dịch vụ gốc ở trạng thái tĩnh; chỉ riêng việc thiếu PID là chưa đủ. Quá trình này không tự động dừng dịch vụ, chọn phương án dự phòng hay nâng cấp năng lực của một owner cũ. Các bản cập nhật chỉ dành cho backend sử dụng `backend upgrade` và giữ nguyên owner hiện tại.

| Nền tảng | Phạm vi (`--scope user\|system`) | Tệp được ghi |
| --- | --- | --- |
| macOS | `user` (mặc định cho master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ resident) |
| Linux | `system` (mặc định cho slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ resident) |

**Việc khởi động lại chỉ áp dụng khi gặp sự cố**, vì vậy `up` và `down` vẫn giữ nguyên ý nghĩa ban đầu. Một lệnh `omnitron down` dừng nhẹ nhàng sẽ thoát với mã 0 và giữ nguyên trạng thái dừng; sự cố sập tiến trình hoặc tín hiệu `SIGKILL` sẽ thoát bất thường và được khởi động lại (`KeepAlive={SuccessfulExit:false}` trên launchd, `Restart=on-failure` trên systemd). Việc cài đặt dịch vụ không làm mất đi tác dụng của lệnh `down`.

Ở chế độ coupled, supervisor chạy cùng tệp `daemon-entry.js` mà `omnitron up` fork ra — một luồng mã daemon với hai trình khởi chạy — và điểm vào đó giữ một cơ chế bảo vệ PID đơn thể, nhờ vậy hai tiến trình không bao giờ có thể cùng bind.

## SDK phát triển {#development-sdk}

Từ Omnitron 0.4.9, việc khởi động hoặc khởi động lại một ứng dụng mã nguồn sẽ làm mới các ngữ cảnh esbuild hiện có của nó trước khi chạy. Một bản cài đặt gói đã được sửa chữa sẽ được phân giải lại ngay cả khi các tệp mã nguồn của ứng dụng không thay đổi. CLI và RPC chỉ báo cáo thành công cho các ứng dụng đã được xác nhận trực tuyến; hãy kiểm tra lần khởi chạy bị lỗi hoặc đang diễn ra trước khi thử lại.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron sdk init` | Chuẩn bị hook pnpm và lockfile phân phối cho không gian làm việc tiêu dùng |
| `omnitron sdk dev [checkout]` | Chọn một SDK cục bộ và theo dõi nó; `--stack <name>` bật tính năng làm mới các ứng dụng cục bộ đang được theo dõi; `--reuse-only <digest>` tái sử dụng bản dựng đã được xác minh mà không dựng lại |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Dựng SDK, khởi động một cây làm việc cục bộ đang dừng trên hạ tầng đã được rà soát và tiếp tục theo dõi. Thêm `--no-watch` để chỉ chạy một lần. |
| `omnitron sdk status [--stack <name>]` | Xác minh các phần nhập (import) và hiển thị nguồn đang hoạt động. Đối với một stack, so sánh đầu ra SDK và các thế hệ owner hiện tại với các biên nhận làm mới đã ghi lại. Hỗ trợ `--json` toàn cục. |
| `omnitron sdk prepare [checkout] --check` | Kiểm tra xem lựa chọn phát triển tiếp theo có cần snapshot khôi phục hay không. Bỏ qua `--check` để giữ lại snapshot đó trong khi các consumer đang phục vụ. |
| `omnitron sdk reconcile --stack <name> --check` | Kiểm tra một lần khởi chạy SDK đã ghi lại đối chiếu với owner. Bỏ qua `--check` để xác nhận một lần khởi chạy đã được ghi nhận. |
| `omnitron sdk adopt --stack <name> --check` | Khi các consumer đã dừng, rà soát các tệp hiện tại. `--review <digest>` chấp nhận trạng thái đã rà soát và giữ lại nỗ lực chưa chắc chắn trước đó trong lịch sử. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Khôi phục hoặc chuẩn bị một quá trình chuyển đổi SDK registry đóng băng đã được rà soát với các artifact hoàn tác tường minh |
| `omnitron sdk vendored` | Khôi phục các bản lưu trữ SDK đã được commit và xác minh tính toàn vẹn lockfile, các tệp đã cài đặt và các gói bắc cầu của chúng |
| `omnitron sdk recover [--stack <name>]` | Khôi phục các byte SDK được giữ lại và các liên kết phụ thuộc mà không cần dựng lại hay cài đặt lại |

Mỗi lệnh đều chấp nhận `--project-dir <path>`. Lựa chọn của nhà phát triển chỉ có phạm vi cục bộ trên máy.
Trình theo dõi chạy ở tiến trình tiền cảnh của `sdk dev`; việc lưu lựa chọn không tạo ra trình theo dõi chạy nền. Hãy giữ lệnh đó tiếp tục chạy hoặc khởi động lại nó sau khi thoát.

`recover` yêu cầu một quá trình chuyển đổi được giữ lại với quyền sở hữu tệp đã được xác minh và các ứng dụng mã nguồn đang ở trạng thái dừng. Với `--stack`, lệnh cũng kiểm tra stack cục bộ được chỉ định. Lệnh sẽ từ chối ghi đè các chỉnh sửa không liên quan hoặc các đầu ra có quyền sở hữu chưa được ghi nhận trước khi quá trình dựng hoặc cài đặt bị gián đoạn. Quá trình khôi phục chỉ phục hồi các byte và liên kết; nó không khởi động lại ứng dụng hay chứng nhận mức độ sẵn sàng của chúng. Hãy kiểm tra `sdk status` và trạng thái stack đã rà soát trước khi tiếp tục công việc.

Từ Omnitron 0.4.9, `sdk status` còn xác minh các đầu vào dựng Turbo hiện tại, trình tạo Node gốc (native Node producer) và các digest đầu ra. Lệnh chỉ báo cáo bản dựng là hiện hành khi chúng khớp với điểm kiểm tra bản dựng đã lưu. Mã nguồn hoặc phụ thuộc bị thay đổi, bản dựng chưa hoàn chỉnh hoặc điểm kiểm tra cũ hơn đều yêu cầu chạy `sdk dev` để dựng lại; việc kiểm tra không bao giờ cài đặt, dựng hay khởi động lại ứng dụng.

Việc theo dõi SDK sử dụng Xec Loader để giám sát hệ thống tệp. Từ Omnitron 0.4.9, các thư mục được theo dõi và các tệp dùng chung tuân theo đồ thị tác vụ Turbo; các đầu vào Turbo quyết định liệu một thay đổi có yêu cầu dựng lại hay không. Hãy khai báo các đầu vào dựng trong Turbo, bao gồm cả các trình sinh mã (generator) và cấu hình dùng chung. Các thư mục gốc theo dõi không được hỗ trợ hoặc không giới hạn sẽ tạo ra lỗi tường minh. Các thao tác lưu nguyên tử (atomic save) được phát hiện, các thay đổi được gộp lại, và các chỉnh sửa được thực hiện trong khi đang dựng sẽ được xử lý sau đó. Đầu ra được sinh ra và các phụ thuộc đã cài đặt không kích hoạt vòng lặp dựng lại. Việc hủy bỏ sẽ đóng các trình theo dõi và chờ bản dựng đang chạy hoàn tất ổn định.
Xem [phát triển SDK cục bộ và triển khai registry](./releases.md#local-sdk-development-and-registry-deployments).

## Quản lý dự án {#project-management}

Một *dự án* (*project*) là một kho lưu trữ chứa nhiều stack được đặt tên. Chỉ cần đăng ký kho lưu trữ một lần; các cấu hình trong thư mục con sẽ đóng góp thêm các stack cho owner đó. Xem [dự án và stack](./projects.md) để biết cách kết hợp và hợp nhất an toàn.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron project add <name> <path>` | Đăng ký một kho lưu trữ một lần |
| `omnitron project configuration list <project>` | Liệt kê các nguồn cấu hình thuộc quyền sở hữu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Nhập toàn bộ các stack nguồn; tùy chọn `--registration` giữ lại namespace cũ hơn |
| `omnitron project configuration detach <project> <name>` | Khôi phục một nguồn đã nhập thành bản đăng ký độc lập mà không cần khởi động lại ứng dụng |
| `omnitron project topology` (dự án tùy chọn, `--stack <name>`) | Các phụ thuộc đã cấu hình và cảnh báo phạm vi bao phủ; hỗ trợ `--json` toàn cục |
| `omnitron project list` (bí danh `proj list`) | Liệt kê các dự án đã đăng ký |
| `omnitron project remove <name>` | Hủy đăng ký (không xóa tệp) |
| `omnitron project scan` | Quét các điểm khởi tạo (bootstrap) của ứng dụng và báo cáo các yêu cầu hạ tầng của chúng |

Bí danh: `omnitron proj` hoạt động tương tự như `omnitron project`.

## Quản lý stack {#stack-management}

Một *stack* là một môi trường được đặt tên trong một project (các giá trị
thường gặp: `dev`, `staging`, `prod`). Các stack giới hạn phạm vi triển khai và
hạ tầng cho một tập con các ứng dụng của project.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron stack list [-p project]` (bí danh `stacks list`) | Tất cả các stack trên mọi project (lọc bằng `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tạo một stack mới (`-t, --type local\|remote\|cluster`, mặc định `local`; `-a, --apps` danh sách tên phân tách bằng dấu phẩy hoặc `all`, mặc định `all`) |
| `omnitron stack delete <project> <stack>` | Xóa một stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Trạng thái theo từng ứng dụng trong stack (và tùy chọn chờ xác nhận triển khai từ xa) |
| `omnitron stack progress <project> [stack]` | Quan sát truyền tải từ xa mới nhất theo từng stack, node và ứng dụng, bao gồm ID thao tác và ID release (nếu có) |
| `omnitron stack diagnose <project> <stack>` | Kiểm tra điều kiện tiên quyết ở chế độ chỉ đọc và các thay đổi dự kiến trước khi khởi động |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Xem trước hoặc xác nhận bởi quản trị viên đối với [các quan sát container được bảo toàn](#revalidate-local). Giữ nguyên trạng thái đang dừng hoặc đang chạy của các ứng dụng như hiện tại. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Xem trước hoặc xác nhận bởi quản trị viên cho thao tác [tải lại Lua của gateway cục bộ](#reload-local-gateway) trên một stack working-tree cục bộ đang chạy với các container được bảo toàn (`--revalidate` kiểm tra sau khi khởi động lại Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Kiểm tra thay đổi của cổng cục bộ sau khi khởi động nguội mà không chạy ứng dụng.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Tải một release còn thiếu từ kho lưu trữ đã cấu hình, kiểm tra điều kiện tiếp nhận của đích và chuẩn bị các bản lưu trữ (archive) trên một stack cục bộ hoặc từ xa |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Khởi động stack. Một release được chỉ định tường minh sẽ trở thành lựa chọn cục bộ bền vững. Các lần khởi động sau sẽ tái sử dụng nó. |
| `omnitron stack start <project> <stack> --working-tree` | Khởi động một stack cục bộ đang dừng từ mã nguồn đã đăng ký và xóa lựa chọn release của nó. Các stack chỉ dùng release sẽ từ chối tùy chọn này. |
| `omnitron stack resume <project> <stack>` | Tiếp tục chạy release đang được giữ lại trên các node trong một lần dừng cluster đã được xác nhận. Kết quả cục bộ hoặc chưa được xác nhận sẽ thoát với mã khác 0. Kiểm tra từng node trong đầu ra `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Kiểm tra mọi đích bằng `--dry-run`. Mặc định dừng cả ứng dụng và container, nhưng vẫn giữ lại các volume. Thêm `--keep-infrastructure` để chỉ dừng ứng dụng trong khi vẫn bảo toàn các container và quyền sở hữu. Sử dụng cùng chế độ và digest khi thực thi. |
| `omnitron stack runtime <project> <stack>` | Hiển thị chi tiết runtime (container, cổng) |

Lệnh dừng bảo trì chỉ dành cho ứng dụng cũng vô hiệu hóa việc tự động tiếp tục chạy ứng dụng
và bảo toàn release đã chọn. Việc khởi động lại backend hoặc owner sẽ không tự động khởi động
lại nó; hãy dùng lệnh `stack start` tường minh. Cả hai chế độ dừng đều dùng chung quyền hạn,
quy trình xét duyệt, hàng rào thực thi (execution fence) và biên nhận theo từng node. Một node từ xa cũ
không thể xác nhận việc giữ lại sẽ chặn quá trình chuẩn bị thay vì nhận cơ chế dự phòng mang tính phá hủy.
Xem thêm [dừng stack đã được xác nhận](./projects.md#confirmed-stack-stops).

### Sau khi khởi động lại Docker cục bộ {#revalidate-local}

Nếu cùng các container đó đã hoạt động khỏe mạnh trở lại nhưng generation quan sát được
của chúng đã thay đổi, quản trị viên có thể rà soát bằng chứng trên backend đang chạy.
Thao tác này yêu cầu một stack cục bộ đã đăng ký sở hữu hạ tầng của riêng nó, một cấp phát
được giữ lại và một phê duyệt khởi động bảo toàn đang tồn tại.

```bash
omnitron --json stack revalidate sample dev
```

So sánh project, stack, ID container và các thay đổi trong bản xem trước.
Kiểm tra `data.launch` trước khi quyết định có xác nhận hay không.

| Điều gì đã thay đổi? | `data.launch` | Tác dụng của việc xác nhận |
| --- | --- | --- |
| Phê duyệt vẫn khớp | `unchanged` | Phê duyệt khởi chạy đã lưu vẫn còn hiệu lực. |
| Chỉ khác quan sát gốc (native observation) | `renew` | Omnitron gia hạn phê duyệt bằng quan sát đó. |
| Không thể tái tạo lần khởi chạy trước từ bằng chứng mới | `separate-review-required` | Hệ thống giám sát nhận quan sát mới. Lần khởi chạy đã lưu giữ nguyên không đổi. |

Nếu quá trình khởi động cần được xét duyệt riêng, hãy kiểm tra bằng
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Để xác nhận, hãy truyền chính xác `data.digest` vào
`omnitron stack revalidate sample dev --review <digest>`. Lệnh này sẽ kiểm tra lại
các container một lần nữa. Container bị thay thế hoặc owner, cấu hình hay
liên kết ingress bị thay đổi sẽ chặn việc xác nhận. Cả hai bước đều không khởi động ứng dụng,
không cấp phát container, không chọn release và không chạy migration.

### Tải lại module Lua của gateway cục bộ {#reload-local-gateway}

Trên một stack working-tree cục bộ đang chạy, được sở hữu độc lập với một container
gateway được bảo toàn, quản trị viên có thể rà soát và tải lại một tệp
`lua/*.lua` hiện có duy nhất (mode `0644`) đã thay đổi giữa hai Git commit
40 ký tự phân biệt mà không cần dừng ứng dụng hay thay thế container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Bản xem trước đọc cả hai commit từ các Git object cục bộ, xác minh rằng HEAD, Git
index và các tệp đang được mount trực tiếp khớp với `--to`, xác thực bốn mount
chỉ đọc của gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`),
và trả về `operation: "reload"` (hoặc `"adopt"` khi một lần tải lại đã xác nhận trước đó
chỉ đang chờ bộ giám sát đối soát) cùng với một `digest` SHA-256 dài 64 ký tự.
Xác nhận bằng `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Thao tác tải lại sẽ kiểm tra cấu hình OpenResty, ghi lại một biên nhận ý định riêng tư tại
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, gửi một tín hiệu `HUP`,
chờ các worker thay thế khởi động dưới cùng tiến trình master và chỉ gia hạn phê duyệt
khởi động đã lưu khi `launch` là `renew`. Nếu xác nhận phản hồi RPC bị mất
trong quá trình xác nhận, CLI sẽ thoát với mã khác 0 cùng `outcome: "unknown"` và không
tự động thử lại; hãy kiểm tra stack và xem trước lại trước khi thực hiện hành động khác.

Với ngăn xếp cục bộ đã tắt, truyền cho `--retained-stop <uuid>` UUID của lần dừng đã hoàn tất bằng `--keep-infrastructure` và vẫn còn hiệu lực. Bỏ qua `--revalidate`. Kiểm tra ID và thời điểm khởi chạy của mọi vùng chứa được giữ lại cùng các giá trị băm Lua. Thêm `--review <digest>` để xác nhận với cùng các commit và UUID lần dừng. Các ứng dụng vẫn dừng. Biên nhận của cổng không cấp quyền di chuyển SDK hay cơ sở dữ liệu.

### Khởi động lại với hạ tầng được bảo toàn {#restart-with-preserved-infrastructure}

Đối với một release được giữ lại, hãy kiểm tra lần khởi động bảo toàn trước khi thực thi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Sau lần dừng đã được xét duyệt, hãy sử dụng digest trả về cho chính lần khởi động đó:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Khởi động bảo toàn sẽ kiểm tra lại điều kiện tiếp nhận release và bằng chứng hạ tầng gốc.
Thao tác này bỏ qua việc cấp phát, thiết lập, migration, tải lên tài nguyên tĩnh và cấp phát
môi trường; mọi sai lệch sẽ làm từ chối khởi động. Việc thay đổi runtime hoặc đường dẫn cài đặt
có thể làm mất hiệu lực digest trước đó, đòi hỏi phải rà soát lại từ đầu.

`stack stop --keep-infrastructure` chọn bền vững chính sách bảo toàn. Một lần
khởi động thông thường hoặc tự động khởi động không thể âm thầm thay thế nó bằng cơ chế đối soát.
`--infrastructure reconcile` tường minh là một thao tác cấp phát, thiết lập và migration được xét duyệt riêng.
Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership)
để biết ranh giới trách nhiệm.

Trước lần khởi động đầu tiên hoặc sau khi thay đổi môi trường:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Báo cáo tương tự cũng xuất hiện dưới mục **Stacks → Diagnose** trong Console. Đầu ra JSON bao gồm
`checkedAt`, `durationMs`, `status`, các `checks` có cấu trúc và phạm vi `deferred`
tường minh. Mã thoát `0` nghĩa là các kiểm tra điều kiện tiên quyết đã đạt, có thể kèm theo việc
tạo/tải xuống dự kiến; `1` nghĩa là phát hiện tác nhân gây chặn; `2` nghĩa là bằng chứng chưa đầy đủ
hoặc yêu cầu thất bại. Một kiểm tra điều kiện tiên quyết thành công không chứng nhận cho database
migration hay việc khởi động ứng dụng. Không có quá trình cấp phát hay migration nào được thực hiện.

Các kiểm tra Docker cục bộ bao gồm quyền sở hữu container đã khai báo, thay đổi đặc tả,
tình trạng sức khỏe, tính khả dụng của image và named volume, bind mount và xung đột cổng host.
Các kiểm tra trên target-host từ xa vẫn chưa hoàn chỉnh một cách tường minh; `infra inspect` và
`node check` cung cấp bằng chứng bổ sung. Cấu hình project là cấu hình mà daemon đang tải;
hãy tải lại cấu hình đó sau khi chỉnh sửa các tệp cấu hình project.

### Di chuyển một stack đã dừng sang node đã được xét duyệt {#move-a-stopped-stack}

| Lệnh | Nội dung thiết lập |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Thu thập các khai báo triển khai khả chuyển (portable) trên máy build đủ điều kiện. |
| `omnitron stack review-host-bindings <project> <stack>` | Đọc cấu hình host công khai và digest của các unit cho release và bên nhận. |
| `omnitron host-config attest <profile>` và `omnitron host-config receive <ticket>` | Chứng thực một cấu hình riêng tư đã cài đặt và cấp phép cài đặt thụ động ngắn hạn trên bên nhận Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Cài đặt các cấu hình host đã được xét duyệt bằng ticket của bên nhận. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Kiểm tra các subaddress Monero mainnet đã cấp phát dựa trên một ví bằng các dấu vân tay có salt đọc từ standard input. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Rà soát release và bên nhận của một stack đã dừng. Việc truyền digest trả về vào `--review` sẽ ghi lại vị trí đặt (placement) đó (xác nhận khởi chạy bằng `stack confirm-start --journal-run <ids...>`). |

Một quyết định chọn vị trí đặt sẽ xác định đích đến. Hãy xác minh tình trạng sức khỏe runtime và dữ liệu ứng dụng sau khi khởi chạy. [Vòng đời release](./releases.md)

## Vòng đời ứng dụng {#app-lifecycle}

`omnitron watch` điều khiển việc quan sát mã nguồn cho một ứng dụng. Sử dụng `omnitron watch status <app>` để kiểm tra đăng ký của nó, `omnitron watch suspend <app>` để tạm giữ nó trong khi tiến trình đang chạy và `omnitron watch resume <app> <receipt>` để khôi phục đăng ký đó cho các thay đổi trong tương lai.

Các lệnh này nhận một tham số `[app]`. Khi không truyền app, chúng
thao tác trên **tất cả** các ứng dụng được quản lý.

`start`, `stop` và `restart` chỉ xuất ra văn bản thuần và từ chối `--json` cũng như
`OMNITRON_OUTPUT=json` trước khi bắt đầu hành động. Sử dụng `omnitron list --json`
để quan sát có cấu trúc trạng thái ứng dụng kết quả.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron start [app]` | Khởi động một ứng dụng được chỉ định thông qua daemon đang chạy. Lệnh khởi động toàn hệ thống (fleet-wide) cũng có thể khởi động một daemon đang dừng. |
| `omnitron stop [app] [-f]` | Dừng các ứng dụng được chọn. Truyền `--force` để yêu cầu dừng cưỡng bức. |
| `omnitron restart [app]` | Dừng + khởi động lại |
| `omnitron reload [app]` | Tải lại từng tiến trình con một của một ứng dụng được giám sát có tên cụ thể. Các ứng dụng cổ điển sẽ khởi động lại. Lệnh hàng loạt hiện tại kích hoạt khởi động lại toàn bộ. |

Hãy sử dụng tên ứng dụng đầy đủ như `omnitron start project/test/api` hoặc `omnitron stop project/test/api` để giới hạn yêu cầu vào một nhóm tiến trình duy nhất. Một ứng dụng hiện có sử dụng định nghĩa khởi chạy đã đăng ký của nó, kể cả sau khi tải lại project. Một tên ngắn dùng chung bởi hai stack đòi hỏi người vận hành phải chọn tên đầy đủ. Khi thiếu handle đã đăng ký, start và restart chấp nhận một khai báo từ project và stack khớp tương ứng. Nếu một lệnh start theo tên không thể kết nối tới daemon, nó sẽ thoát kèm lỗi. Việc khởi động daemon bằng `omnitron up` cũng có thể khởi động các stack đã cấu hình của nó. Sử dụng `omnitron stop all` để tác động lên mọi ứng dụng được quản lý. Các thao tác này yêu cầu daemon phải đang phản hồi. Luôn xác nhận trạng thái ứng dụng quan sát được bằng `omnitron list --json` sau khi gặp thông báo daemon không khả dụng hoặc mất kết nối thay vì thử lại một cách mù quáng. Sử dụng `omnitron down` để tắt daemon một cách tường minh.

Một lệnh `stop` theo tên chỉ điều khiển nhóm tiến trình hiện tại; nó **không** lưu bền vững việc
loại trừ ứng dụng trong một stack đang bật. Một lần khởi động stack sau đó hoặc quá trình phục hồi khi khởi động máy
vẫn có thể khởi động lại ứng dụng đó. Không coi biên nhận dừng thành công là một
đảm bảo rằng cổng hoặc danh tính workload sẽ tiếp tục trống cho một tiến trình thay thế.
`stack stop` ghi lại ý định bền vững cho **toàn bộ stack**; nó không phải là giải pháp thay thế
cho việc loại trừ một ứng dụng trong khi các ứng dụng cùng cấp vẫn hoạt động.
[Hợp đồng owner theo phạm vi](./backend-handoff.md#owner-compatibility) cung cấp
hàng rào ở tầng thấp hơn, nhưng vòng đời công khai theo từng ứng dụng hiện chưa cung cấp
đảm bảo đó.

## Thông tin {#information}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron list` (bí danh `ls`) | Một hàng cho mỗi ứng dụng, sau đó một hàng cho mỗi tiến trình trong topology |
| `omnitron status` | Tổng quan toàn daemon (ứng dụng, thời gian hoạt động, leader, hạ tầng) |
| `omnitron config [--json]` | In ra cấu hình hệ sinh thái đã được phân giải |
| `omnitron init [--force]` | Ghi một mẫu khởi tạo vào thư mục hiện tại. Việc ghi đè cấu hình hiện có yêu cầu xác nhận hoặc chỉ định rõ `--force`. |
| `omnitron init --existing --check` | Xem trước các khai báo framework và cấu hình cho một package hoặc workspace hiện có. |
| `omnitron init --existing` | Ghi một cấu hình ứng dụng và stack trống để đăng ký. |

Việc hủy lời nhắc ghi đè bằng Ctrl+C sẽ giữ nguyên cấu hình hiện có và thoát với mã trạng thái `130`. Việc thay thế không tương tác yêu cầu cờ `--force`. Từ Omnitron 0.4.15, `--automation`, `--database` và `--service` chọn các năng lực độc lập cho một [mẫu khởi tạo dự án](./projects.md#choose-a-project) mới. Đối với các workspace hiện có, hãy làm theo [hướng dẫn đăng ký](./projects.md#bring-an-existing-project).

**Cách đọc các hàng con của `omnitron list`.** Mỗi hàng thụt lề là một mục trong topology tiến trình của ứng dụng, và hai cột của nó thể hiện những thông tin mà một con số đơn lẻ không thể diễn tả được.

Một mục pool — tức mục khai báo `instances > 1` — chạy nhiều tiến trình và hàng đó in ra một trong các pid của chúng, nên nó cũng in số lượng worker đang hoạt động: `transform (worker) ×2`. Khi số lượng đó bị lệch so với khai báo của topology, nó sẽ hiển thị dạng `×1/2` màu vàng; `doctor` cũng báo cáo cùng độ lệch này như một phát hiện.

`RST` hiển thị `-`, chứ không phải `0`, khi không có gì đếm số lần khởi động lại của hàng đó. Supervisor giữ bộ đếm số lần khởi động lại cho từng tiến trình con, và một pool không phải là một tiến trình con của supervisor, nên đối với hàng pool câu trả lời chính xác là nó không được theo dõi. Nếu hiển thị `0`, "chưa bao giờ khởi động lại" và "không được đếm" sẽ trông giống hệt nhau.

`UPTIME` là thời gian hoạt động của tiến trình có pid được in trên hàng đó — chứ không phải của ứng dụng. Một tiến trình con khởi động lại một giờ trước thuộc một ứng dụng đã chạy một tuần sẽ hiển thị một giờ.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Lệnh này sử dụng cùng các collector giới hạn phạm vi như mục **System** trên Console. Một node được chỉ định tên sẽ được truy vấn qua mesh đã xác thực. Đầu ra JSON bao gồm mục tiêu, thời gian thu thập, mức độ đầy đủ và toàn bộ snapshot. Kiểm tra `snapshot.unanswered` để xem lỗi theo từng collector. Mã thoát 1 cho biết kết quả đọc không khả dụng, đã cũ hoặc không đầy đủ, hoặc đồng hồ máy chủ chạy nhanh quá mức. JSON vẫn chứa mọi phép đo thành công.

Lệnh khởi động stack cũng xuất kết quả dưới dạng JSON. `outcome: "confirmed"` yêu cầu stack đang chạy, mọi ứng dụng được báo cáo đều trực tuyến và không thiếu hạ tầng hay node nào. Phản hồi một phần sẽ bao gồm các tài nguyên bị ảnh hưởng và đặt mã thoát 1. Hết thời gian chờ truyền tải sẽ để kết quả ở trạng thái chưa xác nhận. Hãy kiểm tra stack và lịch sử triển khai trước khi gửi lại yêu cầu.

## Giám sát {#monitoring}

Chế độ thường trú sử dụng các dịch vụ owner và backend guardian độc lập. Xem [thay thế backend](./backend-handoff.md#independent-os-supervision) để biết về khâu chuẩn bị, khôi phục sau sự cố, phạm vi hệ thống và ranh giới lỗi của owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Theo dõi nhật ký. Bỏ qua `[app]` để đọc nhật ký của chính daemon.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `-f, --follow` | Truyền trực tiếp các mục nhật ký mới |
| `-n, --lines <N>` | Hiển thị N mục gần nhất (mặc định `50`) |
| `-l, --level <lvl>` | Mức độ nghiêm trọng tối thiểu cho `trace`, `debug`, `info`, `warn`, `error` hoặc `fatal`. Dùng `unknown` hoặc mức do ứng dụng định nghĩa để khớp chính xác. |
| `-g, --grep <pattern>` | Lọc theo biểu thức chính quy của thông điệp |
| `--file` | Đọc từ các tệp nhật ký (tự động dự phòng khi daemon ngoại tuyến) |
| `--node <name-or-id>` | Đọc các bản ghi được nhân bản từ một node từ xa đã đăng ký; không bao giờ quay về đọc tệp cục bộ |

Sử dụng định danh ứng dụng đầy đủ cho chẩn đoán trên môi trường sản xuất:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` phân giải tên node hoặc tiền tố ID duy nhất thông qua registry và sử dụng cùng hợp đồng `OmnitronLogs.streamLogs` như Console. `--node` và `--file` loại trừ lẫn nhau. Bỏ qua `--node` để dùng máy cục bộ. Đầu ra JSON ghi nhận nguồn và node; kết quả rỗng không khẳng định rằng không có yêu cầu nào xảy ra.

### `omnitron monit` {#omnitron-monit}

Bảng điều khiển terminal tương tác hiển thị trực tiếp trạng thái từng tiến trình, CPU, bộ nhớ RSS và số lần khởi động lại. Nhấn `q` để thoát; từ chối `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Báo cáo sức khỏe tổng hợp của daemon và ứng dụng từ các chỉ báo `titan-health`. Bỏ qua `[app]` để xem tóm tắt đầy đủ của daemon; hỗ trợ `--json` và thoát với mã khác 0 khi trạng thái tổng thể bị suy giảm (degraded) hoặc không khỏe mạnh (unhealthy).

### `omnitron metrics [app]` {#omnitron-metrics-app}

Ảnh chụp nhanh hiện tại về CPU, bộ nhớ, độ trễ, bộ đếm RPC và xác nhận lưu trữ chỉ số (`storage.status`). Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--local-postgres-waits` | Kiểm tra các điểm chờ tổng hợp và bộ đếm bảng bằng hồ sơ PostgreSQL control-plane cục bộ |

### `omnitron telemetry reset` {#telemetry-reset}

Quản trị viên có thể xóa riêng số liệu và nhật ký vận hành qua CLI hoặc Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Quản trị viên dùng `--dry-run` (mặc định) để xem dung lượng lịch sử đã chọn. `--scope` nhận `metrics`, `logs` hoặc `both`. Thao tác này xóa vĩnh viễn lịch sử đã chọn của tất cả ứng dụng trong cơ sở dữ liệu PostgreSQL của bộ điều khiển, kể cả các bản sao đồng bộ. Bản ghi kiểm toán, tệp và cơ sở dữ liệu từ xa vẫn được giữ nguyên. Các mục mới và mục đang chờ có thể xuất hiện sau đó.

Xác nhận một lần bằng `--review <uuid>` trong vòng hai phút với cùng phiên và phạm vi. Nếu mất phản hồi, hãy kiểm tra biên nhận bằng `--receipt <uuid>` với cùng phạm vi. Không lặp lại thao tác xóa.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Kiểm tra tình trạng sức khỏe do ứng dụng báo cáo, mức độ sẵn sàng đã khai báo và tính khả dụng HTTP/TCP. Một tiến trình đang chạy hoặc HTTP 200 không thể ghi đè lên một kiểm tra ứng dụng bị lỗi. Nếu không có tên ứng dụng, lệnh sẽ bao gồm mọi ứng dụng cục bộ và hạ tầng stack đã khai báo.

Sử dụng `omnitron --json health-check [app]` để nhận cùng báo cáo có cấu trúc. Cả chế độ cho người đọc và JSON đều thoát với trạng thái 1 khi bất kỳ kiểm tra nào bị suy giảm hoặc không khỏe mạnh; đầu ra JSON giữ nguyên từng kiểm tra riêng lẻ và lý do của chúng.

### `omnitron discover` {#omnitron-discover}

Quét các container Docker cục bộ và các máy chủ SSH đã đăng ký thông qua `OmnitronDiscovery.scanAll` để phát hiện các tiến trình và container do Omnitron quản lý nhưng chưa được theo dõi trong registry. Hữu ích khi tiếp nhận một cụm hệ thống hiện có.

## Mở rộng quy mô {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Thay đổi kích thước một pool tiến trình đã khai báo trong một ứng dụng bootstrap đang chạy. Tên tiến trình là bắt buộc; không thể thay đổi kích thước đối với ứng dụng cổ điển và tiến trình đơn lẻ (singleton). Số lượng phải là một số nguyên an toàn dương. Một pool cố định chấp nhận giá trị từ 1 đến `maxInstances` đã cấu hình (hoặc kích thước đã khai báo nếu không cấu hình giá trị tối đa). Một pool tự động giữ nguyên kích thước ban đầu đã khai báo làm mức tối thiểu và sử dụng mức tối đa đã cấu hình, hoặc gấp bốn lần kích thước ban đầu nếu bị bỏ qua.

Thao tác này thay đổi thành phần chạy tại thời điểm thực thi cho đến khi khởi động lại. Nó không ghi lại cấu hình ứng dụng; việc khởi động lại sẽ khôi phục kích thước đã khai báo và chế độ tự động mở rộng vẫn giữ hiệu lực. Kết quả báo cáo số lượng quan sát được của pool đã chọn. Đối với các agent, `omnitron --json scale <app> <count> --process <name>` trả về yêu cầu, kết quả quan sát và `lifetime: "until-restart"`. Nếu yêu cầu đã gửi bị hết thời gian chờ hoặc không rõ kết quả, hãy kiểm tra pool đó trước khi thử lại.

Owner phải công bố năng lực `processPoolResize@1`. Một owner cũ hơn sẽ từ chối yêu cầu mà không làm thay đổi ứng dụng. Chỉ cập nhật backend sẽ không bổ sung năng lực này cho một owner đang chạy.

## Chẩn đoán {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Thực hiện một lượt kiểm tra toàn bộ bản cài đặt, báo cáo các sự cố kèm theo bằng chứng nhận diện và lệnh khắc phục chúng.

Lệnh đọc trực tiếp cơ sở dữ liệu thay vì thông qua daemon, vì một daemon bị mất schema vẫn có thể trả lời các RPC hoàn toàn bình thường.

**Những gì lệnh kiểm tra.** `id` của mỗi phát hiện bắt đầu bằng tên lĩnh vực mà nó xuất phát, vì vậy bảng dưới đây chính là danh sách mà đầu ra sử dụng:

| Lĩnh vực | Nội dung kiểm tra |
| ---- | ---------------- |
| `daemon` | Khả năng phản hồi, tốc độ phản hồi, việc có mới khởi động lại gần đây không, và có đang tổng hợp chỉ số không |
| `app` | Các ứng dụng được quản lý cùng tiến trình con của chúng, và sự khớp nhau giữa các cổng chúng đăng ký với các cổng thực tế chúng phản hồi |
| `disk` | Dung lượng trống trên hệ thống tệp của instance và tình trạng Linux RAID hoặc NVMe. [Kiểm tra cảnh báo lưu trữ](./diagnostics.md#host-storage-health). |
| `infra` | Các container hạ tầng, sức khỏe của chúng, các cổng được công bố và các container bị tách khỏi stack |
| `db` | Khả năng kết nối, các bảng mà daemon cần, các migration đang chờ xử lý và bảng bị phình (bloat) thay vì chỉ có kích thước lớn |
| `build` | Mã nguồn mới hơn kết quả build, mã nguồn chưa từng được build và daemon cũ hơn bản build mà nó đang chạy |
| `webapp` | Console có đang được phục vụ không và proxy của nó có kết nối được tới daemon không |
| `logs` | Một thông điệp chiếm phần lớn lỗi trong ngày; sự lặp lại chiếm ưu thế dù không có thông điệp đơn lẻ nào nổi trội; các dòng bị lưu hai lần; một thao tác bị thử lại không giới hạn |
| `alerts` | Các quy tắc cảnh báo đang bật nhưng biểu thức không bao giờ có thể kích hoạt |
| `metrics` | Có bất kỳ dữ liệu đọc CPU hay bộ nhớ nào được gửi về hay không |
| `project` | Cấu hình của mọi dự án đã đăng ký, đọc từ tệp thay vì từ daemon |
| `auth` | Các phương thức RPC nào phản hồi mà không cần thông tin xác thực, và liệu daemon có thể truy cập được từ bên ngoài máy chủ này không |
| `doctor` | Một kiểm tra tự gặp lỗi trong quá trình chạy, để không có khoảng trống nào bị bỏ qua trong im lặng |

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--json` | Đầu ra cho máy đọc (xem bên dưới) |

Mã thoát là `1` khi bất kỳ phát hiện nào có mức độ nghiêm trọng `error`, nhờ đó lệnh hoạt động tốt như một cổng kiểm tra CI.

**"Không tìm thấy sự cố" có nghĩa là gì.** Một kiểm tra không thể chạy sẽ được báo cáo tách biệt với một kiểm tra đã chạy và không tìm thấy gì:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Một cơ sở dữ liệu không thể kết nối sẽ kéo theo năm kiểm tra không chạy được và một daemon không phản hồi sẽ kéo theo bảy kiểm tra. Nếu không có phần đó, một khoảng trống im lặng và một kết quả sạch sẽ in ra giống hệt nhau, khiến người vận hành đi theo hai hướng trái ngược.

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

`ok` nghĩa là "không tìm thấy gì"; `complete` nghĩa là "mọi thứ đều đã được kiểm tra". Một cổng kiểm tra chỉ đọc `ok` sẽ không thể phân biệt được một bản cài đặt khỏe mạnh với một bản cài đặt chưa được kiểm tra.

Các phát hiện mang một `id` ổn định — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` v.v. Một mục `skipped` nêu tên `id` mà kiểm tra đó sẽ dùng để báo cáo, hoặc `prefix.*` khi một kiểm tra báo cáo nhiều mục.

`project.config-unloadable` rất đáng biết trước khi bạn gặp phải: daemon từ chối khởi động với một cấu hình không thể tải được, thay vì khởi động mà không có ứng dụng nào, nên phát hiện này chính là điều mà một lệnh `omnitron up` thất bại trong thư mục dự án đó sẽ báo cho bạn. Kiểm tra này đọc trực tiếp các tệp thay vì hỏi daemon, vì một daemon đang giữ cấu hình được tải từ nhiều giờ trước không thể cho bạn biết tệp đã bị chỉnh sửa kể từ lúc đó.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Chẩn đoán chuyên sâu cho một ứng dụng — các dịch vụ được công bố, phân tích chi tiết bộ nhớ, các yêu cầu đang chờ xử lý.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--graph` | Kết xuất đồ thị phụ thuộc DI trực tiếp thay vì bộ nhớ/dịch vụ |
| `--format <mermaid|dot|json>` | Định dạng đồ thị (mặc định `mermaid`) |
| `--focus <token>` | Giới hạn đồ thị trong một token và bao đóng của nó |
| `--direction <ancestors|descendants|both>` | Hướng bao đóng (mặc định `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Gọi một phương thức RPC trên một ứng dụng được quản lý:

```bash
omnitron exec api users findById u_42
```

Các đối số được phân tích cú pháp dưới dạng JSON nếu chúng có dạng JSON, nếu không sẽ được hiểu là chuỗi.

### `omnitron env <app>` {#omnitron-env-app}

Hiển thị các biến môi trường đã được phân giải cho một ứng dụng (sau khi gộp các ghi đè ở cấp dự án, stack và từng ứng dụng) với các giá trị bí mật được che mặc định. Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--reveal` | Hiển thị các giá trị bí mật dưới dạng văn bản thuần (chỉ dành cho `admin`; gọi `OmnitronDaemon.revealEnv` và ghi lại một mục trong nhật ký kiểm toán) |

## Daemon từ xa {#remote-daemons}

Sử dụng cùng các [kiểm tra vai trò và tiến trình](#check-a-running-node) cho cả node cục bộ và node từ xa.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Đăng ký một máy từ xa (cổng mặc định `9700`) |
| `omnitron remote remove <alias>` | Hủy đăng ký |
| `omnitron remote list` | Liệt kê các máy từ xa đã đăng ký |
| `omnitron remote status <alias>` | Kiểm tra các vai trò đang chạy, quan sát của owner và các tiến trình ứng dụng |

## Vận hành Fleet {#fleet-operations}

Tổng hợp trên tất cả các remote (và daemon cục bộ).

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron fleet status` | Trạng thái trên toàn bộ fleet |
| `omnitron fleet health` | Tình trạng sức khỏe trên toàn bộ fleet |
| `omnitron fleet metrics` | Các chỉ số được tổng hợp trên toàn bộ fleet |

Đối với hệ thống Linux đã đăng ký, hãy làm theo [phân phối và chuyển đổi](./cluster.md#linux-system-delivery).
Đối với tài nguyên ứng dụng, xem [chuẩn bị gateway và phát hành](./releases.md#prepare-gateway).

## Cluster (bầu chọn leader) {#cluster-leader-election}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron cluster status` | Thẩm quyền đã xác nhận, lý do, độ mới của lease, epoch và các thao tác được khoanh vùng theo bên nhận. Hỗ trợ `--json` |
| `omnitron cluster step-down` | Giải phóng lease hiện tại với tư cách quản trị viên |

Các thao tác cluster yêu cầu `cluster.enabled: true` trong cấu hình
daemon.

## Secrets (mã hóa khi lưu trữ) {#secrets-encrypted-at-rest}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron secret set <key>` | Lưu một secret bằng cách nhập ẩn trên terminal hoặc qua stdin |
| `omnitron secret set <key> --stdin` | Nhập tường minh qua stdin để phục vụ tự động hóa |
| `omnitron secret get <key>` | Đọc một secret đã được giải mã |
| `omnitron secret list` | Liệt kê tất cả các khóa (giá trị được ẩn) |
| `omnitron secret delete <key>` | Xóa một secret |

Daemon lưu trữ một phong bì được mã hóa trong kho trạng thái SQLite của nó; tệp
`~/.omnitron/secrets.enc` trước đây là nguồn di chuyển dữ liệu kế thừa. Một daemon đang chạy nắm quyền
ghi vào vault. Một lệnh ghi RPC bị từ chối sẽ không bao giờ quay lại thay đổi các tệp của nó.

Bỏ qua giá trị để nhập không hiển thị ký tự trong terminal, hoặc truyền từ một nguồn
an toàn qua stdin. Đầu vào được giới hạn ở mức 64 KiB; một ký tự LF hoặc CRLF cuối cùng sẽ bị loại bỏ.
Đầu vào rỗng và xung đột giữa nguồn vị trí với `--stdin` đều bị từ chối. Giá trị theo
vị trí vẫn được hỗ trợ tương thích, nhưng sẽ phát ra cảnh báo vì lịch sử shell và tham số
tiến trình có thể làm lộ chúng. `secret get` cố ý in giá trị ra; chỉ sử dụng
khi đầu ra đó là có chủ đích.

Giữ các tham chiếu trong cấu hình dự án, ví dụ
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Các tham chiếu giới hạn
ứng dụng nào được nhận giá trị. Không đặt thông tin xác thực trong tệp mã nguồn,
bundle frontend hoặc tham số dòng lệnh. Mã hóa khi lưu trữ không loại bỏ
nhu cầu bảo vệ mật khẩu mở khóa vault, bản sao lưu trạng thái và tài khoản máy chủ.

Quá trình triển khai từ xa gửi cấu hình đã phân giải và môi trường migration thông qua
kênh SSH stdin của Xec, thay vì nhúng thông tin xác thực vào tham số dòng lệnh.
Deployment lease hiện có vẫn khoanh vùng bảo vệ các thao tác đó. Cấu hình node
được hiện thực hóa trong các tệp riêng tư (0600) để ứng dụng có thể khởi động lại độc lập
với controller; quản trị viên của máy chủ đó có thể đọc được tệp này. Đầu ra của migration
sử dụng bộ ẩn dữ liệu chẩn đoán chung, nhưng các ứng dụng vẫn phải tự tránh in ra
các giá trị secret. Các lần migration thất bại hoặc bị gián đoạn không được tự động
thử lại: hãy kiểm tra sổ cái của chúng trước khi quyết định có chạy lại hay không.

## Triển khai {#deployment}

### Triển khai dự án — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` thực thi một pipeline triển khai một bước đã đăng ký
(được kiểm tra đối chiếu với `OMNITRON_DEPLOYMENT_TARGET` — xem
[Xác minh biên nhận triển khai](./releases.md#deployment-target)) hoặc một quy trình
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

Bạn cũng có thể triển khai hoặc khôi phục trực tiếp một bản phát hành đã dựng thông qua
`omnitron stack start <project> <stack> --release <id>`. Việc quay lại bản phát hành trước đó
sử dụng cùng quy trình đã được xem xét với ID trước đó. Đối với stack cục bộ,
xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack).

`omnitron deploy app` và `omnitron rollback` được giữ lại dưới dạng lệnh từ chối: chúng thoát
với mã khác 0 mà không thay đổi ứng dụng vì đường dẫn theo từng ứng dụng trước đây của chúng
không thể cài đặt phiên bản được yêu cầu cũng như không thể khôi phục artifact trước đó. Các
mutation RPC tương ứng cũng từ chối trước khi thực hiện thay đổi đối với cơ sở dữ liệu hoặc tiến trình.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Dựng một artifact ứng dụng mà không phân phối hay khởi động nó. Để dựng một bản phát hành
kèm theo commit mã nguồn, manifest và các gate, hãy sử dụng `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Hiển thị các địa chỉ onion của dịch vụ ẩn Tor cho mọi container Tor trên máy này,
hoặc thu hẹp phạm vi xuống một `[project]` và `[stack]` cụ thể. Hỗ trợ tùy chọn toàn cục `--json`.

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
| `omnitron infra up` | Cấp phát và khởi động tất cả các dịch vụ hạ tầng |
| `omnitron infra down` | Xóa các container thuộc quyền sở hữu của cấu hình độc lập hiện tại và giữ lại các volume của chúng. Tùy chọn kế thừa `--volumes` sẽ bị từ chối. |
| `omnitron infra status [--stack <project>/<stack>]` (bí danh `infra ps`) | Kiểm tra máy chủ này, hoặc phân giải một stack đã đăng ký và hiển thị các container cục bộ hoặc các quan sát trên từng node từ xa của nó. [Đọc bảng kê tài nguyên](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Xem nhật ký cho một hoặc tất cả dịch vụ hạ tầng |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy một câu lệnh SQL. Lệnh trả về mã trạng thái thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Khi có `--stack`, xem xét (`--dry-run`), thực thi (`--review` + `--request-id` sau khi dừng ứng dụng với `--keep-infrastructure`) hoặc kiểm tra (`--status`) các migration thông qua chủ sở hữu stack đã đăng ký (`OmnitronProject`). Khi không có `--stack` trên một ecosystem độc lập, chạy các script `pnpm run migrate` trong workspace theo thứ tự phụ thuộc. Xem [Migration cơ sở dữ liệu](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Tạo lại các container thuộc quyền sở hữu bằng các volume hiện có của chúng. |

Các thay đổi trực tiếp lên hạ tầng yêu cầu một bản cài đặt độc lập. Đối với các dự án khai báo stack có tên, hãy sử dụng vòng đời dự án và stack để cấp phát hoặc gỡ bỏ container. Một node đã gia nhập yêu cầu được tiếp nhận thông qua giao thức vòng đời cluster. Các thao tác trực tiếp trên container sẽ xác minh quyền sở hữu và sử dụng Docker ID quan sát được trước khi gỡ bỏ.

## Pipelines (tự động hóa Xec) {#pipelines-xec-automation}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron pipeline check <file>` | Kiểm tra tính hợp lệ của định nghĩa JSON và đồ thị phụ thuộc của nó ở chế độ ngoại tuyến |
| `omnitron pipeline list` | Liệt kê tất cả các pipeline |
| `omnitron pipeline show <id>` | Kiểm tra một định nghĩa và bản sửa đổi hiện tại của nó |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tạo một định nghĩa JSON, hoặc thay thế bản sửa đổi đã xem xét của nó mà không ghi đè các chỉnh sửa đồng thời |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Lưu trữ bền vững một yêu cầu đã xem xét ổn định mà chưa thực thi nó |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Nhận quyền và khởi chạy một yêu cầu đã chuẩn bị đúng một lần |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tiếp tục một checkpoint đã xem xét mà không chạy lại các công việc đã hoàn tất |
| `omnitron pipeline reconcile <runId>` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối thêm công việc mới |
| `omnitron pipeline run <id> [--params-file <file>]` | Đọc bản sửa đổi hiện tại và gửi nó đi thực thi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Kiểm tra các bước, số lần thử, trạng thái, đầu ra được lưu giữ và tùy chọn xác minh biên nhận shell |
| `omnitron pipeline cancel <runId>` | Yêu cầu hủy bỏ và chờ quá trình thực thi thuộc quyền sở hữu kết thúc |

Tất cả các phương thức RPC của pipeline đều yêu cầu quyền `admin`. Tham số là dữ liệu, không phải nội dung thay thế mã nguồn. Các lần chạy thất bại, bị hủy và bị gián đoạn sẽ tạo ra mã thoát khác 0 cho lệnh trạng thái. Xem [Tự động hóa Xec](./automation.md) để biết các định nghĩa, giới hạn và hành vi khôi phục.

## Sao lưu {#backups}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron backup create [database]` | Sao lưu một cơ sở dữ liệu, hoặc toàn bộ cơ sở dữ liệu stack được cấp phát cục bộ khi không truyền đối số |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Ghi nhận nội dung đối tượng hiện tại của một bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Ghi nhận danh tính onion của một stack |
| `omnitron backup full` | Duyệt qua các cơ sở dữ liệu của stack, các bucket MinIO đã khai báo, khóa Tor và trạng thái daemon trên máy chủ này |
| `omnitron backup list` | Liệt kê các bản sao lưu kèm theo ID, stack, đích và bucket của chúng |
| `omnitron backup restore <id>` | Khôi phục về nguồn gốc đã ghi nhận |
| `omnitron backup schedule <target> <cron>` | Lập lịch sao lưu một cơ sở dữ liệu, `all` cơ sở dữ liệu, hoặc một lượt `full` |
| `omnitron backup schedules` | Hiển thị các lịch trình đã cấu hình, kết quả gần nhất và lần chạy tiếp theo |
| `omnitron backup unschedule <target>` | Xóa một lịch trình |

Để bỏ qua một cơ sở dữ liệu cục bộ khỏi lượt chạy định kỳ `all` hoặc `full`, hãy cấu hình
[loại trừ cơ sở dữ liệu theo lịch](./configuration.md#scheduled-database-exclusions)
trên daemon sở hữu lịch trình đó. `omnitron backup schedules` xác định các cơ sở dữ liệu
chỉ khả dụng cho sao lưu thủ công. Đầu ra JSON của lệnh này bao gồm
`scheduledDatabaseExclusions` đã nạp và `excludedDatabases` của từng lượt chạy. Lệnh thủ công
`omnitron backup create catalog/dev/cache` vẫn sao lưu cơ sở dữ liệu được chọn.

Hãy chỉ định rõ project và stack cho các bản sao lưu tài nguyên. Hạ tầng được giữ lại
trong khi các tiến trình ghi của ứng dụng bị dừng vẫn có thể được định địa chỉ. Daemon xác minh
quyền sở hữu container và sử dụng ID bất biến của nó. Chỉ mục lưu trữ ghi nhận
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
contract Netron `OmnitronBackups`; `createArtifactBackup` chấp nhận
`{ project, stack, kind: 'storage-objects', bucket }` hoặc
`{ project, stack, kind: 'tor-keys' }`.

Một lượt `full` báo cáo từng đích một cách độc lập, bao gồm các danh mục bucket chưa khai báo
và các lỗi. Nó bao phủ các tài nguyên đã được cấp phát trên daemon tiếp nhận;
nó không tự động liên hệ các daemon từ xa. Danh mục bucket MinIO lấy từ
`buckets` đã khai báo của stack. Thao tác ghi nhận artifact tường minh có thể chỉ định một
bucket khác trên cùng dịch vụ đã được cấp phát đó.

Nội dung đối tượng được truyền luồng qua pipeline sao lưu dùng chung với mức độ đồng thời có giới hạn.
Mỗi thao tác sở hữu một thư mục thông tin xác thực riêng; thông tin xác thực không xuất hiện trong
các đối số lệnh trên máy chủ. Một bản snapshot chỉ được phát hành sau khi truyền tải và xác thực
bản lưu trữ hoàn tất. Thay đổi danh mục trong quá trình sao chép, tên đối tượng không được hỗ trợ và tên
gây xung đột trên hệ thống tệp khả chuyển sẽ gây ra lỗi tường minh.

Các bản lưu trữ đối tượng này bảo toàn các byte hiện tại, không lưu lịch sử phiên bản S3, chính sách,
siêu dữ liệu đối tượng hay thẻ. Một lượt đầy đủ không phải là một snapshot nguyên tử giữa các dịch vụ.
Hãy tạm dừng các tiến trình ghi khi cần tính nhất quán ở cấp ứng dụng. Khôi phục sẽ ghi đè các
key đã lưu trữ, giữ nguyên các key khác và yêu cầu một bucket đã tồn tại. Nếu quá trình khôi phục
bị gián đoạn, hãy đối soát đích trước khi cho các tiến trình ghi hoạt động trở lại.

Các bản kết xuất cơ sở dữ liệu sử dụng một tệp tạm riêng và một thời hạn chung cho tiến trình cục bộ,
nén, ghi tệp và phát hành. Hạn mức truyền tải cơ sở dữ liệu mặc định là
30 phút cho mỗi lần kết xuất hoặc khôi phục. Cấu hình thông số này trên từng daemon, như mô tả trong
[chính sách sao lưu cơ sở dữ liệu](./configuration.md#database-backup-policy). Đích đến
được tạo độc quyền; một tệp đã tồn tại không bao giờ bị ghi đè. Nội dung tệp và
thư mục chứa được đồng bộ hóa trước khi xác nhận phát hành thành công. Nếu không thể xác nhận việc phát hành
hoặc lập chỉ mục, tệp đích hoàn chỉnh sẽ được giữ lại và lỗi sẽ nêu rõ tên tệp cùng trạng thái chưa chắc chắn.
Hãy kiểm tra đường dẫn đó và chỉ mục sao lưu trước khi lặp lại thao tác.

Các bản ghi `.meta.json` lịch sử chỉ bị xóa sau khi chỉ mục SQLite xác nhận bền vững
cùng danh tính và siêu dữ liệu đó. Lỗi cơ sở dữ liệu, bản ghi xung đột hoặc
việc xóa tệp thất bại sẽ giữ lại nguồn để thử lại sau. Điều này bảo vệ chỉ mục;
nó không xác minh rằng một bản lưu trữ có thể khôi phục được dữ liệu của ứng dụng.

Các yêu cầu thất bại, ghi nhận một phần và lượt ghi nhận rỗng đều trả về mã thoát CLI
khác không. Các thay đổi khôi phục và lịch trình yêu cầu xác nhận thành công rõ ràng.
Các lệnh đọc phân biệt dữ liệu chẩn đoán bị thiếu với chỉ mục rỗng và vẫn
hiển thị các stack chưa được bảo vệ khi không có bản sao lưu hoặc lịch trình nào. Một lượt chạy theo lịch bị lỗi trước đó
vẫn giữ vai trò là cảnh báo trong một truy vấn trạng thái thành công.

`omnitron backup schedules` báo cáo hạn mức truyền tải cơ sở dữ liệu hiệu lực bên cạnh
các lịch trình và kết quả gần nhất của chúng; `--json` trả về cùng dữ liệu chẩn đoán đó.
Hết hạn mức là một thao tác thất bại, không bao giờ là một bản sao lưu một phần thành công.
Thao tác khôi phục PostgreSQL bỏ qua các tệp khởi động `psql` cá nhân và dừng lại ở lỗi SQL
đầu tiên. Cả lỗi SQL lẫn quá thời gian đều không hoàn tác các câu lệnh đã được áp dụng lên
đích: quá trình khôi phục không phải là một giao dịch đơn lẻ. Hãy giữ các tiến trình ghi ở trạng thái dừng và
kiểm tra đích trước khi quyết định có khôi phục lại hay phục hồi theo cách khác.

Việc Docker client cục bộ thoát không chứng minh rằng lệnh bên trong container của nó đã
dừng. Pipeline sẽ báo cáo việc dọn dẹp chưa được giải quyết thay vì khẳng định đã chấm dứt.
Hạn mức cơ sở dữ liệu áp dụng cho từng lần kết xuất hoặc khôi phục PostgreSQL trên daemon này;
các lượt truyền tải S3 và bản lưu trữ Tor có giới hạn riêng. Cơ chế ghi đè theo từng cơ sở dữ liệu và
xác minh chấm dứt exec bên trong container chưa được triển khai.

### Kiểm tra và đối soát một thao tác {#backup-operation-recovery}

**Khả dụng từ Omnitron 0.4.13.** Các lệnh này công khai contract thao tác
`OmnitronBackups` hiện có. Chúng sử dụng cùng biên nhận với controller;
không có sổ đăng ký tác vụ CLI riêng biệt.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` liệt kê các lượt thử sao lưu và khôi phục chưa hoàn tất. Khi truyền UUID đầy đủ, lệnh
đọc lượt thử đó, bao gồm cả lịch sử kết thúc của nó. Việc kiểm tra chỉ có quyền đọc.
Việc hủy và đối soát yêu cầu quyền quản trị viên và đúng phiên bản (revision)
đã được kiểm tra. Một phiên bản cũ sẽ thất bại mà không tự lấy phiên bản mới hơn để
lặp lại hành động.

`reconcile` quan sát cùng quá trình thực thi đó; nó không bao giờ lặp lại một lần kết xuất hay khôi phục.
`cancel` yêu cầu bên sở hữu dừng lượt thử đó và chờ xác nhận trong thời gian giới hạn.
Một lần đối soát thành công có thể trả về bản sao lưu **failed**: điều đó có nghĩa là quá trình thực thi đã dừng
của nó được xác nhận, chứ không phải một bản lưu trữ đã được tạo. Kết quả chưa hoàn tất hoặc không rõ
trả về mã thoát khác không và `BACKUP_OUTCOME_UNCONFIRMED`, kèm theo biên nhận đầy đủ
trong lỗi JSON. Một lượt thử chưa được xem xét vẫn giữ quyền chiếm giữ tài nguyên của nó. Không lệnh nào nâng cấp
một bản lưu trữ chưa hoàn chỉnh hay tự tạo ra một container ID khi việc tạo container chưa được xác nhận.

Trong backend được dựng với `982499fb`, một lượt truyền tải cơ sở dữ liệu hết hạn mang
mã `BACKUP_DEADLINE_EXCEEDED`. Hãy đọc `state` của nó trước khi hành động. Biên nhận `failed`
xác nhận rằng quá trình thực thi đã kết thúc. Biên nhận `unknown` có nghĩa là thời hạn
đã trôi qua và quá trình thực thi vẫn cần đối soát. UUID thao tác liên kết
biên nhận với dữ liệu chẩn đoán của daemon gồm pha truyền tải và số byte
của bản lưu trữ. Trên các bản dựng cũ hơn, hãy tra cứu lượt chạy theo lịch tương ứng hoặc lỗi của daemon
khi biên nhận chỉ báo `BACKUP_FAILED`.

### Xem xét bản sao lưu không rõ trạng thái {#backup-unknown-review}

**Khả dụng từ Omnitron 0.4.13.** Khi quá trình đối soát của executor không thể xác định
kết quả của một bản sao lưu cơ sở dữ liệu, quản trị viên có thể dùng `omnitron backup acknowledge`
để cho phép một bản sao lưu mới mà không khẳng định bản cũ đã thành công, thất bại hay đã dừng:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Lệnh này ghi nhận tác nhân đã xác thực, lý do, dấu thời gian và phiên bản đã xem xét
vào biên nhận gốc. Trạng thái của nó vẫn là `unknown`; không có
bằng chứng hoàn tất hay bản lưu trữ được chứng thực nào. Các bản lưu trữ hiện có và các tệp tạm chưa xử lý
vẫn giữ nguyên vẹn. ID thao tác cũ không thể chạy lại. Một ID sao lưu **mới** có thể
giành quyền thao tác trên cơ sở dữ liệu, trong khi việc khôi phục và các tác động khác lên tài nguyên đó vẫn bị chặn
cho đến khi đối soát gốc xác nhận quá trình thực thi cũ đã dừng hoặc không còn tồn tại.
Controller từ chối việc xem xét khi nó vẫn sở hữu lượt thử hoặc đang chuẩn bị
chuyển giao runtime. `backup operations` tiếp tục hiển thị các lượt thử không rõ trạng thái đã được xem xét.

Mã thoát bằng không chỉ xác nhận rằng việc xem xét đã được ghi nhận. Sau một phản hồi
bị gián đoạn, hãy kiểm tra biên nhận gốc thay vì lặp lại quyết định với một
phiên bản mới hơn. Thao tác hủy và đối soát vẫn giữ nguyên các bước kiểm tra kết quả riêng.

Đối với controller ra đời trước RPC này, `--offline` sử dụng cùng nhật ký thao tác đó.
Nó yêu cầu tất cả các dịch vụ được quản lý phải được dừng thông qua vòng đời thông thường, có
bằng chứng tắt sạch và tiến trình gốc của bên sở hữu đã ghi nhận, cùng một runtime được chọn
có hỗ trợ xem xét bản sao lưu. Bản thân lệnh này **không** tự dừng dịch vụ. Hãy chuẩn bị
khung thời gian bảo trì và phương án khôi phục trước khi dùng hướng này; lệnh trực tuyến thông thường
không yêu cầu tắt hệ thống trên một controller có hỗ trợ.

Một khi việc xem xét đã được ghi nhận, việc chọn runtime, thay thế backend và phục hồi
sẽ từ chối một controller không thể bảo toàn lịch sử và giới hạn khôi phục của nó.
Việc khôi phục phiên bản cũ (rollback) phải giữ lại một backend tương thích, ngay cả khi các bản phát hành ứng dụng hoặc
bên sở hữu thực thi quay về phiên bản trước đó. Đây là một quyết định chấp nhận tiếp nhận,
không phải là sự sửa chữa cho biên nhận thực thi bị thiếu.

Các lịch trình được lưu bền vững qua các lần khởi động lại daemon; chúng không chạy khi daemon ngừng hoạt động.
Hoạt động ghi nhận, khôi phục và lưu giữ theo lịch đang chạy sẽ chặn việc chuyển giao backend. Quá trình chuẩn bị
tạm dừng tiếp nhận lịch trình, và một lượt chuyển giao bị hủy bỏ sẽ kích hoạt lại các lịch trình đã lưu.

Omnitron 0.4.9 cũng cô lập các thao tác `OmnitronBackups.deleteBackup`
tường minh. Việc xóa bản lưu trữ diễn ra bất đồng bộ, nên việc xóa tệp lớn không làm dừng
RPC hay heartbeat. Thao tác khôi phục và xóa trên cùng một bản lưu trữ được tuần tự hóa; các bản lưu trữ
độc lập vẫn độc lập với nhau. Việc xóa chỉ được xác nhận sau khi các tệp và
mục chỉ mục của nó đã bị xóa. Khi gặp lỗi, hãy kiểm tra ID được báo cáo trước khi thử lại:
các tệp có thể đã không còn trong khi chỉ mục vẫn giữ trạng thái dọn dẹp chưa hoàn tất.
Thao tác liệt kê không bao giờ ngầm hoàn tất việc xóa đó.

## Kubernetes {#kubernetes}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Liệt kê các pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Điều chỉnh quy mô một deployment |

## Node (máy hạ tầng) {#nodes-infrastructure-machines}

Đăng ký các máy vật lý / máy ảo cho các tác vụ fleet và triển khai từ xa. Khác với `remote daemons` — node là các đích SSH có thể đang chạy daemon hoặc không.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron node list` (bí danh `ls`) | Danh sách các node đã đăng ký và trạng thái kết nối quan sát được gần nhất. `--json` trả về các ID đầy đủ trong `data.nodes`. |
| `omnitron node add ...` | Đăng ký một node (xem các cờ bên dưới) |
| `omnitron node update <id> ...` | Cập nhật một node |
| `omnitron node remove <id>` (bí danh `rm`) | Xóa một node |
| `omnitron node check [id]` | Kiểm tra kết nối (tất cả node nếu bỏ trống) |
| `omnitron node ssh-keys` | Liệt kê các khóa SSH khả dụng từ `~/.ssh/` |
| `omnitron node reconcile <node>` | Kiểm tra các metric lịch sử chưa được xác minh; chỉ dành cho quản trị viên |
| `omnitron node alert-drill <node> [--reconnect]` | Đưa vào hàng đợi và xác minh một [sự cố kiểm thử được đánh dấu](./observability.md#alert-drill) từ một worker đã đăng ký. Yêu cầu quyền quản trị viên. |

Sử dụng `omnitron --json node list` cho tự động hóa fleet. Mỗi node bao gồm ID đầy đủ, các endpoint, runtime, tag và trạng thái gần nhất. Trạng thái null có nghĩa là controller chưa có quan sát nào. Lệnh này cũng hoạt động với các controller cũ hơn.

Công cụ trình duyệt và CLI diễn giải kết quả node-check thô có thể import `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` và các kiểu `OmnitronCheck` / `OmnitronFinding` từ `@omnitron-dev/omnitron/node-check`. Nó phân loại mọi quan sát thành `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` để tình trạng hết thời gian chờ SSH hoặc đầu ra sai định dạng không bao giờ bị hiểu nhầm là `not-installed` hoặc `not-running`.

Đối với xác thực bằng khóa SSH, registry của node lưu tham chiếu tệp hoặc khóa riêng đã mã hóa. Khi đọc hoặc chỉnh sửa một node sẽ hiển thị **Keep stored key** cho khóa nội tuyến (inline key). Việc thay đổi host, cổng hoặc tài khoản SSH của node yêu cầu lựa chọn thông tin xác thực rõ ràng. Các khóa nội tuyến hiện có sẽ được chuyển vào vault khi khởi động. Nếu vault không khả dụng, thông tin xác thực ban đầu được giữ lại để phục hồi và controller báo cáo quá trình di chuyển đang chờ xử lý.

Lệnh `node reconcile` ở chế độ chỉ đọc trừ khi có `--restore`. Lệnh này so sánh các mẫu dữ liệu nguồn được giữ lại với PostgreSQL theo dấu thời gian gốc, giá trị và các nhãn đã chuẩn hóa. Các mẫu khớp sẽ được tái sử dụng; các mẫu bị thiếu sẽ được khôi phục thông qua giao dịch lưu trữ bền vững của Titan. Nguồn chỉ chấp nhận bằng chứng xác nhận sau khi giao dịch đó được commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` mặc định là `1` và nhận giá trị `1..2000`; một trang chứa tối đa 256 mục và 2 MiB. Đầu ra JSON bao gồm số lượng, các hàng nguồn chưa được giải quyết và một đối tượng `continuation`. Tiếp tục từ `after`, `through` và `epoch` của nó bằng các cờ `--after`, `--through` và `--epoch`. Sau khi xác nhận thất bại, hãy thử lại với cùng con trỏ đó. Việc lặp lại một quá trình sửa chữa đã hoàn tất sẽ không tạo thêm mẫu mới.

Nguồn phải hỗ trợ giao thức đối soát (reconciliation protocol). Một node cũ hơn không có mục chưa xác minh sẽ phản hồi như một thao tác không làm gì (no-op). Đối với node cũ hơn có khoảng trống dữ liệu, hãy chuẩn bị bản cập nhật tương thích hoặc một worker bảo trì đã được rà soát; lệnh này không âm thầm thực thi mã qua SSH. Xem [đối soát lịch sử](./cluster.md#reconcile-historical-metric-receipts).

### Các cờ của `omnitron node add` {#omnitron-node-add-flags}

| Cờ | Bắt buộc | Mặc định |
| ---- | -------- | ------- |
| `--name <name>` | có | — |
| `--host <host>` | có | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (hoặc `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Nhắc nhập ẩn trên terminal hoặc đọc từ pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Với `--ssh-secret-stdin`, một terminal tương tác sẽ hiển thị lời nhắc được che ký tự: **Enter** gửi mật khẩu hoặc cụm mật khẩu khóa (passphrase), và **Ctrl+C** hủy bỏ mà không làm thay đổi node. Pipe sẽ được đọc cho đến EOF; một ký tự LF/CRLF cuối cùng sẽ bị loại bỏ, trong khi các khoảng trắng vẫn được giữ nguyên. Dữ liệu đầu vào giới hạn ở 64 KiB. Bí mật không bao giờ được truyền dưới dạng tham số dòng lệnh.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Khi dùng `node update`, bí mật sẽ áp dụng cho phương thức xác thực đã đăng ký của node trừ khi `--ssh-auth` thay đổi nó một cách tường minh. Do đó, một node đang xác thực bằng khóa có thể nhận passphrase của khóa mà không cần lặp lại `--ssh-auth key`.

## Webapp (giao diện Console) {#webapp-console-ui}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Build gói React + Vite |
| `omnitron webapp start [-f]` | Khởi động Console và bật tự động khởi động; `-f, --force` thay thế tường minh container thuộc quyền sở hữu của instance này |
| `omnitron webapp stop` | Dừng Console của instance này và tắt tự động khởi động |
| `omnitron webapp status` | Đọc trạng thái của container và địa chỉ đã công bố |
| `omnitron webapp open` | Mở Console, tạm thời khởi động nó nếu cần mà không thay đổi cấu hình tự động khởi động |

Omnitron 0.4.13 cung cấp một vòng đời Console thống nhất cho cả CLI và daemon. Lệnh `start` sử dụng socket quản trị viên cục bộ của daemon đang phục vụ cùng các cổng và chính sách công bố đã cấu hình của nó. Lệnh `status` và `stop` kiểm tra Docker một cách độc lập, vì vậy một backend gặp lỗi cũng không cản trở việc dừng Console của nó. Một bản cập nhật runtime đang hoạt động và đã được rà soát sẽ giữ quyền đối với các thay đổi Console cho đến khi biên nhận của nó đạt trạng thái kết thúc. Các thao tác vòng đời cục bộ này sử dụng cơ chế khóa gốc của macOS/Linux.

Cả năm lệnh đều hỗ trợ cờ `--json` toàn cục. Đầu ra của `build` bao gồm `distPath` và `durationMs`; đầu ra tiến trình con của trình build được thu thập đầy đủ. Lệnh `start` báo cáo các giá trị quan sát được gồm `running`, `healthy`, `port`, `url` và `autoStart`; lệnh `stop` báo cáo `stopped` và `autoStart`. Giá trị `autoStart` là null có nghĩa là không tồn tại cấu hình daemon đã lưu nào để cập nhật. Lệnh `open` chờ trình khởi chạy trình duyệt hệ thống và báo cáo `browserOpened` cùng việc nó có khởi động Console trước đó hay không.

Lỗi vòng đời phân biệt giữa `outcome: "not-started"` (ví dụ: daemon không tồn tại), `"unknown"` (thao tác container thất bại và có thể đã gây ra thay đổi một phần) và `"applied"` (hành động Console đã hoàn tất, nhưng bước tiếp theo như mở trình duyệt hệ thống bị thất bại). Kết quả `applied` không phải là một lần rollback. Hãy kiểm tra `omnitron --json webapp status` trước khi thử lại.


## Cơ sở tri thức (MCP) {#knowledge-base-mcp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron kb mcp` | Khởi động máy chủ MCP stdio cho các trợ lý AI |
| `omnitron kb index [--full] [--watch]` | Lập lại chỉ mục cơ sở tri thức |
| `omnitron kb status` | Tình trạng sức khỏe và thống kê chỉ mục KB |
| `omnitron kb query <question>` | Thử nghiệm một truy vấn đối với KB |

## Mã thoát {#exit-codes}

| Mã | Ý nghĩa |
| ---- | ------- |
| `0`  | Thành công |
| `1`  | Lỗi chung (lỗi RPC, lỗi cấu hình, cổng kiểm tra thất bại hoặc trình chặn) |
| `2`  | Không thể kết nối daemon, `JSON_OUTPUT_UNSUPPORTED`, không khớp checksum của `migrate verify`, hoặc bằng chứng `stack diagnose` / `release status` không đầy đủ |
| `3`  | Xác thực quyền thất bại |
| `130` | Bị ngắt bởi `Ctrl+C` (`SIGINT`) |

Kết hợp với đầu ra `--json`, các mã này đủ để điều khiển bất kỳ pipeline CI hoặc agent nào.

## Mẹo {#tips}

- **`omnitron --json status | jq ...`** — pipe sang jq cho bất kỳ kiểm tra nào có thể viết script.
- **`omnitron logs my-app -f --grep error`** — thu hẹp chế độ theo dõi (follow) vào một mẫu đang nóng.
- **`omnitron exec my-app users findById '"u_42"'`** — lưu ý chuỗi JSON được đặt trong dấu ngoặc kép cho tham số.
- **`omnitron status` trước `up`** — kiểm tra những gì đang chạy giúp tránh vô tình khởi động trùng lặp.
- **`omnitron --json`** trong các quy trình agent — không bao giờ phân tích cú pháp đầu ra có định dạng giao diện; nó không ổn định.

## Phát hành (Releases) {#releases}

`omnitron release` xây dựng và xác minh các artifact từ commit của dự án và runtime. Xem [Phát hành và xác minh](./releases.md) để biết các lệnh build, chứng thực (attestation), truyền tải kho artifact và lưu giữ (retention).

Sử dụng `omnitron release status <project>` để xem trạng thái stack hiện tại, khả năng kết nối tới node và số lượng ứng dụng bên cạnh các lần triển khai được ghi nhận gần nhất của chúng. `--json` mang theo cùng bằng chứng đó. Mã thoát `2` báo hiệu một câu trả lời chưa đầy đủ, bao gồm danh tính bản phát hành hiện tại chưa được báo cáo; không được hiểu nhầm điều này là "chưa triển khai gì". `release list` và `show` mô tả các artifact của controller và lịch sử kiểm toán, không phải khẳng định rằng các artifact đó đang chạy.

`omnitron release status <project> --inspect-installed` bổ sung một bước kiểm tra chỉ đọc tường minh đối với các bản lưu trữ được giữ lại, bootstrap và bản build framework được báo cáo của từng stack. Thao tác này không khởi động lại ứng dụng hay thay đổi bằng chứng khởi chạy của chúng. Mã SHA-256 và số byte của bản lưu trữ xác định mọi bản phát hành khớp trong danh mục; các chỉnh sửa, kết quả khớp mơ hồ và backend node không khả dụng vẫn được hiển thị rõ ràng. Đầu ra JSON giữ các kết quả này trong `installed`, tách biệt với biên nhận khởi chạy đã xác minh và lịch sử kiểm toán. Một bootstrap khớp chỉ là bước kiểm tra một phần, không phải bằng chứng cho toàn bộ mã đã cài đặt hoặc đã nạp. Thao tác này khả dụng cho người xem (viewer) và bị giới hạn bởi các ngưỡng về node, bản lưu trữ và thời gian.

## Các lệnh vận hành bổ sung {#additional-operational-commands}

| Lệnh | Hành vi và các tùy chọn quan trọng |
| --- | --- |
| `omnitron stack account <project> <stack>` | Chạy công cụ tài khoản của dự án trên một stack từ xa. `--username` tạo một tài khoản và lưu mật khẩu được sinh ra vào vault; `--show` và `--census` kiểm tra tài khoản đó. `--remove` yêu cầu account id. Dự án cung cấp mô hình vai trò và phần triển khai công cụ của mình. |
| `omnitron stack maintenance <project> <stack> [action]` | Mặc định đọc khóa bảo trì của gateway. `on --minutes 15` đặt một khóa có thời hạn; `off` giải phóng khóa đó. |
| `omnitron remote restart <alias> <app>` | Khởi động lại ứng dụng được chỉ định trên một daemon từ xa đã đăng ký. |
| `omnitron fleet rollout import <runtimes...>` | Tiếp nhận các bản dựng Linux đã niêm phong dưới tài khoản controller. Các lần import giống hệt nhau sẽ tái sử dụng mục danh mục bất biến. |
| `omnitron fleet rollout builds` | Liệt kê các commit, kiến trúc, phiên bản Node và digest trong danh mục. Hỗ trợ `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Lưu một batch và bắt đầu quá trình thẩm định. `--stage` phân phối các bản dựng danh mục khớp tương ứng. `--apply` gửi kế hoạch sau khi mọi node đều đạt thẩm định. `--wait` theo dõi quá trình thẩm định hoặc kích hoạt. Dùng `--request-id <uuid>` để gửi yêu cầu mang tính lũy đẳng (idempotent). |
| `omnitron fleet rollout apply <id>` | Bắt đầu bản cập nhật backend được quản lý đã xem xét theo đúng thứ tự đã lập kế hoạch. |
| `omnitron fleet rollout status [id]` | Đọc kế hoạch đã lưu và kết quả của từng máy chủ. Dùng `--wait` để theo dõi. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Kiểm tra một kết quả chưa chắc chắn dựa trên bằng chứng hiện tại của node (dùng `--superseded-by` khi đối soát với một commit đã niêm phong mới hơn). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Giữ lại các pool tài nguyên tĩnh bất biến xuyên suốt các bản phát hành trên một node từ xa hoặc cục bộ (`--local`). Xem [Các pool tài nguyên tĩnh bất biến](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Quy trình giám hộ qua Unix socket cục bộ để phê duyệt song phương Ed25519 + X25519 đối với các ràng buộc hạ tầng cũ. Xem [Các ràng buộc hạ tầng được giữ lại](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Kiểm tra các CLI nhà cung cấp của Agent Studio được cài đặt cục bộ và mức độ sẵn sàng của adapter. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Kết nối một adapter thuê bao cục bộ với workspace dự án hoặc phòng lập kế hoạch. Xem [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Dựng và cài đặt Omnitron trên các node đã đăng ký. Bắt đầu với `--dry-run`; `--keep` kiểm soát số phiên bản được giữ lại. Working tree có thay đổi chưa commit yêu cầu `--allow-dirty`. |
| `omnitron secret generate <key>` | Sinh một secret trong vault mà không in ra giá trị của nó. `--bytes` nhận giá trị 16–1024, mặc định 32; `--encoding` nhận base64, base64url hoặc hex. |
| `omnitron secret copy <from> <to>` | Sao chép một giá trị giữa các khóa vault mà không in ra giá trị đó. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Sinh một cặp mật khẩu RPC và giá trị xác thực bitcoind. Yêu cầu `--user-key` và `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Kiểm tra các dịch vụ trên máy chủ từ xa mà không làm thay đổi chúng. Các bộ chọn tùy chọn có thể lặp lại: `--unit`, `--path`, `--snap`, `--config`. Các khóa cấu hình chứa thông tin xác thực sẽ bị từ chối. |
| `omnitron audit` | Liệt kê các thay đổi trên control plane, mới nhất trước. Lọc bằng `--action`, `--resource`, `--actor` và `--before`. Chuyển sang trang tiếp theo bằng `--before-id <entry-id>`; không kết hợp cả hai tùy chọn con trỏ. `--limit` nhận giá trị 1–500, mặc định 50. |

Các chế độ dọn dẹp tài khoản thuộc về công cụ của dự án: `--leftovers` thực hiện
thống kê (census), `--leftovers rehearse` xem trước việc xóa trong các transaction được rollback,
và `--leftovers apply` yêu cầu xóa có commit. Hãy kiểm tra kết quả thống kê và
chính sách của dự án trước khi áp dụng dọn dẹp.

Biên nhận kế hoạch fleet công khai `backupOperations` của từng đích. CLI và Console
hiển thị ID, revision và tài nguyên của chúng trước khi áp dụng kế hoạch. Các bản lưu trữ
đã hoàn tất vẫn khả dụng. Một lần thử đã kết thúc không cần hủy; các lần thử đang hoạt động
mới hoặc đã thay đổi cần được xem xét lại. Rollback tự động không có quyền
hủy các bản sao lưu được bắt đầu sau khi lập kế hoạch.

## Khôi phục fleet và ingress do máy chủ quản lý {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` yêu cầu node được chọn khôi phục một
lần kích hoạt bundle từ biên nhận của nó. Hãy dùng biên nhận do thao tác liên quan
tạo ra; khôi phục không phải là một bản phát hành mới hay lệnh để triển khai các tệp tùy ý.

`omnitron infra ingress` quản lý ingress thuộc quyền sở hữu của máy chủ một cách độc lập với các stack
ứng dụng. Các thao tác theo manifest dùng `expectedGeneration` để kiểm tra compare-and-swap,
nhờ đó một kế hoạch lỗi thời không thể ghi đè lên trạng thái chủ sở hữu mới hơn:

- `omnitron --json infra ingress configure <host.json>` — thiết lập proxy máy chủ bất biến một lần
- `omnitron --json infra ingress status` — đọc các generation đã cấu hình và đã quan sát, `ownerRevisions` và `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kiểm tra điều kiện tiếp nhận chỉ đọc (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — chuẩn bị tạm thời bất biến + chạy `nginx -t` thực tế (`nativeConfigValidated: true`, trả về `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — phát hành symlink nguyên tử + xác nhận qua loopback (hỗ trợ `preparedOwnerRevision` và `takeover` kế thừa ban đầu)
- `omnitron --json infra ingress remove <manifest.json>` — xóa một chủ sở hữu `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — hoàn nguyên một chủ sở hữu bằng `fromGeneration`, `expectedGeneration` và `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — hoàn nguyên bàn giao origin kế thừa sequence-1 ban đầu trước khi có tenant khác tham gia
- `omnitron --json infra ingress recover` — đối soát một nhật ký phát hành hoặc takeover bị gián đoạn

Xem [Ingress công khai do máy chủ quản lý](./infrastructure.md#host-owned-public-ingress) để biết schema của manifest và các điều kiện tiên quyết cho takeover.

Đối với cửa sổ bảo trì có kiểm soát, hãy giữ nguyên các tên miền, TLS và các cổng
dành riêng của chủ sở hữu, đồng thời dùng `[{ "path": "/", "deny": 503 }]` cho các location của từng route.
Xác thực và áp dụng trước khi thay đổi các dịch vụ hoặc điểm gắn tĩnh của nó. HTTPS trả về
`503`, `Retry-After: 60` và `Cache-Control: no-store`; các chủ sở hữu khác vẫn giữ nguyên
route của họ. Giữ lại generation trước đó và maintenance owner revision cho
`infra ingress restore`. Chỉ mở lại lưu lượng sau khi các kiểm tra sẵn sàng riêng tư đạt yêu cầu.
Việc khôi phục ingress chỉ thay đổi định tuyến, không thay đổi tiến trình ứng dụng hay dữ liệu. Trạng thái bảo trì
được duy trì xuyên suốt các lần khởi động lại daemon cho đến khi có thao tác phát hành hoặc khôi phục rõ ràng.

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

Xem [Truy cập Console](./access.md) để biết về nhập mật khẩu, phân trang tài khoản và thay đổi vai trò nguyên tử. Xem [Workspace SSH](./terminal.md) để biết về các pin máy chủ được xác minh độc lập, quyền sở hữu phiên và ngắt kết nối bằng `Ctrl+]`.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Ký bản đăng ký đã xem xét trên máy chủ ủy quyền ngoại tuyến. Cung cấp `--key-file` và `--output` để ghi bản đăng ký công khai đã ký. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Các quyền RPC hiệu lực từ daemon đang chạy |
| `omnitron access users` | Danh bạ tài khoản an toàn, có con trỏ tiếp tục |
| `omnitron access create` | Tạo tài khoản với mật khẩu được đọc từ lời nhắc ẩn hoặc stdin |
| `omnitron access role` | Thay đổi vai trò kiểu compare-and-swap và thu hồi phiên |
| `omnitron access revoke` | Thu hồi các phiên của một tài khoản |
| `omnitron node ssh-key` | Kiểm tra hoặc tin cậy rõ ràng một fingerprint máy chủ |
| `omnitron node ssh` | Shell tương tác thông qua Xec |
| `omnitron terminal list` | Liệt kê các phiên thuộc sở hữu của caller này |
| `omnitron terminal close` | Đóng một terminal thuộc quyền sở hữu |

## Workspace tệp {#file-workspace}

`omnitron files` dùng chung dịch vụ tệp được kiểm toán của Console. Các lệnh bao gồm `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` và `upload-abort`. Tất cả đều hỗ trợ `--json`; các thao tác thay đổi có kiểm tra đều dùng một `--version` đã quan sát. Đối với một thư mục, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` chọn rõ ràng một tệp lưu trữ hoặc thư mục đã khôi phục; `archive-formats --node <source> --to-node <destination>` thăm dò cặp node. Xem [Workspace tệp](./files.md) để biết các cờ, ví dụ, quyền sở hữu, giới hạn và khôi phục.

JSON của thao tác dừng/trạng thái stack bao gồm một trường `stopOperation` bền vững với xác nhận theo từng node.
Phản hồi bị mất sẽ ở trạng thái chưa xác nhận, và CLI thoát với mã lỗi cho đến khi mọi node bắt buộc
xác nhận việc dừng. Xem [xác nhận dừng stack](./projects.md#confirmed-stack-stops)
để biết về thử lại, các ràng buộc cấp phát hiện có và các điều kiện tiên quyết khi nâng cấp.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — chức năng của từng thành phần
- [Daemon](./daemon.md) — `up` / `down` thực sự làm gì
- [Tham chiếu dịch vụ](./services-reference.md) — bề mặt RPC mà mọi lệnh CLI nhắm tới
- [Console](./console.md) — giao diện GUI tương đương
