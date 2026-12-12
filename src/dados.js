// Dados fictícios gerados de forma determinística (mesma semente = mesmos dados).
// Em produção, as cobranças viriam da API do Asaas (GET /v3/payments) e o resto de cadastros da agência.
const HOJE = new Date(2026, 11, 12);
let SALDO_HOJE; // banco + saldo no Asaas (calculado no fim deste arquivo)
const RESERVA_MINIMA = 60000;
const IMPOSTO = 0.06; // Simples sobre a receita
const COTACAO = { BRL: 1, USD: 5.48, EUR: 5.92 };
const DESPESAS_FIXAS = [
  ['Equipe (salários e encargos)', 16800], ['Aluguel e condomínio', 3200], ['Marketing e anúncios', 3500],
  ['Contabilidade', 1200], ['Sistemas e telefonia', 900],
];
const TAXAS = { PIX: v => 1.99, BOLETO: v => 1.99, CREDIT_CARD: v => v * 0.0299 + 0.49 };
const FORMA = { PIX: 'Pix', BOLETO: 'Boleto', CREDIT_CARD: 'Cartão' };

function semente(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = semente(20261212);
const sorteia = a => a[Math.floor(rnd() * a.length)];
const entre = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const dia = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
const maisDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const maisMeses = (d, n) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; };

// custos: [descrição, moeda, valor, 'pax' (por passageiro) ou 'fixo']
const VIAGENS = [
  { id: 'GRA26', nome: 'Natal Luz em Gramado', destino: 'Gramado, RS', saida: '2026-11-20', dias: 5, vagas: 30, preco: 4890, moeda: 'BRL', vendidos: 29,
    custos: [['Aéreo', 'BRL', 1350, 'pax'], ['Hotel', 'BRL', 1280, 'pax'], ['Passeios e ingressos', 'BRL', 620, 'pax'], ['Guia acompanhante', 'BRL', 3800, 'fixo']] },
  { id: 'EUR26', nome: 'Europa Clássica', destino: 'Paris, Londres e Amsterdã', saida: '2026-10-05', dias: 15, vagas: 24, preco: 18900, moeda: 'EUR', cot: 5.71, vendidos: 24,
    custos: [['Aéreo', 'BRL', 5200, 'pax'], ['Hotéis', 'EUR', 1150, 'pax'], ['Receptivo e traslados', 'EUR', 380, 'pax'], ['Seguro viagem', 'BRL', 290, 'pax'], ['Guia acompanhante', 'BRL', 9500, 'fixo']] },
  { id: 'JER27', nome: 'Jericoacoara', destino: 'Jijoca, CE', saida: '2027-01-18', dias: 7, vagas: 28, preco: 5490, moeda: 'BRL', vendidos: 26,
    custos: [['Aéreo', 'BRL', 1650, 'pax'], ['Pousada', 'BRL', 1480, 'pax'], ['Buggy e passeios', 'BRL', 540, 'pax'], ['Guia acompanhante', 'BRL', 4200, 'fixo']] },
  { id: 'ATA27', nome: 'Deserto do Atacama', destino: 'San Pedro de Atacama, Chile', saida: '2027-03-10', dias: 8, vagas: 20, preco: 11900, moeda: 'USD', cot: 5.39, travado: true, vendidos: 17,
    custos: [['Aéreo', 'BRL', 3100, 'pax'], ['Hotel', 'USD', 620, 'pax'], ['Passeios e receptivo', 'USD', 430, 'pax'], ['Seguro viagem', 'BRL', 180, 'pax'], ['Guia acompanhante', 'BRL', 6000, 'fixo']] },
  { id: 'PTE27', nome: 'Portugal e Espanha', destino: 'Lisboa, Porto, Madri e Sevilha', saida: '2027-04-22', dias: 14, vagas: 26, preco: 19800, moeda: 'EUR', cot: 5.84, travado: true, vendidos: 19,
    custos: [['Aéreo', 'BRL', 5400, 'pax'], ['Hotéis', 'EUR', 1180, 'pax'], ['Receptivo e traslados', 'EUR', 420, 'pax'], ['Seguro viagem', 'BRL', 310, 'pax'], ['Guia acompanhante', 'BRL', 9800, 'fixo']] },
  { id: 'MAC27', nome: 'Machu Picchu e Cusco', destino: 'Cusco, Peru', saida: '2027-05-15', dias: 9, vagas: 18, preco: 12400, moeda: 'USD', cot: 5.44, vendidos: 11,
    custos: [['Aéreo', 'BRL', 3600, 'pax'], ['Hotéis', 'USD', 540, 'pax'], ['Trem e ingressos', 'USD', 520, 'pax'], ['Receptivo', 'USD', 150, 'pax'], ['Seguro viagem', 'BRL', 190, 'pax'], ['Guia acompanhante', 'BRL', 6200, 'fixo']] },
  { id: 'BAR27', nome: 'Bariloche nas férias', destino: 'Bariloche, Argentina', saida: '2027-07-12', dias: 7, vagas: 32, preco: 9800, moeda: 'USD', cot: 5.31, vendidos: 18,
    custos: [['Aéreo', 'BRL', 2900, 'pax'], ['Hotel', 'USD', 560, 'pax'], ['Ski e passeios', 'USD', 380, 'pax'], ['Traslados', 'USD', 90, 'pax'], ['Seguro viagem', 'BRL', 160, 'pax'], ['Guia acompanhante', 'BRL', 5200, 'fixo']] },
  { id: 'ITA27', nome: 'Itália: Roma, Florença e Veneza', destino: 'Itália', saida: '2027-09-08', dias: 12, vagas: 24, preco: 22500, moeda: 'EUR', cot: 5.90, vendidos: 9,
    custos: [['Aéreo', 'BRL', 5600, 'pax'], ['Hotéis', 'EUR', 1350, 'pax'], ['Receptivo e ingressos', 'EUR', 520, 'pax'], ['Seguro viagem', 'BRL', 290, 'pax'], ['Guia acompanhante', 'BRL', 9800, 'fixo']] },
  { id: 'EGI27', nome: 'Egito e cruzeiro no Nilo', destino: 'Cairo, Luxor e Assuã', saida: '2027-10-20', dias: 11, vagas: 16, preco: 24900, moeda: 'USD', cot: 5.46, vendidos: 3,
    custos: [['Aéreo', 'BRL', 7400, 'pax'], ['Hotéis e cruzeiro', 'USD', 1650, 'pax'], ['Receptivo e ingressos', 'USD', 480, 'pax'], ['Seguro viagem', 'BRL', 340, 'pax'], ['Guia acompanhante', 'BRL', 8800, 'fixo']] },
];
VIAGENS.forEach(v => { v.dataSaida = dia(v.saida); v.retorno = maisDias(v.dataSaida, v.dias); v.cot = v.cot || 1; });

