import Head from 'next/head';
import { useEffect, useRef, useState } from 'react';
import { connectSocket } from '@/lib/socket';
import { unlock, play, startRing, stopRing } from '@/lib/mobile/alerts';

// 판넬 장면 번호와 맞춤: 3 메시지 · 4 전화 · 5 앱 알림 · 6 일정 (0 = 평소)
const SITUATIONS = [
  { v: 3, label: '메시지', icon: 'msg' },
  { v: 4, label: '전화', icon: 'call' },
  { v: 5, label: '앱 알림', icon: 'apps' },
  { v: 6, label: '일정', icon: 'cal' },
  { v: 0, label: '평소로', icon: 'clear' },
];
// 판넬의 앱 알림 순서·간격(2초)과 같게
const APPS = [
  { name: '인스타그램', key: 'insta', text: 'soo.youn님이 회원님의 게시물을 좋아합니다.' },
  { name: '페이스북', key: 'fb', text: '새로운 친구 요청이 1건 있습니다.' },
  { name: '크롬', key: 'chrome', text: '다운로드 완료 · window_led.html' },
  { name: '네이버', key: 'naver', text: '오늘 날씨: 맑음, 최고 12° 최저 3°' },
];
const APP_SW = 2000;
// 판넬의 일정 압축(20초 = 1시간, 17초에 정각)과 같게
const CAL_LEN = 20, CAL_KIND = ['외출', '점심 식사'];
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const p2 = n => String(n).padStart(2, '0');
const h12 = h => h % 12 || 12;

function Icon({ name }) {
  const s = { width: 22, height: 22, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };
  if (name === 'msg') return <svg viewBox="0 0 24 24" {...s}><path d="M4 5h16v11H9l-5 4z" /></svg>;
  if (name === 'call') return <svg viewBox="0 0 24 24" {...s}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg>;
  if (name === 'apps') return <svg viewBox="0 0 24 24" {...s}><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></svg>;
  if (name === 'cal') return <svg viewBox="0 0 24 24" {...s}><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></svg>;
  return <svg viewBox="0 0 24 24" {...s}><path d="M6 6l12 12M18 6L6 18" /></svg>;
}

function StatusBar({ now }) {
  return (
    <div className="ph-status">
      <span>{h12(now.getHours())}:{p2(now.getMinutes())}</span>
      <span className="ph-sys" aria-hidden="true">
        <svg viewBox="0 0 18 12" width="18" height="12"><rect x="0" y="8" width="3" height="4" rx="1" /><rect x="5" y="5" width="3" height="7" rx="1" /><rect x="10" y="2.5" width="3" height="9.5" rx="1" /><rect x="15" y="0" width="3" height="12" rx="1" /></svg>
        <svg viewBox="0 0 16 12" width="16" height="12"><path d="M8 11.5l2.2-2.6a3.2 3.2 0 0 0-4.4 0zM3.2 6.4a7 7 0 0 1 9.6 0l1.5-1.8a9.4 9.4 0 0 0-12.6 0zM.4 3.1a11.2 11.2 0 0 1 15.2 0L16 2.6A12 12 0 0 0 0 2.6z" /></svg>
        <span className="ph-bat"><i /></span>
      </span>
    </div>
  );
}

function Notif({ app, appKey, time, title, body, onClick }) {
  return (
    <button className="nt" onClick={onClick}>
      <span className={`nt-ic ic-${appKey}`} aria-hidden="true" />
      <span className="nt-tx">
        <span className="nt-hd"><b>{app}</b><em>{time}</em></span>
        {title && <span className="nt-ti">{title}</span>}
        <span className="nt-bd">{body}</span>
      </span>
    </button>
  );
}

