const express = require('express');
const cors = require('cors');
const axios = require('axios');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
require('dotenv').config({ path: '.env.production' });

const app = express();
const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Security middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'", "https://api.ypnk.dpdns.org", "https://api.siputzx.my.id"],
        },
    },
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100, // limit each IP to 100 requests per windowMs
    message: {
        error: 'Too many requests from this IP, please try again later.'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

app.use('/api/', limiter);

// CORS Configuration for production
const corsOptions = {
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);
        
        const allowedOrigins = process.env.ALLOWED_ORIGINS 
            ? process.env.ALLOWED_ORIGINS.split(',').map(origin => origin.trim())
            : ['http://localhost:3000'];
        
        if (NODE_ENV === 'development') {
            return callback(null, true);
        }
        
        if (allowedOrigins.indexOf(origin) !== -1) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    optionsSuccessStatus: 200
};

app.use(cors(corsOptions));

// Trust proxy for rate limiting and IP detection
if (process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
}

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static files with cache headers
app.use(express.static('public', {
    maxAge: NODE_ENV === 'production' ? '1d' : 0,
    etag: true,
    lastModified: true
}));

// API Configuration
const config = require('./config.js');

// Request logging middleware
app.use((req, res, next) => {
    if (process.env.LOG_LEVEL === 'debug') {
        console.log(`${new Date().toISOString()} - ${req.method} ${req.path} - ${req.ip}`);
    }
    next();
});

// Helper function to make API requests
async function fetchFromAPI(platform, url) {
    const apiConfig = config.apis[platform];

    if (!apiConfig || !apiConfig.enabled) {
        throw new Error(`${platform} API is not configured or enabled`);
    }

    try {
        const fullUrl = apiConfig.endpoint.includes('?')
            ? `${apiConfig.endpoint}${encodeURIComponent(url)}`
            : apiConfig.endpoint;

        const isImageGenerator = platform === 'brat' || apiConfig.displayName.toLowerCase().includes('generator');

        const response = await axios({
            method: apiConfig.method || 'GET',
            url: fullUrl,
            headers: apiConfig.headers || {},
            params: apiConfig.endpoint.includes('?') ? undefined : { url, ...apiConfig.params },
            data: apiConfig.method === 'POST' ? { url } : undefined,
            responseType: isImageGenerator ? 'arraybuffer' : 'json',
            timeout: 30000
        });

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
    res.json({ 
        status: 'ok', 
        message: 'Server is running',
        environment: NODE_ENV,
        timestamp: new Date().toISOString()
    });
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
        
        if (platform === 'spotify' && result.status && result.data) {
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

// Platform-specific endpoints (keeping for backward compatibility)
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

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    
    if (err.message === 'Not allowed by CORS') {
        return res.status(403).json({ error: 'CORS policy violation' });
    }
    
    res.status(500).json({
        error: NODE_ENV === 'production' ? 'Internal server error' : err.message
    });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Production server running on port ${PORT}`);
    console.log(`🌍 Environment: ${NODE_ENV}`);
    console.log(`📱 Available platforms: ${Object.keys(config.apis).filter(k => config.apis[k].enabled).join(', ')}`);
    
    if (NODE_ENV === 'production') {
        console.log('🔒 Security features enabled');
        console.log('⚡ Rate limiting enabled');
    }
});

module.exports = app;