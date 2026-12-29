---
sidebar_position: 7
id: "vi/omnitron/configuration"
slug: "/vi/docs/omnitron/configuration"
title: "Cấu hình"
description: "Mọi trường của omnitron.config.ts, defineEcosystem(), defineSystem()."
locale: "vi"
canonicalId: "omnitron/configuration"
canonicalSha256: "d5285bb2ba1846db"
---

# Cấu hình {#configuration}

Một repository là một [dự án có nhiều stack](./projects.md). Sử dụng cấu hình gốc
cho các định nghĩa ứng dụng dùng chung; các cấu hình bổ sung có thể đóng góp các
stack có tên mà không cần tạo thêm dự án mới.

Omnitron được điều khiển bởi hai tệp:

| Tệp | Mục đích | Import |
| --- | -------- | ------ |
| `omnitron.config.ts` (thư mục gốc repo) | **Ecosystem** — những ứng dụng nào tồn tại, các stack, hạ tầng | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (theo từng ứng dụng) | **System** — những tiến trình nào mà ứng dụng chạy | `defineSystem({ ... })` |

Ecosystem export dữ liệu hoặc một factory dưới dạng `default`; bootstrap export
định nghĩa system của nó. Bộ nạp ecosystem kiểm tra thư mục dự án đã chọn để tìm
`omnitron.config.ts`, rồi `.js`, rồi `.mjs`. Có thể chọn một tệp cụ thể bằng
`loadEcosystemConfigFile`. Daemon đọc tệp bootstrap của từng ứng dụng khi khởi chạy.

Đã xác minh dựa trên `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts,
define-system.ts, defaults.ts).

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

Supervisor, giám sát (monitoring) và ghi nhật ký (logging) sẽ sử dụng các giá trị mặc định của chúng khi phần cấu hình tương ứng bị lược bỏ.

### Factory và các lượt đọc cấu hình mới {#factories-and-fresh-configuration-reads}

Một async factory có thể tách biệt các đầu vào build khỏi các secret khi runtime:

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

`runtime` là pha mặc định. Trình build release thông thường cung cấp pha `release`;
nó không cần phải đọc token trong ví dụ trên. Ứng dụng được chọn trong ví dụ vẫn
phải khai báo một bootstrap, script hoặc tham chiếu release chính xác. Các đầu vào
build và các đăng ký được import đều tham gia vào [kiểm duyệt nguồn](./releases.md).

Mỗi lượt đọc sẽ đánh giá tệp thực tế cùng toàn bộ đồ thị import gốc của nó trong
một tiến trình mới, tồn tại ngắn hạn. Việc thay đổi một import bắc cầu sẽ có hiệu
lực ở lần nạp lại tiếp theo; không có bộ nhớ đệm ESM hay CommonJS nào được giữ lại
từ lần chọn trước đó. TypeScript, `import.meta.url`, `createRequire`, thư mục làm
việc đang gọi và môi trường hiện tại đều giữ nguyên ý nghĩa bình thường. Các đường
dẫn ứng dụng tương đối sau đó được neo theo thư mục cấu hình; một `cwd` tuyệt đối
tường minh sẽ được giữ nguyên.

Factory trả về các object khai báo thuần, mảng và các giá trị nguyên thủy hữu hạn.
Các giá trị `undefined` tùy chọn được bảo toàn. Các hàm bên trong kết quả, accessor,
thực thể lớp (class instance), tham chiếu vòng (cycle), symbol và giá trị bigint sẽ
bị từ chối thay vì bị âm thầm loại bỏ hoặc ép kiểu. Hãy đặt các lifecycle hook thực
thi được vào `defineSystem`, không đặt trong kết quả của ecosystem. Một factory
không được khởi chạy các dịch vụ hoặc phụ thuộc vào việc thay đổi `process.env` của
controller: tiến trình của nó sẽ thoát sau khi đọc xong. Cấu hình vẫn là mã thực
thi đáng tin cậy có quyền truy cập hệ thống tệp và mạng; cơ chế cô lập này kiểm
soát tính mới và vòng đời, không kiểm soát quyền hạn.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` mặc định là 60 giây và chấp nhận giá trị dương
lên đến mười phút. Các lượt đọc định nghĩa và ecosystem sử dụng cùng một vòng đời
tiến trình con: bên gọi chờ kết quả và tiến trình thoát, một hạn chót (deadline) sẽ
kết thúc trình đọc, và việc ngắt kết nối tiến trình cha sẽ chấm dứt một lượt đọc
bất đồng bộ đang chờ xử lý. Đầu ra là riêng tư và giới hạn ở 1 MiB; dữ liệu trả về
giới hạn ở 16 MiB. Các lỗi giữ lại lý do và nguyên nhân có giới hạn kích thước và
đã được che thông tin xác thực. Đầu ra khi import không làm lẫn tạp CLI JSON.

