export interface CallVadChunkerOptions {
  sampleRate?: number;
  frameDurationMs?: number;
  preRollMs?: number;
  hangoverMs?: number;
  minSpeechMs?: number;
  softSplitMs?: number;
  maxSpeechMs?: number;
  overlapMs?: number;
  minEnergyRms?: number;
  onUtterance: (wav: Buffer, meta: { durationMs: number; voicedMs: number; split: boolean }) => void;
}

const DEFAULT_SAMPLE_RATE = 16000;
const DEFAULT_FRAME_MS = 20;

/**
 * Compute root-mean-square amplitude of a signed 16-bit PCM frame.
 */
export function computeFrameRms(samples: Int16Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    sumSq += v * v;
  }
  return Math.sqrt(sumSq / samples.length);
}

/**
 * Encode mono signed 16-bit PCM samples into a standard 44-byte RIFF/WAVE Buffer.
 */
export function encodePcm16ToWav(samples: Int16Array, sampleRate = DEFAULT_SAMPLE_RATE): Buffer {
  const dataBytes = samples.length * 2;
  const wav = Buffer.allocUnsafe(44 + dataBytes);

  wav.write('RIFF', 0, 'ascii');
  wav.writeUInt32LE(36 + dataBytes, 4);
  wav.write('WAVE', 8, 'ascii');
  wav.write('fmt ', 12, 'ascii');
  wav.writeUInt32LE(16, 16); // PCM fmt chunk size
  wav.writeUInt16LE(1, 20); // PCM format
  wav.writeUInt16LE(1, 22); // Mono
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28); // Byte rate
  wav.writeUInt16LE(2, 32); // Block align
  wav.writeUInt16LE(16, 34); // Bits per sample
  wav.write('data', 36, 'ascii');
  wav.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < samples.length; i++) {
    wav.writeInt16LE(samples[i], 44 + i * 2);
  }
  return wav;
}

/**
 * Real-time utterance segmenter using a circular pre-roll buffer, adaptive noise-floor
 * VAD, silence hangover, and low-energy valley splitting with overlap to prevent clipping.
 */
export class CallVadChunker {
  private readonly sampleRate: number;
  private readonly frameSamples: number;
  private readonly preRollFramesCount: number;
  private readonly hangoverFramesCount: number;
  private readonly minSpeechFrames: number;
  private readonly softSplitFrames: number;
  private readonly maxSpeechFrames: number;
  private readonly overlapFramesCount: number;
  private readonly minEnergyRms: number;
  private readonly onUtterance: CallVadChunkerOptions['onUtterance'];

  private pendingMono: number[] = [];
  private preRollRing: Int16Array[] = [];
  private activeFrames: Int16Array[] = [];
  private activeRms: number[] = [];
  private inSpeech = false;
  private voicedFrameCount = 0;
  private trailingSilenceFrames = 0;
  private noiseFloorRms = 180;

  constructor(options: CallVadChunkerOptions) {
    this.sampleRate = options.sampleRate ?? DEFAULT_SAMPLE_RATE;
    const frameMs = options.frameDurationMs ?? DEFAULT_FRAME_MS;
    this.frameSamples = Math.max(80, Math.round((this.sampleRate * frameMs) / 1000));
    this.preRollFramesCount = Math.max(1, Math.round((options.preRollMs ?? 400) / frameMs));
    this.hangoverFramesCount = Math.max(2, Math.round((options.hangoverMs ?? 800) / frameMs));
    this.minSpeechFrames = Math.max(2, Math.round((options.minSpeechMs ?? 320) / frameMs));
    this.softSplitFrames = Math.max(20, Math.round((options.softSplitMs ?? 8000) / frameMs));
    this.maxSpeechFrames = Math.max(this.softSplitFrames + 5, Math.round((options.maxSpeechMs ?? 10000) / frameMs));
    this.overlapFramesCount = Math.max(0, Math.round((options.overlapMs ?? 300) / frameMs));
    this.minEnergyRms = options.minEnergyRms ?? 360;
    this.onUtterance = options.onUtterance;
  }

  /**
   * Push an arbitrary-length PCM16 buffer (mono or interleaved multi-channel) into the chunker.
   */
  pushPcm(samples: Int16Array, channels = 1): void {
    if (!samples || samples.length === 0) return;
    if (channels <= 1) {
      for (let i = 0; i < samples.length; i++) {
        this.pendingMono.push(samples[i]);
      }
    } else {
      const frames = Math.floor(samples.length / channels);
      for (let f = 0; f < frames; f++) {
        let sum = 0;
        const base = f * channels;
        for (let c = 0; c < channels; c++) {
          sum += samples[base + c];
        }
        this.pendingMono.push(Math.round(sum / channels));
      }
    }

    while (this.pendingMono.length >= this.frameSamples) {
      const slice = this.pendingMono.splice(0, this.frameSamples);
      this.processFrame(Int16Array.from(slice));
    }
  }

  /** Flush any in-progress utterance cleanly when a track ends or disconnects. */
  flush(): void {
    if (this.inSpeech) {
      this.emitActiveUtterance(false);
    }
    this.resetSpeechState();
  }

