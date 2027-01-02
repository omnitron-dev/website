---
sidebar_position: 7
id: "vi/omnitron/configuration"
slug: "/vi/docs/omnitron/configuration"
title: "Cấu hình"
description: "Mọi trường của omnitron.config.ts, defineEcosystem(), defineSystem()."
locale: "vi"
canonicalId: "omnitron/configuration"
canonicalSha256: "cb817ef99f9a8814"
---

# Cấu hình {#configuration}

Một repository là một [dự án với nhiều stack](./projects.md). Sử dụng cấu hình gốc cho các định nghĩa ứng dụng dùng chung; các cấu hình bổ sung có thể đóng góp các stack được đặt tên mà không cần tạo thêm dự án.

Omnitron được điều khiển bởi hai tệp:

| Tệp | Mục đích | Import |
| --- | -------- | ------ |
| `omnitron.config.ts` (thư mục gốc repo) | **Ecosystem** — những ứng dụng nào tồn tại, các stack, hạ tầng | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (từng ứng dụng) | **System** — những tiến trình nào mà ứng dụng chạy | `defineSystem({ ... })` |

Ecosystem xuất dữ liệu hoặc một factory dưới dạng `default`; bootstrap xuất định nghĩa system của nó. Trình nạp ecosystem kiểm tra thư mục dự án đã chọn để tìm `omnitron.config.ts`, sau đó là `.js`, rồi đến `.mjs`. Có thể chọn một tệp tường minh bằng `loadEcosystemConfigFile`. Daemon sẽ đọc bootstrap của từng ứng dụng khi khởi chạy.

Đã xác minh đối chiếu với `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts, defaults.ts).

## `defineEcosystem(config)` — `omnitron.config.ts` {#defineecosystemconfig--omnitronconfigts}

```typescript
import { fileURLToPath } from 'node:url';
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  project: 'my-monorepo',
  apps: [{
    name: 'api',
    cwd: fileURLToPath(new URL('./apps/api/', import.meta.url)),
    bootstrap: fileURLToPath(new URL('./apps/api/dist/bootstrap.js', import.meta.url)),
  }],
});
```

Supervisor, monitoring và logging sẽ sử dụng các giá trị mặc định của chúng khi các phần cấu hình tương ứng bị lược bỏ.

### Factory và các lượt đọc cấu hình mới {#factories-and-fresh-configuration-reads}

Một async factory có thể tách biệt đầu vào build khỏi các secret lúc runtime:

```typescript
import { readFile } from 'node:fs/promises';
import { defineEcosystem } from '@omnitron-dev/omnitron';
import type { EcosystemPhase } from '@omnitron-dev/omnitron/config';
import { selectedApplication } from './selected-registration.js';

export default async ({ phase }: { phase: EcosystemPhase }) => defineEcosystem({
  apps: [{
    name: 'api',
    ...selectedApplication,
    ...(phase === 'runtime' && {
      env: { API_TOKEN: (await readFile(new URL('./.local/api-token', import.meta.url), 'utf8')).trim() },
    }),
  }],
});
```

`runtime` là phase mặc định. Trình build release thông thường cung cấp `release`; nó không cần đọc token trong ví dụ. Ứng dụng được chọn trong ví dụ vẫn phải khai báo một bootstrap, script hoặc tham chiếu release chính xác. Đầu vào build và các đăng ký được import đều tham gia vào [kiểm duyệt nguồn (source admission)](./releases.md).

Mỗi lượt đọc đều đánh giá tệp thực tế và toàn bộ đồ thị import gốc (native import graph) của nó trong một tiến trình mới, tồn tại ngắn hạn. Việc thay đổi một import bắc cầu (transitive import) sẽ có hiệu lực ở lần nạp lại tiếp theo; không có bộ nhớ đệm ESM hay CommonJS nào được giữ lại từ lần chọn trước đó. TypeScript, `import.meta.url`, `createRequire`, thư mục làm việc khi gọi và môi trường hiện tại đều giữ nguyên ý nghĩa thông thường của chúng. Các đường dẫn ứng dụng tương đối sau đó được neo vào thư mục cấu hình; một `cwd` tuyệt đối được chỉ định tường minh sẽ được giữ nguyên.

Factory trả về các đối tượng khai báo thuần túy, mảng và các giá trị nguyên thủy hữu hạn. Các giá trị `undefined` tùy chọn được bảo toàn. Hàm bên trong kết quả, accessor, thể hiện của lớp (class instance), tham chiếu vòng (cycle), symbol và giá trị bigint sẽ bị từ chối thay vì bị âm thầm loại bỏ hoặc ép kiểu. Hãy đặt các lifecycle hook thực thi được vào `defineSystem`, không đặt trong kết quả của ecosystem. Một factory không được khởi động dịch vụ hoặc dựa vào việc thay đổi `process.env` của controller: tiến trình của nó sẽ thoát sau khi đọc xong. Cấu hình vẫn là mã thực thi đáng tin cậy có quyền truy cập hệ thống tệp và mạng; sự cô lập này kiểm soát tính mới mẻ (freshness) và vòng đời, không phải phân quyền.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` mặc định là 60 giây và chấp nhận một giá trị dương tối đa mười phút. Các lượt đọc định nghĩa và ecosystem sử dụng cùng một vòng đời tiến trình con: bên gọi chờ kết quả và tiến trình thoát, quá thời hạn sẽ buộc dừng trình đọc, và việc mất kết nối với tiến trình cha sẽ chấm dứt một lượt đọc bất đồng bộ đang chờ. Đầu ra ở chế độ riêng tư và giới hạn ở mức 1 MiB; dữ liệu trả về được giới hạn ở mức 16 MiB. Các lỗi giữ lại lý do và nguyên nhân có kích thước giới hạn đã được ẩn thông tin xác thực. Đầu ra từ quá trình import không làm nhiễm bẩn JSON của CLI.