### Các trường cấp cao nhất — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Trường | Kiểu | Bắt buộc | Mặc định |
| ------ | ---- | :------: | -------- |
| `project` | `string` | | — |
| `apps` | `IEcosystemAppEntry[]` | ✓ | — |
| `stacks` | `Record<StackName, IStackConfig>` | | — |
| `infrastructure` | `InfrastructureConfig` | | — |
| `gateway` | `{ port?, configDir?, image? }` | | port `8080`, image `openresty/openresty:alpine` |
| `supervision` | `{ strategy, maxRestarts, window, backoff }` | ✓ | one_for_one / 5 / 60 000 ms / expo |
| `monitoring` | `{ healthCheck, metrics }` | ✓ | 15 s / 5 s |
| `logging` | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` | ✓ | info / 50 MB / 10 / true / 14 ngày |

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
  readiness?:     AppReadinessConfig;
}
```

| Trường | Mục đích |
| ------ | -------- |
| `name` | ID ứng dụng duy nhất — được sử dụng bởi mọi lệnh CLI |
| `bootstrap` | Đường dẫn bootstrap mã nguồn hoặc đã biên dịch, tương đối với `cwd` hoặc tuyệt đối |
| `script` | Đường dẫn tới một tệp `main.ts` kiểu cũ (các ứng dụng đơn tiến trình kế thừa) |
| `enabled` | `false` để bỏ qua trong lúc `startAll` |
| `critical` | Gặp sự cố vượt quá `maxRestarts` sẽ làm sập **daemon** |
| `dependsOn` | Chờ cho đến khi các ứng dụng này báo cáo khỏe mạnh (healthy) trước khi khởi động ứng dụng hiện tại |
| `env` | Biến môi trường cấp ứng dụng được gộp đè lên môi trường tiến trình |
| `cwd` | Thư mục gốc cho các đường dẫn tương đối; tự động gắn theo thư mục của cấu hình |
| `restartPolicy` | Ghi đè theo từng ứng dụng đối với `supervision` của ecosystem (bao gồm `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom` | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) import một tạo phẩm release từ producer đã được xác minh |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Điểm vào đã biên dịch, điểm vào xác minh chỉ yêu cầu (request-only) và thư mục gốc ranh giới đã cài đặt cho các ứng dụng chạy bằng release |
| `startupTimeout` | Số ms tối đa cho bắt tay sẵn sàng trước khi coi là thất bại (mặc định: `60_000` ms cho tiến trình con bootstrap, `30_000` ms cho các ứng dụng `script` kiểu cũ) |
| `watch` | Theo dõi tệp ở chế độ dev: chuỗi=thư mục; cấu hình đầy đủ; hoặc `false` |

