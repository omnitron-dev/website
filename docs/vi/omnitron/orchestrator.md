---
sidebar_position: 5
id: "vi/omnitron/orchestrator"
slug: "/vi/docs/omnitron/orchestrator"
title: "Bộ điều phối"
description: "Quy trình khởi chạy theo từng ứng dụng — bootstrap, fork, theo dõi và bàn giao."
locale: "vi"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "08c870760fea48af"
---

# Bộ điều phối {#orchestrator}

Bộ điều phối (orchestrator) là quy trình khởi chạy theo từng ứng dụng của daemon. Daemon quyết định **khi nào** khởi chạy một ứng dụng; bộ điều phối xử lý **cách thức** thực hiện — định vị bootstrap, biên dịch TypeScript nếu cần, phân giải các phụ thuộc, fork đúng (các) tiến trình con, kết nối DI, gắn trình theo dõi tệp trong môi trường dev, giám sát sự cố (crash) và tắt sạch sẽ.

Đã xác minh đối chiếu với `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — dịch vụ cấp cao nhất
- `app-handle.ts` — trạng thái giám sát theo từng ứng dụng
- `bootstrap-loader.ts` — định vị + nạp bootstrap.{js,ts}
- `bootstrap-process.ts` — điểm vào bootstrap theo từng ứng dụng (cổ điển)
- `module-worker-process.ts` — điểm vào theo từng tiến trình (chế độ worker)
- `classic-launcher.ts` — fork bootstrap ở chế độ cổ điển
- `ts-compiler.ts` — biên dịch TypeScript JIT
- `file-watcher.ts` — tải lại nóng (hot reload) trong môi trường dev
- `dependency-resolver.ts` — thứ tự khởi động theo cấu trúc liên kết (topology)
- `service-router.ts` — định tuyến RPC tới các ứng dụng
- `process-janitor.ts` — thu dọn tiến trình mồ côi + zombie
- `build-service.ts` — gói build production / tarball
:::

## Hai chế độ khởi chạy {#two-launch-modes}

Bộ điều phối hỗ trợ hai mô hình khởi chạy ứng dụng riêng biệt. Chế độ được chọn hoàn toàn dựa trên khai báo `IEcosystemAppEntry`: các mục thiết lập `bootstrap` chạy ở **chế độ bootstrap (module-worker)**, trong khi các mục thiết lập `script` chạy ở **chế độ cổ điển (classic mode)**.

### Chế độ cổ điển {#classic-mode}

Một tiến trình con duy nhất chạy trực tiếp tệp `script` của mục khai báo trong một nhóm tiến trình tách biệt (detached process group). Điểm vào (entrypoint) đó chịu trách nhiệm khởi tạo mọi `Application`, mọi `@Module` và bất kỳ cơ chế quản lý tiến trình con nội bộ nào.

| Đặc điểm                       | Hành vi                                                                       |
| ------------------------------ | ----------------------------------------------------------------------------- |
| Số lượng fork                  | 1 cho mỗi ứng dụng                                                            |
| Bộ nhớ                         | Toàn bộ các module Titan trong một tiến trình                                 |
| Thời gian khởi động            | Cao hơn — nạp tất cả mọi thứ                                                  |
| Trường hợp sử dụng             | Các ứng dụng cũ (legacy), dịch vụ kiểu nguyên khối (monolith)                 |
| Cơ chế xử lý sự cố (crash)     | Phạm vi toàn ứng dụng; cả tiến trình dừng, daemon khởi động lại nó            |

### Chế độ module-worker (mặc định cho ứng dụng mới) {#module-worker-mode-default-for-new-apps}

Một tiến trình con cho mỗi `IProcessEntry` được khai báo trong `defineSystem({processes: [...]})`. Mỗi tiến trình con **chỉ** import tệp module của riêng tiến trình đó và chạy trực tiếp `Application.create(module)`.

| Đặc điểm                       | Hành vi                                                                                       |
| ------------------------------ | --------------------------------------------------------------------------------------------- |
| Số lượng fork                  | N — một cho mỗi `IProcessEntry` (× `instances`)                                               |
| Bộ nhớ                         | Tối thiểu trên mỗi tiến trình — chỉ những gì module đó sử dụng                                |
| Thời gian khởi động            | Thấp hơn trên mỗi tiến trình; tổng thời gian có thể tương đương nhưng có thể song song hóa    |
| Trường hợp sử dụng             | Các ứng dụng đa tiến trình hiện đại, pool worker, yêu cầu cô lập                              |
| Cơ chế xử lý sự cố (crash)     | Theo từng tiến trình; daemon chỉ khởi động lại tiến trình gặp lỗi                             |

Thiết lập `bootstrap` trên `IEcosystemAppEntry` cho chế độ module-worker (`defineSystem` với `processes: [...]`), hoặc `script` cho chế độ đơn tiến trình cổ điển.

## Handle ứng dụng {#app-handle}

`AppHandle` là bản ghi giám sát theo từng ứng dụng được lưu giữ bên trong bộ điều phối. Bản ghi này mang thông tin:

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

Mỗi ứng dụng có một `AppHandle`. Handle này tồn tại xuyên suốt các lần khởi động lại; tham chiếu `childProcess` / `supervisor` được thay thế sau mỗi lần khởi chạy lại.

## Quy trình khởi chạy {#launch-pipeline}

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

Bắt tay sẵn sàng (ready handshake) là bắt buộc — daemon không coi một ứng dụng là "đang chạy" cho đến khi có ít nhất một tiến trình con báo cáo sẵn sàng.

## Trình nạp bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Nạp `bootstrapPath` được khai báo tường minh trên `IEcosystemAppEntry.bootstrap`. Ở môi trường production, khi `bootstrapPath` trỏ tới `/src/<rel>.ts` và đầu ra build tương ứng `/dist/<rel>.js` tồn tại, `bootstrap-loader.ts` tự động ánh xạ sang tệp đã biên dịch đó (`toCompiledPath()`); nó không tự động dò tìm các tệp `<cwd>/dist/bootstrap.js` hoặc `<cwd>/src/bootstrap.ts` chưa được khai báo.

Khi tệp được phân giải là TypeScript, nó được định tuyến qua trình biên dịch TS nhúng. Khi tệp đã là JS được biên dịch sẵn, nó thực hiện `import` trực tiếp.

## Trình biên dịch TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Trình đọc khai báo biên dịch các định nghĩa bootstrap TypeScript bằng esbuild để Node thuần có thể kiểm tra cấu trúc liên kết (topology) mới nhất trước khi khởi động các worker. Các tác vụ đọc khai báo, build worker và build lại khi theo dõi tệp đều dùng chung `runtime-package-resolution.ts`:

- Các phụ thuộc workspace TypeScript được biên dịch cùng với các import tương đối, decorator và thuộc tính tham số hàm tạo (constructor parameter properties). Các export của gói chỉ hỗ trợ ESM (ESM-only) vẫn hoạt động.
- Các gói SDK và registry đã biên dịch được giữ ở dạng external, bảo toàn định danh module và DI đã cài đặt của chúng. Mỗi import giữ lại đúng phụ thuộc được chọn từ gói gốc của nó, bao gồm cả phiên bản phụ thuộc riêng tư của một thư viện.
- Các đường dẫn external được tính tương đối theo **thư mục đầu ra vật lý**. Một dự án đã đăng ký có thể là một symlink thư mục; Node phân giải symlink đó khi import đầu ra. Việc dùng độ sâu từ vựng (lexical depth) sẽ tạo ra đường dẫn phụ thuộc không hợp lệ. Đường dẫn ESM cũng bảo toàn khoảng trắng, `#` và `%` thông qua mã hóa URL.

