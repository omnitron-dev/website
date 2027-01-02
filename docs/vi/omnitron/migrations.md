---
id: "vi/omnitron/migrations"
slug: "/vi/docs/omnitron/migrations"
title: "Di trú cơ sở dữ liệu"
description: "Định nghĩa, kiểm tra và thực thi các migration cơ sở dữ liệu thông qua API và CLI dùng chung của Omnitron."
locale: "vi"
canonicalId: "omnitron/migrations"
canonicalSha256: "6a498271297cea00"
---

# Di trú cơ sở dữ liệu {#database-migrations}

Sử dụng `@omnitron-dev/omnitron/migration` để định nghĩa, thực thi và kiểm tra
migration. `omnitron migrate` sử dụng cùng API đó. Các ứng dụng không cần một
dependency Kysera riêng biệt hay một CLI migration thứ hai.

## Bắt đầu với một cấu hình duy nhất {#start-with-one-configuration}

Cài đặt Omnitron và driver mà ứng dụng của bạn sử dụng. Ví dụ PostgreSQL này
mượn một pool thông qua một adapter hẹp; nó không khởi tạo Titan DI hay khởi
động daemon.

```typescript title="omnitron.migrations.ts"
import { Pool } from 'pg';
import {
  defineMigrationConfig, defineSqlMigration, createPostgresMigrationDatabase,
} from '@omnitron-dev/omnitron/migration';
import { describeError } from '@omnitron-dev/omnitron/diagnostics';

export default defineMigrationConfig({
  name: 'application',
  migrations: [
    defineSqlMigration('001_widgets',
      'CREATE TABLE widgets (id integer PRIMARY KEY, label text NOT NULL)',
      'DROP TABLE widgets'),
  ],
  async connect() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1,
      connectionTimeoutMillis: 5_000 });
    pool.on('error', error => console.error(describeError(error)));
    const db = createPostgresMigrationDatabase(pool);
    return { db, close: async () => { try { await db.destroy(); } finally { await pool.end(); } } };
  },
});
```

```bash
omnitron migrate status
omnitron migrate up --dry-run
omnitron migrate up
omnitron --json migrate verify
omnitron migrate down --steps 1
```

`--config path/to/config.ts` chọn một cấu hình khác. Lệnh mặc định là
`status`; thao tác kiểm tra không bao giờ áp dụng migration. `--daemon` chọn
tường minh registry và cơ sở dữ liệu của daemon. Tùy chọn này không thể kết hợp
với `--config`. `--to NAME` áp dụng một tiền tố bao gồm cả mục đích đến;
`--steps N` chỉ hợp lệ cho `down`. Các tham số không hợp lệ hoặc xung đột sẽ
báo lỗi trước khi mở cơ sở dữ liệu.

`verify` thoát với mã 2 khi có định nghĩa bị thay đổi, tệp bị thiếu **hoặc
checksum không xác định**. Một thao tác thành công thoát với mã 0; các lỗi
khác dùng mã thoát khác 0 và bao gồm nguyên nhân cùng hướng dẫn khắc phục. Đầu
ra JSON tuân theo hợp đồng `{ ok, data }` / `{ ok: false, error, diagnostic }`
thông thường của Omnitron.

