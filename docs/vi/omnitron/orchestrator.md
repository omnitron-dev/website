---
sidebar_position: 5
id: "vi/omnitron/orchestrator"
slug: "/vi/docs/omnitron/orchestrator"
title: "Bộ điều phối"
description: "Quy trình khởi chạy cho từng ứng dụng — bootstrap, fork, theo dõi tệp và bàn giao."
locale: "vi"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "663ff1f555d764bb"
---

# Bộ điều phối {#orchestrator}

Bộ điều phối là quy trình khởi chạy cho từng ứng dụng của daemon. Daemon quyết định **khi nào** khởi động một ứng dụng; bộ điều phối xử lý **cách thức** — định vị bootstrap, biên dịch TypeScript nếu cần, phân giải các phần phụ thuộc, fork đúng tiến trình con, kết nối DI, gắn trình theo dõi tệp trong môi trường dev, giám sát sự cố sập tiến trình và tắt tiến trình gọn gàng.

Đã xác minh dựa trên `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — dịch vụ cấp cao nhất
- `app-handle.ts` — trạng thái trình giám sát theo từng ứng dụng
- `bootstrap-loader.ts` — định vị + tải bootstrap.{js,ts}
- `bootstrap-process.ts` — điểm vào bootstrap theo từng ứng dụng (chế độ classic)
- `module-worker-process.ts` — điểm vào theo từng tiến trình (chế độ worker)
- `classic-launcher.ts` — fork bootstrap ở chế độ classic
- `ts-compiler.ts` — biên dịch TypeScript JIT
- `file-watcher.ts` — tải lại nóng (hot reload) trong môi trường dev
- `dependency-resolver.ts` — sắp xếp thứ tự khởi động theo topology
- `service-router.ts` — định tuyến RPC đến các ứng dụng
- `process-janitor.ts` — dọn dẹp tiến trình mồ côi + zombie
- `build-service.ts` — bundle production / tarball
:::

## Hai chế độ khởi chạy {#two-launch-modes}

Bộ điều phối hỗ trợ hai dạng khởi chạy ứng dụng riêng biệt. Chế độ được xác định bởi cấu trúc `defineSystem(...)` của ứng dụng và các export từ `bootstrap.{js,ts}`.

### Chế độ classic {#classic-mode}

Một tiến trình con duy nhất chạy toàn bộ `bootstrap.{js,ts}` của ứng dụng từ đầu đến cuối. Bootstrap chịu trách nhiệm khởi tạo mọi `Application`, mọi `@Module` và bất kỳ cơ chế quản lý tiến trình con nội bộ nào.

| Đặc điểm                       | Hành vi                                                   |
| ------------------------------ | --------------------------------------------------------- |
| Số lượng fork                  | 1 cho mỗi ứng dụng                                        |
| Bộ nhớ                         | Toàn bộ các Titan module nằm trong một tiến trình         |
| Thời gian khởi động            | Cao hơn — tải tất cả mọi thứ                              |
| Trường hợp sử dụng             | Ứng dụng kế thừa (legacy), dịch vụ kiểu nguyên khối       |
| Ngữ nghĩa khi gặp sự cố        | Toàn bộ ứng dụng; toàn bộ bootstrap chết, daemon khởi động lại |

### Chế độ module-worker (mặc định cho ứng dụng mới) {#module-worker-mode-default-for-new-apps}

Một tiến trình con cho mỗi `IProcessEntry` được khai báo trong `defineSystem({processes: [...]})`. Mỗi tiến trình con **chỉ** import tệp module của riêng tiến trình đó và chạy trực tiếp `Application.create(module)`.

| Đặc điểm                       | Hành vi                                                                  |
| ------------------------------ | ------------------------------------------------------------------------ |
| Số lượng fork                  | N — một cho mỗi `IProcessEntry` (× `instances`)                          |
| Bộ nhớ                         | Tối thiểu theo từng tiến trình — chỉ những gì module đó sử dụng          |
| Thời gian khởi động            | Thấp hơn trên mỗi tiến trình; tổng thời gian có thể tương đương nhưng song song hóa được |
| Trường hợp sử dụng             | Ứng dụng đa tiến trình hiện đại, worker pool, yêu cầu cô lập tiến trình  |
| Ngữ nghĩa khi gặp sự cố        | Theo từng tiến trình; daemon chỉ khởi động lại tiến trình bị lỗi         |

Bộ điều phối tự động chọn chế độ dựa trên việc bootstrap export kết quả của `defineSystem()` với `processes: [...]` (chế độ module-worker) hay một module ứng dụng đơn kiểu classic (chế độ classic).

## App handle {#app-handle}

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
    Orch->>CL: fork bootstrap-process.js
    CL-->>Child: spawn
    Child->>Child: import(bootstrap)
    Child->>Child: run app
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

Bắt tay sẵn sàng (ready handshake) là bắt buộc — daemon không coi một ứng dụng là đang "running" cho đến khi có ít nhất một tiến trình con báo cáo sẵn sàng.

## Trình tải bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Định vị và tải module bootstrap của ứng dụng. Thứ tự phân giải:

1. Đường dẫn tường minh từ `IEcosystemAppEntry.bootstrap`.
2. `<cwd>/dist/bootstrap.js` (bản build production).
3. `<cwd>/src/bootstrap.ts` (chế độ dev — yêu cầu trình biên dịch TS).

Khi mã nguồn là TypeScript, quá trình này sẽ đi qua trình biên dịch TS nhúng. Khi mã nguồn đã là JS được biên dịch sẵn, nó sẽ `import` trực tiếp.

## Trình biên dịch TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Trình đọc khai báo biên dịch các định nghĩa bootstrap TypeScript bằng esbuild để Node thuần có thể kiểm tra topology mới trước khi khởi động các worker. Việc đọc khai báo, build worker và build lại khi theo dõi tệp dùng chung `runtime-package-resolution.ts`:

- Các phần phụ thuộc workspace TypeScript được biên dịch cùng với các lệnh import tương đối, decorator và thuộc tính tham số constructor của chúng. Các package export chỉ hỗ trợ ESM (ESM-only) hoạt động bình thường.
- Các gói SDK và registry đã biên dịch vẫn được giữ là external, bảo toàn danh tính module và DI đã cài đặt của chúng. Mỗi lệnh import giữ nguyên phần phụ thuộc được chọn từ gói gốc của nó, bao gồm cả phiên bản phụ thuộc riêng của một thư viện.
- Các đường dẫn external là tương đối so với **thư mục đầu ra vật lý**. Một dự án đã đăng ký có thể là một symlink thư mục; Node phân giải symlink đó khi import đầu ra. Việc dùng độ sâu từ vựng (lexical depth) của nó sẽ tạo ra đường dẫn phụ thuộc không hợp lệ. Các đường dẫn ESM cũng bảo toàn dấu cách, `#` và `%` thông qua mã hóa URL.

