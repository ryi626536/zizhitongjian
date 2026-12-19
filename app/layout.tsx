import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "通鉴智鉴｜以史为鉴，照见当下",
  description: "从《资治通鉴》的历史案例中，寻找当下困局的下一步。",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