export default function Mobile() {
  const [view, setView] = useState(0);
  const [since, setSince] = useState(0);
  const [link, setLink] = useState({ online: false, displays: 0 });
  const [call, setCall] = useState(null);           // null | { phase: 'ringing' | 'active', start }
  const [muted, setMuted] = useState(false);
  const [sheet, setSheet] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const socketRef = useRef(null);
  const viewRef = useRef(0);
  const callRef = useRef(call);
  const mutedRef = useRef(muted);
  const firstState = useRef(true);
  const appCount = useRef(0);
  callRef.current = call;
  mutedRef.current = muted;

  useEffect(() => {
    const socket = connectSocket('mobile');
    socketRef.current = socket;
    socket.on('connect', () => setLink(l => ({ ...l, online: true })));
    socket.on('disconnect', () => setLink(l => ({ ...l, online: false })));
    socket.on('presence', n => setLink(l => ({ ...l, displays: n.display })));
    socket.on('state', s => applyView(s.view));
    const tick = setInterval(() => setNow(new Date()), 250);
    const onTouch = () => unlock();
    window.addEventListener('pointerdown', onTouch);
    return () => { socket.disconnect(); clearInterval(tick); stopRing(); window.removeEventListener('pointerdown', onTouch); };
  }, []);

  // 장면이 바뀌면 휴대폰 화면·소리도 그 상황으로 (처음 접속 때 받은 상태는 조용히 반영)
  function applyView(v) {
    const quiet = firstState.current;
    firstState.current = false;
    if (v === viewRef.current && !quiet) return;
    viewRef.current = v;
    setView(v);
    setSince(Date.now());
    appCount.current = 0;
    if (v !== 4 && callRef.current?.phase === 'ringing') { stopRing(); setCall(null); }
    if (v === 4 && callRef.current?.phase !== 'active') { setCall({ phase: 'ringing' }); if (!quiet) startRing(mutedRef.current); }
    if (!quiet && v === 3) play('message', mutedRef.current);
    if (!quiet && v === 6) play('calendar', mutedRef.current);
  }

  const send = v => {
    unlock();
    const s = socketRef.current;
    if (s?.connected) s.emit('view', v);
    else applyView(v);
  };

  const answer = () => {
    stopRing();
    callRef.current = { phase: 'active', start: Date.now() };
    setCall(callRef.current);
    send(0);
  };
  const decline = () => { stopRing(); callRef.current = null; setCall(null); send(0); };
  const hangUp = () => setCall(null);

  const elapsed = Math.max(0, now.getTime() - since);

  // 앱 알림: 2초마다 하나씩 쌓임 (최신이 위, 최대 6개)
  const appN = view === 5 ? Math.floor(elapsed / APP_SW) + 1 : 0;
  useEffect(() => {
    if (appN > appCount.current) { if (appCount.current > 0 || appN === 1) play('app', muted); appCount.current = appN; }
  }, [appN, muted]);
  const appList = Array.from({ length: appN }, (_, i) => ({ ...APPS[i % APPS.length], i })).reverse().slice(0, 6);

  // 일정: 20초가 1시간. 17초에 정각
  const lt = elapsed / 1000, cx = lt % CAL_LEN;
  const minutes = Math.round(60 * (1 - Math.min(1, cx / 17)));
  const evtH = (new Date(since || now).getHours() + 1) % 24;
  const calKind = CAL_KIND[Math.floor(lt / CAL_LEN) % CAL_KIND.length];
  const calBody = `${evtH < 12 ? '오전' : '오후'} ${h12(evtH)}:00 · ${cx < 17.2 ? `${minutes}분 후` : '지금 시작'}`;

  const callSec = call?.phase === 'active' ? Math.floor((now.getTime() - call.start) / 1000) : 0;
  const linkText = !link.online ? '서버 연결 중…' : link.displays ? '창(디스플레이) 연결됨' : '창 화면이 열려 있지 않아요';

  return (
    <>
      <Head>
        <title>창문 하나 · 휴대폰</title>
        <meta name="theme-color" content="#000000" />
      </Head>
      <div className={`mwrap${sheet ? ' sheet' : ''}`}>
        <div className={`ph${call ? ' in-call' : ''}`}>
          <div className="ph-wall" aria-hidden="true" />
          <StatusBar now={now} />
          <div className="ph-lock">
            <svg className="ph-lockic" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" strokeWidth="2" /></svg>
            <p className="ph-date">{now.getMonth() + 1}월 {now.getDate()}일 {DAYS[now.getDay()]}요일</p>
            <p className="ph-time">{h12(now.getHours())}:{p2(now.getMinutes())}</p>
          </div>

          <div className="ph-notifs" aria-live="polite">
            {view === 3 && (
              <Notif app="메시지" appKey="msg" time="지금" title="엄마" body="오늘 저녁 집에서 먹을 거니? 늦으면 연락 줘." onClick={() => send(0)} />
            )}
            {view === 6 && (
              <Notif app="캘린더" appKey="cal" time="지금" title={calKind} body={calBody} onClick={() => send(0)} />
            )}
            {view === 5 && (
              <>
                <button className="nt-clear" onClick={() => send(0)}>알림 {appN}개 모두 지우기</button>
                {appList.map((a, k) => (
                  <Notif key={a.i} app={a.name} appKey={a.key} time={k === 0 ? '지금' : `${(appN - 1 - a.i) * 2}초 전`} body={a.text} onClick={() => send(0)} />
                ))}
              </>
            )}
          </div>

          <div className="ph-bottom" aria-hidden="true">
            <span className="ph-round"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M9 2h6v5l-2 4v11h-2V11L9 7z" /></svg></span>
            <span className="ph-round"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.4" fill="#000" /></svg></span>
          </div>
          <div className="ph-home" aria-hidden="true" />

          {call && (
            <div className={`call ${call.phase}`}>
              <div className="call-who">
                <p className="call-sub">{call.phase === 'ringing' ? '휴대전화' : `${p2(Math.floor(callSec / 60))}:${p2(callSec % 60)}`}</p>
                <p className="call-name">엄마</p>
              </div>
              {call.phase === 'ringing' ? (
                <div className="call-btns">
                  <button className="cb cb-no" onClick={decline} aria-label="거절"><Icon name="call" /></button>
                  <button className="cb cb-yes" onClick={answer} aria-label="응답"><Icon name="call" /></button>
                </div>
              ) : (
                <div className="call-btns one">
                  <button className="cb cb-no" onClick={hangUp} aria-label="통화 종료"><Icon name="call" /></button>
                </div>
              )}
            </div>
          )}
        </div>

        <aside className={`sim${sheet ? ' open' : ''}`}>
          <button className="sim-handle" onClick={() => setSheet(o => !o)} aria-expanded={sheet}>
            <span className={`dot${link.online && link.displays ? ' ok' : ''}`} />{linkText}
            <span className="sim-caret">{sheet ? '▾' : '▴'}</span>
          </button>
          {sheet && (
            <div className="sim-body">
              <p className="sim-title">상황을 골라 창에 알림을 보내 보세요</p>
              <div className="sim-grid">
                {SITUATIONS.map(s => (
                  <button key={s.v} aria-pressed={view === s.v} onClick={() => send(s.v)}>
                    <Icon name={s.icon} /><span>{s.label}</span>
                  </button>
                ))}
              </div>
              <label className="sim-mute">
                <input type="checkbox" checked={muted} onChange={e => setMuted(e.target.checked)} /> 무음 (진동만)
              </label>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
