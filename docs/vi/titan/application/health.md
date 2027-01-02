---
sidebar_position: 4
id: "vi/titan/application/health"
slug: "/vi/docs/titan/application/health"
title: "Tình trạng sức khỏe"
description: "Kiểm tra trạng thái sống (liveness), sẵn sàng (readiness) và tổng hợp dựa trên chỉ báo."
locale: "vi"
canonicalId: "titan/application/health"
canonicalSha256: "9c70ad52ba92683a"
---

# Tình trạng sức khỏe {#health}

Một ứng dụng Titan báo cáo ba tín hiệu độc lập:

| Tín hiệu     | Câu hỏi cần trả lời                                                          | Ý nghĩa khi thất bại                                         |
| ------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------ |
| **Liveness (Trạng thái sống)** | Tiến trình có đang sống và phản hồi không?                  | Khởi động lại ứng dụng                                       |
| **Readiness (Sẵn sàng)**       | Bộ cân bằng tải có nên gửi lưu lượng đến ngay lúc này không? | Đưa ra khỏi danh sách nhận lưu lượng, vẫn giữ tiến trình chạy |
| **Healthy (Khỏe mạnh)**        | Mọi thành phần phụ thuộc mà ứng dụng dựa vào có hoạt động không? | Cần điều tra; dịch vụ có thể đang bị suy giảm                |

Kernel cung cấp trực tiếp hàm tổng hợp: `app.health()` trả về một
`IHealthStatus` kết hợp trạng thái sức khỏe của mọi module đã đăng ký, và
`app.checkHealth(moduleName)` trả về trạng thái của một module riêng lẻ.
Việc đăng ký chỉ báo phong phú hơn và các endpoint thăm dò HTTP đến từ
module hệ sinh thái [`titan-health`](../modules/health).

## Đọc trạng thái sức khỏe từ bên trong ứng dụng {#reading-health-from-inside-the-app}

`titan-health` cung cấp một `HealthService` và đăng ký các chỉ báo với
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
`titan-health` — hãy tham khảo mã nguồn của gói này để xem API chuẩn.

## Các chỉ báo {#indicators}

Một *chỉ báo* (indicator) trả lời câu hỏi "thành phần phụ thuộc này có đang khỏe mạnh không?". Bộ tổng hợp thu thập các chỉ báo từ các nguồn đã đăng ký và kết hợp chúng theo quy tắc trạng thái xấu nhất thắng (worst-status-wins):

| Tổ hợp                                     | Kết quả     |
| ------------------------------------------ | ----------- |
| Tất cả đều `healthy`                       | `healthy`   |
| Có bất kỳ `degraded`, không có `unhealthy` | `degraded`  |
| Có bất kỳ `unhealthy`                      | `unhealthy` |

`degraded` báo cáo một cảnh báo; `unhealthy` báo cáo một kiểm tra thất bại. Readiness quyết định liệu ứng dụng có thể phục vụ một khối lượng công việc cụ thể hay không. Một lỗi vận hành không được phép biến thành cảnh báo chỉ vì các kiểm tra khác đạt, và một cảnh báo phải luôn hiển thị khi readiness vẫn cho phép nhận lưu lượng.

## Thêm một chỉ báo {#adding-an-indicator}

Interface của chỉ báo và hàm trợ giúp đăng ký nằm trong `titan-health`.
Thông thường sẽ như sau:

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

Sau đó đăng ký nó. Có hai cách, và chúng không tương đương nhau:

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

Mảng `indicators` khởi tạo lớp với **không có tham số**
(`new IndicatorClass()`), do đó `StripeHealth` được đăng ký theo cách đó
sẽ nhận `stripe === undefined` và bị lỗi ở lần kiểm tra đầu tiên thay
vì lúc đăng ký. Hãy chỉ dùng cách này cho các chỉ báo không cần
dependency nào; với các chỉ báo khác, hãy resolve từ DI và truyền
instance vào.

## Trạng thái sống (liveness) và sẵn sàng (readiness) {#liveness-vs-readiness}

Kernel tách biệt hai tín hiệu này một cách có chủ đích. Hai tình huống
sau làm rõ tầm quan trọng của sự phân biệt này:

- **Khởi động chậm** — ứng dụng của bạn đang sống (liveness ✓) nhưng vẫn
  đang làm nóng bộ nhớ đệm và kết nối tới các thành phần phụ thuộc
  (readiness ✗). Trình điều phối nên giữ tiến trình tiếp tục chạy nhưng
  chưa gửi lưu lượng đến.
- **Lỗi thành phần phụ thuộc tạm thời** — ứng dụng của bạn đang sống
  (liveness ✓) và có thể phục vụ phản hồi từ bộ nhớ đệm (readiness ✓),
  nhưng Stripe đang gặp sự cố (healthy ✗). Trình điều phối nên tiếp tục
  cho lưu lượng đi qua; hệ thống giám sát nên phát cảnh báo.

