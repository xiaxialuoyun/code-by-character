'use strict';
const vscode = require('vscode');
const {spawn} = require('node:child_process');
const {createInterface} = require('node:readline');
const fs = require('node:fs');
const {randomBytes} = require('node:crypto');
const {performance} = require('node:perf_hooks');
const path = require('node:path');
const {window:win, commands} = vscode;
const keys = require('./package.json').contributes.keybindings.filter(b => b.command === 'codeByChar.start').map(b => b.key);
const pretty = k => k.toUpperCase().replace(/CTRL|ALT|SHIFT/g, s=>s[0]+s.slice(1).toLowerCase());
const delay = ms => new Promise(resolve=>setTimeout(resolve,ms));
const validSpeed = n => Number.isInteger(n) && n>=1 && n<=100;
let ctx, panel, draft='', code='', speed, key, status, active, idleTimer;

function idle(message) {
  clearTimeout(idleTimer);
  status.command='codeByChar.panel';
  status.tooltip='点击预填代码和设置速度 · '+pretty(key)+' 开始输入';
  status.text='$(keyboard) '+(message || '逐字输入');
  if(message) idleTimer=setTimeout(()=>{if(!active)idle();},4500);
}
async function prepare(text,cps,hotkey) {
  if (typeof text!=='string' || !validSpeed(cps) || !keys.includes(hotkey)) throw Error('请检查输入速度和快捷键');
  await ctx.globalState.update('prefs',{speed:cps,key:hotkey});
  await commands.executeCommand('setContext','codeByChar.key',hotkey);
  draft=code=text;
  key=hotkey;
  speed=cps;
  idle(text ? '已就绪 · '+pretty(key) : '已清空');
}
function openPanel() {
  if (active) return;
  if(panel) return panel.reveal();
  const p=panel=win.createWebviewPanel('codeByChar.panel','代码逐字输入',vscode.ViewColumn.Active,
    {enableScripts:true,retainContextWhenHidden:true,localResourceRoots:[]});
  p.onDidDispose(()=>{panel=undefined;});
  p.webview.onDidReceiveMessage(async msg=>{
    if (p!==panel || active) return;
    if(msg.type==='load') return p.webview.postMessage({draft,speed,key,keys:keys.map(k=>[k,pretty(k)])});
    if(msg.type==='draft' && typeof msg.text==='string') draft=msg.text;
    if(msg.type==='apply'){
      try {
        await prepare(msg.text,msg.speed,msg.key);
        p.dispose();
        await commands.executeCommand('workbench.action.focusActiveEditorGroup');
      } catch(e) { win.showErrorMessage(e.message); }
    }
  });
  p.webview.html=fs.readFileSync(path.join(__dirname,'panel.html'),'utf8').replaceAll('NONCE',randomBytes(18).toString('hex'));
}

// A short-lived child filters only while its parent regularly confirms progress.
function protect(run) {
  const child=spawn(path.join(__dirname,'Guard.exe'),[process.env.VSCODE_PID || String(process.ppid)],
    {windowsHide:true,stdio:['pipe','pipe','pipe']});
  child.stderr.on('data',data=>console.warn('Guard:',data.toString()));
  return new Promise(resolve=>{
    let ready=false;
    const fail=msg=>{if(!run.closing)run.stop(msg);resolve(false);};
    const timeout=setTimeout(()=>fail('键盘保护启动超时'),4000);
    const reader=createInterface({input:child.stdout});
    const ended=new Promise(end=>{
      child.once('close',rc=>{
        end();
        if(!ready || rc!==0) fail(rc===2?'请保持 VS Code 窗口在前台':'键盘保护退出 · '+rc);
        else if(!run.closing)fail('键盘保护已退出');
      });
    });
    run.close=async()=>{
      clearTimeout(timeout);
      run.closing=true;
      child.stdin.end();
      const force=setTimeout(()=>child.kill(),500);
      await ended;
      clearTimeout(force);
    };
    run.beat=()=>{if(!run.reason && !child.stdin.destroyed)child.stdin.write('+\n');};
    child.once('error',()=>fail('无法启动 Guard.exe'));
    child.stdin.on('error',()=>fail('键盘保护连接已关闭'));
    reader.on('line',line=>{
      if(line==='ready'){
        ready=true;
        clearTimeout(timeout);
        run.beat();
        resolve(true);
      } else if(line!=='done'){
        fail(({escape:'已停止',focus:'窗口已切换',timeout:'编辑器响应超时'})[line] || '保护已结束');
      }
    });
  });
}

