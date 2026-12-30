# Grupo 2: Dashboard / SaaS Operacional

## Objetivo
Maximizar velocidade de leitura, tomada de decisão e execução de tarefas recorrentes com zero ruído visual.

## Subtipos (escolha 1 conforme o uso)
- **Analítico / Executivo:** Foco em KPIs comparativos, variação temporal, filtros globais e gráficos limpos.
- **Operacional / Gestão:** Foco em tabelas densas, filas de trabalho, ações em lote, atalhos de teclado e painéis laterais (`drawers`).

## Regras de Arquitetura Visual
- **Densidade controlada:** Use padding compacto (`12px–16px` dentro de painéis, `8px–12px` em linhas de tabela). Evite espaços vazios gigantes que forçam rolagem desnecessária.
- **Hierarquia cromática neutra:** 90% da tela em superfícies neutras escalonadas (fundo da página, superfície de card, borda `1px`). Reserve cores saturadas **exclusivamente** para status semânticos (sucesso, alerta, erro) e para a ação primária da tela.
- **KPIs acionáveis:** Nunca mostre um número solto. Todo KPI deve exibir: rótulo claro, valor com `tabular-nums`, variação vs. período anterior e contexto (ex.: `+12,4% vs. últimos 7 dias`).
- **Tabelas de nível profissional:**
  - Alinhe texto à esquerda e números/valores à direita.
  - Mantenha cabeçalho fixo (`sticky`), busca rápida, filtros visíveis e ações contextuais discretas no hover da linha.
  - Use badges sutis (fundo com 10% de opacidade + texto escuro correspondente), nunca pílulas neon sólidas.
- **Navegação estável:** Sidebar fixa recolhível (`220px–240px`) + barra superior fina (`48px–56px`) com breadcrumb e seletor de período/contexto.
- **Zero decoração:** Sem ilustrações vetoriais genéricas, sem saudações longas ("Olá, bem-vindo de volta! Vamos ser produtivos hoje!") e sem gradientes em gráficos.