Nếu bạn gộp chung các tín hiệu này thành một, trình điều phối sẽ khởi
động lại ứng dụng của bạn (chuyện tốt → chuyện xấu) mỗi khi một thành
phần phụ thuộc gặp trục trặc thoáng qua.

## Nguồn gốc dữ liệu trong quá trình phát triển {#data-origin-during-development}

Việc thực thi từ cây thư mục làm việc và một bản phát hành bất biến đã
cài đặt cung cấp các bằng chứng nguồn gốc khác nhau. Một tiến trình đang
chạy hoặc một phép thăm dò sức khỏe thành công không chứng minh rằng dữ
liệu đến từ một artifact đã được xác minh. Hãy báo cáo nguồn gốc tách
biệt với trạng thái sẵn sàng của cơ sở dữ liệu, tầng truyền tải và worker.

Hãy quy định rõ ràng chính sách readiness của ứng dụng. Một khối lượng
công việc yêu cầu các producer đã được xác minh nên từ chối nếu thiếu
bằng chứng nguồn gốc theo mặc định. Một stack phát triển cục bộ có thể
cho phép trạng thái sẵn sàng vận hành một cách tường minh trong khi vẫn
giữ lại cảnh báo về nguồn gốc. Lựa chọn đó không được làm thay đổi thông
tin xuất xứ đã lưu trữ bền vững, không gán nhãn lại các bản ghi cũ, hay
cho phép các dữ liệu quan sát chưa được xác minh đi vào các consumer yêu
cầu dữ liệu đã xác minh. Không được suy diễn ngoại lệ này chỉ từ tên dự
án hoặc từ việc thiếu một biến môi trường.

Hãy bảo toàn mức độ nghiêm trọng của phép kiểm tra xuyên suốt mọi
adapter: một cảnh báo vẫn phải là cảnh báo trong trạng thái sức khỏe tiến
trình, CLI và Console; bất kỳ thành phần phụ thuộc nào thực sự thất bại
vẫn phải là lỗi. Hãy ghi chú rõ những gì người vận hành có thể dùng ngay
lúc này, bằng chứng nào đang thiếu, và điều gì sẽ làm cảnh báo biến mất.
Kiểm thử cả hai chính sách thông qua bộ nạp cấu hình thực tế và adapter
sức khỏe tiến trình dùng chung.

## Các route thăm dò {#probe-routes}

`@omnitron-dev/titan-health` bản thân nó **không** tự mount các route
HTTP `/healthz` hay `/readyz` — nó cung cấp dịch vụ Netron RPC
`Health@1.0.0` (`live()`, `ready()`, `check()`, v.v.). Tầng truyền tải
HTTP của Netron cung cấp riêng một endpoint tích hợp sẵn là `GET /health`.
Để mở các HTTP probe cho Kubernetes tại `/healthz` và `/readyz`, hãy
mount các route HTTP do host sở hữu để ủy quyền cho `HealthService`
(`healthService.live()` và `healthService.ready()`) và ánh xạ trạng thái
sang mã HTTP `200` / `503`.

Đối với Kubernetes (ví dụ khi host của bạn đã mở các route đó):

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

## Tắt ứng dụng bằng mã khi unhealthy {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()` trả về đối tượng tổng hợp `IHealthStatus`
(`{ status, message?, modules?, details? }`); `app.checkHealth(name)`
trả về trạng thái của một module đơn lẻ. Lưu ý rằng `HealthCheck`
(`'health:check'`) là một sự kiện dành riêng mà kernel không tự phát ra
— hãy kích hoạt việc kiểm tra sức khỏe bằng cách gọi `app.health()` (ví
dụ từ một readiness probe hoặc một bộ định thời interval), không phải
bằng cách đăng ký lắng nghe sự kiện đó. Mô hình này hiếm khi cần dùng —
thông thường bạn muốn readiness probe xử lý việc này một cách minh bạch
— nhưng nó luôn sẵn sàng khi bạn cần.

## Các phản mẫu {#anti-patterns}

- **Thực hiện tác vụ nặng trong các chỉ báo.** Các chỉ báo được gọi rất
  thường xuyên (vài giây một lần đối với readiness probe). Chúng nên là
  các phép ping nhẹ nhàng, không phải toàn bộ bài kiểm thử tích hợp.
- **Coi mọi thành phần phụ thuộc đều là tối quan trọng.** Phần lớn các
  thành phần phụ thuộc chỉ nên chuyển sang trạng thái suy giảm, chứ không
  phải thất bại hoàn toàn. Việc một bộ nhớ đệm ngừng hoạt động không có
  nghĩa là bạn không thể phục vụ request; nó chỉ có nghĩa là bạn phục vụ
  chậm hơn.
- **Bỏ qua liveness.** Một tiến trình đã bị deadlock nhưng vẫn tiếp tục
  phản hồi liveness sẽ không được khởi động lại. Liveness nên đi qua đủ
  phần đường dẫn xử lý request để phát hiện được event loop bị treo.