// Clientes fictícios
const NOMES = ['Ana', 'Beatriz', 'Carla', 'Daniela', 'Eduarda', 'Fernanda', 'Gabriela', 'Helena', 'Isabela', 'Juliana', 'Larissa', 'Marina', 'Natália', 'Patrícia', 'Renata', 'Sandra', 'Tatiane', 'Vera', 'Lúcia', 'Márcia', 'Rosana', 'Cláudia',
  'André', 'Bruno', 'Carlos', 'Diego', 'Eduardo', 'Fábio', 'Gustavo', 'Henrique', 'Igor', 'João', 'Leandro', 'Marcelo', 'Nelson', 'Otávio', 'Paulo', 'Ricardo', 'Sérgio', 'Thiago', 'Vinícius', 'Roberto', 'Antônio'];
const SOBRENOMES = ['Almeida', 'Barbosa', 'Cardoso', 'Duarte', 'Esteves', 'Ferraz', 'Gonçalves', 'Hoffmann', 'Lacerda', 'Machado', 'Nogueira', 'Pacheco', 'Queiroz', 'Rezende', 'Siqueira', 'Teixeira', 'Vasconcelos', 'Zanetti', 'Moura', 'Peixoto', 'Brandão', 'Coelho', 'Fontes', 'Guimarães'];
const CIDADES = ['Porto Alegre', 'Canoas', 'Novo Hamburgo', 'Caxias do Sul', 'Florianópolis', 'Curitiba', 'São Leopoldo', 'Gravataí'];
const HISTORICO = [['Ushuaia e Patagônia', '2025-08-10', 14900], ['Nordeste: Maragogi', '2025-05-02', 5200], ['Serra Gaúcha', '2024-07-15', 3900], ['Buenos Aires', '2024-04-20', 6800], ['Lisboa e Porto', '2023-10-01', 16500], ['Bonito, MS', '2025-01-20', 5900], ['Santiago e vinícolas', '2023-09-12', 8700]];

const CLIENTES = [];
const usados = new Set();
for (let i = 0; i < 112; i++) {
  let nome; do { nome = sorteia(NOMES) + ' ' + sorteia(SOBRENOMES); } while (usados.has(nome)); usados.add(nome);
  const c = { id: 'cus_' + (100000 + i * 37).toString(36), nome, cidade: sorteia(CIDADES), atrasa: rnd() < 0.11, fiel: i < 22, historico: [], desde: null };
  const nh = c.fiel ? entre(1, 3) : (rnd() < 0.3 ? 1 : 0);
  for (let k = 0; k < nh; k++) { const h = sorteia(HISTORICO); if (!c.historico.find(x => x[0] === h[0])) c.historico.push(h); }
  CLIENTES.push(c);
}

