---
id: "vi/lumen/architecture"
slug: "/vi/docs/lumen/architecture"
title: "Kiến trúc Lumen"
description: "Theo dõi một tài liệu qua các bước phân tích cú pháp, phép chiếu truy cập, kết xuất tĩnh, tìm kiếm cục bộ và kích hoạt trên trình duyệt."
locale: "vi"
canonicalId: "lumen/architecture"
canonicalSha256: "adeac2dc5c5c9a84"
---

# Kiến trúc Lumen {#lumen-architecture}

Lumen tách biệt ngữ nghĩa của tài liệu, quá trình xuất bản và hành vi trên trình duyệt. Trình biên dịch tạo ra một cây có kiểu dữ liệu rõ ràng; kho tài liệu (corpus) gán định danh tài liệu và phân giải các tham chiếu; trình xuất bản tạo ra các sản phẩm đầu ra (artifacts) cho nhóm đối tượng người đọc được chọn. Các React component tin cậy sau đó sẽ biến những vùng được chọn thành các thành phần tương tác. Sự tách biệt này cho phép cùng một tài liệu phục vụ đồng thời cho một trang web, một ứng dụng đọc Markdown, một chỉ mục tìm kiếm hoặc một tệp PDF mà không cần coi mã nguồn tài liệu là một module ứng dụng.

## Khám phá quy trình xử lý {#explore-the-pipeline}

Hãy chọn một giai đoạn trong ví dụ Prism đang hoạt động này. Các bảng phân tích cú pháp, phân giải liên kết, kiểm chứng, phép chiếu và xuất bản hiển thị kết quả thu được từ các API Lumen đã cài đặt cho một kho tài liệu giả định nhỏ. Giai đoạn **Activate** chứa một bản cập nhật trạng thái React thực tế. Bản thân việc chọn giai đoạn không dựng lại trang web hay khởi chạy bất kỳ dịch vụ nào.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="vi" />

Giai đoạn **Verify** so sánh một liên kết hợp lệ với một đích bị thiếu; **Project** minh họa lý do việc loại bỏ nội dung bị hạn chế trước khi xuất bản khác với việc ẩn nó trên trình duyệt. **Render** cho phép bạn kiểm tra HTML, Markdown, các bản ghi tìm kiếm và chỉ mục dành cho agent. Bảng mã nguồn hiển thị component ví dụ được sử dụng tại đây.

## Theo dõi một tài liệu {#follow-a-document}

| Giai đoạn | Đầu vào | Đầu ra | Chạy trong |
| --- | --- | --- | --- |
| Parse | Markdown/PDX và frontmatter | `LumenDocumentAst`, thông tin vị trí và chẩn đoán lỗi | Quá trình build; các API phân tích cú pháp cũng có thể được sử dụng độc lập |
| Assemble | Các tài liệu đã phân tích cú pháp và cấu hình route | `CorpusGraph` kèm các ID, route, neo (anchor) và mối quan hệ đã khai báo | Quá trình build |
| Verify | Đồ thị, cây tài liệu và các cổng kiểm tra (gates) được chọn | Các kết quả có tên kèm lỗi hoặc cảnh báo | CLI hoặc tích hợp riêng của bạn |
| Project | Kho tài liệu cùng các vai trò đối tượng người đọc | Các tài liệu và phân mục được phép truy cập, kèm siêu dữ liệu suy xuất | Trước khi kết xuất công khai, lập chỉ mục và xuất dữ liệu |
| Publish | Các tài liệu đã qua phép chiếu, bố cục tin cậy và sổ đăng ký island | HTML, tài nguyên đã đóng gói, các tệp Pagefind, bản sao Markdown và bản xuất cho agent | Quá trình build |
| Activate | HTML đã xuất bản, bộ mô tả island và sổ đăng ký phía client | Các component tương tác bên trong `LumenShell` | Trình duyệt của người đọc |

