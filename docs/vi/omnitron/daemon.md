---
sidebar_position: 4
id: "vi/omnitron/daemon"
slug: "/vi/docs/omnitron/daemon"
title: "Tiến trình nền (Daemon)"
description: "Trình giám sát chạy dài hạn — vòng đời, trạng thái và bề mặt RPC của nó."
locale: "vi"
canonicalId: "omnitron/daemon"
canonicalSha256: "ab14056d2b8b2099"
---

# Tiến trình nền Daemon {#daemon}

Backend phục vụ CLI, Console và mesh. Ở chế độ gắn kết (coupled mode) mặc định, nó
cũng sở hữu các tiến trình ứng dụng. Chế độ thực thi thường trú (resident execution)
tùy chọn sẽ giữ các tiến trình đó trong một owner riêng biệt để có thể thay thế backend
mà không cần khởi động lại chúng. Xem [thay thế backend](./backend-handoff.md) để biết
về khoảng thời gian bảo trì ban đầu, các môi trường được hỗ trợ, xác thực artifact và
khôi phục.

Vòng đời dưới đây mô tả chế độ gắn kết. Ở chế độ thường trú, việc cho backend ngừng hoạt
động vẫn giữ nguyên owner; lệnh tắt tường minh vẫn dừng các ứng dụng.

