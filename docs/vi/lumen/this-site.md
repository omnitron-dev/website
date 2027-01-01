---
id: "vi/lumen/this-site"
slug: "/vi/docs/lumen/this-site"
title: "Cách tài liệu hướng dẫn này được xây dựng"
description: "Xem cách omnitron.dev biên dịch, xác minh và xuất bản các trang, tìm kiếm cục bộ và các bản xuất Markdown."
locale: "vi"
canonicalId: "lumen/this-site"
canonicalSha256: "b9932b08d224ddab"
---

# Cách tài liệu hướng dẫn này được xây dựng {#how-this-manual-is-built}

Kho lưu trữ này sử dụng CLI thông thường của Lumen. Bố cục của nó dùng các thành phần điều hướng của Lumen và hệ thống nhận diện Prism dùng chung bởi Omnitron Console.

## Quy trình build {#the-build-path}

1. Tác vụ `build` gốc của Xec chạy Lumen, sau đó xác minh các route đã xuất ra. `lumen.config.ts` khai báo các thư mục tài liệu và trang, bố cục SSR, registry island dùng chung và client entry.
2. Lumen phân tích cú pháp tập tài liệu (corpus), phân giải các route công khai và kiểm tra các liên kết nội bộ cũng như các anchor.
3. Phép chiếu đối tượng công khai (public audience projection) cung cấp HTML, dữ liệu tìm kiếm và các bản xuất Markdown.
4. Các ví dụ React đã đăng ký được render cùng ngữ cảnh trang trong quá trình build, bao gồm cả các module tải lười (lazy module). Vite đóng gói client entry đã khai báo; `LumenShell` giữ nguyên bản xem trước tĩnh hiển thị cho đến khi phần thay thế tương tác được commit.
5. Thế hệ (generation) đã hoàn tất sẽ thay thế đầu ra trước đó sau khi toàn bộ danh mục (inventory) của nó được ghi xong. Nếu bước kiểm tra nội dung thất bại, thế hệ trước đó sẽ được giữ lại.

Không cần RPC ứng dụng nào để đọc hoặc tìm kiếm tài liệu hướng dẫn tĩnh này.

Các lệnh build, check, preview, development và xuất tập tài liệu đều tải cùng một đồ thị dự án thực thi (executable project graph), bao gồm `import.meta.glob` và các lệnh import mã nguồn thô. Các tích hợp lập trình sử dụng `withLumenProject(root, async ({ config, build }) => { ... })` và hoàn tất công việc trước khi callback đó trả về.

Vite biên dịch cấu hình đáng tin cậy, bố cục và trình render cùng nhau. Các thành phần cục bộ và các gói được import dùng chung các React peer của dự án. Lumen giữ các module server đã biên dịch trong bộ nhớ trong suốt quá trình build và khởi động preview, bao gồm cả các lệnh lazy import. Điều này giúp tiết kiệm một lần ghi đĩa cho mỗi JavaScript chunk. Các tệp đã xuất bản, danh mục và snapshot xem trước vẫn cần dung lượng đĩa.

Tài nguyên trình duyệt đi vào qua `clientEntry`, `stylesheets` hoặc `publicDir`. CSS được import bởi bố cục server hoặc các ví dụ đã đăng ký, bao gồm các phông chữ và hình ảnh tương đối của nó, sẽ đi vào cùng một thế hệ đầu ra đã được xác minh. Trình biên dịch bảo toàn ranh giới các lazy module, do đó một thành phần trình duyệt bị trì hoãn (deferred) sẽ không bị đánh giá khi đang build một bản xem trước tĩnh không liên quan. Các lệnh import URL tài nguyên bằng JavaScript phía server yêu cầu tài nguyên nội tuyến (inline asset) hoặc URL công khai rõ ràng; các tệp xuất ra bị xung đột sẽ làm thất bại quá trình build.

### Tải trước phông chữ mà trình duyệt sẽ dùng {#client-asset-url}

Giả sử một stylesheet phía client tham chiếu đến `./book.woff2` và tệp đó nằm cạnh module bố cục của bạn. Quá trình build phía client có thể đổi tên tệp bằng một mã băm nội dung (content hash). Trong bố cục server, hãy hỏi `clientAssetUrl` để lấy URL đã xuất ra nhằm đảm bảo thẻ preload và stylesheet yêu cầu cùng một tệp.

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

