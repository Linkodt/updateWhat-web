import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Version Upgrade Guide Generator',
  description: 'Generate upgrade guides between GitHub repository versions',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const icpRecordUrl = process.env.ICP_RECORD_URL;
  const icpRecordText = process.env.ICP_RECORD_TEXT;
  const hasIcpRecord = icpRecordUrl && icpRecordText;

  return (
    <html lang="en">
      <body className={inter.className}>
        <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white flex flex-col">
          <main className="flex-1">
            {children}
          </main>
          {hasIcpRecord && (
            <footer className="py-4 text-center text-sm text-gray-400">
              <a
                href={icpRecordUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-gray-600 transition-colors"
              >
                {icpRecordText}
              </a>
            </footer>
          )}
        </div>
      </body>
    </html>
  )
}
