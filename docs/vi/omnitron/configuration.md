---
sidebar_position: 7
id: "vi/omnitron/configuration"
slug: "/vi/docs/omnitron/configuration"
title: "Cấu hình"
description: "Chi tiết từng trường của omnitron.config.ts, defineEcosystem(), defineSystem()."
locale: "vi"
canonicalId: "omnitron/configuration"
canonicalSha256: "1ccc3c62490236fa"
---

# Cấu hình {#configuration}

Một repository là một [dự án có nhiều stack](./projects.md). Hãy dùng cấu hình ở
thư mục gốc cho các định nghĩa ứng dụng dùng chung; các cấu hình bổ sung có thể
đóng góp thêm các stack được đặt tên mà không tạo thêm dự án mới.

Omnitron được điều khiển bởi hai tệp:

| Tệp | Mục đích | Import |
| --- | -------- | ------ |
| `omnitron.config.ts` (thư mục gốc repo) | **Ecosystem** — các ứng dụng hiện có, các stack, hạ tầng | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (theo từng ứng dụng) | **System** — các tiến trình mà ứng dụng chạy | `defineSystem({ ... })` |

Tệp ecosystem export dữ liệu hoặc một hàm factory dưới dạng `default`; tệp bootstrap export định nghĩa system của nó. Bộ nạp ecosystem sẽ kiểm tra thư mục dự án đã chọn để tìm `omnitron.config.ts`, rồi đến `.js`, rồi đến `.mjs`. Có thể chỉ định một tệp cụ thể bằng `loadEcosystemConfigFile`. Daemon sẽ đọc bootstrap của từng ứng dụng khi khởi chạy.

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

Bộ giám sát (supervisor), cơ chế theo dõi (monitoring) và ghi nhật ký (logging) sẽ dùng các giá trị mặc định khi các phần cấu hình tương ứng bị lược bỏ.

### Factory và các lượt đọc cấu hình mới {#factories-and-fresh-configuration-reads}

Một factory bất đồng bộ (async factory) có thể tách riêng đầu vào build khỏi các secret lúc runtime:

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
nó không cần đọc token trong ví dụ. Ứng dụng được chọn trong ví dụ vẫn phải
khai báo một bootstrap, script hoặc tham chiếu release chính xác. Đầu vào build
và các đăng ký được import đều tham gia vào quá trình [thẩm định nguồn](./releases.md).

Mỗi lượt đọc đều đánh giá tệp thực tế cùng toàn bộ đồ thị import gốc (native import graph) của nó trong một tiến trình mới, tồn tại ngắn hạn. Việc thay đổi một import bắc cầu (transitive import) sẽ có hiệu lực ở lần tải lại tiếp theo; không có bộ nhớ đệm ESM hay CommonJS nào được giữ lại từ lần chọn trước đó. TypeScript, `import.meta.url`, `createRequire`, thư mục làm việc hiện hành lúc gọi và môi trường hiện tại vẫn giữ nguyên ý nghĩa thông thường của chúng. Các đường dẫn ứng dụng tương đối sau đó được neo vào thư mục cấu hình; một giá trị `cwd` tuyệt đối được chỉ định tường minh sẽ được giữ nguyên.

