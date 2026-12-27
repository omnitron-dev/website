---
sidebar_position: 2
id: "vi/titan/best-practices/error-handling"
slug: "/vi/docs/titan/best-practices/error-handling"
title: "Xử lý lỗi"
description: "Ném đúng lỗi, đúng nơi, cho đúng bên gọi."
locale: "vi"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "66ddaf849fd68c89"
---

# Xử lý lỗi {#error-handling}

Ba quy tắc và một số mẫu thiết kế.

## Quy tắc 1 — Ném các lỗi có kiểu tại ranh giới {#rule-1--throw-typed-errors-at-the-boundary}

Mọi phương thức `@Public` nên ném một `TitanError` (thông qua namespace `Errors` hoặc các lớp con của nó) cho các lỗi hiển thị với client. `Error` gốc sẽ trở thành `INTERNAL_ERROR` (mã trạng thái 500) — client của bạn sẽ thấy một lỗi máy chủ mơ hồ.

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

Framework bảo toàn mã lỗi, trạng thái và chi tiết qua đường truyền. Client có thể dùng `instanceof TitanError && e.code === ErrorCode.NOT_FOUND` và xử lý dựa trên lỗi có kiểu đó.

## Quy tắc 2 — Không bắt những gì bạn không thể xử lý {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

Bên gọi lúc này nhận về `null` vì hai lý do khác nhau (không có dữ liệu, hoặc xảy ra lỗi). Lỗi từ tầng trên trở nên vô hình.

Cách tốt hơn:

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

Bắt những gì bạn có thể xử lý. Ném lại những gì bạn không thể.

## Quy tắc 3 — Các chế độ lỗi phải rõ ràng {#rule-3--failure-modes-should-be-explicit}

Một phương thức có thể thất bại theo nhiều cách khác nhau nên báo hiệu chúng bằng các giá trị `ErrorCode` khác nhau. Bên gọi phân nhánh dựa trên mã lỗi, chứ không phải bằng cách phân tích thông báo lỗi.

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

Client kiểm tra mã lỗi (hoặc dùng `isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`) để phân biệt.

## Các mẫu thiết kế {#patterns}

### Bọc lỗi từ bên thứ ba {#wrap-third-party-errors}

Các thư viện bên ngoài ném ra các lớp lỗi riêng của chúng. Hãy bọc chúng lại tại ranh giới để phần còn lại của mã nguồn (và các client của bạn) chỉ thấy lỗi Titan:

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

Các lỗi JavaScript hiện đại hỗ trợ `cause`. `Errors.internal` nhận lỗi gốc làm đối số thứ hai, nhờ đó bạn có thể xâu chuỗi các lỗi mà không làm mất nguyên nhân gốc rễ:

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### Phân biệt lỗi xác thực với lỗi nghiệp vụ {#differentiate-validation-from-business-errors}

```typescript
// Schema validation — input is malformed (422).
@Validate({ input: InputSchema })    // throws via the framework

// Business validation — input is well-formed but invalid in context (409).
if (input.endDate < input.startDate) {
  throw Errors.conflict('end before start', {
    startDate: input.startDate,
    endDate:   input.endDate,
  });
}
```

Cả hai đều trông giống "lỗi người dùng" nhưng mang ý nghĩa khác nhau.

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

Ném từ bất kỳ đâu:

```typescript
throw usersErrors.notFound(id);
```

## Ghi log lỗi {#logging-errors}

Ghi log lỗi tại ranh giới nơi bạn quyết định cách xử lý chúng — không phải ở mọi tầng của call stack.

```typescript
// Service — does not log; throws.
@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}

// Middleware / interceptor — logs the error and lets it propagate
// to the client.
class ErrorLoggingInterceptor {
  async handle(ctx, next) {
    try {
      return await next();
    } catch (e) {
      this.logger.error({
        service: ctx.service,
        method:  ctx.method,
        err:     e,
      }, 'rpc.error');
      throw e;
    }
  }
}
```

Ghi log một lần cho mỗi lỗi. Nhiều dòng log cho cùng một lỗi sẽ làm rối quá trình điều tra.

## Các phản mẫu (tổng hợp) {#anti-patterns-consolidated}

- **`Error` chung chung.** Không có mã, không có trạng thái, không có cấu trúc — trở thành lỗi 500. Luôn sử dụng namespace `Errors`.
- **Bắt-và-nuốt lỗi.** Che giấu sự cố và tạo ra các lỗi dữ liệu sai âm thầm. Ném lại những gì bạn không thể xử lý.
- **Bắt-và-log-và-ném-lại.** Nhân đôi đầu ra log và không mang lại giá trị gì. Ghi log ở tầng ngoài cùng, ném lỗi ở bên trong.
- **Kiểu trả về đa hình.** `Promise<User | Error>` buộc bên gọi phải kiểm tra kiểu kết quả. Hãy ném lỗi; để framework báo hiệu thất bại.