Hãy kiểm định một stack phát triển thông qua đường dẫn đã đăng ký của nó, bao gồm mọi symlink, chứ không chỉ qua bản checkout vật lý. Xác minh lần khởi chạy ban đầu, một chỉnh sửa thư viện dùng chung kích hoạt quá trình build lại theo dõi tệp, và một lần khởi động lại thủ công mới sau khi tắt chế độ theo dõi. Việc này kiểm tra đúng chính sách biên dịch mà owner thường trú sử dụng.

> Module này đã bị đánh dấu `@deprecated` — được thay thế bởi `BuildService`, dịch vụ thực hiện đóng gói sẵn mọi điểm vào. Module này được giữ lại cho cơ chế dự phòng của bootstrap-loader và khả năng tương thích với classic-launcher.

| Hành vi                            | Khi nào                                                                                     |
| ---------------------------------- | ------------------------------------------------------------------------------------------- |
| Biên dịch mới                      | Khởi động nguội (cold start); trượt bộ nhớ đệm (theo mtime của mã nguồn)                   |
| Tái sử dụng đầu ra đã lưu đệm      | `mtime` của mã nguồn không đổi kể từ lần biên dịch trước                                    |
| Lỗi biên dịch                      | Ném ngoại lệ — đưa thẳng ra cho bên gọi                                                     |
| Source map                         | Không xuất ra (`sourcemap: false`)                                                          |
| Vị trí đầu ra                      | Nằm cạnh mã nguồn với tên `<name>.omnitron-compiled.mjs` (đã gitignore), được unlink sau khi import trong luồng daemon — không có thư mục cache toàn cục |

## Trình phân giải phụ thuộc — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Đọc đồ thị topology được suy ra từ các khai báo `topology` của từng tiến trình (`expose` / `access`). Tính toán thứ tự khởi động sao cho **bên cung cấp (provider)** khởi động trước **bên tiêu thụ (consumer)**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Một tiến trình khai báo `topology: { access: ['SomeService'] }` sẽ đợi tiến trình khai báo `topology: { expose: true }` trên `SomeService` đạt trạng thái sẵn sàng. Các vòng lặp phụ thuộc (cycle) được phát hiện và báo cáo dưới dạng lỗi cấu hình khi khởi động.

