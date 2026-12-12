import { HOJE, SALDO_HOJE, IMPOSTO, COTACAO, DESPESAS_FIXAS, TAXAS, VIAGENS, CLIENTES, VENDAS, COBRANCAS, FORNECEDORES, dia, maisDias, maisMeses } from "./dados.js";
// Regras de negócio: margens, fluxo projetado, câmbio e indicadores de clientes.
export const viagemPor = id => VIAGENS.find(v => v.id === id);
export const clientePor = id => CLIENTES.find(c => c.id === id);
export const soma = (a, f) => a.reduce((s, x) => s + f(x), 0);
export const mesChave = d => d.getFullYear() * 12 + d.getMonth();

export function cotacaoDe(f, variacao = 0) {
  if (f.moeda === 'BRL') return 1;
  if (f.pago) return f.cotPaga;
  if (f.travado) return f.cotTravada;
  return COTACAO[f.moeda] * (1 + variacao);
}
export const custoBRL = (f, variacao = 0) => f.valor * cotacaoDe(f, variacao);

// Custo variável por passageiro em R$ (aberto = cotação de hoje, salvo câmbio travado)
export function custoPorPax(v, variacao = 0) {
  return soma(v.custos.filter(c => c[3] === 'pax'), ([, moeda, valor]) =>
    valor * (moeda === 'BRL' ? 1 : v.travado ? v.cot : COTACAO[moeda] * (1 + variacao)));
}
const custoFixo = v => soma(v.custos.filter(c => c[3] === 'fixo'), c => c[2] * (c[1] === 'BRL' ? 1 : COTACAO[c[1]]));
const contribuicaoPorPax = (v, variacao = 0) => v.preco * (1 - IMPOSTO - 0.015) - custoPorPax(v, variacao) // 1,5% = taxa média do Asaas;

export function resumoViagem(v, variacao = 0) {
  const cobs = COBRANCAS.filter(c => c.viagem === v.id);
  const forn = FORNECEDORES.filter(f => f.viagem === v.id);
  const receita = soma(cobs, c => c.valor);
  const taxas = soma(cobs, c => c.taxa);
  const impostos = receita * IMPOSTO;
  const custo = soma(forn, f => custoBRL(f, variacao));
  const margem = receita - taxas - impostos - custo;
  const contrib = contribuicaoPorPax(v, variacao);
  const equilibrio = contrib > 0 ? Math.ceil(custoFixo(v) / contrib) : Infinity;
  const lotado = (v.vagas - v.vendidos) * contrib + margem;
  return {
    receita, taxas, impostos, custo, margem, pctMargem: receita ? margem / receita : 0,
    recebido: soma(cobs.filter(c => c.status === 'RECEIVED'), c => c.liquido),
    aReceber: soma(cobs.filter(c => c.status === 'PENDING' || c.status === 'CONFIRMED'), c => c.liquido),
    vencido: soma(cobs.filter(c => c.status === 'OVERDUE'), c => c.valor),
    pago: soma(forn.filter(f => f.pago), f => custoBRL(f)), aPagar: soma(forn.filter(f => !f.pago), f => custoBRL(f, variacao)),
    equilibrio, margemLotada: lotado, pctLotada: lotado / (v.preco * v.vagas),
    ocupacao: v.vendidos / v.vagas, realizada: v.retorno < HOJE, cobs, forn,
  };
}

