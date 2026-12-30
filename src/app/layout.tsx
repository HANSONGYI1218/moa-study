import type { Metadata } from 'next';
import './globals.css';
import ThemeToggle from '@/components/theme-toggle';
export const metadata: Metadata = {title:'모아 · 함께 만드는 다음 커리어',description:'취업과 자격증 준비를 함께. 공고, 스크럼, 일정, 자료를 한곳에서.',icons:{icon:'/moa-clover.svg',apple:'/moa-clover.svg'}};
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="ko" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html: `(function(){try{var t=localStorage.getItem('moa-theme');document.documentElement.dataset.theme=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'}catch(e){document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}})()`}} /></head><body>{children}<ThemeToggle /></body></html>;}
