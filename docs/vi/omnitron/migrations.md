---
id: "vi/omnitron/migrations"
slug: "/vi/docs/omnitron/migrations"
title: "Di trú cơ sở dữ liệu"
description: "Định nghĩa, kiểm tra và thực thi các bản di trú cơ sở dữ liệu thông qua API dùng chung và CLI của Omnitron."
locale: "vi"
canonicalId: "omnitron/migrations"
canonicalSha256: "79d565c4817b41f0"
---

# Di trú cơ sở dữ liệu {#database-migrations}

Sử dụng `@omnitron-dev/omnitron/migration` để định nghĩa, thực thi và kiểm tra các bản di trú. `omnitron migrate` sử dụng cùng API đó. Các ứng dụng không cần một dependency Kysera riêng biệt hay một CLI di trú thứ hai.

## Bắt đầu với một cấu hình duy nhất {#start-with-one-configuration}

Cài đặt Omnitron và driver mà ứng dụng của bạn sử dụng. Ví dụ PostgreSQL này mượn một pool thông qua một adapter hẹp; nó không khởi tạo Titan DI hay khởi động daemon.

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

`--config path/to/config.ts` chọn một cấu hình khác. Lệnh mặc định là `status`; việc kiểm tra không bao giờ áp dụng các bản di trú. `--daemon` chọn tường minh registry và cơ sở dữ liệu của daemon. Không thể kết hợp tùy chọn này với `--config`. `--to NAME` áp dụng một tiền tố bao gồm cả tên đó; `--steps N` chỉ hợp lệ đối với `down`. Các tham số không hợp lệ hoặc xung đột sẽ thất bại trước khi mở kết nối cơ sở dữ liệu.

