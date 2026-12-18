<p align="center">
  <a href="https://www.npmjs.com/package/xls-reader">
    <img src="https://raw.githubusercontent.com/zanlucathiago/xls-reader/main/assets/banner.png" alt="xls-reader — leitor sem dependências para .xls legado (BIFF8 / Excel 97–2003)" width="820" />
  </a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/xls-reader"><img src="https://img.shields.io/npm/v/xls-reader.svg?color=cb3837&logo=npm" alt="versão no npm" /></a>
  <a href="https://www.npmjs.com/package/xls-reader"><img src="https://img.shields.io/npm/dm/xls-reader.svg?color=cb3837&logo=npm" alt="downloads no npm" /></a>
  <a href="https://github.com/zanlucathiago/xls-reader/actions/workflows/ci.yml"><img src="https://github.com/zanlucathiago/xls-reader/actions/workflows/ci.yml/badge.svg" alt="status do CI" /></a>
  <a href="https://codecov.io/gh/zanlucathiago/xls-reader"><img src="https://codecov.io/gh/zanlucathiago/xls-reader/branch/main/graph/badge.svg" alt="cobertura" /></a>
  <a href="https://bundlephobia.com/package/xls-reader"><img src="https://img.shields.io/bundlephobia/minzip/xls-reader.svg?label=min%2Bgzip" alt="tamanho do bundle" /></a>
  <img src="https://img.shields.io/badge/dependencies-0-brightgreen.svg" alt="zero dependências" />
  <a href="./LICENSE"><img src="https://img.shields.io/npm/l/xls-reader.svg?color=blue" alt="licença MIT" /></a>
</p>

<p align="center">
  <a href="https://zanlucathiago.github.io/xls-reader/demo.html"><strong>Demo ao vivo</strong></a> · <a href="https://zanlucathiago.github.io/xls-reader/">Website</a> · <a href="./README.md">English</a> · <strong>Português (BR)</strong>
</p>

