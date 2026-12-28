---
sidebar_position: 12
id: "vi/frontend/prism/research"
slug: "/vi/docs/frontend/prism/research"
title: "Không gian làm việc nghiên cứu"
description: "Tài liệu khoa học, trình soạn thảo theo khối và đồ thị tri thức định kiểu với theme MUI dùng chung."
locale: "vi"
canonicalId: "frontend/prism/research"
canonicalSha256: "c8ee27a7ccd5e363"
---

# Không gian làm việc nghiên cứu {#research-workspaces}

Prism cung cấp các thành phần có thể kết hợp độc lập cho các ứng dụng nghiên cứu:

| Thành phần | Nhập | Trách nhiệm |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Kết xuất Markdown, phương trình, biểu đồ, bài viết nhiều trang có chỉ mục, so sánh phân trang và trích dẫn ánh xạ chính xác nguồn (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Chỉnh sửa các khối khoa học, bảng và phương trình LaTeX trực quan với khả năng cộng tác trực tiếp qua Netron (`ResearchCollaboration`, `createNetronResearchTransport`), bản nháp ngoại tuyến bền vững (`openResearchDraft`, `listResearchDrafts`), lịch sử phiên bản, thảo luận neo theo đoạn và đề xuất chỉnh sửa |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Thiết kế lộ trình đánh giá nhiều giai đoạn có điều kiện (`createResearchRoute`, `researchRouteError`), kiểm tra phân tích và xu hướng đánh giá (`exportReviewOverview`, `researchReviewMetrics`), và quản lý thông báo hộp thư đến cá nhân |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Kiểm tra các thực thể, quan hệ định kiểu và vùng lân cận lồng nhau với cơ chế điều hướng bảo toàn tiêu điểm và các cổng có giới hạn |

Hãy nhập đường dẫn phụ `styles.css` tương ứng cho từng thành phần. Kết xuất chúng
bên dưới theme Prism của ứng dụng. Các nút bấm, trường tìm kiếm, hộp thoại chèn
và menu khối đều sử dụng MUI, nhờ đó các cấu hình ghi đè thành phần và thiết lập
bản địa hóa của ứng dụng cũng được áp dụng bên trong không gian làm việc.

`parseResearchMarkdown` nhận diện các phương trình nội dòng và phương trình khối
mà không cần tải trình kết xuất phương trình. Truyền `sourceProfile="docusaurus"`
vào `ResearchDocument` hoặc `parseResearchMarkdown` khi kết xuất các tài liệu
có khai báo neo tiêu đề `{#id}` tường minh và liên kết `#fragment` theo không
gian tên (hồ sơ mặc định `'research'` xử lý các tiêu đề theo đúng nguyên văn).
Trình đọc và trình soạn thảo kết xuất thông qua dependency KaTeX đã khai báo của
Prism; bộ tách từ Markdown được đóng gói sẵn cùng Prism. Phía tích hợp không cần
ghi đè một phiên bản trình kết xuất thứ hai. Biểu đồ được căn giữa lên đến
chiều rộng tự nhiên của chúng và thu nhỏ xuống 75% trên màn hình hẹp trước khi
cuộn ngang; các trình kết xuất tùy chỉnh có thể dùng chung kích thước tương tự
thông qua `diagramMediaStyle(viewBox, fit)` và `useDiagramFontRevision(fontFamily)`
từ `@omnitron-dev/prism/components/doc-layout`.

## Một hệ thống trực quan thống nhất {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Màu sắc lấy từ `theme.palette`; bán kính bo góc của trình soạn thảo và đồ thị
lấy từ `theme.shape.borderRadius`. Hãy ghi đè các giá trị này thông qua
[theme Prism](./theme.md), thay vì thêm CSS toàn cục cho `button` hoặc `input`.
Các thành phần khoa học cũng cung cấp hai biến CSS kế thừa:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Biến thứ nhất điều khiển ranh giới cấu trúc. Biến thứ hai điều khiển tiêu điểm
bàn phím và chỉ báo vị trí chèn của trình soạn thảo. Việc chọn phần tử sẽ đổi
màu mà không làm dịch chuyển bố cục. Các nút, điều khiển, cạnh của React Flow
và chỉ mục có thể tìm kiếm đều kế thừa cùng một bảng màu này. Các điều khiển
canvas gốc vẫn giữ phạm vi giới hạn trong đồ thị.

`className` và `sx` cho phép tùy biến theo từng thực thể. Nhãn của đồ thị và
trình soạn thảo có thể cấu hình được; truyền một đối tượng `labels` để bản địa
hóa các điều khiển của chúng. Khe cắm `renderDetails` của đồ thị có thể chứa
thông tin phiên bản và xác minh đặc thù của ứng dụng mà không gắn kết Prism
với backend của ứng dụng đó.

## Tách biệt ngữ nghĩa tài liệu và tri thức {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

`ResearchEditor` nhận `initialSource`. Callback `onChange` của nó trả về một
`ResearchSnapshot`; gọi `getSource()` để lấy chính xác mã nguồn hiện tại.
Phương thức mệnh lệnh `ResearchEditorHandle.getSnapshot()` đọc cùng trạng thái
đó, bao gồm cả giao dịch được gửi gần nhất. Thay thế React key khi tải một ấn
bản khác, hoặc đối soát tường minh bản nháp hiện có trước khi thay thế nó.
`readOnly` vô hiệu hóa việc chỉnh sửa trên chính bề mặt contenteditable.

Các widget khoa học đã đăng ký sử dụng các mục type/version tường minh. Một tài
liệu không thể cấp quyền cho các widget thực thi mới. Các khối mã nguồn không
được hỗ trợ vẫn được giữ nguyên, và việc thay đổi registry widget của máy chủ
không làm mất bản nháp.

`KnowledgeGraph` nhận `KnowledgeGraphData` với các định danh thực thể và quan
hệ ổn định. Các quan hệ có các cổng đầu vào/đầu ra được sắp xếp thứ tự: chúng
không bị làm phẳng thành các cạnh cặp tùy ý. Thành phần này xác thực các tham
chiếu trước khi chiếu và giới hạn vùng lân cận hiển thị bằng `visibleBudget`.
Các quan hệ bị lược bỏ sẽ được đếm tường minh. Việc kéo thả làm thay đổi tọa độ
trực quan thông qua `onLayoutChange`; thao tác này không làm thay đổi quan hệ
tri thức.

Các vai trò cạnh được đo đạc và đặt vị trí cùng nhau, với các hộp nhãn không
chồng lấn và cũng tránh vùng bao của nút. Đường dẫn nét đứt duy trì mối liên kết
với các nhãn bị dịch chuyển; các vai trò lặp lại không bao giờ bị gộp chung.
`edgeLabelGap` và `edgeLabelMaxWidth` cấu hình khoảng cách và ngắt dòng. Chế độ
thu phóng vừa khung nhìn bao gồm cả phạm vi của nhãn. Nhấp vào một đường nối sẽ
chọn quan hệ đó; thao tác kéo vẫn chỉ thay đổi tọa độ. Việc mở rộng đồ thị sẽ
mở một hộp thoại toàn màn hình có tên trợ năng lấy từ tiêu đề đồ thị hiển thị
(`labels.title`), và nhấn Escape hoặc Thu gọn sẽ khôi phục tiêu điểm bàn phím về
nút Mở rộng nội dòng (`labels.expand` / `labels.collapse`).

Ứng dụng chủ quản lý việc lưu trữ bền vững, phân quyền, chọn phiên bản và kiểm
tra chứng minh. Một vùng chọn trực quan hoặc một phương trình đã kết xuất không
phải là chứng chỉ chứng minh. Hãy cung cấp trạng thái đã xác minh và chẩn đoán
từ ứng dụng chủ thông qua `renderDetails` và các thành phần Prism thông thường.

## Phương trình trực tiếp tại chỗ {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

Phương trình nội dòng và phương trình khối mở ngay bên trong tài liệu. Nhấp vào
một phương trình, hoặc đi vào một phương trình nội dòng liền kề bằng phím mũi
tên. `Ctrl/Command + Shift + M` chèn một phương trình nội dòng. `Escape` hoặc
`Enter` đưa con trỏ quay lại tài liệu; `Shift + Enter` vẫn khả dụng cho
MathLive. Các phím mũi tên ở biên sẽ điều hướng ra khỏi công thức. Một phương
trình khối không có văn bản liền kề có thể tiếp cận sẽ tạo ra một đoạn văn bản
có thể chỉnh sửa khi thoát ra. Các chỉnh sửa công thức tham gia vào lịch sử
hoàn tác/làm lại của tài liệu, bao gồm cả các chỉnh sửa từ trường mã nguồn
LaTeX.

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
ngôn ngữ cho MathLive. MathLive sử dụng một ngôn ngữ và bàn phím ảo chung cho
toàn bộ tài liệu. Các trình soạn thảo trên cùng một trang nên dùng chung ngôn
ngữ của ứng dụng. Ứng dụng chủ có thể cấu hình các macro, phím tắt nội dòng và
tổ hợp phím thông qua `math.options`. Đây là các thiết lập ban đầu đáng tin
cậy: cần gắn lại ô nhập liệu để thay thế chúng. Văn bản tài liệu được nhập vào
không bao giờ cung cấp cấu hình có thể thực thi.

`MathInput` cũng có thể được sử dụng độc lập. Cung cấp `value` và `onChange` có
kiểm soát; việc trả về `false` sẽ từ chối chỉnh sửa một cách đồng bộ. `onExit`
trả tiêu điểm về lại cho ứng dụng chủ, và `onHistory` ủy quyền hoàn tác/làm lại
cho lịch sử giao dịch của nó. `readOnly`, nhãn và giá trị vẫn mang tính phản
ứng. Ứng dụng chủ sở hữu việc lưu trữ bản nháp và giải quyết xung đột.

Bộ xử lý trực quan là [MathLive](https://mathlive.io/mathfield/guides/integration/),
được tải ở lần chỉnh sửa đầu tiên. Phông chữ được đóng gói cục bộ; thành phần
này không tải tài nguyên từ CDN, tệp âm thanh hoặc bộ tính toán. Các điều khiển
MUI và màu sắc bàn phím kế thừa theme Prism. Bộ làm sạch bảo toàn bố cục toán
học, vùng nhập liệu có thể chỉnh sửa và các biểu tượng SVG cục bộ trong khi loại
bỏ markup chủ động và các tham chiếu tài nguyên bên ngoài. Nếu việc tải giao
diện trực quan thất bại, trường mã nguồn LaTeX vẫn sử dụng được.

Một khối không bị chạm tới sẽ giữ nguyên mã nguồn chính xác của nó, bao gồm cả
ký tự kết thúc dòng. Một khối đã chỉnh sửa được tuần tự hóa thành
Markdown/LaTeX; các khối lân cận không bị chạm tới vẫn giữ nguyên từng byte.
Siêu dữ liệu toán học không được hỗ trợ vẫn nằm trong trình soạn thảo khối bảo
toàn mã nguồn. Một ô trống trực quan được lưu tường minh dưới dạng
`\placeholder{}`. Các lỗi cú pháp vẫn hiển thị kèm theo mã nguồn của chúng.
Các giới hạn về đầu vào và tài liệu sẽ từ chối thay đổi một cách nguyên tử thay
vì lưu một biểu thức bị cắt xén.

Đây là tính năng chỉnh sửa ký hiệu. Nó không thiết lập tính tương đương toán
học, xác thực phép chứng minh hay cấp chứng chỉ; những tác vụ đó thuộc về dịch
vụ xác minh của ứng dụng chủ. Các giới hạn độ dài không thiết lập giới hạn thời
gian cho LaTeX tùy ý hoặc các macro do người dùng tin cậy định nghĩa.

### Nhãn quan sát trong đồ thị tri thức {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` và `KnowledgeRelation` chấp nhận thuộc tính tùy chọn `badges: readonly KnowledgeBadge[]`.
Mỗi nhãn có một `label` và một `tone` MUI tùy chọn (`default`, `info`, `success`, `warning`, `error`).
Canvas và chỉ mục kết xuất cùng loại chip MUI có khả năng xuống dòng; văn bản của nhãn tham gia vào quá trình tìm kiếm chỉ mục.
Việc cập nhật các quan sát vẫn bảo toàn định danh đối tượng, vùng chọn và cấu trúc liên thuộc.

Các nhãn là những quan sát do ứng dụng chủ cung cấp. Prism không suy luận tính hợp lệ của phép chứng minh hay tính cập nhật của phụ thuộc
từ màu sắc, quan hệ hoặc một bố cục thành công. Hãy tách biệt các chiều thông tin độc lập, ví dụ
`Judgment verified` và `Review dependencies`, và giữ nguyên định danh quan sát chính xác trong trình kiểm tra.

Sử dụng `useKnowledgeNavigation` từ `@omnitron-dev/prism/components/knowledge-graph`
khi điều hướng các vùng lân cận lồng nhau (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) để tiêu điểm và giới hạn
cổng lặp lại luôn ổn định qua các lần chuyển đổi đồ thị. Cùng đường dẫn phụ đó
cũng xuất các tiện ích mô hình đồ thị `validateKnowledgeGraph`,
`projectKnowledgeGraph`, `incidenceGraph` và `defaultKnowledgeGraphLabels` để
xác thực và chiếu các khung nhìn có giới hạn bên ngoài React.

## Cộng tác chỉnh sửa, bản nháp và quy trình đánh giá {#collaborative-editing-and-reviews}

Khi kết hợp với [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` cung cấp các thành phần nền
tảng đầu-cuối cho việc chỉnh sửa cộng tác và đánh giá xuất bản:

- **Cộng tác trực tiếp & bản nháp ngoại tuyến:** `CollaborativeResearchEditor`
  bọc `ResearchEditor` cùng `ResearchCollaboration` và
  `createNetronResearchTransport`, truyền phát các chỉnh sửa theo vùng, vùng chọn
  của cộng tác viên (`ResearchPeerSelection`), lịch sử phiên bản
  (`ResearchHistoryTransport`) và giải quyết xung đột ở mức vùng
  (`ResearchMergePlan`), đồng thời lưu trữ bền vững bản nháp ngoại tuyến thông
  qua `openResearchDraft` và `listResearchDrafts` (phát sinh
  `ResearchDraftConflictError` hoặc `ResearchDraftRevokedError` khi phiên làm
  việc đồng thời bị xung đột hoặc đã bị thu hồi).
- **Bài viết lớn, bảng & toán học trực quan:** `createResearchArticle` /
  `createResearchArticleAsync` lập chỉ mục các bản thảo khoa học lớn thành các
  trang được định vị theo mã nguồn (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`),
  trong khi `ResearchEditor` hỗ trợ chỉnh sửa xuyên suốt các trang bài viết,
  tái cấu trúc bảng trong TipTap và giữ lại bản nháp phương trình qua các lần
  lập chỉ mục lại.
- **Thảo luận, đề xuất & quy trình công việc:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` và `ResearchNotifications` kết nối
  các luồng thảo luận neo theo đoạn, lượt nhắc `@`, các thay đổi được đề xuất và
  trạng thái phê duyệt nhiều giai đoạn tới các phương thức vận chuyển RPC của
  Titan-Lumen.
- **Lộ trình đánh giá, phân tích & hộp thư đến:** `ResearchRouteBuilder` chỉnh
  sửa các lộ trình phê duyệt lồng nhau có điều kiện và các giai đoạn người đánh
  giá (`createResearchRoute`, `researchRouteError`); `ResearchReviewDashboard`
  và `ResearchReviewInsights` lọc các khoảng thời gian đánh giá trực tiếp, điều
  hướng từ các thanh xu hướng đến các tài liệu khớp và xuất báo cáo CSV/JSON được
  cấp phép (`exportReviewOverview`, `researchReviewMetrics`);
  `ResearchNotificationCenter` và `ResearchInbox` hiển thị các mục hộp thư đến
  cá nhân và đồng bộ biên nhận đã đọc qua Netron.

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
