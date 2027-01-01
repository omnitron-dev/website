---
sidebar_position: 12
id: "vi/frontend/prism/research"
slug: "/vi/docs/frontend/prism/research"
title: "Không gian làm việc nghiên cứu"
description: "Tài liệu khoa học, chỉnh sửa theo khối và đồ thị tri thức định kiểu với giao diện MUI dùng chung."
locale: "vi"
canonicalId: "frontend/prism/research"
canonicalSha256: "b50b74936782df5c"
---

# Không gian làm việc nghiên cứu {#research-workspaces}

Prism cung cấp các thành phần có thể kết hợp độc lập cho các ứng dụng nghiên cứu:

| Thành phần | Import | Trách nhiệm |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Kết xuất Markdown, công thức toán học, sơ đồ Mermaid độc lập (`embeddedMedia="text"` theo danh sách cho phép lưu đồ văn bản nghiêm ngặt), bài viết nhiều trang có đánh chỉ mục, so sánh theo trang (với điều hướng thay đổi được kiểm soát/không kiểm soát và `renderChangeActions`) và trích dẫn ánh xạ nguồn chính xác (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Chỉnh sửa các khối khoa học, bảng biểu và công thức LaTeX trực quan với cộng tác trực tiếp qua Netron (`ResearchCollaboration`, `createNetronResearchTransport`), bản nháp ngoại tuyến bền vững (`openResearchDraft`, `listResearchDrafts`), lịch sử phiên bản, thảo luận neo theo vị trí và đề xuất chỉnh sửa |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Thiết kế luồng đánh giá nhiều giai đoạn có điều kiện (`createResearchRoute`, `researchRouteError`), kiểm tra phân tích và xu hướng đánh giá (`exportReviewOverview`, `researchReviewMetrics`), và quản lý thông báo hộp thư đến cá nhân |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Kiểm tra các thực thể, quan hệ định kiểu và vùng lân cận lồng nhau với điều hướng giữ nguyên tiêu điểm và cổng giới hạn |

Hãy import đường dẫn con `styles.css` tương ứng cho từng thành phần. Kết xuất chúng
bên dưới giao diện Prism của ứng dụng. Các nút bấm, trường tìm kiếm, hộp thoại chèn
và menu khối đều sử dụng MUI, nên các ghi đè thành phần và thiết lập ngôn ngữ của ứng
dụng cũng được áp dụng bên trong không gian làm việc.

`parseResearchMarkdown` nhận diện công thức nội dòng và khối công thức mà không cần tải
trình kết xuất công thức. Truyền `sourceProfile="docusaurus"` cho `ResearchDocument` hoặc
`parseResearchMarkdown` khi kết xuất các tài liệu khai báo rõ neo tiêu đề `{#id}`,
liên kết `#fragment` theo không gian tên và khung chú thích kiểu Docusaurus
(`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, khung chú thích lồng nhau
qua các dấu hai chấm bổ sung ở cặp ngoài, thẻ mở đơn lẻ không khớp giữ nguyên theo nghĩa đen
với giới hạn độ sâu được áp dụng trước khi làm phẳng, rào chắn khối mã/toán/HTML thô giữ nguyên vẹn,
và khung chú thích ngay sau chú thích HTML hoàn chỉnh hoặc thẻ `<div>` ghép cặp đơn giản;
các khối HTML phức tạp yêu cầu một dòng trống; hồ sơ mặc định `'research'` xử lý tiêu đề
theo nghĩa đen). Trình đọc và trình soạn thảo kết xuất thông qua phần phụ thuộc KaTeX đã khai báo
của Prism; trình phân tách token Markdown được đóng gói sẵn cùng Prism. Phía sử dụng không cần
ghi đè một phiên bản trình kết xuất thứ hai. Sơ đồ được căn giữa tối đa theo chiều rộng tự nhiên
và thu nhỏ xuống 75% trên màn hình hẹp trước khi cuộn ngang; các trình kết xuất tùy chỉnh có thể
dùng chung cách tính kích thước này qua `diagramMediaStyle(viewBox, fit)` và
`useDiagramFontRevision(fontFamily)` từ `@omnitron-dev/prism/components/doc-layout`.

## Một hệ thống trực quan thống nhất {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Màu sắc được lấy từ `theme.palette`; bán kính bo góc của trình soạn thảo và đồ thị lấy từ
`theme.shape.borderRadius`. Hãy ghi đè các giá trị này thông qua
[giao diện Prism](./theme.md), thay vì thêm CSS toàn cục cho `button` hay `input`.
Các thành phần khoa học cũng cung cấp hai biến CSS kế thừa:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Biến đầu tiên điều khiển đường viền cấu trúc. Biến thứ hai điều khiển tiêu điểm bàn phím
và chỉ báo vị trí chèn của trình soạn thảo. Việc chọn vùng sẽ đổi màu mà không làm dịch
chuyển bố cục. Các nút, điều khiển, cạnh của React Flow và chỉ mục có thể tìm kiếm đều kế thừa
cùng bảng màu đó. Các điều khiển canvas gốc vẫn giữ phạm vi trong đồ thị.

`className` và `sx` cho phép kết hợp theo từng thực thể. Nhãn của đồ thị và trình soạn thảo
có thể cấu hình được; truyền vào một đối tượng `labels` để bản địa hóa các điều khiển của chúng.
Slot `renderDetails` của đồ thị có thể chứa thông tin phiên bản và xác minh đặc thù của ứng dụng
mà không gắn chặt Prism với backend của ứng dụng đó.

## Tách biệt ngữ nghĩa tài liệu và ngữ nghĩa tri thức {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

`ResearchEditor` nhận vào `initialSource`. Callback `onChange` của nó trả về một
`ResearchSnapshot`; gọi `getSource()` để lấy chính xác mã nguồn hiện tại.
Phương thức mệnh lệnh `ResearchEditorHandle.getSnapshot()` đọc cùng trạng thái đó,
bao gồm cả giao dịch được gửi gần nhất. Nếu một bộ lọc ProseMirror từ chối giao dịch
chỉnh sửa tài liệu, mã nguồn khối hoặc liên kết, trình soạn thảo sẽ phát ra
`source_rejected` và giữ hộp thoại chỉnh sửa mở nguyên với nội dung người dùng đã nhập.
Hãy thay thế React key khi tải một ấn bản khác, hoặc đối soát rõ ràng bản nháp hiện có
trước khi thay thế. `readOnly` vô hiệu hóa việc chỉnh sửa ngay trên bề mặt contenteditable.

Các widget khoa học đã đăng ký sử dụng các mục type/version tường minh. Một tài liệu
không thể cấp quyền cho các widget thực thi mới. Các khối nguồn không được hỗ trợ vẫn được
bảo toàn, và việc thay đổi registry widget của ứng dụng chủ không làm mất bản nháp.

`KnowledgeGraph` nhận `KnowledgeGraphData` với danh tính thực thể và quan hệ ổn định.
Các quan hệ có cổng đầu vào/đầu ra có thứ tự: chúng không bị làm phẳng thành các cạnh nối
từng cặp tùy ý. Thành phần này xác thực các tham chiếu trước khi chiếu và giới hạn vùng lân cận
được hiển thị bằng `visibleBudget`. Các quan hệ bị lược bỏ được đếm một cách tường minh.
Thao tác kéo sẽ thay đổi tọa độ trực quan thông qua `onLayoutChange`; nó không làm thay đổi
quan hệ tri thức.

Vai trò của cạnh được đo đạc và đặt cùng nhau, với các hộp nhãn không chồng lấn và cũng tránh
vùng bao của nút. Đường dẫn nét chấm giữ nguyên sự liên kết với các nhãn bị dịch vị trí; các
vai trò lặp lại không bao giờ bị gộp chung. `edgeLabelGap` và `edgeLabelMaxWidth` cấu hình
khoảng cách và ngắt dòng. Chế độ thu phóng vừa khung nhìn tính cả phạm vi nhãn.
Nhấp vào một đường sẽ chọn quan hệ tương ứng; kéo tiếp tục chỉ thay đổi tọa độ. Việc mở rộng
đồ thị sẽ mở ra hộp thoại toàn màn hình có tên trợ năng lấy từ tiêu đề đồ thị hiển thị
(`labels.title`), và nhấn Escape hoặc Thu gọn sẽ khôi phục tiêu điểm bàn phím về nút Mở rộng
nội tuyến (`labels.expand` / `labels.collapse`).

Ứng dụng chủ sở hữu việc lưu trữ bền vững, phân quyền, chọn phiên bản và kiểm tra chứng minh.
Một lựa chọn trực quan hay công thức đã kết xuất không phải là chứng chỉ chứng minh. Hãy cung
cấp trạng thái đã xác minh và thông tin chẩn đoán từ ứng dụng chủ thông qua `renderDetails`
và các thành phần Prism thông thường.

## Công thức toán học tại chỗ {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

Công thức nội dòng và công thức hiển thị khối mở trực tiếp bên trong tài liệu. Nhấp vào một
công thức, hoặc đi vào công thức nội dòng liền kề bằng phím mũi tên. `Ctrl/Command + Shift + M`
chèn một công thức nội dòng. `Escape` hoặc `Enter` quay trở lại tài liệu;
`Shift + Enter` vẫn dành riêng cho MathLive. Các phím mũi tên ở biên sẽ điều hướng ra khỏi
công thức. Một công thức hiển thị khối không có đoạn văn bản liền kề nào có thể tới sẽ tạo một
đoạn văn bản có thể chỉnh sửa khi thoát ra. Các chỉnh sửa công thức tham gia vào lịch sử
hoàn tác/làm lại của tài liệu, bao gồm cả chỉnh sửa từ trường mã nguồn LaTeX.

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

`math.labels` bản địa hóa các điều khiển của ứng dụng chủ; `math.locale` chọn ngôn ngữ cho
MathLive. MathLive sử dụng ngôn ngữ và bàn phím ảo ở cấp độ toàn tài liệu. Các trình soạn thảo
trên cùng một trang nên dùng chung ngôn ngữ của ứng dụng. Ứng dụng chủ có thể cấu hình macro,
phím tắt nội dòng và tổ hợp phím thông qua `math.options`. Đây là các thiết lập ban đầu đáng
tin cậy: hãy gắn lại (remount) ô nhập để thay thế chúng. Văn bản tài liệu được nhập vào không
bao giờ cung cấp cấu hình có thể thực thi.

`MathInput` cũng có thể được sử dụng độc lập. Truyền vào `value` và `onChange` được kiểm soát;
trả về `false` sẽ từ chối chỉnh sửa một cách đồng bộ. `onExit` trả tiêu điểm về cho ứng dụng
chủ, và `onHistory` ủy quyền hoàn tác/làm lại cho lịch sử giao dịch của nó. `readOnly`, nhãn
và giá trị vẫn giữ tính phản ứng. Ứng dụng chủ sở hữu việc lưu trữ bản nháp và giải quyết xung đột.

Bộ máy trực quan là [MathLive](https://mathlive.io/mathfield/guides/integration/), được tải ở lần
chỉnh sửa đầu tiên. Phông chữ được đóng gói cục bộ; thành phần này không tải tài nguyên từ CDN,
tệp âm thanh hay bộ máy tính toán. Các điều khiển MUI và màu sắc bàn phím kế thừa giao diện Prism.
Một bộ làm sạch bảo toàn bố cục toán học, vùng nhận dữ liệu nhập có thể chỉnh sửa và các biểu
tượng SVG cục bộ trong khi loại bỏ markup chủ động và tham chiếu tài nguyên bên ngoài. Nếu việc
tải phần trực quan thất bại, trường mã nguồn LaTeX vẫn có thể sử dụng được.

Một khối không bị chạm tới vẫn giữ nguyên chính xác mã nguồn của nó, kể cả ký tự xuống dòng.
Một khối đã chỉnh sửa được tuần tự hóa thành Markdown/LaTeX; các khối lân cận không bị chỉnh
sửa vẫn giữ nguyên từng byte. Siêu dữ liệu toán học không được hỗ trợ vẫn nằm trong trình soạn
thảo khối bảo toàn mã nguồn. Một ô trống trực quan được lưu tường minh dưới dạng `\placeholder{}`.
Lỗi cú pháp vẫn hiển thị cùng mã nguồn của chúng. Các giới hạn đầu vào và tài liệu sẽ từ chối
thay đổi một cách nguyên tử thay vì lưu một biểu thức bị cắt bớt.

Đây là việc chỉnh sửa ký hiệu. Nó không thiết lập sự tương đương toán học, không xác thực phép
chứng minh hay cấp chứng chỉ; các tác vụ đó thuộc về dịch vụ xác minh của ứng dụng chủ. Giới hạn
độ dài không thiết lập giới hạn thời gian cho LaTeX tùy ý hoặc các macro đáng tin cậy do người dùng
tự định nghĩa.

### Huy hiệu quan sát trong đồ thị tri thức {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` và `KnowledgeRelation` chấp nhận thuộc tính tùy chọn `badges: readonly KnowledgeBadge[]`.
Mỗi huy hiệu có một `label` và một `tone` MUI tùy chọn (`default`, `info`, `success`, `warning`, `error`).
Canvas và chỉ mục kết xuất cùng các chip MUI tự xuống dòng giống nhau; văn bản huy hiệu tham gia
vào tìm kiếm chỉ mục. Việc cập nhật các quan sát vẫn bảo toàn danh tính đối tượng, trạng thái chọn
và cấu trúc liên kết.

Huy hiệu là các quan sát do ứng dụng chủ cung cấp. Prism không suy diễn tính hợp lệ của phép
chứng minh hay tính cập nhật của phụ thuộc từ màu sắc, quan hệ hay một bố cục thành công. Hãy tách
biệt các chiều độc lập, ví dụ `Judgment verified` và `Review dependencies`, và giữ nguyên danh
tính quan sát chính xác trong trình kiểm tra.

Sử dụng `useKnowledgeNavigation` từ `@omnitron-dev/prism/components/knowledge-graph`
khi điều hướng các vùng lân cận lồng nhau (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) để tiêu điểm và giới hạn cổng lặp lại
luôn ổn định xuyên suốt các lần chuyển đổi đồ thị. Cùng đường dẫn con đó xuất khẩu các tiện ích
mô hình đồ thị `validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph` và
`defaultKnowledgeGraphLabels` để xác thực và chiếu các góc nhìn giới hạn bên ngoài React.

## Cộng tác chỉnh sửa, bản nháp và quy trình đánh giá {#collaborative-editing-and-reviews}

Khi kết hợp với [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` cung cấp các thành phần cơ sở
đầu-cuối cho cộng tác chỉnh sửa và đánh giá xuất bản:

- **Cộng tác trực tiếp & bản nháp ngoại tuyến:** `CollaborativeResearchEditor` bao bọc
  `ResearchEditor` cùng với `ResearchCollaboration` và
  `createNetronResearchTransport`, truyền phát các chỉnh sửa theo vùng, lựa chọn của đồng nghiệp
  (`ResearchPeerSelection`), lịch sử phiên bản (`ResearchHistoryTransport`) và
  xử lý xung đột ở cấp độ vùng (`ResearchMergePlan`), đồng thời lưu trữ
  bền vững các bản nháp ngoại tuyến thông qua `openResearchDraft` và `listResearchDrafts`
  (ném ra `ResearchDraftConflictError` hoặc `ResearchDraftRevokedError` đối với
  các phiên đồng thời hoặc đã bị thu hồi).
- **Bài viết lớn, sơ đồ, đối chiếu & toán học trực quan:** `createResearchArticle` /
  `createResearchArticleAsync` lập chỉ mục các bản thảo khoa học lớn thành
  các trang định vị theo mã nguồn (`ResearchArticle`, `ResearchComparison` — hỗ trợ
  `initialChangeIndex`, `changeIndex` / `onChangeIndexChange(index, change)` được kiểm soát
  và `renderChangeActions(change, index)` — `ResearchDiagram` độc lập với
  `embeddedMedia?: 'inline' | 'text'` cho phép dùng lưu đồ thuần văn bản nghiêm ngặt trước khi
  tải Mermaid trong khi vẫn giữ các engine không phải Mermaid ở dạng khối mã nguồn,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; khi một
  `signal` được cung cấp cho `createResearchArticleAsync`, nó nhường một microtask
  trước lần phân tích cú pháp đồng bộ đầu tiên để các chỉnh sửa cùng lượt bị thay thế có thể bỏ qua xử lý và
  xóa bộ định thời ngay lập tức khi hủy), trong khi `ResearchEditor` hỗ trợ chỉnh sửa
  xuyên suốt các trang bài viết, tái cấu trúc bảng trong TipTap và giữ lại bản nháp phương trình
  qua các lần lập chỉ mục lại.
- **Thảo luận, đề xuất & quy trình xử lý:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` và `ResearchNotifications` kết nối
  các luồng thảo luận neo theo đoạn văn, lượt nhắc `@`, các thay đổi được đề xuất và trạng thái phê duyệt
  nhiều giai đoạn tới các lớp truyền tải RPC của Titan-Lumen.
- **Luồng đánh giá, phân tích & hộp thư đến:** `ResearchRouteBuilder` chỉnh sửa các luồng
  phê duyệt lồng nhau có điều kiện và các giai đoạn người đánh giá (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` và `ResearchReviewInsights`
  lọc các cửa sổ đánh giá trực tiếp (giới hạn số lượt tải trang đồng thời tối đa 2 lượt mỗi
  lần truy cập và gộp các lượt làm mới nối tiếp), điều hướng từ các thanh xu hướng tới tài liệu
  tương ứng và xuất các báo cáo CSV/JSON được cấp quyền (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` và `ResearchInbox`
  hiển thị các mục hộp thư đến cá nhân và đồng bộ hóa xác nhận đã đọc qua Netron.

```tsx
import {
  createResearchArticle,
  createResearchQuoteMapper,
  type ResearchChange,
  type ResearchRevision,
} from '@omnitron-dev/prism/components/research';
import {
  openResearchDraft,
  ResearchDraftConflictError,
  createResearchRoute,
  type ResearchDraftScope,
  type ResearchRouteDesigner,
} from '@omnitron-dev/prism/components/research-editor';
import { validateKnowledgeGraph, type KnowledgeGraphData } from '@omnitron-dev/prism/components/knowledge-graph';

export function inspectManuscript(
  base: ResearchRevision,
  next: ResearchRevision,
  changes: readonly ResearchChange[],
  designer: ResearchRouteDesigner,
  graph: KnowledgeGraphData,
) {
  const article = createResearchArticle(next.source, { documentId: 'paper-1' });
  const quoteMapper = createResearchQuoteMapper(base, next, changes);
  const route = createResearchRoute(designer);
  validateKnowledgeGraph(graph); // throws on invalid entities or relation references
  return { pages: article.pages.length, quoteMapper, route };
}

export async function loadOfflineDraft(scope: ResearchDraftScope) {
  try {
    return await openResearchDraft(scope);
  } catch (err) {
    if (err instanceof ResearchDraftConflictError) return null;
    throw err;
  }
}
```
