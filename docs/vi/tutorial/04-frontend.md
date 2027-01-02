---
sidebar_position: 5
id: "vi/tutorial/frontend"
slug: "/vi/docs/tutorial/frontend"
title: "4. Giao diện người dùng (Frontend)"
description: "Vite + React + Prism + netron-react với kiểu dữ liệu xuyên suốt từ đầu đến cuối."
locale: "vi"
canonicalId: "tutorial/frontend"
canonicalSha256: "e51350e06dfd1365"
---

# Bước 4 — Giao diện Frontend {#step-4-frontend}

Kết quả đạt được: một ứng dụng React hỗ trợ đăng nhập và hiển thị danh sách người dùng sử dụng hợp đồng service (service contract) từ backend — không cần sinh mã (codegen).

## Khởi tạo cấu trúc frontend {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — thêm các gói phụ thuộc (lưu ý rằng `@omnitron-dev/prism` yêu cầu React 19 làm peer dependency):

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.51 @omnitron-dev/netron-react@0.4.51 @omnitron-dev/prism@0.4.51 react-router-dom@7
cd ../..
```

## Chia sẻ kiểu dữ liệu của service {#share-the-service-types}

Chia sẻ các hợp đồng của ứng dụng trong một workspace package. Màn hình danh sách cần biết id, tên và email của mỗi người dùng. Phản hồi đăng nhập cần mang thêm danh sách vai trò (roles) của người gọi.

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

Thêm khai báo kiểu vào cả hai ứng dụng từ thư mục gốc của workspace.

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

Trong `apps/api/`, giữ nguyên các phương thức từ bước 2 và kiểm tra lớp triển khai đối chiếu với hợp đồng dùng chung.

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

Máy chủ phát triển Vite và API sử dụng các cổng (port) khác nhau. Trong `apps/web/vite.config.ts`, thêm trường này vào đối tượng `defineConfig` hiện có. Trình duyệt sẽ gửi yêu cầu tới origin của web và Vite sẽ chuyển tiếp đường dẫn Netron sang máy chủ cục bộ.

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

Khai báo `server` phía trên phần cấu hình và đưa nó vào cùng với React plugin trong `defineConfig({ plugins: [react()], server })`. Phần [triển khai](./06-deploy.md) sẽ thiết lập `VITE_API_URL` với đường dẫn của môi trường production.

## Tạo client {#the-client}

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

## Định tuyến (Routes) {#routes}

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

Mở hai cửa sổ terminal:

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

Mở `http://localhost:5173/`:

1. Được chuyển hướng tới `/sign-in`.
2. Nhập `admin@example.com` và mật khẩu bạn đã khởi tạo (seed) ở bước 3.
3. Được chuyển hướng về `/` — danh sách người dùng được hiển thị.

## Lưu ý về luồng kiểu dữ liệu {#note-the-type-flow}

Khi bạn gọi:

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data` có kiểu `User[] | undefined` — được suy luận trực tiếp từ hợp đồng dùng chung. Hãy thử xóa trường `email` khỏi interface `User` dùng chung, lúc đó `u.email` trong danh sách sẽ báo lỗi kiểm tra kiểu (type checking). Khôi phục lại trường đó và chạy lại bản build của web.

## Kiểm chứng cơ chế kiểm soát truy cập {#verify-auth-gating}

Thay thế `admin@example.com` bằng một người dùng không có quyền quản trị (non-admin); bạn sẽ thấy lỗi `FORBIDDEN` từ backend, được hiển thị qua `error` trong hook `useQuery`. Đối với khách truy cập chưa có phiên đăng nhập, phần fallback của `AuthGuard` sẽ render `Navigate` để mở `/sign-in`. API cũng thực thi việc kiểm tra vai trò một cách độc lập.

## Commit {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## Khắc phục sự cố {#troubleshooting}

| Triệu chứng | Cách khắc phục |
| ----------- | -------------- |
| Lỗi CORS | Phục vụ cả client và API từ cùng một origin hoặc cấu hình `cors.origin` của giao vận HTTP cho đúng chính xác origin của ứng dụng web. |
| `data` có kiểu `unknown` | Kiểm tra xem `@my-platform/api-contracts` đã được cài đặt trong `apps/web` chưa |
| `useService` trả về `undefined` | Kiểm tra xem `<NetronProvider client={client}>` đã bọc ngoài `<App>` chưa |
| Đăng nhập thành công nhưng lấy danh sách bị lỗi 401 | Trình quản lý xác thực không đính kèm token; hãy dùng chung một instance `AuthenticationClient` giữa `NetronReactClient({ auth: { client: auth } })` và `<AuthProvider client={auth}>` |
