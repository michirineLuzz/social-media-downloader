const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const { getLocalIP } = require('./get-ip.js');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
    origin: '*', // Allow all origins for cross-device access
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());
app.use(express.static('public'));

// API Configuration - Load from config.js
const config = require('./config.js');

// Helper function to make API requests
async function fetchFromAPI(platform, url) {
    const apiConfig = config.apis[platform];

    if (!apiConfig || !apiConfig.enabled) {
        throw new Error(`${platform} API is not configured or enabled`);
    }

    try {
        // Build the full URL
        // If endpoint already includes query params, append the url directly
        const fullUrl = apiConfig.endpoint.includes('?')
            ? `${apiConfig.endpoint}${encodeURIComponent(url)}`
            : apiConfig.endpoint;

        // Check if this is an image generator (returns binary data)
        const isImageGenerator = platform === 'brat' || apiConfig.displayName.toLowerCase().includes('generator');

        const response = await axios({
            method: apiConfig.method || 'GET',
            url: fullUrl,
            headers: apiConfig.headers || {},
            params: apiConfig.endpoint.includes('?') ? undefined : { url, ...apiConfig.params },
            data: apiConfig.method === 'POST' ? { url } : undefined,
            responseType: isImageGenerator ? 'arraybuffer' : 'json',
            timeout: 30000 // 30 second timeout
        });

        // If it's an image generator, convert buffer to base64 data URL
        if (isImageGenerator) {
            const base64Image = Buffer.from(response.data, 'binary').toString('base64');
            const mimeType = response.headers['content-type'] || 'image/png';
            return {
                result: {
                    image: `data:${mimeType};base64,${base64Image}`
                }
            };
        }

        return response.data;
    } catch (error) {
        console.error(`API Error for ${platform}:`, error.response?.data || error.message);

        // User-friendly error messages
        if (error.response?.status === 403) {
            throw new Error(`${platform} API: Access forbidden. The API might be rate-limited or requires authentication.`);
        } else if (error.response?.status === 404) {
            throw new Error(`${platform} API: Endpoint not found. The API might be down or the URL is invalid.`);
        } else if (error.code === 'ECONNABORTED') {
            throw new Error(`${platform} API: Request timeout. The API is taking too long to respond.`);
        } else {
            throw new Error(`${platform} API: ${error.response?.data?.message || error.message || 'Failed to fetch data'}`);
        }
    }
}

// Routes

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Server is running' });
});

// Get available platforms
app.get('/api/platforms', (req, res) => {
    const platforms = Object.keys(config.apis)
        .filter(key => config.apis[key].enabled)
        .map(key => ({
            name: key,
            displayName: config.apis[key].displayName || key,
            icon: config.apis[key].icon || '📱'
        }));

    res.json({ platforms });
});

// Universal download endpoint
app.post('/api/download', async (req, res) => {
    const { platform, url } = req.body;

    if (!platform || !url) {
        return res.status(400).json({
            error: 'Missing required fields: platform and url'
        });
    }

    try {
        const result = await fetchFromAPI(platform, url);
        
        // Special handling for Spotify API response
        if (platform === 'spotify' && result.status && result.data) {
            // Spotify API returns { status: true, data: { mp3DownloadLink, coverDownloadLink, title, artist, ... } }
            // We need to transform this to a format that the frontend can handle
            const spotifyData = result.data;
            const transformedResult = {
                mp3DownloadLink: spotifyData.mp3DownloadLink,
                coverDownloadLink: spotifyData.coverDownloadLink,
                title: spotifyData.title || spotifyData.songTitle,
                songTitle: spotifyData.songTitle,
                artist: spotifyData.artist,
                album: spotifyData.album,
                description: spotifyData.description
            };
            res.json({ success: true, data: transformedResult });
        } else {
            res.json({ success: true, data: result });
        }
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Platform-specific endpoints
app.post('/api/tiktok', async (req, res) => {
    const { url } = req.body;

    if (!url) {
        return res.status(400).json({ error: 'URL is required' });
    }

    try {
        const result = await fetchFromAPI('tiktok', url);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/youtube', async (req, res) => {
    const { url } = req.body;

    if (!url) {
        return res.status(400).json({ error: 'URL is required' });
    }

    try {
        const result = await fetchFromAPI('youtube', url);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/instagram', async (req, res) => {
    const { url } = req.body;

    if (!url) {
        return res.status(400).json({ error: 'URL is required' });
    }

    try {
        const result = await fetchFromAPI('instagram', url);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    
    // Display IP addresses for external access
    const ips = getLocalIP();
    if (ips.length > 0) {
        console.log(`🌐 Access from other devices:`);
        ips.forEach((ip, index) => {
            console.log(`   ${index + 1}. http://${ip.address}:${PORT} (${ip.name})`);
        });
        console.log('\n💡 Make sure your device is on the same WiFi network');
        console.log('🔥 Ensure Windows Firewall allows Node.js connections');
    } else {
        console.log('❌ No network interfaces found for external access');
    }
    
    console.log(`\n📱 Available platforms: ${Object.keys(config.apis).filter(k => config.apis[k].enabled).join(', ')}`);
});
