import { startOnlineRelay, sendOnlineRelay } from './onlineRelay.js';

let socket = null;
let reconnectTimer = null;
let listeners = [];
let isConnected = false;
let useOnlineRelay = false;

function dispatch(msg) {
  if (msg.type === '_conn') isConnected = Boolean(msg.connected);
  for (const fn of listeners) fn(msg);
}

export function onWSMessage(fn) {
  listeners.push(fn);
}

export function getConnected() {
  return isConnected;
}

export function sendWS(obj) {
  if (useOnlineRelay) {
    sendOnlineRelay(obj);
    return;
  }
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(obj));
  }
}

export function connectWS(getProfile) {
  const customServer = new URLSearchParams(location.search).get('server');

  // On static hosts like GitHub Pages (without custom ?server=wss://...), use real-time MQTT-over-WSS relay
  if (!customServer && (location.hostname.endsWith('github.io') || location.protocol === 'file:')) {
    useOnlineRelay = true;
    startOnlineRelay(getProfile, dispatch);
    return;
  }

  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
    return;
  }
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = customServer || `${proto}//${location.host}`;
  socket = new WebSocket(wsUrl);

  socket.addEventListener('open', () => {
    isConnected = true;
    const p = getProfile();
    sendWS({
      type: 'hello',
      userId: p.userId,
      name: p.name,
      avatar: p.avatar,
      border: p.border,
      hiddenOnline: p.hiddenOnline,
      allowInvites: p.allowInvites
    });
    dispatch({ type: '_conn', connected: true });
  });

  socket.addEventListener('message', (ev) => {
    let msg;
    try {
      msg = JSON.parse(ev.data);
    } catch {
      return;
    }
    dispatch(msg);
  });

  socket.addEventListener('close', () => {
    isConnected = false;
    dispatch({ type: '_conn', connected: false });
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => connectWS(getProfile), 1800);
  });

  socket.addEventListener('error', () => {
    socket?.close();
  });
}

let audioCtx = null;
export function playTone(enabled, freq = 520, dur = 0.08) {
  if (!enabled) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch {}
}

export function haptic(enabled, ms = 18) {
  if (enabled && navigator.vibrate) {
    try { navigator.vibrate(ms); } catch {}
  }
}

export function showToast(message, isError = false) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast' + (isError ? ' err' : '');
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}