Roda no Node e no navegador — só precisa de `Uint8Array` / `DataView`. São
**~3,8 KB min+gzip com zero dependências de runtime**, saída dupla ESM/CJS,
totalmente tipado, e publicado no npm com
[provenance](https://docs.npmjs.com/generating-provenance-statements).

```bash
npm install xls-reader
# ou: pnpm add xls-reader / yarn add xls-reader
```

## Conteúdo

- [Por que isso existe](#por-que-isso-existe)
- [Uso](#uso)
- [Converter um .xls para JSON](#converter-um-xls-para-json)
- [Linha de comando](#linha-de-comando)
- [API](#api)
- [Comparação](#comparação)
- [Suportado](#suportado)
- [Limitações](#limitações)
- [FAQ](#faq)
- [Versionamento](#versionamento)
- [Contribuindo](#contribuindo)

## Por que isso existe

Leitores modernos como o [ExcelJS](https://github.com/exceljs/exceljs) só lidam
com o formato mais novo `.xlsx` (OOXML). O leitor de `.xls` de facto,
[SheetJS](https://sheetjs.com), **não publica mais no registro do npm** — sua
última versão no npm (`0.18.5`) está congelada com vulnerabilidades conhecidas, e
as correções saem apenas do CDN próprio dele. Instalar de um CDN significa que o
`npm audit` e o Dependabot não enxergam o pacote, então você perde os alertas
automáticos de vulnerabilidade.

O `xls-reader` é uma alternativa pequena, focada e **publicada no npm** para o
caso comum: _ler as células de um `.xls` legado_. Sem dependências, licença MIT,
coberto pelas mesmas ferramentas de supply-chain do resto da sua árvore.

## Uso

```ts
import { readFile } from "node:fs/promises";
import { readXls } from "xls-reader";

const workbook = readXls(await readFile("posicao.xls"));

for (const sheet of workbook.sheets) {
  console.log(sheet.name);
  for (const row of sheet.rows) {
    console.log(row); // ex.: ["BANCO DAYCOVAL S/A", "CDB", "CDI", 1.1, Date(2024-04-02), 1000, ...]
  }
}
```

Atalho para uma única planilha:

```ts
import { readFirstSheet } from "xls-reader";

const sheet = readFirstSheet(bytes);
```

No navegador (ex.: a partir de um `<input>` de arquivo):

```ts
import { readXls } from "xls-reader";

input.addEventListener("change", async () => {
  const file = input.files?.[0];
  if (!file) return;
  const workbook = readXls(await file.arrayBuffer());
  console.table(workbook.sheets[0]?.rows);
});
```

## Converter um .xls para JSON

O `sheetToObjects` usa a primeira linha como chaves e retorna um objeto por
linha de dados:

```ts
import { readFirstSheet, sheetToObjects } from "xls-reader";

const sheet = readFirstSheet(bytes);
const json = sheet ? sheetToObjects(sheet) : [];
// [{ Emitente: "BANCO X S/A", Taxa: 1.1, Data: 2024-04-02T00:00:00.000Z }, ...]
```

Colunas com cabeçalho vazio são ignoradas e linhas curtas são preenchidas com
`null`. Passe `{ headerRow }` quando o cabeçalho não for a primeira linha (ex.:
há uma linha de título acima dele).

Tratando uma entrada que não é `.xls` — `isXls` para uma checagem rápida antes,
e `XlsError.reason` para decidir o que fazer sem comparar o texto da mensagem:

```ts
import { isXls, readXls, XlsError } from "xls-reader";

if (!isXls(bytes)) throw new Error("Envie um arquivo .xls do Excel 97-2003");

try {
  const workbook = readXls(bytes);
} catch (err) {
  if (!(err instanceof XlsError)) throw err;
  // err.reason: "not-ole2" (ex.: um .xlsx, CSV ou HTML com nome .xls), "not-xls"
  // (um arquivo OLE2 como um .doc), "corrupt" (danificado/truncado), "encrypted"
  // (protegido por senha), "unsupported-version" (Excel 5.0/95 ou anterior),
  // "too-large" (acima do seu maxCells), "invalid-option"
  console.error(err.reason, err.message);
}
```

## Linha de comando

Sem escrever código, para uma olhada rápida ou um pipeline no shell — o pacote
inclui um bin `xls-reader` que imprime as células de um workbook como JSON (ou
CSV) no stdout:

```bash
npx xls-reader relatorio.xls                    # todas as planilhas, formatado
npx xls-reader relatorio.xls --objects          # linhas com chaves do cabeçalho
npx xls-reader relatorio.xls --sheet 0 --compact > planilha0.json
npx xls-reader relatorio.xls --csv --sheet 0 > planilha0.csv
```

| Flag                | Efeito                                                  |
| ------------------- | ------------------------------------------------------- |
| `--objects`         | Cada linha como objeto com chaves da linha de cabeçalho |
| `--csv`             | A planilha selecionada como CSV (exige uma única aba)   |
| `--sheet <nome\|n>` | Só a planilha com este nome ou índice (base 0)          |
| `--visible-only`    | Ignora planilhas `hidden` e `very-hidden`               |
| `--compact`         | JSON em uma linha (o padrão é formatado)                |

A saída vai para o stdout; erros vão para o stderr com código de saída diferente
de zero. O `--csv` serializa uma única planilha, então combine com `--sheet`
quando o workbook tiver mais de uma — do contrário ele encerra com erro listando
as planilhas disponíveis.

## API

### `readXls(data: ArrayBuffer | Uint8Array, options?: { maxCells?: number }): Workbook`

Faz o parsing do workbook inteiro. Lança `XlsError` se os bytes não forem um
`.xls` BIFF.

Cada aba volta como uma grade densa, então uma única célula lá embaixo e à
direita já a deixa grande: uma aba pode legitimamente precisar de até 65536 × 256
células (~137 MB). Num servidor que lê uploads de terceiros, passe `maxCells`
para limitar o tamanho total das grades (linhas × colunas somando todas as abas,
incluindo o preenchimento em branco). Acima do limite, o `readXls` lança um
`XlsError` com `reason: "too-large"` antes de alocar qualquer grade:

```ts
const workbook = readXls(bytes, { maxCells: 1_000_000 }); // no máximo ~8 MB de grade
```

### `isXls(data: ArrayBuffer | Uint8Array): boolean`

`true` quando os bytes são um arquivo OLE2 com um stream de workbook BIFF8 (Excel
97-2003); um arquivo mais antigo do Excel 5.0/95 dá `false`, já que o `readXls`
não consegue lê-lo. Lê só o diretório do contêiner e o primeiro registro do
stream, nunca as células, e não lança erro para entrada inválida. O `readXls`
ainda pode lançar `"corrupt"` se o workbook estiver danificado, ou `"encrypted"`
se ele for protegido por senha.

### `readFirstSheet(data, options?: { visibleOnly?: boolean; maxCells?: number }): Sheet | undefined`

A primeira planilha, para o caso de uma única aba. Passe `{ visibleOnly: true }`
para pular abas ocultas e muito ocultas (muitas vezes abas de apoio que ficam na
frente); nesse caso, retorna `undefined` se todas as abas estiverem ocultas. O
`maxCells` funciona como no `readXls` e conta todas as abas, já que o workbook
inteiro é decodificado.

### `sheetToObjects(sheet: Sheet, options?: SheetToObjectsOptions): RowObject[]`

Transforma as linhas de uma planilha em objetos com chaves vindas de uma linha
de cabeçalho (a primeira, por padrão). Colunas com cabeçalho vazio são ignoradas
e linhas curtas são preenchidas com `null`.

| Opção              | Padrão        | O que faz                                                                                                          |
| ------------------ | ------------- | ------------------------------------------------------------------------------------------------------------------ |
| `headerRow`        | `0`           | Linha (começando em 0) com as chaves; as linhas acima dela são ignoradas.                                          |
| `skipBlankRows`    | `false`       | Descarta linhas em que todas as células são `null` ou texto só com espaços.                                        |
| `duplicateHeaders` | `"overwrite"` | `"overwrite"`: um cabeçalho repetido fica com a coluna mais à direita. `"suffix"`: renomeia para `Id_2`, `Id_3`, … |

```ts
const rows = sheetToObjects(sheet, { skipBlankRows: true, duplicateHeaders: "suffix" });
// cabeçalho ["Id", "Name", "Id"] → [{ Id: 1, Name: "Ada", Id_2: 7 }, …]
```

### `sheetToCsv(sheet: Sheet, options?: { delimiter?: string; eol?: string; dateFormat?: "iso" | "compact" }): string`

Serializa uma planilha para uma string CSV com aspas no padrão RFC-4180. Cada
célula é convertida com `cellToString` (abaixo), então `dateFormat` funciona do
mesmo jeito. `delimiter` é `,` por padrão e `eol` é `\n` (use `\r\n` para o
formato do Excel).

```ts
import { readFirstSheet, sheetToCsv } from "xls-reader";

const sheet = readFirstSheet(bytes);
const csv = sheet ? sheetToCsv(sheet) : "";
// "Name,Age\nAda,36\nAlan,41"
```

### `cellToString(cell: Cell, options?: { dateFormat?: "iso" | "compact" }): string`

Uma célula como texto, do mesmo jeito que o `sheetToCsv` escreve: uma célula em
branco vira `""`, um `CellError` vira o seu código (ex.: `#DIV/0!`) e um `Date`
vira texto em UTC. `dateFormat: "iso"` (o padrão) é o `Date.toISOString()`;
`"compact"` dá `2024-04-02` para uma data à meia-noite UTC e
`2024-04-02T09:30:15Z` nos outros casos.

```ts
import { cellToString, readFirstSheet } from "xls-reader";

const rows = readFirstSheet(bytes)?.rows ?? [];
const text = rows.map((row) => row.map((cell) => cellToString(cell, { dateFormat: "compact" })));
// [["Name", "Born"], ["Ada", "1815-12-10"]]
```

### `excelSerialToDate(serial: number, date1904: boolean): Date`

A conversão bruta de número serial → `Date` (UTC), caso você precise dela
diretamente.

### Tipos

```ts
type Cell = string | number | boolean | Date | CellError | null;

// Lançado para entrada ilegível ou opção inválida; `reason` é um código estável.
class XlsError extends Error {
  readonly reason:
    | "not-ole2"
    | "not-xls"
    | "corrupt"
    | "encrypted"
    | "unsupported-version"
    | "too-large"
    | "invalid-option";
}

// Um valor de erro do Excel, ex.: new CellError("#DIV/0!"). `.code` é o texto do erro.
class CellError {
  readonly code: "#NULL!" | "#DIV/0!" | "#VALUE!" | "#REF!" | "#NAME?" | "#NUM!" | "#N/A";
}

type SheetVisibility = "visible" | "hidden" | "very-hidden";

interface Sheet {
  name: string;
  visibility: SheetVisibility;
  rows: Cell[][]; // densa, preenchida com null até a última coluna usada
}

interface Workbook {
  sheets: Sheet[];
}
```

- **Números** voltam como `number` (tanto na codificação `NUMBER` quanto na
  compacta `RK`).
- **Datas** — um número cujo formato de célula é de data/hora (embutido ou
  customizado) volta como `Date` (UTC). Use `excelSerialToDate` se precisar da
  conversão bruta.
- Células **de erro** voltam como `CellError` (ex.: `#DIV/0!`, `#N/A`) — teste
  `cell instanceof CellError` e leia `cell.code`. Em JSON viram
  `{ "code": "#DIV/0!" }`.
- Células **em branco** viram `null`.
- **Visibilidade** — cada planilha informa se é `visible`, `hidden` ou
  `very-hidden`, então dá para pular as abas ocultas de lookup/config. Substreams
  de gráfico, macro e VBA não são planilhas e ficam de fora de `workbook.sheets`.

## Comparação

|                                       | **xls-reader** | SheetJS (`xlsx`)         | ExcelJS |
| ------------------------------------- | -------------- | ------------------------ | ------- |
| Lê `.xls` legado (BIFF8)              | ✅             | ✅                       | ❌      |
| Lê `.xlsx` (OOXML)                    | ❌             | ✅                       | ✅      |
| Correções recentes no registro do npm | ✅             | ⚠️ congelado em `0.18.5` | ✅      |
| Dependências de runtime               | **0**          | várias                   | várias  |
| Tamanho de instalação                 | ~4 KB min+gzip | grande                   | grande  |
| Atestado de provenance no npm         | ✅             | ❌                       | ❌      |
| Escreve arquivos / estilos / gráficos | ❌             | ✅                       | ✅      |

Se você precisa **escrever** planilhas, estilizar células ou ler `.xlsx`, use o
ExcelJS ou o SheetJS. O `xls-reader` faz uma coisa de propósito: extrair os
valores de um `.xls` legado.

## Suportado

- Container OLE2 / Compound File (streams normais **e** mini streams).
- Registros BIFF8: `LABELSST`, `LABEL`, `RSTRING`, `NUMBER`, `RK`, `MULRK`,
  `BLANK`, `MULBLANK`, `BOOLERR`, `FORMULA` (+ seu resultado `STRING`).
- Tabela de strings compartilhadas (`SST`), incluindo strings divididas entre
  registros `CONTINUE`.
- Detecção de datas via `XF` + `FORMAT`, e os sistemas de data 1900 / 1904.
- Visibilidade da planilha (`visible` / `hidden` / `very-hidden`); substreams de
  gráfico, macro do Excel 4 e VBA são reconhecidos e ignorados (não são planilhas).

## Limitações

- Somente leitura, e lê **valores** — não estilos, geometria de células
  mescladas ou gráficos.
- Apenas BIFF8 (Excel 97+). Os mais antigos BIFF5/BIFF7 (Excel 5.0/95) e
  anteriores lançam um `XlsError` com `reason: "unsupported-version"`; salve-os
  de novo como Excel 97-2003. Também não lê os arquivos HTML/XML que algumas
  ferramentas rotulam erradamente como `.xls` (confira os magic bytes).
- Workbooks criptografados (protegidos por senha) não são suportados; eles lançam
  um `XlsError` com `reason: "encrypted"`.
- Datas anteriores a 1900-03-01 no sistema 1900 ficam com um dia de diferença
  (o bug histórico de ano bissexto do Excel); dados do mundo real não são
  afetados.

## FAQ

### Como leio um arquivo `.xls` no Node.js?

Instale o `xls-reader`, leia o arquivo em bytes e chame `readXls` — sem outra
configuração, sem módulos nativos:

```ts
import { readFile } from "node:fs/promises";
import { readXls } from "xls-reader";

const workbook = readXls(await readFile("relatorio.xls"));
```

### É uma alternativa ao SheetJS (`xlsx`)?

Para **ler `.xls` legado**, sim. O SheetJS não publica mais no npm, então o
`xls-reader` é uma opção pequena, publicada no npm e sem dependências quando você
só precisa dos valores das células. Ele não escreve arquivos nem lê `.xlsx` —
para isso, use SheetJS ou ExcelJS.

### Consegue ler arquivos `.xlsx`?

Não. `.xlsx` é o formato mais novo OOXML (XML zipado) — um container totalmente
diferente. O `xls-reader` lida apenas com o `.xls` binário BIFF8, mais antigo.
Use o [ExcelJS](https://github.com/exceljs/exceljs) para `.xlsx`.

### Como converto um `.xls` para JSON?

Veja [Converter um .xls para JSON](#converter-um-xls-para-json) acima — chame
`sheetToObjects(sheet)` para usar a linha de cabeçalho como chaves de cada linha.

### Funciona no navegador?

Sim. Ele só usa `Uint8Array` / `DataView`, então passe um `ArrayBuffer` (ex.: de
um `<input>` de arquivo ou `fetch`) direto para o `readXls`.

## Versionamento

Desde a 1.0.0, a API pública (tudo o que é exportado de `xls-reader`, mais as
flags do CLI) segue o [semver](https://semver.org): features novas chegam em
versões minor e qualquer mudança incompatível espera uma major. Dependa de
`^1.0.0` e você recebe correções e features conforme forem lançadas.

Vindo da `0.x`? A 1.0.0 tem a mesma API da 0.11.0, então troque a faixa no
`package.json` para `^1.0.0` e reinstale — sem mudar código. Uma faixa `^0.7.0`
nunca pega a 0.8 ou posteriores (o npm trata cada minor da 0.x como
incompatível), por isso é preciso atualizar a faixa uma vez.

## Contribuindo

Relatos de bug, arquivos de exemplo e PRs são muito bem-vindos — veja
[CONTRIBUTING.md](./CONTRIBUTING.md). Leia também o
[Código de Conduta](./CODE_OF_CONDUCT.md). Para reportar um problema de
segurança, veja a [Política de Segurança](./SECURITY.md).

## Licença

[MIT](./LICENSE) © Thiago Zanluca
