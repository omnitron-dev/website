---
sidebar_position: 4
id: "vi/titan/application/health"
slug: "/vi/docs/titan/application/health"
title: "Tình trạng sức khỏe"
description: "Tín hiệu sống (liveness), mức độ sẵn sàng (readiness) và tổng hợp theo chỉ báo."
locale: "vi"
canonicalId: "titan/application/health"
canonicalSha256: "c5d16fd9d6df0f12"
---

# Tình trạng sức khỏe {#health}

Một ứng dụng Titan báo cáo ba tín hiệu độc lập:

| Tín hiệu      | Câu hỏi mà nó trả lời                                                | Khi thất bại có nghĩa là                             |
| ------------- | -------------------------------------------------------------------- | ---------------------------------------------------- |
| **Liveness**  | Tiến trình còn sống và có phản hồi không?                            | Khởi động lại ứng dụng                               |
| **Readiness** | Load balancer có nên gửi lưu lượng đến ngay lúc này không?           | Đưa ra khỏi vòng xoay (rotation), giữ tiến trình chạy |
| **Healthy**   | Mọi dependency mà ứng dụng dựa vào hiện có đang hoạt động không?     | Cần điều tra; dịch vụ có thể đang suy giảm           |

Kernel cung cấp trực tiếp bản tổng hợp trạng thái: `app.health()`
trả về một `IHealthStatus` kết hợp trạng thái sức khỏe của mọi module đã đăng ký,
và `app.checkHealth(moduleName)` trả về trạng thái của một module cụ thể. Cơ chế
đăng ký chỉ báo phong phú hơn và các HTTP probe được cung cấp từ module hệ sinh thái
[`titan-health`](../modules/health).

## Đọc trạng thái sức khỏe từ bên trong ứng dụng {#reading-health-from-inside-the-app}

`titan-health` cung cấp sẵn một `HealthService` và đăng ký các chỉ báo với
ứng dụng. Hãy inject nó ở nơi bạn cần đọc trạng thái sức khỏe tổng hợp:

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HEALTH_SERVICE_TOKEN, type HealthService }
  from '@omnitron-dev/titan-health';

@Service({ name: 'Admin' })
class AdminService {
  constructor(@Inject(HEALTH_SERVICE_TOKEN) private readonly health: HealthService) {}

  @Public()
  async status() {
    return this.health.check();
  }
}
```

Cấu trúc chính xác của giá trị trả về và tên các token nằm trong gói
`titan-health` — hãy tham khảo mã nguồn của nó để biết API chuẩn.

## Các chỉ báo {#indicators}

Một *chỉ báo (indicator)* trả lời câu hỏi "dependency này có khỏe mạnh không?". Bộ tổng hợp
thu thập các chỉ báo từ các nguồn đã đăng ký và kết hợp chúng theo quy tắc
trạng thái xấu nhất thắng (worst-status-wins):

| Tổ hợp                                     | Kết quả     |
| ------------------------------------------ | ----------- |
| Tất cả đều `healthy`                       | `healthy`   |
| Có bất kỳ `degraded`, không có `unhealthy` | `degraded`  |
| Có bất kỳ `unhealthy`                      | `unhealthy` |

`degraded` báo cáo một cảnh báo; `unhealthy` báo cáo một kiểm tra thất bại. Readiness
quyết định liệu ứng dụng có thể phục vụ một workload cụ thể hay không. Một lỗi
vận hành không được phép biến thành cảnh báo chỉ vì các kiểm tra khác đạt, và một cảnh báo
phải luôn hiển thị khi readiness vẫn cho phép nhận lưu lượng.

## Thêm một chỉ báo {#adding-an-indicator}

Interface của chỉ báo và hàm trợ giúp đăng ký nằm trong
`titan-health`. Thông thường như sau:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator } from '@omnitron-dev/titan-health';

@Injectable()
export class StripeHealth implements IHealthIndicator {
  // Required. `registerIndicator` throws BadRequest without it —
  // it is also the key the indicator is reported under.
  readonly name = 'stripe';

  constructor(private readonly stripe: Stripe) {}

  async check() {
    try {
      await this.stripe.balance.retrieve();
      return { status: 'healthy' as const };
    } catch (e) {
      return {
        status:  'degraded' as const,
        details: { error: String(e) },
      };
    }
  }
}
```

Sau đó đăng ký nó. Có hai cách thực hiện, và chúng không tương đương nhau:

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

Mảng `indicators` khởi tạo mà **không có đối số**
(`new IndicatorClass()`), do đó `StripeHealth` được đăng ký theo cách đó sẽ
nhận `stripe === undefined` và bị lỗi ở lần kiểm tra đầu tiên thay vì lúc
đăng ký. Chỉ dùng cách này cho những chỉ báo không cần phụ thuộc nào; hãy resolve
các chỉ báo khác từ DI và truyền instance vào.

## Tín hiệu sống (liveness) so với sẵn sàng (readiness) {#liveness-vs-readiness}

Kernel tách biệt hai tín hiệu này một cách có chủ đích. Hai kịch bản sau cho thấy
tầm quan trọng của sự phân biệt này:

