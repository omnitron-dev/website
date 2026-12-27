---
sidebar_position: 12
id: "vi/frontend/prism/research"
slug: "/vi/docs/frontend/prism/research"
title: "Không gian làm việc nghiên cứu"
description: "Tài liệu khoa học, chỉnh sửa theo khối và đồ thị tri thức định kiểu với giao diện MUI dùng chung."
locale: "vi"
canonicalId: "frontend/prism/research"
canonicalSha256: "8b28710f0d77f855"
---

# Không gian làm việc nghiên cứu {#research-workspaces}

Prism cung cấp các thành phần có thể kết hợp độc lập cho các ứng dụng nghiên cứu:

| Thành phần | Import | Trách nhiệm |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | Kết xuất Markdown, công thức toán học, sơ đồ, siêu dữ liệu nguồn và các khối tương tác đã đăng ký |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | Chỉnh sửa các khối khoa học và trả về ảnh chụp nguồn chính xác |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | Chỉnh sửa LaTeX trực quan tại chỗ hoặc thông qua trường mã nguồn của nó |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | Kiểm tra các thực thể và quan hệ định kiểu thông qua đồ thị hoặc chỉ mục có thể tìm kiếm |

Import đường dẫn con `styles.css` tương ứng cho từng thành phần. Kết xuất chúng
trong giao diện Prism của ứng dụng. Các nút, trường tìm kiếm, hộp thoại chèn và
menu khối đều sử dụng MUI, nhờ đó các phần ghi đè thành phần và thiết lập ngôn
ngữ của ứng dụng cũng được áp dụng bên trong không gian làm việc.

`parseResearchMarkdown` nhận diện công thức nội dòng và công thức khối mà không
cần tải trình kết xuất công thức. Trình đọc và trình soạn thảo kết xuất thông
qua phần phụ thuộc KaTeX được khai báo của Prism; bộ tách từ Markdown đi kèm
sẵn với Prism. Bên sử dụng không cần ghi đè một phiên bản trình kết xuất thứ hai.

## Một hệ thống trực quan thống nhất {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Màu sắc được lấy từ `theme.palette`; bán kính bo góc của trình soạn thảo và đồ
thị lấy từ `theme.shape.borderRadius`. Hãy ghi đè các giá trị này thông qua
[giao diện Prism](./theme.md), thay vì thêm CSS toàn cục cho `button` hoặc
`input`. Các thành phần khoa học cũng cung cấp hai biến CSS kế thừa:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Biến thứ nhất điều khiển các đường ranh giới cấu trúc. Biến thứ hai điều khiển
tiêu điểm bàn phím và chỉ báo vị trí chèn của trình soạn thảo. Việc chọn phần
tử sẽ đổi màu mà không làm dịch chuyển bố cục. Các nút React Flow, điều khiển,
cạnh và chỉ mục có thể tìm kiếm kế thừa cùng một bảng màu. Các điều khiển canvas
gốc vẫn giữ phạm vi giới hạn trong đồ thị.

`className` và `sx` cho phép kết hợp tùy biến trên từng thực thể. Các nhãn của
đồ thị và trình soạn thảo có thể cấu hình được; hãy truyền một đối tượng
`labels` để bản địa hóa các điều khiển của chúng. Khe `renderDetails` của đồ thị
có thể chứa thông tin phiên bản sửa đổi và xác minh đặc thù của ứng dụng mà
không gắn kết Prism với backend của ứng dụng đó.

## Tách biệt ngữ nghĩa tài liệu và ngữ nghĩa tri thức {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

`ResearchEditor` nhận `initialSource`. Hàm gọi lại `onChange` của nó trả về một
`ResearchSnapshot`; gọi `getSource()` để lấy mã nguồn hiện tại chính xác. Phương
thức mệnh lệnh `ResearchEditorHandle.getSnapshot()` đọc cùng trạng thái đó, bao
gồm giao dịch được gửi gần nhất. Hãy thay thế React key khi tải một ấn bản
khác, hoặc chủ động đối chiếu bản nháp hiện có trước khi thay thế nó. `readOnly`
vô hiệu hóa việc chỉnh sửa ngay trên chính bề mặt contenteditable.

Các widget khoa học đã đăng ký sử dụng các mục type/version tường minh. Một tài
liệu không thể cấp quyền cho các widget thực thi mới. Các khối nguồn không được
hỗ trợ vẫn được bảo toàn, và việc thay đổi sổ đăng ký widget của ứng dụng chủ
không làm mất bản nháp.

`KnowledgeGraph` nhận `KnowledgeGraphData` với các định danh thực thể và quan
hệ ổn định. Các quan hệ có cổng đầu vào/đầu ra theo thứ tự: chúng không bị làm
phẳng thành các cạnh ghép cặp tùy ý. Thành phần này xác thực các tham chiếu
trước khi chiếu và giới hạn vùng lân cận được hiển thị bằng `visibleBudget`. Các
quan hệ bị lược bỏ được đếm một cách tường minh. Việc kéo thả làm thay đổi tọa
độ trực quan thông qua `onLayoutChange`; nó không làm thay đổi quan hệ tri thức.

Các vai trò cạnh được đo đạc và đặt vị trí cùng nhau, với các hộp nhãn không
chồng chéo và cũng tránh ranh giới của nút. Đường dẫn nét chấm giữ lại mối liên
kết với các nhãn bị dịch chuyển vị trí; các vai trò lặp lại không bao giờ bị gộp
lại. `edgeLabelGap` và `edgeLabelMaxWidth` cấu hình khoảng cách và ngắt dòng.
Chế độ thu phóng vừa khung nhìn bao gồm cả phạm vi của nhãn. Nhấp vào một đường
nối sẽ chọn quan hệ đó; thao tác kéo tiếp tục chỉ thay đổi tọa độ.

