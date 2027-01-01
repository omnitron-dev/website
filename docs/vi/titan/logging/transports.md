---
sidebar_position: 2
id: "vi/titan/logging/transports"
slug: "/vi/docs/titan/logging/transports"
title: "Transport ghi log"
description: "Nơi các bản ghi log được gửi đến — stdout bất đồng bộ, các stream đích bổ sung và sink bất đồng bộ ITransport."
locale: "vi"
canonicalId: "titan/logging/transports"
canonicalSha256: "15646c48b678a3eb"
---

# Transport ghi log {#log-transports}

Logger của Titan là Pino. Mọi dòng log đều đi tới stdout (bất đồng bộ, hoặc qua `multistream` khi có các sink bổ sung). Ngoài ra, bạn có **hai** cách để phân phối bản ghi tới các nơi khác:

- **`destinations`** — các stream Pino thô. Mỗi stream nhận dòng JSON đã được tuần tự hóa dưới dạng `Buffer`/chunk và được gắn trực tiếp vào `multistream` của Pino.
- **`transports`** (`ITransport`) — các đối tượng có phương thức `write(log)` nhận từng **bản ghi đã tuần tự hóa hoàn chỉnh được parse ngược lại thành đối tượng**, được chuyển giao **tách khỏi** hot path của Pino và **cô lập** trong try/catch. `flush()` được `LoggerService.flush()` await.

Cả hai cơ chế đều hoạt động đầy đủ. Trang này trình bày về luồng ghi, tiếp theo là `destinations`, sau đó là `transports`, và cuối cùng là khi nào nên dùng loại nào.

## Luồng ghi thực tế: các stream Pino bất đồng bộ {#the-real-write-path-async-pino-streams}

Khi module khởi động (`LoggerModule.forRoot(...)`), `LoggerService` khởi tạo logger Pino gốc theo một trong các dạng sau:

- **Không có `destinations`, không có `transports`, đầu ra JSON** — Pino ghi vào một **đích stdout bất đồng bộ** (`pino.destination({ dest: 1, sync: false })`). Các lời gọi log không làm block event loop tại syscall `write()`. Đây là mặc định cho hầu hết mọi ứng dụng production.
- **Đầu ra pretty, không có sink bổ sung** — Pino ghi thông qua stream `pino-pretty` trực tiếp tới stdout (xem [Định dạng đầu ra](./overview.md)).
- **Có cấu hình `destinations` và/hoặc `transports`** — Pino ghi qua `multistream` bao gồm stream stdout **cộng với** mọi stream `destinations` **cộng với** (khi có bất kỳ transport nào được đăng ký) một stream fan-out duy nhất điều phối các sink `ITransport`. Mỗi stream `destinations` do người dùng cung cấp được bọc trong **`LogSinkGuard`** (`packages/titan/src/modules/logger/sink-guard.ts`), hỗ trợ `delivery?: 'sync' | 'async'`, giới hạn dữ liệu đang chờ trong buffer ở mức **1 MiB** (`MAX_PENDING_BYTES`), áp đặt timeout xác nhận ghi **30 s**, và cô lập lỗi stream để một sink chậm hoặc gặp lỗi không bao giờ đưa wrapper vào trạng thái lỗi của `Writable` hay làm nghẽn các stream cùng cấp.

Mã nguồn: nhánh chọn stream trong `LoggerService.initialize` (`packages/titan/src/modules/logger/logger.service.ts`) và `LogSinkGuard` (`packages/titan/src/modules/logger/sink-guard.ts`).

### Phân phối ra các stream bổ sung với `destinations` {#fanning-out-to-extra-streams-with-destinations}

