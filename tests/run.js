const v=require('vscode');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const sleep=n=>new Promise(r=>setTimeout(r,n));
const run=(...args)=>v.commands.executeCommand(...args);
async function until(fn,n=4000){
  const start=Date.now();
  while(!fn()){if(Date.now()-start>n)throw Error('timeout '+fn); await sleep(25);}
}
exports.run=async function(){
 const dir=process.env.TYPER_TEST;
 const log=x=>fs.appendFileSync(path.join(dir,'result.log'),x+'\n');
 const pid=process.env.VSCODE_PID || String(process.ppid);
 const send=key=>require('node:child_process').execFileSync(path.join(dir,'Keys.exe'),[pid,key],{windowsHide:true});
 try {
  log(JSON.stringify({version:v.version,ppid:process.ppid,main:pid,focus:v.window.state.focused}));
  const ext=v.extensions.getExtension('aiwoke-local.code-by-character');
  const {prepare}=await ext.activate();
  const show=async(content='')=>v.window.showTextDocument(await v.workspace.openTextDocument({content,language:'javascript'}));
  let ed=await show('/*start*/');
  const read=fs.readFileSync;
  // Drive just the test webview, even when the OS gives focus to Explorer.
  fs.readFileSync=function(file,...args){
    const data=read.call(this,file,...args);
    if(file!==path.join(ext.extensionPath,'panel.html') && String(file).toLowerCase()!==path.join(ext.extensionPath,'panel.html').toLowerCase())return data;
    return data.replace('</script>',`
      window.addEventListener('message',()=>{
        src.value='ddd';
        src.dispatchEvent(new Event('input'));
        document.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',ctrlKey:true}));
      },{once:true});
    </script>`);
  };
  try {await run('codeByChar.panel');}finally{fs.readFileSync=read;}
  await sleep(250);
  await until(()=>v.window.activeTextEditor?.document===ed.document);
  await until(()=>v.window.state.focused);
  await sleep(400);
  send('default');
  await until(()=>ed.document.getText()==='ddd/*start*/');
  await sleep(200);
  log('webview DDD, Ctrl+Enter, Ctrl+Alt+Y ok');
  ed=await show('/*tail*/');
  await until(()=>v.window.state.focused);
  log('panel opened, closed, editor focused');
  const code='function demo() {\n\treturn "中文😀";\n}\n';
  await prepare(code,20,'f9');
  let t=Date.now();
  const r=await run('codeByChar.start');
  log('full '+JSON.stringify(r)+' '+(Date.now()-t)+'ms');
  assert.equal(ed.document.getText().replace(/\r\n/g,'\n'),code+'/*tail*/');
  assert.equal(r.count,Array.from(code).length);
  await run('undo');await sleep(180);
  assert.equal(ed.document.getText(),'/*tail*/');
  log('unicode, indentation, suffix, undo ok');
  ed=await show();
  await prepare('12345678901234567890',6,'f9');
  await sleep(250);send('start');
  await until(()=>ed.document.getText().length>=2);
  send('noise');await sleep(240);
  send('esc');await sleep(300);
  const partial=ed.document.getText();
  log('F9 noise escape result '+JSON.stringify(partial));
  assert.ok(partial.length>0 && partial.length<15 && '12345678901234567890'.startsWith(partial));
  send('after');await sleep(250);
  assert.equal(ed.document.getText().toLowerCase(),partial+'c');
  log('keyboard restored');
  ed=await show();
  const pending=run('codeByChar.start');
  await until(()=>ed.document.getText().length>=1);
  const other=await show('untouched');
  const stopped=await pending;
  assert.ok(stopped.reason);
  assert.equal(other.document.getText(),'untouched');
  log('editor switch '+JSON.stringify(stopped));
  await prepare('12345678901234567890',10,'ctrl+alt+y');
  t=Date.now();const finish=await run('codeByChar.start');
  const ms=Date.now()-t;
  log('10 cps '+JSON.stringify(finish)+' '+ms+'ms');
  assert.equal(finish.count,20);
  assert.ok(ms>=1850 && ms<3300);
  send('after');await sleep(200);
  assert.equal(other.document.getText().toLowerCase(),'12345678901234567890cuntouched');
  ed=await show();
  await prepare('Z'.repeat(100),100,'ctrl+alt+y');
  t=Date.now();
  const fast=await run('codeByChar.start');
  log('100 cps '+JSON.stringify(fast)+' '+(Date.now()-t)+'ms');
  assert.equal(ed.document.getText(),'Z'.repeat(100));
  log('PASS');
 } catch(e) {log(e.stack);throw e;}
};
