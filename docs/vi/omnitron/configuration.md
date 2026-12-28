---
sidebar_position: 7
id: "vi/omnitron/configuration"
slug: "/vi/docs/omnitron/configuration"
title: "Cấu hình"
description: "Chi tiết mọi trường trong omnitron.config.ts, defineEcosystem(), defineSystem()."
locale: "vi"
canonicalId: "omnitron/configuration"
canonicalSha256: "6a0f66d625da390d"
---

# Cấu hình {#configuration}

Một kho lưu trữ (repository) tương ứng với một [dự án có nhiều stack](./projects.md). Sử dụng cấu hình gốc cho các định nghĩa ứng dụng dùng chung; các cấu hình bổ sung có thể đóng góp các stack được đặt tên mà không cần tạo thêm dự án mới.

Omnitron được điều khiển bởi hai tệp:

| Tệp | Mục đích | Import |
| ---- | ------- | ------- |
| `omnitron.config.ts` (thư mục gốc của repo) | **Ecosystem** — những ứng dụng nào tồn tại, các stack, hạ tầng | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (theo từng ứng dụng) | **System** — các tiến trình mà ứng dụng chạy | `defineSystem({ ... })` |

Ecosystem xuất dữ liệu hoặc một hàm factory dưới dạng `default`; bootstrap xuất định nghĩa system của nó. Trình nạp ecosystem kiểm tra thư mục dự án đã chọn theo thứ tự `omnitron.config.ts`, sau đó đến `.js`, rồi `.mjs`. Có thể chọn một tệp cụ thể bằng `loadEcosystemConfigFile`. Daemon sẽ đọc tệp bootstrap của từng ứng dụng khi khởi chạy.

Đã được xác minh dựa trên `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts,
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

Supervisor, phần giám sát và ghi nhật ký sẽ sử dụng giá trị mặc định khi các phần cấu hình của chúng bị lược bỏ.

### Hàm factory và đọc cấu hình mới {#factories-and-fresh-configuration-reads}

Một hàm factory bất đồng bộ có thể tách biệt đầu vào khi build khỏi các secret lúc chạy:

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

`runtime` là pha mặc định. Trình tạo bản phát hành thông thường truyền vào `release`; nó không cần phải đọc token trong ví dụ. Ứng dụng được chọn trong ví dụ vẫn phải khai báo một bootstrap, script hoặc tham chiếu release chính xác. Các đầu vào build và các bản đăng ký được import đều tham gia vào quá trình [phê duyệt nguồn](./releases.md).

Mỗi lần đọc sẽ thực thi tệp thực tế cùng toàn bộ đồ thị import gốc của nó trong một tiến trình mới tồn tại ngắn hạn. Việc thay đổi một import bắc cầu (transitive import) sẽ có hiệu lực ngay ở lần nạp lại tiếp theo; không có bộ nhớ đệm ESM hay CommonJS nào được giữ lại từ lần chọn trước. TypeScript, `import.meta.url`, `createRequire`, thư mục làm việc hiện hành và môi trường hiện tại vẫn giữ nguyên ý nghĩa thông thường. Các đường dẫn ứng dụng tương đối sau đó được neo vào thư mục chứa cấu hình; giá trị `cwd` tuyệt đối được chỉ định tường minh sẽ được giữ nguyên.

Hàm factory trả về các đối tượng khai báo thuần túy, mảng và các giá trị nguyên thủy hữu hạn. Các giá trị `undefined` tùy chọn được bảo toàn. Các hàm bên trong kết quả, accessor, thể hiện của lớp, tham chiếu vòng, symbol và giá trị bigint sẽ bị từ chối thay vì bị âm thầm loại bỏ hoặc ép kiểu. Hãy đặt các lifecycle hook thực thi được vào `defineSystem`, không đặt trong kết quả của ecosystem. Một hàm factory không được khởi chạy các dịch vụ hay dựa vào việc thay đổi `process.env` của controller: tiến trình của nó sẽ thoát sau khi đọc xong. Cấu hình vẫn là mã thực thi đáng tin cậy có quyền truy cập hệ thống tệp và mạng; cơ chế cô lập này kiểm soát tính tươi mới và vòng đời, không phải quyền hạn.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` mặc định là 60 giây và chấp nhận giá trị dương lên đến mười phút. Việc đọc định nghĩa và đọc ecosystem sử dụng cùng một vòng đời tiến trình con: bên gọi chờ kết quả và tiến trình thoát, quá thời hạn sẽ kết thúc trình đọc, và việc ngắt kết nối từ tiến trình cha sẽ chấm dứt thao tác đọc bất đồng bộ đang chờ. Đầu ra ở trạng thái riêng tư và giới hạn ở mức 1 MiB; dữ liệu trả về giới hạn ở mức 16 MiB. Các lỗi giữ lại lý do và nguyên nhân có giới hạn kích thước và đã được che thông tin xác thực. Đầu ra khi import không làm nhiễu dữ liệu JSON của CLI.