`verify` thoát với mã 2 đối với các định nghĩa đã thay đổi, tệp bị thiếu **hoặc checksum không xác định**. Một thao tác thành công thoát với mã 0; các lỗi khác sử dụng mã thoát khác 0 và bao gồm nguyên nhân cũng như hướng dẫn khắc phục. Đầu ra JSON sử dụng hợp đồng Omnitron thông thường là `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Các thao tác ghi di trú trực tiếp qua CLI yêu cầu quyền vòng đời độc lập. Trên một controller đã đăng ký, hãy sử dụng [kế hoạch schema backend](./cli.md#backend-replacement) cho các thay đổi schema của daemon. Đối với một hệ sinh thái độc lập cung cấp các script di trú theo gói, `omnitron infra migrate --dry-run` liệt kê các gói đã phân giải theo thứ tự phụ thuộc.

## Đảm bảo và giới hạn {#guarantees-and-limits}

| Cơ chế | Hành vi |
| --- | --- |
| Thực thi | Kysera sở hữu engine duy nhất, bao gồm cả CLI và các API tương thích Titan |
| Khóa PostgreSQL | Một kết nối được ghim giữ advisory lock và thực thi các bản di trú; pool một kết nối vẫn hoạt động |
| Tính nguyên tử mặc định | Mỗi phần thân bản di trú, hàng lịch sử và checksum được commit cùng nhau |
| Tính nguyên tử theo lô | `transactionMode: 'batch'` commit toàn bộ thao tác cùng nhau; yêu cầu transaction và dừng khi có lỗi |
| Kiểm tra | `status`, `inspect` và các lần chạy thử không tạo bảng hay tiếp nhận lịch sử |
| Tính toàn vẹn | Các định nghĩa SQL có digest nội dung; các callback tùy ý phải cung cấp một `checksum` ổn định |
| Rollback | Định nghĩa bị thiếu hoặc thiếu handler `down` sẽ từ chối toàn bộ kế hoạch trước khi thực hiện bất kỳ rollback nào |
| Thử lại | Không tự động thử lại mù quáng sau lỗi kết nối mơ hồ; hãy kiểm tra lịch sử bền vững trước |
| Dọn dẹp | Các lệnh tự đóng các kết nối mà chúng sở hữu và giữ lại cả lỗi thao tác lẫn lỗi dọn dẹp |

Các lần thực thi di trú PostgreSQL của daemon mới và SQLite cục bộ đều ghi lại checksum thông qua cùng engine đó. Các định nghĩa daemon dạng thủ tục cũ hơn mang các digest nguồn SHA-256 được khai báo sẵn, được kiểm tra đối chiếu với các tệp nguồn bất biến của chúng trong CI; quá trình biên dịch chuyển đổi và đường dẫn cài đặt không làm thay đổi chúng. Các định nghĩa SQL mới sử dụng `defineSqlMigration` để suy xuất digest trực tiếp từ mã SQL.

Một cơ sở dữ liệu mới phải vượt qua `omnitron --json migrate up --daemon` và tiếp theo là `omnitron --json migrate verify --daemon`. Các hàng nhật ký cũ hơn không có checksum vẫn giữ trạng thái `unverified`: cả việc kiểm tra lẫn một lần chạy `up` khác đều không tự tạo ra tính toàn vẹn lịch sử hay thay thế thời gian thực thi đã ghi nhận. Phần thân và lịch sử của các bản di trú hiện có không bị viết lại khi thêm khai báo checksum. Việc cập nhật một daemon có các khai báo này đòi hỏi một guardian hỗ trợ [chuyển đổi metadata có kiểm tra](./backend-handoff.md#checksum-metadata-on-existing-migrations). CLI ứng viên báo cáo nếu phát hiện guardian cũ hơn trước khi thay đổi trạng thái vòng đời; điều này tách biệt với việc áp dụng di trú schema hoặc tiếp nhận các giá trị băm lịch sử.

PostgreSQL và SQLite hỗ trợ các thay đổi schema trong transaction. DDL của MySQL có thể commit ngầm định, vì vậy chế độ batch từ chối MySQL. SQLite không có advisory lock xuyên tiến trình: các tiến trình ghi đồng thời có thể thất bại với lỗi busy. Hãy tuần tự hóa các lần triển khai và xử lý lỗi đó một cách tường minh. Một tiến trình sở hữu driver pool phải theo dõi các sự kiện lỗi bất đồng bộ cũng như các promise truy vấn bị từ chối.

Chế độ batch nhận một handle cơ sở dữ liệu gốc, không phải một transaction do bên gọi sở hữu. Các hook hoàn tất của plugin chạy sau khi batch đã commit. `MigrationHookError.applied` có nghĩa là thay đổi cơ sở dữ liệu đã được commit mặc dù observer của nó thất bại: không được chạy lại phần thân bản di trú để sửa lỗi cho một observer.

## Tiếp nhận một ứng dụng hiện có {#adopt-an-existing-application}

Giữ nguyên nhật ký đã triển khai, tên phiên bản, cách mã hóa checksum và danh tính khóa. Không tạo một nhật ký thứ hai hoặc suy đoán trạng thái thực thi từ việc các bảng đã tồn tại.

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

Danh tính khóa dạng văn bản sử dụng `hashtext` của PostgreSQL, tương thích với các ứng dụng trước đây từng dùng `pg_advisory_xact_lock(hashtext(...))`. Hãy giữ nguyên danh tính này trong suốt quá trình triển khai cuốn chiếu. Các ứng dụng mới sử dụng checksum nội tuyến và một `execution_order` tăng đơn điệu; các nhật ký hiện có phải chủ động khai báo đúng bố cục thực tế của chúng. Adapter sẽ từ chối nếu cột sắp xếp được yêu cầu không tồn tại. Việc tra cứu lịch sử PostgreSQL tuân theo `search_path` của kết nối; một `schema` tường minh sẽ ghim nhật ký vào schema đó. Một bảng phụ checksum được cấu hình chỉ được tạo khi ghi; việc kiểm tra không bao giờ tạo ra nó. Các phương thức `MigrationHistory` tùy chỉnh hỗ trợ các ràng buộc lưu trữ hiện có mà không cần triển khai lại phần thực thi, transaction hay cơ chế khóa.

Một hàng lịch sử không có checksum có trạng thái **unverified**, không phải bằng chứng về mã nguồn không thay đổi. Sau khi rà soát các artifact đã áp dụng, hãy sử dụng các API tường minh `adoptChecksums()` hoặc `baseline(names)` của runner. Cả hai đều lấy khóa di trú; không hàm nào ghi đè lên một digest đã tồn tại. Một baseline ghi nhận trạng thái thực thi mà không chạy phần thân bản di trú, vì vậy nó đòi hỏi bằng chứng cho thấy schema đã khớp sẵn.

`createHardenedRunner` và `runMigrationCli` giữ nguyên định dạng nhật ký Titan, khóa và checksum mã nguồn hàm trước đây cho các bản triển khai hiện có. Hành vi tin cậy ở lần dùng đầu tiên và trôi lệch khi rollback của chúng vẫn được giữ làm chính sách tương thích; các ứng dụng mới nên sử dụng `createMigrationRunner`. Các constructor lỗi cũ được xuất ra dưới tên `LegacyMigrationLockError` và `LegacyMigrationChecksumError`.

## Các bản di trú do stack sở hữu {#stack-owned-migrations}

Một phụ thuộc cơ sở dữ liệu không tự cấp quyền thay đổi schema. Hãy khai báo một chủ sở hữu di trú duy nhất theo bí danh ứng dụng của nó; tên cơ sở dữ liệu và thư mục gói có thể khác nhau:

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

Một binding đơn lẻ có thể là một object thay vì một mảng. Kiểu `MigrationBinding` được xuất ra từ `@omnitron-dev/omnitron`. Mỗi module xuất ra `defineMigrationConfig` hiện có như minh họa ở trên. Adapter lịch sử, cách mã hóa checksum và khóa của nó vẫn độc lập; mảng chỉ định thứ tự thực thi, không phải một nhật ký hợp nhất.

`config` là đường dẫn tương đối so với `cwd` đã khai báo của ứng dụng. Quá trình build gói thông thường phải xuất ra `releaseConfig` bên trong payload đã biên dịch của nó. Các bản phát hành cục bộ được chọn và các bản triển khai từ xa sử dụng chính xác thành phần đó của artifact đã xác minh. Các thành phần bị thiếu, bị thay đổi hoặc thoát ra ngoài phạm vi cho phép sẽ bị từ chối thực thi; một bí danh được import vẫn giữ nguyên gói của producer tạo ra nó. Không có cơ chế dự phòng quay về source checkout hay một migrator khác.

Cùng một kế hoạch đã chuẩn hóa sẽ điều phối việc khởi động cục bộ, triển khai từ xa và chẩn đoán. Trước khi cấp phát tài nguyên, stack cục bộ xác thực quyền sở hữu, các đường dẫn và các đích kết nối đã phân giải. Trước kết nối di trú đầu tiên, mọi cấu hình đều được import và các định nghĩa của nó được phân giải trong một tiến trình con cô lập. Các factory định nghĩa chỉ được phép tải định nghĩa; `connect()` chịu trách nhiệm tạo kết nối. Sau đó, việc thực thi sử dụng `executeMigrationOperation` từ SDK riêng của ứng dụng. Các callback SQL và kết nối vẫn có thể thất bại lúc chạy; kiểm tra tiền điều kiện không phải là bằng chứng cho thấy bản di trú sẽ thành công.

Một cấu hình nhận đầy đủ `DATABASE_URL` đã phân giải, bao gồm cả các tùy chọn TLS và phiên. Đường dẫn cơ sở dữ liệu phải khớp với cơ sở dữ liệu đã khai báo. Các tùy chọn truy vấn không thể thay thế host, port, cơ sở dữ liệu hay thông tin xác thực của URL. Các chủ sở hữu xung đột trên cùng một đích đã phân giải sẽ khiến kế hoạch bị từ chối. Việc phân giải vault được quản lý vẫn là một phần của hợp đồng môi trường hiện có của stack; các bí mật không bao giờ được truyền dưới dạng tham số dòng lệnh.

Quá trình chuẩn bị di trú xác thực `settings.appEnv` đối với mọi ứng dụng trong stack trước khi chọn các chủ sở hữu di trú. Các ứng dụng không chạy di trú có thể có các ghi đè môi trường riêng; tuy nhiên một tên ứng dụng không xác định vẫn làm kế hoạch bị từ chối. Mỗi migrator được chọn chỉ nhận môi trường ứng dụng đã phân giải của riêng nó, bao gồm các bí mật được quản lý, thay vì môi trường của các thành viên khác trong stack.

Tất cả các chương trình được yêu cầu đều được chuẩn bị trước khi thực thi bất kỳ chương trình nào. Một bản di trú thất bại sẽ chặn việc kích hoạt ứng dụng ứng viên, và một bản di trú bị gián đoạn không bao giờ được tự động thử lại. Các registry đã commit trước đó vẫn giữ nguyên trạng thái đã commit: không có transaction toàn cục nào trải dài qua nhiều registry hoặc cơ sở dữ liệu. Hãy sử dụng các thay đổi schema tương thích ngược, bản sao lưu, cùng với `status`/`verify` trước khi quyết định cách tiếp tục.

Các chủ sở hữu di trú tường minh trên các stack từ xa phải nằm trên một node duy nhất không mơ hồ, được xử lý trước các consumer. Nhiều chủ sở hữu phân tán trên các node khác nhau sẽ bị từ chối trước khi cấp phát tài nguyên: luồng triển khai hiện tại không có rào cản di trú toàn cục. Một ứng dụng được nhân bản không bị rút gọn âm thầm thành một chủ sở hữu di trú tùy ý.

### Các script hiện có {#existing-scripts}

`migrate: true` giữ lại chương trình quy ước `src/database/migrate.ts` → `dist/database/migrate.js`, với tên cơ sở dữ liệu làm bí danh ứng dụng của nó. Đối với cách viết tương thích này, một `cwd` bị bỏ trống hoặc trỏ về root vẫn giữ `apps/<database>`; một `cwd` khác được khai báo sẽ được ưu tiên. Script nhận `DATABASE_URL` và các trường kết nối có tiền tố ứng dụng của producer ban đầu. Hợp đồng cũ này không thể bảo toàn các tùy chọn truy vấn trên URL và sẽ từ chối chúng thay vì bỏ qua các thiết lập TLS hoặc định tuyến. `migrationDir`, vốn chưa từng kiểm soát việc thực thi, sẽ bị từ chối kèm hướng dẫn khắc phục là khai báo một binding tường minh.

Việc không khai báo hoặc đặt giá trị `false` đồng nghĩa với không chạy di trú. Các node từ xa không còn suy diễn quyền từ `DATABASE_URL` hay sự hiện diện của một script quy ước nữa. Các binding boolean cũ mô tả cơ sở dữ liệu cục bộ của từng node; hãy sử dụng một chủ sở hữu tường minh cho cơ sở dữ liệu dùng chung. Các phân bổ node không sở hữu không bao giờ cấp phát hay di trú các dịch vụ của controller.

### Xem trước và chẩn đoán {#preview-and-diagnosis}

```bash
omnitron infra migrate --stack dev --dry-run
omnitron infra migrate --stack dev
```

Lệnh độc lập sử dụng cùng các mục tiêu đã khai báo và các cấu hình theo thứ tự. Nó đọc môi trường tường minh của ứng dụng và của stack, hoặc môi trường gọi lệnh; nó không tự bịa ra các giá trị kết nối mặc định hay truy xuất từ một vault được quản lý. Một stack đã đăng ký hoặc từ xa yêu cầu phải có controller đã được bầu. Nếu không có chính sách di trú cơ sở dữ liệu nào tồn tại, luồng `infra migrate` cũ hơn khi được gọi tường minh vẫn chạy các script `migrate` của gói trong workspace theo thứ tự phụ thuộc. Một chính sách `false` tường minh không bao giờ rơi xuống các script đó.

Trong Omnitron 0.4.12 và 0.4.13, việc chọn một stack đã khai báo không tự động cung cấp môi trường ứng dụng đã phân giải của chủ sở hữu cho lệnh độc lập này. Nếu URL cơ sở dữ liệu chỉ tồn tại trong môi trường được quản lý đó, quá trình lập kế hoạch sẽ từ chối trước khi bất kỳ câu SQL di trú nào chạy. Chủ sở hữu di trú được khai báo và khả năng phân giải kết nối của CLI là hai bước kiểm tra tách biệt.

Console và chẩn đoán stack qua CLI hiển thị các chủ sở hữu và tính khả dụng của chương trình mà không thực thi các cấu hình hay mở kết nối cơ sở dữ liệu. Quyền truy cập cơ sở dữ liệu, tính tương thích schema và việc hoàn tất di trú vẫn là các bằng chứng tách biệt. Các worker lúc chạy nên kiểm tra schema bắt buộc của chúng thông qua API runner chỉ đọc thay vì áp dụng DDL khi khởi động.

## Kiểm tra bản phát hành hoàn trả trước lần ghi đầu tiên {#post-write-recovery}

Giả sử một bản phát hành mới thêm một cột và bắt đầu ghi dữ liệu vào đó. Ứng dụng đang chạy trước đó có thể không còn hiểu được các dòng đã lưu nữa. Hãy rà soát ba bản phát hành đã công bố trước khi lên lịch chạy diễn tập.

| Vai trò | Câu hỏi |
| --- | --- |
| `incumbent` | Bản phát hành nào hiện đang phục vụ lưu lượng? |
| `candidate` | Bản phát hành đề xuất bổ sung những tệp migration nào? |
| `recovery` | Bản phát hành hoàn trả nào có thể bảo toàn lịch sử đó sau khi quá trình ghi bắt đầu? |

Điểm đầu vào phía máy chủ `@omnitron-dev/omnitron/recovery-review` đọc mã nguồn Git cục bộ, các manifest và kho lưu trữ. Trình trợ giúp này trả về các đường dẫn migration cần kiểm tra trong môi trường QA.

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

Cung cấp `registeredRoot` là thư mục cấu hình vật lý tuyệt đối và `apps` là danh sách đầy đủ các bí danh artifact, bao gồm cả các payload tĩnh. Mỗi vai trò cần có `release`, `manifestSha256`, `storeRoot` và `sourceRoot` riêng. Hãy sử dụng byte của manifest đã phát hành và một bản checkout mã nguồn sạch với cùng tiền tố cấu hình như dự án đã đăng ký.

Sự sai lệch có thể chỉ ra các tệp chưa được ghi nhận, mã nguồn bị thiếu hoặc checksum đã thay đổi. Hãy giữ lại các bảng kiểm kê gốc và điều tra vai trò bị ảnh hưởng. `reviewHistoricalMigrationScope` có thể giải thích ranh giới trình tạo lịch sử cho một packer được hỗ trợ. Nó không cấp quyền triển khai.

Một lần rà soát mã nguồn thành công vẫn để lại câu hỏi về khả năng tương thích dữ liệu. Hãy chạy Pipeline kiểm định khôi phục trong môi trường QA tách biệt, thực thi các thao tác ghi mới và kiểm tra bản phát hành hoàn trả đối chiếu với các dòng dữ liệu đó. Lưu lại ID lần chạy thành công và commit thăm dò. Xem [các yêu cầu về bằng chứng phát hành](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline).

## Sử dụng theo lập trình và ranh giới trách nhiệm {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` là tầng thao tác có thể tái sử dụng của CLI. Tầng này chịu trách nhiệm dọn dẹp kết nối và trả về thông tin toàn vẹn. Các runner trực tiếp cung cấp `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` và `adoptChecksums`. `createMigrationRunnerWithPlugins` bổ sung các hook vòng đời mà không làm thay đổi công cụ thực thi. Sử dụng `migrationSqlClient(db)` cho SQL có tham số trên kết nối hiện tại của runner. `loadMigrationFiles(directory)` dùng chung trình tải tệp Node với CLI tương thích và bảo toàn các checksum được export tường minh. `migrationLockKey(databaseName)` tái tạo định danh khóa lịch sử của CLI đó cho các hook khởi động; hãy giữ nguyên cùng một định danh trên tất cả các điểm đầu vào.

Kysera vẫn có thể cài đặt độc lập và chịu trách nhiệm về các cơ chế lưu trữ bền vững. Titan bổ sung DI, vòng đời kết nối và ngữ cảnh giao dịch xung quanh. Omnitron bổ sung các giá trị mặc định vận hành, lệnh và chẩn đoán. Các ứng dụng chịu trách nhiệm về thay đổi lược đồ và chuyển đổi dữ liệu đặc thù theo miền nghiệp vụ. Console tiêu thụ kết quả RPC; nó không có công cụ migration và không bao giờ nắm giữ thông tin xác thực cơ sở dữ liệu.

Để biết về khôi phục và gửi thông báo, xem [Chẩn đoán vận hành](diagnostics.md).
