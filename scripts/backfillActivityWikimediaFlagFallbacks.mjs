/** Last-resort Wikimedia country-image fallback for activity rows without any image. */
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const flagNames = {
  'Antigua & Barbuda': 'Flag_of_Antigua_and_Barbuda.svg',
  Bonaire: 'Flag_of_Bonaire.svg',
  'British Virgin Islands': 'Flag_of_the_British_Virgin_Islands.svg',
  Dominica: 'Flag_of_Dominica.svg', Grenada: 'Flag_of_Grenada.svg', Martinique: 'Flag_of_Martinique.svg', Saba: 'Flag_of_Saba.svg',
  'Saint Barthelemy': 'Flag_of_Saint_Barthelemy.svg', 'Saint Kitts & Nevis': 'Flag_of_Saint_Kitts_and_Nevis.svg',
  'Saint Lucia': 'Flag_of_Saint_Lucia.svg', 'Saint Martin': 'Flag_of_Saint_Martin.svg',
  'Saint Vincent': 'Flag_of_Saint_Vincent_and_the_Grenadines.svg', 'Sint Eustatius': 'Flag_of_Sint_Eustatius.svg',
  'Sint Maarten': 'Flag_of_Sint_Maarten.svg', 'Trinidad & Tobago': 'Flag_of_Trinidad_and_Tobago.svg',
  'Turks & Caicos': 'Flag_of_the_Turks_and_Caicos_Islands.svg', 'US Virgin Islands': 'Flag_of_the_United_States_Virgin_Islands.svg',
};
const sourceFor = (country) => flagNames[country] ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(flagNames[country])}?width=1600` : null;
const { data, error } = await supabase.schema('tourism_entities').from('activitiesprovider_activities')
  .select('id,country,cover_image_url,gallery_image_urls').eq('active', true);
if (error) throw error;
let updated = 0;
for (const activity of data || []) {
  const gallery = Array.isArray(activity.gallery_image_urls) ? activity.gallery_image_urls : [];
  if (activity.cover_image_url && gallery.length) continue;
  const source = sourceFor(activity.country);
  if (!source) continue;
  const { error: updateError } = await supabase.schema('tourism_entities').from('activitiesprovider_activities')
    .update({ cover_image_url: activity.cover_image_url || source, gallery_image_urls: gallery.length ? gallery : [source] }).eq('id', activity.id);
  if (updateError) throw updateError;
  updated += 1;
}
console.log(JSON.stringify({ updated }));
