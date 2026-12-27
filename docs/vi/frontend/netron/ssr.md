---
sidebar_position: 11
id: "vi/frontend/netron/ssr"
slug: "/vi/docs/frontend/netron/ssr"
title: "Kết xuất phía máy chủ (SSR)"
description: "Kết xuất phía máy chủ — dehydrate / hydrate và an toàn hydration."
locale: "vi"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "01184e44694e36b9"
---

# Kết xuất phía máy chủ (SSR) {#ssr}

netron-react hỗ trợ kết xuất phía máy chủ bằng cách tuần tự hóa QueryCache trên máy chủ và rehydrate trên máy khách.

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

Hàm `dehydrate()` phía máy chủ trả về một bản chụp (snapshot) dạng plain-object của bộ nhớ đệm (thực hiện đồng bộ — không cần `await`). Phương thức `hydrate()` phía máy khách sẽ nạp dữ liệu vào bộ nhớ đệm mới của máy khách từ bản chụp đó.

## Ngữ nghĩa hydration {#hydration-semantics}

Sau khi hydrate:
- Các query đã được lưu đệm từ máy chủ sẽ **không** tự động fetch lại khi component mount (cho đến khi chúng hết hạn theo `staleTime`).
- Các subscription không được chuyển tiếp — chúng sẽ đăng ký lại (re-subscribe) ở phía máy khách.
- Trạng thái mutation không được dehydrate (vì nó chỉ mang tính cục bộ trong phạm vi yêu cầu).

```tsx
useQuery(['users','list', { filter: 'active' }], {
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

Khi việc kết xuất phía máy khách cần **phân nhánh** dựa trên việc quá trình hydration đã hoàn tất hay chưa:

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const isHydrated = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state entirely.
  // Reading it above this line would run it on the server too, where
  // `window` does not exist.
  if (!isHydrated) return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <Icon name={dark ? 'sun' : 'moon'} />;
}
```

Hữu ích cho mọi thành phần giao diện phụ thuộc vào trạng thái chỉ có trên trình duyệt (localStorage, `window.matchMedia`, v.v.) — hãy render `null` cho đến khi quá trình hydrate hoàn tất để tránh sự sai khác giữa SSR và máy khách.

## SSR dạng streaming {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Đối với streaming, hãy ưu tiên bọc các phần giao diện gắn với dữ liệu trong ranh giới `<Suspense>`; truyền `{ suspense: true }` vào `useQuery` để tích hợp một cách mượt mà.

## Dehydration theo từng người dùng {#per-user-dehydration}

Hãy sử dụng bộ nhớ đệm có phạm vi theo từng yêu cầu (request-scoped cache) cho dữ liệu yêu cầu xác thực. Đối với dịch vụ upstream chấp nhận thông tin xác thực dạng bearer, hãy gắn token vào HTTP client thực hiện lời gọi. Giữ URL gốc của dịch vụ upstream trong cấu hình máy chủ đáng tin cậy.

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

## Loại trừ query khỏi quá trình dehydration {#excluding-queries-from-dehydration}

`dehydrate()` không nhận tham số nào — nó tự động chỉ dehydrate các query **thành công**. Các query bị lỗi hoặc đang chạy (in-flight) sẽ bị bỏ qua để máy khách thử lại mới hoàn toàn, và trạng thái mutation chỉ mang tính cục bộ theo yêu cầu. Để loại bỏ các mục nhạy cảm khỏi bản chụp, hãy xóa chúng khỏi bộ nhớ đệm trước khi gọi dehydrate:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Cân nhắc về kích thước bundle {#bundle-size-considerations}

Trình duyệt và SSR sử dụng cùng một điểm vào (entry point) của gói. Việc chọn `transport: 'http'` sẽ chạy theo luồng HTTP và tránh mở socket trên máy chủ. Kích thước bundle phụ thuộc vào các lệnh import và đầu ra của bundler.

## Lưu ý quan trọng {#caveats}

- **Subscription không được duy trì.** Ở phía máy chủ, chúng không được khởi tạo; phía máy khách sẽ đảm nhận việc này.
- **Các optimistic mutation** đang thực thi tại thời điểm dehydrate sẽ bị mất — hãy để chúng hoàn tất trước.
- **Dữ liệu nhạy cảm với thời gian** (đồng hồ, "X phút trước") cần thuộc tính `suppressHydrationWarning` trên phần tử bọc ngoài hoặc kết xuất có điều kiện thông qua `useHydration`.

## Thực hành tốt nhất {#best-practices}

- **Prefetch dữ liệu hiển thị ngay (above-the-fold).** Đừng dehydrate toàn bộ ứng dụng — chỉ chọn những query cần thiết cho lần kết xuất đầu tiên.
- **Client riêng cho từng người dùng.** Không tái sử dụng client phía máy chủ giữa các yêu cầu khác nhau.
- **Đặt `staleTime > 0` cho các query được dehydrate.** Nếu không, máy khách sẽ fetch lại ngay lập tức, làm mất đi tác dụng của SSR.
- **Dùng `useHydration` cho giao diện chỉ chạy trên trình duyệt.** Nút chuyển giao diện sáng/tối, định vị địa lý (geolocation), feature flag — hãy kiểm soát chúng qua hook này.

## Các mô hình cần tránh {#anti-patterns}

- **Chia sẻ bộ nhớ đệm đã dehydrate giữa nhiều người dùng.** Việc này gây rò rỉ dữ liệu.
- **Streaming WebSocket trên máy chủ.** WS không hoạt động trước giai đoạn hydration; bộ nhớ đệm sẽ được rehydrate, nhưng các subscription trực tiếp chỉ bắt đầu trên máy khách.
- **Gọi `client.hydrate()` mà không có bước prefetch tương ứng ở máy chủ.** Bộ nhớ đệm sẽ trống rỗng; bạn chỉ tự tăng thêm độ phức tạp một cách vô ích.

## Xem thêm {#see-also}

- [Bộ nhớ đệm (Caching)](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — ngữ nghĩa SSR của `useQuery`
- [Các phương thức truyền tải (Transports)](./transports.md) — HTTP cho các edge runtime