Hãy kiểm chuẩn một stack phát triển thông qua đường dẫn đã đăng ký của nó, bao gồm cả mọi symlink, chứ không chỉ qua bản checkout vật lý. Kiểm tra lần khởi chạy đầu tiên, một chỉnh sửa trên thư viện dùng chung kích hoạt build lại theo dõi, và một lần khởi động lại thủ công mới sau khi tắt chế độ theo dõi. Điều này giúp kiểm tra cùng một chính sách biên dịch mà resident owner sử dụng.

> Module này được đánh dấu `@deprecated` — được thay thế bởi `BuildService`, vốn đóng gói (bundle) sẵn mọi điểm vào. Module này được giữ lại để làm phương án dự phòng cho bootstrap-loader và tương thích với classic-launcher.

| Hành vi                          | Khi nào                                                                                                                            |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Biên dịch mới                    | Khởi động nguội (cold start); trượt cache (theo mtime của mã nguồn)                                                                |
| Tái sử dụng kết quả đã cache     | `mtime` của mã nguồn không đổi kể từ lần biên dịch trước                                                                           |
| Lỗi biên dịch                    | Được ném ra (thrown) — hiển thị tới bên gọi                                                                                        |
| Source map                       | Không xuất ra (`sourcemap: false`)                                                                                                 |
| Vị trí xuất ra                   | Nằm cạnh mã nguồn dưới dạng `<name>.omnitron-compiled.mjs` (được gitignore), tự xóa (unlink) sau khi import trong luồng daemon — không dùng thư mục cache toàn cục |