`destinations` là cách dùng stream thô để gửi cùng các dòng log JSON tới một nơi khác ngoài stdout — một tệp, một socket, hoặc một sink thứ hai. Mỗi mục có thể là một `WritableStream` thô hoặc `{ stream, level?, delivery?: 'sync' | 'async' }`, và nó nhận JSON đã định dạng bởi Pino dưới dạng chunk:

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info', delivery: 'async' },
  ],
})
```

Kiểm tra trạng thái buffer, dữ liệu bị bỏ qua (drop) và lỗi của từng sink tại runtime thông qua `loggerService.getSinkHealth(): LogSinkHealth[]`.

Stream stdout luôn được đưa vào làm stream đầu tiên; các mục của bạn được thêm song song với nó. Sử dụng `pino.destination()` hoặc `fs.createWriteStream()` cho các đích là tệp. Tùy chọn này được định kiểu trên `ILoggerModuleOptions.destinations` (`ILoggerModuleOptions.destinations` trong `logger.types.ts`).

### Stdout bất đồng bộ và quá trình tắt ứng dụng {#async-stdout-and-shutdown}

Khi stdout là đích bất đồng bộ, các dòng nằm trong buffer có thể bị mất nếu tiến trình bị tắt đột ngột (hard-kill). Để giữ lại tối đa dữ liệu có thể khi thoát bình thường, `LoggerService` cài đặt một hook flush trên toàn tiến trình cho `beforeExit`, `SIGTERM` và `SIGINT`, gọi `flushSync()` trên mọi đích bất đồng bộ đã đăng ký (`LoggerService.installFlushOnExit`). `SIGKILL` vẫn làm mất dữ liệu chưa được flush — không có cách khôi phục nào ở user-space cho trường hợp đó.

Hook flush chỉ được cài đặt **một lần cho mỗi tiến trình** và theo dõi đích của từng instance `LoggerService` trong một `Set` dùng chung, vì vậy việc khởi tạo lặp lại (khi chạy test, hot-reload) không bỏ sót việc flush cũng như không flush trùng lặp.

## Interface `ITransport` {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

Chỉ `name` và `write` là bắt buộc; `flush` là tùy chọn. Không có phương thức `dispose()`, không có hook `filter`, và không có các tùy chọn `bufferSize`/`flushEveryMs`. (Định nghĩa: interface `ITransport` trong `logger.types.ts`.)

### Cách `write()` được gọi {#how-write-is-driven}

Phương thức `write()` của một transport đã đăng ký **được gọi cho mọi dòng log**, với các đảm bảo sau (`LoggerService.createTransportFanout`):

- **Nó nhận bản ghi đã tuần tự hóa hoàn chỉnh, được parse ngược lại thành đối tượng.** Stream fan-out nằm trong `multistream` của Pino, nên nó nhận chính xác những gì Pino phát ra — JSON, sau đó service dùng `JSON.parse` để chuyển đổi trước khi gọi `write(record)`. (Nếu vì lý do nào đó một dòng không phải JSON hợp lệ, chuỗi thô sẽ được truyền thay thế.)
- **Sau processor, sau bộ lọc mức log (level filter).** Bản ghi đến sau khi [pipeline xử lý](./processors.md) đã biến đổi hoặc loại bỏ chúng, và chỉ dành cho các log vượt qua bộ lọc mức.
- **Tách khỏi hot path.** Việc chuyển giao được trì hoãn sang một macrotask (`setImmediate`), do đó một `transport.write` chậm hoặc đồng bộ không bao giờ có thể làm block hot path của Pino (`setImmediate` trong `createTransportFanout`).
- **Có giới hạn và cô lập lỗi.** Mỗi transport chạy qua `deliverTransport()` trong khối try/catch riêng với timeout xác nhận **5 s** (bỏ qua các lần ghi trong khoảng thời gian đang xử lý/backoff thay vì để hàng đợi phình to vô hạn); các promise bị reject được ghi nhận vào trạng thái sức khỏe của sink mà không làm crash việc ghi log hay ảnh hưởng đến các transport khác.

```typescript
import type { ITransport } from '@omnitron-dev/titan/module/logger';

class HttpSinkTransport implements ITransport {
  name = 'http-sink';
  private buf: any[] = [];
  constructor(private readonly url: string) {}

  write(record: any) {
    // record is a parsed object: { level, time, msg, ...fields }
    this.buf.push(record);
    if (this.buf.length >= 100) return this.drain();
  }

  async flush() { await this.drain(); }   // awaited by LoggerService.flush()

  private async drain() {
    if (this.buf.length === 0) return;
    const batch = this.buf.splice(0);
    await fetch(this.url, { method: 'POST', body: JSON.stringify(batch) });
  }
}

