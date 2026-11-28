# 📄 Meu Scanner

App web (PWA) para digitalizar folhas A4, A5 e cartões pelo celular, gerando imagens JPG e PDF do cartão.

**Abrir o app:** https://lgarakaki.github.io/meu-scanner/

> Versão de teste: ainda falta validar o app em um aparelho real.

## Recursos

- **Cartão:** só frente ou frente e verso, com câmera e moldura de posicionamento; opção de juntar os lados em uma imagem
- **A4 e A5:** várias folhas, com opção de reordenar e excluir
- Detecção de bordas, ajuste manual dos 4 cantos e correção de perspectiva
- Rotação e filtros: Embelezar, Original, Realçado, Cinza e P&B
- PDF do cartão: folha A4, frente e verso centralizados, com marcas de corte (imprima em 100%)
- Filtro Embelezar para cartões
- Compartilhamento (em navegadores compatíveis) e download das imagens
- Uso offline após o primeiro carregamento

## Como usar

1. Escolha **Folha A4**, **Folha A5** ou **Cartão**.
2. Toque em **Tirar foto** ou **Da galeria**.
3. Ajuste os cantos e escolha um filtro.
4. Toque em **Salvar digitalização**.
5. Use **Enviar PDF**, **Compartilhar** ou **Baixar imagens**.

**Dica:** fotografe o documento inteiro, com boa luz e sobre um fundo contrastante.

## Instalação

- **Android (Chrome):** menu ⋮ → **Instalar app** ou **Adicionar à tela inicial**
- **iPhone (Safari):** Compartilhar → **Adicionar à Tela de Início**

## Privacidade

As imagens são processadas no próprio aparelho. O app não as envia a servidores; elas só são enviadas a outro destino se você compartilhar.

## Documentos

As digitalizações ficam guardadas automaticamente neste aparelho, na aba **Documentos**. Limpar os dados do navegador ou desinstalar o app pode apagá-las. Guarde uma cópia do que for importante.

- Nome e categoria: Pessoais, Saúde, Casa, Contas, Banco, Outros ou uma criada por você
- Busca por nome e filtro por categoria
- **Enviar:** gera o PDF. Cartões saem em uma única folha A4; folhas A4 e A5, uma por página

## Várias folhas

Em A4 e A5, a câmera mostra uma moldura em pé. Toque em **+ Próxima folha** para continuar ou em **Concluir** para terminar.

## Backup

Na aba **Documentos**, **Fazer backup** baixa um arquivo `.msbk` protegido por senha, com imagens, nomes e categorias. Guarde-o fora do celular. **Restaurar backup** recupera os documentos e mantém os que já existem no aparelho. O app lembra todo dia ou a cada 7 dias, ao ser usado. Não há envio automático. Sem a senha, não é possível recuperar o arquivo.

## Arquivos

| Arquivo | Função |
|---|---|
| `index.html` | Telas e estilo |
| `app.js` | Digitalização e exportação |
| `sw.js` | Funcionamento offline |
| `manifest.json` | Dados de instalação |
| `icon-192.png`, `icon-512.png` | Ícones |

Feito com HTML, CSS e JavaScript, sem bibliotecas externas.

## Atualizações

Ao alterar arquivos do app, mude a versão do cache em `sw.js` (por exemplo, de `scanner-v6` para `scanner-v7`).

## Autor

Luiz Gustavo Arakaki ([@LGArakaki](https://github.com/LGArakaki))
