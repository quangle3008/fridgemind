# 🏆 Tier S — Wow factor cao, fit project
1. Hybrid Search với $rankFusion (Reciprocal Rank Fusion)
Mới ra 2024, ít team biết dùng
Kết hợp Atlas Search (BM25 keyword) + Vector Search (semantic) bằng RRF algorithm trong 1 pipeline
Fit cực mạnh cho FridgeMind: "tôi có trứng + muốn món Việt" → keyword "Việt" + vector "trứng"
Khoe được: hiểu trade-off giữa lexical vs semantic search
2. Atlas Vector Search + Quantization (BinData / scalar)
M10 hỗ trợ binData vector + automatic quantization (float32 → int8 → binary)
Giảm 24x dung lượng index, query nhanh 3-5x
Khoe được: optimize production-grade vector search, không chỉ "demo"
3. Change Streams + Real-time Personalization
Khi user cook/like/save recipe → emit change event → update popularity field realtime (đúng cái TODO bạn có trong memory!)
Dùng resumeToken để resilient
Khoe được: event-driven architecture, giải quyết được pain point thật

# 🥇 Tier A — Solid, dễ làm
4. Atlas Triggers (Database/Scheduled)
Database Trigger: user save recipe → tự động update embedding của user preference vector
Scheduled Trigger: mỗi 6h recompute trending recipes từ interactions
Serverless function chạy trong Atlas, không cần backend riêng
5. Time Series Collection cho user behavior
Collection riêng dạng time-series lưu {userId, action, recipeId, ts}
Query analytics nhanh hơn 10x collection thường
Combine với $densify + $fill để vẽ trend nấu ăn của user
6. Atlas Search Facets + Highlighting
Search "phở" → trả về kèm facet counts: {vietnamese: 12, soup: 8, beef: 5} cho filter sidebar
highlight bôi vàng từ khớp trong kết quả
UX giống Algolia/Elasticsearch nhưng native MongoDB

# 🥈 Tier B — Bonus depth
7. Aggregation Pipeline Advanced
$graphLookup để recommend recipe theo "chuỗi nguyên liệu liên quan" (nếu có graph nguyên liệu)
$setWindowFields tính rolling popularity 7-day moving average
$bucketAuto tự động chia recipe theo calorie range
8. Schema Versioning Pattern
Field schema_version trong document, app handle migration on read
Cho phép update schema không downtime
Khoe được practice production
9. Atlas Data Federation / Online Archive
Recipe cũ ít dùng → tự archive xuống S3, vẫn query được qua federated query
Hơi overkill cho hackathon nhưng nói ra là wow
10. MongoDB + Voyage AI embeddings (native)
MongoDB mua Voyage AI 2024, có embedding service tích hợp
Dùng voyage-3 embedding ngay trong Atlas, không cần OpenAI
Khoe được: bắt trend mới nhất của MongoDB

# 🎯 Combo đề xuất cho FridgeMind (làm trong 1-2 ngày)
Setup tối ưu cho judge MongoDB:


1. Atlas Search index (autocomplete + full-text + facets) ← search bar
2. Hybrid Search với $rankFusion ← /recommend nâng cấp
3. Vector quantization (int8) ← optimization
4. Change Streams ← update popularity realtime (fix TODO)
5. Time Series collection ← user interactions analytics
6. Atlas Trigger ← scheduled trending recompute
→ Cover được 6 tính năng advanced trong cùng 1 project. Trong slide/demo nói: "FridgeMind dùng MongoDB như full data platform: OLTP (recipes), search engine (Atlas Search), vector DB (semantic), event bus (Change Streams), time-series (analytics) — thay vì 5 service riêng."

Đây mới là cái khiến judge gật đầu: không phải dùng feature lạ, mà dùng MongoDB như một unified platform thay nhiều service.

Bạn muốn tôi bắt đầu từ combo nào trước? Tôi gợi ý theo thứ tự:

- Atlas Search (autocomplete + facets) — visible nhất, demo dễ
- Hybrid $rankFusion — upgrade /recommend hiện tại
- Change Streams — fix luôn TODO popularity của bạn