LoggerModule.forRoot({
  transports: [new HttpSinkTransport('https://logs.example/ingest')],
})
```

### `flush()` {#flush}

`LoggerService.flush()` xác nhận tất cả các `destinations` được bảo vệ và await `flush()` trên mọi transport đã đăng ký có định nghĩa phương thức này (`LoggerService.flush`). Nếu bất kỳ destination hoặc transport nào còn byte chưa được xác nhận, có byte bị bỏ qua, hoặc có lỗi chuyển giao được ghi nhận, **`flush()` sẽ ném ra `AggregateError`** thay vì âm thầm thành công. Kiểm tra các bộ đếm của sink bất kỳ lúc nào qua `loggerService.getSinkHealth(): LogSinkHealth[]`.

### Lưu ý: cấu hình transport tại `forRoot` {#caveat-configure-transports-at-forroot}

Stream fan-out điều phối các transport được tạo **tại thời điểm khởi tạo (init)**, và chỉ khi có ít nhất một transport được đăng ký tại thời điểm đó — chính nhánh multistream đã đấu nối nó vào (nhánh multistream của `LoggerService.initialize`). Hệ quả:

- **Cấu hình các transport tại `forRoot`** (hoặc qua constructor) để đảm bảo chuyển giao. Danh sách động `this.transports` được đọc ở mỗi lần ghi, nên mọi transport được thêm lúc init đều nhận được bản ghi.
- **`addTransport()` sau khi init** chỉ có tác dụng **nếu logger đã được khởi tạo với ít nhất một transport** (đó là điều kiện tạo ra stream fan-out; danh sách động mà nó đọc khi đó sẽ bao gồm cả transport mới). Nếu logger bắt đầu với **không** transport nào, sẽ không có stream fan-out, nên lời gọi `addTransport()` về sau vẫn thu nhận transport (và `flush()` của nó vẫn chạy) nhưng `write()` của nó sẽ không nhận được bản ghi nào. Khi không chắc chắn, hãy đăng ký transport ngay từ đầu.

## Transport tích hợp sẵn {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

Transport ví dụ duy nhất được đóng gói sẵn. Constructor của nó nhận một `ILogger` **tùy chọn** (theo vị trí tham số — không có đối tượng options, và không có tùy chọn `pretty`/`stderr`/`filter`), và `write(log)` chuyển tiếp tới `logger?.info({ log }, 'Console transport log')`. Khi không có logger, nó sẽ không làm gì (no-op). (Mã nguồn: `ConsoleTransport` trong `logger.module.ts`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

Đây là một cài đặt tham khảo hơn là một sink dùng cho production — với đầu ra thông thường, bạn không cần đến transport nào cả (stdout là mặc định, và `destinations` đã xử lý các stream thô bổ sung). **Không có `FileTransport`** và không có cơ chế xoay vòng tệp (rotation) tích hợp sẵn: hãy dùng `destinations` với một write stream có hỗ trợ rotation, hoặc (lựa chọn phổ biến trên production) ghi JSON ra stdout và để một shipper ở cấp hệ điều hành xử lý tệp và rotation.

## `destinations` hay `transports`: nên dùng loại nào {#destinations-vs-transports-which-to-use}

Cả hai đều phân phối bản ghi ra ngoài; chúng khác nhau ở dữ liệu nhận được và cách thức vận hành:

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Dữ liệu nhận | chunk JSON thô đã tuần tự hóa (`Buffer`) | **đối tượng** bản ghi đã được parse |
| Cách đấu nối | một nhánh `multistream` của Pino | một stream fan-out → `write(record)` |
| Lập lịch | `multistream` của Pino được bọc trong `LogSinkGuard` (`delivery?: 'sync' \| 'async'`, giới hạn 1 MiB, timeout xác nhận 30 s) | Macrotask trì hoãn với timeout xác nhận 5 s và cơ chế bỏ qua khi đang xử lý/backoff |
| Xử lý lỗi | Được cô lập bởi `LogSinkGuard` (không bao giờ rơi vào trạng thái lỗi `Writable`; được theo dõi trong `getSinkHealth()`) | Được cô lập bằng try/catch cho từng transport (được theo dõi trong `getSinkHealth()`) |
| Vòng đời | `flushSync()` khi thoát (stdout bất đồng bộ) + được xác nhận bởi `LoggerService.flush()` (ném `AggregateError` khi có dữ liệu bị bỏ qua/lỗi) | `flush()` được await bởi `LoggerService.flush()` (ném `AggregateError` khi có dữ liệu bị bỏ qua/lỗi) |
| Thêm động | không áp dụng (thiết lập tại `forRoot`) | `addTransport()` hoạt động **khi và chỉ khi** có ≥1 transport lúc init |
| Phù hợp nhất cho | các sink byte thô thông lượng cao (tệp, socket) | các sink có cấu trúc cần đối tượng đã parse + cô lập lỗi |

Nguyên tắc chung: chọn **`destinations`** khi bạn muốn ghi các byte JSON thô vào một stream (xoay vòng tệp, socket, shipper cấp hệ điều hành); chọn **`transports`** khi bạn muốn đối tượng bản ghi đã được parse, muốn tách biệt quá trình chuyển giao khỏi hot path và khỏi các sink cùng cấp, hoặc cần hook vòng đời `flush()`.

## Các anti-pattern cần tránh {#anti-patterns}

- **Thêm transport đầu tiên sau khi init.** Khi không có transport nào tại `forRoot`, sẽ không có stream fan-out tồn tại, nên `addTransport()` về sau sẽ không chuyển giao cho `write()`. Hãy đăng ký ít nhất một transport ngay từ đầu.
- **Xử lý đồng bộ nặng trong `write()`.** Việc chuyển giao nằm ngoài hot path, nhưng một transport bị block vẫn chiếm dụng event loop trên macrotask của nó. Hãy gom lô (batch) và gửi đi bất đồng bộ (xem `flush()`).
- **Ghi tệp đồng bộ trong một stream `destinations`.** Chúng làm block event loop. Hãy ưu tiên dùng stream bất đồng bộ kết hợp với log shipper cấp hệ điều hành.
- **Ghi bản ghi có cấu trúc dưới dạng văn bản thuần.** Một sink thực hiện `String(log)` sẽ làm mất ý nghĩa của structured logging. Hãy giữ nguyên vẹn JSON / đối tượng.
- **Trông chờ vào một `FileTransport` / cơ chế rotation tích hợp sẵn.** Không có sẵn tính năng này. Hãy dùng `destinations` với một rotating stream, hoặc đẩy log qua stdout.
