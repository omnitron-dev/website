---
sidebar_position: 5
id: "vi/omnitron/orchestrator"
slug: "/vi/docs/omnitron/orchestrator"
title: "Bộ điều phối"
description: "Pipeline khởi chạy cho từng ứng dụng — bootstrap, fork, theo dõi tệp và bàn giao."
locale: "vi"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "9d558d7902eb47d5"
---

# Bộ điều phối {#orchestrator}

Bộ điều phối là pipeline khởi chạy cho từng ứng dụng của daemon. Daemon quyết định **khi nào** khởi động một ứng dụng; bộ điều phối xử lý **cách thức** — xác định vị trí bootstrap, biên dịch TypeScript nếu cần, phân giải các phụ thuộc, fork đúng (các) tiến trình con, kết nối DI, gắn bộ theo dõi tệp trong chế độ dev, giám sát sự cố crash và tắt tiến trình gọn gàng.

Đã kiểm chứng dựa trên `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — dịch vụ cấp cao nhất
- `app-handle.ts` — trạng thái giám sát cho từng ứng dụng
- `bootstrap-loader.ts` — định vị + nạp bootstrap.{js,ts}
- `bootstrap-process.ts` — điểm vào bootstrap cho từng ứng dụng (classic)
- `module-worker-process.ts` — điểm vào cho từng tiến trình (chế độ worker)
- `classic-launcher.ts` — fork bootstrap ở chế độ classic
- `ts-compiler.ts` — biên dịch TypeScript JIT
- `file-watcher.ts` — hot reload trong chế độ dev
- `dependency-resolver.ts` — thứ tự khởi động theo topology
- `service-router.ts` — định tuyến RPC đến các ứng dụng
- `process-janitor.ts` — thu dọn tiến trình orphan + zombie
- `build-service.ts` — bundle / tarball cho production
:::

## Hai chế độ khởi chạy {#two-launch-modes}

Bộ điều phối hỗ trợ hai mô hình khởi chạy ứng dụng riêng biệt. Chế độ được chọn nghiêm ngặt từ khai báo `IEcosystemAppEntry`: các mục đặt `bootstrap` chạy ở **chế độ bootstrap (module-worker)**, trong khi các mục đặt `script` chạy ở **chế độ classic**.

### Chế độ classic {#classic-mode}

Một tiến trình con duy nhất chạy trực tiếp tệp `script` của mục khai báo trong một nhóm tiến trình tách rời. Điểm vào đó chịu trách nhiệm tạo mọi `Application`, mọi `@Module` và mọi việc quản lý tiến trình con nội bộ.

| Đặc điểm                       | Hành vi                                                                  |
| ------------------------------ | ------------------------------------------------------------------------ |
| Số lần fork                    | 1 trên mỗi ứng dụng                                                      |
| Bộ nhớ                         | Tất cả module Titan trong một tiến trình                                 |
| Thời gian khởi động            | Lâu hơn — nạp toàn bộ mọi thứ                                            |
| Trường hợp sử dụng             | Các ứng dụng cũ, dịch vụ kiểu monolith                                   |
| Ngữ nghĩa khi crash            | Phạm vi toàn ứng dụng; toàn bộ tiến trình chết, daemon khởi động lại nó |

### Chế độ module-worker (mặc định cho ứng dụng mới) {#module-worker-mode-default-for-new-apps}

Một tiến trình con cho mỗi `IProcessEntry` được khai báo trong `defineSystem({processes: [...]})`. Mỗi tiến trình con **chỉ** import tệp module của tiến trình đó và chạy trực tiếp `Application.create(module)`.

| Đặc điểm                       | Hành vi                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------ |
| Số lần fork                    | N — một tiến trình cho mỗi `IProcessEntry` (× `instances`)                                 |
| Bộ nhớ                         | Tối thiểu theo từng tiến trình — chỉ những gì module đó sử dụng                            |
| Thời gian khởi động            | Thấp hơn trên mỗi tiến trình; tổng thời gian có thể tương đương nhưng có thể song song hóa |
| Trường hợp sử dụng             | Các ứng dụng đa tiến trình hiện đại, worker pool, yêu cầu cô lập                           |
| Ngữ nghĩa khi crash            | Theo từng tiến trình; daemon chỉ khởi động lại tiến trình gặp sự cố                        |

Đặt `bootstrap` trên `IEcosystemAppEntry` cho chế độ module-worker (`defineSystem` với `processes: [...]`), hoặc `script` cho chế độ đơn tiến trình classic.

## Đối tượng quản lý ứng dụng (App handle) {#app-handle}

`AppHandle` là bản ghi giám sát cho từng ứng dụng được lưu giữ bên trong bộ điều phối. Nó chứa:

```typescript
class AppHandle {
  get entry():         IEcosystemAppEntry; // updated via redefine()
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;             // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Restart accounting (classic crash-restart cooldown timers live on OrchestratorService.coolDownTimers)
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

Mỗi ứng dụng có một `AppHandle`. Đối tượng này tồn tại xuyên suốt các lần khởi động lại; tham chiếu `childProcess` / `supervisor` được thay thế sau mỗi lần khởi chạy lại.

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

Bắt tay sẵn sàng là bắt buộc — daemon không coi một ứng dụng là đang "chạy" cho đến khi có ít nhất một tiến trình con báo cáo sẵn sàng.

## Trình nạp bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Nạp `bootstrapPath` tường minh được khai báo trên `IEcosystemAppEntry.bootstrap`. Ở môi trường production, khi `bootstrapPath` trỏ đến `/src/<rel>.ts` và đầu ra build `/dist/<rel>.js` tương ứng tồn tại, `bootstrap-loader.ts` tự động ánh xạ sang tệp đã biên dịch đó (`toCompiledPath()`); nó không tự động dò tìm các tệp `<cwd>/dist/bootstrap.js` hoặc `<cwd>/src/bootstrap.ts` không được khai báo.

Khi tệp được phân giải là TypeScript, nó đi qua trình biên dịch TS nhúng. Khi đã là JS biên dịch sẵn, nó `import` trực tiếp.

## Trình biên dịch TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Trình đọc khai báo biên dịch các định nghĩa bootstrap TypeScript bằng esbuild để Node thuần có thể kiểm tra topology mới trước khi khởi động worker. Việc đọc khai báo, build worker và build lại khi theo dõi tệp dùng chung `runtime-package-resolution.ts`:

- Các phụ thuộc workspace TypeScript được biên dịch cùng các import tương đối, decorator và thuộc tính tham số constructor của chúng. Các export của gói chỉ hỗ trợ ESM hoạt động bình thường.
- Các gói SDK và registry đã biên dịch vẫn giữ ở dạng external, bảo toàn danh tính module và DI đã cài đặt của chúng. Mỗi lệnh import giữ nguyên phụ thuộc được chọn từ gói gốc của nó, bao gồm cả phiên bản phụ thuộc riêng của một thư viện.
- Các đường dẫn external là tương đối so với **thư mục đầu ra vật lý**. Một dự án đã đăng ký có thể là một symlink thư mục; Node phân giải symlink đó khi import đầu ra. Việc dùng độ sâu từ vựng sẽ tạo ra đường dẫn phụ thuộc không hợp lệ. Đường dẫn ESM cũng bảo toàn khoảng trắng, `#` và `%` thông qua mã hóa URL.

Hãy kiểm định một stack phát triển thông qua đường dẫn đã đăng ký của nó, bao gồm mọi symlink, chứ không chỉ qua bản checkout vật lý. Kiểm tra lần khởi chạy đầu tiên, một chỉnh sửa trên thư viện dùng chung kích hoạt việc build lại qua watch, và một lần khởi động lại thủ công mới sau khi tắt watch. Điều này kiểm tra cùng một chính sách biên dịch được dùng bởi owner thường trú.

| Hành vi                            | Khi nào                                                                          |
| ---------------------------------- | -------------------------------------------------------------------------------- |
| Biên dịch mới                      | Mỗi lần gọi `compileBootstrap` (không dùng cache mtime hoặc tái sử dụng giữa các lần khởi chạy) |
| Lỗi biên dịch                      | Được ném ra — hiển thị cho bên gọi                                               |
| Source map                         | External (`sourcemap: 'external'`) khi có truyền `onInputs`; ngược lại là `false` |
| Vị trí đầu ra                      | Nằm cạnh tệp nguồn dưới dạng dotfile độc quyền `0o600` `.${name}.<uuid>.omnitron-compiled.mjs` (được gitignore), bị hủy liên kết khi giải phóng / thoát tiến trình — không có thư mục cache toàn cục |

## Trình phân giải phụ thuộc — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Đọc đồ thị topology được suy ra từ các khai báo `topology` của từng tiến trình (`expose` / `access`). Tính toán thứ tự khởi động sao cho **nhà cung cấp** khởi động trước **bên tiêu thụ**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Một tiến trình khai báo `topology: { access: ['SomeService'] }` sẽ đợi tiến trình khai báo `topology: { expose: true }` cho `SomeService` sẵn sàng. Các chu trình được phát hiện và báo cáo là lỗi cấu hình khi khởi động.

## Bộ định tuyến dịch vụ — `service-router.ts` {#service-router--service-routerts}

Định tuyến các lời gọi RPC giữa bộ điều phối và từng tiến trình ứng dụng. Khi lệnh `exec({name, service, method, args})` của daemon đến, bộ định tuyến:

1. Tra cứu `AppHandle` theo tên ứng dụng.
2. Tìm tiến trình trong ứng dụng đang lưu trữ dịch vụ được yêu cầu (thông qua bản đồ dịch vụ đã khám phá).
3. Chuyển tiếp lời gọi qua giao vận Netron của tiến trình đó.
4. Trả về kết quả.

Đối với chế độ pool (`instances > 1`), bộ định tuyến điều phối thông qua `execute()` của PM pool, thực hiện cân bằng tải giữa các instance bằng chính sách power-of-two-choices (P2C).

## Bộ theo dõi tệp — `file-watcher.ts` {#file-watcher--file-watcherts}

Ở chế độ dev (hoặc khi `watch` của ứng dụng được bật), bộ điều phối chạy một `FileWatcher` cho từng ứng dụng được xây dựng trên `fs.watch({ recursive: true })` gốc của Node (không phải chokidar). Khi tệp thay đổi:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Các quy tắc thực nghiệm:

- **Các ứng dụng chế độ bootstrap bỏ qua hoàn toàn `fs.watch`.** Đồ thị import của chúng được theo dõi chính xác bởi `BuildService` (esbuild `context.watch`), vốn biết chính xác những tệp nào đóng góp vào bundle — việc chạy thêm `fs.watch` trên cùng cây thư mục đó sẽ tạo ra các kích hoạt khởi động lại trùng lặp và lệch pha (nguyên nhân chính gây ra bão khởi động lại ở chế độ dev).
- **Các ứng dụng classic / không dùng bootstrap** nhận bộ theo dõi `fs.watch`, khi có thay đổi sẽ debounce rồi gọi `restartApp`.
- Thư mục theo dõi bị thiếu được ghi log ở mức **error** (nếu không hot reload sẽ âm thầm hỏng), chứ không phải warn.
- **Biên dịch trước khi dừng & sự cố watch:** trước khi dừng thế hệ đang phục vụ, execution owner chuẩn bị tất cả bundle tiến trình (hoặc biên dịch TypeScript classic / chạy kiểm tra cú pháp Node trên JavaScript classic). Một bản build thất bại sẽ giữ nguyên PID đang phục vụ và đăng ký watch, ghi nhận một `SourceWatchReading` có cấu trúc (`build.state`, `attempt`, `accepted`, và `issue` đã được làm sạch hiển thị qua `omnitron watch status` và Console), đồng thời xóa các điểm vào đã biên dịch tạm thời thuộc quyền sở hữu khi tiến trình con thoát.

Thời gian debounce mặc định là **300 ms**, có thể ghi đè cho từng ứng dụng qua cấu hình `watch`; thao tác lưu của trình soạn thảo thường tạo ra nhiều sự kiện, vì vậy bộ theo dõi gộp một loạt sự kiện thành một lần khởi động lại duy nhất trong mỗi khoảng thời gian.

## Trình khởi chạy classic — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Fork trực tiếp `entry.script` trong một nhóm tiến trình tách rời (biên dịch `.ts` qua esbuild với cơ chế dự phòng `tsx`) và chờ trạng thái sẵn sàng. Quản lý:

- Chuyển hướng stdio để thu thập log.
- Chuyển tiếp tín hiệu (`SIGTERM` → tiến trình con).
- Phát hiện crash thông qua quan sát mã thoát và dọn dẹp các điểm vào đã biên dịch tạm thời thuộc quyền sở hữu khi tiến trình con thoát (bị bộ theo dõi tệp bỏ qua; các bộ đếm thời gian chờ hạ nhiệt khởi động lại khi crash của classic được quản lý bởi `OrchestratorService.coolDownTimers`).

## Điểm vào module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Lớp tổng quát tương thích `@Process` mà runtime worker của PM khởi tạo cho mỗi mục topology dựa trên module (một cho mỗi `IProcessEntry`). Bộ điều phối kết nối các lớp này thông qua `ProcessSupervisor` của PM thay vì fork trực tiếp tệp này. Mỗi worker:

1. Nhận `bootstrapPath` + `processName` thông qua `init(bootstrapPath, processName)`.
2. Nạp định nghĩa bootstrap để tìm `IProcessEntry` tương ứng.
3. Import tệp `module` của tiến trình.
4. Khám phá provider được gắn decorator `@Service` trong metadata của module.
5. Tạo một Titan `Application` với module của mục đó.
6. Chạy vòng đời (`onInit` → `onStart`; khi khai báo `activation: 'after-ready'`, `hooks.prepare(app, signal)` trả về một `PreparedOperation`, và owner xác minh tất cả các worker và probe trước khi gọi `claim` và một lần nữa trước khi gọi `activate`, rút cạn công việc đã chuẩn bị trước khi hủy provider).
7. Phơi bày các phương thức của dịch vụ qua Netron RPC và báo cáo sẵn sàng.

Một bất biến quan trọng: tiến trình con chỉ import **duy nhất tệp module** được khai báo trong `IProcessEntry.module` — không phải toàn bộ bootstrap — do đó một ứng dụng có 10 tiến trình sẽ nạp 10 tập hợp mã tách biệt nhau.

## Định danh Titan và đường dẫn ứng dụng đã cài đặt {#titan-identity-and-installed-application-paths}

Ứng dụng và bootstrap adapter của nó phải phân giải đến cùng một bản cài đặt Titan vật lý. Hai bản sao của cùng một phiên bản sẽ xuất ra các lớp `Container` khác nhau. Nếu cơ chế dependency injection báo lỗi không khớp định danh, hãy kiểm tra cả hai đường dẫn trong chẩn đoán khởi động và khôi phục bản cài đặt đã cố định (frozen installation) của ứng dụng.

Cả daemon ghép nối (coupled) và daemon thường trú (resident) đều phân giải adapter từ các phụ thuộc hiện tại của ứng dụng. Một trình đọc mới chạy một lần cho mỗi thế hệ ứng dụng, vì vậy các tiến trình đơn lẻ và worker trong pool đều dùng chung adapter đã chọn. Một adapter bị hỏng hoặc một bản cài đặt Titan khác sẽ ngăn không cho khởi chạy. Khi chỉ cài đặt Titan, ứng dụng có thể sử dụng một owner adapter phân giải đến cùng bản Titan đó.

Chế độ coupled cũng chấp nhận một bootstrap thuần không cài đặt hay khai báo bất kỳ gói framework nào. Trong trường hợp đó, daemon sẽ tự cung cấp adapter của riêng nó.

Hành vi này được công bố dưới dạng năng lực của owner `applicationRuntimeResolution: 1`, được báo cáo trong `execution.ownerCapabilities` bởi `omnitron status --json` và API trạng thái daemon dùng chung. Các owner cũ hơn có thể giữ lại các kết quả phân giải gói Node qua các lần khởi động lại ứng dụng. Khi đó, việc thay thế `node_modules` dưới cùng một đường dẫn bootstrap tuyệt đối có thể khởi chạy adapter trước đó với ứng dụng mới. Việc chỉ cập nhật backend sẽ không cập nhật trình phân giải của owner. Hãy khôi phục SDK ứng dụng nhất quán trước đó hoặc chuẩn bị quá trình chuyển đổi owner đạt chuẩn với việc tạm dừng và rollback ứng dụng.

Đối với việc cập nhật SDK phát triển, chỉ tạm dừng các trình theo dõi mã nguồn (source watcher) và ứng dụng bị ảnh hưởng, thực hiện cài đặt phụ thuộc cố định bình thường, sau đó khởi động lại các ứng dụng đó thông qua Omnitron để build lại entry point của chúng. Giữ nguyên lựa chọn watcher của các dự án khác. Xác minh trạng thái sẵn sàng trước khi khôi phục lựa chọn ban đầu. Quá trình kiểm định (qualification) phải thực hành cả nâng cấp và rollback dưới một resident owner duy nhất; một lệnh import thành công từ một shell mới không bao quát được lịch sử phân giải đã được cache của nó.

Đối với ứng dụng đã cài đặt, hãy giữ mỗi bản sửa đổi mã và các phụ thuộc của nó trong một thư mục vật lý riêng biệt. Giữ nguyên các đường dẫn đăng ký và trạng thái của dự án. Xác minh lần khởi chạy mới thông qua owner hiện tại, lặp lại quy trình khởi động ứng dụng thông thường và kiểm thử việc quay lại bản cài đặt trước đó. Kiểm tra riêng các lệnh tác vụ khi một tác vụ định kỳ tự khởi chạy trình thông dịch riêng. Một stack phát triển cục bộ thông thường chạy trực tiếp trên working tree của nó.

## Bộ dọn dẹp tiến trình — `process-janitor.ts` {#process-janitor--process-janitorts}

Quét nền để thu hồi:

- **Tiến trình mồ côi (Orphans)** — các tiến trình con không còn `AppHandle`
  tương ứng (ví dụ: daemon bị tắt giữa chừng khi đang spawn).
- **Tiến trình zombie (Zombies)** — các tiến trình con đã thoát nhưng mã thoát
  của chúng chưa được thu thập.

Chạy định kỳ; không bao giờ quá gắt đến mức tắt nhầm các tiến trình con
hợp lệ. Sự tồn tại của janitor đảm bảo việc khởi động lại daemon không
để lại rò rỉ các PID con mồ côi.

## Dịch vụ build — `build-service.ts` {#build-service--build-servicets}

Đóng gói trước từng entry point của tiến trình (qua esbuild) vào thư mục
`.omnitron-build/` của ứng dụng để daemon chỉ import một tệp `bootstrap.js`
đã biên dịch duy nhất thay vì biên dịch lại mã nguồn mỗi lần khởi chạy.
Đây là luồng đóng gói tại runtime; nó cũng điều phối trình theo dõi đồ thị
import của esbuild dùng cho hot reload ở chế độ bootstrap.

> **Tarball** triển khai cho lệnh `omnitron deploy build <app>` đi theo một
> luồng riêng: nó đi qua `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), chạy lệnh `pnpm build` của ứng dụng,
> phân giải các phụ thuộc workspace, và ghi ra
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. CLI sẽ báo
> cáo đường dẫn artifact, phiên bản, kích thước và checksum.

## Ngữ nghĩa tải lại {#reload-semantics}

`omnitron reload <app>` kích hoạt tải lại cuốn chiếu (rolling reload) ở những nơi được hỗ trợ:

- Trong **chế độ module-worker**: `ProcessSupervisor.restartChild()` khởi động lại tuần tự từng
  tiến trình con đã khai báo, **dừng ngay ở tiến trình con đầu tiên gặp lỗi,
  thay đổi định danh hoặc hết thời gian chờ kiểm tra sức khỏe 30 giây** thay vì tiếp tục sang
  các tiến trình con tiếp theo. Các pool đa thực thể (`instances > 1`)
  rút cạn (drain) các worker cũ trong khi đưa các worker thay thế vào trạng thái sẵn sàng; các tiến trình con đơn thực thể dừng
  và khởi động lại với một khoảng gián đoạn ngắn.
- Trong **chế độ classic** (hoặc bất kỳ ứng dụng nào không có supervisor): lùi trực tiếp về
  `restartApp(name)` (dừng rồi khởi động — không fork song song).

(Bỏ qua `<app>` trong `omnitron reload` sẽ gọi `restartAll()`.)

## Điều khiển theo dõi (API vận hành) {#watch-control-operator-api}

Dịch vụ `OmnitronDaemon` cung cấp:

| Phương thức                                    | Tác dụng                                                |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Bắt đầu theo dõi các ứng dụng được liệt kê (tất cả nếu bỏ trống) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Dừng tất cả trình theo dõi tệp                                |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }` trong đó mỗi mục chứa `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Kiểm tra, tạm dừng hoặc tiếp tục theo dõi mã nguồn theo từng ứng dụng kèm biên nhận |

CLI cung cấp các điều khiển này một cách ngầm định thông qua cờ `--no-watch`
trên `omnitron up` — tại runtime, bạn có thể bật/tắt mà không cần khởi động lại.

## Khả năng quan sát theo từng ứng dụng {#per-app-observability}

Mỗi ứng dụng được khởi chạy báo cáo:

- **Log stdio** → được thu thập bởi dịch vụ thu thập log của daemon.
- **Số liệu tiến trình** được daemon lấy mẫu. Các mẫu của worker đi tới controller thông qua replication outbox đã xác thực.
- **Kiểm tra sức khỏe (Health probes)** → được bộ lập lịch kiểm tra sức khỏe của daemon kéo về.
- **Sẵn sàng / tắt (Ready / shutdown)** → bắt tay IPC trên kênh fork.

Orchestrator gắn công cụ đo đạc vào mọi tiến trình fork để các tín hiệu này hoạt động
tự động — ứng dụng không cần kết nối thủ công bất cứ thứ gì ngoài việc
nạp các module `titan-health` / `titan-metrics`.

## Khôi phục sự cố {#failure-recovery}

| Triệu chứng                            | Phản hồi của Orchestrator                                          |
| ---------------------------------- | -------------------------------------------------------------- |
| Tiến trình con thoát với mã khác 0               | Áp dụng chính sách khởi động lại; backoff; lưu lại `restarts++`           |
| Tiến trình con hết thời gian chờ ở bước bắt tay sẵn sàng | Coi như lỗi khởi động; backoff; thử lại tối đa `maxRestarts` lần     |
| Không khớp định danh Container        | Hiển thị lỗi; đánh dấu ứng dụng là `crashed`; không tự động thử lại              |
| Lỗi biên dịch TS                   | Hiển thị lỗi; nếu ở chế độ dev, watcher sẽ thử lại ở lần lưu tiếp theo |
| Không tìm thấy module bootstrap         | Đánh dấu `crashed`; hiển thị lỗi từ trình nạp                  |
| Janitor phát hiện tiến trình mồ côi               | Gửi `SIGKILL` tới tiến trình mồ côi; ghi log                                      |

## Các mẫu cần tránh {#anti-patterns}

- **Một tệp bootstrap khổng lồ với nhiều `@Module` trong chế độ classic.**
  Nạp mọi thứ vào một tiến trình duy nhất. Nên ưu tiên chế độ module-worker với
  mỗi tiến trình đảm nhận một mối quan tâm riêng.
- **Chọc thẳng vào DB trạng thái của daemon để xóa một ứng dụng bị crash.** Hãy dùng
  `omnitron stop project/stack/app` để xử lý ứng dụng bị ảnh hưởng.
- **Bật trình theo dõi tệp (file watcher) trên môi trường production.** Gây lãng phí CPU và có nguy cơ
  vô tình hot-reload môi trường prod khi đẩy cấu hình. Các hệ sinh thái production
  nên đặt `watch: false` trên mục stack hoặc app
  (hoặc khởi động daemon với `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Khai báo topology vòng lặp (cyclic).** Trình phân giải phụ thuộc
  sẽ phát hiện chu trình và từ chối khởi động. Hãy tái cấu trúc để phá vỡ
  chu trình (thường bằng cách: đưa vào một module giao diện dùng chung mà cả hai
  bên cùng import).
- **Trộn lẫn chế độ classic và worker trong cùng một ứng dụng.** Chỉ chọn một.
  Orchestrator có thể chạy song song cả hai chế độ, nhưng chỉ ở cấp độ giữa các
  ứng dụng khác nhau — bên trong một ứng dụng, chế độ là toàn cục.

## Xác nhận dừng {#stop-acknowledgements}

Một ứng dụng chỉ được đánh dấu là `stopped` sau khi supervisor, nhóm tiến trình classic
và các topology pool của nó xác nhận đã kết thúc. Các pool thất bại vẫn giữ lại handle của chúng để
khôi phục. Trình khởi chạy classic sử dụng trình trợ giúp kết thúc tiến trình của Titan; một tín hiệu đã gửi
hoặc thời gian chờ đã hết không thể trở thành một lượt dừng thành công.

Quá trình dọn dẹp hạ tầng báo cáo các container bị lỗi và giữ nguyên quyền sở hữu stack cũng như
các cổng đã đặt trước cho đến khi việc gỡ bỏ thành công. Xec Docker adapter phân giải tên
thành một ID container bất biến và xác minh sự vắng mặt sau khi gỡ bỏ. Tên bị thay thế,
daemon không khả dụng hoặc yêu cầu bị từ chối đều là lỗi tường minh.

Xec Docker adapter bảo toàn thời gian gia hạn dừng (stop grace period) được yêu cầu và dành
thời gian cho xác nhận truyền tải. Nếu quá hạn, kết quả
là không xác định. Hãy kiểm tra container theo ID ban đầu của nó trước khi thử lại hoặc
leo thang xử lý.

Việc rút dịch vụ RPC là một phần của quá trình xác nhận. Lần rút thất bại sẽ giữ lại
router của nó để thử lại trong khi việc kết thúc tiến trình vẫn tiếp tục chạy. Các pool đã bị hủy sẽ từ chối
các lần spawn nền đến muộn; việc hủy là trạng thái cuối cùng.

Owner lưu trữ một rào chắn (fence) SQLite với độ bền FULL theo từng project/stack. Nó gắn kết thao tác dừng
với các thế hệ handle chính xác và một định danh thao tác. Cơ chế tự động tiếp tục không thể
xóa bỏ một lượt dừng có chủ đích. Xem [xác nhận dừng stack](./projects.md#confirmed-stack-stops)
để biết biên nhận từ controller/node, điều kiện tiên quyết triển khai và các giới hạn cấp phát còn lại.

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — thành phần gọi orchestrator
- [Kiến trúc](./architecture.md) — vị trí của orchestrator trong hệ thống
- [titan-pm](../titan/modules/pm.mdx) — trình quản lý tiến trình mà
  orchestrator xây dựng dựa trên đó
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronDaemon.exec`
  định tuyến qua service router
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