Một mục ecosystem mô tả một ứng dụng. Khai báo số lượng bản sao trên từng mục
tiến trình trong `defineSystem` bằng `processes[].instances`; một mục `script`
kiểu cũ khởi chạy một tiến trình. Không có tùy chọn ghi đè `instances` ở phạm vi
toàn ứng dụng. Hệ số nhân khác 1 trong một cấu hình hiện có sẽ bị từ chối trước khi
thực hiện các thay đổi vòng đời thay vì âm thầm khởi chạy ít tiến trình hơn yêu cầu.
Việc thay đổi kích thước pool khi runtime sử dụng `omnitron scale <app> <count> --process <pool>`
và không viết lại cấu trúc liên kết đã khai báo.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` chứa từ 1–16 kiểm tra có tên duy nhất. `intervalMs` (1–300 giây, mặc
định 5 giây) giới hạn việc tái sử dụng kết quả; `timeoutMs` (100 ms–10 giây, mặc
định 3 giây) giới hạn mỗi lần kiểm tra HTTP. Các probe HTTP khai báo `url`,
`expectedStatus` thành công tùy chọn, và `expect` tùy chọn với 1–16 trường vô
hướng JSON khớp chính xác. Một probe heartbeat cho mỗi ứng dụng kiểu cũ khai báo
`file` tương đối với `cwd` và `maxAgeMs` (1 giây–24 giờ). Kết hợp nhiều kiểm tra
nghiệp vụ vào báo cáo đó. Các ứng dụng bootstrap báo cáo công việc đã hoàn thành
thông qua `hooks.onHealthCheck`. Xem
[ví dụ về readiness và heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Trình theo dõi hệ thống tệp so sánh trọn vẹn từng phân đoạn đường dẫn: `['test']`
loại trừ thư mục test; `['test/**']` không phải là glob và không khớp với phân đoạn
nào. Các giá trị mặc định bao gồm `node_modules`, `dist`, `.git` và các thư mục
test. Thay đổi mã nguồn bootstrap sử dụng đồ thị import của trình biên dịch, bao
gồm cả các thư viện trong workspace. Xem
[hướng dẫn phát triển](./recipes.md) cho cả hai chế độ theo dõi.

Watch là một chính sách ở cấp ứng dụng trong cùng một owner dùng chung. Các bản
release đã cài đặt được loại trừ khỏi cả trình theo dõi lẫn quá trình biên dịch mã
nguồn, ngay cả khi các ứng dụng khác đang dùng chế độ phát triển. `releaseRoot` của
chúng đánh dấu ranh giới thực thi đã cài đặt; biên nhận khởi chạy và các kiểm tra
toàn vẹn vẫn xác thực các tệp của bản release đó. Không thêm `releaseRoot` vào một
mục mã nguồn để né tránh kiểm duyệt release.

`watch: false` tắt việc tự động build lại và khởi động lại cho một mục mã nguồn;
một lệnh khởi động lại tường minh vẫn biên dịch mã nguồn TypeScript hiện tại của nó.
Việc tắt watch sẽ chờ giải phóng trình theo dõi và hủy các lượt khởi động lại tự
động đang nằm trong hàng đợi. Việc bật lại nó sẽ đối soát các thay đổi được thực
hiện trong lúc watch bị tắt, mà không cần thêm thao tác chỉnh sửa nào khác.

Nếu một ứng dụng bị định nghĩa lại một cách tường minh trong khi một lượt khởi
động lại đang dừng ứng dụng đó, yêu cầu khởi động lại trước đó sẽ bị hủy, kể cả khi
định nghĩa lại giống hệt nhau. Ứng dụng vẫn ở trạng thái dừng với định nghĩa hiện
tại; hãy kiểm tra và khởi động nó một cách tường minh. Chỉ tắt watch toàn cục
sẽ cho phép một lượt khởi động lại đã được chấp nhận hoàn tất khi định nghĩa của
ứng dụng không thay đổi.

Việc dừng và tiếp tục một stack đã cài đặt vẫn giữ nguyên bản release đã xác minh
của nó độc lập với chính sách watch này. Các đảm bảo này yêu cầu một execution owner
đã được cập nhật; việc chỉ cập nhật controller không thể thay đổi trình theo dõi đã
được nạp sẵn trong một owner cũ hơn.

### `IStackConfig` {#istackconfig}

Một stack khoanh vùng một môi trường bên trong một dự án. Quá trình khởi động và
phục hồi tự động tiếp nhận độc lập các stack đang bật: sự sẵn có của Docker cục bộ
không chặn việc gắn kết từ xa hoặc các stack sử dụng hạ tầng bên ngoài. Lỗi cấp
phát vẫn gắn với stack bị ảnh hưởng, stack này sẽ thử lại với exponential backoff
riêng từ một đến mười lăm phút. Các stack đang chạy và suy giảm vẫn nằm dưới sự
giám sát của ứng dụng; quá trình phục hồi không khởi động lại toàn bộ chúng.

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
  release?:           StackReleaseRequirements;
}
```