// Vendas e cobranças (como o Asaas devolve em /v3/payments)
const VENDAS = [];
const COBRANCAS = [];
let seq = 1;
function criarVenda(v, c, dataVenda) {
  const r = rnd();
  const forma = r < 0.36 ? 'PIX' : r < 0.78 ? 'CREDIT_CARD' : 'BOLETO';
  const limite = maisDias(v.dataSaida, -30);
  let n = Math.max(1, Math.min(10, Math.round((limite - dataVenda) / (30 * 864e5))));
  let total = v.preco;
  if (forma === 'PIX' && rnd() < 0.45) { n = 1; total = Math.round(v.preco * 0.95); }
  const venda = { id: 'V' + (seq++), viagem: v.id, cliente: c.id, data: dataVenda, forma, parcelas: n, total };
  VENDAS.push(venda);
  const valor = Math.round(total / n * 100) / 100;
  for (let p = 0; p < n; p++) {
    const venc = maisMeses(dataVenda, p);
    const cob = { id: 'pay_' + (7310000 + COBRANCAS.length * 13).toString(36), venda: venda.id, viagem: v.id, cliente: c.id, forma, parcela: p + 1, de: n,
      valor, taxa: Math.round(TAXAS[forma](valor) * 100) / 100, vencimento: venc, status: 'PENDING', pagoEm: null,
      descricao: `${v.nome} · parcela ${p + 1}/${n}` };
    cob.liquido = Math.round((cob.valor - cob.taxa) * 100) / 100;
    if (venc < HOJE) {
      const atraso = c.atrasa && forma !== 'CREDIT_CARD';
      if (atraso && (HOJE - venc) < 50 * 864e5 && rnd() < 0.75) cob.status = 'OVERDUE';
      else { cob.status = 'RECEIVED'; cob.pagoEm = maisDias(venc, atraso ? entre(2, 15) : (rnd() < 0.08 ? entre(1, 3) : 0)); if (cob.pagoEm > HOJE) cob.pagoEm = new Date(HOJE); }
    } else if (forma === 'CREDIT_CARD') cob.status = 'CONFIRMED';
    COBRANCAS.push(cob);
  }
  return venda;
}
VIAGENS.forEach(v => {
  const ini = maisDias(v.dataSaida, -330), fim = new Date(Math.min(HOJE, maisDias(v.dataSaida, -25)));
  const ja = new Set();
  for (let i = 0; i < v.vendidos; i++) {
    let c; do { c = rnd() < 0.42 ? CLIENTES[entre(0, 21)] : CLIENTES[entre(22, CLIENTES.length - 1)]; } while (ja.has(c.id)); ja.add(c.id);
    const d = new Date(ini.getTime() + rnd() * (fim - ini)); d.setHours(0, 0, 0, 0);
    criarVenda(v, c, d);
  }
});
// clientes sem nenhuma venda e sem histórico recebem uma viagem antiga (cadastro existente)
CLIENTES.forEach(c => { if (!VENDAS.some(x => x.cliente === c.id) && !c.historico.length) c.historico.push(sorteia(HISTORICO)); });

// Contas a pagar a fornecedores: sinal de 30% e saldo de 70% trinta dias antes da saída
const FORNECEDORES = [];
VIAGENS.forEach(v => {
  v.custos.forEach(([desc, moeda, valor, tipo], i) => {
    const qtd = tipo === 'pax' ? v.vendidos : 1;
    const total = valor * qtd;
    const sinal = new Date(Math.max(maisDias(v.dataSaida, -200), maisDias(HOJE, -400)));
    [[0.3, sinal, 'Sinal'], [0.7, maisDias(v.dataSaida, -30), 'Saldo']].forEach(([pct, venc, etapa]) => {
      const f = { id: `${v.id}-${i}-${etapa}`, viagem: v.id, descricao: desc, etapa, moeda, valor: Math.round(total * pct), vencimento: venc, tipo,
        travado: moeda !== 'BRL' && !!v.travado, cotTravada: v.cot, pago: venc < HOJE, cotPaga: null };
      if (f.pago) f.cotPaga = moeda === 'BRL' ? 1 : (v.travado ? v.cot : Math.round(v.cot * (1 + (rnd() - 0.35) * 0.06) * 100) / 100);
      FORNECEDORES.push(f);
    });
  });
});

// Saldo de hoje: caixa próprio da agência + o que os clientes já pagaram das viagens futuras e ainda não foi repassado
SALDO_HOJE = Math.round((128000
  + COBRANCAS.filter(c => c.status === 'RECEIVED' && VIAGENS.find(v => v.id === c.viagem).dataSaida > HOJE).reduce((s, c) => s + c.liquido, 0)
  - FORNECEDORES.filter(f => f.pago && VIAGENS.find(v => v.id === f.viagem).dataSaida > HOJE).reduce((s, f) => s + f.valor * f.cotPaga, 0)) / 100) * 100;

export { HOJE, SALDO_HOJE, RESERVA_MINIMA, IMPOSTO, COTACAO, DESPESAS_FIXAS, TAXAS, FORMA, VIAGENS, CLIENTES, VENDAS, COBRANCAS, FORNECEDORES, HISTORICO, criarVenda, sorteia, dia, maisDias, maisMeses };
