---
sidebar_position: 7
id: "vi/omnitron/configuration"
slug: "/vi/docs/omnitron/configuration"
title: "Cấu hình"
description: "Chi tiết từng trường của omnitron.config.ts, defineEcosystem(), defineSystem()."
locale: "vi"
canonicalId: "omnitron/configuration"
canonicalSha256: "d550fb0ea68e9e97"
---

# Cấu hình {#configuration}

Một repository tương ứng với một [project có nhiều stack](./projects.md). Hãy sử dụng cấu hình gốc cho các định nghĩa ứng dụng dùng chung; các cấu hình bổ sung có thể đóng góp thêm các stack được đặt tên mà không cần tạo thêm project mới.

Omnitron được điều khiển bởi hai tệp:

| Tệp | Mục đích | Import |
| ---- | ------- | ------- |
| `omnitron.config.ts` (gốc repo) | **Ecosystem** — danh sách ứng dụng, các stack, hạ tầng | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (theo từng app) | **System** — các tiến trình mà ứng dụng chạy | `defineSystem({ ... })` |

Ecosystem xuất ra dữ liệu hoặc một factory dưới dạng `default`; bootstrap xuất ra định nghĩa hệ thống của nó. Trình nạp ecosystem sẽ kiểm tra thư mục project đã chọn để tìm `omnitron.config.ts`, sau đó đến `.js`, rồi `.mjs`. Có thể chỉ định một tệp cụ thể thông qua `loadEcosystemConfigFile`. Daemon sẽ đọc bootstrap của từng ứng dụng khi khởi chạy.

Đã được kiểm chứng đối chiếu với `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts, defaults.ts).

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

Supervisor, giám sát (monitoring) và ghi log (logging) sẽ sử dụng các giá trị mặc định khi phần cấu hình tương ứng bị lược bỏ.

### Factory và các lần đọc cấu hình mới {#factories-and-fresh-configuration-reads}

Một async factory có thể tách biệt các đầu vào build khỏi các secret lúc runtime:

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

`runtime` là phase mặc định. Trình build release thông thường cung cấp `release`; nó không cần phải đọc token trong ví dụ trên. Ứng dụng được chọn trong ví dụ vẫn phải khai báo một bootstrap, script hoặc tham chiếu release chính xác. Các đầu vào build và những đăng ký được import đều tham gia vào quá trình [chấp nhận nguồn (source admission)](./releases.md).

Mỗi lần đọc sẽ đánh giá tệp thực tế cùng toàn bộ đồ thị import gốc của nó trong một tiến trình mới có vòng đời ngắn. Việc thay đổi một import bắc cầu sẽ có hiệu lực ngay ở lần tải lại tiếp theo; không có bộ nhớ đệm ESM hay CommonJS nào được giữ lại từ lần chọn trước đó. TypeScript, `import.meta.url`, `createRequire`, thư mục làm việc gọi lệnh và môi trường hiện tại đều giữ nguyên ý nghĩa thông thường. Các đường dẫn ứng dụng tương đối sau đó được neo vào thư mục cấu hình; một `cwd` tuyệt đối được chỉ định rõ ràng sẽ được giữ nguyên.

Factory trả về các plain declarative object, mảng và các giá trị nguyên thủy hữu hạn. Các giá trị `undefined` tùy chọn được bảo toàn. Hàm bên trong kết quả, accessor, instance của class, tham chiếu vòng (cycle), symbol và giá trị bigint đều bị từ chối thay vì bị âm thầm loại bỏ hoặc ép kiểu. Hãy đặt các lifecycle hook có thể thực thi vào `defineSystem`, không đặt vào kết quả trả về của ecosystem. Một factory không được phép khởi chạy các dịch vụ hoặc phụ thuộc vào việc thay đổi `process.env` của controller: tiến trình của nó sẽ thoát sau khi đọc xong. Cấu hình vẫn là mã thực thi đáng tin cậy có quyền truy cập hệ thống tệp và mạng; sự cô lập này kiểm soát tính mới và vòng đời thực thi, không kiểm soát quyền hạn.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` mặc định là 60 giây và chấp nhận giá trị dương tối đa mười phút. Việc đọc định nghĩa và đọc ecosystem sử dụng chung một vòng đời tiến trình con: bên gọi chờ kết quả và tiến trình thoát, quá hạn sẽ dừng tiến trình đọc, và việc ngắt kết nối từ tiến trình cha sẽ kết thúc một lần đọc bất đồng bộ đang chờ. Đầu ra ở trạng thái riêng tư và giới hạn ở 1 MiB; dữ liệu trả về giới hạn ở 16 MiB. Các lỗi giữ lại lý do và nguyên nhân có giới hạn độ dài và đã được ẩn thông tin nhạy cảm (credential-redacted). Đầu ra của quá trình import không làm lẫn tạp vào JSON của CLI.

