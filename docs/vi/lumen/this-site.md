---
id: "vi/lumen/this-site"
slug: "/vi/docs/lumen/this-site"
title: "Cách tài liệu hướng dẫn này được xây dựng"
description: "Tìm hiểu cách omnitron.dev build, kiểm chứng và xuất bản các trang, tính năng tìm kiếm cục bộ và bản xuất Markdown."
locale: "vi"
canonicalId: "lumen/this-site"
canonicalSha256: "49b182d3f56d0d06"
---

# Cách tài liệu hướng dẫn này được xây dựng {#how-this-manual-is-built}

Kho mã nguồn này sử dụng CLI thông thường của Lumen. Bố cục của trang dùng các thành phần điều hướng của Lumen và hệ nhận diện Prism dùng chung với Omnitron Console.

## Quy trình build {#the-build-path}

1. Tác vụ `build` gốc của Xec chạy Lumen, sau đó kiểm chứng các route được xuất ra. Tệp `lumen.config.ts` khai báo các thư mục tài liệu và trang, bố cục SSR, registry island dùng chung và client entry.
2. Lumen phân tích tập tài liệu, phân giải các route công khai và kiểm tra các liên kết nội bộ cùng các anchor.
3. Phép chiếu đối tượng người đọc công khai (public audience projection) cung cấp HTML, tìm kiếm và các bản xuất Markdown.
4. Các ví dụ React đã đăng ký được render cùng ngữ cảnh trang trong quá trình build, bao gồm cả các module lazy. Vite đóng gói client entry đã khai báo; `LumenShell` giữ nguyên bản xem trước tĩnh hiển thị cho đến khi phần thay thế tương tác được commit xong.
5. Thế hệ (generation) hoàn chỉnh sẽ thay thế đầu ra trước đó sau khi toàn bộ danh mục (inventory) của nó được ghi xuống. Nếu bước kiểm tra nội dung thất bại, thế hệ trước đó vẫn được giữ nguyên.

Không cần bất kỳ RPC ứng dụng nào để đọc hoặc tìm kiếm trong tài liệu hướng dẫn tĩnh này.

Các lệnh build, check, preview, development và corpus-export cùng nạp một đồ thị dự án thực thi giống nhau, bao gồm cả `import.meta.glob` và các lệnh import mã nguồn thô. Các tích hợp lập trình sử dụng `withLumenProject(root, async ({ config, build }) => { ... })` và hoàn tất công việc trước khi callback đó trả về.

Vite biên dịch cùng lúc cấu hình đáng tin cậy, bố cục và trình render. Các component cục bộ và các gói được import dùng chung các peer dependency React của dự án. Lumen giữ các module server đã biên dịch trong bộ nhớ suốt quá trình build và khởi động preview, bao gồm cả các lệnh lazy import. Điều này tiết kiệm một thao tác ghi cho mỗi chunk JavaScript. Các tệp được xuất bản, danh mục và bản snapshot xem trước vẫn cần dung lượng đĩa.

Tài nguyên trình duyệt đi vào qua `clientEntry`, `stylesheets` hoặc `publicDir`. CSS được import bởi bố cục phía server hoặc các ví dụ đã đăng ký, bao gồm cả các phông chữ và hình ảnh tương đối của nó, đều đi vào cùng một thế hệ đầu ra đã được kiểm chứng. Trình biên dịch bảo toàn ranh giới các module lazy, do đó một component trình duyệt trì hoãn (deferred) sẽ không bị thực thi khi đang build một bản xem trước tĩnh không liên quan. Các lệnh import URL tài nguyên trong JavaScript phía server yêu cầu tài sản nội tuyến (inline assets) hoặc URL công khai tường minh; các tệp xuất ra bị xung đột sẽ làm quá trình build thất bại.

### Tải trước phông chữ trình duyệt sẽ sử dụng {#client-asset-url}

Giả sử một stylesheet phía client tham chiếu đến `./book.woff2` và tệp đó nằm cạnh module bố cục của bạn. Quá trình build client có thể đổi tên tệp đó kèm theo mã hash nội dung. Trong bố cục phía server, hãy gọi `clientAssetUrl` để lấy URL được xuất ra sao cho thẻ preload và stylesheet yêu cầu cùng một tệp.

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

