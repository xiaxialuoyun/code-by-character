# Windows 集成测试

先构建插件并确认命令行可以运行 `code`。下面的测试会新开一个临时 VS Code 窗口，在未保存的文档中模拟快捷键和普通按键。测试期间请保持该窗口处于前台，不要手动输入。

从仓库根目录使用 PowerShell 运行以下命令。

```powershell
$env:TYPER_TEST = Join-Path $env:TEMP ("code-by-character-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $env:TYPER_TEST | Out-Null
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo "/out:$env:TYPER_TEST\Keys.exe" /main:Keys tests\Keys.cs Guard.cs
if ($LASTEXITCODE) { throw "Keys.exe build failed" }
code --new-window --disable-extensions --skip-welcome --skip-release-notes --user-data-dir "$env:TYPER_TEST\data" --extensions-dir "$env:TYPER_TEST\extensions" --extensionDevelopmentPath="$PWD" --extensionTestsPath="$PWD\tests\run.js"
```

查看临时目录中的 `result.log`。最后一行为 `PASS` 表示本轮通过。若提示 `Not foreground`，测试助手没有检测到预期的前台进程，已取消发送按键。

测试文件只供开发使用，不会打入 VSIX。
