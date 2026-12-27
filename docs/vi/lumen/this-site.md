---
id: "vi/lumen/this-site"
slug: "/vi/docs/lumen/this-site"
title: "Cách tài liệu hướng dẫn này được xây dựng"
description: "Tìm hiểu cách omnitron.dev xây dựng, xác minh và xuất bản các trang, tìm kiếm cục bộ và các bản xuất Markdown."
locale: "vi"
canonicalId: "lumen/this-site"
canonicalSha256: "4d5ab4940a12fe19"
---

# Cách tài liệu hướng dẫn này được xây dựng {#how-this-manual-is-built}

Kho lưu trữ này sử dụng CLI thông thường của Lumen. Bố cục của nó sử dụng các thành phần điều hướng của Lumen và bộ nhận diện Prism dùng chung được sử dụng bởi Omnitron Console.

## Quy trình xây dựng {#the-build-path}

1. Tác vụ `build` gốc của Xec chạy Lumen, sau đó xác minh các tuyến đường (route) được phát hành. Tệp `lumen.config.ts` khai báo các thư mục tài liệu và trang, bố cục SSR, sổ đăng ký island dùng chung và điểm đầu vào phía client.
2. Lumen phân tích cú pháp tập tài liệu, phân giải các tuyến đường công khai và kiểm tra các liên kết nội bộ cùng các neo (anchor).
3. Phép chiếu đối tượng công khai cung cấp HTML, tìm kiếm và các bản xuất Markdown.
4. Các ví dụ React đã đăng ký được kết xuất cùng với ngữ cảnh trang trong quá trình xây dựng, bao gồm cả các mô-đun tải lười (lazy). Vite đóng gói điểm đầu vào phía client đã khai báo; `LumenShell` giữ bản xem trước tĩnh hiển thị cho đến khi bản thay thế tương tác của nó hoàn tất.
5. Thế hệ hoàn chỉnh sẽ thay thế đầu ra trước đó sau khi toàn bộ danh mục (inventory) của nó được ghi xong. Nếu kiểm tra nội dung thất bại, thế hệ trước đó sẽ được giữ lại.

Không cần RPC ứng dụng để đọc hoặc tìm kiếm tài liệu hướng dẫn tĩnh này.

Các lệnh build, kiểm tra, xem trước, phát triển và xuất tập tài liệu đều tải cùng một đồ thị dự án thực thi được, bao gồm `import.meta.glob` và các lệnh nhập mã nguồn thô. Các tích hợp lập trình sử dụng `withLumenProject(root, async ({ config, build }) => { ... })` và hoàn thành công việc trước khi hàm gọi lại (callback) đó trả về.

Vite biên dịch cấu hình đáng tin cậy, bố cục và trình kết xuất cùng nhau. Các thành phần cục bộ và các gói được nhập dùng chung các gói phụ thuộc ngang hàng (peer dependency) React của dự án. Lumen giữ các mô-đun máy chủ đã biên dịch trong bộ nhớ trong quá trình xây dựng và khởi động bản xem trước, bao gồm cả các lệnh nhập tải lười. Điều này giúp tiết kiệm một thao tác ghi cho mỗi đoạn mã (chunk) JavaScript. Các tệp được xuất bản, danh mục và ảnh chụp xem trước vẫn cần dung lượng đĩa.

Tài nguyên trình duyệt đi vào thông qua `clientEntry`, `stylesheets` hoặc `publicDir`. CSS được nhập bởi bố cục máy chủ hoặc các ví dụ đã đăng ký, bao gồm cả phông chữ và hình ảnh tương đối của nó, đều đi vào cùng một thế hệ đầu ra đã xác minh. Trình biên dịch giữ nguyên ranh giới mô-đun tải lười, do đó một thành phần trình duyệt trì hoãn sẽ không bị đánh giá khi xây dựng một bản xem trước tĩnh không liên quan. Các lệnh nhập URL tài nguyên trong JavaScript phía máy chủ yêu cầu tài nguyên nội tuyến (inline) hoặc URL công khai rõ ràng; các tệp phát hành bị xung đột sẽ làm quá trình xây dựng thất bại.

