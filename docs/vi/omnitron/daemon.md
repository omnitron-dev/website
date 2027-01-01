---
sidebar_position: 4
id: "vi/omnitron/daemon"
slug: "/vi/docs/omnitron/daemon"
title: "Tiến trình nền (Daemon)"
description: "Bộ giám sát chạy dài hạn — vòng đời, trạng thái và giao diện RPC."
locale: "vi"
canonicalId: "omnitron/daemon"
canonicalSha256: "3668e8ff6a657443"
---

# Tiến trình nền (Daemon) {#daemon}

Backend phục vụ CLI, Console và mesh. Ở chế độ gắn kết (coupled mode) mặc định,
nó cũng sở hữu các tiến trình ứng dụng. Cơ chế thực thi thường trú tùy chọn giữ
các tiến trình đó trong một thực thể sở hữu tách biệt để có thể thay thế backend
mà không cần khởi động lại chúng. Xem [thay thế backend](./backend-handoff.md)
để biết về cửa sổ bảo trì ban đầu, các môi trường được hỗ trợ, kiểm định
artifact và phục hồi.

Vòng đời dưới đây mô tả chế độ gắn kết. Ở chế độ thường trú, việc ngừng hoạt
động của backend vẫn giữ nguyên thực thể sở hữu; lệnh tắt tường minh vẫn dừng
các ứng dụng.

