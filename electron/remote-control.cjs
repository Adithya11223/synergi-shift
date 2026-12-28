'use strict';

const { spawn, execFile } = require('node:child_process');
const { clipboard } = require('electron');

/**
 * Zero-dependency real OS Remote Trackpad, Click, Scroll, Media & Slides controller.
 *  - macOS: Persistent Python3 + ctypes CoreGraphics/ApplicationServices worker (~0.3ms/move)
 *           + osascript fallback for volume/slides.
 *  - Windows: Persistent PowerShell user32.dll worker (~1ms/move) for SetCursorPos,
 *             mouse_event & keybd_event (Slides, Media & Volume keys).
 *
 * NOTE (macOS): Requires System Settings → Privacy & Security → Accessibility enabled for SYNERGi Shift.
 */
function createRemoteController() {
  let pyWorker = null;
  let psWorker = null;
  let disposed = false;

  // --- macOS persistent CoreGraphics worker (uses built-in system framework, zero pip installs) ---
  function ensureMacWorker() {
    if (process.platform !== 'darwin' || disposed) return null;
    if (pyWorker && !pyWorker.killed) return pyWorker;

    const pyScript = `
import sys, json, ctypes, ctypes.util
app_services = ctypes.CDLL('/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices')

class CGPoint(ctypes.Structure):
    _fields_ = [('x', ctypes.c_double), ('y', ctypes.c_double)]

app_services.CGEventCreate.argtypes = [ctypes.c_void_p]
app_services.CGEventCreate.restype = ctypes.c_void_p
app_services.CGEventGetLocation.argtypes = [ctypes.c_void_p]
app_services.CGEventGetLocation.restype = CGPoint
app_services.CGEventCreateMouseEvent.argtypes = [ctypes.c_void_p, ctypes.c_uint32, CGPoint, ctypes.c_uint32]
app_services.CGEventCreateMouseEvent.restype = ctypes.c_void_p
app_services.CGEventCreateKeyboardEvent.argtypes = [ctypes.c_void_p, ctypes.c_uint16, ctypes.c_bool]
app_services.CGEventCreateKeyboardEvent.restype = ctypes.c_void_p
app_services.CGEventSetFlags.argtypes = [ctypes.c_void_p, ctypes.c_uint64]
app_services.CGEventSetIntegerValueField.argtypes = [ctypes.c_void_p, ctypes.c_uint32, ctypes.c_int64]
app_services.CGEventPost.argtypes = [ctypes.c_uint32, ctypes.c_void_p]
app_services.CGWarpMouseCursorPosition.argtypes = [CGPoint]
app_services.CGMainDisplayID.restype = ctypes.c_uint32
app_services.CGDisplayPixelsWide.argtypes = [ctypes.c_uint32]
app_services.CGDisplayPixelsWide.restype = ctypes.c_size_t
app_services.CGDisplayPixelsHigh.argtypes = [ctypes.c_uint32]
app_services.CGDisplayPixelsHigh.restype = ctypes.c_size_t
app_services.CFRelease.argtypes = [ctypes.c_void_p]

kCGHIDEventTap = 0
kCGEventLeftMouseDown = 1
kCGEventLeftMouseUp = 2
kCGEventRightMouseDown = 3
kCGEventRightMouseUp = 4
kCGEventMouseMoved = 5
kCGMouseButtonLeft = 0
kCGMouseButtonRight = 1
kCGMouseEventClickState = 1
kCGEventFlagMaskCommand = 1 << 20

def get_pos():
    ev = app_services.CGEventCreate(None)
    pt = app_services.CGEventGetLocation(ev)
    app_services.CFRelease(ev)
    return pt.x, pt.y

def move_rel(dx, dy):
    x, y = get_pos()
    did = app_services.CGMainDisplayID()
    w = float(app_services.CGDisplayPixelsWide(did) or 1440)
    h = float(app_services.CGDisplayPixelsHigh(did) or 900)
    nx = max(0.0, min(w - 1.0, x + dx))
    ny = max(0.0, min(h - 1.0, y + dy))
    pt = CGPoint(nx, ny)
    ev = app_services.CGEventCreateMouseEvent(None, kCGEventMouseMoved, pt, kCGMouseButtonLeft)
    app_services.CGEventPost(kCGHIDEventTap, ev)
    app_services.CFRelease(ev)

def click(btn):
    x, y = get_pos()
    pt = CGPoint(x, y)
    if btn == 'right':
        d = app_services.CGEventCreateMouseEvent(None, kCGEventRightMouseDown, pt, kCGMouseButtonRight)
        u = app_services.CGEventCreateMouseEvent(None, kCGEventRightMouseUp, pt, kCGMouseButtonRight)
        app_services.CGEventPost(kCGHIDEventTap, d)
        app_services.CGEventPost(kCGHIDEventTap, u)
        app_services.CFRelease(d); app_services.CFRelease(u)
    elif btn == 'double':
        for cs in (1, 2):
            d = app_services.CGEventCreateMouseEvent(None, kCGEventLeftMouseDown, pt, kCGMouseButtonLeft)
            u = app_services.CGEventCreateMouseEvent(None, kCGEventLeftMouseUp, pt, kCGMouseButtonLeft)
            app_services.CGEventSetIntegerValueField(d, kCGMouseEventClickState, cs)
            app_services.CGEventSetIntegerValueField(u, kCGMouseEventClickState, cs)
            app_services.CGEventPost(kCGHIDEventTap, d)
            app_services.CGEventPost(kCGHIDEventTap, u)
            app_services.CFRelease(d); app_services.CFRelease(u)
    else:
        d = app_services.CGEventCreateMouseEvent(None, kCGEventLeftMouseDown, pt, kCGMouseButtonLeft)
        u = app_services.CGEventCreateMouseEvent(None, kCGEventLeftMouseUp, pt, kCGMouseButtonLeft)
        app_services.CGEventPost(kCGHIDEventTap, d)
        app_services.CGEventPost(kCGHIDEventTap, u)
        app_services.CFRelease(d); app_services.CFRelease(u)

def key_tap(keycode, cmd=False):
    d = app_services.CGEventCreateKeyboardEvent(None, keycode, True)
    u = app_services.CGEventCreateKeyboardEvent(None, keycode, False)
    if cmd:
        app_services.CGEventSetFlags(d, kCGEventFlagMaskCommand)
        app_services.CGEventSetFlags(u, kCGEventFlagMaskCommand)
    app_services.CGEventPost(kCGHIDEventTap, d)
    app_services.CGEventPost(kCGHIDEventTap, u)
    app_services.CFRelease(d); app_services.CFRelease(u)

for line in sys.stdin:
    line = line.strip()
    if not line: continue
    try:
        m = json.loads(line)
        op = m.get('op')
        if op == 'move':
            move_rel(float(m.get('dx', 0)), float(m.get('dy', 0)))
        elif op == 'click':
            click(m.get('button', 'left'))
        elif op == 'key':
            key_tap(int(m.get('code', 0)), bool(m.get('cmd', False)))
    except Exception:
        pass
`;
    try {
      pyWorker = spawn('python3', ['-u', '-c', pyScript], { stdio: ['pipe', 'ignore', 'ignore'] });
      pyWorker.on('exit', () => { pyWorker = null; });
      pyWorker.on('error', () => { pyWorker = null; });
      return pyWorker;
    } catch {
      pyWorker = null;
      return null;
    }
  }

  // --- Windows persistent PowerShell user32.dll worker ---
  function ensureWinWorker() {
    if (process.platform !== 'win32' || disposed) return null;
    if (psWorker && !psWorker.killed) return psWorker;

    const psInit = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class SynergiInput {
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int dx, int dy, int d, IntPtr e);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  public static void MoveRel(int dx, int dy) { POINT p; GetCursorPos(out p); SetCursorPos(p.X + dx, p.Y + dy); }
  public static void Click(string btn) {
    if (btn == "right") { mouse_event(0x08,0,0,0,IntPtr.Zero); mouse_event(0x10,0,0,0,IntPtr.Zero); }
    else if (btn == "double") {
      mouse_event(0x02,0,0,0,IntPtr.Zero); mouse_event(0x04,0,0,0,IntPtr.Zero);
      System.Threading.Thread.Sleep(40);
      mouse_event(0x02,0,0,0,IntPtr.Zero); mouse_event(0x04,0,0,0,IntPtr.Zero);
    } else { mouse_event(0x02,0,0,0,IntPtr.Zero); mouse_event(0x04,0,0,0,IntPtr.Zero); }
  }
  public static void Key(byte vk) { keybd_event(vk,0,0,UIntPtr.Zero); keybd_event(vk,0,2,UIntPtr.Zero); }
}
"@
while ($null -ne ($line = [Console]::In.ReadLine())) {
  $p = $line.Split(' ')
  switch ($p[0]) {
    'M' { [SynergiInput]::MoveRel([int]$p[1], [int]$p[2]) }
    'C' { [SynergiInput]::Click($p[1]) }
    'K' { [SynergiInput]::Key([byte]$p[1]) }
    'V' {
      [SynergiInput]::keybd_event(0x11,0,0,[UIntPtr]::Zero)
      [SynergiInput]::Key(0x56)
      [SynergiInput]::keybd_event(0x11,0,2,[UIntPtr]::Zero)
    }
  }
}
`;
    try {
      psWorker = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psInit], {
        stdio: ['pipe', 'ignore', 'ignore'],
        windowsHide: true,
      });
      psWorker.on('exit', () => { psWorker = null; });
      psWorker.on('error', () => { psWorker = null; });
      return psWorker;
    } catch {
      psWorker = null;
      return null;
    }
  }

  function runMacAppleScript(script) {
    execFile('osascript', ['-e', script], { timeout: 2500 }, () => {});
  }

  function sendMac(obj) {
    const w = ensureMacWorker();
    if (w && w.stdin.writable) w.stdin.write(`${JSON.stringify(obj)}\n`);
  }

  function sendWin(line) {
    const w = ensureWinWorker();
    if (w && w.stdin.writable) w.stdin.write(`${line}\n`);
  }

  function handle(payload) {
    if (!payload || !payload.action) return;
    const action = String(payload.action);

    if (action === 'move') {
      const dx = Math.round(Number(payload.dx || 0));
      const dy = Math.round(Number(payload.dy || 0));
      if (dx === 0 && dy === 0) return;
      if (process.platform === 'darwin') sendMac({ op: 'move', dx, dy });
      else if (process.platform === 'win32') sendWin(`M ${dx} ${dy}`);
      return;
    }

    if (action === 'click') {
      const btn = ['left', 'right', 'double'].includes(payload.button) ? payload.button : 'left';
      if (process.platform === 'darwin') sendMac({ op: 'click', button: btn });
      else if (process.platform === 'win32') sendWin(`C ${btn}`);
      return;
    }

    if (action === 'text') {
      const text = String(payload.text || '');
      if (!text) return;
      clipboard.writeText(text);
      if (process.platform === 'darwin') sendMac({ op: 'key', code: 9, cmd: true }); // Cmd+V
      else if (process.platform === 'win32') sendWin('V');
      return;
    }

    if (action === 'command') {
      const cmd = String(payload.command || '');
      if (process.platform === 'darwin') {
        switch (cmd) {
          case 'slide_next':
            sendMac({ op: 'key', code: 124 }); // Right Arrow
            break;
          case 'slide_prev':
            sendMac({ op: 'key', code: 123 }); // Left Arrow
            break;
          case 'play_pause':
            sendMac({ op: 'key', code: 49 }); // Space (works in YouTube, QuickTime, VLC, Keynote, Spotify focused)
            runMacAppleScript('try\ntell application "Music" to playpause\nend try\ntry\ntell application "Spotify" to playpause\nend try');
            break;
          case 'next':
            runMacAppleScript('try\ntell application "Music" to next track\nend try\ntry\ntell application "Spotify" to next track\nend try');
            break;
          case 'prev':
            runMacAppleScript('try\ntell application "Music" to previous track\nend try\ntry\ntell application "Spotify" to previous track\nend try');
            break;
          case 'vol_up':
            runMacAppleScript('set volume output volume ((output volume of (get volume settings)) + 6)');
            break;
          case 'vol_down':
            runMacAppleScript('set volume output volume ((output volume of (get volume settings)) - 6)');
            break;
        }
      } else if (process.platform === 'win32') {
        const vkMap = {
          slide_next: 0x27, // VK_RIGHT
          slide_prev: 0x25, // VK_LEFT
          play_pause: 0xB3, // VK_MEDIA_PLAY_PAUSE
          next: 0xB0,       // VK_MEDIA_NEXT_TRACK
          prev: 0xB1,       // VK_MEDIA_PREV_TRACK
          vol_up: 0xAF,     // VK_VOLUME_UP
          vol_down: 0xAE,   // VK_VOLUME_DOWN
        };
        const vk = vkMap[cmd];
        if (vk) sendWin(`K ${vk}`);
      }
    }
  }

  function dispose() {
    disposed = true;
    try { pyWorker?.kill(); } catch {}
    try { psWorker?.kill(); } catch {}
    pyWorker = null;
    psWorker = null;
  }

  // Pre-warm worker immediately so the very first swipe has ZERO delay!
  if (process.platform === 'darwin') ensureMacWorker();
  else if (process.platform === 'win32') ensureWinWorker();

  return { handle, dispose };
}

module.exports = { createRemoteController };