### Tải trước phông chữ mà trình duyệt sẽ sử dụng {#client-asset-url}

Giả sử một tệp định kiểu phía client tham chiếu đến `./book.woff2` và tệp đó nằm cạnh mô-đun bố cục của bạn. Quá trình xây dựng phía client có thể đổi tên tệp đó kèm theo mã băm nội dung. Trong bố cục máy chủ, hãy gọi `clientAssetUrl` để lấy URL đã phát hành sao cho thẻ tải trước (preload) và tệp định kiểu yêu cầu cùng một tệp.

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

Tra cứu này không phát hành tệp mới nào. URL đã bao gồm tiền tố triển khai. Bỏ qua thẻ tải trước nếu tệp nhị phân đã được nội tuyến, nguồn ánh xạ tới nhiều đầu ra, tệp bị thiếu hoặc client không có siêu dữ liệu xây dựng. Trong bảng điều khiển mạng (network panel) của trình duyệt, hãy lọc theo `woff2` và xác minh rằng thẻ tải trước và CSS dùng chung một yêu cầu trong lần truy cập đầu tiên (cold visit).

Đối với các tệp định kiểu máy chủ và client giống hệt nhau trong cùng một thư mục tài nguyên, Lumen có thể tái sử dụng một URL ở cả hai vị trí. Việc giữ cả hai liên kết giúp bảo toàn thứ tự tầng (cascade). Các thư mục khác nhau có thể phân giải các URL tương đối khác nhau, vì vậy những tài nguyên đó được giữ tách biệt.

