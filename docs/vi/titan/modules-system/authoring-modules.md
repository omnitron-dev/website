---
sidebar_position: 4
id: "vi/titan/modules-system/authoring-modules"
slug: "/vi/docs/titan/modules-system/authoring-modules"
title: "Xây dựng một module"
description: "Cách xây dựng, đóng gói và xuất bản một module Titan để chia sẻ với cộng đồng."
locale: "vi"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "3680136bef8e7c38"
---

# Xây dựng một module {#authoring-a-module}

Đây là hướng dẫn chuẩn để xây dựng một module Titan. Mọi gói `titan-*`
chính thức đều được xây dựng từ mẫu này, và bất kỳ module cộng đồng nào
đáng tin cậy để sử dụng cũng đều tuân theo cùng cấu trúc đó.

Mục tiêu là **một module có giao diện và hành vi giống như một module chính thức**:
các tùy chọn `forRoot` được định kiểu rõ ràng, các service nhận biết được vòng đời,
các token được export đầy đủ, tài liệu được trình bày theo cùng một khuôn mẫu,
sẵn sàng tích hợp vào một ứng dụng hiện có mà không gây bất ngờ.

## "Một module" có nghĩa là gì trong Titan {#what-a-module-means-in-titan}

Một module là một lớp có decorator `@Module` thực hiện các nhiệm vụ sau:

1. **Khai báo các provider** — các service mà module đóng góp vào container.
2. **Khai báo các export** — các provider hiển thị đối với các module import nó.
3. **Tùy chọn cung cấp phương thức factory tĩnh `forRoot` (và `forRootAsync`)**
   trả về một `DynamicModule`, cấu hình các provider của nó từ các tùy chọn
   do bên gọi truyền vào.

Mẫu thiết kế này cho phép mỗi ứng dụng Titan kết hợp tập hợp các module
của mình với cấu hình cần thiết — cùng một mã nguồn, nhưng các ràng buộc (binding) khác nhau.

## Cấu trúc khung của package {#package-skeleton}

Bắt đầu từ bố cục thư mục sau:

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — lớp @Module + forRoot
  - `foo.service.ts` — service chính cung cấp cho người dùng
  - `foo.types.ts` — các kiểu công khai (tùy chọn, interface)
  - `foo.tokens.ts` — các DI token cho mọi thành phần được export
  - `foo.decorators.ts` — tùy chọn: các decorator nếu cần
  - `index.ts` — barrel công khai
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### Những điểm thiết yếu trong `package.json` {#packagejson-essentials}

```json
{
  "name": "@your-scope/titan-foo",
  "version": "0.1.0",
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "exports": {
    ".": { "types": "./dist/index.d.ts", "default": "./dist/index.js" }
  },
  "peerDependencies": {
    "@omnitron-dev/titan": "^0.1.0"
  },
  "scripts": {
    "build": "tsc -p tsconfig.json"
  }
}
```

**Luôn** khai báo `@omnitron-dev/titan` dưới dạng `peerDependency` —
không bao giờ khai báo như một dependency thông thường. Nếu không, phía
người dùng sẽ có hai bản sao của framework và cơ chế DI sẽ bị lỗi âm thầm.

## Bước 1 — định nghĩa interface tùy chọn {#step-1--define-the-options-interface}

Phương thức `forRoot` của mọi module đều nhận một đối tượng tùy chọn duy nhất.
Đặt interface này vào tệp `*.types.ts`:

```typescript
// src/foo.types.ts

export interface IFooModuleOptions {
  /** Required: API key for the upstream service */
  apiKey: string;

  /** Optional: request timeout in milliseconds */
  timeoutMs?: number;

  /** Optional: enable verbose logging */
  debug?: boolean;

  /** Optional: make module global */
  isGlobal?: boolean;
}

import type { ModuleAsyncOptions, AsyncOptionsFactory } from '@omnitron-dev/titan/nexus';

export interface IFooOptionsFactory extends AsyncOptionsFactory<IFooModuleOptions> {
  createOptions(): Promise<IFooModuleOptions> | IFooModuleOptions;
}

export interface IFooModuleAsyncOptions extends ModuleAsyncOptions<IFooModuleOptions, IFooOptionsFactory> {}
```

