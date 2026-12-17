// Datas e horarios disponiveis para retirada/entrega.
// config.agenda = { antecedenciaHoras, intervaloMinutos, dataLimite, diasFechados[], horarios{dom..sab: ["09:00","18:00"] | null} }

const CHAVES = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];

export function iso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const minutos = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const hora = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export function horariosDoDia(agenda, dataIso, agora = new Date()) {
  const [a, m, d] = dataIso.split('-').map(Number);
  const dia = new Date(a, m - 1, d);
  if ((agenda.diasFechados || []).includes(dataIso)) return [];
  const faixa = agenda.horarios?.[CHAVES[dia.getDay()]];
  if (!faixa) return [];
  const passo = agenda.intervaloMinutos || 30;
  const minimo = agora.getTime() + (agenda.antecedenciaHoras || 0) * 3600e3;
  const lista = [];
  for (let t = minutos(faixa[0]); t <= minutos(faixa[1]) - passo; t += passo) {
    const quando = new Date(a, m - 1, d, Math.floor(t / 60), t % 60);
    if (quando.getTime() >= minimo) lista.push(hora(t));
  }
  return lista;
}

// Proximos dias com pelo menos um horario livre (no maximo `dias` dias a frente).
export function datasDisponiveis(agenda, agora = new Date(), dias = 45) {
  const lista = [];
  const limite = agenda.dataLimite || null;
  for (let i = 0; i <= dias; i++) {
    const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + i);
    const s = iso(d);
    if (limite && s > limite) break;
    if (horariosDoDia(agenda, s, agora).length) lista.push(s);
  }
  return lista;
}
