# vscode-plugins

个人 VS Code 扩展的 monorepo。每个扩展是 `packages/` 下的一个独立包，可以单独开发、检查、打包、安装和发布。

## 扩展

| 包 | 扩展 ID | 说明 |
| --- | --- | --- |
| [`diff-open-writable`](packages/diff-open-writable) | `lgzzz.diff-open-writable` | 在 diff 编辑器或只读编辑器里按 `F4` 打开工作区里的可写文件，而不是只读的 `git:` 虚拟文档。 |
| [`diff-files-sidebar`](packages/diff-files-sidebar) | `local.diff-files-sidebar` | 切到 compare-with 多文件差异时自动收起左侧主侧栏，切回其他标签页时恢复。 |

> `diff-files-sidebar` 目前仍使用本地 publisher id `local.*`；如果要在市场上发布，需要先把 `packages/diff-files-sidebar/package.json` 的 `publisher` 改成 `lgzzz`，并相应更新安装/卸载命令。

## 开发

需要 Node.js 20+。

```bash
npm install      # 安装所有包的依赖（npm workspaces，依赖会提升到根目录）
npm run check    # 类型检查 / 语法检查
npm run compile  # 编译需要构建的包（TypeScript）
npm run package  # 把每个扩展打包成 .vsix
```

只操作某个包：

```bash
npm run package -w diff-open-writable
npm run compile -w diff-files-sidebar
```

调试：打开仓库根目录，在「运行和调试」里选择 `Run diff-files-sidebar` 或 `Run diff-open-writable`（见 `.vscode/launch.json`）。

## 安装

先打包，再安装生成的 `.vsix`：

```bash
npm install
npm run package

code --install-extension packages/diff-open-writable/diff-open-writable-0.0.2.vsix
code --install-extension packages/diff-files-sidebar/diff-files-sidebar-0.2.1.vsix
```

安装或更新后需要执行一次 `Developer: Reload Window`。

## 仓库结构

```
.
├── package.json                 # 工作区根：npm workspaces + 公共脚本
├── .vscode/                     # 调试每个扩展的启动配置
└── packages/
    ├── diff-open-writable/      # 纯 JavaScript 扩展，无构建步骤
    └── diff-files-sidebar/      # TypeScript 扩展，编译到 out/
```

每个包都有自己的 `package.json`、`README.md`、`LICENSE` 和 `.vscodeignore`，可以单独打包发布。

## 许可

MIT，见 [LICENSE.txt](LICENSE.txt)。
