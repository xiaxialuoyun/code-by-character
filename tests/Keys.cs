using System;
using System.Runtime.InteropServices;
using System.Diagnostics;
static class Keys {
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
 [DllImport("user32.dll")] static extern int GetClassName(IntPtr h,System.Text.StringBuilder n,int size);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr parent,IntPtr after,string cls,string name);
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
 [DllImport("user32.dll")] static extern void keybd_event(byte vk,byte scan,uint flags,UIntPtr extra);
 static int Main(string[] args) {
   uint pid;
   if(args[1]=="default"){
     var cls=new System.Text.StringBuilder(200);
     GetClassName(GetForegroundWindow(),cls,200);
     if(cls.ToString()=="XamlExplorerHostIslandWindow_WASDK" || cls.ToString()=="Progman"){
       IntPtr h=IntPtr.Zero;
       while((h=FindWindowEx(IntPtr.Zero,h,"Chrome_WidgetWin_1",null))!=IntPtr.Zero){
         GetWindowThreadProcessId(h,out pid);
         if(pid.ToString()==args[0] && Guard.IsCode(pid)){
           SetForegroundWindow(h);
           System.Threading.Thread.Sleep(200);
           break;
         }
       }
     }
   }
   GetWindowThreadProcessId(GetForegroundWindow(),out pid);
   if(pid.ToString()!=args[0]||!Guard.IsCode(pid)){Console.Error.WriteLine("Not foreground, pid="+pid);return 2;}
   switch(args[1]){
     case "default": Down(17);Down(18);Tap(89);Up(18);Up(17);break;
     case "start": Tap(120); break;
     case "noise": Tap(65);Tap(8);Tap(66);break;
     case "esc": Tap(27);break;
     case "after": Tap(67);break;
     default: return 3;
   }
   return 0;
 }
 static void Down(byte key){keybd_event(key,0,0,UIntPtr.Zero);}
 static void Up(byte key){keybd_event(key,0,2,UIntPtr.Zero);}
 static void Tap(byte key){ Down(key);Up(key); }
}