Lumen cũng thu thập [trình khởi tạo giao diện](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) và [định vị thanh bên](../frontend/prism/components.md#sidebar-position) của Prism trong khi kết xuất trang. Cả hai đều không cần tập lệnh trang web thứ hai.

### Thay thế một thế hệ hoàn chỉnh {#replace-generation}

Quá trình xuất bản lưu một nhật ký khôi phục nhỏ trước khi di chuyển đầu ra trước đó. Sau khi bị gián đoạn, lần xây dựng hoặc phục vụ tiếp theo sẽ xác minh quyền sở hữu và mã băm tệp trước khi giữ lại thế hệ mới hoàn chỉnh hoặc khôi phục thế hệ trước đó hoàn chỉnh. `lumen serve` giữ một ảnh chụp đã xác minh cho đến khi tắt; hãy khởi động lại nó để xem trước bản xây dựng sau đó. Không trỏ một máy chủ phát triển khác vào đầu ra có thể thay đổi trong khi đang xây dựng lại. Đây là cơ chế thay thế thư mục có thể khôi phục trên hệ thống tệp cục bộ của macOS hoặc Linux, với một khoảng trống đổi tên ngắn; xuất bản trên Windows không được hỗ trợ.

## Những thành phần tương tác {#what-is-interactive}

- Phần đầu trang mở hộp thoại tìm kiếm cục bộ của Lumen.
- Các ví dụ Prism thông thường bao gồm bản xem trước ban đầu và mã nguồn trong HTML tĩnh. Các điều khiển của chúng được kích hoạt khi trình xử lý đã sẵn sàng. Các ví dụ tức thời cho phép việc tải bất đồng bộ chạm tới ranh giới ngoài của Lumen, nơi giữ nguyên bản xem trước tĩnh hoàn chỉnh; chúng không thay thế nó bằng phần giữ chỗ đang tải. Các ví dụ yêu cầu thư viện chỉ chạy trên trình duyệt cung cấp rõ ràng nút **Tải ví dụ**, thay vì âm thầm thất bại trong quá trình xây dựng.
- [Trình khám phá kiến trúc Lumen](./architecture.md#explore-the-pipeline) hiển thị các đầu ra trình biên dịch/tập tài liệu có thể tái tạo và một tương tác React cục bộ thực tế, sử dụng cùng sổ đăng ký ví dụ Prism.
- Chỉ mục API lọc các ký hiệu công khai được tạo theo gói, đường dẫn nhập và loại.
- Hướng dẫn soạn thảo chạy mã JavaScript có thể chỉnh sửa bên trong một worker QuickJS bị giới hạn và kết xuất biểu đồ Mermaid bằng công cụ trình duyệt thực tế.
- Chú thích kiểu và sắp chữ toán học được tạo trong quá trình xây dựng và vẫn có thể đọc được mà không cần JavaScript.
- Menu giao diện cung cấp các chế độ Sáng (Light), Tối (Dark) và Hệ thống (System). Nó ghi nhớ chế độ đã chọn; chế độ Hệ thống theo dõi các thay đổi tùy chọn của hệ điều hành. Các token màu dùng chung được áp dụng trước khi client gắn kết (mount), và PrismProvider quản lý các cập nhật giao diện trực tiếp.
- Biểu tượng đầu trang mở ra khi di chuột hoặc tiêu điểm bàn phím và trở lại trạng thái ban đầu sau đó. Nó đứng yên khi chế độ giảm chuyển động được yêu cầu.
- Danh mục API chỉ được tải về khi island của nó có mặt trên trang.
- Mục đang hoạt động theo dõi tài liệu trên cả máy tính để bàn và thiết bị di động. Đường dẫn điều hướng (breadcrumb) liên kết đến các trang cha đã xuất bản. Trên màn hình hẹp, **Trên trang này** mở các liên kết mục và bản xuất Markdown. Các trang không có mục con cung cấp **Tùy chọn trang**.
- Trang Trước và Tiếp theo đi theo menu bên trái theo thứ tự đọc. Khi một liên kết vượt qua ranh giới danh mục, dòng chỉ hướng sẽ nêu tên danh mục đích.
- Điều hướng và nội dung trang vẫn là các liên kết thông thường và HTML tĩnh. Các điều khiển giao diện và tìm kiếm được kích hoạt sau khi trình xử lý phía client của chúng sẵn sàng; tài liệu và điều hướng vẫn sử dụng được mà không cần JavaScript.

Danh mục API được tạo từ các tệp kê khai gói công khai và các bản xuất lại (re-export) TypeScript. Nó kiểm tra xem mỗi điểm đầu vào có hướng dẫn hay không; nó không chứng minh rằng mọi hành vi đều có ví dụ hoàn chỉnh.

## Một trang dành cho cả người dùng và công cụ {#a-page-for-people-and-tools}

Các tab định dạng đọc tương tác và liên kết bản sao Markdown trực tiếp trong phần này yêu cầu Lumen 0.4.8 trở lên.

Chọn một định dạng cho hướng dẫn soạn thảo. Cả ba liên kết đều là một phần của tài liệu tĩnh. Sử dụng các phím mũi tên để chuyển tab, hoặc Home và End để nhảy đến đầu hoặc cuối.

:::tabs{label="Định dạng đọc công khai"}
:::tab{label="HTML" value="html"}
Sử dụng [hướng dẫn soạn thảo](./authoring.md) để thử biểu đồ và playground.
:::
:::tab{label="Markdown" value="markdown"}
Đọc [hướng dẫn soạn thảo dưới dạng Markdown](/vi/docs/lumen/authoring.md) để tái sử dụng văn bản và mã nguồn của nó.
:::
:::tab{label="Chỉ mục agent" value="agents"}
Tìm các tài liệu công khai trong [chỉ mục agent](https://omnitron.dev/llms.txt).
:::
:::

Đoạn Markdown bên dưới tạo ra nhóm này. Thêm một `syncKey` dùng chung vào nhiều nhóm trên một trang khi lựa chọn giống nhau cần đồng bộ theo người đọc. Đặt cùng một `value` cho các lựa chọn tương ứng.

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

Quá trình di chuyển ghi lại danh mục tuyến đường và neo của trang web đã xây dựng trước đó vào `migration/url-contract.json`. Bước xác thực so sánh đầu ra mới với hợp đồng đó và kiểm tra các liên kết nội bộ trong HTML được phát hành, bao gồm cả các đích phân mảnh (fragment target). Các thay đổi nội dung phải giữ lại các neo hữu ích bên ngoài hoặc cung cấp chuyển hướng rõ ràng đã được xem xét.

### Các gói bố cục, tìm kiếm và di chuyển {#layout-search-and-migration-packages}

Trang web này kết hợp khung trang và tìm kiếm cục bộ từ `@omnitron-dev/lumen-ui`, đồng thời duy trì sự tương đồng tuyến đường Docusaurus với `@omnitron-dev/lumen-migrate`:

| Điểm đầu vào | Các thành phần xuất chính |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

## Cách các hướng dẫn tương tác hoạt động {#interactive-guides}

[Hướng dẫn từng bước về HTTP](../getting-started/quickstart.md#inside-the-call) sử dụng hai lệnh gọi được ghi lại từ SDK đã xuất bản. Cả hai đều gửi đến cùng một dịch vụ Titan cục bộ. Chỉ có phiên bản do client yêu cầu thay đổi. Trang có thể hiển thị yêu cầu, phản hồi và các mã định danh tương ứng mà không cần API trực tiếp.

[Trình tạo lệnh stack](../omnitron/cli.md#inspect-one-stack) định dạng tên và các tùy chọn chỉ đọc ngay trong trình duyệt. Lumen kết xuất một ví dụ trên máy chủ, sau đó kích hoạt các điều khiển khi bạn cuộn tới chúng. Bố cục sử dụng bảng màu Prism dùng chung, điều hướng tiêu đề và các nút sao chép. Các kiểu SSR phổ biến được tạo dấu vân tay một lần cho mỗi lần xây dựng. Các đoạn mã thông thường lược bỏ thẻ bọc dòng bổ sung, trong khi các ví dụ có chú thích vẫn giữ lại chúng.

## Mã nguồn và phân phối {#source-and-distribution}

Trang web và framework là các kho lưu trữ riêng biệt. Người đọc có thể sử dụng HTML, Markdown và chỉ mục agent mà không cần tài khoản. Quá trình xây dựng Pages tải các gói một cách ẩn danh từ [kho đăng ký Omnitron](../getting-started/package-registry.md). Nó xác minh các tệp lưu trữ của trình quản lý gói dựa trên tệp khóa (lockfile) và kiểm tra các phiên bản gói đã khóa bằng OSV. Chỉ đầu ra tĩnh được chấp nhận mới được đưa lên Pages.

CI cài đặt các phiên bản Lumen và Prism đã phát hành từ tệp khóa của trang web, sau đó xác minh tài liệu dựa trên chính xác commit Omni được ghi trong `src/data/api-index.json`. Commit đó có thể bao gồm các API nền tảng mới hơn, nhưng phải có sẵn trên GitHub trước khi trang web được đẩy lên. Chỉ mục API sử dụng cùng bản sửa đổi đó cho các liên kết khai báo. Việc kiểm tra mã nguồn cục bộ thành công không đảm bảo rằng CI có thể tải được nó.

Hãy sử dụng quy trình Omnitron SDK thông thường cho bản kiểm tra phát triển và các phiên bản gói đã phát hành để phân phối. Một ứng viên SDK chưa xuất bản phải được đánh giá chất lượng rõ ràng; một liên kết phụ thuộc cục bộ không phải là bằng chứng cho một quá trình cài đặt từ kho đăng ký có thể tái tạo. Các ví dụ trực tiếp phải hoạt động với trình kết xuất đã khóa.

Xem [đóng góp](../community/contributing.md) để biết quy trình dự án và [khả năng tương thích](../reference/compatibility.md) để biết các phiên bản được hỗ trợ.


## Xem thêm {#see-also}

- [Kiến trúc Lumen](./architecture.md)
- [Trình diễn thực tế](./showcase.md)
- [So sánh kỹ thuật](./comparison.md)
- [Soạn thảo tài liệu](./authoring.md)
