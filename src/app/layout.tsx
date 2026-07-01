import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "종목 건강진단",
  description: "재무제표와 밸류에이션 지표 기반 종목 진단 웹앱 MVP"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
