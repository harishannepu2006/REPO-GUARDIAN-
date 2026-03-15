require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function test() {
  const { data: scans, error } = await supabase
    .from('scans')
    .select('id, report_json, status')
    .eq('status', 'completed')
    .limit(1);

  if (error || !scans.length) {
    console.error('Fetch error or no scans found:', error);
    return;
  }

  console.log('--- raw report_json payload for scan ---', scans[0].id);
  console.dir(scans[0].report_json, { depth: null });
}

test();
