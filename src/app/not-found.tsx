import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Page not found | Skyfall' };

const css = `
@font-face{font-family:'Saira Semi Condensed';font-weight:700;font-display:swap;src:url(/brand/fonts/saira-700.woff2) format('woff2')}
@font-face{font-family:'B612';font-weight:400;font-display:swap;src:url(/brand/fonts/b612-400.woff2) format('woff2')}
.nf{min-height:100vh;min-height:100dvh;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding:40px 9vw;color:#ece6da;
  background:linear-gradient(90deg,rgba(13,17,22,.95),rgba(13,17,22,.78) 40%,rgba(13,17,22,.25)),url(/brand/keyart.webp) 72% 50%/cover #11151a;font:16px/1.5 B612,'Segoe UI',Arial,sans-serif}
.nf img{width:min(340px,70vw);height:auto}
.nf h1{font:700 clamp(30px,4vw,52px)/1.1 'Saira Semi Condensed','Arial Narrow',Arial,sans-serif;margin:52px 0 10px}
.nf p{margin:0 0 30px;color:#c9c3b6}
.nf a{background:#ffb547;color:#1b1610;font:700 20px 'Saira Semi Condensed','Arial Narrow',Arial,sans-serif;padding:13px 26px;text-decoration:none}
.nf a:hover{background:#ffc76d}
.nf a:focus-visible{outline:2px solid #ece6da;outline-offset:3px}`;

export default function NotFound() {
  return (
    <main className="nf">
      <style>{css}</style>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo.svg" alt="Skyfall" width={340} height={57} />
      <h1>You flew off the map</h1>
      <p>There is no page at this address.</p>
      <a href="/">Back to the simulator</a>
    </main>
  );
}
