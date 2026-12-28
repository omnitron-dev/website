---
id: "vi/lumen/architecture"
slug: "/vi/docs/lumen/architecture"
title: "Kiến trúc Lumen"
description: "Theo dõi hành trình của một tài liệu qua quá trình phân tích cú pháp, phép chiếu quyền truy cập, kết xuất tĩnh, tìm kiếm cục bộ và kích hoạt trên trình duyệt."
locale: "vi"
canonicalId: "lumen/architecture"
canonicalSha256: "9532576dbf4c1d31"
---

# Kiến trúc Lumen {#lumen-architecture}

Lumen tách biệt ngữ nghĩa tài liệu, việc xuất bản và hành vi trên trình duyệt. Trình biên dịch tạo ra một cây có định kiểu; kho tài liệu (corpus) gán định danh cho tài liệu và phân giải các tham chiếu; bộ xuất bản tạo ra các sản phẩm (artifact) cho nhóm đối tượng người đọc được chọn. Sau đó, các component React đáng tin cậy sẽ giúp những vùng được chọn có khả năng tương tác. Sự tách biệt này cho phép cùng một tài liệu phục vụ cho trang web, ứng dụng khách Markdown, chỉ mục tìm kiếm hoặc tệp PDF mà không cần xem mã nguồn tài liệu như một module ứng dụng.

## Khám phá quy trình xử lý {#explore-the-pipeline}

Chọn một giai đoạn trong ví dụ Prism đang hoạt động này. Các bảng phân tích cú pháp, phân giải liên kết, kiểm chứng, phép chiếu và xuất bản hiển thị kết quả thu được từ các API Lumen đã cài đặt cho một kho tài liệu giả định nhỏ. Giai đoạn **Activate** chứa một bản cập nhật trạng thái React thực tế. Bản thân việc chọn giai đoạn không xây dựng lại trang web hay khởi động bất kỳ dịch vụ nào.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="vi" />

Giai đoạn **Verify** so sánh một liên kết hợp lệ với một đích bị thiếu; **Project** cho thấy lý do tại sao việc loại bỏ nội dung bị hạn chế trước khi xuất bản lại khác với việc ẩn nó trên trình duyệt. **Render** cho phép bạn kiểm tra HTML, Markdown, các bản ghi tìm kiếm và chỉ mục dành cho tác nhân (agent index). Bảng mã nguồn hiển thị component ví dụ được dùng tại đây.

## Theo dõi một tài liệu {#follow-a-document}

| Giai đoạn | Đầu vào | Đầu ra | Chạy trong |
| --- | --- | --- | --- |
| Parse (Phân tích cú pháp) | Markdown/PDX và frontmatter | `LumenDocumentAst`, vị trí và các chẩn đoán | Quá trình build; các API phân tích cú pháp cũng có thể dùng độc lập |
| Assemble (Lắp ghép) | Các tài liệu đã phân tích cú pháp và cấu hình tuyến đường (route) | `CorpusGraph` với ID, route, neo (anchor) và các mối quan hệ được khai báo | Quá trình build |
| Verify (Kiểm chứng) | Đồ thị, cây tài liệu và các cổng kiểm tra (gate) đã chọn | Các kết quả được đặt tên kèm lỗi hoặc cảnh báo | CLI hoặc tích hợp riêng của bạn |
| Project (Phép chiếu) | Kho tài liệu cùng vai trò của đối tượng người đọc | Các tài liệu và mục được phép truy cập, kèm siêu dữ liệu suy xuất | Trước khi kết xuất công khai, lập chỉ mục và xuất dữ liệu |
| Publish (Xuất bản) | Các tài liệu sau phép chiếu, bố cục đáng tin cậy và sổ đăng ký island | HTML, tài nguyên đã đóng gói, tệp Pagefind, bản sao Markdown và bản xuất cho tác nhân | Quá trình build |
| Activate (Kích hoạt) | HTML đã xuất bản, bộ mô tả island và sổ đăng ký phía client | Các component tương tác bên dưới `LumenShell` | Trình duyệt của người đọc |

