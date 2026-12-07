// Next.js + Socket.IO 한 서버
// - 디스플레이(/): 판넬을 그리고 라즈베리 파이로 프레임을 보냄
// - 모바일(/mobile): 알림 상황을 고르면 모두에게 장면(view)이 전달됨
// 같은 Wi-Fi의 휴대폰이 접속할 수 있도록 0.0.0.0에서 연다
const { createServer } = require('http');
const os = require('os');
const next = require('next');
const { Server } = require('socket.io');

const port = parseInt(process.env.PORT || '3000', 10);
const dev = !process.argv.includes('--prod');
const httpServer = createServer();
const app = next({ dev, httpServer, port });
const handle = app.getRequestHandler();

const VIEWS = 7;   // 0 기본 · 1 · 2 · 3 메시지 · 4 전화 · 5 앱 알림 · 6 일정
const state = { view: 0, at: Date.now() };

function lanUrls() {
  return Object.values(os.networkInterfaces()).flat()
    .filter(a => a && a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'))
    .map(a => `http://${a.address}:${port}/mobile`);
}

app.prepare().then(() => {
  // Socket.IO가 기존 request 리스너를 감싸 /socket.io만 가로채므로 Next 핸들러를 먼저 등록
  httpServer.on('request', (req, res) => handle(req, res));
  // destroyUpgrade: false → Next 개발 서버의 HMR 웹소켓 업그레이드를 끊지 않음
  const io = new Server(httpServer, { destroyUpgrade: false });

  const presence = () => {
    const n = { display: 0, mobile: 0 };
    for (const s of io.of('/').sockets.values()) n[s.data.role]++;
    io.emit('presence', n);
  };

  io.on('connection', socket => {
    socket.data.role = socket.handshake.query.role === 'display' ? 'display' : 'mobile';
    socket.emit('state', state);
    if (socket.data.role === 'display') socket.emit('lan', lanUrls());
    presence();

    socket.on('view', v => {
      if (!Number.isInteger(v) || v < 0 || v >= VIEWS) return;
      state.view = v; state.at = Date.now();
      io.emit('state', state);
    });
    socket.on('disconnect', presence);
  });

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`> Display  http://localhost:${port}`);
    lanUrls().forEach(u => console.log(`> Mobile   ${u}`));
  });
});
