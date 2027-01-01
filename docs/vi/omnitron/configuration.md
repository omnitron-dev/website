---
sidebar_position: 7
id: "vi/omnitron/configuration"
slug: "/vi/docs/omnitron/configuration"
title: "Cấu hình"
description: "Mọi trường của omnitron.config.ts, defineEcosystem(), defineSystem()."
locale: "vi"
canonicalId: "omnitron/configuration"
canonicalSha256: "9583dafb299a4363"
---

# Cấu hình {#configuration}

Một repository là một [dự án có nhiều stack](./projects.md). Sử dụng cấu hình
gốc cho các định nghĩa ứng dụng dùng chung; các cấu hình bổ sung có thể đóng góp
các stack có tên mà không cần tạo thêm dự án.

Omnitron được điều khiển bởi hai tệp:

| Tệp | Mục đích | Import |
| ---- | ------- | ------- |
| `omnitron.config.ts` (thư mục gốc repo) | **Ecosystem** — những ứng dụng nào tồn tại, các stack, hạ tầng | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (theo từng ứng dụng) | **System** — những tiến trình nào mà ứng dụng chạy | `defineSystem({ ... })` |

Ecosystem xuất dữ liệu hoặc một factory dưới dạng `default`; bootstrap xuất định
nghĩa system của nó. Bộ nạp ecosystem sẽ kiểm tra thư mục dự án đã chọn để tìm
`omnitron.config.ts`, sau đó là `.js`, rồi `.mjs`. Có thể chọn một tệp cụ thể bằng
`loadEcosystemConfigFile`. Daemon đọc bootstrap của từng ứng dụng khi khởi chạy.

Đã được kiểm chứng dựa trên `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts,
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

Supervisor, giám sát và ghi log sẽ sử dụng các giá trị mặc định khi các phần cấu hình của chúng bị bỏ qua.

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

`runtime` là pha mặc định. Trình build release thông thường cung cấp `release`;
nó không cần phải đọc token của ví dụ. Ứng dụng được chọn trong ví dụ vẫn phải
khai báo một bootstrap, script hoặc tham chiếu release chính xác. Các đầu vào build
và các bản đăng ký được import đều tham gia vào [phê duyệt mã nguồn](./releases.md).

Mỗi lượt đọc đều đánh giá tệp thực tế và toàn bộ đồ thị import gốc của nó trong
một tiến trình mới tồn tại ngắn hạn. Việc thay đổi một import bắc cầu sẽ có hiệu
lực ở lần tải lại tiếp theo; không có bộ nhớ đệm ESM hay CommonJS nào được giữ
lại từ lần chọn trước đó. TypeScript, `import.meta.url`, `createRequire`, thư mục
làm việc khi gọi và môi trường hiện tại giữ nguyên ý nghĩa thông thường của chúng.
Các đường dẫn ứng dụng tương đối sau đó được neo vào thư mục cấu hình; một `cwd`
tuyệt đối tường minh sẽ được giữ nguyên.

Factory trả về các đối tượng khai báo thuần túy, mảng và các giá trị nguyên thủy
hữu hạn. Các giá trị `undefined` tùy chọn được giữ lại. Các hàm bên trong kết quả,
accessor, instance của class, vòng tham chiếu, symbol và giá trị bigint sẽ bị từ
chối thay vì bị xóa bỏ hoặc ép kiểu âm thầm. Hãy đặt các hook vòng đời thực thi
trong `defineSystem`, không đặt trong kết quả của ecosystem. Một factory không
được khởi chạy dịch vụ hoặc phụ thuộc vào việc thay đổi `process.env` của controller:
tiến trình của nó sẽ thoát sau khi đọc xong. Cấu hình vẫn là mã thực thi đáng tin
cậy có quyền truy cập hệ thống tệp và mạng; sự cô lập này kiểm soát tính mới và
vòng đời, không phải quyền hạn.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` mặc định là 60 giây và chấp nhận một giá trị
dương lên tới mười phút. Các lượt đọc định nghĩa và ecosystem sử dụng cùng một vòng
đời tiến trình con: bên gọi chờ kết quả và tiến trình thoát, quá thời hạn sẽ buộc
dừng trình đọc, và việc ngắt kết nối tiến trình cha sẽ kết thúc lượt đọc bất đồng bộ
đang chờ. Đầu ra là riêng tư và giới hạn ở 1 MiB; dữ liệu trả về giới hạn ở 16 MiB.
Các lỗi giữ lại lý do và nguyên nhân có giới hạn kích thước và đã che thông tin xác
thực. Đầu ra của quá trình import không làm nhiễm bẩn JSON của CLI.

