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
  const match = text.match(/(https?:\/\/[^\s]+)/i);
  return match ? match[0].replace(/[\)\]\.,]+$/, '').trim() : text.trim();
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

