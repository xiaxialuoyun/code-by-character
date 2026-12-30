using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

// Runs for one playback, owns no persistent state. Never transmits keystrokes.
static class Guard {
    delegate IntPtr Proc(int n, IntPtr msg, IntPtr data);
    [DllImport("user32.dll", SetLastError=true)] static extern IntPtr SetWindowsHookEx(int id, Proc proc, IntPtr module, uint thread);
    [DllImport("user32.dll")] static extern bool UnhookWindowsHookEx(IntPtr hook);
    [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr hook, int n, IntPtr msg, IntPtr data);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("kernel32.dll")] static extern IntPtr GetModuleHandle(string module);
    [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr handle, uint flags, System.Text.StringBuilder path, ref int size);
    internal static bool IsCode(uint pid) {
        IntPtr handle=OpenProcess(0x1000,false,pid);
        if(handle==IntPtr.Zero)return false;
        try {
            int length=32768;
            var path=new System.Text.StringBuilder(length);
            if(!QueryFullProcessImageName(handle,0,path,ref length))return false;
            string exe=System.IO.Path.GetFileName(path.ToString()).ToLowerInvariant();
            return exe=="code.exe" || exe=="code - insiders.exe";
        } finally {CloseHandle(handle);}
    }
    static readonly Proc handler = Filter;
    static readonly Stopwatch clock = Stopwatch.StartNew();
    static long lastBeat;
    static volatile bool done;
    static string reason;
    static IntPtr target, hook;

    // Pass key releases so modifiers held at launch cannot get stuck.
    internal static int Policy(int key, bool down) {
        if (!down || key == 0x5B || key == 0x5C) return 0;
        return key == 27 ? 2 : 1;
    }
    static IntPtr Filter(int n, IntPtr msg, IntPtr data) {
        if (n >= 0 && reason == null && !done) {
            if (GetForegroundWindow() != target) reason = "focus";
            else {
                int action = Policy(Marshal.ReadInt32(data), msg.ToInt32()==0x100 || msg.ToInt32()==0x104);
                if (action == 2) reason = "escape";
                if (action != 0) return new IntPtr(1);
            }
        }
        return CallNextHookEx(hook,n,msg,data);
    }
    static void ReadPipe() {
        try {
            while (Console.ReadLine() == "+") Interlocked.Exchange(ref lastBeat, clock.ElapsedMilliseconds);
        } catch (System.IO.IOException) {} finally { done = true; }
    }
    static int Main(string[] args) {
        uint pid;
        target = GetForegroundWindow();
        GetWindowThreadProcessId(target, out pid);
        if (args.Length != 1 || pid.ToString() != args[0] || target == IntPtr.Zero) return 2;
        if (!IsCode(pid)) return 2;
        var reader = new Thread(ReadPipe) { IsBackground = true };
        reader.Start();
        using (var timer = new System.Windows.Forms.Timer { Interval = 16 }) {
            timer.Tick += delegate {
                if (GetForegroundWindow() != target && reason == null) reason = "focus";
                if (clock.ElapsedMilliseconds - Interlocked.Read(ref lastBeat) > 2500 && reason == null) reason = "timeout";
                if (done || reason != null) Application.ExitThread();
            };
            timer.Start();
            hook = SetWindowsHookEx(13, handler, GetModuleHandle(null), 0);
            if (hook == IntPtr.Zero) return 10000 + Marshal.GetLastWin32Error();
            try {
                Console.WriteLine("ready");
                Application.Run();
            } finally { UnhookWindowsHookEx(hook); }
        }
        Console.WriteLine(reason ?? "done");
        return 0;
    }
}
