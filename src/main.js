import './estilo.css';
import { gsap } from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { ArrowRight, ArrowLeft, RefreshCw, Download, X } from 'lucide-static';
import { HOJE, SALDO_HOJE, RESERVA_MINIMA, COTACAO, FORMA, VIAGENS, CLIENTES, VENDAS, COBRANCAS, FORNECEDORES, criarVenda, sorteia, dia, maisDias } from './dados.js';
import { viagemPor, clientePor, soma, cotacaoDe, custoBRL, resumoViagem, fluxo2027, indicadoresGerais, exposicao, perfilCliente, SEGMENTOS } from './calculos.js';

gsap.registerPlugin(DrawSVGPlugin);
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
const ic = (svg, cls = '') => String(svg).replace(/class="[^"]*"/, `class="icone ${cls}" aria-hidden="true"`).replace('stroke-width="2"', 'stroke-width="1.5"');

// ---------- formatação ----------
const brl = (v, d = 0) => (v < 0 ? '−' : '') + 'R$ ' + Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const mil = v => (v < 0 ? '−' : '') + 'R$ ' + (Math.abs(v) >= 1e6 ? (Math.abs(v) / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' mi' : Math.round(Math.abs(v) / 1000).toLocaleString('pt-BR') + ' mil');
const moeda = (v, m) => ({ BRL: 'R$ ', USD: 'US$ ', EUR: '€ ' }[m]) + Math.round(v).toLocaleString('pt-BR');
const pct = v => (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
const cot = v => v.toFixed(2).replace('.', ',');
const dt = d => d ? d.toLocaleDateString('pt-BR') : '—';
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mesAno = d => MESES[d.getMonth()] + '/' + String(d.getFullYear()).slice(2);
const STATUS = { RECEIVED: ['Recebida', 'cheio'], CONFIRMED: ['Confirmada', ''], PENDING: ['Aguardando', ''], OVERDUE: ['Vencida', 'alerta'] };
const estado_ = (t, c = '') => `<span class="estado ${c}">${t}</span>`;
const trilho = (v, alerta) => `<div class="trilho ${alerta ? 'alerta' : ''}"><i style="width:${Math.min(100, Math.max(0, v * 100))}%"></i></div>`;
const numero = (rot, val, sub = '', atencao = false) => `<div class="${atencao ? 'atencao' : ''}"><span class="meta">${rot}</span><b>${val}</b>${sub ? `<span class="meta">${sub}</span>` : ''}</div>`;
const abertura = (n, nome, titulo, texto, extra = '') => `<section class="abertura"><div><p class="folha"><b>Quadro ${String(n).padStart(2, '0')}</b> ${nome}</p><h1>${titulo}</h1></div><div><p>${texto}</p>${extra}</div></section>`;

const estado = { extrato: { busca: '', status: '', forma: '', viagem: '', pag: 0 }, fluxo: { variacao: 0, taxaVendas: 0.6, inadimplencia: true, metaNovos: 60000 }, clientes: { seg: '', busca: '', ord: 'total' } };
let ultimaSinc = new Date(); ultimaSinc.setMinutes(ultimaSinc.getMinutes() - 7);

// ---------- navegação ----------
const TELAS = { inicio: telaInicio, extrato: telaExtrato, viagens: telaViagens, fluxo: telaFluxo, cambio: telaCambio, clientes: telaClientes };
const ligar = {};
function abrir(animar = true) {
  const t = (location.hash.slice(1) || 'inicio').split('/')[0];
  const fn = TELAS[t] || telaInicio;
  document.querySelectorAll('#menu a').forEach(a => a.classList.toggle('ativo', a.dataset.t === t));
  $('#tela').innerHTML = fn();
  ligar[t] && ligar[t]();
  $('#ultimaSinc').textContent = 'Asaas sincronizado às ' + ultimaSinc.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (animar) { window.scrollTo(0, 0); animarEntrada(); }
}
window.addEventListener('hashchange', () => abrir());
$('#btnSinc').innerHTML = ic(RefreshCw) + 'Sincronizar';

function animarEntrada() {
  if (calmo) return;
  gsap.from('.abertura > *, .numeros > div, .premissas > label', { y: 14, opacity: 0, duration: 0.6, stagger: 0.04, ease: 'power3.out' });
  gsap.from('.bloco', { y: 18, opacity: 0, duration: 0.6, stagger: 0.08, delay: 0.15, ease: 'power3.out' });
  document.querySelectorAll('.numeros b[data-v]').forEach(el => {
    const alvo = +el.dataset.v, fmt = el.dataset.f, o = { v: 0 };
    gsap.to(o, { v: alvo, duration: 1.1, ease: 'power2.out', onUpdate: () => el.textContent = fmt === 'pct' ? pct(o.v) : brl(o.v) });
  });
  gsap.from('.graf .ent, .graf .sai', { scaleY: 0, transformOrigin: '50% 100%', duration: 0.7, stagger: 0.015, ease: 'power2.out', delay: 0.2 });
  gsap.from('.graf .linha', { drawSVG: 0, duration: 1.4, ease: 'power1.inOut', delay: 0.45 });
  gsap.from('.graf circle', { scale: 0, transformOrigin: '50% 50%', duration: 0.3, stagger: 0.05, delay: 0.9 });
  gsap.from('.trilho i', { scaleX: 0, duration: 0.9, ease: 'power3.out', stagger: 0.03, delay: 0.2 });
}
const contar = (v, f = 'brl') => `data-v="${v}" data-f="${f}"`;

// ---------- gráfico ----------
function grafico(meses, { altura = 300 } = {}) {
  const W = 960, H = altura, m = { e: 58, d: 12, t: 16, b: 30 };
  const vals = meses.flatMap(x => [x.entradas, x.saidas, x.saldo]);
  const max = Math.max(...vals) * 1.05, min = Math.min(0, ...vals);
  const y = v => m.t + (H - m.t - m.b) * (1 - (v - min) / (max - min || 1));
  const bw = (W - m.e - m.d) / meses.length;
  let s = `<svg viewBox="0 0 ${W} ${H}" class="graf" role="img" aria-label="Entradas, saídas e saldo por mês">`;
  for (let i = 0; i <= 4; i++) { const v = min + (max - min) * i / 4; s += `<line x1="${m.e}" x2="${W - m.d}" y1="${y(v)}" y2="${y(v)}" class="grade"/><text x="${m.e - 10}" y="${y(v) + 4}" text-anchor="end">${Math.round(v / 1000)} mil</text>`; }
  s += `<line x1="${m.e}" x2="${W - m.d}" y1="${y(RESERVA_MINIMA)}" y2="${y(RESERVA_MINIMA)}" class="reserva"/><text x="${W - m.d}" y="${y(RESERVA_MINIMA) - 6}" text-anchor="end" style="fill:#c2401a">reserva mínima</text>`;
  meses.forEach((x, i) => {
    const cx = m.e + bw * i + bw / 2, w = Math.min(16, bw / 3.2);
    s += `<rect class="ent" x="${cx - w - 1}" y="${y(x.entradas)}" width="${w}" height="${Math.max(0, y(0) - y(x.entradas))}"><title>Entradas ${brl(x.entradas)}</title></rect>`;
    s += `<rect class="sai" x="${cx + 1}" y="${y(x.saidas)}" width="${w}" height="${Math.max(0, y(0) - y(x.saidas))}"><title>Saídas ${brl(x.saidas)}</title></rect>`;
    s += `<text x="${cx}" y="${H - 8}" text-anchor="middle">${mesAno(x.mes)}</text>`;
  });
  const pts = meses.map((x, i) => `${m.e + bw * i + bw / 2},${y(x.saldo)}`).join(' ');
  s += `<polyline points="${pts}" class="linha"/>` + meses.map((x, i) => `<circle cx="${m.e + bw * i + bw / 2}" cy="${y(x.saldo)}" r="4" class="${x.saldo < RESERVA_MINIMA ? 'abaixo' : ''}"><title>Saldo ${brl(x.saldo)}</title></circle>`).join('');
  return s + `</svg><div class="legenda meta"><span><i style="background:#1b1c1e"></i>Entradas</span><span><i style="background:#d3d8d6"></i>Saídas</span><span><i style="background:#c2401a;height:2px"></i>Saldo no fim do mês</span></div>`;
}

// ---------- Quadro 01: visão geral ----------
function pontosDeAtencao() {
  const a = [], g = indicadoresGerais();
  if (g.qtdVencidas) {
    const n = new Set(COBRANCAS.filter(c => c.status === 'OVERDUE').map(c => c.cliente)).size;
    a.push([true, `${g.qtdVencidas} parcelas vencidas somam ${brl(g.vencido)}`, `São ${n} clientes. Em Clientes › Atenção está a lista de quem cobrar.`, '#clientes']);
  }
  VIAGENS.filter(v => v.dataSaida > HOJE).forEach(v => {
    const r = resumoViagem(v);
    if (r.pctLotada < 0.08) a.push([true, `${v.nome} dá ${pct(r.pctLotada)} de margem mesmo lotada`, v.travado ? 'Os custos subiram acima do preço de venda.' : `O preço foi montado com o ${v.moeda === 'USD' ? 'dólar' : 'euro'} a ${cot(v.cot)}, e o câmbio não foi travado. Hoje está a ${cot(COTACAO[v.moeda])}.`, '#viagens/' + v.id]);
    else if (v.vendidos < r.equilibrio && (v.dataSaida - HOJE) < 240 * 864e5) a.push([false, `${v.nome}: ${v.vendidos} vendidos, empata com ${r.equilibrio}`, `Sai em ${dt(v.dataSaida)}. Faltam ${r.equilibrio - v.vendidos} passageiros só para cobrir guia e custos fixos.`, '#viagens/' + v.id]);
  });
  ['USD', 'EUR'].forEach(m => { const e = exposicao(m); if (e.semTrava > 0) a.push([false, `${moeda(e.semTrava, m)} a pagar sem câmbio travado`, `Cada 5% de alta no ${m === 'USD' ? 'dólar' : 'euro'} custa ${brl(e.impacto5)} a mais.`, '#cambio']); });
  const f = fluxo2027(estado.fluxo), pior = f.meses.reduce((p, x) => x.saldo < p.saldo ? x : p);
  if (pior.saldo < RESERVA_MINIMA) a.push([true, `Em ${MESES_LONGOS[pior.mes.getMonth()]} o caixa fica em ${brl(pior.saldo)}`, `Abaixo da reserva mínima de ${brl(RESERVA_MINIMA)}. Dá tempo de antecipar vendas ou renegociar prazos.`, '#fluxo']);
  const inat = CLIENTES.map(perfilCliente).filter(p => p.seg === 'inativo' && p.total > 12000).length;
  if (inat) a.push([false, `${inat} bons clientes sem viagem há mais de um ano`, 'Cada um já gastou mais de R$ 12 mil com a agência. Cabe uma campanha de reativação.', '#clientes']);
  return a;
}
function telaInicio() {
  const g = indicadoresGerais(), f = fluxo2027(estado.fluxo), pontos = pontosDeAtencao();
  const futuras = VIAGENS.filter(v => v.dataSaida > HOJE).map(v => [v, resumoViagem(v)]);
  const margem = soma(futuras, ([, r]) => r.margemLotada) / soma(futuras, ([v]) => v.preco * v.vagas);
  const adiantado = soma(futuras, ([, r]) => r.recebido) - soma(futuras, ([, r]) => r.pago);
  return abertura(1, 'Visão geral · dados de ' + dt(HOJE),
    `O caixa fecha 2027 em ${mil(f.meses[11].saldo)}, e ${pontos.length} pontos pedem atenção`,
    `${mil(adiantado)} do saldo de hoje é dinheiro que os clientes já pagaram e que ainda vai para hotéis, aéreo e receptivos. O painel separa isso para a agência não gastar o que já tem dono.`)
  + `<div class="numeros">
    <div><span class="meta">Saldo hoje, banco + Asaas</span><b ${contar(SALDO_HOJE)}>${brl(SALDO_HOJE)}</b><span class="meta">${mil(adiantado)} já têm destino</span></div>
    <div><span class="meta">Recebido em dezembro</span><b ${contar(g.recebidoMes)}>${brl(g.recebidoMes)}</b><span class="meta">líquido de taxas</span></div>
    <div><span class="meta">A receber em 12 meses</span><b ${contar(g.aReceber12)}>${brl(g.aReceber12)}</b><span class="meta">parcelas no Asaas</span></div>
    <div class="${g.pctInad > 0.03 ? 'atencao' : ''}"><span class="meta">Inadimplência</span><b ${contar(g.pctInad, 'pct')}>${pct(g.pctInad)}</b><span class="meta">${brl(g.vencido)} vencidos</span></div>
    <div><span class="meta">Margem prevista 2027</span><b ${contar(margem, 'pct')}>${pct(margem)}</b><span class="meta">se os grupos lotarem</span></div>
  </div>
  <section class="bloco duas-larga">
    <div><div class="bloco-cab"><h2>O que pede atenção</h2></div><div class="pontos">${pontos.map(([grave, t, d, l], i) => `<a href="${l}" class="${grave ? 'grave' : ''}"><span class="meta">${String(i + 1).padStart(2, '0')}</span><span><b>${t}</b><span class="txt">${d}</span></span>${ic(ArrowRight)}</a>`).join('')}</div></div>
    <div><div class="bloco-cab"><h2>Caixa de 2027</h2><a href="#fluxo" class="meta">abrir projeção →</a></div>${grafico(f.meses, { altura: 330 })}</div>
  </section>
  <section class="bloco"><div class="bloco-cab"><h2>Próximas saídas</h2><a href="#viagens" class="meta">todas as viagens →</a></div>
  <table><thead><tr><th>Viagem</th><th>Saída</th><th>Ocupação</th><th class="n">Vendido</th><th class="n">Recebido</th><th class="n">Margem hoje</th></tr></thead><tbody>
    ${futuras.map(([v, r]) => `<tr class="clicavel" onclick="location.hash='viagens/${v.id}'"><td><b>${v.nome}</b><small>${v.destino}</small></td><td class="num">${dt(v.dataSaida)}</td><td>${trilho(r.ocupacao)}<span class="meta">${v.vendidos} de ${v.vagas}</span></td><td class="n">${brl(r.receita)}</td><td class="n">${pct(r.recebido / r.receita)}</td><td class="n ${r.pctMargem < 0.08 ? 'neg' : ''}">${pct(r.pctMargem)}</td></tr>`).join('')}
  </tbody></table></section>`;
}

// ---------- Quadro 02: extrato ----------
function filtrarExtrato() {
  const e = estado.extrato, b = e.busca.toLowerCase();
  return COBRANCAS.filter(c => (!e.status || c.status === e.status) && (!e.forma || c.forma === e.forma) && (!e.viagem || c.viagem === e.viagem)
    && (!b || clientePor(c.cliente).nome.toLowerCase().includes(b) || c.id.includes(b)))
    .sort((a, b) => (b.pagoEm || b.vencimento) - (a.pagoEm || a.vencimento));
}
function telaExtrato() {
  const e = estado.extrato, lista = filtrarExtrato(), por = 20, pags = Math.max(1, Math.ceil(lista.length / por));
  e.pag = Math.min(e.pag, pags - 1);
  const opt = (obj, sel) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${Array.isArray(v) ? v[0] : v}</option>`).join('');
  const taxas = soma(lista, c => c.taxa);
  return abertura(2, 'Extrato do Asaas', `${lista.length} cobranças, ${brl(taxas)} em taxas`,
    'Cada linha vem da API do Asaas: cliente, parcela, forma de pagamento, valor bruto, taxa e líquido. A viagem é ligada pela referência da cobrança, sem digitar nada.',
    `<button class="botao botao-linha" id="csv" style="margin-top:16px">${ic(Download)}Baixar CSV</button>`)
  + `<div class="numeros" style="--n:4">${numero('Valor bruto', brl(soma(lista, c => c.valor)))}${numero('Taxas do Asaas', brl(taxas, 2))}${numero('Líquido', brl(soma(lista, c => c.liquido)))}${numero('Vencidas no filtro', lista.filter(c => c.status === 'OVERDUE').length, '', lista.some(c => c.status === 'OVERDUE'))}</div>
  <section class="bloco"><div class="filtros">
    <input id="fBusca" placeholder="Buscar cliente ou código da cobrança" value="${e.busca}">
    <select id="fStatus"><option value="">Todos os status</option>${opt(STATUS, e.status)}</select>
    <select id="fForma"><option value="">Todas as formas</option>${opt(FORMA, e.forma)}</select>
    <select id="fViagem"><option value="">Todas as viagens</option>${opt(Object.fromEntries(VIAGENS.map(v => [v.id, v.nome])), e.viagem)}</select>
  </div>
  <table><thead><tr><th>Vencimento</th><th>Pago em</th><th>Cliente</th><th>Viagem e parcela</th><th>Forma</th><th class="n">Valor</th><th class="n">Taxa</th><th class="n">Líquido</th><th>Status</th></tr></thead><tbody>
  ${lista.slice(e.pag * por, e.pag * por + por).map(c => `<tr class="${c.novo ? 'novo' : ''}"><td class="num">${dt(c.vencimento)}</td><td class="num fraco">${dt(c.pagoEm)}</td><td><a href="javascript:void 0" data-cliente="${c.cliente}">${clientePor(c.cliente).nome}</a></td><td>${viagemPor(c.viagem).nome}<small class="meta">${c.parcela}/${c.de} · ${c.id}</small></td><td>${FORMA[c.forma]}</td><td class="n">${brl(c.valor, 2)}</td><td class="n fraco">${brl(c.taxa, 2)}</td><td class="n">${brl(c.liquido, 2)}</td><td>${estado_(...STATUS[c.status])}</td></tr>`).join('')}
  </tbody></table>
  <div class="paginas meta"><button class="botao botao-linha pequeno" id="ant" ${e.pag ? '' : 'disabled'}>${ic(ArrowLeft)}</button>página ${e.pag + 1} de ${pags}<button class="botao botao-linha pequeno" id="prox" ${e.pag < pags - 1 ? '' : 'disabled'}>${ic(ArrowRight)}</button></div></section>`;
}
ligar.extrato = () => {
  const e = estado.extrato, re = () => abrir(false);
  $('#fBusca').oninput = ev => { e.busca = ev.target.value; e.pag = 0; clearTimeout(e.t); e.t = setTimeout(() => { re(); const i = $('#fBusca'); i.focus(); i.setSelectionRange(99, 99); }, 250); };
  $('#fStatus').onchange = ev => { e.status = ev.target.value; e.pag = 0; re(); };
  $('#fForma').onchange = ev => { e.forma = ev.target.value; e.pag = 0; re(); };
  $('#fViagem').onchange = ev => { e.viagem = ev.target.value; e.pag = 0; re(); };
  $('#ant').onclick = () => { e.pag--; re(); }; $('#prox').onclick = () => { e.pag++; re(); };
  $('#csv').onclick = () => {
    const linhas = [['codigo', 'vencimento', 'pago_em', 'cliente', 'viagem', 'parcela', 'forma', 'valor', 'taxa', 'liquido', 'status']].concat(filtrarExtrato().map(c => [c.id, dt(c.vencimento), dt(c.pagoEm), clientePor(c.cliente).nome, viagemPor(c.viagem).nome, c.parcela + '/' + c.de, FORMA[c.forma], c.valor, c.taxa, c.liquido, STATUS[c.status][0]]));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + linhas.map(l => l.join(';')).join('\n')], { type: 'text/csv' })); a.download = 'extrato-asaas.csv'; a.click();
  };
};

// Sincronização simulada: chegam vendas novas e baixas de parcelas atrasadas
$('#btnSinc').onclick = () => {
  const btn = $('#btnSinc'); btn.disabled = true; btn.classList.add('girando'); btn.innerHTML = ic(RefreshCw) + 'Buscando';
  setTimeout(() => {
    let novas = 0, baixas = 0;
    const abertas = VIAGENS.filter(v => v.dataSaida > maisDias(HOJE, 60) && v.vendidos < v.vagas);
    for (let i = 0; i < 2; i++) {
      const v = sorteia(abertas), livres = CLIENTES.filter(c => !VENDAS.some(x => x.cliente === c.id && x.viagem === v.id));
      const venda = criarVenda(v, sorteia(livres), new Date(HOJE)); v.vendidos++;
      COBRANCAS.filter(c => c.venda === venda.id).forEach(c => { c.novo = true; novas++; });
      v.custos.forEach(([, , val, tipo], k) => { if (tipo === 'pax') FORNECEDORES.filter(f => f.id.startsWith(`${v.id}-${k}-`) && !f.pago).forEach(f => f.valor += Math.round(val * (f.etapa === 'Sinal' ? 0.3 : 0.7))); });
    }
    COBRANCAS.filter(c => c.status === 'OVERDUE').slice(0, 2).forEach(c => { c.status = 'RECEIVED'; c.pagoEm = new Date(HOJE); c.novo = true; baixas++; });
    ultimaSinc = new Date(); btn.disabled = false; btn.classList.remove('girando'); btn.innerHTML = ic(RefreshCw) + 'Sincronizar';
    avisar(`${novas} cobranças novas e ${baixas} parcelas atrasadas quitadas vieram do Asaas`);
    abrir(false);
  }, 1100);
};
function avisar(t) { const a = $('#aviso'); a.textContent = t; a.hidden = false; if (!calmo) gsap.fromTo(a, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35 }); clearTimeout(a.t); a.t = setTimeout(() => a.hidden = true, 4200); }

// ---------- Quadro 03: viagens ----------
function telaViagens() {
  const id = location.hash.split('/')[1];
  if (id && viagemPor(id)) return telaViagem(viagemPor(id));
  const todas = VIAGENS.slice().sort((a, b) => a.dataSaida - b.dataSaida).map(v => [v, resumoViagem(v)]);
  const fracas = todas.filter(([v, r]) => !r.realizada && r.pctLotada < 0.08).length;
  return abertura(3, 'Viagens em grupo', `${todas.filter(([, r]) => !r.realizada).length} grupos em venda, ${fracas} com margem apertada`,
    'O resultado de cada viagem junta o que entrou pelo Asaas, as taxas, os impostos e cada fornecedor. O ponto de equilíbrio mostra quantos passageiros pagam o guia e os custos fixos.')
  + `<section class="bloco viagens" style="padding-top:0"><div class="meta" style="display:grid;grid-template-columns:2.2fr 1fr 1.4fr 1fr 1fr 18px;gap:20px;padding:8px 0;border-bottom:1px solid #1b1c1e"><span>Viagem</span><span>Saída</span><span>Ocupação</span><span style="text-align:right">Receita</span><span style="text-align:right">Margem</span><span></span></div>
  ${todas.map(([v, r]) => `<a href="#viagens/${v.id}"><span><b>${v.nome}</b><span class="meta">${v.destino}${v.moeda !== 'BRL' ? ` · ${v.moeda} ${r.realizada ? 'quitado' : v.travado ? 'travado' : 'em aberto'}` : ''}</span></span>
    <span class="num">${dt(v.dataSaida)}${r.realizada ? '<small class="meta">realizada</small>' : ''}</span>
    <span>${trilho(r.ocupacao, v.vendidos < r.equilibrio)}<span class="meta">${v.vendidos} de ${v.vagas} · empata com ${isFinite(r.equilibrio) ? r.equilibrio : '—'}</span></span>
    <span class="n">${brl(r.receita)}</span><span class="n ${r.pctMargem < 0.08 ? 'neg' : ''}">${pct(r.pctMargem)}<small class="meta">${brl(r.margem)}</small></span>${ic(ArrowRight)}</a>`).join('')}</section>`;
}
function telaViagem(v) {
  const r = resumoViagem(v);
  const pax = VENDAS.filter(x => x.viagem === v.id).map(x => [x, clientePor(x.cliente), r.cobs.filter(c => c.venda === x.id)]);
  const linha = (rot, val, cls = '') => `<tr class="${cls}"><td>${rot}</td><td class="n">${brl(val)}</td><td class="n fraco">${r.receita ? pct(val / r.receita) : ''}</td></tr>`;
  const txt = r.realizada ? `Viagem realizada. Fechou com ${pct(r.pctMargem)} de margem.` : v.vendidos < r.equilibrio ? `Com ${v.vendidos} vendidos ainda não se paga. Empata com ${r.equilibrio} passageiros.` : `Já passou do ponto de equilíbrio (${r.equilibrio}). Se lotar, a margem vai a ${pct(r.pctLotada)}.`;
  return `<a href="#viagens" class="voltar meta">${ic(ArrowLeft)}todas as viagens</a>` + abertura(3, `Viagem · ${v.destino}`, v.nome, txt)
  + `<div class="numeros">${numero('Saída', dt(v.dataSaida), v.dias + ' dias')}${numero('Ocupação', v.vendidos + ' de ' + v.vagas, 'empata com ' + r.equilibrio)}${numero('Preço por pessoa', brl(v.preco), v.moeda !== 'BRL' ? `montado com ${v.moeda} a ${cot(v.cot)}` : 'custos em reais')}${numero('Margem hoje', pct(r.pctMargem), brl(r.margem), r.pctMargem < 0.08)}${numero(r.realizada ? 'Recebido' : 'Se lotar', r.realizada ? brl(r.recebido) : pct(r.pctLotada), r.realizada ? 'líquido' : brl(r.margemLotada), !r.realizada && r.pctLotada < 0.08)}</div>
  <section class="bloco duas-larga">
    <div><div class="bloco-cab"><h2>Resultado</h2></div><table><tbody>
      ${linha('Receita vendida', r.receita, 'total')}${linha('Taxas do Asaas', -r.taxas)}${linha('Impostos (6%)', -r.impostos)}${linha('Fornecedores', -r.custo)}${linha('Margem', r.margem, 'saldo')}
    </tbody></table>
    <div class="bloco-cab" style="margin-top:32px"><h2>Dinheiro</h2></div><table><tbody>
      <tr><td>Recebido dos clientes</td><td class="n">${brl(r.recebido)}</td></tr><tr><td>A receber</td><td class="n">${brl(r.aReceber)}</td></tr><tr><td>Vencido</td><td class="n ${r.vencido ? 'neg' : ''}">${brl(r.vencido)}</td></tr>
      <tr><td>Pago a fornecedores</td><td class="n">${brl(r.pago)}</td></tr><tr><td>A pagar</td><td class="n">${brl(r.aPagar)}</td></tr>
    </tbody></table></div>
    <div><div class="bloco-cab"><h2>Fornecedores</h2></div><table><thead><tr><th>Item</th><th>Vence</th><th class="n">Valor</th><th class="n">Cotação</th><th class="n">Em reais</th><th>Status</th></tr></thead><tbody>
      ${r.forn.map(f => `<tr><td>${f.descricao}<small>${f.etapa}</small></td><td class="num">${dt(f.vencimento)}</td><td class="n">${moeda(f.valor, f.moeda)}</td><td class="n fraco">${f.moeda === 'BRL' ? '—' : cot(cotacaoDe(f)) + (f.pago ? '' : f.travado ? ' T' : ' *')}</td><td class="n">${brl(custoBRL(f))}</td><td>${f.pago ? estado_('Pago', 'cheio') : estado_('A pagar')}</td></tr>`).join('')}
    </tbody></table>${v.moeda !== 'BRL' && !r.realizada ? '<p class="nota">T = câmbio travado em contrato. * = cotação de hoje, que ainda pode mudar até o pagamento.</p>' : ''}</div>
  </section>
  <section class="bloco"><div class="bloco-cab"><h2>Passageiros</h2><span class="meta">${pax.length} vendidos</span></div><table><thead><tr><th>Cliente</th><th>Compra</th><th>Forma</th><th class="n">Total</th><th>Parcelas pagas</th><th>Situação</th></tr></thead><tbody>
    ${pax.map(([x, c, cobs]) => { const pg = cobs.filter(k => k.status === 'RECEIVED').length, venc = cobs.some(k => k.status === 'OVERDUE'); return `<tr class="clicavel" data-cliente="${c.id}"><td>${c.nome}<small>${c.cidade}</small></td><td class="num">${dt(x.data)}</td><td>${FORMA[x.forma]} ${x.parcelas > 1 ? x.parcelas + 'x' : 'à vista'}</td><td class="n">${brl(x.total)}</td><td>${trilho(pg / cobs.length, venc)}<span class="meta">${pg} de ${cobs.length}</span></td><td>${venc ? estado_('Parcela vencida', 'alerta') : pg === cobs.length ? estado_('Quitado', 'cheio') : estado_('Em dia')}</td></tr>`; }).join('')}
  </tbody></table></section>`;
}

// ---------- Quadro 04: fluxo ----------
function telaFluxo() {
  const e = estado.fluxo, f = fluxo2027(e), M = f.meses;
  const pior = M.reduce((p, x) => x.saldo < p.saldo ? x : p);
  const k = v => v ? Math.round(v / 1000).toLocaleString('pt-BR') : '—';
  const lin = (rot, campo, cls = '', neg = false) => `<tr class="${cls}"><td>${rot}</td>${M.map(x => `<td class="n ${campo === 'saldo' && x.saldo < RESERVA_MINIMA ? 'neg' : ''}">${x[campo] && neg ? '−' : ''}${k(x[campo])}</td>`).join('')}<td class="n">${campo === 'saldo' ? '' : (neg ? '−' : '') + k(soma(M, x => x[campo]))}</td></tr>`;
  return abertura(4, 'Fluxo de caixa projetado', `O mês mais apertado de 2027 é ${MESES_LONGOS[pior.mes.getMonth()]}, com ${mil(pior.saldo)}`,
    'As parcelas e os vencimentos saem do Asaas, e os pagamentos a fornecedores e as despesas fixas saem do cadastro da agência. Mexa nas premissas para ver o efeito na hora.')
  + `<div class="premissas">
    <label><span class="meta">Câmbio sobre hoje</span><b>${e.variacao > 0 ? '+' : ''}${Math.round(e.variacao * 100)}%</b><input type="range" id="pVar" min="-10" max="25" step="1" value="${e.variacao * 100}"></label>
    <label><span class="meta">Vagas livres que serão vendidas</span><b>${Math.round(e.taxaVendas * 100)}%</b><input type="range" id="pVendas" min="0" max="100" step="5" value="${e.taxaVendas * 100}"></label>
    <label><span class="meta">Grupos ainda não lançados, vendas por mês</span><b>${brl(e.metaNovos)}</b><input type="range" id="pNovos" min="0" max="200000" step="10000" value="${e.metaNovos}"></label>
    <label class="marcar"><input type="checkbox" id="pInad" ${e.inadimplencia ? 'checked' : ''}>Descontar a inadimplência atual (${pct(indicadoresGerais().pctInad)}) das parcelas</label>
  </div>
  <div class="numeros">${numero('Saldo previsto em 31/12/2026', brl(f.saldoInicial))}${numero('Entradas em 2027', brl(soma(M, x => x.entradas)))}${numero('Saídas em 2027', brl(soma(M, x => x.saidas)))}${numero('Mês mais apertado', mesAno(pior.mes), brl(pior.saldo), pior.saldo < RESERVA_MINIMA)}${numero('Saldo em dezembro/27', brl(M[11].saldo), '', M[11].saldo < RESERVA_MINIMA)}</div>
  <section class="bloco">${grafico(M)}</section>
  <section class="bloco rolar"><table><thead><tr><th>R$ mil</th>${M.map(x => `<th class="n">${mesAno(x.mes)}</th>`).join('')}<th class="n">Total</th></tr></thead><tbody>
    ${lin('Parcelas de clientes (Asaas)', 'clientes')}${lin('Venda das vagas livres', 'novas', 'fraco')}${lin('Grupos não lançados', 'novos', 'fraco')}${lin('Entradas', 'entradas', 'total')}
    ${lin('Fornecedores das viagens', 'fornecedores', '', true)}${lin('Despesas fixas', 'fixas', '', true)}${lin('Impostos', 'impostos', '', true)}${lin('Saídas', 'saidas', 'total', true)}
    ${lin('Resultado do mês', 'resultado')}${lin('Saldo no fim do mês', 'saldo', 'saldo')}
  </tbody></table><p class="nota">Saldos em vermelho ficam abaixo da reserva mínima de ${brl(RESERVA_MINIMA)}. Fornecedores recebem 30% de sinal e 70% trinta dias antes da saída.</p></section>`;
}
ligar.fluxo = () => {
  const e = estado.fluxo, re = id => { abrir(false); $(id).focus(); };
  $('#pVar').oninput = ev => { e.variacao = ev.target.value / 100; re('#pVar'); };
  $('#pVendas').oninput = ev => { e.taxaVendas = ev.target.value / 100; re('#pVendas'); };
  $('#pNovos').oninput = ev => { e.metaNovos = +ev.target.value; re('#pNovos'); };
  $('#pInad').onchange = ev => { e.inadimplencia = ev.target.checked; abrir(false); };
};

// ---------- Quadro 05: câmbio ----------
function telaCambio() {
  const blocos = ['USD', 'EUR'].map(m => [m, exposicao(m)]);
  const semTrava = soma(blocos, ([m, e]) => e.semTrava * COTACAO[m]);
  return abertura(5, 'Controle cambial', `${mil(semTrava)} em fornecedores ainda dependem da cotação`,
    'Para cada compra em moeda estrangeira, o painel guarda a cotação usada no preço, a cotação paga e a de hoje. Assim dá para ver quanto o câmbio já tirou ou deu de margem em cada viagem.')
  + `<div class="premissas" style="grid-template-columns:repeat(2,minmax(0,1fr))">${['USD', 'EUR'].map(m => `<label><span class="meta">${m === 'USD' ? 'Dólar' : 'Euro'} hoje</span><input type="number" step="0.01" id="cot${m}" value="${COTACAO[m].toFixed(2)}"></label>`).join('')}</div>
  <section class="bloco moedas">${blocos.map(([m, e]) => `<div><h2 class="titulo-moeda">${m === 'USD' ? 'Dólar' : 'Euro'}</h2><table><tbody>
    <tr><td>Já pago</td><td class="n">${moeda(e.totalPago, m)}</td><td class="n fraco">média ${cot(e.cotMediaPaga)}</td></tr>
    <tr><td>A pagar</td><td class="n">${moeda(e.aberto, m)}</td><td class="n fraco">${brl(soma(e.abertos, f => custoBRL(f)))}</td></tr>
    <tr><td>Sem trava</td><td class="n ${e.semTrava ? 'neg' : ''}">${moeda(e.semTrava, m)}</td><td class="n fraco">+5% custa ${brl(e.impacto5)}</td></tr>
  </tbody></table><p class="frase ${e.difVenda > 0 ? 'neg' : ''}"><b>${e.difVenda > 0 ? 'Perda' : 'Ganho'} prevista de ${brl(Math.abs(e.difVenda))}</b> no que falta pagar, comparando com a cotação usada para montar os preços.</p></div>`).join('')}</section>
  <section class="bloco"><div class="bloco-cab"><h2>Por viagem</h2></div><table><thead><tr><th>Viagem</th><th>Moeda</th><th class="n">Cotação do preço</th><th class="n">Média paga</th><th class="n">Falta pagar</th><th>Trava</th><th class="n">Efeito na margem</th></tr></thead><tbody>
  ${VIAGENS.filter(v => v.moeda !== 'BRL').map(v => {
    const it = FORNECEDORES.filter(f => f.viagem === v.id && f.moeda !== 'BRL'), pg = it.filter(f => f.pago), ab = it.filter(f => !f.pago);
    const efeito = soma(it, f => f.valor * v.cot) - soma(it, f => custoBRL(f));
    return `<tr class="clicavel" onclick="location.hash='viagens/${v.id}'"><td>${v.nome}</td><td class="meta">${v.moeda}</td><td class="n">${cot(v.cot)}</td><td class="n">${pg.length ? cot(soma(pg, f => custoBRL(f)) / soma(pg, f => f.valor)) : '—'}</td><td class="n">${moeda(soma(ab, f => f.valor), v.moeda)}</td><td>${!ab.length ? estado_('Quitado', 'cheio') : v.travado ? estado_('Travado', 'cheio') : estado_('Aberto', 'alerta')}</td><td class="n ${efeito < 0 ? 'neg' : ''}">${brl(efeito)}</td></tr>`;
  }).join('')}</tbody></table><p class="nota">Troque a cotação acima para ver o efeito nas margens, no fluxo e nos pontos de atenção. Em produção, ela pode vir de uma API de câmbio todo dia.</p></section>`;
}
ligar.cambio = () => ['USD', 'EUR'].forEach(m => $('#cot' + m).onchange = ev => { const v = parseFloat(ev.target.value); if (v > 0) { COTACAO[m] = v; avisar('Cotação trocada. Margens, fluxo e pontos de atenção foram recalculados.'); abrir(false); } });

// ---------- Quadro 06: clientes ----------
function telaClientes() {
  const e = estado.clientes, todos = CLIENTES.map(perfilCliente), b = e.busca.toLowerCase();
  const lista = todos.filter(p => (!e.seg || p.seg === e.seg) && (!b || p.c.nome.toLowerCase().includes(b) || p.c.cidade.toLowerCase().includes(b)))
    .sort((x, y) => e.ord === 'nome' ? x.c.nome.localeCompare(y.c.nome) : e.ord === 'ultima' ? (y.ultima || 0) - (x.ultima || 0) : y[e.ord] - x[e.ord]);
  const cont = s => todos.filter(p => p.seg === s).length;
  const vip = todos.filter(p => p.seg === 'vip'), semViagem = vip.filter(p => !p.proxima).length;
  return abertura(6, 'Clientes', `${vip.length} clientes VIP, ${semViagem} deles sem viagem marcada`,
    'Quanto cada cliente já gastou, quantas viagens fez, como paga e se paga em dia. Com isso a equipe decide a quem dar desconto, mais parcelas ou pedir uma entrada maior.')
  + `<section class="bloco" style="padding-top:0"><div class="abas"><button class="${!e.seg ? 'ativo' : ''}" data-s="">Todos<span>${todos.length}</span></button>${Object.entries(SEGMENTOS).map(([k, [n, d]]) => `<button class="${e.seg === k ? 'ativo' : ''}" data-s="${k}" title="${d}">${n}<span>${cont(k)}</span></button>`).join('')}</div>
  <div class="filtros"><input id="cBusca" placeholder="Buscar por nome ou cidade" value="${e.busca}">
    <select id="cOrd">${[['total', 'Maior valor gasto'], ['qtd', 'Mais viagens'], ['ticket', 'Maior ticket médio'], ['aberto', 'Mais em aberto'], ['ultima', 'Viagem mais recente'], ['nome', 'Nome']].map(([k, n]) => `<option value="${k}" ${e.ord === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
  <table><thead><tr><th>Cliente</th><th class="n">Total gasto</th><th class="n">Viagens</th><th class="n">Ticket médio</th><th>Última e próxima</th><th>Paga com</th><th class="n">Em dia</th><th class="n">Em aberto</th><th>Condição sugerida</th></tr></thead><tbody>
  ${lista.slice(0, 40).map(p => `<tr class="clicavel" data-cliente="${p.c.id}"><td><b style="font-weight:500">${p.c.nome}</b><small class="meta">${SEGMENTOS[p.seg][0]} · ${p.c.cidade}</small></td><td class="n">${brl(p.total)}</td><td class="n">${p.qtd}</td><td class="n">${brl(p.ticket)}</td><td class="num">${dt(p.ultima)}<small>${p.proxima ? p.proxima.nome : 'nada marcado'}</small></td><td>${p.forma ? FORMA[p.forma] : '—'}</td><td class="n ${p.pontualidade !== null && p.pontualidade < 0.8 ? 'neg' : ''}">${p.pontualidade === null ? '—' : pct(p.pontualidade)}</td><td class="n ${p.vencido ? 'neg' : ''}">${brl(p.aberto)}</td><td style="max-width:280px;font-size:.875rem">${p.sugestao}</td></tr>`).join('')}
  </tbody></table>${lista.length > 40 ? `<p class="nota">Mostrando 40 de ${lista.length}. Use a busca ou os filtros para achar os outros.</p>` : ''}</section>`;
}
ligar.clientes = () => {
  const e = estado.clientes;
  document.querySelectorAll('.abas button').forEach(b => b.onclick = () => { e.seg = b.dataset.s; abrir(false); });
  $('#cOrd').onchange = ev => { e.ord = ev.target.value; abrir(false); };
  $('#cBusca').oninput = ev => { e.busca = ev.target.value; clearTimeout(e.t); e.t = setTimeout(() => { abrir(false); const i = $('#cBusca'); i.focus(); i.setSelectionRange(99, 99); }, 250); };
};

// ---------- gaveta do cliente ----------
function verCliente(id) {
  const p = perfilCliente(clientePor(id));
  $('#gavetaCorpo').innerHTML = `<p class="folha"><b>Cliente</b> ${p.c.id} no Asaas</p><h2>${p.c.nome}</h2><p class="meta">${SEGMENTOS[p.seg][0]} · ${p.c.cidade}</p>
  <div class="numeros" style="--n:4;margin-top:20px">${numero('Total gasto', brl(p.total))}${numero('Viagens', p.qtd)}${numero('Em dia', p.pontualidade === null ? '—' : pct(p.pontualidade))}${numero('Em aberto', brl(p.aberto), p.vencido ? brl(p.vencido) + ' vencido' : '', p.vencido > 0)}</div>
  <div class="sugestao"><span class="meta">Condição sugerida</span>${p.sugestao}</div>
  <h3>Viagens</h3><table><tbody>
    ${p.vendas.map(v => { const vi = viagemPor(v.viagem); return `<tr><td>${vi.nome}</td><td class="num">${dt(vi.dataSaida)}</td><td>${FORMA[v.forma]} ${v.parcelas > 1 ? v.parcelas + 'x' : 'à vista'}</td><td class="n">${brl(v.total)}</td></tr>`; }).join('')}
    ${p.c.historico.map(h => `<tr class="fraco"><td>${h[0]}</td><td class="num">${dt(dia(h[1]))}</td><td>antes do Asaas</td><td class="n">${brl(h[2])}</td></tr>`).join('')}
  </tbody></table>
  ${p.cobs.length ? `<h3>Cobranças</h3><table><tbody>${p.cobs.slice().sort((a, b) => a.vencimento - b.vencimento).map(c => `<tr><td class="num">${dt(c.vencimento)}</td><td>${c.descricao}</td><td class="n">${brl(c.valor, 2)}</td><td>${estado_(...STATUS[c.status])}${c.pagoEm && c.pagoEm > c.vencimento ? `<small class="meta">pago ${Math.round((c.pagoEm - c.vencimento) / 864e5)} dias depois</small>` : ''}</td></tr>`).join('')}</tbody></table>` : ''}`;
  $('#gaveta').hidden = false;
  if (!calmo) gsap.fromTo('.gaveta-painel', { x: 40, opacity: 0 }, { x: 0, opacity: 1, duration: 0.4, ease: 'power3.out' });
}
const fecharGaveta = () => $('#gaveta').hidden = true;
document.querySelector('.fechar').innerHTML = ic(X);
document.addEventListener('click', ev => {
  const c = ev.target.closest('[data-cliente]'); if (c) { ev.preventDefault(); verCliente(c.dataset.cliente); return; }
  if (ev.target.closest('[data-fechar]')) fecharGaveta();
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') fecharGaveta(); });
abrir();
