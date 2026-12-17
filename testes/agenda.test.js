import { test } from 'node:test';
import assert from 'node:assert/strict';
import { datasDisponiveis, horariosDoDia } from '../js/agenda.js';

const agenda = {
  antecedenciaHoras: 24, intervaloMinutos: 60, dataLimite: '2026-12-24',
  diasFechados: ['2026-12-20'],
  horarios: { dom: null, seg: ['10:00', '13:00'], ter: ['10:00', '13:00'], qua: ['10:00', '13:00'], qui: ['10:00', '13:00'], sex: ['10:00', '13:00'], sab: ['10:00', '12:00'] },
};

test('antecedencia, dias fechados, domingos e data limite', () => {
  const agora = new Date(2026, 11, 17, 11, 0); // quinta 17/12 11h
  assert.deepEqual(datasDisponiveis(agenda, agora), ['2026-12-18', '2026-12-19', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24']);
  assert.deepEqual(horariosDoDia(agenda, '2026-12-18', agora), ['11:00', '12:00']);
  assert.deepEqual(horariosDoDia(agenda, '2026-12-19', agora), ['10:00', '11:00']);
});

test('depois da data limite nao ha datas', () => {
  assert.deepEqual(datasDisponiveis(agenda, new Date(2026, 11, 24, 9)), []);
});
