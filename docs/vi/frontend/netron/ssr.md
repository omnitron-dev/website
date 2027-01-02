---
sidebar_position: 11
id: "vi/frontend/netron/ssr"
slug: "/vi/docs/frontend/netron/ssr"
title: "Kết xuất phía máy chủ (SSR)"
description: "Kết xuất phía máy chủ (SSR) — dehydrate / hydrate và đảm bảo an toàn khi hydrate."
locale: "vi"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "f460542f8c553049"
---

# Kết xuất phía máy chủ (SSR) {#ssr}

netron-react hỗ trợ kết xuất phía máy chủ bằng cách tuần tự hóa
QueryCache trên máy chủ và hydrate lại trên máy khách.

## Mô hình — theo phong cách Next.js / Remix {#pattern--nextjs--remix-style}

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
    const baseUrl =
      typeof window !== 'undefined'
        ? new URL('/api', window.location.origin).href
        : process.env.API_URL!;
    const c = new NetronReactClient({
      url: baseUrl,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache immediately for first render
    return c;
  });

  return (
    <NetronProvider client={client} dehydratedState={dehydratedState}>
      <Outlet />
    </NetronProvider>
  );
}
```

Hàm `dehydrate()` phía máy chủ trả về một bản chụp (snapshot) dạng plain object của
bộ nhớ đệm (đồng bộ — không cần `await`). Việc gọi `client.hydrate(dehydratedState)`
nạp dữ liệu vào bộ nhớ đệm trước lần render đầu tiên, trong khi truyền `dehydratedState` vào
`<NetronProvider>` sẽ điều khiển `useHydration().isHydrating` và bảo vệ quá trình hydrate
trước các lần đặt lại phạm vi truy vấn (nếu không có prop này, `useHydration().isHydrating`
sẽ giữ nguyên giá trị `false`).

## Ngữ nghĩa của quá trình hydrate {#hydration-semantics}

Sau khi hydrate:
- Các truy vấn đã lưu trong bộ nhớ đệm từ máy chủ **không** nạp lại (refetch) khi mount
  (cho đến khi chúng hết hạn theo `staleTime`). `DehydratedState` lược bỏ `QueryRead`
  và `hydrate()` khởi tạo mọi mục với `lastReadRevision: 0` và
  `isReadConfirmed: false` — các bản chụp SSR đã hydrate không bao giờ khẳng định xác nhận đọc
  ở phía máy khách.
- Các subscription không được chuyển tiếp sang — chúng sẽ đăng ký lại ở phía
  máy khách.
- Trạng thái mutation không được dehydrate (nó chỉ tồn tại cục bộ trong phạm vi request).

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
không phải một giá trị boolean. Khi việc kết xuất phía máy khách cần **rẽ nhánh** dựa trên việc
quá trình hydrate đã hoàn tất hay chưa, hãy destructure `isHydrating`:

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

Hữu ích cho mọi giao diện phụ thuộc vào trạng thái chỉ có trên trình duyệt (localStorage,
`window.matchMedia`, v.v.) — hãy render `null` cho đến khi hydrate xong để
tránh sai lệch giữa SSR và máy khách.

## Streaming SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Đối với streaming, hãy ưu tiên sử dụng các ranh giới `<Suspense>` bao quanh các phần
gắn với dữ liệu; truyền `{ suspense: true }` cho `useQuery` để tích hợp
một cách gọn gàng.

## Dehydrate theo từng người dùng {#per-user-dehydration}

Sử dụng bộ nhớ đệm theo phạm vi request cho dữ liệu đã xác thực. Đối với dịch vụ upstream
chấp nhận thông tin xác thực dạng bearer, hãy đặt token trên HTTP client thực hiện
lời gọi. Giữ URL gốc của upstream trong cấu hình máy chủ đáng tin cậy.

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

Chỉ đưa dữ liệu mà người dùng đang gửi yêu cầu được phép nhận vào trang.

## Loại trừ truy vấn khỏi quá trình dehydrate {#excluding-queries-from-dehydration}

`dehydrate()` không nhận tham số nào — nó tự động chỉ dehydrate
các truy vấn thông thường đã **thành công**. Các truy vấn bị lỗi / đang xử lý và tất cả
các mục [`useSensitiveQuery`](./react.md#usesensitivequery) (vốn trả về trạng thái idle
trong quá trình SSR và nằm trong các namespace bộ nhớ đệm riêng tư) đều được tự động loại trừ,
và trạng thái mutation chỉ tồn tại cục bộ theo request. Để giữ thêm các mục bộ nhớ đệm thông thường khác
nằm ngoài bản chụp, hãy xóa chúng trước khi dehydrate:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Cân nhắc về kích thước bundle {#bundle-size-considerations}

Trình duyệt và SSR sử dụng cùng một entry point của gói. Việc chọn
`transport: 'http'` sẽ chạy theo đường dẫn HTTP và tránh mở socket trên máy chủ.
Kích thước bundle phụ thuộc vào các import và đầu ra của bundler.

## Lưu ý {#caveats}

- **Các subscription không được duy trì.** Ở phía máy chủ chúng không được
  khởi tạo; phía máy khách sẽ đảm nhận việc này.
- **Các optimistic mutation** đang thực thi tại thời điểm dehydrate sẽ bị
  mất — hãy để chúng hoàn tất trước.
- **Dữ liệu nhạy cảm theo thời gian** (đồng hồ, "X phút trước") cần có
  `suppressHydrationWarning` trên phần tử bao bọc hoặc
  kết xuất có kiểm soát qua `useHydration`.

## Thực hành tốt nhất {#best-practices}

- **Nạp trước (prefetch) dữ liệu trong màn hình đầu tiên (above-the-fold).** Đừng dehydrate toàn bộ
  ứng dụng — chỉ chọn các truy vấn cần thiết cho lần render ban đầu.
- **Client riêng cho từng người dùng.** Không tái sử dụng client phía máy chủ
  qua nhiều request khác nhau.
- **`staleTime > 0` cho các truy vấn đã dehydrate.** Nếu không,
  máy khách sẽ refetch ngay lập tức, làm mất đi ý nghĩa của SSR.
- **`useHydration` cho giao diện chỉ có trên trình duyệt.** Nút chuyển đổi giao diện (theme), định vị địa lý,
  feature flag — hãy kiểm soát chúng.

## Các mô hình cần tránh {#anti-patterns}

- **Chia sẻ bộ nhớ đệm đã dehydrate giữa các người dùng.** Làm rò rỉ dữ liệu.
- **Streaming WebSocket trên máy chủ.** WS không hoạt động
  trước khi hydrate; bộ nhớ đệm được hydrate lại, nhưng các subscription trực tiếp
  chỉ bắt đầu trên máy khách.
- **`client.hydrate()` mà không có lệnh prefetch tương ứng trên máy chủ.** Bộ nhớ đệm
  bị rỗng; bạn chỉ đang tăng thêm độ phức tạp một cách vô ích.

## Xem thêm {#see-also}

- [Bộ nhớ đệm](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — ngữ nghĩa SSR của `useQuery`
- [Giao thức truyền tải](./transports.md) — HTTP cho các edge runtime