### Các trường cấp cao nhất — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Trường | Kiểu | Bắt buộc | Mặc định |
| ------ | ---- | :------: | -------- |
| `project` | `string` | | — |
| `apps` | `IEcosystemAppEntry[]` | ✓ | — |
| `stacks` | `Record<StackName, IStackConfig>` | | — |
| `infrastructure` | `InfrastructureConfig` | | — |
| `gateway` | `{ port?, configDir?, image? }` | | cổng `8080`, image `openresty/openresty:alpine` |
| `supervision` | `{ strategy, maxRestarts, window, backoff }` | | one_for_one / 5 / 60 000 ms / expo (tùy chọn trong `defineEcosystem`, được điền tự động trên `IEcosystemConfig` đã phân giải) |
| `monitoring` | `{ healthCheck, metrics }` | | 15 giây / 5 giây (tùy chọn trong `defineEcosystem`, được điền tự động trên `IEcosystemConfig` đã phân giải) |
| `logging` | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` | | info / 50 MB / 10 / true / 14 ngày (tùy chọn trong `defineEcosystem`, được điền tự động trên `IEcosystemConfig` đã phân giải) |

`StackName` là `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Mỗi mục trong `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   ReleaseArtifactReference; // { readonly release: string; readonly manifestSha256: string; readonly app: string }
  releaseEntry?:  string;      // compiled entry path inside an installed release artifact
  requestOnlyEntry?: string;   // compiled request-only entry for shifted-port migration verification
  releaseRoot?:   string;      // physical root directory marking an installed release boundary
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  staticCheckoutFiles?: string[]; // exact cwd-relative tracked static browser assets on classic watch:false apps eligible for sdk reattest
  readiness?:     AppReadinessConfig;
}
```

| Trường | Mục đích |
| ------ | -------- |
| `name` | ID ứng dụng duy nhất — được sử dụng bởi mọi lệnh CLI |
| `bootstrap` | Đường dẫn bootstrap dạng mã nguồn hoặc đã biên dịch, tương đối theo `cwd` hoặc tuyệt đối |
| `script` | Đường dẫn đến một tệp `main.ts` cổ điển (các ứng dụng đơn tiến trình cũ) |
| `enabled` | `false` để bỏ qua trong quá trình `startAll` |
| `critical` | Nếu sập vượt quá `maxRestarts` sẽ kéo theo **daemon** dừng hoạt động |
| `dependsOn` | Chờ cho đến khi các ứng dụng này báo cáo khỏe mạnh (healthy) trước khi khởi động ứng dụng hiện tại |
| `env` | Biến môi trường cấp ứng dụng, được gộp đè lên biến môi trường của tiến trình |
| `cwd` | Thư mục gốc cho các đường dẫn tương đối; tự động gán về thư mục chứa tệp cấu hình |
| `restartPolicy` | Ghi đè theo từng ứng dụng đối với `supervision` của ecosystem (bao gồm `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom` | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) dùng để import một artifact release của producer đã được xác minh |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Điểm vào đã biên dịch, điểm vào xác minh chỉ dành cho request và thư mục gốc ranh giới đã cài đặt cho các ứng dụng chạy từ release |
| `startupTimeout` | Số ms tối đa cho bắt tay sẵn sàng (ready handshake) trước khi bị coi là thất bại (mặc định: `60_000` ms cho tiến trình con bootstrap, `30_000` ms cho ứng dụng `script` cổ điển) |
| `watch` | Theo dõi tệp ở chế độ dev: chuỗi=thư mục; cấu hình đầy đủ; hoặc `false` |
| `staticCheckoutFiles` | Các tài nguyên tĩnh trình duyệt được theo dõi khớp chính xác theo đường dẫn tương đối với `cwd` (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) trên các ứng dụng `watch: false` cổ điển đủ điều kiện cho `omnitron sdk reattest` chỉ trên checkout |