### Các trường cấp cao nhất — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Trường         | Kiểu                                                       | Bắt buộc | Mặc định                              |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | cổng `8080`, image `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |    ✓     | one_for_one / 5 / 60 000 ms / expo  |
| `monitoring`   | `{ healthCheck, metrics }`                                 |    ✓     | 15 s / 5 s                           |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |    ✓     | info / 50 MB / 10 / true / 14 ngày   |

`StackName` là `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Mỗi phần tử trong `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy;
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  readiness?:     AppReadinessConfig;
}
```

| Trường          | Mục đích                                                                  |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | ID ứng dụng duy nhất — được sử dụng bởi mọi lệnh CLI                      |
| `bootstrap`     | Đường dẫn bootstrap mã nguồn hoặc đã biên dịch, tương đối với `cwd` hoặc tuyệt đối |
| `script`        | Đường dẫn tới một `main.ts` truyền thống (các ứng dụng đơn tiến trình cũ) |
| `enabled`       | `false` sẽ bỏ qua trong quá trình `startAll`                             |
| `critical`      | Nếu sập vượt quá `maxRestarts` sẽ làm **daemon** dừng theo                |
| `dependsOn`     | Chờ cho đến khi các ứng dụng này báo cáo khỏe mạnh trước khi khởi động ứng dụng hiện tại |
| `env`           | Biến môi trường cấp ứng dụng được gộp đè lên env của tiến trình           |
| `cwd`           | Đường dẫn gốc cho các đường dẫn tương đối; tự động gắn về thư mục của cấu hình |
| `restartPolicy` | Ghi đè `supervision` của ecosystem cho từng ứng dụng                      |
| `startupTimeout`| Số ms tối đa cho handshake sẵn sàng trước khi bị coi là thất bại         |
| `watch`         | Theo dõi tệp ở chế độ dev: string=thư mục; cấu hình đầy đủ; hoặc `false`  |

Một mục trong ecosystem mô tả một ứng dụng. Hãy khai báo số lượng replica trên từng mục tiến trình của `defineSystem` bằng `processes[].instances`; một mục `script` truyền thống chỉ khởi chạy một tiến trình. Không có cấu hình ghi đè `instances` ở cấp độ toàn ứng dụng. Hệ số nhân khác 1 trong một cấu hình hiện có sẽ bị từ chối trước khi thay đổi vòng đời thay vì âm thầm khởi chạy ít tiến trình hơn yêu cầu. Việc điều chỉnh kích thước pool lúc runtime sử dụng `omnitron scale <app> <count> --process <pool>` và không viết lại cấu trúc liên kết (topology) đã khai báo.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` chứa từ 1–16 kiểm tra có tên duy nhất. `intervalMs` (1–300 giây, mặc định 5 giây) giới hạn thời gian tái sử dụng kết quả; `timeoutMs` (100 ms–10 giây, mặc định 3 giây) giới hạn thời gian cho mỗi lần kiểm tra HTTP. Các probe HTTP khai báo `url`, `expectedStatus` tùy chọn cho trạng thái thành công, và `expect` tùy chọn với 1–16 trường giá trị vô hướng JSON khớp chính xác. Mỗi ứng dụng truyền thống có thể khai báo một heartbeat probe với `file` tương đối theo `cwd` và `maxAgeMs` (1 giây–24 giờ). Hãy kết hợp nhiều kiểm tra nghiệp vụ vào báo cáo đó. Các ứng dụng dùng bootstrap báo cáo công việc đã hoàn thành thông qua `hooks.onHealthCheck`. Xem [các ví dụ về readiness và heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Trình theo dõi hệ thống tệp so khớp theo toàn bộ phân đoạn đường dẫn: `['test']` loại trừ một thư mục test; `['test/**']` không phải là glob và sẽ không khớp với phân đoạn nào. Các đường dẫn loại trừ mặc định bao gồm `node_modules`, `dist`, `.git` và các thư mục test. Các thay đổi mã nguồn bootstrap sử dụng đồ thị import của trình biên dịch, bao gồm cả các thư viện trong workspace. Xem [hướng dẫn phát triển](./recipes.md) để biết cả hai chế độ theo dõi.

Watch là một chính sách ở cấp ứng dụng bên trong một owner dùng chung. Các bản release đã cài đặt được loại trừ khỏi cả trình theo dõi lẫn quá trình biên dịch mã nguồn, ngay cả khi các ứng dụng khác đang dùng chế độ phát triển. `releaseRoot` của chúng đánh dấu ranh giới thực thi đã cài đặt; biên nhận khởi chạy và kiểm tra tính toàn vẹn vẫn xác thực các tệp của bản release đó. Không được thêm `releaseRoot` vào một mục mã nguồn để vượt qua bước chấp nhận release.

`watch: false` sẽ tắt việc tự động biên dịch lại và khởi động lại đối với một mục mã nguồn; một lệnh khởi động lại tường minh vẫn sẽ biên dịch mã nguồn TypeScript hiện tại của nó. Việc tắt watch sẽ chờ giải phóng trình theo dõi và hủy các lần khởi động lại tự động đang xếp hàng. Khi bật lại, nó sẽ đối soát các thay đổi đã thực hiện trong thời gian bị tắt mà không đòi hỏi phải chỉnh sửa thêm một lần nữa.

Nếu một ứng dụng được định nghĩa lại một cách tường minh trong khi một lần khởi động lại đã và đang dừng nó, yêu cầu khởi động lại trước đó sẽ bị hủy, kể cả khi đó là một lần định nghĩa lại giống hệt nhau. Ứng dụng vẫn ở trạng thái đã dừng với định nghĩa hiện tại của nó; hãy kiểm tra lại và khởi động nó một cách tường minh. Chỉ tắt watch toàn cục sẽ vẫn cho phép một lần khởi động lại đã được chấp nhận hoàn tất khi định nghĩa của ứng dụng không thay đổi.

Việc dừng và tiếp tục một stack đã cài đặt vẫn giữ nguyên bản release đã được xác minh của nó độc lập với chính sách watch này. Những đảm bảo này yêu cầu một execution owner đã được cập nhật; việc chỉ cập nhật riêng controller không thể thay đổi trình theo dõi đã được nạp sẵn trong một owner cũ hơn.

### `IStackConfig` {#istackconfig}

Một stack khoanh vùng một môi trường bên trong một project. Quá trình khởi động và phục hồi tự động chấp nhận các stack đang bật một cách độc lập: việc có sẵn Docker cục bộ không chặn kết nối từ xa hoặc các stack sử dụng hạ tầng bên ngoài. Lỗi cấp phát hạ tầng vẫn gắn liền với stack bị ảnh hưởng, và stack đó sẽ thử lại với exponential backoff riêng từ một đến mười lăm phút. Các stack đang chạy và suy giảm hiệu năng (degraded) vẫn nằm dưới sự giám sát ứng dụng; quá trình phục hồi không khởi động lại toàn bộ chúng.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
}
```

| Trường            | Tác dụng                                                                            |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — một host duy nhất; `remote` — một host từ xa; `cluster` — đa nút (multi-node) |
| `infrastructureOwnership` | `stack` (mặc định) sở hữu việc cấp phát/migration; `controller` là cấp phát nút được tạo ra không nắm quyền sở hữu; `external` sử dụng các dịch vụ hiện có được cấu hình tường minh |
| `managedOrigin`   | Liên kết project/stack nguồn bắt buộc đối với các cấp phát `controller`; không bao giờ suy diễn từ tên cơ sở của project |
| `watch`           | Mặc định `true` cho các ứng dụng mã nguồn được quản lý; tắt tường minh khi cần thiết |
| `nodes`           | Dành cho `remote`/`cluster`: danh sách các `IStackNode` tham gia                   |
| `infrastructure`  | Ghi đè `infrastructure` của ecosystem theo từng stack                              |
| `settings`        | Tiền tố container, độ lệch cổng (port offset), env, mức log                         |
| `apps`            | `'all'` hoặc danh sách tường minh — các ứng dụng ecosystem nào chạy trong stack này |
| `portRange`       | Tự động cấp phát cổng cho các dịch vụ của stack trong khoảng này                    |
| `serviceOverrides`| Ghi đè theo từng dịch vụ đối với hạ tầng đã khai báo (trỏ tới host bên ngoài, v.v.) |

Các chế độ không nắm quyền sở hữu chỉ áp dụng cho các cấp phát ứng dụng cục bộ. Chúng giữ lại các thiết lập kết nối ứng dụng tường minh, từ chối các khai báo hạ tầng ở cấp stack cùng `serviceOverrides`, và bỏ qua các mặc định hạ tầng của ecosystem vốn có thể thuộc về các stack khác. Quá trình khám phá yêu cầu (requirement discovery) không cấp quyền cho một nút tạo các dịch vụ thay thế hoặc chạy các migration của chúng. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  host:   string;
  port?:  number;                                  // daemon port; default 9700
  role:   'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:  string[];                                // default 'all'
  ssh?:   { user?; privateKey?; port? };
  label?: string;
}
```

