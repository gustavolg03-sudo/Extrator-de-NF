# Extrator de Nota Fiscal

Aplicativo web que separa um PDF com várias notas fiscais em arquivos individuais (um PDF por NF), usando OCR para identificar o número da nota em cada página. Funciona 100% no navegador — não envia arquivos para nenhum servidor.

## Como usar em qualquer computador

### Opção 1: GitHub Pages (recomendado)

Depois de subir o projeto no GitHub:

1. No repositório, vá em **Settings** → **Pages**.
2. Em **Source**, escolha **Deploy from a branch**.
3. Selecione a branch (ex.: `main`) e a pasta **/ (root)**.
4. Salve. Em alguns minutos o site estará em:
   - `https://<seu-usuario>.github.io/<nome-do-repo>/`

Qualquer pessoa com o link pode abrir no navegador e usar, sem instalar nada.

### Opção 2: Abrir o arquivo localmente

1. Baixe ou clone o repositório.
2. Abra o arquivo `index.html` no navegador (Chrome ou Edge recomendados).

**Requisitos:** navegador moderno e internet (as bibliotecas são carregadas por CDN).

---

## Uso rápido

1. **Carregar PDF** — Clique em "Carregar PDF" e escolha um PDF com várias NFs (uma ou mais páginas por NF).
2. **Selecionar área do número** — Na primeira página onde aparece o número da NF, desenhe um retângulo com o mouse em volta do número.
3. **Aplicar em todas** — Clique em "Aplicar área em todas as páginas". O app percorre todo o PDF, lê o número na mesma posição em cada página e agrupa páginas da mesma NF.
4. **Exportar** — Clique em "Exportar PDFs (NF por arquivo)". Serão baixados arquivos `NF-<numero>.pdf`, cada um com todas as páginas daquela nota.

---

## Estrutura do projeto

```
extrator-nf/
├── index.html   # Página principal
├── style.css    # Estilos
├── script.js    # Lógica (PDF, OCR, exportação)
└── README.md    # Este arquivo
```

Nenhuma instalação ou servidor é necessário. Basta ter os arquivos e um navegador.

---

## Licença

Livre para uso e modificação.
