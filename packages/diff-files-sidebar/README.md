# 差异页自动收起侧栏

切换到 compare-with 多文件差异（带「切换文件 / Toggle Files」的那种差异编辑器）时自动收起左侧主侧栏，把宽度让给差异页面；切回其他标签页时再打开侧栏。侧栏里没有任何本扩展的视图、分区或按钮。

## 功能

- **进入多文件差异**：当前活动标签页是多文件差异时，收起左侧主侧栏（等同 `Cmd+B` / `Ctrl+B`）。
- **切回其他标签页**：重新显示侧栏。因为它不由 VS Code 提供“当前是否可见”的查询，这里是确定性的显示，即使进入差异前侧栏是收起的也会打开。
- **不会误关**：恢复时先关闭再切换，所以不会出现“你手动打开过侧栏，切标签页时反而被关掉”的情况。
- **只动左侧主侧栏**：不改底部面板、次要侧栏、编辑器分组，也不碰任何标签页。

## 设置

| 设置 | 默认值 | 说明 |
| --- | --- | --- |
| `diffSidebar.enabled` | `true` | 关闭后扩展不再自动收起或显示侧栏；如果此时正由扩展收起着侧栏，会先恢复它。 |

## 原理

1. 用 `window.tabGroups.onDidChangeTabs`（标签页激活也会触发）、`onDidChangeTabGroups` 和 `onDidChangeActiveTextEditor` 跟踪当前活动标签页，判断它是不是 `TabInputTextMultiDiff`（多文件差异）。`TabInputTextMultiDiff` 在运行时存在但不在旧版类型定义里，所以也按结构识别。
2. 收起：执行公开命令 `workbench.action.closeSidebar`，侧栏已经是收起状态时是空操作。
3. 显示：先执行 `workbench.action.closeSidebar`，再执行 `workbench.action.toggleSidebarVisibility`。第一步把侧栏强制置为“收起”，第二步的切换必然是“显示”，所以不依赖“现在到底可不可见”也能确定结果。两个命令都不会把焦点移到侧栏（`toggleSidebarVisibility` 就是 `Cmd+B` 背后的命令）。
4. **为什么不读侧栏状态**：VS Code 只在窗口状态保存时（约每 60 秒的空闲刷新、以及窗口关闭时）把 `workbench.sideBar.hidden` 写进工作区 `state.vscdb`。上一版读取这个值来判断“侧栏是否可见”，读到的可能是一分钟前的状态，于是恢复时有时会误判成“用户手动打开了”，表现为“有时触发、有时不触发”。现在完全不依赖这个状态。

## 限制

- 离开差异页时**一定**会显示侧栏，即使你习惯一直收起它；如果不想要这个行为，把 `diffSidebar.enabled` 关掉即可。
- 如果离开差异时侧栏本来就是展开的（例如你在差异页里按过 `Cmd+B`），恢复过程会先收起再展开，理论上有一帧的闪烁，实际通常在同一帧内完成。
- Zen 模式下也会在离开差异时显示侧栏；VS Code 同样没有提供可实时查询的 Zen 状态。
- 只按**当前活动标签页**判断：多文件差异在别的编辑器分组、但活动分组不是它时不会触发。
- 扩展 id 沿用 `local.diff-files-sidebar`（是同一个插件的重写），显示名已改为「差异页自动收起侧栏」；0.1.x 的资源管理器「差异文件」分区、文件树、命令和设置全部移除。

## 开发

```bash
npm install                 # 在仓库根目录执行，安装所有包的依赖
npm run check -w diff-files-sidebar
npm run compile -w diff-files-sidebar
npm run package -w diff-files-sidebar
```

`npm run package -w diff-files-sidebar` 生成 `packages/diff-files-sidebar/diff-files-sidebar-0.2.1.vsix`。在仓库根目录按 F5 可启动扩展开发宿主（见根目录的 `.vscode/launch.json`）。

### 安装与卸载

```bash
code --install-extension packages/diff-files-sidebar/diff-files-sidebar-0.2.1.vsix --force
code --uninstall-extension local.diff-files-sidebar
```

安装后需要执行一次 `Developer: Reload Window`（或重启 VS Code），扩展宿主才会加载新版本。

### 目录

```
src/extension.ts    激活、事件监听、收起/显示的状态机
src/multiDiffTab.ts 判断活动标签页是不是多文件差异
```

### 排查

输出面板里选择「差异页侧栏」频道：这里会记录每次收起、恢复以及失败原因，便于确认扩展识别到了哪些标签页。

---

开发环境：VS Code 1.148.0（macOS arm64，Electron 43 / Node 24），TypeScript 5.9，`@types/vscode` 1.89。最低支持版本 `^1.89.0`。