Các giai đoạn mô tả trách nhiệm của từng bước, chứ không đảm bảo rằng mọi lệnh đều chạy tất cả các cổng kiểm tra. [Bảng kiểm chứng](#what-checks-prove) giải thích sự khác biệt đó. Quá trình kích hoạt trên trình duyệt không phân tích cú pháp lại toàn bộ kho tài liệu nguồn và cũng không khởi chạy dịch vụ Titan nào.

## Tài liệu là dữ liệu; component là mã tin cậy {#a-document-is-data-a-component-is-trusted-code}

Điểm truy cập công khai `@omnitron-dev/lumen-ast` xuất ra `parseDocument`, `parseDocumentSync`, các nút (node) có kiểu dữ liệu và các phép biến đổi. Trình phân tích cú pháp chấp nhận Markdown, các chỉ thị (directive) được hỗ trợ và các widget PDX dạng literal. Nó không thực thi các lệnh import của MDX, các biểu thức JavaScript tùy ý hay các biểu thức xử lý sự kiện từ văn bản tài liệu.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Một widget chỉ định tên một component trong sổ đăng ký tin cậy của trang web và truyền vào dữ liệu có thể tuần tự hóa (serializable). Quá trình build cần component đó để tạo bản xem trước ban đầu hữu ích; trình duyệt cần đăng ký tương ứng để gắn hành vi tương tác. Việc thiếu đăng ký là một lỗi tích hợp, chứ không phải một component mới được suy diễn từ tên của nó.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` là lớp bọc của trang web này quanh `ComponentExample` của Prism; đây không phải là thẻ Lumen tích hợp sẵn có trong mọi dự án. Mã nguồn và bản xem trước của nó đều đến từ cùng một module ví dụ. Xem [hướng dẫn biên soạn](./authoring.md) để biết chi tiết về đăng ký và hiển thị mã nguồn.

## Đồ thị kết nối các tài liệu {#the-graph-connects-documents}

`CorpusGraph` lưu trữ ID tài liệu, đường dẫn nguồn, route đầu ra, neo tiêu đề (heading anchor), các đối tượng toán học và các mối quan hệ. Các liên kết có thể được phân giải thông qua đồ thị thay vì chỉ dựa vào tên tệp. Các cạnh phụ thuộc tường minh tham gia vào việc sắp xếp thứ tự phụ thuộc; các liên kết điều hướng thông thường có thể tạo thành chu trình.

`lumen types --outDir generated` xuất bản các kiểu hợp (union) của ID tài liệu công khai, route và ID đối tượng toán học. Các ứng dụng có thể sử dụng các khai báo kiểu này ở những nơi cần kiểm tra định danh tại thời điểm biên dịch. Điều này không tự động kiểm tra kiểu cho mọi liên kết Markdown hay mọi chuỗi bất kỳ trong mã ứng dụng.

## Các bước kiểm tra chứng minh điều gì {#what-checks-prove}

| Bước kiểm tra | Bằng chứng được triển khai | Giới hạn |
| --- | --- | --- |
| Phân tích cú pháp và lắp ghép route | Chẩn đoán lỗi cú pháp; các ID/route trùng lặp và route không hợp lệ bị từ chối | Một tài liệu hợp lệ về cú pháp vẫn có thể chứa nhận định sai |
| `linksGate` và `anchorsGate` | Các đích đến nội bộ và phân mảnh (fragment) được phân giải trong kho tài liệu | Các URL bên ngoài và hành vi HTTP sau triển khai cần được kiểm tra riêng |
| `codeDefaultsGate` | Các giá trị mặc định được chọn trong tài liệu được đối chiếu với các khai báo TypeScript được hỗ trợ, bao gồm cả các tệp mã nguồn được tham chiếu tường minh | Không thể suy diễn mọi giá trị mặc định lúc chạy (runtime) hoặc mọi nhánh cấu hình |
| `undocumentedExportsGate` | Các biểu tượng (symbol) đã khai báo và các export mã nguồn được chọn được đối chiếu với bằng chứng trong tài liệu | Việc nhắc đến tên một biểu tượng không đồng nghĩa với việc đã mô tả đầy đủ hành vi của nó |
| `codeExamplesGate` | Các khối mã (code block) trống ở cấp cao nhất bị từ chối | Không biên dịch hay thực thi các ví dụ |
| `mathKernelGate` | Tính toàn vẹn của phụ thuộc/tham chiếu toán học, kiểm tra chu trình và chẩn đoán bản dịch lỗi thời | Không phải là công cụ trợ lý chứng minh hay trình xác minh định lý |
| Một khối mã `typescript twoslash` | Phân tích của dịch vụ ngôn ngữ TypeScript cho khối mã đó cùng với các thư viện chuẩn được đóng gói | Không thực thi ví dụ hay phân giải các gói phụ thuộc trong workspace của trang web này |

`lumen check` chạy bộ cổng kiểm tra tích hợp sẵn cùng các cổng tùy chỉnh đã cấu hình; `--gates` dùng để chọn một tập con. `lumen build` thực hiện kiểm tra phân tích cú pháp/route, kiểm tra liên kết/neo đã cấu hình và các cổng tùy chỉnh. Nó không ngầm chạy toàn bộ bộ kiểm tra `check`. Hãy cấu hình các liên kết và neo bị hỏng ở mức `throw` khi quá trình xuất bản phải dừng lại nếu gặp các lỗi này.

Kho lưu trữ này bổ sung các bước kiểm tra mã nguồn, lệnh import, route và trình duyệt để đảm bảo các cam kết của riêng nó. Các script đó thuộc phần tích hợp của trang web, không phải là các tính năng được kế thừa tự động bởi một dự án Lumen mới. Một lỗi thất bại cần nêu rõ bằng chứng của nó: lỗi phân tích cú pháp, neo không phân giải được, lệnh import không hợp lệ, thành phần điều khiển không đạt chuẩn tiếp cận (accessibility) hoặc nội dung văn bản không chính xác.

## Một phép chiếu công khai, nhiều đầu ra {#one-public-projection-several-outputs}

Đối tượng người đọc mặc định là ẩn danh (anonymous). `projectDocumentAst`, `projectCorpusDocument` và `projectCorpus` áp dụng các quy tắc truy cập trước khi suy xuất các đầu ra công khai. Cây tài liệu sau phép chiếu cung cấp nội dung cho HTML, văn bản tìm kiếm, bản sao Markdown và bản xuất cho agent. Dữ liệu điều hướng công khai và bố cục phải sử dụng cùng một kho tài liệu đã qua phép chiếu đó.

Một sản phẩm đầu ra tĩnh không có bước kiểm tra danh tính tại thời điểm yêu cầu (request-time). Bất kỳ ai nhận được bản build có đặc quyền đều có thể đọc các tệp của nó, bao gồm các phân mảnh (shard) tìm kiếm và bản xuất Markdown. Hãy giữ các sản phẩm công khai và các sản phẩm có đặc quyền trong các ranh giới xuất bản tách biệt và kiểm tra mọi định dạng đầu ra. Việc chỉ ẩn một mục điều hướng không phải là chính sách kiểm soát truy cập.

Pagefind tạo một chỉ mục cục bộ trong quá trình build. Trình duyệt tải các module và phân mảnh (shard) đã xuất bản của nó từ máy chủ lưu trữ trang web; các truy vấn thông thường không cần đến dịch vụ tìm kiếm SaaS hay endpoint Titan. Nhật ký lưu trữ (hosting logs), các island tùy chỉnh, công cụ phân tích và các nhà cung cấp tìm kiếm bổ sung của bạn vẫn là những quyết định riêng biệt về quyền riêng tư. Pagefind lập chỉ mục từng tài liệu theo ngôn ngữ chuẩn (canonical locale) của nó (chỉ lùi về giá trị mặc định đã cấu hình khi bị bỏ trống), xuất ra các chỉ mục tiêu đề theo từng ngôn ngữ (`lumen-titles.<tag>.<hash>.json`), và — khi bộ hỗ trợ ICU tiếng Nhật phát hiện được các ranh giới từ rõ ràng — sẽ xuất ra một bảng phân tách từ tiếng Nhật đã được xác minh (`lumen-segments.ja.<hash>.json`) được tải theo nhu cầu kèm xác minh mã băm (digest). Cả search client chạy trên Worker và inline đều sử dụng mã SHA-256 của `pagefind-entry.json` làm thẻ bộ nhớ đệm siêu dữ liệu, cho phép 15 giây chờ (idle) / tổng cộng 90 giây cho mỗi lần truyền tệp, và thực hiện một lần thử lại bỏ qua bộ nhớ đệm khi gặp lỗi mạng tạm thời/408/429/5xx; hãy triển khai đồng bộ toàn bộ thư mục `pagefind/` và kiểm tra hợp lệ các chỉ mục ngôn ngữ được xuất ra một cách tường minh.

Đối với sổ tay hướng dẫn được lưu trữ tại `/manual/`, hãy trỏ một `LumenSearchDialog` tùy chỉnh tới `/manual/pagefind/pagefind.js`. Lumen 0.4.13 lưu trữ các route tương đối với chỉ mục và để Pagefind tự phân giải tiền tố triển khai. Các mục `buildSearchIndex` công khai của nó bao gồm đường dẫn trang web đầy đủ và tuân thủ `trailingSlash`.

## HTML tĩnh và kích hoạt React có chọn lọc {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` xuất ra `LumenShell`, các thành phần cơ sở runtime cho island, cùng các component điều hướng và tìm kiếm. Các island dùng chung React provider context của shell. Các kích hoạt `load`, `idle`, `visible` hoặc `interaction` của chúng điều khiển thời điểm kích hoạt. Runtime giữ nguyên bản xem trước từ máy chủ cho đến khi bản thay thế được commit; mã HTML nguồn vẫn khả dụng trong khi mã trì hoãn (deferred code) đang được tải.

Sổ tay này cung cấp một client trên toàn trang web cho phần đầu trang, tìm kiếm và các ví dụ. Đối với các dự án sử dụng bố cục và client mặc định, Lumen chỉ tải client trên các trang có chứa tab tài liệu, sơ đồ hoặc widget. Một sổ tay chỉ có thành phần điều khiển là nhóm `:::tabs` vẫn có điều hướng bằng bàn phím, và các trang Markdown thuần túy trong cùng bản build không cần đến script phía client nào. Tất cả các bảng (panel) đều vẫn đọc được trước khi kích hoạt. Trong quá trình hydrate tab, bảng nào đã có tiêu điểm bàn phím (keyboard focus) sẽ được ưu tiên hơn URL fragment và lan truyền giá trị của nó tới các nhóm `syncKey` khớp nhau, trong khi `LumenShell` trì hoãn việc thu gọn các bảng tab tĩnh cho đến khi mọi thao tác nhấn con trỏ đang diễn ra ở bất kỳ đâu trong tài liệu kết thúc, giúp các liên kết bên dưới nhóm tab không bị dịch chuyển ngay dưới cú nhấp chuột.

Một island không phải là hộp cát bảo mật (security sandbox). Mã component tin cậy của nó có đầy đủ các khả năng thông thường của ứng dụng phía client của bạn. Môi trường thực thi QuickJS cô lập (playground) là một cơ chế thực thi tách biệt với ranh giới khác. Không sử dụng việc tải trễ của island như một biện pháp hạn chế quyền truy cập.

Mermaid cũng là một tác vụ chạy riêng trên trình duyệt: engine thực sự của nó chuyển đổi mã nguồn sơ đồ thành SVG sau khi kích hoạt. Nếu không có JavaScript, người đọc vẫn giữ được mã nguồn dự phòng. Việc tô sáng cú pháp, phân tích Twoslash được yêu cầu tường minh và sắp chữ HTML bằng KaTeX có thể diễn ra trong quá trình build. Các thao tác này có chi phí khác nhau và không nên gộp chung vào một khẳng định rằng mọi tính năng đều hoàn toàn tĩnh.

### Kết xuất một kho tài liệu lớn {#rendering-a-large-corpus}

Từ Lumen 0.4.13, trình kết xuất xử lý mặc định bốn tài liệu cùng một lúc. Đặt `renderConcurrency` trong `lumen.config.ts` để chọn một số nguyên dương khác. Thời hạn 30 giây của một trang bắt đầu khi quá trình kết xuất trang đó khởi chạy. Nếu một trang gặp lỗi, Lumen sẽ hủy các tác vụ kết xuất đang chạy và giữ nguyên thế hệ đã xuất bản trước đó. Các route và mục manifest tuân theo thứ tự trong kho tài liệu ngay cả khi một trang sau hoàn thành trước. Trình kết xuất nhường quyền điều khiển (yield) giữa các trang để các bản xem trước React đang ở trạng thái tạm dừng (suspended) có thể tải xong trong quá trình build song song. Đối với các bản build tĩnh sử dụng một định danh Prism bất biến duy nhất, `externalSsrStyles: true`, `cacheSsrThemes: true` (được hỗ trợ bởi `createPrismSsrThemeScope()` từ `@omnitron-dev/prism/core`), `singleClientStylesheet: true` và `compactCodeLines: true` giúp loại bỏ trùng lặp các lớp bọc dòng và CSS dùng chung giữa các trang. Các bên sử dụng theo phương thức lập trình sẽ bọc việc tải kho tài liệu, kiểm tra và kết xuất bên trong `withLumenProject(root, async ({ config, build }) => { ... })`.
[Trình kết xuất tĩnh](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/lumen/src/ssg/ssg-engine.ts)

## Các định dạng và điểm đầu vào runtime {#formats-and-runtime-entry-points}

| Nhu cầu | Điểm đầu vào công khai hoặc lệnh | Ranh giới tích hợp |
| --- | --- | --- |
| Phân tích cú pháp hoặc chuyển đổi tài liệu | `@omnitron-dev/lumen-ast` | Cây định kiểu và các phép chuyển đổi đầu ra |
| Tô sáng cú pháp hoặc sơ đồ trên trình duyệt | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Tải tính năng trình duyệt cụ thể; tránh import rộng hướng máy chủ |
| Dự án tĩnh | `@omnitron-dev/lumen`, `lumen check/build/serve` | Cấu hình build, kho tài liệu, bố cục và triển khai |
| UI dùng chung và các island | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Đăng ký component và hành vi phía client một cách tường minh |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Typst worker ngoại tuyến chỉ dành cho Node; chọn phần tài liệu giấy và phông chữ |
| Truy cập agent cục bộ | `lumen mcp --stdio` | Chiếu kho tài liệu cục bộ ẩn danh; giao ước MCP chỉ dành cho Node |
| Tài liệu trực tiếp có xác thực | `@omnitron-dev/titan-lumen` | Ứng dụng chủ, danh tính Netron được chấp nhận, lưu trữ bền vững và chính sách |

Xuất PDF sử dụng trình biên dịch Typst thực thụ với các phông chữ đóng gói sẵn và nguồn nằm trong bộ nhớ. Nó không tra cứu package registry hay phông chữ của máy chủ. Các công thức toán không được hỗ trợ hoặc ký tự thiếu glyph sẽ lỗi; sơ đồ giữ nguyên mã nguồn trong đầu ra này. Đây là một bản xuất tài liệu, không phải ảnh chụp màn hình bố cục React của trang web.

Titan-Lumen cung cấp `LumenService`, module factory của nó, cơ chế lọc quyền truy cập, chỉnh sửa trực tiếp theo phiên bản và `LumenMcpAdapter` (xem [hướng dẫn module Titan-Lumen](../titan/modules/lumen.mdx)). Các vai trò được lấy từ lời gọi Netron đã được chấp nhận. HTTP MCP adapter ủy quyền xử lý thông qua Netron handler hiện có của ứng dụng chủ; nó không thiết lập thêm một stack xác thực hay listener nào khác. Tìm kiếm tệp cục bộ tách biệt với tìm kiếm Pagefind tĩnh. Một cơ sở tri thức được cấu hình tùy chọn sẽ bổ sung thêm một phần phụ thuộc truy xuất nữa. Tính năng tìm kiếm phía máy chủ hiện tại chấp nhận tùy chọn `locale` nhưng không áp dụng cho bất kỳ nguồn nào trong hai nguồn; không dùng tùy chọn đó như một bộ lọc ngôn ngữ bắt buộc. Để khắc phục điều này, cần có một giao ước lọc dùng chung được áp dụng trước khi giới hạn kết quả, bao gồm cả phần truy xuất từ cơ sở tri thức.

## Tái tạo ví dụ minh họa {#reproduce-the-walkthrough}

Trong kho mã nguồn trang web này, tác vụ Xec tại `.xec/tasks/lumen-example.js` dựng một kho tài liệu tạm thời gồm hai tài liệu bằng các điểm xuất công khai của gói. Tác vụ chạy trình phân tích cú pháp thực thụ, đồ thị, các cổng kiểm tra liên kết/neo, phép chiếu theo đối tượng người xem, trình tuần tự hóa và trình dựng Pagefind, sau đó ghi lại kết quả vào `src/data/lumen-pipeline.json`.

Từ thư mục gốc của kho mã nguồn trang web sau khi đã cài đặt các gói phụ thuộc theo bản khóa:

```bash
pnpm exec xec run check-lumen-example
```

Bước kiểm tra này đối chiếu kết quả đã ghi lại với SDK đang cài đặt, bao gồm một liên kết cố tình để hỏng và việc lược bỏ ghi chú nội bộ nhóm trong ví dụ khỏi đầu ra công khai. Lệnh `pnpm build` thông thường đã bao gồm bước kiểm tra này. Dùng `pnpm exec xec run update-lumen-example` để tạo lại dữ liệu mẫu phục vụ rà soát. Đây là bước kiểm tra minh họa cho trang web, không phải một lệnh tích hợp bổ sung của Lumen. Toàn bộ trang web tĩnh vẫn cần quy trình build và xác minh trên trình duyệt riêng.

## Xem xét mã nguồn triển khai {#review-the-implementation}

Các ranh giới mã nguồn chính gồm `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` và `packages/titan-lumen/src`. Tệp manifest của gói quy định những điểm đầu vào nào được công khai. Hãy đọc mã nguồn triển khai và các bài kiểm thử cho hành vi bạn phụ thuộc vào; tên kiểu dữ liệu được xuất và các báo cáo kiểm định trước đây tự chúng không khẳng định hành vi đó.

## Xem thêm {#see-also}

- [Các trường hợp sử dụng và trách nhiệm triển khai](./use-cases.md)
- [So sánh kỹ thuật](./comparison.md)
- [Trình diễn hoạt động thực tế](./showcase.md)
- [Lệnh biên soạn và xuất tài liệu](./authoring.md)
- [Cách triển khai của trang web này](./this-site.md)