Quy ước đặt tên:

- Tên interface = `I` + tên module + `ModuleOptions`
- Biến thể bất đồng bộ = tương tự + `Async`
- Mọi trường đều phải được chú thích bằng JSDoc
- Các trường tùy chọn kết thúc bằng `?`; các trường bắt buộc thì không

## Bước 2 — định nghĩa các DI token {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

Các token được đặt trong tệp riêng để người dùng có thể import chúng mà
không cần kéo theo phần triển khai bên trong.

## Bước 3 — viết service {#step-3--write-the-service}

```typescript
// src/foo.service.ts

import { Injectable, Inject } from '@omnitron-dev/titan';
import { LOGGER_SERVICE_TOKEN, type ILoggerModule }
  from '@omnitron-dev/titan/module/logger';
import { FOO_OPTIONS_TOKEN } from './foo.tokens.js';
import type { IFooModuleOptions } from './foo.types.js';

@Injectable()
export class FooService {
  private readonly logger;

  constructor(
    @Inject(FOO_OPTIONS_TOKEN)        private readonly options: IFooModuleOptions,
    @Inject(LOGGER_SERVICE_TOKEN)     loggerModule: ILoggerModule,
  ) {
    this.logger = loggerModule.child({ context: 'FooService' });
  }

  async fetch(path: string): Promise<unknown> {
    if (this.options.debug) {
      this.logger.debug({ path }, 'fetch');
    }
    // …actual work using this.options.apiKey, this.options.timeoutMs
    return { path };
  }

  // Lifecycle hooks — implement if the service holds external state
  async onInit(): Promise<void> {
    // E.g. validate credentials before serving traffic
  }

  async onDestroy(): Promise<void> {
    // E.g. close connections / drain queues
  }
}
```

**Các quy ước chính:**

- Dùng `@Injectable()` để container có thể phân giải (resolve) service.
- Inject gói tùy chọn thông qua token chuyên dụng; **không bao giờ**
  inject trực tiếp `IFooModuleOptions`.
- Inject logger để người dùng có thể theo dõi những gì module của bạn đang thực hiện.
- Triển khai các lifecycle hook của provider (`OnInit`, `OnDestroy` / `dispose`) trên
  các service nếu chúng nắm giữ tài nguyên, và các lifecycle hook của module (`onStart`, `onStop`)
  trên lớp `@Module` (`IModule`) khi module quản lý các vòng đời bên ngoài.

## Bước 4 — viết lớp module {#step-4--write-the-module-class}

```typescript
// src/foo.module.ts

import { Module, type DynamicModule } from '@omnitron-dev/titan';
import { createAsyncOptionsProvider } from '@omnitron-dev/titan/nexus';
import { FOO_SERVICE_TOKEN, FOO_OPTIONS_TOKEN } from './foo.tokens.js';
import { FooService } from './foo.service.js';
import type { IFooModuleOptions, IFooModuleAsyncOptions } from './foo.types.js';

@Module({})
export class TitanFooModule {
  /**
   * Configure FooModule with static options.
   */
  static forRoot(options: IFooModuleOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      providers: [
        { provide: FOO_OPTIONS_TOKEN, useValue: options },
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }

  /**
   * Configure FooModule with async options — supports `useFactory`,
   * `useClass`, and `useExisting` via `createAsyncOptionsProvider`.
   */
  static forRootAsync(options: IFooModuleAsyncOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      imports: options.imports,
      providers: [
        ...createAsyncOptionsProvider(FOO_OPTIONS_TOKEN, options),
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }
}
```

**`@Module({})` được cố ý để trống** trên lớp — các phương thức
`forRoot`/`forRootAsync` sẽ tạo ra một `DynamicModule` tại thời điểm gọi,
chứa danh sách provider thực tế.

