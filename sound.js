const effects = {
  tap: [480], open: [440, 660], close: [660, 440],
  copy: [590, 790], success: [523, 659, 784], error: [330, 247],
};
let context;
export function unlockSound(settings) {
  if (!settings.sound || !settings.volume) return;
  const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Audio) return;
  try {
    context ??= new Audio();
    if (context.state !== 'running') context.resume().catch(() => {});
  } catch { /* Audio may be unavailable in the current browser. */ }
}
export function play(name, settings) {
  if (!settings.sound || !settings.volume || !context) return;
  const start = context.currentTime;
  effects[name].forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const time = start + index * 0.055;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.10 * settings.volume + 0.0001, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(time);
    oscillator.stop(time + 0.14);
  });
}