## Bộ phân giải phụ thuộc — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Đọc đồ thị cấu trúc liên kết (topology) ngầm định từ các khai báo `topology` (`expose` / `access`) của mỗi tiến trình. Tính toán thứ tự khởi động sao cho **bên cung cấp (providers)** khởi động trước **bên tiêu thụ (consumers)**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Một tiến trình khai báo `topology: { access: ['SomeService'] }` sẽ đợi tiến trình khai báo `topology: { expose: true }` trên `SomeService` sẵn sàng. Các vòng phụ thuộc (cycles) được phát hiện và báo cáo dưới dạng lỗi cấu hình lúc khởi động.

## Bộ định tuyến dịch vụ — `service-router.ts` {#service-router--service-routerts}

Định tuyến các lệnh gọi RPC giữa bộ điều phối và từng tiến trình ứng dụng riêng lẻ. Khi lệnh `exec({name, service, method, args})` của daemon gửi đến, bộ định tuyến sẽ:

1. Tra cứu `AppHandle` theo tên ứng dụng.
2. Tìm tiến trình bên trong ứng dụng đang lưu trữ dịch vụ được yêu cầu (thông qua bản đồ dịch vụ đã khám phá).
3. Ủy quyền (proxy) lệnh gọi qua kênh truyền tải Netron của tiến trình đó.
4. Trả về kết quả.

Đối với chế độ pool (`instances > 1`), bộ định tuyến điều phối qua `execute()` của PM pool, thực hiện cân bằng tải giữa các instance theo chính sách lựa chọn ngẫu nhiên tốt nhất trong hai (power-of-two-choices — P2C).

## Trình theo dõi tệp — `file-watcher.ts` {#file-watcher--file-watcherts}

Trong chế độ dev (hoặc khi `watch` của ứng dụng được bật), bộ điều phối chạy một `FileWatcher` cho từng ứng dụng dựa trên `fs.watch({ recursive: true })` tích hợp sẵn của Node (không phải chokidar). Khi tệp thay đổi:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Các quy tắc phỏng đoán (heuristics):

- **Các ứng dụng chế độ bootstrap bỏ qua hoàn toàn `fs.watch`.** Đồ thị import của chúng được theo dõi chính xác bởi `BuildService` (esbuild `context.watch`), vốn biết chính xác tệp nào đóng góp vào gói bundle — việc chạy thêm `fs.watch` trên cùng cây thư mục đó sẽ tạo ra các kích hoạt khởi động lại trùng lặp và lệch pha (nguyên nhân chính gây ra bão khởi động lại ở chế độ dev).
- **Các ứng dụng cổ điển / không dùng bootstrap** sử dụng trình theo dõi `fs.watch`; khi có thay đổi, nó sẽ debounce rồi gọi `restartApp`.
- Thư mục theo dõi bị thiếu sẽ được ghi log ở mức **error** (nếu không, hot reload sẽ âm thầm hỏng), chứ không phải mức warn.
- **Biên dịch trước khi dừng & sự cố theo dõi (watch incidents):** trước khi dừng thế hệ đang phục vụ (serving generation), execution owner chuẩn bị toàn bộ các bundle tiến trình (hoặc biên dịch TypeScript cổ điển / chạy kiểm tra cú pháp Node trên JavaScript cổ điển). Một bản build thất bại sẽ giữ nguyên PID đang phục vụ và đăng ký theo dõi hiện tại, ghi lại một `SourceWatchReading` có cấu trúc (`build.state`, `attempt`, `accepted`, và `issue` đã được làm sạch hiển thị qua `omnitron watch status` và Console), đồng thời xóa các điểm vào đã biên dịch tạm thời thuộc quyền sở hữu khi tiến trình con thoát.

