const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function countRows() {
  const { count, error } = await supabase
    .from('sources')
    .select('*', { count: 'exact', head: true });
    
  if (error) {
    console.error('Error:', error.message);
  } else {
    console.log(`TOTAL_SOURCES=${count}`);
  }
}
countRows();
