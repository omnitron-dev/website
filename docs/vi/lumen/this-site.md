---
id: "vi/lumen/this-site"
slug: "/vi/docs/lumen/this-site"
title: "Cách xây dựng tài liệu hướng dẫn này"
description: "Xem cách omnitron.dev xây dựng, kiểm chứng và xuất bản các trang, tính năng tìm kiếm cục bộ và các bản xuất Markdown."
locale: "vi"
canonicalId: "lumen/this-site"
canonicalSha256: "b7bdf30933c84ff5"
---

# Cách xây dựng tài liệu hướng dẫn này {#how-this-manual-is-built}

Kho lưu trữ này sử dụng CLI thông thường của Lumen. Bố cục của trang dùng các thành phần điều hướng của Lumen và bộ nhận diện Prism dùng chung bởi Omnitron Console.

## Quy trình xây dựng {#the-build-path}

1. Tác vụ `build` gốc của Xec chạy Lumen, sau đó kiểm chứng các route đã xuất ra. `lumen.config.ts` khai báo các thư mục tài liệu và trang, bố cục SSR, sổ đăng ký island dùng chung và điểm đầu vào phía client.
2. Lumen phân tích cú pháp tập tài liệu, phân giải các route công khai và kiểm tra các liên kết nội bộ cùng các neo.
3. Phép chiếu đối tượng công khai cung cấp các bản xuất HTML, tìm kiếm và Markdown.
4. Các ví dụ React đã đăng ký được kết xuất cùng ngữ cảnh trang trong quá trình xây dựng, bao gồm cả các mô-đun lazy. Vite đóng gói điểm đầu vào phía client đã khai báo; `LumenShell` giữ bản xem trước tĩnh hiển thị cho đến khi phần thay thế tương tác được commit.
5. Thế hệ hoàn chỉnh sẽ thay thế đầu ra trước đó sau khi toàn bộ danh mục kiểm kê được ghi xong. Nếu bước kiểm tra nội dung thất bại, thế hệ trước đó sẽ được giữ lại.

Không cần bất kỳ RPC ứng dụng nào để đọc hoặc tìm kiếm tài liệu hướng dẫn tĩnh này.

Các lệnh xây dựng, kiểm tra, xem trước, phát triển và xuất tập tài liệu đều tải cùng một đồ thị dự án có thể thực thi, bao gồm `import.meta.glob` và các lệnh import mã nguồn thô. Các tích hợp lập trình sử dụng `withLumenProject(root, async ({ config, build }) => { ... })` và hoàn tất công việc trước khi hàm callback đó trả về.

Vite biên dịch cấu hình tin cậy, bố cục và trình kết xuất cùng nhau. Các thành phần cục bộ và các gói được import dùng chung các peer React của dự án. Lumen giữ các mô-đun máy chủ đã biên dịch trong bộ nhớ trong suốt quá trình xây dựng và khởi động bản xem trước, bao gồm cả các lệnh import lazy. Điều này giúp tiết kiệm một lần ghi đĩa cho mỗi chunk JavaScript. Các tệp được xuất bản, danh mục kiểm kê và ảnh chụp bản xem trước vẫn cần dung lượng đĩa.

Các tài nguyên trình duyệt đi vào thông qua `clientEntry`, `stylesheets` hoặc `publicDir`. CSS được import bởi bố cục máy chủ hoặc các ví dụ đã đăng ký, bao gồm cả các phông chữ và hình ảnh tương đối của nó, sẽ đi vào cùng một thế hệ đầu ra đã được kiểm chứng. Trình biên dịch bảo toàn các ranh giới mô-đun lazy, do đó một thành phần trình duyệt bị trì hoãn sẽ không được đánh giá khi xây dựng một bản xem trước tĩnh không liên quan. Các lệnh import URL tài nguyên bằng JavaScript phía máy chủ yêu cầu tài sản nội tuyến hoặc URL công khai rõ ràng; các tệp xuất ra bị xung đột sẽ làm thất bại quá trình xây dựng.

### Tải trước phông chữ mà trình duyệt sẽ sử dụng {#client-asset-url}

