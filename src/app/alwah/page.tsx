import AlwahApp from './AlwahApp';

/**
 * ألواح — the companion to the «ألواح» boards product (/shop/alwah), rebuilt for the web from
 * the old Android app. Everything it needs is static: the text is in ./data.json (built from
 * the KFGQPC Hafs v18 Mushaf text, grouped into the same cells as the printed boards) and the
 * recordings are in public/alwah/audio. See docs/alwah.md for how both were made.
 */
export default function AlwahPage({ searchParams }: { searchParams: { s?: string; l?: string } }) {
  // A shared link (?s=78&l=3) is drawn on the server, so it opens on that board with no flash.
  const id = Number(searchParams.s) || 0;
  const lawh = Math.max(0, (Number(searchParams.l) || 1) - 1);
  return <AlwahApp initialId={id} initialLawh={lawh} />;
}
