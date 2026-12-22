import { alertMatches, categoryOf, queriesFor, themeOf, upsertQuery } from '../queries';
import type { Alert, SavedQuery } from '../types';

describe('consultas salvas', () => {
  it('mesmo nome na mesma tela edita; tela diferente cria outra; limite de 20', () => {
    const first = upsertQuery([], 'Gastos', { kind: 'gasto' });
    expect(first.id).toBeTruthy();
    const edited = upsertQuery(first.queries, 'gastos', { kind: 'gasto', text: 'aluguel' });
    expect(edited.queries).toHaveLength(1);
    expect(edited.queries[0].filters.text).toBe('aluguel');
    const other = upsertQuery(edited.queries, 'Gastos', { kind: 'gasto', scope: 'painel' });
    expect(other.queries).toHaveLength(2);
    expect(queriesFor(other.queries, '')).toHaveLength(1);
    let list: SavedQuery[] = [];
    for (let i = 0; i < 20; i++) list = upsertQuery(list, `c${i}`, { kind: 'all' }).queries;
    expect(upsertQuery(list, 'nova', { kind: 'all' }).id).toBeNull();
    expect(upsertQuery(list, '  ', { kind: 'all' }).id).toBeNull();
  });

  it('filtro de alerta usa texto, pessoa e período', () => {
    const alert = { id: '1', ts: '2026-12-11', kind: 'gasto', politicianId: 'a', text: 'Ana usou a cota' } as Alert;
    expect(alertMatches(alert, { kind: 'gasto', text: 'cota', person: 'a', from: '2026-12-01', to: '2026-12-31' })).toBe(true);
    expect(alertMatches(alert, { kind: 'votacao', text: '', person: '', from: '', to: '' })).toBe(false);
    expect(alertMatches(alert, { kind: 'all', text: '', person: 'b', from: '', to: '' })).toBe(false);
    expect(alertMatches(alert, { kind: 'all', text: '', person: '', from: '2026-12-12', to: '' })).toBe(false);
  });

  it('tema all da web equivale a geral no Expo', () => {
    expect(themeOf('geral')).toBe('all');
    expect(categoryOf('all')).toBe('geral');
    expect(categoryOf('economia')).toBe('economia');
  });
});
