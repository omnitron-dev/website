---
sidebar_position: 4
id: "vi/omnitron/daemon"
slug: "/vi/docs/omnitron/daemon"
title: "Tiến trình nền (Daemon)"
description: "Trình giám sát chạy dài hạn — vòng đời, trạng thái và bề mặt RPC."
locale: "vi"
canonicalId: "omnitron/daemon"
canonicalSha256: "cfe593c26e9bbd78"
---

# Tiến trình nền (Daemon) {#daemon}

Backend phục vụ CLI, Console và mesh. Ở chế độ gắn kết (coupled mode) mặc định, nó
cũng sở hữu các tiến trình ứng dụng. Chế độ thực thi thường trú (resident execution)
khi được bật sẽ giữ các tiến trình đó trong một chủ sở hữu riêng biệt để có thể
thay thế backend mà không cần khởi động lại chúng. Xem
[thay thế backend](./backend-handoff.md) để biết về khoảng thời gian bảo trì ban đầu,
các môi trường được hỗ trợ, xác thực artifact và quy trình khôi phục.

Vòng đời bên dưới mô tả chế độ gắn kết. Ở chế độ thường trú, việc ngừng hoạt động
backend vẫn giữ nguyên chủ sở hữu; việc tắt chủ động vẫn sẽ dừng các ứng dụng.

Đã được xác minh dựa trên `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — lớp daemon chính
- `daemon.rpc-service.ts` — dịch vụ hướng Netron
- `daemon.module.ts` — đấu nối module Titan
- `daemon-client.ts` — RPC client có kiểu dữ liệu tĩnh (được CLI sử dụng)
- `daemon-entry.ts` — điểm vào độc lập
- `daemon-scheduler.ts` — bộ lập lịch tác vụ định kỳ
- `pid-manager.ts` — khóa tệp PID + quét kiểm tra trạng thái sống
- `daemon-state-store.service.ts` — lưu trữ trạng thái SQLite có giao dịch
- `state-store.ts` — ảnh chụp ứng dụng và ý định thực thi
- `execution-owner.ts` — chủ sở hữu ứng dụng độc lập
- `backend-supervisor.ts` — trình giám sát bảo vệ backend
- `backend-upgrade.ts` — chuyển giao backend đã xác thực
:::

## Vòng đời {#lifecycle}

```mermaid
sequenceDiagram
  participant Init as omnitron up
  participant PM as PID manager
  participant SS as State store
  participant N as Netron bus
  participant SVC as RPC services
  participant Orch as Orchestrator
  participant Apps

  Init->>PM: acquire ~/.omnitron/daemon.pid
  alt lock held by live process
    PM-->>Init: error — already running
    Init->>Init: exit 1
  end
  Init->>SS: open durable state and project registry
  Init->>Init: register cleanup before signal handlers
  Init->>N: bind Unix socket + [TCP / HTTP]
  Init->>SVC: register all services
  Init->>Orch: read registered projects and enabled stacks
  loop per enabled stack
    Orch->>Apps: resume selected release or development configuration
  end
  Init-->>Init: ready
  Note over Init: serve indefinitely
  Note over Init: SIGTERM
  Init->>Init: cancel remaining startup steps, join in-flight work
  Init->>Orch: stopAll (coupled mode)
  Init->>SS: persist final state
  Init->>PM: release lock
  Init->>Init: exit 0
