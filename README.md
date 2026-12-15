# Painel financeiro para agência de turismo

Painel para uma agência de viagens em grupo enxergar o dinheiro de verdade: o que entrou, o que está para entrar, quem está atrasado, quanto cada viagem dá de lucro e como fica o caixa nos próximos meses, com os recebimentos vindos do Asaas.

**[Ver a demonstração](https://painel-agencia-turismo.vercel.app)**

![Painel financeiro](docs/prints/capa.webp)

## Telas
- **Visão geral**: saldo, recebido no mês, a receber, inadimplência e margem, com alertas automáticos (parcelas vencidas, viagem com margem baixa, câmbio sem trava, mês em que o caixa aperta).
- **Extrato do Asaas**: cobranças com taxa, valor líquido e situação, filtros e exportação para planilha.
- **Viagens em grupo**: ocupação, ponto de equilíbrio, resultado de cada viagem e passageiros com as parcelas.
- **Fluxo de caixa 2027**: projeção mês a mês, ajustando câmbio, vendas e inadimplência.
- **Câmbio**: quanto falta pagar em moeda estrangeira e o impacto de uma alta no dólar.
- **Clientes**: quanto cada um gasta, pontualidade, valor em aberto e grupo (VIP, fiel, novo, sumido).

**Tecnologias:** JavaScript, Tailwind CSS e animações com GSAP.

> Demonstração: agência, viagens e clientes são fictícios e a integração com o Asaas é simulada.

<sub>Documentação técnica: [docs/TECNICO.md](docs/TECNICO.md)</sub>
