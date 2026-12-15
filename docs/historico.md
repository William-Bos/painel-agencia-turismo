# Histórico

## 12/12/2026 - versão 1
- Motivo: proposta da Workana "Gestão financeira para agência de turismo" (fluxo de caixa 2027, receitas e despesas por viagem em grupo, controle cambial, recebimentos pelo Asaas). A ideia é mostrar um painel em vez de uma planilha.
- Decisões:
  - Front-only, sem build, igual à central-gestao. Nome da empresa: "NOME DA AGÊNCIA".
  - Data de referência fixa em 12/12/2026 (`HOJE` em `js/dados.js`), para que os números fiquem sempre coerentes.
  - Fornecedores: sinal de 30% e saldo de 70% trinta dias antes da saída. Impostos de 6% e taxas do Asaas fictícias (Pix e boleto R$ 1,99, cartão 2,99% + R$ 0,49).
  - O saldo de hoje inclui o dinheiro dos clientes que ainda vai ser repassado a fornecedores. Por isso o fluxo cai ao longo de 2027, e esse é justamente o ponto que o painel mostra.
- Próximos passos possíveis: integração real com a API do Asaas (chave da cliente, apenas leitura), cotação diária por API e cadastro de despesas pelo próprio painel.

## 12/12/2026 - versão 2 (visual)
- William achou a v1 feia e pediu o mesmo estilo do site tech (site-institucional-tech), usando as skills de design.
- Migrado para Vite + Tailwind 4 + GSAP + Lucide, com as fontes e cores do site. Os números viraram uma faixa com réguas (sem grade de cartões), os alertas viraram uma lista numerada e cada tela abre com um título que resume os dados (ex.: "O caixa fecha 2027 em R$ 154 mil").
- Status com quadradinho e texto mono, sem selos coloridos. O vermelho aparece só no que pede atenção.
- `impeccable detect` rodado em todas as telas: corrigidos o contraste do vermelho em texto (usa #a3330f), o placeholder e a ordem dos títulos. Agora passa limpo.
- `vercel.json` força o preset Vite.

- 15/12/2026: README virou vitrine para clientes; a parte técnica (comandos, variáveis, estrutura, deploy) foi para `docs/TECNICO.md`.
