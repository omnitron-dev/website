---
sidebar_position: 4
id: "vi/omnitron/daemon"
slug: "/vi/docs/omnitron/daemon"
title: "Tiến trình nền Daemon"
description: "Trình giám sát chạy dài hạn — vòng đời, trạng thái và bề mặt RPC."
locale: "vi"
canonicalId: "omnitron/daemon"
canonicalSha256: "d8fa1c35d07e7b04"
---

# Tiến trình nền Daemon {#daemon}

Backend phục vụ CLI, Console và mesh. Ở chế độ ghép nối mặc định, nó cũng trực tiếp sở hữu các tiến trình ứng dụng. Chế độ thực thi thường trú (resident execution) tùy chọn giữ các tiến trình đó trong một thực thể sở hữu riêng biệt để có thể thay thế backend mà không cần khởi động lại chúng. Xem [thay thế backend](./backend-handoff.md) để biết về khoảng thời gian bảo trì ban đầu, các môi trường được hỗ trợ, xác thực artifact và khôi phục.

Vòng đời bên dưới mô tả chế độ ghép nối. Ở chế độ thường trú, việc ngừng hoạt động backend vẫn giữ nguyên thực thể sở hữu; lệnh tắt rõ ràng vẫn sẽ dừng các ứng dụng.

