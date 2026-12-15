---
name: Monitor Cidadão
description: Transparência pública — Painel primeiro, acompanhamento opcional no aparelho
colors:
  primary: "#006b26"
  on-primary: "#ffffff"
  primary-container: "#dff2e1"
  on-primary-container: "#164c26"
  secondary: "#3854c6"
  on-secondary: "#ffffff"
  secondary-container: "#dde1ff"
  on-secondary-container: "#193aad"
  tertiary: "#6d5e00"
  on-tertiary: "#ffffff"
  tertiary-container: "#ffe085"
  on-tertiary-container: "#493f00"
  error: "#ba1a1a"
  on-error: "#ffffff"
  error-container: "#ffdad6"
  on-error-container: "#410002"
  surface: "#f9f9fc"
  on-surface: "#1a1c1e"
  surface-container-low: "#f3f3f6"
  surface-container: "#eeeef0"
  surface-container-high: "#e8e8ea"
  surface-container-highest: "#e2e2e5"
  surface-container-lowest: "#ffffff"
  on-surface-variant: "#3e4a3d"
  outline: "#6e7a6c"
  outline-variant: "#becab9"
typography:
  display:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "0"
  headline:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.27
    letterSpacing: "0"
  title:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.15px"
  body:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0.5px"
  label:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.33
    letterSpacing: "0.5px"
rounded:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "20px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.full}"
    padding: "10px 20px"
    height: "44px"
  button-outlined:
    backgroundColor: "transparent"
    textColor: "{colors.primary}"
    rounded: "{rounded.full}"
    padding: "10px 20px"
    height: "44px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.full}"
    padding: "10px 16px"
    height: "44px"
  chip:
    backgroundColor: "{colors.surface-container}"
    textColor: "{colors.on-surface-variant}"
    rounded: "{rounded.full}"
    padding: "6px 12px"
    height: "32px"
  chip-selected:
    backgroundColor: "{colors.primary-container}"
    textColor: "{colors.on-primary-container}"
    rounded: "{rounded.full}"
    padding: "6px 12px"
    height: "32px"
  card:
    backgroundColor: "{colors.surface-container-lowest}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: "16px"
  input:
    backgroundColor: "{colors.surface-container-lowest}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.sm}"
    padding: "12px 14px"
    height: "48px"
  nav-active:
    backgroundColor: "{colors.primary-container}"
    textColor: "{colors.on-primary-container}"
    rounded: "{rounded.full}"
    padding: "8px 12px"
---

# Design System: Monitor Cidadão

## Overview

**Creative North Star: "O Balcão da Transparência"**

A interface se comporta como um balcão público: a pessoa chega, consulta o que é de todos e só depois decide acompanhar alguém. Densidade de Operate — listas, filtros, fichas e tabelas com caption de fonte — com personalidade institucional-calma, nunca de campanha. Verde da bandeira marca ação e estado ativo; azul e ouro ficam de apoio; superfícies M3 carregam a hierarquia sem cartões decorativos.

Anti-referências confirmadas: dashboard roxo / glow, cream + terracotta + serif de display, cards no herói, colagens e overlays promocionais. Inter e Material Symbols são locais (LGPD: sem pedido a terceiros).

**Key Characteristics:**
- Painel público primeiro; acompanhamento opcional e local
- Tokens M3 com temas claro e escuro definidos separadamente
- Hierarquia tonal > sombra; sombra só em elevação ou estado
- Alvos ≥44px; hover só com `(hover) and (pointer:fine)`
- Fontes oficiais nomeadas na UI (captions, créditos, selos)

## Colors

Paleta clara inspirada na bandeira, com neutros frios de leitura; o escuro usa superfícies próprias, sem invert-filter.

