// 휴대폰 알림음·진동. iOS/안드로이드 모두 첫 터치 이후에만 소리가 나므로 unlock()을 터치 때 호출
let ac = null;
let ring = null;

export function unlock() {
  if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
  if (ac.state === 'suspended') ac.resume();
}

function tone(freq, at, dur, gain = 0.18, type = 'sine') {
  if (!ac) return;
  const t = ac.currentTime + at;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(ac.destination);
  o.start(t); o.stop(t + dur + 0.05);
}

const vibrate = p => navigator.vibrate?.(p);

const SOUNDS = {
  message: () => { tone(1319, 0, 0.18); tone(1760, 0.12, 0.28); vibrate([80, 60, 80]); },
  app: () => { tone(988, 0, 0.12, 0.12); vibrate(40); },
  calendar: () => { tone(660, 0, 0.6, 0.14); tone(990, 0.18, 0.8, 0.12); vibrate([150, 80, 150]); },
};

export function play(kind, muted) {
  if (!muted) SOUNDS[kind]?.();
}

// 벨소리: 마림바 같은 짧은 음형을 2.6초마다 반복
export function startRing(muted) {
  stopRing();
  const once = () => {
    if (!muted) [784, 988, 1175, 988].forEach((f, i) => tone(f, i * 0.16, 0.3, 0.16, 'triangle'));
    vibrate([400, 200, 400]);
  };
  once();
  ring = setInterval(once, 2600);
}

export function stopRing() {
  clearInterval(ring); ring = null;
  navigator.vibrate?.(0);
}
