import { revalidateTag } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_TAGS = new Set(['catalog', 'cms', 'settings']);

export async function POST(req: NextRequest) {
  const accessToken = req.cookies.get('access_token')?.value;
  if (!accessToken) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { tags?: string[] };
    const requested = Array.isArray(body?.tags) ? body.tags : ['catalog'];
    const revalidated: string[] = [];

    for (const tag of requested) {
      if (typeof tag === 'string' && (ALLOWED_TAGS.has(tag) || tag.startsWith('product:'))) {
        revalidateTag(tag);
        revalidated.push(tag);
      }
    }

    return NextResponse.json({ revalidated });
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
}
