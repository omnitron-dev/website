---
sidebar_position: 2
id: "vi/titan/logging/transports"
slug: "/vi/docs/titan/logging/transports"
title: "Transport ghi log"
description: "Nơi các bản ghi log được chuyển đến — stdout bất đồng bộ, các destination stream bổ sung và sink bất đồng bộ ITransport."
locale: "vi"
canonicalId: "titan/logging/transports"
canonicalSha256: "442f9fed5844dcca"
---

# Transport ghi log {#log-transports}

Logger của Titan là Pino. Mọi dòng log đều đi ra stdout (bất đồng bộ, hoặc qua `multistream` khi có các sink bổ sung). Ngoài ra, bạn có **hai** cách để phân phối (fan out) các bản ghi sang nơi khác:

- **`destinations`** — các stream Pino thô. Mỗi stream nhận dòng JSON đã được tuần tự hóa dưới dạng `Buffer`/chunk và được cắm trực tiếp vào `multistream` của Pino.
- **`transports`** (`ITransport`) — các đối tượng có phương thức `write(log)` nhận từng **bản ghi đã tuần tự hóa đầy đủ và được parse ngược lại thành đối tượng**, được chuyển giao **ngoài** hot path của Pino và **cô lập** trong khối try/catch. `flush()` được await bởi `LoggerService.flush()`.

Cả hai đều hoạt động tốt. Trang này đề cập đến luồng ghi thực tế, sau đó là `destinations`, tiếp theo là `transports`, và cuối cùng là khi nào nên dùng loại nào.

## Luồng ghi thực tế: các Pino stream bất đồng bộ {#the-real-write-path-async-pino-streams}

Khi module khởi chạy (`LoggerModule.forRoot(...)`), `LoggerService` xây dựng Pino logger gốc theo một trong các dạng sau:

- **Không có `destinations`, không có `transports`, đầu ra JSON** — Pino ghi vào một **stdout destination bất đồng bộ** (`pino.destination({ dest: 1, sync: false })`). Các lời gọi log không chặn event loop ở lời gọi hệ thống `write()`. Đây là mặc định cho hầu hết mọi ứng dụng production.
- **Đầu ra pretty, không có sink bổ sung** — Pino ghi qua một `pino-pretty` stream thẳng ra stdout (xem [Định dạng đầu ra](./overview.md)).
- **Có cấu hình `destinations` và/hoặc `transports`** — Pino ghi qua `multistream` trên stdout stream **cộng với** mỗi `destinations` stream **cộng với** (khi có bất kỳ transport nào được đăng ký) một fan-out stream duy nhất điều phối các sink `ITransport`. Mỗi `destinations` stream do người dùng cung cấp được bọc trong một bộ chuyển tiếp bất đồng bộ (async forwarder) để một consumer chậm hoặc đồng bộ hoàn toàn không thể làm nghẽn hot path của Pino hay các stream anh em của nó.

Mã nguồn: nhánh chọn stream trong `LoggerService.initialize` (`packages/titan/src/modules/logger/logger.service.ts`) và bộ chuyển tiếp `wrapAsyncStream` trong cùng tệp.

### Phân phối tới các stream bổ sung với `destinations` {#fanning-out-to-extra-streams-with-destinations}

