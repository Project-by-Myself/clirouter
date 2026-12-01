# Hướng dẫn sử dụng clirouter

clirouter là **cổng AI dùng chung** của công ty. Mọi ứng dụng và công cụ AI (CRM, n8n, Claude Code,
Cursor, Codex…) đều gọi vào **một địa chỉ duy nhất**. clirouter sẽ chuyển tiếp tới nhà cung cấp phù
hợp (Claude, GPT, Gemini, MiniMax, DeepSeek…), tự đổi sang nhà cung cấp khác khi có lỗi, và ghi lại
ai đã dùng bao nhiêu, tốn bao nhiêu tiền.

```
 CRM · n8n · Claude Code · Cursor ...            Claude · GPT · Gemini
              │                                   MiniMax · DeepSeek ...
              ▼                                           ▲
     ┌──────────────────── clirouter ───────────────────────┐
     │ kiểm tra key → chọn model/combo → chọn tài khoản →   │
     │ gửi đi (lỗi thì tự chuyển sang nơi khác) → ghi log   │
     └──────────────────────────────────────────────────────┘
```

> Ảnh minh hoạ trong tài liệu này chụp từ một bản demo: provider giả lập, key và email mẫu.

## Mục lục

1. [Cài đặt và mở dashboard](#1-cài-đặt-và-mở-dashboard)
2. [Làm quen với dashboard](#2-làm-quen-với-dashboard)
3. [Bước 1: Thêm provider](#3-bước-1-thêm-provider)
4. [Bước 2: Tạo combo và alias](#4-bước-2-tạo-combo-và-alias)
5. [Bước 3: Cấp key cho người dùng và ứng dụng](#5-bước-3-cấp-key-cho-người-dùng-và-ứng-dụng)
6. [Bước 4: Kết nối công cụ](#6-bước-4-kết-nối-công-cụ)
7. [Bước 5: Gửi thử trong Playground](#7-bước-5-gửi-thử-trong-playground)
8. [Ngân sách theo từng nhân viên (người dùng cuối)](#8-ngân-sách-theo-từng-nhân-viên-người-dùng-cuối)
9. [Theo dõi hoạt động](#9-theo-dõi-hoạt-động)
10. [Cài đặt chung](#10-cài-đặt-chung)
11. [Cấu hình bằng file config.yaml](#11-cấu-hình-bằng-file-configyaml)
12. [Xử lý sự cố](#12-xử-lý-sự-cố)

---

## 1. Cài đặt và mở dashboard

### Cài đặt

| Cách | Lệnh |
|---|---|
| Linux / macOS | `curl -fsSL https://raw.githubusercontent.com/Project-by-Myself/clirouter/main/scripts/install.sh \| sh` rồi chạy `clirouter` |
| Docker | `docker run -d --name clirouter -p 8317:8317 -v clirouter-data:/data ghcr.io/project-by-myself/clirouter:latest` |
| Docker Compose | `docker compose -f deploy/docker-compose.yml up -d` |
| Chạy như dịch vụ Linux | Dùng file mẫu `deploy/systemd/clirouter.service` |
| Windows | Tải file `.zip` ở trang Releases, giải nén rồi chạy `clirouter.exe` |

Lần chạy đầu tiên, clirouter tự tạo file cấu hình `~/.clirouter/config.yaml`.

### Mở dashboard và đăng nhập

- Trên chính máy chạy clirouter: mở **http://127.0.0.1:8317**. Nếu chưa đặt mật khẩu admin, bạn vào
  thẳng dashboard mà không cần đăng nhập.
- Từ máy khác (ví dụ server công ty `http://192.168.1.10:8317`): bắt buộc phải có **mật khẩu admin**.
  - Khi chạy bằng Docker, hoặc khi `listen: 0.0.0.0:8317`, clirouter tự sinh mật khẩu và ghi vào
    `config.yaml`, ở dòng `admin_password`.
  - Bạn cũng có thể tự đặt mật khẩu trong **Cài đặt → Mật khẩu admin**.
- Nếu nhập sai mật khẩu 10 lần, IP đó bị khoá 5 phút.

> **Mẹo:** nhấn phím `1`–`9` để chuyển nhanh giữa các trang, `t` để đổi giao diện sáng/tối, `l` để
> đổi ngôn ngữ Việt/Anh.

---

## 2. Làm quen với dashboard

![Trang Tổng quan](huong-dan/01-tong-quan.png)

Menu bên trái chia thành 4 nhóm:

| Nhóm | Trang | Dùng để |
|---|---|---|
| **Giám sát** | Tổng quan | Xem lượng request, tỉ lệ lỗi, độ trễ, chi phí ước tính |
| | Requests | Xem từng request, cập nhật trực tiếp |
| **Định tuyến** | Providers | Khai báo nhà cung cấp AI và API key |
| | Tài khoản | Xem tình trạng từng key: đang ổn, đang nghỉ hay đang lỗi |
| | Combo & Alias | Gộp nhiều model thành một tên, hoặc đặt tên ngắn cho model |
| **Kết nối** | Kết nối | Cấu hình có sẵn để chép vào Claude Code, Codex, Cursor… |
| | Key & mức dùng | Cấp key cho người dùng/ứng dụng, đặt hạn mức, xem chi phí |
| | Người dùng cuối | Hạn mức theo từng nhân viên khi nhiều người dùng chung một key (CRM) |
| | Playground | Gửi thử một câu hỏi |
| **Hệ thống** | Cài đặt | Địa chỉ công khai, mật khẩu admin, timeout, cảnh báo, bảng giá |

Khi mới cài, trang **Tổng quan** hiện khung **"Bắt đầu với clirouter"** gồm 4 bước. Bạn chỉ cần
làm lần lượt theo các bước đó, cũng chính là các mục 3 đến 7 dưới đây.

Góc trái dưới cùng là ô **ENDPOINT**: địa chỉ mà ứng dụng sẽ gọi vào, bấm để sao chép.

### Hướng dẫn ngay trong giao diện

Người dùng không cần đọc tài liệu này: dashboard có sẵn hướng dẫn.

- Trang **Hướng dẫn** (menu **Hệ thống**) gồm các bước bắt đầu, tự đánh dấu khi đã làm xong và có
  nút **Làm ngay** mở đúng trang cần thao tác; tình huống thường gặp; cách dùng từng trang; bảng mã
  lỗi; hỏi đáp; ô tìm kiếm (gõ không dấu vẫn tìm được).
- Nút **Hướng dẫn** trên thanh trên cùng (hoặc phím `?`) mở khung trợ giúp riêng cho trang đang
  xem, không phải rời trang.

![Trang Hướng dẫn](huong-dan/13-huong-dan.png)

![Khung trợ giúp theo trang](huong-dan/14-tro-giup-trang.png)

Nội dung nằm ở `web/src/guide.ts` (tiếng Việt và tiếng Anh). Khi đổi tên nút hoặc thêm tính năng,
sửa cả file này để hướng dẫn khớp với giao diện.

---

## 3. Bước 1: Thêm provider

Provider là **nơi thực sự trả lời câu hỏi AI**, ví dụ Anthropic (Claude), OpenAI (GPT), Google
Gemini, MiniMax, DeepSeek.

![Danh sách provider](huong-dan/02-providers.png)

Mỗi thẻ provider cho biết: base URL, số key, các model, mức đã chi so với ngân sách. Công tắc ở góc
phải dùng để bật/tắt provider ngay lập tức.

### Thêm provider mới

Vào **Providers → Thêm provider**.

![Form thêm provider](huong-dan/03-them-provider.png)

1. **Thiết lập nhanh**: bấm vào ô logo của nhà cung cấp. clirouter tự điền Loại, Base URL và model
   gợi ý. Danh sách chia thành 4 nhóm:

   | Nhóm | Gồm | Cách xác thực |
   |---|---|---|
   | Nhà cung cấp lớn | Anthropic (Claude), OpenAI (GPT), Google Gemini | API key |
   | Gói đăng ký | Claude Pro/Max, ChatGPT Plus/Pro, Gemini CLI, GitHub Copilot | Đăng nhập tài khoản |
   | Nhà cung cấp khác | MiniMax, DeepSeek, OpenRouter, Groq, Mistral, xAI, Qwen, Kimi, Z.ai… | API key |
   | Chạy trên máy | Ollama, LM Studio, vLLM | Thường không cần key |

   Bấm **Lấy API key** bên cạnh để mở trang tạo key của nhà cung cấp.

2. **ID**: tên ngắn, không dấu, không có `/`, ví dụ `anthropic`, `minimax`. ID này dùng khi chỉ định
   model dạng `minimax/MiniMax-M2`.
3. **API keys**: dán key vào ô **Thêm key**, mỗi dòng một key.
   - Có nhiều key thì clirouter tự **xoay vòng**. Key nào bị giới hạn (lỗi 429) thì tạm nghỉ và dùng
     key khác.
   - Có thể ghi `env:TEN_BIEN` để đọc key từ biến môi trường thay vì lưu thẳng vào file.
4. **Models phục vụ**: bấm **Lấy danh sách model** để lấy danh sách model từ nhà cung cấp, rồi bấm
   chọn những model muốn dùng.
   - Với Anthropic, OpenAI và Gemini có thể để trống: clirouter tự nhận model theo tên (`claude-*`,
     `gpt-*`, `gemini-*`).
   - Với nhà cung cấp kiểu OpenAI-compatible (MiniMax, DeepSeek…) **bắt buộc** phải liệt kê model.
5. Các tuỳ chọn nâng cao:
   - **Ưu tiên** (`priority`): số nhỏ hơn được thử trước (mặc định 0).
   - **Ngân sách provider**: tiêu quá số tiền này trong kỳ thì clirouter bỏ qua provider đó và dùng
     provider dự phòng.
   - **Ánh xạ model** (`model_map`): ứng dụng gửi tên A, clirouter gửi lên nhà cung cấp tên B.
   - **Trường bổ sung trong body** (`extra_body`): các trường JSON gửi kèm mọi request tới provider
     này. Ví dụ MiniMax cần `{ "reasoning_split": true }`, nếu không phần suy nghĩ `<think>…</think>`
     bị lẫn vào câu trả lời. Chọn MiniMax ở Thiết lập nhanh thì ô này được điền sẵn.
6. Bấm **Lưu**. Thay đổi có hiệu lực trong khoảng 2 giây, không cần khởi động lại.

> ⚠️ **Gói đăng ký cá nhân** (Claude Pro/Max, ChatGPT Plus…) chỉ nên dùng cho riêng mình với lượng
> nhỏ. Dùng chung qua proxy có thể vi phạm điều khoản và khiến tài khoản bị khoá. Khi dùng chung cho
> cả nhóm, hãy dùng **API key**.

### Đăng nhập gói đăng ký

Chọn một mục trong nhóm **Gói đăng ký** ở Thiết lập nhanh, rồi bấm nút **Đăng nhập với …** trong form (ví dụ "Đăng nhập với Claude"). Hoặc vào **Tài khoản → Tài
khoản OAuth**, chọn Claude, ChatGPT, Copilot hoặc Gemini rồi bấm **Đăng nhập**, và làm theo hướng
dẫn trên màn hình.

---

## 4. Bước 2: Tạo combo và alias

Vào **Combo & Alias**.

![Combo và alias](huong-dan/05-combo.png)

### Combo: một tên model, nhiều nơi xử lý

Ví dụ combo `fm-smart` gồm `minimax/MiniMax-M2` rồi `deepseek/deepseek-chat`. Ứng dụng chỉ cần gọi
model `fm-smart`.

- Chiến lược **fallback**: luôn thử MiniMax trước. Nếu MiniMax lỗi, quá tải hoặc hết ngân sách thì
  tự chuyển sang DeepSeek. Người dùng không thấy lỗi.
- Chiến lược **round-robin**: chia đều lượt gọi cho các target.

Cách tạo: bấm **Thêm combo**, đặt tên, chọn chiến lược, rồi thêm từng target dạng `provider/model`.
Dùng nút ↑ ↓ để đổi thứ tự.

> **Khuyên dùng:** cho ứng dụng gọi **tên combo** (như `fm-smart`, `fm-fast`) thay vì tên model
> thật. Sau này muốn đổi nhà cung cấp, chỉ cần sửa combo, không phải sửa ứng dụng.

### Alias: đặt tên khác cho model

Ví dụ `fm-fast → deepseek/deepseek-chat`. Alias cũng hữu ích khi công cụ cố định sẵn một tên model,
ví dụ Claude Code luôn gửi `claude-sonnet-4-5`: tạo alias `claude-sonnet-4-5 → fm-smart` để chuyển
hướng sang model khác.

---

## 5. Bước 3: Cấp key cho người dùng và ứng dụng

Mỗi người, máy hoặc ứng dụng nên có **một key riêng**. Như vậy dễ theo dõi, và khi cần thì khoá
riêng key đó mà không ảnh hưởng người khác.

Vào **Key & mức dùng**.

![Danh sách key](huong-dan/06-key.png)

Bảng hiển thị từng key: trạng thái, model được dùng, mức đã dùng trong kỳ, giới hạn tốc độ, lần dùng
cuối và ngày hết hạn. Các nút ở cuối mỗi dòng: **Chia sẻ**, Sửa, **Đổi key** (cấp key mới, key cũ
ngừng hoạt động ngay), **Tắt** (tạm khoá key), Xoá.

Phía dưới là biểu đồ **Mức dùng & chi phí**, xem được theo key, theo model hoặc theo provider.

### Tạo key

Bấm **Tạo key**.

![Form tạo key](huong-dan/07-tao-key.png)

| Ô | Ý nghĩa | Ví dụ |
|---|---|---|
| Tên | Hiện trong log và thống kê | `crm-assistant`, `tam-laptop` |
| Ghi chú | Mô tả để nhớ | "Trợ lý AI trong CRM" |
| Model được phép | Để trống là được dùng mọi model. `claude-*` nghĩa là mọi model bắt đầu bằng `claude-` | `fm-smart, fm-fast` |
| Ngân sách (USD) / token | Hạn mức mỗi kỳ, 0 là không giới hạn | `5` |
| Chu kỳ | Ngày / tuần / tháng / tổng | Theo tháng |
| Người dùng cuối | Tắt (key cá nhân), Bật, hoặc Bắt buộc. Xem [mục 8](#8-ngân-sách-theo-từng-nhân-viên-người-dùng-cuối) | Bắt buộc cho key CRM |
| Request mỗi phút / Token mỗi phút | Giới hạn tốc độ | `30` |
| Request song song tối đa | Số request chạy cùng lúc | `4` |
| Ngày hết hạn | Để trống là không hết hạn | 2027-03-01 |

Bấm **Tạo key**.

> ⚠️ **Key chỉ hiện một lần** ngay sau khi tạo. Hãy sao chép ngay. Nếu quên, bấm **Đổi key** để cấp
> key mới.

### Gửi thông tin cho người dùng

Ngay sau khi tạo key, hoặc khi bấm **Chia sẻ**, clirouter soạn sẵn tin nhắn gồm địa chỉ, key, hạn
mức và cách cấu hình Claude Code trên macOS/Linux và Windows. Bấm **Chép toàn bộ tin nhắn** rồi gửi
qua Zalo hoặc email.

![Tin nhắn chia sẻ key](huong-dan/08-chia-se.png)

Người nhận tự xem mức đã dùng của mình tại `http://<địa-chỉ-server>/me` bằng key của họ, không cần
quyền admin.

---

## 6. Bước 4: Kết nối công cụ

Vào **Kết nối**, chọn công cụ và hệ điều hành (macOS/Linux hoặc Windows).

![Trang Kết nối](huong-dan/10-ket-noi.png)

1. Kiểm tra **Địa chỉ server**.
2. Dán **Client API key** của bạn vào ô tương ứng. Đoạn cấu hình bên dưới sẽ tự điền key.
3. Chọn **Model** (nên chọn combo) và **Model nhỏ/nhanh**.
4. Bấm **Sao chép** rồi dán vào terminal hoặc file cấu hình.
5. Bấm **Kiểm tra kết nối** để chắc chắn mọi thứ hoạt động.

Thông số tóm tắt cho từng công cụ:

| Công cụ | Cấu hình |
|---|---|
| **Claude Code** | `ANTHROPIC_BASE_URL=http://<server>:8317`, `ANTHROPIC_AUTH_TOKEN=<key>`, `ANTHROPIC_MODEL=fm-smart` |
| **Codex CLI** | Base URL `http://<server>:8317/v1`, `wire_api = "responses"` |
| **Cursor / Cline / Continue / opencode** | Kiểu OpenAI-compatible, base URL `http://<server>:8317/v1` + key |
| **Gemini CLI** | `GOOGLE_GEMINI_BASE_URL=http://<server>:8317`, `GEMINI_API_KEY=<key>` |
| **Code tự viết (Python, JS…)** | Dùng SDK OpenAI hoặc Anthropic, đặt base URL là clirouter và API key là client key |

**Cách nhanh nhất cho Claude Code / Codex** (không phải sửa file cấu hình nào):

```bash
clirouter claude --url http://192.168.1.10:8317 --key sk-clr-...      # mở Claude Code qua clirouter
clirouter codex  --url http://192.168.1.10:8317 --key sk-clr-...      # mở Codex qua clirouter
```

Ví dụ gọi từ Python:

```python
from openai import OpenAI

client = OpenAI(base_url="http://192.168.1.10:8317/v1", api_key="sk-clr-...")
resp = client.chat.completions.create(
    model="fm-smart",
    messages=[{"role": "user", "content": "Xin chào"}],
)
print(resp.choices[0].message.content)
```

---

## 7. Bước 5: Gửi thử trong Playground

![Playground](huong-dan/11-playground.png)

Chọn model, nhập câu hỏi rồi bấm **Gửi** (hoặc `Ctrl+Enter`). Mặc định Playground gửi với quyền
**Admin**: dùng phiên đăng nhập dashboard, **không cần client key**, không áp hạn mức key, và ghi log
dưới tên `dashboard:playground` (qua endpoint `POST /admin/api/playground/chat`). Muốn thử đúng hạn
mức của một key, chọn **Client key** rồi dán key đó.
Khung bên phải hiển thị câu trả lời, kèm thời gian phản hồi (TTFB), tốc độ (tok/s) và số token.

Nếu Playground trả lời được, nghĩa là provider, combo và key đều đã thông.

---

## 8. Ngân sách theo từng nhân viên (người dùng cuối)

Dùng khi **một ứng dụng phục vụ nhiều người** qua **một key chung**, ví dụ trợ lý AI trong CRM. Thay
vì cấp key cho từng nhân viên, bạn đặt hạn mức theo **email** của từng người.

![Trang người dùng cuối](huong-dan/09-nguoi-dung-cuoi.png)

### Cách thiết lập

1. **Tạo hạng** ở khung **Hạng & chính sách** phía dưới trang. Ví dụ:

   | Hạng | Ngân sách | Request/phút | Model được dùng |
   |---|---|---|---|
   | `light` (mặc định) | $2 / tháng | 5 | `fm-smart`, `fm-fast` |
   | `standard` | $10 / tháng | 20 | tất cả |
   | `power` | $30 / tháng | 60 | tất cả |

   - Chọn **hạng mặc định** cho người chưa được xếp hạng.
   - **Chỉ chấp nhận người đã đăng ký**: bật thì email không có trong danh sách sẽ bị từ chối.
   - **Gửi email người dùng lên nhà cung cấp model**: mặc định **tắt**, tức là clirouter xoá email khỏi
     request trước khi gửi lên nhà cung cấp AI, để bảo vệ thông tin cá nhân.
2. **Bật chế độ người dùng cuối cho key của ứng dụng**: vào **Key & mức dùng → Sửa key**, ô **Người
   dùng cuối** chọn:
   - **Bật**: có email thì áp hạn mức theo người, không có thì vẫn cho qua.
   - **Bắt buộc**: request không có email bị từ chối. Nên chọn chế độ này cho CRM.
3. **Ứng dụng gửi email người dùng** theo một trong các cách:
   - Trường `user` trong body (chuẩn OpenAI): `{"model": "fm-smart", "user": "an@congty.vn", ...}`
   - Header `X-Clirouter-End-User: an@congty.vn` (dùng được với mọi định dạng, ưu tiên hơn body)
   - Với định dạng Anthropic: `metadata.user_id`

   ```python
   client.chat.completions.create(
       model="fm-smart",
       user=current_user.email,        # ← thêm dòng này
       messages=[...],
   )
   ```

### Quản lý từng người

- **Thêm người dùng**: nhập email, chọn hạng, bấm **Thêm người dùng**.
- **Đổi hạng**: chọn trực tiếp trong cột **Hạng**. Có hiệu lực ngay.
- **Khoá**: dùng khi nhân viên nghỉ việc. Bấm **Mở khoá** để mở lại.
- Cột **Đã dùng kỳ này** hiển thị thanh mức dùng so với ngân sách của hạng.
- Email không phân biệt hoa/thường. Mức dùng được lưu theo ngày và giữ nguyên khi khởi động lại.

### Khi bị chặn, ứng dụng nhận được gì

| Trường hợp | Mã lỗi |
|---|---|
| Key "Bắt buộc" nhưng không gửi email | 400 |
| Người bị khoá, chưa đăng ký (khi bật "chỉ người đã đăng ký"), hoặc gọi model hạng không cho phép | 403 |
| Hết ngân sách của kỳ | 402 |
| Vượt số request/phút | 429 |

### Tự động hoá bằng script (ví dụ nâng/hạ hạng hằng tháng)

```bash
# Đổi hạng
curl -X PUT http://<server>:8317/admin/api/end-users/an@congty.vn \
  -H "Authorization: Bearer $CLIROUTER_ADMIN_PASSWORD" -d '{"tier":"standard"}'
# Khoá
curl -X PUT http://<server>:8317/admin/api/end-users/an@congty.vn \
  -H "Authorization: Bearer $CLIROUTER_ADMIN_PASSWORD" -d '{"blocked":true}'
# Danh sách kèm mức dùng 30 ngày
curl http://<server>:8317/admin/api/end-users?range=30d \
  -H "Authorization: Bearer $CLIROUTER_ADMIN_PASSWORD"
```

---

## 9. Theo dõi hoạt động

### Requests

![Trang Requests](huong-dan/12-requests.png)

Mỗi dòng là một request: thời gian, key, model ứng dụng gọi, provider/model thực sự xử lý, mã trạng
thái, thời gian phản hồi, số token, số lần thử.

- Tab **Trực tiếp** cập nhật 2 giây một lần; bấm **Tạm dừng** để đứng lại xem.
- Tab **Lịch sử** cho phép lọc theo provider, model, và bật **Chỉ lỗi** để chỉ xem request lỗi.

### Tài khoản

![Trang Tài khoản](huong-dan/04-tai-khoan.png)

Mỗi API key của provider là một "tài khoản":

- **Ổn định**: đang hoạt động bình thường.
- **Đang nghỉ (cooldown)**: vừa bị nhà cung cấp giới hạn, clirouter tạm không dùng cho đến khi hết
  thời gian chờ.
- **Lỗi**: key sai hoặc hết hạn, cần kiểm tra lại.

Cột **Lỗi gần nhất** cho biết nguyên nhân. Bấm **Reset** để xoá trạng thái nghỉ hoặc lỗi và dùng lại
ngay. Với gói đăng ký, trang này còn hiện **quota còn lại** và thời điểm reset.

---

## 10. Cài đặt chung

Vào **Cài đặt**:

| Mục | Dùng để |
|---|---|
| **Server** | `listen` là địa chỉ lắng nghe (đổi xong phải khởi động lại). **Địa chỉ công khai** là địa chỉ người khác dùng để gọi vào; nó xuất hiện trong tin nhắn chia sẻ và trang Kết nối, ví dụ `http://192.168.1.10:8317` |
| **Mật khẩu admin** | Bắt buộc khi dashboard được truy cập từ máy khác |
| **Timeouts** | Thời gian chờ kết nối, chờ phản hồi đầu tiên, chờ giữa các đoạn stream. Thường giữ mặc định |
| **Định tuyến** | Cách chọn tài khoản: `round-robin` (luân phiên đều), `fill-first` (dùng hết tài khoản đầu rồi mới sang tài khoản kế), `least-busy` (ít request đang chạy nhất); số lần thử tối đa |
| **Logging** | Mức log, số ngày giữ lịch sử request |
| **Cảnh báo** | Gửi thông báo qua Webhook hoặc Telegram khi key/provider chạm 80% và 100% ngân sách, key sắp hết hạn, hoặc quota provider sắp cạn. Bấm **Gửi thử** để kiểm tra |
| **Bảng giá** | Giá mỗi model (USD / 1 triệu token) để tính chi phí ước tính. Bấm **Đồng bộ ngay** (hoặc bật **Tự đồng bộ hằng ngày**) để lấy bảng giá mới nhất. Với gói trả phí cố định, đặt giá bằng 0 |

Mọi thay đổi được ghi vào `config.yaml` và có hiệu lực trong khoảng 2 giây.

---

## 11. Cấu hình bằng file config.yaml

Dashboard và file `~/.clirouter/config.yaml` là **cùng một cấu hình**: sửa ở đâu cũng được. Sửa file
xong, clirouter tự nạp lại. Nếu file bị sai, clirouter giữ cấu hình cũ và ghi lỗi vào log.

Ví dụ cấu hình đầy đủ cho công ty:

```yaml
listen: 0.0.0.0:8317
public_url: http://192.168.1.10:8317
admin_password: env:CLIROUTER_ADMIN_PASSWORD   # đọc từ biến môi trường

providers:
  - id: minimax
    type: openai-compatible
    base_url: https://api.minimax.io/v1
    keys: [env:MINIMAX_KEY_1, env:MINIMAX_KEY_2]   # nhiều key = xoay vòng
    models: [MiniMax-M2]
    extra_body: { reasoning_split: true }           # tách <think> khỏi câu trả lời
  - id: deepseek
    type: openai-compatible
    base_url: https://api.deepseek.com/v1
    keys: [env:DEEPSEEK_KEY]
    models: [deepseek-chat]
    priority: 1
  - id: anthropic
    type: anthropic
    keys: [env:ANTHROPIC_API_KEY]
    budget_usd: 100            # tiêu quá $100/tháng thì chuyển sang provider khác
    budget_period: monthly

combos:
  - name: fm-smart
    strategy: fallback         # MiniMax lỗi → DeepSeek
    targets: [minimax/MiniMax-M2, deepseek/deepseek-chat]

aliases:
  fm-fast: deepseek/deepseek-chat

api_keys:                      # nên tạo key từ dashboard (key được lưu dạng mã hoá)
  - name: crm-assistant
    key: sha256:…
    models: [fm-smart, fm-fast]
    end_users: required

end_users:
  default_tier: light
  tiers:
    - {name: light,    budget_usd: 2,  budget_period: monthly, rpm: 5, models: [fm-smart, fm-fast]}
    - {name: standard, budget_usd: 10, rpm: 20}
    - {name: power,    budget_usd: 30, rpm: 60}
  users:
    - {id: nguyen.van.a@congty.vn, tier: power, note: Trưởng phòng kinh doanh}
    - {id: pham.thi.d@congty.vn, blocked: true, note: Đã nghỉ việc}

pricing:                       # USD / 1 triệu token
  MiniMax-M2: { input: 0.3, output: 1.2 }

alerts:
  telegram_bot_token: env:TG_BOT_TOKEN
  telegram_chat_id: "-1001234567890"
  thresholds: [80, 100]
```

Các loại provider (`type`) được hỗ trợ: `anthropic`, `openai`, `gemini`, `openai-compatible`,
`vertex`, `azure-openai`, `bedrock`, `ollama`, và các gói đăng ký `claude-oauth`, `codex`, `copilot`,
`gemini-cli`. Chi tiết từng loại xem trong [README](../README.md#configuration).

---

## 12. Xử lý sự cố

| Hiện tượng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| **401** Unauthorized | Sai key, key bị tạm dừng hoặc đã hết hạn | Kiểm tra trong **Key & mức dùng**. Nếu mất key thì **Đổi key** |
| **402** Payment required | Key, người dùng cuối hoặc tất cả provider đã hết ngân sách kỳ này | Tăng ngân sách, đổi hạng, hoặc chờ sang kỳ mới |
| **403** Forbidden | Model không nằm trong danh sách cho phép; người dùng bị khoá | Sửa **Model được phép** của key hoặc hạng; mở khoá người dùng |
| **429** Too many requests | Vượt giới hạn request/phút hoặc token/phút | Tăng giới hạn hoặc chờ hết thời gian ghi trong `Retry-After` |
| **400** "end user required" | Key ở chế độ "Bắt buộc" nhưng ứng dụng không gửi email | Thêm trường `user` hoặc header `X-Clirouter-End-User` |
| Báo không tìm thấy model | Tên model chưa có trong provider, combo hoặc alias nào | Thêm model vào provider, hoặc tạo alias trỏ tới model đó |
| Tài khoản luôn ở trạng thái **Lỗi** | API key của provider sai hoặc hết tiền | Xem **Lỗi gần nhất** ở trang **Tài khoản**, thay key rồi bấm **Reset** |
| Máy khác không vào được dashboard | clirouter chỉ lắng nghe `127.0.0.1` | Đặt `listen: 0.0.0.0:8317` và mật khẩu admin, mở port trên firewall |
| Câu trả lời có `<think>…</think>` | Model suy luận (MiniMax…) trả phần suy nghĩ lẫn trong nội dung | MiniMax: thêm `extra_body: {reasoning_split: true}` cho provider |
| Chi phí hiển thị $0 | Model chưa có trong bảng giá | Thêm giá trong **Cài đặt → Bảng giá** |

Kiểm tra nhanh server còn sống:

```bash
curl http://<server>:8317/healthz        # trả về 200 là đang chạy
clirouter version                        # phiên bản đang cài
```
