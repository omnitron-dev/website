---
sidebar_position: 5
id: "vi/omnitron/orchestrator"
slug: "/vi/docs/omnitron/orchestrator"
title: "Bộ điều phối"
description: "Pipeline khởi chạy cho từng ứng dụng — bootstrap, fork, theo dõi tệp và bàn giao."
locale: "vi"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "616b8d8d033c30ca"
---

# Bộ điều phối {#orchestrator}

Bộ điều phối là pipeline khởi chạy cho từng ứng dụng của daemon. Daemon quyết định **khi nào** khởi động một ứng dụng; bộ điều phối xử lý **cách thức** — xác định vị trí bootstrap, biên dịch TypeScript nếu cần, phân giải các phần phụ thuộc, fork đúng (các) tiến trình con, kết nối DI, gắn bộ theo dõi tệp trong môi trường dev, giám sát sự cố và dừng tiến trình gọn gàng.

Đã được kiểm chứng dựa trên `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — dịch vụ cấp cao nhất
- `app-handle.ts` — trạng thái giám sát cho từng ứng dụng
- `bootstrap-loader.ts` — định vị + tải bootstrap.{js,ts}
- `bootstrap-process.ts` — điểm vào bootstrap cho từng ứng dụng (chế độ classic)
- `module-worker-process.ts` — điểm vào cho từng tiến trình (chế độ worker)
- `classic-launcher.ts` — fork bootstrap ở chế độ classic
- `ts-compiler.ts` — biên dịch TypeScript JIT
- `file-watcher.ts` — hot reload trong môi trường dev
- `dependency-resolver.ts` — thứ tự khởi động theo cấu trúc liên kết (topology)
- `service-router.ts` — định tuyến RPC tới các ứng dụng
- `process-janitor.ts` — thu dọn tiến trình mồ côi + zombie
- `build-service.ts` — bundle / tarball cho môi trường production
:::

## Hai chế độ khởi chạy {#two-launch-modes}

Bộ điều phối hỗ trợ hai mô hình khởi chạy ứng dụng riêng biệt. Chế độ được chọn hoàn toàn dựa trên khai báo `IEcosystemAppEntry`: các mục thiết lập `bootstrap` chạy ở **chế độ bootstrap (module-worker)**, trong khi các mục thiết lập `script` chạy ở **chế độ classic**.

### Chế độ classic {#classic-mode}

Một tiến trình con duy nhất chạy trực tiếp tệp `script` của mục cấu hình trong một nhóm tiến trình tách biệt (detached process group). Điểm vào đó chịu trách nhiệm khởi tạo mọi `Application`, mọi `@Module` và bất kỳ cơ chế quản lý tiến trình con nội bộ nào.

| Đặc điểm                       | Hành vi                                                                  |
| ------------------------------ | ------------------------------------------------------------------------ |
| Số lần fork                    | 1 cho mỗi ứng dụng                                                       |
| Bộ nhớ                         | Toàn bộ các module Titan nằm trong một tiến trình                        |
| Thời gian khởi động            | Cao hơn — tải toàn bộ mọi thứ                                            |
| Trường hợp sử dụng             | Ứng dụng kế thừa (legacy), các dịch vụ kiểu nguyên khối (monolith)       |
| Ngữ nghĩa khi gặp sự cố        | Phạm vi toàn ứng dụng; toàn bộ tiến trình dừng, daemon khởi động lại nó  |

### Chế độ module-worker (mặc định cho ứng dụng mới) {#module-worker-mode-default-for-new-apps}

Một tiến trình con cho mỗi `IProcessEntry` được khai báo trong `defineSystem({processes: [...]})`. Mỗi tiến trình con **chỉ** import tệp module của tiến trình đó và chạy trực tiếp `Application.create(module)`.

| Đặc điểm                       | Hành vi                                                                                  |
| ------------------------------ | ---------------------------------------------------------------------------------------- |
| Số lần fork                    | N — một cho mỗi `IProcessEntry` (× `instances`)                                          |
| Bộ nhớ                         | Tối thiểu cho từng tiến trình — chỉ những gì module đó sử dụng                           |
| Thời gian khởi động            | Thấp hơn cho từng tiến trình; tổng thời gian có thể tương đương nhưng có thể chạy song song |
| Trường hợp sử dụng             | Ứng dụng đa tiến trình hiện đại, worker pool, yêu cầu cô lập                             |
| Ngữ nghĩa khi gặp sự cố        | Phạm vi từng tiến trình; daemon chỉ khởi động lại tiến trình bị lỗi                      |

Thiết lập `bootstrap` trên `IEcosystemAppEntry` cho chế độ module-worker (`defineSystem` với `processes: [...]`), hoặc `script` cho chế độ đơn tiến trình classic.

## Đối tượng quản lý ứng dụng (App handle) {#app-handle}

`AppHandle` là bản ghi giám sát cho từng ứng dụng được lưu giữ bên trong bộ điều phối. Nó mang theo:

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

Mỗi ứng dụng có một `AppHandle`. Handle này tồn tại xuyên suốt các lần khởi động lại; tham chiếu `childProcess` / `supervisor` được thay thế sau mỗi lần khởi chạy lại.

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

Bước bắt tay sẵn sàng (ready handshake) là bắt buộc — daemon không coi một ứng dụng là "đang chạy" cho đến khi có ít nhất một tiến trình con báo cáo đã sẵn sàng.

## Trình nạp bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Tải `bootstrapPath` được khai báo tường minh trên `IEcosystemAppEntry.bootstrap`. Trong môi trường production, khi `bootstrapPath` trỏ tới `/src/<rel>.ts` và tồn tại đầu ra build `/dist/<rel>.js` tương ứng, `bootstrap-loader.ts` sẽ tự động ánh xạ sang tệp đã biên dịch đó (`toCompiledPath()`); nó không tự động dò tìm các tệp `<cwd>/dist/bootstrap.js` hoặc `<cwd>/src/bootstrap.ts` chưa được khai báo.

Khi tệp được phân giải là TypeScript, nó được định tuyến qua trình biên dịch TS nhúng. Khi tệp đã là JS được biên dịch sẵn, nó sẽ `import` trực tiếp.

## Trình biên dịch TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Trình đọc khai báo biên dịch các định nghĩa bootstrap TypeScript bằng esbuild để Node thuần có thể kiểm tra cấu trúc liên kết mới nhất trước khi khởi động các worker. Các thao tác đọc khai báo, build worker và build lại khi theo dõi tệp dùng chung `runtime-package-resolution.ts`:

- Các phần phụ thuộc TypeScript trong workspace được biên dịch cùng với các import tương đối, decorator và thuộc tính tham số constructor của chúng. Các package export chỉ hỗ trợ ESM (ESM-only) hoạt động bình thường.
- Các package SDK và registry đã biên dịch vẫn được giữ ở dạng external, bảo toàn danh tính module và DI đã cài đặt của chúng. Mỗi lần import giữ lại đúng phần phụ thuộc được chọn từ package gốc của nó, bao gồm cả phiên bản phần phụ thuộc riêng của một thư viện.
- Các đường dẫn external là tương đối so với **thư mục đầu ra vật lý**. Một dự án đã đăng ký có thể là một symlink thư mục; Node phân giải symlink đó khi import đầu ra. Việc dùng độ sâu đường dẫn logic (lexical depth) sẽ tạo ra đường dẫn phụ thuộc không hợp lệ. Các đường dẫn ESM cũng bảo toàn dấu cách, `#` và `%` thông qua mã hóa URL.

