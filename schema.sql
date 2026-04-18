-- Create the searches table to store user history and trending data
CREATE TABLE public.searches (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    domain TEXT NOT NULL,
    score INTEGER NOT NULL,
    label TEXT NOT NULL,
    bias_rating TEXT,
    category TEXT,
    analyzed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.searches ENABLE ROW LEVEL SECURITY;

-- Allow users to see their own history
CREATE POLICY "Users can view their own searches" 
ON public.searches 
FOR SELECT 
USING (auth.uid() = user_id);

-- Allow system/anon to insert searches (needed for the backend server to insert records)
CREATE POLICY "Enable insert for all" 
ON public.searches 
FOR INSERT 
WITH CHECK (true);

-- Allow public read access to anonymous data if required for trending endpoint
-- We'll allow public to select to let /api/trending work, or backend uses Service Key.
-- If backend uses ANON KEY, then for /api/trending to read, we need a public read policy
CREATE POLICY "Allow public trending reads"
ON public.searches
FOR SELECT
USING (true);