### Primary
- **Verde Bandeira Institucional** (#006b26): ações, links de ênfase, nav ativa (`primary-container` #dff2e1 / on #164c26).

### Secondary
- **Azul Congresso** (#3854c6): seleção e apoio — nunca compete com o verde de ação.

### Tertiary
- **Ouro de Destaque** (#6d5e00 / container #ffe085): destaques pontuais (alertas brandos, chips de ênfase).

### Neutral
- **Cinza Leitura Clara** (#f9f9fc): surface / fundo.
- **Tinta Quase Preta** (#1a1c1e): texto principal.
- **on-surface-variant** (#3e4a3d): texto secundário / muted.
- Contêineres: low #f3f3f6 → highest #e2e2e5; outline-variant #becab9 para divisores.

### Named Rules
**The One Voice Rule.** Verde é a voz de ação. Azul e ouro não usurpam CTA nem nav ativa.

**The Honest Source Rule.** Cor sozinha não carrega alerta: texto ou ícone acompanham erro/aviso.

## Typography

**Display Font:** Inter (system-ui / Segoe UI / Roboto fallback)  
**Body Font:** Inter  
**Icons:** Material Symbols Outlined (local)

**Character:** Uma família só, pesos 400–700; hierarquia por tamanho e peso, não por ornamentação. Operar, não vender.

### Hierarchy
- **Display** (700, ~1.75rem / 1.25): títulos de tela raros.
- **Headline / title-large** (700, 1.375rem / 1.75rem): H1 de rota.
- **Title** (600, 1.25rem): seções e cards.
- **Body** (400, 1rem / 1.5): leitura corrida; body-medium 0.875rem em listas densas.
- **Label** (500, 0.75–0.875rem, letter-spacing 0.1–0.5px): chips, captions, metadados.

### Named Rules
**The Ligature Safe Rule.** Ícones `.mi` nunca herdam `text-transform` nem `letter-spacing` do pai.

## Layout

Margens móveis 16px; ritmo 4/8px; conteúdo até ~1200px. Desktop: sidebar fixa + main. Mobile (≤900px): bottom nav M3 (~80px + safe-area), header compacto, `viewport-fit=cover`. Painel de acompanhamento: até três colunas no desktop. Faixas horizontais (`data-edge-fade`) para bancadas e chips, não grids de cartão no Comparador.

## Elevation & Depth

Profundidade por camadas tonais (surface-container-*). Sombras M3 discretas, verde-acinzentadas, para hierarquia — não para “flutuação” permanente.

### Shadow Vocabulary
- **elevation-1** (`0 1px 2px rgba(25, 40, 30, 0.06)`): pouso leve / app bar.
- **elevation-2** (`0 3px 10px rgba(25, 40, 30, 0.08)`): card em hover fino / overlay leve.
- **elevation-3+**: modais e folhas.

### Named Rules
**The Flat-By-Default Rule.** Em repouso, superfície flat. Sombra responde a estado (hover fine-pointer, modal, sheet).

## Shapes

Cantos M3: 4 / 8 / 12 / 20 / full. Botões e chips em `full` (pílula). Cards e painéis em `md` (12px). Inputs em `sm` (8px). Evitar radius zero estilo broadsheet e cards “hero” arredondados grandes.

## Components

### Buttons
- **Shape:** pílula (`9999px`), min-height 44px.
- **Primary:** verde / on-primary; hover só com ponteiro fino.
- **Outlined / Ghost:** borda outline ou transparente; mesmo alvo de toque.
- **Danger:** error; nunca só pela cor.

### Chips
- Contêiner neutro; selecionado em primary-container; filtros com `aria-pressed` ou fieldset legendado.

### Cards / Containers
- Fundo lowest ou tonal-low; padding 16px; borda outline-variant opcional; sem accent border lateral grosso como assinatura.

### Inputs / Fields
- Altura ~48px; focus com outline primary; preference-rows ≥48px.

### Navigation
- Desktop: sidebar; ativo em primary-container + ícone.
- Mobile: bottom nav com pill ativa; padding inferior do conteúdo limpa a barra.

### Signature: table captions & source honesty
Tabelas de votos e gastos expõem `.table-caption` visível (período + fonte). Bancada do Comparador é faixa horizontal focável.

## Do's and Don'ts

### Do:
- **Do** abrir no Painel Público sem onboarding de conta ou voto.
- **Do** nomear a fonte oficial junto ao dado (caption, créditos, selo).
- **Do** manter alvos ≥44px e foco visível por teclado.
- **Do** verificar contraste no tema claro e no escuro (4,5:1 texto normal).

### Don't:
- **Don't** usar verde + azul + ouro com peso igual na mesma viewport.
- **Don't** introduzir login ou coleta de voto só para “combinar” com protótipo Stitch.
- **Don't** depender de Google Fonts / ícones remotos.
- **Don't** tratar borda lateral colorida grossa como padrão de card (side-tab AI tell).
- **Don't** esconder caption de tabela ou estado só com cor.