  private processFrame(frame: Int16Array): void {
    const rms = computeFrameRms(frame);
    const speechThreshold = Math.max(this.minEnergyRms, this.noiseFloorRms * 2.5);
    const isVoiced = rms >= speechThreshold;

    if (!this.inSpeech) {
      this.noiseFloorRms = Math.min(1100, Math.max(100, this.noiseFloorRms * 0.96 + rms * 0.04));
      this.pushPreRoll(frame);

      if (isVoiced) {
        this.inSpeech = true;
        this.voicedFrameCount = 1;
        this.trailingSilenceFrames = 0;
        // Prepend circular pre-roll frames (excluding the current frame already pushed last)
        const pre = this.preRollRing.slice(0, -1);
        this.activeFrames = [...pre, frame];
        this.activeRms = [...pre.map((f) => computeFrameRms(f)), rms];
      }
      return;
    }

    this.activeFrames.push(frame);
    this.activeRms.push(rms);

    if (isVoiced) {
      this.voicedFrameCount += 1;
      this.trailingSilenceFrames = 0;
    } else {
      this.trailingSilenceFrames += 1;
      this.noiseFloorRms = Math.min(1100, Math.max(100, this.noiseFloorRms * 0.98 + rms * 0.02));
    }

    // Complete utterance after sustained silence hangover
    if (this.trailingSilenceFrames >= this.hangoverFramesCount) {
      this.emitActiveUtterance(false);
      this.resetSpeechState();
      return;
    }

    // Long continuous monologue: wait until softSplitFrames, then cut at lowest-energy valley before maxSpeechFrames
    if (this.activeFrames.length >= this.softSplitFrames) {
      if (!isVoiced && rms <= speechThreshold * 1.1) {
        this.splitWithOverlap();
        return;
      }
      if (this.activeFrames.length >= this.maxSpeechFrames) {
        this.splitAtEnergyValley();
      }
    }
  }

  private splitAtEnergyValley(): void {
    let minIdx = this.activeFrames.length - 1;
    let minVal = Infinity;
    const searchStart = Math.max(this.minSpeechFrames, this.softSplitFrames - 10);
    for (let i = searchStart; i < this.activeRms.length; i++) {
      if (this.activeRms[i] < minVal) {
        minVal = this.activeRms[i];
        minIdx = i;
      }
    }
    const splitFrames = this.activeFrames.slice(0, minIdx + 1);
    const tailFrames = this.activeFrames.slice(minIdx + 1);
    this.emitFrames(splitFrames, this.voicedFrameCount, true);

    const overlap = splitFrames.slice(-this.overlapFramesCount);
    const carry = [...overlap, ...tailFrames];
    this.activeFrames = carry;
    this.activeRms = carry.map((f) => computeFrameRms(f));
    this.voicedFrameCount = Math.max(1, carry.length - overlap.length);
    this.trailingSilenceFrames = 0;
  }

  private splitWithOverlap(): void {
    const frames = this.activeFrames;
    this.emitFrames(frames, this.voicedFrameCount, true);
    const overlap = frames.slice(-this.overlapFramesCount);
    this.activeFrames = [...overlap];
    this.activeRms = overlap.map((f) => computeFrameRms(f));
    this.voicedFrameCount = 0;
    this.trailingSilenceFrames = 0;
  }

  private emitActiveUtterance(split: boolean): void {
    this.emitFrames(this.activeFrames, this.voicedFrameCount, split);
  }

  private emitFrames(frames: Int16Array[], voicedCount: number, split: boolean): void {
    if (voicedCount < this.minSpeechFrames || frames.length === 0) return;

    // Trim excess trailing silence while keeping ~360ms post-roll padding so endings never clip
    const postRollFrames = Math.min(this.hangoverFramesCount, Math.round(this.hangoverFramesCount * 0.45));
    const excessSilence = Math.max(0, this.trailingSilenceFrames - postRollFrames);
    const endIdx = Math.max(this.minSpeechFrames, frames.length - excessSilence);
    const finalFrames = frames.slice(0, endIdx);

    const totalSamples = finalFrames.reduce((acc, f) => acc + f.length, 0);
    if (totalSamples === 0) return;
    const merged = new Int16Array(totalSamples);
    let offset = 0;
    for (const f of finalFrames) {
      merged.set(f, offset);
      offset += f.length;
    }

    const wav = encodePcm16ToWav(merged, this.sampleRate);
    const frameMs = Math.round((this.frameSamples / this.sampleRate) * 1000);
    this.onUtterance(wav, {
      durationMs: finalFrames.length * frameMs,
      voicedMs: voicedCount * frameMs,
      split,
    });
  }

  private pushPreRoll(frame: Int16Array): void {
    this.preRollRing.push(frame);
    if (this.preRollRing.length > this.preRollFramesCount) {
      this.preRollRing.shift();
    }
  }

  private resetSpeechState(): void {
    this.inSpeech = false;
    this.voicedFrameCount = 0;
    this.trailingSilenceFrames = 0;
    this.activeFrames = [];
    this.activeRms = [];
    this.preRollRing = [];
  }
}
