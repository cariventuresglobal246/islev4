/**
 * Fills missing tourism activity imagery from Wikimedia Commons.
 *
 * Preview only (safe):
 *   node --env-file=backend/.env backend/scripts/backfillActivityWikimediaImages.mjs
 *
 * Apply updates to the configured Supabase project:
 *   node --env-file=backend/.env backend/scripts/backfillActivityWikimediaImages.mjs --write
 *
 * Existing image fields are preserved. Add --replace only when intentionally
 * replacing them with Wikimedia Commons results.
 */
import { createClient } from '@supabase/supabase-js';

const applyChanges = process.argv.includes('--write');
const replaceExisting = process.argv.includes('--replace');
const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured in backend/.env.');
}

const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

const uniqueUrls = (values) => [...new Set(
  (Array.isArray(values) ? values : String(values || '').split(','))
    .map((value) => String(value || '').trim())
    .filter((value) => /^https:\/\//i.test(value)),
)];

const searchTermsFor = (activity) => {
  const title = String(activity.title || '').replace(/\b(?:island heritage walking tour|coastal sunset cruise|local food & market experience|rainforest \/ nature hike|snorkel & reef discovery)\b/gi, '').trim();
  const text = `${activity.title || ''} ${activity.category || ''}`.toLowerCase();
  const subject = text.includes('snorkel') || text.includes('reef') ? 'snorkeling reef'
    : text.includes('sunset') || text.includes('catamaran') || text.includes('cruise') ? 'coast sunset boat'
      : text.includes('food') || text.includes('market') || text.includes('cooking') || text.includes('rum') ? 'local food market'
        : text.includes('hike') || text.includes('rainforest') || text.includes('nature') ? 'rainforest nature'
          : text.includes('heritage') || text.includes('museum') || text.includes('walking') ? 'heritage architecture'
            : title || 'travel';
  return `${activity.country} ${subject}`.trim();
};

const findCommonsImages = async (activity) => {
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  url.search = new URLSearchParams({
    action: 'query',
    format: 'json',
    generator: 'search',
    gsrnamespace: '6',
    gsrlimit: '8',
    gsrsearch: searchTermsFor(activity),
    prop: 'imageinfo',
    iiprop: 'url|mime|size|extmetadata',
    iiurlwidth: '1600',
    origin: '*',
  }).toString();

  const response = await fetch(url, { headers: { 'User-Agent': 'IsleAI-ActivityImageBackfill/1.0' } });
  if (!response.ok) throw new Error(`Wikimedia Commons returned ${response.status}.`);
  const payload = await response.json();
  const pages = Object.values(payload?.query?.pages || {});
  return pages
    .map((page) => page?.imageinfo?.[0])
    .filter((image) => image?.thumburl && /^image\/(?:jpe?g|png|webp)$/i.test(image?.mime || ''))
    .map((image) => image.thumburl)
    .slice(0, 3);
};

const { data: activities, error } = await supabase
  .schema('tourism_entities')
  .from('activitiesprovider_activities')
  .select('id,title,country,category,cover_image_url,gallery_image_urls')
  .eq('active', true)
  .order('country', { ascending: true });

if (error) throw error;

let changed = 0;
let skipped = 0;
let failed = 0;

for (const activity of activities || []) {
  const existingGallery = uniqueUrls(activity.gallery_image_urls);
  const hasCompleteImages = Boolean(activity.cover_image_url) && existingGallery.length >= 2;
  if (hasCompleteImages && !replaceExisting) {
    skipped += 1;
    continue;
  }

  try {
    const images = await findCommonsImages(activity);
    if (!images.length) {
      console.warn(`No Wikimedia image found: ${activity.country} — ${activity.title}`);
      failed += 1;
      continue;
    }

    const gallery = replaceExisting ? images : uniqueUrls([activity.cover_image_url, ...existingGallery, ...images]).slice(0, 3);
    const update = {
      cover_image_url: replaceExisting || !activity.cover_image_url ? gallery[0] : activity.cover_image_url,
      gallery_image_urls: gallery,
    };

    if (applyChanges) {
      const { error: updateError } = await supabase
        .schema('tourism_entities')
        .from('activitiesprovider_activities')
        .update(update)
        .eq('id', activity.id);
      if (updateError) throw updateError;
    }

    changed += 1;
    console.log(`${applyChanges ? 'Updated' : 'Preview'}: ${activity.country} — ${activity.title} (${gallery.length} images)`);
  } catch (backfillError) {
    failed += 1;
    console.warn(`Unable to process ${activity.country} — ${activity.title}: ${backfillError.message}`);
  }

  // Respect Wikimedia Commons while processing the full activity catalogue.
  await new Promise((resolve) => setTimeout(resolve, 1500));
}

console.log(JSON.stringify({ mode: applyChanges ? 'write' : 'preview', changed, skipped, failed, total: activities?.length || 0 }));
