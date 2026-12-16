import {current,denied} from '@/lib/accounts'
import { readPhoto } from '@/lib/local-photos';

export async function GET(_: Request, { params }: { params: Promise<{ fileId: string }> }) {
  if(!await current())return denied()
  try {
    const data = await readPhoto((await params).fileId);
    return new Response(new Uint8Array(data), { headers: {
      'Content-Type': data[0] === 137 ? 'image/png' : 'image/jpeg',
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    } });
  } catch {
    return new Response(null, { status: 404 });
  }
}
