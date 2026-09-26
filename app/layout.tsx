import type {Metadata} from 'next';
import './globals.css';
export const metadata:Metadata={title:'練習アプリ',description:'フィギュアスケートとトレーニングの練習メニュー・記録',icons:{icon:'/favicon.svg'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="ja"><body>{children}</body></html>}
