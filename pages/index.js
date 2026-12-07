import Head from 'next/head';
import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { createLedClient, FRAME_BYTES, PANEL_W } from '@/lib/ledClient';
import { connectSocket } from '@/lib/socket';

const VIEWS = ['기본', '1', '2', '메시지', '전화', '앱 알림', '일정'];
const HOST_KEY = 'led-host';
const GW = 32, GH = 64;   // 판넬 장면 해상도 (세로)

// `hostname -I` 출력(IPv4 + IPv6)이나 ws://…:8765를 통째로 붙여넣어도 주소만 골라냄
function cleanHost(value) {
  const raw = value.trim().replace(/^wss?:\/\//, '');
  return raw.match(/\b\d{1,3}(?:\.\d{1,3}){3}\b/)?.[0] ?? raw.split(/\s+/)[0].replace(/:\d+$/, '');
}

export default function Display() {
  const [host, setHost] = useState('');
  const [ledState, setLedState] = useState({ live: false, text: '연결 안 됨' });
  const [clockwise, setClockwise] = useState(true);
  const [bright, setBright] = useState(60);
  const [mobile, setMobile] = useState({ urls: [], qr: '', count: 0, online: false });
  const ledRef = useRef(null);
  const cwRef = useRef(clockwise);
  const brightRef = useRef(bright);
  cwRef.current = clockwise;
  brightRef.current = bright;

  useEffect(() => {
    setHost(localStorage.getItem(HOST_KEY) || '');
    const led = createLedClient({
      onOpen: url => { led.setBrightness(brightRef.current); setLedState({ live: true, text: `연결됨 ${url}` }); },
      onClose: () => setLedState({ live: false, text: '연결 끊김 · 파이 서버 실행 여부, 같은 Wi-Fi, IP를 확인하세요' }),
    });
    ledRef.current = led;

    // 판넬 장면(32×64, 아래 줄부터) → 가로 64×32 LED 프레임으로 회전
    const out = new Uint8Array(FRAME_BYTES);
    let lastSend = 0;
    const ledOut = {
      ready: ms => led.connected && ms - lastSend > 33,
      send: rgba => {
        lastSend = performance.now();
        const cw = cwRef.current;
        for (let r = 0; r < GH; r++) {
          const y = GH - 1 - r;
          for (let x = 0; x < GW; x++) {
            const ox = cw ? GH - 1 - y : y, oy = cw ? x : GW - 1 - x;
            const si = (r * GW + x) * 4, di = (oy * PANEL_W + ox) * 3;
            out[di] = rgba[si]; out[di + 1] = rgba[si + 1]; out[di + 2] = rgba[si + 2];
          }
        }
        led.sendFrame(out);
      },
    };

    const socket = connectSocket('display');
    let win = null, cancelled = false, pending = null;
    import('@/lib/window/engine').then(({ initWindow }) => {
      if (cancelled) return;
      win = initWindow({
        led: ledOut,
        onPick: v => { if (!socket.connected) return false; socket.emit('view', v); return true; },
      });
      if (pending != null) win.setView(pending);
    });
    socket.on('state', s => { if (win) win.setView(s.view); else pending = s.view; });
    socket.on('presence', n => setMobile(m => ({ ...m, count: n.mobile })));
    socket.on('connect', () => setMobile(m => ({ ...m, online: true })));
    socket.on('disconnect', () => setMobile(m => ({ ...m, online: false })));
    socket.on('lan', async urls => {
      const qr = urls[0] ? await QRCode.toDataURL(urls[0], { margin: 1, width: 240, color: { dark: '#000000', light: '#efe9f6' } }) : '';
      setMobile(m => ({ ...m, urls, qr }));
    });

    return () => {
      cancelled = true;
      win?.destroy();
      socket.disconnect();
      led.destroy();
    };
  }, []);

  const connect = () => {
    const led = ledRef.current;
    if (led.active) { led.disconnect(); return; }
    const h = cleanHost(host);
    if (!h) { setLedState({ live: false, text: '파이 IP를 입력하세요' }); return; }
    setHost(h);
    localStorage.setItem(HOST_KEY, h);
    try {
      setLedState({ live: false, text: `연결 중 ${led.connect(h)}…` });
    } catch {
      setLedState({ live: false, text: `잘못된 주소: ${h}` });
    }
  };

  const changeBright = v => { setBright(v); ledRef.current?.setBrightness(v); };

  return (
    <>
      <Head><title>창문 하나 · LED 알림</title></Head>
      <main className="wl">
        <div className="stage">
          <div className="module"><canvas id="c" aria-label="세로형 32×64 LED 판넬" /></div>
          <div>
            <section>
              <div className="row" id="views">
                {VIEWS.map((label, v) => (
                  <button key={v} data-v={v} aria-pressed={v === 0}>{label}</button>
                ))}
              </div>
            </section>
            <section>
              <div className="row"><button id="bSnd" aria-pressed="false">소리 켜기</button></div>
              <div className="ctl" style={{ marginTop: 14 }}>
                <label htmlFor="vol">음량 <output id="oV" /></label>
                <input id="vol" type="range" min="0" max="1" step="0.01" defaultValue="0.6" />
              </div>
            </section>
            <section>
              <div className="ctl">
                <label htmlFor="near">가까운 정도 <output id="oN" /></label>
                <input id="near" type="range" min="0" max="1" step="0.01" defaultValue="0" />
              </div>
              <div className="row" style={{ marginTop: 14 }}><button id="bCam2" aria-pressed="false">카메라 거리 감지 켜기</button></div>
              <div id="camBox" className="cam" hidden>
                <div className="camv"><video id="camV" muted playsInline aria-label="카메라 미리보기" /><canvas id="camO" aria-hidden="true" /></div>
                <dl className="camr"><dt>얼굴 크기</dt><dd id="oRaw">–</dd><dt>거리 값</dt><dd id="oCam">–</dd></dl>
                <div className="ctl">
                  <label htmlFor="farR">먼 기준 (이 크기 이하 = 0%) <output id="oFar" /></label>
                  <input id="farR" type="range" min="0.02" max="0.5" step="0.005" defaultValue="0.10" />
                </div>
                <div className="ctl">
                  <label htmlFor="nearR">가까운 기준 (이 크기 이상 = 100%) <output id="oNearR" /></label>
                  <input id="nearR" type="range" min="0.05" max="0.8" step="0.005" defaultValue="0.32" />
                </div>
                <div className="row"><button id="bSetFar">지금을 먼 기준으로</button><button id="bSetNear">지금을 가까운 기준으로</button></div>
                <p id="camMsg2" className="cmsg" aria-live="polite" />
              </div>
            </section>

            <section className="panel">
              <h2>LED 판넬</h2>
              <div className="row">
                <input className="field" value={host} onChange={e => setHost(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && connect()}
                  placeholder="파이 IP (예: 192.168.0.23)" aria-label="라즈베리 파이 IP" />
                <button className={ledState.live ? 'live' : ''} onClick={connect}>{ledState.live ? '연결 끊기' : '연결'}</button>
                <button onClick={() => setClockwise(c => !c)}>회전 {clockwise ? '시계' : '반시계'} 90°</button>
              </div>
              <div className="ctl" style={{ marginTop: 14 }}>
                <label htmlFor="ledB">LED 밝기 <output>{bright}%</output></label>
                <input id="ledB" type="range" min="10" max="100" step="1" value={bright} onChange={e => changeBright(+e.target.value)} />
              </div>
              <p className={`cmsg${ledState.live ? ' ok' : ''}`} aria-live="polite">{ledState.text}</p>
            </section>

            <section className="panel">
              <h2>모바일 연결</h2>
              <div className="mob">
                {mobile.qr && <img src={mobile.qr} alt="모바일 접속 QR 코드" width={120} height={120} />}
                <div>
                  <p className="cmsg">같은 Wi-Fi의 휴대폰으로 QR을 찍거나 주소를 여세요.</p>
                  {mobile.urls.map(u => <p key={u} className="url">{u}</p>)}
                  <p className={`cmsg${mobile.count ? ' ok' : ''}`}>
                    {mobile.online ? `모바일 ${mobile.count}대 연결됨` : '소켓 서버 연결 중…'}
                  </p>
                </div>
              </div>
            </section>

            <div hidden>
              <p id="st" /><p id="stSub" />
              <input id="bright" type="range" min="0.3" max="1.4" step="0.01" defaultValue="1" /><output id="oB" />
              <button id="bNear" /><button id="bCam" /><p id="camMsg" />
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
