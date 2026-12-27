---
sidebar_position: 12
id: "vi/frontend/prism/research"
slug: "/vi/docs/frontend/prism/research"
title: "Không gian làm việc nghiên cứu"
description: "Tài liệu khoa học, chỉnh sửa theo khối và đồ thị tri thức định kiểu dùng chung theme MUI."
locale: "vi"
canonicalId: "frontend/prism/research"
canonicalSha256: "4ec683dfd0b30f75"
---

# Không gian làm việc nghiên cứu {#research-workspaces}

Prism cung cấp các thành phần có thể kết hợp độc lập cho các ứng dụng nghiên cứu:

| Thành phần | Đường dẫn import | Trách nhiệm |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | Kết xuất Markdown, phương trình, sơ đồ, siêu dữ liệu nguồn và các khối tương tác đã đăng ký |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | Chỉnh sửa các khối khoa học và trả về snapshot mã nguồn chính xác |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | Chỉnh sửa LaTeX trực quan tại chỗ hoặc thông qua trường mã nguồn |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | Kiểm tra các thực thể và quan hệ định kiểu qua đồ thị hoặc chỉ mục có thể tìm kiếm |

Hãy import đường dẫn con `styles.css` tương ứng cho từng thành phần. Kết xuất chúng bên dưới theme Prism của ứng dụng. Các nút bấm, trường tìm kiếm, hộp thoại chèn và menu khối đều sử dụng MUI, nên các cấu hình ghi đè thành phần và thiết lập ngôn ngữ của ứng dụng cũng được áp dụng bên trong không gian làm việc.

`parseResearchMarkdown` nhận diện các phương trình nội dòng và phương trình khối mà không cần tải trình kết xuất phương trình. Truyền `sourceProfile="docusaurus"` cho `ResearchDocument` hoặc `parseResearchMarkdown` khi kết xuất các tài liệu khai báo rõ neo tiêu đề `{#id}` và các liên kết `#fragment` theo không gian tên (hồ sơ `'research'` mặc định xử lý các tiêu đề theo nghĩa đen). Trình đọc và trình chỉnh sửa kết xuất thông qua phụ thuộc KaTeX đã khai báo của Prism; bộ phân tích từ vựng Markdown được đóng gói sẵn cùng Prism. Phía sử dụng không cần ghi đè một phiên bản trình kết xuất thứ hai. Các sơ đồ được căn giữa tối đa theo chiều rộng tự nhiên và thu nhỏ còn 75% trên màn hình hẹp trước khi cuộn ngang; các trình kết xuất tùy chỉnh có thể dùng chung cách tính kích thước tương tự thông qua `diagramMediaStyle(viewBox, fit)` và `useDiagramFontRevision(fontFamily)` từ `@omnitron-dev/prism/components/doc-layout`.

## Một hệ thống trực quan thống nhất {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Màu sắc lấy từ `theme.palette`; bán kính bo góc của trình chỉnh sửa và đồ thị lấy từ `theme.shape.borderRadius`. Hãy ghi đè các giá trị này thông qua [theme Prism](./theme.md), thay vì thêm CSS toàn cục cho `button` hoặc `input`. Các thành phần khoa học cũng cung cấp hai biến CSS kế thừa:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Biến đầu tiên điều khiển đường viền cấu trúc. Biến thứ hai điều khiển tiêu điểm bàn phím và chỉ báo vị trí chèn của trình chỉnh sửa. Trạng thái chọn chỉ thay đổi màu sắc mà không làm dịch chuyển bố cục. Các nút, bộ điều khiển, cạnh của React Flow và chỉ mục có thể tìm kiếm đều kế thừa cùng một bảng màu. Các điều khiển canvas gốc vẫn giữ phạm vi trong đồ thị.

`className` và `sx` cho phép tùy biến theo từng thực thể. Nhãn của đồ thị và trình chỉnh sửa có thể cấu hình được; truyền một đối tượng `labels` để bản địa hóa các điều khiển của chúng. Vị trí `renderDetails` của đồ thị có thể chứa thông tin phiên bản và xác minh đặc thù của ứng dụng mà không gắn kết Prism với backend của ứng dụng đó.

## Tách biệt ngữ nghĩa tài liệu và tri thức {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

