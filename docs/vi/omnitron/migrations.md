---
id: "vi/omnitron/migrations"
slug: "/vi/docs/omnitron/migrations"
title: "Di chuyển cơ sở dữ liệu"
description: "Định nghĩa, kiểm tra và thực thi các migration cơ sở dữ liệu thông qua API và CLI dùng chung của Omnitron."
locale: "vi"
canonicalId: "omnitron/migrations"
canonicalSha256: "2151783160b26999"
---

# Di chuyển cơ sở dữ liệu {#database-migrations}

Sử dụng `@omnitron-dev/omnitron/migration` để định nghĩa, thực thi và kiểm tra
migration. `omnitron migrate` sử dụng cùng API đó. Các ứng dụng không cần một
dependency Kysera riêng biệt hay một CLI migration thứ hai.

## Bắt đầu với một cấu hình duy nhất {#start-with-one-configuration}

Cài đặt Omnitron và driver mà ứng dụng của bạn sử dụng. Ví dụ PostgreSQL này
mượn một pool thông qua một adapter hẹp; nó không khởi tạo Titan DI hay khởi động
daemon.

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
`status`; việc kiểm tra không bao giờ áp dụng các migration. `--daemon` chọn
tường minh registry và cơ sở dữ liệu của daemon. Cờ này không thể kết hợp với
`--config`. `--to NAME` áp dụng một tiền tố bao gồm cả mục đó; `--steps N` chỉ
hợp lệ cho `down`. Các tham số không hợp lệ hoặc xung đột sẽ thất bại trước khi
mở cơ sở dữ liệu.

`verify` thoát với mã 2 đối với các định nghĩa bị thay đổi, tệp bị thiếu **hoặc
checksum không xác định**. Thao tác thành công thoát với mã 0; các lỗi khác sử
dụng mã thoát khác 0 và bao gồm nguyên nhân cùng hướng dẫn khắc phục. Đầu ra
JSON tuân theo giao ước thông thường của Omnitron là `{ ok, data }` /
`{ ok: false, error, diagnostic }`.