`destinations` là cách dùng raw stream để gửi cùng các dòng log JSON đến một nơi khác ngoài stdout — một tệp, một socket, hoặc một sink thứ hai. Mỗi mục có thể là một `WritableStream` thô hoặc `{ stream, level }`, và nó nhận JSON theo định dạng Pino dưới dạng chunk:

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info' },
  ],
})
```

Stdout stream luôn được đưa vào làm stream đầu tiên; các mục của bạn được thêm song song với nó. Hãy dùng `pino.destination()` hoặc `fs.createWriteStream()` cho các đích là tệp. Tùy chọn này được định kiểu trên `ILoggerModuleOptions.destinations` (`ILoggerModuleOptions.destinations` trong `logger.types.ts`).

### Stdout bất đồng bộ và tắt tiến trình {#async-stdout-and-shutdown}

Khi stdout là destination bất đồng bộ, các dòng nằm trong bộ đệm (buffer) có thể bị mất nếu tiến trình bị buộc dừng đột ngột (hard-kill). Để giữ lại tối đa dữ liệu có thể khi thoát sạch sẽ, `LoggerService` cài đặt một flush hook trên toàn tiến trình cho `beforeExit`, `SIGTERM` và `SIGINT` để gọi `flushSync()` trên mọi async destination đã đăng ký (`LoggerService.installFlushOnExit`). `SIGKILL` vẫn làm mất dữ liệu chưa được flush — không có cách khôi phục nào ở tầng user-space cho trường hợp đó.

Flush hook được cài đặt **một lần cho mỗi tiến trình** và theo dõi destination của từng instance `LoggerService` trong một `Set` dùng chung, nhờ vậy các lần khởi tạo lặp lại (khi chạy test, hot-reload) không bị bỏ sót việc flush cũng như không flush hai lần.

## Giao diện `ITransport` {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

Chỉ có `name` và `write` là bắt buộc; `flush` là tùy chọn. Không có phương thức `dispose()`, không có hook `filter`, và cũng không có các tùy chọn `bufferSize`/`flushEveryMs`. (Định nghĩa: giao diện `ITransport` trong `logger.types.ts`.)

### Cách `write()` được điều phối {#how-write-is-driven}

Phương thức `write()` của một transport đã đăng ký **được gọi cho mọi dòng log**, với các đảm bảo sau (`LoggerService.createTransportFanout`):

- **Nó nhận bản ghi đã tuần tự hóa đầy đủ, được parse ngược lại thành đối tượng.** Fan-out stream nằm trong `multistream` của Pino, nên nó nhận chính xác những gì Pino phát ra — chuỗi JSON, sau đó service sẽ `JSON.parse` trước khi gọi `write(record)`. (Nếu vì lý do nào đó một dòng không phải JSON hợp lệ, chuỗi thô sẽ được truyền vào thay thế.)
- **Sau processor, sau bộ lọc level.** Các bản ghi đi tới sau khi [pipeline processor](./processors.md) đã biến đổi/loại bỏ chúng, và chỉ dành cho các log vượt qua bộ lọc level.
- **Ngoài hot path.** Việc chuyển giao được trì hoãn sang một macrotask (`setImmediate`), do đó một `transport.write` chậm hoặc đồng bộ không bao giờ có thể chặn hot path của Pino (`setImmediate` trong `createTransportFanout`).
- **Cô lập lỗi.** Mỗi transport chạy trong khối try/catch riêng, và các promise bị reject đều bị nuốt lỗi — một transport ném ngoại lệ hoặc reject promise không bao giờ có thể làm hỏng việc ghi log hay ảnh hưởng đến các transport anh em (khối try/catch cho từng transport trong `createTransportFanout`).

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

`LoggerService.flush()` await `flush()` trên tất cả các transport đã đăng ký có định nghĩa phương thức này (`LoggerService.flush`). Hãy gọi nó khi tắt ứng dụng để xả hết dữ liệu mà transport còn đang đệm.

### Lưu ý: cấu hình transport tại `forRoot` {#caveat-configure-transports-at-forroot}

Fan-out stream điều phối các transport được tạo **lúc khởi tạo (init)**, và chỉ khi có ít nhất một transport được đăng ký tại thời điểm đó — chính nhánh multistream là nơi đấu nối nó vào (nhánh multistream của `LoggerService.initialize`). Hệ quả:

- **Cấu hình các transport tại `forRoot`** (hoặc qua constructor) để đảm bảo việc chuyển giao. Danh sách `this.transports` đang hoạt động được đọc ở mỗi lần ghi, vì vậy mọi transport được thêm lúc init đều nhận được bản ghi.
- **`addTransport()` sau khi init** chỉ có tác dụng **nếu logger đã được khởi tạo với ít nhất một transport** (đó là điều kiện tạo ra fan-out stream; danh sách trực tiếp mà nó đọc khi đó sẽ bao gồm cả transport mới). Nếu logger khởi đầu với **không** có transport nào, sẽ không có fan-out stream, nên việc gọi `addTransport()` về sau vẫn thu nhận transport đó (và `flush()` của nó vẫn chạy) nhưng `write()` của nó sẽ không nhận được bản ghi nào. Khi chưa chắc chắn, hãy đăng ký sẵn các transport ngay từ đầu.

## Transport tích hợp sẵn {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

Đây là transport ví dụ duy nhất được đóng gói sẵn. Constructor của nó nhận một `ILogger` **tùy chọn** (theo vị trí tham số — không có đối tượng options, và không có tùy chọn `pretty`/`stderr`/`filter`), còn `write(log)` chuyển tiếp tới `logger?.info({ log }, 'Console transport log')`. Khi không có logger, nó là một no-op. (Mã nguồn: `ConsoleTransport` trong `logger.module.ts`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

Đây là một bản cài đặt tham chiếu hơn là một sink dùng cho production — với đầu ra thông thường, bạn không cần transport nào cả (stdout là mặc định, và `destinations` xử lý các stream thô bổ sung). **Không có `FileTransport`** và không có cơ chế xoay vòng tệp (rotation) tích hợp sẵn: hãy dùng `destinations` với một write stream hỗ trợ xoay vòng, hoặc (lựa chọn phổ biến trong production) ghi JSON ra stdout và để trình thu thập log ở cấp hệ điều hành xử lý tệp và xoay vòng.

## `destinations` so với `transports`: nên dùng loại nào {#destinations-vs-transports-which-to-use}

Cả hai đều phân phối bản ghi ra ngoài; chúng khác nhau ở dữ liệu nhận vào và cách vận hành:

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Dữ liệu nhận | chunk JSON thô đã tuần tự hóa (`Buffer`) | **đối tượng** bản ghi đã được parse |
| Cách đấu nối | một nhánh `multistream` của Pino | một fan-out stream → `write(record)` |
| Lập lịch | multistream của Pino (các stream của người dùng được bọc bất đồng bộ) | luôn được hoãn sang một macrotask |
| Xử lý lỗi | `_write` ném lỗi sẽ nổi lên thành lỗi stream | cô lập bằng try/catch cho từng transport |
| Vòng đời | `flushSync()` khi thoát (chỉ với async stdout) | `flush()` được await bởi `LoggerService.flush()` |
| Thêm động | không áp dụng (thiết lập tại `forRoot`) | `addTransport()` hoạt động **khi và chỉ khi** có ≥1 transport lúc init |
| Phù hợp nhất cho | các sink byte thô thông lượng cao (tệp, socket) | các sink có cấu trúc cần đối tượng đã parse + cô lập lỗi |

Nguyên tắc chọn nhanh: chọn **`destinations`** khi bạn muốn nhận các byte JSON thô trên một stream (xoay vòng tệp, socket, trình thu thập của hệ điều hành); chọn **`transports`** khi bạn muốn nhận đối tượng bản ghi đã parse, muốn việc chuyển giao được cô lập khỏi hot path và các sink anh em, hoặc cần lifecycle hook `flush()`.

## Các anti-pattern {#anti-patterns}

- **Thêm transport đầu tiên sau khi init.** Với số lượng transport bằng 0 tại `forRoot`, không có fan-out stream nào tồn tại, nên việc gọi `addTransport()` sau đó sẽ không chuyển giao tới `write()`. Hãy đăng ký sẵn ít nhất một transport ngay từ đầu.
- **Xử lý đồng bộ nặng nề trong `write()`.** Việc chuyển giao nằm ngoài hot path, nhưng một transport gây chặn vẫn chiếm dụng event loop trên macrotask của nó. Hãy gom lô (batch) và gửi bất đồng bộ (xem `flush()`).
- **Ghi tệp đồng bộ trong một `destinations` stream.** Chúng chặn event loop. Hãy ưu tiên một stream bất đồng bộ kết hợp với trình thu thập log cấp hệ điều hành.
- **Ghi các bản ghi có cấu trúc dưới dạng văn bản thuần.** Một sink thực hiện `String(log)` sẽ làm mất tác dụng của structured logging. Hãy giữ nguyên vẹn JSON / đối tượng.
- **Phụ thuộc vào `FileTransport` / cơ chế xoay vòng tích hợp sẵn.** Không có sẵn tính năng này. Hãy dùng `destinations` với một stream hỗ trợ xoay vòng, hoặc chuyển tiếp từ stdout.
