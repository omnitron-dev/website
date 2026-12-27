---
id: "vi/lumen/architecture"
slug: "/vi/docs/lumen/architecture"
title: "Kiến trúc Lumen"
description: "Theo dõi một tài liệu qua các bước phân tích cú pháp, chiếu lọc quyền truy cập, kết xuất tĩnh, tìm kiếm cục bộ và kích hoạt trên trình duyệt."
locale: "vi"
canonicalId: "lumen/architecture"
canonicalSha256: "a946690f0ea2f68a"
---

# Kiến trúc Lumen {#lumen-architecture}

Lumen tách biệt ngữ nghĩa của tài liệu, quá trình xuất bản và hành vi trên trình duyệt. Trình biên dịch tạo ra một cây có định kiểu; tập tài liệu (corpus) gán định danh tài liệu và phân giải các tham chiếu; bộ xuất bản tạo ra các tạo phẩm (artifact) cho một nhóm đối tượng người đọc được chọn. Các thành phần React đáng tin cậy sau đó giúp những vùng được chọn trở nên tương tác được. Sự tách biệt này cho phép cùng một tài liệu cung cấp dữ liệu cho trang web, ứng dụng khách Markdown, chỉ mục tìm kiếm hoặc tệp PDF mà không xem mã nguồn tài liệu như một module ứng dụng.

## Khám phá đường ống xử lý {#explore-the-pipeline}

Chọn một giai đoạn trong ví dụ Prism đang hoạt động này. Các bảng điều khiển phân tích cú pháp, phân giải liên kết, kiểm chứng, chiếu lọc và xuất bản hiển thị kết quả thu thập được từ các API Lumen đã cài đặt cho một tập tài liệu giả lập nhỏ. Giai đoạn **Kích hoạt (Activate)** chứa một thao tác cập nhật trạng thái React thực tế. Bản thân việc chọn giai đoạn không dựng lại trang web hay khởi động dịch vụ nào.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="vi" />

Giai đoạn **Kiểm chứng (Verify)** so sánh một liên kết hợp lệ với một đích bị thiếu; **Chiếu lọc (Project)** cho thấy lý do việc loại bỏ nội dung bị hạn chế trước khi xuất bản khác với việc ẩn nó trên trình duyệt. **Kết xuất (Render)** cho phép bạn kiểm tra HTML, Markdown, bản ghi tìm kiếm và chỉ mục cho tác nhân (agent index). Bảng điều khiển mã nguồn hiển thị thành phần ví dụ được dùng tại đây.

## Theo dõi một tài liệu {#follow-a-document}

| Giai đoạn | Đầu vào | Đầu ra | Nơi thực thi |
| --- | --- | --- | --- |
| Phân tích (Parse) | Markdown/PDX và frontmatter | `LumenDocumentAst`, vị trí và thông tin chẩn đoán | Quy trình build; các API phân tích cũng có thể dùng độc lập |
| Tổ hợp (Assemble) | Các tài liệu đã phân tích và cấu hình định tuyến | `CorpusGraph` với ID, tuyến (route), neo (anchor) và các quan hệ đã khai báo | Quy trình build |
| Kiểm chứng (Verify) | Đồ thị, cây tài liệu và các cổng kiểm tra được chọn | Các kết quả định danh kèm lỗi hoặc cảnh báo | CLI hoặc tích hợp riêng của bạn |
| Chiếu lọc (Project) | Tập tài liệu kèm vai trò người đọc | Các tài liệu và phân đoạn được phép, cùng siêu dữ liệu suy dẫn | Trước khi kết xuất công khai, lập chỉ mục và xuất dữ liệu |
| Xuất bản (Publish) | Các tài liệu đã chiếu lọc, bố cục tin cậy và sổ đăng ký island | HTML, tài nguyên đã đóng gói, tệp Pagefind, bản sao Markdown và bản xuất cho tác nhân | Quy trình build |
| Kích hoạt (Activate) | HTML đã xuất bản, bộ mô tả island và sổ đăng ký phía máy khách | Các thành phần tương tác bên dưới `LumenShell` | Trình duyệt của người đọc |