### Các trường cấp cao nhất — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Trường | Kiểu | Bắt buộc | Mặc định |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project` | `string` | | — |
| `apps` | `IEcosystemAppEntry[]` | ✓ | — |
| `stacks` | `Record<StackName, IStackConfig>` | | — |
| `infrastructure` | `InfrastructureConfig` | | — |
| `gateway` | `{ port?, configDir?, image? }` | | port `8080`, image `openresty/openresty:alpine` |
| `supervision` | `{ strategy, maxRestarts, window, backoff }` | ✓ | one_for_one / 5 / 60 000 ms / expo |
| `monitoring` | `{ healthCheck, metrics }` | ✓ | 15 giây / 5 giây |
| `logging` | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` | ✓ | info / 50 MB / 10 / true / 14 ngày |

`StackName` là `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Mỗi mục trong `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   { project: string; stack?: string; app?: string }; // imported producer release reference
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
| --------------- | ------------------------------------------------------------------------- |
| `name` | ID ứng dụng duy nhất — được sử dụng bởi mọi lệnh CLI |
| `bootstrap` | Đường dẫn bootstrap dạng mã nguồn hoặc đã biên dịch, tương đối theo `cwd` hoặc tuyệt đối |
| `script` | Đường dẫn tới tệp `main.ts` kiểu cổ điển (các ứng dụng đơn tiến trình cũ) |
| `enabled` | `false` để bỏ qua trong quá trình `startAll` |
| `critical` | Gặp sự cố vượt quá `maxRestarts` sẽ làm sập **daemon** |
| `dependsOn` | Chờ cho đến khi các ứng dụng này báo cáo khỏe mạnh trước khi khởi chạy ứng dụng hiện tại |
| `env` | Biến môi trường cấp ứng dụng được hợp nhất đè lên biến môi trường của tiến trình |
| `cwd` | Thư mục gốc cho các đường dẫn tương đối; tự động gắn theo thư mục chứa cấu hình |
| `restartPolicy` | Ghi đè `supervision` của ecosystem theo từng ứng dụng (bao gồm `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom` | Import một artifact release đã xác minh từ một dự án/stack sản xuất khác đã đăng ký |
| `startupTimeout` | Số mili-giây tối đa cho bắt tay sẵn sàng trước khi bị coi là thất bại |
| `watch` | Theo dõi tệp ở chế độ dev: chuỗi = thư mục; cấu hình đầy đủ; hoặc `false` |

Một mục ecosystem mô tả một ứng dụng. Hãy khai báo số lượng bản sao trên từng mục tiến trình riêng lẻ trong `defineSystem` bằng `processes[].instances`; một mục `script` kiểu cổ điển sẽ khởi chạy một tiến trình. Không có tùy chọn ghi đè `instances` ở cấp toàn ứng dụng. Hệ số nhân khác 1 trong cấu hình hiện có sẽ bị từ chối trước khi thực hiện thay đổi vòng đời thay vì âm thầm khởi chạy ít tiến trình hơn số lượng yêu cầu. Việc thay đổi kích thước pool lúc chạy sử dụng `omnitron scale <app> <count> --process <pool>` và không ghi đè lại cấu trúc liên kết đã khai báo.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` chứa từ 1–16 phép kiểm tra được đặt tên duy nhất. `intervalMs` (1–300 giây, mặc định 5 giây) giới hạn thời gian tái sử dụng kết quả; `timeoutMs` (100 ms–10 giây, mặc định 3 giây) giới hạn mỗi lần kiểm tra HTTP. Các probe HTTP khai báo `url`, tùy chọn mã trạng thái thành công `expectedStatus`, và tùy chọn `expect` với 1–16 trường vô hướng JSON khớp chính xác. Mỗi ứng dụng kiểu cổ điển có một heartbeat probe khai báo `file` tương đối theo `cwd` và `maxAgeMs` (1 giây–24 giờ). Hãy kết hợp nhiều phép kiểm tra nghiệp vụ vào báo cáo đó. Các ứng dụng bootstrap báo cáo công việc đã hoàn thành thông qua `hooks.onHealthCheck`. Xem [các ví dụ về readiness và heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Trình theo dõi hệ thống tệp so sánh theo toàn bộ phân đoạn đường dẫn: `['test']` loại trừ thư mục test; `['test/**']` không phải là biểu thức glob và sẽ không khớp với phân đoạn nào. Các giá trị mặc định bao gồm `node_modules`, `dist`, `.git` và các thư mục kiểm thử. Thay đổi mã nguồn bootstrap sử dụng đồ thị import của trình biên dịch, bao gồm cả các thư viện trong workspace. Xem [công thức phát triển](./recipes.md) để biết cả hai chế độ theo dõi.

Watch là chính sách ở cấp ứng dụng nằm trong một trình sở hữu dùng chung. Các bản phát hành đã cài đặt bị loại trừ khỏi cả trình theo dõi lẫn quá trình biên dịch mã nguồn, ngay cả khi các ứng dụng khác đang dùng chế độ phát triển. `releaseRoot` của chúng đánh dấu ranh giới thực thi đã cài đặt; biên nhận khởi chạy và kiểm tra tính toàn vẹn vẫn xác thực các tệp của nó. Không thêm `releaseRoot` vào một mục mã nguồn để vượt qua bước phê duyệt phát hành.

`watch: false` ngăn việc tự động biên dịch lại và khởi động lại đối với một mục mã nguồn; việc khởi động lại tường minh vẫn sẽ biên dịch mã nguồn TypeScript hiện tại của nó. Tắt watch sẽ chờ giải phóng trình theo dõi và hủy các lượt khởi động lại tự động đang nằm trong hàng đợi. Bật lại watch sẽ đồng bộ các thay đổi đã thực hiện trong lúc bị tắt mà không cần phải chỉnh sửa thêm lần nữa.

Nếu một ứng dụng được định nghĩa lại một cách tường minh trong khi quá trình khởi động lại đang dừng nó, yêu cầu khởi động lại trước đó sẽ bị hủy, kể cả khi định nghĩa lại giống hệt nhau. Ứng dụng vẫn ở trạng thái dừng với định nghĩa hiện tại; hãy kiểm tra và khởi chạy nó một cách tường minh. Chỉ tắt watch toàn cục sẽ cho phép một lượt khởi động lại đã được chấp nhận trước đó hoàn tất khi định nghĩa của ứng dụng không thay đổi.

Việc dừng và tiếp tục một stack đã cài đặt vẫn giữ nguyên bản phát hành đã xác minh của nó một cách độc lập với chính sách watch này. Những đảm bảo này đòi hỏi một execution owner đã được cập nhật; chỉ cập nhật controller sẽ không thể thay đổi trình theo dõi đã được nạp trong một owner cũ hơn.

### `IStackConfig` {#istackconfig}

Một stack giới hạn phạm vi cho một môi trường bên trong một dự án. Quá trình khởi động và tự động khôi phục chấp nhận các stack đã bật một cách độc lập: tính khả dụng của Docker cục bộ không cản trở việc gắn kết từ xa hoặc các stack sử dụng hạ tầng bên ngoài. Các lỗi cấp phát vẫn gắn với stack bị ảnh hưởng, và stack này sẽ thử lại với khoảng lùi theo hàm mũ riêng từ một đến mười lăm phút. Các stack đang chạy và đang suy giảm tiếp tục nằm dưới sự giám sát ở cấp ứng dụng; quá trình khôi phục sẽ không khởi động lại toàn bộ chúng.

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

| Trường | Tác dụng |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type` | `local` — một máy chủ; `remote` — một máy chủ từ xa; `cluster` — đa nút |
| `infrastructureOwnership` | `stack` (mặc định) sở hữu việc cấp phát/di trú dữ liệu; `controller` là cấp phát nút không sở hữu được sinh tự động; `external` sử dụng các dịch vụ hiện có được cấu hình tường minh |
| `managedOrigin` | Ràng buộc dự án/stack nguồn bắt buộc cho các cấp phát `controller`; không bao giờ được suy luận từ tên cơ sở của dự án |
| `watch` | Mặc định là `true` đối với các ứng dụng mã nguồn được quản lý; tắt một cách tường minh khi cần thiết |
| `nodes` | Đối với `remote`/`cluster`: danh sách các thành phần tham gia `IStackNode` |
| `infrastructure` | Ghi đè `infrastructure` của ecosystem theo từng stack |
| `settings` | Tiền tố container, độ lệch cổng, env, mức độ ghi nhật ký |
| `apps` | `'all'` hoặc danh sách tường minh — những ứng dụng ecosystem nào chạy trong stack này |
| `portRange` | Tự động cấp phát cổng cho các dịch vụ của stack trong khoảng này |
| `serviceOverrides` | Ghi đè từng dịch vụ đối với hạ tầng đã khai báo (trỏ tới máy chủ bên ngoài, v.v.) |
| `release` | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote` |
| `installedHandoff` | Con trỏ cài đặt bản phát hành đã xác minh cục bộ tại bên nhận (không bao giờ được truyền qua handoff RPC) |

Các chế độ không sở hữu chỉ áp dụng cho các cấp phát ứng dụng cục bộ. Chúng giữ nguyên cấu hình kết nối ứng dụng tường minh, từ chối các khai báo hạ tầng cấp stack và `serviceOverrides`, đồng thời bỏ qua các mặc định hạ tầng của ecosystem có thể thuộc về các stack khác. Việc phát hiện yêu cầu không cấp quyền cho một nút tạo các dịch vụ thay thế hay chạy migration của chúng. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership).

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

