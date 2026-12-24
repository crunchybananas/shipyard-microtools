// A direct WebRTC link between two browsers, set up by swapping two pieces of text.
import { pack, unpack } from './rom.mjs';

// Browsers behind home routers need a STUN server to learn their public address.
// It is contacted only after a player chooses to host or join; no game data goes there.
const RTC = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

const gathered = pc => new Promise(resolve => {
  const done = () => pc.iceGatheringState === 'complete' && resolve();
  pc.addEventListener('icegatheringstatechange', done);
  setTimeout(resolve, 3000);
  done();
});

export class Link {
  /** `on` holds the callbacks: open(), close(), input(bytes) and one per message type. */
  constructor(on) {
    this.on = on;
    this.pc = new RTCPeerConnection(RTC);
    this.pc.addEventListener('connectionstatechange', () => { if (['failed', 'closed'].includes(this.pc.connectionState)) this.close(); });
    this.order = Promise.resolve();
  }

  adopt(channel) {
    this.channel = channel;
    channel.binaryType = 'arraybuffer';
    channel.onopen = () => this.on.open();
    channel.onclose = () => this.close();
    // Handlers may be asynchronous, so run them one at a time in arrival order.
    channel.onmessage = ({ data }) => {
      this.order = this.order.then(async () => {
        if (typeof data !== 'string') return this.on.input(new DataView(data));
        const { type, ...body } = JSON.parse(data);
        return this.on[type]?.(body);
      }).catch(error => console.error('Link message failed:', error));
    };
  }

  async host() {
    this.adopt(this.pc.createDataChannel('lockstep'));
    await this.pc.setLocalDescription(await this.pc.createOffer());
    return this.code();
  }

  async join(invite) {
    this.pc.addEventListener('datachannel', event => this.adopt(event.channel));
    await this.pc.setRemoteDescription(await unpack(invite));
    await this.pc.setLocalDescription(await this.pc.createAnswer());
    return this.code();
  }

  async accept(reply) { await this.pc.setRemoteDescription(await unpack(reply)); }
  async code() { await gathered(this.pc); return pack(this.pc.localDescription); }

  get ready() { return this.channel?.readyState === 'open'; }
  send(type, body = {}) { if (this.ready) this.channel.send(JSON.stringify({ type, ...body })); }

  input(epoch, frame, mask) {
    if (!this.ready) return;
    const packet = new DataView(new ArrayBuffer(6));
    packet.setUint8(0, epoch);
    packet.setUint32(1, frame);
    packet.setUint8(5, mask);
    this.channel.send(packet.buffer);
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.pc.close();
    this.on.close();
  }
}