Factory trả về các object khai báo thuần túy, mảng và các giá trị nguyên thủy hữu hạn. Các giá trị `undefined` tùy chọn được giữ lại. Các hàm bên trong kết quả, accessor, thể hiện của class (class instance), tham chiếu vòng (cycle), symbol và giá trị bigint sẽ bị từ chối thay vì bị loại bỏ âm thầm hoặc ép kiểu. Hãy đặt các hook vòng đời thực thi được trong `defineSystem`, không đặt trong kết quả của ecosystem. Một factory không được khởi chạy dịch vụ hay phụ thuộc vào việc thay đổi `process.env` của controller: tiến trình của nó sẽ thoát sau khi đọc xong. Cấu hình vẫn là mã thực thi đáng tin cậy có quyền truy cập hệ thống tệp và mạng; cơ chế cô lập này kiểm soát tính mới và vòng đời thực thi, chứ không kiểm soát quyền hạn.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` mặc định là 60 giây và chấp nhận giá trị dương
tối đa 10 phút. Các lượt đọc định nghĩa và ecosystem dùng chung vòng đời tiến trình con:
bên gọi chờ kết quả và tiến trình thoát, quá hạn sẽ kết thúc trình đọc, và việc
mất kết nối từ tiến trình cha sẽ chấm dứt lượt đọc bất đồng bộ đang chờ. Đầu ra là
riêng tư và bị giới hạn ở 1 MiB; dữ liệu trả về bị giới hạn ở 16 MiB. Lỗi giữ lại
lý do và nguyên nhân có giới hạn độ dài, đồng thời đã che thông tin xác thực. Đầu ra khi import không làm nhiễu JSON của CLI.

### Các trường cấp cao nhất — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Trường           | Kiểu                                                            | Bắt buộc | Mặc định                             |
| ---------------- | --------------------------------------------------------------- | :------: | ------------------------------------ |
| `project`        | `string`                                                        |          | —                                    |
| `apps`           | `IEcosystemAppEntry[]`                                          |    ✓     | —                                    |
| `stacks`         | `Record<StackName, IStackConfig>`                               |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                          |          | —                                    |
| `gateway`        | `{ port?, configDir?, image? }`                                 |          | cổng `8080`, image `openresty/openresty:alpine` |
| `supervision`    | `{ strategy, maxRestarts, window, backoff }`                    |          | one_for_one / 5 / 60 000 ms / expo (tùy chọn trong `defineEcosystem`, được điền sẵn trên `IEcosystemConfig` đã phân giải) |
| `monitoring`     | `{ healthCheck, metrics }`                                      |          | 15 giây / 5 giây (tùy chọn trong `defineEcosystem`, được điền sẵn trên `IEcosystemConfig` đã phân giải) |
| `logging`        | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |          | info / 50 MB / 10 / true / 14 ngày (tùy chọn trong `defineEcosystem`, được điền sẵn trên `IEcosystemConfig` đã phân giải) |

`StackName` là `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Mỗi phần tử trong `apps[]`:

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
  internalServices?: InternalServicePlan; // owner-generated internal-group launch pins; forbidden in project input
}
```

| Trường          | Mục đích                                                                  |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | ID ứng dụng duy nhất — được sử dụng bởi mọi lệnh CLI                      |
| `bootstrap`     | Đường dẫn bootstrap mã nguồn hoặc đã biên dịch, tương đối theo `cwd` hoặc tuyệt đối |
| `script`        | Đường dẫn tới tệp `main.ts` kiểu cổ điển (các ứng dụng đơn tiến trình cũ) |
| `enabled`       | `false` sẽ bỏ qua trong `startAll`                                        |
| `critical`      | Nếu bị crash vượt quá `maxRestarts` sẽ làm **daemon** dừng theo           |
| `dependsOn`     | Chờ cho đến khi các ứng dụng này báo khỏe mạnh (healthy) trước khi khởi động ứng dụng này |
| `env`           | Biến môi trường cấp ứng dụng, được gộp đè lên env của tiến trình          |
| `cwd`           | Đường dẫn gốc cho các đường dẫn tương đối; tự động gán theo thư mục chứa cấu hình |
| `restartPolicy` | Ghi đè theo từng ứng dụng đối với `supervision` của ecosystem (bao gồm `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) import một release artifact đã được xác minh từ producer |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Entry point đã biên dịch, entry kiểm chứng chỉ-request (request-only) và thư mục gốc ranh giới cài đặt cho các ứng dụng chạy từ release |
| `startupTimeout`| Thời gian chờ tối đa (ms) cho handshake sẵn sàng trước khi coi là thất bại (mặc định: `60_000` ms cho tiến trình con bootstrap, `30_000` ms cho ứng dụng `script` cổ điển) |
| `watch`         | Theo dõi tệp ở chế độ dev: string=thư mục; cấu hình đầy đủ; hoặc `false` |
| `staticCheckoutFiles` | Các tài sản tĩnh trình duyệt được theo dõi theo đường dẫn tương đối chính xác với `cwd` (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) trên các ứng dụng cổ điển `watch: false` đủ điều kiện cho `omnitron sdk reattest` chỉ trên checkout |
| `internalServices` | `InternalServicePlan` do owner tạo, mang siêu dữ liệu container và endpoint trên mạng cô lập đã ghim cho các worker được cài đặt; bị từ chối nếu được cung cấp trong cấu hình dự án |

