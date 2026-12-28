---
sidebar_position: 5
id: "vi/tutorial/frontend"
slug: "/vi/docs/tutorial/frontend"
title: "4. Giao diện Frontend"
description: "Vite + React + Prism + netron-react với kiểu dữ liệu đầu-cuối (end-to-end)."
locale: "vi"
canonicalId: "tutorial/frontend"
canonicalSha256: "aaef39bce0571220"
---

# Bước 4 — Giao diện Frontend {#step-4-frontend}

Kết quả đạt được: một ứng dụng React có thể đăng nhập và liệt kê danh sách người dùng bằng hợp đồng dịch vụ (service contract) từ backend — không cần sinh mã (codegen).

## Khởi tạo khung frontend {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — thêm các phụ thuộc:

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.42 @omnitron-dev/netron-react@0.4.42 @omnitron-dev/prism@0.4.42 react-router-dom@7
cd ../..
```

## Chia sẻ kiểu dữ liệu dịch vụ {#share-the-service-types}

Chia sẻ các hợp đồng ứng dụng trong một gói thuộc workspace. Giao diện danh sách cần id, name và email của mỗi người dùng. Phản hồi đăng nhập bổ sung thêm các vai trò (roles) của người gọi.

```bash
mkdir -p packages/api-contracts/src
```

`packages/api-contracts/package.json`:

```json
{
  "name":    "@my-platform/api-contracts",
  "type":    "module",
  "version": "1.0.0",
  "types":   "./src/index.d.ts",
  "private": true
}
```

`packages/api-contracts/src/index.d.ts`:

```typescript
export interface User {
  id:    string;
  email: string;
  name:  string;
}

export interface AuthService {
  signIn(input: { email: string; password: string }): Promise<{
    token: string;
    user:  { id: string; email: string; roles: string[] };
  }>;
  signOut(): Promise<{ success: boolean }>;
}

export interface UsersService {
  findById(id: string): Promise<User>;
  list(): Promise<User[]>;
}
```

Thêm phần khai báo kiểu vào cả hai ứng dụng từ thư mục gốc của workspace.

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

Trong `apps/api/`, giữ nguyên các phương thức từ bước 2 và kiểm tra lớp (class) đối chiếu với hợp đồng dùng chung.

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

Máy chủ phát triển Vite và API sử dụng các cổng khác nhau. Trong `apps/web/vite.config.ts`, thêm trường này vào đối tượng `defineConfig` hiện có. Trình duyệt gửi yêu cầu tới origin của ứng dụng web và Vite chuyển tiếp đường dẫn Netron tới máy chủ cục bộ.

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

Khai báo `server` phía trên phần cấu hình và đưa nó vào cùng với plugin React trong `defineConfig({ plugins: [react()], server })`. Bước [triển khai](./06-deploy.md) sẽ thiết lập `VITE_API_URL` với đường dẫn production.

## Client {#the-client}

`apps/web/src/client.ts`:

```typescript
import { NetronReactClient } from '@omnitron-dev/netron-react';
import { AuthenticationClient } from '@omnitron-dev/netron-browser';

export const auth = new AuthenticationClient();
export const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL ?? window.location.origin,
  transport: 'http',
  auth: { client: auth },
});
```

## Các Provider {#providers}

`apps/web/src/main.tsx`:

```tsx
import React           from 'react';
import ReactDOM        from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { PrismProvider } from '@omnitron-dev/prism/core';
import { NetronProvider } from '@omnitron-dev/netron-react';
import { AuthProvider }   from '@omnitron-dev/netron-react/auth';

import { auth, client } from './client.js';
import type { AuthService } from '@my-platform/api-contracts';
import App        from './App.js';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <NetronProvider client={client}>
      <AuthProvider client={auth} onLogin={async (credentials) => {
        const { token, user }: Awaited<ReturnType<AuthService['signIn']>> =
          await client.invoke('auth@1.0.0', 'signIn', [credentials]);
        return {
          success: true,
          context: { userId: user.id, roles: user.roles, permissions: [], metadata: { email: user.email } },
          metadata: { accessToken: token },
        };
      }}>
        <PrismProvider defaultSettings={{ mode: 'dark', primaryColor: '#7c4dff' }}>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </PrismProvider>
      </AuthProvider>
    </NetronProvider>
  </React.StrictMode>,
);
```

## Trang đăng nhập {#sign-in-page}

`apps/web/src/SignInPage.tsx`:

```tsx
import { useState } from 'react';
import { useAuth }  from '@omnitron-dev/netron-react/auth';
import { useNavigate } from 'react-router-dom';

