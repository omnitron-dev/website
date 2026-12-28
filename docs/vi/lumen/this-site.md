---
id: "vi/lumen/this-site"
slug: "/vi/docs/lumen/this-site"
title: "Cách tài liệu hướng dẫn này được xây dựng"
description: "Tìm hiểu cách omnitron.dev xây dựng, xác minh và xuất bản các trang tài liệu, tính năng tìm kiếm cục bộ và các bản xuất Markdown."
locale: "vi"
canonicalId: "lumen/this-site"
canonicalSha256: "bd5c28a7a50e36d9"
---

# Cách tài liệu hướng dẫn này được xây dựng {#how-this-manual-is-built}

Kho lưu trữ này sử dụng CLI thông thường của Lumen. Bố cục của trang dùng các thành phần điều hướng của Lumen và bộ nhận diện Prism dùng chung với Omnitron Console.

## Quy trình xây dựng {#the-build-path}

1. Tác vụ `build` gốc của Xec chạy Lumen, sau đó xác minh các route đã phát sinh. `lumen.config.ts` khai báo thư mục tài liệu và trang, bố cục SSR, sổ đăng ký island dùng chung và điểm đầu vào phía client.
2. Lumen phân tích kho tài liệu, phân giải các route công khai và kiểm tra các liên kết nội bộ cùng các neo.
3. Phép chiếu đối tượng công khai cung cấp HTML, chỉ mục tìm kiếm và các bản xuất Markdown.
4. Các ví dụ React đã đăng ký được kết xuất cùng ngữ cảnh trang trong quá trình xây dựng, bao gồm cả các mô-đun tải lười. Vite đóng gói điểm đầu vào phía client đã khai báo; `LumenShell` giữ nguyên bản xem trước tĩnh hiển thị cho đến khi phần thay thế tương tác hoàn tất.
5. Thế hệ hoàn chỉnh sẽ thay thế đầu ra trước đó sau khi toàn bộ danh mục tệp đã được ghi xong. Nếu kiểm tra nội dung thất bại, thế hệ trước đó sẽ được giữ lại.

Không cần RPC ứng dụng nào để đọc hoặc tìm kiếm trong tài liệu hướng dẫn tĩnh này.

Các lệnh build, check, preview, development và xuất kho tài liệu đều nạp cùng một đồ thị dự án thực thi được, bao gồm `import.meta.glob` và các câu lệnh import mã nguồn thô. Các tích hợp lập trình sử dụng `withLumenProject(root, async ({ config, build }) => { ... })` và hoàn tất công việc trước khi hàm callback đó trả về.

Vite biên dịch cùng lúc cấu hình tin cậy, bố cục và trình kết xuất. Các thành phần cục bộ và các gói được import dùng chung các peer dependency React của dự án. Lumen giữ các mô-đun máy chủ đã biên dịch trong bộ nhớ trong suốt quá trình xây dựng và khởi động bản xem trước, bao gồm cả các import tải lười. Điều này giúp tiết kiệm một lượt ghi đĩa cho mỗi chunk JavaScript. Các tệp đã xuất bản, danh mục tệp và ảnh chụp xem trước vẫn cần dung lượng đĩa.

Tài nguyên trình duyệt được đưa vào qua `clientEntry`, `stylesheets` hoặc `publicDir`. CSS được import bởi bố cục máy chủ hoặc các ví dụ đã đăng ký, bao gồm phông chữ và hình ảnh tương đối của chúng, sẽ đi vào cùng một thế hệ đầu ra đã xác minh. Trình biên dịch bảo toàn ranh giới mô-đun tải lười, nên một thành phần trình duyệt trì hoãn sẽ không bị thực thi khi đang xây dựng một bản xem trước tĩnh không liên quan. Các câu lệnh import URL tài nguyên bằng JavaScript phía máy chủ yêu cầu tài nguyên nội tuyến hoặc URL công khai rõ ràng; các tệp phát sinh xung đột sẽ làm quá trình xây dựng thất bại.

