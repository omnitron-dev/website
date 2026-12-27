---
sidebar_position: 4
id: "vi/omnitron/daemon"
slug: "/vi/docs/omnitron/daemon"
title: "Tiến trình nền (Daemon)"
description: "Bộ giám sát chạy dài hạn — vòng đời, trạng thái và bề mặt RPC."
locale: "vi"
canonicalId: "omnitron/daemon"
canonicalSha256: "b30f0cebbd1a4b26"
---

# Tiến trình nền (Daemon) {#daemon}

Backend phục vụ CLI, Console và mạng lưới mesh. Ở chế độ ghép cặp (coupled mode) mặc định, nó cũng trực tiếp sở hữu các tiến trình ứng dụng. Chế độ thực thi thường trú tùy chọn (resident execution) giữ các tiến trình đó trong một chủ thể sở hữu riêng biệt để có thể thay thế backend mà không cần khởi động lại chúng. Xem [thay thế backend](./backend-handoff.md) để biết thông tin về cửa sổ bảo trì ban đầu, các môi trường được hỗ trợ, xác thực artifact và khôi phục.

Vòng đời bên dưới mô tả chế độ ghép cặp. Ở chế độ thường trú, việc ngừng hoạt động backend vẫn giữ nguyên chủ thể sở hữu; tuy nhiên, một lệnh tắt tường minh vẫn sẽ dừng các ứng dụng.

