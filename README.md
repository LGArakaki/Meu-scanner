📄 Meu Scanner

App web (PWA) para digitalizar folhas A4, A5 e cartões pelo celular, gerando imagens JPG e PDF do cartão.

Abrir o app: https://lgarakaki.github.io/meu-scanner/

Versão de teste: ainda falta validar o app em um aparelho real.

Recursos

• Cartão: só frente ou frente e verso, com câmera e moldura de posicionamento; opção de juntar os lados em uma imagem
• A4 e A5: várias folhas, com opção de reordenar e excluir
• Detecção de bordas, ajuste manual dos 4 cantos e correção de perspectiva
• Rotação e filtros: Embelezar, Original, Realçado, Cinza e P&B
• PDF do cartão: folha A4, frente e verso centralizados, com marcas de corte (imprima em 100%)
• Filtro Embelezar para cartões
• Compartilhamento (em navegadores compatíveis) e download das imagens
• Uso offline após o primeiro carregamento

Como usar

A tela inicial mostra a lista de documentos. No topo ficam a busca e os ajustes (backup e PIN).

1. Toque no botão de câmera e escolha A4, A5, Cartão ou Da galeria.
2. Ajuste os cantos e salve.
3. Na lista, use favoritar, enviar ou ⋮ (mais opções).
4. Toque no documento para ver em tela inteira, com Enviar, Preparar, Texto, Editar e Mais.

Para adicionar, reordenar ou remover páginas: Mais → Gerenciar páginas.

Instalação

• Android (Chrome): menu ⋮ → Instalar app ou Adicionar à tela inicial
• iPhone (Safari): Compartilhar → Adicionar à Tela de Início

Privacidade

As imagens são processadas no próprio aparelho. O app não as envia a servidores; elas só são enviadas a outro destino se você compartilhar.

Documentos

As digitalizações ficam guardadas automaticamente neste aparelho e aparecem na lista da tela inicial. Limpar os dados do navegador ou desinstalar o app pode apagá-las. Guarde uma cópia do que for importante.

• Nome e categoria: Pessoais, Saúde, Casa, Contas, Banco, Outros ou uma criada por você
• Busca por nome e filtro por categoria
• Enviar: gera o PDF. Cartões saem em uma única folha A4; folhas A4 e A5, uma por página

Várias folhas

Em A4 e A5, a câmera mostra uma moldura em pé. Toque em + Próxima folha para continuar ou em Concluir para terminar.

Backup

Nos Ajustes, Fazer backup baixa um arquivo .msbk protegido por senha, com imagens, nomes e categorias. Guarde-o fora do celular. Restaurar backup recupera os documentos e mantém os que já existem no aparelho. O app lembra todo dia ou a cada 7 dias, ao ser usado. Não há envio automático. Sem a senha, não é possível recuperar o arquivo.

Preparar para envio

No documento, toque em Preparar para colocar assinatura ou carimbo (imagem), data, tarjas e marca d’água. Salvar cópia mantém o original sem alterações. Envie a cópia “(para envio)” e confira as tarjas antes.

A assinatura é uma imagem, não uma assinatura digital com certificado. É possível guardar uma, protegida por senha. Ela não entra no backup.

Validade, PIN e tamanho do PDF

• Validade: informe a data em Editar. O app avisa, ao ser usado, 30 dias antes do vencimento e depois de vencido. Não envia notificações.
• PIN: 6 números, pedido ao abrir o app e ao voltar após mais de 30 segundos. Não criptografa os documentos e não pode ser recuperado.
• PDF: escolha Melhor qualidade ou Menor ao enviar.

Leitura de texto (OCR)

No documento, toque em Texto, escolha o idioma e toque em Ler texto. Confira o resultado, copie, baixe em .txt ou salve para usar na busca.

Usa Tesseract.js 5.1.1, carregado do jsDelivr. O primeiro uso precisa de internet. A leitura é feita no aparelho e pode conter erros.

Lixeira, favoritos e nitidez

• Lixeira: documentos excluídos podem ser restaurados por 30 dias. Depois, são apagados quando o app for usado. Uma folha excluída de um documento com outras folhas não vai para a lixeira. Documentos na lixeira também entram no backup.
• Favoritos: aparecem primeiro e têm filtro próprio.
• Foto tremida: aviso aproximado, que pode falhar. Confira sempre a imagem.
• Lupa: ao arrastar um canto, o ponto aparece ampliado.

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

Feito com HTML, CSS e JavaScript. A única biblioteca externa é a do OCR.

Atualizações

Ao alterar arquivos do app, mude a versão do cache em sw.js (por exemplo, de scanner-v12 para scanner-v13).

Autor

Luiz Gustavo Arakaki (@LGArakaki)
