# 本地 Markdown 任务跟踪

- 每个功能使用一个 `.scratch/<feature>/` 目录，规格写入 `spec.md`。
- 每张实施任务单独存为 `issues/NN-<slug>.md`，从 `01` 起编号。文件顶部用 `Status:` 记录分流状态，后续讨论追加到 `## Comments`。
- 技能要求发布任务时，写入对应的本地文件。读取任务时，按路径或功能目录内的编号查找。
- `/wayfinder` 使用 `.scratch/<effort>/map.md` 记录探索进展。子任务用 `Type:` 标明类型，用 `Blocked by:` 记录依赖。按编号领取首个依赖已解决且尚未领取的任务，先写入 `Status: claimed`。完成后将答案追加到 `## Answer`，设为 `Status: resolved`，并把结论和链接写回 `map.md`。
