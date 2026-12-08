import { NextResponse } from 'next/server';

export const runtime = 'edge';

interface BangumiImages {
  large?: string;
  common?: string;
  medium?: string;
  small?: string;
  grid?: string;
}

interface BangumiItem {
  id: number;
  name?: string;
  name_cn?: string;
  images?: BangumiImages;
}

interface BangumiCalendarDay {
  weekday?: {
    en?: string;
    cn?: string;
    ja?: string;
    id?: number;
  };
  items?: BangumiItem[];
}

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36';

async function fetchCalendar(
  url: string
): Promise<BangumiCalendarDay[] | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      return null;
    }
    const data = await response.json();
    return Array.isArray(data) ? (data as BangumiCalendarDay[]) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

function proxyImage(url?: string): string | undefined {
  if (!url || !url.startsWith('http')) {
    return url;
  }
  return `/api/image-proxy?url=${encodeURIComponent(url)}`;
}

export async function GET() {
  const calendar =
    (await fetchCalendar('https://api.bgm.tv/calendar')) ??
    (await fetchCalendar('https://api.bangumi.tv/calendar'));

  if (!calendar) {
    return NextResponse.json(
      { error: 'Failed to fetch bangumi calendar' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const result = calendar.map((day) => ({
    ...day,
    items: (day.items ?? []).map((item) => ({
      ...item,
      images: {
        large: proxyImage(item.images?.large),
        common: proxyImage(item.images?.common),
        medium: proxyImage(item.images?.medium),
        small: proxyImage(item.images?.small),
        grid: proxyImage(item.images?.grid),
      },
    })),
  }));

  return NextResponse.json(result, {
    headers: {
      'Cache-Control':
        'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