Mỗi node từ xa chạy omnitron daemon riêng (thường ở vai trò **slave**). Master daemon điều phối việc sao chép trạng thái thông qua dịch vụ `OmnitronSync`.

### `IStackSettings` {#istacksettings}

```typescript
interface IStackSettings {
  redisDbOffset?:    number;   // stack gets non-overlapping Redis DB range
  containerPrefix?: string;    // default `${project}-${stack}`
  env?:             Record<string, string>;
  logLevel?:        'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:     { postgres?, redis?, minio? };
}
```

Các phần bù cổng (port offset) cho phép bạn chạy song song các stack `dev` và `staging` trên cùng một máy chủ:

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
| `rest_for_one`  | Khởi động lại ứng dụng bị sập + mọi ứng dụng được khởi động sau nó (sửa lỗi dây chuyền)   |

Mặc định: `one_for_one` / `5` lần khởi động lại / cửa sổ `60 000` ms /
exponential backoff `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| Trường                    | Tác dụng                                        |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | Tần suất chạy kiểm tra thăm dò (mặc định 15 s)  |
| `healthCheck.timeout`     | Thời hạn cho mỗi lần thăm dò (mặc định 5 s)     |
| `metrics.interval`        | Nhịp lấy mẫu (mặc định 5 s)                     |
| `metrics.historyMaxAge`   | Thời gian lưu trữ lịch sử bền vững (mặc định `7d`); Titan sẽ kiểm tra tính hợp lệ của thời lượng này |
| `metrics.retention`       | Thiết lập dạng số cũ (legacy); không điều khiển kho lưu trữ bền vững |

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

`maxSize` và `maxFiles` giới hạn các **tệp** đã được xoay vòng (rotated) trên đĩa.
`databaseRetentionDays` giới hạn **bảng** — một kho lưu trữ khác với chế độ lỗi khác, và trước khi trường này tồn tại thì bảng không hề có giới hạn nào: máy chủ phát triển từng đạt tới 13 GB dữ liệu `logs`. Hai tuần là đủ dài để điều tra một sự cố từ cuối tuần và đủ ngắn để bảng này không còn chiếm dung lượng lớn nhất trên đĩa.

Cơ chế lưu giữ (retention) chỉ xóa các hàng dữ liệu chứ không thu gọn kích thước tệp. Postgres giữ lại các trang bộ nhớ đã giải phóng bên trong bảng để tái sử dụng, vì vậy một bảng từng lớn vẫn sẽ chiếm dung lượng lớn trên đĩa — `doctor` báo cáo riêng tình trạng này là `db.bloated` và hướng dẫn bạn thu hồi dung lượng bằng `VACUUM FULL` hoặc `pg_repack`. Một bảng `logs` lớn hơn nhiều so với số hàng đang hoạt động đồng nghĩa với việc cơ chế lưu giữ đang hoạt động và dung lượng chỉ đơn giản là chưa được trả lại cho hệ điều hành.

Daemon sẽ **tắt** cơ chế lưu giữ khi khóa này vắng mặt trong cấu hình mà nó nhận được — một giá trị mặc định chọn sai bên trong bộ thu thập sẽ xóa lịch sử mà không ai yêu cầu xóa. Các cấu hình được nạp theo cách thông thường sẽ mang giá trị mặc định nêu trên; còn cấu hình được lắp ráp thủ công thì không.

Phần ghi đè theo từng ứng dụng nằm trong `IAppDefinition.observability.logging`
(xem `defineSystem` bên dưới).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Khi được cấu hình, Omnitron sẽ cấp phát một container gateway OpenResty/Lua cho mỗi stack — đóng vai trò reverse proxy, chế độ bảo trì (được điều khiển từ Redis), giới hạn tốc độ (rate limiting), và PoW captcha trong tương lai.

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
| `processes`      | `IProcessEntry[]` — phải chứa ≥ 1                                                                                                   |    ✓     |
| `requires`       | `IAppRequirements` *(không còn khuyến dùng; hãy dùng `omnitronConfig.infrastructure` trong `config/default.json`)*                  |          |
| `auth`           | Cấu hình trình quản lý xác thực / JWT cấp ứng dụng                                                                                  |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — hạ tầng khai báo (database, redis, s3, các dịch vụ tùy chỉnh)                                                 |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — trọng tâm của `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Mỗi mục sẽ trở thành đúng một fork (hoặc một pool gồm N fork khi
`instances > 1`).

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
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
  từ tiến trình này và đăng ký một proxy trong ngữ cảnh Netron
  riêng của ứng dụng. Các pool sử dụng cơ chế điều phối cân bằng tải; các singleton đi theo
  tiến trình con hiện tại của chúng.
