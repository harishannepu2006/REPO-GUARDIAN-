require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function test() {
  const { data, error } = await supabase
    .from('scans')
    .select('id, report_json, score, metrics')
    .not('report_json', 'is', null)
    .limit(1);

  if (error || !data.length) {
    console.error('Fetch error:', error);
    return;
  }

  const report = data[0].report_json;
  console.log('--- scan ID:', data[0].id);
  console.log('--- raw top level keys of report_json ---');
  console.log(Object.keys(report));
  
  console.log('\n--- metrics from top level row ---', data[0].metrics ? 'EXISTS' : 'MISSING');
  console.log('--- metrics from report_json ---', report.metrics ? 'EXISTS' : 'MISSING');
  
  if (report.ai_insights) {
    console.log('\n--- ai_insights from report_json --- EXISTS');
    console.log(Object.keys(report.ai_insights));
  } else {
    console.log('\n--- ai_insights from report_json --- MISSING');
  }

  if (report.findings) {
    console.log('\n--- findings count from report_json ---', report.findings.length);
  } else {
    console.log('\n--- findings from report_json --- MISSING');
  }
}

test();