Đã đối chiếu với `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — lớp daemon chính
- `daemon.rpc-service.ts` — dịch vụ hướng Netron
- `daemon.module.ts` — đấu nối module Titan
- `daemon-client.ts` — client RPC có kiểu tĩnh (được CLI sử dụng)
- `daemon-entry.ts` — điểm vào độc lập
- `daemon-scheduler.ts` — bộ lập lịch tác vụ định kỳ
- `pid-manager.ts` — khóa tệp PID + quét kiểm tra trạng thái sống
- `daemon-state-store.service.ts` — lưu trữ trạng thái SQLite có giao dịch
- `state-store.ts` — ảnh chụp ứng dụng và ý định thực thi
- `execution-owner.ts` — thực thể sở hữu ứng dụng độc lập
- `backend-supervisor.ts` — bộ giám hộ backend
- `backend-upgrade.ts` — bàn giao backend đã được kiểm định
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

## Khởi động và chẩn đoán node {#startup-and-node-diagnostics}

Node master chuẩn bị cơ sở dữ liệu control-plane của nó trước khi Titan khởi
tạo sẵn các provider. CLI chạy trực tiếp, CLI chạy tách nền và giám sát gốc
dùng chung luồng này. Biến `OMNITRON_DATABASE_URL` khi được cấu hình sẽ sử dụng
cơ sở dữ liệu được cung cấp mà không tạo container PostgreSQL cục bộ. Cờ
`--no-infra` bỏ qua việc cấp phát Docker, nhưng vẫn khởi tạo schema của master
thông qua trình chạy migration Kysera dùng chung. Node slave giữ vòng đời SQLite
riêng và không kết nối tới PostgreSQL.

Trong quá trình bàn giao backend, giai đoạn này chỉ xác minh tính tương thích
của schema; nó không cấp phát hay thực hiện migration. Các lỗi cơ sở dữ liệu
hoặc migration sẽ dừng quá trình khởi động trước khi tiếp quản thực thể sở hữu
thường trú hoặc công bố các listener, đồng thời lưu giữ nguyên nhân cụ thể
trong bản chẩn đoán khởi động. Hãy chuẩn bị các thay đổi schema trước khi thay
thế backend.

`omnitron up` khởi chạy một daemon tách nền và giải phóng cả tham chiếu tiến
trình con lẫn tham chiếu event-loop IPC. CLI sẽ thoát sau các bước kiểm tra tính
sẵn sàng trong khi daemon tiếp tục chạy. Luồng stderr khi khởi động được ghi
nối vào nhật ký khởi động do lệnh báo cáo, bao gồm cả các lỗi xảy ra trước khi
RPC khả dụng.

Nodes API cung cấp `getNodeDaemonStatus`, `getNodeDaemonHealth` và
`getNodeDaemonMetrics` cho mọi node đã đăng ký. Các yêu cầu cục bộ sử dụng cùng
bộ đọc daemon trực tiếp như CLI; các yêu cầu từ xa sử dụng mesh đã xác thực.
`reachable: false` bao gồm lý do lỗi và không có dữ liệu phản hồi. Đây không
phải là kết luận về tình trạng sức khỏe, và lỗi từ xa không bao giờ quay về
dùng dữ liệu của node cục bộ.

### Tắt tiến trình trong lúc khởi động {#shutdown-during-startup}

Daemon đăng ký tác vụ dọn dẹp trước khi Titan cài đặt các trình xử lý tín hiệu
của nó. Nếu `SIGTERM` hoặc `SIGINT` đến trong lúc khởi động, nó sẽ ngừng bắt
đầu các pha khởi động mới và các stack đang bật. Tác vụ tắt đầu tiên của Titan
chờ thao tác khởi động hiện tại và mọi tiến trình health-monitor đang được sinh
ra hoặc khởi động lại hoàn tất trước khi bước dọn dẹp đóng tài nguyên của chúng.
Thời hạn tắt hiện có của Titan vẫn được áp dụng: một thao tác không thể kết thúc
kịp sẽ được báo cáo là lỗi tắt tiến trình, chứ không phải dọn dẹp thành công.

Quá trình khởi động bị ngắt không phát thông báo `daemon.started` hay trạng thái
sẵn sàng của backend thay thế. Bản chẩn đoán khởi động vẫn là lỗi nếu có một
thao tác thực tế bị thất bại trong khi chờ tắt. Các ứng dụng của thực thể sở
hữu thường trú vẫn tiếp tục chạy khi chỉ backend của nó kết thúc; lệnh
`omnitron down` tường minh vẫn yêu cầu tắt các ứng dụng. Bộ giám sát event-loop
và trình xử lý tín hiệu nạp lại được giải phóng cùng với backend.

## Trình quản lý PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Sở hữu tệp khóa daemon `~/.omnitron/daemon.pid`. Trách nhiệm:

- **Chiếm giữ** khi khởi động: ghi `process.pid` vào tệp bằng thao tác mở độc
  quyền. Nếu tệp đã tồn tại và PID bên trong vẫn còn sống, hủy bỏ.
- **Xác minh chữ ký.** Tệp PID ghi lại `${process.pid}\n${process.argv[1]}\n`
  (PID kèm đường dẫn script điểm vào, `PidManager.currentSignature()`). Trước
  khi gửi tín hiệu tới một tiến trình đang chạy (`SIGTERM`/`SIGKILL`),
  `PidManager` xác minh thời gian tồn tại thực tế của tiến trình trong hệ điều
  hành (`readProcessLifetime(pid)`) để không bao giờ gửi nhầm tín hiệu tới một
  PID đã được tái sử dụng.
- **Dọn dẹp tệp cũ theo yêu cầu.** `cleanupStale(socketPath)` kiểm tra trạng
  thái sống và khả năng kết nối tới socket khi được gọi (chẳng hạn trong lúc
  chạy `omnitron up` và `awaitExit`), đồng thời thu hồi khóa nếu tiến trình giữ
  khóa trước đó bị sập mà chưa giải phóng.
- **Giải phóng** khi nhận `SIGTERM` / `SIGINT` / thoát bình thường.

Khi `omnitron up` báo "daemon already running", đây chính là bước kiểm tra đã
được kích hoạt.

## Kho lưu trữ trạng thái — `state-store.ts` {#state-store--state-storets}

Lưu bền vững ý định của daemon vào một dòng khóa/giá trị **trên nền SQLite**
(`DaemonStateStore`, khóa `state_kv` là `orchestrator:persisted-state`) nằm cùng
vị trí với các bề mặt trạng thái khác của daemon (khóa PID, sổ đăng ký dự án,
sổ đăng ký node, chỉ mục sao lưu). Các giao dịch chế độ WAL của SQLite loại bỏ
rủi ro ghi dở dang mà công thức JSON `fsync` + đổi tên nguyên tử trước đây phải
phòng ngừa. Các thao tác ghi được tuần tự hóa thông qua một chuỗi promise nội bộ
để các lời gọi `save()` liên tiếp không bao giờ xen kẽ vào nhau; bên gọi sử
dụng một API đồng bộ còn thao tác ghi thực tế được chờ hoàn tất ở chế độ nền.

Mỗi mục ứng dụng được lưu ghi lại `name`, `pid`, `status`, `mode` (`classic` |
`bootstrap`), `startedAt`, `restarts` và `port`:

| Chế độ      | Khi nào                                                          | Bố cục                                                         |
| ----------- | ---------------------------------------------------------------- | -------------------------------------------------------------- |
| `classic`   | Ứng dụng được khởi chạy qua trình khởi chạy classic (fork đơn lẻ) | Một PID + trạng thái cho mỗi ứng dụng                          |
| `bootstrap` | Ứng dụng được khởi chạy qua bộ giám sát PM (theo từng tiến trình) | PID + trạng thái theo từng tiến trình, ứng dụng cha tổng hợp lại |

**Di chuyển dữ liệu cũ.** Trong lần khởi động đầu tiên của mã nguồn dùng SQLite,
nếu tệp `~/.omnitron/state.json` cũ tồn tại, nó sẽ được đọc một lần, chuyển vào
dòng SQLite và bị xóa. Sau đó tệp JSON này sẽ không bao giờ xuất hiện lại.

Trạng thái được lưu lại sau mỗi lần chuyển đổi trạng thái (khởi động, dừng,
sập, khởi động lại). Ngay cả khi bản thân daemon bị sập, dòng dữ liệu vẫn ở
trạng thái nhất quán — ở lần khởi động tiếp theo, daemon sẽ khôi phục trạng thái
và khởi chạy lại những gì đang chạy trước đó.

### Quyền tệp và khóa SQLite {#file-permissions-and-sqlite-locks}

Trạng thái, chứng chỉ phục hồi và nhật ký log sử dụng các thư mục (`0700`) và
tệp (`0600`) chỉ dành cho chủ sở hữu trên các hệ thống POSIX. Việc kiểm tra
quyền trên một cơ sở dữ liệu SQLite đang mở chỉ kiểm tra metadata mà không mở
hoặc đóng thêm bộ mô tả tệp nào khác. Việc đóng bất kỳ bộ mô tả nào trỏ tới cùng
một inode đều có thể hủy bỏ các khóa SQLite của tiến trình, kể cả khi bộ mô tả
đó chỉ được mở để thắt chặt quyền truy cập
([hướng dẫn khóa của SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Nếu quyền hiện có cần được sửa chữa, Omnitron thực hiện thao tác không đi theo
liên kết tượng trưng và có kiểm tra chủ sở hữu trong một tiến trình Node ngắn
hạn tách biệt rồi xác minh kết quả. Các cơ sở dữ liệu vốn đã riêng tư không cần
tiến trình con. Liên kết tượng trưng và các liên kết cứng bổ sung đều bị từ
chối. Cơ chế bảo vệ tương đương trên Windows phụ thuộc vào ACL của hệ điều
hành; các chế độ POSIX không thiết lập quyền kiểm soát truy cập trên Windows.

Hãy sử dụng API sao lưu trực tuyến của SQLite cho các cơ sở dữ liệu đang hoạt
động. Không sao chép, thay thế hoặc xóa các tệp WAL/SHM của cơ sở dữ liệu đang
chạy. Một trạng thái phục hồi chỉ lưu trong bộ nhớ không phải là bằng chứng đủ
để kích hoạt: các chuyển đổi schema đòi hỏi một chứng chỉ hiện hành, có thể đọc
bền vững, xác định rõ backend và thực thể sở hữu đang chạy. Lệnh
`pnpm --filter @omnitron-dev/omnitron test:private-storage` kiểm tra tính loại
trừ ghi xuyên tiến trình, các tiến trình đọc lặp lại, khả năng hiển thị dữ liệu
đã commit và quyền tệp đối chiếu với runtime đã biên dịch; bản dựng CI chạy kiểm
tra này trước khi chấp nhận các thay đổi.

## Bộ lập lịch daemon — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Một tập hợp nhỏ các tác vụ định kỳ được đăng ký với `titan-scheduler` và gắn
liền với vòng đời của daemon. `registerDaemonJobs()` đấu nối:

| Tác vụ               | Tần suất                                               | Ghi chú                                                                     |
| -------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (mặc định 5 giây)        | Thăm dò trạng thái ứng dụng, ghi nhận qua `titan-metrics`                   |
| `log-rotation`       | 60 giây                                                | `LogManager.checkRotation`                                                  |
| `session-cleanup`    | 5 phút                                                 | Chỉ chạy trên master (yêu cầu dịch vụ auth / PG)                            |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (mặc định 15 giây)   | Master và slave (chạy ngay khi tiếp nhận, sau đó theo `healthCheckInterval`) |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (mặc định 15 giây)   | Chỉ chạy trên master (yêu cầu PG)                                           |

Các tác vụ chỉ dành cho master được bỏ qua trên cấu hình một node độc lập nơi
các dịch vụ auth / alert / fleet không được đấu nối.

## Cấu hình daemon {#daemon-configuration}

Cấu hình riêng của daemon (không phải cấu hình dự án hay hệ sinh thái) nằm trong đối tượng `DEFAULT_DAEMON_CONFIG` — hầu hết người vận hành không bao giờ động tới nó. Các giá trị:

| Trường                               | Mặc định                                        |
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
| `secrets.provider`                   | `file` (kho lưu trữ trực tiếp trong SQLite `daemon-state.db`) |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (đường dẫn nhập dữ liệu cũ) |
| `healthMonitor.intervalMs`           | `60 000` (1 lần/phút)                           |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (lịch sử uptime)                           |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 giờ mỗi đoạn thanh trạng thái) |

Ghi đè thông qua các cờ CLI trên `omnitron up` hoặc qua tệp cấu hình daemon (nâng cao — không thuộc cấu hình hệ sinh thái của dự án).

### Giới hạn yêu cầu Console {#console-request-limits}

Daemon dùng chung một bộ giới hạn Netron cho cả HTTP và WebSocket. Cấu hình `requestRateLimit` trong phần cài đặt của daemon. Giá trị mặc định là 3.000 yêu cầu mỗi client và tổng cộng 6.000 yêu cầu trong khung thời gian 60 giây. Việc chuyển đổi giao thức truyền tải hoặc mở tab khác đều tiêu thụ chung hạn mức này. Cài đặt `httpRateLimit` cũ áp dụng cho cả hai listener. Nếu tồn tại cả hai cài đặt, `requestRateLimit` sẽ được ưu tiên.

Cổng Console ghi đè `X-Forwarded-For` và `X-Real-IP` trên cả HTTP và WebSocket. Với mặc định `trustProxy: false`, các client đứng sau cùng một proxy sẽ dùng chung hạn mức theo địa chỉ socket của proxy đó. Chỉ đặt `trustProxy: true` khi quyền truy cập vào các listener thượng nguồn được giới hạn cho proxy đáng tin cậy đó. Unix socket quản trị cục bộ có ranh giới truy cập riêng ở cấp hệ điều hành. [Hạn mức yêu cầu Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Bề mặt RPC — dịch vụ `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Daemon đăng ký `@Service({ name: 'OmnitronDaemon' })` trên bus Netron. Đã xác minh từ [`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Daemon kiểm tra các vai trò sau cho mỗi yêu cầu.

| Vai trò                | Thành viên                                           | Phương thức                                                             |
| ---------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------- |
| Đọc control-plane      | `viewer`, `operator`, `admin`, `service_role` đã xác thực | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Vận hành control-plane | `operator`, `admin`, `service_role` đã xác thực      | `getEnv` (giá trị đã che), `attestApplicationOwner`                     |
| `operator`             | `operator`, `admin`                                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`                | Chỉ `admin`                                          | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv`    |
| ẩn danh (anonymous)    | bất kỳ ai có quyền truy cập socket                   | `ping` (allowAnonymous)                                                 |

### Các phương thức, phân theo mục đích {#methods-by-intent}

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
| `scale({ name, process, instances })`                           | `ProcessInfoDto`                 |

`scale` yêu cầu một tiến trình pool đã khai báo tường minh và một số nguyên an toàn dương. Phương thức trả về `ProcessInfoDto` hiện có; hãy đọc `processes` để xem `instances` thực tế được ghi nhận và `declaredInstances` không đổi của pool đã chọn. Việc thay đổi quy mô có hiệu lực cho đến khi khởi động lại và vẫn giữ nguyên tính năng tự động điều chỉnh quy mô. Owner áp đặt các giới hạn đã cấu hình của pool và phải công bố `processPoolResize@1`; một owner phiên bản cũ hơn sẽ từ chối trước khi thực hiện thay đổi. Khả năng tùy chọn này không ngăn cản việc cập nhật backend khi owner vẫn giữ nguyên.

`restartAfterChange` là thao tác làm mới mã nguồn tự động được sử dụng bởi chế độ watch của SDK. Cung cấp tên ứng dụng chuẩn, thế hệ (generation) và phiên bản khai báo (declaration revision) ghi nhận từ `getWatchStatus()`. Execution owner phải công bố `sourceRefresh@1`; nó sẽ từ chối các liên kết lỗi thời, chế độ theo dõi đang tắt và các ứng dụng ghim bản phát hành (pinned release) trước khi khởi động lại. Phản hồi là biên nhận `SourceRefreshReceipt` chính xác của owner: `{ process, source }`. `process` xác nhận một thế hệ trực tuyến mới; `source` mang cùng thế hệ đó kèm theo `name`, `directory` và `definitionRevision`. Không được dùng thao tác đọc danh mục (inventory) sau đó để thay thế cho xác nhận này. Chỉ riêng việc build thành công không chứng minh rằng ứng dụng đã nạp bản build đó. Các kiểm tra sức khỏe ứng dụng vẫn tách biệt với biên nhận làm mới.

#### Kiểm tra (`viewer`) {#inspection-viewer}

| Phương thức                                                     | Giá trị trả về                   |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto` (các mục theo từng ứng dụng có thể kèm `observedAt`) |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Bằng chứng artifact đã cài đặt theo từng ứng dụng |
| `getDependencyGraph({ name })`                                  | Đối tượng đồ thị                 |
| `inspectSourceWatch({ name })`                                  | Thông tin quan sát mã nguồn hiện tại của ứng dụng và biên nhận gần nhất từ owner |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Kiểm tra owner và môi trường {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` trả về dấu build sạch (clean build stamp) của owner được quan sát. Node sẽ kiểm tra lease của controller đang hoạt động. Đối với owner kiểu cũ, nó xác minh tiến trình được giám sát và runtime đã niêm phong trước khi kiểm tra lại lease. Việc thăm dò trạng thái thông thường không quét đĩa. Xem [tiếp nhận bản phát hành ứng dụng](./releases.md#build-and-inspect).

`getEnv({ name })` trả về các giá trị biến môi trường đã được che giấu. `revealEnv({ name })` yêu cầu quyền quản trị viên và chỉ trả về các giá trị rõ ràng sau khi cơ sở dữ liệu kiểm toán (audit database) xác nhận đã ghi lại thao tác. Một node không có bộ lưu trữ kiểm toán vẫn có thể trả về các giá trị đã che giấu.

#### Điều khiển theo dõi (`operator`) {#watch-control-operator}

| Phương thức                                                     | Giá trị trả về                   |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch`                                            | Tạm giữ việc quan sát cho một ứng dụng và trả về biên nhận của nó |
| `resumeSourceWatch`                                             | Khôi phục đăng ký được xác định bởi biên nhận đó |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Quản trị (`admin`) {#admin-admin}

| Phương thức                                                     | Giá trị trả về                   |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Nhịp tim (ẩn danh) {#heartbeat-anonymous}

| Phương thức                                                     | Giá trị trả về                   |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### Cơ chế định tuyến RPC (`admin`) {#rpc-plumbing-admin}

| Phương thức                                                     | Giá trị trả về                   |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (bất kỳ giá trị nào phương thức được gọi trả về) |

`exec` là nơi mà lệnh `omnitron exec api users findById u_42` đi qua. Phương thức này **yêu cầu quyền admin** — việc gọi các phương thức tùy ý trên một ứng dụng được quản lý là một thao tác đặc quyền.

## Luồng xác thực {#auth-flow}

Quá trình xác thực được tách biệt có chủ đích giữa các giao thức truyền tải:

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

Việc bỏ qua xác thực trên Unix socket là **có chủ đích**: quyền tệp `0o600` đồng nghĩa chỉ UID của daemon mới có thể mở nó. Nếu hệ điều hành tin cậy cho phép bạn ghi vào socket, daemon cũng tin cậy yêu cầu đó. TCP và HTTP luôn yêu cầu JWT.

## Client của daemon — `daemon-client.ts` {#daemon-client--daemon-clientts}

API vận hành cung cấp local client có kiểu dữ liệu tường minh thông qua
`@omnitron-dev/omnitron/operations`. Client này kết nối tới Unix socket của tiến trình sở hữu daemon
và có cùng thẩm quyền như CLI cục bộ. Hãy giữ nó trên máy chủ vận hành,
không đưa vào mã nguồn trình duyệt.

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

Các TCP client cục bộ và cấp fleet dùng chung cơ chế quản lý vòng đời kết nối. Các lời gọi
đồng thời dùng chung một lần thử kết nối; các handle dịch vụ được giữ lại sẽ tự kết nối lại sau khi
thay thế backend. Các bước kết nối, kiểm tra khả năng truy cập và ngắt kết nối có các giới hạn riêng biệt.
Một phản hồi bị mất khi đang truyền sẽ từ chối lời gọi mà không phát lại (replay).
`@omnitron-dev/omnitron/operations` cũng export `LONG_REQUEST_TIMEOUT`,
`assertExecutionCapabilities`, `PLATFORM_PROBE`, `parsePlatformProbe`,
`planProvisioning`, `summariseProvisioning`, `compileCustomRoutes` và
`verifyLocalAssets` (`LocalAssetProof`) phục vụ tự động hóa máy chủ,
xác minh tài nguyên tĩnh và kiểm tra năng lực thực thi. Xem thêm
[các RPC client sống lâu](./backend-handoff.md#long-lived-rpc-clients) trước khi
nâng cấp một ứng dụng có giữ lại client qua các lần thay thế backend.

## Tự động khởi động lại và backoff {#auto-restart-and-backoff}

Các ứng dụng kế thừa cấu hình `supervision` của ecosystem. Có thể ghi đè cấu hình này cho
một ứng dụng bằng `apps[].restartPolicy`. Theo mặc định, tối đa năm lần tự động khởi động lại
có thể được thực hiện trong khung thời gian trượt 60 giây. Lần thử lại đầu tiên đợi 1 giây. Các lần
thử lại sau trong cùng khung thời gian sử dụng exponential backoff tối đa lên đến 30 giây.
Đặt `maxRestarts: 0` hoặc `enabled: false` trong chính sách khởi động lại của ứng dụng để
tắt cơ chế tự động thử lại.

Nếu một script cổ điển dùng hết số lần thử lại và vẫn tiếp tục lỗi, tiến trình sở hữu sẽ đánh dấu nó là
`crashed`, phát sự kiện `app:escalated` và đợi mười phút trước khi thử lại
với hạn mức mới. Đối với các tiến trình con do Titan giám sát, việc dùng hết hạn mức
sẽ chấm dứt quá trình tự động khôi phục của tiến trình con đó. Lỗi ở một tiến trình con trọng yếu sẽ được báo cáo leo thang
lên supervisor của nó.

Dùng `omnitron stop <app>` trong lúc backoff hoặc thời gian chờ nguội (cool-down) để hủy lượt
khởi chạy đang chờ. Ứng dụng sẽ giữ nguyên trạng thái dừng cho đến khi có yêu cầu khởi động mới. Khi sẵn sàng, chạy
`omnitron start <app>`. Đối với một stack đã dừng, dùng
`omnitron stack start <project> <stack>` để khôi phục đồng loạt các ứng dụng trong stack.

## Các kịch bản sự cố {#failure-scenarios}

| Kịch bản | Hành động của daemon |
| ----------------------------------------- | ----------------------------------------------------------------- |
| Ứng dụng cổ điển thoát trong khi có yêu cầu dừng | Đánh dấu ứng dụng đã dừng |
| Ứng dụng cổ điển thoát bất ngờ | Ghi nhận sự kiện thoát và áp dụng chính sách khởi động lại đã cấu hình |
| Tiến trình con bị treo (không có heartbeat) | Kiểm tra sức khỏe thất bại; khởi động lại sau thời gian ân hạn (grace period) |
| Bản thân daemon bị sập (crash) | systemd / launchd khởi động lại; trạng thái SQLite đã lưu được khôi phục lại |
| PID trong lock-file còn sống nhưng daemon bị treo | `omnitron kill` cưỡng chế xóa file khóa |
| Hai lệnh `omnitron up` chạy tranh chấp | Lệnh thứ hai mất khóa PID; thoát với lỗi |
| Lỗi lưu trữ khi ghi bền vững trạng thái | Ghi log ở mức error; trạng thái trên bộ nhớ tiếp tục chạy; thử lại ở lần flush tiếp theo |
| Đầy ổ đĩa | Việc lưu bền vững trạng thái + ghi log báo lỗi rõ ràng |
| Phân mảnh cụm (cluster.enabled) | Controller bị phân mảnh mất quyền thuê (lease) PostgreSQL và tự hạ cấp xuống follower; các worker từ chối các thao tác không được rào chắn (unfenced) hoặc mang epoch cũ (xem [Chuyển đổi dự phòng cụm](./cluster.md#connectivity-loss-and-database-failover)) |

## Sổ tay vận hành {#operating-runbook}

| Mục tiêu | Lệnh |
| ------------------------------------- | ------------------------------------------------ |
| Daemon có đang chạy không? | `omnitron ping` |
| Hiện tại có gì đang chạy? | `omnitron status` / `omnitron --json status` |
| Tắt cưỡng chế | `omnitron down` (tắt êm) hoặc `omnitron kill` (cưỡng chế) |
| Áp dụng chính sách khởi động daemon đã thay đổi | Chuẩn bị và rà soát quy trình [thay thế backend](./backend-handoff.md), hoặc lên lịch khởi động lại |
| Xem tiến trình đang giữ khóa | `cat ~/.omnitron/daemon.pid` |
| Kiểm tra trạng thái thay thế/khôi phục | `omnitron backend status` |

Không xóa `daemon-state.db` để đặt lại một tiến trình: tệp này chứa thông tin đăng ký dự án và node,
kho lưu trữ bí mật đã mã hóa (`state_kv`), ý định thực thi (execution intent) và
chỉ mục sao lưu (mọi tệp `secrets.enc` cũ đều được nhập vào `daemon-state.db`
và xóa bỏ trong lần tải đầu tiên). Chỉ khôi phục các kho lưu trữ này từ bản sao lưu đã xác minh
kèm kế hoạch đánh giá mất mát dữ liệu và khôi phục ngược (rollback) đã được rà soát. Hãy dùng các lệnh vòng đời ứng dụng và stack thông thường để thay đổi tiến trình.

## Các phản mẫu (anti-pattern) cần tránh {#anti-patterns}

- **Chỉnh sửa thủ công cơ sở dữ liệu trạng thái của daemon.** Trạng thái lưu trữ lâu dài nằm
  trong cơ sở dữ liệu SQLite (`~/.omnitron/data/daemon-state.db`), không phải là một
  tệp JSON để chỉnh sửa bằng tay. Lược đồ (schema) có thể thay đổi; chỉnh sửa trực tiếp
  có thể làm hỏng lần khởi động lại tiếp theo. Hãy ưu tiên dùng CLI để
  điều khiển các thay đổi trạng thái.
- **Chạy hai daemon trên cùng một thư mục `~/.omnitron/`.** Chúng sẽ
  tranh giành file khóa. Nhiều daemon cần các thư mục gốc (home directory)
  khác nhau.
- **Mở cổng TCP mà không có JWT secret.** Bất kỳ ai kết nối được tới
  cổng này tối thiểu đều có thể kiểm tra thông tin, và có thể vận hành / quản trị với các vai trò mặc định.
  Hãy cấu hình xác thực trước khi mở cổng `9700`.
- **Coi `kill` là thao tác thường quy.** Cưỡng chế dừng sẽ bỏ qua quá trình tắt êm
  — các log đang chờ có thể bị mất, các tiến trình con có thể bị
  gán lại tiến trình cha thành init. Hãy dùng `down` trước.
- **Xóa file khóa trong khi daemon đang chạy.** Điều này gây ra
  trạng thái không nhất quán, khiến hai daemon có thể cùng khởi chạy sau đó.

## Cập nhật runtime từ mã nguồn {#updating-a-source-runtime}

Ở chế độ gắn kết (coupled mode), daemon trực tiếp giám sát các tiến trình ứng dụng. Việc thay thế
nó đòi hỏi một khoảng thời gian bảo trì có kiểm soát. Tiến trình sở hữu thường trú (resident owner) có thể giữ các
ứng dụng đang chạy xuyên suốt quá trình cập nhật backend. Hãy kiểm tra chế độ thực thi được báo cáo trước khi
chọn [quy trình bàn giao](./backend-handoff.md).

1. Ghi nhận bản dựng (build) đang hoạt động, các stack đang bật, trạng thái ứng dụng và ID tiến trình của node
   từ xa. Lưu lại cấu hình daemon, cơ sở dữ liệu tài khoản, danh bạ đăng ký dự án,
   các gói phụ thuộc runtime và các bản dựng cần thiết để khôi phục ngược (rollback). Bảo toàn các phân vùng dữ liệu bền vững
   và các đăng ký thử nghiệm (experiment) hiện có.
2. Dựng (build) và xác thực phiên bản đích một cách tách biệt. Dùng đúng phiên bản
   `packageManager` của kho mã nguồn và kiểm thử các gói phụ thuộc native với tệp thực thi Node
   được dịch vụ đã cài đặt sử dụng. Giữ trình quản lý gói ở một đường dẫn cố định
   mà dịch vụ đó có thể truy cập được.
3. Dỡ bỏ trình giám sát của hệ điều hành (OS supervisor) trước khi thay thế bản checkout đang được theo dõi. Đợi các tiến trình
   ứng dụng được sở hữu dừng hẳn. Cập nhật fast-forward các bản sao làm việc sạch và cài đặt
   từ các lockfile đã xác minh; bảo toàn các nhánh khác và cấu hình cục bộ.
4. Cài đặt adapter của từng ứng dụng nguồn và Titan từ lockfile cố định (frozen lockfile) của nó.
   Chúng phải phân giải về cùng một gói Titan vật lý duy nhất. Daemon có thể sử dụng SDK riêng của nó.
   Kiểm tra các năng lực của tiến trình sở hữu đang hoạt động khi nâng cấp một
   bản cài đặt cũ hơn. Các bản triển khai đã xuất bản (published deployment) sử dụng các tạo phẩm framework đã được ghim phiên bản.
5. Dựng daemon và Console từ cùng một phiên bản (revision), sau đó khôi phục giám sát của hệ điều hành.
   Kiểm tra từng stack đang bật và các tiến trình con của nó đối chiếu với trạng thái chuẩn (baseline) đã lưu.
   Việc daemon phản hồi không đồng nghĩa với việc các ứng dụng của nó đã khởi động xong.
6. Tải lại Console và xác minh [kiểm soát truy cập](./access.md),
   [danh tính máy chủ SSH và các phiên](./terminal.md), tình trạng sức khỏe ứng dụng và các bản ghi
   kiểm toán (audit). Xác nhận các tiến trình trên node từ xa vẫn không thay đổi đối với một lần nâng cấp cục bộ.

Giữ nguyên vẹn các manifest thử nghiệm bất biến khi cây gói phụ thuộc được ghi nhận của chúng
không khả dụng. Hãy khôi phục môi trường gốc hoặc tạo một thử nghiệm được đăng ký riêng biệt;
việc thay đổi các mã băm (hash) cũ sẽ làm mất tính tái lập của thử nghiệm đó.


### Bàn giao thực thi: ranh giới kiến trúc {#execution-handoff-architecture-boundary}

Ở chế độ gắn kết (coupled mode), daemon điều khiển sở hữu các supervisor của Titan PM, các kênh IPC fork,
các worker thread và việc định tuyến ứng dụng. Các fork worker sẽ kết thúc khi tiến trình cha ngắt kết nối; cơ chế giám sát tiến trình cha chết (parent-death watchdog)
và tiến trình dọn dẹp khởi động nguội (cold-start janitor) thực thi quyền sở hữu đó. Việc chỉ vô hiệu hóa `stopAll` hoặc
tái sử dụng PID sẽ làm mất các worker trong tiến trình hoặc tạo ra các tiến trình không được quản lý.

Ở chế độ thường trú (resident mode), một tiến trình sở hữu thực thi được giám sát riêng biệt sử dụng Titan PM để quản lý
các tiến trình ứng dụng, luồng (thread), chính sách khởi động lại, thu thập log, số liệu đo lường (metric) và
danh bạ tiến trình con xuyên suốt các lần thay thế backend. Omnitron
vẫn giữ quyền điều phối dự án và RBAC, giao tiếp thông qua Netron RPC cục bộ
đã xác thực. Một socket riêng tư và một danh tính máy chủ bền vững phải được xác minh
trước khi controller có thể gắn vào; chỉ riêng sự tồn tại của PID không phải là bằng chứng danh tính.

Việc chuyển giao quyền sở hữu đòi hỏi một fencing epoch tăng đơn điệu và chỉ một bên ghi (writer) hoạt động tại một thời điểm.
Chuẩn bị controller mới, đối soát cấu hình mong muốn của nó với danh bạ thực tế của máy chủ,
sau đó chuyển giao quyền thuê ghi (writer lease) một cách nguyên tử. Các lệnh mang theo epoch
và danh tính thao tác; máy chủ sẽ từ chối các bên ghi cũ và loại bỏ trùng lặp các lần thử lại.
Sự cố ngừng hoạt động của controller vẫn giữ nguyên sự giám sát đối với các tác vụ hiện có, trong khi các thay đổi mới sẽ dừng lại
cho đến khi quyền ủy quyền và quyền sở hữu được xác minh. Dữ liệu đo lường từ xa (telemetry) có bộ đệm giới hạn,
có thể quan sát được và tiếp tục truyền lại kèm xác nhận thay vì bị mất âm thầm.

Sử dụng [quy trình bàn giao backend](./backend-handoff.md) để kiểm tra
các năng lực, chuẩn bị ứng viên mới, chuyển đổi controller và xác minh khôi phục ngược. Việc di chuyển các worker đang ở chế độ gắn kết hiện có cần một lần khởi động lại có kiểm soát;
chỉ những worker đã thuộc quyền sở hữu của máy chủ thực thi mới có thể tồn tại qua các lần cập nhật daemon điều khiển
sau này. Các runtime ứng dụng bất biến và các đăng ký thử nghiệm phải tách biệt
khỏi các lần nâng cấp controller.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — vị trí của daemon trong
  bức tranh tổng thể
- [Trình điều phối (Orchestrator)](./orchestrator.md) — thành phần mà daemon bàn giao ứng dụng tới
- [Tham chiếu dịch vụ](./services-reference.md) — toàn bộ 35 dịch vụ RPC của daemon (36 nếu tính cả `Health` được nhập vào, cộng thêm `OmnitronPreservedDataOwner` cục bộ trên máy chủ)
- [CLI](./cli.md) — mọi lệnh giao tiếp với daemon này
