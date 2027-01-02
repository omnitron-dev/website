---
sidebar_position: 12
id: "vi/frontend/prism/research"
slug: "/vi/docs/frontend/prism/research"
title: "Không gian làm việc nghiên cứu"
description: "Tài liệu khoa học, chỉnh sửa theo khối và đồ thị tri thức định kiểu với giao diện MUI dùng chung."
locale: "vi"
canonicalId: "frontend/prism/research"
canonicalSha256: "c946942a2327718a"
---

# Không gian làm việc nghiên cứu {#research-workspaces}

Prism cung cấp các thành phần có thể kết hợp độc lập cho các ứng dụng nghiên cứu:

| Thành phần | Import | Trách nhiệm |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Kết xuất Markdown, phương trình, sơ đồ Mermaid độc lập (`embeddedMedia="text"` theo danh sách cho phép nghiêm ngặt dạng lưu đồ văn bản), bài viết nhiều trang được lập chỉ mục, so sánh phân trang (với điều hướng thay đổi được kiểm soát/không kiểm soát và `renderChangeActions`) và trích dẫn ánh xạ nguồn chính xác (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Chỉnh sửa khối khoa học, bảng và phương trình LaTeX trực quan với cộng tác Netron trực tiếp (`ResearchCollaboration`, `createNetronResearchTransport`), bản nháp ngoại tuyến bền vững (`openResearchDraft`, `listResearchDrafts`), lịch sử phiên bản, thảo luận được neo và đề xuất |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter` | `@omnitron-dev/prism/components/research-editor` | Thiết kế quy trình xét duyệt nhiều giai đoạn có điều kiện (`createResearchRoute`, `researchRouteError`), kiểm tra số liệu phân tích và xu hướng xét duyệt (`exportReviewOverview`, `researchReviewMetrics`), và kết xuất thông báo hộp thư đến cá nhân được điều khiển bởi bộ điều khiển không giao diện `ResearchInbox` (`new ResearchInbox(transport)`) |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Kiểm tra thực thể, quan hệ định kiểu và các vùng lân cận lồng nhau với điều hướng giữ tiêu điểm và các cổng giới hạn |

Nhập đường dẫn con `styles.css` tương ứng cho từng thành phần. Kết xuất chúng
trong giao diện Prism của ứng dụng. Các nút, trường tìm kiếm, hộp thoại chèn
và menu khối đều sử dụng MUI, do đó các ghi đè thành phần và thiết lập ngôn ngữ
của ứng dụng cũng được áp dụng bên trong không gian làm việc.

`parseResearchMarkdown` nhận diện các phương trình nội dòng và dạng khối mà không
cần tải trình kết xuất phương trình. Truyền `sourceProfile="docusaurus"` cho
`ResearchDocument` hoặc `parseResearchMarkdown` khi kết xuất các tài liệu có
khai báo neo tiêu đề tường minh `{#id}`, liên kết `#fragment` theo không gian tên
và khung chú thích kiểu Docusaurus (`:::tip[Title]`, `:::tip "Title"`,
`:::tip{title="Title"}`, khung chú thích lồng nhau bằng cách thêm dấu hai chấm ở
cặp ngoài, thẻ mở chưa khớp nguyên văn với giới hạn độ sâu được áp dụng trước khi
làm phẳng, rào chắn giữ nguyên bên trong mã/toán học/HTML thô, và khung chú thích
ngay sau một chú thích HTML hoàn chỉnh hoặc thẻ `<div>` ghép cặp đơn giản; các khối
HTML phức tạp yêu cầu một dòng trống; hồ sơ mặc định `'research'` xử lý tiêu đề
theo nghĩa đen). Trình đọc và trình chỉnh sửa kết xuất thông qua phụ thuộc KaTeX
được khai báo của Prism; bộ tách từ Markdown được đóng gói sẵn cùng Prism. Phía
tiêu thụ không cần ghi đè một phiên bản trình kết xuất thứ hai. Sơ đồ tự động căn
giữa tối đa theo chiều rộng tự nhiên và thu nhỏ xuống 75% trên màn hình hẹp trước
khi cuộn ngang; các trình kết xuất tùy chỉnh có thể dùng chung kích thước tương tự
qua `diagramMediaStyle(viewBox, fit)` và `useDiagramFontRevision(fontFamily)` từ
`@omnitron-dev/prism/components/doc-layout`.

## Một hệ thống trực quan thống nhất {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Màu sắc lấy từ `theme.palette`; bán kính bo góc của trình chỉnh sửa và đồ thị
lấy từ `theme.shape.borderRadius`. Hãy ghi đè các giá trị này thông qua
[giao diện Prism](./theme.md), thay vì thêm CSS toàn cục cho `button` hoặc `input`.
Các thành phần khoa học cũng cung cấp hai biến CSS kế thừa:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Biến đầu tiên điều khiển đường viền cấu trúc. Biến thứ hai điều khiển tiêu điểm
bàn phím và chỉ báo vị trí chèn của trình chỉnh sửa. Việc chọn sẽ thay đổi màu
sắc mà không làm dịch chuyển bố cục. Các nút, bộ điều khiển, cạnh của React Flow
và chỉ mục có thể tìm kiếm đều kế thừa cùng bảng màu này. Các điều khiển canvas
gốc vẫn giữ phạm vi trong đồ thị.

`className` và `sx` cho phép kết hợp theo từng thực thể. Nhãn của đồ thị và
trình chỉnh sửa có thể cấu hình được; truyền một đối tượng `labels` để bản địa hóa
các điều khiển của chúng. Khe `renderDetails` của đồ thị có thể chứa thông tin
xác minh và phiên bản đặc thù của ứng dụng mà không gắn kết Prism với backend
của ứng dụng đó.

## Tách biệt ngữ nghĩa tài liệu và tri thức {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

`ResearchEditor` nhận `initialSource`. Callback `onChange` của nó trả về một
`ResearchSnapshot`; gọi `getSource()` để lấy chính xác mã nguồn hiện tại.
Phương thức mệnh lệnh `ResearchEditorHandle.getSnapshot()` đọc cùng trạng thái đó,
bao gồm cả giao dịch được phân phối gần nhất. Nếu một bộ lọc ProseMirror từ chối
một giao dịch chỉnh sửa tài liệu, mã nguồn khối hoặc liên kết, trình chỉnh sửa sẽ
phát ra `source_rejected` và giữ hộp thoại chỉnh sửa mở với dữ liệu đầu vào của
người dùng được giữ nguyên. Thay thế khóa React khi tải một ấn bản khác, hoặc
đối soát rõ ràng bản nháp hiện có trước khi thay thế nó. `readOnly` vô hiệu hóa
việc chỉnh sửa trên chính bề mặt contenteditable.

Các widget khoa học đã đăng ký sử dụng các mục nhập type/version tường minh. Một
tài liệu không thể cấp quyền cho các widget thực thi mới. Các khối mã nguồn
không được hỗ trợ vẫn được giữ nguyên, và việc thay đổi sổ đăng ký widget của máy
chủ không làm mất bản nháp.

`KnowledgeGraph` nhận `KnowledgeGraphData` với định danh thực thể và quan hệ ổn
định. Các quan hệ có các cổng đầu vào/đầu ra được sắp xếp theo thứ tự: chúng
không bị làm phẳng thành các cạnh ghép đôi tùy ý. Thành phần xác thực các tham
chiếu trước khi chiếu và giới hạn vùng lân cận được hiển thị bằng `visibleBudget`.
Các quan hệ bị lược bỏ được đếm một cách tường minh. Việc kéo thả thay đổi tọa
độ trực quan thông qua `onLayoutChange`; nó không làm thay đổi quan hệ tri thức.

Vai trò của cạnh được đo lường và đặt cùng nhau, với các hộp nhãn không chồng chéo
và cũng tránh đường bao của nút. Các đường dẫn nét đứt giữ nguyên sự liên kết với
các nhãn bị dịch chuyển vị trí; các vai trò lặp lại không bao giờ bị gộp chung.
`edgeLabelGap` và `edgeLabelMaxWidth` cấu hình khoảng cách và ngắt dòng. Chế độ
vừa khung nhìn bao gồm cả phạm vi của nhãn. Nhấp vào một đường sẽ chọn quan hệ;
việc kéo vẫn tiếp tục chỉ thay đổi tọa độ. Việc mở rộng đồ thị sẽ mở một hộp thoại
toàn màn hình có tên trợ năng lấy từ tiêu đề đồ thị hiển thị (`labels.title`),
và nhấn Escape hoặc Thu gọn sẽ khôi phục tiêu điểm bàn phím về nút Mở rộng nội
dòng (`labels.expand` / `labels.collapse`).

Máy chủ sở hữu việc lưu trữ bền vững, quyền hạn, lựa chọn phiên bản và kiểm tra
chứng minh. Một lựa chọn trực quan hoặc phương trình đã kết xuất không phải là
chứng chỉ chứng minh. Hãy cung cấp trạng thái đã xác minh và chẩn đoán từ máy chủ
thông qua `renderDetails` và các thành phần Prism thông thường.

## Phương trình tại chỗ {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

Phương trình nội dòng và dạng khối hiển thị mở trực tiếp bên trong tài liệu. Nhấp
vào một phương trình, hoặc đi vào một phương trình nội dòng liền kề bằng phím mũi
tên. `Ctrl/Command + Shift + M` chèn một phương trình nội dòng. `Escape` hoặc
`Enter` quay trở lại tài liệu; `Shift + Enter` vẫn khả dụng cho MathLive. Các
phím mũi tên ở ranh giới sẽ điều hướng ra khỏi công thức. Một phương trình dạng
khối hiển thị không có phần tử văn bản liền kề có thể tiếp cận sẽ tạo một đoạn
văn bản có thể chỉnh sửa khi thoát ra. Các chỉnh sửa công thức tham gia vào lịch
sử hoàn tác/làm lại của tài liệu, bao gồm cả các chỉnh sửa từ trường nguồn LaTeX.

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

`math.labels` bản địa hóa các điều khiển của máy chủ; `math.locale` chọn ngôn
ngữ của MathLive. MathLive sử dụng ngôn ngữ và bàn phím ảo trên phạm vi toàn tài
liệu. Các trình chỉnh sửa trên cùng một trang nên dùng chung ngôn ngữ của ứng
dụng. Máy chủ có thể cấu hình macro, phím tắt nội dòng và gán phím thông qua
`math.options`. Đây là các thiết lập ban đầu đáng tin cậy: gắn kết lại (remount)
ô nhập liệu để thay thế chúng. Văn bản tài liệu được nhập vào không bao giờ cung
cấp cấu hình có thể thực thi.

`MathInput` cũng có thể được sử dụng độc lập. Cung cấp `value` và `onChange` được
kiểm soát; trả về `false` sẽ từ chối chỉnh sửa một cách đồng bộ. `onExit` trả lại
tiêu điểm cho máy chủ, và `onHistory` ủy thác hoàn tác/làm lại cho lịch sử giao
dịch của nó. `readOnly`, nhãn và giá trị vẫn mang tính phản ứng (reactive). Máy
chủ sở hữu việc lưu trữ bản nháp và giải quyết xung đột.

Bộ máy trực quan là [MathLive](https://mathlive.io/mathfield/guides/integration/),
được tải ở lần chỉnh sửa đầu tiên. Phông chữ được đóng gói cục bộ; thành phần không
tải tài nguyên CDN, tệp âm thanh hay bộ máy tính toán. Các điều khiển MUI và màu
sắc bàn phím kế thừa giao diện Prism. Bộ làm sạch (sanitizer) bảo toàn bố cục toán
học, vùng nhận đầu vào có thể chỉnh sửa và các biểu tượng SVG cục bộ trong khi
loại bỏ mã đánh dấu hoạt động và các tham chiếu tài nguyên bên ngoài. Nếu việc tải
giao diện trực quan thất bại, trường nguồn LaTeX vẫn có thể sử dụng được.

Một khối chưa được chạm tới sẽ giữ nguyên chính xác mã nguồn của nó, bao gồm cả
ký tự kết thúc dòng. Một khối đã chỉnh sửa được tuần tự hóa dưới dạng
Markdown/LaTeX; các khối lân cận chưa được chạm tới vẫn giống hệt nhau từng byte.
Siêu dữ liệu toán học không được hỗ trợ vẫn nằm trong trình chỉnh sửa khối bảo
toàn mã nguồn. Một ô trực quan trống được lưu tường minh dưới dạng
`\placeholder{}`. Các lỗi cú pháp vẫn hiển thị cùng với mã nguồn của chúng.
Giới hạn đầu vào và tài liệu sẽ từ chối thay đổi một cách nguyên tử thay vì lưu
một biểu thức bị cắt cụt.

Đây là việc chỉnh sửa ký hiệu. Nó không thiết lập sự tương đương toán học, xác
thực một chứng minh hay cấp chứng chỉ; các thao tác đó thuộc về dịch vụ xác minh
của máy chủ. Giới hạn độ dài không thiết lập giới hạn thời gian cho LaTeX tùy ý
hoặc các macro đáng tin cậy do người dùng định nghĩa.

### Huy hiệu quan sát trong đồ thị tri thức {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` và `KnowledgeRelation` chấp nhận thuộc tính tùy chọn
`badges: readonly KnowledgeBadge[]`. Mỗi huy hiệu có một `label` và một `tone`
MUI tùy chọn (`default`, `info`, `success`, `warning`, `error`). Canvas và chỉ mục
kết xuất cùng các chip MUI có thể xuống dòng; văn bản huy hiệu tham gia vào tìm
kiếm chỉ mục. Việc cập nhật các quan sát vẫn bảo toàn định danh đối tượng, lựa
chọn và cấu trúc liên kết tới.

Huy hiệu là các quan sát do máy chủ cung cấp. Prism không suy diễn tính hợp lệ
của chứng minh hay tính cập nhật của phụ thuộc từ màu sắc, quan hệ hay một bố
cục thành công. Hãy giữ các chiều độc lập tách biệt với nhau, ví dụ
`Judgment verified` và `Review dependencies`, và giữ nguyên chính xác định danh
quan sát trong trình kiểm tra.

Sử dụng `useKnowledgeNavigation` từ `@omnitron-dev/prism/components/knowledge-graph`
khi điều hướng các vùng lân cận lồng nhau (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) để tiêu điểm và giới hạn
cổng lặp lại duy trì tính nhất quán qua các lần chuyển đổi đồ thị. Cùng đường
dẫn con đó xuất ra các tiện ích mô hình đồ thị `validateKnowledgeGraph`,
`projectKnowledgeGraph`, `incidenceGraph` và `defaultKnowledgeGraphLabels` để
xác thực và chiếu các khung nhìn giới hạn bên ngoài React.

## Chỉnh sửa cộng tác, bản nháp và quy trình xét duyệt {#collaborative-editing-and-reviews}

Khi kết hợp với [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` cung cấp các thành phần nền tảng hoàn chỉnh từ đầu đến cuối
cho chỉnh sửa cộng tác và xét duyệt xuất bản:

- **Cộng tác trực tiếp và bản nháp ngoại tuyến:** `CollaborativeResearchEditor` bọc
  `ResearchEditor` cùng `ResearchCollaboration` và
  `createNetronResearchTransport`, truyền phát các chỉnh sửa theo vùng, vùng chọn của cộng tác viên
  (`ResearchPeerSelection`), lịch sử phiên bản (`ResearchHistoryTransport`) và
  giải quyết xung đột ở cấp độ vùng (`ResearchMergePlan`), đồng thời lưu trữ bền vững
  các bản nháp ngoại tuyến thông qua `openResearchDraft` và `listResearchDrafts`
  (ném ra `ResearchDraftConflictError` hoặc `ResearchDraftRevokedError` đối với các phiên
  đồng thời hoặc đã bị thu hồi).
- **Bài viết lớn, sơ đồ, so sánh và công thức toán trực quan:** `createResearchArticle` /
  `createResearchArticleAsync` lập chỉ mục các bản thảo khoa học lớn thành các trang
  được định vị theo mã nguồn (`ResearchArticle`, `ResearchComparison` — hỗ trợ
  `initialChangeIndex`, `changeIndex` / `onChangeIndexChange(index, change)` được kiểm soát
  và `renderChangeActions(change, index)` — thành phần độc lập `ResearchDiagram` với
  `embeddedMedia?: 'inline' | 'text'` cho phép hiển thị lưu đồ thuần văn bản nghiêm ngặt trước khi
  tải Mermaid trong khi vẫn giữ nguyên các engine không phải Mermaid dưới dạng khối mã nguồn,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; khi truyền
  `signal` vào `createResearchArticleAsync`, hàm sẽ nhường một microtask
  trước lần phân tích cú pháp đồng bộ đầu tiên để các chỉnh sửa thay thế trong cùng lượt bỏ qua phần việc dư thừa và
  xóa bộ đếm thời gian ngay lập tức khi hủy), trong khi `ResearchEditor` hỗ trợ chỉnh sửa
  xuyên suốt các trang bài viết, tái cấu trúc bảng trong TipTap và giữ lại bản nháp phương trình
  qua các lần lập chỉ mục lại.
- **Thảo luận, đề xuất và quy trình làm việc (kiểu cấu hình/truyền tải):** các
  interface TypeScript `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow` và `ResearchNotifications` (các export chỉ có kiểu được truyền dưới dạng
  props cho `CollaborativeResearchEditor`) kết nối các chuỗi thảo luận gắn với đoạn văn,
  lượt nhắc `@`-mentions, các thay đổi được đề xuất và trạng thái phê duyệt nhiều giai đoạn tới các kênh
  truyền tải RPC của Titan-Lumen.
- **Tuyến xét duyệt, phân tích và hộp thư đến:** `ResearchRouteBuilder` chỉnh sửa các
  tuyến phê duyệt lồng nhau có điều kiện và các giai đoạn của người xét duyệt (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` và `ResearchReviewInsights`
  lọc các khung thời gian xét duyệt trực tiếp (giới hạn số lượt tải trang đồng thời tối đa là 2 cho mỗi
  lần truy cập và gộp các lần làm mới nối tiếp), điều hướng từ các thanh xu hướng đến tài liệu
  tương ứng và xuất báo cáo CSV/JSON được cấp quyền (`exportReviewOverview`,
  `researchReviewMetrics`); `<ResearchNotificationCenter inbox={...} />` kết xuất
  các mục hộp thư đến cá nhân được điều khiển bởi lớp controller phi giao diện `ResearchInbox`
  (`new ResearchInbox(transport)`), lớp này đồng bộ hóa biên nhận đã đọc qua Netron.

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
  ResearchDraftRevokedError,
  createResearchRoute,
  type ResearchDraft,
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
  const store = await openResearchDraft(scope);
  try {
    return await store.load();
  } catch (err) {
    if (err instanceof ResearchDraftRevokedError) return null;
    throw err;
  } finally {
    store.close();
  }
}

export async function saveOfflineDraft(scope: ResearchDraftScope, draft: ResearchDraft) {
  const store = await openResearchDraft(scope);
  try {
    await store.save(draft);
    return true;
  } catch (err) {
    if (err instanceof ResearchDraftConflictError || err instanceof ResearchDraftRevokedError) {
      return false;
    }
    throw err;
  } finally {
    store.close();
  }
}
```
