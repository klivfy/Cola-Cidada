// Gera src/data/deputados.json e src/data/senadores.json a partir das APIs oficiais.
// O Painel e o refresh leem esses arquivos; a API ao vivo fica de reserva se o arquivo faltar.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
const CAMARA = 'https://dadosabertos.camara.leg.br/api/v2';
const SENADO = 'https://legis.senado.leg.br/dadosabertos';
const today = new Date().toISOString().slice(0, 10);

async function getJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${url} respondeu ${res.status}`);
  return res.json();
}

const deputados = [];
let legislatura = 0; // a da API, não a da data: no dia da posse a lista ainda pode ser a anterior
for (let page = 1; page <= 10; page++) {
  const { dados } = await getJson(`${CAMARA}/deputados?itens=100&pagina=${page}&ordem=ASC&ordenarPor=nome`);
  deputados.push(...(dados || []).map((d) => ({
    camaraId: d.id,
    name: d.nome,
    party: d.siglaPartido,
    uf: d.siglaUf,
    photo: d.urlFoto,
  })));
  legislatura = Math.max(legislatura, ...(dados || []).map((d) => d.idLegislatura || 0));
  if (!dados || dados.length < 100) break;
}
if (deputados.length < 500) throw new Error(`só ${deputados.length} deputados`);
if (!legislatura) throw new Error('lista de deputados sem idLegislatura');

const senate = await getJson(`${SENADO}/senador/lista/atual.json`);
const parlamentares = senate?.ListaParlamentarEmExercicio?.Parlamentares?.Parlamentar || [];
const senadores = parlamentares.map((item) => {
  const id = item.IdentificacaoParlamentar;
  const man = item.Mandato;
  const leg1 = man?.PrimeiraLegislaturaDoMandato;
  const leg2 = man?.SegundaLegislaturaDoMandato;
  return {
    senadoId: id.CodigoParlamentar,
    name: id.NomeParlamentar,
    fullName: id.NomeCompletoParlamentar,
    party: id.SiglaPartidoParlamentar,
    uf: id.UfParlamentar,
    photo: id.UrlFotoParlamentar,
    email: id.EmailParlamentar,
    mandate: [leg1?.DataInicio || '2023-02-01', leg2?.DataFim || leg1?.DataFim || '2027-01-31'],
  };
});
if (senadores.length < 70) throw new Error(`só ${senadores.length} senadores`);

writeFileSync(join(root, 'deputados.json'), `${JSON.stringify({
  geradoEm: today,
  fonte: 'Dados abertos da Câmara dos Deputados',
  legislatura,
  deputados,
}, null, 2)}\n`);
writeFileSync(join(root, 'senadores.json'), `${JSON.stringify({
  geradoEm: today,
  fonte: 'Dados abertos do Senado Federal',
  senadores,
}, null, 2)}\n`);
console.log(`deputados.json: ${deputados.length}; senadores.json: ${senadores.length}`);
