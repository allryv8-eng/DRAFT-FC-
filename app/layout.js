import './globals.css';
export const metadata = {
  title: 'Draft FC — jogo de futebol para 3 amigos',
  description: 'Draft FC: sorteie na roleta, entregue cartas aos rivais e monte o melhor time. Jogo de futebol online para 3 jogadores, grátis no navegador.',
  openGraph: { title: 'Draft FC', description: 'Jogo de futebol online para 3 amigos. Entre numa sala e dispute o título.', locale: 'pt_BR', type: 'website' },
};
export const viewport = { width: 'device-width', initialScale: 1 };
export default function L({ children }) { return <html lang="pt-BR"><body className="text-white min-h-screen">{children}</body></html>; }
