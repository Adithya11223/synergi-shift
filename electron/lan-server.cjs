'use strict';

const http = require('node:http');
const crypto = require('node:crypto');
const dgram = require('node:dgram');
const net = require('node:net');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isPrivateLanIpv4(addr) {
  return (
    /^192\.168\.\d+\.\d+$/.test(addr) ||
    /^10\.\d+\.\d+\.\d+$/.test(addr) ||
    /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(addr)
  );
}

function resolveIslandProfile() {
  return null;
}

function getLocalIp() {
  const interfaces = os.networkInterfaces();
  const candidates = [];
  for (const name of Object.keys(interfaces)) {
    const isVirtual = /^(utun|awdl|llw|docker|veth|vmnet|br-|lo|tap|tun)/i.test(name);
    const isPreferred = /^(en\d+|eth\d+|wl|wi-?fi|ethernet)/i.test(name);
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal && !iface.address.startsWith('169.254.')) {
        let score = 0;
        if (isPrivateLanIpv4(iface.address)) score += 10;
        if (isPreferred) score += 6;
        if (isVirtual) score -= 20;
        if (iface.address.startsWith('192.168.')) score += 2;
        candidates.push({ address: iface.address, score, name });
      }
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.address || '127.0.0.1';
}

function generatePin() {
  const n = crypto.randomInt(100000, 1000000);
  const s = String(n);
  return `${s.slice(0, 3)}-${s.slice(3)}`;
}

function isLoopback(req) {
  const addr = String(req.socket.remoteAddress || '').replace('::ffff:', '');
  return addr === '127.0.0.1' || addr === '::1' || addr === '';
}

function sanitizeFileName(name) {
  const base = path.basename(String(name || `upload-${Date.now()}`));
  const cleaned = base.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim();
  return cleaned || `upload-${Date.now()}`;
}