### Các trường cấp cao nhất — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Trường         | Kiểu                                                       | Bắt buộc | Mặc định                             |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | port `8080`, image `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |    ✓     | one_for_one / 5 / 60 000 ms / expo  |
| `monitoring`   | `{ healthCheck, metrics }`                                 |    ✓     | 15 s / 5 s                           |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |    ✓     | info / 50 MB / 10 / true / 14 days   |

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

| Trường          | Mục đích                                                                  |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | ID ứng dụng duy nhất — được sử dụng bởi mọi lệnh CLI                      |
| `bootstrap`     | Đường dẫn bootstrap dạng mã nguồn hoặc đã biên dịch, tương đối theo `cwd` hoặc tuyệt đối |
| `script`        | Đường dẫn tới một `main.ts` cổ điển (các ứng dụng đơn tiến trình cũ)      |
| `enabled`       | `false` sẽ bỏ qua trong quá trình `startAll`                              |
| `critical`      | Nếu bị crash vượt quá `maxRestarts` sẽ làm **daemon** dừng theo           |
| `dependsOn`     | Chờ cho đến khi các ứng dụng này báo cáo khỏe mạnh trước khi khởi chạy ứng dụng này |
| `env`           | Biến môi trường cấp ứng dụng được gộp đè lên biến môi trường của tiến trình |
| `cwd`           | Thư mục cơ sở cho các đường dẫn tương đối; tự động gắn về thư mục của cấu hình |
| `restartPolicy` | Ghi đè theo từng ứng dụng đối với `supervision` của ecosystem (bao gồm `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) import một artifact release của producer đã được xác minh |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Điểm vào đã biên dịch, điểm vào xác minh chỉ-yêu-cầu và gốc ranh giới đã cài đặt cho các ứng dụng dựa trên release |
| `startupTimeout`| Thời gian tối đa (ms) cho handshake sẵn sàng trước khi bị coi là thất bại (mặc định: `60_000` ms cho tiến trình con bootstrap, `30_000` ms cho các ứng dụng `script` cổ điển) |
| `watch`         | Theo dõi tệp ở chế độ dev: string=thư mục; cấu hình đầy đủ; hoặc `false`   |
| `staticCheckoutFiles` | Các tài sản tĩnh cho trình duyệt được theo dõi chính xác tương đối theo cwd (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) trên các ứng dụng `watch: false` cổ điển đủ điều kiện cho `omnitron sdk reattest` chỉ-checkout |

Một mục ecosystem mô tả một ứng dụng. Hãy khai báo số lượng bản sao trên từng
mục tiến trình `defineSystem` bằng `processes[].instances`; một mục `script`
cổ điển chỉ khởi chạy một tiến trình. Không có tùy chọn ghi đè `instances` trên
toàn ứng dụng. Hệ số nhân khác một trong cấu hình hiện có sẽ bị từ chối trước
khi thay đổi vòng đời thay vì âm thầm khởi chạy ít tiến trình hơn yêu cầu. Việc
thay đổi kích thước pool lúc runtime sử dụng `omnitron scale <app> <count> --process <pool>`
và không ghi đè lại topology đã khai báo.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` chứa 1–16 kiểm tra có tên duy nhất. `intervalMs` (1–300 giây, mặc định 5
giây) giới hạn việc tái sử dụng kết quả; `timeoutMs` (100 ms–10 giây, mặc định 3
giây) giới hạn mỗi lượt kiểm tra HTTP. Các probe HTTP khai báo `url`, `expectedStatus`
thành công tùy chọn, và `expect` tùy chọn với 1–16 trường JSON vô hướng khớp chính
xác. Một probe heartbeat cho mỗi ứng dụng cổ điển khai báo `file` tương đối theo
`cwd` và `maxAgeMs` (1 giây–24 giờ). Hãy kết hợp nhiều kiểm tra nghiệp vụ trong
báo cáo đó. Các ứng dụng bootstrap báo cáo công việc đã hoàn thành thông qua
`hooks.onHealthCheck`. Xem [các ví dụ về readiness và heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Trình theo dõi hệ thống tệp so sánh toàn bộ từng phân đoạn đường dẫn: `['test']` loại trừ một thư mục kiểm thử; `['test/**']` không phải là biểu thức glob và không khớp với phân đoạn nào. Các giá trị mặc định bao gồm `node_modules`, `dist`, `.git` và các thư mục kiểm thử. Thay đổi mã nguồn khởi động (bootstrap) sử dụng đồ thị import của trình biên dịch, bao gồm cả các thư viện trong workspace. Xem [công thức phát triển](./recipes.md) cho cả hai chế độ theo dõi.

Watch là một chính sách ở cấp ứng dụng bên trong một tiến trình sở hữu (owner) dùng chung. Các bản phát hành đã cài đặt được loại trừ khỏi cả trình theo dõi lẫn quá trình biên dịch mã nguồn, ngay cả khi các ứng dụng khác sử dụng chế độ phát triển. Thuộc tính `releaseRoot` của chúng đánh dấu ranh giới thực thi đã cài đặt; biên nhận khởi chạy và kiểm tra tính toàn vẹn vẫn xác thực các tệp của bản phát hành đó. Không thêm `releaseRoot` vào một mục mã nguồn để bỏ qua bước kiểm duyệt phát hành.

`watch: false` chặn việc tự động biên dịch lại và khởi động lại đối với một mục mã nguồn; lệnh khởi động lại tường minh vẫn biên dịch mã nguồn TypeScript hiện tại của nó. Việc tắt watch sẽ chờ giải phóng trình theo dõi và hủy các lượt khởi động lại tự động đang nằm trong hàng đợi. Việc bật lại watch sẽ đối soát các thay đổi được thực hiện trong thời gian bị tắt mà không cần chỉnh sửa thêm.

Nếu một ứng dụng được định nghĩa lại một cách tường minh trong khi một lượt khởi động lại đang dừng ứng dụng đó, yêu cầu khởi động lại trước đó sẽ bị hủy, kể cả khi định nghĩa lại giống hệt nhau. Ứng dụng vẫn ở trạng thái dừng với định nghĩa hiện tại của nó; hãy kiểm tra và khởi động ứng dụng một cách tường minh. Chỉ riêng việc tắt watch toàn cục vẫn cho phép một lượt khởi động lại đã được chấp nhận hoàn tất khi định nghĩa của ứng dụng không thay đổi.

Việc dừng và tiếp tục một stack đã cài đặt vẫn giữ nguyên bản phát hành đã được xác minh của nó độc lập với chính sách watch này. Những đảm bảo này đòi hỏi một execution owner đã được cập nhật; chỉ cập nhật controller sẽ không thể thay đổi trình theo dõi đã được tải trong một owner cũ hơn.

### `IStackConfig` {#istackconfig}

Một stack xác định phạm vi một môi trường bên trong một dự án. Quá trình khởi động và tự động phục hồi tiếp nhận độc lập các stack đã được bật: tính sẵn sàng của Docker cục bộ không cản trở việc gắn kết từ xa hay các stack sử dụng hạ tầng bên ngoài. Lỗi cấp phát hạ tầng vẫn gắn liền với stack bị ảnh hưởng, và stack đó sẽ thử lại theo cơ chế lùi lũy thừa (exponential backoff) riêng từ một đến mười lăm phút. Các stack đang chạy và suy giảm hiệu năng vẫn nằm dưới sự giám sát ở cấp ứng dụng; quá trình phục hồi không khởi động lại toàn bộ chúng.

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

| Trường            | Tác động                                                                            |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — một máy chủ đơn; `remote` — một máy chủ từ xa đơn; `cluster` — đa nút (multi-node) |
| `infrastructureOwnership` | `stack` (mặc định) sở hữu việc cấp phát/di trú dữ liệu; `controller` là một phân bổ nút không sở hữu được tạo tự động; `external` sử dụng các dịch vụ hiện có được cấu hình tường minh |
| `managedOrigin`   | Liên kết dự án/stack nguồn bắt buộc cho các phân bổ `controller`; không bao giờ tự suy luận từ tên gốc (basename) của dự án |
| `watch`           | Mặc định `true` đối với các ứng dụng mã nguồn được quản lý; tắt một cách tường minh khi cần thiết |
| `nodes`           | Đối với `remote`/`cluster`: danh sách các `IStackNode` tham gia                    |
| `infrastructure`  | Ghi đè `infrastructure` của hệ sinh thái theo từng stack                            |
| `settings`        | Tiền tố container, độ lệch cổng (port offsets), biến môi trường, mức log             |
| `apps`            | `'all'` hoặc danh sách tường minh — các ứng dụng nào của hệ sinh thái chạy trong stack này |
| `portRange`       | Tự động cấp phát cổng cho các dịch vụ trong stack nằm trong khoảng này              |
| `serviceOverrides`| Ghi đè theo từng dịch vụ đối với hạ tầng đã khai báo (trỏ tới máy chủ bên ngoài, v.v.) |
| `capacity`        | `StackCapacity` tùy chọn (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, `monthlyCostPerHost` tùy chọn) được `omnitron topology capacity` và cơ chế kiểm duyệt tạm dừng triển khai cuốn chiếu sử dụng |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Con trỏ cài đặt bản phát hành đã được xác minh cục bộ phía bên nhận (không bao giờ được truyền qua handoff RPC) |

Các chế độ không sở hữu chỉ áp dụng cho phân bổ ứng dụng cục bộ. Chúng giữ lại các thiết lập kết nối ứng dụng tường minh, từ chối các khai báo hạ tầng ở cấp stack cùng `serviceOverrides`, và bỏ qua các cấu hình hạ tầng mặc định của hệ sinh thái có thể thuộc về các stack khác. Quá trình khám phá yêu cầu không cấp quyền cho một nút tạo các dịch vụ thay thế hay chạy các lệnh di trú của chúng. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership).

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

Mỗi nút từ xa chạy daemon omnitron riêng của nó (thường ở vai trò **slave**). Daemon master điều phối việc sao chép trạng thái thông qua dịch vụ `OmnitronSync`.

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

Độ lệch cổng (port offsets) cho phép bạn chạy song song các stack `dev` và `staging` trên cùng một máy chủ:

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
| `rest_for_one`  | Khởi động lại ứng dụng bị lỗi + mọi ứng dụng được khởi chạy sau nó (khắc phục dây chuyền) |

Mặc định: `one_for_one` / `5` lần khởi động lại / cửa sổ `60 000` ms / lùi lũy thừa (exponential backoff) `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Trường                    | Tác động                                        |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | Tần suất chạy kiểm tra sức khỏe (mặc định 15 giây) |
| `healthCheck.timeout`     | Thời hạn chờ cho mỗi lần kiểm tra (mặc định 5 giây) |
| `metrics.interval`        | Chu kỳ lấy mẫu (mặc định 5 giây)                |
| `metrics.historyMaxAge`   | Thời gian lưu trữ lịch sử bền vững (mặc định `7d`); Titan xác thực giá trị thời lượng này |
| `metrics.retention`       | Thiết lập dạng số cũ (legacy); không điều khiển kho lưu trữ bền vững |
| `alertSink`               | Đích gửi Netron tùy chọn `{ app, service, method, host? }` cho các cảnh báo từ daemon |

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

`maxSize` và `maxFiles` giới hạn các **tệp** đã xoay vòng (rotated) trên đĩa. `databaseRetentionDays` giới hạn **bảng dữ liệu** — một kho lưu trữ khác với cơ chế lỗi khác, và trước khi tùy chọn này tồn tại, bảng không hề có giới hạn nào: máy chủ phát triển từng đạt tới 13 GB dữ liệu `logs`. Hai tuần là đủ dài để điều tra một sự cố xảy ra từ cuối tuần và đủ ngắn để bảng này không còn là thành phần chiếm nhiều dung lượng nhất trên đĩa.

Chính sách lưu giữ (retention) chỉ xóa các hàng dữ liệu chứ không thu nhỏ tệp. Postgres giữ lại các trang bộ nhớ đã giải phóng bên trong bảng và tái sử dụng chúng, vì vậy một bảng từng phình to vẫn giữ nguyên kích thước lớn trên đĩa — `doctor` báo cáo riêng tình trạng đó là `db.bloated` và hướng dẫn bạn thu hồi dung lượng bằng `VACUUM FULL` hoặc `pg_repack`. Một bảng `logs` có kích thước lớn hơn nhiều so với số hàng hiện hữu có nghĩa là chính sách lưu giữ đang hoạt động và dung lượng chỉ đơn giản là chưa được trả lại cho hệ thống.

Daemon sẽ **tắt** chính sách lưu giữ khi khóa này vắng mặt trong cấu hình mà nó nhận được — một giá trị mặc định sai được chọn bên trong bộ thu thập sẽ xóa mất lịch sử mà không ai yêu cầu xóa. Các cấu hình được tải theo cách thông thường sẽ mang giá trị mặc định nêu trên; còn cấu hình được lắp ghép thủ công thì không.

Các thiết lập ghi đè theo từng ứng dụng nằm trong `IAppDefinition.observability.logging` (xem `defineSystem` bên dưới).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Khi được cấu hình, Omnitron cấp phát một container cổng kết nối (gateway) OpenResty/Lua cho mỗi stack — đóng vai trò reverse proxy, chế độ bảo trì (điều khiển từ Redis), giới hạn tần suất (rate limiting) và PoW captcha trong tương lai.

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

| Trường           | Kiểu                                                                                                                                      | Bắt buộc |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | :------: |
| `name`           | `string`                                                                                                                                  |    ✓     |
| `version`        | `string`                                                                                                                                  |    ✓     |
| `processes`      | `IProcessEntry[]` — phải chứa ≥ 1 phần tử                                                                                                 |    ✓     |
| `requires`       | `IAppRequirements` *(không còn khuyến nghị; hãy dùng `omnitronConfig.infrastructure` trong `config/default.json`)*                        |          |
| `auth`           | Cấu hình auth manager / JWT ở cấp ứng dụng                                                                                                |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                                |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                              |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                                    |          |
| `omnitronConfig` | `OmnitronAppConfig` — hạ tầng khai báo (database, redis, s3, các dịch vụ tùy chỉnh)                                                       |          |
| `env`            | `Record<string, string>`                                                                                                                  |          |
| `cwd`            | `string`                                                                                                                                  |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                        |          |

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
  riêng của ứng dụng. Các pool sử dụng cơ chế điều phối cân bằng tải; các singleton theo dõi
  tiến trình con hiện tại của chúng.
- `access: [...]` — danh sách tên dịch vụ Netron mà tiến trình này
  cần. Bootstrap sẽ tiêm các proxy vào DI dưới
  `createToken('topology:{ServiceName}')`.

Tên dịch vụ được phân giải trong phạm vi một lần khởi chạy ứng dụng. Các tên giống nhau ở
dự án hoặc stack khác là độc lập; các provider trùng lặp trong cùng một ứng dụng sẽ làm
quá trình khởi động thất bại. Xem [cô lập dịch vụ ứng dụng](./topology.md#application-service-isolation).

`access` khai báo các proxy anh em được tiêm vào. Các tiến trình trong cùng một ứng dụng dùng chung
không gian tên dịch vụ riêng của ứng dụng đó. Nó không tạo ra sự cô lập ở cấp hệ điều hành hay phân quyền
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

Chiến lược `auto` sử dụng bộ tự động mở rộng `titan-pm` — trình điều phối
sẽ thêm / bớt các worker dựa trên các ngưỡng mục tiêu. `fixed` giữ nguyên
số lượng `instances` đã khai báo bất kể tải.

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

`auth: false` tắt một cách tường minh; nếu bỏ qua sẽ kế thừa cấu hình xác thực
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

| Trường            | Kiểu                                                          |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` không được đọc; mỗi ứng dụng nhận một cơ sở dữ liệu riêng trong container PostgreSQL dùng chung của stack) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` không được đọc; mỗi ứng dụng dùng chung container Redis của stack với một chỉ mục DB được gán riêng) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — các container tùy chỉnh |

`services` bật các năng lực dùng chung do daemon kết nối sẵn cho bạn thay vì
hạ tầng do daemon cấp phát:

| Cờ | Thành phần được kết nối |
| ---- | ------------- |
| `discovery` | Đăng ký ứng dụng với service discovery |
| `notifications` | Kết nối ứng dụng tới cơ sở dữ liệu Redis dành cho thông báo |
| `pricing` | Tiêm `pricingRedis` — host, port, mật khẩu và **chỉ mục cơ sở dữ liệu Redis riêng của ứng dụng pricing** — để ứng dụng này có thể đọc dữ liệu giá trực tiếp tại nguồn thay vì hỏi qua RPC |

`pricing` là cờ đáng lưu ý: nó được thiết kế để chia sẻ liên ứng dụng,
chỉ mục cơ sở dữ liệu do daemon cấp phát chứ không phải do bạn tự viết, và
không có cơ chế nào khác cấp cho một ứng dụng kết nối vào Redis của ứng dụng khác.

Omnitron đọc các cấu hình này, cấp phát hạ tầng còn thiếu và
tiêm các biến môi trường đã phân giải (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) vào ứng dụng khi khởi động. Ứng dụng không bao giờ hardcode
địa chỉ hạ tầng.

→ Tài liệu tham khảo đầy đủ: [Hạ tầng](./infrastructure.md).

### Các lifecycle hook {#lifecycle-hooks}

Các `hooks` ở cấp ứng dụng và cấp tiến trình có cùng cấu trúc:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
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

Các hook ở cấp tiến trình ghi đè hook ở cấp ứng dụng. Hãy dùng `beforeStart` để
kiểm tra tính hợp lệ của schema, dùng `prepare` (với `activation: 'after-ready'` trên các tiến trình
đơn thực thể, thay cho `afterStart`) để kiểm soát việc kích hoạt dựa trên trạng thái sẵn sàng đã được xác minh của worker và
probe (khi bất kỳ tiến trình nào khai báo `activation`, giá trị mặc định của `shutdown.timeout`
trở thành `15_000` ms / `PREPARED_SHUTDOWN_MS`), dùng `afterStart` để làm nóng cache,
và `onHealthCheck` để đưa các kiểm tra tùy chỉnh lên health probe. Hãy trả về các
`checks` có tên cùng các giá trị `message` mang tính hành động rõ ràng: các trường tùy ý như `details`
không thuộc hợp đồng kiểm tra sức khỏe của tiến trình. Daemon bảo toàn tên kiểm tra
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

Các route tùy chỉnh nằm song song với các dịch vụ được Netron mở trên
cùng một HTTP transport.

## Cấu hình daemon — `IDaemonConfig` (không phải cấu hình dự án) {#daemon-config--idaemonconfig-not-project-config}

Cấu hình riêng của daemon — các đường dẫn, cổng, vai trò, cụm, secret,
health-monitor — **không** nằm trong `omnitron.config.ts`. Các giá trị mặc định
được tích hợp sẵn (xem [Daemon / mặc định cấu hình](./daemon.md#daemon-configuration)).
Hãy lưu trữ chính sách thực thể được hỗ trợ trong `~/.omnitron/config.json` (hoặc
`OMNITRON_HOME` đã chọn). Các cờ CLI và biến môi trường chỉ ghi đè những thiết lập
mà chúng hỗ trợ tường minh. Đây là các thiết lập khi khởi động, không phải thay đổi trực tiếp khi đang chạy.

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

Ba thiết lập cấp thực thể bổ sung được lưu trong `SavedDaemonConfig`
(`~/.omnitron/config.json`) thay vì trực tiếp trên `IDaemonConfig`: `webapp?: boolean`
(có tự động khởi động máy chủ Console hay không), `releaseStore?: ReleaseStoreConfig`
(kho lưu trữ artifact tương thích S3 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`),
và `storageRoots?: StorageRootPolicy` (danh tính hệ thống tệp cục bộ của thực thể được lưu bởi
`omnitron storage roots`, có thể khởi tạo ban đầu qua `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` và `OMNITRON_STORAGE_SCRATCH_ROOT`, và không bao giờ được gộp
vào các thiết lập daemon hiển thị qua RPC).