- `access: [...]` — danh sách tên các dịch vụ Netron mà tiến trình này
  cần. Bootstrap tiêm các proxy vào DI dưới
  `createToken('topology:{ServiceName}')`.

Tên dịch vụ được phân giải trong phạm vi một lần khởi chạy ứng dụng. Các tên giống nhau ở một dự án
hoặc stack khác là độc lập; các provider trùng lặp bên trong cùng một ứng dụng sẽ làm
khởi động thất bại. Xem [cô lập dịch vụ ứng dụng](./topology.md#application-service-isolation).

`access` khai báo các proxy anh em (sibling) được tiêm vào. Các tiến trình trong cùng một ứng dụng dùng chung
không gian tên dịch vụ riêng của ứng dụng đó. Điều này không tạo ra sự cô lập ở cấp hệ điều hành hay phân quyền
theo từng phương thức giữa các tiến trình anh em đó.

#### Truyền tải (Transports) {#transports}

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

Chiến lược `auto` sử dụng trình tự động mở rộng `titan-pm` — bộ điều phối
sẽ thêm / bớt các worker dựa trên các mục tiêu. `fixed` giữ nguyên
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

`auth: false` tắt một cách tường minh; nếu bỏ qua thì kế thừa cấu hình
xác thực của ứng dụng.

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

| Trường            | Kiểu                                                          |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }`     |
| `redis`           | `boolean \| { prefix?, dedicated? }`                          |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, quotes? }`                 |
| `infrastructure`  | `Record<string, IServiceRequirement>` — các container tùy chỉnh |

