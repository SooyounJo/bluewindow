// 판넬 장면 셰이더 (32×64 한 칸 = LED 한 픽셀)
export const FS = `precision highp float;
uniform vec2  u_res;
uniform float u_time;   // 초
// 모든 장면은 같은 빛 덩어리 하나. 장면마다 아래 값만 다르고, 전환은 이 값들이 연속으로 변하는 것
uniform vec2  u_c;      // 덩어리 중심
uniform vec2  u_hs;     // 반 크기
uniform float u_r;      // 모서리 둥글기
uniform float u_skew;   // 위로 갈수록 옆으로 기욺 (열린 하늘의 왼쪽 비탈)
uniform float u_tilt;   // 오른쪽으로 갈수록 바닥이 들림 (불꽃 곡선)
uniform float u_rad;    // 색 띠 방향 0 = 위→아래, 1 = 가운데→바깥
uniform vec2  u_vy;     // 직선 색 띠의 시작·끝 위치
uniform vec2  u_dir;    // 직선 색 띠 방향 (0,1) = 위→아래
uniform vec3  u_st[5];  // 안쪽 색 띠 5단
uniform vec3  u_rim;    // 안쪽 테두리 색
uniform float u_rw;     // 안쪽 테두리 폭
uniform vec3  u_rim2;   // 바깥 번짐 색
uniform vec3  u_out;    // 바깥 색
uniform float u_bg;     // 알림 창 뒤 배경색 세기
uniform vec3  u_bgc[3]; // 배경 그라데이션 3색 (위 → 아래)
uniform float u_soft;   // 경계 번짐
uniform float u_wave;   // 일렁임 세기
uniform float u_ps;     // 리듬에 따라 부푸는 정도
uniform float u_clk;    // 시간 표시 세기
uniform float u_pulse;  // 알림 리듬 (0~1)
uniform float u_near;   // 사람이 다가온 정도 (0~1)
uniform float u_app;    // 앱 알림 세기 (0~1)
uniform float u_appT;   // 앱 알림 흐름 진행 (0~1: 위에서 짙어졌다가 양옆으로 흘러내림)
uniform float u_appN;   // 쌓인 앱 알림 수
uniform float u_cal;    // 일정: 아래 지평선 띠 세기 (0~1)
uniform float u_evt;    // 일정 시각 (시간 단위)
uniform float u_evtA;   // 일정 정보 표시 세기
uniform float u_info;   // 가까이 왔을 때 잠금 화면 정보 세기
uniform float u_ck;     // 일정 종류 (정보 글자용)
uniform float u_heat;   // 일정이 가까운 정도 (0~1): 걸음 속도
uniform vec3  u_tc1;    // 글자 색 (그 장면의 강조색)
uniform vec3  u_tc2;    // 글자 색 (그 장면의 밝은 바탕색)
uniform float u_shd;    // 시계 뒤 그림자 세기
uniform float u_blr;    // 배경 전환 중 글자 흐림 (0~1)
uniform float u_scn;    // 기본 장면 1(0) ↔ 2(1)
uniform sampler2D u_ctex; // 큰 시계 글자 텍스처
uniform float u_clock;  // 시각 (시간 단위)
uniform float u_bright;

float sq(float x){ return x * x; }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
vec3 ramp(float t, vec3 a, vec3 b, float t0, float t1){ return mix(a, b, smoothstep(t0, t1, t)); }

// 7세그먼트 숫자 (흐린 획)
float digitCode(float n){
  if (n < 0.5) return 126.0; if (n < 1.5) return 48.0; if (n < 2.5) return 109.0; if (n < 3.5) return 121.0;
  if (n < 4.5) return 51.0;  if (n < 5.5) return 91.0; if (n < 6.5) return 95.0;  if (n < 7.5) return 112.0;
  if (n < 8.5) return 127.0; return 123.0; }
float bit(float c, float k){ return mod(floor(c / exp2(k)), 2.0); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
float seg(vec2 p, vec2 a, vec2 b, float bl){ float d = sdSeg(p, a, b); return exp(-d * d / (bl * bl)); }
float digit(vec2 P, vec2 o, vec2 s, float n, float bl){
  float c = digitCode(n); vec2 p = P - o; float w = s.x, h = s.y, m = 0.0;
  if (n > 0.5 && n < 1.5) p.x += w;
  m = max(m, bit(c, 6.0) * seg(p, vec2(-w, -h), vec2(w, -h), bl));
  m = max(m, bit(c, 5.0) * seg(p, vec2(w, -h), vec2(w, 0.0), bl));
  m = max(m, bit(c, 4.0) * seg(p, vec2(w, 0.0), vec2(w, h), bl));
  m = max(m, bit(c, 3.0) * seg(p, vec2(-w, h), vec2(w, h), bl));
  m = max(m, bit(c, 2.0) * seg(p, vec2(-w, 0.0), vec2(-w, h), bl));
  m = max(m, bit(c, 1.0) * seg(p, vec2(-w, -h), vec2(-w, 0.0), bl));
  m = max(m, bit(c, 0.0) * seg(p, vec2(-w, 0.0), vec2(w, 0.0), bl));
  return m; }
float num2(vec2 P, vec2 c, float v, vec2 s, float bl){
  return max(digit(P, c - vec2(s.x * 1.5, 0.0), s, floor(v / 10.0), bl), digit(P, c + vec2(s.x * 1.5, 0.0), s, mod(v, 10.0), bl)); }

// 3×5 도트 숫자: LED 한 칸 = 한 픽셀이라 작아도 또렷함
float fontCode(float n){
  if (n < 0.5) return 31599.0; if (n < 1.5) return 11415.0; if (n < 2.5) return 29671.0; if (n < 3.5) return 29647.0; if (n < 4.5) return 23497.0;
  if (n < 5.5) return 31183.0; if (n < 6.5) return 31215.0; if (n < 7.5) return 29257.0; if (n < 8.5) return 31727.0; return 31695.0; }
float pix(vec2 L, vec2 o, float n){
  vec2 q = L - o;
  if (q.x < 0.0 || q.y < 0.0 || q.x > 2.0 || q.y > 4.0) return 0.0;
  return mod(floor(fontCode(n) / exp2(14.0 - (q.y * 3.0 + q.x))), 2.0); }
float clock2(vec2 L, float top, float a, float b){
  float m = 0.0;
  m = max(m, pix(L, vec2(12.0, top), floor(a / 10.0))); m = max(m, pix(L, vec2(16.0, top), mod(a, 10.0)));
  m = max(m, pix(L, vec2(12.0, top + 7.0), floor(b / 10.0))); m = max(m, pix(L, vec2(16.0, top + 7.0), mod(b, 10.0)));
  return m; }
float clockL(vec2 L, float top, float a, float b){   // 왼쪽 정렬 시각 (왼쪽 여백 3칸)
  float m = 0.0;
  m = max(m, pix(L, vec2(3.0, top), floor(a / 10.0))); m = max(m, pix(L, vec2(7.0, top), mod(a, 10.0)));
  m = max(m, pix(L, vec2(3.0, top + 7.0), floor(b / 10.0))); m = max(m, pix(L, vec2(7.0, top + 7.0), mod(b, 10.0)));
  return m; }
float clockGlow(vec2 L, float top, float a, float b){
  float m = 0.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) m = max(m, clock2(L + vec2(float(i), float(j)), top, a, b));
  return m; }

// 글자: 0~9 숫자, 10 ':' 11 '.' 12 ' ' 13~38 A~Z (모두 3×5)
float glyphCode(float n){
  if (n < 9.5) return fontCode(n);
  if (n < 10.5) return 1040.0;
  if (n < 11.5) return 2.0;
  if (n < 12.5) return 0.0;
  if (n < 13.5) return 11245.0;
  if (n < 14.5) return 27566.0;
  if (n < 15.5) return 14627.0;
  if (n < 16.5) return 27502.0;
  if (n < 17.5) return 31143.0;
  if (n < 18.5) return 31140.0;
  if (n < 19.5) return 14699.0;
  if (n < 20.5) return 23533.0;
  if (n < 21.5) return 29847.0;
  if (n < 22.5) return 4714.0;
  if (n < 23.5) return 23469.0;
  if (n < 24.5) return 18727.0;
  if (n < 25.5) return 24557.0;
  if (n < 26.5) return 27501.0;
  if (n < 27.5) return 11114.0;
  if (n < 28.5) return 27556.0;
  if (n < 29.5) return 11123.0;
  if (n < 30.5) return 27565.0;
  if (n < 31.5) return 14478.0;
  if (n < 32.5) return 29842.0;
  if (n < 33.5) return 23407.0;
  if (n < 34.5) return 23402.0;
  if (n < 35.5) return 23549.0;
  if (n < 36.5) return 23213.0;
  if (n < 37.5) return 23186.0;
  if (n < 38.5) return 29351.0;
  return 0.0;
}
float gpix(vec2 L, vec2 o, float n){
  vec2 q = L - o;
  if (q.x < 0.0 || q.y < 0.0 || q.x > 2.0 || q.y > 4.0) return 0.0;
  return mod(floor(glyphCode(n) / exp2(14.0 - (q.y * 3.0 + q.x))), 2.0); }
uniform float u_txt[24];
uniform float u_len[3];
float textLine(vec2 L, float top, int li){
  float m = 0.0, len = li == 0 ? u_len[0] : li == 1 ? u_len[1] : u_len[2];
  float x0 = 3.0;   // 알림 내용은 왼쪽 정렬 (왼쪽 여백 3칸)
  for (int k = 0; k < 8; k++){
    if (float(k) >= len) break;
    float ch = li == 0 ? u_txt[k] : li == 1 ? u_txt[8 + k] : u_txt[16 + k];
    m = max(m, gpix(L, vec2(x0 + float(k) * 4.0, top), ch));
  }
  return m; }
float bigClock(vec2 L, float top, float a, float b){
  float m = 0.0;
  vec2 Q1 = floor((L - vec2(9.0, top)) / 2.0), Q2 = floor((L - vec2(17.0, top)) / 2.0);
  vec2 Q3 = floor((L - vec2(9.0, top + 12.0)) / 2.0), Q4 = floor((L - vec2(17.0, top + 12.0)) / 2.0);
  m = max(m, pix(Q1, vec2(0.0), floor(a / 10.0))); m = max(m, pix(Q2, vec2(0.0), mod(a, 10.0)));
  m = max(m, pix(Q3, vec2(0.0), floor(b / 10.0))); m = max(m, pix(Q4, vec2(0.0), mod(b, 10.0)));
  return m; }

// 걷는 사람 (q: 아이콘 좌표, y 아래가 +, 오른쪽을 향함 / ph: 걸음 위상 / bw: 흐림)
// 머리·몸통·팔·다리를 굵기가 다른 캡슐로 만들고 한 덩어리 거리장으로 합쳐 깔끔한 실루엣을 만든 뒤 흐림
vec2 dirA(float a){ return vec2(sin(a), cos(a)); }            // 아래 방향 기준 각도 (양수 = 앞쪽)
float cap(vec2 q, vec2 a, vec2 b, float r){ return sdSeg(q, a, b) - r; }
float walker(vec2 q, float ph, float bw){
  float bob = 0.005 * abs(cos(ph));
  vec2 hip = vec2(0.0, -0.02 - bob), sh = vec2(0.008, -0.098 - bob), head = vec2(0.014, -0.13 - bob);
  float d = length(q - head) - 0.021;                          // 머리
  d = min(d, cap(q, vec2(0.006, -0.112 - bob), sh, 0.008));    // 목
  d = min(d, cap(q, sh, hip, 0.019));                          // 몸통
  for (int i = 0; i < 2; i++){
    float p = ph + float(i) * 3.14159;
    float th = 0.42 * sin(p);                                  // 허벅지
    float kn = 0.75 * max(0.0, sin(p - 1.4));                  // 무릎 굽힘 (다리를 뒤로 보낼 때)
    vec2 knee = hip + dirA(th) * 0.058, ankle = knee + dirA(th - kn) * 0.056;
    vec2 toe = ankle + vec2(0.018, 0.002);
    float back = i == 0 ? 0.0 : 0.002;                         // 뒤쪽 다리는 아주 살짝 가늘게
    d = min(d, cap(q, hip, knee, 0.012 - back));
    d = min(d, cap(q, knee, ankle, 0.010 - back));
    d = min(d, cap(q, ankle, toe, 0.007));
    float ar = -0.38 * sin(p);                                 // 팔은 다리와 반대로
    vec2 el = sh + vec2(0.0, 0.004) + dirA(ar) * 0.042, hand = el + dirA(ar + 0.35) * 0.038;
    d = min(d, cap(q, sh + vec2(0.0, 0.004), el, 0.008 - back));
    d = min(d, cap(q, el, hand, 0.007 - back));
  }
  return smoothstep(bw, -bw * 0.6, d);
}
// 김이 오르는 밥그릇
float bowlIcon(vec2 b, float t, float bw){
  float bowl = smoothstep(bw, -bw * 0.3, length(b * vec2(1.0, 1.5)) - 0.085) * smoothstep(-0.005, 0.02, b.y);
  float rice = smoothstep(bw, -bw * 0.3, length(b * vec2(1.0, 2.4)) - 0.07) * smoothstep(0.012, -0.012, b.y) * 0.8;
  float steam = 0.0;
  for (int i = 0; i < 3; i++){ float fi = float(i) - 1.0, f = fract(t * 0.15 + float(i) * 0.33);
    float yy = -0.03 - f * 0.09, xx = b.x - fi * 0.04 - 0.012 * sin(b.y * 40.0 + t * 0.8);
    steam = max(steam, exp(-sq(xx / (0.012 + bw))) * exp(-sq((b.y - yy) / 0.035)) * (1.0 - f)); }
  return max(max(bowl, rice), steam * 0.8); }

// 큰 블러 숫자: 굵은 7획을 거리장으로 합친 뒤 넓게 흐림 (s = 반 너비·반 높이, th = 획 굵기, bl = 흐림)
float bigDigit(vec2 P, vec2 o, vec2 s, float n, float th, float bl){
  float c = digitCode(n); vec2 p = P - o; float w = s.x, h = s.y, d = 1e3;
  if (n > 0.5 && n < 1.5) p.x += w * 0.5;
  if (bit(c, 6.0) > 0.5) d = min(d, sdSeg(p, vec2(-w, -h), vec2(w, -h)));
  if (bit(c, 5.0) > 0.5) d = min(d, sdSeg(p, vec2(w, -h), vec2(w, 0.0)));
  if (bit(c, 4.0) > 0.5) d = min(d, sdSeg(p, vec2(w, 0.0), vec2(w, h)));
  if (bit(c, 3.0) > 0.5) d = min(d, sdSeg(p, vec2(-w, h), vec2(w, h)));
  if (bit(c, 2.0) > 0.5) d = min(d, sdSeg(p, vec2(-w, 0.0), vec2(-w, h)));
  if (bit(c, 1.0) > 0.5) d = min(d, sdSeg(p, vec2(-w, -h), vec2(-w, 0.0)));
  if (bit(c, 0.0) > 0.5) d = min(d, sdSeg(p, vec2(-w, 0.0), vec2(w, 0.0)));
  return smoothstep(th + bl, th - bl * 0.5, d); }

// 일렁임: 두 겹 노이즈 + 세로로 흐르는 물결로 좌표 자체를 계속 흔듦
vec2 wave(vec2 uv, float t, float amt){
  vec2 w1 = vec2(vn(uv * vec2(1.6, 1.2) + vec2(t * 0.22, -t * 0.17)), vn(uv * vec2(1.6, 1.2) + vec2(4.0 - t * 0.19, t * 0.21))) - 0.5;
  vec2 w2 = vec2(vn(uv * 3.0 + w1 * 2.0 + vec2(-t * 0.13, t * 0.27) + 9.0), vn(uv * 3.0 + w1 * 2.0 + vec2(t * 0.15, -t * 0.12) + 2.0)) - 0.5;
  // 큰 너울: 화면 전체가 크고 느리게 출렁임 (꼼지락이 아닌 큰 일렁임)
  vec2 w0 = vec2(vn(uv * vec2(0.7, 0.55) + vec2(t * 0.06, -t * 0.045) + 3.0), vn(uv * vec2(0.7, 0.55) + vec2(-t * 0.05, t * 0.055) + 7.0)) - 0.5;
  vec2 o = (w0 * 0.30 + w1 * 0.10 + w2 * 0.025) * amt;
  o.x += 0.06 * amt * sin(uv.y * 2.6 - t * 0.45 + w0.y * 2.0);
  o.y += 0.05 * amt * sin(uv.x * 2.2 + t * 0.35 + w0.x * 2.0);
  return uv + o;
}
vec3 stops(float s){
  s = clamp(s, 0.0, 1.0) * 4.0;
  vec3 c = mix(u_st[0], u_st[1], smoothstep(0.0, 1.0, s));
  c = mix(c, u_st[2], smoothstep(1.0, 2.0, s));
  c = mix(c, u_st[3], smoothstep(2.0, 3.0, s));
  return mix(c, u_st[4], smoothstep(3.0, 4.0, s));
}

vec3 pattern(vec2 uv){                          // uv: 0~1, 위 = 0
  vec2 P = vec2(uv.x * 0.5, uv.y);
  float t = u_time;
  vec2 uo = wave(uv, t, u_wave);
  uo.y += 0.30 * smoothstep(0.0, 1.0, u_info);   // 가까워지면 기존 일렁이는 장면이 위로 올라감
  vec2 Po = vec2(uo.x * 0.5, uo.y);

  // 빛 덩어리 하나
  vec2 q = Po - u_c;
  q.x += u_skew * (1.0 - Po.y);
  q.y += u_tilt * (Po.x - u_c.x);
  q /= 1.0 + u_ps * u_pulse;
  float d = sdBox(q, u_hs, u_r);
  float sv = (dot(Po, u_dir) - u_vy.x) / max(u_vy.y - u_vy.x, 0.01);
  float sr = 1.0 + d / max(min(u_hs.x, u_hs.y), 0.05);
  float sIn = mix(sv, sr, u_rad) + 0.06 * (vn(Po * 3.0 + t * 0.15) - 0.5) - 0.06 * u_pulse * (1.0 - u_rad);
  vec3 inside = stops(sIn);
  inside = mix(inside, u_rim, smoothstep(-u_rw, 0.0, d));
  vec3 outer = mix(u_rim2, u_out, smoothstep(0.0, u_soft * 1.6, d));
  // 알림 창 뒤 배경: 그 장면 색의 흐린 그라데이션이 천천히 일렁임. 창 가까이는 살짝 어둡게 해 창이 떠 보이게
  if (u_bg > 0.001){
    float by = uv.y + 0.35 * (vn(uv * vec2(0.9, 0.6) + vec2(t * 0.025, -t * 0.02)) - 0.5) + 0.12 * sin(uv.x * 2.0 + t * 0.08);   // 크고 느린 잔상 같은 흐름
    vec3 bgc = mix(u_bgc[0], u_bgc[1], smoothstep(0.0, 0.55, by));
    bgc = mix(bgc, u_bgc[2], smoothstep(0.45, 1.0, by));
    bgc *= 0.38 * (1.0 - 0.45 * exp(-max(d, 0.0) / 0.12));
    outer = mix(outer, bgc, u_bg * smoothstep(0.0, u_soft * 1.2, d));
  }
  vec3 c = mix(inside, outer, smoothstep(-u_soft * 0.2, u_soft * 0.5, d));
  c *= 1.0 + 0.1 * u_pulse * step(0.01, u_ps);
  // 사람이 다가옴: 덩어리 가운데에서 따뜻한 빛이 확 번지고, 화면 전체 톤이 따뜻해짐
  if (u_near > 0.001){
    vec2 bc = u_c + vec2(0.0, clamp(0.5 - u_c.y, -0.25, 0.25));
    float R = 0.10 + 0.24 * u_near;
    vec2 bd = (P - bc) * vec2(1.0, 0.75);
    float bloom = exp(-dot(bd, bd) / (R * R)) * (0.8 + 0.2 * vn(P * 5.0 + t * 0.4));
    vec3 bcol = mix(vec3(1.0, 0.38, 0.10), vec3(1.0, 0.88, 0.62), smoothstep(0.35, 0.95, bloom));   // 가운데 크림 → 바깥 주황
    c = 1.0 - (1.0 - c) * (1.0 - clamp(bcol * bloom * 0.9 * u_near, 0.0, 1.0));
    c *= mix(vec3(1.0), vec3(1.12, 0.93, 0.74), u_near * 0.6);
  }

  // 일정: 1시간 전부터 아래쪽에 지평선 같은 따뜻한 띠가 옅게 차오름
  if (u_cal > 0.001 && u_evtA < 0.001){
    float hz = (1.0 - Po.y) - 0.02 * sin(Po.x * 14.0 + t * 0.6);
    float lvl = 0.03 + 0.22 * u_cal;                                       // 지평선이 시간이 갈수록 올라옴
    float band = exp(-max(hz - lvl, 0.0) / 0.05) * smoothstep(-0.02, 0.0, lvl - hz + 0.02);
    float line = exp(-sq((hz - lvl) / 0.018));
    vec3 hc = vec3(1.0, 0.86, 0.62);
    c = 1.0 - (1.0 - c) * (1.0 - clamp(hc * (band * 0.45 + line * 0.9) * min(u_cal * 2.0, 1.0), 0.0, 1.0));
  }

  // 외곽: 판넬 가장자리로 빛이 스며드는 듯한 흐릿하고 밝은 테두리
  float ed = min(min(P.x, 0.5 - P.x), min(P.y, 1.0 - P.y));
  float flow = vn(vec2((P.x + P.y) * 6.0 - t * 0.35, t * 0.12)) * 0.7 + vn(P * 9.0 + t * 0.2) * 0.3;
  float rim = exp(-ed / (0.028 + 0.024 * flow)) * (0.45 + 0.55 * flow);      // 안쪽까지 더 깊이 스며듦
  // 테두리 색: 그 자리 바탕색을 채도 높여 진하게 (흰빛은 조금만)
  float lum = dot(c, vec3(0.3, 0.59, 0.11));
  vec3 sat = clamp(vec3(lum) + (c - vec3(lum)) * 2.2, 0.0, 1.0);
  vec3 rimC = mix(sat * 1.2 + 0.05, u_rim * 1.35 + 0.05, 0.6);           // 그 장면의 테두리 강조색(1·2번은 주황)이 바탕색과 섞여 또렷하게
  c = 1.0 - (1.0 - c) * (1.0 - clamp(rimC * rim * 0.55, 0.0, 1.0));

  // 앱 알림: 배너 자리(위 테두리)가 먼저 짙어지고, 그 빛이 양옆 테두리를 타고 흘러내리며 사라짐. 쌓일수록 두꺼워짐
  if (u_app > 0.001){
    float a = u_appT, th = 0.022 + 0.008 * min(u_appN, 6.0);
    float top = exp(-P.y / (th * 1.6)) * smoothstep(0.0, 0.12, a) * (1.0 - smoothstep(0.35, 0.7, a));
    float side = exp(-min(P.x, 0.5 - P.x) / th);
    float head = mix(-0.1, 1.15, smoothstep(0.15, 0.95, a));               // 흘러내리는 빛의 머리
    float trail = smoothstep(head + 0.06, head - 0.02, P.y) * exp(-max(head - P.y, 0.0) * 3.0) * (1.0 - smoothstep(0.85, 1.0, a));
    float g = (top + side * trail) * (0.75 + 0.25 * flow) * u_app;
    c = 1.0 - (1.0 - c) * (1.0 - clamp(vec3(1.0, 0.96, 0.92) * g * 1.25, 0.0, 1.0));
  }

  // 시간
  float h12 = mod(floor(u_clock), 12.0); if (h12 < 0.5) h12 = 12.0;
  float mm = floor(fract(u_clock) * 60.0 + 0.001);
  vec2 L = floor(uv * vec2(32.0, 64.0));              // LED 칸 좌표 (위 = 0)
  float dg  = clock2(L, 26.0, h12, mm);                // 3×5 숫자, 가로 7칸 · 세로 12칸
  float shd = clockGlow(L, 26.0, h12, mm);
  float ck = u_clk * (1.0 - u_info);
  { vec2 d0 = (P - vec2(0.25, 0.505)) / vec2(0.16, 0.13); c *= 1.0 - 0.38 * exp(-dot(d0, d0) * 1.6) * ck * u_shd; }   // 둥글고 흐린 그림자 (기본 화면에선 없음)
  // 기본 화면 시계: 화면을 꽉 채우는 큰 블러 숫자 (오른쪽 숫자는 가장자리에서 살짝 잘림)
  if (ck > 0.001){
    // 글자도 배경과 같은 흐름으로 유기적으로 일렁임: 두 겹 노이즈로 천천히 늘었다 줄었다
    vec2 tw1 = vec2(vn(P * vec2(3.0, 1.8) + vec2(t * 0.07, -t * 0.05)), vn(P * vec2(3.0, 1.8) + vec2(3.3 - t * 0.06, t * 0.06))) - 0.5;
    vec2 tw2 = vec2(vn(P * 6.0 + tw1 * 2.0 + t * 0.04), vn(P * 6.0 + tw1 * 2.0 - t * 0.05 + 5.0)) - 0.5;
    vec2 Pw2 = P + tw1 * vec2(0.03, 0.045) + tw2 * 0.008 + vec2(0.008 * sin(P.y * 5.0 + t * 0.22), 0.0);
    // 숨쉬듯: 약 13초마다 4초 정도 글자가 흐려졌다가 돌아옴 (위치에 따라 살짝 시차)
    float br = clamp(u_blr * (0.9 + 0.2 * vn(P * 3.0 + t * 0.1)), 0.0, 1.0);   // 배경 전환 타이밍에 맞춰 흐려짐
    // 흐려질 때 살짝 커졌다가, 형체가 돌아오면 다시 작아짐
    vec2 bcen = vec2(0.27, 0.42);
    Pw2 = bcen + (Pw2 - bcen) / (1.0 + 0.14 * br);
    vec2 tuv = vec2(Pw2.x * 2.0, Pw2.y), lp = vec2(0.25 / 32.0, 0.25 / 64.0) * (1.0 + 2.0 * smoothstep(0.25, 0.5, P.x)) * (1.0 + 5.0 * br);   // 오른쪽으로 갈수록 넓게 샘플 = 더 부드럽게   // LED 한 칸 안을 4번 샘플해 움직임이 계단지지 않게
    vec4 ct = 0.25 * (texture2D(u_ctex, tuv + lp) + texture2D(u_ctex, tuv - lp) + texture2D(u_ctex, tuv + vec2(lp.x, -lp.y)) + texture2D(u_ctex, tuv + vec2(-lp.x, lp.y)));          // 헬베티카 볼드 이탤릭을 흐려서 그린 글자 (R = 시, G = 분)
    float top = ct.r, bot = ct.g;
    // 레퍼런스(blur): 검은 공간 위에서 빛나는 글자. 또렷한 글자는 흰 심 + 얇은 주황 테두리,
    // 크게 번진 글자는 주황·빨강 몸에 파란 얼룩, 바깥은 파란 번짐 → 검정
    float wide = ct.b;
    float v = max(top, bot);
    float mott = vn(P * vec2(9.0, 6.0) + vec2(t * 0.06, -t * 0.05)), mott2 = vn(P * 4.0 - t * 0.03);
    float vv = clamp(v * (0.8 + 0.4 * mott2), 0.0, 1.0);
    // 1) 글자 둘레를 검게: 레퍼런스처럼 글자가 어둠 속에 떠 있음
    float sk = 1.0 - 0.85 * br;   // 스트로크(어두운 둘레 + 파란 번짐)가 본색으로 약해졌다가 돌아옴
    // 1) 스트로크: 검정 대신 배경과 같은 색을 깊고 진하게 (색상은 유지, 명도만 낮춤)
    vec3 bgDeep = c * c * 0.9 + c * 0.12;
    c = mix(c, bgDeep * 0.45, smoothstep(0.02, 0.3, wide) * 0.75 * ck * sk);   // 어두운 스트로크 (배경 색조는 살짝 남김)
    // 3) 몸: 빨강 → 주황 (군데군데 파란 얼룩이 비침)
    // 글자 색이 아주 천천히 바뀜 (약 30초 주기): 빨강·주황 → 핑크·라일락 → 하늘·라일락 → 다시 빨강·주황
    float cp = fract(t / 30.0) * 3.0;
    vec3 A0 = vec3(0.93, 0.30, 0.22), B0 = vec3(1.0, 0.60, 0.15);
    vec3 A1 = vec3(0.90, 0.35, 0.55), B1 = vec3(0.86, 0.62, 0.92);
    vec3 A2 = vec3(0.66, 0.45, 0.82), B2 = vec3(0.90, 0.74, 0.92);   // 하늘 대신 라일락 (배경 주황과 보색 충돌 줄임)
    float k1 = smoothstep(0.0, 1.0, clamp(cp, 0.0, 1.0)), k2 = smoothstep(0.0, 1.0, clamp(cp - 1.0, 0.0, 1.0)), k3 = smoothstep(0.0, 1.0, clamp(cp - 2.0, 0.0, 1.0));
    vec3 cA = mix(mix(mix(A0, A1, k1), A2, k2), A0, k3), cB = mix(mix(mix(B0, B1, k1), B2, k2), B0, k3);
    // 2) 바깥 번짐: 보색(파랑) 대신 글자색을 깊게 낮춘 유사색
    vec3 sm = mix(c, cA, 0.55); float sl = dot(sm, vec3(0.3, 0.55, 0.15));
    vec3 strokeC = clamp(mix(vec3(sl), sm, 1.3), 0.0, 1.0) * 0.5;   // 바깥 번짐: 어둡게 가라앉힌 유사색
    c = mix(c, strokeC, smoothstep(0.2, 0.4, wide) * (1.0 - smoothstep(0.55, 0.8, wide)) * (1.0 - smoothstep(0.15, 0.35, vv)) * 0.45 * ck * sk);   // 글자 바깥 둘레에만 얇게 (구멍 안은 검게)   // 글자 바로 둘레에만 얇게
    vec3 body = mix(cA, cB, smoothstep(0.35, 0.7, vv));
    body = mix(body, mix(cA, cB, 0.5) * 0.8 + vec3(0.06, 0.02, 0.06), smoothstep(0.55, 0.85, mott) * (1.0 - smoothstep(0.6, 0.85, vv)) * 0.6);
    // 4) 심: 또렷한 곳은 흰빛, 경계에 얇은 주황 선
    vec3 hc = mix(body, vec3(1.0, 0.97, 0.94), smoothstep(0.68 + 0.15 * br, 0.85 + 0.15 * br, vv));
    float a = smoothstep(0.18 - 0.08 * br, 0.4 + 0.2 * br, vv) * (1.0 - 0.25 * br);
    // 블렌드: 스크린 + 소프트라이트를 섞어 배경 그라데이션과 자연스럽게 어우러지게
    vec3 scr = 1.0 - (1.0 - c) * (1.0 - hc);
    vec3 sft = mix(2.0 * c * hc + c * c * (1.0 - 2.0 * hc), sqrt(max(c, 0.0)) * (2.0 * hc - 1.0) + 2.0 * c * (1.0 - hc), step(0.5, hc));
    vec3 hb = mix(mix(scr, sft, 0.35), hc, 0.62);
    c = mix(c, hb, a * ck * 0.92);
    // 글자 오른쪽이 화면 오른쪽 테두리로 번져 스며듦: 같은 줄의 글자를 왼쪽에서 끌어와 가로로 길게 이어줌
    float trl = 0.0;
    for (int k = 1; k <= 6; k++) {
      float d = float(k) * 0.07;
      vec2 q = tuv - vec2(d, 0.0) + vec2(0.0, 0.012 * sin(float(k) * 1.7 + t * 0.3));
      vec4 s4 = texture2D(u_ctex, q);
      trl = max(trl, max(s4.r, s4.g) * (1.0 - float(k) * 0.09));
    }
    float edgeW = smoothstep(0.38, 0.5, P.x) * (0.75 + 0.25 * vn(P * vec2(3.0, 8.0) + vec2(-t * 0.08, t * 0.03)));
    float tr = smoothstep(0.2, 0.65, trl) * edgeW * (1.0 - a);
    vec3 trc = mix(cA, cB, 0.45);
    c = mix(c, mix(1.0 - (1.0 - c) * (1.0 - trc), trc, 0.5), tr * ck * 0.35 * (0.85 + 0.15 * sk));
  }
  // 일정 정보: 창 안에 어떤 일정인지 흐린 아이콘 모션 + 그 아래 시각 한 줄
  float ea = u_evtA * (1.0 - u_info);
  if (ea > 0.001){
    // 차오르는 빛의 띠: 같은 빛이 가로 띠가 되어 아래에서 위로 천천히 차오름. 일정이 가까울수록 높아지고 색이 짙어짐
    vec2 bw2 = vec2(vn(P * vec2(2.4, 1.6) + vec2(t * 0.06, -t * 0.05)), vn(P * vec2(2.4, 1.6) + vec2(-t * 0.05, t * 0.07) + 4.0)) - 0.5;
    float lvl = 0.10 + 0.62 * smoothstep(0.0, 1.0, u_heat);                 // 화면 아래에서부터의 높이
    float top = 1.0 - lvl + 0.035 * sin(P.x * 9.0 + t * 0.35) + 0.05 * bw2.x + 0.01 * sin(t * 0.2);
    float dy = P.y - top;                                                    // +: 띠 안쪽
    float fillB = smoothstep(-0.06, 0.08, dy);                               // 블러리한 윗면
    float edgeB = exp(-sq(dy / 0.035)) ;                                      // 윗면을 따라 흐르는 밝은 결
    float depth = clamp(dy / max(lvl, 0.05), 0.0, 1.0);                       // 띠 안 깊이 (0 윗면 → 1 바닥)
    // 색: 멀 땐 하늘·라일락, 가까울수록 핑크·피치·주황 (1·2 팔레트). 윗면은 밝고 아래로 갈수록 깊어짐
    vec3 far1 = vec3(0.55, 0.66, 0.98), far2 = vec3(0.70, 0.52, 0.92);
    vec3 nr1 = vec3(1.0, 0.70, 0.55), nr2 = vec3(0.95, 0.36, 0.22);
    float hh = smoothstep(0.0, 1.0, u_heat);
    vec3 cTop = mix(far1, nr1, hh), cDeep = mix(far2, nr2, hh);
    vec3 bandC = mix(cTop, cDeep, smoothstep(0.0, 0.8, depth + 0.15 * bw2.y));
    bandC *= 0.55 + 0.45 * (0.6 + 0.4 * hh);
    c = mix(c, bandC, fillB * 0.9 * ea);
    c = 1.0 - (1.0 - c) * (1.0 - clamp(mix(cTop, vec3(1.0, 0.93, 0.85), 0.35) * edgeB * 0.5 * ea, 0.0, 1.0));
    // 정각: 띠 전체가 크림빛으로 한 번 피어남
    c = mix(c, vec3(1.0, 0.90, 0.78), u_pulse * 0.35 * fillB * ea);
    // 시각 한 줄 (예: 11:00)
    vec2 EL = floor(uv * vec2(32.0, 64.0));
    float eh = mod(floor(u_evt), 12.0); if (eh < 0.5) eh = 12.0;
    float em = floor(fract(u_evt) * 60.0 + 0.001), ty = 6.0, x0 = 6.0;
    float tg = max(max(gpix(EL, vec2(x0, ty), floor(eh / 10.0)), gpix(EL, vec2(x0 + 4.0, ty), mod(eh, 10.0))),
               max(gpix(EL, vec2(x0 + 8.0, ty), 10.0), max(gpix(EL, vec2(x0 + 12.0, ty), floor(em / 10.0)), gpix(EL, vec2(x0 + 16.0, ty), mod(em, 10.0)))));
    c = mix(c, mix(cTop, vec3(1.0, 0.95, 0.9), 0.55), tg * 0.95 * ea);   // 시각은 띠 색을 머금은 밝은 글자
  }

  // 가까이 왔을 때: 휴대폰 잠금 화면처럼 큰 시각 + 흐린 알림 카드 속 짧은 정보
  if (u_info > 0.001){
    vec2 IL = floor(uv * vec2(32.0, 64.0));
    // 정보 화면: 바탕은 어둡게 가라앉고, 시각 뒤에만 밝은 그라데이션 블롭이 크게 일렁임
    vec3 cs = clamp(mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 1.2), 0.0, 1.0);
    vec3 lit = clamp(cs * 0.78 + vec3(0.17, 0.14, 0.18), 0.0, 0.88);   // 원래 장면 색을 밝게 띄운 블롭 색
    vec2 bw = vec2(vn(P * vec2(3.0, 2.2) + vec2(t * 0.09, -t * 0.07)), vn(P * vec2(3.0, 2.2) + vec2(-t * 0.08, t * 0.1) + 5.0)) - 0.5;
    // 기존 일렁이는 그라데이션이 위로 올라가 상단을 채움: 경계는 크게 일렁이는 블러리한 물결선
    float hy = 0.47 + 0.045 * sin(P.x * 7.0 + t * 0.32 + bw.x * 3.0) + 0.06 * bw.y + 0.02 * sin(t * 0.13);
    float blob = 1.0 - smoothstep(hy - 0.10, hy + 0.07, P.y);
    vec3 dark = c * 0.22 + vec3(0.015, 0.01, 0.02);
    c = mix(c, mix(dark, lit, blob), smoothstep(0.0, 0.8, u_info));
    // 블롭 위 글자는 짙게, 어두운 하단 글자는 밝게
    vec3 inkB = mix(vec3(1.0, 0.95, 0.9), vec3(0.04, 0.02, 0.05), smoothstep(0.35, 0.7, blob));
    vec3 inkH = clamp(u_rim * 1.2 + 0.3, 0.0, 1.0);
    // 배경의 일렁임이 점으로 흩어졌다가 모여 글자가 됨: 점마다 다른 타이밍, 아직 안 모인 점은 물결 흐름을 따라 떠다님
    float rnd = hash(IL * vec2(0.731, 1.37) + 3.1);
    float lpg = smoothstep(rnd * 0.55, rnd * 0.55 + 0.45, u_info);
    vec2 fl = vec2(vn(IL * 0.09 + vec2(t * 0.25, -t * 0.18)), vn(IL * 0.09 + vec2(-t * 0.2, t * 0.22) + 7.0)) - 0.5;
    vec2 Q = IL + floor(fl * 26.0 * (1.0 - lpg) + 0.5);
    float mB = 0.0, mH = 0.0;
    for (int k = 0; k < 9; k++) {
      float fk = float(k);
      vec2 o = k == 0 ? vec2(0.0) : vec2(floor(mod(fk - 1.0, 3.0)) - 1.0, floor((fk - 1.0) / 3.0) - 1.0);
      if (k == 5) o = vec2(1.0, 1.0);
      float w = k == 0 ? 0.36 : (abs(o.x) + abs(o.y) > 1.5 ? 0.06 : 0.10);
      vec2 q = Q + o;
      float tl = max(textLine(q, 39.0, 0), max(textLine(q, 45.0, 1), textLine(q, 51.0, 2)));
      mB += w * max(clockL(q, 9.0, h12, mm), tl);
      mH += w * textLine(q, 39.0, 0);
    }
    float cen = max(clockL(Q, 9.0, h12, mm), max(textLine(Q, 39.0, 0), max(textLine(Q, 45.0, 1), textLine(Q, 51.0, 2))));
    float soft = 1.0 - 0.55 * lpg;   // 다 모이면 살짝만 블러리하게                         // 모이는 동안 더 번지고, 다 모이면 살짝 흐린 채로 또렷
    float m = mix(cen, mB * 1.05, soft * 0.6 + 0.15);
    m = clamp(m, 0.0, 1.0) * (0.35 + 0.65 * lpg);
    float head = clamp(mH * 1.6, 0.0, 1.0);
    vec3 ink = mix(inkB, inkH, head);
    // 흩어진 점 색: 지금 그라데이션의 색 띠에서 뽑음 (점마다 다른 위치), 모일수록 밝은 글자색
    vec3 gcol = mix(stops(fract(rnd * 0.5 + uv.y * 0.6 + fl.x * 0.4 + t * 0.02)), u_rim, 0.25);
    gcol = clamp(mix(vec3(dot(gcol, vec3(0.3, 0.55, 0.15))), gcol, 1.25) * 1.3 + 0.05, 0.0, 1.0);
    ink = mix(gcol, ink, smoothstep(0.35, 1.0, lpg));
    c = mix(c, ink, clamp(m * 1.1, 0.0, 1.0) * 0.95 * u_info);
    // 전환 중: 배경 점들이 반짝이며 흩어짐
    float spk = step(0.86, hash(IL * vec2(1.13, 0.77) + floor(t * 2.5))) * 4.0 * u_info * (1.0 - u_info) * (1.0 - lpg);
    c = mix(c, gcol, spk * 0.75);
  }
  c += (hash(uv * vec2(731.0, 1453.0) + fract(t * 0.37) * 91.0) - 0.5) * 0.03;
  return max(c, 0.0) * u_bright;
}

void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  gl_FragColor = vec4(pattern(vec2(uv.x, 1.0 - uv.y)), 1.0);
}
`;

