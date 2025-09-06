# Environment Variables for 3D Video Generation

## Required Environment Variables

Add these to your `.env` file:

```bash
# Existing variables
XAI_API_KEY=your_xai_api_key_here
REPLICATE_API_TOKEN=your_replicate_token_here
GOOGLE_API_KEY=your_google_cloud_api_key_here
ASSEMBLY_API_KEY=your_assemblyai_api_key_here
PEXELS_API_KEY=your_pexels_api_key_here
BASE_URL=your_base_url_here

# New variable for 3D model generation
MESHY_API_KEY=your_meshy_api_key_here
```

## How to Get Meshy API Key

1. Visit [Meshy AI](https://meshy.ai/)
2. Sign up for an account
3. Go to your dashboard/API section
4. Generate an API key
5. Add it to your environment variables

## API Usage Notes

- Meshy API has rate limits and usage costs
- 3D model generation can take 2-5 minutes per model
- The system will fallback to 2D images if 3D generation fails
- Consider implementing queue system for production use
