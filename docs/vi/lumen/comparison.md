---
id: "vi/lumen/comparison"
slug: "/vi/docs/lumen/comparison"
title: "So sánh kỹ thuật Lumen"
description: "So sánh Lumen với các hệ thống tài liệu khác theo mô hình biên soạn, kết xuất, tìm kiếm và nhu cầu xuất bản."
locale: "vi"
canonicalId: "lumen/comparison"
canonicalSha256: "218e16b3a5c8c91e"
---

# So sánh kỹ thuật Lumen {#lumen-engineering-comparison}

Lumen là trình biên dịch tài liệu, trình xuất bản tĩnh và tích hợp dịch vụ tùy chọn trong Omnitron. Việc so sánh hữu ích giữa Lumen với các công cụ khác tập trung vào những gì thực thi, những gì tác giả có thể diễn đạt, dữ liệu đi về đâu và những gì một đội ngũ phải bảo trì. Các tính năng tương đồng không đồng nghĩa với nguồn gốc chung hay sự phụ thuộc về mặt kiến trúc.

Phần so sánh này dựa trên các ranh giới gói đã triển khai của Lumen và tài liệu chính thức được dẫn nguồn của các hệ thống khác. Bài viết không xếp hạng tốc độ, kích thước gói hay mức độ bảo mật chưa được đo lường. Docusaurus đề cập đến dòng phiên bản 3.x đã được ghi trong tài liệu; các tên khác chỉ định danh dự án chứ không khẳng định về bản phát hành mới nhất của chúng.

## Cách đọc bảng so sánh {#how-to-read-the-comparison}

**Đã triển khai** nghĩa là một cơ chế hiện hữu có thể được xác định trong các điểm vào công khai và phần triển khai của Lumen. **Tích hợp** nghĩa là ứng dụng chủ phải lắp ghép, cấu hình hoặc xác minh cơ chế đó. **Thiếu quy trình** nghĩa là cấu hình và CLI hiện tại của Lumen chưa cung cấp tính năng đầu-cuối. Một tên kiểu dữ liệu hay trường cấu hình quen thuộc không biến một tác vụ tích hợp thành một quy trình hoàn chỉnh.

| Tiêu chí | Ranh giới hiện tại của Lumen |
| --- | --- |
| Kết xuất và islands | **Đã triển khai:** HTML tĩnh cùng các React island đã đăng ký dưới một ngữ cảnh dùng chung, với các kích hoạt load/idle/visible/interaction |
| Biên soạn và xác thực nội dung | **Đã triển khai:** AST Markdown/PDX, các prop literal cho widget, kiểm tra định tuyến/liên kết/neo và các cổng kiểm soát có thể cấu hình. **Tích hợp:** rà soát hành vi và biên dịch các ví dụ có import |
| Định kiểu | **Đã triển khai:** AST/cấu hình có kiểu dữ liệu, các union định danh công khai và Twoslash tùy chọn. **Giới hạn:** các khối mã không được kiểm tra kiểu tự động dựa trên các SDK đã cài đặt |
| Tìm kiếm và quyền riêng tư | **Đã triển khai:** đầu ra Pagefind cục bộ từ phép chiếu công khai. **Tích hợp:** quy tắc truy cập của máy chủ lưu trữ, chính sách bộ nhớ đệm và mọi nhà cung cấp bổ sung |
| Bản địa hóa và phiên bản | **Đã triển khai:** siêu dữ liệu ngôn ngữ và kiểm tra bản dịch lỗi thời. **Thiếu quy trình:** định tuyến ngôn ngữ/phiên bản tự động, bản chụp phát hành và bộ chọn. **Từ 0.4.13:** Pagefind lập chỉ mục từng tài liệu theo ngôn ngữ chuẩn của nó. Tìm kiếm phía máy chủ hiện chưa áp dụng tùy chọn ngôn ngữ của nó |
| Minh họa tương tác | **Đã triển khai:** các thành phần đã đăng ký và thực thi QuickJS cô lập. **Tích hợp:** gắn kết mã nguồn/xem trước, tương thích SSR và kiểm thử trình duyệt trong trang |
| Kiểm soát mở rộng | **Đã triển khai:** các cổng kiểm soát tùy chỉnh, bố cục tin cậy, sổ đăng ký island và các API trình phân tích cú pháp/trình kết xuất tách biệt. **Tích hợp:** bảo trì và kiểm định các phần mở rộng đó |
| Triển khai và bằng chứng | **Đã triển khai:** xuất bản tĩnh và xuất PDF/kiểu dữ liệu riêng biệt. **Tích hợp:** lưu trữ, các dịch vụ Titan có xác thực, cài đặt phụ thuộc có thể tái lập và xác minh tạo tác |