Thao tác tra cứu này không tạo ra tệp mới nào. URL đã bao gồm sẵn tiền tố triển khai (deployment prefix). Bỏ qua preload nếu tệp nhị phân đã được nội tuyến, mã nguồn ánh xạ tới nhiều đầu ra, tệp bị thiếu hoặc client không có metadata build. Trong bảng mạng (network panel) của trình duyệt, hãy lọc theo `woff2` và xác minh rằng preload và CSS dùng chung một yêu cầu trong lần truy cập đầu tiên (cold visit).

Đối với các stylesheet phía server và client giống hệt nhau trong cùng một thư mục tài nguyên, Lumen có thể tái sử dụng một URL ở cả hai vị trí. Việc giữ cả hai liên kết giúp bảo toàn thứ tự cascade. Các thư mục khác nhau có thể phân giải URL tương đối theo cách khác nhau, vì vậy những tài nguyên đó được giữ riêng biệt.

Lumen cũng thu thập [trình khởi tạo theme](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) và [định vị thanh bên](../frontend/prism/components.md#sidebar-position) của Prism trong khi render trang. Không thành phần nào cần đến một script trang web thứ hai.

### Thay thế một thế hệ hoàn chỉnh {#replace-generation}

Quá trình xuất bản lưu lại một nhật ký khôi phục nhỏ trước khi di chuyển đầu ra trước đó. Sau khi bị gián đoạn, lần build hoặc serve tiếp theo sẽ xác minh quyền sở hữu và mã băm tệp trước khi giữ lại thế hệ mới hoàn chỉnh hoặc khôi phục thế hệ trước đó hoàn chỉnh. `lumen serve` giữ một snapshot đã xác minh cho đến khi tắt; hãy khởi động lại nó để xem trước bản build mới hơn. Không trỏ một máy chủ phát triển khác vào đầu ra có thể thay đổi trong khi đang build lại. Đây là cơ chế thay thế thư mục có thể khôi phục trên hệ thống tệp cục bộ của macOS hoặc Linux, với một khoảng hở đổi tên ngắn; việc xuất bản trên Windows không được hỗ trợ.

## Những gì có tính tương tác {#what-is-interactive}

- Phần đầu trang (header) mở hộp thoại tìm kiếm cục bộ của Lumen.
- Các ví dụ Prism thông thường bao gồm sẵn bản xem trước ban đầu và mã nguồn trong HTML tĩnh. Các điều khiển của chúng được kích hoạt khi các handler sẵn sàng. Các ví dụ tức thì (immediate example) cho phép quá trình tải bất đồng bộ chạm tới ranh giới ngoài cùng của Lumen, nơi giữ nguyên toàn bộ bản xem trước tĩnh; chúng không thay thế nó bằng một placeholder đang tải. Các ví dụ yêu cầu thư viện chỉ chạy trên trình duyệt sẽ chủ động hiển thị nút **Load example**, thay vì âm thầm thất bại trong quá trình build.
- [Trình khám phá kiến trúc Lumen](./architecture.md#explore-the-pipeline) hiển thị các đầu ra trình biên dịch/tập tài liệu có thể tái lập và một tương tác React cục bộ thực tế, sử dụng cùng registry ví dụ Prism.
- Chỉ mục API lọc các ký hiệu công khai được sinh ra theo gói, đường dẫn import và loại (kind).
- Hướng dẫn soạn thảo chạy mã JavaScript có thể chỉnh sửa bên trong một QuickJS worker có giới hạn và render sơ đồ Mermaid bằng engine thực tế của trình duyệt.
- Các chú thích kiểu (type annotation) và trình bày công thức toán học được tạo trong quá trình build và vẫn đọc được mà không cần JavaScript.
- Menu theme cung cấp các chế độ Light, Dark và System. Nó ghi nhớ chế độ đã chọn; System tự động theo dõi các thay đổi trong tùy chọn hệ điều hành. Các token màu dùng chung được áp dụng trước khi client mount, và PrismProvider quản lý việc cập nhật theme trực tiếp.
- Biểu tượng ở header mở ra khi di chuột hoặc focus bằng bàn phím và thu lại sau đó. Nó giữ nguyên trạng thái tĩnh khi người dùng bật chế độ giảm chuyển động (reduced motion).
- Danh mục API chỉ được tải về khi island của nó có mặt trên trang.
- Mục đang hoạt động (active section) theo sát tài liệu trên cả desktop và thiết bị di động. Breadcrumb liên kết tới các trang cha đã xuất bản. Trên màn hình hẹp, **On this page** mở ra các liên kết mục và bản xuất Markdown. Các trang không có mục con sẽ hiển thị **Page options**.
- Nút Previous và Next đi theo menu bên trái theo đúng thứ tự đọc. Khi một liên kết vượt qua ranh giới danh mục, dòng chỉ hướng sẽ nêu tên danh mục đích.
- Điều hướng và nội dung trang vẫn là các liên kết thông thường và HTML tĩnh. Các điều khiển theme và tìm kiếm được kích hoạt sau khi handler phía client của chúng sẵn sàng; tài liệu và điều hướng vẫn dùng được mà không cần JavaScript.

Danh mục API được tạo từ manifest của các gói công khai và các lệnh re-export của TypeScript. Nó kiểm tra xem mỗi điểm vào (entry point) có tài liệu hướng dẫn hay không; nó không chứng minh rằng mọi hành vi đều có một ví dụ hoàn chỉnh.

## Một trang cho cả con người và công cụ {#a-page-for-people-and-tools}

Các tab định dạng đọc tương tác và liên kết phản chiếu Markdown trực tiếp trong phần này yêu cầu Lumen 0.4.8 trở lên.

Hãy chọn một định dạng cho hướng dẫn soạn thảo. Cả ba liên kết đều là một phần của tài liệu tĩnh. Dùng các phím mũi tên để chuyển tab, hoặc Home và End để nhảy tới hai đầu.

:::tabs{label="Các định dạng đọc công khai"}
:::tab{label="HTML" value="html"}
Sử dụng [hướng dẫn soạn thảo](./authoring.md) để thử sơ đồ và playground.
:::
:::tab{label="Markdown" value="markdown"}
Đọc [hướng dẫn soạn thảo dưới dạng Markdown](/vi/docs/lumen/authoring.md) để tái sử dụng văn bản và mã nguồn của nó.
:::
:::tab{label="Chỉ mục agent" value="agents"}
Tìm các tài liệu công khai trong [chỉ mục agent](https://omnitron.dev/llms.txt).
:::
:::

Đoạn Markdown bên dưới tạo ra nhóm tab này. Thêm một `syncKey` dùng chung vào nhiều nhóm trên cùng một trang khi lựa chọn giống nhau cần đồng bộ theo người đọc. Gán cùng một `value` cho các lựa chọn tương ứng.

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

Quá trình di chuyển (migration) ghi lại danh mục route và anchor của trang đã build trước đó vào `migration/url-contract.json`. Bước xác thực đối chiếu đầu ra mới với hợp đồng đó và kiểm tra các liên kết nội bộ trong HTML được xuất ra, bao gồm cả các đích fragment. Các thay đổi nội dung phải giữ lại các anchor hữu ích từ bên ngoài hoặc cung cấp một chuyển hướng (redirect) đã được rà soát rõ ràng.

### Các gói bố cục, tìm kiếm và di chuyển {#layout-search-and-migration-packages}

Trang này kết hợp khung trang (page shell) và tìm kiếm cục bộ từ `@omnitron-dev/lumen-ui` và bảo toàn tính tương đương route với Docusaurus bằng `@omnitron-dev/lumen-migrate`:

| Điểm vào | Các export chính |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (bao gồm `translationMissing` và `sectionMissing` trên tất cả 8 danh mục tích hợp sẵn), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Chạy `@omnitron-dev/lumen-migrate` từ dòng lệnh để chuyển đổi một tập tài liệu Docusaurus hiện có và xác minh sự tương đương chính xác về route và anchor:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Hợp đồng di chuyển và các ranh giới an toàn (`@omnitron-dev/lumen-migrate`):**

- **Dàn dựng (staging) và quyền sở hữu đích:** `docusaurus` trước tiên chuyển đổi các tệp vào một thư mục riêng tư `.lumen-migrate-stage-*` và xác minh sự tương đương route/anchor trước khi chiếm quyền sở hữu độc quyền một `targetDir` **chưa tồn tại** (chế độ `mkdir` `0700`; các thư mục đã tồn tại — kể cả thư mục rỗng — và symlink đều bị từ chối, đồng thời thư mục cha phải tồn tại sẵn). Việc sao chép vào `targetDir` **không** phải là một thao tác hoán đổi thư mục nguyên tử (atomic): một lần sao chép thất bại sẽ giữ lại cả đường dẫn dàn dựng lẫn bất kỳ đích chưa hoàn chỉnh nào đã được tạo để người vận hành kiểm tra. Nguồn và đích phải là các đường dẫn vật lý tách biệt, không chồng lấn; nguồn luôn ở trạng thái chỉ đọc.
- **Phạm vi và giới hạn chuyển đổi:** Chọn `<sourceDir>/docs` khi thư mục này tồn tại (ngược lại chọn `<sourceDir>`), chuyển đổi các tệp `.md`/`.mdx`/`.pdx` sang `.pdx`, và sao chép các tài nguyên khác từng byte một. Việc phân tích cấu hình và thanh bên mang tính tĩnh nghiêm ngặt — các biểu thức JS/TS động sẽ báo lỗi rõ ràng, và các thành phần React tùy chỉnh, plugin, theme cũng như `package.json` không được chuyển đổi. Các ngưỡng tiếp nhận (`DOCUMENTATION_LIMITS`) giới hạn đầu vào ở mức `10,000` mục, `64` cấp thư mục, `16 MiB` mỗi tệp và tổng cộng `128 MiB`. `verify` thoát với mã `1` khi có bất kỳ sai lệch nào về route bị thiếu hoặc tương đương anchor. Các kiểu export chính bao gồm `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` và kiểu hợp nhất `SidebarItem` (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Cách các hướng dẫn tương tác hoạt động {#interactive-guides}

[Hướng dẫn từng bước về HTTP](../getting-started/quickstart.md#inside-the-call) sử dụng hai lời gọi được ghi lại từ SDK đã xuất bản. Cả hai đều đi tới cùng một dịch vụ Titan cục bộ. Chỉ có phiên bản do client yêu cầu thay đổi. Trang có thể hiển thị yêu cầu, phản hồi và các định danh khớp nhau mà không cần API trực tiếp.

[Trình tạo lệnh stack](../omnitron/cli.md#inspect-one-stack) định dạng các tên và tùy chọn chỉ đọc ngay trong trình duyệt. Lumen render một ví dụ trên server, sau đó kích hoạt các điều khiển khi bạn cuộn tới chúng. Bố cục sử dụng bảng màu Prism dùng chung, thanh điều hướng tiêu đề và các nút sao chép. Các style SSR phổ biến được gắn fingerprint một lần cho mỗi lần build. Các đoạn liệt kê mã thông thường bỏ qua các lớp bọc dòng phụ, trong khi các ví dụ có chú thích vẫn giữ lại chúng.

## Nguồn và phân phối {#source-and-distribution}

Trang web và framework nằm ở các kho lưu trữ riêng biệt. Người đọc có thể sử dụng HTML, Markdown và chỉ mục agent mà không cần tài khoản. Quá trình build Pages tải xuống các gói một cách ẩn danh từ [registry Omnitron](../getting-started/package-registry.md). Hệ thống xác minh các tệp lưu trữ của trình quản lý gói đối chiếu với tệp lockfile và kiểm tra các phiên bản gói đã khóa bằng OSV. Chỉ đầu ra tĩnh được chấp nhận mới được đưa lên Pages.

CI cài đặt các phiên bản Lumen và Prism đã phát hành từ lockfile của trang web, sau đó xác minh tài liệu dựa trên chính xác commit Omni được ghi trong `src/data/api-index.json`. Commit đó có thể bao gồm các API nền tảng mới hơn, nhưng phải sẵn có trên GitHub trước khi trang web được push lên. Chỉ mục API sử dụng cùng bản sửa đổi đó cho các liên kết khai báo. Việc kiểm tra mã nguồn cục bộ thành công không đảm bảo rằng CI có thể tải về được.

Hãy sử dụng quy trình làm việc SDK Omnitron thông thường cho bản checkout phát triển và các phiên bản gói đã phát hành cho việc phân phối. Một bản ứng viên SDK chưa phát hành phải được thẩm định tường minh; một liên kết phụ thuộc cục bộ không phải là bằng chứng cho một quá trình cài đặt từ registry có thể tái lập. Các ví dụ trực tiếp phải hoạt động với trình kết xuất đã khóa.

Xem [đóng góp](../community/contributing.md) để biết quy trình làm việc của dự án và [tính tương thích](../reference/compatibility.md) để biết các phiên bản được hỗ trợ.


## Xem thêm {#see-also}

- [Kiến trúc Lumen](./architecture.md)
- [Minh họa hoạt động](./showcase.md)
- [So sánh kỹ thuật](./comparison.md)
- [Soạn thảo tài liệu](./authoring.md)
