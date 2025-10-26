// API Configuration
// Add your API keys and endpoints here for each platform

module.exports = {
    apis: {
        // TikTok Downloader API
        tiktok: {
            enabled: true, // Set to true when you add your API
            displayName: 'TikTok',
            icon: '🎵',
            endpoint: 'https://api.ypnk.dpdns.org/api/downloader/tiktok?url=',
            method: 'GET', // or 'POST'
            headers: {
                // Add your API headers here
                // 'X-RapidAPI-Key': 'YOUR_API_KEY_HERE',
                // 'X-RapidAPI-Host': 'YOUR_API_HOST_HERE'
            },
            params: {
                // Add additional params if needed
                // 'hd': '1'
            }
        },

        // Brat Generator
        brat: {
            enabled: true,
            displayName: 'Brat Generator',
            icon: '💚',
            endpoint: 'https://api.ypnk.dpdns.org/api/image/brat?text=',
            method: 'GET',
            headers: {},
            params: {}
        },

        // Instagram Downloader API
        instagram: {
            enabled: true, // Set to true when you add your API
            displayName: 'Instagram',
            icon: '📸',
            endpoint: 'https://api.ypnk.dpdns.org/api/downloader/instagram?url=',
            method: 'GET',
            headers: {
                // Add your API headers here
            },
            params: {
                // Add additional params if needed
            }
        },

        // Twitter/X Downloader API
        spotify: {
            enabled: true,
            displayName: 'Spotify Downloader',
            icon: '🐦',
            endpoint: 'https://api.siputzx.my.id/api/d/spotifyv2?url=',
            method: 'GET',
            headers: {},
            params: {}
        },

        // Add more platforms below using the same structure
        // Example template:
        /*
        platformname: {
            enabled: false,
            displayName: 'Platform Display Name',
            icon: '📱',
            endpoint: 'API_ENDPOINT_HERE',
            method: 'GET', // or 'POST'
            headers: {
                // Your headers
            },
            params: {
                // Your params
            }
        }
        */
    }
};

/*
CONFIGURATION INSTRUCTIONS:
============================

1. For each platform you want to enable:
   - Set enabled: true
   - Replace the endpoint with your actual API endpoint
   - Add your API key in headers if required
   - Adjust method (GET/POST) based on your API
   - Add any additional params your API requires

2. Example RapidAPI Configuration:
   tiktok: {
       enabled: true,
       displayName: 'TikTok',
       icon: '🎵',
       endpoint: 'https://tiktok-downloader-api.p.rapidapi.com/video',
       method: 'GET',
       headers: {
           'X-RapidAPI-Key': 'your-rapidapi-key-here',
           'X-RapidAPI-Host': 'tiktok-downloader-api.p.rapidapi.com'
       },
       params: {
           // url will be added automatically
       }
   }

3. To add a new platform:
   - Copy the template at the bottom
   - Give it a unique key name (lowercase, no spaces)
   - Fill in all the configuration details
   - Set enabled: true
   - The platform will automatically appear in the UI

4. After making changes:
   - Restart the server
   - The new platforms will be available automatically
*/