Đã xác minh đối chiếu với `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — lớp daemon chính
- `daemon.rpc-service.ts` — dịch vụ hướng Netron
- `daemon.module.ts` — kết nối module Titan
- `daemon-client.ts` — RPC client có kiểu dữ liệu (được CLI sử dụng)
- `daemon-entry.ts` — điểm vào độc lập
- `daemon-scheduler.ts` — trình lập lịch tác vụ định kỳ
- `pid-manager.ts` — khóa tệp PID + quét kiểm tra trạng thái sống
- `daemon-state-store.service.ts` — lưu trữ trạng thái SQLite có giao dịch
- `state-store.ts` — snapshot ứng dụng và ý định thực thi
- `execution-owner.ts` — thực thể sở hữu ứng dụng độc lập
- `backend-supervisor.ts` — trình bảo vệ backend
- `backend-upgrade.ts` — chuyển giao backend đã được xác thực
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

Một master chuẩn bị cơ sở dữ liệu control-plane của mình trước khi Titan khởi tạo háo hức (eagerly initialize) các provider. CLI chạy nền trước, CLI chạy tách rời và trình giám sát gốc đều dùng chung luồng này. Biến môi trường `OMNITRON_DATABASE_URL` được cấu hình sẽ sử dụng cơ sở dữ liệu được cung cấp mà không cần tạo container PostgreSQL cục bộ. Cờ `--no-infra` bỏ qua bước cấp phát Docker, nhưng vẫn khởi tạo schema của master thông qua trình chạy migration dùng chung của Kysera. Một slave giữ nguyên vòng đời SQLite của nó và không kết nối tới PostgreSQL.

Trong quá trình chuyển giao backend, giai đoạn này chỉ xác minh tính tương thích của schema; nó không cấp phát hay thực hiện migration. Các lỗi cơ sở dữ liệu hoặc migration sẽ dừng quá trình khởi động trước khi giành quyền thực thể sở hữu thường trú hoặc công bố các listener, đồng thời giữ nguyên nguyên nhân cụ thể trong chẩn đoán khởi động. Hãy chuẩn bị sẵn các thay đổi schema trước khi thay thế một backend.

`omnitron up` khởi chạy một daemon tách rời và giải phóng cả tham chiếu tiến trình con lẫn tham chiếu vòng lặp sự kiện IPC. CLI thoát sau các bước kiểm tra mức độ sẵn sàng trong khi daemon tiếp tục chạy. Luồng stderr khi khởi động được nối thêm vào nhật ký khởi động do lệnh báo cáo, bao gồm cả các lỗi xảy ra trước khi RPC khả dụng.

Nodes API cung cấp `getNodeDaemonStatus`, `getNodeDaemonHealth` và `getNodeDaemonMetrics` cho mọi node đã đăng ký. Các yêu cầu cục bộ sử dụng cùng các trình đọc daemon trực tiếp như CLI; các yêu cầu từ xa sử dụng mesh đã xác thực. `reachable: false` bao gồm lý do thất bại và không có câu trả lời. Đây không phải là một phán quyết về tình trạng sức khỏe, và lỗi từ xa không bao giờ quay về dùng dữ liệu của node cục bộ.

### Tắt trong quá trình khởi động {#shutdown-during-startup}

Daemon đăng ký bước dọn dẹp trước khi Titan cài đặt các trình xử lý tín hiệu của mình. Nếu `SIGTERM` hoặc `SIGINT` đến trong lúc khởi động, nó sẽ ngừng bắt đầu các pha khởi động mới và các stack đã bật. Tác vụ tắt đầu tiên của Titan sẽ chờ thao tác khởi động hiện tại và mọi lượt khởi tạo hoặc khởi động lại của trình theo dõi sức khỏe đang diễn ra hoàn tất trước khi bước dọn dẹp đóng tài nguyên của chúng. Thời hạn tắt hiện có của Titan vẫn được áp dụng: một thao tác không thể hoàn thành sẽ được báo cáo là lỗi tắt, không phải dọn dẹp thành công.

Quá trình khởi động bị gián đoạn sẽ không phát tín hiệu `daemon.started` hoặc trạng thái sẵn sàng của backend thay thế. Chẩn đoán khởi động vẫn là lỗi nếu một thao tác thực tế bị thất bại trong khi đang chờ tắt. Các ứng dụng của thực thể sở hữu thường trú vẫn tiếp tục chạy khi chỉ backend của nó kết thúc; lệnh `omnitron down` rõ ràng vẫn sẽ yêu cầu tắt ứng dụng. Trình giám sát vòng lặp sự kiện và trình xử lý tín hiệu tải lại được giải phóng cùng với backend.

## Trình quản lý PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Sở hữu tệp khóa daemon `~/.omnitron/daemon.pid`. Các trách nhiệm:

- **Chiếm giữ** khi khởi động: ghi `process.pid` vào tệp bằng thao tác mở độc quyền. Nếu tệp đã tồn tại và PID bên trong vẫn còn sống, hủy bỏ.
- **Xác minh chữ ký.** Tệp PID ghi lại `${process.pid}\n${process.argv[1]}\n` (PID cùng đường dẫn script điểm vào, `PidManager.currentSignature()`). Trước khi gửi tín hiệu tới một tiến trình đang chạy (`SIGTERM`/`SIGKILL`), `PidManager` xác minh thời gian sống thực tế của tiến trình trong OS (`readProcessLifetime(pid)`) để một PID được tái sử dụng không bao giờ bị gửi tín hiệu nhầm.
- **Dọn dẹp trạng thái cũ theo yêu cầu.** `cleanupStale(socketPath)` kiểm tra trạng thái sống và khả năng kết nối tới socket theo yêu cầu (chẳng hạn như trong `omnitron up` và `awaitExit`), đồng thời thu hồi khóa nếu tiến trình giữ trước đó bị sập mà chưa giải phóng khóa.
- **Giải phóng** khi nhận `SIGTERM` / `SIGINT` / thoát bình thường.

Khi `omnitron up` báo cáo "daemon already running", đây chính là bước kiểm tra đã được kích hoạt.

## Kho lưu trữ trạng thái — `state-store.ts` {#state-store--state-storets}

Lưu trữ bền vững ý định của daemon vào một hàng khóa/giá trị **dựa trên SQLite** (`DaemonStateStore`, khóa `state_kv` là `orchestrator:persisted-state`) đặt cùng vị trí với các bề mặt trạng thái khác của daemon (khóa PID, sổ đăng ký dự án, sổ đăng ký node, chỉ mục sao lưu). Các giao dịch ở chế độ WAL của SQLite loại bỏ rủi ro ghi dở dang mà công thức JSON cũ dùng `fsync` + đổi tên nguyên tử từng phải phòng tránh. Các thao tác ghi được tuần tự hóa qua một chuỗi promise nội bộ để các lần gọi `save()` liên tiếp không bao giờ xen kẽ nhau; các bên gọi sử dụng API đồng bộ và thao tác ghi thực tế được chờ hoàn tất ở chế độ nền.

Mỗi mục ứng dụng được lưu trữ ghi lại `name`, `pid`, `status`, `mode` (`classic` | `bootstrap`), `startedAt`, `restarts` và `port`:

| Chế độ      | Khi nào                                                               | Bố cục                                                        |
| ----------- | --------------------------------------------------------------------- | ------------------------------------------------------------- |
| `classic`   | Ứng dụng được khởi chạy qua trình khởi chạy classic (fork đơn)        | Một PID + trạng thái cho mỗi ứng dụng                         |
| `bootstrap` | Ứng dụng được khởi chạy qua trình giám sát PM (theo từng tiến trình)  | PID + trạng thái theo từng tiến trình, ứng dụng cha tổng hợp |

**Di chuyển dữ liệu cũ.** Trong lần khởi động đầu tiên của mã nguồn dựa trên SQLite, nếu tệp `~/.omnitron/state.json` cũ tồn tại, nó sẽ được đọc một lần, chuyển sang hàng SQLite và hủy liên kết. Sau đó tệp JSON sẽ không bao giờ xuất hiện lại.

Trạng thái được lưu bền vững trên mỗi lần chuyển đổi trạng thái (khởi động, dừng, sập, khởi động lại). Việc bản thân daemon bị sập vẫn giữ hàng dữ liệu ở trạng thái nhất quán — ở lần khởi động tiếp theo, daemon sẽ khôi phục (rehydrate) và khởi chạy lại bất kỳ thứ gì trước đó đang chạy.

### Quyền tệp và khóa SQLite {#file-permissions-and-sqlite-locks}

Trạng thái, chứng chỉ khôi phục và nhật ký ghi log sử dụng thư mục chỉ dành cho chủ sở hữu (`0700`) và tệp (`0600`) trên các hệ thống POSIX. Kiểm tra quyền trên một cơ sở dữ liệu SQLite đang mở sẽ thanh tra siêu dữ liệu mà không mở hoặc đóng một bộ mô tả nào khác. Việc đóng bất kỳ bộ mô tả nào cho cùng một inode có thể hủy bỏ các khóa SQLite của tiến trình, kể cả khi bộ mô tả đó chỉ được mở để thắt chặt quyền ([hướng dẫn khóa SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Nếu quyền hiện có cần sửa chữa, Omnitron thực hiện thao tác không theo liên kết (no-follow) và có kiểm tra chủ sở hữu trong một tiến trình Node ngắn hạn riêng biệt rồi xác minh kết quả. Các cơ sở dữ liệu đã ở chế độ riêng tư không cần tiến trình con. Liên kết tượng trưng và các liên kết cứng bổ sung đều bị từ chối. Cơ chế bảo vệ tương đương trên Windows phụ thuộc vào ACL của hệ điều hành; các chế độ POSIX không thiết lập kiểm soát truy cập trên Windows.

Hãy sử dụng API sao lưu trực tuyến của SQLite cho các cơ sở dữ liệu đang hoạt động. Không sao chép, thay thế hoặc xóa các tệp WAL/SHM của cơ sở dữ liệu đang chạy. Trạng thái khôi phục được giữ trong bộ nhớ không phải là bằng chứng đủ để kích hoạt: các chuyển đổi schema yêu cầu một chứng chỉ hiện hành, có thể đọc bền vững nhằm xác định backend và thực thể sở hữu đang chạy. `pnpm --filter @omnitron-dev/omnitron test:private-storage` kiểm tra cơ chế loại trừ trình ghi liên tiến trình, trình đọc lặp lại, khả năng hiển thị dữ liệu đã commit và quyền tệp đối chiếu với runtime đã biên dịch; bản dựng CI chạy lệnh này trước khi chấp nhận thay đổi. Các trình lập lịch tác vụ theo lô tin cậy sử dụng [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) áp dụng cùng các bất biến liên kết đơn `0700`/`0600` cộng với chế độ phòng thủ SQLite (`enableDefensive`).

## Trình lập lịch daemon — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Một tập hợp nhỏ các tác vụ định kỳ được đăng ký với `titan-scheduler` và gắn liền với vòng đời của daemon. `registerDaemonJobs()` kết nối:

| Tác vụ               | Chu kỳ                                               | Ghi chú                                                                                                                                                                 |
| -------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (mặc định 5 giây)      | Thăm dò trạng thái ứng dụng, ghi nhận qua `titan-metrics` (trên các master được quản lý có `storageRoots` ảo, được kiểm soát bởi [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)) |
| `log-rotation`       | 60 giây                                              | `LogManager.checkRotation`                                                                                                                                              |
| `session-cleanup`    | 5 phút                                               | Chỉ trên master (yêu cầu dịch vụ xác thực / PG)                                                                                                                         |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (mặc định 15 giây) | Master và slave (chạy ngay khi tiếp nhận, sau đó theo `healthCheckInterval`)                                                                                            |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (mặc định 15 giây) | Chỉ trên master (yêu cầu PG)                                                                                                                                            |

Các tác vụ chỉ dành cho master sẽ bị bỏ qua trên thiết lập một node độc lập nơi các dịch vụ xác thực / cảnh báo / fleet chưa được kết nối.

## Cấu hình Daemon {#daemon-configuration}

Cấu hình riêng của daemon (không phải cấu hình dự án / hệ sinh thái) nằm trong
đối tượng `DEFAULT_DAEMON_CONFIG` — hầu hết người vận hành không bao giờ chạm
tới nó. Các giá trị:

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
| `secrets.provider`                   | `file` (vault trực tiếp trong SQLite `daemon-state.db`) |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (đường dẫn nhập dữ liệu cũ)  |
| `healthMonitor.intervalMs`           | `60 000` (1 lần/phút)                           |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (lịch sử uptime)                           |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 giờ cho mỗi phân đoạn thanh)   |

Ghi đè thông qua các cờ CLI trên `omnitron up` hoặc qua tệp cấu hình
daemon (nâng cao — không thuộc cấu hình hệ sinh thái của dự án).

### Giới hạn yêu cầu của Console {#console-request-limits}

Daemon dùng chung một bộ giới hạn Netron cho cả HTTP và WebSocket. Cấu hình `requestRateLimit` trong phần cài đặt của daemon. Giá trị mặc định là 3.000 yêu cầu cho mỗi client và tổng cộng 6.000 yêu cầu trong mỗi cửa sổ 60 giây. Việc chuyển đổi giao thức truyền tải hoặc mở thêm tab khác đều tiêu thụ chung hạn mức này. Cài đặt cũ `httpRateLimit` cũng áp dụng cho cả hai trình lắng nghe. Nếu cả hai cài đặt cùng tồn tại, `requestRateLimit` sẽ được ưu tiên.

Cổng Console ghi đè `X-Forwarded-For` và `X-Real-IP` trên HTTP và WebSocket. Với mặc định `trustProxy: false`, các client đứng sau cùng một proxy sẽ dùng chung hạn mức địa chỉ socket của proxy đó. Chỉ đặt `trustProxy: true` khi quyền truy cập vào các trình lắng nghe upstream bị giới hạn chỉ dành cho proxy đáng tin cậy đó. Unix socket quản trị cục bộ có ranh giới truy cập hệ điều hành riêng. [Hạn mức yêu cầu Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Giao diện RPC — dịch vụ `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Daemon đăng ký `@Service({ name: 'OmnitronDaemon' })` trên
bus Netron. Đã xác minh từ
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Daemon kiểm tra các vai trò sau cho mỗi yêu cầu.