`ResearchEditor` nhận `initialSource`. Hàm gọi lại `onChange` của nó trả về một `ResearchSnapshot`; hãy gọi `getSource()` để lấy chính xác mã nguồn hiện tại. Phương thức mệnh lệnh `ResearchEditorHandle.getSnapshot()` đọc cùng trạng thái đó, bao gồm cả giao dịch được gửi gần nhất. Hãy thay đổi React key khi tải một ấn bản khác, hoặc đối soát rõ ràng bản nháp hiện có trước khi thay thế. `readOnly` vô hiệu hóa việc chỉnh sửa trực tiếp trên bề mặt contenteditable.

Các widget khoa học đã đăng ký sử dụng các mục khai báo loại/phiên bản rõ ràng. Tài liệu không thể cấp quyền cho các widget thực thi mới. Các khối mã nguồn chưa được hỗ trợ vẫn được giữ nguyên vẹn, và việc thay đổi sổ đăng ký widget của ứng dụng chủ sẽ không làm mất bản nháp.

`KnowledgeGraph` nhận `KnowledgeGraphData` với các định danh thực thể và quan hệ ổn định. Các quan hệ có các cổng đầu vào/đầu ra được sắp thứ tự: chúng không bị làm phẳng thành các cạnh ghép đôi tùy ý. Thành phần này xác thực các tham chiếu trước khi chiếu và giới hạn vùng lân cận hiển thị bằng `visibleBudget`. Các quan hệ bị lược bỏ được đếm rõ ràng. Thao tác kéo thay đổi tọa độ trực quan thông qua `onLayoutChange`; nó không làm thay đổi quan hệ tri thức.

Các vai trò cạnh được đo lường và bố trí cùng nhau, với các hộp nhãn không chồng chéo và cũng tránh phạm vi của nút. Đường dẫn nét chấm giữ nguyên sự liên kết với các nhãn bị dịch vị trí; các vai trò lặp lại không bao giờ bị gộp chung. `edgeLabelGap` và `edgeLabelMaxWidth` cấu hình khoảng cách và ngắt dòng. Chế độ vừa khung nhìn bao gồm cả phạm vi nhãn. Nhấp vào một đường nối sẽ chọn quan hệ; kéo thả vẫn chỉ thay đổi tọa độ. Mở rộng đồ thị sẽ mở hộp thoại toàn màn hình có tên trợ năng lấy từ tiêu đề đồ thị hiển thị (`labels.title`), và nhấn Escape hoặc Thu gọn sẽ khôi phục tiêu điểm bàn phím về nút Mở rộng nội tuyến (`labels.expand` / `labels.collapse`).

Ứng dụng chủ sở hữu việc lưu trữ bền vững, phân quyền, chọn phiên bản và kiểm tra chứng minh. Một lựa chọn trực quan hay phương trình được kết xuất không phải là chứng chỉ chứng minh. Hãy cung cấp trạng thái đã xác minh và chẩn đoán từ ứng dụng chủ thông qua `renderDetails` và các thành phần Prism thông thường.

## Chỉnh sửa phương trình trực tiếp {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

Các phương trình nội dòng và phương trình khối mở trực tiếp bên trong tài liệu. Nhấp vào một phương trình, hoặc di chuyển vào phương trình nội dòng liền kề bằng phím mũi tên. `Ctrl/Command + Shift + M` chèn một phương trình nội dòng. `Escape` hoặc `Enter` đưa con trỏ quay lại tài liệu; `Shift + Enter` vẫn dành cho MathLive. Các phím mũi tên ở biên dùng để điều hướng ra khỏi công thức. Một phương trình khối không có đoạn văn bản liền kề nào có thể tiếp cận sẽ tạo ra một đoạn văn bản có thể chỉnh sửa khi thoát ra. Các chỉnh sửa công thức đều tham gia vào lịch sử hoàn tác/làm lại của tài liệu, bao gồm cả các chỉnh sửa từ trường mã nguồn LaTeX.

```tsx
<ResearchEditor
  initialSource={source}
  onChange={(snapshot) => saveDraft(snapshot.getSource())}
  math={{
    locale: 'en',
    maxLength: 16_384,
    labels: { field: 'Equation', done: 'Return to document' },
    options: { mathVirtualKeyboardPolicy: 'manual' },
  }}
/>
```