| Trường | Tác động |
| ------ | -------- |
| `type` | `local` — một máy chủ; `remote` — một máy chủ từ xa; `cluster` — nhiều node |
| `infrastructureOwnership` | `stack` (mặc định) sở hữu việc cấp phát/migration; `controller` là cấp phát node được sinh ra không nắm quyền sở hữu; `external` sử dụng các dịch vụ hiện có được cấu hình tường minh |
| `managedOrigin` | Ràng buộc dự án/stack nguồn bắt buộc cho các cấp phát `controller`; không bao giờ tự suy luận từ basename của dự án |
| `watch` | Mặc định `true` cho các ứng dụng mã nguồn được quản lý; tắt tường minh khi cần thiết |
| `nodes` | Cho `remote`/`cluster`: danh sách các node thành viên `IStackNode` |
| `infrastructure` | Ghi đè theo từng stack đối với `infrastructure` của ecosystem |
| `settings` | Tiền tố container, độ lệch cổng (port offset), env, mức log |
| `apps` | `'all'` hoặc danh sách tường minh — những ứng dụng ecosystem nào chạy trong stack này |
| `portRange` | Tự động cấp phát cổng cho các dịch vụ của stack trong khoảng này |
| `serviceOverrides` | Ghi đè theo từng dịch vụ đối với hạ tầng đã khai báo (trỏ tới máy chủ bên ngoài, v.v.) |
| `release` | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff` | Con trỏ cài đặt release đã xác minh cục bộ tại bên nhận (không bao giờ được truyền qua RPC bàn giao) |

Các chế độ không nắm quyền sở hữu chỉ áp dụng cho các cấp phát ứng dụng cục bộ.
Chúng giữ lại các thiết lập kết nối ứng dụng tường minh, từ chối các khai báo hạ
tầng cấp stack và `serviceOverrides`, đồng thời bỏ qua các giá trị mặc định về hạ
tầng của ecosystem có thể thuộc về các stack khác. Việc phát hiện yêu cầu không
cấp quyền cho một node tạo các dịch vụ thay thế hoặc chạy migration của chúng. Xem
[quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership).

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

Mỗi node từ xa chạy một daemon omnitron riêng (thường ở vai trò
**slave**). Master daemon điều phối việc đồng bộ trạng thái thông qua
service `OmnitronSync`.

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

Các giá trị offset cổng cho phép bạn chạy song song stack `dev` và `staging`
trên cùng một host:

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

| Chiến lược      | Hành vi                                                                                  |
| --------------- | ---------------------------------------------------------------------------------------- |
| `one_for_one`   | Chỉ khởi động lại ứng dụng bị sập; các ứng dụng khác tiếp tục chạy                       |
| `one_for_all`   | Khởi động lại toàn bộ ứng dụng khi có một ứng dụng bị sập (khởi động lại stack nguyên tử) |
| `rest_for_one`  | Khởi động lại ứng dụng bị sập + mọi ứng dụng được khởi chạy sau nó (khắc phục dây chuyền) |

Mặc định: `one_for_one` / `5` lần khởi động lại / cửa sổ `60 000` ms /
exponential backoff `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Trường                    | Tác dụng                                                                               |
| ------------------------- | -------------------------------------------------------------------------------------- |
| `healthCheck.interval`    | Tần suất chạy kiểm tra sức khỏe (mặc định 15 giây)                                     |
| `healthCheck.timeout`     | Thời hạn chờ cho mỗi lần kiểm tra (mặc định 5 giây)                                    |
| `metrics.interval`        | Nhịp lấy mẫu (mặc định 5 giây)                                                         |
| `metrics.historyMaxAge`   | Thời gian lưu giữ lịch sử bền vững (mặc định `7d`); Titan xác thực khoảng thời gian này |
| `metrics.retention`       | Thiết lập số học cũ; không điều khiển kho lưu trữ bền vững                             |
| `alertSink`               | Đích gửi Netron tùy chọn `{ app, service, method, host? }` cho các cảnh báo từ daemon  |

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

`maxSize` và `maxFiles` giới hạn các **tệp** đã xoay vòng trên đĩa.
`databaseRetentionDays` giới hạn **bảng dữ liệu** — một kho lưu trữ khác với
cơ chế lỗi khác, và trước khi tùy chọn này tồn tại, bảng không có giới hạn nào cả:
host phát triển từng đạt tới 13 GB dữ liệu `logs`. Khoảng thời gian hai tuần đủ dài
để điều tra một sự cố từ cuối tuần và đủ ngắn để bảng này không còn chiếm dung lượng
lớn nhất trên đĩa.

Chính sách lưu giữ xóa các dòng dữ liệu; nó không thu nhỏ tệp. Postgres giữ lại
các trang đã giải phóng bên trong bảng và tái sử dụng chúng, vì vậy một bảng từng
lớn sẽ vẫn lớn trên đĩa — `doctor` báo cáo riêng tình trạng đó là `db.bloated`
và hướng dẫn bạn thu hồi dung lượng bằng `VACUUM FULL` hoặc `pg_repack`. Một bảng
`logs` lớn hơn nhiều so với số dòng dữ liệu còn sống có nghĩa là cơ chế retention
đang hoạt động và dung lượng đơn giản là chưa được trả lại.

