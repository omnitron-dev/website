---
sidebar_position: 11
id: "vi/frontend/netron/ssr"
slug: "/vi/docs/frontend/netron/ssr"
title: "Kết xuất phía máy chủ (SSR)"
description: "Kết xuất phía máy chủ — dehydrate / hydrate và đảm bảo an toàn khi hydrate."
locale: "vi"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "3682854134d75f40"
---

# Kết xuất phía máy chủ (SSR) {#ssr}

netron-react hỗ trợ kết xuất phía máy chủ bằng cách tuần tự hóa QueryCache trên máy chủ và khôi phục lại (rehydrate) trên máy khách.

## Mô hình — phong cách Next.js / Remix {#pattern--nextjs--remix-style}

```tsx
// server-side route loader:
export async function loader(req) {
  const client = new NetronReactClient({
    url:       process.env.API_URL,
    transport: 'http',
    ssr:       { enabled: true },
  });
  await client.connect();

  // Prefetch everything the page needs via client.invoke():
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], (signal) =>
    client.invoke('users', 'list', [{ filter: 'active' }], { signal }),
  );
  await client.prefetchQuery(['projects', 'getMine'], (signal) =>
    client.invoke('projects', 'getMine', [], { signal }),
  );

  const dehydratedState = client.dehydrate();

  return { dehydratedState };
}

// client-side root:
function App({ dehydratedState }: { dehydratedState: DehydratedState }) {
  const [client] = useState(() => {
    const c = new NetronReactClient({
      url: new URL('/api', window.location.origin).href,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache from server
    return c;
  });

  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

Phương thức `dehydrate()` trên máy chủ trả về một bản chụp (snapshot) dạng plain-object của bộ nhớ đệm (đồng bộ — không cần `await`). Phương thức `hydrate()` trên máy khách sẽ nạp dữ liệu vào bộ nhớ đệm mới của máy khách từ bản chụp đó.

## Ngữ nghĩa của quá trình hydrate {#hydration-semantics}

Sau khi hydrate:
- Các truy vấn đã lưu trong bộ nhớ đệm từ máy chủ **sẽ không** tự động tải lại khi mount (cho đến khi chúng hết hạn theo `staleTime`). `DehydratedState` lược bỏ `QueryRead`, và `hydrate()` khởi tạo mọi mục với `lastReadRevision: 0` cùng `isReadConfirmed: false` — các bản chụp SSR sau khi hydrate không bao giờ mặc định xác nhận đã đọc ở phía máy khách.
- Các subscription không được chuyển tiếp — chúng sẽ đăng ký lại ở phía máy khách.
- Trạng thái của mutation không được dehydrate (chúng chỉ tồn tại cục bộ trong phạm vi yêu cầu).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` trả về `{ isHydrating, markHydrated }` (`HydrationContextValue`), chứ không phải một giá trị boolean. Khi việc kết xuất phía máy khách cần **rẽ nhánh** dựa trên việc quá trình hydrate đã hoàn tất hay chưa, hãy tách lấy `isHydrating`:

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const { isHydrating } = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state while hydrating
  // (or on the server, where `window` does not exist).
  if (isHydrating || typeof window === 'undefined') return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <span>{dark ? 'dark' : 'light'}</span>;
}
```

Hữu ích cho bất kỳ giao diện nào phụ thuộc vào trạng thái chỉ có trên trình duyệt (localStorage, `window.matchMedia`, v.v.) — hãy kết xuất `null` cho đến khi quá trình hydrate hoàn tất để tránh sự sai khác giữa SSR và máy khách.

## Streaming SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Với mô hình streaming, nên ưu tiên đặt các ranh giới `<Suspense>` bao quanh những phần gắn với dữ liệu; hãy truyền `{ suspense: true }` vào `useQuery` để tích hợp mượt mà.

## Dehydrate theo từng người dùng {#per-user-dehydration}

Hãy sử dụng bộ nhớ đệm theo phạm vi yêu cầu (request-scoped) cho dữ liệu đã xác thực. Đối với dịch vụ upstream chấp nhận thông tin xác thực bearer, hãy gắn token vào HTTP client thực hiện lời gọi. Giữ URL gốc của upstream trong cấu hình máy chủ đáng tin cậy.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { NetronReactClient } from '@omnitron-dev/netron-react';

async function prefetchWorkspace(apiUrl: string, accessToken: string) {
  const rpc = new HttpClient({
    url: apiUrl,
    redirect: 'error',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const client = new NetronReactClient({ url: apiUrl, transport: 'http' });
  await rpc.connect();
  try {
    await client.prefetchQuery(['workspace', 'current'], () =>
      rpc.invoke('Workspace', 'current', []),
    );
    return client.dehydrate();
  } finally {
    await rpc.disconnect();
  }
}
```