Mỗi node từ xa chạy daemon omnitron riêng (thường dưới dạng
**slave**). Master daemon điều phối quá trình sao chép trạng thái thông qua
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

Độ lệch cổng (port offset) cho phép bạn chạy các stack `dev` và `staging` song song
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
| `one_for_all`   | Khởi động lại tất cả ứng dụng khi một ứng dụng bị sập (khởi động lại stack nguyên tử)    |
| `rest_for_one`  | Khởi động lại ứng dụng bị sập + mọi ứng dụng được khởi động sau nó (khắc phục dây chuyền) |

Mặc định: `one_for_one` / `5` lần khởi động lại / cửa sổ `60 000` ms /
exponential backoff `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| Trường                    | Tác dụng                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| `healthCheck.interval`    | Tần suất chạy probe (mặc định 15 giây)                                                      |
| `healthCheck.timeout`     | Thời hạn cho mỗi probe (mặc định 5 giây)                                                    |
| `metrics.interval`        | Nhịp lấy mẫu (mặc định 5 giây)                                                              |
| `metrics.historyMaxAge`   | Thời gian lưu trữ lịch sử bền vững (mặc định `7d`); Titan kiểm tra tính hợp lệ của khoảng thời gian |
| `metrics.retention`       | Thiết lập số cũ (legacy); không điều khiển kho lưu trữ bền vững                             |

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

`maxSize` và `maxFiles` giới hạn các **tệp** đã xoay vòng (rotated) trên đĩa.
`databaseRetentionDays` giới hạn **bảng** — một kho lưu trữ khác với
kiểu lỗi khác, và trước khi tùy chọn này tồn tại, bảng không hề có giới hạn nào:
host phát triển đã đạt tới 13 GB dữ liệu `logs`. Hai tuần là khoảng thời gian đủ dài
để điều tra một sự cố từ cuối tuần và đủ ngắn để bảng không còn
là thành phần chiếm dung lượng lớn nhất trên đĩa.

Chính sách lưu giữ (retention) chỉ xóa các dòng dữ liệu; nó không thu nhỏ tệp. Postgres giữ lại các trang
đã giải phóng bên trong bảng và tái sử dụng chúng, vì vậy một bảng từng có kích thước lớn sẽ vẫn
giữ nguyên dung lượng lớn trên đĩa — `doctor` báo cáo riêng tình trạng đó là `db.bloated` và hướng dẫn bạn
thu hồi dung lượng bằng `VACUUM FULL` hoặc `pg_repack`. Một bảng `logs` lớn hơn nhiều so với
số dòng đang hoạt động đồng nghĩa với việc cơ chế lưu giữ đang chạy đúng và dung lượng đơn giản là chưa được trả về hệ điều hành.

Daemon sẽ **tắt** cơ chế lưu giữ khi khóa này vắng mặt trong cấu hình mà nó
nhận được — một giá trị mặc định chọn sai bên trong collector sẽ xóa mất lịch sử mà
không ai yêu cầu xóa. Các cấu hình được nạp theo cách thông thường đều mang giá trị mặc định
như trên; cấu hình tự lắp ghép thủ công thì không.

Các thiết lập ghi đè theo từng ứng dụng nằm trong `IAppDefinition.observability.logging`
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
cho mỗi stack — đóng vai trò reverse proxy, chế độ bảo trì (điều khiển
từ Redis), giới hạn tần suất (rate limiting) và PoW captcha trong tương lai.

## `defineSystem(definition)` — `bootstrap.ts` theo từng ứng dụng {#definesystemdefinition--per-app-bootstrapts}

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
| `requires`       | `IAppRequirements` *(đã lỗi thời; hãy dùng `omnitronConfig.infrastructure` trong `config/default.json`)*                            |          |
| `auth`           | Trình quản lý xác thực / cấu hình JWT cấp ứng dụng                                                                                  |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — hạ tầng khai báo (database, redis, s3, custom services)                                                      |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — cốt lõi của `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Mỗi mục sẽ trở thành đúng một tiến trình fork (hoặc một pool gồm N tiến trình fork khi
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
  startupTimeout?: number;     // default 30_000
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
  của ứng dụng. Các pool sử dụng điều phối cân bằng tải; các singleton theo sát
  tiến trình con hiện tại của chúng.
- `access: [...]` — danh sách tên các service Netron mà tiến trình này
  cần. Bootstrap sẽ tiêm (inject) các proxy vào DI dưới
  `createToken('topology:{ServiceName}')`.

Tên service được phân giải trong phạm vi một lần khởi chạy ứng dụng. Các tên giống nhau ở một
dự án hoặc stack khác là hoàn toàn độc lập; các provider trùng lặp bên trong cùng một ứng dụng sẽ làm
quá trình khởi động thất bại. Xem [cô lập service của ứng dụng](./topology.md#application-service-isolation).

`access` khai báo các proxy anh em (sibling) được tiêm vào. Các tiến trình trong cùng một ứng dụng dùng chung
namespace service riêng của ứng dụng đó. Nó không tạo ra cơ chế cô lập ở cấp hệ điều hành hay phân quyền theo từng phương thức
giữa các tiến trình anh em đó.

#### Các transport {#transports}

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
trên các giao thức đó từ chính tiến trình cụ thể này.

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

Chiến lược `auto` sử dụng autoscaler của `titan-pm` — trình điều phối
thêm / bớt worker dựa trên các ngưỡng mục tiêu. `fixed` giữ nguyên
số lượng `instances` đã khai báo bất kể tải thực tế.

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

`auth: false` tắt một cách tường minh; nếu bỏ qua, tiến trình sẽ kế thừa cấu hình xác thực
của ứng dụng.

### `OmnitronAppConfig` — hạ tầng khai báo (`config/default.json` theo từng ứng dụng) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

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

| Trường            | Kiểu                                                                                                                                                  |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` không được đọc; mỗi ứng dụng có database riêng trong container PostgreSQL dùng chung của stack) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` không được đọc; mỗi ứng dụng dùng chung container Redis của stack với một chỉ số DB được cấp phát) |
| `s3`              | `boolean \| { bucket?, quota? }`                                                                                                                      |
| `services`        | `{ discovery?, notifications?, pricing? }`                                                                                                            |
| `infrastructure`  | `Record<string, IServiceRequirement>` — các container tùy chỉnh                                                                                       |

`services` bật các năng lực dùng chung mà daemon tự đấu nối sẵn cho bạn thay vì
hạ tầng do daemon tự cấp phát:

| Cờ | Thành phần được đấu nối |
| ---- | ------------- |
| `discovery` | Đăng ký ứng dụng với service discovery |
| `notifications` | Kết nối ứng dụng tới cơ sở dữ liệu Redis dành cho thông báo (notifications) |
| `pricing` | Tiêm `pricingRedis` — bao gồm host, port, password và **chỉ số cơ sở dữ liệu Redis riêng của ứng dụng pricing** — để ứng dụng này có thể đọc dữ liệu giá trực tiếp tại nguồn thay vì hỏi qua RPC |

`pricing` là tùy chọn đáng lưu ý: nó được thiết kế xuyên suốt giữa các ứng dụng,
chỉ số cơ sở dữ liệu do daemon cấp phát chứ không phải do bạn tự viết, và
không có tùy chọn nào khác cấp cho một ứng dụng quyền kết nối vào Redis của ứng dụng khác.

Omnitron đọc các cấu hình này, cấp phát hạ tầng còn thiếu và
tiêm các biến môi trường đã phân giải (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) vào ứng dụng khi khởi động. Ứng dụng không bao giờ phải ghi cứng (hardcode)
địa chỉ hạ tầng.

→ Tài liệu tham khảo đầy đủ: [Hạ tầng](./infrastructure.md).

### Các lifecycle hook {#lifecycle-hooks}

`hooks` ở cấp ứng dụng và cấp tiến trình có cùng cấu trúc:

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

Các hook ở cấp tiến trình sẽ ghi đè lên cấp ứng dụng. Hãy dùng `beforeStart` cho
các kiểm tra tính hợp lệ của schema, `afterStart` để làm ấm cache,
`onHealthCheck` để đưa các kiểm tra tùy chỉnh ra cho health probe. Hãy trả về các `checks`
có đặt tên cùng các giá trị `message` mang tính hành động cụ thể: các trường tùy ý như `details`
không thuộc hợp đồng sức khỏe tiến trình (process health contract). Daemon bảo toàn tên kiểm tra
và thông điệp cho cả CLI lẫn Console. Xem [mức độ sẵn sàng của domain](./diagnostics.md#domain-readiness).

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

Các route tùy chỉnh hoạt động song song cùng các service được mở qua Netron trên
cùng một HTTP transport.

## Cấu hình daemon — `IDaemonConfig` (không phải project-config) {#daemon-config--idaemonconfig-not-project-config}

Cấu hình riêng của daemon — đường dẫn, cổng, vai trò, cluster, secret, health-monitor — **không** nằm trong `omnitron.config.ts`. Các giá trị mặc định được tích hợp sẵn (xem [Daemon / giá trị mặc định cấu hình](./daemon.md#daemon-configuration)). Hãy lưu trữ chính sách instance được hỗ trợ trong `~/.omnitron/config.json` (hoặc `OMNITRON_HOME` đã chọn). Các cờ CLI và biến môi trường chỉ ghi đè những thiết lập mà chúng công khai rõ ràng. Đây là các thiết lập lúc khởi động, không phải các thay đổi trực tiếp khi đang chạy.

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
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  ownerRecovery?: { authorityFile?: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseStore?:     { root?: string; retention?: { keepPerStack?: number; maxAgeDays?: number } };
  releaseBuildConcurrency?: number;
  executionHost?:    { mode?: 'coupled' | 'resident'; socketPath?: string };
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  webapp?:           { enabled?: boolean; distDir?: string };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

### Chính sách sao lưu cơ sở dữ liệu {#database-backup-policy}

Hợp nhất trường này vào `config.json` hiện có của daemon, đồng thời giữ nguyên các thiết lập khác và quyền truy cập tệp riêng tư của nó:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Giá trị là một số nguyên dương tính bằng mili giây, tối đa `86400000` (24 giờ). Nếu bỏ qua sẽ chọn 30 phút. Cùng một ngưỡng thời gian này áp dụng cho mỗi lần dump và khôi phục PostgreSQL cục bộ hoặc Docker, bao gồm các luồng dữ liệu, nén và xuất bản tệp bền vững. Các giá trị không hợp lệ sẽ từ chối khởi động trước khi RPC sao lưu và các lịch trình khả dụng. Việc truyền tải đối tượng S3 và kho lưu trữ Tor không sử dụng thiết lập này.

Nạp chính sách đã thay đổi thông qua một lần khởi động lại có kế hoạch hoặc một quy trình [thay thế backend](./backend-handoff.md) đã được rà soát. Đọc `databaseTimeoutMs` hiệu lực và lượt chạy theo lịch trình gần nhất bằng `omnitron backup schedules --json`. Thời hạn này bao gồm cả thời gian ghi một tệp lưu trữ đang tăng kích thước. Khi hết hạn, thông tin chẩn đoán sẽ báo cáo giai đoạn và số byte lưu trữ đã xử lý. Đối với dump gzip, số đếm này là số byte đã nén. PostgreSQL báo cáo tiến trình truyền tải chưa nén riêng biệt. Hãy xác nhận bộ nhớ lưu trữ có đủ dung lượng cho toàn bộ tệp lưu trữ khi tăng ngưỡng thời gian. SQL đã áp dụng trước khi quá trình khôi phục hết hạn có thể vẫn tồn tại trong cơ sở dữ liệu. Xem [sao lưu và khôi phục](./cli.md#backups).

#### Loại trừ cơ sở dữ liệu cục bộ khỏi các lần dump theo lịch trình {#scheduled-database-exclusions}

Mã nguồn 0.4.13 bổ sung `backups.scheduledDatabaseExclusions` vào `config.json` của daemon. Đặt trường này thành danh sách các mục tiêu `project/stack/database` chính xác. Một mục đặt tên `project/stack` sẽ bao phủ mọi cơ sở dữ liệu PostgreSQL trong stack đó trên máy chủ này. Ví dụ, nhà phát triển có thể loại trừ một bộ nhớ đệm có thể tái tạo và một môi trường nháp trong khi lịch trình hàng giờ hiện có vẫn tiếp tục bảo vệ các cơ sở dữ liệu khác.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Một danh sách bị bỏ qua hoặc rỗng sẽ bao gồm mọi cơ sở dữ liệu đủ điều kiện. Daemon áp dụng chính sách này khi khởi động cho các lượt chạy theo lịch trình `all`, `full` và đơn cơ sở dữ liệu. Bản sao lưu control-plane, daemon-state và các tài nguyên khác vẫn giữ nguyên phạm vi thông thường. Sau khi khởi động lại đã được rà soát hoặc thay thế backend, `omnitron backup schedules --json` sẽ hiển thị các mục loại trừ đã nạp, các cơ sở dữ liệu có thể tiếp cận mà chúng bao phủ và các mục loại trừ được ghi nhận bởi mỗi lượt chạy. Sao lưu và khôi phục thủ công vẫn sử dụng nguồn gốc cơ sở dữ liệu đã ghi nhận. Quá trình xoay vòng theo lịch trình sẽ giữ lại các tệp lưu trữ thuộc về một cơ sở dữ liệu bị loại trừ. Nó cũng bảo toàn các tệp lưu trữ cũ hơn khi nguồn gốc đã ghi nhận của chúng có thể khớp với một mục loại trừ. Các cơ sở dữ liệu khác vẫn giữ nguyên quy trình xoay vòng thông thường.

## Các DTO runtime (được trả về bởi RPC) {#runtime-dtos-returned-by-rpc}

Các cấu trúc này xuất hiện trong đầu ra JSON của `omnitron status` và trong dữ liệu của webapp.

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
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Được định nghĩa trong `src/config/types.ts` — tham khảo tệp đó để biết cấu trúc trường chính xác. CLI và webapp tiêu thụ chúng trực tiếp thông qua `DaemonClient` có kiểu định sẵn.

## Kiểm tra hợp lệ {#validation}

`defineSystem()` kiểm tra tính hợp lệ một cách đồng bộ khi nạp module:

| Kiểm tra                                      | Ném ra                                          |
| --------------------------------------------- | ----------------------------------------------- |
| Thiếu `name` hoặc không phải chuỗi            | `DefineSystemError`                             |
| `processes` rỗng                              | `DefineSystemError('At least one process must be defined')` |
| Tiến trình không có `name`                    | `DefineSystemError('Every process must have a name')` |
| Tiến trình không có `module`                  | `DefineSystemError('Process X must have a module path')` |
| Tên tiến trình trùng lặp                      | `DefineSystemError('Duplicate process name X')` |
| Cổng HTTP không phải số nguyên 1–65535        | `DefineSystemError('Process X has invalid HTTP port N')` |
| Cổng WebSocket không phải số nguyên 1–65535   | `DefineSystemError('Process X has invalid WebSocket port N')` |

Các cấu hình không hợp lệ sẽ thất bại tại `import('bootstrap.js')` — daemon hiển thị lỗi và đánh dấu ứng dụng ở trạng thái `errored`.

## Hành vi của trình nạp {#loader-behaviour}

`loader.ts` tự động phát hiện `omnitron.config.ts` từ thư mục làm việc hiện tại (CWD) ngược lên trên khi CLI chạy. Thứ tự phân giải:

1. Tham số `--config <path>` tường minh trên `omnitron up`.
2. `omnitron.config.ts` trong CWD.
3. `omnitron.config.ts` khi duyệt ngược qua các thư mục cha lên tới gốc hệ thống tệp.

`cwd` trên `IEcosystemAppEntry` được tự động gán thành thư mục của cấu hình đã khai báo ứng dụng — các đường dẫn tương đối bên trong mục ứng dụng được phân giải theo thư mục gốc dự án, không phải thư mục làm việc của daemon. Hiếm khi cần ghi đè thủ công.

## Bố cục được khuyến nghị {#recommended-layout}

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
  - `nginx/` — các cấu hình gateway (được tham chiếu bởi ecosystem.gateway)
- `package.json`
:::

## Các mẫu phản thiết kế (anti-pattern) {#anti-patterns}

- **Đặt secret vào `omnitron.config.ts`.** Tệp này được commit vào mã nguồn. Hãy dùng `omnitron secret set` và đọc qua `process.env` bên trong ứng dụng.
- **Trộn lẫn `bootstrap` và `script` trên cùng một ứng dụng.** Hãy chọn một: `bootstrap` cho mã nguồn mới, `script` chỉ dành cho các ứng dụng classic cũ.
- **Gán cứng số cổng giữa các stack.** Hãy sử dụng `portOffsets` để dev / staging có thể cùng tồn tại trên một máy chủ.
- **`instances > 1` mà không có `topology.expose`.** Các worker trong pool sẽ vô hình đối với các thành phần ngang hàng nếu thiếu `expose`. Hãy thêm nó hoặc bỏ pool.
- **Đặt `critical: true` ở khắp mọi nơi.** Khi đó bất kỳ sự cố sập nào cũng sẽ kéo daemon sập theo. Chỉ dành `critical` cho ứng dụng duy nhất mà sự vắng mặt của nó thực sự làm vô hiệu hóa bản triển khai.
- **Chỉnh sửa thủ công `config/default.json` để thêm hạ tầng** thay vì sử dụng `OmnitronAppConfig`. Lược đồ (schema) luôn được kiểm tra hợp lệ — cách tiếp cận khai báo mới là hướng đi đúng.

## Chính sách SSH tương tác {#interactive-ssh-policy}

`IDaemonConfig.terminal` chấp nhận `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` và `disconnectTimeoutMs` khi khởi tạo hoặc khởi chạy daemon theo chương trình (`DaemonStartOptions`). Trường này không được đọc từ `omnitron.config.ts`. Xem [bảng chính sách SSH và các giá trị mặc định](./terminal.md#session-lifetime-and-limits).


## Xuất không gian làm việc tệp {#file-workspace-exports}

`files` trong `~/.omnitron/config.json` cấu hình quyền truy cập tệp của quản trị viên trên từng node; đây không phải là thiết lập hệ sinh thái dự án. Việc bỏ qua sẽ phơi bày hệ thống tệp `/` trong phạm vi quyền hệ điều hành của daemon. Đặt `enabled: false` hoặc `roots: []` để tắt việc xuất. Một mảng `roots` tường minh sẽ thay thế giá trị mặc định bằng các mục `{ id, label, path, readOnly? }`. Xem [Không gian làm việc tệp](./files.md#configure-access-per-node) để biết các ví dụ cấu hình và ranh giới.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — những gì các cấu hình này điều phối
- [Daemon](./daemon.md) — cấu hình riêng và vòng đời
- [Orchestrator](./orchestrator.md) — những gì `defineSystem` trở thành khi khởi chạy
- [Hạ tầng](./infrastructure.md) — tìm hiểu chuyên sâu về `OmnitronAppConfig`
- [CLI](./cli.md) — các lệnh đọc cấu hình này