Ứng dụng chủ sở hữu việc lưu trữ bền vững, phân quyền, lựa chọn phiên bản sửa
đổi và kiểm tra chứng minh. Một lựa chọn trực quan hay một công thức đã kết xuất
không phải là chứng chỉ chứng minh. Hãy cung cấp trạng thái đã xác minh và thông
tin chẩn đoán từ ứng dụng chủ thông qua `renderDetails` và các thành phần Prism
thông thường.

## Chỉnh sửa công thức tại chỗ {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

Các công thức nội dòng và công thức khối hiển thị mở ra ngay bên trong tài
liệu. Nhấp vào một công thức, hoặc đi vào một công thức nội dòng liền kề bằng
phím mũi tên. `Ctrl/Command + Shift + M` chèn một công thức nội dòng. `Escape`
hoặc `Enter` quay trở lại tài liệu; `Shift + Enter` vẫn khả dụng cho MathLive.
Các phím mũi tên ở biên điều hướng ra khỏi công thức. Một công thức khối hiển
thị không có đoạn văn bản liền kề có thể đi tới sẽ tạo một đoạn văn có thể
chỉnh sửa khi thoát ra. Các chỉnh sửa công thức đều tham gia vào lịch sử hoàn
tác/làm lại của tài liệu, bao gồm cả các chỉnh sửa từ trường mã nguồn LaTeX.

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

`math.labels` bản địa hóa các điều khiển của ứng dụng chủ; `math.locale` chọn
ngôn ngữ cho MathLive. MathLive sử dụng một thiết lập ngôn ngữ và bàn phím ảo
trên phạm vi toàn tài liệu. Các trình soạn thảo trên cùng một trang nên dùng
chung ngôn ngữ của ứng dụng. Ứng dụng chủ có thể cấu hình macro, phím tắt nội
dòng và tổ hợp phím thông qua `math.options`. Đây là các thiết lập ban đầu đáng
tin cậy: hãy gắn lại trường nhập để thay thế chúng. Văn bản tài liệu được nhập
vào không bao giờ cung cấp cấu hình có thể thực thi.

`MathInput` cũng có thể được sử dụng độc lập. Hãy truyền `value` và `onChange`
ở chế độ có kiểm soát; việc trả về `false` sẽ từ chối chỉnh sửa một cách đồng
bộ. `onExit` trao lại tiêu điểm cho ứng dụng chủ, và `onHistory` ủy quyền hoàn
tác/làm lại cho lịch sử giao dịch của nó. `readOnly`, `labels` và `value` vẫn
giữ tính phản ứng. Ứng dụng chủ sở hữu việc lưu trữ bản nháp và giải quyết xung
đột.

Bộ máy trực quan là
[MathLive](https://mathlive.io/mathfield/guides/integration/), được tải ở lần
chỉnh sửa đầu tiên. Phông chữ được đóng gói cục bộ; thành phần này không tải tài
nguyên từ CDN, tệp âm thanh hay bộ máy tính toán. Các điều khiển MUI và màu sắc
bàn phím kế thừa giao diện Prism. Bộ làm sạch giữ lại bố cục toán học, vùng nhận
đầu vào có thể chỉnh sửa và các biểu tượng SVG cục bộ trong khi loại bỏ mã đánh
dấu chủ động và các tham chiếu tài nguyên bên ngoài. Nếu việc tải giao diện
trực quan thất bại, trường mã nguồn LaTeX vẫn sử dụng được.

Một khối không bị chạm tới sẽ giữ nguyên chính xác mã nguồn của nó, bao gồm cả
ký tự kết thúc dòng. Một khối đã chỉnh sửa được tuần tự hóa dưới dạng
Markdown/LaTeX; các khối lân cận không bị chỉnh sửa vẫn giữ nguyên từng byte.
Siêu dữ liệu toán học không được hỗ trợ vẫn nằm trong trình soạn thảo khối bảo
toàn mã nguồn. Một ô trống trực quan được lưu tường minh dưới dạng
`\placeholder{}`. Các lỗi cú pháp vẫn hiển thị cùng với mã nguồn của chúng. Giới
hạn đầu vào và tài liệu từ chối thay đổi một cách nguyên tử thay vì lưu một biểu
thức bị cắt cụt.

Đây là việc chỉnh sửa ký hiệu. Nó không thiết lập sự tương đương toán học,
không xác thực chứng minh hay cấp chứng chỉ; các tác vụ đó thuộc về dịch vụ xác
minh của ứng dụng chủ. Giới hạn độ dài không thiết lập giới hạn thời gian cho
LaTeX tùy ý hoặc các macro do người dùng tin cậy định nghĩa.

### Huy hiệu quan sát trong đồ thị tri thức {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` và `KnowledgeRelation` chấp nhận thuộc tính tùy chọn
`badges: readonly KnowledgeBadge[]`. Mỗi huy hiệu có một `label` và một `tone`
MUI tùy chọn (`default`, `info`, `success`, `warning`, `error`). Canvas và chỉ
mục kết xuất cùng các chip MUI tự xuống dòng; văn bản của huy hiệu tham gia vào
tìm kiếm chỉ mục. Việc cập nhật các quan sát vẫn bảo toàn định danh đối tượng,
trạng thái chọn và cấu trúc liên thuộc.

Huy hiệu là các quan sát do ứng dụng chủ cung cấp. Prism không suy luận tính hợp
lệ của chứng minh hay tính cập nhật của phần phụ thuộc từ một màu sắc, một quan
hệ hoặc một bố cục thành công. Hãy tách riêng các chiều độc lập, ví dụ
`Judgment verified` và `Review dependencies`, đồng thời giữ lại chính xác định
danh quan sát trong trình kiểm tra.
