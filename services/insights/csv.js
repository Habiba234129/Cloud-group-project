// Turns one value into a safe CSV cell.
function csvCell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(value);          // our own numbers are safe

  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;             // stop Excel running formulas
  if (/[",\r\n]/.test(text)) text = '"' + text.replace(/"/g, '""') + '"';  // normal CSV quoting
  return text;
}

// rows = array of arrays -> CSV text. \ufeff makes Excel read Arabic names correctly.
function toCsv(rows) {
  return '\ufeff' + rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

module.exports = { csvCell, toCsv };