## Bộ định tuyến dịch vụ — `service-router.ts` {#service-router--service-routerts}

Định tuyến các lời gọi RPC giữa bộ điều phối và từng tiến trình ứng dụng riêng lẻ. Khi nhận được `exec({name, service, method, args})` của daemon, bộ định tuyến sẽ:

1. Tra cứu `AppHandle` theo tên ứng dụng.
2. Tìm tiến trình bên trong ứng dụng đang lưu trữ dịch vụ được yêu cầu (thông qua bản đồ dịch vụ đã khám phá).
3. Chuyển tiếp (proxy) lời gọi qua giao thức truyền tải Netron của tiến trình đó.
4. Trả về kết quả.

Đối với chế độ pool (`instances > 1`), bộ định tuyến điều phối thông qua `execute()` của PM pool, hàm này cân bằng tải giữa các instance bằng chính sách power-of-two-choices (P2C).

## Trình theo dõi tệp — `file-watcher.ts` {#file-watcher--file-watcherts}

Trong chế độ dev (hoặc khi `watch` của ứng dụng được bật), bộ điều phối chạy một `FileWatcher` cho từng ứng dụng được xây dựng trên `fs.watch({ recursive: true })` gốc của Node (không dùng chokidar). Khi tệp thay đổi:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Các quy tắc kinh nghiệm (heuristics):

- **Ứng dụng chạy ở chế độ bootstrap bỏ qua hoàn toàn `fs.watch`.** Đồ thị import của chúng được theo dõi chính xác bởi `BuildService` (esbuild `context.watch`), nơi biết rõ những tệp nào đóng góp vào bundle — việc chạy thêm `fs.watch` trên cùng cây thư mục đó từng tạo ra các kích hoạt khởi động lại trùng lặp và lệch nhịp (nguyên nhân chính gây ra bão khởi động lại trong chế độ dev).
- **Ứng dụng classic / không dùng bootstrap** sử dụng trình theo dõi `fs.watch`; khi có thay đổi, trình này thực hiện debounce rồi gọi `restartApp`.
- Thư mục theo dõi bị thiếu sẽ được ghi log ở mức **error** (nếu không, hot reload sẽ âm thầm hỏng), chứ không phải mức warn.

Thời gian debounce mặc định là **300 ms**, có thể ghi đè theo từng ứng dụng thông qua cấu hình `watch`; việc lưu tệp trên trình soạn thảo thường tạo ra nhiều sự kiện, vì vậy trình theo dõi gộp một loạt sự kiện liên tiếp thành một lần khởi động lại duy nhất trong mỗi khoảng cửa sổ thời gian.

## Trình khởi chạy classic — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Fork `bootstrap-process.js` (một lớp bọc mỏng) và chờ bắt tay sẵn sàng. Quản lý:

- Chuyển hướng stdio để thu thập log.
- Chuyển tiếp tín hiệu (`SIGTERM` → tiến trình con).
- Phát hiện sự cố sập thông qua theo dõi mã thoát (exit-code).
- Bộ đếm thời gian lùi (backoff) khi khởi động lại do sập theo từng ứng dụng.

## Điểm vào module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Lớp chung tương thích `@Process` mà PM worker-runtime khởi tạo cho mỗi mục topology dựa trên module (một cho mỗi `IProcessEntry`). Bộ điều phối kết nối các lớp này thông qua một `ProcessSupervisor` của PM thay vì fork trực tiếp tệp này. Mỗi worker:

1. Nhận `bootstrapPath` + `processName` thông qua `init(bootstrapPath, processName)`.
2. Tải định nghĩa bootstrap để tìm `IProcessEntry` tương ứng.
3. Import tệp `module` của tiến trình.
4. Khám phá provider được gắn decorator `@Service` trong metadata của module.
5. Khởi tạo một `Application` của Titan với module của mục đó.
6. Chạy vòng đời (`onInit` → `onStart`).
7. Công khai các phương thức của dịch vụ qua Netron RPC và báo cáo sẵn sàng.

Một bất biến then chốt: tiến trình con chỉ import **duy nhất tệp module** được khai báo trong `IProcessEntry.module` — không phải toàn bộ bootstrap — do đó một ứng dụng có 10 tiến trình sẽ tải 10 tập mã nguồn rời nhau.

