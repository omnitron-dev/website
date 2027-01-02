---
id: "vi/omnitron/migrations"
slug: "/vi/docs/omnitron/migrations"
title: "Di trú cơ sở dữ liệu"
description: "Định nghĩa, kiểm tra và thực thi các bản di trú cơ sở dữ liệu thông qua API và CLI dùng chung của Omnitron."
locale: "vi"
canonicalId: "omnitron/migrations"
canonicalSha256: "edef310be0c79c85"
---

# Di trú cơ sở dữ liệu {#database-migrations}

Sử dụng `@omnitron-dev/omnitron/migration` để định nghĩa, thực thi và kiểm tra
di trú. `omnitron migrate` cũng sử dụng chính API đó. Các ứng dụng không cần
phụ thuộc Kysera riêng hay một CLI di trú thứ hai.

## Bắt đầu với một cấu hình {#start-with-one-configuration}

Cài đặt Omnitron và driver mà ứng dụng của bạn sử dụng. Ví dụ PostgreSQL này
mượn một pool thông qua một adapter thu gọn; nó không khởi tạo Titan DI hay
khởi chạy daemon.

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
`status`; việc kiểm tra không bao giờ áp dụng các bản di trú. `--daemon` chỉ
định rõ ràng registry và cơ sở dữ liệu của daemon. Cờ này không thể kết hợp
với `--config`. `--to NAME` áp dụng tiền tố bao gồm cả mốc đó; `--steps N` chỉ
hợp lệ cho `down`. Các tham số không hợp lệ hoặc xung đột sẽ thất bại trước
khi mở cơ sở dữ liệu.

`verify` thoát với mã 2 khi có định nghĩa bị thay đổi, tệp bị thiếu **hoặc
checksum không xác định**. Thao tác thành công thoát với mã 0; các lỗi khác
dùng mã thoát khác 0 kèm nguyên nhân và hướng dẫn khắc phục. Đầu ra JSON tuân
theo chuẩn `{ ok, data }` / `{ ok: false, error, diagnostic }` thông thường của
Omnitron.