| Vai trò      | Thành viên                           | Phương thức                                                             |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Đọc control-plane | `viewer`, `operator`, `admin`, `service_role` đã xác thực | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Vận hành control-plane | `operator`, `admin`, `service_role` đã xác thực | `getEnv` (giá trị đã che giấu), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | chỉ `admin`                          | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| ẩn danh      | bất kỳ ai có quyền truy cập socket   | `ping` (allowAnonymous) |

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

`scale` yêu cầu một tiến trình pool đã khai báo tường minh và một số nguyên an toàn dương.
Phương thức này trả về `ProcessInfoDto` hiện có; hãy đọc `processes` để xem `instances`
quan sát được của pool đã chọn và `declaredInstances` không đổi. Việc thay đổi kích thước
có hiệu lực cho đến khi khởi động lại và vẫn giữ nguyên tính năng tự động điều chỉnh quy mô.
Owner thực thi các giới hạn đã cấu hình của pool và phải công bố `processPoolResize@1`; một
owner cũ hơn sẽ từ chối trước khi thay đổi trạng thái. Khả năng tùy chọn này không ngăn cản
việc cập nhật backend khi owner vẫn giữ nguyên.

`restartAfterChange` là thao tác làm mới mã nguồn tự động được sử dụng bởi chế độ
watch của SDK. Hãy cung cấp tên ứng dụng chuẩn, thế hệ (generation) và phiên bản khai báo
(declaration revision) quan sát được trong `getWatchStatus()`. Execution owner phải công bố
`sourceRefresh@1`; nó sẽ từ chối các liên kết cũ, chế độ watch đang tắt và các ứng dụng bản
phát hành cố định (pinned release) trước khi khởi động lại. Phản hồi chính là
`SourceRefreshReceipt` từ owner: `{ process, source }`. `process` xác nhận một thế hệ trực
tuyến mới; `source` mang cùng thế hệ đó cùng với `name`, `directory` và
`definitionRevision`. Không được dùng lượt đọc kiểm kê sau đó để thay thế cho
xác nhận này. Một bản dựng thành công đơn thuần không chứng minh rằng ứng dụng
đã nạp nó. Các kiểm tra sức khỏe của ứng dụng vẫn tách biệt với biên nhận làm mới.