Đã được xác minh đối chiếu với `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — lớp daemon chính
- `daemon.rpc-service.ts` — dịch vụ hướng Netron
- `daemon.module.ts` — kết nối module Titan
- `daemon-client.ts` — RPC client định kiểu chặt (được sử dụng bởi CLI)
- `daemon-entry.ts` — điểm khởi chạy độc lập (standalone entrypoint)
- `daemon-scheduler.ts` — bộ lập lịch tác vụ định kỳ
- `pid-manager.ts` — khóa tệp PID + quét kiểm tra hoạt động (liveness sweep)
- `daemon-state-store.service.ts` — lưu trữ trạng thái SQLite hỗ trợ giao dịch
- `state-store.ts` — ảnh chụp (snapshot) ứng dụng và ý định thực thi
- `execution-owner.ts` — chủ thể sở hữu ứng dụng độc lập
- `backend-supervisor.ts` — trình giám hộ (guardian) backend
- `backend-upgrade.ts` — bàn giao backend đã được xác thực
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

Một nút master chuẩn bị cơ sở dữ liệu mặt phẳng điều khiển (control-plane) trước khi Titan khởi tạo sớm (eagerly) các provider. CLI chạy nền trước (foreground), CLI tách nền (detached) và trình giám sát gốc (native supervision) dùng chung đường dẫn này. Khi cấu hình `OMNITRON_DATABASE_URL`, hệ thống sử dụng cơ sở dữ liệu được cung cấp mà không tạo container PostgreSQL cục bộ. `--no-infra` bỏ qua bước cấp phát Docker, nhưng vẫn khởi tạo schema của master thông qua trình chạy migration Kysera dùng chung. Một nút slave giữ nguyên vòng đời SQLite của nó và không kết nối tới PostgreSQL.

Trong quá trình bàn giao backend, giai đoạn này chỉ xác minh tính tương thích của schema; nó không cấp phát hay thực hiện migration. Các lỗi cơ sở dữ liệu hoặc migration sẽ dừng quá trình khởi động trước khi giành quyền sở hữu tiến trình thường trú hoặc mở các listener, đồng thời bảo toàn nguyên nhân cụ thể trong thông tin chẩn đoán khởi động. Hãy chuẩn bị các thay đổi schema trước khi thay thế backend.

`omnitron up` khởi chạy một daemon tách nền và giải phóng cả tham chiếu tiến trình con lẫn vòng lặp sự kiện IPC. CLI thoát sau các bước kiểm tra sẵn sàng trong khi daemon tiếp tục chạy. Luồng stderr khi khởi động được nối vào nhật ký khởi động (boot log) do lệnh báo cáo, bao gồm cả các lỗi xảy ra trước khi RPC khả dụng.

Nodes API cung cấp `getNodeDaemonStatus`, `getNodeDaemonHealth` và `getNodeDaemonMetrics` cho mọi nút đã đăng ký. Các yêu cầu cục bộ sử dụng cùng bộ đọc daemon trực tiếp như CLI; các yêu cầu từ xa sử dụng mạng lưới mesh đã xác thực. `reachable: false` đi kèm lý do thất bại và không có dữ liệu phản hồi. Đây không phải là kết luận về tình trạng sức khỏe, và lỗi từ xa không bao giờ quay về dùng dữ liệu của nút cục bộ.

### Tắt trong khi khởi động {#shutdown-during-startup}

Daemon đăng ký trình dọn dẹp trước khi Titan cài đặt các trình xử lý tín hiệu của nó. Nếu `SIGTERM` hoặc `SIGINT` đến trong lúc khởi động, nó sẽ ngừng bắt đầu các pha khởi động mới và các stack đã bật. Tác vụ tắt đầu tiên của Titan chờ thao tác khởi động hiện tại và mọi lượt sinh tiến trình hoặc khởi động lại đang diễn ra của trình theo dõi sức khỏe (health-monitor) hoàn tất trước khi bước dọn dẹp đóng tài nguyên của chúng. Thời hạn tắt (shutdown deadline) hiện có của Titan vẫn được áp dụng: một thao tác không thể hoàn tất được báo cáo là lỗi tắt, không phải dọn dẹp thành công.

Một quá trình khởi động bị gián đoạn sẽ không phát thông báo `daemon.started` hay trạng thái sẵn sàng của backend thay thế. Thông tin chẩn đoán khởi động vẫn giữ trạng thái lỗi nếu một thao tác thực tế thất bại trong khi lệnh tắt đang chờ xử lý. Các ứng dụng của một chủ thể sở hữu thường trú vẫn tiếp tục chạy khi chỉ có backend của nó kết thúc; lệnh `omnitron down` tường minh vẫn yêu cầu tắt ứng dụng. Bộ theo dõi vòng lặp sự kiện và trình xử lý tín hiệu tải lại (reload) được giải phóng cùng với backend.

## Trình quản lý PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Sở hữu tệp khóa daemon `~/.omnitron/daemon.pid`. Trách nhiệm:

- **Chiếm quyền (Acquire)** khi khởi động: ghi `process.pid` vào tệp bằng thao tác mở độc quyền (exclusive open). Nếu tệp đã tồn tại và PID bên trong vẫn còn sống, hủy bỏ.
- **Xác minh chữ ký.** Tệp mang chữ ký khởi tạo tiến trình (PID + dấu vân tay thời điểm bắt đầu). Một PID cũ có cùng giá trị số với một tiến trình mới được tái sử dụng sẽ bị phát hiện và coi như đã chết.
- **Quét kiểm tra hoạt động (Liveness sweep).** Một lượt kiểm tra định kỳ đảm bảo chủ thể giữ khóa vẫn còn sống; thu hồi lại khóa nếu bên giữ đã bị sập mà chưa giải phóng.
- **Giải phóng (Release)** khi nhận `SIGTERM` / `SIGINT` / thoát bình thường.

Khi `omnitron up` báo "daemon already running", đây chính là bước kiểm tra đã kích hoạt.

## Kho lưu trữ trạng thái — `state-store.ts` {#state-store--state-storets}

Lưu trữ bền vững ý định của daemon vào một hàng khóa/giá trị **nền tảng SQLite** (`DaemonStateStore`, khóa `state_kv` là `orchestrator:persisted-state`) đặt cùng chỗ với các bề mặt trạng thái khác của daemon (khóa PID, sổ đăng ký dự án, sổ đăng ký nút, chỉ mục sao lưu). Các giao dịch SQLite ở chế độ WAL loại bỏ rủi ro ghi dở dang mà công thức JSON `fsync` + đổi tên nguyên tử (atomic-rename) cũ từng phải phòng tránh. Các thao tác ghi được tuần tự hóa qua một chuỗi promise nội bộ để các lời gọi `save()` liên tiếp không bao giờ xen kẽ nhau; bên gọi sử dụng API đồng bộ và thao tác ghi thực tế được chờ hoàn tất ở chế độ nền.

Mỗi mục ứng dụng được lưu ghi nhận `name`, `pid`, `status`, `mode` (`classic` | `bootstrap`), `startedAt`, `restarts` và `port`:

| Chế độ      | Khi nào                                                                                       | Bố cục                                                       |
| ----------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `classic`   | Ứng dụng được khởi chạy qua trình khởi chạy cổ điển (classic launcher, một lần fork đơn lẻ)    | Một PID + trạng thái cho mỗi ứng dụng                        |
| `bootstrap` | Ứng dụng được khởi chạy qua trình giám sát PM (theo từng tiến trình)                          | PID + trạng thái theo từng tiến trình, ứng dụng cha tổng hợp |

**Di chuyển dữ liệu cũ (Legacy migration).** Ở lần khởi động đầu tiên của mã nguồn dùng SQLite, nếu tệp `~/.omnitron/state.json` cũ tồn tại, nó sẽ được đọc một lần, di chuyển vào hàng SQLite và bị xóa liên kết (unlink). Sau đó tệp JSON sẽ không bao giờ xuất hiện lại.

Trạng thái được lưu bền vững ở mọi chuyển đổi trạng thái (khởi động, dừng, sập, khởi động lại). Bản thân daemon có sập thì hàng dữ liệu vẫn ở trạng thái nhất quán — ở lần khởi động tiếp theo, daemon khôi phục trạng thái (rehydrate) và khởi chạy lại bất cứ thứ gì trước đó đang chạy.

### Quyền tệp và khóa SQLite {#file-permissions-and-sqlite-locks}

Trạng thái, chứng chỉ khôi phục và nhật ký (log journal) sử dụng các thư mục chỉ dành cho chủ sở hữu (`0700`) và tệp (`0600`) trên các hệ thống POSIX. Việc kiểm tra quyền trên một cơ sở dữ liệu SQLite đang mở chỉ kiểm tra siêu dữ liệu mà không mở hay đóng một bộ mô tả tệp (descriptor) khác. Việc đóng bất kỳ bộ mô tả nào trỏ tới cùng một inode có thể hủy các khóa SQLite của tiến trình, bao gồm cả trường hợp bộ mô tả chỉ được mở để siết chặt quyền ([hướng dẫn khóa SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Nếu các quyền hiện tại cần sửa chữa, Omnitron thực hiện thao tác không đi theo liên kết tượng trưng (no-follow), có kiểm tra chủ sở hữu trong một tiến trình Node ngắn hạn riêng biệt và xác minh kết quả. Các cơ sở dữ liệu đã ở trạng thái riêng tư sẵn không cần tiến trình con. Liên kết tượng trưng (symbolic link) và các liên kết cứng (hard link) bổ sung đều bị từ chối. Cơ chế bảo vệ tương đương trên Windows phụ thuộc vào ACL của hệ điều hành; các mode POSIX không thiết lập quyền kiểm soát truy cập trên Windows.

Hãy sử dụng API sao lưu trực tuyến (online backup API) của SQLite cho các cơ sở dữ liệu đang hoạt động. Không sao chép, thay thế hoặc xóa các tệp WAL/SHM của cơ sở dữ liệu đang hoạt động. Một trạng thái khôi phục chỉ giữ trong bộ nhớ không phải là bằng chứng đủ để kích hoạt: các chuyển đổi schema yêu cầu một chứng chỉ hiện hành, có thể đọc bền vững nhằm định danh backend và chủ thể sở hữu đang chạy. `pnpm --filter @omnitron-dev/omnitron test:private-storage` kiểm tra việc loại trừ ghi liên tiến trình, nhiều bên đọc lặp lại, khả năng hiển thị dữ liệu đã commit và quyền tệp đối với runtime đã biên dịch; bản dựng CI chạy lệnh này trước khi chấp nhận các thay đổi.

## Bộ lập lịch daemon — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Một tập hợp nhỏ các tác vụ định kỳ được đăng ký với `titan-scheduler` và gắn liền với vòng đời của daemon. `registerDaemonJobs()` kết nối:

| Tác vụ               | Tần suất                                               | Ghi chú                                                    |
| -------------------- | ------------------------------------------------------ | ---------------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (mặc định 5 giây)        | Thăm dò trạng thái ứng dụng, ghi nhận qua `titan-metrics`  |
| `log-rotation`       | 60 giây                                                | `LogManager.checkRotation`                                 |
| `session-cleanup`    | 5 phút                                                 | Chỉ dành cho master (yêu cầu dịch vụ auth / PG)            |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (mặc định 15 giây)   | Chỉ dành cho master (yêu cầu PG)                           |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (mặc định 15 giây)   | Chỉ dành cho master (yêu cầu PG)                           |

Các tác vụ chỉ dành cho master được bỏ qua trên thiết lập một nút độc lập nơi các dịch vụ auth / alert / fleet không được kết nối.

## Cấu hình daemon {#daemon-configuration}

Cấu hình riêng của daemon (không phải cấu hình dự án / ecosystem) nằm trong đối tượng `DEFAULT_DAEMON_CONFIG` — hầu hết người vận hành không bao giờ đụng tới nó. Các giá trị:

| Trường                           | Mặc định                                   |
| -------------------------------- | ------------------------------------------ |
| `socketPath`                     | `~/.omnitron/daemon.sock`                  |
| `port` (TCP)                     | `9700`                                     |
| `host` (TCP)                     | `127.0.0.1`                                |
| `httpPort`                       | `9800`                                     |
| `pidFile`                        | `~/.omnitron/daemon.pid`                   |
| `stateFile`                      | `~/.omnitron/state.json`                   |
| `logDir`                         | `~/.omnitron/logs`                         |
| `role`                           | `master`                                   |
| `cluster.enabled`                | `false`                                    |
| `cluster.discovery`              | `postgres`                                 |
| `cluster.leaseTtlMs`             | `15 000 ms`                                |
| `cluster.heartbeatInterval`      | `2 000 ms`                                 |
| `secrets.provider`               | `file`                                     |
| `secrets.path`                   | `~/.omnitron/secrets.enc`                  |
| `healthMonitor.intervalMs`       | `60 000` (1 lần/phút)                      |
| `healthMonitor.concurrency`      | `20`                                       |
| `healthMonitor.offlineTimeoutMs` | `90 000`                                   |
| `healthMonitor.retentionDays`    | `90` (lịch sử uptime)                      |
| `healthMonitor.uptimeIntervalMs` | `86 400 000` (24 giờ cho mỗi đoạn thanh)   |

Ghi đè thông qua các cờ CLI trên `omnitron up` hoặc thông qua tệp cấu hình daemon (nâng cao — không thuộc cấu hình ecosystem của dự án).

### Giới hạn yêu cầu Console {#console-request-limits}

Daemon dùng chung một bộ giới hạn Netron cho cả HTTP và WebSocket. Cấu hình `requestRateLimit` trong phần cài đặt daemon. Giá trị mặc định là 3.000 yêu cầu cho mỗi client và tổng cộng 6.000 yêu cầu trong mỗi cửa sổ 60 giây. Việc chuyển đổi phương thức truyền tải hoặc mở thêm tab khác đều tiêu thụ chung hạn mức này. Thiết lập `httpRateLimit` cũ bao phủ cả hai listener. Nếu cả hai thiết lập cùng tồn tại, `requestRateLimit` sẽ được ưu tiên.

Cổng Console ghi đè `X-Forwarded-For` và `X-Real-IP` trên HTTP và WebSocket. Với mặc định `trustProxy: false`, các client đứng sau cùng một proxy sẽ dùng chung hạn mức theo địa chỉ socket của proxy đó. Chỉ đặt `trustProxy: true` khi quyền truy cập vào các listener phía thượng nguồn được giới hạn cho riêng proxy đáng tin cậy đó. Unix socket quản trị cục bộ có ranh giới truy cập hệ điều hành riêng. [Ngân sách yêu cầu Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Bề mặt RPC — dịch vụ `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Daemon đăng ký `@Service({ name: 'OmnitronDaemon' })` trên bus Netron. Đã được xác minh từ [`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Daemon kiểm tra các vai trò sau cho mỗi yêu cầu.

| Vai trò | Thành viên | Phương thức |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Đọc control-plane | `viewer`, `operator`, `admin`, `service_role` đã xác thực | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus` |
| Vận hành control-plane | `operator`, `admin`, `service_role` đã xác thực | `getEnv` (giá trị đã ẩn), `attestApplicationOwner` |
| `operator` | `operator`, `admin` | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch` |
| `admin` | chỉ `admin` | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| ẩn danh | bất kỳ ai có quyền truy cập socket | `ping` (allowAnonymous) |

### Các phương thức, theo mục đích {#methods-by-intent}

#### Vòng đời ứng dụng (`operator`) {#app-lifecycle-operator}

| Phương thức | Giá trị trả về |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })` | `ProcessInfoDto` |
| `startAll()` | `ProcessInfoDto[]` |
| `stopApp({ name, force?, timeout? })` | `{ success: boolean }` |
| `stopAll({ force? })` | `{ count: number }` |
| `restartApp({ name })` | `ProcessInfoDto` |
| `restartAfterChange({ name, generation, definitionRevision })` | `SourceRefreshReceipt` |
| `restartAll()` | `ProcessInfoDto[]` |
| `reloadApp({ name })` | `ProcessInfoDto` |
| `scale({ name, process, instances })` | `ProcessInfoDto` |

`scale` yêu cầu một process thuộc pool đã khai báo tường minh và một số nguyên an toàn dương.
Nó trả về `ProcessInfoDto` hiện có; hãy đọc `processes` để lấy `instances` quan sát được của pool đã chọn và `declaredInstances` không đổi. Việc thay đổi kích thước có hiệu lực cho đến khi khởi động lại và vẫn giữ nguyên tính năng tự động co giãn. Owner thực thi các giới hạn đã cấu hình của pool và phải công bố `processPoolResize@1`; các owner cũ hơn sẽ từ chối trước khi thay đổi trạng thái. Khả năng tùy chọn này không ngăn cản việc cập nhật backend khi owner vẫn giữ nguyên.

`restartAfterChange` là thao tác làm mới mã nguồn tự động được chế độ theo dõi (watch mode) của SDK sử dụng. Cung cấp tên ứng dụng chuẩn, thế hệ (generation) và phiên bản khai báo quan sát được trong `getWatchStatus()`. Execution owner phải công bố `sourceRefresh@1`; nó sẽ từ chối các ràng buộc cũ, việc theo dõi bị tắt và các ứng dụng đang ghim bản phát hành trước khi khởi động lại. Phản hồi là `SourceRefreshReceipt` chính xác từ owner: `{ process, source }`. `process` xác nhận một thế hệ trực tuyến mới; `source` mang cùng thế hệ đó cùng với `name`, `directory` và `definitionRevision`. Không được thay thế xác nhận này bằng một lượt đọc danh mục sau đó. Chỉ riêng việc build thành công không chứng minh được rằng ứng dụng đã nạp bản build đó. Các đầu dò sức khỏe của ứng dụng vẫn tách biệt với biên nhận làm mới.

#### Kiểm tra (`viewer`) {#inspection-viewer}

| Phương thức | Giá trị trả về |
| --------------------------------------------------------------- | -------------------------------- |
| `list()` | `ProcessInfoDto[]` |
| `getApp({ name })` | `ProcessInfoDto` |
| `status()` | `DaemonStatusDto` |
| `getMetrics({ name? })` | `AggregatedMetricsDto` |
| `getHealth({ name? })` | `AggregatedHealthDto` |
| `getLogs({ name?, lines? })` | `LogEntryDto[]` |
| `inspect({ name })` | `AppDiagnosticsDto` |
| `inspectInstalledArtifacts({ names })` | Bằng chứng artifact đã cài đặt theo từng ứng dụng |
| `getDependencyGraph({ name })` | Đối tượng đồ thị |
| `inspectSourceWatch({ name })` | Quan sát mã nguồn hiện tại của ứng dụng và biên nhận gần nhất từ owner |
| `getWatchStatus()` | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Kiểm tra owner và môi trường {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` trả về dấu build sạch của owner quan sát được. Node kiểm tra hợp đồng thuê (lease) controller đang hoạt động của nó. Đối với owner kế thừa, nó xác minh tiến trình được giám sát và runtime đã niêm phong trước khi kiểm tra lại lease. Việc thăm dò trạng thái thông thường không thực hiện quét đĩa. Xem [tiếp nhận bản phát hành ứng dụng](./releases.md#build-and-inspect).

`getEnv({ name })` trả về các giá trị biến môi trường đã bị ẩn. `revealEnv({ name })` yêu cầu quyền quản trị viên và chỉ trả về các giá trị rõ sau khi cơ sở dữ liệu kiểm toán xác nhận đã ghi. Một node không có lưu trữ kiểm toán vẫn có thể trả về các giá trị đã ẩn.

#### Điều khiển theo dõi (`operator`) {#watch-control-operator}

| Phương thức | Giá trị trả về |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })` | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Tạm giữ việc quan sát cho một ứng dụng và trả về biên nhận của nó |
| `resumeSourceWatch` | Khôi phục đăng ký được xác định bởi biên nhận đó |
| `disableWatch()` | `{ success: boolean }` |

#### Quản trị (`admin`) {#admin-admin}

| Phương thức | Giá trị trả về |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })` | `{ success: boolean }` |
| `reloadConfig()` | `{ success: boolean }` |
| `setMetricsEnabled({ name?, enabled })` | `{ success: boolean }` |

#### Heartbeat (ẩn danh) {#heartbeat-anonymous}

| Phương thức | Giá trị trả về |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()` | `{ uptime, version, pid }` |