`services` bật các năng lực dùng chung mà daemon kết nối sẵn cho bạn thay
vì hạ tầng mà nó cấp phát:

| Cờ | Thành phần được kết nối |
| -- | ----------------------- |
| `discovery` | Đăng ký ứng dụng với service discovery |
| `notifications` | Kết nối ứng dụng tới cơ sở dữ liệu Redis của notifications |
| `quotes` | Tiêm `quotesRedis` — host, port, password và **chỉ mục cơ sở dữ liệu Redis riêng của ứng dụng quotes** — để ứng dụng này có thể đọc dữ liệu giá trực tiếp tại nguồn thay vì hỏi quotes qua RPC |

`quotes` là cờ đáng chú ý cần biết sự tồn tại của nó: theo thiết kế đây là kết nối liên ứng dụng,
chỉ mục cơ sở dữ liệu được daemon cấp phát thay vì do bạn tự ghi, và
không có cơ chế nào khác cấp cho một ứng dụng quyền kết nối vào Redis của ứng dụng khác.

Omnitron đọc các cấu hình này, cấp phát hạ tầng còn thiếu, và
tiêm các biến môi trường đã phân giải (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) vào ứng dụng lúc khởi động. Ứng dụng không bao giờ phải hardcode
địa chỉ hạ tầng.