Daemon sẽ **tắt** cơ chế retention khi khóa này vắng mặt trong cấu hình mà nó
nhận được — một giá trị mặc định chọn sai bên trong collector sẽ xóa mất lịch sử
mà không ai yêu cầu xóa. Các cấu hình được nạp theo cách thông thường mang giá trị
mặc định nêu trên; cấu hình dựng thủ công thì không.

Các cấu hình ghi đè theo từng ứng dụng nằm trong `IAppDefinition.observability.logging`
(xem `defineSystem` bên dưới).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Khi được cấu hình, Omnitron cấp phát một container gateway OpenResty/Lua
cho mỗi stack — reverse proxy, chế độ bảo trì (điều khiển từ Redis),
giới hạn tần suất, và PoW captcha trong tương lai.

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
| `processes`      | `IProcessEntry[]` — phải chứa ≥ 1                                                                                                   |    ✓     |
| `requires`       | `IAppRequirements` *(không còn khuyến nghị; hãy dùng `omnitronConfig.infrastructure` trong `config/default.json`)*                  |          |
| `auth`           | Cấu hình auth manager / JWT cấp ứng dụng                                                                                            |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — hạ tầng khai báo (database, redis, s3, các service tùy chỉnh)                                                 |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — trọng tâm của `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Mỗi mục trở thành đúng một tiến trình fork (hoặc một pool gồm N tiến trình fork khi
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
  hooks?:          /* same shape as IAppDefinition.hooks */;
  observability?:  { metrics?, logging? };
}
```

#### Topology — service mesh liên tiến trình {#topology--cross-process-service-mesh}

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
  từ tiến trình này và đăng ký một proxy trong ngữ cảnh Netron riêng
  của ứng dụng. Các pool sử dụng điều phối cân bằng tải; các singleton đi theo
  tiến trình con hiện tại của chúng.
- `access: [...]` — danh sách tên service Netron mà tiến trình này cần.
  Quá trình bootstrap tiêm các proxy vào DI dưới token
  `createToken('topology:{ServiceName}')`.