### Chính sách sao lưu cơ sở dữ liệu {#database-backup-policy}

Gộp trường này vào tệp `config.json` hiện có của daemon, đồng thời giữ nguyên các
thiết lập khác và quyền truy cập tệp riêng tư của nó:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Giá trị là một số nguyên dương tính bằng mili-giây, tối đa `86400000` (24 giờ).
Nếu bỏ qua sẽ chọn mặc định 30 phút. Cùng một giới hạn thời gian này áp dụng cho mỗi lần dump và restore
PostgreSQL cục bộ hoặc Docker, bao gồm các stream, quá trình nén và xuất bản tệp bền vững.
Các giá trị không hợp lệ sẽ khiến quá trình khởi động bị từ chối trước khi RPC sao lưu và các lịch trình khả dụng.
Việc truyền đối tượng S3 và các bản lưu trữ Tor không sử dụng thiết lập này.

Hãy nạp chính sách đã thay đổi thông qua một lần khởi động lại có kế hoạch hoặc một quá trình
[thay thế backend](./backend-handoff.md) đã được rà soát. Đọc giá trị
`databaseTimeoutMs` hiệu lực và lượt chạy theo lịch gần nhất bằng lệnh
`omnitron backup schedules --json`. Thời hạn này bao gồm cả thời gian ghi một
bản lưu trữ đang tăng kích thước. Khi hết hạn, thông tin chẩn đoán sẽ báo cáo giai đoạn hiện tại và số byte lưu trữ
đã xử lý. Đối với một bản dump gzip, số đếm này là số byte đã nén. PostgreSQL báo cáo
tiến trình truyền chưa nén một cách riêng biệt. Hãy xác nhận bộ nhớ còn đủ chỗ cho
toàn bộ bản lưu trữ khi tăng giới hạn thời gian. Các câu lệnh SQL đã được áp dụng trước khi quá trình restore
hết hạn vẫn có thể còn lại trong cơ sở dữ liệu. Xem [sao lưu và khôi phục](./cli.md#backups).

#### Loại trừ các cơ sở dữ liệu cục bộ khỏi lịch dump định kỳ {#scheduled-database-exclusions}

Mã nguồn 0.4.13 bổ sung `backups.scheduledDatabaseExclusions` vào tệp
`config.json` của daemon. Hãy đặt trường này thành một danh sách các mục tiêu chính xác theo dạng
`project/stack/database`. Một mục chỉ định `project/stack` sẽ bao phủ mọi
cơ sở dữ liệu PostgreSQL trong stack đó trên máy chủ này. Ví dụ, một nhà phát triển có thể
loại trừ một bộ nhớ đệm có thể tái tạo và một môi trường nháp trong khi lịch trình hàng giờ hiện có
vẫn tiếp tục bảo vệ các cơ sở dữ liệu khác.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Một danh sách bị bỏ qua hoặc rỗng sẽ bao gồm mọi cơ sở dữ liệu đủ điều kiện. Daemon áp dụng
chính sách này khi khởi động cho các lượt chạy định kỳ `all`, `full` và từng cơ sở dữ liệu đơn lẻ.
Các bản sao lưu control-plane, daemon-state và các tài nguyên khác vẫn giữ nguyên phạm vi bình thường của chúng.
Sau khi khởi động lại có rà soát hoặc thay thế backend, `omnitron backup schedules --json`
hiển thị các mục loại trừ đã nạp, các cơ sở dữ liệu có thể tiếp cận mà chúng bao phủ và các mục loại trừ
được ghi nhận bởi mỗi lượt chạy. Sao lưu và khôi phục thủ công vẫn sử dụng nguồn gốc cơ sở dữ liệu
đã ghi nhận. Cơ chế xoay vòng định kỳ sẽ giữ lại các bản lưu trữ thuộc về một cơ sở dữ liệu bị loại trừ. Nó
cũng bảo toàn các bản lưu trữ cũ hơn khi nguồn gốc đã ghi nhận của chúng có thể khớp với một mục loại trừ.
Các cơ sở dữ liệu khác giữ nguyên chu kỳ xoay vòng bình thường.

## Các DTO runtime (trả về bởi RPC) {#runtime-dtos-returned-by-rpc}

Các cấu trúc này xuất hiện trong đầu ra JSON của `omnitron status` và trong
dữ liệu của webapp.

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

Được định nghĩa trong `src/config/types.ts` — hãy tham khảo tệp đó để biết cấu trúc trường
chính xác (`AggregatedHealthDto.apps[name]` cũng bao gồm trường tùy chọn `observedAt`). CLI và webapp sử dụng trực tiếp chúng thông qua
`DaemonClient` có định kiểu.

## Kiểm tra tính hợp lệ {#validation}

`defineSystem()` thực hiện kiểm tra đồng bộ khi nạp module bằng `validateProcessTopology`
(cũng được export từ `@omnitron-dev/omnitron` và `@omnitron-dev/omnitron/config`):

| Điều kiện kiểm tra                            | Lỗi ném ra                                      |
| --------------------------------------------- | ----------------------------------------------- |
| Thiếu `name` hoặc không phải chuỗi            | `DefineSystemError`                             |
| `processes` rỗng                              | `DefineSystemError('At least one process must be defined')` |
| Bộ mô tả process không phải plain object hoặc không thể liệt kê (non-enumerable) | `DefineSystemError` (`validateProcessTopology`) |
| Process thiếu `name`                          | `DefineSystemError('Every process must have a name')` |
| Process thiếu `module`                        | `DefineSystemError('Process X must have a module path')` |
| Trùng tên process                             | `DefineSystemError('Duplicate process name X')` |
| Cổng HTTP không phải số nguyên trong khoảng 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| Cổng WebSocket không phải số nguyên trong khoảng 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Cổng HTTP/WS cố định với `instances > 1` hoặc địa chỉ bind trùng lặp (`0.0.0.0`, `[::]`, IPv6 đã chuẩn hóa) | `DefineSystemError` (`validateProcessTopology`) |
| Giới hạn auto-scaling không hợp lệ (phải thỏa mãn `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` đi cùng `instances > 1`, thiếu `hooks.prepare` hoặc kết hợp với `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` trên process không có cổng HTTP/WS hoặc policy không thể tuần tự hóa | `DefineSystemError` (`validateRateLimits`) |

Cấu hình không hợp lệ sẽ thất bại ngay tại bước `import('bootstrap.js')` — daemon
sẽ hiển thị lỗi và đánh dấu ứng dụng ở trạng thái `errored`.

## Hành vi của loader {#loader-behaviour}

`loadEcosystemConfig(cwd)` trong `loader.ts` kiểm tra `omnitron.config.ts`,
`omnitron.config.js` và `omnitron.config.mjs` **trực tiếp bên trong `cwd`** — hàm này
không duyệt ngược lên các thư mục cha. Khi chạy `omnitron up`, quá trình phân giải sẽ kiểm tra theo thứ tự:

1. Tham số `--config <path>` được chỉ định tường minh.
2. Tham số `--project <name>` được chỉ định tường minh trong project registry.
3. Dự án đã đăng ký khớp với `cwd` (`omnitron.config.ts` nằm trực tiếp trong `cwd`).
4. Dự án đã đăng ký đầu tiên, sau đó đến `loadEcosystemConfig(cwd)`.

Các stack do người dùng tự định nghĩa được lưu trong `omnitron.stacks.json` tại thư mục dự án sẽ được
gộp bên dưới các khai báo từ `omnitron.config.ts` (`config.stacks` được
ưu tiên khi xảy ra trùng tên). `@omnitron-dev/omnitron/config` cũng export
`createOmnitronConfigSchema(z)` (trình xác thực Zod cho khối `omnitron` trong
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` và `DAEMON_SERVICE_ID`.

`cwd` trên `IEcosystemAppEntry` được tự động gán thành thư mục chứa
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
    - `dist/bootstrap.js` — tạo phẩm đã biên dịch
  - `ingest/`
- `infra/`
  - `nginx/` — cấu hình gateway (được tham chiếu bởi ecosystem.gateway)
- `package.json`
:::

## Các anti-pattern cần tránh {#anti-patterns}

- **Đưa secret vào `omnitron.config.ts`.** Tệp này được
  commit lên kho mã nguồn. Hãy dùng `omnitron secret set` và đọc qua `process.env`
  bên trong ứng dụng.
- **Trộn lẫn `bootstrap` và `script` trên cùng một ứng dụng.** Hãy chọn một trong hai:
  `bootstrap` cho mã nguồn mới, `script` chỉ dành cho các ứng dụng classic
  cũ.
- **Gán cứng số cổng trên các stack.** Hãy dùng `portOffsets` để
  môi trường dev / staging có thể chạy song song trên cùng một máy chủ.
- **Dùng `instances > 1` mà không có `topology.expose`.** Các worker trong pool
  sẽ không thể được các process ngang hàng nhìn thấy nếu thiếu `expose`. Hãy thêm nó vào hoặc
  bỏ cấu hình pool.
- **Đặt `critical: true` ở mọi nơi.** Khi đó bất kỳ sự cố sập nào cũng sẽ kéo theo
  daemon dừng hoạt động. Chỉ dành `critical` cho ứng dụng duy nhất mà nếu thiếu nó
  thì toàn bộ bản triển khai thực sự mất hiệu lực.
- **Chỉnh sửa thủ công `config/default.json` để thêm hạ tầng**
  thay vì sử dụng `OmnitronAppConfig`. Schema được
  kiểm tra tính hợp lệ — khai báo theo hướng declarative mới là cách làm đúng.

## Chính sách SSH tương tác {#interactive-ssh-policy}

`IDaemonConfig.terminal` chấp nhận `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` và `disconnectTimeoutMs` khi khởi tạo hoặc khởi chạy daemon bằng lập trình (`DaemonStartOptions`). Cấu hình này không được đọc từ `omnitron.config.ts`. Xem [Bảng chính sách SSH và các giá trị mặc định](./terminal.md#session-lifetime-and-limits).


## Xuất không gian làm việc tệp {#file-workspace-exports}

`files` trong `~/.omnitron/config.json` cấu hình quyền truy cập tệp của quản trị viên trên từng node; đây không phải thiết lập ecosystem của dự án. Nếu bỏ qua, hệ thống tệp `/` sẽ được mở trong phạm vi quyền hệ điều hành của daemon. Đặt `enabled: false` hoặc `roots: []` để tắt tính năng xuất tệp. Một mảng `roots` tường minh sẽ thay thế cấu hình mặc định bằng các mục `{ id, label, path, readOnly? }`. Xem [Không gian làm việc tệp](./files.md#configure-access-per-node) để biết các ví dụ cấu hình và giới hạn.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — những thành phần mà các cấu hình này điều phối
- [Daemon](./daemon.md) — cấu hình riêng và vòng đời
- [Orchestrator](./orchestrator.md) — `defineSystem` chuyển thành gì
  khi khởi chạy
- [Hạ tầng](./infrastructure.md) — tìm hiểu chuyên sâu về `OmnitronAppConfig`
- [CLI](./cli.md) — các lệnh đọc cấu hình này