// Fluxo de caixa projetado para 2027
export function fluxo2027({ variacao = 0, taxaVendas = 0.6, inadimplencia = true, metaNovos = 60000 } = {}) {
  const base = mesChave(new Date(2027, 0, 1));
  const meses = Array.from({ length: 12 }, (_, i) => ({ mes: new Date(2027, i, 1), clientes: 0, novas: 0, novos: 0, fornecedores: 0, fixas: 0, impostos: 0 }));
  const inad = inadimplencia ? indicadoresGerais().pctInad : 0;
  let saldoIni = SALDO_HOJE;
  const lancar = (data, campo, valor) => {
    const k = mesChave(data) - base;
    if (k < 0) { if (data >= HOJE || campo === 'clientes') saldoIni += (campo === 'fornecedores' ? -valor : valor); return; }
    if (k < 12) meses[k][campo] += valor;
  };
  COBRANCAS.forEach(c => {
    if (c.status === 'PENDING') lancar(c.vencimento, 'clientes', c.liquido * (1 - inad));
    else if (c.status === 'CONFIRMED') lancar(c.vencimento, 'clientes', c.liquido);
  });
  FORNECEDORES.filter(f => !f.pago).forEach(f => lancar(f.vencimento, 'fornecedores', custoBRL(f, variacao)));
  // Vagas que ainda podem ser vendidas (premissa ajustável)
  VIAGENS.filter(v => v.dataSaida > HOJE).forEach(v => {
    const extra = Math.round((v.vagas - v.vendidos) * taxaVendas);
    if (!extra) return;
    const fim = mesChave(maisDias(v.dataSaida, -30)) - base;
    if (fim < 0) return;
    const parcela = extra * v.preco * 0.98 / (fim + 1);
    for (let k = 0; k <= fim; k++) meses[k].novas += parcela;
    meses[fim].fornecedores += extra * custoPorPax(v, variacao);
  });
  // Grupos ainda não lançados (2027/2028): vendas mensais com custo de 80% pago 3 meses depois
  meses.forEach((m, k) => { if (k >= 1) { m.novos = metaNovos * 0.35; if (k >= 4) m.fornecedores += metaNovos * 0.35 * 0.8; } });
  const fixoMes = soma(DESPESAS_FIXAS, d => d[1]);
  // Dezembro/2026 restante: fixas ainda não pagas
  saldoIni -= fixoMes * 0.5;
  let saldo = saldoIni;
  meses.forEach(m => {
    m.fixas = fixoMes;
    m.impostos = (m.clientes + m.novas + m.novos) * IMPOSTO;
    m.entradas = m.clientes + m.novas + m.novos;
    m.saidas = m.fornecedores + m.fixas + m.impostos;
    m.resultado = m.entradas - m.saidas;
    saldo += m.resultado; m.saldo = saldo;
  });
  return { saldoInicial: saldoIni, meses };
}

export function indicadoresGerais() {
  const vencidas = COBRANCAS.filter(c => c.vencimento < HOJE);
  const atrasadas = vencidas.filter(c => c.status === 'OVERDUE');
  const mesAtual = mesChave(HOJE);
  return {
    pctInad: soma(atrasadas, c => c.valor) / Math.max(1, soma(vencidas.filter(c => c.forma !== 'CREDIT_CARD'), c => c.valor)),
    vencido: soma(atrasadas, c => c.valor), qtdVencidas: atrasadas.length,
    recebidoMes: soma(COBRANCAS.filter(c => c.status === 'RECEIVED' && mesChave(c.pagoEm) === mesAtual), c => c.liquido),
    aReceber12: soma(COBRANCAS.filter(c => (c.status === 'PENDING' || c.status === 'CONFIRMED') && c.vencimento < maisMeses(HOJE, 12)), c => c.liquido),
  };
}

// Exposição cambial: o que ainda falta pagar em moeda estrangeira
export function exposicao(moeda) {
  const itens = FORNECEDORES.filter(f => f.moeda === moeda);
  const abertos = itens.filter(f => !f.pago);
  const pagos = itens.filter(f => f.pago);
  const semTrava = abertos.filter(f => !f.travado);
  const vendaCot = soma(abertos, f => f.valor * viagemPor(f.viagem).cot);
  const atual = soma(abertos, f => custoBRL(f));
  return {
    itens, abertos, totalPago: soma(pagos, f => f.valor), pagoBRL: soma(pagos, f => custoBRL(f)),
    cotMediaPaga: soma(pagos, f => custoBRL(f)) / Math.max(1, soma(pagos, f => f.valor)),
    aberto: soma(abertos, f => f.valor), semTrava: soma(semTrava, f => f.valor),
    impacto5: soma(semTrava, f => f.valor) * COTACAO[moeda] * 0.05,
    difVenda: atual - vendaCot, // positivo = custa mais do que o previsto no preço
  };
}

