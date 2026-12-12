# Painel financeiro para agência de turismo

Painel web (só front-end, sem build) que mostra como seria a gestão financeira de uma agência de viagens em grupo que recebe dos clientes pelo Asaas. Os dados são fictícios e a integração com o Asaas é simulada.

## Telas
- **Visão geral**: indicadores (saldo, recebido no mês, a receber, inadimplência, margem prevista) e alertas automáticos: parcelas vencidas, viagens com margem baixa, câmbio sem trava, mês em que o caixa aperta e bons clientes sem viagem marcada.
- **Extrato Asaas**: cobranças como vêm da API (`/v3/payments`): cliente, viagem, parcela, forma, valor, taxa, líquido e status. Tem filtros, exportação para CSV e um botão "Sincronizar agora" que simula a chegada de novas cobranças.
- **Viagens em grupo**: ocupação, ponto de equilíbrio, resultado da viagem (receita − taxas − impostos − fornecedores), contas de fornecedores com a cotação usada e a lista de passageiros com as parcelas.
- **Fluxo de caixa 2027**: projeção mês a mês com premissas ajustáveis: variação do câmbio, porcentagem das vagas livres que ainda vão ser vendidas, vendas de grupos ainda não lançados e desconto da inadimplência.
- **Câmbio**: cotação de hoje editável, valor já pago e a cotação média, quanto falta pagar sem trava, impacto de uma alta de 5% e ganho ou perda por viagem.
- **Clientes**: total gasto, viagens, ticket médio, forma de pagamento preferida, pontualidade, valor em aberto, segmento (VIP, Fiel, Novo, Sem viagem há mais de 12 meses, Atenção) e a condição sugerida para cada um.

## Rodar
Abra o `index.html` no navegador. Na Vercel, importe o repositório com o preset "Other", sem comando de build.

## Arquivos
- `js/dados.js`: geração determinística dos dados fictícios (viagens, clientes, cobranças no formato do Asaas, fornecedores).
- `js/calculos.js`: regras de margem, ponto de equilíbrio, fluxo projetado, exposição cambial e segmentação de clientes.
- `js/app.js`: telas e gráficos (SVG feito à mão, sem bibliotecas).
- `docs/historico.md`: planejamento e mudanças.
