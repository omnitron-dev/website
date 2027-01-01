---
sidebar_position: 11
id: "vi/frontend/netron/ssr"
slug: "/vi/docs/frontend/netron/ssr"
title: "Kết xuất phía máy chủ (SSR)"
description: "Kết xuất phía máy chủ (SSR) — cơ chế dehydrate / hydrate và tính an toàn khi hydration."
locale: "vi"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "d39da7ff6cfb0f07"
---

# Kết xuất phía máy chủ (SSR) {#ssr}

netron-react hỗ trợ kết xuất phía máy chủ (SSR) bằng cách tuần tự hóa
QueryCache trên máy chủ và khôi phục lại (rehydrate) ở phía máy khách.

## Mẫu triển khai — phong cách Next.js / Remix {#pattern--nextjs--remix-style}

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

Phương thức `dehydrate()` phía máy chủ trả về một bản chụp (snapshot) dạng plain-object của
bộ nhớ đệm (thực thi đồng bộ — không cần `await`). Phương thức `hydrate()` phía máy khách
sẽ nạp dữ liệu vào bộ nhớ đệm mới của máy khách từ bản chụp đó.

## Ngữ nghĩa hydration {#hydration-semantics}

Sau khi hydrate:
- Các query đã lưu trong bộ nhớ đệm từ máy chủ **không** tự động fetch lại khi mount
  (cho đến khi chúng trở nên cũ theo `staleTime`). `DehydratedState` bỏ qua `QueryRead`
  và `hydrate()` khởi tạo mọi mục với `lastReadRevision: 0` cùng
  `isReadConfirmed: false` — các bản chụp SSR đã hydrate không bao giờ khẳng định trạng thái
  xác nhận đọc ở phía máy khách.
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
chứ không phải một giá trị boolean. Khi quá trình kết xuất phía máy khách cần **rẽ nhánh** dựa trên việc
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

Hữu ích cho bất kỳ giao diện nào phụ thuộc vào trạng thái chỉ có trên trình duyệt (localStorage,
`window.matchMedia`, v.v.) — hãy render `null` cho đến khi quá trình hydrate hoàn tất để
tránh sai lệch giữa SSR và máy khách.

## SSR truyền phát (Streaming SSR) {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Đối với streaming, hãy ưu tiên sử dụng ranh giới `<Suspense>` bao quanh các phần
gắn với dữ liệu; truyền `{ suspense: true }` vào `useQuery` để tích hợp
một cách mượt mà.

## Dehydrate theo từng người dùng {#per-user-dehydration}

Sử dụng bộ nhớ đệm theo phạm vi request cho dữ liệu đã xác thực. Đối với dịch vụ upstream
chấp nhận thông tin xác thực bearer, hãy đặt token trên HTTP client thực hiện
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

Chỉ đưa vào trang những dữ liệu mà người dùng đang gửi request được phép nhận.

## Loại trừ query khỏi quá trình dehydrate {#excluding-queries-from-dehydration}

`dehydrate()` không nhận tham số — nó tự động chỉ dehydrate
các query thông thường đã **thành công**. Các query bị lỗi / đang xử lý và tất cả
các mục [`useSensitiveQuery`](./react.md#usesensitivequery) (trả về trạng thái idle
trong quá trình SSR và nằm trong các namespace bộ nhớ đệm riêng tư) đều được tự động loại trừ,
còn trạng thái mutation chỉ tồn tại cục bộ theo request. Để giữ thêm các mục bộ nhớ đệm
thông thường khác không lọt vào bản chụp, hãy xóa chúng trước khi dehydrate:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Lưu ý về kích thước bundle {#bundle-size-considerations}

Trình duyệt và SSR sử dụng cùng một điểm vào (entry point) của gói. Việc chọn
`transport: 'http'` sẽ chạy theo luồng HTTP và tránh mở socket trên máy chủ.
Kích thước bundle phụ thuộc vào các lệnh import và đầu ra của bundler.

## Các điểm cần lưu ý {#caveats}

- **Subscription không được duy trì.** Ở phía máy chủ, chúng không được
  khởi tạo; phía máy khách sẽ đảm nhận việc này.
- **Các optimistic mutation** đang thực thi tại thời điểm dehydrate sẽ bị
  mất — hãy đợi chúng hoàn tất trước.
- **Dữ liệu nhạy cảm với thời gian** (đồng hồ, "X phút trước") cần
  `suppressHydrationWarning` trên phần tử bọc ngoài hoặc
  kết xuất có điều kiện thông qua `useHydration`.

## Thực hành tốt nhất {#best-practices}

- **Prefetch dữ liệu hiển thị ngay (above-the-fold).** Đừng dehydrate toàn bộ
  ứng dụng — hãy chọn những query phục vụ cho lần kết xuất đầu tiên.
- **Client riêng cho từng người dùng.** Không tái sử dụng client phía máy chủ
  giữa các request khác nhau.
- **`staleTime > 0` cho các query đã dehydrate.** Nếu không,
  máy khách sẽ fetch lại ngay lập tức, làm mất đi ý nghĩa của SSR.
- **`useHydration` cho giao diện chỉ có trên trình duyệt.** Nút chuyển giao diện sáng/tối, định vị địa lý,
  feature flag — hãy bảo vệ chúng bằng cờ hydration.

## Các mẫu cần tránh (Anti-patterns) {#anti-patterns}

- **Dùng chung bộ nhớ đệm đã dehydrate giữa nhiều người dùng.** Gây rò rỉ dữ liệu.
- **Truyền phát WebSocket trên máy chủ.** WS không hoạt động
  trước khi hydrate; bộ nhớ đệm được rehydrate, nhưng các subscription trực tiếp
  chỉ bắt đầu ở phía máy khách.
- **`client.hydrate()` mà không có prefetch tương ứng ở máy chủ.** Bộ nhớ đệm
  bị trống; bạn chỉ tăng thêm độ phức tạp một cách vô ích.

## Xem thêm {#see-also}

- [Bộ nhớ đệm (Caching)](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — ngữ nghĩa SSR của `useQuery`
- [Cơ chế truyền tải (Transports)](./transports.md) — HTTP cho các edge runtime