// 화면용: LED 도트 모양 + 전환 블러 (LED 판넬로는 FS 결과만 보냄)
export const FSD = `precision mediump float;
uniform sampler2D u_tex; uniform vec2 u_res; uniform float u_tb;   // 화면 전환 블러 (0~1)
const vec2 GRID = vec2(32.0, 64.0);
void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  vec2 led = uv * GRID, lid = floor(led), f = fract(led) - 0.5;
  vec3 c = texture2D(u_tex, (lid + 0.5) / GRID).rgb;
  if (u_tb > 0.002){
    // 화면 전체를 크게 흐림: 황금각 나선으로 24점을 모아 평균 (전환 중간에 가장 흐리고, 형태가 모이며 또렷해짐)
    float rad = 9.0 * u_tb; vec3 acc = c; float wsum = 1.0;
    for (int i = 0; i < 24; i++){
      float fi = float(i) + 0.5, rr = rad * sqrt(fi / 24.0), an = fi * 2.39996;
      vec2 o = vec2(cos(an), sin(an) * 1.6) * rr;
      acc += texture2D(u_tex, (lid + 0.5 + o) / GRID).rgb; wsum += 1.0;
    }
    c = mix(c, acc / wsum, smoothstep(0.0, 0.35, u_tb));
  }
  float px = GRID.x / u_res.x, d = length(f);
  float core = 1.0 - smoothstep(0.4 - px, 0.4 + px, d);
  float halo = exp(-d * d * 18.0) * 0.45;
  gl_FragColor = vec4(c * (core + halo * 0.6) + c * core * 0.12 * (1.0 - d / 0.4), 1.0);
}
`;
