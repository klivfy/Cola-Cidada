import { applyBackupParts, backupDiff, exportBackup, parseBackup, previewBackup } from '../backup';
import { decryptBackup, encryptBackup, isEncryptedBackup } from '../backup-crypto';
import { initialState, reduce } from '../state';
import type { Politician } from '../types';

const p = { id: 'camara-1', source: 'camara', name: 'Ana', party: 'XX', uf: 'SP', roleKey: 'dep-federal' } as Politician;

describe('backup', () => {
  it('exporta e restaura os mesmos dados, no formato da web', () => {
    const state = { ...initialState(), politicians: [p], domicile: { state: 'MG', city: 'Belo Horizonte' } };
    const json = exportBackup(state);
    expect(JSON.parse(json).schemaVersion).toBe(1);
    expect(parseBackup(json)).toEqual(state);
    expect(previewBackup(json)).toEqual({ politicians: 1, alerts: 0, saved: 0, queries: 0, domicile: 'Belo Horizonte - MG' });
  });

  it('aceita backup da web sem alertas, com tema e campos extras', () => {
    const web = JSON.stringify({ schemaVersion: 1, theme: 'dark', politicians: [p], prefs: { plenario: false }, domicile: { state: 'SE', city: '' }, onboardingDone: true });
    const s = parseBackup(web);
    expect(s.prefs.plenario).toBe(false);
    expect(s.prefs.rollcall).toBe(true);
    expect(s.alerts).toEqual([]);
  });

  it('guardados e consultas da web sobrevivem à ida e volta; item inválido é recusado', () => {
    const web = JSON.stringify({
      schemaVersion: 1, politicians: [],
      saved: [{ id: 'alerta:1', kind: 'alerta', title: 'Voto', url: 'https://www.camara.leg.br/x', source: 'Votos', savedAt: '2026-12-01T00:00:00Z' }],
      queries: [{ id: 'q-1', name: 'Gastos', filters: { kind: 'gasto' } }],
    });
    const s = parseBackup(web);
    expect(s.saved).toHaveLength(1);
    const again = parseBackup(exportBackup(s));
    expect(again.saved).toEqual(s.saved);
    expect(again.queries).toEqual(s.queries);
    expect(previewBackup(web)).toMatchObject({ saved: 1, queries: 1 });
    expect(() => parseBackup('{"politicians":[],"saved":[{"id":"a","kind":"x","title":"y","url":"javascript:1"}]}')).toThrow('Registro guardado inválido');
    expect(() => parseBackup('{"politicians":[],"queries":[{"id":"a","name":"n"}]}')).toThrow('Consulta salva inválida');
  });

  it('recusa texto inválido, versão futura, URL insegura e formato errado sem alterar nada', () => {
    expect(() => parseBackup('lixo')).toThrow('O texto não é um backup válido');
    expect(() => parseBackup('{"schemaVersion":999,"politicians":[]}')).toThrow('Versão de backup incompatível');
    expect(() => parseBackup('{"politicians":[{"id":"a","name":"A","photo":"javascript:alert(1)"}]}')).toThrow('URL inválida');
    expect(() => parseBackup('{"politicians":"x"}')).toThrow('Lista de políticos inválida');
    expect(() => parseBackup('{"politicians":[],"alerts":[{"id":"a"}]}')).toThrow('Alerta inválido');
    expect(previewBackup('lixo')).toBeNull();
  });

  it('cifra e abre a cópia com a mesma senha da web', async () => {
    const json = exportBackup({ ...initialState(), politicians: [p] });
    const packed = await encryptBackup(json, 'senha-forte');
    expect(isEncryptedBackup(packed)).toBe(true);
    expect(parseBackup(await decryptBackup(packed, 'senha-forte')).politicians).toEqual([p]);
    await expect(decryptBackup(packed, 'outra-senha')).rejects.toThrow('Senha incorreta');
  });

  it('a prévia compara o aparelho com a cópia e a restauração pode ficar numa categoria', () => {
    const current = { ...initialState(), politicians: [p], domicile: { state: 'SP', city: 'São Paulo' } };
    const incoming = parseBackup(JSON.stringify({
      schemaVersion: 1,
      politicians: [],
      alerts: [{ id: 'a1', ts: '2026-12-01', text: 'Voto' }],
      domicile: { state: 'PA', city: 'Belém' },
    }));
    const diff = backupDiff(current, incoming);
    expect(diff.find((d) => d.part === 'politicians')?.text).toContain('1 agora, 0 na cópia');
    expect(diff.find((d) => d.part === 'alerts')?.text).toContain('0 agora, 1 na cópia');
    expect(diff.find((d) => d.part === 'domicile')?.text).toContain('Belém - PA');
    const onlyAlerts = applyBackupParts(current, incoming, ['alerts']);
    expect(onlyAlerts.politicians).toEqual([p]);
    expect(onlyAlerts.alerts).toHaveLength(1);
    expect(onlyAlerts.domicile.city).toBe('São Paulo');
  });

  it('restaurar substitui tudo e trocar de cidade só muda o domicílio', () => {
    const before = { ...initialState(), politicians: [p] };
    expect(reduce(before, { type: 'setDomicile', state: 'RJ', city: 'Niterói' }).domicile).toEqual({ state: 'RJ', city: 'Niterói' });
    const next = { ...initialState(), domicile: { state: 'PA', city: 'Belém' } };
    expect(reduce(before, { type: 'replaceAll', state: next })).toEqual(next);
  });
});