Giả sử một stylesheet phía client tham chiếu đến `./book.woff2` và tệp đó nằm cạnh mô-đun bố cục của bạn. Quá trình xây dựng phía client có thể đổi tên tệp đó bằng một mã băm nội dung. Trong bố cục máy chủ, hãy yêu cầu `clientAssetUrl` cung cấp URL đã xuất ra để phần tải trước và stylesheet yêu cầu cùng một tệp.

```tsx
import type { LumenPageLayoutProps } from '@omnitron-dev/lumen';

export function Layout({ children, clientAssetUrl }: LumenPageLayoutProps) {
  const source = new URL(import.meta.resolve('./book.woff2'));
  const href = clientAssetUrl?.(source);
  return <>
    {href && <link rel="preload" as="font" type="font/woff2"
      crossOrigin="anonymous" href={href} />}
    <main>{children}</main>
  </>;
}
```

Tra cứu này không xuất ra tệp mới nào. URL đã bao gồm tiền tố triển khai. Hãy bỏ qua bước tải trước nếu tệp nhị phân đã được nội tuyến, mã nguồn ánh xạ tới nhiều đầu ra, tệp bị thiếu hoặc phía client không có siêu dữ liệu xây dựng. Trong bảng mạng của trình duyệt, hãy lọc theo `woff2` và xác minh rằng phần tải trước và CSS dùng chung một yêu cầu trong lần truy cập đầu tiên.

Đối với các stylesheet máy chủ và client giống hệt nhau trong cùng một thư mục tài sản, Lumen có thể tái sử dụng một URL ở cả hai vị trí. Việc giữ cả hai liên kết giúp bảo toàn thứ tự tầng CSS. Các thư mục khác nhau có thể phân giải các URL tương đối theo cách khác nhau, vì vậy các tài nguyên đó vẫn được tách riêng.