- **Khởi động chậm** — ứng dụng của bạn vẫn còn sống (liveness ✓) nhưng vẫn đang làm nóng
  cache và kết nối tới các dependency (readiness ✗). Hệ thống
  điều phối (orchestrator) nên giữ tiến trình tiếp tục chạy nhưng chưa gửi lưu lượng
  đến.
- **Lỗi dependency tạm thời** — ứng dụng của bạn vẫn còn sống (liveness ✓)
  và có thể phục vụ các phản hồi từ cache (readiness ✓), nhưng Stripe đang gặp sự cố
  (healthy ✗). Hệ thống điều phối nên tiếp tục cho lưu lượng đi qua; hệ thống
  giám sát nên phát cảnh báo.

Nếu bạn gộp các tín hiệu này thành một, hệ thống điều phối sẽ
khởi động lại ứng dụng của bạn (từ trạng thái tốt → thành xấu) mỗi khi một dependency gặp trục trặc thoáng qua.

## Nguồn gốc dữ liệu trong quá trình phát triển {#data-origin-during-development}

Việc thực thi từ working tree và từ một bản phát hành bất biến (immutable release) đã cài đặt
cung cấp các bằng chứng nguồn gốc khác nhau. Một tiến trình đang chạy hay một health probe thành công
không chứng minh rằng dữ liệu đến từ một artifact đã được xác minh. Hãy báo cáo nguồn gốc tách biệt
khỏi tính khả dụng của cơ sở dữ liệu, tầng truyền tải (transport) và worker.

Hãy quy định rõ ràng chính sách readiness của ứng dụng. Một workload yêu cầu
producer đã được xác minh phải từ chối trường hợp thiếu bằng chứng nguồn gốc theo mặc định. Một stack
phát triển cục bộ có thể cho phép sẵn sàng vận hành một cách tường minh trong khi vẫn giữ lại
cảnh báo về nguồn gốc. Lựa chọn đó không được làm thay đổi nguồn gốc (provenance) đã lưu bền vững,
không được gắn nhãn lại các bản ghi cũ hoặc chấp nhận các quan sát chưa xác minh vào các consumer đòi hỏi
dữ liệu đã xác minh. Không được suy diễn ngoại lệ này chỉ dựa trên tên dự án hoặc một biến môi trường bị thiếu.

Hãy bảo toàn mức độ nghiêm trọng của kiểm tra xuyên suốt mọi adapter: một cảnh báo vẫn phải là cảnh báo
trong trạng thái sức khỏe tiến trình, CLI và Console; bất kỳ dependency nào thực sự gặp lỗi vẫn phải là một thất bại.
Hãy ghi tài liệu rõ ràng những gì người vận hành có thể dùng ngay lúc này, bằng chứng nào đang thiếu, và điều gì
sẽ làm cảnh báo hết hiệu lực. Kiểm thử cả hai chính sách thông qua bộ nạp cấu hình thực tế
và adapter sức khỏe tiến trình dùng chung.

## Các route probe {#probe-routes}

Khi `titan-health` được nạp kèm hỗ trợ HTTP probe, nó
mở các route ánh xạ tới ba tín hiệu (thường là `/healthz`,
`/readyz`, cùng với một biến thể JSON chi tiết). Tên đường dẫn và
mã trạng thái chính xác được cấu hình theo từng dự án — hãy tham khảo `titan-health`.

Ví dụ cho Kubernetes:

```yaml
livenessProbe:
  httpGet: { path: /healthz, port: 3000 }
  initialDelaySeconds: 5
  periodSeconds: 10

readinessProbe:
  httpGet: { path: /readyz, port: 3000 }
  initialDelaySeconds: 0
  periodSeconds: 3
```

## Tắt ứng dụng theo chương trình khi unhealthy {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()` trả về `IHealthStatus` tổng hợp
(`{ status, message?, modules?, details? }`); `app.checkHealth(name)`
trả về trạng thái cho một module đơn lẻ. Lưu ý `HealthCheck`
(`'health:check'`) là một sự kiện dành riêng mà kernel không tự phát ra —
hãy kích hoạt kiểm tra sức khỏe bằng cách gọi `app.health()` (ví dụ: từ một
readiness probe hoặc một interval), chứ không phải bằng cách đăng ký lắng nghe nó. Mô hình này
ít phổ biến — thông thường bạn sẽ muốn readiness probe xử lý việc này
một cách trong suốt — nhưng nó luôn sẵn sàng khi bạn cần.

## Các phản mẫu (anti-patterns) {#anti-patterns}

- **Thực hiện tác vụ nặng trong các chỉ báo.** Các chỉ báo được gọi thường xuyên
  (vài giây một lần đối với readiness probe). Chúng phải là những lệnh ping
  nhẹ nhàng, không phải các bài kiểm thử tích hợp đầy đủ.
- **Coi mọi dependency đều mang tính sống còn.** Phần lớn các dependency
  nên chuyển sang trạng thái suy giảm, không phải thất bại hoàn toàn. Việc cache bị sập không có nghĩa là
  bạn không thể phục vụ yêu cầu; nó chỉ có nghĩa là bạn phục vụ chúng chậm hơn.
- **Bỏ qua liveness.** Một tiến trình đã bị deadlock nhưng vẫn
  tiếp tục phản hồi liveness sẽ không được khởi động lại. Liveness nên
  kiểm tra đủ phần đường dẫn xử lý yêu cầu để phát hiện được event loop
  bị treo.