### Tải trước phông chữ mà trình duyệt sẽ sử dụng {#client-asset-url}

Giả sử một stylesheet phía client tham chiếu đến `./book.woff2` và tệp đó nằm cạnh mô-đun bố cục của bạn. Bản build phía client có thể đổi tên tệp kèm mã băm nội dung. Trong bố cục máy chủ, hãy gọi `clientAssetUrl` để lấy URL đã phát sinh sao cho thẻ preload và stylesheet yêu cầu cùng một tệp.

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

Tra cứu này không phát sinh thêm tệp mới nào. URL đã bao gồm tiền tố triển khai. Hãy bỏ qua thẻ preload nếu tệp nhị phân đã được nội tuyến, nguồn ánh xạ tới nhiều đầu ra, tệp bị thiếu hoặc client không có siêu dữ liệu build. Trong bảng điều khiển mạng của trình duyệt, hãy lọc theo `woff2` và xác minh rằng preload và CSS dùng chung một yêu cầu trong lần truy cập đầu tiên.

Đối với các stylesheet giống hệt nhau ở phía máy chủ và client trong cùng một thư mục tài nguyên, Lumen có thể tái sử dụng một URL ở cả hai vị trí. Việc giữ cả hai liên kết giúp bảo toàn thứ tự tầng của CSS. Các thư mục khác nhau có thể phân giải URL tương đối theo cách khác nhau, vì vậy các tài nguyên đó được giữ tách biệt.

