import type { Metadata } from "next";
import { Fraunces, Manrope } from "next/font/google";
import Link from "next/link";
import { StaleBanner } from "@/components/DataFreshness";
import { SiteMenu } from "@/components/SiteMenu";
import "./globals.css";

export const metadata: Metadata = {
  title: "Site Investimentos",
  description: "Dados de investimentos explicados para quem não é especialista. Projeto educativo.",
};

const display = Fraunces({
  subsets: ["latin"],
  axes: ["SOFT", "WONK"],
  variable: "--font-fraunces",
});
const text = Manrope({ subsets: ["latin"], variable: "--font-manrope" });

const NAV_LINK = "hidden rounded-full px-3 py-1.5 text-mist hover:text-lime md:block";
const LEARN = [
  { href: "/comecar", label: "Por onde começar" },
  { href: "/primeiros-passos", label: "Primeiros passos" },
  { href: "/conferir", label: "Conferir um investimento" },
  { href: "/comparar", label: "Comparar investimentos" },
  { href: "/renda-fixa", label: "Contas da renda fixa" },
  { href: "/glossario", label: "Glossário" },
];
const ALL = [
  { href: "/carteira", label: "Minha carteira" },
  { href: "/demo/ana", label: "Carteira de exemplo" },
  { href: "/dados", label: "Ativos" },
  ...LEARN,
];
const FOOT_LINK = "text-forest-soft underline-offset-2 hover:text-lime hover:underline";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${text.variable}`}>
      <body className="flex min-h-screen flex-col antialiased">
        <StaleBanner />
        <header className="on-forest sticky top-0 z-30 h-[var(--header-height)] bg-forest">
          <nav
            aria-label="Principal"
            className="mx-auto flex h-full max-w-6xl items-center gap-x-1 px-4 text-sm sm:px-8"
          >
            <Link href="/" className="font-display mr-auto min-w-0 truncate text-base text-mist sm:text-xl">
              Site Investimentos
            </Link>
            <Link href="/demo/ana" className={NAV_LINK}>
              Carteira de exemplo
            </Link>
            <Link href="/dados" className={NAV_LINK}>
              Ativos
            </Link>
            <SiteMenu label="Aprender" links={LEARN} className="hidden md:block" />
            <SiteMenu label="Menu" links={ALL} className="shrink-0 md:hidden" />
            <Link
              href="/carteira"
              prefetch={false}
              className="ml-1 shrink-0 whitespace-nowrap rounded-full bg-lime px-3 py-1.5 sm:px-4 font-semibold text-forest hover:bg-mist"
            >
              Minha carteira
            </Link>
          </nav>
        </header>
        <div className="flex-1">{children}</div>
        <footer className="on-forest overflow-hidden bg-forest text-mist">
          <div className="mx-auto max-w-6xl px-4 pt-12 pb-6 sm:px-8">
            <div className="grid gap-8 text-base sm:grid-cols-2 lg:grid-cols-[1fr_1fr_2fr]">
              <ul className="space-y-1.5">
                <li className="font-semibold">Site</li>
                <li>
                  <Link href="/demo/ana" className={FOOT_LINK}>
                    Carteira de exemplo
                  </Link>
                </li>
                <li>
                  <Link href="/comecar" className={FOOT_LINK}>
                    Por onde começar
                  </Link>
                </li>
                <li>
                  <Link href="/primeiros-passos" className={FOOT_LINK}>
                    Primeiros passos
                  </Link>
                </li>
                <li>
                  <Link href="/conferir" className={FOOT_LINK}>
                    Conferir um investimento
                  </Link>
                </li>
                <li>
                  <Link href="/comparar" className={FOOT_LINK}>
                    Comparar investimentos
                  </Link>
                </li>
                <li>
                  <Link href="/dados" className={FOOT_LINK}>
                    Ativos
                  </Link>
                </li>
                <li>
                  <Link href="/glossario" className={FOOT_LINK}>
                    Glossário
                  </Link>
                </li>
                <li>
                  <Link href="/renda-fixa" className={FOOT_LINK}>
                    Contas da renda fixa
                  </Link>
                </li>
              </ul>
              <ul className="space-y-1.5">
                <li className="font-semibold">De onde vêm os dados</li>
                <li className="text-forest-soft">Yahoo Finance</li>
                <li className="text-forest-soft">Tesouro Transparente</li>
                <li className="text-forest-soft">Banco Central do Brasil</li>
                <li className="text-forest-soft">CVM, informes de fundos imobiliários</li>
              </ul>
              <div className="space-y-3 sm:col-span-2 lg:col-span-1">
                <p className="font-semibold">Projeto educativo e não comercial</p>
                <p className="text-forest-soft">
                  Nada aqui é recomendação de investimento. Resultados passados não garantem
                  resultados futuros.
                </p>
              </div>
            </div>
          </div>
          <p
            aria-hidden="true"
            className="font-display mx-auto max-w-6xl whitespace-nowrap px-4 pb-4 text-[10.2vw] leading-none sm:px-8 2xl:text-[9.5rem]"
          >
            Site Investimentos
          </p>
        </footer>
      </body>
    </html>
  );
}
