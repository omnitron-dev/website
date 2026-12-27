---
id: "vi/omnitron/migrations"
slug: "/vi/docs/omnitron/migrations"
title: "Di chuyển cơ sở dữ liệu"
description: "Định nghĩa, kiểm tra và thực thi các migration cơ sở dữ liệu thông qua API và CLI dùng chung của Omnitron."
locale: "vi"
canonicalId: "omnitron/migrations"
canonicalSha256: "762a339a356e5260"
---

# Di chuyển cơ sở dữ liệu {#database-migrations}

Sử dụng `@omnitron-dev/omnitron/migration` để định nghĩa, thực thi và
kiểm tra migration. `omnitron migrate` sử dụng cùng API đó. Các ứng dụng không cần
một dependency Kysera riêng biệt hay một CLI migration thứ hai.

## Bắt đầu với một cấu hình duy nhất {#start-with-one-configuration}

Cài đặt Omnitron và driver mà ứng dụng của bạn sử dụng. Ví dụ PostgreSQL này
mượn một pool thông qua một adapter thu hẹp; nó không khởi tạo Titan DI hay
khởi động daemon.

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

`--config path/to/config.ts` chọn một cấu hình khác. Lệnh mặc định
là `status`; việc kiểm tra không bao giờ áp dụng các migration. `--daemon` chọn tường minh
registry và cơ sở dữ liệu của daemon. Cờ này không thể kết hợp với `--config`.
`--to NAME` áp dụng một tiền tố bao gồm cả mục đích (inclusive prefix); `--steps N` chỉ hợp lệ cho `down`.
Các tham số không hợp lệ hoặc xung đột sẽ thất bại trước khi mở cơ sở dữ liệu.

`verify` thoát với mã 2 đối với các định nghĩa bị thay đổi, tệp bị thiếu **hoặc
checksum không xác định**. Một thao tác thành công thoát với mã 0; các lỗi khác sử dụng
mã thoát khác 0 và bao gồm nguyên nhân cùng hướng dẫn khắc phục. Đầu ra JSON sử dụng
hợp đồng `{ ok, data }` / `{ ok: false, error, diagnostic }` thông thường của Omnitron.

