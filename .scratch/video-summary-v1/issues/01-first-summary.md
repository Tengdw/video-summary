Status: ready-for-agent

# 01 提交一条带原声字幕的视频并读到总结

**What to build:** 从 Web 管理后台走通 YouTube 单视频的首次处理。

**Blocked by:** None (can start immediately)

- [ ] 用户保存可用的 ASR 配置和总结模型配置后，可粘贴链接并使用默认设置提交。
- [ ] React 管理后台展示 Go 服务通过 PostgreSQL 和 River 持久化的任务阶段。离页再返回仍可查看进度。
- [ ] 通过 yt-dlp 取得原声字幕，由 Chat Completions 生成通用知识模板、标准详略的中文总结。
- [ ] 从视频库打开结果，可阅读正文并导出相同内容的 Markdown。

## Comments