Thời gian debounce mặc định là **300 ms**, có thể ghi đè theo từng ứng dụng thông qua cấu hình `watch`; thao tác lưu của trình soạn thảo thường tạo ra nhiều sự kiện, vì vậy trình theo dõi gộp cả đợt sự kiện thành một lần khởi động lại duy nhất trong mỗi khoảng thời gian.

## Trình khởi chạy cổ điển — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Fork trực tiếp `entry.script` trong một nhóm tiến trình tách biệt (biên dịch `.ts` qua esbuild kèm phương án dự phòng `tsx`) và chờ đến khi sẵn sàng. Quản lý:

- Chuyển hướng stdio (stdio piping) để thu thập log.
- Chuyển tiếp tín hiệu (`SIGTERM` → tiến trình con).
- Phát hiện sự cố (crash) thông qua quan sát mã thoát (exit-code) và dọn dẹp các điểm vào đã biên dịch tạm thời thuộc quyền sở hữu khi tiến trình con thoát (được bỏ qua bởi trình theo dõi tệp).
- Bộ đếm thời gian giãn cách (backoff timer) khi khởi động lại do crash theo từng ứng dụng.

## Điểm vào module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Lớp tương thích `@Process` dùng chung mà worker-runtime của PM khởi tạo cho mỗi mục cấu trúc liên kết (topology) dựa trên module (một cho mỗi `IProcessEntry`). Bộ điều phối kết nối các lớp này thông qua một `ProcessSupervisor` của PM thay vì fork trực tiếp tệp này. Mỗi worker sẽ:

1. Nhận `bootstrapPath` + `processName` thông qua `init(bootstrapPath, processName)`.
2. Nạp định nghĩa bootstrap để tìm `IProcessEntry` tương ứng.
3. Import tệp `module` của tiến trình.
4. Khám phá provider được gắn decorator `@Service` trong metadata của module.
5. Tạo một `Application` của Titan với module của mục khai báo.
6. Chạy vòng đời (`onInit` → `onStart`; khi `activation: 'after-ready'` được khai báo, `hooks.prepare(app, signal)` trả về một `PreparedOperation`, và owner xác minh tất cả các worker cùng các probe trước khi gọi `claim` và một lần nữa trước khi gọi `activate`, xả hết các tác vụ đã chuẩn bị (drain) trước khi hủy bỏ (dispose) provider).
7. Phơi bày (expose) các phương thức của dịch vụ qua Netron RPC và báo cáo sẵn sàng.

Một bất biến (invariant) quan trọng: tiến trình con chỉ import **duy nhất tệp module** được khai báo trong `IProcessEntry.module` — không phải toàn bộ bootstrap — do đó một ứng dụng có 10 tiến trình sẽ nạp 10 tập con mã nguồn tách rời nhau.

## Định danh Titan và đường dẫn ứng dụng đã cài đặt {#titan-identity-and-installed-application-paths}

Ứng dụng và bootstrap adapter của nó phải phân giải đến cùng một bản cài đặt Titan vật lý. Hai bản sao của cùng một phiên bản sẽ xuất ra các lớp `Container` khác nhau. Nếu cơ chế dependency injection báo lỗi không khớp định danh, hãy kiểm tra cả hai đường dẫn trong thông tin chẩn đoán khởi động và khôi phục bản cài đặt đã đóng băng của ứng dụng.

