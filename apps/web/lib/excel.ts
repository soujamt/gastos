import { zip } from "@/lib/zip"

/**
 * Libros de Excel (.xlsx) sencillos: hojas con encabezado fijo, filtros y
 * números y fechas de verdad, para sumar y ordenar. Un .xlsx es un .zip con
 * unos XML adentro; escribir los que hacen falta evita una librería entera.
 */
export type Celda = string | number | Date | null

/** Separa el texto y las fechas de los números, pegados a la derecha. */
const CON_SANGRIA = `<alignment horizontal="left" indent="1"/>`

/** Cada formato: su número en el libro (ver `estilos`) y su alineación. */
const FORMATOS = {
  texto: { id: 0, alineacion: CON_SANGRIA },
  entero: { id: 3, alineacion: "" },
  soles: { id: 164, alineacion: "" },
  precio: { id: 165, alineacion: "" },
  dia: { id: 166, alineacion: CON_SANGRIA },
  mes: { id: 167, alineacion: CON_SANGRIA },
}
type Formato = keyof typeof FORMATOS
const ORDEN = Object.keys(FORMATOS) as Formato[]

/** Cada formato tiene dos estilos seguidos: sus celdas y su encabezado. */
const estiloDe = (formato: Formato) => 1 + 2 * ORDEN.indexOf(formato)
const estiloDelTitulo = (formato: Formato) => estiloDe(formato) + 1

export type Columna = {
  titulo: string
  formato: Formato
  /** En caracteres. */
  ancho: number
}
export type Hoja = { nombre: string; columnas: Columna[]; filas: Celda[][] }

const XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n`
const HOJA_DE_CALCULO =
  "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
const RELACIONES =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
const PAQUETE = "http://schemas.openxmlformats.org/package/2006"
const TIPO = "application/vnd.openxmlformats-officedocument.spreadsheetml"

function escapar(texto: string) {
  return (
    texto
      // El XML no admite caracteres de control, ni siquiera escapados.
      // eslint-disable-next-line no-control-regex
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
  )
}

/** "A", "B"… "Z", "AA": el nombre de una columna por su posición desde 0. */
function letra(columna: number): string {
  const resto = String.fromCharCode(65 + (columna % 26))
  return columna < 26 ? resto : letra(Math.floor(columna / 26) - 1) + resto
}

/** Excel cuenta los días desde el 30 de diciembre de 1899. */
const diaDeExcel = (fecha: Date) =>
  (fecha.getTime() - Date.UTC(1899, 11, 30)) / 86_400_000

function celda(valor: Celda, ref: string, estilo: number) {
  if (valor === null || valor === "") return ""
  if (typeof valor === "string") {
    return `<c r="${ref}" s="${estilo}" t="inlineStr"><is><t>${escapar(valor)}</t></is></c>`
  }
  const numero = valor instanceof Date ? diaDeExcel(valor) : valor
  return `<c r="${ref}" s="${estilo}"><v>${numero}</v></c>`
}

function fila(valores: Celda[], numero: number, estilos: number[]) {
  const celdas = valores.map((valor, i) =>
    celda(valor, `${letra(i)}${numero}`, estilos[i] ?? 0)
  )
  return `<row r="${numero}">${celdas.join("")}</row>`
}

function hojaXml({ columnas, filas }: Hoja) {
  const rango = `A1:${letra(columnas.length - 1)}${filas.length + 1}`
  const formatos = columnas.map((c) => estiloDe(c.formato))
  return (
    // Impresa, cada hoja entra a lo ancho.
    `${XML}<worksheet xmlns="${HOJA_DE_CALCULO}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="${rango}"/>` +
    // El encabezado se queda a la vista al bajar.
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${columnas.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.ancho}" customWidth="1"/>`).join("")}</cols>` +
    `<sheetData>${fila(
      columnas.map((c) => c.titulo),
      1,
      columnas.map((c) => estiloDelTitulo(c.formato))
    )}${filas.map((valores, i) => fila(valores, i + 2, formatos)).join("")}</sheetData>` +
    `<autoFilter ref="${rango}"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`
  )
}

/** Los estilos del libro, en el orden que esperan `estiloDe` y su título. */
const estilos =
  `${XML}<styleSheet xmlns="${HOJA_DE_CALCULO}">` +
  `<numFmts count="4"><numFmt numFmtId="164" formatCode="&quot;S/ &quot;#,##0.00"/><numFmt numFmtId="165" formatCode="&quot;S/ &quot;0.0000"/><numFmt numFmtId="166" formatCode="dd/mm/yyyy"/><numFmt numFmtId="167" formatCode="[$-280A]mmmm\\ yyyy"/></numFmts>` +
  `<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>` +
  `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF0F0F0"/><bgColor indexed="64"/></patternFill></fill></fills>` +
  `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
  `<cellXfs count="${1 + 2 * ORDEN.length}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
  ORDEN.map((formato) => {
    const { id, alineacion } = FORMATOS[formato]
    return (
      `<xf numFmtId="${id}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1">${alineacion}</xf>` +
      // Los títulos no van a la derecha ni sobre números: ahí está el filtro.
      `<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1">${alineacion}</xf>`
    )
  }).join("") +
  `</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`

export async function libroDeExcel(hojas: Hoja[]): Promise<Buffer> {
  const xml = {
    "[Content_Types].xml":
      `${XML}<Types xmlns="${PAQUETE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="${TIPO}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${TIPO}.styles+xml"/>` +
      `${hojas.map((_, i) => `<Override PartName="/xl/worksheets/hoja${i + 1}.xml" ContentType="${TIPO}.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `${XML}<Relationships xmlns="${PAQUETE}/relationships"><Relationship Id="rId1" Type="${RELACIONES}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${XML}<workbook xmlns="${HOJA_DE_CALCULO}" xmlns:r="${RELACIONES}"><sheets>${hojas.map((h, i) => `<sheet name="${escapar(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels":
      `${XML}<Relationships xmlns="${PAQUETE}/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${RELACIONES}/worksheet" Target="worksheets/hoja${i + 1}.xml"/>`).join("")}` +
      `<Relationship Id="rId${hojas.length + 1}" Type="${RELACIONES}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": estilos,
    ...Object.fromEntries(
      hojas.map((h, i) => [`xl/worksheets/hoja${i + 1}.xml`, hojaXml(h)])
    ),
  }
  const partes: Uint8Array[] = []
  for await (const parte of zip(
    Object.entries(xml).map(([nombre, texto]) => ({
      nombre,
      datos: Buffer.from(texto),
    }))
  )) {
    partes.push(parte)
  }
  return Buffer.concat(partes)
}