[Hướng dẫn kiến trúc](./architecture.md) nêu rõ các ranh giới mã nguồn đứng sau những khẳng định này. [Trang trình diễn](./showcase.md) cho thấy các tương tác thực tế thay vì chỉ gắn nhãn năng lực.

## Mô hình kết xuất và thành phần {#rendering-and-component-models}

| Hệ thống | Mô hình tài liệu và kết xuất | Hệ quả đối với tài liệu tham chiếu tương tác |
| --- | --- | --- |
| Lumen | Cây Markdown/PDX có kiểu dữ liệu, xuất bản tĩnh, sổ đăng ký React island tường minh | Tác giả truyền dữ liệu cho các thành phần được phê duyệt; trang web sở hữu mã thành phần và cơ chế kích hoạt |
| Docusaurus 3 | MDX biên dịch thành các thành phần React; các plugin Node và giao diện React giao tiếp qua pipeline dựng | Một ứng dụng tài liệu React với phạm vi thành phần MDX và khả năng tùy biến giao diện. [MDX](https://docusaurus.io/docs/markdown-features/react), [kiến trúc](https://docusaurus.io/docs/advanced/architecture) |
| Astro Starlight | Astro kết xuất các thành phần thành HTML theo mặc định; các chỉ thị `client:*` cho phép thành phần chạy hành vi trên trình duyệt | Phù hợp trực tiếp cho tài liệu chủ yếu ở dạng tĩnh với các vùng tương tác chọn lọc, bao gồm cả React thông qua tích hợp của nó. [Astro islands](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | Các nguồn nội dung cấp dữ liệu cho Core và UI; Fumadocs MDX biến tài liệu thành các thành phần React và dữ liệu có cấu trúc | Kết hợp tài liệu bên trong một framework React tự chọn. Tài liệu hiện tại cung cấp nhiều hơn chứ không chỉ tích hợp riêng cho Next.js. [Giới thiệu](https://www.fumadocs.dev/docs), [MDX](https://www.fumadocs.dev/docs/mdx) |
| VitePress | Markdown được xử lý như một thành phần đơn tệp Vue; các vùng tĩnh được tối ưu loại bỏ khỏi JavaScript trang ban đầu và bỏ qua khi hydrate | Dùng các thành phần Vue và logic trong trang, tuân thủ tương thích SSR. React island không phải là mô hình thành phần được ghi trong tài liệu của hệ thống này. [Vue trong Markdown](https://vitepress.dev/guide/using-vue) |
| Rspress | Tài liệu tĩnh dựa trên Rspack với React và MDX | Dùng các thành phần React trong tài liệu cùng mô hình mở rộng giao diện/dựng có sẵn. [Giới thiệu](https://rspress.rs/guide/start/introduction) |
| Mintlify | Các trang MDX có thể chứa thành phần JSX/TSX tùy chỉnh và trạng thái phía client | Môi trường thành phần được ghi trong tài liệu của hệ thống này có các ràng buộc: hook được chèn sẵn, các gói bên thứ ba đã cấu hình, không hỗ trợ export mặc định, không hỗ trợ import động hoặc `React.lazy`. [Các thành phần React](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Markdown và các ô mã thực thi tạo ra tài liệu và trang web | Quy trình biên soạn trung tâm của hệ thống này gắn kết phần tường thuật với tính toán; dùng các cơ chế đầu ra tương tác của nó cho ngôn ngữ/runtime đã chọn. [Tùy chọn thực thi](https://quarto.org/docs/computations/execution-options.html), [trang web](https://quarto.org/docs/websites/) |
| MyST | MyST Markdown và các notebook tạo thành một mô hình tài liệu có cấu trúc; các giao diện web mang lại trải nghiệm đọc sách/bài viết | Đánh giá việc kết hợp tài liệu khoa học và tái sử dụng notebook song song với tùy biến giao diện. Điều này đề cập đến MyST CLI, không chỉ riêng trình phân tích cú pháp Sphinx tách biệt. [Tổng quan](https://mystmd.org/guide), [giao diện](https://mystmd.org/guide/website-templates) |

Cả Lumen và Astro đều công khai ranh giới kích hoạt tường minh, nhưng chúng là các bản triển khai tách biệt với API cấu hình và mở rộng khác nhau. Ngữ cảnh React dùng chung của Lumen có ý nghĩa khi nhiều điều khiển Prism cần cùng một giao diện hoặc provider. Mô hình được ghi trong tài liệu của Astro cũng hỗ trợ các thành phần độc lập và nhiều framework UI. Không nhận xét nào trong số này khẳng định một kết quả hiệu năng mang tính phổ quát.

## Biên soạn, xác thực và định kiểu {#authoring-validation-and-typing}

Mã nguồn tài liệu của Lumen là dữ liệu có cấu trúc. PDX cho phép các prop literal cho các widget đã đăng ký, trong khi một mô-đun TypeScript thông thường chứa phần triển khai tin cậy của chúng. Điều đó thu hẹp những gì một tài liệu có thể thực thi, đồng thời cũng có nghĩa là các lệnh import MDX tùy ý và biểu thức JavaScript không phải là tính năng biên soạn có thể dùng ngay. Các cổng kiểm soát của CLI bao phủ các mối quan hệ đã định nghĩa và các hợp đồng mã nguồn được chọn; `codeExamplesGate` không biên dịch các đoạn mã. Xem [những gì các bước kiểm tra chứng minh](./architecture.md#what-checks-prove).

Docusaurus và Rspress đặt việc biên soạn React/MDX làm trọng tâm. Docusaurus hỗ trợ các lệnh import và phạm vi thành phần toàn cục; Rspress mô tả Markdown, MDX và các thành phần React như một phần trong mô hình biên soạn của mình. Điều này hữu ích khi tác giả bảo trì mã UI song song với văn bản. Phần tích hợp vẫn phải quyết định cách mã được import được kiểm tra kiểu và chạy thử. [Docusaurus MDX](https://docusaurus.io/docs/markdown-features/react), [Hướng dẫn Rspress](https://rspress.rs/guide/start/introduction).

Starlight chấp nhận Markdown kèm siêu dữ liệu trang bắt buộc và cung cấp MDX hoặc Markdoc với cú pháp tương ứng của từng loại. Danh mục plugin của hệ thống này tách biệt trình xác thực liên kết từ cộng đồng và tích hợp TypeDoc. Không nên đồng nhất siêu dữ liệu hợp lệ theo lược đồ với tính đúng đắn của mã nguồn/API. [Biên soạn nội dung](https://starlight.astro.build/guides/authoring-content/), [plugin](https://starlight.astro.build/resources/plugins/).

Fumadocs MDX cung cấp các bộ sưu tập nội dung có kiểu dữ liệu. Lược đồ bộ sưu tập xác thực frontmatter hoặc siêu dữ liệu, bao gồm các trình xác thực tương thích Standard Schema. Đây là một điểm khác biệt hữu ích so với việc chỉ định kiểu cho cấu hình trang web. Nó vẫn không chứng minh rằng một ví dụ mã hoạt động đúng như mô tả. [MDX](https://www.fumadocs.dev/docs/mdx), [lược đồ bộ sưu tập](https://www.fumadocs.dev/docs/mdx/collections).

Quá trình biên dịch Vue của VitePress cho phép biểu thức template, chỉ thị và logic thành phần trong Markdown. Mintlify hỗ trợ các thành phần React có thể tái sử dụng trong phạm vi các ràng buộc MDX đã nêu trong tài liệu. Với cả hai hệ thống, hãy kiểm thử chính xác các tính năng biên soạn và các phần phụ thuộc mà ví dụ của bạn yêu cầu thay vì giả định hỗ trợ JavaScript không giới hạn. [VitePress](https://vitepress.dev/guide/using-vue), [Mintlify](https://www.mintlify.com/docs/customize/react-components).

Các ô thực thi của Quarto cung cấp điều khiển đánh giá và đầu ra. Khả năng biên soạn khoa học của MyST bao gồm siêu dữ liệu có cấu trúc, trích dẫn và tham chiếu chéo. Những tính năng này có giá trị khi một ấn phẩm cần hồ sơ tính toán hoặc học thuật. Lumen có các đối tượng toán học, KaTeX và xuất Typst, nhưng không có pipeline Jupyter/Knitr hay trình hỗ trợ chứng minh tích hợp sẵn. [Thực thi Quarto](https://quarto.org/docs/computations/execution-options.html), [tài liệu khoa học MyST](https://mystmd.org/guide/quickstart-myst-documents).

Với mọi hệ thống, hãy tách biệt bốn bước kiểm tra: cú pháp tài liệu, lược đồ siêu dữ liệu, biên dịch ví dụ và hành vi ví dụ. Các khai báo TypeScript cho một thư viện không tự động bảo đảm cả bốn bước. Một thử nghiệm áp dụng tốt cần đưa vào một liên kết cố tình làm hỏng, một trường không hợp lệ, một lệnh import sai và một khẳng định sai, rồi ghi lại tầng nào bắt được từng lỗi.

## Tìm kiếm và quyền riêng tư {#search-and-privacy}

| Hệ thống | Đường dẫn tìm kiếm được ghi trong tài liệu | Quyết định cần xác thực |
| --- | --- | --- |
| Lumen | Chỉ mục Pagefind và các tài nguyên được dựng từ phép chiếu ẩn danh | Kiểm thử độ liên quan, lượt tải phân mảnh và mọi đầu ra đã xuất bản; tìm kiếm máy chủ có xác thực là một đường dẫn khác |
| Docusaurus 3 | Algolia DocSearch, Typesense, các plugin tìm kiếm cục bộ từ cộng đồng hoặc thành phần tìm kiếm tùy chỉnh | Lựa chọn nhà cung cấp một cách chủ động; hệ thống vốn không bị giới hạn ở SaaS. [Tìm kiếm](https://docusaurus.io/docs/search) |
| Starlight | Pagefind theo mặc định; plugin Algolia DocSearch tùy chọn | Lập chỉ mục cục bộ đã là một tùy chọn tiêu chuẩn tại đây. [Tìm kiếm trang web](https://starlight.astro.build/guides/site-search/) |
| Fumadocs | Tìm kiếm máy chủ tích hợp sẵn hoặc chỉ mục xuất tĩnh dùng với client tĩnh; có sẵn các nhà cung cấp khác | Chế độ tĩnh tải xuống chỉ mục đã xuất, nên kích thước kho tài liệu ảnh hưởng đến chi phí phía client. [Tìm kiếm tích hợp sẵn](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress | MiniSearch trên trình duyệt với nhà cung cấp cục bộ; Algolia và các tích hợp khác là lựa chọn thay thế | Đánh giá việc tách từ, độ liên quan và kích thước chỉ mục tải xuống. [Tìm kiếm](https://vitepress.dev/reference/default-theme-search) |
| Rspress | Tìm kiếm toàn văn tích hợp sẵn sử dụng FlexSearch | Kiểm tra chỉ mục được phát sinh và mọi phần mở rộng tìm kiếm tùy chỉnh. [Giới thiệu](https://rspress.rs/guide/start/introduction) |
| Mintlify | Tìm kiếm tài liệu được quản lý với xếp hạng, loại trừ và trình bày kết quả có thể cấu hình | Kiểm tra cấu hình dịch vụ và quy tắc truy cập. Việc loại trừ một trang khỏi kết quả tìm kiếm không làm cho trang đó không thể truy cập. [Tìm kiếm](https://www.mintlify.com/docs/optimize/search) |
| Quarto | Chỉ mục toàn văn được dựng cục bộ theo mặc định; tùy chọn Algolia lưu trữ đám mây | Đánh giá việc phân phối chỉ mục cục bộ hoặc dịch vụ bên ngoài đã chọn. [Tìm kiếm trang web](https://quarto.org/docs/websites/website-search.html) |
| MyST | Hành vi tìm kiếm thuộc về trang web/giao diện và bản triển khai đã chọn | Kiểm tra hành vi mạng trong bản triển khai cụ thể đó; phần so sánh này không đưa ra khẳng định thiếu căn cứ rằng mọi giao diện MyST đều dùng một công cụ cục bộ cụ thể. [Giao diện](https://mystmd.org/guide/website-templates), [triển khai](https://mystmd.org/guide/deployment) |

Một chỉ mục cục bộ có thể giữ việc xử lý truy vấn trong trình duyệt, nhưng máy chủ lưu trữ vẫn phân phối các trang và tài nguyên. Các công cụ phân tích, thành phần tùy chỉnh và nhà cung cấp bên ngoài có thể làm phát sinh thêm lưu lượng mạng. Ngược lại, một dịch vụ tìm kiếm có thể được tự lưu trữ. Hãy rà soát các yêu cầu thực tế và ranh giới triển khai; cả “tĩnh” lẫn “tìm kiếm cục bộ” đều không chứng minh tính bảo mật cho toàn bộ nội dung.

## Ngôn ngữ địa phương và phiên bản {#locales-and-versions}

| Hệ thống | Quy trình sẵn có hoặc ranh giới tích hợp |
| --- | --- |
| Lumen | Đã có các trường ngôn ngữ địa phương (locale) và chẩn đoán bản dịch lỗi thời. Tuyến đường theo ngôn ngữ địa phương, giao diện đã dịch, ảnh chụp nhanh phiên bản và bộ chọn cần được triển khai ở tầng ứng dụng. Cần xác thực khả năng xử lý ngôn ngữ của Pagefind đã cài đặt; tùy chọn ngôn ngữ tìm kiếm trên máy chủ hiện chưa được áp dụng bắt buộc |
| Docusaurus 3 | Quy ước tệp dịch tích hợp sẵn cùng ảnh chụp nhanh tài liệu và thanh bên theo phiên bản. [i18n](https://docusaurus.io/docs/i18n/introduction), [quản lý phiên bản](https://docusaurus.io/docs/versioning) |
| Starlight | Định tuyến đa ngôn ngữ tích hợp sẵn, nội dung dự phòng và hỗ trợ bố cục từ phải sang trái (RTL). Danh mục chính thức liệt kê tính năng quản lý phiên bản tài liệu là một plugin cộng đồng. [i18n](https://starlight.astro.build/guides/i18n/), [plugins](https://starlight.astro.build/resources/plugins/) |
| Fumadocs | Tính năng i18n của tài liệu phối hợp với framework chủ; các thư mục gốc theo phiên bản có thể dùng chung một trang hoặc các phiên bản có thể triển khai riêng biệt. [Tích hợp i18n](https://www.fumadocs.dev/docs/next/internationalization), [điều hướng phiên bản](https://www.fumadocs.dev/docs/next/navigation) |
| VitePress | Thư mục theo ngôn ngữ địa phương và cấu hình riêng cho từng ngôn ngữ đã được tài liệu hóa. Cần lựa chọn và xác minh riêng chiến lược triển khai và điều hướng cho các phiên bản phát hành. [Quốc tế hóa](https://vitepress.dev/guide/i18n) |
| Rspress | Cấu hình ngôn ngữ và tài liệu/điều hướng theo từng ngôn ngữ; cấu hình đa phiên bản của giao diện mặc định và các thư mục phiên bản. [i18n](https://rspress.rs/guide/basic/i18n), [đa phiên bản](https://rspress.rs/guide/basic/multi-version) |
| Mintlify | Các nhóm điều hướng hỗ trợ bộ chọn phiên bản và tổ chức theo ngôn ngữ. Vòng đời nội dung và quy trình dịch thuật vẫn cần có chính sách biên tập riêng. [Điều hướng](https://www.mintlify.com/docs/organize/navigation) |
| Quarto / MyST | Bắt đầu từ cấu trúc xuất bản và lưu trữ, sau đó kiểm chứng các URL, bộ chọn và đầu ra xuất bản theo ngôn ngữ địa phương/phiên bản theo yêu cầu. Các nguồn tài liệu trang web/giao diện được trích dẫn ở đây chưa thiết lập một quy trình quản lý phiên bản SDK trọn gói tương đương. [Trang web Quarto](https://quarto.org/docs/websites/), [Triển khai MyST](https://mystmd.org/guide/deployment) |

Siêu dữ liệu dịch thuật, nhãn giao diện đã dịch, định tuyến theo ngôn ngữ địa phương và xử lý ngôn ngữ khi tìm kiếm là các tính năng tách biệt nhau. Tương tự, một danh sách thả xuống liên kết hai bản dựng khác với việc tạo và duy trì các ảnh chụp nhanh phiên bản phát hành. Hãy đưa các liên kết sâu cũ, các bản dịch bị thiếu và điều hướng xuyên phiên bản vào quá trình dùng thử.

## Kiểm soát phần mở rộng, triển khai và chi phí kiểm chứng {#extension-control-deployment-and-evidence-cost}

| Lựa chọn | Những gì đội ngũ kiểm soát | Công việc cần tính đến |
| --- | --- | --- |
| Lumen | Các API phân tích cú pháp/chuyển đổi, cổng kiểm tra kho tài liệu, bố cục và các island React tin cậy; đầu ra tĩnh hoặc các dịch vụ Titan tùy chọn | Bảo trì phần mở rộng; kiểm thử mọi đầu ra xuất bản và tương tác; cấu hình tường minh việc lưu trữ có xác thực và các dịch vụ chạy trực tiếp |
| Docusaurus 3 | Vòng đời plugin Node, giao diện và các thành phần React/MDX | Kiểm chứng các thay đổi về plugin/giao diện và nội dung trên tất cả các phiên bản được hỗ trợ. [Kiến trúc](https://docusaurus.io/docs/advanced/architecture) |
| Starlight | Tích hợp Astro, ghi đè giao diện người dùng (UI) và các plugin chính thức/cộng đồng | Xác minh các plugin đã chọn và các tích hợp island/framework. [Mô hình plugin](https://starlight.astro.build/resources/plugins/), [islands](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | Các tiện ích lõi, giao diện người dùng và nguồn nội dung trong một framework đã chọn | Tự làm chủ việc định tuyến/kết xuất của framework, lược đồ nguồn và triển khai tìm kiếm. [Giới thiệu](https://www.fumadocs.dev/docs), [tìm kiếm](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress / Rspress | Mã tài liệu Vue hoặc React, cấu hình giao diện và các phần mở rộng bản dựng | Bảo trì hệ sinh thái thành phần đã chọn và xác minh SSR, tìm kiếm cùng các tích hợp tùy chỉnh. [VitePress](https://vitepress.dev/guide/using-vue), [Rspress](https://rspress.rs/guide/start/introduction) |
| Mintlify | Nội dung kho mã nguồn, các phần mở rộng thành phần được tài liệu hóa và thiết lập dự án được quản lý | Xem xét các ràng buộc của nền tảng và cấu hình dịch vụ; hướng dẫn bắt đầu nhanh của hệ thống sử dụng triển khai được quản lý cùng Git hoặc trình chỉnh sửa web. Điều này không khẳng định rằng mọi tùy chọn xuất bản/lưu trữ khác đều không khả dụng. [Bắt đầu nhanh](https://www.mintlify.com/docs/quickstart), [các thành phần](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Nguồn tài liệu, tùy chọn thực thi và đầu ra xuất bản | Tái tạo môi trường ngôn ngữ và kết quả được sinh ra; hỗ trợ lưu trữ trang web tĩnh. [Thực thi](https://quarto.org/docs/computations/execution-options.html), [xuất bản trang web](https://quarto.org/docs/websites/) |
| MyST | Cấu trúc tài liệu, giao diện và triển khai tĩnh hoặc dạng ứng dụng | Xác minh giao diện và luồng xuất bản đã chọn; hai chế độ triển khai có hành vi và yêu cầu vận hành khác nhau. [Triển khai](https://mystmd.org/guide/deployment) |

Sở hữu một phần mở rộng mang lại quyền kiểm soát hành vi của nó, đồng thời đi kèm trách nhiệm về nâng cấp, khả năng tiếp cận và xử lý lỗi. Dịch vụ được quản lý chuyển một phần công việc đó sang nhà cung cấp nhưng lại đưa vào một hợp đồng dịch vụ. Bản dựng tĩnh loại bỏ yêu cầu về máy chủ ứng dụng khi đọc, nhưng vẫn để lại các phụ thuộc dựng và tài nguyên phía máy khách cần bảo trì. Không có lựa chọn nào loại bỏ hoàn toàn rủi ro phụ thuộc hay chuỗi cung ứng.

## Lựa chọn thông qua một kho tài liệu thử nghiệm nhỏ {#choose-with-a-small-working-corpus}

Đối với cổng thông tin React SDK có sẵn quy trình ảnh chụp nhanh phiên bản phát hành và bản dịch, trước tiên hãy xem xét các quy trình đã được tài liệu hóa của Docusaurus và Rspress. Đối với trang web phần lớn là tĩnh với các client island tường minh và tìm kiếm cục bộ tích hợp sẵn, Starlight là một phương án đối chiếu phù hợp. Đối với tài liệu nhúng vào ứng dụng React, hãy đánh giá cách cấu thành nguồn và giao diện người dùng của Fumadocs. VitePress là lựa chọn phù hợp khi đội ngũ và các ví dụ sử dụng Vue. Quy trình xuất bản được quản lý khiến Mintlify đáng được đánh giá dựa trên các ranh giới về thành phần và dữ liệu theo yêu cầu. Quarto và MyST xứng đáng được dùng thử trực tiếp khi sổ tay (notebook), trích dẫn và đầu ra khoa học là trọng tâm công việc.

Lumen đáng được dùng thử khi cùng một kho tài liệu cần kiểm tra đồ thị, phép chiếu theo đối tượng người đọc, nhiều định dạng xuất bản và các bản minh họa React được kiểm soát bên trong hệ sinh thái Omnitron. Chi phí hiện tại của nó bao gồm việc lắp ghép các quy trình ngôn ngữ địa phương/phiên bản và chứng minh các ví dụ, triển khai cũng như hành vi truy cập đặc thù của trang web. Đây là các nhận định kỹ thuật dựa trên các cơ chế nêu trên, không phải tuyên bố rằng bất kỳ hệ thống nào là tốt nhất trong mọi bối cảnh.

Hãy sử dụng một tài liệu hướng dẫn đại diện, một tham chiếu bị hỏng, một ví dụ có câu lệnh import, một phân vùng bị giới hạn truy cập, một trang đã dịch và một tập kết quả tìm kiếm lớn. Dựng và triển khai chúng theo đúng lộ trình dự kiến của từng ứng viên. Ghi lại các tạo tác đầu ra và phần công việc tích hợp chưa giải quyết song song với các số liệu đo đạc. Cách đó mang lại một hồ sơ quyết định hữu ích hơn nhiều so với việc chỉ đếm tính năng.

## Xem thêm {#see-also}

- [Kiến trúc và xác minh Lumen](./architecture.md)
- [Trường hợp sử dụng và ranh giới triển khai](./use-cases.md)
- [Trang trưng bày hoạt động thực tế](./showcase.md)
- [Biên soạn nội dung](./authoring.md)
- [Triển khai của trang web này](./this-site.md)
