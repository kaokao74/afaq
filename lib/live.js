// ===========================================================
// تفريغ صوتي مباشر (Streaming STT) من Gemini Live
// الميكروفون بيتفتح مرة واحدة، والكلام بيتحوّل نص وهو بيتقال.
// المفتاح مش هنا: السيرفر بيعمل توكن مؤقت، والمتصفح بيكلم Gemini بيه.
// ===========================================================

const WS_BASE = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';
const IN_RATE = 16000;

function floatToPcm16(f32) {
  const out = new Int16Array(f32.length);
  for (let i = 0; i < f32.length; i += 1) {
    const s = Math.max(-1, Math.min(1, f32[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

function b64FromInt16(int16) {
  const bytes = new Uint8Array(int16.buffer);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function downsample(buffer, fromRate, toRate) {
  if (toRate === fromRate) return buffer;
  const ratio = fromRate / toRate;
  const length = Math.floor(buffer.length / ratio);
  const out = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.floor((i + 1) * ratio);
    let sum = 0;
    for (let j = start; j < end; j += 1) sum += buffer[j];
    out[i] = sum / Math.max(1, end - start);
  }
  return out;
}

export class TranscribeSession {
  constructor({ token, model, lang = 'ar-EG', onText, onSpeech, onError, onClose }) {
    this.lang = lang;
    this.token = token;
    this.model = model;
    this.onText = onText || (() => {});
    this.onSpeech = onSpeech || (() => {});   // بيتنادى أول ما يحس إن المستخدم بيتكلم
    this.onError = onError || (() => {});
    this.onClose = onClose || (() => {});
    this.ws = null;
    this.ctx = null;
    this.stream = null;
    this.node = null;
    this.ready = false;
    this.muted = false;
  }

  async start() {
    await this.openSocket();
    await this.openMic();
  }

  openSocket() {
    return new Promise((resolve, reject) => {
      const url = `${WS_BASE}?access_token=${encodeURIComponent(this.token)}`;
      const ws = new WebSocket(url);
      this.ws = ws;
      let settled = false;
      const fail = (e) => { if (!settled) { settled = true; reject(e instanceof Error ? e : new Error('فشل الاتصال')); } };

      ws.onopen = () => {
        // إعداد جلسة تفريغ بس: مفيش systemInstruction ولا outputAudioTranscription
        // (الاتنين بيرفضهم موديل التفريغ). راجع docs/live-api/live-transcribe
        ws.send(JSON.stringify({
          setup: {
            model: `models/${this.model}`,
            generationConfig: { responseModalities: ['TEXT'] },
            inputAudioTranscription: { languageCodes: this.lang ? [this.lang] : [] },
          },
        }));
      };

      ws.onmessage = async (ev) => {
        let msg;
        try {
          const raw = ev.data instanceof Blob ? await ev.data.text() : ev.data;
          msg = JSON.parse(raw);
        } catch { return; }

        if (msg.setupComplete && !settled) { settled = true; this.ready = true; resolve(); return; }

        const sc = msg.serverContent;
        if (!sc) return;

        const interim = sc.interimInputTranscription?.text;
        if (interim) this.onText(interim, false);

        const final = sc.inputTranscription?.text;
        if (final) this.onText(final, true);
      };

      ws.onerror = (e) => {
        console.warn('[afaq live] ws error', e?.message || e);
        fail(new Error('الاتصال بالتفريغ المباشر اتقطع'));
      };
      ws.onclose = (ev) => {
        const info = { code: ev?.code, reason: ev?.reason || '', wasClean: ev?.wasClean };
        console.warn('[afaq live] ws closed', info);
        if (!settled) {
          const err = new Error(`الاتصال اتقفل (كود ${info.code}${info.reason ? ' — ' + info.reason : ''})`);
          err.closeInfo = info;
          fail(err);
        } else {
          this.onClose(info);
        }
      };
      setTimeout(() => { if (!settled) fail(new Error('التفريغ المباشر ماردش')); }, 12000);
    });
  }

  async openMic() {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const source = this.ctx.createMediaStreamSource(this.stream);
    const node = this.ctx.createScriptProcessor(4096, 1, 1);
    this.node = node;

    node.onaudioprocess = (e) => {
      if (!this.ready || this.muted || this.ws?.readyState !== WebSocket.OPEN) return;
      const input = e.inputBuffer.getChannelData(0);

      let sum = 0;
      for (let i = 0; i < input.length; i += 1) sum += input[i] * input[i];
      const rms = Math.sqrt(sum / input.length);
      if (rms > 0.025) this.onSpeech();  // المستخدم بدأ يتكلم → نوقف صوت الرد فورًا

      const pcm = floatToPcm16(downsample(input, this.ctx.sampleRate, IN_RATE));
      this.ws.send(JSON.stringify({
        realtimeInput: { audio: { data: b64FromInt16(pcm), mimeType: `audio/pcm;rate=${IN_RATE}` } },
      }));
    };

    source.connect(node);
    node.connect(this.ctx.destination);
  }

  // بنقفل المايك مؤقتًا وقت ما الرد بيتقرا (عشان ما يسمعش نفسه)
  mute(on) { this.muted = Boolean(on); }

  close() {
    try { this.node?.disconnect(); } catch {}
    try { this.ctx?.close(); } catch {}
    try { this.stream?.getTracks().forEach((t) => t.stop()); } catch {}
    try { this.ws?.close(); } catch {}
  }
}
