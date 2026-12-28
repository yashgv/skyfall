import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

// Only the 404 page is rendered by React; the simulator itself is flight.html, served by /fs.
export const metadata: Metadata = {
  title: 'Skyfall',
  icons: { icon: [{ url: '/brand/icon.svg', type: 'image/svg+xml' }], apple: '/brand/apple-touch-icon.png' },
};
export const viewport: Viewport = { themeColor: '#11151a' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}
