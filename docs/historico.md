# Histórico

## 12/12/2026 - versão 1
- Motivo: proposta da Workana "Gestão financeira para agência de turismo" (fluxo de caixa 2027, receitas e despesas por viagem em grupo, controle cambial, recebimentos pelo Asaas). A ideia é mostrar um painel em vez de uma planilha.
- Decisões:
  - Front-only, sem build, igual à central-gestao. Nome da empresa: "NOME DA AGÊNCIA".
  - Data de referência fixa em 12/12/2026 (`HOJE` em `js/dados.js`), para que os números fiquem sempre coerentes.
  - Fornecedores: sinal de 30% e saldo de 70% trinta dias antes da saída. Impostos de 6% e taxas do Asaas fictícias (Pix e boleto R$ 1,99, cartão 2,99% + R$ 0,49).
  - O saldo de hoje inclui o dinheiro dos clientes que ainda vai ser repassado a fornecedores. Por isso o fluxo cai ao longo de 2027, e esse é justamente o ponto que o painel mostra.
- Próximos passos possíveis: integração real com a API do Asaas (chave da cliente, apenas leitura), cotação diária por API e cadastro de despesas pelo próprio painel.
