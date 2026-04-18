const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();
const fs = require('fs');
const path = require('path');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function seedDatabase() {
  console.log('Loading sources dataset...');
  
  // Read the JSON artifact we created
  const jsonPath = 'C:\\Users\\Dev\\.gemini\\antigravity\\brain\\d53387b4-8bf5-4e61-a4bf-88417d0e53e8\\large_sources_dataset.json';
  const data = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
  
  console.log(`Found ${data.length} sources. Attempting to insert into Supabase...`);
  
  const { data: result, error } = await supabase
    .from('sources')
    .upsert(data, { onConflict: 'domain' }) // Updates if it already exists based on domain
    
  if (error) {
    console.error('❌ Failed to insert into Supabase:');
    console.error(error.message);
  } else {
    console.log('✅ Successfully added all sources to your database!');
  }
}

seedDatabase();