Lumen cũng thu thập [trình khởi tạo giao diện](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) và [cơ chế định vị thanh bên](../frontend/prism/components.md#sidebar-position) của Prism trong khi kết xuất một trang. Cả hai đều không cần thêm một script trang thứ hai.

### Thay thế một thế hệ hoàn chỉnh {#replace-generation}

Quá trình xuất bản lưu một nhật ký khôi phục nhỏ trước khi di chuyển đầu ra trước đó. Sau khi bị gián đoạn, lần xây dựng hoặc phục vụ tiếp theo sẽ kiểm chứng quyền sở hữu và mã băm tệp trước khi giữ lại thế hệ mới hoàn chỉnh hoặc khôi phục lại thế hệ trước đó hoàn chỉnh. `lumen serve` giữ một ảnh chụp đã kiểm chứng cho đến khi tắt; hãy khởi động lại nó để xem trước bản xây dựng sau đó. Không trỏ một máy chủ phát triển khác vào đầu ra có thể thay đổi trong khi đang xây dựng lại. Đây là cơ chế thay thế thư mục có thể khôi phục trên hệ thống tệp cục bộ của macOS hoặc Linux, với một khoảng hở đổi tên ngắn; việc xuất bản trên Windows không được hỗ trợ.

## Những thành phần có tính tương tác {#what-is-interactive}

- Phần đầu trang mở hộp thoại tìm kiếm cục bộ của Lumen.
- Các ví dụ Prism thông thường bao gồm bản xem trước ban đầu và mã nguồn của chúng trong HTML tĩnh. Các điều khiển của chúng được kích hoạt khi các trình xử lý sẵn sàng. Các ví dụ tức thì cho phép quá trình tải bất đồng bộ chạm tới ranh giới ngoài của Lumen, nơi giữ lại bản xem trước tĩnh hoàn chỉnh; chúng không thay thế nó bằng phần giữ chỗ đang tải. Các ví dụ yêu cầu các thư viện chỉ chạy trên trình duyệt sẽ hiển thị rõ ràng nút **Tải ví dụ**, thay vì âm thầm thất bại trong quá trình xây dựng.
- [Trình khám phá kiến trúc Lumen](./architecture.md#explore-the-pipeline) hiển thị các đầu ra trình biên dịch/tập tài liệu có thể tái lập và một tương tác React cục bộ thực tế, sử dụng cùng một sổ đăng ký ví dụ Prism.
- Chỉ mục API lọc các ký hiệu công khai được tạo theo gói, đường dẫn import và loại.
- Hướng dẫn biên soạn chạy mã JavaScript có thể chỉnh sửa bên trong một worker QuickJS có giới hạn và kết xuất sơ đồ Mermaid bằng công cụ trình duyệt thực tế.
- Chú thích kiểu và sắp chữ toán học được tạo trong quá trình xây dựng và vẫn đọc được mà không cần JavaScript.
- Menu giao diện cung cấp các chế độ Sáng, Tối và Hệ thống. Nó ghi nhớ chế độ đã chọn; chế độ Hệ thống theo dõi các thay đổi đối với tùy chọn của hệ điều hành. Các token màu dùng chung được áp dụng trước khi client gắn kết, và PrismProvider quản lý các cập nhật giao diện trực tiếp.
- Biểu trưng ở đầu trang mở ra khi di chuột hoặc lấy tiêu điểm bàn phím và thu lại sau đó. Nó giữ nguyên trạng thái tĩnh khi chế độ giảm chuyển động được yêu cầu.
- Danh mục kiểm kê API chỉ được tìm nạp khi island của nó có mặt trên trang.
- Mục đang hoạt động theo dõi tài liệu trên cả máy tính để bàn và thiết bị di động. Đường dẫn điều hướng liên kết đến các trang cha đã xuất bản. Trên màn hình hẹp, **Trên trang này** mở ra các liên kết mục và bản xuất Markdown. Các trang không có mục sẽ cung cấp **Tùy chọn trang**.
- Trước và Tiếp theo đi theo menu bên trái theo thứ tự đọc. Khi một liên kết vượt qua ranh giới danh mục, dòng chỉ hướng sẽ nêu tên danh mục đích.
- Điều hướng và nội dung trang vẫn là các liên kết thông thường và HTML tĩnh. Các điều khiển giao diện và tìm kiếm được kích hoạt sau khi các trình xử lý phía client sẵn sàng; tài liệu và điều hướng vẫn sử dụng được mà không cần JavaScript.

Danh mục kiểm kê API được tạo từ các tệp kê khai gói công khai và các lệnh tái xuất TypeScript. Nó kiểm tra xem mỗi điểm đầu vào có tài liệu hướng dẫn hay không; nó không chứng minh rằng mọi hành vi đều có một ví dụ hoàn chỉnh.

## Một trang cho cả con người và công cụ {#a-page-for-people-and-tools}

Các tab định dạng đọc tương tác và các liên kết bản sao Markdown trực tiếp trong mục này yêu cầu Lumen 0.4.8 trở lên.

Chọn một định dạng cho hướng dẫn biên soạn. Cả ba liên kết đều là một phần của tài liệu tĩnh. Sử dụng các phím mũi tên để chuyển tab, hoặc Home và End để nhảy đến hai đầu.

:::tabs{label="Các định dạng đọc công khai"}
:::tab{label="HTML" value="html"}
Sử dụng [hướng dẫn biên soạn](./authoring.md) để thử nghiệm sơ đồ và sân chơi tương tác.
:::
:::tab{label="Markdown" value="markdown"}
Đọc [hướng dẫn biên soạn dưới dạng Markdown](/vi/docs/lumen/authoring.md) để tái sử dụng văn bản và mã nguồn của nó.
:::
:::tab{label="Chỉ mục agent" value="agents"}
Tìm các tài liệu công khai trong [chỉ mục agent](https://omnitron.dev/llms.txt).
:::
:::

Đoạn Markdown bên dưới tạo ra nhóm này. Thêm một `syncKey` dùng chung vào nhiều nhóm trên cùng một trang khi cùng một lựa chọn cần đi theo người đọc. Đặt cùng một `value` cho các lựa chọn tương ứng.

```markdown
:::tabs{label="Public reading formats"}
:::tab{label="HTML" value="html"}
Use the [authoring guide](./authoring.md) to try the diagram and playground.
:::
:::tab{label="Markdown" value="markdown"}
Read the [authoring guide as Markdown](/docs/lumen/authoring.md) to reuse its text and code.
:::
:::tab{label="Agent index" value="agents"}
Find public documents in the [agent index](https://omnitron.dev/llms.txt).
:::
:::
```

## Bảo toàn các liên kết công khai {#preserving-public-links}

Quá trình di chuyển ghi lại danh mục kiểm kê route và neo của trang web đã xây dựng trước đó vào `migration/url-contract.json`. Bước xác thực đối chiếu đầu ra mới với hợp đồng đó và kiểm tra các liên kết nội bộ trong HTML được xuất ra, bao gồm cả các đích đoạn. Các thay đổi nội dung phải giữ lại các neo hữu ích từ bên ngoài hoặc cung cấp một chuyển hướng rõ ràng đã được rà soát.

## Cách các hướng dẫn tương tác hoạt động {#interactive-guides}

[Hướng dẫn từng bước về HTTP](../getting-started/quickstart.md#inside-the-call) sử dụng hai cuộc gọi được ghi lại từ SDK đã xuất bản. Cả hai đều đi đến cùng một dịch vụ Titan cục bộ. Chỉ có phiên bản mà client yêu cầu thay đổi. Trang có thể hiển thị yêu cầu, phản hồi và các mã định danh khớp nhau mà không cần API trực tiếp.

[Trình tạo lệnh stack](../omnitron/cli.md#inspect-one-stack) định dạng tên và các tùy chọn chỉ đọc ngay trong trình duyệt. Lumen kết xuất một ví dụ trên máy chủ, sau đó kích hoạt các điều khiển khi bạn cuộn tới chúng. Bố cục sử dụng bảng màu Prism dùng chung, điều hướng tiêu đề và các điều khiển sao chép. Các kiểu SSR thông thường được tạo dấu vân tay một lần cho mỗi lần xây dựng. Các đoạn mã thông thường bỏ qua các lớp bọc dòng bổ sung, trong khi các ví dụ có chú thích vẫn giữ lại chúng.

## Mã nguồn và phân phối {#source-and-distribution}

Trang web và framework nằm ở các kho lưu trữ riêng biệt. Người đọc có thể sử dụng HTML, Markdown và chỉ mục agent mà không cần tài khoản. Quá trình xây dựng Pages tải các gói ẩn danh từ [sổ đăng ký gói Omnitron](../getting-started/package-registry.md). Quá trình này kiểm chứng các tệp lưu trữ của trình quản lý gói dựa trên tệp khóa của chúng và kiểm tra các phiên bản gói đã khóa bằng OSV. Chỉ đầu ra tĩnh được chấp nhận mới được đưa lên Pages.

CI cài đặt các phiên bản Lumen và Prism đã phát hành từ tệp khóa của trang web, sau đó kiểm chứng tài liệu dựa trên chính xác commit Omni được ghi lại trong `src/data/api-index.json`. Commit đó có thể bao gồm các API nền tảng mới hơn, nhưng phải có sẵn trên GitHub trước khi trang web được đẩy lên. Chỉ mục API sử dụng cùng một bản sửa đổi cho các liên kết khai báo. Việc kiểm tra mã nguồn thành công ở máy cục bộ không đảm bảo rằng CI có thể tìm nạp được nó.

Sử dụng quy trình làm việc Omnitron SDK thông thường cho một bản checkout phát triển và các phiên bản gói đã phát hành để phân phối. Một ứng viên SDK chưa xuất bản phải được kiểm định rõ ràng; một liên kết phụ thuộc cục bộ không phải là bằng chứng cho một bản cài đặt từ sổ đăng ký có thể tái lập. Các ví dụ trực tiếp phải hoạt động với trình kết xuất đã khóa.

Xem [đóng góp](../community/contributing.md) để biết quy trình làm việc của dự án và [khả năng tương thích](../reference/compatibility.md) để biết các phiên bản được hỗ trợ.


## Xem thêm {#see-also}

- [Kiến trúc Lumen](./architecture.md)
- [Trình diễn hoạt động](./showcase.md)
- [So sánh kỹ thuật](./comparison.md)
- [Biên soạn](./authoring.md)
