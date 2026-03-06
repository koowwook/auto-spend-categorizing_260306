import * as XLSX from "xlsx";

// Header mapping for Korean bank/card statements
const HEADER_MAPPINGS = {
  date: ["거래일", "날짜", "이용일", "Date", "Transaction Date", "승인일시", "결제일", "사용일"],
  description: ["적요", "내용", "거래내용", "가맹점명", "가맹점", "Description", "Merchant", "상호명", "이용가맹점", "내역"],
  amount: ["출금액", "지출", "금액", "이용금액", "Amount", "Debit", "승인금액", "결제금액", "사용금액"],
  paymentMethod: ["카드", "결제수단", "결제방식", "Payment Method", "Card Type", "카드종류"],
};

export interface ParsedTransaction {
  date: string;
  description: string;
  amount: number;
  paymentMethod: string;
}

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/\s+/g, "");
}

function findColumnIndex(headers: string[], possibleNames: string[]): number {
  const normalizedHeaders = headers.map(normalizeHeader);
  for (const name of possibleNames) {
    const normalized = normalizeHeader(name);
    const index = normalizedHeaders.findIndex((h) => h.includes(normalized) || normalized.includes(h));
    if (index !== -1) return index;
  }
  return -1;
}

function parseDate(value: any): string | null {
  if (!value) return null;

  // Handle Excel date serial number
  if (typeof value === "number") {
    const date = XLSX.SSF.parse_date_code(value);
    if (date) {
      return `${date.y}-${String(date.m).padStart(2, "0")}-${String(date.d).padStart(2, "0")}`;
    }
  }

  // Handle string date
  if (typeof value === "string") {
    // Try common Korean date formats
    const patterns = [
      /(\d{4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})/, // 2024-06-03, 2024.06.03
      /(\d{1,2})[.\-\/](\d{1,2})[.\-\/](\d{4})/, // 06/03/2024
      /(\d{4})(\d{2})(\d{2})/, // 20240603
    ];

    for (const pattern of patterns) {
      const match = value.match(pattern);
      if (match) {
        let year, month, day;
        if (pattern === patterns[1]) {
          [, month, day, year] = match;
        } else {
          [, year, month, day] = match;
        }
        return `${year}-${String(parseInt(month)).padStart(2, "0")}-${String(parseInt(day)).padStart(2, "0")}`;
      }
    }
  }

  return null;
}

function parseAmount(value: any): number | null {
  if (value === null || value === undefined || value === "") return null;

  if (typeof value === "number") {
    return Math.abs(Math.round(value));
  }

  if (typeof value === "string") {
    // Remove commas, spaces, currency symbols
    const cleaned = value.replace(/[,\s원₩$]/g, "").replace(/[()]/g, "-");
    const num = parseFloat(cleaned);
    if (!isNaN(num)) {
      return Math.abs(Math.round(num));
    }
  }

  return null;
}

export function parseExcel(buffer: Buffer): ParsedTransaction[] {
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
  const results: ParsedTransaction[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: "" });

    if (data.length < 2) continue;

    // Find header row (usually first few rows)
    let headerRowIndex = -1;
    let columnMap: { date: number; description: number; amount: number; paymentMethod: number } | null = null;

    for (let i = 0; i < Math.min(10, data.length); i++) {
      const row = data[i].map(String);
      const dateIdx = findColumnIndex(row, HEADER_MAPPINGS.date);
      const descIdx = findColumnIndex(row, HEADER_MAPPINGS.description);
      const amountIdx = findColumnIndex(row, HEADER_MAPPINGS.amount);

      if (dateIdx !== -1 && descIdx !== -1 && amountIdx !== -1) {
        headerRowIndex = i;
        columnMap = {
          date: dateIdx,
          description: descIdx,
          amount: amountIdx,
          paymentMethod: findColumnIndex(row, HEADER_MAPPINGS.paymentMethod),
        };
        break;
      }
    }

    if (headerRowIndex === -1 || !columnMap) continue;

    // Parse data rows
    for (let i = headerRowIndex + 1; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length === 0) continue;

      const date = parseDate(row[columnMap.date]);
      const description = String(row[columnMap.description] || "").trim();
      const amount = parseAmount(row[columnMap.amount]);
      const paymentMethod = columnMap.paymentMethod !== -1 
        ? String(row[columnMap.paymentMethod] || "").trim() 
        : "";

      // Skip rows without valid date or amount
      if (!date || !amount || amount === 0) continue;
      
      // Skip empty descriptions
      if (!description) continue;

      // Skip income/deposit rows (typically have specific keywords)
      const incomeKeywords = ["입금", "이자", "급여", "환급", "적금"];
      if (incomeKeywords.some((kw) => description.includes(kw))) continue;

      results.push({
        date,
        description,
        amount,
        paymentMethod,
      });
    }
  }

  return results;
}
