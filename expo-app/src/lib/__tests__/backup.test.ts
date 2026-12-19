import { exportBackup, parseBackup, previewBackup } from '../backup';
import { initialState, reduce } from '../state';
import type { Politician } from '../types';

const p = { id: 'camara-1', source: 'camara', name: 'Ana', party: 'XX', uf: 'SP', roleKey: 'dep-federal' } as Politician;

describe('backup', () => {
  it('exporta e restaura os mesmos dados, no formato da web', () => {
    const state = { ...initialState(), politicians: [p], domicile: { state: 'MG', city: 'Belo Horizonte' } };
    const json = exportBackup(state);
    expect(JSON.parse(json).schemaVersion).toBe(1);
    expect(parseBackup(json)).toEqual(state);
    expect(previewBackup(json)).toEqual({ politicians: 1, alerts: 0, domicile: 'Belo Horizonte - MG' });
  });

  it('aceita backup da web sem alertas, com tema e campos extras', () => {
    const web = JSON.stringify({ schemaVersion: 1, theme: 'dark', politicians: [p], prefs: { plenario: false }, domicile: { state: 'SE', city: '' }, onboardingDone: true });
    const s = parseBackup(web);
    expect(s.prefs.plenario).toBe(false);
    expect(s.prefs.rollcall).toBe(true);
    expect(s.alerts).toEqual([]);
  });

  it('recusa texto inválido, versão futura, URL insegura e formato errado sem alterar nada', () => {
    expect(() => parseBackup('lixo')).toThrow('O texto não é um backup válido');
    expect(() => parseBackup('{"schemaVersion":999,"politicians":[]}')).toThrow('Versão de backup incompatível');
    expect(() => parseBackup('{"politicians":[{"id":"a","name":"A","photo":"javascript:alert(1)"}]}')).toThrow('URL inválida');
    expect(() => parseBackup('{"politicians":"x"}')).toThrow('Lista de políticos inválida');
    expect(() => parseBackup('{"politicians":[],"alerts":[{"id":"a"}]}')).toThrow('Alerta inválido');
    expect(previewBackup('lixo')).toBeNull();
  });

  it('restaurar substitui tudo e trocar de cidade só muda o domicílio', () => {
    const before = { ...initialState(), politicians: [p] };
    expect(reduce(before, { type: 'setDomicile', state: 'RJ', city: 'Niterói' }).domicile).toEqual({ state: 'RJ', city: 'Niterói' });
    const next = { ...initialState(), domicile: { state: 'PA', city: 'Belém' } };
    expect(reduce(before, { type: 'replaceAll', state: next })).toEqual(next);
  });
});