Các thao tác ghi migration trực tiếp qua CLI yêu cầu quyền quản lý vòng đời độc lập. Trên một controller đã được đăng ký, hãy sử dụng [kế hoạch schema backend](./cli.md#backend-replacement) cho các thay đổi schema của daemon. Đối với một hệ sinh thái độc lập cung cấp các script migration cho package, `omnitron infra migrate --dry-run` sẽ liệt kê các package đã được phân giải theo thứ tự phụ thuộc.

## Đảm bảo và giới hạn {#guarantees-and-limits}

| Cơ chế | Hành vi |
| --- | --- |
| Thực thi | Kysera sở hữu engine duy nhất, bao gồm cả CLI và các API tương thích Titan |
| Khóa PostgreSQL | Một kết nối được ghim giữ advisory lock và thực thi các migration; pool một kết nối vẫn hoạt động |
| Tính nguyên tử mặc định | Mỗi phần thân migration, hàng lịch sử và checksum được commit cùng nhau |
| Tính nguyên tử theo lô (Batch) | `transactionMode: 'batch'` commit toàn bộ thao tác cùng nhau; yêu cầu hỗ trợ transaction và dừng lại khi có lỗi |
| Kiểm tra | `status`, `inspect` và các lượt chạy thử không tạo bảng hay tiếp nhận lịch sử |
| Tính toàn vẹn | Các định nghĩa SQL có digest nội dung; các callback tùy ý phải cung cấp một `checksum` ổn định |
| Rollback | Các định nghĩa bị thiếu hoặc thiếu handler `down` sẽ từ chối toàn bộ kế hoạch trước khi thực hiện bất kỳ rollback nào |
| Thử lại | Không tự động thử lại mù quáng sau khi lỗi kết nối không rõ ràng; hãy kiểm tra lịch sử bền vững trước |
| Dọn dẹp | Các lệnh tự đóng các kết nối thuộc sở hữu của chúng và bảo toàn cả lỗi thao tác lẫn lỗi dọn dẹp |

Các lần thực thi migration mới cho PostgreSQL của daemon và SQLite cục bộ đều ghi lại checksum thông qua
cùng một engine đó. Các định nghĩa daemon dạng thủ tục cũ hơn mang các digest
mã nguồn SHA-256 đã khai báo, được kiểm tra đối chiếu với các tệp mã nguồn bất biến của chúng trong CI; quá trình biên dịch chuyển đổi
và đường dẫn cài đặt không làm thay đổi chúng. Các định nghĩa SQL mới sử dụng
`defineSqlMigration` để suy xuất digest trực tiếp từ mã SQL.

Một cơ sở dữ liệu mới tinh phải vượt qua `omnitron --json migrate up --daemon` và tiếp theo là
`omnitron --json migrate verify --daemon`. Các hàng nhật ký cũ hơn không có checksum
vẫn giữ trạng thái `unverified`: cả việc kiểm tra lẫn một lần chạy `up` khác đều không tự tạo ra
tính toàn vẹn lịch sử hay thay thế thời gian thực thi đã được ghi lại. Phần thân migration hiện có và
lịch sử không bị viết lại khi thêm khai báo checksum. Việc cập nhật một daemon
có các khai báo này yêu cầu một guardian hỗ trợ
[chuyển tiếp metadata có kiểm tra](./backend-handoff.md#checksum-metadata-on-existing-migrations).
CLI ứng viên sẽ báo cáo guardian cũ hơn trước khi thay đổi trạng thái vòng đời;
việc này tách biệt với việc áp dụng migration schema hoặc tiếp nhận các mã băm lịch sử.

PostgreSQL và SQLite hỗ trợ các thay đổi schema có tính giao dịch. DDL của MySQL có thể commit
ngầm định, vì vậy chế độ batch từ chối MySQL. SQLite không có advisory lock
liên tiến trình: các tiến trình ghi đồng thời có thể thất bại với lỗi bận. Hãy tuần tự hóa các đợt triển khai và
xử lý lỗi đó một cách tường minh. Một tiến trình sở hữu driver pool phải lắng nghe
các sự kiện lỗi bất đồng bộ của nó cũng như các promise truy vấn bị từ chối.

Chế độ batch nhận một handle cơ sở dữ liệu gốc, không phải một transaction thuộc sở hữu của bên gọi. Các hook
hoàn thành của plugin chạy sau khi batch được commit. `MigrationHookError.applied` có nghĩa là
thay đổi cơ sở dữ liệu đã được commit mặc dù observer của nó thất bại: không chạy lại
phần thân migration để sửa một observer.

## Tiếp nhận một ứng dụng hiện có {#adopt-an-existing-application}

Bảo toàn nhật ký đã triển khai, tên phiên bản, cách mã hóa checksum và danh tính
khóa. Không tạo nhật ký thứ hai hoặc suy đoán trạng thái thực thi từ việc các bảng đang tồn tại.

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

Các danh tính khóa dạng văn bản sử dụng `hashtext` của PostgreSQL, tương thích với các ứng dụng
trước đây đã dùng `pg_advisory_xact_lock(hashtext(...))`. Giữ nguyên danh tính này
trong suốt quá trình triển khai cuốn chiếu. Các ứng dụng mới sử dụng checksum nội tuyến
và `execution_order` tăng đơn điệu; các nhật ký hiện có phải cấu hình để dùng đúng bố cục
thực tế của chúng. Adapter sẽ từ chối một cột sắp xếp được yêu cầu nếu cột đó không tồn tại.
Việc tra cứu lịch sử PostgreSQL tuân theo `search_path` của kết nối; một `schema`
tường minh sẽ ghim nhật ký vào schema đó. Một bảng phụ lưu checksum được cấu hình chỉ được tạo
khi ghi; việc kiểm tra không bao giờ tạo ra nó. Các phương thức `MigrationHistory` tùy chỉnh hỗ trợ các ràng buộc lưu trữ hiện có mà không cần
triển khai lại việc thực thi, giao dịch hay khóa.

Một hàng lịch sử không có checksum là **unverified**, không phải bằng chứng cho thấy mã nguồn không thay đổi.
Sau khi rà soát các artifact đã áp dụng, hãy sử dụng các API tường minh
`adoptChecksums()` hoặc `baseline(names)` của runner. Cả hai đều giữ khóa migration;
cả hai đều không ghi đè lên một digest đã tồn tại. Một baseline ghi nhận việc thực thi mà không
chạy phần thân migration, vì vậy nó yêu cầu bằng chứng rằng schema đã
khớp sẵn.

`createHardenedRunner` và `runMigrationCli` bảo toàn định dạng nhật ký Titan,
khóa và checksum mã nguồn hàm trước đây cho các bản triển khai hiện có. Hành vi
tin cậy ở lần dùng đầu và trôi dạt khi rollback của nó vẫn là các chính sách tương thích;
các ứng dụng mới nên sử dụng `createMigrationRunner`. Các hàm tạo lỗi kế thừa
được export dưới tên `LegacyMigrationLockError` và `LegacyMigrationChecksumError`.

## Migration do stack sở hữu {#stack-owned-migrations}

Một phụ thuộc cơ sở dữ liệu không đồng nghĩa với quyền thay đổi schema. Khai báo một chủ sở hữu
migration bằng bí danh ứng dụng của nó; tên cơ sở dữ liệu và thư mục package có thể khác nhau:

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

Một binding đơn lẻ có thể là một đối tượng thay vì một mảng. Kiểu `MigrationBinding`
được export từ `@omnitron-dev/omnitron`. Mỗi module export
`defineMigrationConfig` hiện có như đã trình bày ở trên. Bộ điều hợp lịch sử, cách mã hóa checksum và
khóa của nó vẫn độc lập; mảng chỉ định thứ tự thực thi, không phải một nhật ký hợp nhất.

`config` có đường dẫn tương đối so với `cwd` đã khai báo của ứng dụng. Quá trình build package
thông thường phải xuất ra `releaseConfig` bên trong payload đã biên dịch của nó. Các bản phát hành cục bộ được chọn
và các bản triển khai từ xa sử dụng chính xác thành phần đó của artifact đã được xác minh. Các thành phần bị thiếu,
bị thay đổi hoặc thoát ra ngoài phạm vi sẽ bị từ chối thực thi; một bí danh được import vẫn giữ nguyên package của bên cung cấp nó.
Không có cơ chế dự phòng quay về bản checkout mã nguồn hay một migrator khác.

Cùng một kế hoạch đã được chuẩn hóa điều phối việc khởi động cục bộ, triển khai từ xa và chẩn đoán.
Trước khi cấp phát, stack cục bộ xác thực quyền sở hữu, các đường dẫn và các đích
kết nối đã phân giải. Trước kết nối migration đầu tiên, mọi cấu hình được
import và các định nghĩa của nó được phân giải trong một tiến trình con cô lập. Các factory định nghĩa
chỉ được phép nạp định nghĩa; `connect()` chịu trách nhiệm tạo kết nối. Sau đó, việc thực thi sử dụng
`executeMigrationOperation` từ SDK riêng của ứng dụng. Các callback SQL và kết nối
vẫn có thể thất bại ở thời điểm chạy; kiểm tra trước không phải là bằng chứng đảm bảo migration sẽ
thành công.

Một cấu hình nhận `DATABASE_URL` đã phân giải đầy đủ, bao gồm các tùy chọn TLS và phiên.
Đường dẫn cơ sở dữ liệu phải khớp với cơ sở dữ liệu đã khai báo. Các tùy chọn truy vấn không thể
thay thế host, port, database hoặc thông tin xác thực của URL. Các chủ sở hữu xung đột trên cùng một
đích đã phân giải sẽ khiến kế hoạch bị từ chối. Việc phân giải vault được quản lý vẫn là một phần của
hợp đồng môi trường hiện có của stack; các bí mật không bao giờ được truyền dưới dạng tham số dòng lệnh.

Quá trình chuẩn bị migration xác thực `settings.appEnv` đối chiếu với mọi ứng dụng trong
stack trước khi chọn các chủ sở hữu migration. Các ứng dụng không chạy migration có thể có các
ghi đè môi trường riêng; một tên ứng dụng không xác định vẫn sẽ khiến kế hoạch bị từ chối.
Mỗi migrator được chọn chỉ nhận môi trường ứng dụng đã phân giải của riêng nó,
bao gồm các bí mật được quản lý, thay vì môi trường của các thành viên khác trong stack.

Tất cả các chương trình được yêu cầu đều được chuẩn bị trước khi thực thi bất kỳ chương trình nào. Một migration thất bại sẽ chặn
việc kích hoạt ứng dụng ứng viên, và một migration bị gián đoạn không bao giờ được thử lại
tự động. Các registry đã commit trước đó vẫn giữ nguyên trạng thái đã commit: không có giao dịch
toàn cục xuyên suốt các registry hoặc cơ sở dữ liệu. Hãy sử dụng các thay đổi schema tương thích, bản sao lưu
và `status`/`verify` trước khi quyết định cách tiếp tục.

Các chủ sở hữu migration tường minh trên các stack từ xa phải nằm trên một node duy nhất không mơ hồ, được xử lý
trước các bên tiêu thụ. Nhiều chủ sở hữu phân tán trên các node khác nhau sẽ bị từ chối trước khi
cấp phát: luồng triển khai hiện tại không có rào cản migration toàn cục. Một ứng dụng được nhân bản
không bị rút gọn âm thầm thành một chủ sở hữu migration tùy ý.

### Các script hiện có {#existing-scripts}

`migrate: true` bảo toàn chương trình theo quy ước `src/database/migrate.ts` →
`dist/database/migrate.js`, với tên cơ sở dữ liệu làm bí danh ứng dụng của nó.
Đối với cách viết tương thích này, `cwd` bị bỏ qua hoặc ở gốc vẫn giữ `apps/<database>`;
một `cwd` khác được khai báo sẽ được ưu tiên. Script nhận `DATABASE_URL` và
các trường kết nối có tiền tố ứng dụng của bên cung cấp ban đầu. Hợp đồng kế thừa này không thể
bảo toàn các tùy chọn truy vấn của URL và từ chối chúng thay vì bỏ qua các thiết lập TLS hoặc định tuyến.
`migrationDir`, vốn chưa từng điều khiển việc thực thi, sẽ bị từ chối kèm hướng dẫn khắc phục
là khai báo một binding tường minh.

Việc không khai báo hoặc chọn tắt (false) có nghĩa là không chạy migration. Các node từ xa không còn suy đoán quyền
từ `DATABASE_URL` hay sự hiện diện của một script theo quy ước. Các binding kiểu boolean kế thừa
mô tả cơ sở dữ liệu cục bộ của từng node; hãy sử dụng một chủ sở hữu tường minh cho cơ sở dữ liệu dùng chung.
Các phân bổ node không nắm quyền sở hữu không bao giờ cấp phát hay chạy migration cho các dịch vụ của controller.

### Xem trước và chẩn đoán {#preview-and-diagnosis}

Đối với một stack đã đăng ký, các migration chạy thông qua hợp đồng rà soát và thực thi
`OmnitronProject` của daemon (`reviewStackMigrations`, `migrateStack`,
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
```

Một lệnh `omnitron infra migrate --stack <project>/<stack>` trần mà không có `--dry-run`,
`--status`, hoặc cả `--review <sha256>` và `--request-id <uuid>` sẽ bị từ chối
trước khi mở bất kỳ kết nối cơ sở dữ liệu nào. Việc tái sử dụng một `--request-id` đã tồn tại không bao giờ
chạy lại migration; thay vào đó hãy kiểm tra trạng thái của nó bằng `--status <uuid>`. Tham số tùy chọn
`[app]` thu hẹp phạm vi rà soát hoặc thực thi xuống một bí danh ứng dụng. `--status`
thoát với mã khác 0 bất cứ khi nào `state` của biên nhận không phải là `succeeded`.

Khi không có `--stack`, trên một hệ sinh thái độc lập không có chính sách migration stack nào được đăng ký,
`omnitron infra migrate [app] [--dry-run]` sẽ phân giải các workspace package
có script `migrate` và chạy `pnpm run migrate` một lần cho mỗi package theo
thứ tự phụ thuộc. Một chính sách `migrate: false` tường minh không bao giờ chuyển tiếp sang
chạy các script của workspace.

Chẩn đoán stack trên Console và CLI hiển thị các chủ sở hữu và tính khả dụng của chương trình mà không thực thi
cấu hình hay mở kết nối cơ sở dữ liệu. Quyền truy cập cơ sở dữ liệu, tính tương thích của schema và
việc hoàn thành migration vẫn là các bằng chứng tách biệt. Các worker tại thời điểm chạy nên kiểm tra
schema yêu cầu của chúng thông qua API runner chỉ đọc thay vì áp dụng DDL khi khởi động.

## Kiểm tra bản phát hành khôi phục trước lần ghi đầu tiên {#post-write-recovery}

Giả sử một bản phát hành mới thêm một cột và bắt đầu ghi dữ liệu vào cột đó. Ứng dụng đang chạy trước đó có thể không còn hiểu được các hàng đã lưu. Hãy rà soát ba bản phát hành đã công bố trước khi lên lịch diễn tập.

| Vai trò | Câu hỏi |
| --- | --- |
| `incumbent` | Bản phát hành nào hiện đang phục vụ lưu lượng? |
| `candidate` | Bản phát hành đề xuất bổ sung những tệp migration nào? |
| `recovery` | Bản phát hành quay lui nào có thể bảo toàn lịch sử đó sau khi bắt đầu ghi dữ liệu? |

Điểm vào phía máy chủ `@omnitron-dev/omnitron/recovery-review` đọc các nguồn Git cục bộ, manifest và kho lưu trữ (archive). Trình trợ giúp này trả về các đường dẫn migration cần kiểm tra trong môi trường QA.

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

Cung cấp `registeredRoot` là thư mục cấu hình vật lý tuyệt đối và `apps` là danh sách đầy đủ các bí danh artifact, bao gồm cả payload tĩnh. Mỗi vai trò cần có `release`, `manifestSha256`, `storeRoot` và `sourceRoot` riêng. Hãy sử dụng các byte manifest đã phát hành và một bản checkout mã nguồn sạch có cùng tiền tố cấu hình với dự án đã đăng ký.

Sự sai lệch có thể giúp phát hiện các tệp chưa được ghi nhận, mã nguồn bị thiếu hoặc checksum đã thay đổi. Hãy giữ lại các bản kiểm kê ban đầu và điều tra vai trò bị ảnh hưởng. `reviewHistoricalMigrationScope` có thể giải thích ranh giới bên tạo (producer boundary) lịch sử cho một trình đóng gói (packer) được hỗ trợ. Hàm này không cấp quyền triển khai.

Cùng điểm vào `@omnitron-dev/omnitron/recovery-review` đó cũng export các trình trợ giúp khôi phục handler và xác minh bản ghi (transcript) được sử dụng trong quá trình thẩm định ngoại tuyến:

- `prepareHandlerRecovery(request)` và `stageHandlerRecoveryInputs(request, staging)` xác thực và chuẩn bị (stage) các đầu vào thay đổi handler trên cả ba vai trò.
- `reviewHandlerRecovery(request, proof)` kiểm tra kế hoạch khôi phục đã chuẩn bị so với bằng chứng phát lại (replay evidence) đã thu thập (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` xác thực các đầu vào cấu hình esbuild đã ghim (`EsbuildProfile`, `EsbuildPins`) trên các artifact của bản phát hành.
- `verifyRecoveryTranscript(input)` xác minh bản ghi khôi phục đã lưu so với kết quả thẩm định kỳ vọng (`RecoveryQualificationExpected`).

Một lần rà soát mã nguồn thành công vẫn để lại câu hỏi về tính tương thích dữ liệu. Hãy chạy Pipeline thẩm định khôi phục trong môi trường QA cô lập, thực thi các thao tác ghi mới và kiểm tra bản phát hành quay lui với các hàng dữ liệu đó. Lưu lại ID lần chạy thành công và probe commit. Xem thêm tại [các yêu cầu về bằng chứng phát hành](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline).

## Sử dụng theo chương trình và ranh giới trách nhiệm {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` là tầng thao tác có thể tái sử dụng của CLI. Hàm này chịu trách nhiệm dọn dẹp kết nối và trả về thông tin toàn vẹn. Các runner trực tiếp cung cấp `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` và `adoptChecksums`. `createMigrationRunnerWithPlugins` bổ sung các hook vòng đời mà không làm thay đổi engine thực thi. Sử dụng `migrationSqlClient(db)` cho SQL tham số hóa trên kết nối hiện tại của runner. `loadMigrationFiles(directory)` dùng chung trình tải tệp Node với CLI tương thích và bảo toàn các checksum được export tường minh. `migrationLockKey(databaseName)` tái tạo định danh khóa (lock identity) lịch sử của CLI đó cho các hook khởi động; hãy giữ nguyên định danh này trên mọi điểm vào.

Kysera vẫn có thể cài đặt độc lập và phụ trách các cơ chế lưu trữ bền vững (persistence). Titan bổ sung DI, vòng đời kết nối và ngữ cảnh giao dịch xung quanh (ambient transaction context). Omnitron bổ sung các giá trị mặc định vận hành, lệnh và công cụ chẩn đoán. Các ứng dụng chịu trách nhiệm về các thay đổi schema và chuyển đổi dữ liệu đặc thù theo miền nghiệp vụ. Console tiêu thụ kết quả RPC; nó không có migration engine và không bao giờ nắm giữ thông tin xác thực cơ sở dữ liệu.

Để biết về khôi phục và gửi thông báo, xem [Chẩn đoán vận hành](diagnostics.md).
