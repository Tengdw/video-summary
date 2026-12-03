Status: ready-for-agent

# 14 启动并重建容器后读回历史结果

**What to build:** 以实际运行的容器验收媒体工具、外部 PostgreSQL 和本地持久化存储。

**Blocked by:** 01

- [ ] 构建镜像并实际启动，连接已有 PostgreSQL，挂载独立于容器生命周期的本地存储。
- [ ] 容器可直连目标平台，内置 yt-dlp、FFprobe、FFmpeg 均可执行。使用小样本实际完成解析下载、媒体探测和音频处理。
- [ ] 先在后台保存结果，再重建容器并重新打开同一视频，核对历史正文及持久化文件可用。

## Comments
