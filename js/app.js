// Telas do painel
const $ = s => document.querySelector(s);
const brl = (v, d = 0) => (v < 0 ? '−' : '') + 'R$ ' + Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const moeda = (v, m) => ({ BRL: 'R$ ', USD: 'US$ ', EUR: '€ ' }[m]) + v.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
const pct = v => (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
const dt = d => d ? d.toLocaleDateString('pt-BR') : '—';
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const mesAno = d => MESES[d.getMonth()] + '/' + String(d.getFullYear()).slice(2);
const STATUS = { RECEIVED: ['Recebida', 'ok'], CONFIRMED: ['Confirmada', 'info'], PENDING: ['Aguardando', 'neutro'], OVERDUE: ['Vencida', 'ruim'] };
const selo = (t, c) => `<span class="selo ${c}">${t}</span>`;
const kpi = (rot, val, sub = '', cls = '') => `<div class="kpi ${cls}"><small>${rot}</small><b>${val}</b><span>${sub}</span></div>`;
const estado = { extrato: { busca: '', status: '', forma: '', viagem: '', pag: 0 }, fluxo: { variacao: 0, taxaVendas: 0.6, inadimplencia: true, metaNovos: 60000 }, clientes: { seg: '', busca: '', ord: 'total' } };
let ultimaSinc = new Date(); ultimaSinc.setMinutes(ultimaSinc.getMinutes() - 7);

const TELAS = { inicio: ['Visão geral', telaInicio], extrato: ['Extrato do Asaas', telaExtrato], viagens: ['Viagens em grupo', telaViagens], fluxo: ['Fluxo de caixa projetado 2027', telaFluxo], cambio: ['Controle cambial', telaCambio], clientes: ['Clientes', telaClientes] };
function abrir() {
  const t = (location.hash.slice(1) || 'inicio').split('/')[0];
  const [titulo, fn] = TELAS[t] || TELAS.inicio;
  $('#titulo').textContent = titulo; $('#acoesTopo').innerHTML = '';
  document.querySelectorAll('#menu a').forEach(a => a.classList.toggle('ativo', a.dataset.t === t));
  $('#tela').innerHTML = fn(); $('#tela').scrollTop = 0;
  ligar[t] && ligar[t]();
  $('#ultimaSinc').textContent = 'Última sincronização ' + ultimaSinc.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}
window.addEventListener('hashchange', abrir);
const ligar = {};

// ---------- Gráfico de barras com linha de saldo ----------
function grafico(meses, { altura = 260, saldo = true } = {}) {
  const W = 900, H = altura, m = { e: 64, d: 16, t: 14, b: 28 };
  const max = Math.max(...meses.map(x => Math.max(x.entradas, x.saidas)), ...(saldo ? meses.map(x => x.saldo) : [0]));
  const min = Math.min(0, ...(saldo ? meses.map(x => x.saldo) : [0]));
  const y = v => m.t + (H - m.t - m.b) * (1 - (v - min) / (max - min || 1));
  const bw = (W - m.e - m.d) / meses.length;
  let s = `<svg viewBox="0 0 ${W} ${H}" class="graf">`;
  for (let i = 0; i <= 4; i++) { const v = min + (max - min) * i / 4; s += `<line x1="${m.e}" x2="${W - m.d}" y1="${y(v)}" y2="${y(v)}" class="grade"/><text x="${m.e - 8}" y="${y(v) + 4}" text-anchor="end">${Math.round(v / 1000)}k</text>`; }
  if (min < 0) s += `<line x1="${m.e}" x2="${W - m.d}" y1="${y(0)}" y2="${y(0)}" class="zero"/>`;
  meses.forEach((x, i) => {
    const cx = m.e + bw * i + bw / 2, w = Math.min(18, bw / 3);
    s += `<rect class="ent" x="${cx - w - 1}" y="${y(x.entradas)}" width="${w}" height="${y(0) - y(x.entradas)}"><title>Entradas ${brl(x.entradas)}</title></rect>`;
    s += `<rect class="sai" x="${cx + 1}" y="${y(x.saidas)}" width="${w}" height="${y(0) - y(x.saidas)}"><title>Saídas ${brl(x.saidas)}</title></rect>`;
    s += `<text x="${cx}" y="${H - 8}" text-anchor="middle">${mesAno(x.mes)}</text>`;
  });
  if (saldo) {
    const pts = meses.map((x, i) => `${m.e + bw * i + bw / 2},${y(x.saldo)}`).join(' ');
    s += `<polyline points="${pts}" class="linha"/>` + meses.map((x, i) => `<circle cx="${m.e + bw * i + bw / 2}" cy="${y(x.saldo)}" r="4" class="${x.saldo < RESERVA_MINIMA ? 'alerta' : ''}"><title>Saldo ${brl(x.saldo)}</title></circle>`).join('');
  }
  return s + '</svg><div class="legenda"><span class="l-ent">Entradas</span><span class="l-sai">Saídas</span>' + (saldo ? '<span class="l-saldo">Saldo acumulado</span>' : '') + '</div>';
}
const barra = (v, cls = '') => `<div class="barra ${cls}"><i style="width:${Math.min(100, Math.max(0, v * 100))}%"></i></div>`;

// ---------- Visão geral ----------
function alertas() {
  const a = [], g = indicadoresGerais();
  if (g.qtdVencidas) {
    const n = new Set(COBRANCAS.filter(c => c.status === 'OVERDUE').map(c => c.cliente)).size;
    a.push(['ruim', `${g.qtdVencidas} parcelas vencidas somam ${brl(g.vencido)}`, `${n} clientes. Na lista de clientes, filtre por "Atenção" para ver quem cobrar.`, '#clientes']);
  }
  VIAGENS.filter(v => v.dataSaida > HOJE).forEach(v => {
    const r = resumoViagem(v);
    if (r.pctLotada < 0.08) a.push(['ruim', `${v.nome}: margem de ${pct(r.pctLotada)} mesmo com o grupo lotado`, v.travado ? 'O custo subiu acima do preço de venda.' : `O preço foi calculado com ${v.moeda === 'USD' ? 'dólar' : 'euro'} a ${v.cot.toFixed(2).replace('.', ',')} e o câmbio não está travado. Hoje está a ${COTACAO[v.moeda].toFixed(2).replace('.', ',')}.`, '#viagens/' + v.id]);
    else if (v.vendidos < r.equilibrio && (v.dataSaida - HOJE) < 240 * 864e5) a.push(['medio', `${v.nome}: ${v.vendidos} vendidos, empata com ${r.equilibrio}`, `Saída em ${dt(v.dataSaida)}. Faltam ${r.equilibrio - v.vendidos} passageiros só para cobrir o guia e os custos fixos.`, '#viagens/' + v.id]);
  });
  ['USD', 'EUR'].forEach(m => { const e = exposicao(m); if (e.semTrava > 0) a.push(['medio', `${moeda(e.semTrava, m)} a pagar sem câmbio travado`, `Cada 5% de alta no ${m === 'USD' ? 'dólar' : 'euro'} custa ${brl(e.impacto5)} a mais para a agência.`, '#cambio']); });
  const f = fluxo2027(estado.fluxo);
  const pior = f.meses.reduce((p, x) => x.saldo < p.saldo ? x : p);
  if (pior.saldo < RESERVA_MINIMA) a.push(['ruim', `O caixa fica em ${brl(pior.saldo)} em ${mesAno(pior.mes)}`, `Fica abaixo da reserva mínima de ${brl(RESERVA_MINIMA)}. Antecipe vendas ou negocie os prazos com fornecedores.`, '#fluxo']);
  const inat = CLIENTES.map(perfilCliente).filter(p => p.seg === 'inativo' && p.total > 12000).length;
  if (inat) a.push(['info', `${inat} bons clientes sem viagem há mais de 1 ano`, 'Já gastaram mais de R$ 12 mil com a agência. Vale uma campanha de reativação.', '#clientes']);
  return a;
}
function telaInicio() {
  const g = indicadoresGerais(), f = fluxo2027(estado.fluxo);
  const futuras = VIAGENS.filter(v => v.dataSaida > HOJE).map(v => [v, resumoViagem(v)]);
  const margemMedia = soma(futuras, ([, r]) => r.margemLotada) / soma(futuras, ([v]) => v.preco * v.vagas);
  return `<div class="kpis">
    ${kpi('Saldo hoje (banco + Asaas)', brl(SALDO_HOJE), 'Atualizado em ' + dt(HOJE))}
    ${kpi('Recebido em dezembro', brl(g.recebidoMes), 'Valor líquido, já sem as taxas do Asaas')}
    ${kpi('A receber (12 meses)', brl(g.aReceber12), 'Parcelas futuras de clientes')}
    ${kpi('Inadimplência', pct(g.pctInad), brl(g.vencido) + ' vencidos', g.pctInad > 0.03 ? 'ruim' : '')}
    ${kpi('Margem prevista 2027', pct(margemMedia), 'Se os grupos lotarem')}
  </div>
  <div class="grade2">
    <div class="cartao"><h3>O que pede atenção</h3><ul class="alertas">${alertas().map(([c, t, d, l]) => `<li class="${c}" onclick="location.hash='${l}'"><b>${t}</b><span>${d}</span></li>`).join('')}</ul></div>
    <div class="cartao"><h3>Caixa projetado 2027 <a href="#fluxo" class="mais">ver detalhes →</a></h3>${grafico(f.meses, { altura: 230 })}</div>
  </div>
  <div class="cartao"><h3>Próximas saídas</h3><table><thead><tr><th>Viagem</th><th>Saída</th><th>Ocupação</th><th class="n">Vendido</th><th class="n">Recebido</th><th class="n">Margem atual</th></tr></thead><tbody>
    ${futuras.map(([v, r]) => `<tr class="link" onclick="location.hash='viagens/${v.id}'"><td><b>${v.nome}</b><small>${v.destino}</small></td><td>${dt(v.dataSaida)}</td><td>${barra(r.ocupacao)}<small>${v.vendidos}/${v.vagas}</small></td><td class="n">${brl(r.receita)}</td><td class="n">${pct(r.recebido / r.receita)}</td><td class="n ${r.pctMargem < 0.08 ? 'neg' : ''}">${pct(r.pctMargem)}</td></tr>`).join('')}
  </tbody></table></div>`;
}

// ---------- Extrato ----------
function filtrarExtrato() {
  const e = estado.extrato, b = e.busca.toLowerCase();
  return COBRANCAS.filter(c => (!e.status || c.status === e.status) && (!e.forma || c.forma === e.forma) && (!e.viagem || c.viagem === e.viagem)
    && (!b || clientePor(c.cliente).nome.toLowerCase().includes(b) || c.id.includes(b)))
    .sort((a, b) => (b.pagoEm || b.vencimento) - (a.pagoEm || a.vencimento));
}
function telaExtrato() {
  const e = estado.extrato, lista = filtrarExtrato(), por = 20, pags = Math.ceil(lista.length / por);
  e.pag = Math.min(e.pag, Math.max(0, pags - 1));
  const opt = (obj, sel) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${Array.isArray(v) ? v[0] : v}</option>`).join('');
  $('#acoesTopo').innerHTML = `<button class="btn" id="csv">Baixar CSV</button>`;
  return `<div class="kpis">
    ${kpi('Cobranças no filtro', lista.length)}${kpi('Valor bruto', brl(soma(lista, c => c.valor)))}${kpi('Taxas do Asaas', brl(soma(lista, c => c.taxa), 2))}${kpi('Líquido', brl(soma(lista, c => c.liquido)))}
  </div>
  <div class="cartao"><div class="filtros">
    <input id="fBusca" placeholder="Buscar cliente ou id da cobrança" value="${e.busca}">
    <select id="fStatus"><option value="">Todos os status</option>${opt(STATUS, e.status)}</select>
    <select id="fForma"><option value="">Todas as formas</option>${opt(FORMA, e.forma)}</select>
    <select id="fViagem"><option value="">Todas as viagens</option>${opt(Object.fromEntries(VIAGENS.map(v => [v.id, v.nome])), e.viagem)}</select>
  </div>
  <table><thead><tr><th>Vencimento</th><th>Pago em</th><th>Cliente</th><th>Viagem / parcela</th><th>Forma</th><th class="n">Valor</th><th class="n">Taxa</th><th class="n">Líquido</th><th>Status</th></tr></thead><tbody>
  ${lista.slice(e.pag * por, e.pag * por + por).map(c => `<tr class="${c.novo ? 'novo' : ''}"><td>${dt(c.vencimento)}</td><td>${dt(c.pagoEm)}</td><td class="link" onclick="verCliente('${c.cliente}')">${clientePor(c.cliente).nome}</td><td>${viagemPor(c.viagem).nome}<small>${c.parcela}/${c.de} · ${c.id}</small></td><td>${FORMA[c.forma]}</td><td class="n">${brl(c.valor, 2)}</td><td class="n mudo">${brl(c.taxa, 2)}</td><td class="n">${brl(c.liquido, 2)}</td><td>${selo(...STATUS[c.status])}</td></tr>`).join('')}
  </tbody></table>
  <div class="pag"><button class="btn claro" id="ant" ${e.pag ? '' : 'disabled'}>←</button><span>Página ${e.pag + 1} de ${pags || 1}</span><button class="btn claro" id="prox" ${e.pag < pags - 1 ? '' : 'disabled'}>→</button></div></div>`;
}
ligar.extrato = () => {
  const e = estado.extrato;
  const re = () => { abrir(); };
  $('#fBusca').oninput = ev => { e.busca = ev.target.value; e.pag = 0; clearTimeout(e.t); e.t = setTimeout(() => { re(); const i = $('#fBusca'); i.focus(); i.setSelectionRange(99, 99); }, 250); };
  $('#fStatus').onchange = ev => { e.status = ev.target.value; e.pag = 0; re(); };
  $('#fForma').onchange = ev => { e.forma = ev.target.value; e.pag = 0; re(); };
  $('#fViagem').onchange = ev => { e.viagem = ev.target.value; e.pag = 0; re(); };
  $('#ant').onclick = () => { e.pag--; re(); }; $('#prox').onclick = () => { e.pag++; re(); };
  $('#csv').onclick = () => {
    const linhas = [['id', 'vencimento', 'pago_em', 'cliente', 'viagem', 'parcela', 'forma', 'valor', 'taxa', 'liquido', 'status']].concat(filtrarExtrato().map(c => [c.id, dt(c.vencimento), dt(c.pagoEm), clientePor(c.cliente).nome, viagemPor(c.viagem).nome, c.parcela + '/' + c.de, FORMA[c.forma], c.valor, c.taxa, c.liquido, STATUS[c.status][0]]));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + linhas.map(l => l.join(';')).join('\n')], { type: 'text/csv' })); a.download = 'extrato-asaas.csv'; a.click();
  };
};

// Sincronização simulada: chegam vendas novas e baixas de pagamento
$('#btnSinc').onclick = () => {
  const btn = $('#btnSinc'); btn.disabled = true; btn.textContent = 'Buscando cobranças…';
  setTimeout(() => {
    let novas = 0, baixas = 0;
    const abertas = VIAGENS.filter(v => v.dataSaida > maisDias(HOJE, 60) && v.vendidos < v.vagas);
    for (let i = 0; i < 2; i++) {
      const v = sorteia(abertas), livres = CLIENTES.filter(c => !VENDAS.some(x => x.cliente === c.id && x.viagem === v.id));
      const venda = criarVenda(v, sorteia(livres), new Date(HOJE)); v.vendidos++;
      COBRANCAS.filter(c => c.venda === venda.id).forEach(c => { c.novo = true; novas++; });
      v.custos.forEach(([d, m, val, tipo], k) => { if (tipo === 'pax') FORNECEDORES.filter(f => f.id.startsWith(`${v.id}-${k}-`) && !f.pago).forEach(f => f.valor += Math.round(val * (f.etapa === 'Sinal' ? 0.3 : 0.7))); });
    }
    COBRANCAS.filter(c => c.status === 'OVERDUE').slice(0, 2).forEach(c => { c.status = 'RECEIVED'; c.pagoEm = new Date(HOJE); c.novo = true; baixas++; });
    ultimaSinc = new Date(); btn.disabled = false; btn.textContent = 'Sincronizar agora';
    avisar(`${novas} cobranças novas e ${baixas} parcelas atrasadas pagas foram importadas do Asaas`);
    abrir();
  }, 900);
};
function avisar(t) { const a = $('#aviso'); a.textContent = t; a.hidden = false; clearTimeout(a.t); a.t = setTimeout(() => a.hidden = true, 4000); }

// ---------- Viagens ----------
function telaViagens() {
  const id = location.hash.split('/')[1];
  if (id && viagemPor(id)) return telaViagem(viagemPor(id));
  return `<div class="cards">${VIAGENS.slice().sort((a, b) => b.dataSaida - a.dataSaida).map(v => {
    const r = resumoViagem(v);
    return `<a class="cartao viagem" href="#viagens/${v.id}">
      <div class="cab"><div><b>${v.nome}</b><small>${v.destino} · ${dt(v.dataSaida)}</small></div>${r.realizada ? selo('Realizada', 'neutro') : v.moeda !== 'BRL' ? selo(v.travado ? v.moeda + ' travado' : v.moeda + ' em aberto', v.travado ? 'ok' : 'medio') : ''}</div>
      ${barra(r.ocupacao)}<small>${v.vendidos} de ${v.vagas} vagas vendidas · ponto de equilíbrio: ${isFinite(r.equilibrio) ? r.equilibrio : '—'} passageiros</small>
      <div class="mini"><div><small>Receita</small><b>${brl(r.receita)}</b></div><div><small>Custos</small><b>${brl(r.custo)}</b></div><div><small>${r.realizada ? 'Margem final' : 'Margem atual'}</small><b class="${r.margem < 0 ? 'neg' : 'pos'}">${brl(r.margem)} · ${pct(r.pctMargem)}</b></div></div>
    </a>`;
  }).join('')}</div>`;
}
function telaViagem(v) {
  const r = resumoViagem(v);
  const pax = VENDAS.filter(x => x.viagem === v.id).map(x => [x, clientePor(x.cliente), r.cobs.filter(c => c.venda === x.id)]);
  $('#titulo').textContent = v.nome;
  const linha = (rot, val, cls = '') => `<tr class="${cls}"><td>${rot}</td><td class="n">${brl(val)}</td><td class="n mudo">${r.receita ? pct(val / r.receita) : ''}</td></tr>`;
  return `<a href="#viagens" class="voltar">← todas as viagens</a>
  <div class="kpis">${kpi('Saída', dt(v.dataSaida), v.dias + ' dias · ' + v.destino)}${kpi('Ocupação', v.vendidos + '/' + v.vagas, 'Empata com ' + r.equilibrio + ' passageiros')}${kpi('Preço por pessoa', brl(v.preco), v.moeda !== 'BRL' ? `Calculado com ${v.moeda} a ${v.cot.toFixed(2).replace('.', ',')}` : 'Custos em reais')}${kpi('Margem atual', pct(r.pctMargem), brl(r.margem), r.margem < 0 ? 'ruim' : '')}${r.realizada ? '' : kpi('Se lotar', pct(r.pctLotada), brl(r.margemLotada))}</div>
  <div class="grade2">
    <div class="cartao"><h3>Resultado da viagem</h3><table class="dre"><tbody>
      ${linha('Receita vendida', r.receita, 'forte')}${linha('(−) Taxas do Asaas', -r.taxas)}${linha('(−) Impostos (6%)', -r.impostos)}${linha('(−) Fornecedores', -r.custo)}${linha('= Margem', r.margem, 'forte')}
    </tbody></table>
    <h3>Situação do dinheiro</h3><table><tbody>
      <tr><td>Já recebido dos clientes (líquido)</td><td class="n">${brl(r.recebido)}</td></tr><tr><td>Ainda a receber</td><td class="n">${brl(r.aReceber)}</td></tr><tr><td>Vencido</td><td class="n ${r.vencido ? 'neg' : ''}">${brl(r.vencido)}</td></tr>
      <tr><td>Já pago a fornecedores</td><td class="n">${brl(r.pago)}</td></tr><tr><td>Ainda a pagar</td><td class="n">${brl(r.aPagar)}</td></tr>
    </tbody></table></div>
    <div class="cartao"><h3>Fornecedores</h3><table><thead><tr><th>Item</th><th>Vencimento</th><th class="n">Valor</th><th class="n">Cotação</th><th class="n">Em R$</th><th></th></tr></thead><tbody>
      ${r.forn.map(f => `<tr><td>${f.descricao}<small>${f.etapa}</small></td><td>${dt(f.vencimento)}</td><td class="n">${moeda(f.valor, f.moeda)}</td><td class="n mudo">${f.moeda === 'BRL' ? '—' : cotacaoDe(f).toFixed(2).replace('.', ',') + (f.pago ? '' : f.travado ? ' 🔒' : ' *')}</td><td class="n">${brl(custoBRL(f))}</td><td>${f.pago ? selo('Pago', 'ok') : selo('A pagar', 'neutro')}</td></tr>`).join('')}
    </tbody></table>${v.moeda !== 'BRL' ? '<p class="nota">🔒 câmbio travado em contrato · * cotação de hoje, pode mudar até o pagamento</p>' : ''}</div>
  </div>
  <div class="cartao"><h3>Passageiros (${pax.length})</h3><table><thead><tr><th>Cliente</th><th>Compra</th><th>Forma</th><th class="n">Total</th><th>Parcelas pagas</th><th>Situação</th></tr></thead><tbody>
    ${pax.map(([x, c, cobs]) => { const pg = cobs.filter(k => k.status === 'RECEIVED').length, venc = cobs.some(k => k.status === 'OVERDUE'); return `<tr class="link" onclick="verCliente('${c.id}')"><td>${c.nome}<small>${c.cidade}</small></td><td>${dt(x.data)}</td><td>${FORMA[x.forma]}${x.parcelas > 1 ? ' ' + x.parcelas + 'x' : ' à vista'}</td><td class="n">${brl(x.total)}</td><td>${barra(pg / cobs.length, venc ? 'ruim' : '')}<small>${pg}/${cobs.length}</small></td><td>${venc ? selo('Parcela vencida', 'ruim') : pg === cobs.length ? selo('Quitado', 'ok') : selo('Em dia', 'info')}</td></tr>`; }).join('')}
  </tbody></table></div>`;
}

// ---------- Fluxo ----------
function telaFluxo() {
  const e = estado.fluxo, f = fluxo2027(e), M = f.meses;
  const pior = M.reduce((p, x) => x.saldo < p.saldo ? x : p);
  const lin = (rot, campo, cls = '', neg = false) => `<tr class="${cls}"><td>${rot}</td>${M.map(x => `<td class="n ${campo === 'saldo' && x.saldo < RESERVA_MINIMA ? 'neg' : ''}">${x[campo] ? (neg ? '−' : '') + Math.round(x[campo] / 1000).toLocaleString('pt-BR') + 'k' : '—'}</td>`).join('')}<td class="n">${campo === 'saldo' ? '' : (neg ? '−' : '') + Math.round(soma(M, x => x[campo]) / 1000).toLocaleString('pt-BR') + 'k'}</td></tr>`;
  return `<div class="cartao premissas">
    <label>Variação do câmbio sobre hoje<b>${e.variacao > 0 ? '+' : ''}${Math.round(e.variacao * 100)}%</b><input type="range" id="pVar" min="-10" max="25" step="1" value="${e.variacao * 100}"></label>
    <label>Vagas restantes que serão vendidas<b>${Math.round(e.taxaVendas * 100)}%</b><input type="range" id="pVendas" min="0" max="100" step="5" value="${e.taxaVendas * 100}"></label>
    <label>Vendas de grupos ainda não lançados (por mês)<b>${brl(e.metaNovos)}</b><input type="range" id="pNovos" min="0" max="200000" step="10000" value="${e.metaNovos}"></label>
    <label class="check"><input type="checkbox" id="pInad" ${e.inadimplencia ? 'checked' : ''}> Descontar a inadimplência atual (${pct(indicadoresGerais().pctInad)}) das parcelas a receber</label>
  </div>
  <div class="kpis">${kpi('Saldo previsto em 31/12/2026', brl(f.saldoInicial))}${kpi('Entradas 2027', brl(soma(M, x => x.entradas)))}${kpi('Saídas 2027', brl(soma(M, x => x.saidas)))}${kpi('Mês mais apertado', mesAno(pior.mes), brl(pior.saldo), pior.saldo < RESERVA_MINIMA ? 'ruim' : '')}${kpi('Saldo em dez/27', brl(M[11].saldo))}</div>
  <div class="cartao">${grafico(M)}</div>
  <div class="cartao rolar"><table class="fluxo"><thead><tr><th></th>${M.map(x => `<th class="n">${mesAno(x.mes)}</th>`).join('')}<th class="n">Total</th></tr></thead><tbody>
    ${lin('Parcelas de clientes (Asaas)', 'clientes')}${lin('Vendas previstas das vagas livres', 'novas', 'mudo')}${lin('Entradas de grupos não lançados', 'novos', 'mudo')}${lin('Entradas', 'entradas', 'forte')}
    ${lin('Fornecedores das viagens', 'fornecedores', '', true)}${lin('Despesas fixas da agência', 'fixas', '', true)}${lin('Impostos', 'impostos', '', true)}${lin('Saídas', 'saidas', 'forte', true)}
    ${lin('Resultado do mês', 'resultado', 'forte')}${lin('Saldo acumulado', 'saldo', 'forte destaque')}
  </tbody></table><p class="nota">Valores em milhares de reais. As parcelas e os vencimentos vêm do Asaas, e os fornecedores e as despesas fixas vêm do cadastro da agência. Os saldos em vermelho ficam abaixo da reserva mínima de ${brl(RESERVA_MINIMA)}.</p></div>`;
}
ligar.fluxo = () => {
  const e = estado.fluxo;
  $('#pVar').oninput = ev => { e.variacao = ev.target.value / 100; abrir(); $('#pVar').focus(); };
  $('#pVendas').oninput = ev => { e.taxaVendas = ev.target.value / 100; abrir(); $('#pVendas').focus(); };
  $('#pNovos').oninput = ev => { e.metaNovos = +ev.target.value; abrir(); $('#pNovos').focus(); };
  $('#pInad').onchange = ev => { e.inadimplencia = ev.target.checked; abrir(); };
};

// ---------- Câmbio ----------
function telaCambio() {
  const blocos = ['USD', 'EUR'].map(m => [m, exposicao(m)]);
  return `<div class="cartao premissas">
    ${['USD', 'EUR'].map(m => `<label>Cotação de hoje (${m === 'USD' ? 'dólar' : 'euro'})<input type="number" step="0.01" id="cot${m}" value="${COTACAO[m].toFixed(2)}"></label>`).join('')}
    <p class="nota">Troque a cotação para ver o efeito nas margens, no fluxo e nos alertas. Em produção, ela pode vir de uma API de câmbio todo dia.</p>
  </div>
  <div class="grade2">${blocos.map(([m, e]) => `<div class="cartao"><h3>${m === 'USD' ? 'Dólar' : 'Euro'}</h3>
    <div class="mini"><div><small>Já pago</small><b>${moeda(e.totalPago, m)}</b><span>média de ${e.cotMediaPaga.toFixed(2).replace('.', ',')}</span></div><div><small>A pagar</small><b>${moeda(e.aberto, m)}</b><span>${brl(soma(e.abertos, f => custoBRL(f)))} hoje</span></div><div><small>Sem trava</small><b class="${e.semTrava ? 'neg' : ''}">${moeda(e.semTrava, m)}</b><span>+5% = ${brl(e.impacto5)}</span></div></div>
    <p class="${e.difVenda > 0 ? 'neg' : 'pos'}"><b>${e.difVenda > 0 ? 'Perda' : 'Ganho'} cambial previsto: ${brl(Math.abs(e.difVenda))}</b> sobre o que falta pagar, comparado com a cotação usada para montar os preços.</p>
  </div>`).join('')}</div>
  <div class="cartao"><h3>Por viagem</h3><table><thead><tr><th>Viagem</th><th>Moeda</th><th class="n">Cotação do preço</th><th class="n">Pago (média)</th><th class="n">Falta pagar</th><th>Trava</th><th class="n">Efeito na margem</th></tr></thead><tbody>
  ${VIAGENS.filter(v => v.moeda !== 'BRL').map(v => {
    const it = FORNECEDORES.filter(f => f.viagem === v.id && f.moeda !== 'BRL'), pg = it.filter(f => f.pago), ab = it.filter(f => !f.pago);
    const efeito = soma(it, f => f.valor * v.cot) - soma(it, f => custoBRL(f));
    return `<tr class="link" onclick="location.hash='viagens/${v.id}'"><td>${v.nome}</td><td>${v.moeda}</td><td class="n">${v.cot.toFixed(2).replace('.', ',')}</td><td class="n">${pg.length ? (soma(pg, f => custoBRL(f)) / soma(pg, f => f.valor)).toFixed(2).replace('.', ',') : '—'}</td><td class="n">${moeda(soma(ab, f => f.valor), v.moeda)}</td><td>${!ab.length ? selo('Quitado', 'neutro') : v.travado ? selo('Travado', 'ok') : selo('Aberto', 'medio')}</td><td class="n ${efeito < 0 ? 'neg' : 'pos'}">${brl(efeito)}</td></tr>`;
  }).join('')}</tbody></table><p class="nota">O efeito na margem compara o custo em moeda estrangeira (já pago ou na cotação de hoje) com a cotação usada para montar o preço.</p></div>`;
}
ligar.cambio = () => ['USD', 'EUR'].forEach(m => $('#cot' + m).onchange = ev => { const v = parseFloat(ev.target.value); if (v > 0) { COTACAO[m] = v; avisar('Cotação atualizada. Margens, fluxo e alertas foram recalculados.'); abrir(); } });

// ---------- Clientes ----------
function telaClientes() {
  const e = estado.clientes, todos = CLIENTES.map(perfilCliente), b = e.busca.toLowerCase();
  const lista = todos.filter(p => (!e.seg || p.seg === e.seg) && (!b || p.c.nome.toLowerCase().includes(b) || p.c.cidade.toLowerCase().includes(b)))
    .sort((x, y) => e.ord === 'nome' ? x.c.nome.localeCompare(y.c.nome) : e.ord === 'ultima' ? (y.ultima || 0) - (x.ultima || 0) : y[e.ord] - x[e.ord]);
  const cont = s => todos.filter(p => p.seg === s).length;
  return `<div class="segs"><button class="${!e.seg ? 'ativo' : ''}" data-s="">Todos <b>${todos.length}</b></button>${Object.entries(SEGMENTOS).map(([k, [n, d]]) => `<button class="${e.seg === k ? 'ativo' : ''} s-${k}" data-s="${k}" title="${d}">${n} <b>${cont(k)}</b></button>`).join('')}</div>
  <div class="cartao"><div class="filtros"><input id="cBusca" placeholder="Buscar por nome ou cidade" value="${e.busca}">
    <select id="cOrd">${[['total', 'Maior valor gasto'], ['qtd', 'Mais viagens'], ['ticket', 'Maior ticket médio'], ['aberto', 'Mais em aberto'], ['ultima', 'Viagem mais recente'], ['nome', 'Nome']].map(([k, n]) => `<option value="${k}" ${e.ord === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
  <table><thead><tr><th>Cliente</th><th class="n">Total gasto</th><th class="n">Viagens</th><th class="n">Ticket médio</th><th>Última / próxima</th><th>Paga com</th><th class="n">Pontualidade</th><th class="n">Em aberto</th><th>Sugestão de condição</th></tr></thead><tbody>
  ${lista.map(p => `<tr class="link" onclick="verCliente('${p.c.id}')"><td><b>${p.c.nome}</b><small>${p.c.cidade} · ${selo(SEGMENTOS[p.seg][0], 's-' + p.seg)}</small></td><td class="n">${brl(p.total)}</td><td class="n">${p.qtd}</td><td class="n">${brl(p.ticket)}</td><td>${dt(p.ultima)}<small>${p.proxima ? '→ ' + p.proxima.nome : 'nada marcado'}</small></td><td>${p.forma ? FORMA[p.forma] : '—'}</td><td class="n ${p.pontualidade !== null && p.pontualidade < 0.8 ? 'neg' : ''}">${p.pontualidade === null ? '—' : pct(p.pontualidade)}</td><td class="n ${p.vencido ? 'neg' : ''}">${brl(p.aberto)}</td><td class="sug">${p.sugestao}</td></tr>`).join('')}
  </tbody></table></div>`;
}
ligar.clientes = () => {
  const e = estado.clientes;
  document.querySelectorAll('.segs button').forEach(b => b.onclick = () => { e.seg = b.dataset.s; abrir(); });
  $('#cOrd').onchange = ev => { e.ord = ev.target.value; abrir(); };
  $('#cBusca').oninput = ev => { e.busca = ev.target.value; clearTimeout(e.t); e.t = setTimeout(() => { abrir(); const i = $('#cBusca'); i.focus(); i.setSelectionRange(99, 99); }, 250); };
};
function verCliente(id) {
  const p = perfilCliente(clientePor(id));
  $('#modalCorpo').innerHTML = `<h2>${p.c.nome}</h2><p class="mudo">${p.c.cidade} · cliente ${p.c.id} no Asaas · ${selo(SEGMENTOS[p.seg][0], 's-' + p.seg)}</p>
  <div class="kpis">${kpi('Total gasto', brl(p.total))}${kpi('Viagens', p.qtd)}${kpi('Pontualidade', p.pontualidade === null ? '—' : pct(p.pontualidade))}${kpi('Em aberto', brl(p.aberto), p.vencido ? brl(p.vencido) + ' vencido' : '', p.vencido ? 'ruim' : '')}</div>
  <div class="dica"><b>Sugestão:</b> ${p.sugestao}</div>
  <h3>Viagens</h3><table><tbody>
    ${p.vendas.map(v => { const vi = viagemPor(v.viagem); return `<tr><td>${vi.nome}</td><td>${dt(vi.dataSaida)}</td><td>${FORMA[v.forma]} ${v.parcelas > 1 ? v.parcelas + 'x' : 'à vista'}</td><td class="n">${brl(v.total)}</td></tr>`; }).join('')}
    ${p.c.historico.map(h => `<tr class="mudo"><td>${h[0]}</td><td>${dt(dia(h[1]))}</td><td>antes do Asaas</td><td class="n">${brl(h[2])}</td></tr>`).join('')}
  </tbody></table>
  ${p.cobs.length ? `<h3>Cobranças</h3><table><tbody>${p.cobs.sort((a, b) => a.vencimento - b.vencimento).map(c => `<tr><td>${dt(c.vencimento)}</td><td>${c.descricao}</td><td class="n">${brl(c.valor, 2)}</td><td>${selo(...STATUS[c.status])}${c.pagoEm && c.pagoEm > c.vencimento ? `<small>pago ${Math.round((c.pagoEm - c.vencimento) / 864e5)} dias depois</small>` : ''}</td></tr>`).join('')}</tbody></table>` : ''}`;
  $('#modal').hidden = false;
}
$('#fecharModal').onclick = () => $('#modal').hidden = true;
$('#modal').onclick = ev => { if (ev.target.id === 'modal') $('#modal').hidden = true; };
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') $('#modal').hidden = true; });
abrir();