Các giai đoạn mô tả trách nhiệm của từng bước, không phải cam kết rằng mọi lệnh đều chạy tất cả các cổng kiểm tra. [Bảng kiểm chứng](#what-checks-prove) sẽ giải thích sự khác biệt đó. Quá trình kích hoạt trên trình duyệt không phân tích cú pháp lại toàn bộ kho tài liệu nguồn và cũng không khởi động dịch vụ Titan.

## Tài liệu là dữ liệu; component là mã đáng tin cậy {#a-document-is-data-a-component-is-trusted-code}

Điểm truy cập công khai `@omnitron-dev/lumen-ast` xuất ra `parseDocument`, `parseDocumentSync`, các nút có định kiểu (typed node) và các phép biến đổi. Trình phân tích cú pháp chấp nhận Markdown, các chỉ thị (directive) được hỗ trợ và các widget PDX dạng hằng trực tiếp (literal). Nó không thực thi các câu lệnh import MDX, biểu thức JavaScript tùy ý hay biểu thức xử lý sự kiện từ văn bản tài liệu.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Một widget chỉ định tên của một component trong sổ đăng ký đáng tin cậy của trang web và truyền vào dữ liệu có thể tuần tự hóa (serializable). Quá trình build cần component đó để tạo bản xem trước ban đầu hữu ích; trình duyệt cần phần đăng ký tương ứng để gắn hành vi tương tác. Việc thiếu đăng ký là một lỗi tích hợp, chứ không phải một component mới được suy ra từ tên gọi của nó.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` là lớp bọc (wrapper) riêng của trang web này dành cho `ComponentExample` của Prism; đây không phải thẻ tích hợp sẵn của Lumen có mặt trong mọi dự án. Mã nguồn và bản xem trước của nó đến từ cùng một module ví dụ. Xem [hướng dẫn biên soạn](./authoring.md) để biết chi tiết về đăng ký và hiển thị mã nguồn.

## Đồ thị kết nối các tài liệu {#the-graph-connects-documents}

`CorpusGraph` lưu trữ ID tài liệu, đường dẫn nguồn, route đầu ra, neo tiêu đề (heading anchor), đối tượng toán học và các mối quan hệ. Các liên kết có thể được phân giải thông qua đồ thị thay vì chỉ dựa vào tên tệp. Các cạnh phụ thuộc tường minh tham gia vào việc sắp xếp thứ tự phụ thuộc; các liên kết điều hướng thông thường có thể tạo thành chu trình.

`lumen types --outDir generated` xuất ra các kiểu hợp (union) gồm ID tài liệu công khai, route và ID đối tượng toán học. Các ứng dụng có thể sử dụng các khai báo này ở những nơi cần kiểm tra định danh tại thời điểm biên dịch. Điều này không tự động định kiểu cho mọi liên kết Markdown hay mọi chuỗi tùy ý trong mã ứng dụng.

## Những gì các bước kiểm tra chứng minh {#what-checks-prove}

| Kiểm tra | Bằng chứng đã triển khai | Giới hạn |
| --- | --- | --- |
| Phân tích cú pháp và lắp ghép route | Chẩn đoán cú pháp; các ID/route trùng lặp và route không hợp lệ sẽ bị từ chối | Một tài liệu hợp lệ về mặt cú pháp vẫn có thể chứa nhận định sai |
| `linksGate` và `anchorsGate` | Các đích nội bộ và đoạn neo (fragment) phân giải được trong kho tài liệu | URL bên ngoài và hành vi HTTP khi triển khai cần các bước kiểm tra riêng |
| `codeDefaultsGate` | Các giá trị mặc định được ghi trong tài liệu đã chọn được so sánh với khai báo TypeScript được hỗ trợ, bao gồm các tệp nguồn được tham chiếu tường minh | Không thể suy ra mọi giá trị mặc định lúc chạy hoặc mọi nhánh cấu hình |
| `undocumentedExportsGate` | Các ký hiệu (symbol) được khai báo và các export nguồn được chọn được đối chiếu với bằng chứng trong tài liệu | Việc nhắc đến một ký hiệu không chứng minh được mức độ bao phủ về hành vi |
| `codeExamplesGate` | Các khối mã cấp cao nhất bị rỗng sẽ bị từ chối | Không biên dịch hay thực thi các ví dụ |
| `mathKernelGate` | Tính toàn vẹn phụ thuộc/tham chiếu toán học, kiểm tra chu trình và chẩn đoán bản dịch lỗi thời | Không phải công cụ hỗ trợ chứng minh (proof assistant) hay trình kiểm chứng định lý |
| Một khối mã `typescript twoslash` | Phân tích của dịch vụ ngôn ngữ TypeScript đối với khối mã đó cùng các thư viện chuẩn đi kèm | Không thực thi ví dụ hoặc phân giải các phần phụ thuộc workspace của trang web này |

`lumen check` chạy bộ cổng kiểm tra tích hợp sẵn cùng các cổng tùy chỉnh đã cấu hình; `--gates` chọn một tập con. `lumen build` thực hiện kiểm tra phân tích cú pháp/route, kiểm tra liên kết/neo đã cấu hình và các cổng tùy chỉnh. Nó không ngầm chạy toàn bộ bộ kiểm tra `check`. Hãy cấu hình các liên kết và neo bị hỏng ở mức `throw` khi quá trình xuất bản bắt buộc phải dừng lại nếu gặp các lỗi đó.

Kho lưu trữ này bổ sung các bước kiểm tra mã nguồn, câu lệnh import, route và trình duyệt để đảm bảo các cam kết riêng của nó. Các kịch bản kiểm tra đó thuộc phần tích hợp trang web, không phải các tính năng được kế thừa tự động bởi một dự án Lumen mới. Một lỗi thất bại cần chỉ rõ bằng chứng của nó: lỗi phân tích cú pháp, neo chưa được phân giải, import không hợp lệ, thành phần điều khiển không thể truy cập hoặc nội dung văn bản không chính xác.

## Một phép chiếu công khai, nhiều đầu ra {#one-public-projection-several-outputs}

Đối tượng người đọc mặc định là ẩn danh (anonymous). `projectDocumentAst`, `projectCorpusDocument` và `projectCorpus` áp dụng các quy tắc truy cập trước khi suy xuất các đầu ra công khai. Cây sau phép chiếu cung cấp nội dung cho HTML, văn bản tìm kiếm, bản sao Markdown và bản xuất cho tác nhân. Dữ liệu điều hướng công khai và bố cục phải sử dụng cùng một kho tài liệu sau phép chiếu đó.

Một sản phẩm tĩnh (static artifact) không có cơ chế kiểm tra danh tính tại thời điểm gửi yêu cầu. Bất kỳ ai nhận được bản build có đặc quyền đều có thể đọc các tệp của nó, bao gồm các phân mảnh tìm kiếm (search shard) và bản xuất Markdown. Hãy giữ các sản phẩm công khai và sản phẩm có đặc quyền trong các ranh giới xuất bản tách biệt và kiểm tra tất cả các định dạng đầu ra. Việc ẩn một mục điều hướng không phải là một chính sách kiểm soát truy cập.

Pagefind tạo một chỉ mục cục bộ trong quá trình build. Trình duyệt tải các module và phân mảnh đã xuất bản từ máy chủ của trang web; các truy vấn thông thường không cần dịch vụ tìm kiếm SaaS hay endpoint Titan. Nhật ký lưu trữ (hosting logs), các island tùy chỉnh, hệ thống phân tích và các nhà cung cấp tìm kiếm bổ sung vẫn là các quyết định riêng biệt về quyền riêng tư. Pagefind lập chỉ mục từng tài liệu theo ngôn ngữ chuẩn tắc (canonical locale) của nó (chỉ quay về mặc định đã cấu hình khi bị bỏ trống), xuất ra các chỉ mục tiêu đề theo từng locale (`lumen-titles.<tag>.<hash>.json`), và — khi hỗ trợ ICU tiếng Nhật phát hiện được các ranh giới không mơ hồ — xuất ra bảng phân tách từ tiếng Nhật đã xác minh (`lumen-segments.ja.<hash>.json`) được tải theo nhu cầu kèm xác minh mã băm (digest). Cả ứng dụng khách tìm kiếm dạng Worker và dạng nội tuyến (inline) đều sử dụng mã SHA-256 của `pagefind-entry.json` làm thẻ bộ nhớ đệm siêu dữ liệu (metadata cache tag), cho phép thời gian chờ rỗi 15 giây / tổng cộng 90 giây cho mỗi lần truyền tệp, và thực hiện một lần thử lại bỏ qua bộ nhớ đệm khi gặp lỗi mạng tạm thời hoặc lỗi 408/429/5xx; hãy triển khai đồng thời toàn bộ thư mục `pagefind/` và kiểm định tường minh các chỉ mục ngôn ngữ được xuất ra.

Đối với tài liệu hướng dẫn được lưu trữ tại `/manual/`, hãy trỏ một `LumenSearchDialog` tùy chỉnh tới `/manual/pagefind/pagefind.js`. Lumen 0.4.13 lưu trữ các route tương đối so với chỉ mục và để Pagefind tự phân giải tiền tố triển khai. Các mục `buildSearchIndex` công khai của nó bao gồm đường dẫn trang web đầy đủ và tuân thủ `trailingSlash`.

## HTML tĩnh và kích hoạt React có chọn lọc {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` xuất ra `LumenShell`, các thành phần cơ sở runtime cho island, cùng các component điều hướng và tìm kiếm. Các island chia sẻ ngữ cảnh React provider của shell. Các bộ kích hoạt (trigger) `load`, `idle`, `visible`, `interaction` hoặc `on<event>` tùy chỉnh kiểm soát thời điểm kích hoạt (các prop đi qua một ranh giới JSON nghiêm ngặt với giới hạn `MAX_ISLAND_PROPS_BYTES` = `256 KiB` và `64` cấp lồng nhau). Runtime bảo toàn bản xem trước từ máy chủ cho đến khi phần thay thế hoàn tất commit; HTML nguồn vẫn khả dụng trong khi mã trì hoãn được tải. Trong quá trình chuyển giao bản xem trước, `replacePreview` kiểm tra xem đích tiêu điểm (focus target) thay thế hoặc bất kỳ phần tử cha nào của nó có bị vô hiệu hóa, ẩn, bất hoạt (inert) hoặc có `aria-hidden="true"` hay không, và giữ nguyên tiêu điểm trên thành phần điều khiển xem trước khi phần thay thế bị ẩn khỏi công nghệ hỗ trợ (assistive technology).

Tài liệu hướng dẫn này cung cấp một client cho toàn trang phục vụ phần đầu trang, tìm kiếm và các ví dụ. Đối với các dự án sử dụng bố cục và client mặc định, Lumen chỉ tải client trên các trang chứa thẻ tab tài liệu, sơ đồ hoặc widget. Một tài liệu hướng dẫn mà thành phần điều khiển duy nhất là một nhóm `:::tabs` vẫn có điều hướng bằng bàn phím, và các trang Markdown thuần túy trong cùng bản build không cần mã script phía client. Tất cả các bảng đều đọc được trước khi kích hoạt. Trong quá trình hydrate tab, một bảng vốn đã giữ tiêu điểm bàn phím sẽ được ưu tiên hơn phân đoạn URL (URL fragment) và lan truyền giá trị của nó tới các nhóm `syncKey` khớp nhau, trong khi `LumenShell` hoãn việc thu gọn các bảng tab tĩnh cho đến khi mọi thao tác nhấn con trỏ đang diễn ra ở bất kỳ đâu trong tài liệu kết thúc để các liên kết bên dưới nhóm tab không bị dịch chuyển ngay dưới cú nhấp chuột.

Một island không phải là hộp cát bảo mật (security sandbox). Mã component đáng tin cậy của nó có các quyền hạn thông thường như ứng dụng phía client của bạn. Môi trường thực thi thử nghiệm QuickJS cô lập là một cơ chế thực thi riêng biệt với ranh giới khác. Không sử dụng việc tải trì hoãn của island làm biện pháp hạn chế quyền truy cập.

Mermaid cũng là một tác vụ xử lý riêng biệt trên trình duyệt: bộ máy thực tế của nó chuyển đổi mã nguồn sơ đồ thành SVG sau khi kích hoạt. Khi không có JavaScript, người đọc vẫn giữ được phần dự phòng là mã nguồn. Tô sáng cú pháp, phân tích Twoslash được yêu cầu tường minh và sắp chữ HTML bằng KaTeX có thể diễn ra trong quá trình build. Các thao tác này có chi phí khác nhau và không nên gộp chung vào một khẳng định rằng mọi tính năng đều là tĩnh.

### Kết xuất một kho tài liệu lớn {#rendering-a-large-corpus}

Từ Lumen 0.4.13, trình kết xuất mặc định xử lý đồng thời bốn tài liệu một lúc. Hãy thiết lập `renderConcurrency` trong `lumen.config.ts` để chọn một số nguyên dương khác. Thời hạn 30 giây của một trang bắt đầu khi quá trình kết xuất trang đó khởi chạy. Nếu một trang gặp lỗi, Lumen sẽ hủy các tác vụ kết xuất đang hoạt động và giữ lại thế hệ đã xuất bản trước đó. Các route và mục trong manifest tuân theo thứ tự của kho tài liệu ngay cả khi một trang phía sau hoàn thành trước. Trình kết xuất nhường luồng giữa các trang để các bản xem trước React đang tạm hoãn (suspended) có thể tải xong trong quá trình build song song. Đối với các bản build tĩnh sử dụng một định danh Prism bất biến duy nhất, `externalSsrStyles: true`, `cacheSsrThemes: true` (được hỗ trợ bởi `createPrismSsrThemeScope()` từ `@omnitron-dev/prism/core`), `singleClientStylesheet: true` và `compactCodeLines: true` giúp loại bỏ trùng lặp các CSS dùng chung và lớp bọc dòng (line wrapper) trên các trang. Khi `externalSsrStyles: true` được bật, bản build phía client giữ phần khởi tạo chuyển giao kiểu SSR cùng các câu lệnh import tĩnh của nó trong chunk ban đầu (`$initial`) để các kiểu được kết xuất từ máy chủ được tiếp nhận trước khi các bộ nhớ đệm dùng chung phía client khởi tạo, trong khi các ví dụ tương tác tải lười (lazy) vẫn tiếp tục được tách mã theo nhu cầu. Các bên sử dụng qua API lập trình sẽ bọc việc tải kho tài liệu, kiểm tra và kết xuất trong `withLumenProject(root, async ({ config, build }) => { ... })`. [Trình kết xuất tĩnh](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/lumen/src/ssg/ssg-engine.ts)

## Các định dạng và điểm vào runtime {#formats-and-runtime-entry-points}

| Nhu cầu | Điểm vào công khai hoặc lệnh | Ranh giới tích hợp |
| --- | --- | --- |
| Phân tích cú pháp hoặc chuyển đổi tài liệu | `@omnitron-dev/lumen-ast` | Cây cú pháp có kiểu dữ liệu và các phép biến đổi đầu ra |
| Tô sáng cú pháp hoặc sơ đồ trên trình duyệt | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Tải tính năng trình duyệt cụ thể; tránh import diện rộng hướng máy chủ |
| Dự án tĩnh | `@omnitron-dev/lumen`, `lumen check/build/serve` | Cấu hình build, kho ngữ liệu (corpus), bố cục và triển khai |
| UI dùng chung và các island | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Đăng ký các component và hành vi phía client một cách tường minh |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst ngoại tuyến chỉ dành cho Node; các phần nội dung khổ giấy và phông chữ được chọn |
| Truy cập của agent cục bộ | `lumen mcp --stdio` | Phiên bản chiếu kho ngữ liệu cục bộ ẩn danh; hợp đồng MCP chỉ dành cho Node |
| Tài liệu động có xác thực | `@omnitron-dev/titan-lumen` | Ứng dụng chủ, danh tính Netron được chấp nhận, lưu trữ bền vững và các chính sách |

Tính năng xuất PDF sử dụng trình biên dịch Typst thực thụ với các phông chữ được đóng gói sẵn và mã nguồn nằm trong bộ nhớ. Nó không tra cứu package registry hay phông chữ trên máy chủ. Biểu thức toán học không được hỗ trợ hoặc ký tự (glyph) bị thiếu sẽ gây lỗi; các sơ đồ giữ nguyên mã nguồn trong đầu ra này. Đây là một bản xuất tài liệu, không phải ảnh chụp màn hình của bố cục React trên trang web.

Titan-Lumen cung cấp `LumenService`, module factory của nó, cơ chế lọc quyền truy cập, chỉnh sửa trực tiếp nhận biết phiên bản (revision-aware) và `LumenMcpAdapter` (xem [hướng dẫn module Titan-Lumen](../titan/modules/lumen.mdx)). Các vai trò đến từ lời gọi Netron đã được chấp nhận. Bộ điều hợp HTTP MCP ủy quyền qua trình xử lý Netron hiện có của ứng dụng chủ; nó không thiết lập thêm ngăn xếp xác thực hoặc trình lắng nghe nào khác. Tìm kiếm tệp cục bộ tách biệt với tìm kiếm Pagefind tĩnh. Một cơ sở tri thức (knowledge base) được cấu hình tùy chọn sẽ bổ sung thêm một phần phụ thuộc truy xuất nữa. Tính năng tìm kiếm phía máy chủ hiện tại chấp nhận tùy chọn `locale` nhưng không áp dụng nó cho cả hai nguồn; không sử dụng tùy chọn đó như một bộ lọc ngôn ngữ bắt buộc. Việc khắc phục điều này đòi hỏi một hợp đồng lọc dùng chung được áp dụng trước các giới hạn kết quả, bao gồm cả phần truy xuất cơ sở tri thức.

## Tái lập quy trình minh họa {#reproduce-the-walkthrough}

Trong kho lưu trữ trang web này, tác vụ Xec tại `.xec/tasks/lumen-example.js` xây dựng một kho ngữ liệu tạm thời gồm hai tài liệu bằng các export công khai của gói. Tác vụ chạy trình phân tích cú pháp, đồ thị, các cổng kiểm tra liên kết/neo (link/anchor gates), phép chiếu theo đối tượng người xem (audience projection), các bộ tuần tự hóa (serializer) và trình tạo Pagefind thực thụ, sau đó ghi lại kết quả của chúng vào `src/data/lumen-pipeline.json`.

Từ thư mục gốc của kho lưu trữ trang web sau khi cài đặt các phần phụ thuộc cố định (frozen dependency):

```bash
pnpm exec xec run check-lumen-example
```

Bước kiểm tra này so sánh kết quả thu được với SDK đã cài đặt, bao gồm một liên kết cố tình bị hỏng và việc lược bỏ ghi chú nội bộ nhóm trong ví dụ khỏi các đầu ra công khai. Lệnh `pnpm build` thông thường đã bao gồm bước kiểm tra này. Hãy dùng `pnpm exec xec run update-lumen-example` để tạo lại fixture phục vụ việc rà soát. Đây là một bước kiểm tra minh họa cho trang web, không phải một lệnh tích hợp bổ sung của Lumen. Toàn bộ trang web tĩnh vẫn cần quy trình build riêng và bước xác minh trên trình duyệt.

## Xem xét mã nguồn triển khai {#review-the-implementation}

Các ranh giới mã nguồn chính gồm `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` và `packages/titan-lumen/src`. Các manifest của gói quy định những điểm vào nào là công khai. Hãy đọc mã nguồn triển khai và các bài kiểm thử để nắm chắc hành vi bạn phụ thuộc vào; bản thân tên các kiểu dữ liệu được export và các báo cáo kiểm toán cũ không đủ để khẳng định hành vi đó.

## Xem thêm {#see-also}

- [Các trường hợp sử dụng và trách nhiệm triển khai](./use-cases.md)
- [So sánh kỹ thuật](./comparison.md)
- [Bản trình diễn hoạt động thực tế](./showcase.md)
- [Các lệnh biên soạn và xuất bản](./authoring.md)
- [Triển khai của trang web này](./this-site.md)