```

## Khởi động và chẩn đoán nút {#startup-and-node-diagnostics}

Một master chuẩn bị cơ sở dữ liệu control-plane trước khi Titan khởi tạo sẵn
(eagerly) các provider. CLI chạy trực tiếp, CLI chạy tách nền và cơ chế giám sát
gốc đều dùng chung luồng này. Biến `OMNITRON_DATABASE_URL` được cấu hình sẽ sử dụng
cơ sở dữ liệu được cung cấp mà không cần tạo container PostgreSQL cục bộ. Cờ
`--no-infra` bỏ qua bước cấp phát Docker, nhưng vẫn khởi tạo schema của master
thông qua trình chạy migration dùng chung của Kysera. Một slave giữ nguyên vòng
đời SQLite của nó và không kết nối tới PostgreSQL.

Trong quá trình chuyển giao backend, giai đoạn này chỉ xác minh tính tương thích
của schema; nó không cấp phát hay thực hiện migration. Lỗi cơ sở dữ liệu hoặc
migration sẽ dừng quá trình khởi động trước khi tiếp quản chủ sở hữu thường trú
hoặc công bố các listener, đồng thời lưu giữ nguyên nhân cụ thể trong thông tin
chẩn đoán khởi động. Hãy chuẩn bị các thay đổi schema trước khi thay thế backend.

`omnitron up` khởi chạy một daemon tách nền và giải phóng cả tham chiếu tiến trình
con lẫn tham chiếu vòng lặp sự kiện IPC. CLI thoát sau khi hoàn tất các bước kiểm
tra sẵn sàng trong khi daemon tiếp tục chạy. Luồng stderr khi khởi động được nối
thêm vào nhật ký khởi động do lệnh báo cáo, bao gồm cả các lỗi xảy ra trước khi
RPC khả dụng.

Nodes API cung cấp `getNodeDaemonStatus`, `getNodeDaemonHealth` và
`getNodeDaemonMetrics` cho mọi nút đã đăng ký. Các yêu cầu cục bộ sử dụng cùng
trình đọc daemon trực tiếp như CLI; các yêu cầu từ xa sử dụng mesh đã xác thực.
`reachable: false` bao gồm lý do lỗi và không có câu trả lời. Đây không phải là
kết luận về tình trạng sức khỏe, và lỗi từ xa không bao giờ chuyển về sử dụng
dữ liệu của nút cục bộ.

### Tắt trong quá trình khởi động {#shutdown-during-startup}

Daemon đăng ký quy trình dọn dẹp trước khi Titan cài đặt các trình xử lý tín hiệu
của nó. Nếu `SIGTERM` hoặc `SIGINT` đến trong lúc khởi động, nó sẽ ngừng bắt đầu
các pha khởi động mới và các stack đã bật. Tác vụ tắt đầu tiên của Titan chờ
thao tác khởi động hiện tại và mọi thao tác khởi tạo hoặc khởi động lại trình
theo dõi sức khỏe đang diễn ra hoàn tất trước khi bước dọn dẹp đóng tài nguyên của
chúng. Thời hạn tắt hiện có của Titan vẫn được áp dụng: một thao tác không thể
hoàn thành sẽ được báo cáo là lỗi tắt, không phải dọn dẹp thành công.

Một quá trình khởi động bị gián đoạn sẽ không phát thông báo `daemon.started` hoặc
trạng thái sẵn sàng của backend thay thế. Thông tin chẩn đoán khởi động vẫn giữ
trạng thái lỗi nếu có một thao tác thực tế bị thất bại trong khi quá trình tắt đang
chờ xử lý. Các ứng dụng của chủ sở hữu thường trú vẫn tiếp tục chạy khi chỉ có
backend của nó chấm dứt; lệnh `omnitron down` tường minh vẫn sẽ yêu cầu tắt các
ứng dụng. Việc giám sát vòng lặp sự kiện và trình xử lý tín hiệu nạp lại sẽ được
giải phóng cùng với backend.

## Trình quản lý PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Quản lý tệp khóa daemon `~/.omnitron/daemon.pid`. Các trách nhiệm:

- **Chiếm giữ** khi khởi động: ghi `process.pid` vào tệp bằng thao tác mở độc
  quyền. Nếu tệp đã tồn tại và PID bên trong vẫn còn hoạt động, hủy bỏ.
- **Xác minh chữ ký.** Tệp PID lưu `${process.pid}\n${process.argv[1]}\n`
  (PID kèm đường dẫn script điểm vào, `PidManager.currentSignature()`). Trước khi
  gửi tín hiệu cho một tiến trình đang chạy (`SIGTERM`/`SIGKILL`), `PidManager`
  xác minh thời gian sống thực tế của tiến trình hệ điều hành
  (`readProcessLifetime(pid)`) để không bao giờ gửi nhầm tín hiệu tới một PID đã
  được tái sử dụng.
- **Dọn dẹp khóa cũ theo yêu cầu.** `cleanupStale(socketPath)` kiểm tra trạng thái
  sống và khả năng kết nối tới socket theo yêu cầu (chẳng hạn như trong quá trình
  `omnitron up` và `awaitExit`) rồi thu hồi khóa nếu tiến trình giữ khóa trước
  đó bị sập mà chưa giải phóng.
- **Giải phóng** khi nhận `SIGTERM` / `SIGINT` / thoát bình thường.

Khi `omnitron up` báo "daemon already running", đây chính là bước kiểm tra đã
kích hoạt.

## Kho lưu trữ trạng thái — `state-store.ts` {#state-store--state-storets}

Lưu bền vững ý định của daemon vào một hàng key/value **dựa trên SQLite**
(`DaemonStateStore`, khóa `state_kv` là `orchestrator:persisted-state`) đặt cùng
vị trí với các bề mặt trạng thái khác của daemon (khóa PID, sổ đăng ký dự án,
sổ đăng ký nút, chỉ mục sao lưu). Các giao dịch chế độ WAL của SQLite loại bỏ rủi
ro ghi dở dang mà giải pháp JSON `fsync` + đổi tên nguyên tử trước đây từng dùng
để phòng tránh. Các thao tác ghi được tuần tự hóa thông qua một chuỗi promise nội
bộ để các lần gọi `save()` liên tiếp không bao giờ xen kẽ nhau; phía gọi sử dụng
một API đồng bộ còn thao tác ghi thực tế được chờ ở chế độ nền.

Mỗi mục ứng dụng được lưu trữ ghi nhận `name`, `pid`, `status`,
`mode` (`classic` | `bootstrap`), `startedAt`, `restarts`, và `port`:

| Chế độ      | Khi nào                                                           | Bố cục                                                        |
| ----------- | ----------------------------------------------------------------- | ------------------------------------------------------------- |
| `classic`   | Ứng dụng được khởi chạy qua trình khởi chạy classic (single fork) | Một PID + trạng thái cho mỗi ứng dụng                         |
| `bootstrap` | Ứng dụng được khởi chạy qua trình giám sát PM (theo từng tiến trình) | PID + trạng thái theo từng tiến trình, ứng dụng cha tổng hợp |

**Di trú dữ liệu cũ.** Trong lần khởi động đầu tiên của mã nguồn dùng SQLite, nếu
tồn tại tệp `~/.omnitron/state.json` cũ, nó sẽ được đọc một lần, chuyển vào hàng
SQLite và bị xóa liên kết (unlink). Sau đó tệp JSON sẽ không bao giờ xuất hiện
lại.

Trạng thái được lưu bền vững sau mỗi lần chuyển trạng thái (khởi động, dừng, sập,
khởi động lại). Việc bản thân daemon bị sập vẫn để lại hàng dữ liệu ở trạng thái
nhất quán — trong lần khởi động tiếp theo, daemon sẽ khôi phục trạng thái
(rehydrate) và khởi chạy lại những gì đang chạy trước đó.

### Quyền tệp và khóa SQLite {#file-permissions-and-sqlite-locks}

Trạng thái, chứng chỉ khôi phục và nhật ký (log journal) sử dụng các thư mục chỉ
dành cho chủ sở hữu (`0700`) và các tệp (`0600`) trên các hệ thống POSIX. Việc
kiểm tra quyền trên một cơ sở dữ liệu SQLite đang mở chỉ kiểm tra siêu dữ liệu mà
không mở hay đóng thêm bất kỳ bộ mô tả tệp (descriptor) nào. Việc đóng bất kỳ bộ
mô tả nào trỏ tới cùng một inode có thể hủy bỏ các khóa SQLite của tiến trình,
kể cả khi bộ mô tả đó chỉ được mở để thắt chặt quyền
([hướng dẫn về khóa SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Nếu quyền hiện có cần sửa chữa, Omnitron thực hiện thao tác kiểm tra chủ sở hữu,
không theo liên kết (no-follow) trong một tiến trình Node ngắn hạn riêng biệt và
xác minh kết quả. Các cơ sở dữ liệu đã ở chế độ riêng tư không cần tiến trình con.
Liên kết tượng trưng (symbolic link) và các liên kết cứng (hard link) bổ sung đều
bị từ chối. Cơ chế bảo vệ tương đương trên Windows phụ thuộc vào ACL của hệ điều
hành; các chế độ POSIX không thiết lập quyền kiểm soát truy cập trên Windows.

Hãy sử dụng API sao lưu trực tuyến (online backup API) của SQLite cho các cơ sở
dữ liệu đang hoạt động. Không sao chép, thay thế hoặc xóa các tệp WAL/SHM của cơ
sở dữ liệu đang hoạt động. Trạng thái khôi phục chỉ lưu trong bộ nhớ không phải
là bằng chứng đủ để kích hoạt: các chuyển đổi schema yêu cầu một chứng chỉ hiện
hành, có thể đọc bền vững nhằm định danh backend đang chạy và chủ sở hữu. Lệnh
`pnpm --filter @omnitron-dev/omnitron test:private-storage` kiểm tra cơ chế loại
trừ trình ghi liên tiến trình, trình đọc lặp lại, khả năng hiển thị dữ liệu đã
commit và quyền tệp trên runtime đã biên dịch; quy trình build CI sẽ chạy kiểm tra
này trước khi chấp nhận các thay đổi.

## Bộ lập lịch daemon — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Một tập hợp nhỏ các tác vụ định kỳ được đăng ký với `titan-scheduler`
và gắn liền với vòng đời của daemon. `registerDaemonJobs()` kết nối:

| Tác vụ               | Chu kỳ                                               | Ghi chú                                                                 |
| -------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (mặc định 5 giây)      | Thăm dò trạng thái ứng dụng, ghi nhận qua `titan-metrics`               |
| `log-rotation`       | 60 giây                                              | `LogManager.checkRotation`                                              |
| `session-cleanup`    | 5 phút                                               | Chỉ dành cho master (yêu cầu dịch vụ xác thực / PG)                     |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (mặc định 15 giây) | Master và slave (chạy ngay khi tiếp nhận, sau đó theo `healthCheckInterval`) |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (mặc định 15 giây) | Chỉ dành cho master (yêu cầu PG)                                        |

Các tác vụ chỉ dành cho master sẽ được bỏ qua trên cấu hình một nút độc lập nơi
các dịch vụ auth / alert / fleet không được đấu nối.

## Cấu hình daemon {#daemon-configuration}

Cấu hình riêng của daemon (không phải cấu hình dự án / hệ sinh thái) nằm trong
đối tượng `DEFAULT_DAEMON_CONFIG` — hầu hết người vận hành không bao giờ cần
đụng tới nó. Các giá trị:

| Trường                               | Giá trị mặc định                                |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port` (TCP)                         | `9700`                                          |
| `host` (TCP)                         | `127.0.0.1`                                       |
| `httpPort`                           | `9800`                                          |
| `pidFile`                            | `~/.omnitron/daemon.pid`                        |
| `stateFile`                          | `~/.omnitron/state.json`                        |
| `logDir`                             | `~/.omnitron/logs`                              |
| `role`                               | `master`                                        |
| `cluster.enabled`                    | `false`                                         |
| `cluster.discovery`                  | `postgres`                                         |
| `cluster.clusterId`                  | `'default'`                                     |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file` (vault đang hoạt động trong SQLite `daemon-state.db`) |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (đường dẫn import kế thừa) |
| `healthMonitor.intervalMs`           | `60 000` (1/phút)                               |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (lịch sử uptime)                           |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 giờ mỗi phân đoạn thanh)       |

Ghi đè thông qua các cờ CLI trên `omnitron up` hoặc qua tệp cấu hình
daemon (nâng cao — không nằm trong cấu hình hệ sinh thái của dự án).

### Giới hạn yêu cầu Console {#console-request-limits}

Daemon dùng chung một bộ giới hạn Netron cho cả HTTP và WebSocket. Cấu hình `requestRateLimit` trong phần cài đặt của daemon. Giá trị mặc định là 3.000 yêu cầu mỗi client và tổng cộng 6.000 yêu cầu trong mỗi khung thời gian 60 giây. Việc chuyển đổi transport hoặc mở thêm tab khác sẽ dùng chung hạn mức này. Cài đặt kế thừa `httpRateLimit` cũng áp dụng cho cả hai listener. Nếu cả hai cài đặt cùng tồn tại, `requestRateLimit` sẽ được ưu tiên.

Cổng Console ghi đè `X-Forwarded-For` và `X-Real-IP` trên HTTP và WebSocket. Với mặc định `trustProxy: false`, các client đứng sau cùng một proxy sẽ dùng chung hạn mức theo địa chỉ socket của proxy đó. Chỉ đặt `trustProxy: true` khi quyền truy cập vào các listener upstream được giới hạn cho proxy đáng tin cậy đó. Unix socket quản trị cục bộ có ranh giới truy cập riêng ở cấp hệ điều hành. [Ngân sách yêu cầu Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Bề mặt RPC — dịch vụ `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Daemon đăng ký `@Service({ name: 'OmnitronDaemon' })` trên
bus Netron. Đã được xác minh từ
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Daemon kiểm tra các vai trò sau cho mỗi yêu cầu.