## Danh tính Titan và đường dẫn ứng dụng đã cài đặt {#titan-identity-and-installed-application-paths}

Ứng dụng và adapter bootstrap của nó phải phân giải cùng một bản cài đặt Titan vật lý. Hai bản sao của cùng một phiên bản sẽ export ra hai lớp `Container` khác nhau. Nếu cơ chế dependency injection báo lỗi không khớp danh tính, hãy kiểm tra cả hai đường dẫn trong thông tin chẩn đoán khởi động và khôi phục bản cài đặt đóng băng (frozen installation) của ứng dụng.

Cả daemon gắn kết (coupled) và daemon thường trú (resident) đều phân giải adapter từ các phần phụ thuộc hiện tại của ứng dụng. Một trình đọc mới chỉ chạy một lần cho mỗi thế hệ ứng dụng, vì vậy các tiến trình đơn và pool worker dùng chung adapter đã chọn. Một adapter bị hỏng hoặc một bản cài đặt Titan khác sẽ ngăn không cho khởi chạy. Khi chỉ có Titan được cài đặt, ứng dụng có thể sử dụng adapter của owner vốn phân giải cùng bản Titan đó.

Chế độ gắn kết (coupled mode) cũng chấp nhận một bootstrap thuần không cài đặt hoặc không khai báo gói framework nào. Trong trường hợp đó, daemon sẽ cung cấp adapter riêng của mình.

Hành vi này được công bố dưới dạng năng lực của owner là `applicationRuntimeResolution: 1`, được báo cáo trong `execution.ownerCapabilities` bởi `omnitron status --json` và API trạng thái daemon dùng chung. Các owner cũ hơn có thể giữ lại kết quả phân giải gói của Node qua các lần khởi động lại ứng dụng. Khi đó, việc thay thế `node_modules` dưới cùng một đường dẫn bootstrap tuyệt đối có thể làm khởi chạy adapter cũ cùng với ứng dụng mới. Việc chỉ cập nhật backend sẽ không cập nhật trình phân giải của owner. Hãy khôi phục SDK ứng dụng nhất quán trước đó hoặc chuẩn bị quá trình chuyển đổi owner đã được kiểm định kèm theo tạm dừng ứng dụng và cơ chế rollback.

Đối với bản cập nhật SDK phát triển, chỉ tạm dừng các trình theo dõi mã nguồn và ứng dụng bị ảnh hưởng, thực hiện cài đặt phần phụ thuộc đóng băng bình thường, sau đó khởi động lại các ứng dụng đó thông qua Omnitron để build lại điểm vào của chúng. Giữ nguyên lựa chọn trình theo dõi của các dự án khác. Xác minh trạng thái sẵn sàng trước khi khôi phục lựa chọn ban đầu. Quá trình kiểm định phải kiểm tra cả nâng cấp và rollback dưới cùng một owner thường trú; một lần import thành công từ shell mới không bao quát được lịch sử phân giải đã lưu đệm của nó.

Đối với một ứng dụng đã cài đặt, hãy giữ mỗi phiên bản mã nguồn và các phần phụ thuộc của nó trong một thư mục vật lý riêng biệt. Bảo toàn các đường dẫn đăng ký và trạng thái của dự án. Xác minh lần khởi chạy mới thông qua owner hiện có, lặp lại quá trình khởi động ứng dụng thông thường và kiểm thử việc quay lại bản cài đặt trước đó. Kiểm tra riêng các lệnh job khi một scheduled job khởi chạy trình thông dịch riêng của nó. Một stack phát triển cục bộ thông thường sẽ chạy trực tiếp cây làm việc (working tree) của nó.

## Trình dọn dẹp tiến trình — `process-janitor.ts` {#process-janitor--process-janitorts}

Quá trình quét nền giúp thu hồi:

- **Tiến trình mồ côi (Orphans)** — các tiến trình con có `AppHandle` không
  còn tồn tại (ví dụ: daemon bị tắt giữa chừng khi đang khởi tạo tiến trình).
- **Tiến trình xác sống (Zombies)** — các tiến trình con đã thoát nhưng
  trạng thái thoát vẫn chưa được thu thập.

Chạy định kỳ; không bao giờ quá mức đến nỗi tắt nhầm các tiến trình con
hợp lệ. Sự tồn tại của trình dọn dẹp đảm bảo việc khởi động lại daemon
không để lại tình trạng rò rỉ các PID con mồ côi.