Các giai đoạn mô tả trách nhiệm, không phải lời hứa rằng mọi lệnh đều chạy mọi cổng kiểm tra. [Bảng kiểm chứng](#what-checks-prove) giải thích sự khác biệt đó. Việc kích hoạt trên trình duyệt không phân tích lại toàn bộ tập tài liệu nguồn và cũng không khởi động dịch vụ Titan.

## Tài liệu là dữ liệu; thành phần là mã tin cậy {#a-document-is-data-a-component-is-trusted-code}

Điểm vào công khai `@omnitron-dev/lumen-ast` xuất ra `parseDocument`, `parseDocumentSync`, các nút có định kiểu và các phép biến đổi. Trình phân tích chấp nhận Markdown, các directive được hỗ trợ và các widget PDX nguyên văn. Nó không thực thi các lệnh import MDX, biểu thức JavaScript tùy ý hay biểu thức trình xử lý sự kiện từ văn bản tài liệu.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Một widget gọi tên một thành phần trong sổ đăng ký tin cậy của trang web và truyền dữ liệu có thể tuần tự hóa. Quy trình build cần thành phần đó để tạo ra bản xem trước ban đầu hữu ích; trình duyệt cần bản đăng ký tương ứng để gắn hành vi. Việc thiếu bản đăng ký là một lỗi tích hợp, chứ không phải một thành phần mới được suy diễn từ tên của nó.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` là lớp bọc của trang web này quanh `ComponentExample` của Prism; đây không phải thẻ Lumen tích hợp sẵn có trong mọi dự án. Mã nguồn và bản xem trước của nó đến từ cùng một module ví dụ. Xem [tài liệu biên soạn](./authoring.md) để biết chi tiết về đăng ký và hiển thị mã nguồn.

## Đồ thị kết nối các tài liệu {#the-graph-connects-documents}

`CorpusGraph` lưu trữ ID tài liệu, đường dẫn nguồn, tuyến đầu ra, neo tiêu đề (heading anchor), các đối tượng toán học và các mối quan hệ. Liên kết có thể được phân giải thông qua đồ thị thay vì chỉ dựa vào tên tệp. Các cạnh phụ thuộc tường minh tham gia vào việc sắp xếp thứ tự phụ thuộc; các liên kết điều hướng thông thường có thể tạo thành chu trình.

`lumen types --outDir generated` xuất bản các kiểu hợp (union) của ID tài liệu công khai, tuyến và ID đối tượng toán học. Các ứng dụng có thể dùng những khai báo này ở nơi cần kiểm tra định danh tại thời điểm biên dịch. Điều này không tự động kiểm kiểu cho mọi liên kết Markdown hay mọi chuỗi tùy ý trong mã ứng dụng.

## Những gì các bước kiểm tra chứng minh {#what-checks-prove}

| Bước kiểm tra | Bằng chứng được thực thi | Giới hạn |
| --- | --- | --- |
| Phân tích cú pháp và tổ hợp tuyến | Chẩn đoán cú pháp; từ chối các ID/tuyến trùng lặp và tuyến không hợp lệ | Một tài liệu hợp lệ về cú pháp vẫn có thể chứa nhận định sai |
| `linksGate` và `anchorsGate` | Các đích nội bộ và đoạn neo (fragment) được phân giải trong tập tài liệu | URL bên ngoài và hành vi HTTP sau triển khai cần các kiểm tra riêng |
| `codeDefaultsGate` | Các giá trị mặc định được tài liệu hóa được chọn sẽ được đối chiếu với các khai báo TypeScript được hỗ trợ, bao gồm các tệp nguồn được tham chiếu tường minh | Không thể suy diễn mọi giá trị mặc định khi chạy hoặc mọi nhánh cấu hình |
| `undocumentedExportsGate` | Các ký hiệu đã khai báo và các export nguồn được chọn được đối khớp với bằng chứng trong tài liệu | Việc nhắc tới một ký hiệu không chứng minh được mức độ bao phủ hành vi |
| `codeExamplesGate` | Các khối mã cấp cao nhất bị rỗng sẽ bị từ chối | Không biên dịch hoặc thực thi các ví dụ |
| `mathKernelGate` | Tính toàn vẹn phụ thuộc/tham chiếu toán học, kiểm tra chu trình và chẩn đoán bản dịch lỗi thời | Không phải trình hỗ trợ chứng minh hay trình xác minh định lý |
| Một khối `typescript twoslash` | Phân tích của dịch vụ ngôn ngữ TypeScript trên khối mã đó cùng các thư viện chuẩn đi kèm | Không thực thi ví dụ hoặc phân giải các phụ thuộc workspace của trang web này |

`lumen check` chạy bộ cổng kiểm tra tích hợp sẵn và các cổng tùy chỉnh đã cấu hình; `--gates` chọn một tập con. `lumen build` thực hiện các kiểm tra phân tích/định tuyến, kiểm tra liên kết/neo đã cấu hình và các cổng tùy chỉnh. Nó không ngầm chạy toàn bộ bộ kiểm tra `check`. Hãy cấu hình các liên kết và neo bị hỏng ở mức `throw` khi quá trình xuất bản bắt buộc phải dừng trước những lỗi đó.

Kho lưu trữ này bổ sung các bước kiểm tra mã nguồn, lệnh import, tuyến và trình duyệt để bảo chứng cho các cam kết của chính nó. Những tập lệnh đó thuộc phần tích hợp của trang web này, không phải năng lực mặc định mà một dự án Lumen mới tự động kế thừa. Một lỗi thất bại cần chỉ rõ bằng chứng của nó: lỗi phân tích cú pháp, neo chưa được phân giải, import không hợp lệ, thành phần điều khiển không thể truy cập hoặc nội dung văn bản không chính xác.

## Một bản chiếu công khai, nhiều đầu ra {#one-public-projection-several-outputs}

Nhóm người đọc mặc định là ẩn danh. `projectDocumentAst`, `projectCorpusDocument` và `projectCorpus` áp dụng các quy tắc truy cập trước khi suy dẫn các đầu ra công khai. Cây sau khi chiếu lọc cung cấp nội dung cho HTML, văn bản tìm kiếm, bản sao Markdown và bản xuất cho tác nhân. Dữ liệu điều hướng và bố cục công khai phải sử dụng cùng một tập tài liệu đã được chiếu lọc.

Một tạo phẩm tĩnh không có bước kiểm tra danh tính tại thời điểm yêu cầu. Bất kỳ ai nhận được bản dựng có đặc quyền đều có thể đọc các tệp của nó, bao gồm các phân mảnh tìm kiếm (search shard) và bản xuất Markdown. Hãy giữ các tạo phẩm công khai và đặc quyền trong những ranh giới xuất bản tách biệt và kiểm tra tất cả các định dạng đầu ra. Việc ẩn một mục điều hướng không phải là một chính sách truy cập.

Pagefind tạo một chỉ mục cục bộ trong quá trình build. Trình duyệt tải các module và phân mảnh đã xuất bản từ máy chủ lưu trữ của trang web; các truy vấn thông thường không cần dịch vụ tìm kiếm SaaS hay điểm cuối Titan. Nhật ký lưu trữ, các island tùy chỉnh, công cụ phân tích và các nhà cung cấp tìm kiếm bổ sung vẫn là những quyết định riêng về quyền riêng tư. Từ Lumen 0.4.13, Pagefind lập chỉ mục từng tài liệu theo ngôn ngữ chuẩn (canonical locale) của nó, chỉ dùng giá trị mặc định đã cấu hình cho những tài liệu không có ngôn ngữ riêng. Hãy xác thực các chỉ mục ngôn ngữ được phát sinh khi xuất bản một trang web đa ngôn ngữ.

Đối với một tài liệu hướng dẫn được lưu trữ tại `/manual/`, hãy trỏ một `LumenSearchDialog` tùy chỉnh tới `/manual/pagefind/pagefind.js`. Lumen 0.4.13 lưu các tuyến tương đối với chỉ mục và để Pagefind tự phân giải tiền tố triển khai. Các mục `buildSearchIndex` công khai của nó bao gồm đường dẫn đầy đủ của trang web và tuân thủ `trailingSlash`.

## HTML tĩnh và kích hoạt React có chọn lọc {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` xuất ra `LumenShell`, các thành phần nguyên thủy của runtime island, cùng các thành phần điều hướng và tìm kiếm. Các island dùng chung ngữ cảnh React provider của shell. Các kích hoạt `load`, `idle`, `visible` hoặc `interaction` của chúng kiểm soát thời điểm kích hoạt. Runtime giữ nguyên bản xem trước từ máy chủ cho đến khi phần thay thế được commit; HTML nguồn vẫn khả dụng trong khi mã trì hoãn đang được tải.

Sổ tay này cung cấp một ứng dụng khách dùng chung toàn trang cho phần đầu trang, tìm kiếm và các ví dụ. Đối với các dự án sử dụng bố cục và ứng dụng khách mặc định, Lumen 0.4.13 tải ứng dụng khách trên các trang có tab tài liệu, sơ đồ hoặc widget. Một tài liệu hướng dẫn chỉ dùng nhóm `:::tabs` sẽ có điều hướng bằng bàn phím, còn các trang Markdown thuần trong cùng bản dựng không cần tập lệnh phía máy khách nào. Tất cả các bảng điều khiển vẫn đọc được trước khi kích hoạt.

Một island không phải là hộp cát bảo mật (security sandbox). Mã thành phần tin cậy của nó có đầy đủ các khả năng thông thường của ứng dụng phía máy khách của bạn. Môi trường thực thi QuickJS cô lập là một cơ chế riêng với ranh giới khác biệt. Không sử dụng cơ chế tải trì hoãn của island như một biện pháp hạn chế truy cập.

Mermaid cũng là một khối lượng công việc riêng biệt trên trình duyệt: engine thực sự của nó chuyển đổi mã nguồn sơ đồ thành SVG sau khi kích hoạt. Khi không có JavaScript, người đọc vẫn giữ được phần mã nguồn dự phòng. Tô sáng cú pháp, phân tích Twoslash được yêu cầu tường minh và sắp chữ HTML bằng KaTeX có thể diễn ra trong quá trình build. Những thao tác này có chi phí khác nhau và không nên bị gộp chung thành nhận định rằng mọi tính năng đều hoàn toàn tĩnh.

### Kết xuất một tập tài liệu lớn {#rendering-a-large-corpus}

Từ Lumen 0.4.13, trình kết xuất xử lý mặc định bốn tài liệu cùng lúc. Đặt `renderConcurrency` trong `lumen.config.ts` để chọn một số nguyên dương khác. Giới hạn thời gian 30 giây của một trang bắt đầu khi quá trình kết xuất trang đó khởi chạy. Nếu một trang thất bại, Lumen hủy các tác vụ kết xuất đang chạy và giữ nguyên thế hệ đã xuất bản trước đó. Các tuyến và mục trong manifest tuân theo thứ tự tập tài liệu ngay cả khi một trang sau hoàn thành trước. Ở phiên bản 0.4.15, trình kết xuất nhường luồng giữa các trang để các bản xem trước React đang tạm hoãn (suspended) có thể tải xong trong quá trình build song song.
[Trình kết xuất tĩnh](https://github.com/omnitron-dev/omni/blob/v0.4.15/packages/lumen/src/ssg/ssg-engine.ts)

## Các định dạng và điểm vào runtime {#formats-and-runtime-entry-points}

| Nhu cầu | Điểm vào công khai hoặc lệnh | Ranh giới tích hợp |
| --- | --- | --- |
| Phân tích cú pháp hoặc biến đổi tài liệu | `@omnitron-dev/lumen-ast` | Cây có định kiểu và các phép biến đổi đầu ra |
| Tô sáng cú pháp hoặc sơ đồ trên trình duyệt | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Nạp đúng tính năng cụ thể cho trình duyệt; tránh import rộng hướng máy chủ |
| Dự án tĩnh | `@omnitron-dev/lumen`, `lumen check/build/serve` | Cấu hình build, tập tài liệu, bố cục và triển khai |
| UI dùng chung và island | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Đăng ký thành phần và hành vi phía máy khách một cách tường minh |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst ngoại tuyến chỉ chạy trên Node; các phân đoạn giấy và phông chữ được chọn |
| Truy cập tác nhân cục bộ | `lumen mcp --stdio` | Chiếu lọc tập tài liệu cục bộ ẩn danh; hợp đồng MCP chỉ chạy trên Node |
| Tài liệu trực tiếp có xác thực | `@omnitron-dev/titan-lumen` | Ứng dụng chủ, danh tính Netron đã được tiếp nhận, lưu trữ bền vững và chính sách |

Xuất PDF sử dụng trình biên dịch Typst thực thụ với các phông chữ đóng gói sẵn và nguồn dữ liệu trong bộ nhớ. Nó không tra cứu sổ đăng ký gói (package registry) hay phông chữ trên máy chủ. Các công thức toán học không được hỗ trợ hoặc ký tự thiếu glyph sẽ báo lỗi; sơ đồ giữ nguyên mã nguồn trong đầu ra này. Đây là một bản xuất tài liệu, không phải ảnh chụp màn hình bố cục React của trang web.

Titan-Lumen cung cấp `LumenService`, hàm tạo module của nó, bộ lọc truy cập, chỉnh sửa trực tiếp nhận biết phiên bản (revision-aware) và `LumenMcpAdapter`. Các vai trò đến từ lời gọi Netron đã được tiếp nhận. Bộ điều hợp HTTP MCP ủy quyền qua trình xử lý Netron hiện có của ứng dụng chủ; nó không thiết lập một tầng xác thực hay trình lắng nghe khác. Tìm kiếm tệp cục bộ tách biệt với tìm kiếm Pagefind tĩnh. Một cơ sở tri thức (knowledge base) tùy chọn được cấu hình sẽ bổ sung thêm một phụ thuộc truy xuất nữa. Tìm kiếm máy chủ hiện tại chấp nhận tùy chọn `locale` nhưng chưa áp dụng nó cho cả hai nguồn; không sử dụng tùy chọn đó như một bộ lọc ngôn ngữ bắt buộc. Để khắc phục điều này cần một hợp đồng lọc dùng chung được áp dụng trước khi giới hạn số kết quả, bao gồm cả truy xuất cơ sở tri thức.

## Tái hiện quy trình minh họa {#reproduce-the-walkthrough}

Trong kho lưu trữ trang web này, tác vụ Xec tại `.xec/tasks/lumen-example.js` xây dựng một tập tài liệu tạm gồm hai tài liệu bằng cách sử dụng các export công khai của gói. Tác vụ này chạy bộ phân tích cú pháp, đồ thị, cổng kiểm tra liên kết/neo, phép chiếu theo đối tượng người đọc, các bộ tuần tự hóa và trình tạo Pagefind thực tế, sau đó lưu lại kết quả vào `src/data/lumen-pipeline.json`.

Từ thư mục gốc của kho lưu trữ trang web sau khi cài đặt các gói phụ thuộc cố định:

```bash
pnpm exec xec run check-lumen-example
```

Bước kiểm tra này đối chiếu kết quả đã lưu với SDK đã cài đặt, bao gồm cả một liên kết cố ý bị hỏng và việc loại bỏ ghi chú nội bộ của nhóm trong ví dụ khỏi đầu ra công khai. Lệnh `pnpm build` thông thường đã bao gồm bước kiểm tra này. Hãy dùng `pnpm exec xec run update-lumen-example` để tạo lại dữ liệu mẫu phục vụ việc rà soát. Đây là bước kiểm tra minh họa của trang web, không phải một lệnh tích hợp bổ sung của Lumen. Toàn bộ trang tĩnh vẫn cần được build và kiểm chứng riêng trên trình duyệt.

## Xem xét phần triển khai {#review-the-implementation}

Các ranh giới mã nguồn chính gồm `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` và `packages/titan-lumen/src`. Các tệp kê khai gói xác định những điểm truy cập nào là công khai. Hãy đọc mã triển khai và các bài kiểm thử cho hành vi mà bạn phụ thuộc vào; tên kiểu được export và các báo cáo kiểm toán lịch sử tự thân chúng không khẳng định hành vi đó.

## Xem thêm {#see-also}

- [Trường hợp sử dụng và trách nhiệm triển khai](./use-cases.md)
- [So sánh kỹ thuật](./comparison.md)
- [Trình diễn hoạt động](./showcase.md)
- [Các lệnh biên soạn và xuất bản](./authoring.md)
- [Cách triển khai trang web này](./this-site.md)
