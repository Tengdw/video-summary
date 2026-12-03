Status: ready-for-agent

# 07 选择总结协议并从生成失败中恢复

**What to build:** 让用户通过四种总结协议生成正文，并在失败后复用转录。

**Blocked by:** 01、02

- [ ] 分别通过可控端点核对 Chat Completions（含兼容接口）、Responses、Anthropic Messages 和 Gemini GenerateContent 请求，仅发送对应模型支持的参数。
- [ ] 输入切分考虑可用上下文和输出预算；短输入和需要切分的长转录均可生成正文。
- [ ] 限流时按原配置有限重试。正文结构、引用或时间范围无效且有限修复失败后，界面显示失败并保留转录。
- [ ] 用户改选配置重试时只新增总结请求，仍可读取原转录。

## Comments
