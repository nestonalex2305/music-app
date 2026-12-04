import { useEffect, useRef, useState } from 'react';

const styles = ['Lo-fi', 'House', 'Ambient', 'Jazz'] as const;

const prompts = [
  'Warm dusty drums, mellow Rhodes chords, late-night city feel',
  '70 BPM mellow groove with vinyl crackle and soft bass',
  'Dreamy jazz loop with gentle keys and a relaxed swung rhythm',
];

const stemMeta = [
  { id: 'drums', name: 'Drums', color: '#ff9f43' },
  { id: 'bass', name: 'Bass', color: '#6c7cff' },
  { id: 'chords', name: 'Chords', color: '#9b72cf' },
];

type StemId = typeof stemMeta[number]['id'];

export default function App() {
  const [prompt, setPrompt] = useState(prompts[0]);
  const [style, setStyle] = useState<(typeof styles)[number]>('Lo-fi');
  const [tempo, setTempo] = useState(70);
  const [intensity, setIntensity] = useState(62);
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [enabledStems, setEnabledStems] = useState<Record<StemId, boolean>>({
    drums: true,
    bass: true,
    chords: true,
  });
  const [showShare, setShowShare] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const nodesRef = useRef<AudioScheduledSourceNode[]>([]);

  useEffect(() => () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    nodesRef.current.forEach((node) => {
      try { node.stop(); } catch { /* already stopped */ }
    });
    void audioRef.current?.close();
  }, []);

  const stopAudio = () => {
    nodesRef.current.forEach((node) => {
      try { node.stop(); } catch { /* already stopped */ }
    });
    nodesRef.current = [];
    if (timerRef.current) window.clearInterval(timerRef.current);
    setPlaying(false);
  };

  const startAudio = () => {
    const context = audioRef.current ?? new AudioContext();
    audioRef.current = context;
    if (context.state === 'suspended') void context.resume();

    const duration = 18;
    const now = context.currentTime + 0.05;
    const master = context.createGain();
    master.gain.value = 0.18 * intensity / 100;
    master.connect(context.destination);

    const scheduleOsc = (frequency: number, start: number, length: number, gainValue: number, type: OscillatorType) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(start);
      oscillator.stop(start + length + 0.05);
      nodesRef.current.push(oscillator);
    };

    const beatSeconds = 60 / tempo;
    for (let step = 0; step * beatSeconds < duration; step += 1) {
      const start = now + step * beatSeconds;
      if (enabledStems.drums) {
        scheduleOsc(step % 4 === 0 ? 72 : 48, start, 0.12, 0.34, 'sine');
        if (step % 2 === 1) scheduleOsc(180, start, 0.025, 0.08, 'triangle');
      }
      if (enabledStems.bass) {
        const root = 110 * (step % 8 < 4 ? 1 : 1.1892);
        const bassWaveform: OscillatorType = style === 'House' ? 'sawtooth' : style === 'Ambient' ? 'sine' : 'triangle';
        scheduleOsc(root, start, beatSeconds * 0.7, 0.11, bassWaveform);
      }
      if (enabledStems.chords && step % 2 === 0) {
        const root = step % 8 < 4 ? 220 : 246.94;
        scheduleOsc(root, start, beatSeconds * 1.8, 0.035, 'sine');
        scheduleOsc(root * 1.25, start, beatSeconds * 1.8, 0.028, 'sine');
      }
    }

    setPlaying(true);
    setProgress(0);
    if (timerRef.current) window.clearInterval(timerRef.current);
    const started = performance.now();
    timerRef.current = window.setInterval(() => {
      const elapsed = (performance.now() - started) / 1000;
      if (elapsed >= duration) {
        stopAudio();
        setProgress(0);
      } else {
        setProgress((elapsed / duration) * 100);
      }
    }, 100);
  };

  const togglePlayback = () => {
    if (playing) stopAudio();
    else startAudio();
  };

  const generate = () => {
    stopAudio();
    setGenerating(true);
    setGenerated(false);
    window.setTimeout(() => {
      setGenerating(false);
      setGenerated(true);
    }, 1400);
  };

  const toggleStem = (id: StemId) => {
    setEnabledStems((current) => ({ ...current, [id]: !current[id] }));
  };

  const copyShareLink = async () => {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(`${prompt}\nStyle: ${style}\nTempo: ${tempo} BPM\nIntensity: ${intensity}%`);
    } catch {
      setCopyError(true);
      return;
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="app-shell">
      <main className="workspace">
        <section className="hero-copy">
          <p className="eyebrow">AI MUSIC STUDIO</p>
          <h1>Turn a thought into a track.</h1>
          <p>Describe the feeling, and shape it with the controls below.</p>
          <p className="studio-demo-note">Prototype preview: generation is simulated and playback is a synthesized tone demo, not an AI-generated track.</p>
        </section>

        <section className="creator-card" aria-label="Music generator">
          <div className="prompt-area">
            <label htmlFor="prompt">Describe your sound</label>
            <div className="prompt-box">
              <textarea
                id="prompt"
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                maxLength={180}
              />
              <button
                className="randomize"
                type="button"
                onClick={() => setPrompt(prompts[Math.floor(Math.random() * prompts.length)])}
                aria-label="Use a random prompt"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" /></svg>
              </button>
            </div>
          </div>

          <div className="controls-grid">
            <div className="style-control">
              <span className="control-label">Style</span>
              <div className="style-options">
                {styles.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={style === item ? 'selected' : ''}
                    onClick={() => setStyle(item)}
                    aria-pressed={style === item}
                  >{item}</button>
                ))}
              </div>
            </div>

            <div className="range-control">
              <div className="range-heading"><span>Tempo</span><strong>{tempo} BPM</strong></div>
              <input type="range" min="60" max="140" value={tempo} aria-label="Tempo in beats per minute" onChange={(event) => setTempo(Number(event.target.value))} />
            </div>

            <div className="range-control">
              <div className="range-heading"><span>Intensity</span><strong>{intensity}%</strong></div>
              <input type="range" min="0" max="100" value={intensity} aria-label="Intensity percentage" onChange={(event) => setIntensity(Number(event.target.value))} />
            </div>
          </div>

          <button className="generate-button" type="button" onClick={generate} disabled={generating || !prompt.trim()}>
            {generating ? <><span className="spinner" /> Preparing preview...</> : <><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.7 4.3L18 9l-4.3 1.7L12 15l-1.7-4.3L6 9l4.3-1.7L12 3ZM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" /></svg> Create synth preview</>}
          </button>
        </section>

        {generated && (
          <section className="result-card" aria-live="polite">
            <div className="track-heading">
              <div>
                <span className="track-kicker">SYNTHESIZED DEMO · NOT A GENERATED TRACK</span>
                <h2>{prompt.split(',')[0] || 'Untitled loop'}</h2>
              </div>
              <span className="track-meta">{style} · {tempo} BPM · 0:18</span>
            </div>

            <div className="player">
              <button className="play-button" type="button" onClick={togglePlayback} aria-label={playing ? 'Pause track' : 'Play track'}>
                {playing
                  ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
                  : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7V5z" /></svg>}
              </button>
              <div className="waveform" aria-hidden="true">
                {Array.from({ length: 56 }, (_, index) => (
                  <span
                    key={index}
                    className={index / 56 * 100 <= progress ? 'heard' : ''}
                    style={{ height: `${18 + ((index * 29) % 38)}%` }}
                  />
                ))}
              </div>
              <span className="time">{playing ? `0:${String(Math.floor(progress * 18 / 100)).padStart(2, '0')}` : '0:18'}</span>
            </div>

            <div className="stem-list">
              {stemMeta.map((stem) => (
                <button
                  key={stem.id}
                  type="button"
                  className={`stem ${enabledStems[stem.id] ? 'enabled' : ''}`}
                  onClick={() => toggleStem(stem.id)}
                  aria-pressed={enabledStems[stem.id]}
                >
                  <span className="stem-dot" style={{ background: stem.color }} />
                  <span>{stem.name}</span>
                  <span className="stem-volume"><i /></span>
                </button>
              ))}
            </div>

            <div className="result-actions">
              <button type="button" className="secondary-button" onClick={() => setShowShare(true)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4" /></svg>
                Share
              </button>
              <button type="button" className="download-button" onClick={() => {
                const blob = new Blob([`Softwave prompt brief\nThis is a text brief, not an audio export.\nStyle: ${style}\nTempo: ${tempo} BPM\nIntensity: ${intensity}%\nPrompt: ${prompt}`], { type: 'text/plain' });
                const url = URL.createObjectURL(blob);
                const anchor = document.createElement('a');
                anchor.href = url;
                anchor.download = 'softwave-prompt-brief.txt';
                anchor.click();
                window.setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0 5-5m-5 5-5-5M5 21h14" /></svg>
                Download prompt brief
              </button>
            </div>
          </section>
        )}
      </main>

      {showShare && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setShowShare(false)}>
          <div className="share-modal" role="dialog" aria-modal="true" aria-labelledby="share-title" onMouseDown={(event) => event.stopPropagation()}>
            <button className="modal-close" type="button" onClick={() => setShowShare(false)} aria-label="Close">×</button>
            <h2 id="share-title">Share your prompt</h2>
            <p>This prototype does not host generated audio. Copy the text prompt and settings to share your idea.</p>
            <div className="share-field">
              <span>{prompt} · {style} · {tempo} BPM · {intensity}% intensity</span>
              <button type="button" onClick={copyShareLink}>{copied ? 'Copied!' : 'Copy prompt'}</button>
            </div>
            {copyError && <p role="status">Clipboard access is unavailable; select and copy the prompt text.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
