// Peer-to-peer networking via PeerJS (WebRTC data channels). Host-authoritative.
// Works from static hosting (GitHub Pages): PeerJS' public broker is only used for signaling.
const PREFIX = 'busters-blackwood-v1-';
const MAX_PLAYERS = 6;

function makeCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = ''; for (let i = 0; i < 5; i++) s += A[(Math.random() * A.length) | 0];
  return s;
}

export class Net {
  constructor() {
    this.mode = 'solo'; // solo | host | client
    this.peer = null; this.conns = new Map(); // host: peerId -> conn
    this.hostConn = null;
    this.handlers = new Map();
    this.id = 'h';
    this.code = null;
  }
  get isHost() { return this.mode !== 'client'; }
  get online() { return this.mode !== 'solo'; }
  on(type, fn) { this.handlers.set(type, fn); }
  _dispatch(msg, from) { const h = this.handlers.get(msg.t); if (h) h(msg, from); else if (this.handlers.has('*')) this.handlers.get('*')(msg, from); }
  _peerOpts() { return { debug: 1, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } }; }

  solo() { this.close(); this.mode = 'solo'; this.id = 'h'; }

  host() {
    this.close();
    return new Promise((resolve, reject) => {
      if (!window.Peer) return reject(new Error('Networking library failed to load (check your connection).'));
      const tryOpen = (attempt) => {
        const code = makeCode();
        const peer = new window.Peer(PREFIX + code, this._peerOpts());
        let opened = false;
        peer.on('open', () => { opened = true; this.peer = peer; this.mode = 'host'; this.id = 'h'; this.code = code; resolve(code); });
        peer.on('error', (e) => {
          if (!opened && e.type === 'unavailable-id' && attempt < 4) { peer.destroy(); tryOpen(attempt + 1); return; }
          if (!opened) reject(new Error(prettyErr(e)));
          else this._dispatch({ t: 'netError', msg: prettyErr(e) });
        });
        peer.on('connection', (conn) => this._onClientConn(conn));
        peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
      };
      tryOpen(0);
    });
  }
  _onClientConn(conn) {
    conn.on('open', () => {
      if (this.conns.size >= MAX_PLAYERS - 1) { conn.send({ t: 'reject', reason: 'Lobby is full (6/6).' }); setTimeout(() => conn.close(), 300); return; }
      this.conns.set(conn.peer, conn);
      conn.on('data', (msg) => { if (msg && msg.t) this._dispatch(msg, conn.peer); });
      conn.on('close', () => { this.conns.delete(conn.peer); this._dispatch({ t: 'peerLeft', id: conn.peer }, conn.peer); });
      conn.on('error', () => {});
    });
  }

  join(code) {
    this.close();
    code = code.trim().toUpperCase();
    return new Promise((resolve, reject) => {
      if (!window.Peer) return reject(new Error('Networking library failed to load (check your connection).'));
      const peer = new window.Peer(this._peerOpts());
      let done = false;
      const timer = setTimeout(() => { if (!done) { done = true; reject(new Error('Could not reach that lobby. Check the code and try again.')); peer.destroy(); } }, 12000);
      peer.on('open', (id) => {
        this.peer = peer; this.id = id;
        const conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
        conn.on('open', () => {
          if (done) return; done = true; clearTimeout(timer);
          this.mode = 'client'; this.hostConn = conn; this.code = code;
          conn.on('data', (msg) => { if (msg && msg.t) this._dispatch(msg, 'h'); });
          conn.on('close', () => this._dispatch({ t: 'hostLeft' }));
          resolve(id);
        });
        conn.on('error', (e) => { if (!done) { done = true; clearTimeout(timer); reject(new Error(prettyErr(e))); } });
      });
      peer.on('error', (e) => { if (!done) { done = true; clearTimeout(timer); reject(new Error(prettyErr(e))); } else this._dispatch({ t: 'netError', msg: prettyErr(e) }); });
    });
  }

  // client -> host  |  host -> all clients
  send(msg) {
    if (this.mode === 'client') { if (this.hostConn && this.hostConn.open) this.hostConn.send(msg); }
    else if (this.mode === 'host') this.broadcast(msg);
  }
  broadcast(msg, except = null) {
    if (this.mode !== 'host') return;
    for (const [id, c] of this.conns) if (id !== except && c.open) c.send(msg);
  }
  sendTo(id, msg) { const c = this.conns.get(id); if (c && c.open) c.send(msg); }
  kick(id) { const c = this.conns.get(id); if (c) { c.send({ t: 'reject', reason: 'Removed by host.' }); setTimeout(() => c.close(), 200); } }
  close() {
    for (const c of this.conns.values()) try { c.close(); } catch {}
    this.conns.clear();
    if (this.hostConn) try { this.hostConn.close(); } catch {}
    this.hostConn = null;
    if (this.peer) try { this.peer.destroy(); } catch {}
    this.peer = null; this.mode = 'solo'; this.code = null; this.id = 'h';
  }
}

function prettyErr(e) {
  const t = e && e.type;
  if (t === 'peer-unavailable') return 'Lobby not found. Check the code.';
  if (t === 'network' || t === 'server-error' || t === 'socket-error') return 'Network error – the matchmaking server is unreachable.';
  if (t === 'browser-incompatible') return 'Your browser does not support WebRTC.';
  return (e && e.message) || String(e);
}