#### Kiểm tra (`viewer`) {#inspection-viewer}

| Phương thức                                                     | Giá trị trả về                   |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto` (mỗi mục theo ứng dụng bao gồm `observedAt` tùy chọn) |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Bằng chứng artifact đã cài đặt theo từng ứng dụng |
| `getDependencyGraph({ name })`                                  | Đối tượng đồ thị                 |
| `inspectSourceWatch({ name })` | Quan sát mã nguồn hiện tại của ứng dụng và biên nhận gần nhất của owner |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Kiểm tra owner và môi trường {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` trả về
dấu bản dựng sạch của owner quan sát được. Node kiểm tra lease điều khiển
đang hoạt động của nó. Đối với owner cũ (legacy), nó xác minh tiến trình được giám sát và runtime đã niêm phong
trước khi kiểm tra lại lease. Việc thăm dò trạng thái thông thường không thực hiện quét đĩa.
Xem [chấp nhận bản phát hành ứng dụng](./releases.md#build-and-inspect).

`getEnv({ name })` trả về các giá trị môi trường đã được che giấu. `revealEnv({ name })`
yêu cầu quyền quản trị viên và chỉ trả về các giá trị rõ ràng sau khi cơ sở dữ liệu kiểm toán
xác nhận đã ghi lại. Một node không có bộ lưu trữ kiểm toán vẫn có thể trả về các giá trị đã được che giấu.

#### Điều khiển Watch (`operator`) {#watch-control-operator}

| Phương thức                                                     | Giá trị trả về                   |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Tạm giữ việc quan sát cho một ứng dụng và trả về biên nhận của nó |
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

#### Hệ thống RPC cấp thấp (`admin`) {#rpc-plumbing-admin}

| Phương thức                                                     | Giá trị trả về                   |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (bất cứ giá trị nào phương thức được gọi trả về) |

`exec` là nơi mà `omnitron exec api users findById u_42` định tuyến
qua. Phương thức này **yêu cầu quyền admin** — việc gọi các phương thức tùy ý trên một
ứng dụng được quản lý là một thao tác đặc quyền.

## Luồng xác thực {#auth-flow}

Việc xác thực được chủ ý tách biệt giữa các giao thức truyền tải:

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

Việc bỏ qua xác thực trên Unix socket là **có chủ ý**: chế độ tệp `0o600`
có nghĩa là chỉ UID của daemon mới có thể mở nó. Nếu hệ điều hành tin tưởng cho phép bạn
ghi vào socket, daemon sẽ tin tưởng yêu cầu đó. TCP và HTTP
luôn yêu cầu JWT.

## Client daemon — `daemon-client.ts` {#daemon-client--daemon-clientts}

API vận hành cung cấp client cục bộ định kiểu rõ ràng thông qua
`@omnitron-dev/omnitron/operations`. Client này kết nối tới Unix socket của
tiến trình sở hữu daemon và có cùng quyền hạn như CLI cục bộ. Hãy giữ nó trên
máy chủ vận hành, không đưa vào mã chạy trên trình duyệt.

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

Client cục bộ và client TCP cấp cụm chia sẻ chung cơ chế quản lý vòng đời kết nối. Các
lời gọi đồng thời dùng chung một lần thử kết nối; các handle dịch vụ được giữ lại sẽ tự kết nối lại sau khi
thay thế backend. Các bước kết nối, kiểm tra khả năng truy cập và ngắt kết nối có các giới hạn
riêng biệt. Phản hồi bị mất khi đang truyền sẽ từ chối lời gọi mà không phát lại yêu cầu.
`@omnitron-dev/omnitron/operations` cũng export `LONG_REQUEST_TIMEOUT`,
`assertExecutionCapabilities`, `PLATFORM_PROBE`, `parsePlatformProbe`,
`planProvisioning`, `summariseProvisioning`, `compileCustomRoutes` và
`verifyLocalAssets` (`LocalAssetProof`) phục vụ tự động hóa
máy chủ, xác minh tài nguyên tĩnh và kiểm tra năng lực thực thi. Xem
[client RPC sống lâu](./backend-handoff.md#long-lived-rpc-clients) trước khi
nâng cấp một ứng dụng có giữ lại client qua các lần thay thế backend.

## Tự động khởi động lại và backoff {#auto-restart-and-backoff}

Các ứng dụng kế thừa cấu hình `supervision` của hệ sinh thái. Ghi đè chúng cho
từng ứng dụng bằng `apps[].restartPolicy`. Theo mặc định, tối đa năm lần tự động khởi động lại
có thể bắt đầu trong một cửa sổ trượt 60 giây. Lần thử lại đầu tiên chờ 1 giây. Các lần
thử lại sau đó trong cùng cửa sổ áp dụng exponential backoff tối đa lên đến 30 giây.
Đặt `maxRestarts: 0` hoặc `enabled: false` trong chính sách khởi động lại của ứng dụng để
tắt cơ chế thử lại tự động.

Nếu một script classic dùng hết số lần thử lại và tiếp tục lỗi, tiến trình sở hữu sẽ đánh dấu nó là
`crashed`, phát sự kiện `app:escalated` và chờ mười phút trước khi thử lại
với hạn mức mới. Đối với các tiến trình con do Titan giám sát, việc dùng hết hạn mức
sẽ chấm dứt quá trình tự động phục hồi cho tiến trình con đó. Lỗi ở một tiến trình con trọng yếu sẽ được báo cáo leo thang
lên bộ giám sát của nó.

Dùng `omnitron stop <app>` trong thời gian backoff hoặc thời gian chờ nguội để hủy lần
khởi chạy đang chờ. Ứng dụng sẽ duy trì trạng thái đã dừng cho đến khi có yêu cầu khởi động mới. Khi sẵn sàng, chạy
`omnitron start <app>`. Đối với một stack đã dừng, dùng
`omnitron stack start <project> <stack>` để khôi phục đồng thời các ứng dụng của nó.

## Các kịch bản sự cố {#failure-scenarios}

| Tình huống | Hành động của daemon |
| ----------------------------------------- | ----------------------------------------------------------------- |
| Ứng dụng classic thoát trong quá trình dừng theo yêu cầu | Đánh dấu ứng dụng đã dừng |
| Ứng dụng classic thoát bất thường | Ghi nhận lần thoát và áp dụng chính sách khởi động lại đã cấu hình |
| Tiến trình con bị treo (không có heartbeat) | Kiểm tra sức khỏe thất bại; khởi động lại sau thời gian ân hạn |
| Bản thân daemon bị sập | systemd / launchd khởi động lại; trạng thái SQLite đã lưu được khôi phục lại |
| PID trong tệp khóa vẫn sống nhưng daemon bị treo | `omnitron kill` cưỡng bức xóa tệp khóa |
| Hai lệnh `omnitron up` chạy tranh chấp | Lệnh thứ hai không giành được khóa PID; thoát kèm lỗi |
| Lỗi lưu trữ khi ghi bền vững trạng thái | Ghi log ở mức error; trạng thái trong bộ nhớ tiếp tục hoạt động; thử lại ở lần flush tiếp theo |
| Đầy đĩa | Quá trình lưu bền vững trạng thái + ghi log báo lỗi rõ ràng |
| Phân mảnh cụm (cluster.enabled) | Bộ điều khiển bị phân mảnh mất quyền thuê PostgreSQL và hạ cấp thành follower; các worker từ chối thao tác không có fencing hoặc có epoch lỗi thời (xem [Chuyển đổi dự phòng cụm](./cluster.md#connectivity-loss-and-database-failover)) |

## Sổ tay vận hành {#operating-runbook}

| Mục tiêu | Lệnh |
| ------------------------------------- | ------------------------------------------------ |
| Daemon có đang hoạt động không? | `omnitron ping` |
| Những gì đang chạy ngay lúc này? | `omnitron status` / `omnitron --json status` |
| Tắt cưỡng bức | `omnitron down` (tắt êm) hoặc `omnitron kill` (cưỡng bức) |
| Áp dụng chính sách khởi động daemon đã thay đổi | Chuẩn bị và rà soát quy trình [thay thế backend](./backend-handoff.md), hoặc lên lịch khởi động lại |
| Xem tiến trình đang giữ khóa | `cat ~/.omnitron/daemon.pid` |
| Kiểm tra trạng thái thay thế/phục hồi | `omnitron backend status` |

Không xóa `daemon-state.db` để đặt lại một tiến trình: tệp này lưu thông tin đăng ký dự án và node,
kho bí mật được mã hóa (`state_kv`), ý định thực thi và
chỉ mục sao lưu (mọi tệp `secrets.enc` cũ đều được nhập vào `daemon-state.db`
và xóa bỏ ở lần tải đầu tiên). Chỉ khôi phục các kho lưu trữ này từ bản sao lưu đã được xác minh
kèm kế hoạch đánh giá mất dữ liệu và hoàn tác đã rà soát. Sử dụng các lệnh vòng đời ứng dụng và stack
thông thường cho các thay đổi tiến trình.

## Các thực hành cần tránh {#anti-patterns}

- **Chỉnh sửa thủ công cơ sở dữ liệu trạng thái của daemon.** Trạng thái bền vững nằm
  trong cơ sở dữ liệu SQLite (`~/.omnitron/data/daemon-state.db`), không phải là một
  tệp JSON chỉnh tay được. Lược đồ có thể thay đổi; việc can thiệp trực tiếp vào nó
  có nguy cơ làm hỏng lần khởi động lại tiếp theo. Nên dùng CLI để
  điều khiển các thay đổi trạng thái.
- **Chạy hai daemon trên cùng một thư mục `~/.omnitron/`.** Chúng sẽ
  xung đột giành khóa. Nhiều daemon cần các thư mục home
  khác nhau.
- **Mở cổng TCP mà không có khóa bí mật JWT.** Bất kỳ ai truy cập được
  cổng này tối thiểu đều có thể xem thông tin, và có thể vận hành / quản trị với các vai trò
  mặc định. Hãy cấu hình xác thực trước khi mở cổng `9700`.
- **Coi `kill` là thao tác thường quy.** Cưỡng bức dừng sẽ bỏ qua quy trình
  tắt êm — các log đang chờ có thể bị mất, các tiến trình con có thể bị
  chuyển quyền cha về init. Hãy dùng `down` trước.
- **Xóa tệp khóa khi daemon đang chạy.** Gây ra
  trạng thái không nhất quán khiến hai daemon có thể cùng khởi động sau đó.

## Cập nhật source runtime {#updating-a-source-runtime}

Ở chế độ coupled, daemon trực tiếp giám sát các tiến trình ứng dụng. Việc thay thế
nó đòi hỏi một khoảng thời gian bảo trì được kiểm soát. Tiến trình sở hữu thường trú có thể giữ lại các ứng dụng đang chạy
qua một đợt cập nhật backend. Kiểm tra chế độ thực thi được báo cáo trước khi
chọn [quy trình chuyển giao](./backend-handoff.md).

1. Ghi nhận bản build đang hoạt động, các stack đang bật, trạng thái ứng dụng và ID tiến trình trên node
   từ xa. Lưu lại cấu hình daemon, cơ sở dữ liệu tài khoản, sổ đăng ký dự án,
   các phụ thuộc runtime và các bản build cần thiết để hoàn tác. Giữ nguyên các volume dữ liệu
   bền vững và các bản đăng ký thử nghiệm hiện có.
2. Build và kiểm chứng riêng phiên bản đích. Sử dụng đúng phiên bản `packageManager`
   của kho mã và kiểm thử các phụ thuộc native với tệp thực thi Node
   được dịch vụ đã cài đặt sử dụng. Giữ trình quản lý gói ở một đường dẫn cố định
   mà dịch vụ đó có thể truy cập được.
3. Gỡ tải trình giám sát của hệ điều hành trước khi thay thế một bản checkout đang được theo dõi. Chờ các
   tiến trình ứng dụng thuộc quyền sở hữu dừng hẳn. Cập nhật fast-forward các bản sao làm việc sạch và cài đặt
   từ các tệp lockfile đã được xác minh; giữ nguyên các nhánh khác và cấu hình cục bộ.
4. Cài đặt adapter của từng ứng dụng nguồn và Titan từ lockfile cố định của nó.
   Chúng phải phân giải về cùng một gói Titan vật lý duy nhất. Daemon có thể dùng SDK riêng của
   nó. Kiểm tra năng lực của tiến trình sở hữu đang hoạt động khi nâng cấp một bản cài đặt
   cũ hơn. Các bản triển khai đã xuất bản sử dụng các tạo phẩm framework đã được ghim phiên bản của chúng.
5. Build daemon và Console từ cùng một bản sửa đổi, sau đó khôi phục cơ chế giám sát của hệ điều hành.
   Kiểm tra từng stack đang bật và các tiến trình con của nó so với đường cơ sở đã lưu.
   Việc daemon phản hồi không đồng nghĩa các ứng dụng của nó đã khởi động xong.
6. Tải lại Console và xác minh [kiểm soát truy cập](./access.md),
   [danh tính máy chủ SSH và các phiên làm việc](./terminal.md), sức khỏe ứng dụng và bản ghi
   kiểm toán. Xác nhận các tiến trình trên node từ xa vẫn giữ nguyên đối với một lần nâng cấp cục bộ.

Giữ nguyên vẹn các manifest thử nghiệm bất biến khi cây gói đã ghi nhận của chúng không
khả dụng. Hãy khôi phục môi trường gốc hoặc tạo một thử nghiệm được đăng ký
riêng biệt; việc thay đổi các mã băm cũ sẽ làm mất tính tái lập của thử nghiệm.


### Chuyển giao thực thi: ranh giới kiến trúc {#execution-handoff-architecture-boundary}

Ở chế độ coupled, daemon điều khiển sở hữu các bộ giám sát Titan PM, các kênh IPC
fork, các worker thread và cơ chế định tuyến ứng dụng. Các fork worker sẽ kết thúc khi tiến trình cha ngắt kết nối; bộ giám sát khi cha thoát
và tiến trình dọn dẹp khởi động nguội thực thi quyền sở hữu đó. Việc chỉ tắt `stopAll` hoặc
tái sử dụng PID sẽ hoặc làm mất các worker nội tiến trình, hoặc tạo ra các tiến trình không được quản lý.

Ở chế độ resident, một tiến trình sở hữu thực thi được giám sát riêng biệt sử dụng Titan PM để quản lý
các tiến trình ứng dụng, luồng, chính sách khởi động lại, thu thập log, số liệu đo lường và
sổ đăng ký tiến trình con qua các lần thay thế backend. Omnitron
giữ quyền điều phối dự án và RBAC, giao tiếp thông qua Netron RPC cục bộ có
xác thực. Một socket riêng tư và danh tính máy chủ bền vững phải được xác minh
trước khi bộ điều khiển có thể gắn vào; chỉ riêng sự tồn tại của PID không phải là bằng chứng danh tính.

Việc chuyển giao quyền sở hữu yêu cầu một fencing epoch tăng đơn điệu và chỉ một bên ghi đang hoạt động.
Chuẩn bị bộ điều khiển mới, đối chiếu cấu hình mong muốn của nó với sổ đăng ký thực tế của máy chủ,
sau đó chuyển giao quyền thuê bên ghi một cách nguyên tử. Các lệnh mang theo epoch
và định danh thao tác; máy chủ từ chối các bên ghi cũ và khử trùng lặp các lần thử lại.
Sự cố ngừng hoạt động của bộ điều khiển vẫn để công việc hiện có được giám sát, trong khi các thay đổi mới dừng lại
cho đến khi có thể xác minh được quyền hạn và quyền sở hữu. Dữ liệu đo từ xa có bộ đệm hữu hạn,
có thể quan sát được và tiếp tục hoạt động kèm xác nhận thay vì mất mát âm thầm.

Sử dụng [quy trình chuyển giao backend](./backend-handoff.md) để kiểm tra
năng lực, chuẩn bị ứng viên, chuyển đổi bộ điều khiển và xác minh hoàn tác. Việc di chuyển các worker ở chế độ coupled hiện có cần một lần khởi động lại có kiểm soát;
chỉ các worker đã thuộc quyền sở hữu của máy chủ thực thi mới có thể sống sót qua các bản cập nhật
daemon điều khiển về sau. Các runtime ứng dụng bất biến và các bản đăng ký thử nghiệm phải được tách
riêng khỏi các lần nâng cấp bộ điều khiển.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — vị trí của daemon trong
  bức tranh tổng thể
- [Bộ điều phối](./orchestrator.md) — thành phần mà daemon bàn giao ứng dụng tới
- [Tham chiếu dịch vụ](./services-reference.md) — toàn bộ 35 dịch vụ RPC của daemon (36 nếu tính cả `Health` được nhập vào, cộng với `OmnitronPreservedDataOwner` cục bộ trên máy chủ)
- [CLI](./cli.md) — mọi lệnh giao tiếp với daemon này
