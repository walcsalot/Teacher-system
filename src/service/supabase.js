import { createClient } from '@supabase/supabase-js'

// Supabase configuration - Replace with your actual credentials
const supabaseUrl = 'https://ufoprnjsxldngyyygjec.supabase.co'
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVmb3BybmpzeGxkbmd5eXlnamVjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg0MzYzMjksImV4cCI6MjA3NDAxMjMyOX0.KlYq6QN6i5W9_ya9O8zqm_O-FLu40GBrhSFnFcanI1Q'

// Create and export the Supabase client
export const supabase = createClient(supabaseUrl, supabaseKey)