## Dịch vụ build — `build-service.ts` {#build-service--build-servicets}

Đóng gói trước từng điểm vào của tiến trình (thông qua esbuild) vào thư mục
`.omnitron-build/` của ứng dụng để daemon chỉ cần import một tệp `bootstrap.js`
đã biên dịch duy nhất thay vì biên dịch lại mã nguồn mỗi lần khởi chạy.
Đây là luồng đóng gói khi chạy (runtime bundling); nó cũng điều phối trình
theo dõi đồ thị import của esbuild dùng cho cơ chế tải lại nóng (hot reload)
ở chế độ bootstrap.

> Gói **tarball** triển khai cho `omnitron deploy build <app>` là
> một luồng riêng biệt: nó đi qua `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), chạy lệnh `pnpm build` của
> ứng dụng, phân giải các phụ thuộc workspace và ghi ra tệp
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. CLI
> sẽ báo cáo đường dẫn artifact, phiên bản, kích thước và checksum.

## Ngữ nghĩa tải lại (Reload) {#reload-semantics}

`omnitron reload <app>` kích hoạt khởi động lại **êm dịu (graceful)**:

- Ở **chế độ module-worker**: các worker được luân chuyển thay thế từng
  cái một; kích thước pool được duy trì xuyên suốt; không mất yêu cầu nào.
- Ở **chế độ classic**: một bootstrap mới được fork song song; tiến trình
  cũ nhận tín hiệu để rút cạn kết nối đang xử lý (`SIGTERM`), tiến trình
  mới tiếp quản ngay khi báo sẵn sàng.

Tải lại (reload) khác với khởi động lại (restart): restart dừng toàn bộ mọi
thứ trước, gây ra một khoảng thời gian gián đoạn (downtime); reload duy trì
năng lực xử lý trực tuyến xuyên suốt.

## Điều khiển theo dõi tệp (API vận hành) {#watch-control-operator-api}

Dịch vụ `OmnitronDaemon` cung cấp:

| Phương thức                               | Tác dụng                                                                |
| ----------------------------------------- | ----------------------------------------------------------------------- |
| `enableWatch({apps?})`                    | Bắt đầu theo dõi các ứng dụng được liệt kê (tất cả nếu bỏ trống)        |
| `disableWatch()`                          | Dừng toàn bộ trình theo dõi tệp                                         |
| `getWatchStatus()`                        | `{ enabled, apps: [{name, directory}] }`                                |

CLI cung cấp gián tiếp các tính năng này thông qua cờ `--no-watch` trên
`omnitron up` — trong lúc chạy, bạn có thể bật/tắt mà không cần khởi động lại.

## Khả năng quan sát theo từng ứng dụng {#per-app-observability}

Mỗi ứng dụng được khởi chạy sẽ báo cáo:

- **Nhật ký stdio (stdio logs)** → được thu thập bởi dịch vụ log-collector của daemon.
- **Chỉ số tiến trình (Process metrics)** được daemon lấy mẫu. Các mẫu của worker được gửi đến controller thông qua outbox sao chép có xác thực.
- **Kiểm tra sức khỏe (Health probes)** → được bộ lập lịch kiểm tra sức khỏe của daemon chủ động thu thập.
- **Sẵn sàng / tắt (Ready / shutdown)** → bắt tay IPC trên kênh fork.

Orchestrator gắn công cụ đo đạc cho mọi tiến trình fork để các tín hiệu
này hoạt động tự động — ứng dụng không cần phải đấu nối gì một cách tường
minh ngoài việc nạp các module `titan-health` / `titan-metrics`.

## Khôi phục sau lỗi {#failure-recovery}

| Triệu chứng                                            | Phản hồi của orchestrator                                                            |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| Tiến trình con thoát với mã khác 0                     | Áp dụng chính sách khởi động lại; giãn thời gian chờ (backoff); lưu bền vững `restarts++` |
| Tiến trình con hết thời gian chờ khi bắt tay sẵn sàng  | Coi như lỗi khởi động; giãn thời gian chờ (backoff); thử lại tối đa `maxRestarts` lần |
| Không khớp định danh container                         | Báo lỗi ra ngoài; đánh dấu ứng dụng là `crashed`; không tự động thử lại              |
| Lỗi biên dịch TS                                       | Báo lỗi ra ngoài; nếu ở chế độ dev, trình theo dõi sẽ thử lại ở lần lưu tiếp theo    |
| Không tìm thấy module bootstrap                        | Đánh dấu `crashed`; báo lỗi từ trình nạp (loader)                                    |
| Trình dọn dẹp phát hiện tiến trình mồ côi              | Gửi `SIGKILL` tới tiến trình mồ côi; ghi log                                         |

## Các phản mẫu cần tránh (Anti-patterns) {#anti-patterns}

- **Một bootstrap khổng lồ duy nhất chứa nhiều `@Module` ở chế độ classic.**
  Nạp mọi thứ vào một tiến trình duy nhất. Nên ưu tiên chế độ module-worker
  với một tiến trình cho mỗi trách nhiệm.
- **Can thiệp trực tiếp vào cơ sở dữ liệu trạng thái của daemon để xóa một ứng dụng bị sập.**
  Hãy dùng `omnitron stop project/stack/app` để xử lý ứng dụng bị ảnh hưởng.
- **Bật trình theo dõi tệp trên môi trường production.** Gây lãng phí CPU và
  tiềm ẩn rủi ro vô tình tải lại nóng hệ thống production khi đẩy cấu hình.
  Các hệ sinh thái production nên đặt `watch.enabled: false`.
- **Khai báo topology bị phụ thuộc vòng.** Bộ phân giải phụ thuộc sẽ phát
  hiện vòng lặp và từ chối khởi động. Hãy tái cấu trúc để phá vỡ vòng lặp
  (thường là: tạo một module giao diện dùng chung để cả hai bên cùng import).
- **Trộn lẫn chế độ classic và worker trong cùng một ứng dụng.** Hãy chọn một
  chế độ. Orchestrator có thể chạy cả hai chế độ song song, nhưng chỉ giữa
  các ứng dụng khác nhau — trong phạm vi một ứng dụng, chế độ áp dụng là toàn cục.

## Xác nhận dừng (Stop acknowledgements) {#stop-acknowledgements}

Một ứng dụng chỉ được đánh dấu là `stopped` sau khi supervisor, nhóm tiến trình
classic và các pool topology của nó xác nhận đã kết thúc. Các pool thất bại sẽ
giữ lại handle của chúng để phục vụ khôi phục. Trình khởi chạy classic sử dụng
trình trợ giúp kết thúc tiến trình của Titan; một tín hiệu đã gửi hoặc thời
gian chờ hết hạn không thể được tính là dừng thành công.

Quá trình tháo dỡ hạ tầng sẽ báo cáo các container bị lỗi và giữ lại quyền sở
hữu stack cũng như phần giữ chỗ cổng (port reservations) cho đến khi việc xóa
thành công. Adapter Docker của Xec phân giải tên thành một ID container bất
biến và xác minh container không còn tồn tại sau khi xóa. Tên bị thay thế,
daemon không khả dụng hoặc yêu cầu bị từ chối đều là lỗi tường minh.

Adapter Docker của Xec bảo toàn khoảng thời gian chờ dừng êm dịu (stop grace
period) được yêu cầu và dành thời gian cho xác nhận truyền tải. Nếu quá thời
hạn, kết quả sẽ ở trạng thái không xác định. Hãy kiểm tra container theo ID
gốc của nó trước khi thử lại hoặc báo cáo lên cấp cao hơn.

Việc rút dịch vụ RPC là một phần của quá trình xác nhận. Nếu rút dịch vụ thất
bại, router của nó sẽ được giữ lại để thử lại trong khi quá trình kết thúc
tiến trình vẫn tiếp tục chạy. Các pool đã bị hủy sẽ từ chối các lượt khởi tạo
nền đến muộn; việc hủy bỏ là trạng thái cuối cùng không thể đảo ngược.

Tiến trình sở hữu (owner) lưu trữ một rào chắn SQLite có độ bền mức FULL cho
mỗi project/stack. Nó gắn kết lệnh dừng với chính xác các thế hệ handle và
một định danh thao tác. Cơ chế tự động tiếp tục không thể xóa bỏ một lệnh dừng
có chủ đích. Xem [xác nhận dừng stack](./projects.md#confirmed-stack-stops) để
biết về biên nhận của controller/node, các điều kiện tiên quyết khi triển khai
và các giới hạn cấp phát còn lại.

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — thành phần gọi orchestrator
- [Kiến trúc](./architecture.md) — vị trí của orchestrator trong hệ thống
- [titan-pm](../titan/modules/pm.mdx) — trình quản lý tiến trình mà
  orchestrator xây dựng dựa trên đó
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronDaemon.exec`
  định tuyến qua bộ định tuyến dịch vụ
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