Đã được kiểm chứng đối chiếu với `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — lớp daemon chính
- `daemon.rpc-service.ts` — dịch vụ hướng Netron
- `daemon.module.ts` — đấu nối module Titan
- `daemon-client.ts` — RPC client định kiểu chặt (được CLI sử dụng)
- `daemon-entry.ts` — điểm vào độc lập (standalone entrypoint)
- `daemon-scheduler.ts` — bộ lập lịch tác vụ định kỳ
- `pid-manager.ts` — khóa tệp PID + quét kiểm tra trạng thái sống
- `daemon-state-store.service.ts` — lưu trữ trạng thái SQLite có giao dịch
- `state-store.ts` — snapshot ứng dụng và ý định thực thi
- `execution-owner.ts` — owner ứng dụng độc lập
- `backend-supervisor.ts` — trình bảo vệ backend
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

Một nút master chuẩn bị cơ sở dữ liệu control-plane trước khi Titan khởi tạo
háo hức (eagerly) các provider. CLI chạy nền trước (foreground), CLI tách nền
(detached) và trình giám sát gốc (native supervision) đều dùng chung luồng này.
Biến `OMNITRON_DATABASE_URL` được cấu hình sẽ sử dụng cơ sở dữ liệu được cung
cấp mà không tạo container PostgreSQL cục bộ. Cờ `--no-infra` bỏ qua bước cấp
phát Docker, nhưng vẫn khởi tạo schema của master thông qua trình chạy migration
Kysera dùng chung. Một nút slave giữ nguyên vòng đời SQLite của nó và không kết
nối tới PostgreSQL.

Trong quá trình chuyển giao backend (backend handoff), giai đoạn này chỉ xác minh
tính tương thích của schema; nó không cấp phát hay thực hiện migration. Lỗi cơ
sở dữ liệu hoặc migration sẽ dừng quá trình khởi động trước khi chiếm quyền sở
hữu resident owner hoặc công bố các listener, đồng thời bảo toàn nguyên nhân cụ
thể trong thông tin chẩn đoán khởi động. Hãy chuẩn bị các thay đổi schema trước
khi thay thế một backend.

`omnitron up` khởi chạy một daemon tách nền và giải phóng cả hai tham chiếu của
tiến trình con và event-loop IPC. CLI thoát sau các bước kiểm tra sẵn sàng trong
khi daemon tiếp tục chạy. Đầu ra stderr khi khởi động được nối thêm vào nhật ký
khởi động do lệnh báo cáo, bao gồm cả các lỗi xảy ra trước khi RPC khả dụng.

API Nodes công bố `getNodeDaemonStatus`, `getNodeDaemonHealth` và
`getNodeDaemonMetrics` cho mọi nút đã đăng ký. Các yêu cầu cục bộ sử dụng cùng
trình đọc daemon trực tiếp như CLI; các yêu cầu từ xa sử dụng mesh đã xác thực.
`reachable: false` bao gồm lý do lỗi và không có câu trả lời. Đây không phải là
đánh giá tình trạng hoạt động (health verdict), và lỗi từ xa không bao giờ dự
phòng về dữ liệu của nút cục bộ.

### Tắt trong khi đang khởi động {#shutdown-during-startup}

Daemon đăng ký tác vụ dọn dẹp trước khi Titan cài đặt các trình xử lý tín hiệu
của nó. Nếu `SIGTERM` hoặc `SIGINT` đến trong lúc khởi động, nó sẽ ngừng bắt đầu
các pha khởi động mới và các stack đang bật. Tác vụ tắt đầu tiên của Titan sẽ
đợi thao tác khởi động hiện tại và mọi tiến trình khởi tạo hoặc khởi động lại
health-monitor đang chạy dở trước khi bước dọn dẹp đóng tài nguyên của chúng.
Thời hạn tắt (shutdown deadline) hiện có của Titan vẫn được áp dụng: một thao tác
không thể hoàn tất sẽ được báo cáo là lỗi khi tắt, chứ không phải dọn dẹp thành công.

Một quá trình khởi động bị gián đoạn sẽ không thông báo `daemon.started` hoặc
trạng thái sẵn sàng của backend thay thế. Thông tin chẩn đoán khởi động vẫn là
lỗi nếu một thao tác thực sự bị lỗi trong khi lệnh tắt đang chờ xử lý. Các ứng
dụng của resident owner vẫn tiếp tục chạy khi chỉ backend của nó kết thúc; lệnh
`omnitron down` tường minh vẫn yêu cầu tắt các ứng dụng. Trình theo dõi event-loop
và trình xử lý tín hiệu nạp lại (reload) được hủy bỏ cùng với backend.

## Trình quản lý PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Sở hữu tệp khóa daemon `~/.omnitron/daemon.pid`. Trách nhiệm:

- **Chiếm khóa (Acquire)** khi khởi động: ghi `process.pid` vào tệp bằng lệnh
  mở độc quyền (exclusive open). Nếu tệp đã tồn tại và PID bên trong vẫn còn
  sống, hủy bỏ.
- **Xác minh chữ ký (Signature verification).** Tệp mang theo chữ ký bắt đầu
  tiến trình (dấu vân tay PID + thời điểm bắt đầu). Một PID cũ có cùng giá trị
  số với một tiến trình mới được tái sử dụng sẽ bị phát hiện và coi như đã chết.
- **Quét kiểm tra trạng thái sống (Liveness sweep).** Kiểm tra định kỳ đảm bảo
  chủ sở hữu khóa vẫn còn sống; thu hồi lại khóa nếu bên giữ khóa đã gặp sự cố
  mà không giải phóng.
- **Giải phóng (Release)** khi nhận `SIGTERM` / `SIGINT` / thoát bình thường.

Khi `omnitron up` báo cáo "daemon already running", đây chính là bước kiểm tra
đã kích hoạt.

## Kho lưu trữ trạng thái — `state-store.ts` {#state-store--state-storets}

Lưu bền vững ý định của daemon vào một hàng key/value **trên nền SQLite**
(`DaemonStateStore`, khóa `state_kv` là `orchestrator:persisted-state`) đặt cùng
chỗ với các bề mặt trạng thái khác của daemon (khóa PID, sổ đăng ký dự án, sổ
đăng ký nút, chỉ mục sao lưu). Các giao dịch SQLite ở chế độ WAL loại bỏ rủi ro
ghi dở dang (torn-write) mà công thức JSON cũ dùng `fsync` + đổi tên nguyên tử
từng phải phòng ngừa. Các thao tác ghi được tuần tự hóa qua một chuỗi promise nội
bộ để các lệnh gọi `save()` liên tiếp không bao giờ xen kẽ nhau; bên gọi sử dụng
API đồng bộ và thao tác ghi thực tế được chờ hoàn tất ở nền.

Mỗi mục ứng dụng được lưu ghi lại `name`, `pid`, `status`,
`mode` (`classic` | `bootstrap`), `startedAt`, `restarts`, và
`port`:

| Chế độ      | Khi nào                                                               | Bố cục                                                        |
| ----------- | --------------------------------------------------------------------- | ------------------------------------------------------------- |
| `classic`   | Ứng dụng được khởi chạy qua trình khởi chạy cổ điển (một fork đơn)    | Một PID + trạng thái cho mỗi ứng dụng                         |
| `bootstrap` | Ứng dụng được khởi chạy qua trình giám sát PM (theo từng tiến trình)  | PID + trạng thái theo từng tiến trình, ứng dụng cha tổng hợp  |

**Di trú dữ liệu cũ (Legacy migration).** Trong lần khởi động đầu tiên của mã
nền tảng SQLite, nếu tệp `~/.omnitron/state.json` cũ tồn tại, nó sẽ được đọc
một lần, di trú vào hàng SQLite và bị hủy liên kết (unlink). Sau đó tệp JSON sẽ
không bao giờ xuất hiện lại.

Trạng thái được lưu bền vững ở mọi lần chuyển trạng thái (khởi động, dừng, sập,
khởi động lại). Bản thân daemon gặp sự cố vẫn giữ hàng dữ liệu ở trạng thái nhất
quán — ở lần khởi động tiếp theo, daemon khôi phục lại trạng thái và khởi chạy
lại những gì đang chạy trước đó.

### Quyền tệp và khóa SQLite {#file-permissions-and-sqlite-locks}

Trạng thái, chứng chỉ khôi phục và nhật ký (log journal) sử dụng thư mục chỉ dành
cho chủ sở hữu (`0700`) và tệp (`0600`) trên các hệ thống POSIX. Việc kiểm tra
quyền trên một cơ sở dữ liệu SQLite đang mở chỉ kiểm tra siêu dữ liệu mà không
mở hoặc đóng thêm bất kỳ bộ mô tả (descriptor) nào khác. Việc đóng bất kỳ bộ mô
tả nào cho cùng một inode có thể hủy các khóa SQLite của tiến trình, kể cả khi
bộ mô tả đó chỉ được mở để thắt chặt quyền truy cập
([hướng dẫn về khóa của SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Nếu các quyền hiện có cần sửa chữa, Omnitron thực hiện thao tác no-follow, có
kiểm tra chủ sở hữu trong một tiến trình Node ngắn hạn riêng biệt và xác minh kết
quả. Các cơ sở dữ liệu đã riêng tư sẵn không cần tiến trình con. Liên kết tượng
trưng (symbolic link) và các liên kết cứng (hard link) bị từ chối. Cơ chế
bảo vệ tương đương trên Windows phụ thuộc vào ACL của hệ điều hành; các mode của
POSIX không thiết lập kiểm soát truy cập trên Windows.

Hãy sử dụng API sao lưu trực tuyến (online backup API) của SQLite cho các cơ sở
dữ liệu đang hoạt động. Không sao chép, thay thế hoặc xóa các tệp WAL/SHM của
một cơ sở dữ liệu đang chạy. Trạng thái khôi phục được giữ trong bộ nhớ không
phải là bằng chứng đủ để kích hoạt: các chuyển đổi schema yêu cầu một chứng chỉ
hiện hành, đọc được bền vững nhằm xác định backend và owner đang chạy.
`pnpm --filter @omnitron-dev/omnitron test:private-storage` kiểm tra tính loại trừ
bên ghi liên tiến trình, các bên đọc lặp lại, khả năng hiển thị dữ liệu đã
commit và quyền tệp đối với runtime đã biên dịch; bản dựng CI chạy lệnh này
trước khi chấp nhận các thay đổi.

## Bộ lập lịch daemon — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Một tập nhỏ các tác vụ định kỳ được đăng ký vào `titan-scheduler`
và gắn với vòng đời của daemon. `registerDaemonJobs()` đấu nối:

| Tác vụ               | Tần suất                                         | Ghi chú                                            |
| -------------------- | ------------------------------------------------ | -------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (mặc định 5 giây)  | Thăm dò trạng thái ứng dụng, ghi qua `titan-metrics` |
| `log-rotation`       | 60 giây                                          | `LogManager.checkRotation`                         |
| `session-cleanup`    | 5 phút                                           | Chỉ master (yêu cầu dịch vụ auth / PG)             |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (mặc định 15 giây) | Chỉ master (yêu cầu PG)                        |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (mặc định 15 giây) | Chỉ master (yêu cầu PG)                        |

Các tác vụ chỉ dành cho master sẽ bị bỏ qua trên thiết lập đơn nút độc lập nơi
các dịch vụ auth / alert / fleet không được đấu nối.

## Cấu hình daemon {#daemon-configuration}

Cấu hình riêng của daemon (không phải cấu hình project / ecosystem) nằm trong
đối tượng `DEFAULT_DAEMON_CONFIG` — hầu hết người vận hành không bao giờ chạm tới
nó. Các giá trị:

| Trường                               | Mặc định                                                   |
| ------------------------------------ | ---------------------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                                  |
| `port` (TCP)                         | `9700`                                                     |
| `host` (TCP)                         | `127.0.0.1`                                                |
| `httpPort`                           | `9800`                                                     |
| `pidFile`                            | `~/.omnitron/daemon.pid`                                   |
| `stateFile`                          | `~/.omnitron/state.json`                                   |
| `logDir`                             | `~/.omnitron/logs`                                         |
| `role`                               | `master`                                                   |
| `cluster.enabled`                    | `false`                                                    |
| `cluster.discovery`                  | `postgres`                                                 |
| `cluster.clusterId`                  | `'default'`                                                |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                                |
| `cluster.heartbeatInterval`          | `2 000 ms`                                                 |
| `secrets.provider`                   | `file` (vault trực tiếp trong SQLite `daemon-state.db`)    |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (đường dẫn nhập dữ liệu cũ)      |
| `healthMonitor.intervalMs`           | `60 000` (1 lần/phút)                                      |
| `healthMonitor.concurrency`          | `20`                                                       |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                                   |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                                  |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (lịch sử uptime)                                      |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 giờ cho mỗi đoạn thanh biểu đồ)           |

Ghi đè thông qua các cờ CLI trên `omnitron up` hoặc thông qua tệp cấu hình
daemon (nâng cao — không thuộc về cấu hình project ecosystem).

### Giới hạn yêu cầu Console {#console-request-limits}

Daemon dùng chung một bộ giới hạn Netron cho cả HTTP và WebSocket. Cấu hình `requestRateLimit` trong phần cài đặt daemon. Giá trị mặc định là 3.000 yêu cầu mỗi client và tổng cộng 6.000 yêu cầu trong cửa sổ 60 giây. Việc chuyển đổi giao thức truyền tải hoặc mở thêm tab khác vẫn tiêu thụ cùng hạn mức đó. Cài đặt `httpRateLimit` cũ bao phủ cả hai listener. Nếu cả hai cài đặt cùng tồn tại, `requestRateLimit` sẽ được ưu tiên.

Cổng Console ghi đè `X-Forwarded-For` và `X-Real-IP` trên HTTP và WebSocket. Với mặc định `trustProxy: false`, các client đứng sau cùng một proxy sẽ dùng chung hạn mức địa chỉ socket của proxy đó. Chỉ đặt `trustProxy: true` khi quyền truy cập vào các listener thượng nguồn bị giới hạn riêng cho proxy đáng tin cậy đó. Unix socket quản trị cục bộ có ranh giới truy cập hệ điều hành riêng. [Ngân sách yêu cầu Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Bề mặt RPC — Dịch vụ `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Daemon đăng ký `@Service({ name: 'OmnitronDaemon' })` trên
bus Netron. Đã được xác minh từ
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Daemon kiểm tra các vai trò sau cho mỗi yêu cầu.