Tên service được phân giải trong phạm vi một lần khởi chạy ứng dụng. Các tên trùng nhau
trong một dự án hoặc stack khác là độc lập; các provider trùng lặp bên trong một ứng dụng
sẽ làm quá trình khởi động thất bại. Xem [cô lập service theo ứng dụng](./topology.md#application-service-isolation).

`access` khai báo các proxy anh em được tiêm vào. Các tiến trình trong một ứng dụng
dùng chung không gian tên service riêng của ứng dụng đó. Nó không tạo ra cơ chế cô lập
ở cấp hệ điều hành hay phân quyền theo từng phương thức giữa các tiến trình anh em đó.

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

Thiết lập `transports.http.port` hoặc `.websocket.port` để mở Netron
trên các giao thức đó từ chính tiến trình này.

#### Mở rộng quy mô (chế độ pool, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,
  targetCPU:       70,         // % per instance
  targetMemory:    80,         // % heap
  queueThreshold:  100,        // pending RPC calls before scale-up
  cooldownPeriod:  60_000,
}
```

Chiến lược `auto` sử dụng autoscaler của `titan-pm` — bộ điều phối
thêm / bớt worker dựa trên các ngưỡng mục tiêu. `fixed` giữ nguyên số lượng
`instances` đã khai báo bất kể tải.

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

`auth: false` tắt tường minh; bỏ qua sẽ kế thừa cấu hình auth của
ứng dụng.

### `OmnitronAppConfig` — hạ tầng khai báo (`config/default.json` cho từng ứng dụng) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Nằm trong `config/default.json` dưới khóa `omnitron` (không phải trong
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
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` không được đọc; mỗi ứng dụng đều nhận một database riêng trong container PostgreSQL dùng chung của stack) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` không được đọc; mọi ứng dụng dùng chung container Redis của stack với một chỉ số DB được cấp phát riêng) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — các container tùy chỉnh |

`services` bật các năng lực dùng chung mà daemon tự kết nối sẵn cho bạn thay vì
hạ tầng mà nó cấp phát:

| Cờ | Thứ được kết nối |
| ---- | ---------------- |
| `discovery` | Đăng ký ứng dụng với service discovery |
| `notifications` | Kết nối ứng dụng tới database Redis của notifications |
| `pricing` | Tiêm `pricingRedis` — host, port, password và **chỉ số database Redis riêng của ứng dụng pricing** — để ứng dụng này có thể đọc dữ liệu giá trực tiếp tại nguồn thay vì hỏi qua RPC |

`pricing` là tùy chọn đáng lưu ý: nó được thiết kế xuyên suốt giữa các ứng dụng,
chỉ số database do daemon cấp phát chứ không phải do bạn tự viết, và không có cơ chế
nào khác cấp cho một ứng dụng kết nối vào Redis của ứng dụng khác.

Omnitron đọc các cấu hình này, cấp phát hạ tầng còn thiếu và
tiêm các biến môi trường đã phân giải (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) vào ứng dụng lúc khởi động. Ứng dụng không bao giờ hardcode
địa chỉ hạ tầng.

→ Tài liệu tham khảo đầy đủ: [Hạ tầng](./infrastructure.md).

### Hook vòng đời {#lifecycle-hooks}

Các `hooks` cấp ứng dụng và cấp tiến trình có cùng cấu trúc:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Các hook cấp tiến trình ghi đè cấp ứng dụng. Dùng `beforeStart` cho
các kiểm tra tính hợp lệ của schema, `afterStart` để làm ấm cache,
`onHealthCheck` để đưa các kiểm tra tùy chỉnh lên health probe. Trả về
`checks` có tên kèm các giá trị `message` có thể hành động được: các trường tùy ý như `details`
không thuộc hợp đồng kiểm tra sức khỏe của tiến trình. Daemon bảo toàn tên check
và message cho cả CLI lẫn Console. Xem [khả năng sẵn sàng theo miền nghiệp vụ](./diagnostics.md#domain-readiness).

### Route tùy chỉnh {#custom-routes}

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

Các route tùy chỉnh đứng song song cùng các service được mở qua Netron trên
cùng một HTTP transport.

## Cấu hình daemon — `IDaemonConfig` (không phải cấu hình dự án) {#daemon-config--idaemonconfig-not-project-config}

Cấu hình riêng của daemon — đường dẫn, cổng, vai trò, cụm (cluster), secret, health-monitor — **không** nằm trong `omnitron.config.ts`. Các giá trị mặc định được tích hợp sẵn (xem [Daemon / giá trị mặc định cấu hình](./daemon.md#daemon-configuration)). Lưu trữ chính sách phiên bản được hỗ trợ trong `~/.omnitron/config.json` (hoặc `OMNITRON_HOME` đã chọn). Các cờ CLI và biến môi trường chỉ ghi đè những thiết lập mà chúng công khai một cách tường minh. Đây là các thiết lập lúc khởi động, không phải thay đổi trực tiếp khi đang chạy.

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
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Hai thiết lập bổ sung ở cấp độ phiên bản được lưu trong `SavedDaemonConfig` (`~/.omnitron/config.json`) thay vì trên chính `IDaemonConfig`: `webapp?: boolean` (có tự động khởi động máy chủ Console hay không) và `releaseStore?: ReleaseStoreConfig` (kho lưu trữ tạo phẩm tương thích S3 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`).

### Chính sách sao lưu cơ sở dữ liệu {#database-backup-policy}

Hợp nhất trường này vào `config.json` hiện có của daemon, giữ nguyên các thiết lập khác và quyền tệp riêng tư của nó:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Giá trị là một số nguyên dương tính bằng mili-giây, tối đa `86400000` (24 giờ). Nếu bỏ qua sẽ chọn mặc định 30 phút. Cùng một ngưỡng thời gian này áp dụng cho mỗi lần dump và khôi phục PostgreSQL cục bộ hoặc trên Docker, bao gồm các luồng dữ liệu (stream), quá trình nén và xuất bản tệp bền vững. Các giá trị không hợp lệ sẽ khiến quá trình khởi động bị từ chối trước khi RPC sao lưu và các lịch trình khả dụng. Việc truyền đối tượng S3 và các kho lưu trữ Tor không sử dụng thiết lập này.

