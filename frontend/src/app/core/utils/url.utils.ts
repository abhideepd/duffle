export function getApiBase(): string {
  if (typeof window === 'undefined') {
    return '/api';
  }
  const origin = window.location.origin;
  if (
    origin.includes('localhost:5500') ||
    origin.includes('127.0.0.1:5500') ||
    origin === 'null' ||
    window.location.protocol === 'file:'
  ) {
    return 'http://localhost:8080/api';
  }
  return `${origin}/api`;
}

export function extractUsername(email: string | null | undefined): string {
  if (!email) return 'user';
  const clean = email.trim();
  const atIdx = clean.indexOf('@');
  return atIdx > 0 ? clean.substring(0, atIdx) : clean;
}

export function extractUrlFromText(text: string | null | undefined): string {
  if (!text) return '';
  const trimmed = text.trim();
  const explicitMatch = trimmed.match(/(https?:\/\/[^\s]+)/i);
  if (explicitMatch) {
    return explicitMatch[0].replace(/[\)\]\.,;!?]+$/, '').trim();
  }

  // Handle pasted/shared links missing an explicit scheme (e.g. "youtu.be/xyz" or "x.com/user/status/1")
  const bareMatch = trimmed.match(/(?:^|\s)((?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+\/[^\s]*|[a-z0-9-]+\.(?:com|org|net|io|co|in|me|be|ly|fyi|app|dev|tv|fm)\b[^\s]*)/i);
  if (bareMatch?.[1]) {
    const cleaned = bareMatch[1].replace(/[\)\]\.,;!?]+$/, '').trim();
    return `https://${cleaned}`;
  }

  return trimmed;
}

export function isValidUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function formatDisplayUrl(value: string | null | undefined, maxLength = 46): string {
  if (!value) return '';
  try {
    const u = new URL(value);
    const short = `${u.hostname.replace(/^www\./, '')}${u.pathname}${u.search}`;
    return short.length > maxLength ? `${short.slice(0, maxLength - 1)}…` : short;
  } catch {
    return value.length > maxLength ? `${value.slice(0, maxLength - 1)}…` : value;
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea fallback
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function formatShortDate(dateInput: string | null | undefined, fallback = 'Recently'): string {
  if (!dateInput) return fallback;
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

export function formatMonthYear(dateInput: string | null | undefined): string {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

export function formatRelativeTime(dateInput: string | null | undefined): string {
  if (!dateInput) return 'Recently';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const now = new Date();
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

