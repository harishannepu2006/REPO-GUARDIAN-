require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function test() {
  const { data: scans, error: fetchErr } = await supabase.from('scans').select('id').limit(1);
  if (fetchErr) {
    console.error('Fetch error:', fetchErr);
    return;
  }
  if (!scans || !scans.length) {
    console.log('No scans found to delete.');
    return;
  }

  console.log('Attempting to delete scan:', scans[0].id);
  const { error } = await supabase.from('scans').delete().eq('id', scans[0].id);
  
  if (error) {
    console.error('DELETE ERROR:', JSON.stringify(error, null, 2));
  } else {
    console.log('Delete result: SUCCESS');
  }
}

test();