Việc ghi migration trực tiếp qua CLI đòi hỏi thẩm quyền vòng đời độc lập
(standalone lifecycle authority). Trên một controller đã đăng ký (enrolled
controller), hãy sử dụng [kế hoạch lược đồ backend](./cli.md#backend-replacement)
cho các thay đổi lược đồ của daemon. Đối với hệ sinh thái độc lập cung cấp các
script migration theo gói, `omnitron infra migrate --dry-run` liệt kê các gói
đã phân giải theo thứ tự phụ thuộc.

## Các đảm bảo và giới hạn {#guarantees-and-limits}

| Cơ chế | Hành vi |
| --- | --- |
| Thực thi | Kysera sở hữu engine duy nhất, bao gồm cả CLI và các API tương thích với Titan |
| Khóa PostgreSQL | Một kết nối được ghim (pinned connection) giữ advisory lock và thực thi migration; pool một kết nối vẫn hoạt động |
| Tính nguyên tử mặc định | Mỗi nội dung migration, dòng lịch sử và checksum được commit cùng nhau |
| Tính nguyên tử theo lô | `transactionMode: 'batch'` commit toàn bộ thao tác cùng lúc; yêu cầu hỗ trợ transaction và dừng khi có lỗi |
| Kiểm tra | `status`, `inspect` và chạy thử (dry run) không tạo bảng hay tiếp nhận lịch sử |
| Tính toàn vẹn | Các định nghĩa SQL có digest nội dung; các callback tùy ý phải cung cấp một `checksum` ổn định |
| Rollback | Thiếu định nghĩa hoặc thiếu handler `down` sẽ từ chối toàn bộ kế hoạch trước khi thực hiện bất kỳ rollback nào |
| Thử lại | Không tự động thử lại mù quáng sau một lỗi kết nối mơ hồ; hãy kiểm tra lịch sử bền vững trước |
| Dọn dẹp | Các lệnh tự đóng những kết nối thuộc sở hữu của chúng và bảo toàn cả lỗi thao tác lẫn lỗi dọn dẹp |

Các lần thực thi migration mới trên PostgreSQL của daemon và SQLite cục bộ
ghi lại checksum thông qua chính engine đó. Các định nghĩa daemon dạng thủ tục
cũ hơn mang các digest nguồn SHA-256 được khai báo sẵn, được đối chiếu với tệp
nguồn bất biến của chúng trong CI; quá trình biên dịch (transpilation) và đường
dẫn cài đặt không làm thay đổi chúng. Các định nghĩa SQL mới sử dụng
`defineSqlMigration` để suy xuất digest trực tiếp từ mã SQL.

Một cơ sở dữ liệu mới tinh phải vượt qua `omnitron --json migrate up --daemon`
theo sau bởi `omnitron --json migrate verify --daemon`. Các dòng nhật ký
(journal) cũ không có checksum vẫn giữ trạng thái `unverified`: cả thao tác kiểm
tra lẫn một lần chạy `up` khác đều không tự tạo ra tính toàn vẹn lịch sử hay
thay thế thời gian thực thi đã ghi nhận. Nội dung migration và lịch sử hiện có
không bị viết lại khi thêm khai báo checksum. Việc cập nhật một daemon có các
khai báo này đòi hỏi một guardian hỗ trợ
[quá trình chuyển đổi metadata có kiểm tra](./backend-handoff.md#checksum-metadata-on-existing-migrations).
CLI ứng viên sẽ báo cáo nếu phát hiện guardian cũ hơn trước khi thay đổi trạng
thái vòng đời; bước này tách biệt với việc áp dụng migration lược đồ hay tiếp
nhận các mã băm lịch sử.

PostgreSQL và SQLite hỗ trợ thay đổi lược đồ có tính giao dịch
(transactional). DDL của MySQL có thể commit ngầm định, nên chế độ batch từ
chối MySQL. SQLite không có advisory lock liên tiến trình: các tiến trình ghi
đồng thời có thể thất bại với lỗi bận (busy error). Hãy tuần tự hóa các đợt
triển khai và xử lý lỗi đó một cách tường minh. Một tiến trình sở hữu driver
pool phải theo dõi cả các sự kiện lỗi bất đồng bộ của pool lẫn các promise truy
vấn bị từ chối.

Chế độ batch nhận một handle cơ sở dữ liệu gốc (root database handle), không
phải một transaction do bên gọi sở hữu. Các hook hoàn tất của plugin chạy sau
khi batch đã commit. `MigrationHookError.applied` có nghĩa là thay đổi cơ sở
dữ liệu đã được commit dù observer của nó bị lỗi: đừng chạy lại phần thân
migration để sửa một observer.

## Áp dụng cho ứng dụng hiện có {#adopt-an-existing-application}

Bảo toàn nhật ký (journal) đã triển khai, tên phiên bản, cách mã hóa checksum
và danh tính khóa (lock identity). Không tạo nhật ký thứ hai hay suy diễn việc
thực thi từ sự tồn tại của các bảng.

```typescript
import { createMigrationRunner, createMigrationHistory } from '@omnitron-dev/omnitron/migration';

const runner = createMigrationRunner(db, migrations, {
  advisoryLockKey: 'application.schema',
  history: createMigrationHistory({
    tableName: 'schema_migrations', keyColumn: 'version', keyType: 'integer',
    executedAtColumn: 'applied_at', checksumTable: 'schema_migration_checksums',
  }),
});
```

Các danh tính khóa dạng văn bản sử dụng `hashtext` của PostgreSQL, tương thích
với các ứng dụng trước đây dùng `pg_advisory_xact_lock(hashtext(...))`. Hãy giữ
nguyên danh tính này trong suốt quá trình triển khai cuốn chiếu (rolling
deployment). Các ứng dụng mới sử dụng checksum nội tuyến (inline checksum) và
`execution_order` tăng đơn điệu; các nhật ký hiện có phải cấu hình để khớp với
bố cục thực tế của chúng. Adapter sẽ từ chối một cột sắp xếp được yêu cầu nếu
cột đó không tồn tại. Việc tra cứu lịch sử PostgreSQL tuân theo `search_path`
của kết nối; một giá trị `schema` tường minh sẽ ghim nhật ký vào schema đó. Một
bảng phụ (sidecar) lưu checksum được cấu hình chỉ được tạo khi ghi; thao tác
kiểm tra không bao giờ tạo nó. Các phương thức `MigrationHistory` tùy chỉnh hỗ
trợ các ràng buộc lưu trữ hiện có mà không cần triển khai lại việc thực thi,
transaction hay khóa.

Một dòng lịch sử không có checksum có trạng thái là **unverified**, không phải
bằng chứng cho thấy mã nguồn không đổi. Sau khi rà soát các artifact đã áp
dụng, hãy sử dụng các API tường minh `adoptChecksums()` hoặc `baseline(names)`
của runner. Cả hai đều lấy khóa migration; không API nào ghi đè lên một digest
đã tồn tại. Một baseline ghi nhận việc thực thi mà không chạy phần thân
migration, vì vậy nó đòi hỏi bằng chứng cho thấy lược đồ đã khớp sẵn.

`createHardenedRunner` và `runMigrationCli` bảo toàn định dạng nhật ký Titan,
khóa và checksum mã nguồn hàm trước đây cho các bản triển khai hiện có. Hành vi
tin cậy ở lần dùng đầu tiên (trust-on-first-use) và trôi lệch khi rollback
(rollback-drift) của chúng vẫn là các chính sách tương thích; các ứng dụng mới
nên sử dụng `createMigrationRunner`. Các constructor lỗi cũ được xuất dưới tên
`LegacyMigrationLockError` và `LegacyMigrationChecksumError`.

## Migration do stack sở hữu {#stack-owned-migrations}

Một phụ thuộc cơ sở dữ liệu không cấp quyền thay đổi lược đồ. Hãy khai báo một
chủ sở hữu migration duy nhất theo bí danh (alias) ứng dụng của nó; tên cơ sở
dữ liệu và thư mục gói có thể khác nhau:

```typescript
apps: [{ name: 'api-service', cwd: 'apps/api', bootstrap: 'src/bootstrap.ts' }],
infrastructure: {
  services: {
    postgres: {
      preset: 'postgres',
      config: {
        databases: {
          api: {
            migrate: [
              {
                app: 'api-service',
                config: 'src/database/portal.migrations.ts',
                releaseConfig: 'dist/database/portal.migrations.js',
              },
              {
                app: 'api-service',
                config: 'src/database/market.migrations.ts',
                releaseConfig: 'dist/database/market.migrations.js',
              },
            ],
          },
        },
      },
    },
  },
}
```

Một binding đơn lẻ có thể là một object thay vì một mảng. Kiểu `MigrationBinding`
được xuất từ `@omnitron-dev/omnitron`. Mỗi module xuất `defineMigrationConfig`
như đã minh họa ở trên. Bộ điều hợp lịch sử, cách mã hóa checksum và khóa của
nó vẫn độc lập; mảng chỉ định thứ tự thực thi, không phải một nhật ký hợp nhất.

`config` mang tính tương đối so với `cwd` được khai báo của ứng dụng. Quá trình
build gói thông thường phải xuất ra `releaseConfig` bên trong payload đã biên
dịch. Các bản phát hành cục bộ được chọn và các bản triển khai từ xa sử dụng
đúng thành phần đó của artifact đã xác minh. Các thành phần bị thiếu, bị thay
đổi hoặc thoát ra ngoài phạm vi sẽ bị từ chối thực thi; một bí danh được import
vẫn giữ nguyên gói của bên tạo ra nó. Không có cơ chế dự phòng quay về mã nguồn
checkout hay một migrator khác.

Cùng một kế hoạch đã chuẩn hóa điều khiển việc khởi động cục bộ, triển khai từ
xa và chẩn đoán. Trước khi cấp phát (provisioning), stack cục bộ xác thực
quyền sở hữu, đường dẫn và các đích kết nối đã phân giải. Trước kết nối
migration đầu tiên, mọi cấu hình được import và các định nghĩa của nó được phân
giải trong một tiến trình con cô lập. Các factory định nghĩa chỉ được phép tải
định nghĩa; `connect()` sở hữu việc tạo kết nối. Sau đó việc thực thi sử dụng
`executeMigrationOperation` từ chính SDK của ứng dụng. Các callback SQL và kết
nối vẫn có thể thất bại lúc chạy (runtime); kiểm tra trước (preflight) không
phải là bằng chứng đảm bảo migration sẽ thành công.

Một cấu hình nhận đầy đủ `DATABASE_URL` đã phân giải, bao gồm TLS và các tùy
chọn phiên (session options). Đường dẫn cơ sở dữ liệu phải khớp với cơ sở dữ
liệu đã khai báo. Các tham số truy vấn (query options) không thể thay thế
host, port, cơ sở dữ liệu hoặc thông tin xác thực của URL. Các chủ sở hữu xung
đột trên cùng một đích đã phân giải sẽ khiến kế hoạch bị từ chối. Việc phân giải
vault được quản lý vẫn thuộc hợp đồng môi trường hiện có của stack; các bí mật
(secrets) không bao giờ được truyền qua tham số dòng lệnh.

Quá trình chuẩn bị migration xác thực `settings.appEnv` đối với mọi ứng dụng
trong stack trước khi chọn các chủ sở hữu migration. Các ứng dụng không thực
hiện migration có thể có các ghi đè môi trường riêng; một tên ứng dụng không
xác định vẫn làm kế hoạch bị từ chối. Mỗi migrator được chọn chỉ nhận môi trường
ứng dụng đã phân giải của riêng mình, bao gồm các bí mật được quản lý, thay vì
môi trường của các thành viên khác trong stack.

Tất cả các chương trình được yêu cầu đều được chuẩn bị trước khi thực thi bất kỳ
chương trình nào. Một migration thất bại sẽ chặn việc kích hoạt ứng dụng ứng
viên, và một migration bị gián đoạn không bao giờ được tự động thử lại. Các
registry đã commit trước đó vẫn giữ nguyên trạng thái đã commit: không có
transaction toàn cục nào xuyên suốt các registry hoặc cơ sở dữ liệu. Hãy sử dụng
các thay đổi lược đồ tương thích ngược, bản sao lưu và `status`/`verify` trước
khi quyết định cách tiếp tục.

Các chủ sở hữu migration tường minh trên các stack từ xa phải nằm trên một node
duy nhất không mơ hồ, được xử lý trước các bên tiêu thụ (consumers). Nhiều chủ
sở hữu rải rác trên các node khác nhau sẽ bị từ chối trước khi cấp phát: luồng
triển khai hiện tại không có rào chắn migration toàn cục (global migration
barrier). Một ứng dụng được nhân bản (replicated) không bị rút gọn một cách âm
thầm về một chủ sở hữu migration tùy ý.

### Các script hiện có {#existing-scripts}

`migrate: true` giữ nguyên chương trình theo quy ước `src/database/migrate.ts` →
`dist/database/migrate.js`, với tên cơ sở dữ liệu làm bí danh ứng dụng của nó.
Đối với cách viết tương thích này, một `cwd` bị bỏ trống hoặc trỏ về root vẫn
giữ `apps/<database>`; một `cwd` khác được khai báo sẽ được ưu tiên. Script nhận
`DATABASE_URL` và các trường kết nối có tiền tố ứng dụng của bên tạo ban đầu.
Hợp đồng cũ (legacy contract) này không thể bảo toàn các tùy chọn truy vấn trên
URL và sẽ từ chối chúng thay vì âm thầm loại bỏ các thiết lập TLS hoặc định
tuyến. `migrationDir`, vốn chưa từng kiểm soát việc thực thi, sẽ bị từ chối kèm
hướng dẫn khắc phục là khai báo một binding tường minh.

Việc không cấu hình hoặc đặt `false` đồng nghĩa với không chạy migration. Các
node từ xa không còn suy diễn quyền từ `DATABASE_URL` hay sự hiện diện của một
script theo quy ước nữa. Các binding boolean cũ mô tả cơ sở dữ liệu cục bộ của
từng node; hãy sử dụng một chủ sở hữu tường minh cho cơ sở dữ liệu dùng chung.
Các phân bổ trên node không phải chủ sở hữu không bao giờ cấp phát hay thực
hiện migration cho các dịch vụ của controller của chúng.

### Xem trước và chẩn đoán {#preview-and-diagnosis}

Đối với một stack đã đăng ký, các migration chạy thông qua hợp đồng rà soát và
thực thi `OmnitronProject` của daemon (`reviewStackMigrations`, `migrateStack`,
`getStackMigration`):

```bash
# 1. Inspect resolved owners, migration bindings and review digest without DB writes:
omnitron --json infra migrate --stack sample/dev --dry-run

# 2. Stop applications while keeping database infrastructure online:
omnitron --json stack stop sample dev --keep-infrastructure --dry-run
omnitron --json stack stop sample dev --keep-infrastructure --review <stop-digest>

# 3. Execute that exact reviewed plan with a fresh operation UUID:
omnitron --json infra migrate --stack sample/dev \
  --review <migration-digest> \
  --request-id <operation-uuid>

# 4. Inspect an existing operation receipt without executing or releasing it:
omnitron --json infra migrate --stack sample/dev --status <operation-uuid>

# 5. Review and execute prepared local release migrations with a per-program ledger:
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json --dry-run
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json \
  --review <migration-digest> --request-id <operation-uuid>
```

Việc thêm `--release <id> --ledger <file>` (mảng JSON có thứ tự tối đa 512 KiB
cho mỗi chương trình migration) sẽ định tuyến qua
`OmnitronProject.reviewReleaseMigrations` và `migrateRelease`, xác thực sổ cái
(ledger) của từng chương trình đối chiếu với các binding PostgreSQL được giữ
lại, rà soát tối đa một thay đổi mount gateway chỉ đọc (`gatewayTransition`,
`activationAuthorized: false`), báo cáo các xung đột tài nguyên đang hoạt động
*trước* khi tắt ứng dụng (và kiểm tra lại ngay trước khi thực thi), đồng thời
chỉ chấp nhận bỏ qua dump không xác định đã được rà soát trên một container
PostgreSQL đã ngừng hoạt động một cách chắc chắn (`retiredBackup`).

Một lệnh trần `omnitron infra migrate --stack <project>/<stack>` không có
`--dry-run`, `--status`, hoặc đồng thời cả `--review <sha256>` và
`--request-id <uuid>` sẽ bị từ chối trước khi mở bất kỳ kết nối cơ sở dữ liệu
nào. Việc tái sử dụng một `--request-id` đã tồn tại không bao giờ chạy lại
migration; thay vào đó hãy kiểm tra trạng thái của nó bằng `--status <uuid>`.
Tham số tùy chọn `[app]` thu hẹp phạm vi rà soát hoặc thực thi xuống một bí
danh ứng dụng duy nhất. `--status` thoát với mã khác 0 bất cứ khi nào `state`
của biên nhận (receipt) không phải là `succeeded`.

Khi không có `--stack`, trên một hệ sinh thái độc lập không có chính sách
migration stack nào được đăng ký, `omnitron infra migrate [app] [--dry-run]`
phân giải các gói trong workspace có script `migrate` và chạy `pnpm run migrate`
một lần cho mỗi gói theo thứ tự phụ thuộc. Một chính sách `migrate: false` tường
minh không bao giờ rơi xuống chạy các script trong workspace.

Chẩn đoán stack trên Console và CLI hiển thị các chủ sở hữu và tính sẵn có của
chương trình mà không thực thi các cấu hình hay mở kết nối cơ sở dữ liệu. Quyền
truy cập cơ sở dữ liệu, tính tương thích lược đồ và việc hoàn tất migration vẫn
là các bằng chứng tách biệt nhau. Các worker lúc chạy (runtime workers) nên kiểm
tra lược đồ bắt buộc của chúng thông qua API runner chỉ đọc thay vì áp dụng DDL
khi khởi động.

## Kiểm tra bản phát hành hoàn trả trước lần ghi đầu tiên {#post-write-recovery}

Giả sử một bản phát hành mới thêm một cột và bắt đầu ghi dữ liệu vào đó. Ứng dụng đang chạy trước đó có thể không còn hiểu được các dòng đã lưu nữa. Hãy rà soát ba bản phát hành đã cấp trước khi lên lịch diễn tập.

| Vai trò | Câu hỏi |
| --- | --- |
| `incumbent` | Bản phát hành nào hiện đang phục vụ lưu lượng? |
| `candidate` | Bản phát hành đề xuất bổ sung những tệp migration nào? |
| `recovery` | Bản phát hành hoàn trả nào có thể bảo toàn lịch sử đó sau khi việc ghi dữ liệu bắt đầu? |

Điểm đầu vào phía máy chủ `@omnitron-dev/omnitron/recovery-review` đọc mã nguồn Git cục bộ, các manifest và tệp lưu trữ. Trình trợ giúp này trả về các đường dẫn migration cần kiểm tra trong QA.

```typescript
import {
  reviewPostWriteRecovery,
  type RecoveryReviewRequest,
} from '@omnitron-dev/omnitron/recovery-review';

export async function migrationsToRehearse(input: RecoveryReviewRequest) {
  const review = await reviewPostWriteRecovery(input);
  return review.addedMigrations;
}
```

Cung cấp `registeredRoot` là thư mục cấu hình vật lý tuyệt đối và `apps` là danh sách đầy đủ các bí danh tạo tác, bao gồm cả payload tĩnh. Mỗi vai trò cần có `release`, `manifestSha256`, `storeRoot` và `sourceRoot` riêng. Hãy sử dụng các byte manifest đã cấp và một bản checkout mã nguồn sạch có cùng tiền tố cấu hình với dự án đã đăng ký.

Sự không khớp có thể giúp phát hiện các tệp chưa được ghi nhận, mã nguồn bị thiếu hoặc checksum đã thay đổi. Hãy giữ lại các bản kiểm kê gốc và điều tra vai trò bị ảnh hưởng. `reviewHistoricalMigrationScope` có thể giải thích ranh giới bên tạo dữ liệu lịch sử cho một packer được hỗ trợ. Hàm này không cấp quyền triển khai.

Cùng điểm đầu vào `@omnitron-dev/omnitron/recovery-review` đó cũng xuất các trình trợ giúp khôi phục handler và xác minh bản ghi tiến trình được sử dụng trong quá trình thẩm định ngoại tuyến:

- `prepareHandlerRecovery(request)` và `stageHandlerRecoveryInputs(request, staging)` xác thực và chuẩn bị đầu vào thay đổi handler trên cả ba vai trò.
- `reviewHandlerRecovery(request, proof)` kiểm tra kế hoạch khôi phục đã chuẩn bị so với bằng chứng phát lại đã thu thập (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` xác thực các đầu vào cấu hình esbuild đã ghim (`EsbuildProfile`, `EsbuildPins`) trên các tạo tác phát hành.
- `verifyRecoveryTranscript(input)` xác minh bản ghi tiến trình khôi phục đã lưu so với kết quả thẩm định kỳ vọng (`RecoveryQualificationExpected`).

Một lần rà soát mã nguồn thành công vẫn để ngỏ câu hỏi về tính tương thích dữ liệu. Hãy chạy Pipeline thẩm định khôi phục trong môi trường QA cô lập, thực hiện các thao tác ghi mới và kiểm tra bản phát hành hoàn trả với các dòng dữ liệu đó. Lưu giữ ID lần chạy thành công và probe commit (`probeCommit` chấp nhận đầy đủ Git OID dạng chữ thường 40 ký tự SHA-1 hoặc 64 ký tự SHA-256 trong cả Console lẫn `reviewedDeploymentRecovery`). Xem [yêu cầu bằng chứng phát hành](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/README.md#check-three-issued-releases-offline).

## Migration PostgreSQL bổ sung đã được rà soát và chủ sở hữu dữ liệu {#reviewed-additive-postgres-migrations}

Các bước kiểm tra triển khai `preserve` và `seamless` thông thường sẽ từ chối việc bổ sung vào lịch sử migration. Để áp dụng một migration PostgreSQL bổ sung đã được rà soát trên bản phát hành đang hoạt động bất biến **A** (bản hiện hành), bản ứng viên đã chuẩn bị **B** và bản phát hành hoàn trả riêng biệt đã chuẩn bị **C** (dùng chung lịch sử migration và các tệp tĩnh của B trong khi vẫn có thể phục vụ dữ liệu do B ghi), hãy sử dụng `pnpm exec xec migrate-release` cùng với một chủ sở hữu dữ liệu PostgreSQL được cài đặt độc lập trên máy nhận.

### Điều kiện tiên quyết {#reviewed-additive-prerequisites}

- Thông tin đăng nhập cơ sở dữ liệu tách biệt giữa ứng dụng và migration, kèm cơ chế kiểm soát bên ngoài đối với tất cả các tiến trình ghi.
- Điểm khôi phục đã xác minh và bộ lưu trữ nhật ký kiểm toán trên controller.
- Bằng chứng diễn tập QA đầy đủ và bị gián đoạn trong môi trường cô lập (bao gồm phát lại) được tạo bởi một định nghĩa Pipeline đã rà soát và được kiểm tra trước khi đăng ký.
- Các triển khai hiện có giữ nguyên chính sách migration hiện tại cho đến khi được đăng ký tường minh; CLI không thể tự đăng ký chủ sở hữu dữ liệu trên máy chủ.

### Quy trình vận hành {#reviewed-additive-workflow}

1. **Chuẩn bị bản phát hành hoàn trả cùng SDK (khi cần):** sử dụng `pnpm exec xec recovery-handlers --dry-run` (sau đó là `--review <digest>`) để chuẩn bị các bản thay thế handler TypeScript đã được rà soát đối chiếu với commit B vào một Git ref riêng tư (`refs/omnitron/recovery/handlers-<review>`), xuất bằng `xec recovery-export` và cấp phát hành bằng `xec recovery-issue`. Xác minh độc lập các chương trình migration lịch sử của bản hiện hành bằng `reviewRegistryCliRelease` từ `@omnitron-dev/omnitron/recovery-review`.
2. **Thẩm định bộ phát hành:** `pnpm exec xec migrate-release plan` ghi ra một định nghĩa Pipeline thủ công cho các bản phát hành A, B, C và probe commit giao thức 3 (thêm `--approval` và `--approval-sha256` nhất quán trên `plan`, `enrollment`, `review` và `apply` khi sử dụng phần chênh lệch handler).
3. **Xuất và đối chiếu đầu vào đăng ký:** sau khi Pipeline QA thành công, `pnpm exec xec migrate-release enrollment` xuất bản tóm tắt thẩm định và dấu vân tay của chủ sở hữu (`deploymentAuthorized: false`) trước khi gắn kết chủ sở hữu dữ liệu của máy chủ.
4. **Rà soát và áp dụng:** chạy `pnpm exec xec migrate-release review`, kiểm tra `digest` trả về, sau đó thực thi `pnpm exec xec migrate-release apply` với `--review <digest>` và một `--operation-id <uuid>` mới ở dạng chữ thường.

| Kết quả xử lý | Ý nghĩa |
| --- | --- |
| `accepted` | Bản ứng viên B đã vượt qua bước xác minh và đạt trạng thái sẵn sàng ổn định (`3` cửa sổ khỏe mạnh liên tiếp). |
| `returned` | Bản hiện hành A đã tiếp tục chạy trên schema gốc đã xác minh, hoặc bản phát hành hoàn trả C đã vượt qua bước xác minh trên schema đã nâng cấp. |
| `cancelled` | Hàng rào chặn tiến trình ghi ban đầu đã bị từ chối kèm bằng chứng không có thay đổi nào. |
| `held` | Không tồn tại bước tiếp theo nào được chứng minh là an toàn; giữ nguyên phần đặt chỗ và kiểm tra qua `xec migrate-release status --operation-id <uuid>`. |

### API chủ sở hữu dữ liệu — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` xuất các thành phần cơ sở phía máy chủ của chủ sở hữu dữ liệu PostgreSQL được các máy nhận đã đăng ký sử dụng (`OmnitronPreservedDataOwner` qua một Unix socket riêng tư `0600` tại `$OMNITRON_HOME/migration-owner/owner.sock`):

| Thành phần xuất | Trách nhiệm |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Gắn kết một `MigrationContext` đã được phê duyệt (`qualification`, `layout`), UUID thao tác, `MigrationDataHost` và `PostgresMigrationStore` vào socket Netron của chủ sở hữu được xác thực cục bộ |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Cô lập các vai trò ghi PostgreSQL trên các cơ sở dữ liệu và đọc trạng thái rào chắn |
| `PostgresMigrationStore` / `observePostgresMigration` | Lưu bền vững biên nhận lệnh, xác minh các phân vùng theo tháng và quan sát trạng thái schema/lịch sử vật lý |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Thực thi các chuyển đổi migration bảo toàn đã được rà soát và tính toán digest rà soát SHA-256 chuẩn tắc |
| `reviewRegistryCliRelease` | Xác minh các chương trình migration lịch sử được phát hành từ registry so với mã nguồn, SDK và các bản ghim lockfile (`RegistryCliReleaseRequest`) |

Xem [hợp đồng chủ sở hữu dữ liệu đã cài đặt](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/PRESERVED-MIGRATIONS.md) để biết các chế độ lỗi, quy tắc đối soát và ranh giới khôi phục.

## Sử dụng qua mã nguồn và ranh giới trách nhiệm {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` là lớp thao tác có thể tái sử dụng của CLI. Lớp này chịu trách nhiệm dọn dẹp kết nối và trả về thông tin toàn vẹn. Các runner trực tiếp cung cấp `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` và `adoptChecksums`. `createMigrationRunnerWithPlugins` bổ sung các lifecycle hook mà không làm thay đổi công cụ thực thi. Sử dụng `migrationSqlClient(db)` cho câu lệnh SQL có tham số trên kết nối hiện tại của runner. `loadMigrationFiles(directory)` dùng chung trình nạp tệp Node với CLI tương thích và bảo toàn các checksum được xuất tường minh. `migrationLockKey(databaseName)` tái tạo danh tính khóa lịch sử của CLI đó cho các hook khởi động; hãy giữ cùng một danh tính trên tất cả các điểm đầu vào.

Kysera vẫn có thể cài đặt độc lập và sở hữu các cơ chế lưu trữ bền vững. Titan bổ sung DI, vòng đời kết nối và ngữ cảnh giao dịch xung quanh. Omnitron bổ sung các mặc định vận hành, lệnh và chẩn đoán. Các ứng dụng sở hữu các thay đổi schema và chuyển đổi dữ liệu theo nghiệp vụ riêng. Console chỉ tiêu thụ kết quả RPC; nó không có công cụ migration và không bao giờ sở hữu thông tin xác thực cơ sở dữ liệu.

Để biết về khôi phục và gửi thông báo, xem [Chẩn đoán vận hành](diagnostics.md).
