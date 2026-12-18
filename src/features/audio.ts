import { brand } from "../brands/config";
import { settingsStore } from "../game/store";
import { vibrate } from "./telegram";
let ctx: AudioContext | undefined;
export function unlock() {
  if (window.AudioContext) {
    ctx ??= new AudioContext();
    void ctx.resume();
  }
}
function tone(f: number, delay: number, length: number, volume: number) {
  if (!ctx || document.hidden) return;
  const osc = ctx.createOscillator(),
    gain = ctx.createGain(),
    at = ctx.currentTime + delay;
  osc.frequency.value = f;
  osc.connect(gain);
  gain.connect(ctx.destination);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.start(at);
  osc.stop(at + length);
}
export function sound(k: "pick" | "wrong" | "close") {
  const s = settingsStore.getState();
  if (s.vibration) vibrate();
  if (s.sound)
    brand.sounds[k].forEach((f, j) => tone(f, j * 0.075, 0.3, 0.085));
}
export function music() {
  let i = 0;
  const notes = brand.sounds.music;
  const id = setInterval(
    () => tone(notes[i++ % notes.length], 0, 1.8, 0.028),
    680,
  );
  return () => clearInterval(id);
}
