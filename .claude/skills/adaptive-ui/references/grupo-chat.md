# Grupo 3: Chat / Copiloto / Interface Conversacional

## Objetivo
Priorizar legibilidade contínua, clareza de turnos entre usuário e assistente, fluidez no streaming e controle sobre o contexto.

## Subtipos (escolha 1 conforme o papel do chat)
- **Assistente Focado (estilo Claude/ChatGPT):** Coluna central estreita, zero distrações, foco total no texto e blocos de código/artefatos.
- **Copiloto Embutido (Split View):** Conversa à esquerda (`360px–420px`) + área de trabalho/documento/preview à direita sincronizada.

## Regras de Arquitetura Visual
- **Largura ideal de leitura:** Limite o fluxo de mensagens a `680px–760px` (`65ch–75ch`). Linhas largas demais cansam a leitura rapidamente.
- **Diferenciação limpa de turnos:**
  - Mensagem do usuário: bolha discreta alinhada à direita ou bloco com fundo levemente contrastante (`#F3F4F6` ou `#1F2937`).
  - Resposta do assistente: **sem bolha fechada** — renderize direto sobre o fundo principal com tipografia limpa, bom espaçamento entre parágrafos (`12px–16px`) e hierarquia clara de títulos/listas.
- **Composer (caixa de entrada) ancorado:** Fixo na base com borda nítida, foco claro, suporte a `Enter` para enviar / `Shift+Enter` para quebra de linha, anexo discreto e botão de parar geração (`Stop`) visível durante o streaming.
- **Estados de execução transparentes:**
  - Mostre indicadores discretos quando o sistema estiver "pensando", buscando ou executando ferramentas (em etapas colapsáveis, sem bloquear a leitura).
  - Durante o streaming, evite pulos bruscos de layout (`layout shift`) e mantenha o scroll inteligente (acompanha o fim, mas para se o usuário rolar para cima).
- **Rich content bem resolvido:** Blocos de código com linguagem identificada, botão de copiar de 1 clique e rolagem horizontal interna; tabelas e citações com borda lateral limpa.
- **Zero ruído visual:** Sem avatares 3D brilhantes, sem balões coloridos vibrantes e sem excesso de botões abaixo de cada mensagem (limite ações secundárias como copiar/regenerar ao hover ou fim do turno).