Lumen cũng thu thập [trình khởi tạo giao diện](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) và [định vị thanh bên](../frontend/prism/components.md#sidebar-position) của Prism trong khi kết xuất trang. Cả hai đều không cần một script thứ hai cho trang web.

### Thay thế một thế hệ hoàn chỉnh {#replace-generation}

Quá trình xuất bản lưu lại một nhật ký khôi phục nhỏ trước khi di chuyển đầu ra trước đó. Sau khi bị gián đoạn, lần build hoặc serve tiếp theo sẽ xác minh quyền sở hữu và mã băm tệp trước khi giữ lại thế hệ mới hoàn chỉnh hoặc khôi phục lại thế hệ trước đó hoàn chỉnh. `lumen serve` giữ một ảnh chụp đã xác minh cho đến khi tắt; hãy khởi động lại lệnh này để xem trước bản build mới hơn. Không trỏ một máy chủ phát triển khác vào thư mục đầu ra đang thay đổi trong khi xây dựng lại. Đây là cơ chế thay thế thư mục có thể khôi phục trên hệ thống tệp cục bộ của macOS hoặc Linux, với một khoảng thời gian đổi tên ngắn; việc xuất bản trên Windows không được hỗ trợ.

## Những phần có tính tương tác {#what-is-interactive}

- Phần đầu trang mở hộp thoại tìm kiếm cục bộ của Lumen.
- Các ví dụ Prism thông thường bao gồm cả bản xem trước ban đầu và mã nguồn trong HTML tĩnh. Các điều khiển của chúng sẽ được kích hoạt khi bộ xử lý sẵn sàng. Các ví dụ tải ngay cho phép việc tải bất đồng bộ chạm tới ranh giới ngoài của Lumen, nơi vẫn giữ lại toàn bộ bản xem trước tĩnh; chúng không thay thế bản xem trước bằng trình giữ chỗ đang tải. Các ví dụ yêu cầu thư viện chỉ chạy trên trình duyệt sẽ cung cấp rõ nút **Tải ví dụ**, thay vì âm thầm thất bại trong quá trình xây dựng.
- [Trình khám phá kiến trúc Lumen](./architecture.md#explore-the-pipeline) hiển thị các đầu ra trình biên dịch/kho tài liệu có thể tái lập và một tương tác React cục bộ thực tế, sử dụng cùng sổ đăng ký ví dụ Prism.
- Chỉ mục API lọc các ký hiệu công khai được tạo ra theo gói, đường dẫn import và loại.
- Hướng dẫn biên soạn chạy mã JavaScript có thể chỉnh sửa bên trong một worker QuickJS bị giới hạn và kết xuất sơ đồ Mermaid bằng công cụ trình duyệt thực tế.
- Chú thích kiểu dữ liệu và công thức toán học được tạo ra trong quá trình xây dựng và vẫn đọc được ngay cả khi không có JavaScript.
- Trình đơn giao diện cung cấp các chế độ Sáng, Tối và Hệ thống. Trình đơn ghi nhớ chế độ đã chọn; chế độ Hệ thống tự động theo dõi các thay đổi tùy chọn của hệ điều hành. Các token màu dùng chung được áp dụng trước khi client mount, và PrismProvider đảm nhiệm việc cập nhật giao diện trực tiếp.
- Biểu trưng ở phần đầu trang mở ra khi di chuột hoặc nhận tiêu điểm bàn phím và thu lại sau đó. Nó giữ nguyên trạng thái tĩnh khi người dùng yêu cầu giảm chuyển động.
- Danh mục API chỉ được tải về khi island tương ứng của nó xuất hiện trên trang.
- Mục đang xem sẽ tự động theo dõi tài liệu trên cả máy tính và thiết bị di động. Đường dẫn điều hướng liên kết tới các trang cha đã xuất bản. Trên màn hình hẹp, **Trên trang này** mở các liên kết đề mục và bản xuất Markdown. Các trang không có đề mục con sẽ hiển thị **Tùy chọn trang**.
- Các nút Trước và Tiếp theo tuân theo trình tự đọc của trình đơn bên trái. Khi một liên kết đi qua ranh giới danh mục, dòng chỉ hướng sẽ nêu tên danh mục đích.
- Thanh điều hướng và nội dung trang vẫn là các liên kết thông thường và HTML tĩnh. Các điều khiển giao diện và tìm kiếm được kích hoạt sau khi trình xử lý phía client sẵn sàng; tài liệu và khả năng điều hướng vẫn sử dụng được khi không có JavaScript.

Danh mục API được tạo từ manifest của các gói công khai và các re-export của TypeScript. Quá trình này kiểm tra xem mỗi điểm đầu vào có hướng dẫn hay không; nó không chứng minh rằng mọi hành vi đều có một ví dụ hoàn chỉnh.

## Một trang dành cho cả con người và công cụ {#a-page-for-people-and-tools}

Các thẻ định dạng đọc tương tác và liên kết bản sao Markdown trực tiếp trong phần này yêu cầu Lumen 0.4.8 trở lên.

Chọn một định dạng cho hướng dẫn biên soạn. Cả ba liên kết đều là một phần của tài liệu tĩnh. Dùng các phím mũi tên để chuyển thẻ, hoặc Home và End để nhảy tới đầu hoặc cuối danh sách.

:::tabs{label="Các định dạng đọc công khai"}
:::tab{label="HTML" value="html"}
Sử dụng [hướng dẫn biên soạn](./authoring.md) để thử sơ đồ và playground.
:::
:::tab{label="Markdown" value="markdown"}
Đọc [hướng dẫn biên soạn dưới dạng Markdown](/vi/docs/lumen/authoring.md) để tái sử dụng văn bản và mã nguồn.
:::
:::tab{label="Chỉ mục agent" value="agents"}
Tìm các tài liệu công khai trong [chỉ mục agent](https://omnitron.dev/llms.txt).
:::
:::

Đoạn Markdown bên dưới tạo ra nhóm thẻ này. Thêm một `syncKey` dùng chung vào nhiều nhóm trên cùng một trang khi lựa chọn tương ứng cần đồng bộ theo người đọc. Đặt cùng một `value` cho các lựa chọn khớp nhau.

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

Quá trình di chuyển ghi lại danh mục route và neo của trang web đã xây dựng trước đó vào tệp `migration/url-contract.json`. Bước xác thực so sánh đầu ra mới với hợp đồng đó và kiểm tra các liên kết nội bộ trong HTML phát sinh, bao gồm cả các đích phân đoạn. Các thay đổi về nội dung phải giữ lại các neo hữu ích cho bên ngoài hoặc cung cấp chuyển hướng rõ ràng đã được rà soát.

### Các gói bố cục, tìm kiếm và di chuyển dữ liệu {#layout-search-and-migration-packages}

Trang web này cấu thành khung trang và tính năng tìm kiếm cục bộ từ `@omnitron-dev/lumen-ui`, đồng thời bảo toàn tính tương đương route của Docusaurus bằng `@omnitron-dev/lumen-migrate`:

| Điểm đầu vào | Các export chính |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

Chạy `@omnitron-dev/lumen-migrate` từ dòng lệnh để chuyển đổi một kho tài liệu Docusaurus hiện có với bước chuẩn bị nguyên tử và xác minh sự khớp chính xác của route và neo:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

## Cách các hướng dẫn tương tác hoạt động {#interactive-guides}

[Hướng dẫn từng bước về HTTP](../getting-started/quickstart.md#inside-the-call) sử dụng hai lời gọi được ghi lại từ SDK đã xuất bản. Cả hai đều gửi tới cùng một dịch vụ Titan cục bộ. Chỉ có phiên bản mà client yêu cầu là thay đổi. Trang có thể hiển thị yêu cầu, phản hồi và các mã định danh khớp nhau mà không cần API đang chạy.

[Trình tạo lệnh stack](../omnitron/cli.md#inspect-one-stack) định dạng tên và các tùy chọn chỉ đọc ngay trên trình duyệt. Lumen kết xuất một ví dụ trên máy chủ, sau đó kích hoạt các điều khiển khi bạn cuộn tới chúng. Bố cục sử dụng bảng màu Prism dùng chung, thanh điều hướng đề mục và các nút sao chép. Các style SSR phổ biến được tạo dấu vân tay một lần cho mỗi lần build. Các đoạn mã thông thường lược bỏ phần bao bọc dòng dư thừa, trong khi các ví dụ có chú thích vẫn giữ lại chúng.

## Mã nguồn và phân phối {#source-and-distribution}

Trang web và framework nằm ở các kho lưu trữ riêng biệt. Người đọc có thể sử dụng HTML, Markdown và chỉ mục agent mà không cần tài khoản. Quá trình build trên Pages tải các gói một cách ẩn danh từ [Omnitron registry](../getting-started/package-registry.md). Hệ thống xác minh các gói lưu trữ của trình quản lý gói đối chiếu với tệp lockfile của chúng và kiểm tra các phiên bản gói đã khóa bằng OSV. Chỉ đầu ra tĩnh được chấp nhận mới được đưa lên Pages.

CI cài đặt các phiên bản Lumen và Prism đã phát hành từ tệp lockfile của trang web, sau đó xác minh tài liệu đối chiếu với chính xác commit Omni được ghi trong `src/data/api-index.json`. Commit đó có thể bao gồm các API nền tảng mới hơn, nhưng phải có sẵn trên GitHub trước khi trang web được đẩy lên. Chỉ mục API sử dụng cùng bản sửa đổi đó cho các liên kết khai báo. Việc kiểm tra mã nguồn cục bộ thành công không đồng nghĩa với việc CI có thể tải về được.

Sử dụng quy trình làm việc thông thường của Omnitron SDK cho bản checkout phát triển và các phiên bản gói đã phát hành cho việc phân phối. Một ứng viên SDK chưa xuất bản phải được kiểm định rõ ràng; liên kết phụ thuộc cục bộ không phải là bằng chứng cho khả năng cài đặt lặp lại được từ registry. Các ví dụ trực tiếp phải hoạt động với trình kết xuất đã khóa phiên bản.

Xem [đóng góp](../community/contributing.md) để biết quy trình làm việc của dự án và [tính tương thích](../reference/compatibility.md) để biết các phiên bản được hỗ trợ.


## Xem thêm {#see-also}

- [Kiến trúc Lumen](./architecture.md)
- [Trình diễn hoạt động](./showcase.md)
- [So sánh kỹ thuật](./comparison.md)
- [Biên soạn tài liệu](./authoring.md)