Chỉ đưa vào trang những dữ liệu mà người dùng gửi yêu cầu được phép nhận.

## Loại trừ truy vấn khỏi quá trình dehydrate {#excluding-queries-from-dehydration}

`dehydrate()` không nhận tham số nào — nó tự động chỉ dehydrate các truy vấn thông thường đã **thành công**. Các truy vấn bị lỗi / đang thực thi và tất cả các mục [`useSensitiveQuery`](./react.md#usesensitivequery) (vốn trả về trạng thái nhàn rỗi trong lúc SSR và nằm trong các namespace bộ nhớ đệm riêng tư) đều được tự động loại trừ, còn trạng thái mutation thì chỉ tồn tại cục bộ trong yêu cầu. Để loại bỏ thêm các mục bộ nhớ đệm thông thường khác khỏi bản chụp, hãy xóa chúng trước khi gọi dehydrate:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Cân nhắc về kích thước gói (bundle size) {#bundle-size-considerations}

Trình duyệt và SSR sử dụng chung một điểm vào (entry point) của gói. Việc chọn `transport: 'http'` sẽ chạy theo luồng HTTP và tránh mở kết nối socket trên máy chủ. Kích thước gói phụ thuộc vào các phần được import và đầu ra của công cụ đóng gói (bundler).

## Lưu ý quan trọng {#caveats}

- **Subscription không được duy trì.** Ở phía máy chủ, chúng không được khởi tạo; máy khách sẽ đảm nhận việc này.
- **Các mutation lạc quan (optimistic mutations)** đang thực thi tại thời điểm dehydrate sẽ bị mất — hãy để chúng hoàn tất trước.
- **Dữ liệu nhạy cảm với thời gian** (đồng hồ, "X phút trước") cần thuộc tính `suppressHydrationWarning` trên phần tử bọc ngoài hoặc kết xuất có điều kiện qua `useHydration`.

## Thực hành tốt nhất {#best-practices}

- **Tìm nạp trước (prefetch) dữ liệu trong màn hình đầu tiên (above-the-fold).** Đừng dehydrate toàn bộ ứng dụng — chỉ chọn những truy vấn cần cho lần kết xuất ban đầu.
- **Client riêng cho từng người dùng.** Không tái sử dụng client phía máy chủ qua nhiều yêu cầu khác nhau.
- **Đặt `staleTime > 0` cho các truy vấn được dehydrate.** Nếu không, máy khách sẽ tải lại ngay lập tức, làm mất đi tác dụng của SSR.
- **Dùng `useHydration` cho giao diện chỉ có trên trình duyệt.** Nút chuyển giao diện (theme toggle), định vị địa lý, feature flag — hãy kiểm soát chúng bằng hook này.

## Các mô hình cần tránh (Anti-patterns) {#anti-patterns}

- **Chia sẻ bộ nhớ đệm đã dehydrate giữa các người dùng.** Gây rò rỉ dữ liệu.
- **Truyền phát WebSocket trên máy chủ.** WS không hoạt động trước khi hydrate; bộ nhớ đệm được khôi phục lại, nhưng các subscription trực tiếp chỉ bắt đầu trên máy khách.
- **Gọi `client.hydrate()` mà không có bước tìm nạp trước tương ứng trên máy chủ.** Bộ nhớ đệm sẽ trống rỗng; bạn chỉ đang làm hệ thống phức tạp thêm một cách vô ích.

## Xem thêm {#see-also}

- [Bộ nhớ đệm](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — ngữ nghĩa SSR của `useQuery`
- [Cơ chế truyền tải](./transports.md) — HTTP cho các edge runtime