| Vai trò                  | Thành viên                                                 | Phương thức                                                                                                                                                                                 |
| ------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Đọc control-plane        | `viewer`, `operator`, `admin`, `service_role` đã xác thực  | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch`                      |
| Vận hành control-plane   | `operator`, `admin`, `service_role` đã xác thực            | `getEnv` (giá trị đã che), `attestApplicationOwner`                                                                                                                                         |
| `operator`               | `operator`, `admin`                                        | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`                  | Chỉ `admin`                                                | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv`                                                                                                                        |
| Ẩn danh                  | Bất kỳ ai có quyền truy cập socket                         | `ping` (allowAnonymous)                                                                                                                                                                     |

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
| `scale({ name, process, instances })`                           | `ProcessInfoDto`                 |

`scale` yêu cầu một process thuộc pool được khai báo tường minh và một số nguyên an toàn dương.
Phương thức này trả về `ProcessInfoDto` hiện có; hãy đọc `processes` để xem
`instances` quan sát được và `declaredInstances` không đổi của pool đã chọn. Việc thay đổi
kích thước duy trì cho đến khi khởi động lại và vẫn giữ nguyên tự động mở rộng quy mô. Tiến trình sở hữu
thực thi các giới hạn đã cấu hình của pool và phải công bố `processPoolResize@1`; tiến trình sở hữu
cũ hơn sẽ từ chối trước khi thay đổi trạng thái. Khả năng tùy chọn này không ngăn cản việc
cập nhật backend khi tiến trình sở hữu vẫn giữ nguyên.

`restartAfterChange` là thao tác làm mới mã nguồn tự động được chế độ watch của SDK
sử dụng. Hãy cung cấp tên ứng dụng chuẩn, generation và phiên bản khai báo
quan sát được trong `getWatchStatus()`. Tiến trình sở hữu thực thi phải công bố
`sourceRefresh@1`; nó sẽ từ chối các binding cũ, chế độ theo dõi đang tắt và các ứng dụng
bản phát hành cố định trước khi khởi động lại. Phản hồi là `SourceRefreshReceipt` chính xác
của tiến trình sở hữu: `{ process, source }`. `process` xác nhận một generation trực tuyến mới;
`source` mang chính generation đó cùng với `name`, `directory` và
`definitionRevision` của nó. Không được thay thế xác nhận này bằng một lần đọc danh sách kiểm kê
sau đó. Chỉ riêng việc build thành công không chứng minh rằng ứng dụng đã nạp
bản build đó. Các probe kiểm tra tình trạng ứng dụng vẫn tách biệt với biên nhận làm mới.

#### Kiểm tra (`viewer`) {#inspection-viewer}

| Phương thức                                                     | Giá trị trả về                                                      |
| --------------------------------------------------------------- | ------------------------------------------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`                                                  |
| `getApp({ name })`                                              | `ProcessInfoDto`                                                    |
| `status()`                                                      | `DaemonStatusDto`                                                   |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`                                              |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`                                               |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                                                     |
| `inspect({ name })`                                             | `AppDiagnosticsDto`                                                 |
| `inspectInstalledArtifacts({ names })`                          | Bằng chứng artifact đã cài đặt theo từng ứng dụng                   |
| `getDependencyGraph({ name })`                                  | Đối tượng đồ thị                                                    |
| `inspectSourceWatch({ name })`                                  | Quan sát mã nguồn hiện tại của ứng dụng và biên nhận gần nhất từ tiến trình sở hữu |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }`                 |

#### Kiểm tra tiến trình sở hữu và môi trường {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` trả về
dấu build sạch của tiến trình sở hữu đang được quan sát. Node kiểm tra controller lease đang hoạt động
của mình. Đối với tiến trình sở hữu kế thừa, nó xác minh tiến trình được giám sát và runtime đã niêm phong
trước khi kiểm tra lại lease. Việc thăm dò trạng thái thông thường không thực hiện quét đĩa.
Xem [phê duyệt phát hành ứng dụng](./releases.md#build-and-inspect).

`getEnv({ name })` trả về các giá trị môi trường đã bị che. `revealEnv({ name })`
yêu cầu quyền quản trị viên và chỉ trả về các giá trị rõ sau khi cơ sở dữ liệu kiểm toán
xác nhận đã ghi log. Một node không có bộ lưu trữ kiểm toán vẫn có thể trả về các giá trị đã che.

#### Điều khiển watch (`operator`) {#watch-control-operator}

| Phương thức                             | Giá trị trả về                                               |
| --------------------------------------- | ------------------------------------------------------------ |
| `enableWatch({ apps? })`                | `{ watching: WatchedApplication[] }`                         |
| `suspendSourceWatch`                    | Tạm giữ quan sát cho một ứng dụng và trả về biên nhận của nó |
| `resumeSourceWatch`                     | Khôi phục đăng ký được xác định bởi biên nhận đó              |
| `disableWatch()`                        | `{ success: boolean }`                                       |

#### Quản trị (`admin`) {#admin-admin}

| Phương thức                             | Giá trị trả về         |
| --------------------------------------- | ---------------------- |
| `shutdown({ force? })`                  | `{ success: boolean }` |
| `reloadConfig()`                        | `{ success: boolean }` |
| `setMetricsEnabled({ name?, enabled })` | `{ success: boolean }` |

#### Heartbeat (ẩn danh) {#heartbeat-anonymous}

| Phương thức                             | Giá trị trả về              |
| --------------------------------------- | --------------------------- |
| `ping()`                                | `{ uptime, version, pid }`  |

#### Hạ tầng RPC (`admin`) {#rpc-plumbing-admin}

| Phương thức                             | Giá trị trả về                                            |
| --------------------------------------- | --------------------------------------------------------- |
| `exec({ name, service, method, args })` | `unknown` (bất kỳ giá trị nào mà phương thức được gọi trả về) |

`exec` là nơi `omnitron exec api users findById u_42` đi qua.
Thao tác này được **giới hạn quyền admin** — việc gọi các phương thức tùy ý trên một
ứng dụng được quản lý là một thao tác đặc quyền.

## Luồng xác thực {#auth-flow}

Việc xác thực được tách biệt có chủ đích giữa các tầng truyền tải:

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

Việc bỏ qua xác thực qua Unix socket là **có chủ đích**: chế độ tệp `0o600`
có nghĩa là chỉ UID của daemon mới có thể mở nó. Nếu hệ điều hành tin tưởng cho phép bạn
ghi vào socket, daemon sẽ tin tưởng yêu cầu đó. TCP và HTTP
luôn yêu cầu JWT.

## Client của daemon — `daemon-client.ts` {#daemon-client--daemon-clientts}

API vận hành cung cấp client cục bộ định kiểu qua
`@omnitron-dev/omnitron/operations`. Client này kết nối tới Unix socket của tiến trình sở hữu daemon
và có cùng thẩm quyền với CLI cục bộ. Hãy giữ nó trên máy chủ vận hành,
không đưa vào mã trình duyệt.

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

Các client cục bộ và fleet TCP dùng chung cơ chế quản lý vòng đời kết nối. Các lệnh gọi đồng thời
dùng chung một nỗ lực kết nối; các handle dịch vụ được giữ lại sẽ kết nối lại sau khi
thay thế backend. Kết nối, khả năng truy cập và ngắt kết nối có các giới hạn
tách biệt. Một phản hồi bị mất khi đang truyền sẽ reject lệnh gọi mà không phát lại nó. Xem
[client RPC dài hạn](./backend-handoff.md#long-lived-rpc-clients) trước khi
nâng cấp một ứng dụng có giữ lại client qua các lần thay thế backend.

## Tự động khởi động lại và backoff {#auto-restart-and-backoff}

Các ứng dụng kế thừa thiết lập `supervision` của ecosystem. Ghi đè chúng cho
một ứng dụng bằng `apps[].restartPolicy`. Theo mặc định, tối đa năm lần tự động khởi động lại
có thể bắt đầu trong một cửa sổ trượt 60 giây. Lần thử lại đầu tiên chờ 1 giây. Các lần thử lại
sau đó trong cùng cửa sổ sử dụng exponential backoff lên đến 30 giây.
Đặt `maxRestarts: 0` hoặc `enabled: false` trong chính sách khởi động lại của ứng dụng để
tắt tự động thử lại.

Nếu một script kiểu classic dùng hết số lần thử lại và lại gặp lỗi, tiến trình sở hữu sẽ đánh dấu nó là
`crashed`, phát sự kiện `app:escalated` và chờ mười phút trước khi thử lại
với hạn mức mới. Đối với các tiến trình con được Titan giám sát, việc cạn kiệt hạn mức
sẽ chấm dứt quá trình tự động khôi phục của tiến trình con đó. Lỗi ở tiến trình con quan trọng sẽ leo thang
lên supervisor của nó.

Sử dụng `omnitron stop <app>` trong thời gian backoff hoặc cool-down để hủy lần khởi chạy
đang chờ. Ứng dụng sẽ duy trì trạng thái dừng cho đến khi có yêu cầu khởi động mới. Khi sẵn sàng, chạy
`omnitron start <app>`. Đối với một stack đang dừng, sử dụng
`omnitron stack start <project> <stack>` để khôi phục đồng thời các ứng dụng của nó.

## Các kịch bản lỗi {#failure-scenarios}

| Kịch bản                                  | Hành động của daemon                                                             |
| ----------------------------------------- | -------------------------------------------------------------------------------- |
| Ứng dụng classic thoát trong khi đang dừng theo yêu cầu | Đánh dấu ứng dụng đã dừng                                         |
| Ứng dụng classic thoát ngoài dự kiến      | Ghi nhận sự kiện thoát và áp dụng chính sách khởi động lại đã cấu hình           |
| Tiến trình con bị treo (không có heartbeat) | Probe kiểm tra tình trạng thất bại; khởi động lại sau khoảng thời gian ân hạn    |
| Bản thân daemon gặp sự cố                 | systemd / launchd khởi động lại tiến trình; trạng thái SQLite đã lưu bền vững được nạp lại |
| PID trong tệp khóa còn sống nhưng daemon bị treo | `omnitron kill` cưỡng chế xóa tệp khóa                                    |
| Hai lệnh `omnitron up` chạy tranh chấp      | Tiến trình thứ hai thua trong cuộc tranh chấp khóa PID; thoát với lỗi            |
| Lỗi bộ lưu trữ khi lưu trạng thái bền vững | Ghi log ở mức error; trạng thái trong bộ nhớ tiếp tục hoạt động; lần flush tiếp theo sẽ thử lại |
| Đĩa đầy                                   | Việc lưu trạng thái bền vững + ghi log thất bại rõ ràng                          |
| Phân tách cluster (cluster.enabled)       | Cả hai phía có thể bầu một leader; dùng `step-down` thủ công để giải quyết       |

## Sổ tay vận hành {#operating-runbook}

| Mục tiêu                              | Lệnh                                             |
| ------------------------------------- | ------------------------------------------------ |
| Daemon có đang chạy không?            | `omnitron ping`                                  |
| Hiện tại có gì đang chạy?             | `omnitron status` / `omnitron --json status`     |
| Tắt daemon                            | `omnitron down` (dừng êm dịu) hoặc `omnitron kill` (buộc dừng) |
| Áp dụng chính sách khởi động daemon đã thay đổi | Chuẩn bị và rà soát [quy trình thay thế backend](./backend-handoff.md), hoặc lên lịch khởi động lại |
| Xem tiến trình đang giữ khóa          | `cat ~/.omnitron/daemon.pid`                     |
| Kiểm tra trạng thái thay thế/khôi phục | `omnitron backend status`                        |

Không xóa `daemon-state.db` để đặt lại một tiến trình: tệp này lưu giữ thông tin đăng ký dự án và node, kho bí mật được mã hóa (`state_kv`), ý định thực thi và chỉ mục sao lưu (mọi tệp `secrets.enc` cũ đều được nhập vào `daemon-state.db` và xóa đi trong lần tải đầu tiên). Chỉ khôi phục các kho lưu trữ này từ bản sao lưu đã được xác minh cùng với kế hoạch mất dữ liệu và khôi phục (rollback) đã được rà soát. Sử dụng các lệnh vòng đời ứng dụng và stack thông thường để thay đổi tiến trình.

## Các thực hành cần tránh {#anti-patterns}

- **Chỉnh sửa thủ công cơ sở dữ liệu trạng thái của daemon.** Trạng thái bền vững nằm trong một cơ sở dữ liệu SQLite (`~/.omnitron/data/daemon-state.db`), không phải một tệp JSON có thể chỉnh sửa bằng tay. Lược đồ dữ liệu có thể thay đổi theo thời gian; can thiệp trực tiếp vào đó có thể làm hỏng lần khởi động lại tiếp theo. Hãy ưu tiên dùng CLI để thực hiện các thay đổi trạng thái.
- **Chạy hai daemon trên cùng một thư mục `~/.omnitron/`.** Chúng sẽ tranh chấp tệp khóa. Nhiều daemon cần sử dụng các thư mục gốc khác nhau.
- **Mở cổng TCP ra ngoài mà không có JWT secret.** Bất kỳ ai truy cập được cổng này tối thiểu đều có thể kiểm tra thông tin, và có thể vận hành / quản trị với các vai trò mặc định. Hãy cấu hình xác thực trước khi mở cổng `9700`.
- **Coi `kill` là thao tác thường quy.** Buộc dừng bỏ qua quá trình tắt êm dịu — các log đang chờ ghi có thể bị mất, và các tiến trình con có thể bị chuyển quyền cha về init. Hãy dùng `down` trước.
- **Xóa tệp khóa khi daemon đang chạy.** Gây ra trạng thái không nhất quán khiến hai daemon có thể cùng khởi chạy sau đó.

## Cập nhật runtime từ mã nguồn {#updating-a-source-runtime}

Ở chế độ gắn kết (coupled mode), daemon trực tiếp giám sát các tiến trình ứng dụng. Việc thay thế nó đòi hỏi một khung thời gian bảo trì có kiểm soát. Một thực thể sở hữu thường trú (resident owner) có thể giữ các ứng dụng đang chạy xuyên suốt quá trình cập nhật backend. Hãy kiểm tra chế độ thực thi được báo cáo trước khi chọn [quy trình bàn giao](./backend-handoff.md).

1. Ghi nhận bản dựng đang hoạt động, các stack đã bật, trạng thái ứng dụng và ID tiến trình trên các node từ xa. Lưu lại cấu hình daemon, cơ sở dữ liệu tài khoản, sổ đăng ký dự án, các phần phụ thuộc runtime và các bản dựng cần thiết để khôi phục (rollback). Bảo toàn các phân vùng dữ liệu bền vững và các bản đăng ký thử nghiệm hiện có.
2. Dựng và kiểm chứng phiên bản đích một cách tách biệt. Sử dụng đúng phiên bản `packageManager` của kho lưu trữ và kiểm thử các phần phụ thuộc native với tệp thực thi Node mà dịch vụ đã cài đặt đang sử dụng. Giữ trình quản lý gói ở một đường dẫn cố định mà dịch vụ đó có thể truy cập được.
3. Gỡ tải trình giám sát của hệ điều hành trước khi thay thế bản mã nguồn đang được theo dõi. Chờ các tiến trình ứng dụng thuộc quyền sở hữu dừng hẳn. Cập nhật fast-forward các bản sao làm việc sạch và cài đặt từ các lockfile đã được xác minh; giữ nguyên các nhánh khác và cấu hình cục bộ.
4. Cài đặt adapter của từng ứng dụng mã nguồn và Titan từ lockfile cố định của nó. Chúng phải phân giải về cùng một gói Titan vật lý duy nhất. Daemon có thể sử dụng SDK riêng của nó. Kiểm tra năng lực của thực thể sở hữu đang hoạt động khi nâng cấp từ một bản cài đặt cũ hơn. Các bản triển khai đã phát hành sử dụng các tạo phẩm framework đã được ghim phiên bản.
5. Dựng daemon và Console từ cùng một phiên bản mã nguồn, sau đó khôi phục cơ chế giám sát của hệ điều hành. Kiểm tra từng stack đã bật cùng các tiến trình con của nó đối chiếu với mốc cơ sở đã lưu. Việc daemon phản hồi không đồng nghĩa với việc các ứng dụng của nó đã khởi động xong.
6. Tải lại Console và xác minh [cơ chế kiểm soát truy cập](./access.md), [danh tính máy chủ SSH và các phiên làm việc](./terminal.md), tình trạng hoạt động của ứng dụng và các bản ghi kiểm toán. Xác nhận các tiến trình trên node từ xa không bị thay đổi đối với một bản nâng cấp cục bộ.

Giữ nguyên vẹn các manifest thử nghiệm bất biến khi cây gói đã ghi nhận của chúng không còn khả dụng. Hãy khôi phục môi trường gốc hoặc tạo một thử nghiệm được đăng ký riêng biệt; việc thay đổi các mã băm cũ sẽ làm mất tính tái lập của thử nghiệm đó.


### Bàn giao thực thi: ranh giới kiến trúc {#execution-handoff-architecture-boundary}

Ở chế độ gắn kết (coupled mode), control daemon sở hữu các trình giám sát Titan PM, các kênh fork IPC, worker thread và định tuyến ứng dụng. Các fork worker sẽ kết thúc khi tiến trình cha ngắt kết nối; cơ chế giám sát tiến trình cha kết thúc và bộ dọn dẹp khi khởi động nguội thực thi quyền sở hữu đó. Việc chỉ đơn thuần vô hiệu hóa `stopAll` hoặc tái sử dụng PID sẽ làm mất các worker trong tiến trình hoặc tạo ra các tiến trình không được quản lý.

Ở chế độ thường trú (resident mode), một thực thể sở hữu thực thi (execution owner) được giám sát độc lập sử dụng Titan PM để quản lý các tiến trình ứng dụng, luồng, chính sách khởi động lại, thu thập log, số liệu đo lường và sổ đăng ký tiến trình con xuyên suốt các lần thay thế backend. Omnitron giữ vai trò điều phối dự án và RBAC, giao tiếp qua Netron RPC cục bộ đã xác thực. Một socket riêng tư và danh tính máy chủ bền vững phải được xác minh trước khi một bộ điều khiển có thể gắn kết; chỉ riêng sự tồn tại của PID không phải là bằng chứng về danh tính.

Quá trình chuyển giao quyền sở hữu đòi hỏi một chu kỳ rào chắn đơn điệu (monotonic fencing epoch) và chỉ một bên ghi đang hoạt động. Chuẩn bị bộ điều khiển mới, đối chiếu cấu hình mong muốn của nó với sổ đăng ký thực tế của máy chủ, sau đó chuyển giao hợp đồng thuê quyền ghi một cách nguyên tử. Các lệnh đều mang thông tin chu kỳ (epoch) và danh tính thao tác; máy chủ sẽ từ chối các bên ghi cũ và khử trùng lặp các lần thử lại. Khi bộ điều khiển gặp sự cố, các tác vụ hiện có vẫn tiếp tục được giám sát, trong khi các thay đổi mới bị tạm dừng cho đến khi quyền hạn và quyền sở hữu có thể được xác minh. Dữ liệu đo từ xa có bộ đệm giới hạn, quan sát được và tiếp tục gửi kèm cơ chế xác nhận thay vì mất dữ liệu âm thầm.

Sử dụng [quy trình bàn giao backend](./backend-handoff.md) để kiểm tra năng lực, chuẩn bị ứng viên, chuyển đổi bộ điều khiển và xác minh khôi phục (rollback). Việc di chuyển các worker đang ở chế độ gắn kết cần một lần khởi động lại có kiểm soát; chỉ các worker đã thuộc quyền sở hữu của máy chủ thực thi mới có thể tồn tại qua các lần cập nhật control daemon sau này. Các runtime ứng dụng bất biến và các bản đăng ký thử nghiệm phải được tách biệt khỏi quá trình nâng cấp bộ điều khiển.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — vị trí của daemon trong bức tranh tổng thể
- [Bộ điều phối](./orchestrator.md) — thành phần mà daemon bàn giao ứng dụng tới
- [Tham chiếu dịch vụ](./services-reference.md) — toàn bộ 35 dịch vụ RPC của daemon (36 nếu tính cả `Health` được nhập vào, cộng thêm `OmnitronPreservedDataOwner` cục bộ trên máy chủ)
- [CLI](./cli.md) — mọi câu lệnh giao tiếp với daemon này