Hãy kiểm chứng một stack phát triển thông qua đường dẫn đã đăng ký của nó, bao gồm mọi symlink, chứ không chỉ qua bản checkout vật lý. Kiểm tra một lần khởi chạy ban đầu, một chỉnh sửa trên thư viện dùng chung kích hoạt quá trình build lại theo dõi tệp, và một lần khởi động lại thủ công mới sau khi tắt chế độ theo dõi. Việc này kiểm tra đúng chính sách biên dịch mà tiến trình chủ thường trú (resident owner) sử dụng.

| Hành vi                            | Khi nào                                                                                                               |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Biên dịch mới                      | Mọi lần gọi `compileBootstrap` (không có bộ nhớ đệm mtime hay tái sử dụng qua các lần khởi chạy)                        |
| Lỗi biên dịch                      | Bị ném ra — chuyển thẳng tới bên gọi                                                                                  |
| Source map                         | Tệp ngoài (`sourcemap: 'external'`) khi truyền `onInputs`; ngược lại là `false`                                       |
| Vị trí đầu ra                      | Nằm cạnh tệp nguồn dưới dạng tệp ẩn độc quyền `0o600` `.${name}.<uuid>.omnitron-compiled.mjs` (đã gitignore), được hủy liên kết khi giải phóng / thoát tiến trình — không dùng thư mục cache toàn cục |