Một mục ecosystem mô tả một ứng dụng. Khai báo số lượng bản sao (replica) trên từng mục tiến trình riêng lẻ của `defineSystem` bằng `processes[].instances`; một mục `script` cổ điển khởi chạy một tiến trình. Không có phần ghi đè `instances` ở cấp toàn ứng dụng. Hệ số nhân khác một trong cấu hình hiện có sẽ bị từ chối trước khi thực hiện các thay đổi vòng đời thay vì âm thầm khởi chạy ít tiến trình hơn số lượng yêu cầu. Việc thay đổi kích thước pool lúc runtime sử dụng `omnitron scale <app> <count> --process <pool>` và không viết lại cấu trúc liên kết (topology) đã khai báo.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` chứa 1–16 bước kiểm tra được đặt tên duy nhất. `intervalMs` (1–300 giây, mặc định 5 giây) giới hạn thời gian tái sử dụng kết quả; `timeoutMs` (100 ms–10 giây, mặc định 3 giây) giới hạn thời gian cho mỗi lượt kiểm tra HTTP. Các probe HTTP khai báo `url`, `expectedStatus` thành công tùy chọn, và `expect` tùy chọn với 1–16 trường vô hướng JSON khớp chính xác. Một heartbeat probe cho mỗi ứng dụng cổ điển khai báo `file` tương đối theo `cwd` và `maxAgeMs` (1 giây–24 giờ). Hãy kết hợp nhiều kiểm tra nghiệp vụ (domain check) vào trong báo cáo đó. Các ứng dụng bootstrap báo cáo công việc đã hoàn thành thông qua `hooks.onHealthCheck`. Xem [các ví dụ về readiness và heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Trình theo dõi hệ thống tệp so sánh toàn bộ phân đoạn đường dẫn: `['test']` loại trừ một thư mục kiểm thử; `['test/**']` không phải là biểu thức glob và không khớp với phân đoạn nào. Các giá trị mặc định bao gồm `node_modules`, `dist`, `.git` và các thư mục kiểm thử. Thay đổi mã nguồn bootstrap sử dụng đồ thị import của trình biên dịch, bao gồm các thư viện workspace. Xem [công thức phát triển](./recipes.md) để biết cả hai chế độ theo dõi.

Watch là một chính sách ứng dụng nằm trong một owner dùng chung. Các bản phát hành đã cài đặt bị loại trừ khỏi cả trình theo dõi lẫn quá trình biên dịch mã nguồn, ngay cả khi các ứng dụng khác sử dụng chế độ phát triển. Trường `releaseRoot` của chúng đánh dấu ranh giới thực thi đã cài đặt; biên nhận khởi chạy và các bước kiểm tra tính toàn vẹn vẫn xác thực các tệp của bản phát hành đó. Không thêm `releaseRoot` vào một mục mã nguồn để bỏ qua bước xét duyệt phát hành.

`watch: false` tắt việc tự động build lại và khởi động lại đối với một mục mã nguồn; việc khởi động lại tường minh vẫn biên dịch các mã nguồn TypeScript hiện tại của nó. Tắt watch sẽ chờ giải phóng trình theo dõi và hủy các lần khởi động lại tự động đang nằm trong hàng đợi. Bật lại watch sẽ đối soát các thay đổi được thực hiện trong thời gian bị tắt mà không cần chỉnh sửa thêm lần nữa.

Nếu một ứng dụng được định nghĩa lại một cách tường minh trong khi một thao tác khởi động lại đang dừng nó, yêu cầu khởi động lại trước đó sẽ bị hủy, kể cả khi định nghĩa lại giống hệt. Ứng dụng vẫn ở trạng thái dừng với định nghĩa hiện tại của nó; hãy kiểm tra và khởi động ứng dụng một cách tường minh. Chỉ tắt watch toàn cục vẫn cho phép một lần khởi động lại đã được chấp nhận hoàn tất khi định nghĩa của ứng dụng không thay đổi.

Việc dừng và tiếp tục một stack đã cài đặt vẫn giữ nguyên bản phát hành đã được xác minh của nó độc lập với chính sách watch này. Những đảm bảo này yêu cầu một execution owner đã được cập nhật; việc chỉ cập nhật controller không thể thay đổi trình theo dõi đã được tải sẵn trong một owner cũ hơn.

### `IStackConfig` {#istackconfig}

Một stack phân định phạm vi cho một môi trường trong dự án. Quá trình khởi động và khôi phục tự động xét duyệt các stack đã bật một cách độc lập: tính khả dụng của Docker cục bộ không cản trở việc gắn kết từ xa hoặc các stack sử dụng hạ tầng bên ngoài. Lỗi cấp phát hạ tầng vẫn gắn liền với stack bị ảnh hưởng, stack đó sẽ thử lại theo cơ chế backoff lũy thừa riêng từ một đến mười lăm phút. Các stack đang chạy và đang suy giảm vẫn nằm dưới sự giám sát ở mức ứng dụng; quá trình khôi phục không khởi động lại toàn bộ chúng cùng lúc.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  installedHandoff?:   ManagedHandoff;
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
  capacity?:          StackCapacity; // opt-in shared traffic & replica reserve budget
  release?:           StackReleaseRequirements;
}
```

| Trường            | Tác dụng                                                                            |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — một host duy nhất; `remote` — một host từ xa duy nhất; `cluster` — đa nút |
| `infrastructureOwnership` | `stack` (mặc định) sở hữu việc cấp phát/migration; `controller` là cấp phát nút không sở hữu được tạo tự động; `external` sử dụng các dịch vụ hiện có được cấu hình tường minh |
| `managedOrigin`   | Ràng buộc project/stack nguồn bắt buộc cho các cấp phát `controller`; không bao giờ tự suy diễn từ tên cơ sở của dự án |
| `watch`           | Mặc định `true` cho các ứng dụng mã nguồn được quản lý; tắt tường minh khi cần thiết |
| `nodes`           | Đối với `remote`/`cluster`: danh sách các nút `IStackNode` tham gia                  |
| `infrastructure`  | Ghi đè theo từng stack đối với `infrastructure` của hệ sinh thái                    |
| `settings`        | Tiền tố container, độ lệch cổng, env, mức log                                       |
| `apps`            | `'all'` hoặc danh sách tường minh — các ứng dụng nào của hệ sinh thái sẽ chạy trong stack này |
| `portRange`       | Tự động cấp phát cổng cho các dịch vụ của stack trong khoảng này                    |
| `serviceOverrides`| Ghi đè theo từng dịch vụ đối với hạ tầng đã khai báo (trỏ đến host bên ngoài, v.v.) |
| `capacity`        | `StackCapacity` tùy chọn (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, tùy chọn `monthlyCostPerHost`) được dùng bởi `omnitron topology capacity` và cơ chế xét duyệt tạm dừng triển khai cuốn chiếu |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Con trỏ cài đặt bản phát hành đã xác minh cục bộ tại bên nhận (không bao giờ được truyền qua handoff RPC) |

Các chế độ không sở hữu chỉ áp dụng cho các cấp phát ứng dụng cục bộ. Chúng giữ lại các thiết lập kết nối ứng dụng tường minh, từ chối các khai báo hạ tầng ở cấp stack và `serviceOverrides`, đồng thời bỏ qua các cấu hình hạ tầng mặc định của hệ sinh thái có thể thuộc về các stack khác. Việc phát hiện yêu cầu không cấp quyền cho một nút tạo các dịch vụ thay thế hoặc chạy migration của chúng. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  nodeId?: string;                                 // registered node ID; required for clustered lifecycle effects
  host:    string;
  port?:   number;                                 // daemon port; default 9700
  role:    'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:   string[];                               // default 'all'
  ssh?:    { user?; privateKey?; port? };
  label?:  string;
}
```

Mỗi nút từ xa chạy daemon omnitron riêng (thường ở vai trò **slave**). Daemon master điều phối việc sao chép trạng thái thông qua dịch vụ `OmnitronSync`.

### `IStackSettings` {#istacksettings}

```typescript
type StackEnvValue = string | { readonly secret: string };