| Vai trò      | Thành viên                           | Phương thức                                                             |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Đọc control-plane | `viewer`, `operator`, `admin`, `service_role` đã xác thực | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Vận hành control-plane | `operator`, `admin`, `service_role` đã xác thực | `getEnv` (giá trị đã ẩn), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | chỉ `admin`                          | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| `anonymous`  | bất kỳ ai có quyền truy cập socket   | `ping` (allowAnonymous) |

### Các phương thức theo mục đích {#methods-by-intent}

#### Vòng đời ứng dụng (`operator`) {#app-lifecycle-operator}

| Phương thức                                                     | Giá trị trả về                   |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })`                                            | `ProcessInfoDto`                 |
| `startAll()`                                                    | `ProcessInfoDto[]`               |
| `stopApp({ name, force?, timeout? })`                           | `{ success: boolean }`           |
| `stopAll({ force? })`                                           | `{ count: number }`              |
| `restartApp({ name })`                                          | `ProcessInfoDto`                 |
| `restartAfterChange({ name, generation, definitionRevision })`   | `SourceRefreshReceipt`           |
| `restartAll()`                                                  | `ProcessInfoDto[]`               |
| `reloadApp({ name })`                                           | `ProcessInfoDto`                 |
| `scale({ name, process, instances })`                                    | `ProcessInfoDto`                 |

`scale` yêu cầu một process thuộc pool được khai báo tường minh và một số nguyên an toàn dương.
Nó trả về `ProcessInfoDto` hiện có; hãy đọc `processes` để lấy số
`instances` thực tế quan sát được và `declaredInstances` không đổi của pool đã chọn. Việc thay đổi kích thước
có hiệu lực cho đến khi khởi động lại và vẫn giữ nguyên trạng thái bật tự động co giãn. Owner thực thi
các giới hạn đã cấu hình của pool và phải quảng bá `processPoolResize@1`; một owner phiên bản cũ hơn
sẽ từ chối trước khi thay đổi trạng thái. Khả năng tùy chọn này không ngăn cản việc
cập nhật backend khi owner vẫn giữ nguyên.

`restartAfterChange` là thao tác làm mới mã nguồn tự động được sử dụng bởi chế độ
watch của SDK. Cung cấp tên ứng dụng chuẩn, generation và revision
khai báo quan sát được trong `getWatchStatus()`. Execution owner phải quảng bá
`sourceRefresh@1`; nó sẽ từ chối các binding cũ, chế độ watch bị tắt và các ứng dụng có bản phát hành bị ghim
trước khi khởi động lại. Phản hồi là `SourceRefreshReceipt` chính xác của owner:
`{ process, source }`. `process` xác nhận một generation trực tuyến mới;
`source` mang cùng generation đó cùng với `name`, `directory` và
`definitionRevision` của nó. Không được dùng một lần đọc inventory sau đó để thay thế cho
xác nhận này. Chỉ riêng một bản build thành công không chứng minh được rằng ứng dụng
đã nạp nó. Các kiểm tra sức khỏe ứng dụng vẫn tách biệt với biên nhận làm mới.

#### Kiểm tra (`viewer`) {#inspection-viewer}

| Phương thức                                                     | Giá trị trả về                   |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`            |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Bằng chứng artifact đã cài đặt theo từng ứng dụng |
| `getDependencyGraph({ name })`                                  | Đối tượng đồ thị                 |
| `inspectSourceWatch({ name })` | Quan sát mã nguồn hiện tại của ứng dụng và biên nhận owner gần nhất |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Kiểm tra owner và môi trường {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` trả về
dấu build sạch của owner được quan sát. Node sẽ kiểm tra lease của controller
đang hoạt động. Đối với owner kế thừa, nó xác minh tiến trình được giám sát và runtime đã niêm phong
trước khi kiểm tra lại lease. Việc thăm dò trạng thái thông thường không thực hiện quét đĩa.
Xem [phê duyệt phát hành ứng dụng](./releases.md#build-and-inspect).

`getEnv({ name })` trả về các giá trị môi trường đã được ẩn. `revealEnv({ name })`
yêu cầu quyền quản trị viên và chỉ trả về các giá trị rõ sau khi cơ sở dữ liệu kiểm toán
xác nhận đã ghi nhật ký. Một node không có lưu trữ kiểm toán vẫn có thể trả về các giá trị đã ẩn.

#### Điều khiển watch (`operator`) {#watch-control-operator}

| Phương thức                                                     | Giá trị trả về                   |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Tạm dừng quan sát cho một ứng dụng và trả về biên nhận của nó |
| `resumeSourceWatch` | Khôi phục đăng ký được xác định bởi biên nhận đó |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Quản trị (`admin`) {#admin-admin}

| Phương thức                                                     | Giá trị trả về                   |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Heartbeat (ẩn danh) {#heartbeat-anonymous}

| Phương thức                                                     | Giá trị trả về                   |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### Hạ tầng RPC (`admin`) {#rpc-plumbing-admin}

| Phương thức                                                     | Giá trị trả về                   |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (bất cứ giá trị gì mà phương thức được gọi trả về) |

`exec` là đường dẫn định tuyến của `omnitron exec api users findById u_42`.
Thao tác này bị **giới hạn quyền admin** — việc gọi các phương thức tùy ý trên một
ứng dụng được quản lý là một thao tác đặc quyền.

## Luồng xác thực {#auth-flow}

Quá trình xác thực được tách biệt có chủ đích giữa các transport:

```mermaid
flowchart LR
  CLI[CLI command]
  Webapp[Webapp]
  Remote[Remote daemon]

  CLI -- Unix socket<br/>OS-level identity --> AuthBypass[implicit admin]
  Webapp -- HTTP + JWT --> JWT
  Remote -- TCP + JWT --> JWT

  JWT[Verify JWT<br/>read roles]
  JWT --> RoleCheck{Role enough<br/>for method?}
  RoleCheck -- yes --> Invoke[Run method]
  RoleCheck -- no --> Reject[403 / FORBIDDEN]
```

Việc bỏ qua xác thực trên Unix socket là **có chủ đích**: quyền tệp `0o600`
có nghĩa là chỉ UID của daemon mới có thể mở nó. Nếu hệ điều hành tin tưởng cho phép
bạn ghi vào socket, daemon sẽ tin tưởng yêu cầu đó. TCP và HTTP
luôn yêu cầu JWT.

## Daemon client — `daemon-client.ts` {#daemon-client--daemon-clientts}

API vận hành (operator API) cung cấp local client có kiểu dữ liệu đầy đủ thông qua
`@omnitron-dev/omnitron/operations`. Client này kết nối tới Unix socket của daemon
owner và có cùng thẩm quyền với CLI cục bộ. Hãy giữ nó trên máy chủ vận hành
(operator host), không đưa vào mã chạy trên trình duyệt.

```typescript
import { createDaemonClient } from '@omnitron-dev/omnitron/operations';

const client = createDaemonClient();
try {
  await client.ping();
  await client.startApp({ name: 'api' });
  const metrics = await client.getMetrics({ name: 'api' });
  console.log(metrics);
} finally {
  await client.disconnect();
}
```

Local client và fleet TCP client dùng chung cơ chế quản lý vòng đời kết nối. Các
lời gọi đồng thời chia sẻ cùng một lần thử kết nối; các handle dịch vụ được giữ
lại sẽ tự động kết nối lại sau khi thay thế backend. Quá trình kết nối, kiểm tra
khả năng truy cập (reachability) và đóng kết nối (teardown) đều có giới hạn thời
gian riêng biệt. Một phản hồi đang truyền bị mất sẽ từ chối (reject) lời gọi mà
không phát lại (replay). `@omnitron-dev/omnitron/operations` cũng export
`LONG_REQUEST_TIMEOUT`, `assertExecutionCapabilities`, `PLATFORM_PROBE`,
`parsePlatformProbe`, `planProvisioning`, `summariseProvisioning` và
`compileCustomRoutes` phục vụ tự động hóa host và kiểm tra năng lực. Xem
[các RPC client sống lâu](./backend-handoff.md#long-lived-rpc-clients) trước khi
nâng cấp một ứng dụng có giữ lại client qua các lần thay thế backend.

## Tự động khởi động lại và backoff {#auto-restart-and-backoff}

Các ứng dụng kế thừa cấu hình `supervision` của hệ sinh thái. Để ghi đè cấu hình
này cho một ứng dụng cụ thể, hãy dùng `apps[].restartPolicy`. Theo mặc định, tối
đa năm lần tự động khởi động lại có thể bắt đầu trong một cửa sổ trượt 60 giây.
Lần thử lại đầu tiên đợi 1 giây. Các lần thử lại tiếp theo trong cùng cửa sổ sử
dụng exponential backoff tối đa lên đến 30 giây. Đặt `maxRestarts: 0` hoặc
`enabled: false` trong restart policy của ứng dụng để tắt cơ chế tự động thử lại.

Nếu một script kiểu classic dùng hết số lần thử lại và tiếp tục thất bại, owner sẽ
đánh dấu nó là `crashed`, phát sự kiện `app:escalated` và đợi mười phút trước khi
thử lại với hạn mức mới. Đối với các tiến trình con do Titan giám sát, việc cạn
kiệt hạn mức sẽ chấm dứt quá trình tự động khôi phục của tiến trình con đó. Lỗi ở
một tiến trình con trọng yếu sẽ được báo lên supervisor của nó.

Sử dụng `omnitron stop <app>` trong thời gian backoff hoặc cool-down để hủy lần
khởi chạy đang chờ. Ứng dụng sẽ duy trì trạng thái dừng cho đến khi có yêu cầu
khởi động mới. Khi đã sẵn sàng, hãy chạy `omnitron start <app>`. Đối với một
stack đang dừng, hãy dùng `omnitron stack start <project> <stack>` để khôi phục
đồng thời các ứng dụng trong stack đó.

## Các kịch bản lỗi {#failure-scenarios}

| Kịch bản                                              | Hành động của daemon                                              |
| ----------------------------------------------------- | ----------------------------------------------------------------- |
| Ứng dụng classic thoát trong quá trình dừng theo yêu cầu | Đánh dấu ứng dụng đã dừng (stopped)                               |
| Ứng dụng classic thoát bất ngờ                        | Ghi nhận sự kiện thoát và áp dụng restart policy đã cấu hình      |
| Tiến trình con bị treo (không có heartbeat)           | Kiểm tra sức khỏe (health probe) thất bại; khởi động lại sau khoảng thời gian ân hạn (grace period) |
| Chính daemon gặp sự cố (crash)                        | systemd / launchd tự khởi động lại daemon; trạng thái SQLite đã lưu được nạp lại |
| PID trong lock-file vẫn còn sống nhưng daemon bị treo | `omnitron kill` ép buộc xóa bỏ khóa                               |
| Hai lệnh `omnitron up` chạy tranh chấp nhau           | Lệnh thứ hai không giành được khóa PID; thoát và báo lỗi          |
| Lỗi lưu trữ khi ghi bền vững trạng thái               | Ghi log ở mức error; trạng thái trong bộ nhớ vẫn tiếp tục hoạt động; thử lại ở lần đồng bộ (flush) tiếp theo |
| Đầy ổ đĩa                                             | Quá trình lưu trạng thái và ghi log báo lỗi rõ ràng               |
| Phân tách cụm (cluster.enabled)                       | Controller bị phân tách sẽ mất quyền lease PostgreSQL và hạ cấp xuống follower; các worker từ chối các thao tác không có fencing hoặc có epoch đã cũ (xem [Chuyển đổi dự phòng cụm](./cluster.md#connectivity-loss-and-database-failover)) |

## Sổ tay vận hành {#operating-runbook}

| Mục tiêu                                      | Lệnh                                                                                     |
| --------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Daemon có đang hoạt động không?               | `omnitron ping`                                                                          |
| Hiện tại có gì đang chạy?                     | `omnitron status` / `omnitron --json status`                                             |
| Tắt cưỡng bức                                 | `omnitron down` (tuần tự) hoặc `omnitron kill` (cưỡng bức)                               |
| Áp dụng chính sách khởi động daemon đã thay đổi | Chuẩn bị và rà soát quy trình [thay thế backend](./backend-handoff.md), hoặc lên lịch khởi động lại |
| Xem tiến trình đang giữ khóa                  | `cat ~/.omnitron/daemon.pid`                                                             |
| Kiểm tra trạng thái thay thế/khôi phục        | `omnitron backend status`                                                                |

Không xóa `daemon-state.db` để đặt lại một tiến trình: tệp này lưu trữ thông tin
đăng ký dự án và node, kho bí mật được mã hóa (`state_kv`), ý định thực thi
(execution intent) và chỉ mục sao lưu (mọi tệp `secrets.enc` cũ đều được nhập vào
`daemon-state.db` và xóa bỏ ngay trong lần tải đầu tiên). Chỉ khôi phục các kho
dữ liệu này từ bản sao lưu đã được xác minh kèm theo kế hoạch xử lý mất mát dữ
liệu và rollback đã được rà soát. Hãy sử dụng các lệnh quản lý vòng đời ứng dụng
và stack thông thường để thay đổi tiến trình.

## Những điều cần tránh (Anti-patterns) {#anti-patterns}

- **Chỉnh sửa thủ công cơ sở dữ liệu trạng thái của daemon.** Trạng thái được
  lưu bền vững nằm trong cơ sở dữ liệu SQLite (`~/.omnitron/data/daemon-state.db`),
  không phải là một tệp JSON để chỉnh sửa bằng tay. Lược đồ (schema) có thể thay
  đổi theo thời gian; việc can thiệp trực tiếp có nguy cơ làm hỏng lần khởi động
  lại tiếp theo. Hãy ưu tiên sử dụng CLI để thực hiện các thay đổi trạng thái.
- **Chạy hai daemon trên cùng một thư mục `~/.omnitron/`.** Chúng sẽ tranh chấp
  tệp khóa với nhau. Nếu chạy nhiều daemon, mỗi daemon cần có một thư mục home
  riêng.
- **Mở cổng TCP mà không có khóa bí mật JWT.** Bất kỳ ai kết nối được tới cổng
  này tối thiểu đều có thể xem thông tin, và thậm chí vận hành hoặc quản trị với
  các vai trò mặc định. Hãy cấu hình xác thực trước khi mở cổng `9700`.
- **Xem `kill` như một thao tác thường nhật.** Việc tắt cưỡng bức (force-kill)
  bỏ qua quy trình tắt tuần tự — các log đang chờ ghi có thể bị mất, các tiến
  trình con có thể bị chuyển quyền cha về init. Hãy sử dụng `down` trước.
- **Xóa tệp khóa trong khi daemon đang chạy.** Điều này gây ra trạng thái không
  nhất quán, khiến hai daemon có thể cùng khởi động sau đó.

## Cập nhật source runtime {#updating-a-source-runtime}

Ở chế độ coupled, daemon trực tiếp giám sát các tiến trình ứng dụng. Việc thay
thế nó đòi hỏi một khoảng thời gian bảo trì có kiểm soát. Ngược lại, một resident
owner có thể giữ cho các ứng dụng tiếp tục chạy xuyên suốt quá trình cập nhật
backend. Hãy kiểm tra chế độ thực thi được báo cáo trước khi chọn
[quy trình bàn giao](./backend-handoff.md).

1. Ghi nhận bản build đang hoạt động, các stack đang bật, trạng thái ứng dụng và
   ID tiến trình trên các node từ xa. Lưu lại cấu hình daemon, cơ sở dữ liệu tài
   khoản, project registry, các dependency của runtime và bản build cần thiết
   cho việc rollback. Bảo toàn các phân vùng dữ liệu bền vững (persistent data
   volumes) và các đăng ký thử nghiệm (experiment registrations) hiện có.
2. Build và kiểm định riêng biệt phiên bản đích. Sử dụng đúng phiên bản
   `packageManager` của repository và kiểm thử các native dependency bằng chính
   tệp thực thi Node mà dịch vụ đã cài đặt sử dụng. Giữ trình quản lý gói ở một
   đường dẫn cố định mà dịch vụ đó có thể truy cập được.
3. Gỡ tải (unload) supervisor của hệ điều hành trước khi thay thế một thư mục
   checkout đang được theo dõi. Chờ các tiến trình ứng dụng thuộc quyền sở hữu
   dừng hẳn. Fast-forward các bản sao làm việc sạch (clean working copies) và
   cài đặt từ các lockfile đã xác minh; giữ nguyên các nhánh khác và cấu hình
   cục bộ.
4. Cài đặt adapter của từng ứng dụng nguồn và Titan từ frozen lockfile của nó.
   Chúng phải phân giải về cùng một gói Titan vật lý duy nhất. Daemon có thể sử
   dụng SDK riêng của nó. Kiểm tra năng lực của owner đang hoạt động khi nâng cấp
   từ một bản cài đặt cũ hơn. Các bản triển khai đã phát hành sử dụng các
   framework artifact đã được ghim phiên bản.
5. Build daemon và Console từ cùng một phiên bản (revision), sau đó khôi phục cơ
   chế giám sát của hệ điều hành. Đối chiếu từng stack đang bật và các tiến trình
   con của nó với dữ liệu chuẩn (baseline) đã lưu. Việc daemon phản hồi không
   đồng nghĩa với việc các ứng dụng của nó đã khởi động xong.
6. Tải lại Console và xác minh [kiểm soát truy cập](./access.md),
   [danh tính SSH host và các phiên làm việc](./terminal.md), tình trạng sức khỏe
   ứng dụng cũng như nhật ký kiểm tra (audit records). Xác nhận các tiến trình
   trên node từ xa không bị thay đổi đối với một lần nâng cấp cục bộ.

Giữ nguyên vẹn các manifest thử nghiệm bất biến (immutable experiment manifests)
khi cây gói được ghi nhận của chúng không khả dụng. Hãy khôi phục môi trường gốc
hoặc tạo một thử nghiệm được đăng ký riêng biệt; việc thay đổi các mã băm cũ sẽ
làm mất tính tái lập của thử nghiệm đó.


### Bàn giao thực thi: ranh giới kiến trúc {#execution-handoff-architecture-boundary}

Ở chế độ coupled, control daemon sở hữu các supervisor của Titan PM, các kênh
IPC fork, các worker thread và cơ chế định tuyến ứng dụng. Các fork worker sẽ tự
kết thúc khi tiến trình cha ngắt kết nối; bộ giám sát tiến trình cha kết thúc
(parent-death watchdog) và tiến trình dọn dẹp khi khởi động nguội (cold-start
janitor) thực thi quyền sở hữu đó. Việc chỉ đơn thuần vô hiệu hóa `stopAll` hoặc
tái sử dụng các PID sẽ làm mất các worker chạy cùng tiến trình hoặc tạo ra các
tiến trình không được quản lý.

Ở chế độ resident, một execution owner được giám sát độc lập sử dụng Titan PM
để quản lý các tiến trình ứng dụng, luồng (threads), chính sách khởi động lại,
thu thập log, số liệu đo lường (metrics) và sổ đăng ký tiến trình con (child
registry) xuyên suốt các lần thay thế backend. Omnitron giữ lại quyền điều phối
dự án và RBAC, giao tiếp thông qua Netron RPC cục bộ có xác thực. Một socket
riêng tư và một danh tính host bền vững phải được xác minh trước khi controller
có thể gắn kết (attach); chỉ riêng sự tồn tại của PID không phải là bằng chứng
nhận dạng.

Việc chuyển giao quyền sở hữu đòi hỏi một fencing epoch tăng đơn điệu và chỉ một
writer hoạt động tại một thời điểm. Hãy chuẩn bị controller mới, đối soát cấu
hình mong muốn của nó với sổ đăng ký thực tế của host, sau đó chuyển giao writer
lease một cách nguyên tử (atomically). Các lệnh mang theo epoch và định danh thao
tác; host sẽ từ chối các writer cũ và loại bỏ trùng lặp các lần thử lại. Khi
controller gặp sự cố, các tác vụ hiện có vẫn tiếp tục được giám sát, trong khi
các thay đổi mới bị dừng lại cho đến khi quyền hạn và quyền sở hữu được xác minh
lại. Dữ liệu telemetry có một bộ đệm giới hạn có thể quan sát được và sẽ tiếp tục
truyền kèm theo xác nhận (acknowledgements) thay vì bị mất âm thầm.

Sử dụng [quy trình bàn giao backend](./backend-handoff.md) để kiểm tra năng lực,
chuẩn bị phiên bản ứng viên, chuyển đổi controller và xác minh khả năng
rollback. Việc chuyển đổi các worker đang chạy ở chế độ coupled cần một lần khởi
động lại có kiểm soát; chỉ những worker đã thuộc quyền sở hữu của execution host
mới có thể tồn tại qua các lần cập nhật control daemon sau đó. Các runtime ứng
dụng bất biến và các đăng ký thử nghiệm phải được tách biệt khỏi quá trình nâng
cấp controller.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — vị trí của daemon trong bức tranh tổng thể
- [Trình điều phối (Orchestrator)](./orchestrator.md) — thành phần mà daemon bàn giao ứng dụng tới
- [Tham chiếu dịch vụ](./services-reference.md) — toàn bộ 35 dịch vụ RPC của daemon (36 nếu tính cả `Health` được import, cùng với `OmnitronPreservedDataOwner` cục bộ trên host)
- [CLI](./cli.md) — mọi lệnh giao tiếp với daemon này
