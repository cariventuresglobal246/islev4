/**
 * Completes activity image backfills when Commons search is rate limited.
 * Wikipedia REST summary thumbnails are Wikimedia-hosted and cached per
 * country/category so this needs only a small number of requests.
 */
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Configure backend/.env first.');

const cache = new Map();
const urls = (values) => [...new Set((Array.isArray(values) ? values : String(values || '').split(','))
  .map((value) => String(value || '').trim()).filter((value) => /^https:\/\//.test(value)))];

const topicFor = (activity) => {
  const text = `${activity.title || ''} ${activity.category || ''}`.toLowerCase();
  if (/snorkel|reef|dive/.test(text)) return 'Snorkeling';
  if (/sunset|cruise|catamaran|boat/.test(text)) return 'Sunset';
  if (/food|market|cooking|rum/.test(text)) return 'Street_food';
  if (/hike|rainforest|nature/.test(text)) return 'Rainforest';
  if (/heritage|museum|walking/.test(text)) return 'Cultural_heritage';
  return 'Tourism';
};

const imageForPage = async (page) => {
  const key = String(page || '').replace(/\s+/g, '_');
  if (cache.has(key)) return cache.get(key);
  const response = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(key)}`, {
    headers: { 'User-Agent': 'IsleAI-ActivityImageBackfill/1.0 (local development)' },
  });
  const payload = response.ok ? await response.json() : {};
  const image = payload?.originalimage?.source || payload?.thumbnail?.source || null;
  cache.set(key, image);
  return image;
};

const { data: activities, error } = await supabase.schema('tourism_entities').from('activitiesprovider_activities')
  .select('id,title,country,category,cover_image_url,gallery_image_urls').eq('active', true);
if (error) throw error;

let updated = 0;
let unresolved = 0;
for (const activity of activities || []) {
  const existing = urls(activity.gallery_image_urls);
  if (activity.cover_image_url && existing.length >= 2) continue;
  try {
    const fallbackImages = await Promise.all([imageForPage(activity.country), imageForPage(topicFor(activity))]);
    const gallery = urls([activity.cover_image_url, ...existing, ...fallbackImages]).slice(0, 3);
    if (!gallery.length) { unresolved += 1; continue; }
    const { error: updateError } = await supabase.schema('tourism_entities').from('activitiesprovider_activities')
      .update({ cover_image_url: activity.cover_image_url || gallery[0], gallery_image_urls: gallery }).eq('id', activity.id);
    if (updateError) throw updateError;
    updated += 1;
  } catch (entryError) {
    unresolved += 1;
    console.warn(`Could not update ${activity.country} — ${activity.title}: ${entryError.message}`);
  }
}
console.log(JSON.stringify({ updated, unresolved, cachedPages: cache.size }));