Một mục ecosystem mô tả một ứng dụng. Hãy khai báo số lượng replica trên từng
mục tiến trình của `defineSystem` bằng `processes[].instances`; một mục `script`
cổ điển chỉ khởi chạy một tiến trình. Không có tùy chọn ghi đè `instances` ở cấp
ứng dụng. Hệ số nhân khác 1 trong cấu hình hiện có sẽ bị từ chối trước khi thay
đổi vòng đời thay vì âm thầm khởi chạy ít tiến trình hơn mức yêu cầu. Việc thay
đổi kích thước pool khi runtime sử dụng lệnh `omnitron scale <app> <count> --process <pool>`
và không ghi đè lại topology đã khai báo.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` chứa 1–16 kiểm tra có tên duy nhất. `intervalMs` (1–300 giây, mặc định 5 giây) giới hạn việc tái sử dụng kết quả; `timeoutMs` (100 ms–10 giây, mặc định 3 giây) giới hạn mỗi lần kiểm tra HTTP. Các probe HTTP khai báo `url`, tùy chọn `expectedStatus` thành công, và tùy chọn `expect` với 1–16 trường vô hướng JSON khớp chính xác. Mỗi ứng dụng classic có một probe heartbeat khai báo `file` tương đối so với `cwd` và `maxAgeMs` (1 giây–24 giờ). Hãy kết hợp nhiều kiểm tra nghiệp vụ vào báo cáo đó. Các ứng dụng bootstrap báo cáo công việc đã hoàn thành thông qua `hooks.onHealthCheck`. Xem [ví dụ về readiness và heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Trình theo dõi hệ thống tệp so sánh toàn bộ từng phân đoạn đường dẫn: `['test']` loại trừ một thư mục test; `['test/**']` không phải là glob và không khớp với phân đoạn nào. Các giá trị mặc định bao gồm `node_modules`, `dist`, `.git` và các thư mục test. Thay đổi mã nguồn bootstrap sử dụng đồ thị import của trình biên dịch, bao gồm cả các thư viện workspace. Xem [công thức phát triển](./recipes.md) để biết cả hai chế độ theo dõi.

Watch là một chính sách cấp ứng dụng trong cùng một owner dùng chung. Các bản phát hành đã cài đặt bị loại trừ khỏi cả trình theo dõi lẫn biên dịch mã nguồn, ngay cả khi các ứng dụng khác đang dùng chế độ phát triển. `releaseRoot` của chúng đánh dấu ranh giới thực thi đã cài đặt; biên nhận khởi chạy và kiểm tra tính toàn vẹn vẫn xác thực các tệp của bản phát hành đó. Không thêm `releaseRoot` vào một mục mã nguồn để vượt qua bước kiểm duyệt phát hành.

`watch: false` tạm ngừng việc tự động build lại và khởi động lại đối với một mục mã nguồn; thao tác khởi động lại tường minh vẫn sẽ biên dịch mã nguồn TypeScript hiện tại của nó. Tắt watch sẽ chờ hủy bộ theo dõi và hủy các lượt khởi động lại tự động đang xếp hàng. Bật lại watch sẽ đối soát các thay đổi đã thực hiện trong lúc tắt mà không cần chỉnh sửa thêm lần nữa.

Nếu một ứng dụng được định nghĩa lại một cách tường minh trong khi một lượt khởi động lại đang dừng ứng dụng đó, yêu cầu khởi động lại trước đó sẽ bị hủy, kể cả khi định nghĩa lại giống hệt trước. Ứng dụng vẫn ở trạng thái dừng với định nghĩa hiện tại của nó; hãy kiểm tra và khởi động lại một cách tường minh. Chỉ riêng việc tắt watch toàn cục sẽ cho phép một lượt khởi động lại đã được tiếp nhận hoàn tất khi định nghĩa của ứng dụng không thay đổi.

Việc dừng và tiếp tục một stack đã cài đặt vẫn giữ nguyên bản phát hành đã xác minh của nó, độc lập với chính sách watch này. Những đảm bảo này đòi hỏi một execution owner đã được cập nhật; chỉ cập nhật controller sẽ không thể thay đổi bộ theo dõi vốn đã được nạp trong một owner cũ hơn.

### `IStackConfig` {#istackconfig}

Một stack khoanh vùng một môi trường bên trong một dự án. Quá trình khởi động và tự động khôi phục tiếp nhận các stack đã bật một cách độc lập: tính sẵn sàng của Docker cục bộ không chặn việc gắn kết từ xa hoặc các stack sử dụng hạ tầng bên ngoài. Lỗi cấp phát vẫn gắn với stack bị ảnh hưởng, stack này sẽ thử lại với cơ chế exponential backoff riêng từ một đến mười lăm phút. Các stack đang chạy và suy giảm vẫn nằm dưới sự giám sát ứng dụng; quá trình khôi phục không khởi động lại toàn bộ chúng.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  managedServiceGroups?: ReadonlyArray<{ app: string; service: string; group: string }>; // controller-generated allocation metadata for isolated internal groups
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

| Trường | Tác dụng |
| --- | --- |
| `type` | `local` — một host đơn; `remote` — một host từ xa đơn; `cluster` — đa node |
| `infrastructureOwnership` | `stack` (mặc định) sở hữu việc cấp phát/migration; `controller` là một phân bổ node không sở hữu được tạo tự động; `external` sử dụng các dịch vụ hiện có được cấu hình tường minh |
| `managedOrigin` | Liên kết project/stack nguồn bắt buộc đối với các phân bổ `controller`; không bao giờ được suy diễn từ basename của dự án |
| `managedServiceGroups` | Các liên kết `{ app, service, group }` do controller tạo và truyền tới các phân bổ node cho [các nhóm dịch vụ nội bộ cô lập](./infrastructure.md#isolated-internal-service-groups) |
| `watch` | Mặc định `true` cho các ứng dụng mã nguồn được quản lý; tắt tường minh khi cần thiết |
| `nodes` | Đối với `remote`/`cluster`: danh sách các thành phần `IStackNode` tham gia |
| `infrastructure` | Ghi đè theo từng stack đối với `infrastructure` của hệ sinh thái |
| `settings` | Tiền tố container, độ lệch cổng, env, mức log |
| `apps` | `'all'` hoặc danh sách tường minh — xác định ứng dụng nào trong hệ sinh thái chạy trong stack này |
| `portRange` | Tự động cấp phát cổng cho các dịch vụ trong stack nằm trong khoảng này |
| `serviceOverrides` | Ghi đè theo từng dịch vụ đối với hạ tầng đã khai báo (`external`, `docker`, `bareMetal`, `startupTimeout`, `critical: true`, `internalProbeAuth: 'basic' \| 'digest'`, `disabled`) |
| `capacity` | `StackCapacity` tùy chọn (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, tùy chọn `monthlyCostPerHost`) được dùng bởi `omnitron topology capacity` và cơ chế kiểm duyệt tạm dừng triển khai cuốn chiếu |
| `release` | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff` | Con trỏ cài đặt bản phát hành đã xác minh cục bộ tại bên nhận (không bao giờ được truyền qua RPC bàn giao) |