Nạp chính sách đã thay đổi thông qua một lần khởi động lại có kế hoạch hoặc một quá trình [thay thế backend](./backend-handoff.md) đã được xem xét. Đọc `databaseTimeoutMs` đang có hiệu lực và lượt chạy theo lịch gần nhất bằng lệnh `omnitron backup schedules --json`. Thời hạn này bao gồm cả thời gian ghi một kho lưu trữ đang tăng kích thước. Khi hết hạn, thông tin chẩn đoán sẽ báo cáo giai đoạn và số byte của kho lưu trữ đã xử lý. Đối với bản dump gzip, số đếm này là số byte đã nén. PostgreSQL báo cáo riêng tiến độ truyền dữ liệu chưa nén. Hãy xác nhận rằng bộ nhớ lưu trữ có đủ dung lượng cho toàn bộ kho lưu trữ khi tăng ngưỡng thời gian. Các câu lệnh SQL đã áp dụng trước khi quá trình khôi phục hết hạn có thể vẫn tồn tại trong cơ sở dữ liệu. Xem [sao lưu và khôi phục](./cli.md#backups).

#### Loại trừ cơ sở dữ liệu cục bộ khỏi các bản dump theo lịch {#scheduled-database-exclusions}

Mã nguồn phiên bản 0.4.13 bổ sung `backups.scheduledDatabaseExclusions` vào `config.json` của daemon. Đặt giá trị này thành danh sách các mục tiêu `project/stack/database` chính xác. Một mục có tên `project/stack` sẽ bao phủ mọi cơ sở dữ liệu PostgreSQL trong stack đó trên máy chủ này. Ví dụ, một nhà phát triển có thể loại trừ một bộ nhớ đệm có thể tái tạo và một môi trường thử nghiệm tạm thời trong khi lịch trình hàng giờ hiện tại vẫn tiếp tục bảo vệ các cơ sở dữ liệu khác.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Một danh sách bị bỏ qua hoặc rỗng sẽ bao gồm mọi cơ sở dữ liệu đủ điều kiện. Daemon áp dụng chính sách này khi khởi động cho các lượt chạy theo lịch `all`, `full` và từng cơ sở dữ liệu riêng lẻ. Các bản sao lưu control-plane, trạng thái daemon và các tài nguyên khác vẫn giữ nguyên phạm vi thông thường. Sau khi khởi động lại hoặc thay thế backend đã được xem xét, `omnitron backup schedules --json` sẽ hiển thị các mục loại trừ đã nạp, các cơ sở dữ liệu có thể truy cập được mà chúng bao phủ và các mục loại trừ được ghi nhận bởi mỗi lượt chạy. Quá trình sao lưu và khôi phục thủ công vẫn sử dụng nguồn cơ sở dữ liệu đã ghi nhận. Cơ chế xoay vòng theo lịch giữ lại các kho lưu trữ thuộc về một cơ sở dữ liệu bị loại trừ. Nó cũng bảo toàn các kho lưu trữ cũ hơn khi nguồn đã ghi nhận của chúng có thể khớp với một mục loại trừ. Các cơ sở dữ liệu khác vẫn giữ cơ chế xoay vòng bình thường.

## Runtime DTO (trả về bởi RPC) {#runtime-dtos-returned-by-rpc}

Các cấu trúc này xuất hiện trong đầu ra JSON của `omnitron status` và trong dữ liệu ứng dụng web.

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
  workspace?: string;
  release?:   unknown;
  generation?: string;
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

Được định nghĩa trong `src/config/types.ts` — tham khảo tệp đó để xem cấu trúc trường chính xác. CLI và ứng dụng web tiêu thụ trực tiếp chúng thông qua `DaemonClient` có định kiểu.

## Kiểm tra hợp lệ {#validation}

`defineSystem()` kiểm tra hợp lệ đồng bộ khi nạp mô-đun:

| Kiểm tra | Ném ra lỗi |
| --------------------------------------------- | ----------------------------------------------- |
| `name` bị thiếu hoặc không phải chuỗi | `DefineSystemError` |
| `processes` rỗng | `DefineSystemError('At least one process must be defined')` |
| Tiến trình không có `name` | `DefineSystemError('Every process must have a name')` |
| Tiến trình không có `module` | `DefineSystemError('Process X must have a module path')` |
| Trùng tên tiến trình | `DefineSystemError('Duplicate process name X')` |
| Cổng HTTP không phải số nguyên từ 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| Cổng WebSocket không phải số nguyên từ 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `rateLimit` trên tiến trình không có cổng HTTP/WS hoặc chính sách không thể tuần tự hóa | `DefineSystemError` (`validateRateLimits`) |

Các cấu hình không hợp lệ sẽ thất bại tại `import('bootstrap.js')` — daemon hiển thị lỗi và đánh dấu ứng dụng ở trạng thái `errored`.

## Hành vi của loader {#loader-behaviour}

`loadEcosystemConfig(cwd)` trong `loader.ts` kiểm tra `omnitron.config.ts`, `omnitron.config.js` và `omnitron.config.mjs` **trực tiếp bên trong `cwd`** — nó không duyệt lên các thư mục cha. Khi chạy `omnitron up`, quá trình phân giải sẽ kiểm tra:

1. `--config <path>` được chỉ định tường minh.
2. `--project <name>` được chỉ định tường minh trong registry dự án.
3. Dự án đã đăng ký khớp với `cwd` (`omnitron.config.ts` nằm trực tiếp trong `cwd`).
4. Dự án đã đăng ký đầu tiên, sau đó là `loadEcosystemConfig(cwd)`.

Các stack do người dùng tự định nghĩa được lưu trong `omnitron.stacks.json` tại thư mục dự án sẽ được hợp nhất bên dưới các khai báo từ `omnitron.config.ts` (`config.stacks` được ưu tiên khi trùng tên). `@omnitron-dev/omnitron/config` cũng xuất ra `createOmnitronConfigSchema(z)` (trình xác thực Zod cho khối `omnitron` trong `config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`, `DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` và `DAEMON_SERVICE_ID`.

`cwd` trên `IEcosystemAppEntry` được tự động gán là thư mục chứa cấu hình đã khai báo ứng dụng — các đường dẫn tương đối bên trong mục khai báo ứng dụng sẽ phân giải theo thư mục gốc dự án, chứ không phải thư mục làm việc của daemon. Hiếm khi cần ghi đè thủ công.

## Bố cục khuyến nghị {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — tạo phẩm đã biên dịch
  - `ingest/`
- `infra/`
  - `nginx/` — cấu hình gateway (được tham chiếu bởi ecosystem.gateway)
- `package.json`
:::

## Các mẫu cần tránh (anti-pattern) {#anti-patterns}

- **Đưa secret vào `omnitron.config.ts`.** Tệp này được commit vào Git. Hãy dùng `omnitron secret set` và đọc thông qua `process.env` bên trong ứng dụng.
- **Trộn lẫn `bootstrap` và `script` trên cùng một ứng dụng.** Hãy chọn một: dùng `bootstrap` cho mã mới, chỉ dùng `script` cho các ứng dụng classic kế thừa.
- **Gán cứng số cổng giữa các stack.** Hãy dùng `portOffsets` để môi trường dev / staging có thể chạy song song trên cùng một máy chủ.
- **Đặt `instances > 1` mà không có `topology.expose`.** Các worker trong pool sẽ vô hình đối với các ứng dụng anh em nếu thiếu `expose`. Hãy thêm nó vào hoặc bỏ pool.
- **Đặt `critical: true` ở mọi nơi.** Khi đó bất kỳ sự cố sập nào cũng sẽ làm sập cả daemon. Chỉ dành `critical` cho ứng dụng duy nhất mà sự vắng mặt của nó thực sự làm mất hiệu lực toàn bộ bản triển khai.
- **Chỉnh sửa thủ công `config/default.json` để thêm hạ tầng** thay vì sử dụng `OmnitronAppConfig`. Lược đồ (schema) đã được kiểm tra hợp lệ — cách tiếp cận khai báo (declarative) là hướng đi đúng.

## Chính sách SSH tương tác {#interactive-ssh-policy}

`IDaemonConfig.terminal` chấp nhận `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` và `disconnectTimeoutMs` khi khởi tạo hoặc khởi chạy daemon theo chương trình (`DaemonStartOptions`). Nó không được đọc từ `omnitron.config.ts`. Xem [bảng chính sách SSH và các giá trị mặc định](./terminal.md#session-lifetime-and-limits).

## Xuất không gian làm việc tệp {#file-workspace-exports}

`files` trong `~/.omnitron/config.json` cấu hình quyền truy cập tệp của quản trị viên trên từng node; đây không phải là thiết lập hệ sinh thái dự án. Nếu bỏ qua, hệ thống tệp `/` sẽ được hiển thị trong phạm vi quyền hệ điều hành của daemon. Đặt `enabled: false` hoặc `roots: []` để tắt tính năng xuất tệp. Một mảng `roots` tường minh sẽ thay thế mặc định bằng các mục `{ id, label, path, readOnly? }`. Xem [Không gian làm việc tệp](./files.md#configure-access-per-node) để biết các ví dụ cấu hình và ranh giới bảo mật.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — những gì các cấu hình này điều khiển
- [Daemon](./daemon.md) — cấu hình riêng và vòng đời
- [Bộ điều phối (Orchestrator)](./orchestrator.md) — `defineSystem` trở thành gì khi khởi chạy
- [Hạ tầng](./infrastructure.md) — phân tích chuyên sâu `OmnitronAppConfig`
- [CLI](./cli.md) — các lệnh đọc cấu hình này