Cả daemon gắn kết lẫn daemon thường trú đều phân giải adapter từ các dependency hiện tại của ứng dụng. Một trình đọc mới chạy một lần cho mỗi thế hệ ứng dụng, vì vậy các tiến trình đơn lẻ và pool worker dùng chung adapter đã chọn. Adapter bị hỏng hoặc một bản cài đặt Titan khác sẽ ngăn quá trình khởi chạy. Khi chỉ có Titan được cài đặt, ứng dụng có thể sử dụng owner adapter phân giải đến chính Titan đó.

Chế độ coupled cũng chấp nhận một bootstrap thuần không cài đặt hoặc khai báo gói framework nào. Trong trường hợp đó, daemon tự cung cấp adapter của riêng nó.

Hành vi này được công bố dưới dạng năng lực của owner là `applicationRuntimeResolution: 1`, được báo cáo trong `execution.ownerCapabilities` bởi lệnh `omnitron status --json` và API trạng thái daemon dùng chung. Các owner cũ hơn có thể giữ lại kết quả phân giải gói Node qua các lần khởi động lại ứng dụng. Việc thay thế `node_modules` dưới cùng một đường dẫn bootstrap tuyệt đối khi đó có thể khởi chạy adapter cũ với ứng dụng mới. Chỉ cập nhật backend sẽ không cập nhật trình phân giải của owner. Hãy khôi phục SDK ứng dụng đồng nhất trước đó hoặc chuẩn bị quá trình chuyển đổi owner đã được kiểm định kèm theo tạm dừng ứng dụng và rollback.

Đối với bản cập nhật SDK phát triển, chỉ tạm dừng các source watcher và ứng dụng bị ảnh hưởng, thực hiện cài đặt dependency ở chế độ đóng băng như bình thường, sau đó khởi động lại các ứng dụng đó thông qua Omnitron để dựng lại các điểm vào của chúng. Giữ nguyên lựa chọn watcher của các dự án khác. Xác minh trạng thái sẵn sàng trước khi khôi phục lựa chọn ban đầu. Quá trình kiểm định phải thực thi cả nâng cấp lẫn rollback dưới cùng một resident owner; việc import thành công từ một shell mới không bao quát được lịch sử phân giải đã được lưu cache của owner đó.

Đối với ứng dụng đã cài đặt, hãy giữ mỗi phiên bản mã nguồn và các dependency của nó trong một thư mục vật lý riêng biệt. Giữ nguyên các đường dẫn đăng ký và trạng thái của dự án. Xác minh lần khởi chạy mới thông qua owner hiện tại, lặp lại thao tác khởi động ứng dụng thông thường và kiểm thử việc quay về bản cài đặt trước đó. Kiểm tra riêng các lệnh job khi một scheduled job khởi chạy trình thông dịch của riêng nó. Một stack phát triển cục bộ thông thường chạy trực tiếp trên working tree của nó.

## Trình dọn dẹp tiến trình — `process-janitor.ts` {#process-janitor--process-janitorts}

Tác vụ quét nền thực hiện thu hồi:

- **Tiến trình mồ côi (Orphans)** — các tiến trình con có `AppHandle` không còn
  tồn tại (ví dụ: daemon bị tắt giữa lúc đang spawn).
- **Tiến trình zombie (Zombies)** — các tiến trình con đã thoát nhưng mã trạng thái
  thoát chưa được thu thập.

Chạy định kỳ; không bao giờ quá hung hăng đến mức tắt nhầm các tiến trình con
hợp lệ. Sự tồn tại của janitor đảm bảo rằng việc khởi động lại daemon không
để lại rò rỉ các PID con mồ côi.

## Dịch vụ build — `build-service.ts` {#build-service--build-servicets}

Đóng gói trước từng điểm vào tiến trình (thông qua esbuild) vào thư mục
`.omnitron-build/` của ứng dụng để daemon import một tệp `bootstrap.js` đã
biên dịch duy nhất thay vì biên dịch lại mã nguồn mỗi lần khởi chạy. Đây là
luồng đóng gói tại runtime; nó cũng điều khiển trình theo dõi đồ thị import
của esbuild dùng cho hot reload ở chế độ bootstrap.

