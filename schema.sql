-- Đếm số lượt gọi AI mỗi ngày cho từng người (u:<uid Firebase>) hoặc khách (g:<IP>)
CREATE TABLE IF NOT EXISTS usage (
  key TEXT NOT NULL,
  day TEXT NOT NULL,
  n   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (key, day)
);
