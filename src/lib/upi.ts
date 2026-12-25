export interface ParsedUpiPayload {
  raw: string;
  pa: string; // payee VPA / UPI ID
  pn: string; // payee name
  am: string; // amount
  cu: string; // currency
  tn: string; // transaction note
  isValidUpi: boolean;
}

export function parseUpiString(rawInput: string): ParsedUpiPayload {
  const trimmed = rawInput.trim();
  const empty: ParsedUpiPayload = {
    raw: trimmed,
    pa: '',
    pn: '',
    am: '',
    cu: 'INR',
    tn: '',
    isValidUpi: false,
  };
  if (!trimmed) return empty;

  if (trimmed.toLowerCase().startsWith('upi://pay')) {
    try {
      const qIdx = trimmed.indexOf('?');
      const params = new URLSearchParams(qIdx >= 0 ? trimmed.slice(qIdx + 1) : '');
      const pa = (params.get('pa') || '').trim();
      return {
        raw: trimmed,
        pa,
        pn: (params.get('pn') || '').trim(),
        am: (params.get('am') || '').trim(),
        cu: (params.get('cu') || 'INR').trim().toUpperCase(),
        tn: (params.get('tn') || '').trim(),
        isValidUpi: pa.includes('@'),
      };
    } catch {
      return empty;
    }
  }

  // Direct VPA fallback (e.g. merchant@okicici)
  if (/^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/.test(trimmed)) {
    return {
      ...empty,
      pa: trimmed,
      isValidUpi: true,
    };
  }

  return empty;
}

export function buildUpiUri(params: {
  pa: string;
  pn?: string;
  am?: number;
  cu?: string;
  tn?: string;
}): string {
  const search = new URLSearchParams();
  search.set('pa', params.pa.trim());
  if (params.pn?.trim()) search.set('pn', params.pn.trim());
  if (params.am && params.am > 0) search.set('am', params.am.toFixed(2));
  search.set('cu', (params.cu || 'INR').toUpperCase());
  if (params.tn?.trim()) search.set('tn', params.tn.trim().slice(0, 60));
  return `upi://pay?${search.toString()}`;
}
