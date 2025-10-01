import { KeywordRow } from '../types';
import * as XLSX from 'xlsx';

export function parseFile(file: File): Promise<KeywordRow[]> {
  const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        if (!data) {
          reject(new Error('Bestand kon niet worden gelezen'));
          return;
        }

        if (isExcel) {
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          const jsonData = XLSX.utils.sheet_to_json(firstSheet, { header: 1 }) as any[][];

          const rows = parseSheetData(jsonData);
          resolve(rows);
        } else {
          const rows = parseCSV(data as string);
          resolve(rows);
        }
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = () => reject(new Error('Fout bij het lezen van het bestand'));

    if (isExcel) {
      reader.readAsArrayBuffer(file);
    } else {
      reader.readAsText(file);
    }
  });
}

function parseSheetData(data: any[][]): KeywordRow[] {
  if (data.length < 2) {
    throw new Error('Bestand is leeg of bevat geen data');
  }

  const headers = data[0].map(h => String(h).trim());
  const headersLower = headers.map(h => h.toLowerCase());

  const queryIndex = headersLower.indexOf('query');
  if (queryIndex === -1) {
    throw new Error(`Bestand moet een "query" kolom bevatten. Gevonden kolommen: ${headers.join(', ')}`);
  }

  const rows: KeywordRow[] = [];
  for (let i = 1; i < data.length; i++) {
    const values = data[i];
    if (!values || values.length === 0) continue;

    const row: KeywordRow = { query: '' };

    headers.forEach((header, index) => {
      const value = values[index];
      const headerLower = header.toLowerCase();

      if (headerLower === 'query') {
        row.query = String(value || '').trim();
      } else if (headerLower === 'clicks' || headerLower === 'impressions') {
        row[headerLower] = value ? parseInt(String(value)) : undefined;
      } else {
        row[header] = value !== undefined && value !== null ? String(value) : '';
      }
    });

    if (row.query) {
      rows.push(row);
    }
  }

  if (rows.length === 0) {
    throw new Error('Geen geldige keywords gevonden in het bestand');
  }

  return rows;
}

function parseCSV(content: string): KeywordRow[] {
  const lines = content.split('\n').filter(line => line.trim());
  if (lines.length < 2) {
    throw new Error('CSV bestand is leeg of bevat geen data');
  }

  const firstLine = lines[0];
  const delimiter = firstLine.includes('\t') ? '\t' : ',';

  const headers = firstLine.split(delimiter).map(h => h.trim().replace(/^["']|["']$/g, ''));
  const headersLower = headers.map(h => h.toLowerCase());

  const queryIndex = headersLower.indexOf('query');
  if (queryIndex === -1) {
    throw new Error(`CSV bestand moet een "query" kolom bevatten. Gevonden kolommen: ${headers.join(', ')}`);
  }

  const rows: KeywordRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;

    const values = lines[i].split(delimiter).map(v => v.trim().replace(/^["']|["']$/g, ''));
    const row: KeywordRow = { query: '' };

    headers.forEach((header, index) => {
      const value = values[index];
      const headerLower = header.toLowerCase();

      if (headerLower === 'query') {
        row.query = value;
      } else if (headerLower === 'clicks' || headerLower === 'impressions') {
        row[headerLower] = value ? parseInt(value) : undefined;
      } else {
        row[header] = value;
      }
    });

    if (row.query) {
      rows.push(row);
    }
  }

  if (rows.length === 0) {
    throw new Error('Geen geldige keywords gevonden in het bestand');
  }

  return rows;
}

export function convertToCSV(keywords: KeywordRow[]): string {
  if (keywords.length === 0) return '';

  const headers = Object.keys(keywords[0]);
  const csvLines = [headers.join(',')];

  keywords.forEach(keyword => {
    const values = headers.map(header => {
      const value = keyword[header];
      return value !== undefined && value !== null ? String(value) : '';
    });
    csvLines.push(values.join(','));
  });

  return csvLines.join('\n');
}

export function downloadCSV(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);

  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