Các chế độ không sở hữu chỉ áp dụng cho các phân bổ ứng dụng cục bộ. Chúng giữ lại cấu hình kết nối tường minh của ứng dụng, từ chối các khai báo hạ tầng ở cấp stack và `serviceOverrides`, đồng thời bỏ qua các cấu hình mặc định hạ tầng của hệ sinh thái có thể thuộc về các stack khác. Việc khám phá yêu cầu không cấp quyền cho một node tạo các dịch vụ thay thế hoặc chạy migration của chúng. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership).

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

Mỗi node từ xa chạy daemon omnitron riêng của nó (thường với vai trò **slave**). Daemon master điều phối việc sao chép trạng thái thông qua dịch vụ `OmnitronSync`.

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

| Chiến lược | Hành vi |
| --- | --- |
| `one_for_one` | Chỉ khởi động lại ứng dụng bị sập; các ứng dụng khác tiếp tục chạy |
| `one_for_all` | Khởi động lại toàn bộ ứng dụng khi có một ứng dụng bị sập (khởi động lại stack nguyên tử) |
| `rest_for_one` | Khởi động lại ứng dụng bị sập + mọi ứng dụng được khởi động sau nó (khắc phục theo tầng) |

Mặc định: `one_for_one` / `5` lần khởi động lại / cửa sổ `60 000` ms / exponential backoff `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Trường | Tác dụng |
| --- | --- |
| `healthCheck.interval` | Tần suất chạy probe (mặc định 15 giây) |
| `healthCheck.timeout` | Thời hạn cho mỗi probe (mặc định 5 giây) |
| `metrics.interval` | Nhịp độ lấy mẫu (mặc định 5 giây) |
| `metrics.historyMaxAge` | Thời gian lưu trữ lịch sử bền vững (mặc định `7d`); Titan xác thực khoảng thời gian này. Trên các master được quản lý có `storageRoots` ảo, `ControllerMetricsStorage` bảo vệ phần dự trữ của host và điều chỉnh nhịp độ lưu trữ ([khả năng quan sát](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention` | Thiết lập dạng số cũ; không điều khiển kho lưu trữ bền vững |
| `alertSink` | Đích gửi Netron tùy chọn `{ app, service, method, host? }` cho các cảnh báo của daemon |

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

`maxSize` và `maxFiles` giới hạn các **tệp** đã xoay vòng trên đĩa. `databaseRetentionDays` giới hạn **bảng** dữ liệu — một kho lưu trữ khác với cơ chế lỗi khác, và trước khi tùy chọn này tồn tại thì bảng không hề có giới hạn nào: host phát triển đã đạt tới 13 GB `logs`. Hai tuần đủ dài để điều tra một sự cố từ cuối tuần và đủ ngắn để bảng không trở thành thứ lớn nhất trên đĩa.

Chính sách lưu giữ xóa các hàng dữ liệu; nó không thu nhỏ tệp. Postgres giữ lại các trang đã giải phóng bên trong bảng và tái sử dụng chúng, vì vậy một bảng từng phình to vẫn giữ nguyên kích thước lớn trên đĩa — `doctor` báo cáo riêng tình trạng này là `db.bloated` và hướng dẫn bạn thu hồi dung lượng bằng `VACUUM FULL` hoặc `pg_repack`. Một bảng `logs` lớn hơn nhiều so với số hàng đang hoạt động đồng nghĩa với việc chính sách lưu giữ đang chạy đúng và dung lượng đơn giản là chưa được trả lại cho hệ điều hành.

Daemon **tắt** cơ chế lưu giữ khi khóa này vắng mặt trong cấu hình mà nó nhận được — một giá trị mặc định chọn sai bên trong bộ thu thập có thể xóa mất lịch sử mà không ai yêu cầu xóa. Các cấu hình được nạp theo cách thông thường sẽ mang giá trị mặc định ở trên; cấu hình lắp ráp thủ công thì không.

