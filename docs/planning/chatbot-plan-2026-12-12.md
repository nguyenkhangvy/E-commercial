# Kế hoạch chatbot tư vấn — 12/12/2026

Hạn nộp: **23:59 thứ Bảy 12/12/2026** (report + slides PDF + GitHub link).

## Hiện trạng (11/12)

| Phần | Nhánh / PR | Trạng thái |
|---|---|---|
| Chatbot (Gemini, function calling, giá + tồn kho variant, rate limit 10 tin/phút/IP, retry 429/503) | `feat/ai-chatbot` | Commit local, **chưa push** |
| Seed 108 sản phẩm / 331 variant / 10 tài khoản (`Demo123!`) | PR #8 | Chờ review + merge |
| Session login, prefix `/api/v1` | PR #7 | Đã approve, chờ merge |
| Ảnh sản phẩm | `backend/src/main/resources/static/images/products/` | Gitignore, phải copy tay lên server |

Kết quả test: hỏi giá/tồn kho, gợi ý theo ngân sách, tìm theo tính năng đều đúng với DB. Mỗi câu ~15–20 giây (2–3 lượt gọi Gemini).

## Việc cần làm

1. **Quyết định giảm số lượt gọi Gemini** (nhanh hơn ~5–8 giây/câu):
   - Đưa danh sách danh mục vào system prompt, bỏ tool `list_categories`.
   - `search_products` trả kèm tối đa 5 variant (tên, giá, còn hàng).
2. Merge PR #7 và #8 vào `develop`.
3. Rebase `feat/ai-chatbot` lên `develop`, đổi `/api/chat` → `/api/v1/chat`, sửa `chat.html` theo.
4. Test lại, push, tạo PR `feat/ai-chatbot` → `develop`.
5. Deploy (AWS): biến môi trường `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL`; copy thư mục ảnh; cấu hình `server.forward-headers-strategy` nếu chạy sau proxy (rate limit theo IP).
6. Quay video demo chatbot dự phòng.
7. Báo cáo / slide:
   - Dòng AI log: Claude — chatbot module + seed script — sinh code, giải thích nguồn — tự test, kiểm tra với DB.
   - Kiến trúc + nguồn tham khảo + quyết định thiết kế (xem giải thích Bài 9).
   - Đánh đổi: variant `name` là nhãn đầy đủ (không tách màu/phân loại), hướng phát triển: bảng `product_options`.

## Nguồn tham khảo chính

- OpenAI Function calling: https://platform.openai.com/docs/guides/function-calling
- Gemini OpenAI compatibility: https://ai.google.dev/gemini-api/docs/openai
- Gemini thought signatures: https://ai.google.dev/gemini-api/docs/thought-signatures
- Gemini troubleshooting (retry 429/503): https://ai.google.dev/gemini-api/docs/troubleshooting
- Bucket4j 8.23.0: https://bucket4j.com/8.23.0/toc.html
- Spring REST Clients: https://docs.spring.io/spring-framework/reference/integration/rest-clients.html
- OWASP LLM01 Prompt Injection: https://genai.owasp.org/llmrisk/llm01-prompt-injection/
