import { io } from 'socket.io-client';

// role: 'display' | 'mobile'. 서버는 같은 주소(페이지를 연 그 서버)
export const connectSocket = role => io({ query: { role } });
