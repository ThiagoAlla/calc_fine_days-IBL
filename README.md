# IBL Calc — Multa Fidelidade, Renegociação, Calculadora de Dias e Histórico SQLite

Aplicação web em **React**, **TypeScript**, **Vite**, **Tailwind CSS** e **SQLite (WebAssembly via `sql.js`)** para cálculo de multa por quebra de fidelidade contratual, renegociação de débitos, contagem de dias e histórico em banco SQLite para a **IBL Fibra Óptica**.

## Funcionalidades

- **Multa Fidelidade:** cálculo proporcional diário (`valor base ÷ período`, padrão R$ 500 / 365 dias) por Data de Término, Dias Consumidos ou Data de Início, com memória de cálculo, cópia real para WhatsApp, envio direto (`wa.me`) e prévia da mensagem.
- **Renegociação:** cálculo de proporcional até o bloqueio, multa moratória (2%), juros de mora (0,033%/dia), ajuste do próximo ciclo e atalhos para os planos oficiais IBL Fibra.
- **Calculadora de Dias:** seção exclusiva para calcular diferença entre datas (dias corridos, dias úteis, fins de semana, semanas, meses comerciais e decomposição exata em anos/meses/dias) e para somar ou subtrair dias corridos ou úteis a partir de uma data base, com compartilhamento direto no WhatsApp.
- **Histórico em SQLite:** persistência local em banco **SQLite 3 via WebAssembly (`sql.js`)** gravado automaticamente no **IndexedDB** do navegador, compatível com hospedagem estática no **Netlify**, com exportação/importação do arquivo `.sqlite` e exportação em CSV.
- **Liquid Glass (Dark & Light Mode) & Responsivo:** interface translúcida com papéis de parede exclusivos da IBL Fibra, calendário em modal nativo (*Top Layer*) no celular com auto-flip no desktop e barra de navegação minimalista flutuante no modo responsivo.

## Como rodar

```bash
npm install
npm test
npm run dev
npm run build
```

## Deploy no Netlify

O projeto já inclui `netlify.toml` configurado com `npm run build`, publicação em `dist`, cabeçalho `application/wasm` e redirecionamento SPA.