interface IStackSettings {
  redisDbOffset?:              number;   // stack gets non-overlapping Redis DB range
  containerPrefix?:            string;   // default `${project}-${stack}`
  env?:                        Record<string, StackEnvValue>;
  appEnv?:                     Record<string, Record<string, StackEnvValue>>; // per-app env/secret overrides
  logLevel?:                   'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:                { postgres?, redis?, minio? };
  deploymentLeaseWaitSeconds?: number;
  maintenance?:                { noticeSeconds?: number; etaSeconds?: number; disabled?: boolean };
}
```

Độ lệch cổng cho phép bạn chạy song song các stack `dev` và `staging` trên cùng một host:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — chính sách khởi động lại {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Chiến lược      | Hành vi                                                            |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | Chỉ khởi động lại ứng dụng bị lỗi; các ứng dụng khác tiếp tục chạy |
| `one_for_all`   | Khởi động lại toàn bộ ứng dụng khi có một ứng dụng bị lỗi (khởi động lại stack nguyên tử) |
| `rest_for_one`  | Khởi động lại ứng dụng bị lỗi + mọi ứng dụng được khởi động sau nó (khắc phục dây chuyền) |

Mặc định: `one_for_one` / `5` lần khởi động lại / cửa sổ `60 000` ms / backoff lũy thừa `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Trường                    | Tác dụng                                        |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | Tần suất chạy kiểm tra (mặc định 15 giây)       |
| `healthCheck.timeout`     | Thời hạn cho mỗi lần kiểm tra (mặc định 5 giây) |
| `metrics.interval`        | Chu kỳ lấy mẫu (mặc định 5 giây)                |
| `metrics.historyMaxAge`   | Thời lượng lưu trữ lịch sử bền vững (mặc định `7d`); Titan xác thực thời lượng này. Trên các master được quản lý có `storageRoots` ảo, `ControllerMetricsStorage` bảo vệ dung lượng dự trữ của host và điều chỉnh chu kỳ lưu trữ ([khả năng quan sát](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Thiết lập dạng số cũ; không điều khiển kho lưu trữ bền vững |
| `alertSink`               | Đích gửi Netron tùy chọn `{ app, service, method, host? }` cho các cảnh báo của daemon |

### `logging` {#logging}

```typescript
logging: {
  level:    'info',            // fatal | error | warn | info | debug | trace
  maxSize:  '50mb',            // per-app file size threshold
  maxFiles: 10,                // rotated files to keep
  compress: true,              // gzip rotated files
  databaseRetentionDays: 14,   // age limit for rows in the `logs` table
}
```

`maxSize` và `maxFiles` giới hạn các **tệp** được xoay vòng trên đĩa. `databaseRetentionDays` giới hạn **bảng dữ liệu** — một kho lưu trữ khác với kiểu lỗi khác, và trước khi tùy chọn này tồn tại thì bảng không hề có giới hạn nào: host phát triển từng đạt tới 13 GB bảng `logs`. Hai tuần là đủ dài để điều tra một sự cố từ cuối tuần và đủ ngắn để bảng không còn là thứ chiếm nhiều dung lượng nhất trên đĩa.

Cơ chế lưu giữ chỉ xóa các dòng; nó không thu nhỏ kích thước tệp. Postgres giữ lại các trang đã được giải phóng bên trong bảng và tái sử dụng chúng, vì vậy một bảng từng có kích thước lớn sẽ vẫn lớn trên đĩa — `doctor` báo cáo riêng tình trạng đó là `db.bloated` và hướng dẫn bạn thu hồi dung lượng bằng `VACUUM FULL` hoặc `pg_repack`. Một bảng `logs` lớn hơn rất nhiều so với số dòng thực tế đang hoạt động có nghĩa là cơ chế lưu giữ đang hoạt động và dung lượng chỉ đơn giản là chưa được trả lại cho hệ thống.

Daemon sẽ **tắt** cơ chế lưu giữ khi khóa này vắng mặt trong cấu hình mà nó nhận được — một giá trị mặc định sai được chọn bên trong bộ thu thập sẽ xóa lịch sử mà không ai yêu cầu xóa. Các cấu hình được tải theo cách thông thường sẽ mang giá trị mặc định ở trên; cấu hình được lắp ghép thủ công thì không.

Các ghi đè theo từng ứng dụng nằm trong `IAppDefinition.observability.logging` (xem `defineSystem` bên dưới).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Khi được cấu hình, Omnitron cấp phát một container gateway OpenResty/Lua cho mỗi stack — reverse proxy, chế độ bảo trì (điều khiển từ Redis), giới hạn tốc độ, và PoW captcha trong tương lai.

## `defineSystem(definition)` — `bootstrap.ts` cho từng ứng dụng {#definesystemdefinition--per-app-bootstrapts}

```typescript
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './modules/http.module.js',
      transports: { http: { port: 3000 } },
      health:     { enabled: true },
    },
    {
      name:   'worker',
      module: './modules/worker.module.js',
      instances: 3,
      scaling: { strategy: 'auto', maxInstances: 10, targetCPU: 70 },
    },
  ],
  observability: { metrics: true, logging: { level: 'info' } },
});
```

### Các trường cấp cao nhất — `IAppDefinition` {#top-level-fields--iappdefinition}

| Trường           | Kiểu                                                                                                                                | Bắt buộc |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :------: |
| `name`           | `string`                                                                                                                            |    ✓     |
| `version`        | `string`                                                                                                                            |    ✓     |
| `processes`      | `IProcessEntry[]` — phải chứa ≥ 1 phần tử                                                                                           |    ✓     |
| `requires`       | `IAppRequirements` *(không còn khuyến nghị; hãy dùng `omnitronConfig.infrastructure` trong `config/default.json`)*                  |          |
| `auth`           | Cấu hình auth manager / JWT cấp ứng dụng                                                                                            |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — hạ tầng khai báo (database, redis, s3, các service tùy chỉnh)                                                 |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — trọng tâm của `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Mỗi mục tương ứng với chính xác một fork (hoặc một pool gồm N fork khi
`instances > 1`).

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  rateLimit?:      ProcessRateLimit; // shared HTTP + WS TransportRequestLimiter per worker
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 60_000 for bootstrap children (30_000 for classic script apps)
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  activation?:     'after-ready'; // defers activation via hooks.prepare until all workers & probes pass (single-instance only)
  hooks?:          /* same shape as IAppDefinition.hooks, plus prepare?: (app, signal) => Promise<PreparedOperation> */;
  observability?:  { metrics?, logging? };
}
```

#### Topology — mạng lưới service liên tiến trình {#topology--cross-process-service-mesh}

```typescript
processes: [
  // Worker exposes its @Service to other processes:
  { name: 'aggregator', module: './aggregator.module.js',
    topology: { expose: true } },

  // Consumer injects proxies to specific sibling services:
  { name: 'gateway', module: './gateway.module.js',
    topology: { access: ['AggregatorService'] } },
]
```

- `expose: true` — Omnitron tự động phát hiện metadata `@Service`
  từ tiến trình này và đăng ký một proxy trong ngữ cảnh Netron
  riêng của ứng dụng. Các pool sử dụng cơ chế điều phối cân bằng tải; các singleton theo dõi
  tiến trình con hiện tại của chúng.
- `access: [...]` — danh sách tên service Netron mà tiến trình này
  cần. Quá trình bootstrap tiêm các proxy vào DI theo token
  `createToken('topology:{ServiceName}')`.

Tên service được phân giải trong phạm vi một lần khởi chạy ứng dụng. Các tên giống hệt nhau trong một
dự án hoặc stack khác là độc lập với nhau; các provider trùng lặp bên trong một ứng dụng sẽ làm
quá trình khởi động thất bại. Xem [cô lập service ứng dụng](./topology.md#application-service-isolation).

`access` khai báo các proxy anh em được tiêm vào. Các tiến trình trong cùng một ứng dụng dùng chung
namespace service riêng của ứng dụng đó. Nó không tạo ra sự cô lập ở mức hệ điều hành hay phân quyền
theo từng phương thức giữa các tiến trình anh em đó.

#### Giao thức truyền tải {#transports}

```typescript
interface IHttpTransportConfig {
  port: number;
  host?: string;
  cors?: any;
  // ...
}

interface IWebSocketTransportConfig {
  port: number;
  host?: string;
  path?: string;
  // ...
}
```

Đặt `transports.http.port` hoặc `.websocket.port` để mở Netron
trên các giao thức đó từ tiến trình cụ thể này.

#### Mở rộng quy mô (chế độ pool, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,         // default: instances * 4
  targetCPU:       70,         // default: 70 (% per instance)
  targetMemory:    80,         // default: 80 (% heap)
  queueThreshold:  100,        // default: 10 pending RPC calls before scale-up
  cooldownPeriod:  60_000,     // default: 30_000 ms
}
```

Chiến lược `auto` sử dụng bộ tự động mở rộng `titan-pm` — trình điều phối
sẽ thêm / xóa các worker dựa trên các ngưỡng mục tiêu (mặc định là
`maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`,
`queueThreshold: 10`, và `cooldownPeriod: 30_000` khi bỏ qua không khai báo). `fixed` giữ nguyên
số lượng `instances` đã khai báo bất kể mức tải.

#### Xác thực theo từng tiến trình {#per-process-auth}

```typescript
processes: [
  // Inherit app-level auth:
  { name: 'http', module: './http.js' },

  // Override:
  { name: 'metrics', module: './metrics.js', auth: false },  // explicitly no auth
  { name: 'admin',   module: './admin.js',
    auth: { jwt: { enabled: true, tokenCacheTtl: 60 } } },
]
```

`auth: false` tắt một cách tường minh; nếu bỏ qua thì kế thừa cấu hình xác thực của
ứng dụng.

### `OmnitronAppConfig` — hạ tầng khai báo (`config/default.json` cho từng ứng dụng) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Nằm trong `config/default.json` dưới khóa `omnitron` (không nằm trong
`bootstrap.ts`):

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

| Trường            | Kiểu                                                          |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` không được đọc; mỗi ứng dụng có cơ sở dữ liệu riêng trong container PostgreSQL dùng chung của stack) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` không được đọc; mỗi ứng dụng dùng chung container Redis của stack với một chỉ số DB được gán riêng) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — các container tùy chỉnh |

`services` bật các năng lực dùng chung mà daemon đấu nối sẵn cho bạn thay vì
hạ tầng mà nó cấp phát mới:

| Cờ | Thành phần được đấu nối |
| ---- | ------------- |
| `discovery` | Đăng ký ứng dụng với service discovery |
| `notifications` | Kết nối ứng dụng tới cơ sở dữ liệu Redis dành cho thông báo |
| `pricing` | Tiêm `pricingRedis` — host, port, mật khẩu và **chỉ số cơ sở dữ liệu Redis riêng của ứng dụng định giá** — để ứng dụng này có thể đọc dữ liệu giá trực tiếp tại nguồn thay vì hỏi qua RPC |

`pricing` là cờ đáng lưu ý: theo thiết kế, nó hoạt động xuyên ứng dụng, chỉ số
cơ sở dữ liệu được cấp phát bởi daemon chứ không phải do bạn tự ghi, và
không có cơ chế nào khác cấp cho một ứng dụng kết nối vào Redis của ứng dụng khác.

Omnitron đọc các cấu hình này, cấp phát phần hạ tầng còn thiếu, và
tiêm các biến môi trường đã phân giải (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) vào ứng dụng khi khởi động. Ứng dụng không bao giờ phải ghi cứng
địa chỉ hạ tầng.

→ Tài liệu tham khảo đầy đủ: [Hạ tầng](./infrastructure.md).

### Các lifecycle hook {#lifecycle-hooks}

`hooks` ở cấp ứng dụng và cấp tiến trình có cùng cấu trúc:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any, RootModule?: ModuleConstructor) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  prepare?:      (app: any, signal: AbortSignal) => Promise<PreparedOperation>; // required when activation: 'after-ready'
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Các hook ở cấp tiến trình ghi đè cấp ứng dụng. Đối với các entry dạng class module (bao gồm
cả named export), `afterCreate(app, RootModule)` nhận chính xác
`ModuleConstructor` đã nạp được truyền cho `Application.create`, nhờ đó các binding cục bộ của worker và
[`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations)
dùng chung định danh class mà không gặp lỗi sai lệch do đóng gói kép (vắng mặt đối với factory hoặc
namespace fallback; các hook `afterCreate(app)` một tham số hiện có vẫn
tương thích). Dùng `beforeStart` cho các bước kiểm tra tính hợp lệ của
schema, `prepare` (cùng `activation: 'after-ready'` trên các tiến trình
single-instance, thay cho `afterStart`) để chặn việc kích hoạt cho đến khi worker và probe được xác minh
sẵn sàng (khi bất kỳ tiến trình nào khai báo `activation`, `shutdown.timeout` mặc định
trở thành `15_000` ms / `PREPARED_SHUTDOWN_MS`), `afterStart` để nạp trước cache,
và `onHealthCheck` để đưa các kiểm tra tùy chỉnh lên health probe. Hãy trả về các
`checks` có tên kèm giá trị `message` mang tính hành động cụ thể: các trường tùy ý như `details`
không thuộc hợp đồng kiểm tra sức khỏe tiến trình. Daemon giữ nguyên tên check
và thông điệp cho cả CLI lẫn Console. Xem [trạng thái sẵn sàng theo miền](./diagnostics.md#domain-readiness).

### Các route tùy chỉnh {#custom-routes}

```typescript
processes: [{
  name: 'http',
  module: './http.module.js',
  transports: { http: { port: 3000 } },
  customRoutes: [
    { method: 'GET', pattern: '/healthz',
      handler: async () => new Response('ok', { status: 200 }) },
    { method: 'POST', pattern: '/webhooks/github',
      handler: async (req) => handleGithub(req) },
  ],
}]
```

Các route tùy chỉnh nằm song song với các service mở qua Netron trên cùng một
HTTP transport.

## Cấu hình daemon — `IDaemonConfig` (không phải cấu hình dự án) {#daemon-config--idaemonconfig-not-project-config}

Cấu hình riêng của daemon — đường dẫn, cổng, vai trò, cluster, secret,
health-monitor — **không** nằm trong `omnitron.config.ts`. Các giá trị mặc định
đã được tích hợp sẵn (xem [Daemon / mặc định cấu hình](./daemon.md#daemon-configuration)).
Lưu bền vững chính sách phiên bản được hỗ trợ trong `~/.omnitron/config.json` (hoặc `OMNITRON_HOME`
đã chọn). Cờ CLI và biến môi trường chỉ ghi đè các thiết lập mà
chúng công khai tường minh. Đây là các thiết lập lúc khởi động, không phải thay đổi trực tiếp khi đang chạy.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; effectiveBindHost() defaults to 127.0.0.1 on master, 0.0.0.0 on slave when omitted
  advertiseHost?: string;  // advertised cluster host when different from bind address
  httpPort:    number;     // default 9800
  consoleBindHost?: string; // bind address for Console HTTP/WS listener
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json (legacy import path; live state is data/daemon-state.db)
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres' | 'redis' | 'static', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean; protectedPaths?: string[] }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Ba thiết lập cấp phiên bản bổ sung được lưu trong `SavedDaemonConfig`
(`~/.omnitron/config.json`) thay vì trực tiếp trên `IDaemonConfig`: `webapp?: boolean`
(có tự động khởi chạy máy chủ Console hay không), `releaseStore?: ReleaseStoreConfig`
(kho lưu trữ artifact tương thích S3 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`),
và `storageRoots?: StorageRootPolicy` (các định danh hệ thống tệp cục bộ theo phiên bản do
`omnitron storage roots` lưu lại, ban đầu có thể khởi tạo sẵn qua `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` và `OMNITRON_STORAGE_SCRATCH_ROOT`, không bao giờ được gộp
vào các thiết lập daemon hiển thị qua RPC, và đồng thời kích hoạt
[`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) trên
các master được quản lý khi cấu hình ở chế độ ảo hóa).

### Chính sách sao lưu cơ sở dữ liệu {#database-backup-policy}

Gộp trường này vào tệp `config.json` hiện có của daemon, giữ nguyên các
thiết lập khác và quyền truy cập tệp riêng tư của nó:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Giá trị là một số nguyên dương tính bằng mili giây, tối đa `86400000` (24 giờ).
Nếu bỏ qua sẽ chọn mặc định 30 phút. Cùng một hạn mức thời gian này áp dụng cho mỗi lần dump và khôi phục
PostgreSQL cục bộ hoặc Docker, bao gồm các luồng dữ liệu, nén và xuất bản tệp bền vững. Giá trị không hợp lệ sẽ từ chối khởi động trước khi RPC sao lưu và các lịch chạy khả dụng. Truyền tải đối tượng S3 và lưu trữ Tor không sử dụng thiết lập này.

Nạp chính sách đã thay đổi thông qua một lần khởi động lại có kế hoạch hoặc một lần
[thay thế backend](./backend-handoff.md) đã được rà soát. Đọc giá trị `databaseTimeoutMs`
hiệu lực và lượt chạy theo lịch gần nhất bằng lệnh
`omnitron backup schedules --json`. Thời hạn bao gồm cả thời gian ghi
tệp lưu trữ đang phình to. Khi hết hạn, chẩn đoán sẽ báo cáo giai đoạn và số byte lưu trữ
đã xử lý. Đối với bản dump gzip, số đếm này là số byte đã nén. PostgreSQL báo cáo
tiến độ truyền dữ liệu chưa nén một cách riêng biệt. Hãy xác nhận rằng bộ nhớ lưu trữ còn đủ chỗ cho
toàn bộ tệp lưu trữ khi tăng hạn mức thời gian. Câu lệnh SQL đã áp dụng trước khi quá trình khôi phục
hết hạn vẫn có thể tồn tại trong cơ sở dữ liệu. Xem [sao lưu và khôi phục](./cli.md#backups).

#### Loại trừ cơ sở dữ liệu cục bộ khỏi các bản dump theo lịch {#scheduled-database-exclusions}

Mã nguồn bản 0.4.13 bổ sung `backups.scheduledDatabaseExclusions` vào tệp
`config.json` của daemon. Đặt giá trị này thành danh sách các mục tiêu
`project/stack/database` chính xác. Một mục ghi `project/stack` sẽ bao phủ mọi
cơ sở dữ liệu PostgreSQL trong stack đó trên máy chủ này. Ví dụ, nhà phát triển có thể
loại trừ một cache có thể tái tạo và một môi trường nháp trong khi lịch chạy hằng giờ hiện có
vẫn tiếp tục bảo vệ các cơ sở dữ liệu khác.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Danh sách bị bỏ qua hoặc rỗng sẽ bao gồm mọi cơ sở dữ liệu đủ điều kiện. Daemon áp dụng
chính sách này khi khởi động cho các lượt chạy theo lịch `all`, `full` và từng cơ sở dữ liệu đơn lẻ.
Các bản sao lưu control-plane, daemon-state và các tài nguyên khác vẫn giữ nguyên phạm vi thông thường.
Sau một lần khởi động lại hoặc thay thế backend đã được rà soát, `omnitron backup schedules --json`
hiển thị các mục loại trừ đã nạp, các cơ sở dữ liệu khả dụng mà chúng bao phủ, và các mục loại trừ
được ghi nhận theo từng lượt chạy. Thao tác sao lưu và khôi phục thủ công vẫn sử dụng nguồn gốc cơ sở dữ liệu
đã ghi nhận. Cơ chế xoay vòng theo lịch giữ lại các bản lưu trữ thuộc về cơ sở dữ liệu bị loại trừ. Nó cũng
bảo toàn các bản lưu trữ cũ hơn khi nguồn gốc đã ghi nhận của chúng có thể khớp với một mục loại trừ.
Các cơ sở dữ liệu khác vẫn giữ nguyên quy trình xoay vòng thông thường.

## Các DTO thời gian chạy (trả về bởi RPC) {#runtime-dtos-returned-by-rpc}

Các cấu trúc dữ liệu này xuất hiện trong đầu ra JSON của `omnitron status` và trong
dữ liệu webapp.

### `ProcessInfoDto` {#processinfodto}

```typescript
interface ProcessInfoDto {
  name:       string;
  pid:        number | null;
  status:     'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
  cpu:        number;
  memory:     number;
  uptime:     number;
  restarts:   number;
  instances:  number;
  port:       number | null;
  mode:       'classic' | 'bootstrap';
  critical:   boolean;
  workspace?: RuntimeStackScope | null; // { project: string; stack: string } | null
  release?:   unknown;
  generation?: string;
  watch?:      SourceWatchReading;   // build state, attempt, accepted & sanitized issue
  processes?: SubProcessInfoDto[];   // bootstrap mode
}
```

### `DaemonStatusDto` {#daemonstatusdto}

```typescript
interface DaemonStatusDto {
  version:      string;
  pid:          number;
  uptime:       number;
  apps:         ProcessInfoDto[];
  totalCpu:     number;
  totalMemory:  number;
  daemonMemory?: number;
  appsMemory?:   number;
  execution?:   unknown;
  build?:       unknown;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Được định nghĩa trong `src/config/types.ts` — tham khảo tệp đó để biết chính xác
cấu trúc các trường (`AggregatedHealthDto.apps[name]` còn bao gồm thêm trường tùy chọn `observedAt`). CLI và webapp tiêu thụ trực tiếp các cấu trúc này thông qua
`DaemonClient` có kiểu tường minh.

## Kiểm tra hợp lệ {#validation}

`defineSystem()` kiểm tra hợp lệ một cách đồng bộ khi nạp module bằng `validateProcessTopology`
(cũng được export từ `@omnitron-dev/omnitron` và `@omnitron-dev/omnitron/config`):

| Kiểm tra                                                                                          | Ném lỗi                                                       |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Thiếu `name` hoặc không phải chuỗi                                                                | `DefineSystemError`                                           |
| `processes` rỗng                                                                                  | `DefineSystemError('At least one process must be defined')`   |
| Bộ mô tả tiến trình không phải plain object hoặc có thuộc tính không enumerable                   | `DefineSystemError` (`validateProcessTopology`)               |
| Tiến trình không có `name`                                                                        | `DefineSystemError('Every process must have a name')`         |
| Tiến trình không có `module`                                                                      | `DefineSystemError('Process X must have a module path')`      |
| Trùng tên tiến trình                                                                              | `DefineSystemError('Duplicate process name X')`               |
| Cổng HTTP không phải số nguyên 1–65535                                                            | `DefineSystemError('Process X has invalid HTTP port N')`      |
| Cổng WebSocket không phải số nguyên 1–65535                                                       | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Cổng HTTP/WS cố định với `instances > 1` hoặc địa chỉ bind chồng chéo (`0.0.0.0`, `[::]`, IPv6 đã chuẩn hóa) | `DefineSystemError` (`validateProcessTopology`)               |
| Giới hạn auto-scaling không hợp lệ (phải thỏa mãn `2 <= instances <= maxInstances`)                | `DefineSystemError` (`validateProcessTopology`)               |
| `activation: 'after-ready'` với `instances > 1`, thiếu `hooks.prepare` hoặc kết hợp với `afterStart` | `DefineSystemError` (`validateProcessTopology`)               |
| `rateLimit` trên tiến trình không có cổng HTTP/WS hoặc chính sách không thể tuần tự hóa          | `DefineSystemError` (`validateRateLimits`)                    |

Cấu hình không hợp lệ sẽ thất bại ngay tại `import('bootstrap.js')` — daemon
hiển thị lỗi và đánh dấu ứng dụng là `errored`.

## Hành vi của trình nạp {#loader-behaviour}

`loadEcosystemConfig(cwd)` trong `loader.ts` kiểm tra `omnitron.config.ts`,
`omnitron.config.js` và `omnitron.config.mjs` **trực tiếp bên trong `cwd`** — nó
không duyệt ngược lên các thư mục cha. Khi chạy `omnitron up`, quá trình phân giải kiểm tra:

1. `--config <path>` được chỉ định tường minh.
2. `--project <name>` được chỉ định tường minh trong registry dự án.
3. Dự án đã đăng ký khớp với `cwd` (`omnitron.config.ts` nằm trực tiếp trong `cwd`).
4. Dự án đã đăng ký đầu tiên, sau đó là `loadEcosystemConfig(cwd)`.

Các stack do người dùng định nghĩa được lưu trong `omnitron.stacks.json` tại thư mục dự án sẽ được
gộp bên dưới các khai báo từ `omnitron.config.ts` (`config.stacks` được
ưu tiên khi trùng tên). `@omnitron-dev/omnitron/config` cũng export
`createOmnitronConfigSchema(z)` (trình xác thực Zod cho khối `omnitron` trong
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` và `DAEMON_SERVICE_ID`.

`cwd` trên `IEcosystemAppEntry` được tự động gán bằng thư mục của
tệp cấu hình đã khai báo ứng dụng — các đường dẫn tương đối bên trong mục khai báo ứng dụng
được phân giải theo thư mục gốc của dự án, không phải thư mục làm việc của
daemon. Hiếm khi cần ghi đè thủ công.

## Bố cục thư mục khuyến nghị {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — thành phần đã biên dịch
  - `ingest/`
- `infra/`
  - `nginx/` — cấu hình gateway (được tham chiếu bởi ecosystem.gateway)
- `package.json`
:::

## Các mẫu cần tránh {#anti-patterns}

- **Đưa secret vào `omnitron.config.ts`.** Tệp này được
  commit vào repo. Hãy dùng `omnitron secret set` và đọc qua `process.env`
  bên trong ứng dụng.
- **Trộn lẫn `bootstrap` và `script` trên cùng một ứng dụng.** Hãy chọn một:
  `bootstrap` cho mã mới, `script` chỉ dành cho các ứng dụng classic
  cũ.
- **Hardcode số cổng giữa các stack.** Hãy dùng `portOffsets` để
  dev / staging có thể chạy song song trên cùng một host.
- **`instances > 1` mà không có `topology.expose`.** Các pool worker
  sẽ vô hình với các tiến trình anh em nếu thiếu `expose`. Hãy thêm nó hoặc
  bỏ pool.
- **Đặt `critical: true` ở mọi nơi.** Khi đó bất kỳ vòng lặp khởi động lại nào hết lượt sẽ đánh dấu
  ứng dụng là `crashed` và leo thang lên supervisor của nó (cho ngừng các tiến trình con anh em theo
  `one_for_all` / `rest_for_one`, mà không làm chết daemon hay các ứng dụng
  không liên quan). Chỉ dành `critical` cho các tiến trình hoặc ứng dụng mà việc thiếu chúng thực sự
  làm mất hiệu lực của cả stack.
- **Chỉnh sửa thủ công `config/default.json` để thêm hạ tầng**
  thay vì dùng `OmnitronAppConfig`. Schema được
  kiểm tra hợp lệ — cách tiếp cận khai báo mới là hướng đi đúng.

## Chính sách SSH tương tác {#interactive-ssh-policy}

`IDaemonConfig.terminal` chấp nhận `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` và `disconnectTimeoutMs` khi khởi tạo hoặc khởi chạy daemon bằng mã nguồn (`DaemonStartOptions`). Thuộc tính này không được đọc từ `omnitron.config.ts`. Xem [bảng chính sách SSH và các giá trị mặc định](./terminal.md#session-lifetime-and-limits).


## Xuất không gian làm việc tệp {#file-workspace-exports}

`files` trong `~/.omnitron/config.json` cấu hình quyền truy cập tệp của quản trị viên trên từng node; đây không phải là thiết lập ecosystem của dự án. Nếu bỏ qua, hệ thống tệp `/` sẽ được hiển thị trong phạm vi quyền hệ điều hành của daemon. Đặt `enabled: false` hoặc `roots: []` để tắt việc xuất. Một mảng `roots` tường minh sẽ thay thế giá trị mặc định bằng các mục `{ id, label, path, readOnly?, protectedPaths? }` (tối đa 128 đường dẫn được bảo vệ tương đối theo root cho mỗi root). Xem [Không gian làm việc tệp](./files.md#configure-access-per-node) để biết các ví dụ cấu hình và giới hạn.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — những thành phần mà các cấu hình này điều khiển
- [Daemon](./daemon.md) — cấu hình riêng và vòng đời
- [Trình điều phối](./orchestrator.md) — những gì `defineSystem` trở thành
  khi khởi chạy
- [Hạ tầng](./infrastructure.md) — tìm hiểu chuyên sâu về `OmnitronAppConfig`
- [CLI](./cli.md) — các lệnh đọc cấu hình này