> Gói **tarball** triển khai cho `omnitron deploy build <app>` đi theo
> một luồng riêng: nó thông qua `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), thực hiện chạy `pnpm build` của
> ứng dụng, phân giải các workspace dependency và ghi ra
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. CLI sẽ
> báo cáo đường dẫn artifact, phiên bản, kích thước và checksum.

## Ngữ nghĩa nạp lại {#reload-semantics}

`omnitron reload <app>` kích hoạt nạp lại cuốn chiếu (rolling reload) ở những nơi được hỗ trợ:

- Ở **chế độ module-worker**: `ProcessSupervisor.restartChild()` khởi động lại tuần tự
  từng tiến trình con đã khai báo, **dừng lại ngay ở lỗi tiến trình con đầu tiên,
  thay đổi định danh hoặc hết thời gian chờ sức khỏe 30 giây** thay vì tiếp tục sang
  các tiến trình con tiếp theo. Các pool đa thực thể (`instances > 1`)
  rút tải các worker trong khi chuẩn bị các worker thay thế sẵn sàng; các tiến trình con
  đơn thực thể dừng và khởi động lại với một khoảng gián đoạn ngắn.
- Ở **chế độ classic** (hoặc bất kỳ ứng dụng nào không có supervisor): lùi trực tiếp về
  `restartApp(name)` (dừng rồi khởi động — không có fork song song).

(Bỏ qua `<app>` trong `omnitron reload` sẽ gọi `restartAll()`.)

## Điều khiển theo dõi (API vận hành) {#watch-control-operator-api}

Dịch vụ `OmnitronDaemon` cung cấp:

| Phương thức                               | Tác dụng                                              |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Bắt đầu theo dõi các ứng dụng được liệt kê (tất cả nếu bỏ trống) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Dừng tất cả trình theo dõi tệp                        |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }` trong đó mỗi mục mang `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Kiểm tra, tạm dừng hoặc tiếp tục theo dõi mã nguồn cho từng ứng dụng kèm biên nhận |

CLI cung cấp ngầm các tính năng này thông qua cờ `--no-watch`
trên `omnitron up` — tại runtime, bạn có thể bật/tắt mà không cần khởi động lại.

## Khả năng quan sát theo từng ứng dụng {#per-app-observability}

Mỗi ứng dụng được khởi chạy báo cáo:

- **log stdio** → được thu nhận bởi dịch vụ log-collector của daemon.
- **Chỉ số tiến trình** được daemon lấy mẫu. Các mẫu của worker đi đến controller thông qua replication outbox đã được xác thực.
- **Kiểm tra sức khỏe** → được bộ lập lịch sức khỏe của daemon thu thập.
- **Sẵn sàng / tắt** → bắt tay IPC trên kênh fork.

Orchestrator tích hợp công cụ đo kiểm vào mọi fork để các tín hiệu này
hoạt động tự động — các ứng dụng không cần phải đấu nối gì một cách tường minh
ngoài việc nạp các module `titan-health` / `titan-metrics`.

## Khôi phục lỗi {#failure-recovery}

| Triệu chứng                        | Phản ứng của Orchestrator                                     |
| ---------------------------------- | ------------------------------------------------------------- |
| Tiến trình con thoát với mã khác 0 | Áp dụng chính sách khởi động lại; backoff; lưu `restarts++`   |
| Tiến trình con hết thời gian chờ bắt tay sẵn sàng | Coi là lỗi khởi động; backoff; thử lại tối đa `maxRestarts` lần |
| Không khớp định danh container     | Hiển thị lỗi; đánh dấu ứng dụng là `crashed`; không tự động thử lại |
| Lỗi biên dịch TS                   | Hiển thị lỗi; nếu đang ở chế độ dev, watcher sẽ thử lại ở lần lưu tiếp theo |
| Không tìm thấy module bootstrap    | Đánh dấu `crashed`; hiển thị lỗi từ trình nạp                 |
| Janitor phát hiện tiến trình mồ côi | Gửi `SIGKILL` tới tiến trình mồ côi; ghi log                  |

## Các phản mẫu cần tránh {#anti-patterns}

- **Một bootstrap khổng lồ với nhiều `@Module` ở chế độ classic.**
  Nạp mọi thứ vào một tiến trình duy nhất. Nên ưu tiên chế độ module-worker
  với một tiến trình cho mỗi mối quan tâm.
- **Chọc trực tiếp vào cơ sở dữ liệu trạng thái của daemon để xóa một ứng dụng bị lỗi.**
  Hãy dùng `omnitron stop project/stack/app` để xử lý ứng dụng bị ảnh hưởng.
- **Bật trình theo dõi tệp trong môi trường production.** Gây lãng phí CPU và có nguy cơ
  vô tình hot-reload môi trường prod khi đẩy cấu hình. Các hệ sinh thái production
  nên đặt `watch: false` trên mục cấu hình stack hoặc app
  (hoặc khởi động daemon với `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Khai báo topology tuần hoàn.** Trình phân giải dependency
  sẽ phát hiện vòng lặp và từ chối khởi động. Hãy tái cấu trúc để phá vỡ
  vòng lặp (thường bằng cách đưa vào một module giao diện dùng chung mà cả hai
  bên cùng import).
