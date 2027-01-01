---
sidebar_position: 2
id: "vi/titan/best-practices/error-handling"
slug: "/vi/docs/titan/best-practices/error-handling"
title: "Xử lý lỗi"
description: "Ném đúng lỗi, đúng chỗ, cho đúng bên gọi."
locale: "vi"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "14bbfe9226cecb5a"
---

# Xử lý lỗi {#error-handling}

Ba quy tắc và một số mẫu thiết kế.

## Quy tắc 1 — Ném lỗi định kiểu tại ranh giới {#rule-1--throw-typed-errors-at-the-boundary}

Mỗi phương thức `@Public` nên ném một `TitanError` (thông qua namespace `Errors`
hoặc các lớp con của nó) đối với những lỗi mà client có thể nhìn thấy. Qua HTTP, một
`Error` gốc trở thành lỗi `500 INTERNAL_ERROR` mờ đục; qua các transport nhị phân
(WebSocket, TCP, Unix), thông điệp thô của nó được truyền qua mạng bằng msgpack ext `126`.
Việc ném `TitanError` mang lại cho client một giao ước nhất quán, có chủ đích trên
mọi transport.

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

Framework bảo toàn mã lỗi, trạng thái và chi tiết xuyên suốt đường truyền.
Client có thể kiểm tra `instanceof TitanError && e.code === ErrorCode.NOT_FOUND`
và xử lý dựa trên lỗi định kiểu đó.

## Quy tắc 2 — Đừng bắt những lỗi bạn không thể xử lý {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

Bên gọi lúc này nhận về `null` vì hai lý do khác nhau (không có dữ liệu, hoặc
gặp lỗi). Lỗi ở tầng trên trở nên vô hình.

Tốt hơn:

```typescript
return await this.upstream.fetch();   // let the error propagate
```

Hoặc, nếu bạn cần giá trị dự phòng:

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

try {
  return await this.upstream.fetch();
} catch (e) {
  if (isOperationalError(e)) {
    this.logger.warn({ err: e }, 'upstream unavailable, using cache');
    return await this.cache.get();
  }
  throw e;
}
```

Hãy bắt những gì bạn có thể xử lý. Ném lại những gì bạn không thể.

## Quy tắc 3 — Các chế độ lỗi phải rõ ràng {#rule-3--failure-modes-should-be-explicit}

Một phương thức có thể thất bại theo nhiều cách khác nhau nên báo hiệu chúng bằng
các giá trị `ErrorCode` khác nhau. Bên gọi phân nhánh dựa trên mã lỗi, không phải
bằng cách phân tích chuỗi thông điệp.

```typescript
import { Errors, DomainError, defineDomainCodes } from '@omnitron-dev/titan/errors';

const BillingCodes = defineDomainCodes('BILLING', {
  INSUFFICIENT_FUNDS: { status: 409, message: 'Insufficient funds' },
  ACCOUNT_FROZEN:     { status: 403, message: 'Account frozen'    },
});

class BillingAccounts {
  constructor(private readonly repo: AccountRepository) {}

  @Public()
  async transfer(from: string, to: string, amount: number) {
    const fromAcct = await this.repo.find(from);
    if (!fromAcct) throw Errors.notFound('account', from);

    const toAcct = await this.repo.find(to);
    if (!toAcct) throw Errors.notFound('account', to);

    if (fromAcct.balance < amount) {
      throw new DomainError({
        domainCode: BillingCodes.INSUFFICIENT_FUNDS,
        httpStatus: 409,
        message:    'Insufficient funds',
        details:    { available: fromAcct.balance, required: amount },
      });
    }

    if (fromAcct.frozen) {
      throw new DomainError({
        domainCode: BillingCodes.ACCOUNT_FROZEN,
        httpStatus: 403,
        message:    'Account frozen',
        details:    { accountId: from },
      });
    }

    return this.repo.transfer(from, to, amount);
  }
}
```

Client kiểm tra mã lỗi (hoặc dùng
`isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`) để
phân biệt.

## Các mẫu thiết kế {#patterns}

### Bọc lỗi từ bên thứ ba {#wrap-third-party-errors}

Các thư viện bên ngoài ném ra lớp lỗi riêng của chúng. Hãy bọc chúng tại
ranh giới để phần mã còn lại của bạn (và các client của bạn) chỉ thấy các lỗi
Titan:

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

async findById(id: string) {
  try {
    return await this.db.users.findOne({ id });
  } catch (e) {
    if (e instanceof MongoNetworkError) {
      throw Errors.unavailable('database', String(e));
    }
    throw e;          // unknown — let the framework wrap as INTERNAL_ERROR
  }
}
```

### Sử dụng trường cause {#use-the-cause-field}

JavaScript hiện đại hỗ trợ `cause` trên lỗi. `Errors.internal` nhận
lỗi gốc làm đối số thứ hai, giúp bạn xâu chuỗi các lỗi
mà không làm mất nguyên nhân gốc rễ:

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### Phân biệt lỗi xác thực với lỗi nghiệp vụ {#differentiate-validation-from-business-errors}

```typescript
// Schema validation — input is malformed:
// - Automatic Netron RPC `@Contract` (placed above `@Service`) throws `400 INVALID_ARGUMENT`
// - `@Validate({ input: InputSchema })` wrapped with `ValidationMiddleware` throws `422 ValidationError`

// Business validation — input is well-formed but invalid in context (409).
if (input.endDate < input.startDate) {
  throw Errors.conflict('end before start', {
    startDate: input.startDate,
    endDate:   input.endDate,
  });
}
```

Cả hai trông giống "lỗi người dùng" nhưng mang ý nghĩa khác nhau.

### Tập trung hóa lỗi miền nghiệp vụ {#centralise-domain-errors}

Định nghĩa lỗi theo từng module giúp giảm sự lặp lại:

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

Ném lỗi từ bất kỳ đâu:

```typescript
throw usersErrors.notFound(id);
```

## Ghi log lỗi {#logging-errors}

Hãy ghi log lỗi tại ranh giới nơi bạn quyết định phải làm gì với chúng —
không phải ở mọi cấp trong call stack.

```typescript
// Service — does not log; throws.
@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}
```

```typescript
// Netron HTTP middleware — logs the error and lets it propagate
// to the client.
import type { MiddlewareFunction } from '@omnitron-dev/titan/netron/transport/http';

const errorLoggingMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    return await next();
  } catch (e) {
    logger.error({
      service: ctx.serviceName,
      method:  ctx.methodName,
      err:     e,
    }, 'rpc.error');
    throw e;
  }
};
pipeline.use(errorLoggingMiddleware);
```

Chỉ ghi log một lần cho mỗi lỗi. Nhiều dòng log cho cùng một lỗi sẽ làm rối
quá trình điều tra.

## Các phản mẫu (tổng hợp) {#anti-patterns-consolidated}

- **`Error` chung chung.** Không có mã lỗi, không có trạng thái, không có cấu trúc — biến thành
  lỗi 500. Luôn sử dụng namespace `Errors`.
- **Bắt rồi nuốt lỗi.** Che giấu thất bại và tạo ra lỗi dữ liệu
  sai âm thầm. Hãy ném lại những gì bạn không thể xử lý.
- **Bắt, ghi log rồi ném lại.** Nhân đôi lượng log đầu ra và không
  mang lại giá trị. Hãy ghi log ở tầng ngoài cùng, còn bên trong thì chỉ ném lỗi.
- **Giá trị trả về đa hình.** `Promise<User | Error>` buộc bên gọi phải
  kiểm tra kiểu kết quả. Hãy ném lỗi; để framework
  báo hiệu thất bại.