async function start() {
  if(active)return;
  if(!code || draft!==code) return openPanel();
  const editor=win.activeTextEditor;
  if(!editor || !win.state.focused) return win.showInformationMessage('请先单击要输入的编辑器。');
  if(editor.selections.length!==1 || !editor.selection.isEmpty)
    return win.showInformationMessage('请取消选区，只保留一个光标。');
  const doc=editor.document;
  const eol=doc.eol===vscode.EndOfLine.CRLF?'\r\n':'\n';
  const chars=Array.from(code.replace(/\r\n?/g,'\n'));
  let offset=doc.offsetAt(editor.selection.active), version=doc.version, count=0;
  const run=active={stop(reason){this.reason ||= reason;}};
  const subs=[
    win.onDidChangeWindowState(s=>{if(!s.focused)run.stop('窗口已切换');}),
    win.onDidChangeActiveTextEditor(e=>{if(e!==editor)run.stop('编辑器已切换');}),
    win.onDidChangeTextEditorSelection(e=>{if(e.textEditor===editor && e.kind===vscode.TextEditorSelectionChangeKind.Mouse)run.stop('光标已移动');})
  ];
  clearTimeout(idleTimer);
  status.command='codeByChar.stop';
  status.tooltip='点击或按 Esc 停止，保留已输入部分';
  status.text='$(loading~spin) 正在准备 · Esc 停止';
  try {
    await commands.executeCommand('setContext','codeByChar.busy',true);
    if(!run.reason && await protect(run)){
      let due=performance.now(), lastUpdate=-Infinity;
      while(count<chars.length && !run.reason){
        const wait=due-performance.now();
        if(wait>0) await delay(Math.min(40,Math.ceil(wait)));
        if(run.reason)break;
        const now=performance.now();
        if(now<due)continue;
        if(!win.state.focused || win.activeTextEditor!==editor || doc.isClosed || doc.version!==version){
          run.stop('目标已变化');break;
        }
        run.beat();
        const ch=chars[count]==='\n'?eol:chars[count];
        const pos=doc.positionAt(offset);
        const ok=await editor.edit(b=>b.insert(pos,ch),{undoStopBefore:count===0,undoStopAfter:count===chars.length-1});
        if(!ok){run.stop('无法写入，请检查只读状态');break;}
        count++;
        offset+=ch.length;
        version++;
        if(doc.version!==version || doc.isClosed){run.stop('文档已变化');break;}
        const end=doc.positionAt(offset);
        if(!run.reason && win.activeTextEditor===editor){
          editor.selection=new vscode.Selection(end,end);
          if(now-lastUpdate>=80 || count===chars.length || ch===eol){
            editor.revealRange(new vscode.Range(end,end),vscode.TextEditorRevealType.InCenterIfOutsideViewport);
            status.text='$(debug-stop) '+count+' / '+chars.length+' · Esc 停止';
            lastUpdate=now;
          }
        }
        due=Math.max(due+1000/speed,performance.now());
      }
    }
  } catch(e) {run.stop('输入失败');win.showErrorMessage('逐字输入失败 · '+e.message);}
  finally {
    subs.forEach(s=>s.dispose());
    if(run.close)await run.close();
    active=undefined;
    idle((run.reason || '输入完成')+' · '+count+'/'+chars.length);
    await commands.executeCommand('setContext','codeByChar.busy',false);
    if(run.reason && !count && !['已停止','窗口已切换','编辑器已切换','光标已移动'].includes(run.reason))
      win.showWarningMessage('逐字输入 · '+run.reason);
  }
  return {count,reason:run.reason};
}
async function activate(context){
  ctx=context;
  const prefs=ctx.globalState.get('prefs',{});
  key=keys.includes(prefs.key)?prefs.key:keys[0];
  speed=validSpeed(prefs.speed)?prefs.speed:12;
  status=win.createStatusBarItem('codeByChar',vscode.StatusBarAlignment.Right,110);
  status.name='代码逐字输入';
  ctx.subscriptions.push(status,commands.registerCommand('codeByChar.panel',openPanel),
    commands.registerCommand('codeByChar.start',start),
    commands.registerCommand('codeByChar.stop',()=>active?.stop('已停止')));
  await commands.executeCommand('setContext','codeByChar.key',key);
  idle();status.show();
  if(ctx.extensionMode===vscode.ExtensionMode.Test)return {prepare};
}
function deactivate(){clearTimeout(idleTimer);active?.stop('扩展已关闭');panel?.dispose();}
module.exports={activate,deactivate};