Các lệnh ghi migration trực tiếp qua CLI yêu cầu quyền vòng đời độc lập
(standalone lifecycle authority). Trên một controller đã đăng ký (enrolled),
hãy sử dụng [kế hoạch schema backend](./cli.md#backend-replacement) cho các thay
đổi schema của daemon. Đối với một hệ sinh thái độc lập cung cấp các script
migration theo gói, `omnitron infra migrate --dry-run` liệt kê các gói đã phân
giải theo thứ tự phụ thuộc.

## Các đảm bảo và giới hạn {#guarantees-and-limits}

| Cơ chế | Hành vi |
| --- | --- |
| Thực thi | Kysera sở hữu engine duy nhất, bao gồm cả các API tương thích CLI và Titan |
| Khóa PostgreSQL | Một kết nối được ghim giữ advisory lock và thực thi các migration; pool một kết nối vẫn hoạt động |
| Tính nguyên tử mặc định | Mỗi thân migration, dòng lịch sử và checksum được commit cùng nhau |
| Tính nguyên tử theo lô (batch) | `transactionMode: 'batch'` commit toàn bộ thao tác cùng nhau; yêu cầu transaction và dừng khi gặp lỗi |
| Kiểm tra | `status`, `inspect` và các lần chạy thử (dry run) không tạo bảng hay tiếp nhận lịch sử |
| Tính toàn vẹn | Các định nghĩa SQL có bản tóm tắt nội dung (digest); các callback tùy ý phải cung cấp một `checksum` ổn định |
| Rollback | Thiếu định nghĩa hoặc thiếu hàm xử lý `down` sẽ từ chối toàn bộ kế hoạch trước khi thực hiện bất kỳ rollback nào |
| Thử lại | Không thử lại mù quáng sau lỗi kết nối mơ hồ; hãy kiểm tra lịch sử bền vững trước |
| Dọn dẹp | Các lệnh tự đóng kết nối mà chúng sở hữu và giữ lại cả lỗi thao tác lẫn lỗi dọn dẹp |

Các lượt thực thi migration PostgreSQL trên daemon và SQLite cục bộ mới đều
ghi lại checksum thông qua cùng engine đó. Các định nghĩa daemon dạng thủ tục
cũ hơn mang các bản tóm tắt nguồn SHA-256 được khai báo sẵn, được kiểm tra đối
chiếu với các tệp nguồn bất biến trong CI; quá trình biên dịch chuyển đổi
(transpilation) và đường dẫn cài đặt không làm thay đổi chúng. Các định nghĩa
SQL mới sử dụng `defineSqlMigration` để suy xuất digest trực tiếp từ mã SQL.

Một cơ sở dữ liệu mới tinh phải vượt qua `omnitron --json migrate up --daemon`
theo sau bởi `omnitron --json migrate verify --daemon`. Các dòng nhật ký
(journal) cũ hơn không có checksum vẫn ở trạng thái `unverified`: cả việc kiểm
tra lẫn một lần chạy `up` khác đều không tự bịa ra tính toàn vẹn lịch sử hay
thay thế thời gian thực thi đã ghi nhận. Nội dung và lịch sử migration hiện có
không bị viết lại khi thêm khai báo checksum. Việc cập nhật một daemon có các
khai báo này đòi hỏi một guardian hỗ trợ
[chuyển đổi metadata có kiểm tra](./backend-handoff.md#checksum-metadata-on-existing-migrations).
CLI ứng viên sẽ báo cáo guardian cũ hơn trước khi thay đổi trạng thái vòng đời;
điều này tách biệt với việc áp dụng migration schema hay tiếp nhận các mã băm
lịch sử.

PostgreSQL và SQLite hỗ trợ các thay đổi schema có tính giao dịch
(transactional). DDL của MySQL có thể commit ngầm định, nên chế độ batch từ
chối MySQL. SQLite không có advisory lock liên tiến trình: các tiến trình ghi
đồng thời có thể thất bại với lỗi bận (busy error). Hãy tuần tự hóa các đợt
triển khai và xử lý lỗi đó một cách tường minh. Một tiến trình sở hữu pool của
driver phải theo dõi các sự kiện lỗi bất đồng bộ của nó cũng như các promise
truy vấn bị từ chối.

Chế độ batch nhận vào một handle cơ sở dữ liệu gốc, không phải một transaction
do bên gọi sở hữu. Các hook hoàn thành của plugin chạy sau khi batch đã commit.
`MigrationHookError.applied` có nghĩa là thay đổi cơ sở dữ liệu đã commit ngay
cả khi observer của nó bị lỗi: đừng chạy lại thân migration để sửa một
observer.

## Tiếp nhận một ứng dụng hiện có {#adopt-an-existing-application}

Giữ nguyên nhật ký (journal) đã triển khai, tên phiên bản, cách mã hóa checksum
và định danh khóa (lock identity). Không tạo nhật ký thứ hai hoặc suy diễn việc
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

Các định danh khóa dạng văn bản sử dụng `hashtext` của PostgreSQL, tương thích
với các ứng dụng trước đây dùng `pg_advisory_xact_lock(hashtext(...))`. Giữ
nguyên định danh không đổi trong quá trình triển khai cuốn chiếu (rolling
deployment). Các ứng dụng mới sử dụng checksum nội tuyến (inline) và
`execution_order` đơn điệu tăng; các nhật ký hiện có phải chủ động chọn đúng bố
cục thực tế của chúng. Adapter sẽ từ chối cột sắp xếp được yêu cầu nếu cột đó
không tồn tại. Việc tra cứu lịch sử PostgreSQL tuân theo `search_path` của kết
nối; một `schema` tường minh sẽ ghim nhật ký vào schema đó. Một sidecar
checksum được cấu hình chỉ được tạo khi ghi; việc kiểm tra không bao giờ tạo
nó. Các phương thức `MigrationHistory` tùy chỉnh hỗ trợ các ràng buộc lưu trữ
hiện có mà không cần triển khai lại phần thực thi, transaction hay khóa.

Một dòng lịch sử không có checksum có trạng thái là **unverified**, không phải
bằng chứng cho thấy mã nguồn không thay đổi. Sau khi rà soát các artifact đã
áp dụng, hãy sử dụng các API tường minh `adoptChecksums()` hoặc `baseline(names)`
của runner. Cả hai đều lấy khóa migration; không hàm nào ghi đè một digest đã
tồn tại. Một baseline ghi nhận việc thực thi mà không chạy thân migration, do
đó nó đòi hỏi bằng chứng rằng schema thực tế đã khớp.

`createHardenedRunner` và `runMigrationCli` giữ lại định dạng nhật ký, khóa và
checksum mã nguồn hàm của Titan trước đây cho các bản triển khai hiện có. Hành
vi tin cậy ở lần đầu sử dụng (trust-on-first-use) và lệch rollback
(rollback-drift) của nó vẫn là các chính sách tương thích; các ứng dụng mới nên
sử dụng `createMigrationRunner`. Các hàm khởi tạo lỗi kế thừa được xuất dưới
tên `LegacyMigrationLockError` và `LegacyMigrationChecksumError`.

## Migration do stack sở hữu {#stack-owned-migrations}

Một phụ thuộc cơ sở dữ liệu không đồng nghĩa với quyền thay đổi schema. Hãy
khai báo một chủ sở hữu migration theo bí danh (alias) ứng dụng của nó; tên cơ
sở dữ liệu và thư mục gói có thể khác nhau:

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
được xuất từ `@omnitron-dev/omnitron`. Mỗi module xuất ra
`defineMigrationConfig` hiện có như minh họa ở trên. History adapter, cách mã
hóa checksum và khóa của nó vẫn độc lập; mảng chỉ định thứ tự thực thi chứ
không phải một nhật ký hợp nhất.

`config` mang tính tương đối với `cwd` được khai báo của ứng dụng. Quá trình
build gói thông thường phải phát ra `releaseConfig` bên trong payload đã biên
dịch của nó. Các bản phát hành cục bộ được chọn và các bản triển khai từ xa sử
dụng chính xác thành phần đó của artifact đã được xác minh. Các thành phần bị
thiếu, bị thay đổi hoặc thoát ra ngoài phạm vi cho phép đều bị từ chối thực
thi; một bí danh được import vẫn giữ nguyên gói của bên tạo ra nó. Không có
cơ chế dự phòng về bản checkout mã nguồn hay một migrator khác.

Cùng một kế hoạch đã chuẩn hóa sẽ điều khiển việc khởi động cục bộ, triển khai
từ xa và chẩn đoán. Trước khi cấp phát (provisioning), stack cục bộ xác thực
quyền sở hữu, đường dẫn và đích kết nối đã phân giải. Trước kết nối migration
đầu tiên, mọi cấu hình đều được import và các định nghĩa của nó được phân giải
trong một tiến trình con cô lập. Các factory định nghĩa chỉ được phép tải định
nghĩa; `connect()` chịu trách nhiệm tạo kết nối. Sau đó, quá trình thực thi sử
dụng `executeMigrationOperation` từ SDK riêng của ứng dụng. Các callback SQL và
kết nối vẫn có thể thất bại lúc chạy; kiểm tra trước (preflight) không phải là
bằng chứng đảm bảo migration sẽ thành công.

Một cấu hình nhận `DATABASE_URL` đã được phân giải đầy đủ, bao gồm cả các tùy
chọn TLS và phiên làm việc. Đường dẫn cơ sở dữ liệu phải khớp với cơ sở dữ liệu
đã khai báo. Các tùy chọn truy vấn không thể thay thế host, port, tên cơ sở dữ
liệu hay thông tin xác thực của URL. Các chủ sở hữu xung đột trên cùng một
đích đã phân giải sẽ khiến kế hoạch bị từ chối. Việc phân giải vault được quản
lý vẫn là một phần trong giao ước môi trường hiện có của stack; các bí mật
không bao giờ được truyền dưới dạng tham số dòng lệnh.

Quá trình chuẩn bị migration xác thực `settings.appEnv` đối chiếu với mọi ứng
dụng trong stack trước khi chọn chủ sở hữu migration. Các ứng dụng không tham
gia migration có thể có phần ghi đè môi trường riêng; một tên ứng dụng không
xác định vẫn làm kế hoạch bị từ chối. Mỗi migrator được chọn chỉ nhận môi
trường ứng dụng đã phân giải của riêng nó, bao gồm các bí mật được quản lý,
thay vì môi trường của các thành viên khác trong stack.

Tất cả các chương trình được yêu cầu đều được chuẩn bị trước khi thực thi bất kỳ
chương trình nào. Một migration thất bại sẽ chặn việc kích hoạt ứng dụng ứng
viên, và một migration bị gián đoạn không bao giờ được thử lại tự động. Các
registry đã commit trước đó vẫn giữ nguyên trạng thái đã commit: không có
transaction toàn cục nào trải dài trên nhiều registry hay cơ sở dữ liệu. Hãy sử
dụng các thay đổi schema tương thích, bản sao lưu, cùng với `status`/`verify`
trước khi quyết định cách tiếp tục.

Các chủ sở hữu migration tường minh trên các stack từ xa phải nằm trên một nút
(node) duy nhất không mơ hồ, được xử lý trước các bên tiêu thụ. Nhiều chủ sở
hữu trải rộng trên các nút khác nhau sẽ bị từ chối trước khi cấp phát: luồng
triển khai hiện tại không có rào chắn migration toàn cục. Một ứng dụng được
nhân bản (replicated) không bị âm thầm rút gọn về một chủ sở hữu migration tùy
ý.

### Các script hiện có {#existing-scripts}

`migrate: true` giữ lại chương trình theo quy ước `src/database/migrate.ts` →
`dist/database/migrate.js`, với tên cơ sở dữ liệu làm bí danh ứng dụng của nó.
Đối với cách viết tương thích này, một `cwd` bị bỏ qua hoặc trỏ về root vẫn giữ
`apps/<database>`; một `cwd` được khai báo khác sẽ được ưu tiên. Script nhận
`DATABASE_URL` và các trường kết nối có tiền tố ứng dụng của bên tạo ra nó ban
đầu. Giao ước kế thừa này không thể bảo toàn các tùy chọn truy vấn của URL và
sẽ từ chối chúng thay vì âm thầm loại bỏ các thiết lập TLS hoặc định tuyến.
`migrationDir`, vốn chưa từng kiểm soát việc thực thi, sẽ bị từ chối kèm theo
hướng dẫn khắc phục là khai báo một binding tường minh.

Việc không bật hoặc đặt là false đồng nghĩa với không chạy migration. Các nút
từ xa không còn suy diễn quyền từ `DATABASE_URL` hay sự hiện diện của một
script theo quy ước. Các binding boolean kế thừa mô tả cơ sở dữ liệu cục bộ
của từng nút; hãy sử dụng một chủ sở hữu tường minh cho cơ sở dữ liệu dùng
chung. Các phân bổ nút không giữ quyền sở hữu không bao giờ cấp phát hay
migrate các dịch vụ của controller tương ứng.

### Xem trước và chẩn đoán {#preview-and-diagnosis}

Đối với một stack đã đăng ký, các migration chạy thông qua giao ước rà soát và
thực thi `OmnitronProject` của daemon (`reviewStackMigrations`,
`migrateStack`, `getStackMigration`):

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
```

Lệnh `omnitron infra migrate --stack <project>/<stack>` chạy trần không kèm
`--dry-run`, `--status`, hoặc đồng thời cả `--review <sha256>` và
`--request-id <uuid>` sẽ bị từ chối trước khi mở bất kỳ kết nối cơ sở dữ liệu
nào. Việc tái sử dụng một `--request-id` đã tồn tại không bao giờ chạy lại
migration; thay vào đó hãy kiểm tra trạng thái của nó bằng `--status <uuid>`.
Tham số tùy chọn `[app]` thu hẹp phạm vi rà soát hoặc thực thi xuống một bí
danh ứng dụng. `--status` thoát với mã khác 0 bất cứ khi nào `state` của biên
nhận không phải là `succeeded`.

Khi không có `--stack`, trên một hệ sinh thái độc lập không có chính sách
migration stack đã đăng ký, `omnitron infra migrate [app] [--dry-run]` phân
giải các gói trong workspace có script `migrate` và chạy `pnpm run migrate` một
lần cho mỗi gói theo thứ tự phụ thuộc. Một chính sách `migrate: false` tường
minh không bao giờ rơi xuống dùng các script của workspace.

Chẩn đoán stack trên Console và CLI hiển thị các chủ sở hữu và tình trạng sẵn
sàng của chương trình mà không thực thi cấu hình hay mở kết nối cơ sở dữ liệu.
Quyền truy cập cơ sở dữ liệu, tính tương thích của schema và việc hoàn tất
migration vẫn là các bằng chứng tách biệt. Các worker thời gian chạy (runtime
worker) nên kiểm tra schema bắt buộc của chúng thông qua runner API chỉ đọc
thay vì áp dụng DDL khi khởi động.

## Kiểm tra bản phát hành hoàn nguyên trước lần ghi đầu tiên {#post-write-recovery}

Giả sử một bản phát hành mới thêm một cột và bắt đầu ghi dữ liệu vào cột đó. Ứng dụng đang chạy trước đó có thể không còn hiểu được các hàng đã lưu. Hãy rà soát ba bản phát hành đã cấp phát trước khi lên lịch chạy thử nghiệm.

| Vai trò | Câu hỏi |
| --- | --- |
| `incumbent` | Bản phát hành nào hiện đang phục vụ lưu lượng truy cập? |
| `candidate` | Bản phát hành đề xuất bổ sung những tệp migration nào? |
| `recovery` | Bản phát hành hoàn nguyên nào có thể bảo toàn lịch sử đó sau khi quá trình ghi bắt đầu? |

Điểm vào phía máy chủ `@omnitron-dev/omnitron/recovery-review` đọc mã nguồn Git cục bộ, các manifest và các gói lưu trữ. Hàm trợ giúp này trả về các đường dẫn migration cần kiểm tra trong môi trường QA.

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

Cung cấp `registeredRoot` là thư mục cấu hình vật lý tuyệt đối và `apps` là danh sách đầy đủ các bí danh artifact, bao gồm cả các payload tĩnh. Mỗi vai trò cần có `release`, `manifestSha256`, `storeRoot` và `sourceRoot` riêng. Sử dụng đúng các byte manifest đã cấp phát và một bản checkout mã nguồn sạch có cùng tiền tố cấu hình với dự án đã đăng ký.

Sự không khớp có thể giúp phát hiện các tệp chưa được ghi nhận, mã nguồn bị thiếu hoặc checksum đã bị thay đổi. Hãy giữ lại các bản kiểm kê gốc và điều tra vai trò bị ảnh hưởng. `reviewHistoricalMigrationScope` có thể giải thích ranh giới trình tạo lịch sử đối với một packer được hỗ trợ. Hàm này không cấp quyền triển khai.

Chính điểm vào `@omnitron-dev/omnitron/recovery-review` đó cũng xuất khẩu các hàm trợ giúp khôi phục handler và xác minh bản ghi thực thi dùng trong quá trình thẩm định ngoại tuyến:

- `prepareHandlerRecovery(request)` và `stageHandlerRecoveryInputs(request, staging)` xác thực và dàn dựng đầu vào thay đổi handler trên cả ba vai trò.
- `reviewHandlerRecovery(request, proof)` kiểm tra kế hoạch khôi phục đã dàn dựng dựa trên bằng chứng phát lại đã thu thập (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` xác thực các đầu vào cấu hình esbuild đã ghim (`EsbuildProfile`, `EsbuildPins`) trên các artifact của bản phát hành.
- `verifyRecoveryTranscript(input)` xác minh một bản ghi khôi phục đã lưu dựa trên các kết quả thẩm định kỳ vọng (`RecoveryQualificationExpected`).

Việc rà soát mã nguồn thành công vẫn để ngỏ câu hỏi về tính tương thích dữ liệu. Hãy chạy Pipeline thẩm định khôi phục trong môi trường QA cô lập, thực thi các thao tác ghi mới và kiểm tra bản phát hành hoàn nguyên trên các hàng dữ liệu đó. Lưu lại ID lần chạy thành công và commit thăm dò. Xem thêm tại [yêu cầu về bằng chứng phát hành](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/README.md#check-three-issued-releases-offline).

## Migration PostgreSQL bổ sung đã qua rà soát và chủ sở hữu dữ liệu {#reviewed-additive-postgres-migrations}

Các kiểm tra triển khai `preserve` và `seamless` thông thường sẽ từ chối việc bổ sung vào lịch sử migration. Để áp dụng một migration PostgreSQL bổ sung đã qua rà soát qua bản phát hành đang hoạt động bất biến **A** (incumbent), bản phát hành ứng viên đã chuẩn bị **B** và bản phát hành hoàn nguyên riêng biệt đã chuẩn bị **C** (dùng chung lịch sử migration và các tệp tĩnh của B nhưng vẫn có thể phục vụ dữ liệu do B ghi), hãy sử dụng `pnpm exec xec migrate-release` cùng với một chủ sở hữu dữ liệu PostgreSQL được cài đặt độc lập trên máy đích.

### Điều kiện tiên quyết {#reviewed-additive-prerequisites}

- Tách biệt thông tin đăng nhập cơ sở dữ liệu cho ứng dụng và cho migration với quyền kiểm soát bên ngoài đối với tất cả các tiến trình ghi.
- Có điểm khôi phục đã xác minh và bộ lưu trữ kiểm toán trên bộ điều khiển.
- Có bằng chứng chạy thử nghiệm QA cô lập đầy đủ và bị gián đoạn (bao gồm phát lại) được tạo bởi một định nghĩa Pipeline đã qua rà soát và được kiểm tra trước khi đăng ký tham gia.
- Các bản triển khai hiện có vẫn giữ nguyên chính sách migration hiện tại cho đến khi được đăng ký tham gia một cách tường minh; CLI không thể tự đăng ký chủ sở hữu dữ liệu trên một máy chủ.

### Quy trình vận hành {#reviewed-additive-workflow}

1. **Chuẩn bị bản phát hành hoàn nguyên cùng SDK (khi cần):** dùng `pnpm exec xec recovery-handlers --dry-run` (sau đó là `--review <digest>`) để dàn dựng các bản thay thế handler TypeScript đã qua rà soát dựa trên commit B vào một Git ref riêng tư (`refs/omnitron/recovery/handlers-<review>`), xuất bằng `xec recovery-export` và cấp phát bằng `xec recovery-issue`. Xác minh độc lập các chương trình migration lịch sử của bản hiện hành bằng `reviewRegistryCliRelease` từ `@omnitron-dev/omnitron/recovery-review`.
2. **Thẩm định tập hợp bản phát hành:** `pnpm exec xec migrate-release plan` ghi một định nghĩa Pipeline thủ công cho các bản phát hành A, B và C cùng commit thăm dò protocol-3 (thêm `--approval` và `--approval-sha256` một cách nhất quán xuyên suốt `plan`, `enrollment`, `review` và `apply` khi sử dụng sai khác handler).
3. **Xuất và đối chiếu đầu vào đăng ký tham gia:** sau khi QA Pipeline thành công, `pnpm exec xec migrate-release enrollment` xuất mã băm thẩm định và dấu vân tay của chủ sở hữu (`deploymentAuthorized: false`) trước khi liên kết với chủ sở hữu dữ liệu của máy chủ.
4. **Rà soát và áp dụng:** chạy `pnpm exec xec migrate-release review`, kiểm tra `digest` trả về, sau đó thực thi `pnpm exec xec migrate-release apply` với `--review <digest>` và một `--operation-id <uuid>` mới ở dạng chữ thường.

| Trạng thái xử lý | Ý nghĩa |
| --- | --- |
| `accepted` | Bản ứng viên B đã vượt qua bước xác minh và đạt trạng thái sẵn sàng ổn định (`3` cửa sổ khỏe mạnh liên tiếp). |
| `returned` | Bản hiện hành A đã tiếp tục chạy trên schema đã xác minh ban đầu, hoặc bản hoàn nguyên C đã vượt qua bước xác minh trên schema mới. |
| `cancelled` | Hàng rào chặn ghi ban đầu bị từ chối kèm bằng chứng không có thay đổi nào xảy ra. |
| `held` | Không có hành động tiếp theo nào được chứng minh; giữ nguyên trạng thái đặt chỗ và kiểm tra qua `xec migrate-release status --operation-id <uuid>`. |

### API chủ sở hữu dữ liệu — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` xuất khẩu các thành phần nguyên thủy phía máy chủ cho chủ sở hữu dữ liệu PostgreSQL được các máy đích đã đăng ký sử dụng (`OmnitronPreservedDataOwner` qua một Unix socket riêng tư có quyền `0600` tại `$OMNITRON_HOME/migration-owner/owner.sock`):

| Thành phần xuất khẩu | Trách nhiệm |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Gắn kết một `MigrationContext` đã phê duyệt (`qualification`, `layout`), UUID thao tác, `MigrationDataHost` và `PostgresMigrationStore` vào socket chủ sở hữu Netron được xác thực cục bộ |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Cô lập các vai trò ghi PostgreSQL trên nhiều cơ sở dữ liệu và đọc trạng thái hàng rào |
| `PostgresMigrationStore` / `observePostgresMigration` | Lưu trữ bền vững biên nhận lệnh, xác minh các phân vùng theo tháng và quan sát trạng thái schema/lịch sử vật lý |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Thực thi các chuyển đổi migration bảo toàn đã qua rà soát và tính toán mã băm rà soát SHA-256 chuẩn hóa |
| `reviewRegistryCliRelease` | Xác minh các chương trình migration lịch sử do registry cấp phát dựa trên mã nguồn, SDK và các bản ghim lockfile (`RegistryCliReleaseRequest`) |

Xem [hợp đồng chủ sở hữu dữ liệu đã cài đặt](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/PRESERVED-MIGRATIONS.md) để biết các chế độ lỗi, quy tắc đối soát và ranh giới khôi phục.

## Sử dụng theo chương trình và ranh giới trách nhiệm {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` là tầng thao tác có thể tái sử dụng của CLI. Tầng này chịu trách nhiệm dọn dẹp kết nối và trả về thông tin toàn vẹn. Các runner trực tiếp cung cấp `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` và `adoptChecksums`. `createMigrationRunnerWithPlugins` bổ sung các hook vòng đời mà không làm thay đổi công cụ thực thi. Sử dụng `migrationSqlClient(db)` cho câu lệnh SQL có tham số trên kết nối hiện tại của runner. `loadMigrationFiles(directory)` dùng chung trình tải tệp Node với CLI tương thích và giữ nguyên các checksum đã được xuất tường minh. `migrationLockKey(databaseName)` tái tạo định danh khóa lịch sử của CLI đó cho các hook khởi động; hãy giữ cùng một định danh trên tất cả các điểm vào.

Kysera vẫn có thể cài đặt độc lập và đảm nhiệm các cơ chế lưu trữ bền vững. Titan bổ sung DI, vòng đời kết nối và ngữ cảnh giao dịch xung quanh. Omnitron bổ sung các giá trị mặc định vận hành, lệnh và chẩn đoán. Ứng dụng chịu trách nhiệm về các thay đổi schema và chuyển đổi dữ liệu đặc thù theo miền nghiệp vụ. Console tiêu thụ các kết quả RPC; nó không có công cụ migration và không bao giờ nắm giữ thông tin xác thực cơ sở dữ liệu.

Để biết về khôi phục và gửi thông báo, hãy xem [Chẩn đoán vận hành](diagnostics.md).