#### Hạ tầng kết nối RPC (`admin`) {#rpc-plumbing-admin}

| Phương thức | Giá trị trả về |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })` | `unknown` (bất kỳ giá trị nào phương thức được gọi trả về) |

`exec` là nơi lệnh `omnitron exec api users findById u_42` định tuyến đi qua. Nó được **giới hạn quyền admin** — việc gọi các phương thức tùy ý trên một ứng dụng được quản lý là một thao tác đặc quyền.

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

Việc bỏ qua xác thực trên Unix socket là **có chủ đích**: chế độ tệp `0o600` có nghĩa là chỉ UID của daemon mới có thể mở nó. Nếu hệ điều hành tin tưởng cho phép bạn ghi vào socket, daemon sẽ tin tưởng yêu cầu đó. TCP và HTTP luôn yêu cầu JWT.

## Daemon client — `daemon-client.ts` {#daemon-client--daemon-clientts}

API vận hành cung cấp local client có định kiểu thông qua `@omnitron-dev/omnitron/operations`. Nó kết nối đến Unix socket của daemon owner và có cùng thẩm quyền với CLI cục bộ. Hãy giữ nó trên máy chủ vận hành, không đưa vào mã trình duyệt.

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

Các TCP client cục bộ và trên fleet dùng chung cơ chế xử lý vòng đời kết nối. Các lệnh gọi đồng thời dùng chung một nỗ lực kết nối; các handle dịch vụ được giữ lại sẽ tự kết nối lại sau khi thay thế backend. Thời gian kết nối, khả năng tiếp cận và hủy kết nối có các giới hạn riêng biệt. Một phản hồi bị mất khi đang truyền sẽ từ chối lệnh gọi mà không phát lại. Xem [các RPC client tồn tại lâu dài](./backend-handoff.md#long-lived-rpc-clients) trước khi nâng cấp một ứng dụng giữ lại client qua các lần thay thế backend.

## Tự động khởi động lại và backoff {#auto-restart-and-backoff}

Các ứng dụng kế thừa cấu hình `supervision` của hệ sinh thái. Ghi đè chúng cho một ứng dụng bằng `apps[].restartPolicy`. Mặc định, tối đa năm lần khởi động lại tự động có thể bắt đầu trong cửa sổ trượt 60 giây. Lần thử lại đầu tiên chờ 1 giây. Các lần thử lại tiếp theo trong cùng cửa sổ sử dụng cơ chế exponential backoff lên đến 30 giây. Đặt `maxRestarts: 0` hoặc `enabled: false` trong chính sách khởi động lại của ứng dụng để tắt tính năng thử lại tự động.

Nếu một script kiểu classic dùng hết số lần thử lại và tiếp tục thất bại, owner sẽ đánh dấu nó là `crashed`, phát sự kiện `app:escalated` và chờ mười phút trước khi thử lại với hạn mức mới. Đối với các tiến trình con được Titan giám sát, việc cạn kiệt hạn mức sẽ chấm dứt quá trình tự động khôi phục của tiến trình con đó. Lỗi ở một tiến trình con thiết yếu sẽ được leo thang lên supervisor của nó.

Sử dụng `omnitron stop <app>` trong thời gian backoff hoặc cool-down để hủy lượt khởi chạy đang chờ. Ứng dụng sẽ duy trì trạng thái dừng cho đến khi có yêu cầu khởi động mới. Khi sẵn sàng, hãy chạy `omnitron start <app>`. Đối với một stack đã dừng, sử dụng `omnitron stack start <project> <stack>` để khôi phục đồng thời các ứng dụng của nó.

## Các kịch bản lỗi {#failure-scenarios}

| Kịch bản | Hành động của daemon |
| ----------------------------------------- | ----------------------------------------------------------------- |
| Ứng dụng classic thoát trong quá trình dừng theo yêu cầu | Đánh dấu ứng dụng đã dừng |
| Ứng dụng classic thoát bất ngờ | Ghi nhận sự cố thoát và áp dụng chính sách khởi động lại đã cấu hình |
| Tiến trình con bị treo (không có heartbeat) | Đầu dò sức khỏe thất bại; khởi động lại sau thời gian ân hạn |
| Bản thân daemon bị sập | systemd / launchd khởi động lại; trạng thái SQLite đã lưu được nạp lại |
| PID trong tệp khóa vẫn sống nhưng daemon bị treo | `omnitron kill` buộc xóa tệp khóa |
| Hai lệnh `omnitron up` chạy tranh chấp | Lệnh thứ hai mất khóa PID; thoát với lỗi |
| Lỗi lưu trữ khi ghi trạng thái | Ghi log ở mức error; trạng thái trong bộ nhớ tiếp tục hoạt động; lần đồng bộ tiếp theo thử lại |
| Đầy ổ đĩa | Quá trình lưu trạng thái + log thất bại rõ ràng |
| Phân tách cụm (cluster.enabled) | Cả hai bên có thể bầu chọn leader; lệnh `step-down` thủ công sẽ giải quyết |

## Sổ tay vận hành {#operating-runbook}

| Mục tiêu | Lệnh |
| ------------------------------------- | ------------------------------------------------ |
| Daemon có đang chạy không? | `omnitron ping` |
| Những gì đang chạy hiện tại? | `omnitron status` / `omnitron --json status` |
| Buộc tắt | `omnitron down` (tắt êm) hoặc `omnitron kill` (buộc dừng) |
| Áp dụng chính sách khởi động daemon đã thay đổi | Chuẩn bị và rà soát quá trình [thay thế backend](./backend-handoff.md), hoặc lên lịch khởi động lại |
| Xem tiến trình đang giữ khóa | `cat ~/.omnitron/daemon.pid` |
| Kiểm tra trạng thái thay thế/khôi phục | `omnitron backend status` |

Không xóa `daemon-state.db` để đặt lại một tiến trình: tệp này cũng lưu trữ thông tin đăng ký dự án và node, ý định thực thi và chỉ mục sao lưu. Việc xóa `secrets.enc` sẽ phá hủy kho lưu trữ của file-provider. Chỉ khôi phục các kho lưu trữ này từ bản sao lưu đã được xác minh cùng với kế hoạch xử lý mất dữ liệu và hoàn nguyên đã được rà soát. Hãy sử dụng các lệnh vòng đời ứng dụng và stack thông thường để thay đổi tiến trình.

## Các mô hình cần tránh {#anti-patterns}

- **Chỉnh sửa thủ công cơ sở dữ liệu trạng thái của daemon.** Trạng thái bền vững được lưu trong cơ sở dữ liệu SQLite (`~/.omnitron/data/daemon-state.db`), không phải một tệp JSON có thể chỉnh sửa thủ công. Lược đồ có thể thay đổi; việc can thiệp trực tiếp có nguy cơ làm hỏng lần khởi động lại tiếp theo. Hãy ưu tiên dùng CLI để thực hiện các thay đổi trạng thái.
- **Chạy hai daemon trên cùng một thư mục `~/.omnitron/`.** Chúng sẽ tranh chấp tệp khóa. Nhiều daemon cần sử dụng các thư mục home khác nhau.
- **Mở cổng TCP mà không có bí mật JWT.** Bất kỳ ai kết nối được tới cổng này tối thiểu đều có thể kiểm tra thông tin, và có thể vận hành / quản trị với các vai trò mặc định. Hãy cấu hình xác thực trước khi mở cổng `9700`.
- **Coi `kill` là thao tác thường quy.** Việc buộc dừng bỏ qua quy trình tắt êm — các log đang chờ xử lý có thể bị mất, các tiến trình con có thể bị chuyển quyền cha về init. Hãy dùng `down` trước.
- **Xóa tệp khóa khi daemon đang chạy.** Gây ra trạng thái không nhất quán khiến hai daemon có thể cùng khởi chạy sau đó.

## Cập nhật source runtime {#updating-a-source-runtime}

Ở chế độ gắn kết, daemon trực tiếp giám sát các tiến trình ứng dụng. Việc thay thế nó đòi hỏi một khoảng thời gian bảo trì có kiểm soát. Trình sở hữu thường trú có thể giữ các ứng dụng tiếp tục chạy xuyên suốt quá trình cập nhật backend. Hãy kiểm tra chế độ thực thi được báo cáo trước khi chọn [quy trình chuyển giao](./backend-handoff.md).

1. Ghi nhận bản dựng đang hoạt động, các stack đã bật, trạng thái ứng dụng và ID tiến trình của các node từ xa. Lưu lại cấu hình daemon, cơ sở dữ liệu tài khoản, sổ đăng ký dự án, các gói phụ thuộc runtime và các bản dựng cần thiết để hoàn nguyên. Bảo toàn các volume dữ liệu bền vững và các bản đăng ký thử nghiệm hiện có.
2. Dựng và kiểm chứng bản sửa đổi đích một cách tách biệt. Sử dụng đúng phiên bản `packageManager` của kho mã nguồn và kiểm thử các gói phụ thuộc gốc bằng tệp thực thi Node mà dịch vụ đã cài đặt đang sử dụng. Giữ trình quản lý gói ở một đường dẫn cố định mà dịch vụ đó có thể truy cập được.
3. Gỡ bỏ trình giám sát của hệ điều hành trước khi thay thế bản checkout đang được theo dõi. Chờ các tiến trình ứng dụng thuộc quyền sở hữu dừng hẳn. Cập nhật fast-forward các bản sao làm việc sạch và cài đặt từ các lockfile đã được xác minh; giữ nguyên các nhánh khác và cấu hình cục bộ.
4. Cài đặt adapter của từng ứng dụng mã nguồn và Titan từ lockfile cố định của nó. Chúng phải phân giải về cùng một gói Titan vật lý duy nhất. Daemon có thể sử dụng SDK riêng của nó. Kiểm tra năng lực của trình sở hữu đang hoạt động khi nâng cấp từ bản cài đặt cũ hơn. Các bản triển khai đã phát hành sử dụng các artifact framework đã được ghim phiên bản.
5. Dựng daemon và Console từ cùng một bản sửa đổi, sau đó khôi phục trình giám sát của hệ điều hành. Kiểm tra từng stack đã bật và các tiến trình con của nó đối chiếu với trạng thái cơ sở đã lưu. Việc daemon phản hồi không đồng nghĩa với việc các ứng dụng của nó đã khởi động xong.
6. Tải lại Console và xác minh [kiểm soát truy cập](./access.md), [danh tính máy chủ SSH và các phiên làm việc](./terminal.md), tình trạng hoạt động của ứng dụng và các bản ghi kiểm toán. Xác nhận các tiến trình trên node từ xa vẫn giữ nguyên đối với một lần nâng cấp cục bộ.

Giữ nguyên vẹn các manifest thử nghiệm bất biến khi cây gói được ghi nhận của chúng không khả dụng. Hãy khôi phục môi trường gốc hoặc tạo một thử nghiệm được đăng ký riêng biệt; việc thay đổi các mã băm cũ sẽ làm mất tính tái lập của thử nghiệm.


### Chuyển giao thực thi: ranh giới kiến trúc {#execution-handoff-architecture-boundary}

Ở chế độ gắn kết, daemon điều khiển sở hữu các trình giám sát Titan PM, các kênh IPC dạng fork, các luồng worker và định tuyến ứng dụng. Các fork worker sẽ kết thúc khi tiến trình cha ngắt kết nối; bộ giám sát khi tiến trình cha dừng và bộ dọn dẹp khởi động nguội thực thi quyền sở hữu đó. Việc chỉ vô hiệu hóa `stopAll` hoặc tái sử dụng PID sẽ làm mất các worker chạy cùng tiến trình hoặc tạo ra các tiến trình không được quản lý.

Ở chế độ thường trú, một trình sở hữu thực thi được giám sát độc lập sử dụng Titan PM để quản lý các tiến trình ứng dụng, luồng, chính sách khởi động lại, thu thập log, số liệu và sổ đăng ký tiến trình con xuyên suốt các lần thay thế backend. Omnitron giữ vai trò điều phối dự án và RBAC, giao tiếp thông qua Netron RPC cục bộ đã được xác thực. Một socket riêng tư và danh tính máy chủ bền vững phải được xác minh trước khi một bộ điều khiển có thể gắn kết; riêng sự tồn tại của PID không phải là bằng chứng nhận dạng danh tính.

Việc chuyển giao quyền sở hữu đòi hỏi một epoch phân cách đơn điệu và chỉ một bên ghi đang hoạt động. Hãy chuẩn bị bộ điều khiển mới, đối chiếu cấu hình mong muốn của nó với sổ đăng ký thực tế của máy chủ, sau đó chuyển giao quyền thuê bên ghi một cách nguyên tử. Các lệnh mang theo epoch và định danh thao tác; máy chủ sẽ từ chối các bên ghi cũ và loại bỏ các lần thử lại trùng lặp. Sự cố gián đoạn bộ điều khiển vẫn giữ các tác vụ hiện có dưới sự giám sát, trong khi các thay đổi mới sẽ dừng lại cho đến khi xác thực được quyền hạn và quyền sở hữu. Dữ liệu đo từ xa có bộ đệm giới hạn, có thể quan sát được và khôi phục kèm xác nhận thay vì mất dữ liệu âm thầm.

Sử dụng [quy trình chuyển giao backend](./backend-handoff.md) để kiểm tra các năng lực, chuẩn bị ứng viên thay thế, chuyển đổi bộ điều khiển và xác minh khả năng hoàn nguyên. Việc di chuyển các worker đang ở chế độ gắn kết hiện tại cần một lần khởi động lại có kiểm soát; chỉ những worker đã thuộc quyền sở hữu của máy chủ thực thi mới có thể duy trì hoạt động qua các lần cập nhật control-daemon sau này. Các runtime ứng dụng bất biến và các bản đăng ký thử nghiệm phải được tách biệt khỏi quá trình nâng cấp bộ điều khiển.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — vị trí của daemon trong bức tranh tổng thể
- [Trình điều phối](./orchestrator.md) — thành phần mà daemon chuyển giao ứng dụng tới
- [Tham chiếu dịch vụ](./services-reference.md) — toàn bộ 19 dịch vụ RPC
- [CLI](./cli.md) — mọi lệnh giao tiếp với daemon này
