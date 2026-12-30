import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {title:'모아 · 함께 만드는 다음 커리어',description:'취업과 자격증 준비를 함께. 공고, 스크럼, 일정, 자료를 한곳에서.'};
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="ko"><body>{children}</body></html>;}
