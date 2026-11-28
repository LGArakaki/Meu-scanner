📄 Meu Scanner

App web (PWA) para digitalizar folhas A4, A5 e cartões pelo celular, gerando imagens JPG.

Abrir o app: https://lgarakaki.github.io/Meu-scanner/

Versão de teste: ainda falta validar o app em um aparelho real.

Recursos

• Cartão: frente e verso (verso opcional), com opção de juntar os dois em uma imagem
• A4 e A5: várias folhas, com opção de reordenar e excluir
• Detecção de bordas, ajuste manual dos 4 cantos e correção de perspectiva
• Rotação e filtros: Original, Realçado, Cinza e P&B
• Compartilhamento (em navegadores compatíveis) e download das imagens
• Uso offline após o primeiro carregamento

Como usar

1. Escolha Folha A4, Folha A5 ou Cartão.
2. Toque em Tirar foto ou Da galeria.
3. Ajuste os cantos e escolha um filtro.
4. Toque em Salvar digitalização.
5. Use Compartilhar ou Baixar imagens.

Dica: fotografe o documento inteiro, com boa luz e sobre um fundo contrastante.

Instalação

• Android (Chrome): menu ⋮ → Instalar app ou Adicionar à tela inicial
• iPhone (Safari): Compartilhar → Adicionar à Tela de Início

Privacidade

As imagens são processadas no próprio aparelho. O app não as envia a servidores; elas só são enviadas a outro destino se você compartilhar.

Atenção

O app não guarda histórico. “Salvar digitalização” mantém a imagem apenas enquanto o app está aberto. Baixe suas imagens antes de fechá-lo.

Arquivos

Arquivo
Função
index.html
Telas e estilo
app.js
Digitalização e exportação
sw.js
Funcionamento offline
manifest.json
Dados de instalação
icon-192.png, icon-512.png
Ícones

Feito com HTML, CSS e JavaScript, sem bibliotecas externas.

Atualizações

Ao alterar arquivos do app, mude a versão do cache em sw.js (por exemplo, de scanner-v1 para scanner-v2).

Autor

Luiz Gustavo Arakaki (@LGArakaki)
