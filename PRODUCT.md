# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Cidadão brasileiro que quer consultar quem ocupa cargos públicos e, se quiser, acompanhar representantes — sem cadastro e sem declarar em quem votou. Uso típico no celular ou desktop, em consulta pontual ou acompanhamento recorrente de votações e gastos.

## Product Purpose

Tornar a transparência pública utilizável: abrir o Painel Público de imediato, mostrar fichas e contas com dados oficiais, e permitir acompanhar agentes públicos só depois da consulta. Sucesso é a pessoa entender o mandato, o voto e o gasto a partir das fontes oficiais, e manter o acompanhamento sob seu controle no aparelho.

## Positioning

Consulta pública primeiro; acompanhamento opcional e local. Diferente de redes partidárias ou apps que pedem conta: a lista de quem se acompanha fica só no `localStorage`, pode ser exportada ou apagada, e nunca é enviada a servidores. Os dados exibidos são de agentes públicos no exercício do cargo, publicados pelos próprios órgãos.

## Operating Context

PWA instalável (shell + service worker). Rotas principais: Painel Público (e Contas / Gastos por Poder), Resumo / Acompanhamento, Quem acompanho, Comparador de votações, Alertas, Perfil (domicílio, tema, backup). Fontes ao vivo ou resumos gerados: Câmara, Senado, TSE, Executivo/STF locais, Siconfi (Tesouro), Portal da Transparência / Siga Brasil para emendas. Deploy canônico: Cloudflare Workers em `monitor-cidadao.com.br`.

## Capabilities and Constraints

- Sem login, sem pergunta de voto, sem onboarding obrigatório no primeiro acesso.
- Acompanhar é escolha no perfil; preferências e alertas ficam no dispositivo.
- Backup JSON (exportar / restaurar / apagar tudo) no Perfil.
- Temas claro, escuro e sistema.
- Nada inventado: sem dados fictícios; fontes oficiais nomeadas na interface.
- Stack existente: HTML estático + módulos ES, CSS próprio, Wrangler/`dist`; app Expo irmão para paridade móvel.
- Worker legado `cola-cidada` pode coexistir até cutover completo; canônico é `monitor-cidadao`.

## Brand Commitments

Nome: **Monitor Cidadão**. Desenvolvido pela **Klivfy Tecnologia**. Identidade **Placa de Transparência**: azul-tinta municipal (`#0a4560`) no shell e ações; solo frio de placa; âmbar (`#8b5a00`) só em estado/alerta; tipografia Public Sans (UI) + Archivo (cifras/títulos). Marca/favicon (`icon.svg`): gramática da bandeira (verde `#009C3B`, losango `#FFDF00`, disco `#002776`, Cruz do Sul). Voz direta, cívica, em português do Brasil; sem jargão de marketing de campanha.

## Evidence on Hand

- README e copy de produção em `index.html` / `src/brand.js`.
- Dados e scripts em `src/data/`, `scripts/build-*.mjs`.
- Provas de qualidade: testes unitários e e2e Playwright (incl. a11y); sem depoimentos de usuários externos — não fabricar casos ou métricas de adoção.

## Product Principles

1. Público antes do pessoal: a consulta não exige compromisso de acompanhamento.
2. Honestidade da fonte: cada número e voto aponta para o órgão que o publicou.
3. Privacidade por desenho: opinião política sensível não sai do aparelho.
4. Controle do cidadão: exportar, restaurar e apagar são ações reais, não ornamentais.
5. Clareza no mandato: datas, cargos e limites são legíveis sem jargão interno.

## Accessibility & Inclusion

Meta alinhada a WCAG 2.2 AA nas telas web (contraste, foco, teclado, alvos de toque, nomes acessíveis). Conteúdo e UI em português do Brasil; temas claro e escuro com contraste verificável no contexto real.
