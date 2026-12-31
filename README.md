# randomize-it

AE 统一随机工具（随机应变 / Randomize It v4.2）工作区。

- 主程序：[随机应变.jsx](随机应变.jsx) — 单文件 ScriptUI 面板，P0 + P1 + 部分 P2。
- 安装：把 `随机应变.jsx` 复制到 AE 的 `Scripts\ScriptUI Panels` 目录（Windows 一般是 `%APPDATA%\Adobe\After Effects\<版本>\Scripts\ScriptUI Panels\`），重启 AE 后在「窗口」菜单打开「随机应变」。
- 也可用「文件 > 脚本 > 运行脚本文件」选择 `随机应变.jsx`，会以单个浮动窗口打开。
- 旧版 v3 的 `随机图层.jsx` 未改动；Program Files 里的旧 `RandomizeLayers.jsxbin` 不要使用。

## 状态

- v4.0 / v4.1（P0 + P1）已实现：静态值 / 选中关键帧 / 新建关键帧（含生成运动）、基准+抖动与叠加、种子与固定、轴模式与方向、时间（时长/起点）、颜色通道±、色盘（模式/预设/偏向/色相/锁色/5色/换一组）、色盘静态套色、快速调节滑块与松手应用、配方预设、撤销与状态反馈。
- v4.2（P2 已做部分）：图层顺序随机（只打乱选中图层槽位/全部图层，锁定层保持，基准模式先还原基准顺序）；色盘在选中关键帧/新建关键帧动作下套色（仅形状填充/描边）；文字颜色（静态值动作，改文本框 Fill；文字源有关键帧时跳过）。
- 基准：应用时自动记录（首次应用，或选区/动作/新建关键帧当前时间变化时），不再有单独的「记录基准」按钮；同一绑定下重复应用沿用基准，不累积。
- P2 仍未做：动作链（静态随机 + 运动一次完成）、色盘自定义风格/复制 HEX·CSS。
- 已知限制：基准仅在面板会话内有效、不跨面板保存；表达式/父级动画、共享纯色源会影响结果；色盘色相限定沿用远控台引擎（随偏向强度收拢）；文字颜色仅静态值动作；图层顺序改变会影响表达式 index / 轨道遮罩 / 3D 排序；相机/灯光等异常图层会跳过。

## 文档

- 需求：[docs/需求文档.md](docs/需求文档.md)
- 方案：[docs/方案文档.md](docs/方案文档.md)
- 原 README：[docs/README.md](docs/README.md)
- 测试：[tests/](tests/) — 当前结果：核心 255 项、UI 105 项全部通过（AE 26.0x67）

## 测试（可选）

- 核心（无界面 AE）：
  `AfterFX.exe -noui -m -s "$.evalFile(File('<仓库路径>/tests/core_test.jsx'))"`（`<仓库路径>` 换成实际路径）
  输出 `tests/core_test_result.txt`。
- UI（独立 Windows 桌面，不抢当前前台窗口；AE 在隐藏桌面启动并自动退出）：
  `& '.\tests\run_ui_hidden.ps1'`（在仓库根目录运行）
  输出 `tests/ui_test_result.txt`。运行前要求当前没有 AfterFX 进程。
- 测试使用独立设置组（`RandomizeIt_TEST_*` / `RandomizeIt_UITEST_*`），不污染正式面板设置；UI 测试只会在新空工程中运行。
- UI 测试不要直接在当前桌面启动可见 AE；用上面的隐藏桌面脚本。

## 许可

MIT，见 [LICENSE](LICENSE)。