function readBodyJson(req, limitBytes = 50 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > limitBytes) {
        reject(new Error('Payload too large (max 50 MB)'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function saveBase64File(targetDir, name, dataUrl) {
  const safeName = sanitizeFileName(name);
  const match = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Invalid file data URL');
  }
  const buf = Buffer.from(match[2], 'base64');
  fs.mkdirSync(targetDir, { recursive: true });
  let finalName = safeName;
  let outPath = path.join(targetDir, finalName);
  if (fs.existsSync(outPath)) {
    const ext = path.extname(safeName);
    const stem = path.basename(safeName, ext);
    finalName = `${stem}-${Date.now()}${ext}`;
    outPath = path.join(targetDir, finalName);
  }
  fs.writeFileSync(outPath, buf);
  return {
    name: finalName,
    mime: match[1] || 'application/octet-stream',
    sizeBytes: buf.length,
    savedPath: outPath,
    downloadUrl: `/api/files/${encodeURIComponent(finalName)}`,
  };
}

function renderMobileCompanionHtml({ hostname, localIp, port }) {
  const safeHost = escapeHtml(hostname);
  const safeIp = escapeHtml(localIp);
  const safePort = escapeHtml(port);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1" />
  <title>SYNERGi Shift Companion</title>
  <style>
    :root { --bg:#F2F5FB; --well:#E8EEF7; --card:#FFFFFF; --line:#C1C6D5; --ink:#0B1C30; --muted:#414753; --pri:#0066CC; --pri-d:#004E9F; --sec:#006C4A; --sec-bg:#82F5C1; --err:#BF0715; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:Inter,system-ui,-apple-system,sans-serif; background:radial-gradient(circle at 20% 0%,rgba(0,102,204,.09),transparent 55%),var(--bg); color:var(--ink); padding:16px; }
    .wrap { max-width:440px; margin:0 auto; display:flex; flex-direction:column; gap:14px; }
    .card { background:rgba(255,255,255,.94); backdrop-filter:blur(16px); border:1px solid var(--line); border-radius:16px; padding:16px; display:flex; flex-direction:column; gap:10px; box-shadow:0 12px 28px rgba(11,28,48,.06); }
    .pill { display:inline-flex; align-items:center; gap:6px; padding:5px 11px; border-radius:999px; background:var(--sec-bg); color:#004B32; font-size:12px; font-weight:600; width:fit-content; }
    .dot { width:8px; height:8px; border-radius:50%; background:var(--sec); }
    .dot.off { background:#727784; }
    h1 { font-size:20px; margin:0; letter-spacing:-.3px; }
    h2 { font-size:15px; margin:0; }
    p { margin:0; font-size:13px; color:var(--muted); line-height:1.4; }
    input, textarea { width:100%; padding:10px 12px; border-radius:10px; border:1px solid var(--line); background:#fff; color:var(--ink); font:inherit; font-size:14px; }
    input:focus, textarea:focus { outline:none; border-color:var(--pri); }
    button { border:0; border-radius:999px; background:var(--pri); color:#fff; font:inherit; font-weight:600; font-size:14px; padding:11px 16px; cursor:pointer; }
    button:active { background:var(--pri-d); transform:scale(.99); }
    button:disabled { opacity:.6; cursor:not-allowed; }
    button.sec { background:var(--well); color:var(--ink); border:1px solid var(--line); }
    .row { display:flex; gap:8px; align-items:center; }
    .between { justify-content:space-between; }
    .status { font-size:12px; color:var(--sec); min-height:16px; font-weight:500; }
    .status.err { color:var(--err); }
    .inbox { display:flex; flex-direction:column; gap:8px; max-height:260px; overflow-y:auto; }
    .inbox-item { padding:10px; border-radius:10px; background:var(--well); border:1px solid var(--line); font-size:13px; display:flex; flex-direction:column; gap:6px; }
    .inbox-meta { font-size:11px; color:var(--muted); font-family:ui-monospace,SFMono-Regular,monospace; }
    .dl-link { display:inline-flex; align-items:center; justify-content:center; gap:6px; padding:7px 12px; border-radius:999px; background:var(--pri); color:#fff; text-decoration:none; font-size:12px; font-weight:600; width:fit-content; }
    .prog-wrap { width:100%; height:8px; border-radius:999px; background:var(--well); overflow:hidden; display:none; }
    .prog-bar { height:100%; width:0%; background:var(--pri); transition:width .12s linear; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <div class="row between">
        <div class="pill"><span class="dot" id="connDot"></span><span id="connLabel">${safeHost} &bull; ${safeIp}:${safePort}</span></div>
        <button id="unpairBtn" class="sec" style="display:none; padding:5px 10px; font-size:12px;">Disconnect</button>
      </div>
      <h1>SYNERGi Shift Companion</h1>
      <p>Two-way Wi-Fi transfer: share files, clipboard items, notes, and notifications directly with your laptop.</p>
    </div>

    <div class="card" id="pairCard">
      <h2>Pair with Laptop</h2>
      <input id="deviceName" placeholder="Phone name (e.g. iQOO 13)" value="Android Phone" />
      <input id="pinInput" inputmode="numeric" placeholder="6-digit PIN from laptop screen" />
      <button id="pairBtn">Pair Now</button>
      <div class="status" id="pairStatus"></div>
    </div>

    <div id="controls" style="display:none; flex-direction:column; gap:14px;">
      <div class="card">
        <h2>Live Camera &amp; Screen Stream</h2>
        <p>Stream your phone camera straight to the laptop&rsquo;s <b>Webcam</b> view, or share your screen to <b>Screen Mirror</b>.</p>
        <video id="streamVideo" autoplay playsinline muted style="display:none; width:100%; border-radius:10px; max-height:180px; object-fit:cover; background:#0b1c30;"></video>
        <div class="row">
          <button id="camStreamBtn" style="flex:1;">Start Camera</button>
          <button id="camFlipBtn" class="sec">Rear</button>
        </div>
        <button id="screenStreamBtn" class="sec">Share Phone Screen</button>
        <button id="stopStreamBtn" class="sec" style="display:none; color:#BF0715;">Stop Streaming</button>
        <div class="status" id="streamStatus"></div>
      </div>

      <div class="card">
        <h2>From Laptop (Live Inbox &amp; Files)</h2>
        <div class="inbox" id="inbox">
          <p id="inboxEmpty">Connected! Files, clipboard items, notes, and replies sent from your laptop appear here.</p>
        </div>
      </div>

      <div class="card">
        <h2>Send File / Photo to Laptop</h2>
        <input id="fileInput" type="file" />
        <div class="prog-wrap" id="progWrap"><div class="prog-bar" id="progBar"></div></div>
        <button id="fileBtn">Send to Laptop</button>
      </div>

      <div class="card">
        <h2>Send Clipboard to Laptop</h2>
        <textarea id="clipText" rows="2" placeholder="Paste text or link..."></textarea>
        <button id="clipBtn">Sync Clipboard</button>
      </div>

      <div class="card">
        <h2>Send Synced Note</h2>
        <input id="noteTitle" placeholder="Note title" />
        <textarea id="noteBody" rows="3" placeholder="Write a note..."></textarea>
        <button id="noteBtn">Save Note on Laptop</button>
      </div>

      <div class="card">
        <h2>Push Notification to Laptop</h2>
        <div class="row">
          <input id="notifText" placeholder="Hello from phone!" />
          <button id="notifBtn" class="sec">Send</button>
        </div>
      </div>

      <div class="status" id="actionStatus" style="text-align:center;"></div>
    </div>
  </div>
  <script>
    const params = new URLSearchParams(location.search);
    if (params.get('pin')) document.getElementById('pinInput').value = params.get('pin');
    let token = localStorage.getItem('synergi_phone_token') || null;
    const savedName = localStorage.getItem('synergi_phone_name');
    if (savedName) document.getElementById('deviceName').value = savedName;
    let es = null;

    const setStatus = (el, msg, isErr) => {
      const node = document.getElementById(el);
      node.textContent = msg;
      node.className = isErr ? 'status err' : 'status';
    };

    const setConnectedUi = (connected, label) => {
      document.getElementById('pairCard').style.display = connected ? 'none' : 'flex';
      document.getElementById('controls').style.display = connected ? 'flex' : 'none';
      document.getElementById('unpairBtn').style.display = connected ? 'inline-flex' : 'none';
      document.getElementById('connDot').className = connected ? 'dot' : 'dot off';
      if (label) document.getElementById('connLabel').textContent = label;
    };

    const formatSize = (b) => {
      if (!b) return '';
      if (b < 1024) return b + ' B';
      if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
      return (b / (1024 * 1024)).toFixed(1) + ' MB';
    };

    const appendInbox = (kind, text, downloadUrl, fileName) => {
      const empty = document.getElementById('inboxEmpty');
      if (empty) empty.remove();
      const box = document.getElementById('inbox');
      const item = document.createElement('div');
      item.className = 'inbox-item';
      const meta = document.createElement('div');
      meta.className = 'inbox-meta';
      meta.textContent = kind + ' • ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const body = document.createElement('div');
      body.textContent = text;
      item.appendChild(meta);
      item.appendChild(body);
      if (downloadUrl) {
        const a = document.createElement('a');
        a.className = 'dl-link';
        a.href = downloadUrl + (token ? ('?token=' + encodeURIComponent(token)) : '');
        a.download = fileName || 'file';
        a.textContent = 'Download File';
        item.appendChild(a);
      }
      box.prepend(item);
    };

    const connectOutbound = () => {
      if (es) es.close();
      es = new EventSource('/api/phone-events?token=' + encodeURIComponent(token));
      es.onopen = () => setConnectedUi(true, 'Live • ${safeHost}');
      es.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg.type === 'clipboard') appendInbox('Clipboard from PC', msg.payload.content || '');
          else if (msg.type === 'note') appendInbox('Note from PC', (msg.payload.title || '') + ': ' + (msg.payload.body || ''));
          else if (msg.type === 'reply') appendInbox('Reply from PC', msg.payload.text || '');
          else if (msg.type === 'file') {
            appendInbox(
              'File from PC',
              (msg.payload.name || 'file') + (msg.payload.sizeBytes ? ' (' + formatSize(msg.payload.sizeBytes) + ')' : ''),
              msg.payload.downloadUrl,
              msg.payload.name
            );
          } else if (msg.type === 'info') appendInbox('Laptop', msg.payload.text || '');
        } catch {}
      };
      es.onerror = () => {
        document.getElementById('connDot').className = 'dot off';
      };
    };

    const loadSharedFiles = async () => {
      if (!token) return;
      try {
        const res = await fetch('/api/shared-files', { headers: { 'x-synergi-token': token } });
        if (!res.ok) return;
        const data = await res.json();
        (data.files || []).slice().reverse().forEach((f) => {
          appendInbox('Shared by PC', f.name + ' (' + formatSize(f.sizeBytes) + ')', f.downloadUrl, f.name);
        });
      } catch {}
    };

    // Auto-resume existing paired session across page reloads
    (async () => {
      if (!token) return;
      try {
        const res = await fetch('/api/session', { headers: { 'x-synergi-token': token } });
        if (res.ok) {
          setConnectedUi(true, 'Live • ${safeHost}');
          connectOutbound();
          loadSharedFiles();
        } else {
          token = null;
          localStorage.removeItem('synergi_phone_token');
        }
      } catch {}
    })();

    document.getElementById('unpairBtn').onclick = () => {
      if (es) es.close();
      token = null;
      localStorage.removeItem('synergi_phone_token');
      setConnectedUi(false, '${safeHost} • ${safeIp}:${safePort}');
    };

    document.getElementById('pairBtn').onclick = async () => {
      const btn = document.getElementById('pairBtn');
      const pin = document.getElementById('pinInput').value.replace(/[^0-9]/g, '');
      const deviceName = document.getElementById('deviceName').value.trim() || 'Android Phone';
      btn.disabled = true;
      try {
        const res = await fetch('/api/pair', {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ pin, deviceName })
        });
        const data = await res.json();
        if (!res.ok) { setStatus('pairStatus', data.error || 'Pairing failed', true); return; }
        token = data.token;
        localStorage.setItem('synergi_phone_token', token);
        localStorage.setItem('synergi_phone_name', deviceName);
        setStatus('pairStatus', 'Paired with ' + data.hostname + '!');
        setConnectedUi(true, 'Live • ' + data.hostname);
        connectOutbound();
        loadSharedFiles();
      } catch {
        setStatus('pairStatus', 'Network error — confirm same Wi-Fi network.', true);
      } finally {
        btn.disabled = false;
      }
    };

    document.getElementById('clipBtn').onclick = async () => {
      const content = document.getElementById('clipText').value;
      if (!content.trim()) return;
      const res = await fetch('/api/clipboard', {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-synergi-token': token || '' },
        body: JSON.stringify({ content })
      });
      if (res.ok) { document.getElementById('clipText').value = ''; setStatus('actionStatus', 'Clipboard synced to laptop!'); }
      else setStatus('actionStatus', 'Failed to sync clipboard.', true);
    };

    document.getElementById('fileBtn').onclick = async () => {
      const f = document.getElementById('fileInput').files[0];
      if (!f) { setStatus('actionStatus', 'Choose a file first.', true); return; }
      if (f.size > 35 * 1024 * 1024) { setStatus('actionStatus', 'File exceeds 35 MB limit.', true); return; }
      const progWrap = document.getElementById('progWrap');
      const progBar = document.getElementById('progBar');
      const btn = document.getElementById('fileBtn');
      btn.disabled = true;
      progWrap.style.display = 'block';
      progBar.style.width = '5%';
      setStatus('actionStatus', 'Reading ' + f.name + '...');

      const reader = new FileReader();
      reader.onload = () => {
        const startMs = Date.now();
        let lastReport = 0;
        const postProg = (pct, speed, status) => {
          fetch('/api/transfer/progress', {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-synergi-token': token || '' },
            body: JSON.stringify({ direction: 'sending', fileName: f.name, pct, speedMbPs: speed, status })
          }).catch(() => {});
        };
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/file');
        xhr.setRequestHeader('content-type', 'application/json');
        xhr.setRequestHeader('x-synergi-token', token || '');
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            const pct = Math.max(8, Math.round((ev.loaded / ev.total) * 100));
            const elapsed = Math.max(0.15, (Date.now() - startMs) / 1000);
            const speed = Math.max(1, Math.round((ev.loaded / (1024 * 1024)) / elapsed));
            progBar.style.width = pct + '%';
            setStatus('actionStatus', 'Sending ' + f.name + '... ' + pct + '% • ' + speed + ' MB/s');
            if (Date.now() - lastReport > 180 || pct >= 100) {
              lastReport = Date.now();
              postProg(pct, speed, pct >= 100 ? 'completed' : 'active');
            }
          }
        };
        xhr.onload = () => {
          btn.disabled = false;
          try {
            const data = JSON.parse(xhr.responseText || '{}');
            if (xhr.status >= 200 && xhr.status < 300) {
              progBar.style.width = '100%';
              document.getElementById('fileInput').value = '';
              postProg(100, Math.max(1, Math.round((f.size / (1024 * 1024)) / Math.max(0.1, (Date.now() - startMs) / 1000))), 'completed');
              setStatus('actionStatus', 'Delivered ' + data.name + ' (' + formatSize(data.sizeBytes) + ') to laptop!');
              setTimeout(() => { progWrap.style.display = 'none'; progBar.style.width = '0%'; }, 1200);
            } else {
              progWrap.style.display = 'none';
              postProg(0, 0, 'error');
              setStatus('actionStatus', data.error || 'Upload failed.', true);
            }
          } catch {
            progWrap.style.display = 'none';
            postProg(0, 0, 'error');
            setStatus('actionStatus', 'Upload failed.', true);
          }
        };
        xhr.onerror = () => {
          btn.disabled = false;
          progWrap.style.display = 'none';
          setStatus('actionStatus', 'Network error while sending file.', true);
        };
        xhr.send(JSON.stringify({ name: f.name, mime: f.type, sizeBytes: f.size, dataUrl: reader.result }));
      };
      reader.readAsDataURL(f);
    };

    document.getElementById('noteBtn').onclick = async () => {
      const title = document.getElementById('noteTitle').value.trim();
      const body = document.getElementById('noteBody').value;
      if (!title) { setStatus('actionStatus', 'Enter a note title.', true); return; }
      const res = await fetch('/api/note', {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-synergi-token': token || '' },
        body: JSON.stringify({ title, body })
      });
      if (res.ok) {
        document.getElementById('noteTitle').value = '';
        document.getElementById('noteBody').value = '';
        setStatus('actionStatus', 'Note synced to laptop!');
      } else {
        setStatus('actionStatus', 'Failed to sync note.', true);
      }
    };

    document.getElementById('notifBtn').onclick = async () => {
      const body = document.getElementById('notifText').value.trim() || 'Ping from Android Companion';
      const res = await fetch('/api/notification', {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-synergi-token': token || '' },
        body: JSON.stringify({ app: 'Messages (SMS)', title: document.getElementById('deviceName').value || 'Android', body })
      });
      if (res.ok) {
        document.getElementById('notifText').value = '';
        setStatus('actionStatus', 'Notification pushed to laptop!');
      } else {
        setStatus('actionStatus', 'Failed to push notification.', true);
      }
    };

    // Live camera / screen streaming over LAN
    let activeStream = null;
    let streamTimer = null;
    let streamChannel = null;
    let facingMode = 'environment';
    let framesSent = 0;
    let streamStartedAt = 0;
    let sendingFrame = false;

    const stopLiveStream = async () => {
      if (streamTimer) { clearInterval(streamTimer); streamTimer = null; }
      if (activeStream) { activeStream.getTracks().forEach((t) => t.stop()); activeStream = null; }
      const ch = streamChannel;
      streamChannel = null;
      document.getElementById('streamVideo').style.display = 'none';
      document.getElementById('stopStreamBtn').style.display = 'none';
      document.getElementById('camStreamBtn').style.display = 'inline-block';
      document.getElementById('screenStreamBtn').style.display = 'inline-block';
      if (ch && token) {
        try {
          await fetch('/api/stream/stop', {
            method: 'POST', headers: { 'content-type': 'application/json', 'x-synergi-token': token },
            body: JSON.stringify({ channel: ch })
          });
        } catch {}
      }
      setStatus('streamStatus', 'Stream stopped.');
    };

    const startLiveStream = async (channel, stream) => {
      await stopLiveStream();
      activeStream = stream;
      streamChannel = channel;
      framesSent = 0;
      streamStartedAt = Date.now();
      const video = document.getElementById('streamVideo');
      video.srcObject = stream;
      video.style.display = 'block';
      document.getElementById('stopStreamBtn').style.display = 'inline-block';
      document.getElementById('camStreamBtn').style.display = 'none';
      document.getElementById('screenStreamBtn').style.display = 'none';

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      stream.getVideoTracks()[0].onended = () => stopLiveStream();

      streamTimer = setInterval(async () => {
        if (!activeStream || sendingFrame || video.videoWidth === 0) return;
        sendingFrame = true;
        try {
          const maxW = channel === 'screen' ? 640 : 720;
          const scale = Math.min(1, maxW / video.videoWidth);
          canvas.width = Math.round(video.videoWidth * scale);
          canvas.height = Math.round(video.videoHeight * scale);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.68);
          await fetch('/api/stream/frame', {
            method: 'POST', headers: { 'content-type': 'application/json', 'x-synergi-token': token || '' },
            body: JSON.stringify({
              channel,
              dataUrl,
              width: canvas.width,
              height: canvas.height,
              deviceName: document.getElementById('deviceName').value || 'Android Phone'
            })
          });
          framesSent += 1;
          const elapsed = Math.max(1, (Date.now() - streamStartedAt) / 1000);
          setStatus('streamStatus', 'Streaming ' + channel + ' live • ' + (framesSent / elapsed).toFixed(1) + ' FPS');
        } catch {}
        sendingFrame = false;
      }, 125);
    };

    document.getElementById('camFlipBtn').onclick = () => {
      facingMode = facingMode === 'environment' ? 'user' : 'environment';
      document.getElementById('camFlipBtn').textContent = facingMode === 'environment' ? 'Rear' : 'Front';
    };

    document.getElementById('camStreamBtn').onclick = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStatus('streamStatus', 'Camera requires HTTPS or localhost on this browser.', true);
        return;
      }
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode }, audio: false });
        await startLiveStream('webcam', s);
      } catch (e) {
        setStatus('streamStatus', 'Camera access denied or unavailable.', true);
      }
    };

    document.getElementById('screenStreamBtn').onclick = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        setStatus('streamStatus', 'Screen sharing is not supported in this mobile browser. Use the native Android app for Screen Mirror.', true);
        return;
      }
      try {
        const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        await startLiveStream('screen', s);
      } catch {
        setStatus('streamStatus', 'Screen share cancelled or unavailable.', true);
      }
    };

    document.getElementById('stopStreamBtn').onclick = stopLiveStream;
  </script>