## Trình phân giải phần phụ thuộc — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Đọc đồ thị cấu trúc liên kết (topology) được suy ra từ các khai báo `topology` (`expose` / `access`) của từng tiến trình. Tính toán thứ tự khởi động sao cho **bên cung cấp (provider)** khởi động trước **bên tiêu thụ (consumer)**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Một tiến trình khai báo `topology: { access: ['SomeService'] }` sẽ đợi tiến trình khai báo `topology: { expose: true }` cho `SomeService` chuyển sang trạng thái sẵn sàng. Các chu trình phụ thuộc được phát hiện và báo cáo dưới dạng lỗi cấu hình khi khởi động.

## Bộ định tuyến dịch vụ — `service-router.ts` {#service-router--service-routerts}

Định tuyến các lời gọi RPC giữa bộ điều phối và từng tiến trình ứng dụng. Khi lệnh `exec({name, service, method, args})` của daemon đến nơi, bộ định tuyến sẽ:

1. Tra cứu `AppHandle` theo tên ứng dụng.
2. Tìm tiến trình trong ứng dụng lưu trữ dịch vụ được yêu cầu (thông qua bản đồ dịch vụ đã khám phá).
3. Ủy quyền (proxy) lời gọi qua kênh truyền tải Netron của tiến trình đó.
4. Trả về kết quả.

Đối với chế độ pool (`instances > 1`), bộ định tuyến điều phối thông qua `execute()` của PM pool, vốn cân bằng tải giữa các instance bằng chính sách power-of-two-choices (P2C).

## Bộ theo dõi tệp — `file-watcher.ts` {#file-watcher--file-watcherts}

Trong chế độ dev (hoặc khi `watch` của một ứng dụng được bật), bộ điều phối chạy một `FileWatcher` cho từng ứng dụng được xây dựng trên API gốc `fs.watch({ recursive: true })` của Node (không phải chokidar). Khi tệp thay đổi:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Các quy tắc xử lý (Heuristics):

- **Các ứng dụng chế độ bootstrap bỏ qua hoàn toàn `fs.watch`.** Đồ thị import của chúng được theo dõi chính xác bởi `BuildService` (esbuild `context.watch`), vốn biết chính xác tệp nào đóng góp vào bundle — việc chạy thêm `fs.watch` trên cùng cây thư mục đó đã từng tạo ra các kích hoạt khởi động lại trùng lặp và lệch nhịp (nguyên nhân chính gây ra bão khởi động lại trong chế độ dev).
- **Các ứng dụng chế độ classic / non-bootstrap** sử dụng bộ theo dõi `fs.watch`; khi có thay đổi, nó sẽ debounce rồi gọi `restartApp`.
- Một thư mục theo dõi bị thiếu sẽ được ghi log ở mức **error** (nếu không hot reload sẽ âm thầm bị hỏng), chứ không phải warn.
- **Biên dịch trước khi dừng & sự cố theo dõi tệp:** trước khi dừng thế hệ đang phục vụ, tiến trình chủ thực thi (execution owner) chuẩn bị toàn bộ các bundle tiến trình (hoặc biên dịch TypeScript classic / chạy kiểm tra cú pháp Node trên JavaScript classic). Một lần build thất bại sẽ giữ nguyên PID đang phục vụ và đăng ký theo dõi tệp, ghi nhận một `SourceWatchReading` có cấu trúc (`build.state`, `attempt`, `accepted`, và `issue` đã được làm sạch được hiển thị qua `omnitron watch status` và Console), đồng thời xóa các điểm vào đã biên dịch tạm thời thuộc quyền sở hữu khi tiến trình con thoát.

Thời gian debounce mặc định là **300 ms**, có thể ghi đè theo từng ứng dụng thông qua cấu hình `watch`; thao tác lưu từ trình soạn thảo thường phát sinh nhiều sự kiện, vì vậy bộ theo dõi gộp một loạt sự kiện liên tiếp thành một lần khởi động lại duy nhất trong mỗi khoảng thời gian.

## Trình khởi chạy classic — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Fork trực tiếp `entry.script` trong một nhóm tiến trình tách biệt (biên dịch `.ts` qua esbuild với phương án dự phòng `tsx`) và chờ trạng thái sẵn sàng. Quản lý:

- chuyển hướng stdio để thu thập log.
- chuyển tiếp tín hiệu (`SIGTERM` → tiến trình con).
- phát hiện sự cố qua việc quan sát mã thoát và dọn dẹp các điểm vào đã biên dịch tạm thời thuộc quyền sở hữu khi tiến trình con thoát (được bộ theo dõi tệp bỏ qua; các bộ đếm thời gian chờ giảm tần suất khởi động lại khi gặp sự cố classic được quản lý bởi `OrchestratorService.coolDownTimers`).

## Điểm vào module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Lớp tương thích `@Process` dùng chung mà PM worker-runtime khởi tạo cho mỗi mục cấu trúc liên kết dựa trên module (một cho mỗi `IProcessEntry`). Bộ điều phối kết nối các lớp này thông qua một `ProcessSupervisor` của PM thay vì fork trực tiếp tệp này. Mỗi worker:

1. Nhận `bootstrapPath` + `processName` thông qua `init(bootstrapPath, processName)`.
2. Tải định nghĩa bootstrap để tìm `IProcessEntry` tương ứng.
3. Import tệp `module` của tiến trình.
4. Khám phá provider được trang trí `@Service` trong metadata của module.
5. Khởi tạo một Titan `Application` với module của mục cấu hình.
6. Chạy vòng đời (`onInit` → `onStart`; khi `activation: 'after-ready'` được khai báo, `hooks.prepare(app, signal)` trả về một `PreparedOperation`, và tiến trình chủ kiểm tra tất cả worker và probe trước khi gọi `claim` và kiểm tra lại trước `activate`, rút cạn công việc đã chuẩn bị trước khi hủy provider).
7. Cung cấp các phương thức của dịch vụ qua Netron RPC và báo cáo sẵn sàng.

Một bất biến quan trọng: tiến trình con chỉ import **một tệp module duy nhất** được khai báo trong `IProcessEntry.module` — chứ không import toàn bộ bootstrap — do đó một ứng dụng có 10 tiến trình sẽ tải 10 tập mã tách rời nhau.

## Quan sát nhóm dịch vụ nội bộ {#internal-service-group-observation}

