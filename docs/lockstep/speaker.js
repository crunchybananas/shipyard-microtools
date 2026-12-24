// Audio thread: a ring buffer that the game fills one video frame at a time.
class Speaker extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ring = new Float32Array(8192);
    this.read = this.write = 0;
    this.level = 0;
    this.port.onmessage = ({ data }) => {
      for (const sample of data) this.ring[this.write++ & 8191] = sample;
      // If the game got ahead, drop the oldest sound instead of falling behind.
      if (this.write - this.read > 6144) this.read = this.write - 2048;
    };
  }

  process(inputs, [output]) {
    for (let i = 0; i < output[0].length; i++) {
      // Hold and fade the last value when data runs short, so gaps do not click.
      this.level = this.read < this.write ? this.ring[this.read++ & 8191] : this.level * 0.995;
      for (const channel of output) channel[i] = this.level;
    }
    return true;
  }
}
registerProcessor('speaker', Speaker);