</body>
</html>`;
}

function startLanServer({ port = 47820, downloadDir, onEvent = () => {} } = {}) {
  let pin = generatePin();
  let activePort = port;
  const validTokens = new Map(); // token -> { deviceName, ip, pairedAt, connected }
  const desktopClients = new Set(); // SSE responses for desktop web clients
  const phoneClients = new Map(); // res -> token
  const sharedFiles = []; // files pushed from laptop -> phone
  const streamFrames = { webcam: null, screen: null }; // latest live frame metadata per channel
  const rawBuffers = { webcam: null, screen: null }; // latest raw JPEG Buffer per channel
  const mjpegClients = { webcam: new Set(), screen: new Set() }; // direct multipart/x-mixed-replace consumers
  const audioClients = new Set(); // live PCM 16-bit 24kHz mono consumers
  const knownDevicesPath = path.join(os.homedir(), '.synergi-shift-known-devices.json');
  const knownDevices = new Map(); // stableDeviceId -> { deviceId, deviceName, ip, filePort, pairedAt, islandProfile }

  try {
    if (fs.existsSync(knownDevicesPath)) {
      const savedList = JSON.parse(fs.readFileSync(knownDevicesPath, 'utf8'));
      if (Array.isArray(savedList)) {
        for (const item of savedList) {
          if (item && item.deviceId && item.deviceName) {
            knownDevices.set(item.deviceId, item);
          }
        }
      }
    }
  } catch {
    // ignore corrupt cache
  }

  const persistKnownDevices = () => {
    try {
      fs.writeFileSync(knownDevicesPath, JSON.stringify(Array.from(knownDevices.values()), null, 2), 'utf8');
    } catch {
      // ignore
    }
  };

  const normalizeKey = (name) => String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');

  const serverIdPath = path.join(path.dirname(knownDevicesPath), 'server-id.txt');
  let serverId = '';
  try {
    if (fs.existsSync(serverIdPath)) {
      serverId = fs.readFileSync(serverIdPath, 'utf8').trim();
    }
    if (!serverId) {
      serverId = `pc-${crypto.randomBytes(12).toString('hex')}`;
      fs.writeFileSync(serverIdPath, serverId, 'utf8');
    }
  } catch {
    serverId = `pc-${crypto.randomBytes(12).toString('hex')}`;
  }

  const pairFailTracker = new Map(); // ip -> { count, resetAt }

  const upsertTokenForDevice = ({ deviceId, deviceName, ip, filePort }) => {
    const cleanName = String(deviceName || 'Android Phone').slice(0, 60);
    // Strict unique deviceId ONLY — never merge two different users who share the same phone model name (e.g. "I2401")!
    const stableId = String(deviceId || `dev-${crypto.randomBytes(12).toString('hex')}`).slice(0, 80);
    const islandProfile = resolveIslandProfile(cleanName);
    const now = Date.now();

    // Remove stale duplicate tokens ONLY for the exact same deviceId
    for (const [oldTok, oldDev] of Array.from(validTokens.entries())) {
      if (oldDev.deviceId === stableId) {
        validTokens.delete(oldTok);
        for (const [res, tok] of Array.from(phoneClients.entries())) {
          if (tok === oldTok) {
            try { res.end(); } catch {}
            phoneClients.delete(res);
          }
        }
      }
    }

    const token = `tok-${crypto.randomBytes(24).toString('hex')}`;
    const record = {
      deviceId: stableId,
      deviceName: cleanName,
      ip: ip || localIp,
      filePort: Number(filePort || 47821),
      pairedAt: now,
      lastSeenAt: now,
      islandProfile,
    };
    validTokens.set(token, record);
    knownDevices.set(stableId, {
      deviceId: stableId,
      deviceName: cleanName,
      ip: record.ip,
      filePort: record.filePort,
      pairedAt: record.pairedAt,
      islandProfile,
    });
    persistKnownDevices();
    return { token, record };
  };

  const forgetDevice = (deviceIdOrName) => {
    const needle = normalizeKey(deviceIdOrName);
    let removed = false;
    for (const [tok, dev] of Array.from(validTokens.entries())) {
      if (dev.deviceId === deviceIdOrName || normalizeKey(dev.deviceName) === needle || `live-${tok}` === deviceIdOrName) {
        validTokens.delete(tok);
        removed = true;
        for (const [res, t] of Array.from(phoneClients.entries())) {
          if (t === tok) {
            try { res.end(); } catch {}
            phoneClients.delete(res);
          }
        }
      }
    }
    for (const [id, k] of Array.from(knownDevices.entries())) {
      if (id === deviceIdOrName || normalizeKey(k.deviceName) === needle) {
        knownDevices.delete(id);
        removed = true;
      }
    }
    if (removed) persistKnownDevices();
    return removed;
  };

  const getActivePhoneTarget = () => {
    const activeTokens = new Set(phoneClients.values());
    for (const [tok, dev] of validTokens.entries()) {
      if (activeTokens.has(tok) && dev.ip) {
        return { token: tok, ip: dev.ip, filePort: dev.filePort || 47821, deviceName: dev.deviceName };
      }
    }
    // Fallback to most recently seen valid token
    let best = null;
    for (const [tok, dev] of validTokens.entries()) {
      if (!best || (dev.lastSeenAt || 0) > (best.lastSeenAt || 0)) {
        best = { token: tok, ip: dev.ip, filePort: dev.filePort || 47821, deviceName: dev.deviceName, lastSeenAt: dev.lastSeenAt || 0 };
      }
    }
    return best;
  };

  const proxyPhoneFetch = (target, remotePath, res) => {
    const reqUrl = `http://${target.ip}:${target.filePort}${remotePath}`;
    const pReq = http.get(
      reqUrl,
      { headers: { 'x-synergi-token': target.token }, timeout: 15000 },
      (pRes) => {
        res.writeHead(pRes.statusCode || 200, {
          'Content-Type': pRes.headers['content-type'] || 'application/octet-stream',
          ...(pRes.headers['content-length'] ? { 'Content-Length': pRes.headers['content-length'] } : {}),
          ...(pRes.headers['content-disposition'] ? { 'Content-Disposition': pRes.headers['content-disposition'] } : {}),
          'Cache-Control': pRes.headers['cache-control'] || 'no-store',
        });
        pRes.pipe(res);
      }
    );
    pReq.on('timeout', () => {
      pReq.destroy(new Error('Phone file server timeout'));
    });
    pReq.on('error', (err) => {
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: `Phone unreachable: ${err.message}` }));
      }
    });
  };
  const streamStats = {
    webcam: { count: 0, windowStart: Date.now(), lastNotify: 0, fps: 0 },
    screen: { count: 0, windowStart: Date.now(), lastNotify: 0, fps: 0 },
  };
  let localIp = getLocalIp();
  const deviceOnlineState = new Map(); // token -> boolean
  const deviceLastSeen = new Map(); // token -> timestamp ms

  const getAllBroadcastTargets = () => {
    const targets = new Set(['255.255.255.255']);
    try {
      const ifaces = os.networkInterfaces();
      for (const name of Object.keys(ifaces)) {
        const isVirtual = /^(utun|awdl|llw|docker|veth|vmnet|br-|lo|tap|tun)/i.test(name);
        if (isVirtual) continue;
        for (const info of ifaces[name] || []) {
          if (info.family === 'IPv4' && !info.internal && isPrivateLanIpv4(info.address)) {
            const parts = info.address.split('.');
            if (parts.length === 4) targets.add(`${parts[0]}.${parts[1]}.${parts[2]}.255`);
          }
        }
      }
    } catch {}
    return Array.from(targets);
  };

  const markDeviceOnline = (token, dev) => {
    if (!token || !dev) return;
    const now = Date.now();
    dev.lastSeenAt = now;
    deviceLastSeen.set(token, now);
    if (deviceOnlineState.get(token) !== true) {
      deviceOnlineState.set(token, true);
      broadcastDesktop({
        type: 'device-online',
        payload: { deviceId: token, deviceName: dev.deviceName || 'Android Phone', ip: dev.ip || localIp },
      });
    }
  };

  // Dynamic IP refresh so switching from Home Wi-Fi to Phone Hotspot updates immediately
  const ipRefreshTimer = setInterval(() => {
    const fresh = getLocalIp();
    if (fresh && fresh !== localIp) {
      localIp = fresh;
      broadcastDesktop({
        type: 'network-changed',
        payload: { localIp, companionUrl: `http://${localIp}:${activePort}/?pin=${pin.replace('-', '')}` },
      });
    }
  }, 2500);

  // Unified watchdog: single source of truth — never flicker offline during active heartbeats
  const watchdogTimer = setInterval(() => {
    const now = Date.now();
    for (const [token, isOnline] of deviceOnlineState.entries()) {
      if (!isOnline) continue;
      const hasSse = Array.from(phoneClients.values()).includes(token);
      const last = deviceLastSeen.get(token) || 0;
      if (!hasSse && now - last > 10000) {
        deviceOnlineState.set(token, false);
        const dev = validTokens.get(token);
        broadcastDesktop({
          type: 'device-offline',
          payload: { deviceId: token, deviceName: dev?.deviceName || 'Android Phone' },
        });
      }
    }
  }, 3000);

  // Vivo Office Kit-style UDP discovery beacon (port 47823) — works over Wi-Fi AND Mobile Hotspot!
  const DISCOVERY_PORT = 47823;
  let udpBeacon = null;
  let beaconTimer = null;
  const startUdpBeacon = () => {
    try {
      const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      sock.on('error', () => {});
      sock.on('message', (msg, rinfo) => {
        const text = msg.toString('utf8').trim();
        if (text === 'SYNERGI_DISCOVER' || text.startsWith('SYNERGI_DISCOVER')) {
          const reply = Buffer.from(
            JSON.stringify({
              app: 'SYNERGiShift',
              serverId,
              hostname,
              ip: getLocalIp(),
              port: activePort,
            })
          );
          sock.send(reply, rinfo.port, rinfo.address, () => {});
        }
      });
      sock.bind(DISCOVERY_PORT, '0.0.0.0', () => {
        try { sock.setBroadcast(true); } catch {}
        const broadcastOnce = () => {
          const payload = Buffer.from(
            JSON.stringify({
              app: 'SYNERGiShift',
              serverId,
              hostname,
              ip: getLocalIp(),
              port: activePort,
            })
          );
          for (const target of getAllBroadcastTargets()) {
            try { sock.send(payload, DISCOVERY_PORT, target, () => {}); } catch {}
          }
        };
        broadcastOnce();
        beaconTimer = setInterval(broadcastOnce, 2200);
      });
      udpBeacon = sock;
    } catch {}
  };
  startUdpBeacon();

  const writeMjpegChunk = (res, jpegBuf) => {
    try {
      res.write(
        `--synergiframe\r\nContent-Type: image/jpeg\r\nContent-Length: ${jpegBuf.length}\r\n\r\n`
      );
      res.write(jpegBuf);
      res.write('\r\n');
      return true;
    } catch {
      return false;
    }
  };

  const pushMjpegFrame = (ch, jpegBuf, width, height, deviceName) => {
    const now = Date.now();
    rawBuffers[ch] = jpegBuf;
    const st = streamStats[ch];
    const wasIdle = !streamFrames[ch];
    st.count += 1;
    const elapsed = now - st.windowStart;
    if (elapsed >= 1000) {
      st.fps = Math.round((st.count * 1000) / elapsed);
      st.count = 0;
      st.windowStart = now;
    }
    const meta = {
      channel: ch,
      width: Number(width || 0),
      height: Number(height || 0),
      deviceName: String(deviceName || 'Android Phone'),
      fps: st.fps || Math.max(1, st.count),
      updatedAt: now,
    };
    streamFrames[ch] = meta;

    for (const client of mjpegClients[ch]) {
      if (!writeMjpegChunk(client, jpegBuf)) {
        mjpegClients[ch].delete(client);
      }
    }

    // Throttle React metadata notifications to ~1 Hz (0 IPC overhead per frame!)
    if (wasIdle || now - st.lastNotify >= 900) {
      st.lastNotify = now;
      broadcastDesktop({ type: 'stream-status', payload: meta });
    }
  };
  const hostname = os.hostname();
  let resolvedDownloads = downloadDir || path.join(os.homedir(), 'Downloads', 'SynergiShift');

  try {
    fs.mkdirSync(resolvedDownloads, { recursive: true });
  } catch {
    // ignore
  }

  const broadcastDesktop = (event) => {
    const data = `data: ${JSON.stringify(event)}\n\n`;
    for (const res of desktopClients) {
      try {
        res.write(data);
      } catch {
        desktopClients.delete(res);
      }
    }
    onEvent(event);
  };

  const pushToPhones = (event) => {
    const data = `data: ${JSON.stringify(event)}\n\n`;
    let delivered = 0;
    for (const res of phoneClients.keys()) {
      try {
        res.write(data);
        delivered += 1;
      } catch {
        phoneClients.delete(res);
      }
    }
    return delivered;
  };

  const sharedFileMap = new Map(); // shareId -> { fullPath, name, mime, sizeBytes }
  const activeOutgoingStreams = new Map(); // fileName -> Set<ReadStream>
  const pausedTransferNames = new Set();
  const transferAggregates = new Map(); // fileName -> { startMs, totalSent, lastEmitMs }

  const shareFilePathFromDesktop = ({ filePath, name, mime }) => {
    const resolved = path.resolve(String(filePath || ''));
    if (!resolved || !fs.existsSync(resolved)) {
      throw new Error('Selected file could not be found on disk');
    }
    const stat = fs.statSync(resolved);
    if (!stat.isFile()) {
      throw new Error('Only regular files can be sent');
    }
    const cleanName = sanitizeFileName(name || path.basename(resolved));
    const shareId = `sh-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const entry = {
      shareId,
      fullPath: resolved,
      name: cleanName,
      mime: mime || 'application/octet-stream',
      sizeBytes: stat.size,
      downloadUrl: `/api/shared-stream/${encodeURIComponent(shareId)}`,
      sharedAt: Date.now(),
    };
    sharedFileMap.set(shareId, entry);
    // Keep last 40 registered files
    if (sharedFileMap.size > 40) {
      const oldest = sharedFileMap.keys().next().value;
      sharedFileMap.delete(oldest);
    }
    const publicMeta = {
      shareId: entry.shareId,
      name: entry.name,
      mime: entry.mime,
      sizeBytes: entry.sizeBytes,
      downloadUrl: entry.downloadUrl,
      sharedAt: entry.sharedAt,
    };
    sharedFiles.unshift(publicMeta);
    if (sharedFiles.length > 40) sharedFiles.length = 40;
    const delivered = pushToPhones({ type: 'file', payload: publicMeta });
    return { ok: true, ...publicMeta, delivered };
  };

  const shareFileFromDesktop = ({ name, mime, dataUrl }) => {
    const saved = saveBase64File(resolvedDownloads, name, dataUrl);
    const meta = {
      name: saved.name,
      mime: mime || saved.mime,
      sizeBytes: saved.sizeBytes,
      downloadUrl: saved.downloadUrl,
      savedPath: saved.savedPath,
      sharedAt: Date.now(),
    };
    sharedFiles.unshift(meta);
    if (sharedFiles.length > 40) sharedFiles.length = 40;
    const delivered = pushToPhones({ type: 'file', payload: meta });
    return { ok: true, ...meta, delivered };
  };

  const getInfo = () => {
    const activeTokens = new Set(phoneClients.values());
    const now = Date.now();
    const connectedDevices = [];
    for (const [tok, dev] of validTokens.entries()) {
      const recentlyActive = dev.lastSeenAt && (now - dev.lastSeenAt < 30000);
      connectedDevices.push({
        id: `live-${tok}`,
        name: dev.deviceName,
        ip: dev.ip,
        connected: activeTokens.has(tok) || Boolean(recentlyActive),
        pairedAt: dev.pairedAt,
        lastSeenAt: dev.lastSeenAt || dev.pairedAt,
      });
    }
    const connectedCount = connectedDevices.filter((d) => d.connected).length;
    return {
      hostname,
      platform: process.platform,
      arch: process.arch,
      localIp,
      serverPort: activePort,
      downloadDir: resolvedDownloads,
      version: '3.0.0',
      pin,
      companionUrl: `http://${localIp}:${activePort}/?pin=${pin.replace('-', '')}`,
      wifiName: localIp === '127.0.0.1' ? 'Loopback' : 'Local LAN',
      pairedCount: validTokens.size,
      connectedCount,
      connectedDevices,
    };
  };

  const refreshPin = () => {
    pin = generatePin();
    const payload = {
      pin,
      companionUrl: `http://${localIp}:${activePort}/?pin=${pin.replace('-', '')}`,
    };
    broadcastDesktop({ type: 'pin-refreshed', payload });
    return payload;
  };

  const setDownloadDir = (nextDir) => {
    if (!nextDir || typeof nextDir !== 'string') return resolvedDownloads;
    fs.mkdirSync(nextDir, { recursive: true });
    resolvedDownloads = nextDir;
    return resolvedDownloads;
  };

  const server = http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'content-type,x-synergi-token');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderMobileCompanionHtml({ hostname, localIp, port: activePort }));
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/ping') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, serverId, ts: Date.now(), pairedCount: validTokens.size, connectedCount: new Set(phoneClients.values()).size }));
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/info') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      if (isLoopback(req)) {
        res.end(JSON.stringify(getInfo()));
      } else {
        // Never leak the 6-digit pairing PIN or paired devices list to other users on shared Wi-Fi!
        res.end(JSON.stringify({ ok: true, serverId, hostname, version: '3.0.0' }));
      }
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/stream/latest') {
      if (!isLoopback(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Local only' }));
        return;
      }
      const ch = url.searchParams.get('channel') === 'screen' ? 'screen' : 'webcam';
      const meta = streamFrames[ch];
      const buf = rawBuffers[ch];
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ok: true,
          channel: ch,
          frame: meta
            ? {
                ...meta,
                dataUrl: buf ? `data:image/jpeg;base64,${buf.toString('base64')}` : meta.dataUrl,
              }
            : null,
        })
      );
      return;
    }

    // Zero-IPC, low-latency MJPEG live stream directly into desktop <img>
    if (req.method === 'GET' && url.pathname === '/api/stream/mjpeg') {
      if (!isLoopback(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Local only' }));
        return;
      }
      const ch = url.searchParams.get('channel') === 'screen' ? 'screen' : 'webcam';
      res.writeHead(200, {
        'Content-Type': 'multipart/x-mixed-replace; boundary=synergiframe',
        'Cache-Control': 'no-store, no-cache, must-revalidate, pre-check=0, post-check=0, max-age=0',
        Pragma: 'no-cache',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.flushHeaders();
      if (rawBuffers[ch]) writeMjpegChunk(res, rawBuffers[ch]);
      mjpegClients[ch].add(res);
      req.on('close', () => {
        mjpegClients[ch].delete(res);
      });
      return;
    }

    // Raw PCM 16-bit 24kHz mono audio stream for live Screen Mirror sound routing
    if (req.method === 'GET' && url.pathname === '/api/audio/stream') {
      if (!isLoopback(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Local only' }));
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Cache-Control': 'no-store',
        Connection: 'keep-alive',
      });
      res.flushHeaders();
      audioClients.add(res);
      req.on('close', () => {
        audioClients.delete(res);
      });
      return;
    }

    // Raw JPEG snapshot endpoint for instant screenshots
    if (req.method === 'GET' && url.pathname === '/api/stream/snapshot') {
      if (!isLoopback(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Local only' }));
        return;
      }
      const ch = url.searchParams.get('channel') === 'screen' ? 'screen' : 'webcam';
      const buf = rawBuffers[ch];
      if (!buf) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'No active frame' }));
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'image/jpeg',
        'Content-Length': buf.length,
        'Cache-Control': 'no-store',
      });
      res.end(buf);
      return;
    }

    // SSE stream for desktop browser clients
    if (req.method === 'GET' && url.pathname === '/api/events') {
      if (!isLoopback(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Desktop event stream is local only' }));
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      res.write(': connected\n\n');
      desktopClients.add(res);
      const keepAlive = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          clearInterval(keepAlive);
          desktopClients.delete(res);
        }
      }, 20000);
      req.on('close', () => {
        clearInterval(keepAlive);
        desktopClients.delete(res);
      });
      return;
    }

    // SSE stream for paired mobile phones
    if (req.method === 'GET' && url.pathname === '/api/phone-events') {
      const token = String(url.searchParams.get('token') || req.headers['x-synergi-token'] || '');
      if (!validTokens.has(token)) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Not paired yet' }));
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      res.write(': connected\n\n');
      phoneClients.set(res, token);
      const dev = validTokens.get(token);
      markDeviceOnline(token, dev);

      const keepAlive = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          clearInterval(keepAlive);
          phoneClients.delete(res);
        }
      }, 6000);
      req.on('close', () => {
        clearInterval(keepAlive);
        phoneClients.delete(res);
        // Watchdog handles true offline transition once SSE AND heartbeats are silent for >10s
      });
      return;
    }

    // Desktop-local control endpoints
    if (req.method === 'POST' && url.pathname === '/api/refresh-pin') {
      if (!isLoopback(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Local only' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(refreshPin()));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/push') {
      if (!isLoopback(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Local only' }));
        return;
      }
      try {
        const body = await readBodyJson(req);
        const delivered = pushToPhones({ type: body.type || 'info', payload: body.payload || {} });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, delivered }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/webcam/config') {
      if (!isLoopback(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Local only' }));
        return;
      }
      try {
        const body = await readBodyJson(req);
        const payload = {
          camera: body.camera === 'front' ? 'front' : 'back',
          orientation: ['auto', 'portrait', 'landscape'].includes(body.orientation) ? body.orientation : 'landscape',
          resolution: [480, 720, 1080].includes(Number(body.resolution)) ? Number(body.resolution) : 720,
          fps: Number(body.fps) === 60 ? 60 : 30,
          bitrate: ['low', 'medium', 'high'].includes(body.bitrate) ? body.bitrate : 'medium',
          mirror: Boolean(body.mirror),
        };
        const delivered = pushToPhones({ type: 'webcam-config', payload });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, delivered, config: payload }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/call-action') {
      if (!isLoopback(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Local only' }));
        return;
      }
      try {
        const body = await readBodyJson(req);
        const action = body.action === 'answer' ? 'answer' : 'hangup';
        const delivered = pushToPhones({ type: 'call-action', payload: { action } });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, delivered, action }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/transfer/control') {
      if (!isLoopback(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Local only' }));
        return;
      }
      try {
        const body = await readBodyJson(req);
        const fileName = String(body.fileName || '');
        const action = ['pause', 'resume', 'cancel'].includes(body.action) ? body.action : 'cancel';
        if (action === 'pause') {
          pausedTransferNames.add(fileName);
          const streams = activeOutgoingStreams.get(fileName);
          if (streams) {
            for (const s of streams) { try { s.destroy(); } catch {} }
            streams.clear();
          }
          broadcastDesktop({
            type: 'transfer-progress',
            payload: { direction: 'sending', fileName, pct: Number(body.pct || 0), speedMbPs: 0, status: 'paused', deviceName: 'Phone', updatedAt: Date.now() },
          });
        } else if (action === 'resume') {
          pausedTransferNames.delete(fileName);
          broadcastDesktop({
            type: 'transfer-progress',
            payload: { direction: 'sending', fileName, pct: Number(body.pct || 0), speedMbPs: 0, status: 'active', deviceName: 'Phone', updatedAt: Date.now() },
          });
        } else if (action === 'cancel') {
          pausedTransferNames.delete(fileName);
          const streams = activeOutgoingStreams.get(fileName);
          if (streams) {
            for (const s of streams) { try { s.destroy(); } catch {} }
            activeOutgoingStreams.delete(fileName);
          }
          for (const [sid, ent] of sharedFileMap.entries()) {
            if (ent.name === fileName) sharedFileMap.delete(sid);
          }
          broadcastDesktop({
            type: 'transfer-progress',
            payload: { direction: 'sending', fileName, pct: 0, speedMbPs: 0, status: 'cancelled', deviceName: 'Phone', updatedAt: Date.now() },
          });
        }
        const delivered = pushToPhones({ type: 'transfer-control', payload: { fileName, action } });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, delivered, action }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/desktop-file') {
      if (!isLoopback(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Local only' }));
        return;
      }
      try {
        const body = await readBodyJson(req);
        const result = shareFileFromDesktop({
          name: body.name,
          mime: body.mime,
          dataUrl: body.dataUrl,
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    // Zero-copy streaming endpoint for multi-GB PC -> Phone transfers (supports HTTP Range resume!)
    if (req.method === 'GET' && url.pathname.startsWith('/api/shared-stream/')) {
      const reqTok = String(url.searchParams.get('token') || req.headers['x-synergi-token'] || '');
      if (!isLoopback(req) && !validTokens.has(reqTok)) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Unauthorized — paired session token required' }));
        return;
      }
      const shareId = decodeURIComponent(url.pathname.slice('/api/shared-stream/'.length));
      const entry = sharedFileMap.get(shareId);
      if (!entry || !fs.existsSync(entry.fullPath)) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Shared file no longer available' }));
        return;
      }
      const totalSize = entry.sizeBytes || fs.statSync(entry.fullPath).size;
      const rangeHeader = String(req.headers.range || '');
      let start = 0;
      let end = totalSize - 1;
      let isPartial = false;
      if (rangeHeader.startsWith('bytes=')) {
        const parts = rangeHeader.replace('bytes=', '').split('-');
        const parsedStart = parseInt(parts[0], 10);
        const parsedEnd = parts[1] ? parseInt(parts[1], 10) : totalSize - 1;
        if (Number.isFinite(parsedStart) && parsedStart >= 0 && parsedStart < totalSize) {
          start = parsedStart;
          end = Number.isFinite(parsedEnd) && parsedEnd >= start && parsedEnd < totalSize ? parsedEnd : totalSize - 1;
          isPartial = true;
        }
      }
      const chunkLen = Math.max(0, end - start + 1);
      const headers = {
        'Content-Type': entry.mime || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${entry.name.replace(/"/g, '_')}"`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkLen,
      };
      if (isPartial) {
        headers['Content-Range'] = `bytes ${start}-${end}/${totalSize}`;
      }
      try { req.socket.setNoDelay(true); } catch {}
      res.writeHead(isPartial ? 206 : 200, headers);

      let agg = transferAggregates.get(entry.name);
      if (!agg || !isPartial || start === 0) {
        agg = { startMs: Date.now(), totalSent: 0, lastEmitMs: 0 };
        transferAggregates.set(entry.name, agg);
      }
      let sentThisReq = 0;
      const emitProgress = (status) => {
        const displaySent = Math.min(totalSize, Math.max(agg.totalSent, start + sentThisReq));
        const elapsedSec = Math.max(0.15, (Date.now() - agg.startMs) / 1000);
        const speedMbPs = Math.max(1, Math.round((displaySent / (1024 * 1024)) / elapsedSec));
        const pct = totalSize > 0 ? Math.min(100, Math.round((displaySent * 100) / totalSize)) : 0;
        broadcastDesktop({
          type: 'transfer-progress',
          payload: {
            direction: 'sending',
            fileName: entry.name,
            transferredBytes: displaySent,
            totalBytes: totalSize,
            pct,
            speedMbPs,
            status,
            deviceName: 'Phone',
            updatedAt: Date.now(),
          },
        });
        if (status === 'completed' || status === 'cancelled') {
          transferAggregates.delete(entry.name);
        }
      };

      const stream = fs.createReadStream(entry.fullPath, { start, end, highWaterMark: 1024 * 1024 });
      if (!activeOutgoingStreams.has(entry.name)) activeOutgoingStreams.set(entry.name, new Set());
      const streamSet = activeOutgoingStreams.get(entry.name);
      streamSet.add(stream);
      let destroyedByControl = false;

      if (agg.lastEmitMs === 0) emitProgress('active');
      stream.on('data', (chunk) => {
        if (pausedTransferNames.has(entry.name)) {
          destroyedByControl = true;
          stream.destroy();
          return;
        }
        sentThisReq += chunk.length;
        agg.totalSent = Math.min(totalSize, agg.totalSent + chunk.length);
        const now = Date.now();
        if (now - agg.lastEmitMs > 200) {
          agg.lastEmitMs = now;
          emitProgress('active');
        }
      });
      stream.on('end', () => {
        streamSet.delete(stream);
        if (!destroyedByControl && agg.totalSent >= totalSize) {
          emitProgress('completed');
        }
      });
      stream.on('close', () => {
        streamSet.delete(stream);
      });
      stream.on('error', () => {
        streamSet.delete(stream);
        if (!destroyedByControl) emitProgress('error');
        try { res.end(); } catch {}
      });
      req.on('close', () => {
        if (!stream.destroyed) stream.destroy();
      });
      stream.pipe(res);
      return;
    }

    // Download shared/uploaded file (strictly allowed ONLY for loopback or paired token)
    if (req.method === 'GET' && url.pathname.startsWith('/api/files/')) {
      const reqTok = String(url.searchParams.get('token') || req.headers['x-synergi-token'] || '');
      if (!isLoopback(req) && !validTokens.has(reqTok)) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Unauthorized — paired session token required' }));
        return;
      }
      const requested = sanitizeFileName(decodeURIComponent(url.pathname.slice('/api/files/'.length)));
      const fullPath = path.join(resolvedDownloads, requested);
      if (!fullPath.startsWith(path.resolve(resolvedDownloads)) || !fs.existsSync(fullPath)) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'File not found' }));
        return;
      }
      const ext = path.extname(requested).toLowerCase();
      const mimeMap = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.gif': 'image/gif',
        '.webp': 'image/webp',
        '.pdf': 'application/pdf',
        '.txt': 'text/plain; charset=utf-8',
        '.md': 'text/markdown; charset=utf-8',
        '.mp4': 'video/mp4',
        '.zip': 'application/zip',
      };
      res.writeHead(200, {
        'Content-Type': mimeMap[ext] || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${requested.replace(/"/g, '_')}"`,
        'Content-Length': fs.statSync(fullPath).size,
      });
      fs.createReadStream(fullPath).pipe(res);
      return;
    }

    // Loopback proxy endpoints for real Android MediaStore / WhatsApp / Storage browsing
    if (req.method === 'GET' && url.pathname.startsWith('/api/phone-fs/')) {
      if (!isLoopback(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Local only' }));
        return;
      }
      const target = getActivePhoneTarget();
      if (!target) {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'No phone connected' }));
        return;
      }
      if (url.pathname === '/api/phone-fs/summary') {
        proxyPhoneFetch(target, '/summary', res);
        return;
      }
      if (url.pathname === '/api/phone-fs/list') {
        proxyPhoneFetch(target, `/list${url.search}`, res);
        return;
      }
      if (url.pathname === '/api/phone-fs/thumb') {
        proxyPhoneFetch(target, `/thumb${url.search}`, res);
        return;
      }
      if (url.pathname === '/api/phone-fs/download') {
        proxyPhoneFetch(target, `/file${url.search}`, res);
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unknown phone-fs endpoint' }));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/phone-fs/save-to-downloads') {
      if (!isLoopback(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Local only' }));
        return;
      }
      const target = getActivePhoneTarget();
      if (!target) {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'No phone connected' }));
        return;
      }
      try {
        const body = await readBodyJson(req);
        const safeName = sanitizeFileName(body.name || `phone_${Date.now()}`);
        fs.mkdirSync(resolvedDownloads, { recursive: true });
        let finalName = safeName;
        let outPath = path.join(resolvedDownloads, finalName);
        if (fs.existsSync(outPath)) {
          const ext = path.extname(safeName);
          const stem = path.basename(safeName, ext);
          finalName = `${stem}-${Date.now()}${ext}`;
          outPath = path.join(resolvedDownloads, finalName);
        }
        const qs = new URLSearchParams();
        if (body.uriId) qs.set('id', String(body.uriId));
        if (body.type) qs.set('type', String(body.type));
        if (body.path) qs.set('path', String(body.path));
        qs.set('name', safeName);
        await new Promise((resolve, reject) => {
          const pReq = http.get(
            `http://${target.ip}:${target.filePort}/file?${qs.toString()}`,
            { headers: { 'x-synergi-token': target.token }, timeout: 60000 },
            (pRes) => {
              if ((pRes.statusCode || 500) >= 400) {
                reject(new Error(`Phone returned HTTP ${pRes.statusCode}`));
                pRes.resume();
                return;
              }
              const ws = fs.createWriteStream(outPath);
              pRes.pipe(ws);
              ws.on('finish', () => ws.close(resolve));
              ws.on('error', reject);
              pRes.on('error', reject);
            }
          );
          pReq.on('error', reject);
        });
        const sizeBytes = fs.statSync(outPath).size;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, name: finalName, savedPath: outPath, sizeBytes, downloadDir: resolvedDownloads }));
      } catch (err) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      }
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/forget-device') {
      if (!isLoopback(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Local only' }));
        return;
      }
      try {
        const body = await readBodyJson(req);
        const removed = forgetDevice(String(body.id || body.name || ''));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, removed }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/download-dir') {
      if (!isLoopback(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Local only' }));
        return;
      }
      try {
        const body = await readBodyJson(req);
        const dir = setDownloadDir(String(body.dir || ''));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, downloadDir: dir }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/reconnect') {
      try {
        const body = await readBodyJson(req);
        const deviceId = String(body.deviceId || '').trim();
        const deviceName = String(body.deviceName || 'Android Phone').slice(0, 60);
        const clientIp = (req.socket.remoteAddress || '').replace('::ffff:', '') || localIp;
        // STRICT deviceId-only reconnect — never allow another user with the same phone model name (e.g. "I2401") to hijack a session!
        const known = deviceId ? knownDevices.get(deviceId) : null;
        if (!known) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Device not paired yet — scan QR code or enter PIN.' }));
          return;
        }
        const { token, record } = upsertTokenForDevice({
          deviceId: known.deviceId,
          deviceName: deviceName || known.deviceName,
          ip: clientIp,
          filePort: body.filePort || known.filePort || 47821,
        });
        broadcastDesktop({
          type: 'paired',
          payload: {
            deviceId: record.deviceId,
            deviceName: deviceName || record.deviceName,
            model: String(body.deviceModel || ''),
            manufacturer: String(body.manufacturer || ''),
            ip: clientIp,
            battery: typeof body.battery === 'number' ? body.battery : null,
            charging: Boolean(body.charging),
            signalBars: typeof body.signalBars === 'number' && body.signalBars >= 0 ? Math.min(4, Math.round(body.signalBars)) : null,
            networkType: String(body.networkType || ''),
            islandProfile: record.islandProfile,
            reconnected: true,
          },
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, token, serverId, hostname, islandSupported: false, islandProfile: null }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/pair') {
      try {
        const clientIp = (req.socket.remoteAddress || '').replace('::ffff:', '') || localIp;
        const nowTs = Date.now();
        const tracker = pairFailTracker.get(clientIp);
        if (tracker && nowTs < tracker.resetAt && tracker.count >= 6) {
          res.writeHead(429, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Too many wrong PIN attempts. Wait 60 seconds and try again.' }));
          return;
        }
        const body = await readBodyJson(req);
        const submitted = String(body.pin || '').replace(/[^0-9]/g, '');
        const expected = pin.replace(/[^0-9]/g, '');
        if (submitted !== expected) {
          const nextCount = tracker && nowTs < tracker.resetAt ? tracker.count + 1 : 1;
          pairFailTracker.set(clientIp, { count: nextCount, resetAt: nowTs + 60000 });
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid pairing PIN. Check the laptop screen.' }));
          return;
        }
        pairFailTracker.delete(clientIp);
        const deviceName = String(body.deviceName || 'Android Phone').slice(0, 60);
        const { token, record } = upsertTokenForDevice({
          deviceId: body.deviceId,
          deviceName,
          ip: clientIp,
          filePort: body.filePort || 47821,
        });
        broadcastDesktop({
          type: 'paired',
          payload: {
            deviceId: record.deviceId,
            deviceName,
            model: String(body.deviceModel || ''),
            manufacturer: String(body.manufacturer || ''),
            ip: clientIp,
            battery: typeof body.battery === 'number' ? body.battery : null,
            charging: Boolean(body.charging),
            signalBars: typeof body.signalBars === 'number' && body.signalBars >= 0 ? Math.min(4, Math.round(body.signalBars)) : null,
            networkType: String(body.networkType || ''),
            islandProfile: record.islandProfile,
          },
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, token, serverId, hostname, islandSupported: false, islandProfile: null }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    const token = String(req.headers['x-synergi-token'] || '');
    if (url.pathname.startsWith('/api/') && !validTokens.has(token)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Not paired yet' }));
      return;
    }
    const devRecord = validTokens.get(token);
    if (devRecord) devRecord.lastSeenAt = Date.now();

    if (req.method === 'GET' && url.pathname === '/api/session') {
      const dev = validTokens.get(token);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, hostname, deviceName: dev?.deviceName || 'Android Phone' }));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/phone-ready') {
      try {
        const body = await readBodyJson(req);
        const dev = validTokens.get(token);
        if (dev) {
          dev.filePort = Number(body.filePort || 47821);
          dev.ip = (req.socket.remoteAddress || '').replace('::ffff:', '') || dev.ip;
          const k = knownDevices.get(dev.deviceId);
          if (k) {
            k.filePort = dev.filePort;
            k.ip = dev.ip;
            persistKnownDevices();
          }
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/battery') {
      try {
        const body = await readBodyJson(req);
        const dev = validTokens.get(token);
        const level = Number(body.battery);
        if (dev && Number.isFinite(level) && level >= 0 && level <= 100) {
          dev.battery = Math.round(level);
          dev.charging = Boolean(body.charging);
          const rawBars = Number(body.signalBars);
          dev.signalBars = Number.isFinite(rawBars) && rawBars >= 0 && rawBars <= 4 ? Math.round(rawBars) : null;
          dev.networkType = String(body.networkType || '');
          broadcastDesktop({
            type: 'device-battery',
            payload: {
              deviceId: dev.deviceId,
              deviceName: dev.deviceName,
              battery: dev.battery,
              charging: dev.charging,
              signalBars: dev.signalBars,
              networkType: dev.networkType,
            },
          });
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/unpair') {
      const dev = validTokens.get(token);
      if (dev) {
        forgetDevice(dev.deviceId || dev.deviceName);
        broadcastDesktop({ type: 'device-forgotten', payload: { deviceId: dev.deviceId, deviceName: dev.deviceName } });
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/shared-files') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, files: sharedFiles }));
      return;
    }

    try {
      if (req.method === 'POST' && url.pathname === '/api/heartbeat') {
        const dev = validTokens.get(token);
        markDeviceOnline(token, dev);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, serverTime: Date.now(), hostname, ip: localIp }));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/clipboard') {
        const body = await readBodyJson(req);
        const content = String(body.content || '').trim();
        if (!content) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Clipboard content is empty' }));
          return;
        }
        broadcastDesktop({ type: 'clipboard', payload: { content } });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/note') {
        const body = await readBodyJson(req);
        const title = String(body.title || '').trim();
        if (!title) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Note title is required' }));
          return;
        }
        broadcastDesktop({
          type: 'note',
          payload: {
            noteId: String(body.noteId || ''),
            title,
            body: String(body.body || ''),
            updatedAt: Number(body.updatedAt || Date.now()),
            silent: Boolean(body.silent),
          },
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/call-state') {
        const body = await readBodyJson(req);
        const dev = validTokens.get(token);
        const state = ['ringing', 'active', 'idle'].includes(body.state) ? body.state : 'idle';
        broadcastDesktop({
          type: 'call-state',
          payload: {
            state,
            caller: String(body.caller || '').trim() || 'Unknown caller',
            number: String(body.number || '').trim(),
            deviceName: String(body.deviceName || dev?.deviceName || 'Android Phone'),
            timestamp: Date.now(),
          },
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/notification') {
        const body = await readBodyJson(req);
        broadcastDesktop({
          type: 'notification',
          payload: {
            app: body.app || 'Messages (SMS)',
            title: String(body.title || 'Android'),
            body: String(body.body || ''),
            notifKey: String(body.notifKey || ''),
            canReply: Boolean(body.canReply),
          },
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/mirror-status') {
        const body = await readBodyJson(req);
        broadcastDesktop({
          type: 'mirror-status',
          payload: {
            width: Number(body.width || 0),
            height: Number(body.height || 0),
            targetFps: Number(body.targetFps || 60),
            quality: String(body.quality || 'hd'),
            audioMode: String(body.audioMode || 'laptop'),
            audioCapturing: Boolean(body.audioCapturing),
            audioError: String(body.audioError || ''),
          },
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/media-popup') {
        const body = await readBodyJson(req, 6 * 1024 * 1024);
        const dev = validTokens.get(token);
        const previewDataUrl = String(body.previewDataUrl || '');
        if (!/^data:image\/(jpeg|jpg|png|webp);base64,/.test(previewDataUrl)) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid preview image' }));
          return;
        }
        broadcastDesktop({
          type: 'media-popup',
          payload: {
            id: `mp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            uriId: Number(body.uriId || 0),
            name: String(body.name || 'image.jpg'),
            kind: ['screenshot', 'download', 'photo'].includes(body.kind) ? body.kind : 'photo',
            sizeBytes: Number(body.sizeBytes || 0),
            mime: String(body.mime || 'image/jpeg'),
            path: String(body.path || ''),
            previewDataUrl,
            deviceName: String(body.deviceName || dev?.deviceName || 'Android Phone'),
            receivedAt: Date.now(),
          },
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      // High-speed raw binary streaming Phone -> PC (supports 100 GB+ files, ZERO Base64, ZERO RAM!)
      if (req.method === 'POST' && url.pathname === '/api/file/raw') {
        const rawName = sanitizeFileName(url.searchParams.get('name') || `upload-${Date.now()}`);
        const mime = String(url.searchParams.get('mime') || 'application/octet-stream');
        const expectedSize = Number(url.searchParams.get('size') || req.headers['content-length'] || 0);
        try { req.socket.setNoDelay(true); } catch {}
        fs.mkdirSync(resolvedDownloads, { recursive: true });
        let finalName = rawName;
        let outPath = path.join(resolvedDownloads, finalName);
        if (fs.existsSync(outPath)) {
          const ext = path.extname(rawName);
          const stem = path.basename(rawName, ext);
          finalName = `${stem}-${Date.now()}${ext}`;
          outPath = path.join(resolvedDownloads, finalName);
        }

        const startedMs = Date.now();
        let received = 0;
        let lastEmit = 0;
        const ws = fs.createWriteStream(outPath, { highWaterMark: 1024 * 1024 });
        const emitRx = (status) => {
          const elapsedSec = Math.max(0.15, (Date.now() - startedMs) / 1000);
          const speedMbPs = Math.max(1, Math.round((received / (1024 * 1024)) / elapsedSec));
          const pct = expectedSize > 0 ? Math.min(100, Math.round((received * 100) / expectedSize)) : 0;
          broadcastDesktop({
            type: 'transfer-progress',
            payload: {
              direction: 'receiving',
              fileName: finalName,
              transferredBytes: received,
              totalBytes: expectedSize || received,
              pct: status === 'completed' ? 100 : pct,
              speedMbPs,
              status,
              deviceName: validTokens.get(token)?.deviceName || 'Phone',
              updatedAt: Date.now(),
            },
          });
        };

        emitRx('active');
        req.on('data', (chunk) => {
          received += chunk.length;
          const now = Date.now();
          if (now - lastEmit > 200) {
            lastEmit = now;
            emitRx('active');
          }
        });
        req.pipe(ws);
        ws.on('finish', () => {
          emitRx('completed');
          broadcastDesktop({
            type: 'file',
            payload: {
              name: finalName,
              mime,
              sizeBytes: received,
              downloadUrl: `/api/files/${encodeURIComponent(finalName)}`,
            },
          });
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, name: finalName, sizeBytes: received }));
        });
        ws.on('error', (err) => {
          emitRx('error');
          try { fs.unlinkSync(outPath); } catch {}
          if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: err.message }));
          }
        });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/file') {
        const body = await readBodyJson(req);
        const saved = saveBase64File(resolvedDownloads, body.name, body.dataUrl);
        const mime = String(body.mime || saved.mime || 'application/octet-stream');
        const rawUrl = String(body.dataUrl || '');
        broadcastDesktop({
          type: 'file',
          payload: {
            name: saved.name,
            mime,
            sizeBytes: saved.sizeBytes,
            downloadUrl: saved.downloadUrl,
            savedPath: saved.savedPath,
            previewDataUrl: mime.startsWith('image/') && rawUrl.length < 4 * 1024 * 1024 ? rawUrl : undefined,
          },
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, name: saved.name, sizeBytes: saved.sizeBytes, downloadUrl: saved.downloadUrl }));
        return;
      }

      // Ultra-low-latency raw binary JPEG upload (no Base64, no JSON overhead!)
      if (req.method === 'POST' && url.pathname === '/api/stream/raw') {
        const ch = url.searchParams.get('channel') === 'screen' ? 'screen' : 'webcam';
        const width = Number(url.searchParams.get('w') || 0);
        const height = Number(url.searchParams.get('h') || 0);
        const dev = validTokens.get(token);
        const chunks = [];
        let total = 0;
        const limit = 2 * 1024 * 1024;
        await new Promise((resolve, reject) => {
          req.on('data', (chunk) => {
            total += chunk.length;
            if (total > limit) {
              reject(new Error('Frame too large'));
              req.destroy();
              return;
            }
            chunks.push(chunk);
          });
          req.on('end', resolve);
          req.on('error', reject);
        });
        if (total < 16) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Empty frame' }));
          return;
        }
        const buf = Buffer.concat(chunks);
        pushMjpegFrame(ch, buf, width, height, dev?.deviceName || 'Android Phone');
        res.writeHead(200, { 'Content-Type': 'application/json', Connection: 'keep-alive' });
        res.end('{"ok":true}');
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/stream/frame') {
        const body = await readBodyJson(req, 4 * 1024 * 1024);
        const ch = body.channel === 'screen' ? 'screen' : 'webcam';
        const dataUrl = String(body.dataUrl || '');
        const match = dataUrl.match(/^data:image\/(?:jpeg|jpg|png|webp);base64,(.+)$/);
        if (!match) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid image frame' }));
          return;
        }
        const dev = validTokens.get(token);
        const buf = Buffer.from(match[1], 'base64');
        pushMjpegFrame(
          ch,
          buf,
          Number(body.width || 0),
          Number(body.height || 0),
          String(body.deviceName || dev?.deviceName || 'Android Phone')
        );
        res.writeHead(200, { 'Content-Type': 'application/json', Connection: 'keep-alive' });
        res.end('{"ok":true}');
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/stream/stop') {
        const body = await readBodyJson(req);
        const ch = body.channel === 'screen' ? 'screen' : 'webcam';
        streamFrames[ch] = null;
        rawBuffers[ch] = null;
        streamStats[ch] = { count: 0, windowStart: Date.now(), lastNotify: 0, fps: 0 };
        broadcastDesktop({ type: 'stream-stopped', payload: { channel: ch } });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/transfer/progress') {
        const body = await readBodyJson(req);
        const dev = validTokens.get(token);
        const pct = Math.max(0, Math.min(100, Math.round(Number(body.pct || 0))));
        broadcastDesktop({
          type: 'transfer-progress',
          payload: {
            direction: body.direction === 'receiving' ? 'receiving' : 'sending',
            fileName: String(body.fileName || 'Transfer'),
            pct,
            speedMbPs: Math.max(0, Math.round(Number(body.speedMbPs || 0))),
            status: ['active', 'completed', 'paused', 'error'].includes(body.status) ? body.status : 'active',
            deviceName: dev?.deviceName || 'Android Phone',
            islandProfile: dev?.islandProfile || resolveIslandProfile(dev?.deviceName),
            updatedAt: Date.now(),
          },
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/otp') {
        const body = await readBodyJson(req, 16 * 1024);
        const code = String(body.code || '').replace(/[^0-9A-Za-z-]/g, '').slice(0, 12);
        if (!code) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'OTP code missing' }));
          return;
        }
        const dev = validTokens.get(token);
        broadcastDesktop({
          type: 'otp',
          payload: {
            code,
            app: String(body.app || 'Messages').slice(0, 40),
            title: String(body.title || '').slice(0, 80),
            deviceName: dev?.deviceName || 'Android Phone',
            ts: Date.now(),
          },
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/open-url') {
        const body = await readBodyJson(req, 16 * 1024);
        const target = String(body.url || '').trim();
        if (!/^https?:\/\/\S+$/i.test(target)) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Only http/https links are allowed' }));
          return;
        }
        const dev = validTokens.get(token);
        broadcastDesktop({
          type: 'open-url',
          payload: { url: target, deviceName: dev?.deviceName || 'Android Phone' },
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/pc-stats') {
        const totalMem = os.totalmem();
        const freeMem = os.freemem();
        const usedMem = Math.max(0, totalMem - freeMem);
        const memPct = totalMem > 0 ? Math.round((usedMem * 100) / totalMem) : 0;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            ok: true,
            hostname,
            platform: process.platform,
            cpuCount: os.cpus().length,
            memUsedGb: Number((usedMem / (1024 ** 3)).toFixed(1)),
            memTotalGb: Number((totalMem / (1024 ** 3)).toFixed(1)),
            memPct,
            uptimeMin: Math.round(os.uptime() / 60),
          })
        );
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/pc-power') {
        const body = await readBodyJson(req, 8 * 1024);
        const action = String(body.action || '').toLowerCase();
        if (action === 'lock') {
          if (process.platform === 'darwin') {
            execFile('pmset', ['displaysleepnow'], () => {});
          } else if (process.platform === 'win32') {
            execFile('rundll32.exe', ['user32.dll,LockWorkStation'], () => {});
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, action }));
          return;
        }
        if (action === 'sleep') {
          if (process.platform === 'darwin') {
            execFile('pmset', ['sleepnow'], () => {});
          } else if (process.platform === 'win32') {
            execFile('rundll32.exe', ['powrprof.dll,SetSuspendState', '0,1,0'], () => {});
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, action }));
          return;
        }
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Unsupported power action' }));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/remote') {
        const body = await readBodyJson(req, 64 * 1024);
        const action = String(body.action || '');
        const dev = validTokens.get(token);
        const allowedCommands = new Set(['play_pause', 'next', 'prev', 'vol_up', 'vol_down', 'slide_next', 'slide_prev']);
        if (action === 'move') {
          broadcastDesktop({
            type: 'remote',
            payload: { action: 'move', dx: Math.round(Number(body.dx || 0)), dy: Math.round(Number(body.dy || 0)), deviceName: dev?.deviceName || 'Android Phone' },
          });
        } else if (action === 'click') {
          const btn = ['left', 'right', 'double'].includes(body.button) ? body.button : 'left';
          broadcastDesktop({
            type: 'remote',
            payload: { action: 'click', button: btn, deviceName: dev?.deviceName || 'Android Phone' },
          });
        } else if (action === 'command' && allowedCommands.has(String(body.command || ''))) {
          const cmd = String(body.command);
          broadcastDesktop({
            type: 'remote',
            payload: { action: 'command', command: cmd, deviceName: dev?.deviceName || 'Android Phone' },
          });
        } else if (action === 'text') {
          const text = String(body.text || '').slice(0, 4000);
          if (text) {
            broadcastDesktop({
              type: 'remote',
              payload: { action: 'text', text, deviceName: dev?.deviceName || 'Android Phone' },
            });
            broadcastDesktop({
              type: 'clipboard',
              payload: { content: text },
            });
          }
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && activePort !== 0) {
      console.warn(`[Synergi LAN] Port ${activePort} in use; falling back to an ephemeral port.`);
      activePort = 0;
      server.listen(0, '0.0.0.0');
    } else {
      console.error('[Synergi LAN] Server error:', err.message);
    }
  });

  server.listen(port, '0.0.0.0', () => {
    const addr = server.address();
    if (addr && typeof addr === 'object') {
      activePort = addr.port;
    }
  });

  // Persistent raw TCP binary stream server (port 47822) for ultra-low-latency
  // 60-120 FPS Screen Mirror video AND live internal PCM audio!
  const streamTcpPort = port === 0 ? 0 : 47822;
  const tcpServer = net.createServer((socket) => {
    socket.setNoDelay(true);
    let mode = null; // 'video' | 'audio'
    let channel = 'screen';
    let deviceName = 'Android Phone';
    let buf = Buffer.alloc(0);

    socket.on('data', (chunk) => {
      buf = buf.length === 0 ? chunk : Buffer.concat([buf, chunk]);

      if (!mode) {
        const nl = buf.indexOf(10); // '\n'
        if (nl === -1) {
          if (buf.length > 512) socket.destroy();
          return;
        }
        const line = buf.slice(0, nl).toString('utf8').trim();
        buf = buf.slice(nl + 1);
        const parts = line.split(/\s+/);
        const kind = parts[0];
        const tok = parts[1] || '';
        const dev = validTokens.get(tok);
        if (!dev) {
          socket.destroy();
          return;
        }
        dev.lastSeenAt = Date.now();
        deviceName = dev.deviceName || 'Android Phone';
        if (kind === 'SYNERGI-VIDEO') {
          mode = 'video';
          channel = parts[2] === 'webcam' ? 'webcam' : 'screen';
        } else if (kind === 'SYNERGI-AUDIO') {
          mode = 'audio';
        } else {
          socket.destroy();
          return;
        }
      }

      if (mode === 'video') {
        while (buf.length >= 8) {
          const len = buf.readUInt32BE(0);
          if (len < 16 || len > 4 * 1024 * 1024) {
            socket.destroy();
            return;
          }
          if (buf.length < 8 + len) break;
          const w = buf.readUInt16BE(4);
          const h = buf.readUInt16BE(6);
          const jpegBuf = buf.slice(8, 8 + len);
          buf = buf.slice(8 + len);
          pushMjpegFrame(channel, jpegBuf, w, h, deviceName);
        }
      } else if (mode === 'audio') {
        while (buf.length >= 4) {
          const len = buf.readUInt32BE(0);
          if (len < 2 || len > 128 * 1024) {
            socket.destroy();
            return;
          }
          if (buf.length < 4 + len) break;
          const pcm = buf.slice(4, 4 + len);
          buf = buf.slice(4 + len);
          for (const client of audioClients) {
            try {
              client.write(pcm);
            } catch {
              audioClients.delete(client);
            }
          }
        }
      }
    });

    socket.on('error', () => {
      // client dropped
    });
  });

  tcpServer.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.warn('[Synergi TCP] Port 47822 already in use.');
    }
  });
  if (streamTcpPort > 0) {
    tcpServer.listen(streamTcpPort, '0.0.0.0');
  }

  return {
    server,
    tcpServer,
    getInfo,
    refreshPin,
    setDownloadDir,
    forgetDevice,
    pushToPhones,
    shareFileFromDesktop,
    shareFilePathFromDesktop,
    close: () => {
      for (const r of desktopClients) {
        try { r.end(); } catch {}
      }
      for (const r of phoneClients.keys()) {
        try { r.end(); } catch {}
      }
      for (const r of audioClients) {
        try { r.end(); } catch {}
      }
      desktopClients.clear();
      phoneClients.clear();
      audioClients.clear();
      try { clearInterval(ipRefreshTimer); } catch {}
      try { clearInterval(watchdogTimer); } catch {}
      try { clearInterval(beaconTimer); } catch {}
      try { udpBeacon?.close(); } catch {}
      try { tcpServer.close(); } catch {}
      server.close();
    },
  };
}

module.exports = { startLanServer, getLocalIp };