- **Trộn lẫn chế độ classic và worker trong cùng một ứng dụng.** Hãy chọn một.
  Orchestrator có thể chạy song song cả hai chế độ, nhưng chỉ giữa các
  ứng dụng khác nhau — bên trong một ứng dụng, chế độ là toàn cục.

## Xác nhận dừng {#stop-acknowledgements}

Một ứng dụng chỉ được đánh dấu là `stopped` sau khi supervisor, nhóm tiến trình classic
và các topology pool của nó xác nhận đã kết thúc. Các pool thất bại giữ lại handle của chúng để
phục vụ khôi phục. Trình khởi chạy classic sử dụng trình trợ giúp kết thúc tiến trình của Titan; một
tín hiệu đã gửi hoặc thời gian chờ đã hết không thể trở thành một lần dừng thành công.

Quá trình tháo dỡ hạ tầng báo cáo các container thất bại và giữ lại quyền sở hữu stack cũng như
phần giữ chỗ cổng cho đến khi việc gỡ bỏ thành công. Xec Docker adapter phân giải tên
thành một ID container bất biến và xác minh sự vắng mặt của nó sau khi gỡ bỏ. Tên bị thay thế,
daemon không khả dụng hoặc yêu cầu bị từ chối đều là lỗi tường minh.

Xec Docker adapter bảo toàn thời gian chờ dừng nhẹ nhàng được yêu cầu và dành
thời gian cho xác nhận từ tầng vận chuyển. Nếu hết thời hạn, kết quả
là không xác định. Hãy kiểm tra container bằng ID gốc của nó trước khi thử lại hoặc
leo thang xử lý.

Việc rút dịch vụ RPC là một phần của quá trình xác nhận. Nếu rút thất bại, router của nó
sẽ được giữ lại để thử lại trong khi quá trình kết thúc tiến trình vẫn tiếp tục chạy. Các pool đã bị hủy sẽ từ chối
các lệnh spawn chạy nền đến muộn; việc hủy là trạng thái cuối cùng.

Owner lưu trữ một hàng rào SQLite có độ bền FULL cho mỗi project/stack. Nó gắn kết thao tác dừng
với chính xác các thế hệ handle và một định danh thao tác. Cơ chế tự động tiếp tục không thể
xóa bỏ một thao tác dừng có chủ đích. Xem [xác nhận dừng stack](./projects.md#confirmed-stack-stops)
để biết biên nhận controller/node, các điều kiện tiên quyết khi triển khai và các giới hạn cấp phát còn lại.

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — thành phần gọi orchestrator
- [Kiến trúc](./architecture.md) — vị trí của orchestrator trong hệ thống
- [titan-pm](../titan/modules/pm.mdx) — trình quản lý tiến trình mà
  orchestrator xây dựng dựa trên đó
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronDaemon.exec`
  định tuyến qua bộ định tuyến dịch vụ
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
