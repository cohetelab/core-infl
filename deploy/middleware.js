// 비밀번호 보호: 모든 요청에 HTTP Basic 인증을 요구한다. 비밀번호는 환경변수 DEMO_PASSWORD (코드에 없음).
import { next } from '@vercel/functions';

export const config = { matcher: '/:path*' };

const enc = new TextEncoder();
function safeEqual(a, b) {
  const x = enc.encode(a), y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export default function middleware(request) {
  const pw = (process.env.DEMO_PASSWORD || '').trim(); // 값 끝의 \r\n 방지
  if (!pw) return new Response('Service not configured', { status: 503, headers: { 'X-Robots-Tag': 'noindex' } });
  const auth = request.headers.get('authorization') || '';
  let ok = false;
  if (auth.startsWith('Basic ')) {
    try {
      const raw = atob(auth.slice(6));
      ok = safeEqual(raw.slice(raw.indexOf(':') + 1), pw);
    } catch { /* 잘못된 헤더는 거부 */ }
  }
  if (!ok) {
    return new Response('Authentication required', {
      status: 401,
      headers: { 'WWW-Authenticate': 'Basic realm="core-infl demo ", charset="UTF-8"', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' },
    });
  }
  return next({ headers: { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'private, no-store' } });
}