// Indicadores por cliente
export function perfilCliente(c) {
  const vendas = VENDAS.filter(v => v.cliente === c.id);
  const cobs = COBRANCAS.filter(x => x.cliente === c.id);
  const vencidas = cobs.filter(x => x.vencimento < HOJE && x.forma !== 'CREDIT_CARD');
  const emDia = vencidas.filter(x => x.status === 'RECEIVED' && x.pagoEm <= x.vencimento).length;
  const viagens = vendas.map(v => viagemPor(v.viagem));
  const passadas = viagens.filter(v => v.dataSaida < HOJE).map(v => v.dataSaida).concat(c.historico.map(h => dia(h[1])));
  const futuras = viagens.filter(v => v.dataSaida >= HOJE).sort((a, b) => a.dataSaida - b.dataSaida);
  const formas = {}; vendas.forEach(v => formas[v.forma] = (formas[v.forma] || 0) + 1);
  const p = {
    c, vendas, cobs, viagens,
    total: soma(vendas, v => v.total) + soma(c.historico, h => h[2]),
    qtd: vendas.length + c.historico.length,
    ultima: passadas.length ? new Date(Math.max(...passadas)) : null,
    proxima: futuras[0] || null,
    forma: Object.keys(formas).sort((a, b) => formas[b] - formas[a])[0] || null,
    pontualidade: vencidas.length ? emDia / vencidas.length : null,
    aberto: soma(cobs.filter(x => x.status !== 'RECEIVED'), x => x.valor),
    vencido: soma(cobs.filter(x => x.status === 'OVERDUE'), x => x.valor),
  };
  p.ticket = p.total / Math.max(1, p.qtd);
  const meses = p.ultima ? (HOJE - p.ultima) / (30.4 * 864e5) : 99;
  if (p.vencido > 0 || (p.pontualidade !== null && p.pontualidade < 0.8)) p.seg = 'atencao';
  else if (p.total >= 30000 && p.qtd >= 3) p.seg = 'vip';
  else if (p.qtd >= 2) p.seg = 'fiel';
  else p.seg = 'novo';
  if (p.seg !== 'atencao' && !p.proxima && meses > 12) p.seg = 'inativo';
  p.sugestao = sugestao(p, meses);
  return p;
}
export const SEGMENTOS = {
  vip: ['VIP', 'Gastou mais de R$ 30 mil e fez 3 viagens ou mais'],
  fiel: ['Fiel', 'Já viajou 2 vezes ou mais e paga em dia'],
  novo: ['Novo', 'Primeira viagem com a agência'],
  inativo: ['Sem viagem há +12 meses', 'Bom histórico, mas nada marcado'],
  atencao: ['Atenção', 'Parcela vencida ou pontualidade abaixo de 80%'],
};
export function sugestao(p, meses) {
  switch (p.seg) {
    case 'atencao': return p.vencido > 0 ? 'Cobrar parcela vencida antes de nova venda; na próxima, pedir entrada maior ou cartão' : 'Próxima venda com entrada maior ou no cartão';
    case 'vip': return p.proxima ? 'Pré-venda exclusiva do próximo grupo + 5% no Pix à vista' : 'Ligar com convite pessoal para a pré-venda de 2027';
    case 'fiel': return p.forma === 'PIX' ? 'Oferecer 5% de desconto à vista no Pix' : 'Parcelar em até 10x sem juros no cartão';
    case 'inativo': return `Campanha de reativação: última viagem há ${Math.round(meses)} meses`;
    default: return 'Indicar um roteiro parecido e pedir indicação de amigos';
  }
}