Các thao tác ghi di trú trực tiếp qua CLI yêu cầu quyền quản lý vòng đời độc lập. Trên controller đã đăng ký, hãy sử dụng [kế hoạch schema backend](./cli.md#backend-replacement) cho các thay đổi schema của daemon. Đối với hệ sinh thái độc lập có cung cấp script di trú cho từng gói, `omnitron infra migrate --dry-run` sẽ liệt kê các gói đã phân giải theo thứ tự phụ thuộc.

## Đảm bảo và giới hạn {#guarantees-and-limits}

| Cơ chế | Hành vi |
| --- | --- |
| Thực thi | Kysera sở hữu engine duy nhất, bao gồm cả CLI và các API tương thích Titan |
| Khóa PostgreSQL | Một kết nối được ghim giữ advisory lock và thực thi các bản di trú; pool một kết nối vẫn hoạt động |
| Tính nguyên tử mặc định | Mỗi phần thân di trú, bản ghi lịch sử và checksum được commit cùng nhau |
| Tính nguyên tử theo lô | `transactionMode: 'batch'` commit toàn bộ thao tác cùng lúc; yêu cầu có transaction và dừng khi gặp lỗi |
| Kiểm tra | `status`, `inspect` và các lượt chạy thử (dry run) không tạo bảng hay tiếp nhận lịch sử |
| Tính toàn vẹn | Các định nghĩa SQL có digest nội dung; các callback tùy ý phải cung cấp một `checksum` ổn định |
| Hoàn tác | Định nghĩa bị thiếu hoặc thiếu handler `down` sẽ từ chối toàn bộ kế hoạch trước khi thực hiện bất kỳ thao tác hoàn tác nào |
| Thử lại | Không thử lại mù quáng sau lỗi kết nối mơ hồ; hãy kiểm tra lịch sử bền vững trước |
| Dọn dẹp | Các lệnh đóng các kết nối mà chúng sở hữu và giữ nguyên cả lỗi thao tác lẫn lỗi dọn dẹp |

Các lần thực thi di trú mới cho PostgreSQL của daemon và SQLite cục bộ đều ghi
nhận checksum thông qua chính engine đó. Các định nghĩa daemon dạng thủ tục cũ
mang mã băm nguồn SHA-256 được khai báo sẵn, được kiểm tra đối chiếu với tệp
nguồn bất biến trong CI; quá trình biên dịch chuyển đổi và đường dẫn cài đặt
không làm thay đổi chúng. Các định nghĩa SQL mới sử dụng `defineSqlMigration`
để suy xuất digest trực tiếp từ mã SQL.

Một cơ sở dữ liệu mới phải vượt qua `omnitron --json migrate up --daemon` và
tiếp theo là `omnitron --json migrate verify --daemon`. Các dòng nhật ký cũ hơn
không có checksum vẫn ở trạng thái `unverified`: cả việc kiểm tra lẫn một lần
chạy `up` khác đều không tự tạo ra tính toàn vẹn lịch sử hay thay thế thời gian
thực thi đã ghi. Phần thân di trú và lịch sử hiện có không bị viết lại khi thêm
khai báo checksum. Việc cập nhật daemon với các khai báo này yêu cầu một
guardian hỗ trợ [chuyển đổi siêu dữ liệu đã kiểm tra](./backend-handoff.md#checksum-metadata-on-existing-migrations).
CLI ứng viên sẽ báo cáo nếu gặp guardian cũ hơn trước khi thay đổi trạng thái
vòng đời; điều này tách biệt với việc áp dụng di trú schema hay tiếp nhận các
mã băm lịch sử.

PostgreSQL và SQLite hỗ trợ thay đổi schema trong transaction. MySQL DDL có
thể tự động commit ngầm, vì vậy chế độ theo lô từ chối MySQL. SQLite không có
advisory lock liên tiến trình: nhiều tiến trình ghi đồng thời có thể thất bại
với lỗi bận. Hãy tuần tự hóa các lần triển khai và xử lý lỗi đó một cách tường
minh. Một tiến trình sở hữu driver pool phải lắng nghe các sự kiện lỗi bất đồng
bộ cũng như các promise truy vấn bị từ chối.

Chế độ theo lô nhận một handle cơ sở dữ liệu gốc, không phải transaction do bên
gọi sở hữu. Các hook hoàn tất của plugin chạy sau khi lô đã commit.
`MigrationHookError.applied` có nghĩa là thay đổi cơ sở dữ liệu đã được commit
dù observer của nó bị lỗi: không chạy lại phần thân di trú để sửa một observer.

## Tiếp nhận một ứng dụng hiện có {#adopt-an-existing-application}

Giữ nguyên nhật ký đã triển khai, tên phiên bản, cách mã hóa checksum và định
danh khóa. Không tạo nhật ký thứ hai hoặc suy đoán trạng thái thực thi từ việc
các bảng đã tồn tại.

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

Các định danh khóa dạng văn bản sử dụng `hashtext` của PostgreSQL, tương thích
với các ứng dụng trước đây dùng `pg_advisory_xact_lock(hashtext(...))`. Hãy giữ
nguyên định danh này trong suốt quá trình triển khai cuốn chiếu. Các ứng dụng
mới sử dụng checksum nội tuyến và cột `execution_order` tăng đơn điệu; các nhật
ký hiện có phải cấu hình theo đúng bố cục thực tế của chúng. Adapter sẽ từ
chối nếu cột sắp xếp được yêu cầu không tồn tại. Việc tra cứu lịch sử
PostgreSQL tuân theo `search_path` của kết nối; một `schema` tường minh sẽ ghim
nhật ký vào schema đó. Bảng phụ chứa checksum đã cấu hình chỉ được tạo khi ghi;
thao tác kiểm tra không bao giờ tạo bảng này. Các phương thức `MigrationHistory`
tùy chỉnh hỗ trợ các ràng buộc lưu trữ hiện có mà không phải viết lại phần
thực thi, transaction hay cơ chế khóa.

Một dòng lịch sử không có checksum là **chưa được xác minh**, chứ không phải
bằng chứng cho thấy mã nguồn không thay đổi. Sau khi rà soát các artifact đã áp
dụng, hãy dùng các API tường minh `adoptChecksums()` hoặc `baseline(names)` của
runner. Cả hai đều giữ khóa di trú; không phương thức nào ghi đè lên một digest
đã có. Baseline ghi nhận trạng thái đã thực thi mà không chạy phần thân di trú,
do đó nó yêu cầu bằng chứng cho thấy schema đã khớp sẵn.

`createHardenedRunner` và `runMigrationCli` giữ nguyên định dạng nhật ký, khóa và
checksum mã nguồn hàm của Titan trước đây cho các bản triển khai hiện có. Hành
vi tin cậy ở lần dùng đầu và trôi lệch khi hoàn tác của chúng vẫn là các chính
sách tương thích; các ứng dụng mới nên dùng `createMigrationRunner`. Các
constructor lỗi kế thừa được xuất ra dưới tên `LegacyMigrationLockError` và
`LegacyMigrationChecksumError`.

## Di trú thuộc quyền sở hữu của stack {#stack-owned-migrations}

Việc phụ thuộc vào một cơ sở dữ liệu không đồng nghĩa với quyền thay đổi schema.
Hãy khai báo một chủ sở hữu di trú duy nhất theo bí danh ứng dụng của nó; tên
cơ sở dữ liệu và thư mục gói có thể khác nhau:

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

Một binding đơn lẻ có thể là một đối tượng thay vì mảng. Kiểu `MigrationBinding`
được xuất từ `@omnitron-dev/omnitron`. Mỗi mô-đun xuất `defineMigrationConfig`
hiện có như đã trình bày ở trên. History adapter, cách mã hóa checksum và khóa
của nó vẫn độc lập; mảng chỉ quy định thứ tự thực thi chứ không gộp chung nhật
ký.

`config` là đường dẫn tương đối so với `cwd` đã khai báo của ứng dụng. Quá
trình build gói thông thường phải xuất ra `releaseConfig` bên trong payload đã
biên dịch của nó. Các bản phát hành cục bộ được chọn và các bản triển khai từ
xa sử dụng chính xác thành phần đó từ artifact đã được xác minh. Các thành phần
bị thiếu, bị thay đổi hoặc vượt ra ngoài phạm vi thư mục sẽ bị từ chối thực
thi; một bí danh được import vẫn giữ nguyên gói của bên tạo ra nó. Không có cơ
chế dự phòng quay về mã nguồn checkout hay một migrator khác.

Cùng một kế hoạch đã chuẩn hóa sẽ điều phối quá trình khởi chạy cục bộ, triển
khai từ xa và chẩn đoán. Trước khi cấp phát tài nguyên, stack cục bộ xác thực
quyền sở hữu, đường dẫn và đích kết nối đã phân giải. Trước kết nối di trú đầu
tiên, mọi cấu hình đều được import và các định nghĩa của nó được phân giải trong
một tiến trình con cô lập. Các factory định nghĩa chỉ được phép tải định nghĩa;
`connect()` chịu trách nhiệm tạo kết nối. Quá trình thực thi sau đó sử dụng
`executeMigrationOperation` từ chính SDK của ứng dụng. Các callback SQL và kết
nối vẫn có thể thất bại lúc chạy; kiểm tra tiền điều kiện không phải là đảm bảo
rằng di trú sẽ thành công.

Mỗi cấu hình nhận đầy đủ `DATABASE_URL` đã phân giải, bao gồm cả tùy chọn TLS
và phiên làm việc. Đường dẫn cơ sở dữ liệu phải khớp với cơ sở dữ liệu đã khai
báo. Các tham số truy vấn không thể thay thế host, cổng, tên cơ sở dữ liệu hoặc
thông tin xác thực của URL. Nếu có nhiều chủ sở hữu xung đột trên cùng một đích
đã phân giải, kế hoạch sẽ bị từ chối. Việc phân giải vault được quản lý vẫn
thuộc hợp đồng môi trường hiện có của stack; bí mật không bao giờ được truyền
dưới dạng tham số dòng lệnh.

Quá trình chuẩn bị di trú xác thực `settings.appEnv` với mọi ứng dụng trong
stack trước khi chọn các chủ sở hữu di trú. Các ứng dụng không thực hiện di trú
có thể có các ghi đè môi trường riêng; một tên ứng dụng không xác định vẫn khiến
kế hoạch bị từ chối. Mỗi migrator được chọn chỉ nhận môi trường ứng dụng đã
phân giải của riêng nó, bao gồm các bí mật được quản lý, thay vì môi trường của
các thành viên khác trong stack.

Tất cả các chương trình được yêu cầu đều được chuẩn bị trước khi thực thi bất
kỳ chương trình nào. Một bản di trú thất bại sẽ chặn việc kích hoạt ứng dụng
ứng viên, và một bản di trú bị gián đoạn không bao giờ được tự động thử lại. Các
registry đã commit trước đó vẫn giữ nguyên trạng thái đã commit: không có
transaction toàn cục xuyên suốt các registry hay cơ sở dữ liệu. Hãy sử dụng các
thay đổi schema tương thích, bản sao lưu, cùng với `status`/`verify` trước khi
quyết định cách tiếp tục.

Các chủ sở hữu di trú tường minh trên stack từ xa phải nằm trên một node duy
nhất không mơ hồ, được xử lý trước các thành phần tiêu thụ. Nhiều chủ sở hữu
phân tán trên các node khác nhau sẽ bị từ chối trước khi cấp phát: luồng triển
khai hiện tại không có rào chắn di trú toàn cục. Một ứng dụng được nhân bản không
bị âm thầm thu gọn thành một chủ sở hữu di trú tùy ý.

### Các script hiện có {#existing-scripts}

`migrate: true` giữ nguyên chương trình theo quy ước `src/database/migrate.ts` →
`dist/database/migrate.js`, với tên cơ sở dữ liệu làm bí danh ứng dụng. Đối với
cách khai báo tương thích này, nếu bỏ qua hoặc đặt `cwd` là gốc thì giữ
`apps/<database>`; một `cwd` khác được khai báo sẽ được ưu tiên. Script nhận
`DATABASE_URL` và các trường kết nối có tiền tố ứng dụng của bên tạo ban đầu.
Hợp đồng kế thừa này không thể bảo toàn các tham số truy vấn của URL và sẽ từ
chối chúng thay vì loại bỏ cài đặt TLS hoặc định tuyến. `migrationDir`, vốn chưa
từng kiểm soát quá trình thực thi, sẽ bị từ chối kèm hướng dẫn khắc phục là khai
báo một binding tường minh.

Việc không khai báo hoặc chọn false có nghĩa là không thực hiện di trú. Các node
từ xa không còn suy đoán quyền từ `DATABASE_URL` hoặc sự hiện diện của một
script theo quy ước nữa. Các binding boolean kế thừa mô tả cơ sở dữ liệu cục bộ
của từng node; hãy sử dụng chủ sở hữu tường minh cho cơ sở dữ liệu dùng chung.
Các phân bổ node không nắm quyền sở hữu sẽ không bao giờ cấp phát hay di trú
dịch vụ của controller.

### Xem trước và chẩn đoán {#preview-and-diagnosis}

Đối với một stack đã đăng ký, các bản di trú chạy thông qua hợp đồng rà soát và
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
cho mỗi chương trình di trú) sẽ định tuyến qua
`OmnitronProject.reviewReleaseMigrations` và `migrateRelease`, xác thực sổ cái
của từng chương trình với các binding PostgreSQL được giữ lại, rà soát tối đa
một thay đổi mount gateway chỉ đọc (`gatewayTransition`,
`activationAuthorized: false`), báo cáo các xung đột tài nguyên đang hoạt động
*trước* khi tắt ứng dụng (và kiểm tra lại ngay trước khi thực thi), và chỉ cho
phép bỏ qua bản dump không xác định đã được rà soát trên một container
PostgreSQL có thể chứng minh là đã ngừng hoạt động (`retiredBackup`).

Một lệnh `omnitron infra migrate --stack <project>/<stack>` trần mà không có
`--dry-run`, `--status`, hoặc cả `--review <sha256>` và `--request-id <uuid>` sẽ
bị từ chối trước khi mở bất kỳ kết nối cơ sở dữ liệu nào. Việc tái sử dụng một
`--request-id` đã tồn tại không bao giờ chạy lại di trú; thay vào đó hãy kiểm
tra trạng thái của nó bằng `--status <uuid>`. Tham số tùy chọn `[app]` thu hẹp
phạm vi rà soát hoặc thực thi xuống một bí danh ứng dụng. `--status` trả về mã
thoát khác 0 bất cứ khi nào `state` của biên nhận khác `succeeded`.

Khi không có `--stack`, trên một hệ sinh thái độc lập không có chính sách di trú
stack đã đăng ký, `omnitron infra migrate [app] [--dry-run]` phân giải các gói
trong workspace có script `migrate` và chạy `pnpm run migrate` một lần cho mỗi
gói theo thứ tự phụ thuộc. Một chính sách `migrate: false` tường minh sẽ không
bao giờ rơi xuống dùng các script của workspace.

Chẩn đoán stack trên Console và CLI hiển thị chủ sở hữu và tính khả dụng của
chương trình mà không thực thi cấu hình hay mở kết nối cơ sở dữ liệu. Quyền
truy cập cơ sở dữ liệu, tính tương thích schema và việc hoàn tất di trú vẫn là
các bằng chứng tách biệt. Các runtime worker nên kiểm tra schema yêu cầu của
chúng thông qua API runner chỉ đọc thay vì áp dụng DDL lúc khởi động.

## Kiểm tra bản phát hành khôi phục trước lần ghi đầu tiên {#post-write-recovery}

Giả sử một bản phát hành mới thêm một cột và bắt đầu ghi dữ liệu vào đó. Ứng dụng chạy trước đó có thể không còn hiểu được các hàng đã lưu trữ. Hãy rà soát ba bản phát hành đã phát hành trước khi lên lịch diễn tập.

| Vai trò | Câu hỏi |
| --- | --- |
| `incumbent` | Bản phát hành nào hiện đang phục vụ lưu lượng truy cập? |
| `candidate` | Bản phát hành đề xuất bổ sung những tệp migration nào? |
| `recovery` | Bản phát hành khôi phục nào có thể bảo toàn lịch sử đó sau khi quá trình ghi bắt đầu? |

Điểm vào phía máy chủ `@omnitron-dev/omnitron/recovery-review` đọc các nguồn Git cục bộ, manifest và tệp lưu trữ. Trình trợ giúp này trả về các đường dẫn migration cần kiểm tra trong môi trường QA.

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

Cung cấp `registeredRoot` là thư mục cấu hình vật lý tuyệt đối và `apps` là danh sách đầy đủ các bí danh artifact, bao gồm cả payload tĩnh. Mỗi vai trò cần có `release`, `manifestSha256`, `storeRoot` và `sourceRoot` riêng. Hãy sử dụng các byte manifest đã phát hành và bản checkout mã nguồn sạch với cùng tiền tố cấu hình như dự án đã đăng ký.

Sự không khớp có thể chỉ ra các tệp chưa được ghi nhận, nguồn bị thiếu hoặc checksum đã thay đổi. Hãy giữ lại các bảng kiểm kê gốc và điều tra vai trò bị ảnh hưởng. `reviewHistoricalMigrationScope` có thể giải thích ranh giới trình tạo lịch sử cho một packer được hỗ trợ. Hàm này không cấp quyền triển khai.

Cùng điểm vào `@omnitron-dev/omnitron/recovery-review` đó cũng xuất các trình trợ giúp khôi phục handler và xác minh bản ghi thực thi được dùng trong quá trình đánh giá ngoại tuyến:

- `prepareHandlerRecovery(request)` và `stageHandlerRecoveryInputs(request, staging)` xác thực và dàn dựng các đầu vào thay đổi handler trên cả ba vai trò.
- `reviewHandlerRecovery(request, proof)` kiểm tra kế hoạch khôi phục đã dàn dựng so với bằng chứng phát lại đã thu thập (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` xác thực các đầu vào cấu hình esbuild đã ghim (`EsbuildProfile`, `EsbuildPins`) trên các artifact của bản phát hành.
- `verifyRecoveryTranscript(input)` xác minh một bản ghi khôi phục đã lưu so với các kết quả đánh giá kỳ vọng (`RecoveryQualificationExpected`).

Việc rà soát mã nguồn thành công vẫn để lại câu hỏi về tính tương thích dữ liệu. Hãy chạy Pipeline đánh giá khôi phục trong môi trường QA cô lập, thực thi các thao tác ghi mới và kiểm tra bản phát hành khôi phục đối chiếu với các hàng dữ liệu đó. Lưu giữ ID lần chạy thành công và commit thăm dò. Xem [yêu cầu bằng chứng phát hành](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/README.md#check-three-issued-releases-offline).

## Migration PostgreSQL bổ sung được rà soát và chủ sở hữu dữ liệu {#reviewed-additive-postgres-migrations}

Các bước kiểm tra triển khai `preserve` và `seamless` thông thường sẽ từ chối việc thêm mới vào lịch sử migration. Để áp dụng một migration PostgreSQL bổ sung đã được rà soát trên bản phát hành đang hoạt động bất biến **A** (bản hiện hành), bản ứng viên đã chuẩn bị **B** và một bản phát hành khôi phục riêng biệt đã chuẩn bị **C** (dùng chung lịch sử migration và các tệp tĩnh của B nhưng có khả năng phục vụ dữ liệu do B ghi), hãy sử dụng `pnpm exec xec migrate-release` cùng với một chủ sở hữu dữ liệu PostgreSQL được cài đặt độc lập trên máy nhận.

### Điều kiện tiên quyết {#reviewed-additive-prerequisites}

- Tách riêng thông tin đăng nhập cơ sở dữ liệu cho ứng dụng và migration với quyền kiểm soát từ bên ngoài đối với tất cả các tiến trình ghi.
- Một điểm khôi phục đã được xác minh và kho lưu trữ kiểm toán trên bộ điều khiển.
- Bằng chứng diễn tập QA cô lập đầy đủ và bị gián đoạn (bao gồm cả phát lại) được tạo bởi một định nghĩa Pipeline đã rà soát và kiểm tra trước khi đăng ký.
- Các bản triển khai hiện có vẫn giữ chính sách migration hiện tại cho đến khi được đăng ký tường minh; CLI không thể tự đăng ký chủ sở hữu dữ liệu trên một máy chủ.

### Quy trình vận hành {#reviewed-additive-workflow}

1. **Dàn dựng bản phát hành khôi phục cùng SDK (khi cần):** sử dụng `pnpm exec xec recovery-handlers --dry-run` (sau đó là `--review <digest>`) để dàn dựng các bản thay thế handler TypeScript đã rà soát dựa trên commit B vào một tham chiếu Git riêng tư (`refs/omnitron/recovery/handlers-<review>`), xuất bằng `xec recovery-export` và phát hành bằng `xec recovery-issue`. Xác minh độc lập các chương trình migration lịch sử của bản hiện hành bằng `reviewRegistryCliRelease` từ `@omnitron-dev/omnitron/recovery-review`.
2. **Đánh giá bộ bản phát hành:** `pnpm exec xec migrate-release plan` ghi một định nghĩa Pipeline thủ công cho các bản phát hành A, B và C cùng commit thăm dò protocol-3 (thêm `--approval` và `--approval-sha256` một cách nhất quán qua `plan`, `enrollment`, `review` và `apply` khi sử dụng phần sai khác handler).
3. **Xuất và đối chiếu các đầu vào đăng ký:** sau khi Pipeline QA thành công, `pnpm exec xec migrate-release enrollment` xuất mã tóm tắt đánh giá và dấu vân tay chủ sở hữu (`deploymentAuthorized: false`) trước khi liên kết chủ sở hữu dữ liệu của máy chủ.
4. **Rà soát và áp dụng:** chạy `pnpm exec xec migrate-release review`, kiểm tra `digest` trả về, sau đó thực thi `pnpm exec xec migrate-release apply` với `--review <digest>` và một `--operation-id <uuid>` viết thường mới.

| Trạng thái kết quả | Ý nghĩa |
| --- | --- |
| `accepted` | Ứng viên B đã vượt qua xác minh và trạng thái sẵn sàng ổn định (`3` khoảng thời gian khỏe mạnh liên tiếp). |
| `returned` | Bản hiện hành A đã tiếp tục chạy trên schema gốc đã xác minh, hoặc bản phát hành khôi phục C đã vượt qua xác minh trên schema mới. |
| `cancelled` | Rào chắn ghi ban đầu bị từ chối kèm bằng chứng không có thay đổi nào. |
| `held` | Không có hành động tiếp theo được chứng minh; giữ nguyên trạng thái đặt chỗ và kiểm tra qua `xec migrate-release status --operation-id <uuid>`. |

### API chủ sở hữu dữ liệu — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` xuất các thành phần cơ bản của chủ sở hữu dữ liệu PostgreSQL phía máy chủ được các máy nhận đã đăng ký sử dụng (`OmnitronPreservedDataOwner` qua một Unix socket riêng tư quyền `0600` tại `$OMNITRON_HOME/migration-owner/owner.sock`):

| Thành phần xuất | Trách nhiệm |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Liên kết một `MigrationContext` đã phê duyệt (`qualification`, `layout`), UUID thao tác, `MigrationDataHost` và `PostgresMigrationStore` vào socket chủ sở hữu Netron cục bộ đã xác thực |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Cô lập các vai trò ghi PostgreSQL trên các cơ sở dữ liệu và đọc trạng thái rào chắn |
| `PostgresMigrationStore` / `observePostgresMigration` | Lưu trữ bền vững biên nhận lệnh, xác minh các phân vùng theo tháng và quan sát trạng thái schema/lịch sử vật lý |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Thực thi các chuyển đổi migration bảo toàn đã được rà soát và tính toán mã tóm tắt rà soát SHA-256 chuẩn |
| `reviewRegistryCliRelease` | Xác minh các chương trình migration lịch sử do registry phát hành so với mã nguồn, SDK và các bản ghim lockfile (`RegistryCliReleaseRequest`) |

Xem [hợp đồng chủ sở hữu dữ liệu đã cài đặt](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/PRESERVED-MIGRATIONS.md) để biết các chế độ lỗi, quy tắc đối soát và ranh giới khôi phục.

## Sử dụng theo lập trình và ranh giới trách nhiệm {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` là lớp thao tác có thể tái sử dụng của CLI. Lớp này chịu trách nhiệm dọn dẹp kết nối và trả về thông tin toàn vẹn. Các trình chạy trực tiếp cung cấp `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` và `adoptChecksums`. `createMigrationRunnerWithPlugins` bổ sung các hook vòng đời mà không làm thay đổi công cụ thực thi. Sử dụng `migrationSqlClient(db)` cho câu lệnh SQL có tham số trên kết nối hiện tại của trình chạy. `loadMigrationFiles(directory)` dùng chung trình tải tệp Node với CLI tương thích và bảo toàn các checksum được xuất tường minh. `migrationLockKey(databaseName)` tái tạo định danh khóa lịch sử của CLI đó cho các hook khởi động; hãy giữ nguyên cùng một định danh trên tất cả các điểm vào.

Kysera vẫn có thể được cài đặt độc lập và sở hữu các cơ chế lưu trữ bền vững. Titan bổ sung DI, vòng đời kết nối và ngữ cảnh giao dịch xung quanh. Omnitron bổ sung các mặc định vận hành, lệnh và chẩn đoán. Ứng dụng chịu trách nhiệm về các thay đổi schema và các phép biến đổi dữ liệu đặc thù theo miền nghiệp vụ. Console tiêu thụ các kết quả RPC; nó không có công cụ migration và không bao giờ nắm giữ thông tin xác thực cơ sở dữ liệu.

Để biết về khôi phục và gửi thông báo, xem [Chẩn đoán vận hành](diagnostics.md).
