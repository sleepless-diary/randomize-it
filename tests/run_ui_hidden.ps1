param(
    [int]$TimeoutSec = 120
)
$ErrorActionPreference = 'Stop'
$root = 'D:\Projects\randomize-it'
$out = Join-Path $root 'tests\ui_test_result.txt'
$exe = 'C:\Program Files\Adobe\Adobe After Effects 2026\Support Files\AfterFX.exe'

if (Get-Process AfterFX -ErrorAction SilentlyContinue) {
    throw 'AfterFX is already running; refusing to start the hidden UI test to avoid touching a user session.'
}
if (Test-Path -LiteralPath $out) { Remove-Item -LiteralPath $out -Force }

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public static class RlHiddenDesktop {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct STARTUPINFO {
        public int cb;
        public string lpReserved;
        public string lpDesktop;
        public string lpTitle;
        public int dwX, dwY, dwXSize, dwYSize, dwXCountChars, dwYCountChars, dwFillAttribute, dwFlags;
        public short wShowWindow;
        public short cbReserved2;
        public IntPtr lpReserved2;
        public IntPtr hStdInput, hStdOutput, hStdError;
    }
    [StructLayout(LayoutKind.Sequential)]
    public struct PROCESS_INFORMATION {
        public IntPtr hProcess, hThread;
        public int dwProcessId, dwThreadId;
    }
    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern IntPtr CreateDesktop(string name, IntPtr device, IntPtr devmode, int flags, uint access, IntPtr sa);
    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool CloseDesktop(IntPtr hDesk);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern bool CreateProcess(string app, StringBuilder cmd, IntPtr pa, IntPtr ta, bool inherit, uint flags, IntPtr env, string cwd, ref STARTUPINFO si, out PROCESS_INFORMATION pi);
    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool CloseHandle(IntPtr h);
    public static int Launch(string exe, string cmd, string desktop, string cwd) {
        STARTUPINFO si = new STARTUPINFO();
        si.cb = Marshal.SizeOf(typeof(STARTUPINFO));
        si.lpDesktop = desktop;
        PROCESS_INFORMATION pi;
        if (!CreateProcess(exe, new StringBuilder(cmd), IntPtr.Zero, IntPtr.Zero, false, 0, IntPtr.Zero, cwd, ref si, out pi)) {
            throw new Exception("CreateProcess failed: " + Marshal.GetLastWin32Error());
        }
        CloseHandle(pi.hThread);
        CloseHandle(pi.hProcess);
        return pi.dwProcessId;
    }
}
"@

$deskName = 'RlHidden_' + [Guid]::NewGuid().ToString('N').Substring(0, 12)
$hDesk = [RlHiddenDesktop]::CreateDesktop($deskName, [IntPtr]::Zero, [IntPtr]::Zero, 0, 0x01FF, [IntPtr]::Zero)
if ($hDesk -eq [IntPtr]::Zero) { throw "CreateDesktop failed: $([System.Runtime.InteropServices.Marshal]::GetLastWin32Error())" }

try {
    $js = "`$.global.RL_TEST_UI_QUIT = true; `$.evalFile(File('D:/Projects/randomize-it/tests/ui_test.jsx'));"
    $cmd = '"' + $exe + '" -m -s "' + $js + '"'
    $aePid = [RlHiddenDesktop]::Launch($exe, $cmd, $deskName, $root)
    "hidden AE pid=$aePid desktop=$deskName"

    $deadline = (Get-Date).AddSeconds($TimeoutSec)
    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Seconds 1
        if (Test-Path -LiteralPath $out) {
            $content = Get-Content -Raw -Encoding UTF8 -LiteralPath $out
            if ($content -match 'result:') { break }
        }
        if (-not (Get-Process -Id $aePid -ErrorAction SilentlyContinue)) { break }
    }

    if (Test-Path -LiteralPath $out) {
        $content = Get-Content -Raw -Encoding UTF8 -LiteralPath $out
        ($content -split "`n") | Select-String -Pattern 'FAIL|EXCEPTION|BUILD ERROR|result:' | ForEach-Object { $_.Line }
    } else {
        'NO UI TEST OUTPUT'
    }

    # Give AE a moment to exit after app.quit().
    $deadline2 = (Get-Date).AddSeconds(15)
    while ((Get-Date) -lt $deadline2) {
        if (-not (Get-Process -Id $aePid -ErrorAction SilentlyContinue)) { break }
        Start-Sleep -Milliseconds 500
    }
    if (Get-Process -Id $aePid -ErrorAction SilentlyContinue) {
        "hidden AE still running after output; app.quit did not finish within 15s"
    } else {
        "hidden AE exited"
    }
} finally {
    if ($hDesk -ne [IntPtr]::Zero) { [void][RlHiddenDesktop]::CloseDesktop($hDesk) }
}
