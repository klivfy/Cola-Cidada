/** CSV com fonte e período. Células que começam com = + - @ ganham apóstrofo para não virar fórmula. */
export function toCsv(rows, { fonte = '', periodo = '' } = {}) {
  const keys = rows.length ? Object.keys(rows[0]) : ['aviso'];
  const cell = (v) => {
    const s = v == null ? '' : String(v);
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines = [
    `# fonte: ${fonte}`,
    `# periodo: ${periodo}`,
    keys.join(','),
    ...rows.map((row) => keys.map((k) => cell(row[k])).join(',')),
  ];
  return lines.join('\n');
}

export function downloadText(filename, text, type = 'text/csv;charset=utf-8') {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
