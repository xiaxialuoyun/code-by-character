$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /optimize+ /target:exe /out:Guard.exe /r:System.Windows.Forms.dll Guard.cs
if ($LASTEXITCODE) {throw "Guard compile failed"}
node --check extension.js
if ($LASTEXITCODE) {throw "Check extension.js"}
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$pkg=Get-Content -LiteralPath package.json -Raw -Encoding UTF8 | ConvertFrom-Json
$out=Join-Path $PSScriptRoot "$($pkg.name)-$($pkg.version).vsix"
$manifest=@"
<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011">
 <Metadata>
  <Identity Language="zh-CN" Id="$($pkg.name)" Version="$($pkg.version)" Publisher="$($pkg.publisher)" />
  <DisplayName>$($pkg.displayName)</DisplayName>
  <Description xml:space="preserve">$($pkg.description)</Description>
  <Categories>Other</Categories>
  <Properties>
   <Property Id="Microsoft.VisualStudio.Code.Engine" Value="$($pkg.engines.vscode)" />
   <Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="ui" />
   <Property Id="Microsoft.VisualStudio.Code.ExecutesCode" Value="true" />
  </Properties>
 </Metadata>
 <Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation>
 <Dependencies/>
 <Assets>
  <Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/>
  <Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md" Addressable="true"/>
 </Assets>
</PackageManifest>
"@
$types=@'
<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
 <Default Extension="vsixmanifest" ContentType="text/xml"/>
 <Default Extension="json" ContentType="application/json"/>
 <Default Extension="js" ContentType="application/javascript"/>
 <Default Extension="exe" ContentType="application/octet-stream"/>
 <Default Extension="html" ContentType="text/html"/>
 <Default Extension="md" ContentType="text/markdown"/>
</Types>
'@
$stream=[IO.File]::Create($out)
$zip=[IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Create)
try {
    foreach($item in @{'extension.vsixmanifest'=$manifest;'[Content_Types].xml'=$types}.GetEnumerator()){
        $writer=[IO.StreamWriter]::new($zip.CreateEntry($item.Key).Open())
        try { $writer.Write($item.Value) } finally { $writer.Dispose() }
    }
    foreach($file in 'package.json','panel.html','extension.js','Guard.exe','README.md'){
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Join-Path $PSScriptRoot $file),"extension/$file") | Out-Null
    }
} finally { $zip.Dispose();$stream.Dispose() }
Write-Output $out
