---
sidebar_position: 5
id: "vi/omnitron/orchestrator"
slug: "/vi/docs/omnitron/orchestrator"
title: "Trình điều phối"
description: "Pipeline khởi chạy cho từng ứng dụng — bootstrap, fork, theo dõi thay đổi và bàn giao."
locale: "vi"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "e9d493c3a569ace8"
---

# Trình điều phối {#orchestrator}

Trình điều phối là pipeline khởi chạy cho từng ứng dụng của daemon. Daemon quyết định **khi nào** khởi động một ứng dụng; trình điều phối đảm nhận **cách thức** — định vị bootstrap, biên dịch TypeScript nếu cần, phân giải các phụ thuộc, fork đúng (các) tiến trình con, kết nối DI, gắn bộ theo dõi tệp trong môi trường dev, giám sát sự cố crash và tắt gọn gàng.

Đã xác minh đối chiếu với `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — dịch vụ cấp cao nhất
- `app-handle.ts` — trạng thái supervisor cho từng ứng dụng
- `bootstrap-loader.ts` — định vị + tải bootstrap.{js,ts}
- `bootstrap-process.ts` — điểm vào bootstrap cho từng ứng dụng (chế độ classic)
- `module-worker-process.ts` — điểm vào cho từng tiến trình (chế độ worker)
- `classic-launcher.ts` — fork bootstrap ở chế độ classic
- `ts-compiler.ts` — biên dịch TypeScript JIT
- `file-watcher.ts` — hot reload trong môi trường dev
- `dependency-resolver.ts` — sắp xếp thứ tự khởi động theo topology
- `service-router.ts` — định tuyến RPC đến các ứng dụng
- `process-janitor.ts` — dọn dẹp tiến trình orphan + zombie
- `build-service.ts` — bundle / tarball cho production
:::

## Hai chế độ khởi chạy {#two-launch-modes}

Trình điều phối hỗ trợ hai mô hình khởi chạy ứng dụng riêng biệt. Chế độ được chọn hoàn toàn dựa trên khai báo `IEcosystemAppEntry`: các mục thiết lập `bootstrap` sẽ chạy ở **chế độ bootstrap (module-worker)**, trong khi các mục thiết lập `script` sẽ chạy ở **chế độ classic**.

### Chế độ classic {#classic-mode}

Một tiến trình con duy nhất chạy trực tiếp tệp `script` của mục khai báo trong một nhóm tiến trình tách rời. Điểm vào đó chịu trách nhiệm khởi tạo mọi `Application`, mọi `@Module` và bất kỳ hoạt động quản lý tiến trình con nội bộ nào.

| Đặc điểm                       | Hành vi                                                                 |
| ------------------------------ | ----------------------------------------------------------------------- |
| Số lượng fork                  | 1 trên mỗi ứng dụng                                                     |
| Bộ nhớ                         | Toàn bộ các module Titan trong một tiến trình                           |
| Thời gian khởi động            | Cao hơn — tải tất cả mọi thứ                                            |
| Trường hợp sử dụng             | Các ứng dụng kế thừa (legacy), dịch vụ kiểu nguyên khối (monolith)      |
| Ngữ nghĩa khi crash            | Toàn ứng dụng; cả tiến trình chết, daemon khởi động lại nó              |

### Chế độ module-worker (mặc định cho ứng dụng mới) {#module-worker-mode-default-for-new-apps}

Mỗi `IProcessEntry` được khai báo trong `defineSystem({processes: [...]})` tương ứng với một tiến trình con. Mỗi tiến trình con **chỉ** import tệp module của tiến trình đó và chạy trực tiếp `Application.create(module)`.

| Đặc điểm                       | Hành vi                                                                                  |
| ------------------------------ | ---------------------------------------------------------------------------------------- |
| Số lượng fork                  | N — một trên mỗi `IProcessEntry` (× `instances`)                                         |
| Bộ nhớ                         | Tối thiểu trên mỗi tiến trình — chỉ những gì module đó sử dụng                           |
| Thời gian khởi động            | Thấp hơn trên từng tiến trình; tổng thời gian có thể tương đương nhưng có thể song song hóa |
| Trường hợp sử dụng             | Ứng dụng đa tiến trình hiện đại, worker pool, yêu cầu cô lập                             |
| Ngữ nghĩa khi crash            | Theo từng tiến trình; daemon chỉ khởi động lại tiến trình gặp lỗi                        |

Thiết lập `bootstrap` trên `IEcosystemAppEntry` cho chế độ module-worker (`defineSystem` với `processes: [...]`), hoặc `script` cho chế độ đơn tiến trình classic.

## App handle {#app-handle}

`AppHandle` là bản ghi supervisor theo từng ứng dụng được lưu giữ bên trong trình điều phối. Nó mang thông tin:

```typescript
class AppHandle {
  readonly entry:      IEcosystemAppEntry;
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;        // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Timer for classic-mode crash restart backoff (cleared on explicit stop)
  crashRestartTimer:   ReturnType<typeof setTimeout> | null;
  // Restart accounting
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

Mỗi ứng dụng có một `AppHandle`. Handle này tồn tại xuyên suốt các lần khởi động lại; tham chiếu `childProcess` / `supervisor` sẽ được thay thế sau mỗi lần khởi chạy lại.

## Pipeline khởi chạy {#launch-pipeline}

```mermaid
sequenceDiagram
  participant D as Daemon
  participant Orch as Orchestrator
  participant BL as BootstrapLoader
  participant TSC as TS compiler
  participant DR as DepResolver
  participant CL as Launcher
  participant Child as Child process

  D->>Orch: launch(name)
  Orch->>BL: locate bootstrap path
  alt bootstrap is TypeScript (dev)
    BL->>TSC: compile to ESM
    TSC-->>BL: compiled artefact path
  end
  BL->>BL: import(bootstrap)
  BL-->>Orch: { mode, definition }
  alt mode = bootstrap (module-worker)
    Orch->>DR: resolve startup order
    DR-->>Orch: ordered processes
    loop per process
      Orch->>CL: fork module-worker-process.js
      CL-->>Child: spawn
      Child->>Child: init({bootstrapPath, processName})
      Child->>Child: Application.create(module)
      Child->>Child: onInit → onStart
      Child-->>Orch: ready handshake
    end
  else mode = classic
    Orch->>CL: fork entry.script (detached group)
    CL-->>Child: spawn
    Child->>Child: run script
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

Bắt tay sẵn sàng (ready handshake) là bắt buộc — daemon sẽ không coi một ứng dụng là "running" cho đến khi có ít nhất một tiến trình con báo cáo đã sẵn sàng.

## Trình tải bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Tải `bootstrapPath` được khai báo tường minh trên `IEcosystemAppEntry.bootstrap`. Trong môi trường production, khi `bootstrapPath` trỏ tới `/src/<rel>.ts` và tệp đầu ra build tương ứng `/dist/<rel>.js` tồn tại, `bootstrap-loader.ts` sẽ tự động ánh xạ sang tệp đã biên dịch đó (`toCompiledPath()`); nó không tự động dò tìm các tệp `<cwd>/dist/bootstrap.js` hay `<cwd>/src/bootstrap.ts` chưa được khai báo.

Khi tệp được phân giải là TypeScript, nó được định tuyến qua trình biên dịch TS nhúng. Khi tệp đã là JS được biên dịch sẵn, nó sẽ `import` trực tiếp.

## Trình biên dịch TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Trình đọc khai báo biên dịch các định nghĩa bootstrap TypeScript bằng esbuild để Node thuần có thể kiểm tra topology mới nhất trước khi khởi động các worker. Các thao tác đọc khai báo, build worker và rebuild khi theo dõi thay đổi dùng chung `runtime-package-resolution.ts`:

- Các phụ thuộc TypeScript trong workspace được biên dịch cùng với các import tương đối, decorator và thuộc tính tham số constructor của chúng. Các package export chỉ hỗ trợ ESM vẫn hoạt động bình thường.
- Các package SDK và registry đã biên dịch được giữ ở dạng external, bảo toàn danh tính module và DI đã cài đặt của chúng. Mỗi import giữ nguyên phụ thuộc được chọn từ package gốc của nó, bao gồm cả phiên bản phụ thuộc riêng tư của một thư viện.
- Các đường dẫn external được tính tương đối theo **thư mục đầu ra vật lý**. Một dự án đã đăng ký có thể là một symlink thư mục; Node phân giải symlink đó khi import tệp đầu ra. Việc sử dụng độ sâu từ vựng của nó sẽ tạo ra đường dẫn phụ thuộc không hợp lệ. Các đường dẫn ESM cũng bảo toàn dấu cách, `#` và `%` thông qua mã hóa URL.

Kiểm định một stack phát triển thông qua đường dẫn đã đăng ký của nó, bao gồm mọi symlink, chứ không chỉ qua bản checkout vật lý. Xác minh lần khởi chạy ban đầu, một chỉnh sửa thư viện dùng chung kích hoạt rebuild theo dõi, và một lần khởi động lại thủ công mới sau khi tắt chế độ watch. Điều này kiểm tra cùng chính sách biên dịch mà resident owner sử dụng.

> Module này đã `@deprecated` — được thay thế bởi `BuildService`, thành phần thực hiện pre-bundle mọi điểm vào. Nó được giữ lại để làm phương án dự phòng cho bootstrap-loader và tương thích với classic-launcher.

| Hành vi                         | Khi nào                                                                                                                           |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Biên dịch mới                   | Khởi động lạnh; trượt cache (theo mtime của mã nguồn)                                                                             |
| Tái sử dụng đầu ra đã cache     | `mtime` của mã nguồn không đổi kể từ lần biên dịch cuối                                                                           |
| Lỗi biên dịch                   | Được ném ra — hiển thị lên caller                                                                                                 |
| Source map                      | Không xuất ra (`sourcemap: false`)                                                                                                |
| Vị trí đầu ra                   | Nằm cạnh mã nguồn dưới dạng `<name>.omnitron-compiled.mjs` (được gitignore), bị hủy liên kết sau khi import trong đường dẫn daemon — không có thư mục cache toàn cục |

## Trình phân giải phụ thuộc — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Đọc đồ thị topology được suy ra từ các khai báo `topology` (`expose` / `access`) của từng tiến trình. Tính toán thứ tự khởi động sao cho **provider** khởi động trước **consumer**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Một tiến trình khai báo `topology: { access: ['SomeService'] }` sẽ chờ tiến trình khai báo `topology: { expose: true }` trên `SomeService` sẵn sàng. Các chu trình phụ thuộc được phát hiện và báo cáo là lỗi cấu hình khi khởi động.

## Bộ định tuyến dịch vụ — `service-router.ts` {#service-router--service-routerts}

Định tuyến các lời gọi RPC giữa trình điều phối và từng tiến trình ứng dụng riêng lẻ. Khi lệnh `exec({name, service, method, args})` của daemon gửi đến, bộ định tuyến sẽ:

1. Tra cứu `AppHandle` theo tên ứng dụng.
2. Tìm tiến trình trong ứng dụng đang lưu trữ dịch vụ được yêu cầu (thông qua bản đồ dịch vụ đã khám phá).
3. Chuyển tiếp lời gọi thông qua transport Netron của tiến trình đó.
4. Trả về kết quả.

Đối với chế độ pool (`instances > 1`), bộ định tuyến điều phối thông qua `execute()` của PM pool, cân bằng tải giữa các instance bằng chính sách power-of-two-choices (P2C).

## Bộ theo dõi tệp — `file-watcher.ts` {#file-watcher--file-watcherts}

Ở chế độ dev (hoặc khi tùy chọn `watch` của một ứng dụng được bật), trình điều phối chạy một `FileWatcher` cho từng ứng dụng được xây dựng trên `fs.watch({ recursive: true })` gốc của Node (không phải chokidar). Khi có tệp thay đổi:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Các quy tắc heuristic:

- **Các ứng dụng chế độ bootstrap bỏ qua hoàn toàn `fs.watch`.** Đồ thị import của chúng được theo dõi chính xác bởi `BuildService` (`context.watch` của esbuild), vốn biết chính xác tệp nào đóng góp vào bundle — việc chạy chồng thêm `fs.watch` trên cùng cây thư mục đó từng tạo ra các kích hoạt khởi động lại trùng lặp và lệch nhịp (một nguyên nhân chính gây ra bão khởi động lại ở chế độ dev).
- **Các ứng dụng chế độ classic / không dùng bootstrap** sẽ sử dụng bộ theo dõi `fs.watch`, bộ này khi có thay đổi sẽ thực hiện debounce rồi gọi `restartApp`.
- Một thư mục theo dõi bị thiếu sẽ được ghi log ở mức **error** (nếu không thì hot reload sẽ bị hỏng một cách âm thầm), chứ không phải mức warn.

Thời gian debounce mặc định là **300 ms**, có thể ghi đè cho từng ứng dụng thông qua cấu hình `watch`; thao tác lưu tệp của trình soạn thảo thường tạo ra nhiều sự kiện, vì vậy bộ theo dõi gộp một loạt sự kiện liên tiếp thành một lần khởi động lại duy nhất trong mỗi khoảng thời gian đó.

## Trình khởi chạy classic — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Fork trực tiếp `entry.script` trong một nhóm tiến trình tách rời (biên dịch `.ts` qua esbuild với phương án dự phòng `tsx`) và chờ trạng thái sẵn sàng. Thành phần này quản lý:

- Chuyển hướng stdio để thu thập log.
- Chuyển tiếp tín hiệu (`SIGTERM` → tiến trình con).
- Phát hiện crash thông qua việc quan sát mã thoát.
- Bộ đếm thời gian chờ tăng dần (backoff) khi khởi động lại sau crash theo từng ứng dụng.

## Điểm vào module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Lớp tổng quát tương thích `@Process` mà runtime worker của PM khởi tạo cho mỗi mục topology dựa trên module (một cho mỗi `IProcessEntry`). Trình điều phối kết nối các lớp này thông qua một `ProcessSupervisor` của PM thay vì fork trực tiếp tệp này. Mỗi worker:

1. Nhận `bootstrapPath` + `processName` của nó thông qua `init(bootstrapPath, processName)`.
2. Tải định nghĩa bootstrap để tìm `IProcessEntry` khớp tương ứng.
3. Import tệp `module` của tiến trình.
4. Khám phá provider được gắn decorator `@Service` trong metadata của module.
5. Khởi tạo một `Application` của Titan với module của mục khai báo.
6. Chạy vòng đời (`onInit` → `onStart`).
7. Phơi bày các phương thức của dịch vụ qua Netron RPC và báo cáo sẵn sàng.

Một bất biến quan trọng: tiến trình con chỉ import **một tệp module duy nhất** được khai báo trong `IProcessEntry.module` — chứ không phải toàn bộ bootstrap — vì vậy một ứng dụng có 10 tiến trình sẽ tải 10 tập con mã nguồn rời rạc nhau.

## Định danh Titan và đường dẫn ứng dụng đã cài đặt {#titan-identity-and-installed-application-paths}

Ứng dụng và bootstrap adapter của nó phải phân giải cùng một bản cài đặt Titan vật lý. Hai bản sao của cùng một phiên bản sẽ xuất ra các lớp `Container` khác nhau. Nếu dependency injection báo lỗi không khớp định danh (identity mismatch), hãy kiểm tra cả hai đường dẫn trong chẩn đoán khởi động và khôi phục bản cài đặt đã đóng băng (frozen) của ứng dụng.

Cả daemon gắn kết (coupled) và daemon thường trú (resident) đều phân giải adapter từ các dependency hiện tại của ứng dụng. Một trình đọc mới chạy một lần cho mỗi thế hệ (generation) ứng dụng, do đó các tiến trình đơn và các worker trong pool dùng chung adapter đã chọn. Adapter bị hỏng hoặc một bản cài đặt Titan khác sẽ ngăn không cho khởi chạy. Khi chỉ có Titan được cài đặt, ứng dụng có thể sử dụng owner adapter phân giải đúng bản Titan đó.

Chế độ coupled cũng chấp nhận một bootstrap thuần mà không cần cài đặt hay khai báo bất kỳ gói framework nào. Trong trường hợp đó, daemon sẽ tự cung cấp adapter của riêng mình.

Hành vi này được công bố dưới dạng capability của owner `applicationRuntimeResolution: 1`, được báo cáo trong `execution.ownerCapabilities` bởi lệnh `omnitron status --json` và API trạng thái daemon dùng chung. Các owner cũ hơn có thể giữ lại kết quả phân giải gói Node qua các lần khởi động lại ứng dụng. Việc thay thế `node_modules` dưới cùng một đường dẫn bootstrap tuyệt đối khi đó có thể khởi chạy adapter cũ đối với ứng dụng mới. Chỉ cập nhật backend sẽ không cập nhật trình phân giải của owner. Hãy khôi phục SDK ứng dụng nhất quán trước đó hoặc chuẩn bị quá trình chuyển đổi owner đủ điều kiện kèm theo tạm dừng ứng dụng và cơ chế rollback.

Đối với việc cập nhật SDK phát triển, chỉ tạm dừng các source watcher và ứng dụng bị ảnh hưởng, thực hiện cài đặt dependency đóng băng như bình thường, sau đó khởi động lại các ứng dụng đó thông qua Omnitron để build lại entry point của chúng. Giữ nguyên lựa chọn watcher của các dự án khác. Xác minh trạng thái sẵn sàng trước khi khôi phục lựa chọn ban đầu. Quá trình kiểm định (qualification) phải kiểm thử cả nâng cấp và rollback dưới cùng một resident owner; một lệnh import thành công từ shell mới không bao quát được lịch sử phân giải đã được cache của nó.

Đối với một ứng dụng đã cài đặt, hãy giữ mỗi phiên bản mã nguồn (code revision) và các dependency của nó trong một thư mục vật lý riêng biệt. Bảo toàn các đường dẫn đăng ký và trạng thái của dự án. Xác minh lần khởi chạy mới thông qua owner hiện có, lặp lại thao tác khởi động ứng dụng thông thường và kiểm thử việc quay lại bản cài đặt trước đó. Kiểm tra riêng các lệnh job khi một tác vụ định kỳ (scheduled job) tự khởi chạy trình thông dịch của riêng nó. Một stack phát triển cục bộ thông thường chạy trực tiếp từ cây làm việc (working tree) của nó.

## Bộ dọn dẹp tiến trình — `process-janitor.ts` {#process-janitor--process-janitorts}

Tác vụ quét nền thực hiện thu hồi:

- **Tiến trình mồ côi (Orphans)** — các tiến trình con mà `AppHandle` của chúng không còn tồn tại (ví dụ: daemon bị tắt giữa chừng khi đang spawn).
- **Tiến trình thây ma (Zombies)** — các tiến trình con đã thoát nhưng trạng thái thoát vẫn chưa được thu thập.

Chạy định kỳ; không bao giờ quá mạnh tay đến mức giết nhầm các tiến trình con hợp lệ. Sự tồn tại của janitor đảm bảo việc khởi động lại daemon không để lại rò rỉ các PID con mồ côi.

## Dịch vụ build — `build-service.ts` {#build-service--build-servicets}

Đóng gói trước từng entry point của tiến trình (qua esbuild) vào thư mục `.omnitron-build/` của ứng dụng để daemon import một tệp `bootstrap.js` đã biên dịch duy nhất thay vì biên dịch lại mã nguồn mỗi lần khởi chạy. Đây là luồng đóng gói runtime; nó cũng điều khiển trình theo dõi đồ thị import của esbuild dùng cho hot reload ở chế độ bootstrap.

> **Tarball** triển khai cho lệnh `omnitron deploy build <app>` đi theo một luồng riêng: nó đi qua `ArtifactBuilder` (`src/project/artifact-builder.ts`), thực thi `pnpm build` của ứng dụng, phân giải các workspace dependency và ghi ra `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. CLI sẽ báo cáo đường dẫn artifact, phiên bản, kích thước và checksum.

## Ngữ nghĩa nạp lại (reload) {#reload-semantics}

Lệnh `omnitron reload <app>` kích hoạt nạp lại cuốn chiếu (rolling reload) ở những nơi được hỗ trợ:

- Trong **chế độ module-worker**: `ProcessSupervisor.restartChild()` khởi động lại tuần tự từng tiến trình con đã khai báo. Các pool đa thực thể (`instances > 1`) rút tải (drain) các worker trong khi đưa các worker thay thế vào trạng thái sẵn sàng; các tiến trình con đơn thực thể dừng và khởi động lại với một khoảng gián đoạn ngắn.
- Trong **chế độ classic** (hoặc bất kỳ ứng dụng nào không có supervisor): quay về trực tiếp `restartApp(name)` (dừng rồi mới khởi động — không fork song song).

(Việc bỏ qua `<app>` trong `omnitron reload` sẽ gọi `restartAll()`.)

## Điều khiển theo dõi (operator API) {#watch-control-operator-api}

Dịch vụ `OmnitronDaemon` cung cấp:

| Phương thức                               | Tác dụng                                              |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Bắt đầu theo dõi các ứng dụng được liệt kê (tất cả nếu bỏ trống) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Dừng tất cả các trình theo dõi tệp (file watcher)     |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }` trong đó mỗi mục chứa `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Kiểm tra, tạm dừng hoặc tiếp tục theo dõi mã nguồn theo từng ứng dụng kèm biên nhận (receipt) |

CLI cung cấp gián tiếp các tính năng này thông qua cờ `--no-watch` trên lệnh `omnitron up` — tại thời điểm runtime, bạn có thể bật/tắt mà không cần khởi động lại.

## Khả năng quan sát theo từng ứng dụng {#per-app-observability}

Mỗi ứng dụng được khởi chạy báo cáo:

- **Nhật ký stdio** → được thu thập bởi dịch vụ log-collector của daemon.
- **Chỉ số tiến trình (Process metrics)** được lấy mẫu bởi daemon. Các mẫu từ worker đi tới controller thông qua outbox nhân bản đã xác thực.
- **Kiểm tra sức khỏe (Health probes)** → được kéo bởi bộ lập lịch kiểm tra sức khỏe (health scheduler) của daemon.
- **Sẵn sàng / tắt (Ready / shutdown)** → bắt tay IPC trên kênh fork.

Orchestrator gắn công cụ đo đạc (instrument) vào mọi tiến trình fork để các tín hiệu này hoạt động tự động — ứng dụng không cần phải kết nối gì thêm một cách tường minh ngoài việc nạp các module `titan-health` / `titan-metrics`.

## Khôi phục sau lỗi {#failure-recovery}

| Triệu chứng                                    | Phản ứng của Orchestrator                                            |
| ---------------------------------------------- | -------------------------------------------------------------------- |
| Tiến trình con thoát với mã khác 0             | Áp dụng chính sách khởi động lại; thực hiện backoff; lưu bền vững `restarts++` |
| Tiến trình con hết thời gian chờ bắt tay sẵn sàng | Xem như lỗi khởi động; thực hiện backoff; thử lại tối đa `maxRestarts` lần |
| Không khớp định danh container                 | Hiển thị lỗi; đánh dấu ứng dụng `crashed`; không tự động thử lại     |
| Lỗi biên dịch TS                               | Hiển thị lỗi; nếu ở chế độ dev, watcher sẽ thử lại ở lần lưu tiếp theo |
| Không tìm thấy module bootstrap                | Đánh dấu `crashed`; hiển thị lỗi từ trình nạp                        |
| Janitor phát hiện tiến trình mồ côi            | Gửi `SIGKILL` tới tiến trình mồ côi; ghi nhật ký                     |

## Các mẫu thiết kế cần tránh (Anti-patterns) {#anti-patterns}

- **Một tệp bootstrap khổng lồ với nhiều `@Module` ở chế độ classic.** Nạp mọi thứ vào một tiến trình duy nhất. Hãy ưu tiên chế độ module-worker với một tiến trình cho mỗi mối quan tâm.
- **Chỉnh sửa trực tiếp cơ sở dữ liệu trạng thái của daemon để xóa ứng dụng bị lỗi.** Hãy dùng `omnitron stop project/stack/app` để xử lý ứng dụng bị ảnh hưởng.
- **Bật trình theo dõi tệp (file watcher) trong môi trường production.** Gây lãng phí CPU và tiềm ẩn rủi ro vô tình hot-reload môi trường production khi đẩy cấu hình mới. Các hệ sinh thái production nên đặt `watch: false` trên mục khai báo stack hoặc ứng dụng (hoặc khởi động daemon với `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Khai báo topology bị phụ thuộc vòng.** Trình phân giải dependency sẽ phát hiện vòng phụ thuộc và từ chối khởi động. Hãy tái cấu trúc để phá vỡ vòng phụ thuộc (thường bằng cách tạo một module interface dùng chung để cả hai bên cùng import).
- **Trộn lẫn chế độ classic và worker trong cùng một ứng dụng.** Hãy chọn một chế độ duy nhất. Orchestrator có thể chạy song song cả hai chế độ, nhưng chỉ giữa các ứng dụng khác nhau — bên trong một ứng dụng, chế độ là toàn cục.

## Xác nhận dừng (Stop acknowledgements) {#stop-acknowledgements}

Một ứng dụng chỉ được đánh dấu là `stopped` sau khi supervisor, nhóm tiến trình classic và các topology pool của nó xác nhận đã kết thúc. Các pool thất bại sẽ giữ lại handle của chúng để phục vụ khôi phục. Trình khởi chạy classic sử dụng trình trợ giúp kết thúc tiến trình của Titan; việc chỉ gửi tín hiệu hoặc hết thời gian chờ không thể được coi là một lần dừng thành công.

Quá trình tháo dỡ hạ tầng sẽ báo cáo các container bị lỗi và giữ nguyên quyền sở hữu stack cũng như phần giữ chỗ cổng (port reservation) cho đến khi việc gỡ bỏ thành công. Xec Docker adapter phân giải tên thành một ID container bất biến và xác minh sự vắng mặt sau khi gỡ bỏ. Tên bị thay thế, daemon không khả dụng hoặc yêu cầu bị từ chối đều là các lỗi tường minh.

Xec Docker adapter bảo toàn thời gian gia hạn dừng (grace period) được yêu cầu và dành thời gian cho xác nhận truyền tải (transport acknowledgement). Nếu quá hạn, kết quả được coi là không xác định. Hãy kiểm tra container theo ID gốc của nó trước khi thử lại hoặc leo thang xử lý.

Việc rút đăng ký dịch vụ RPC là một phần của quá trình xác nhận. Nếu rút đăng ký thất bại, router của nó sẽ được giữ lại để thử lại trong khi quá trình kết thúc tiến trình vẫn tiếp tục chạy. Các pool đã bị hủy sẽ từ chối các lệnh spawn nền đến muộn; việc hủy bỏ là trạng thái cuối cùng.

Owner lưu trữ một hàng rào (fence) SQLite với độ bền vững FULL cho mỗi project/stack. Hàng rào này gắn việc dừng với chính xác các thế hệ handle và một định danh thao tác (operation identity). Cơ chế tự động tiếp tục không thể xóa bỏ một lệnh dừng có chủ đích. Xem [xác nhận dừng stack](./projects.md#confirmed-stack-stops) để biết thông tin về biên nhận của controller/node, các điều kiện tiên quyết khi triển khai và các giới hạn cấp phát còn lại.

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — thành phần gọi orchestrator
- [Kiến trúc](./architecture.md) — vị trí của orchestrator trong hệ thống
- [titan-pm](../titan/modules/pm.mdx) — trình quản lý tiến trình mà orchestrator xây dựng dựa trên
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronDaemon.exec` định tuyến qua service router
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
