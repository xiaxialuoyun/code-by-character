# 代码逐字输入 · Code by Character

在 Windows 版 VS Code 里预先粘贴一段代码，再按快捷键，让代码从光标处逐字出现。适合录制编程教程、课堂演示和现场讲解。

**默认每秒 12 字**　·　**Ctrl + Alt + Y 开始**　·　**Esc 停止并保留进度**

[下载 VSIX 安装包](https://github.com/xiaxialuoyun/code-by-character/releases/download/v1.0.0/code-by-character-1.0.0.vsix) · [全部版本](https://github.com/xiaxialuoyun/code-by-character/releases) · [反馈问题](https://github.com/xiaxialuoyun/code-by-character/issues)

## 安装

需要 Windows 桌面版 VS Code 1.85 或更高版本，以及 .NET Framework 4.x。

1. 下载 [code-by-character-1.0.0.vsix](https://github.com/xiaxialuoyun/code-by-character/releases/download/v1.0.0/code-by-character-1.0.0.vsix)。只安装插件时，下载这个文件即可。
2. 在 VS Code 按 `Ctrl + Shift + X`，点击扩展栏右上角的 **…**，选择 **从 VSIX 安装**，选中下载的文件。
3. 按 `Ctrl + Shift + P`，搜索 **代码逐字输入**，选择 **打开面板**。也可以点击底部状态栏的 **逐字输入**。

## 第一次试用

按 `Ctrl + N` 新建空白文档。打开插件面板，把下面这段代码粘贴到「待输入代码」里。

```python
def greet(name):
    print(f"你好，{name}！")

greet("世界")
```

点击 **应用并返回编辑器**，或者按 `Ctrl + Enter`。单击空白文档，按 `Ctrl + Alt + Y` 开始。状态栏会显示进度。输入结束后键盘自动恢复，下次启动会从头输入。

| 操作 | 效果 |
| --- | --- |
| 设置速度 | 每秒 1–100 字。空格、Tab、换行各计一字，实际速度受编辑器负载影响 |
| 切换启动键 | 可选 Ctrl+Alt+Y、Ctrl+Alt+K、Ctrl+Alt+9、Ctrl+Shift+F9、Ctrl+Alt+Enter、F8、F9 或 F10 |
| 按 Esc 或点击进度 | 停止输入，保留已经写入的内容 |
| 切换窗口、切换文档或用鼠标移动光标 | 停止输入，避免写到其他位置 |
| 重新打开面板 | 当前窗口内可复用代码。关闭或重载窗口后需重新粘贴 |

## 键盘与数据

扩展通过 VS Code 编辑接口写入文本，保留缩进、换行、中文和光标后的原文。它不会在集成终端执行代码，也不会主动保存文件。编辑器自己的自动保存与格式化设置仍然生效。

播放时，随插件打包的 `Guard.exe` 会核对前台 VS Code 窗口，暂时拦截普通按键，放行左右 Win 键，用 Esc 停止。若 Win 键打开开始菜单，窗口失焦也会停止播放。鼠标和系统保留的安全快捷键不受控制。保护进程没有启动时，扩展会取消写入。

保护进程不保存按键内容。扩展只持久保存速度和快捷键，不上传代码。播放结束后保护进程退出。与扩展的连接断开或约 2.5 秒未收到心跳时，保护也会解除。

## 常见问题

- **没有看到状态栏入口**　从命令面板搜索「代码逐字输入」。如果刚安装后仍找不到，请执行「开发人员: 重新加载窗口」。
- **按快捷键没反应**　请先应用设置，在可编辑的文档中保留单个光标并取消选区。若按键与调试或其他扩展冲突，在面板内换用其他组合。
- **想要完全清空预填代码**　在面板中点击「清空」，然后应用设置。

## 从源码构建

在装有 Node.js、Windows PowerShell 5.1 或 PowerShell 7 以及 64 位 .NET Framework 4.x 编译器的 Windows 电脑上，进入仓库根目录运行以下命令。无需安装 npm 依赖。

```powershell
.\build.ps1
```

构建会编译 `Guard.cs`，检查 `extension.js` 语法，并生成 `code-by-character-1.0.0.vsix`。界面在 `panel.html`，命令和快捷键声明在 `package.json`。集成测试见 [测试说明](tests/README.md)。