Các ghi đè theo từng ứng dụng nằm trong `IAppDefinition.observability.logging` (xem `defineSystem` bên dưới).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Khi được cấu hình, Omnitron cấp phát một container gateway OpenResty/Lua cho mỗi stack — đóng vai trò reverse proxy, chế độ bảo trì (điều khiển từ Redis), giới hạn tốc độ, và hỗ trợ PoW captcha trong tương lai.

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
| `requires`       | `IAppRequirements` *(đã lỗi thời; hãy dùng `omnitronConfig.infrastructure` trong `config/default.json`)*                            |          |
| `auth`           | Cấu hình auth manager / JWT cấp ứng dụng                                                                                            |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — hạ tầng khai báo (database, redis, s3, các service tùy chỉnh)                                                 |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — trọng tâm của `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Mỗi mục trở thành đúng một fork (hoặc một pool gồm N fork khi `instances > 1`).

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

- `expose: true` — Omnitron tự động phát hiện metadata `@Service` từ tiến trình này và đăng ký một proxy trong ngữ cảnh Netron riêng của ứng dụng. Các pool sử dụng điều phối cân bằng tải; các singleton bám theo tiến trình con hiện tại của chúng.
- `access: [...]` — danh sách tên service Netron mà tiến trình này cần. Quá trình bootstrap sẽ inject các proxy vào DI dưới `createToken('topology:{ServiceName}')`.

Tên service được phân giải trong phạm vi một lần khởi chạy ứng dụng. Các tên giống nhau trong một dự án hoặc stack khác là độc lập; các provider trùng lặp bên trong cùng một ứng dụng sẽ làm khởi động thất bại. Xem [cô lập service ứng dụng](./topology.md#application-service-isolation).

`access` khai báo các proxy anh em được inject. Các tiến trình trong cùng một ứng dụng dùng chung namespace service riêng của ứng dụng đó. Nó không tạo ra cơ chế cô lập ở cấp hệ điều hành hay phân quyền theo từng phương thức giữa các tiến trình anh em đó.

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

Đặt `transports.http.port` hoặc `.websocket.port` để mở Netron trên các giao thức đó từ chính tiến trình này.

#### Co giãn quy mô (chế độ pool, `instances > 1`) {#scaling-pool-mode-instances--1}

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

Chiến lược `auto` sử dụng trình tự động co giãn `titan-pm` — bộ điều phối sẽ thêm / bớt worker dựa trên các ngưỡng mục tiêu (mặc định là `maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`, `queueThreshold: 10`, và `cooldownPeriod: 30_000` khi bỏ qua). `fixed` giữ nguyên số lượng `instances` đã khai báo bất kể tải.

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

`auth: false` tắt một cách tường minh; nếu bỏ qua sẽ kế thừa cấu hình xác thực của ứng dụng.

### `OmnitronAppConfig` — hạ tầng khai báo (`config/default.json` theo từng ứng dụng) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Nằm trong `config/default.json` dưới khóa `omnitron` (không phải trong `bootstrap.ts`):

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
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` không được đọc; mỗi ứng dụng được cấp cơ sở dữ liệu riêng trong container PostgreSQL dùng chung của stack) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` không được đọc; mỗi ứng dụng dùng chung container Redis của stack với một chỉ số DB được gán riêng) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — các container tùy chỉnh |

`services` bật các năng lực dùng chung mà daemon tự đấu nối giúp bạn thay vì hạ tầng do daemon cấp phát:

| Cờ | Thành phần được đấu nối |
| ---- | ------------- |
| `discovery` | Đăng ký ứng dụng với service discovery |
| `notifications` | Kết nối ứng dụng tới cơ sở dữ liệu Redis của notifications |
| `pricing` | Inject `pricingRedis` — host, port, password và **chỉ số cơ sở dữ liệu Redis riêng của ứng dụng pricing** — để ứng dụng này có thể đọc dữ liệu giá trực tiếp tại nguồn thay vì hỏi qua RPC |

`pricing` là cờ đáng chú ý: nó được thiết kế để dùng xuyên ứng dụng, chỉ số cơ sở dữ liệu do daemon cấp phát chứ không phải do bạn tự viết, và không có cơ chế nào khác cấp cho một ứng dụng quyền kết nối vào Redis của ứng dụng khác.

Omnitron đọc các cấu hình này, cấp phát phần hạ tầng còn thiếu và inject các biến môi trường đã được phân giải (`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`) vào ứng dụng khi khởi động. Ứng dụng không bao giờ hardcode địa chỉ hạ tầng.

→ Tài liệu tham khảo đầy đủ: [Hạ tầng](./infrastructure.md).

### Các hook vòng đời {#lifecycle-hooks}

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

Các hook cấp tiến trình ghi đè hook cấp ứng dụng. Đối với các entry là class module (bao gồm cả named export), `afterCreate(app, RootModule)` nhận đúng `ModuleConstructor` đã được nạp truyền vào `Application.create` để các binding cục bộ của worker và [`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations) dùng chung danh tính class mà không gặp lỗi lệch double-bundle (tham số này không có đối với fallback dạng factory hoặc namespace; các hook `afterCreate(app)` một tham số hiện có vẫn tương thích). Dùng `beforeStart` để kiểm tra tính hợp lệ của schema, dùng `prepare` (cùng với `activation: 'after-ready'` trên các tiến trình đơn thể, thay cho `afterStart`) để chặn việc kích hoạt cho đến khi worker và probe đã sẵn sàng được xác minh (khi bất kỳ tiến trình nào khai báo `activation`, `shutdown.timeout` mặc định trở thành `15_000` ms / `PREPARED_SHUTDOWN_MS`), dùng `afterStart` để làm ấm cache, và `onHealthCheck` để đưa các kiểm tra tùy chỉnh lên health probe. Các bootstrap worker đã cài đặt được gán vào một nhóm service cô lập cũng nhận được `observeInternalGroup?: (group: string) => Promise<RuntimeInternalGroupObservation>` trên `InstalledRuntimeContext` đã xác minh (`RUNTIME_CONTEXT` từ `@omnitron-dev/omnitron/runtime`), trả về trạng thái service đã ghim và `workersReady: boolean` để các tác vụ nền có thể chờ xác nhận từ các worker đồng cấp. Hãy trả về các `checks` có tên kèm giá trị `message` mang tính hành động cụ thể: các trường tùy ý như `details` không thuộc hợp đồng kiểm tra sức khỏe của tiến trình. Daemon giữ nguyên tên và thông điệp của các kiểm tra cho cả CLI và Console. Xem [khả năng sẵn sàng theo miền](./diagnostics.md#domain-readiness).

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

Các route tùy chỉnh hoạt động song song với các service được Netron mở ra trên cùng một HTTP transport.

## Cấu hình daemon — `IDaemonConfig` (không phải project-config) {#daemon-config--idaemonconfig-not-project-config}

Cấu hình riêng của daemon — đường dẫn, cổng, vai trò, cluster, secret, health-monitor — **không** nằm trong `omnitron.config.ts`. Các giá trị mặc định được tích hợp sẵn (xem [Daemon / cấu hình mặc định](./daemon.md#daemon-configuration)). Hãy lưu chính sách cấp instance được hỗ trợ trong `~/.omnitron/config.json` (hoặc `OMNITRON_HOME` đã chọn). Các cờ CLI và biến môi trường chỉ ghi đè những thiết lập mà chúng công khai tường minh. Đây là các thiết lập lúc khởi động, không phải thay đổi trực tiếp khi đang chạy.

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

Ba thiết lập cấp instance bổ sung được lưu trong `SavedDaemonConfig` (`~/.omnitron/config.json`) thay vì trực tiếp trên `IDaemonConfig`: `webapp?: boolean` (có tự động khởi động máy chủ Console hay không), `releaseStore?: ReleaseStoreConfig` (kho artifact tương thích S3 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`), và `storageRoots?: StorageRootPolicy` (danh tính hệ thống tệp cục bộ theo instance được lưu bởi `omnitron storage roots`, có thể khởi tạo ban đầu qua `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` và `OMNITRON_STORAGE_SCRATCH_ROOT`, không bao giờ được hợp nhất vào các thiết lập daemon hiển thị qua RPC, và cũng kích hoạt [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) trên các master được quản lý khi cấu hình ở chế độ ảo).

### Chính sách sao lưu cơ sở dữ liệu {#database-backup-policy}

Hợp nhất trường này vào tệp `config.json` hiện có của daemon, đồng thời giữ nguyên các thiết lập khác và quyền truy cập tệp riêng tư:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Giá trị là một số nguyên dương tính bằng mili-giây, tối đa `86400000` (24 giờ). Nếu bỏ qua sẽ mặc định là 30 phút. Cùng một hạn mức thời gian này áp dụng cho mỗi lần dump và khôi phục PostgreSQL cục bộ hoặc Docker, bao gồm các luồng dữ liệu, nén và xuất bản tệp bền vững. Giá trị không hợp lệ sẽ từ chối khởi động trước khi RPC sao lưu và các lịch trình khả dụng. Truyền tải đối tượng S3 và kho lưu trữ Tor không sử dụng thiết lập này.

Nạp chính sách đã thay đổi thông qua một lần khởi động lại có kế hoạch hoặc một quy trình [thay thế backend](./backend-handoff.md) đã được rà soát. Đọc giá trị `databaseTimeoutMs` hiệu lực và lượt chạy theo lịch gần nhất bằng lệnh `omnitron backup schedules --json`. Thời hạn này bao gồm cả thời gian ghi một bản lưu trữ đang tăng kích thước. Khi hết hạn, thông tin chẩn đoán sẽ báo cáo giai đoạn hiện tại và số byte của bản lưu trữ đã xử lý. Đối với bản dump gzip, con số này là số byte đã nén. PostgreSQL báo cáo tiến độ truyền dữ liệu chưa nén một cách riêng biệt. Hãy xác nhận rằng bộ nhớ lưu trữ có đủ dung lượng cho toàn bộ bản lưu trữ khi tăng hạn mức thời gian. Các câu lệnh SQL đã được áp dụng trước khi quá trình khôi phục hết hạn vẫn có thể còn lại trong cơ sở dữ liệu. Xem [sao lưu và khôi phục](./cli.md#backups).

#### Loại trừ cơ sở dữ liệu cục bộ khỏi các bản dump theo lịch {#scheduled-database-exclusions}

Mã nguồn 0.4.13 bổ sung `backups.scheduledDatabaseExclusions` vào tệp `config.json` của daemon. Đặt trường này thành danh sách các mục tiêu chính xác theo dạng `project/stack/database`. Một mục chỉ định `project/stack` sẽ bao phủ mọi cơ sở dữ liệu PostgreSQL thuộc stack đó trên máy chủ này. Ví dụ, lập trình viên có thể loại trừ một cache có thể tái tạo và một môi trường nháp trong khi lịch chạy hằng giờ hiện tại vẫn tiếp tục bảo vệ các cơ sở dữ liệu khác.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Một danh sách bị bỏ qua hoặc rỗng sẽ bao gồm mọi cơ sở dữ liệu đủ điều kiện. Daemon áp dụng chính sách này khi khởi động cho các lượt chạy theo lịch `all`, `full` và từng cơ sở dữ liệu đơn lẻ. Các bản sao lưu control-plane, daemon-state và các tài nguyên khác vẫn giữ nguyên phạm vi bình thường. Sau khi khởi động lại có rà soát hoặc thay thế backend, `omnitron backup schedules --json` hiển thị các mục loại trừ đã nạp, các cơ sở dữ liệu tiếp cận được nằm trong phạm vi của chúng, và các mục loại trừ được ghi nhận bởi mỗi lượt chạy. Thao tác sao lưu và khôi phục thủ công vẫn sử dụng nguồn gốc cơ sở dữ liệu đã ghi nhận. Cơ chế xoay vòng theo lịch vẫn giữ lại các bản lưu trữ thuộc về một cơ sở dữ liệu bị loại trừ. Nó cũng bảo toàn các bản lưu trữ cũ hơn khi nguồn gốc đã ghi nhận của chúng có thể khớp với một mục loại trừ. Các cơ sở dữ liệu khác vẫn duy trì chế độ xoay vòng bình thường.

## Các DTO thời gian chạy (do RPC trả về) {#runtime-dtos-returned-by-rpc}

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

Được định nghĩa trong `src/config/types.ts` — tham khảo tệp đó để xem cấu trúc trường chính xác (`AggregatedHealthDto.apps[name]` cũng bao gồm trường tùy chọn `observedAt`). CLI và webapp sử dụng trực tiếp chúng thông qua `DaemonClient` có kiểu dữ liệu tĩnh.

## Kiểm tra hợp lệ {#validation}

`defineSystem()` kiểm tra tính hợp lệ đồng bộ tại thời điểm nạp mô-đun bằng cách sử dụng `validateProcessTopology` (cũng được xuất từ `@omnitron-dev/omnitron` và `@omnitron-dev/omnitron/config`):

| Kiểm tra | Ném lỗi |
| --------------------------------------------- | ----------------------------------------------- |
| Thiếu `name` hoặc không phải chuỗi | `DefineSystemError` |
| `processes` rỗng | `DefineSystemError('At least one process must be defined')` |
| Bộ mô tả tiến trình không phải plain object hoặc có thuộc tính không liệt kê được (non-enumerable) | `DefineSystemError` (`validateProcessTopology`) |
| Tiến trình không có `name` | `DefineSystemError('Every process must have a name')` |
| Tiến trình không có `module` | `DefineSystemError('Process X must have a module path')` |
| Trùng tên tiến trình | `DefineSystemError('Duplicate process name X')` |
| Cổng HTTP không phải số nguyên trong khoảng 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| Cổng WebSocket không phải số nguyên trong khoảng 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Cổng HTTP/WS cố định với `instances > 1` hoặc địa chỉ bind chồng chéo (`0.0.0.0`, `[::]`, IPv6 đã chuẩn hóa) | `DefineSystemError` (`validateProcessTopology`) |
| Giới hạn tự động mở rộng (auto-scaling) không hợp lệ (phải thỏa mãn `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` với `instances > 1`, thiếu `hooks.prepare` hoặc kết hợp với `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` trên tiến trình không có cổng HTTP/WS hoặc chính sách không thể tuần tự hóa (non-serializable) | `DefineSystemError` (`validateRateLimits`) |

Các cấu hình không hợp lệ sẽ thất bại tại `import('bootstrap.js')` — daemon hiển thị lỗi và đánh dấu ứng dụng là `errored`.

## Hành vi của bộ nạp {#loader-behaviour}

`loadEcosystemConfig(cwd)` trong `loader.ts` kiểm tra `omnitron.config.ts`, `omnitron.config.js` và `omnitron.config.mjs` **trực tiếp bên trong `cwd`** — nó không duyệt ngược lên các thư mục cha. Khi chạy `omnitron up`, quá trình phân giải sẽ kiểm tra theo thứ tự:

1. `--config <path>` được chỉ định tường minh.
2. `--project <name>` được chỉ định tường minh trong registry dự án.
3. Dự án đã đăng ký khớp với `cwd` (`omnitron.config.ts` nằm trực tiếp trong `cwd`).
4. Dự án đã đăng ký đầu tiên, sau đó là `loadEcosystemConfig(cwd)`.

Các stack do người dùng định nghĩa được lưu trong `omnitron.stacks.json` tại thư mục dự án sẽ được gộp bên dưới các khai báo từ `omnitron.config.ts` (`config.stacks` được ưu tiên hơn khi trùng tên). `@omnitron-dev/omnitron/config` cũng xuất `createOmnitronConfigSchema(z)` (trình xác thực Zod cho khối `omnitron` trong `config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`, `DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` và `DAEMON_SERVICE_ID`.

`cwd` trên `IEcosystemAppEntry` được tự động gán thành thư mục chứa cấu hình đã khai báo ứng dụng — các đường dẫn tương đối bên trong mục khai báo ứng dụng sẽ được phân giải theo thư mục gốc của dự án, không phải thư mục làm việc của daemon. Hiếm khi cần ghi đè thủ công.

## Cấu trúc thư mục khuyến nghị {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — sản phẩm biên dịch
  - `ingest/`
- `infra/`
  - `nginx/` — các cấu hình gateway (được tham chiếu bởi ecosystem.gateway)
- `package.json`
:::

## Các mẫu thiết kế cần tránh {#anti-patterns}

- **Đặt secret vào `omnitron.config.ts`.** Tệp này được commit lên kho mã nguồn. Hãy dùng `omnitron secret set` và đọc qua `process.env` bên trong ứng dụng.
- **Trộn lẫn `bootstrap` và `script` trên cùng một ứng dụng.** Hãy chọn một: `bootstrap` cho mã mới, `script` chỉ dành cho các ứng dụng classic cũ.
- **Gán cứng số cổng giữa các stack.** Hãy sử dụng `portOffsets` để dev / staging có thể chạy song song trên cùng một máy chủ.
- **`instances > 1` mà không có `topology.expose`.** Các pool worker sẽ không thể được các tiến trình anh em nhìn thấy nếu thiếu `expose`. Hãy thêm nó vào hoặc bỏ pool đi.
- **Đặt `critical: true` ở mọi nơi.** Khi đó bất kỳ vòng lặp khởi động lại nào bị cạn kiệt số lần thử cũng sẽ đánh dấu ứng dụng là `crashed` và leo thang lên supervisor của nó (cho ngừng hoạt động các tiến trình con anh em theo cơ chế `one_for_all` / `rest_for_one`, mà không làm tắt daemon hay các ứng dụng không liên quan). Chỉ dành `critical` cho các tiến trình hoặc ứng dụng mà sự vắng mặt của chúng thực sự làm vô hiệu hóa cả stack.
- **Chỉnh sửa thủ công `config/default.json` để thêm hạ tầng** thay vì sử dụng `OmnitronAppConfig`. Schema được kiểm tra hợp lệ tự động — khai báo theo chuẩn là hướng đi đúng.

## Chính sách SSH tương tác {#interactive-ssh-policy}

`IDaemonConfig.terminal` chấp nhận `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` và `disconnectTimeoutMs` khi khởi tạo hoặc khởi chạy daemon theo chương trình (`DaemonStartOptions`). Các giá trị này không được đọc từ `omnitron.config.ts`. Xem [bảng chính sách SSH và các giá trị mặc định](./terminal.md#session-lifetime-and-limits).


## Xuất không gian làm việc tệp {#file-workspace-exports}

`files` trong `~/.omnitron/config.json` cấu hình quyền truy cập tệp của quản trị viên trên từng node; đây không phải là thiết lập ecosystem của dự án. Nếu bỏ qua, hệ thống tệp `/` sẽ được mở trong phạm vi quyền OS của daemon. Đặt `enabled: false` hoặc `roots: []` để tắt tính năng xuất. Mảng `roots` tường minh sẽ thay thế mặc định bằng các mục `{ id, label, path, readOnly?, protectedPaths? }` (tối đa 128 đường dẫn được bảo vệ tương đối theo gốc cho mỗi root). Xem [Không gian làm việc tệp](./files.md#configure-access-per-node) để biết các ví dụ cấu hình và giới hạn.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — những gì các cấu hình này điều khiển
- [Daemon](./daemon.md) — cấu hình riêng và vòng đời
- [Orchestrator](./orchestrator.md) — `defineSystem` trở thành gì khi khởi chạy
- [Hạ tầng](./infrastructure.md) — tìm hiểu sâu về `OmnitronAppConfig`
- [CLI](./cli.md) — các lệnh đọc cấu hình này