`math.labels` bản địa hóa các điều khiển của ứng dụng chủ; `math.locale` chọn ngôn ngữ cho MathLive. MathLive sử dụng một ngôn ngữ và bàn phím ảo trên phạm vi toàn tài liệu. Các trình chỉnh sửa trên cùng một trang nên dùng chung ngôn ngữ của ứng dụng. Ứng dụng chủ có thể cấu hình macro, phím tắt nội dòng và tổ hợp phím thông qua `math.options`. Đây là các thiết lập ban đầu đáng tin cậy: cần gắn lại ô nhập để thay thế chúng. Văn bản tài liệu được nhập vào không bao giờ cung cấp cấu hình có thể thực thi.

`MathInput` cũng có thể được sử dụng độc lập. Cung cấp `value` có kiểm soát và `onChange`; trả về `false` sẽ từ chối chỉnh sửa một cách đồng bộ. `onExit` trả tiêu điểm về lại cho ứng dụng chủ, và `onHistory` ủy quyền hoàn tác/làm lại cho lịch sử giao dịch của nó. `readOnly`, nhãn và giá trị vẫn phản ứng theo thay đổi. Ứng dụng chủ sở hữu việc lưu trữ bản nháp và xử lý xung đột.

Bộ máy kết xuất trực quan là [MathLive](https://mathlive.io/mathfield/guides/integration/), được tải ở lần chỉnh sửa đầu tiên. Phông chữ được đóng gói cục bộ; thành phần này không tải tài nguyên từ CDN, tệp âm thanh hay bộ máy tính toán. Các điều khiển MUI và màu sắc bàn phím kế thừa từ theme Prism. Bộ lọc làm sạch giữ lại bố cục toán học, vùng nhập liệu có thể chỉnh sửa và các biểu tượng SVG cục bộ đồng thời loại bỏ mã đánh dấu hoạt động và các tham chiếu tài nguyên bên ngoài. Nếu việc tải giao diện trực quan thất bại, trường mã nguồn LaTeX vẫn có thể sử dụng được.

Một khối không bị chạm tới vẫn giữ nguyên chính xác mã nguồn ban đầu, kể cả ký tự kết thúc dòng. Một khối đã chỉnh sửa được tuần tự hóa dưới dạng Markdown/LaTeX; các khối lân cận không bị chỉnh sửa vẫn giống hệt từng byte. Siêu dữ liệu toán học chưa được hỗ trợ vẫn nằm trong trình chỉnh sửa khối bảo toàn mã nguồn. Một ô trống trực quan được lưu rõ ràng dưới dạng `\placeholder{}`. Lỗi cú pháp vẫn hiển thị kèm mã nguồn của chúng. Giới hạn đầu vào và tài liệu sẽ từ chối một thay đổi một cách nguyên tử thay vì lưu một biểu thức bị cắt cụt.

Đây chỉ là việc chỉnh sửa ký hiệu. Nó không xác lập sự tương đương toán học, không kiểm định phép chứng minh hay cấp chứng chỉ; các thao tác đó thuộc về dịch vụ xác minh của ứng dụng chủ. Giới hạn độ dài không thiết lập giới hạn thời gian thực thi cho mã LaTeX tùy ý hoặc các macro đáng tin cậy do người dùng định nghĩa.

### Huy hiệu quan sát trong đồ thị tri thức {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` và `KnowledgeRelation` chấp nhận thuộc tính tùy chọn `badges: readonly KnowledgeBadge[]`. Mỗi huy hiệu có một `label` và một `tone` MUI tùy chọn (`default`, `info`, `success`, `warning`, `error`). Canvas và chỉ mục kết xuất cùng các chip MUI tự xuống dòng; văn bản huy hiệu tham gia vào tìm kiếm chỉ mục. Việc cập nhật các quan sát vẫn bảo toàn định danh đối tượng, trạng thái chọn và cấu trúc liên thuộc.

Huy hiệu là các quan sát do ứng dụng chủ cung cấp. Prism không suy diễn tính hợp lệ của phép chứng minh hay tính cập nhật của phụ thuộc từ màu sắc, quan hệ hoặc một bố cục thành công. Hãy tách biệt các chiều độc lập, ví dụ `Judgment verified` và `Review dependencies`, và giữ nguyên chính xác định danh quan sát trong trình kiểm tra.