export function SignInPage() {
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [error,    setError]    = useState<string>();
  const navigate = useNavigate();

  const [pending, setPending] = useState(false);
  const { login } = useAuth();

  // `login` runs the AuthProvider's `onLogin` handler (the auth.signIn RPC) and,
  // on success, stores the session via the client internally — no manual token
  // handling needed.
  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(undefined);
    setPending(true);
    try {
      await login({ email, password });
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={onSubmit}>
      <h1>Sign in</h1>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <input type="email"    placeholder="Email"    value={email}    onChange={(e) => setEmail(e.target.value)} />
      <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button type="submit" disabled={pending}>
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
```

## Trang danh sách người dùng {#users-list-page}

`apps/web/src/UsersPage.tsx`:

```tsx
import { useService } from '@omnitron-dev/netron-react';
import type { UsersService } from '@my-platform/api-contracts';

export function UsersPage() {
  const users = useService<UsersService>('users@1.0.0');
  const { data, isLoading, error } = users.list.useQuery([]);

  if (isLoading) return <p>Loading…</p>;
  if (error)     return <p style={{ color: 'red' }}>{error.message}</p>;

  return (
    <ul>
      {data?.map(u => (
        <li key={u.id}>
          {u.name} — {u.email}
        </li>
      ))}
    </ul>
  );
}
```

## Định tuyến {#routes}

`apps/web/src/App.tsx`:

```tsx
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthGuard, GuestGuard }   from '@omnitron-dev/netron-react/auth';
import { SignInPage } from './SignInPage.js';
import { UsersPage }  from './UsersPage.js';

export default function App() {
  return (
    <Routes>
      <Route path="/sign-in" element={
        <GuestGuard fallback={<Navigate to="/" replace />}><SignInPage /></GuestGuard>
      } />
      <Route path="/" element={
        <AuthGuard loading={<p>Checking session…</p>} fallback={<Navigate to="/sign-in" replace />}>
          <UsersPage />
        </AuthGuard>
      } />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
```

## Chạy ứng dụng {#run}

Trong hai cửa sổ terminal:

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

Mở `http://localhost:5173/`:

1. Được chuyển hướng tới `/sign-in`.
2. Nhập `admin@example.com` và mật khẩu bạn đã tạo dữ liệu mẫu (seed) ở bước 3.
3. Được chuyển hướng tới `/` — danh sách người dùng được hiển thị.

## Lưu ý luồng kiểu dữ liệu {#note-the-type-flow}

Khi bạn gọi:

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data` có kiểu `User[] | undefined` — được suy luận từ hợp đồng dùng chung.
Hãy xóa `email` khỏi interface `User` dùng chung, khi đó `u.email` trong danh sách sẽ báo lỗi kiểm tra kiểu. Khôi phục lại trường này và chạy lại bản dựng web.

## Xác minh kiểm soát quyền truy cập {#verify-auth-gating}

Thay `admin@example.com` bằng một người dùng không có quyền quản trị; bạn sẽ thấy lỗi `FORBIDDEN` từ backend, được hiển thị qua `error` trong hook `useQuery`. Đối với khách truy cập chưa có phiên đăng nhập, phần fallback của `AuthGuard` sẽ kết xuất `Navigate` để mở `/sign-in`. API thực thi kiểm tra vai trò một cách độc lập.

## Commit thay đổi {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## Xử lý sự cố {#troubleshooting}

| Triệu chứng | Cách khắc phục |
| ------- | --- |
| Lỗi CORS | Phục vụ cả client và API từ cùng một origin hoặc cấu hình `cors.origin` của transport HTTP khớp chính xác với origin của ứng dụng web. |
| `data` có kiểu `unknown` | Kiểm tra xem `@my-platform/api-contracts` đã được cài đặt trong `apps/web` chưa |
| `useService` trả về undefined | Kiểm tra `<NetronProvider client={client}>` có bọc ngoài `<App>` hay không |
| Đăng nhập thành công nhưng danh sách bị lỗi 401 | Auth manager không đính kèm token; kiểm tra thứ tự `AuthProvider` trong các provider |
