import { NextResponse } from 'next/server';

export async function GET() {
  try {
    // Fetch Zernio's live OpenAPI schema directly
    const res = await fetch('https://zernio.com/openapi.json');
    if (!res.ok) {
      return NextResponse.json({ error: 'Failed to fetch Zernio OpenAPI spec' }, { status: 500 });
    }

    const spec = await res.json();
    const paths = Object.keys(spec.paths || {});

    // Filter paths related to comments, inbox, messages, or automations
    const relevantEndpoints = paths
      .filter((p) =>
        p.includes('comment') ||
        p.includes('inbox') ||
        p.includes('message') ||
        p.includes('auto') ||
        p.includes('reply')
      )
      .map((path) => ({
        path,
        methods: Object.keys(spec.paths[path]),
        summary: spec.paths[path][Object.keys(spec.paths[path])[0]]?.summary || '',
      }));

    return NextResponse.json({
      success: true,
      totalEndpointsInZernio: paths.length,
      relevantEndpoints,
      allPaths: paths,
    });
  } catch (err: unknown) {
    const error = err as { message?: string };
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}