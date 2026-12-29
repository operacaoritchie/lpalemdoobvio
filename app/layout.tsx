import type { Metadata } from "next";
import Script from "next/script";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/500-italic.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/cormorant-garamond/600-italic.css";
import "./globals.css";
import "./form.css";
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
export const metadata: Metadata = {
 metadataBase: new URL(siteUrl),
 title: "Além do Óbvio — Imersão com Dr. Ritchie",
 description: "A técnica você aprende. A visão você desenvolve. Três dias de imersão presencial em Full Face com o Dr. Ritchie.",
 icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
 openGraph: { type: "website", locale: "pt_BR", title: "Além do Óbvio — Imersão com Dr. Ritchie", description: "A técnica você aprende. A visão você desenvolve. Três dias de imersão presencial em Full Face com o Dr. Ritchie." }
};
const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID || "GTM-5VDBC9VJ";
// O GTM só carrega depois do "Aceitar" do banner (ao_consent no localStorage, gravado pela página estática /v2).
// Sem aceite válido, nada de rastreamento carrega. Com aceite, o Consent Mode recebe "negado" por padrão e "concedido" em seguida.
const gtmSnippet = `(function(w,d){try{var r=JSON.parse(w.localStorage.getItem('ao_consent')||'null');if(!r||r.v!=='granted'||!(r.ate>Date.now()))return;}catch(e){return;}w.dataLayer=w.dataLayer||[];function g(){w.dataLayer.push(arguments);}g('consent','default',{ad_storage:'denied',analytics_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});g('consent','update',{ad_storage:'granted',analytics_storage:'granted',ad_user_data:'granted',ad_personalization:'granted'});(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(w,d,'script','dataLayer','${GTM_ID}');})(window,document);`;
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
 return (
  <html lang="pt-BR">
   <head>
    <Script id="gtm-init" strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: gtmSnippet }} />
   </head>
   <body>
    {children}
   </body>
  </html>
 );
}
