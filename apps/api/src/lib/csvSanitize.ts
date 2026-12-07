function exportCell(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  if (text === "") {
    return text;
  }
  if (/^[=+\-@\t\r]/.test(text)) {
    return `'${text}`;
  }
  return text;
}

export function importValue(value: string): string {
  let text = value.trim();
  if (text.startsWith("'")) {
    text = text.slice(1);
  }
  if (text.startsWith("=") || text.startsWith("@")) {
    return text.slice(1);
  }
  return text;
}

export function toCsv(rows: Array<Array<string | number | null | undefined>>): string {
  const lines = rows.map((row) =>
    row
      .map((cell) => {
        const value = exportCell(cell);
        if (/[",\n\r]/.test(value)) {
          return `"${value.replaceAll('"', '""')}"`;
        }
        return value;
      })
      .join(","),
  );
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
