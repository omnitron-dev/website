---
sidebar_position: 11
id: "vi/frontend/netron/ssr"
slug: "/vi/docs/frontend/netron/ssr"
title: "Kết xuất phía máy chủ (SSR)"
description: "Kết xuất phía máy chủ — dehydrate / hydrate và đảm bảo an toàn hydration."
locale: "vi"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "05d05fa15bc76ea4"
---

# Kết xuất phía máy chủ (SSR) {#ssr}

netron-react hỗ trợ kết xuất phía máy chủ (server-side rendering) bằng cách tuần tự hóa (serialize)
QueryCache trên máy chủ và khôi phục lại (rehydrate) trên client.

## Mô hình — Kiểu Next.js / Remix {#pattern--nextjs--remix-style}

```tsx
// server-side route loader:
export async function loader(req) {
  const client = new NetronReactClient({
    url:       process.env.API_URL,
    transport: 'http',
    ssr:       { enabled: true },
  });
  await client.connect();

  // Prefetch everything the page needs:
  const users    = client.service<UserService>('users');
  const projects = client.service<ProjectService>('projects');
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], () => users.list.call({ filter: 'active' }));
  await client.prefetchQuery(['projects', 'getMine'], () => projects.getMine.call());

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

Phương thức `dehydrate()` trên máy chủ trả về một bản chụp (snapshot) dạng plain-object của
bộ nhớ đệm (đồng bộ — không cần `await`). Phương thức `hydrate()` trên client
nạp dữ liệu vào bộ nhớ đệm mới của client từ bản chụp đó.

## Ngữ nghĩa hydration {#hydration-semantics}

Sau khi hydrate:
- Các truy vấn đã được lưu trong bộ nhớ đệm từ máy chủ **không** tự động gọi lại (refetch) khi mount
  (cho đến khi chúng hết hạn theo `staleTime`).
- Các subscription không được chuyển tiếp — chúng sẽ đăng ký lại (re-subscribe) ở
  phía client.
- Trạng thái mutation không được dehydrate (nó chỉ tồn tại cục bộ trong phạm vi yêu cầu).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` trả về `{ isHydrating, markHydrated }` (`HydrationContextValue`),
không phải kiểu boolean. Khi việc kết xuất phía client cần **rẽ nhánh** dựa trên việc
hydration đã hoàn tất hay chưa, hãy destructure `isHydrating`:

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

Hữu ích cho bất kỳ UI nào phụ thuộc vào trạng thái chỉ có trên trình duyệt (localStorage,
`window.matchMedia`, v.v.) — hãy trả về `null` cho đến khi quá trình hydrate hoàn tất để
tránh sai lệch giữa SSR và client.

## SSR theo luồng (Streaming SSR) {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Đối với streaming, nên ưu tiên đặt các ranh giới `<Suspense>` xung quanh các phần
gắn với dữ liệu; truyền `{ suspense: true }` vào `useQuery` để
tích hợp mượt mà.

## Dehydration theo từng người dùng {#per-user-dehydration}

Sử dụng bộ nhớ đệm theo phạm vi yêu cầu (request-scoped cache) cho dữ liệu có xác thực. Đối với dịch vụ upstream
chấp nhận thông tin xác thực bearer, hãy đặt token trên HTTP client thực hiện
lời gọi. Giữ URL cơ sở của upstream trong cấu hình máy chủ đáng tin cậy.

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

Chỉ đưa vào trang những dữ liệu mà người dùng đang gửi yêu cầu được phép nhận.

## Loại trừ truy vấn khỏi dehydration {#excluding-queries-from-dehydration}

`dehydrate()` không nhận tham số nào — nó tự động chỉ dehydrate
các truy vấn thông thường **thành công**. Các truy vấn bị lỗi / đang chạy (in-flight) và tất cả
các mục [`useSensitiveQuery`](./react.md#usesensitivequery) (vốn trả về trạng thái idle
trong quá trình SSR và nằm trong các namespace bộ nhớ đệm riêng tư) được tự động loại trừ,
và trạng thái mutation chỉ mang tính cục bộ theo yêu cầu. Để loại bỏ thêm các mục bộ nhớ đệm thông thường khác
khỏi bản chụp, hãy xóa chúng trước khi thực hiện dehydrate:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Lưu ý về kích thước bundle {#bundle-size-considerations}

Trình duyệt và SSR sử dụng cùng một điểm đầu vào (entry point) của gói. Việc chọn
`transport: 'http'` sẽ chạy nhánh HTTP và tránh mở socket trên máy chủ.
Kích thước bundle phụ thuộc vào các lệnh import và đầu ra của bundler.

## Lưu ý quan trọng {#caveats}

- **Subscription không được duy trì.** Ở phía máy chủ chúng không được
  khởi tạo; phía client sẽ đảm nhận việc này.
- **Các optimistic mutation** đang thực thi tại thời điểm dehydrate sẽ bị
  mất — hãy chờ chúng hoàn tất trước.
- **Dữ liệu nhạy cảm theo thời gian** (đồng hồ, "X phút trước") cần
  thuộc tính `suppressHydrationWarning` trên phần tử bọc ngoài hoặc
  kết xuất có kiểm soát qua `useHydration`.

## Thực hành tốt nhất {#best-practices}

- **Nạp trước (prefetch) dữ liệu trong vùng hiển thị ban đầu (above-the-fold).** Đừng dehydrate toàn bộ
  ứng dụng — hãy chọn các truy vấn cần thiết cho lần kết xuất đầu tiên.
- **Client riêng cho từng người dùng.** Không dùng chung một client phía máy chủ
  giữa các yêu cầu khác nhau.
- **`staleTime > 0` cho các truy vấn được dehydrate.** Nếu không,
  client sẽ gọi lại dữ liệu ngay lập tức, làm mất đi ý nghĩa của SSR.
- **`useHydration` cho UI chỉ có trên trình duyệt.** Nút chuyển giao diện (theme toggle), định vị địa lý,
  feature flag — hãy bọc chúng bằng kiểm tra trạng thái hydrate.

## Các mô hình cần tránh {#anti-patterns}

- **Chia sẻ bộ nhớ đệm đã dehydrate giữa các người dùng.** Điều này làm rò rỉ dữ liệu.
- **Phát luồng WebSocket trên máy chủ.** WS không hoạt động
  trước khi hydrate; bộ nhớ đệm sẽ được khôi phục, nhưng các subscription trực tiếp
  chỉ bắt đầu trên client.
- **Gọi `client.hydrate()` mà không có lệnh prefetch tương ứng trên máy chủ.** Bộ
  nhớ đệm sẽ trống; bạn chỉ tự tăng thêm độ phức tạp một cách vô ích.

## Xem thêm {#see-also}

- [Bộ nhớ đệm (Caching)](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — Ngữ nghĩa SSR của `useQuery`
- [Cơ chế truyền tải (Transports)](./transports.md) — HTTP cho các edge runtime
