import type { Metadata } from 'next';
import { RootLayoutContent } from './providers';

export const metadata: Metadata = {
  title: 'Disaster Alert System',
  description: 'Emergency management and disaster response system',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-background text-foreground">
        <RootLayoutContent>
          {children}
        </RootLayoutContent>
      </body>
    </html>
  );
}