Thao tác tra cứu này không xuất thêm tệp mới nào. URL đã bao gồm sẵn tiền tố triển khai (deployment prefix). Hãy bỏ qua thẻ preload nếu tệp nhị phân đã được nội tuyến, mã nguồn ánh xạ tới nhiều đầu ra, tệp bị thiếu hoặc client không có metadata của bản build. Trong bảng điều khiển mạng (network panel) của trình duyệt, hãy lọc theo `woff2` và xác minh rằng thẻ preload và CSS dùng chung một request trong lần truy cập đầu tiên (cold visit).

Đối với các stylesheet phía server và phía client giống hệt nhau trong cùng một thư mục tài sản, Lumen có thể tái sử dụng một URL ở cả hai vị trí. Việc giữ cả hai thẻ liên kết giúp bảo toàn thứ tự xếp tầng CSS (cascade). Các thư mục khác nhau có thể phân giải URL tương đối khác nhau, vì vậy những tài nguyên đó được giữ tách biệt.

Lumen cũng thu thập [trình khởi tạo giao diện](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) và [định vị thanh bên](../frontend/prism/components.md#sidebar-position) của Prism trong khi render một trang. Cả hai đều không cần thêm một script thứ hai cho trang web.

### Thay thế trọn vẹn một thế hệ build {#replace-generation}

Quá trình xuất bản lưu lại một nhật ký khôi phục nhỏ trước khi di chuyển đầu ra trước đó. Sau khi bị gián đoạn, lần build hoặc serve tiếp theo sẽ kiểm chứng quyền sở hữu và mã hash của tệp trước khi giữ lại thế hệ mới hoàn chỉnh hoặc khôi phục thế hệ trước đó hoàn chỉnh. `lumen serve` giữ một bản snapshot đã kiểm chứng cho đến khi tắt; hãy khởi động lại lệnh này để xem trước một bản build mới hơn. Đừng trỏ một development server khác vào thư mục đầu ra có thể thay đổi trong khi đang build lại. Đây là cơ chế thay thế thư mục có thể khôi phục trên hệ thống tệp cục bộ macOS hoặc Linux, với một khoảng trống đổi tên rất ngắn; việc xuất bản trên Windows không được hỗ trợ.

## Những thành phần có tính tương tác {#what-is-interactive}

- Phần đầu trang (header) mở hộp thoại tìm kiếm cục bộ của Lumen.
- Các ví dụ Prism thông thường bao gồm sẵn bản xem trước ban đầu và mã nguồn trong HTML tĩnh. Các nút điều khiển của chúng được kích hoạt khi các handler sẵn sàng. Các ví dụ tức thì (immediate examples) cho phép quá trình tải bất đồng bộ chạm tới ranh giới ngoài của Lumen, nơi vẫn giữ nguyên toàn bộ bản xem trước tĩnh; chúng không thay thế nó bằng một khung giữ chỗ đang tải (loading placeholder). Các ví dụ yêu cầu thư viện chỉ chạy trên trình duyệt sẽ hiển thị rõ nút **Load example**, thay vì âm thầm thất bại trong lúc build.
- [Trình khám phá kiến trúc Lumen](./architecture.md#explore-the-pipeline) hiển thị các đầu ra của trình biên dịch/tập tài liệu có thể tái lập cùng một tương tác React cục bộ thực tế, sử dụng chính registry ví dụ Prism đó.
- Chỉ mục API lọc các ký hiệu (symbol) công khai đã sinh theo gói, đường dẫn import và loại (kind).
- Hướng dẫn biên soạn (authoring guide) chạy JavaScript có thể chỉnh sửa bên trong một worker QuickJS có giới hạn và render sơ đồ Mermaid bằng chính engine của trình duyệt.
- Các chú thích kiểu (type annotations) và công thức toán học được sinh ra trong quá trình build và vẫn đọc được bình thường mà không cần JavaScript.
- Menu giao diện cung cấp các chế độ Light, Dark và System. Nó ghi nhớ chế độ đã chọn; System tự động theo dõi các thay đổi tùy chọn của hệ điều hành. Các token màu dùng chung được áp dụng trước khi client mount, và PrismProvider đảm nhiệm việc cập nhật giao diện trực tiếp.
- Biểu trưng ở phần đầu trang mở ra khi di chuột hoặc điều hướng bàn phím (focus) và thu về sau đó. Nó đứng yên khi người dùng yêu cầu giảm chuyển động (reduced motion).
- Danh mục API chỉ được tải về khi island của nó hiện diện trên trang.
- Mục đang hoạt động (active section) theo dõi vị trí tài liệu trên cả máy tính và thiết bị di động. Breadcrumb liên kết tới các trang cha đã xuất bản. Trên màn hình hẹp, **On this page** mở các liên kết mục và bản xuất Markdown. Các trang không có mục con sẽ hiển thị **Page options**.
- Các nút Previous và Next đi theo menu bên trái theo thứ tự đọc. Khi một liên kết vượt qua ranh giới danh mục, dòng chỉ hướng sẽ nêu tên danh mục đích.
- Điều hướng và nội dung trang vẫn là các liên kết thông thường và HTML tĩnh. Các nút điều khiển giao diện và tìm kiếm được kích hoạt sau khi client handler của chúng sẵn sàng; tài liệu và điều hướng vẫn dùng được khi không có JavaScript.

Danh mục API được tạo từ manifest của các gói công khai và các lệnh re-export của TypeScript. Nó kiểm tra xem mỗi điểm vào (entry point) đã có hướng dẫn hay chưa; nó không chứng minh rằng mọi hành vi đều có một ví dụ hoàn chỉnh.

## Một trang dành cho cả con người và công cụ {#a-page-for-people-and-tools}

Các tab chuyển đổi định dạng đọc tương tác và các liên kết bản sao Markdown trực tiếp trong phần này yêu cầu Lumen 0.4.8 trở lên.

Chọn một định dạng cho hướng dẫn biên soạn. Cả ba liên kết đều là một phần của tài liệu tĩnh. Dùng các phím mũi tên để chuyển tab, hoặc Home và End để nhảy tới hai đầu.

:::tabs{label="Các định dạng đọc công khai"}
:::tab{label="HTML" value="html"}
Dùng [hướng dẫn biên soạn](./authoring.md) để thử nghiệm sơ đồ và playground.
:::
:::tab{label="Markdown" value="markdown"}
Đọc [hướng dẫn biên soạn dưới dạng Markdown](/vi/docs/lumen/authoring.md) để tái sử dụng văn bản và mã nguồn của nó.
:::
:::tab{label="Chỉ mục cho agent" value="agents"}
Tìm các tài liệu công khai trong [chỉ mục cho agent](https://omnitron.dev/llms.txt).
:::
:::

Đoạn Markdown bên dưới tạo ra nhóm tab này. Thêm một `syncKey` dùng chung vào nhiều nhóm trên cùng một trang khi lựa chọn giống nhau cần đồng bộ theo người đọc. Đặt cùng một `value` cho các lựa chọn tương ứng.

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

Quá trình di chuyển (migration) ghi lại danh mục route và anchor của trang đã build trước đó vào tệp `migration/url-contract.json`. Bước kiểm định sẽ so sánh đầu ra mới với hợp đồng đó và kiểm tra các liên kết nội bộ trong HTML được xuất ra, bao gồm cả các đích fragment. Những thay đổi nội dung phải giữ lại các anchor hữu ích từ bên ngoài hoặc cung cấp một lệnh chuyển hướng (redirect) tường minh đã được rà soát.

### Các gói bố cục, tìm kiếm và di chuyển dữ liệu {#layout-search-and-migration-packages}

Trang web này cấu thành khung trang (page shell) và tính năng tìm kiếm cục bộ từ `@omnitron-dev/lumen-ui`, đồng thời bảo toàn tính tương đương route của Docusaurus bằng `@omnitron-dev/lumen-migrate`:

| Điểm vào | Các export chính |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Chạy `@omnitron-dev/lumen-migrate` từ dòng lệnh để chuyển đổi một tập tài liệu Docusaurus hiện có và xác minh sự tương đương chính xác về route và anchor:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Hợp đồng di chuyển và các ranh giới an toàn (`@omnitron-dev/lumen-migrate`):**

- **Thư mục đệm (staging) và quyền sở hữu đích:** `docusaurus` trước tiên chuyển đổi các tệp vào một thư mục riêng tư `.lumen-migrate-stage-*` và xác minh sự tương đương route/anchor trước khi chiếm quyền sở hữu độc quyền một `targetDir` **chưa tồn tại** (`mkdir` mode `0700`; các thư mục đã tồn tại — kể cả thư mục rỗng — và symlink đều bị từ chối, còn thư mục cha phải tồn tại sẵn). Việc sao chép vào `targetDir` **không phải** là một thao tác hoán đổi thư mục nguyên tử (atomic directory swap): một bản sao chép thất bại sẽ giữ lại cả đường dẫn staging lẫn đích chưa hoàn chỉnh đã được tạo để người vận hành kiểm tra. Nguồn và đích phải là các đường dẫn vật lý tách biệt, không chồng lấn nhau; nguồn luôn được giữ ở chế độ chỉ đọc.
- **Phạm vi và giới hạn chuyển đổi:** Chọn `<sourceDir>/docs` khi tồn tại (nếu không thì chọn `<sourceDir>`), chuyển đổi các tệp `.md`/`.mdx`/`.pdx` sang `.pdx`, và sao chép các tài nguyên khác theo từng byte. Việc phân tích cấu hình và sidebar là hoàn toàn tĩnh — các biểu thức JS/TS động sẽ báo lỗi tường minh, còn các component React tùy chỉnh, plugin, theme và `package.json` sẽ không được chuyển đổi. Các giới hạn tiếp nhận (`DOCUMENTATION_LIMITS`) giới hạn đầu vào ở tối đa `10,000` mục, `64` cấp thư mục, `16 MiB` mỗi tệp và tổng cộng `128 MiB`. Lệnh `verify` thoát với mã lỗi `1` khi có bất kỳ route bị thiếu hoặc sai lệch tương đương anchor nào. Các kiểu được export chính bao gồm `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` và union `SidebarItem` (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Cách các hướng dẫn tương tác hoạt động {#interactive-guides}

[Bài hướng dẫn từng bước về HTTP](../getting-started/quickstart.md#inside-the-call) sử dụng hai lượt gọi đã được ghi lại từ SDK đã phát hành. Cả hai đều đi tới cùng một dịch vụ Titan cục bộ. Chỉ có phiên bản do client yêu cầu là thay đổi. Trang web có thể hiển thị request, phản hồi và các định danh tương ứng mà không cần một API đang chạy trực tiếp.

[Trình tạo lệnh stack](../omnitron/cli.md#inspect-one-stack) định dạng tên và các tùy chọn chỉ đọc ngay trong trình duyệt. Lumen render một ví dụ trên server, sau đó kích hoạt các nút điều khiển khi bạn cuộn tới chúng. Bố cục sử dụng bảng màu Prism dùng chung, điều hướng tiêu đề và các nút sao chép. Các style SSR phổ biến được tạo dấu vân tay (fingerprint) một lần cho mỗi bản build. Các khối mã thông thường lược bỏ các thẻ bọc dòng phụ trợ, trong khi các ví dụ có chú thích vẫn giữ nguyên chúng.

## Mã nguồn và phân phối {#source-and-distribution}

Trang web và framework nằm ở các repository riêng biệt. Người đọc có thể sử dụng HTML,
Markdown và chỉ mục agent mà không cần tài khoản. Quá trình build Pages tải xuống
các gói một cách ẩn danh từ [registry Omnitron](../getting-started/package-registry.md).
Quá trình này xác minh các gói lưu trữ của trình quản lý gói đối chiếu với lockfile của chúng và kiểm tra
các phiên bản gói đã khóa bằng OSV. Chỉ đầu ra tĩnh được chấp thuận mới được đưa lên Pages.

CI cài đặt các phiên bản
Lumen và Prism đã phát hành từ lockfile của trang web, sau đó xác minh tài liệu
đối chiếu với chính xác commit Omni được ghi trong `src/data/api-index.json`. Commit đó
có thể bao gồm các API nền tảng mới hơn, nhưng phải đã có sẵn trên GitHub trước khi
trang web được push. Chỉ mục API sử dụng cùng bản sửa đổi đó cho các liên kết
khai báo. Việc kiểm tra mã nguồn cục bộ thành công không chứng minh rằng CI có thể fetch được nó.

Sử dụng quy trình làm việc Omnitron SDK thông thường cho bản checkout phát triển và các
phiên bản gói đã phát hành cho việc phân phối. Một ứng viên SDK chưa được xuất bản phải được
kiểm định rõ ràng; liên kết phụ thuộc cục bộ không phải là bằng chứng cho khả năng cài đặt
lặp lại từ registry. Các ví dụ trực tiếp phải hoạt động với trình kết xuất đã khóa.

Xem [đóng góp](../community/contributing.md) để biết quy trình làm việc của dự án và [tính tương thích](../reference/compatibility.md) để biết các phiên bản được hỗ trợ.


## Xem thêm {#see-also}

- [Kiến trúc Lumen](./architecture.md)
- [Trình diễn hoạt động](./showcase.md)
- [So sánh kỹ thuật](./comparison.md)
- [Biên soạn tài liệu](./authoring.md)
