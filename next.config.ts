import type { NextConfig } from "next";

// A página de vendas (v2) é um HTML estático em public/v2. As rotas "/" e "/alem-do-obvio"
// passam a servi-lo; /inscricao e as rotas de /api continuam no app Next.
// A política de privacidade também é um HTML estático em public/v2 (mesmo bloco de consentimento da v2).
const nextConfig: NextConfig = {
  // O endereço lpalemdoobvio.vercel.app serve o mesmo projeto do domínio principal. Para não duplicar
  // a página no Google, ele redireciona (301) para o domínio principal, mantendo caminho e UTMs.
  // /api fica de fora para não transformar um POST em GET.
  async redirects() {
    return [
      {
        source: "/:path((?!api/).*)",
        has: [{ type: "host", value: "lpalemdoobvio.vercel.app" }],
        destination: "https://alemdoobvio.drritchiealves.com.br/:path",
        statusCode: 301,
      },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/v2/index.html" },
        { source: "/alem-do-obvio", destination: "/v2/index.html" },
        { source: "/politica-de-privacidade", destination: "/v2/politica-de-privacidade.html" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