## Bước 5 — viết tệp barrel công khai {#step-5--write-the-public-barrel}

```typescript
// src/index.ts

export { TitanFooModule } from './foo.module.js';
export { FooService } from './foo.service.js';
export type {
  IFooModuleOptions,
  IFooModuleAsyncOptions,
} from './foo.types.js';
export {
  FOO_SERVICE_TOKEN,
  FOO_OPTIONS_TOKEN,
} from './foo.tokens.js';

// Decorators, if any:
// export { Foo } from './foo.decorators.js';
```

Chỉ export những gì thực sự công khai. Các hàm trợ giúp nội bộ vẫn giữ nguyên trạng thái không export.

## Bước 6 — viết README dành cho người dùng {#step-6--write-the-consumer-facing-readme}

README chính là giao ước công khai. Hãy sử dụng cấu trúc khung này (cùng
khuôn mẫu mà mọi module chính thức đều sử dụng):

```markdown
# @your-scope/titan-foo

> One-sentence description.

## Install

\`\`\`bash
pnpm add @your-scope/titan-foo @omnitron-dev/titan
\`\`\`

## Quickstart

\`\`\`typescript
import { TitanFooModule } from '@your-scope/titan-foo';

@Module({
  imports: [TitanFooModule.forRoot({ apiKey: env.FOO_API_KEY })],
})
class AppModule {}
\`\`\`

## Options

| Option       | Type     | Default | Description |
| ------------ | -------- | ------- | ----------- |
| `apiKey`     | string   | —       | …           |
| `timeoutMs`  | number   | 5000    | …           |

## Services

| Class         | Token                  | Purpose |
| ------------- | ---------------------- | ------- |
| `FooService`  | `FOO_SERVICE_TOKEN`    | …       |

## Lifecycle

…

## Anti-patterns

…
```

## Tùy chọn — các mẫu cấu hình bất đồng bộ {#optional--async-options-patterns}

Đối với các module có tùy chọn cần được tải từ `ConfigModule` hoặc
một nguồn bất đồng bộ khác, `forRootAsync` hỗ trợ một số loại factory sau:

### `useFactory` (phổ biến nhất) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [CONFIG_SERVICE_TOKEN],
})
```

### `useClass` — dành cho các factory có dependency riêng {#useclass--for-factories-with-their-own-dependencies}

```typescript
@Injectable()
export class FooOptionsFactory implements IFooOptionsFactory {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  createOptions(): IFooModuleOptions {
    return { apiKey: this.config.get('foo.apiKey') };
  }
}

TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useClass: FooOptionsFactory,
})
```

### `useExisting` — khi lớp factory đã được cung cấp sẵn {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## Tùy chọn — các decorator {#optional--decorators}

Nếu module của bạn hưởng lợi từ việc có decorator (ví dụ `@FooCache`,
`@FooLog`), hãy đặt nó vào `src/foo.decorators.ts`:

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

Hoặc đối với các decorator ở mức phương thức, hãy tuân theo mẫu
`createMethodInterceptor` từ `@omnitron-dev/titan/decorators`.

## Tùy chọn — chỉ báo sức khỏe (health indicator) {#optional--health-indicator}

Nếu module của bạn giao tiếp với một dependency bên ngoài, hãy cung cấp kèm một
health indicator để người dùng có thể đăng ký nó với
[`titan-health`](../modules/health.mdx):

```typescript
// src/foo.health.ts

import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator, HealthIndicatorResult }
  from '@omnitron-dev/titan-health';

@Injectable()
export class FooHealthIndicator implements IHealthIndicator {
  name = 'foo';

  constructor(private readonly foo: FooService) {}

