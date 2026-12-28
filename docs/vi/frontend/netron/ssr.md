---
sidebar_position: 11
id: "vi/frontend/netron/ssr"
slug: "/vi/docs/frontend/netron/ssr"
title: "Kết xuất phía máy chủ (SSR)"
description: "Kết xuất phía máy chủ — dehydrate / hydrate và an toàn hydration."
locale: "vi"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "5b6dee634960657b"
---

# Kết xuất phía máy chủ (SSR) {#ssr}

netron-react hỗ trợ kết xuất phía máy chủ (SSR) bằng cách tuần tự hóa (serialize)
QueryCache trên máy chủ và thực hiện rehydrate ở phía máy khách.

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

Phương thức `dehydrate()` phía máy chủ trả về một bản chụp (snapshot) dạng đối tượng thuần (plain-object) của
cache (đồng bộ — không cần `await`). Phương thức `hydrate()` phía máy khách
sẽ nạp dữ liệu từ bản chụp đó vào cache mới của client.

## Ngữ nghĩa của hydration {#hydration-semantics}

Sau khi hydrate:
- Các truy vấn được lưu đệm từ máy chủ **sẽ không** tự động gọi lại (refetch) khi mount
  (cho đến khi chúng hết hạn theo `staleTime`).
- Các subscription không được chuyển sang — chúng sẽ đăng ký lại (re-subscribe) ở phía
  máy khách.
- Trạng thái mutation không được dehydrate (nó chỉ tồn tại cục bộ trong phạm vi từng request).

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
chứ không phải một giá trị boolean. Khi việc kết xuất phía máy khách cần **rẽ nhánh** dựa trên trạng thái
hydration đã hoàn tất hay chưa, hãy giải cấu trúc (destructure) `isHydrating`:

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

Rất hữu ích cho mọi thành phần UI phụ thuộc vào trạng thái chỉ có trên trình duyệt (`localStorage`,
`window.matchMedia`, v.v.) — hãy trả về `null` cho đến khi quá trình hydrate hoàn tất để
tránh sai lệch giữa SSR và máy khách.

## SSR dạng luồng (Streaming SSR) {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Đối với streaming, nên ưu tiên đặt các ranh giới `<Suspense>` bao quanh các phần
gắn với dữ liệu; truyền `{ suspense: true }` vào `useQuery` để tích hợp
một cách mượt mà.

## Dehydrate theo từng người dùng {#per-user-dehydration}

Sử dụng cache riêng theo từng request cho dữ liệu cần xác thực. Đối với dịch vụ upstream
chấp nhận thông tin xác thực dạng bearer, hãy gắn token vào HTTP client thực hiện
lệnh gọi. Giữ URL gốc của upstream trong cấu hình máy chủ đáng tin cậy.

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

Chỉ đưa những dữ liệu mà người dùng đang gửi request được phép nhận vào trang.

## Loại trừ truy vấn khỏi quá trình dehydrate {#excluding-queries-from-dehydration}

`dehydrate()` không nhận tham số nào — nó tự động chỉ dehydrate
các truy vấn **thành công**. Các truy vấn bị lỗi hoặc đang xử lý (in-flight) sẽ bị
bỏ qua để máy khách thử lại mới từ đầu, và trạng thái mutation chỉ mang tính cục bộ
theo request. Để loại các mục nhạy cảm khỏi bản chụp,
hãy xóa chúng khỏi cache trước khi dehydrate:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Lưu ý về kích thước bundle {#bundle-size-considerations}

Trình duyệt và SSR sử dụng cùng một điểm vào (entry point) của gói. Việc chọn
`transport: 'http'` sẽ chạy theo luồng HTTP và tránh mở socket trên máy chủ.
Kích thước bundle phụ thuộc vào các lệnh import và đầu ra của trình đóng gói (bundler).

## Các điểm cần lưu ý {#caveats}

- **Các subscription không được duy trì.** Ở phía máy chủ chúng không được
  khởi tạo; phía máy khách sẽ tiếp quản việc này.
- **Các optimistic mutation** đang thực thi tại thời điểm dehydrate sẽ bị
  mất — hãy để chúng hoàn tất trước.
- **Dữ liệu nhạy cảm theo thời gian** (đồng hồ, "X phút trước") cần dùng
  `suppressHydrationWarning` trên phần tử bao bọc hoặc
  kết xuất có kiểm soát qua `useHydration`.

## Thực hành tốt nhất {#best-practices}

- **Prefetch dữ liệu hiển thị đầu trang (above-the-fold).** Đừng dehydrate toàn bộ
  ứng dụng — hãy chọn những truy vấn cần thiết cho lần kết xuất đầu tiên.
- **Client riêng cho từng người dùng.** Không tái sử dụng client phía máy chủ
  giữa các request khác nhau.
- **Đặt `staleTime > 0` cho các truy vấn được dehydrate.** Nếu không,
  máy khách sẽ refetch ngay lập tức, làm mất tác dụng của SSR.
- **Dùng `useHydration` cho UI chỉ có trên trình duyệt.** Nút chuyển giao diện sáng/tối, vị trí địa lý,
  feature flag — hãy bọc chúng bằng điều kiện kiểm tra hydration.

## Các mẫu phản thiết kế (Anti-patterns) {#anti-patterns}

- **Chia sẻ cache đã dehydrate giữa nhiều người dùng.** Sẽ làm rò rỉ dữ liệu.
- **Stream WebSocket trên máy chủ.** WS không hoạt động
  trước khi hydrate; cache vẫn được rehydrate, nhưng các subscription trực tiếp
  sẽ bắt đầu trên máy khách.
- **Gọi `client.hydrate()` mà không có lệnh prefetch tương ứng trên máy chủ.** Khi đó
  cache bị rỗng; bạn chỉ tự thêm độ phức tạp một cách vô ích.

## Xem thêm {#see-also}

- [Bộ nhớ đệm](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — ngữ nghĩa SSR của `useQuery`
- [Giao thức truyền tải](./transports.md) — HTTP cho các edge runtime