→ Tài liệu tham khảo đầy đủ: [Hạ tầng](./infrastructure.md).

### Các hook vòng đời {#lifecycle-hooks}

Các `hooks` ở cấp ứng dụng và cấp tiến trình có cùng cấu trúc:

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

Các hook ở cấp tiến trình ghi đè hook ở cấp ứng dụng. Hãy dùng `beforeStart` cho
kiểm tra tính hợp lệ của schema, `afterStart` cho làm nóng (prime) cache,
`onHealthCheck` để đưa các kiểm tra tùy chỉnh lên bộ thăm dò sức khỏe. Hãy trả về `checks`
có đặt tên kèm các giá trị `message` hữu ích cho việc xử lý: các trường tùy ý như `details`
không thuộc hợp đồng trạng thái sức khỏe của tiến trình. Daemon bảo toàn tên kiểm tra
và thông điệp cho cả CLI và Console. Xem [khả năng sẵn sàng theo miền](./diagnostics.md#domain-readiness).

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

Các route tùy chỉnh nằm song song với các dịch vụ do Netron mở ra trên
cùng một HTTP transport.

## Cấu hình daemon — `IDaemonConfig` (không phải cấu hình dự án) {#daemon-config--idaemonconfig-not-project-config}

Cấu hình riêng của daemon — đường dẫn, cổng, vai trò, cụm (cluster), secret,
bộ giám sát sức khỏe (health-monitor) — **không** nằm trong `omnitron.config.ts`. Các giá trị mặc định
được tích hợp sẵn (xem [Daemon / giá trị cấu hình mặc định](./daemon.md#daemon-configuration)).
Lưu trữ chính sách instance được hỗ trợ trong `~/.omnitron/config.json` (hoặc `OMNITRON_HOME`
được chọn). Các cờ CLI và biến môi trường chỉ ghi đè những thiết lập
mà chúng phơi bày tường minh. Đây là các thiết lập khi khởi động, không phải thay đổi trực tiếp khi đang chạy.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; default 127.0.0.1
  httpPort:    number;     // default 9800
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
}
```

### Chính sách sao lưu cơ sở dữ liệu {#database-backup-policy}

Hợp nhất trường này vào tệp `config.json` hiện có của daemon, đồng thời giữ nguyên các thiết lập
khác và quyền tệp riêng tư của nó:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Giá trị là một số nguyên dương tính bằng mili giây, tối đa `86400000` (24 giờ).
Nếu bỏ trống, mặc định là 30 phút. Cùng một ngưỡng thời gian này áp dụng cho mỗi lần dump và khôi phục
PostgreSQL cục bộ hoặc Docker, bao gồm các stream, nén và xuất bản
tệp bền vững. Giá trị không hợp lệ sẽ khiến quá trình khởi động bị từ chối trước khi RPC sao lưu và các lịch biểu
khả dụng. Truyền tải đối tượng S3 và kho lưu trữ Tor không sử dụng thiết lập này.

Nạp chính sách đã thay đổi thông qua một lần khởi động lại có kế hoạch hoặc quá trình
[thay thế backend](./backend-handoff.md) đã được rà soát. Đọc giá trị `databaseTimeoutMs`
hiệu lực và lượt chạy theo lịch gần nhất bằng lệnh
`omnitron backup schedules --json`. Thời hạn này bao gồm cả thời gian ghi tệp
lưu trữ đang tăng dần kích thước. Khi hết hạn, thông tin chẩn đoán sẽ báo cáo giai đoạn và số byte lưu trữ
đã xử lý. Đối với bản dump gzip, số đếm này là số byte đã nén. PostgreSQL báo cáo
riêng tiến độ truyền tải chưa nén. Hãy xác nhận rằng bộ nhớ có đủ dung lượng cho
toàn bộ bản lưu trữ khi tăng ngưỡng thời gian. Phần SQL đã được áp dụng trước khi quá trình khôi phục
hết hạn có thể vẫn tồn tại trong cơ sở dữ liệu. Xem [sao lưu và khôi phục](./cli.md#backups).

#### Loại trừ cơ sở dữ liệu cục bộ khỏi các bản dump theo lịch {#scheduled-database-exclusions}

Mã nguồn 0.4.13 bổ sung `backups.scheduledDatabaseExclusions` vào `config.json` của daemon.
Đặt trường này thành danh sách các mục tiêu chính xác theo dạng
`project/stack/database`. Một mục chỉ định `project/stack` sẽ bao phủ mọi
cơ sở dữ liệu PostgreSQL trong stack đó trên máy chủ này. Ví dụ, nhà phát triển có thể
loại trừ một bộ nhớ đệm có thể tái tạo và một môi trường nháp trong khi lịch biểu hàng giờ hiện tại
vẫn tiếp tục bảo vệ các cơ sở dữ liệu khác.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Danh sách bị bỏ trống hoặc rỗng sẽ bao gồm mọi cơ sở dữ liệu đủ điều kiện. Daemon áp dụng
chính sách này khi khởi động cho các lượt chạy theo lịch `all`, `full` và từng cơ sở dữ liệu đơn lẻ.
Các bản sao lưu control-plane, daemon-state và tài nguyên khác vẫn giữ nguyên phạm vi bình thường.
Sau khi khởi động lại có rà soát hoặc thay thế backend, lệnh `omnitron backup schedules --json`
hiển thị các mục loại trừ đã nạp, các cơ sở dữ liệu có thể tiếp cận nằm trong phạm vi đó và các mục loại trừ
được ghi nhận bởi mỗi lượt chạy. Sao lưu và khôi phục thủ công vẫn sử dụng nguồn gốc cơ sở dữ liệu
đã ghi nhận. Cơ chế xoay vòng theo lịch giữ lại các bản lưu trữ thuộc về cơ sở dữ liệu bị loại trừ. Nó
cũng bảo toàn các bản lưu trữ cũ hơn khi nguồn gốc đã ghi nhận của chúng có thể khớp với một mục loại trừ.
Các cơ sở dữ liệu khác giữ nguyên cơ chế xoay vòng bình thường.

## Các DTO thời gian chạy (trả về bởi RPC) {#runtime-dtos-returned-by-rpc}

Các cấu trúc này xuất hiện trong đầu ra JSON của `omnitron status` và trong
dữ liệu ứng dụng web.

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

Được định nghĩa trong `src/config/types.ts` — hãy tham khảo tệp đó để biết cấu trúc trường
chính xác. CLI và ứng dụng web tiêu thụ trực tiếp chúng thông qua
`DaemonClient` có kiểu rõ ràng.

## Kiểm tra tính hợp lệ {#validation}

`defineSystem()` kiểm tra đồng bộ tại thời điểm nạp module:

| Kiểm tra                                      | Ném ra ngoại lệ                                 |
| --------------------------------------------- | ----------------------------------------------- |
| Thiếu `name` hoặc không phải chuỗi            | `DefineSystemError`                             |
| `processes` rỗng                              | `DefineSystemError('At least one process must be defined')` |
| Tiến trình thiếu `name`                       | `DefineSystemError('Every process must have a name')` |
| Tiến trình thiếu `module`                     | `DefineSystemError('Process X must have a module path')` |
| Trùng tên tiến trình                          | `DefineSystemError('Duplicate process name X')` |
| Cổng HTTP không phải số nguyên 1–65535        | `DefineSystemError('Process X has invalid HTTP port N')` |
| Cổng WebSocket không phải số nguyên 1–65535   | `DefineSystemError('Process X has invalid WebSocket port N')` |

Các cấu hình không hợp lệ sẽ thất bại tại `import('bootstrap.js')` — daemon
hiển thị lỗi và đánh dấu ứng dụng ở trạng thái `errored`.

## Hành vi của bộ nạp {#loader-behaviour}

`loader.ts` tự động phát hiện `omnitron.config.ts` từ CWD đi ngược lên
khi CLI chạy. Thứ tự phân giải:

1. Cờ `--config <path>` tường minh trên `omnitron up`.
2. `omnitron.config.ts` trong CWD.
3. `omnitron.config.ts` khi duyệt qua các thư mục cha lên tới gốc hệ thống tệp.

`cwd` trên `IEcosystemAppEntry` được tự động gán bằng thư mục chứa
tệp cấu hình đã khai báo ứng dụng — các đường dẫn tương đối bên trong mục khai báo ứng dụng
sẽ được phân giải theo thư mục gốc dự án, chứ không phải thư mục làm việc của daemon.
Hiếm khi cần ghi đè thủ công.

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

## Các thực hành cần tránh {#anti-patterns}

- **Đặt secret vào `omnitron.config.ts`.** Tệp này được
  commit vào mã nguồn. Hãy dùng `omnitron secret set` và đọc qua `process.env`
  bên trong ứng dụng.
- **Trộn lẫn `bootstrap` và `script` trên cùng một ứng dụng.** Chỉ chọn một:
  `bootstrap` cho mã mới, `script` chỉ dành cho các ứng dụng classic
  kế thừa.
- **Gán cứng số cổng giữa các stack.** Hãy dùng `portOffsets` để
  dev / staging có thể cùng tồn tại trên một máy chủ.
- **`instances > 1` nhưng không có `topology.expose`.** Các worker trong pool
  sẽ vô hình đối với các thành phần anh em nếu thiếu `expose`. Hãy bổ sung hoặc
  bỏ pool.
- **Đặt `critical: true` ở khắp nơi.** Khi đó bất kỳ sự cố sập nào cũng kéo
  daemon ngừng theo. Chỉ dành `critical` cho ứng dụng duy nhất mà sự vắng mặt của nó
  thực sự làm mất hiệu lực bản triển khai.
- **Chỉnh sửa thủ công `config/default.json` để thêm hạ tầng**
  thay vì sử dụng `OmnitronAppConfig`. Lược đồ được
  kiểm tra hợp lệ — cách tiếp cận khai báo mới là con đường đúng đắn.

## Chính sách SSH tương tác {#interactive-ssh-policy}

`daemon.terminal` chấp nhận `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` và `disconnectTimeoutMs`. Xem [bảng chính sách SSH và ví dụ](./terminal.md#session-lifetime-and-limits). Đây là chính sách khi khởi động do daemon thực thi, độc lập với các thiết lập của trình duyệt.


## Xuất không gian làm việc tệp {#file-workspace-exports}

`files` trong `~/.omnitron/config.json` cấu hình quyền truy cập tệp của quản trị viên trên từng node; đây không phải thiết lập ecosystem của dự án. Việc bỏ trống sẽ phơi bày hệ thống tệp `/` trong phạm vi quyền OS của daemon. Đặt `enabled: false` hoặc `roots: []` để tắt việc xuất. Một mảng `roots` tường minh sẽ thay thế mặc định bằng các mục `{ id, label, path, readOnly? }`. Xem [Không gian làm việc tệp](./files.md#configure-access-per-node) để biết các ví dụ cấu hình và ranh giới.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — những gì các cấu hình này điều phối
- [Daemon](./daemon.md) — cấu hình riêng và vòng đời
- [Bộ điều phối](./orchestrator.md) — `defineSystem` trở thành gì
  khi khởi chạy
- [Hạ tầng](./infrastructure.md) — tìm hiểu chuyên sâu `OmnitronAppConfig`
- [CLI](./cli.md) — các lệnh đọc cấu hình này