Khi một ứng dụng bootstrap đã cài đặt phụ thuộc vào một
[nhóm dịch vụ nội bộ cô lập](./infrastructure.md#isolated-internal-service-groups)
(`docker.network: { name, internal: true }`), controller sẽ truyền
`managedServiceGroups` vào phân bổ node và execution owner sẽ đính kèm
một `internalServices` (`InternalServicePlan`) do owner tạo ra trước khi
khởi tạo worker (bị từ chối nếu khai báo trực tiếp trong đầu vào dự án):

- **Ghim và ép buộc mức độ quan trọng:** Trước khi khởi chạy các worker, owner ghim
  các container, volume rootless, lệnh thăm dò và các điểm cuối loopback của từng
  nhóm nội bộ, đồng thời ép buộc mọi tiến trình được giám sát trong ứng dụng đó sang
  `critical: true`. Cùng một cấu hình ghim này được kiểm tra lại trước bước `claim`
  và `activate` của `activation: 'after-ready'`.
- **IPC worker theo phạm vi owner (`RUNTIME_CONTEXT.observeInternalGroup`):**
  Các worker đã cài đặt được xác minh sẽ nhận
  `observeInternalGroup(group): Promise<RuntimeInternalGroupObservation>` trên
  `InstalledRuntimeContext` (`@omnitron-dev/omnitron/runtime`), được hỗ trợ bởi
  IPC cha-con dành riêng (`omnitron:observe-internal-services`, một yêu cầu đang
  xử lý tại một thời điểm cho mỗi worker, thời gian chờ 12 giây, bị hủy khi tắt và
  giới hạn chặt chẽ trong fork sở hữu).
- **Xác nhận tính sẵn sàng của các worker ngang hàng (`workersReady`):** `workersReady` chỉ trả về `true`
  khi worker gửi yêu cầu, mọi worker anh em trên tất cả các pool tiến trình và
  bản phát hành khởi chạy đã xác minh của chúng đều được xác nhận trực tuyến cả
  trước và sau khi kiểm tra nhóm nội bộ, cho phép các worker chặn các tác vụ nền
  cho đến khi toàn bộ generation đi vào hoạt động. Các owner hỗ trợ hợp đồng này
  công bố `internalServiceObservation: 1` trong `execution.ownerCapabilities`.

## Danh tính Titan và đường dẫn ứng dụng đã cài đặt {#titan-identity-and-installed-application-paths}

Ứng dụng và bootstrap adapter của nó phải phân giải về cùng một bản cài đặt Titan vật lý. Hai bản sao của cùng một phiên bản sẽ xuất ra các lớp `Container` khác nhau. Nếu dependency injection báo cáo lỗi không khớp danh tính, hãy kiểm tra cả hai đường dẫn trong chẩn đoán khởi động và khôi phục bản cài đặt đã đóng băng (frozen) của ứng dụng.

Cả coupled daemon và resident daemon đều phân giải adapter từ các dependency hiện tại của ứng dụng. Một trình đọc mới chạy một lần cho mỗi generation của ứng dụng, do đó các tiến trình đơn lẻ và các pool worker dùng chung adapter đã chọn. Một adapter bị hỏng hoặc một bản cài đặt Titan khác sẽ ngăn việc khởi chạy. Khi chỉ có Titan được cài đặt, ứng dụng có thể sử dụng một owner adapter phân giải đúng bản Titan đó.

Chế độ coupled cũng chấp nhận một bootstrap thuần túy không cài đặt hoặc khai báo bất kỳ gói framework nào. Trong trường hợp đó, daemon sẽ tự cung cấp adapter riêng của nó.

Hành vi này được công bố dưới dạng năng lực của owner `applicationRuntimeResolution: 1`, được báo cáo trong `execution.ownerCapabilities` bởi `omnitron status --json` và API trạng thái daemon dùng chung. Các owner cũ hơn có thể giữ lại các phân giải gói Node qua các lần khởi động lại ứng dụng. Việc thay thế `node_modules` dưới cùng một đường dẫn bootstrap tuyệt đối khi đó có thể khởi chạy adapter trước đó với ứng dụng mới. Chỉ cập nhật backend sẽ không cập nhật trình phân giải của owner. Hãy khôi phục SDK ứng dụng nhất quán trước đó hoặc chuẩn bị một quá trình chuyển đổi owner đạt chuẩn với việc tạm dừng ứng dụng và rollback.

Đối với bản cập nhật SDK phát triển, chỉ tạm dừng các source watcher và ứng dụng bị ảnh hưởng, thực hiện cài đặt dependency đóng băng như bình thường, sau đó khởi động lại các ứng dụng đó thông qua Omnitron để build lại entry point của chúng. Giữ nguyên lựa chọn watcher của các dự án khác. Xác minh tính sẵn sàng trước khi khôi phục lựa chọn ban đầu. Quá trình kiểm định chất lượng (qualification) phải kiểm thử cả nâng cấp và rollback dưới cùng một resident owner; một lần import thành công từ shell mới không phản ánh lịch sử phân giải đã được cache của nó.

Đối với một ứng dụng đã cài đặt, hãy giữ mỗi bản sửa đổi mã nguồn và các dependency của nó trong một thư mục vật lý riêng biệt. Giữ nguyên các đường dẫn đăng ký và trạng thái của dự án. Xác minh lần khởi chạy mới thông qua owner hiện có, lặp lại quá trình khởi động ứng dụng thông thường và kiểm thử việc quay lại bản cài đặt trước đó. Kiểm tra riêng các lệnh tác vụ khi một tác vụ định kỳ tự khởi chạy trình thông dịch của riêng nó. Một stack phát triển cục bộ thông thường chạy trực tiếp trên cây làm việc (working tree) của nó.

## Trình dọn dẹp tiến trình — `process-janitor.ts` {#process-janitor--process-janitorts}

Quét nền định kỳ để thu dọn:

- **Orphan** — các tiến trình con có `AppHandle` không còn
  tồn tại (ví dụ: daemon bị tắt giữa chừng khi đang spawn).
- **Zombie** — các tiến trình con đã thoát nhưng trạng thái thoát vẫn chưa
  được thu nhận.

Chạy định kỳ; không bao giờ quá hung hăng đến mức tắt nhầm các tiến trình con
hợp lệ. Sự tồn tại của trình dọn dẹp đồng nghĩa với việc khởi động lại daemon
sẽ không để lại rò rỉ các PID con mồ côi.

## Dịch vụ build — `build-service.ts` {#build-service--build-servicets}

Đóng gói sẵn (pre-bundle) từng entry point của tiến trình (thông qua esbuild) vào
thư mục `.omnitron-build/` của ứng dụng để daemon import một tệp
`bootstrap.js` đã biên dịch duy nhất thay vì biên dịch lại mã nguồn ở mỗi lần khởi chạy.
Đây là luồng đóng gói khi chạy (runtime bundling); nó cũng điều khiển trình theo dõi
đồ thị import của esbuild được dùng cho hot reload ở chế độ bootstrap.

> **Tarball** triển khai cho `omnitron deploy build <app>` đi theo
> một luồng riêng: nó đi qua `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), chạy `pnpm build` của ứng dụng,
> phân giải các workspace dependency và ghi ra
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. CLI
> sẽ báo cáo đường dẫn artifact, phiên bản, kích thước và checksum.

## Ngữ nghĩa nạp lại {#reload-semantics}

`omnitron reload <app>` kích hoạt nạp lại cuốn chiếu (rolling reload) ở những nơi được hỗ trợ:

- Ở **chế độ module-worker**: `ProcessSupervisor.restartChild()` khởi động lại tuần tự từng
  tiến trình con đã khai báo, **dừng lại ngay ở lỗi tiến trình con đầu tiên,
  thay đổi danh tính hoặc hết thời gian chờ sức khỏe 30 giây** thay vì tiếp tục với
  các tiến trình con tiếp theo. Các pool đa thực thể (`instances > 1`)
  rút dần các worker trong khi đưa các worker thay thế vào trạng thái sẵn sàng;
  các tiến trình con đơn thực thể sẽ dừng và khởi động lại với một khoảng gián đoạn ngắn.
- Ở **chế độ classic** (hoặc bất kỳ ứng dụng nào không có supervisor): quay về gọi trực tiếp
  `restartApp(name)` (dừng rồi mới khởi động — không fork song song).

(Bỏ qua `<app>` trong `omnitron reload` sẽ gọi `restartAll()`.)

## Điều khiển theo dõi tệp (API vận hành) {#watch-control-operator-api}

Dịch vụ `OmnitronDaemon` cung cấp:

| Phương thức                               | Tác dụng                                              |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Bắt đầu theo dõi các ứng dụng được liệt kê (tất cả nếu bỏ qua) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Dừng toàn bộ các trình theo dõi tệp                   |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }` trong đó mỗi mục mang `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Kiểm tra, tạm dừng hoặc tiếp tục theo dõi mã nguồn cho từng ứng dụng kèm biên nhận |

CLI thể hiện ngầm các phương thức này thông qua cờ `--no-watch`
trên `omnitron up` — tại thời điểm chạy, bạn có thể bật/tắt mà không cần khởi động lại.

## Khả năng quan sát theo từng ứng dụng {#per-app-observability}

Mỗi ứng dụng được khởi chạy đều báo cáo:

- **Log stdio** → được thu nhận bởi dịch vụ log-collector của daemon.
- **Số liệu tiến trình** được lấy mẫu bởi daemon. Các mẫu của worker đi tới controller thông qua replication outbox đã xác thực.
- **Kiểm tra sức khỏe (health probe)** → được kéo bởi bộ lập lịch sức khỏe của daemon.
- **Sẵn sàng / tắt (Ready / shutdown)** → bắt tay IPC trên kênh fork.

Orchestrator gắn công cụ đo lường vào mọi fork để các tín hiệu này hoàn toàn
tự động — ứng dụng không cần nối dây gì thêm ngoài việc
nạp các module `titan-health` / `titan-metrics`.

## Khôi phục sau sự cố {#failure-recovery}

| Triệu chứng                        | Phản hồi của orchestrator                                      |
| ---------------------------------- | -------------------------------------------------------------- |
| Tiến trình con thoát với mã khác 0 | Áp dụng chính sách khởi động lại; giãn cách (backoff); lưu bền vững `restarts++` |
| Tiến trình con hết thời gian chờ ở bắt tay ready | Coi như lỗi khởi động; giãn cách (backoff); thử lại tối đa `maxRestarts` lần |
| Không khớp danh tính Container     | Đưa lỗi ra bề mặt; đánh dấu ứng dụng là `crashed`; không tự động thử lại |
| Lỗi biên dịch TS                   | Đưa lỗi ra bề mặt; nếu ở chế độ dev, watcher sẽ thử lại ở lần lưu tiếp theo |
| Không tìm thấy module bootstrap    | Đánh dấu `crashed`; đưa lỗi từ trình nạp ra bề mặt             |
| Trình dọn dẹp phát hiện orphan     | Gửi `SIGKILL` cho orphan; ghi log                              |

## Các mô hình cần tránh {#anti-patterns}

- **Một bootstrap khổng lồ với nhiều `@Module` ở chế độ classic.**
  Nạp mọi thứ vào một tiến trình duy nhất. Nên ưu tiên chế độ module-worker với
  một tiến trình cho mỗi mối quan tâm.
- **Chọc thẳng vào DB trạng thái của daemon để xóa một ứng dụng bị lỗi.** Hãy dùng
  `omnitron stop project/stack/app` để xử lý ứng dụng bị ảnh hưởng.
- **Bật trình theo dõi tệp trong môi trường production.** Gây lãng phí CPU và tiềm ẩn
  rủi ro vô tình hot-reload môi trường prod khi đẩy cấu hình. Các hệ sinh thái
  production nên đặt `watch: false` trên stack hoặc mục nhập ứng dụng
  (hoặc khởi động daemon với `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Khai báo tô-pô tuần hoàn.** Trình phân giải phụ thuộc
  sẽ phát hiện chu trình và từ chối khởi động. Hãy tái cấu trúc để phá vỡ
  chu trình (thường là: đưa vào một module interface dùng chung mà cả hai
  phía cùng import).
- **Trộn lẫn chế độ classic và chế độ worker trong cùng một ứng dụng.** Hãy chọn một.
  Orchestrator có thể chạy song song cả hai chế độ, nhưng chỉ giữa các ứng dụng khác nhau —
  trong phạm vi một ứng dụng, chế độ là toàn cục.

## Xác nhận dừng {#stop-acknowledgements}

Một ứng dụng chỉ được đánh dấu là `stopped` sau khi supervisor, nhóm tiến trình classic
và các pool tô-pô của nó xác nhận đã kết thúc. Các pool thất bại vẫn giữ lại handle của chúng để
phục hồi. Trình khởi chạy classic sử dụng trình trợ giúp kết thúc tiến trình của Titan; một tín hiệu đã gửi
hoặc một khoảng chờ hết hạn không thể được tính là một lần dừng thành công.

Quá trình tháo dỡ hạ tầng sẽ báo cáo các container thất bại và giữ lại quyền sở hữu stack cùng
các cổng đã đặt trước cho đến khi việc xóa thành công. Adapter Docker của Xec phân giải tên
thành một ID container bất biến và xác minh sự vắng mặt sau khi xóa. Một tên bị thay thế,
daemon không khả dụng hoặc yêu cầu bị từ chối đều là lỗi tường minh.

Adapter Docker của Xec bảo toàn khoảng thời gian chờ dừng nhẹ nhàng (grace period) được yêu cầu và dành đủ
thời gian cho xác nhận truyền tải (transport acknowledgement). Nếu quá hạn, kết quả
được coi là không xác định. Hãy kiểm tra container theo ID gốc của nó trước khi thử lại hoặc
leo thang xử lý.

Việc thu hồi dịch vụ RPC là một phần của xác nhận dừng. Nếu thu hồi thất bại, router của nó sẽ được
giữ lại để thử lại trong khi quá trình kết thúc tiến trình vẫn tiếp tục chạy. Các pool đã bị hủy sẽ từ chối
các lượt spawn nền đến muộn; việc hủy là trạng thái cuối cùng không thể đảo ngược.

Owner lưu trữ một hàng rào (fence) SQLite với độ bền FULL cho từng project/stack. Hàng rào này ràng buộc thao tác dừng
với chính xác các handle generation và một danh tính thao tác. Quá trình tiếp tục tự động không thể
xóa bỏ một thao tác dừng có chủ đích. Xem [xác nhận dừng stack](./projects.md#confirmed-stack-stops)
để biết về biên nhận của controller/node, các điều kiện tiên quyết khi triển khai và các giới hạn phân bổ còn lại.

## Xem thêm {#see-also}

- [Daemon](./daemon.md) — thành phần gọi orchestrator
- [Kiến trúc](./architecture.md) — vị trí của orchestrator trong hệ thống
- [titan-pm](../titan/modules/pm.mdx) — trình quản lý tiến trình mà
  orchestrator xây dựng dựa trên
- [Tham chiếu dịch vụ](./services-reference.md) — `OmnitronDaemon.exec`
  định tuyến thông qua service router
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