  async check(): Promise<HealthIndicatorResult> {
    try {
      await this.foo.ping();
      return { status: 'healthy' };
    } catch (e) {
      return { status: 'unhealthy', message: String(e) };
    }
  }
}
```

Export nó dưới dạng `FooHealthIndicator` + `FOO_HEALTH_INDICATOR_TOKEN`.

## Danh sách kiểm tra quy ước module {#module-conventions-checklist}

Khi module của bạn đã sẵn sàng để chia sẻ, hãy kiểm tra lại:

- [ ] `@omnitron-dev/titan` là một `peerDependency` (không phải `dependency`)
- [ ] Lớp module được đặt tên là `TitanFooModule` (khớp với quy ước đặt tên chính thức)
- [ ] `forRoot(options)` trả về `DynamicModule` với `providers` / `exports` rõ ràng
- [ ] Có `forRootAsync(options)` nếu các tùy chọn có thể đến từ một module khác
- [ ] Mọi export công khai đều nằm trong `index.ts`; không rò rỉ nội bộ qua deep import
- [ ] Mọi DI token đều được định kiểu (`createToken<T>(name)`)
- [ ] Service chính được đánh dấu `@Injectable()`
- [ ] Các lifecycle hook (`onInit` / `onDestroy` trên provider; `onStart` /
  `onStop` trên các lớp `@Module`) được triển khai ở những nơi trạng thái yêu cầu
- [ ] Interface tùy chọn được chú thích đầy đủ bằng JSDoc
- [ ] README tuân theo khuôn mẫu của module chính thức
- [ ] Health indicator được export nếu module sở hữu một dependency bên ngoài
- [ ] Bộ kiểm thử bao phủ các luồng thành công + vòng đời + các trường hợp lỗi

## Xuất bản {#publishing}

Kiểm tra nội dung package trước khi xuất bản module của riêng bạn. Chọn một registry nơi bạn kiểm soát scope. [Các tài khoản chỉ đọc của Omnitron](../../getting-started/package-registry.md#access) chỉ có quyền tải xuống.

```bash
pnpm build
npm pack --dry-run
```

Để được đưa vào tài liệu của Titan:

1. Thêm một mục trong [Các module cộng đồng](../modules/community.mdx)
   kèm theo URL của package + một dòng mô tả mục đích.
2. Mở một PR vào `omnitron-dev/omni` tham chiếu tới repo của bạn,
   cam kết duy trì, và các liên kết tới tài liệu / bài kiểm thử.

## Ví dụ hoàn chỉnh — `titan-foo` đầy đủ {#worked-example--complete-titan-foo}

Tổng hợp tất cả lại với nhau:

```typescript
// src/index.ts (final state)

export { TitanFooModule }       from './foo.module.js';
export { FooService }           from './foo.service.js';
export { FooHealthIndicator }   from './foo.health.js';

export {
  FOO_SERVICE_TOKEN,
  FOO_OPTIONS_TOKEN,
  FOO_HEALTH_INDICATOR_TOKEN,
} from './foo.tokens.js';

export type {
  IFooModuleOptions,
  IFooModuleAsyncOptions,
} from './foo.types.js';

export { InjectFoo } from './foo.decorators.js';
```

Phía người dùng:

```typescript
import { TitanFooModule, InjectFoo, type FooService } from '@your-scope/titan-foo';

@Module({
  imports: [TitanFooModule.forRoot({ apiKey: env.FOO_API_KEY })],
  providers: [MyService],
})
class AppModule {}

@Injectable()
class MyService {
  constructor(@InjectFoo() private readonly foo: FooService) {}

  async fetchSomething() {
    return this.foo.fetch('/data');
  }
}
```

Người dùng khi sử dụng module của bạn sẽ không thể phân biệt được đó là module
chính thức hay module cộng đồng. Đó chính là tiêu chuẩn cần đạt được.

## Xem thêm {#see-also}

- [Hệ thống module / Định nghĩa module](./defining-modules.md) — kiến thức nền tảng
  về module
- [Hệ thống module / Module động](./dynamic-modules.md) —
  các mẫu `forRoot` / `forRootAsync`
- [Các module cộng đồng](../modules/community.mdx) — cách đăng ký
  module của bạn vào danh mục
- [Kiểm thử / Các module](../testing/modules.md) — viết các bài kiểm thử cho
  module của bạn để người dùng có thể tin cậy
