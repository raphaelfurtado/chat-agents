# Design

Resumo que trava as escolhas de interface para a skill `adaptive-ui`. Os detalhes, as cores de cada expert e os contrastes medidos estão em [.docs/DESIGN.md](.docs/DESIGN.md).

- **Grupo:** 3, Chat / Copiloto
- **Subtipo:** Assistente Focado
- **Tema:** somente claro

## Paleta

| Papel                       | Hex                   |
| --------------------------- | --------------------- |
| Fundo da página             | `#f7f7f4`             |
| Barra e painéis             | `#ffffff`             |
| Superfície discreta         | `#ecede7`             |
| Balão da pessoa             | `#e2e5dc`             |
| Divisórias / borda de campo | `#d5d9ce` / `#7a857e` |
| Texto / secundário          | `#1b2420` / `#56605a` |
| Destaque: mesa, ação e foco | `#1f4d3f`             |
| Erro, sobre `#fde2e4`       | `#9b3237`             |

Na home, a mesa é a interface: os experts são cadeiras, e a escolhida se funde à mesa, que assume a cor dela. O nome acompanha sempre a cor.

## Tipografia

- **Títulos e nomes dos experts:** Besley, 600 a 700
- **Texto e interface:** Schibsted Grotesk
- **Código:** Geist Mono
- Algarismos tabulares só nos números de citação: nesta fonte, abrem um vão antes da vírgula

## Forma e densidade

- **Raio:** 6px; 4px nas plaquinhas; 10px na barra, nos balões e no botão flutuante
- **Coluna:** 720px na conversa e na barra; na home, a mesa usa a largura toda
- **Espaçamento:** múltiplos de 4px; 16px entre parágrafos e 32px entre turnos
- **Alvos:** no mínimo 36px, e 44px em telas de toque
- **Bordas:** 1px; 2px na lateral de citações; sombra neutra só no que flutua
