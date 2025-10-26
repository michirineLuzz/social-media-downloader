// API Base URL - Dynamic detection for cross-device access
// Fallback to port 3000 if port is not specified (common when accessing via IP)
const getApiUrl = () => {
    const hostname = window.location.hostname;
    const port = window.location.port || '3000';
    return `${window.location.protocol}//${hostname}:${port}/api`;
};

const API_URL = getApiUrl();


let selectedPlatform = null;
let availablePlatforms = [];

// Initialize the app
document.addEventListener('DOMContentLoaded', async () => {
    await loadPlatforms();
    setupEventListeners();
});

// Load available platforms from the server
async function loadPlatforms() {
    try {
        console.log('Loading platforms from:', API_URL);
        const response = await fetch(`${API_URL}/platforms`);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        console.log('Platforms response:', data);
        availablePlatforms = data.platforms;

        if (availablePlatforms.length === 0) {
            showError('No platforms configured. Please add API keys in config.js');
            return;
        }

        renderPlatforms();

        // Select first platform by default
        if (availablePlatforms.length > 0) {
            selectPlatform(availablePlatforms[0].name);
        }
    } catch (error) {
        console.error('Error loading platforms:', error);
        console.error('API URL being used:', API_URL);
        console.error('Current location:', window.location.href);
        
        // More detailed error message
        let errorMessage = 'Could not load platforms. ';
        if (error.message.includes('Failed to fetch')) {
            errorMessage += 'Network error - check if server is running and accessible from this device.';
        } else if (error.message.includes('CORS')) {
            errorMessage += 'CORS error - server configuration issue.';
        } else {
            errorMessage += `Error: ${error.message}`;
        }
        errorMessage += ` Server URL: ${API_URL}`;
        
        showError(errorMessage);
    }
}

// Render platform buttons
function renderPlatforms() {
    const platformSelector = document.getElementById('platformSelector');
    platformSelector.innerHTML = '';

    if (availablePlatforms.length === 0) {
        platformSelector.innerHTML = '<p style="color: var(--text-secondary);">No platforms available. Please configure APIs in config.js</p>';
        return;
    }

    availablePlatforms.forEach(platform => {
        const btn = document.createElement('button');
        btn.className = 'platform-btn';
        btn.innerHTML = `${platform.icon} ${platform.displayName}`;
        btn.onclick = () => selectPlatform(platform.name);
        btn.dataset.platform = platform.name;
        platformSelector.appendChild(btn);
    });
}

// Select a platform
function selectPlatform(platformName) {
    selectedPlatform = platformName;

    // Update button states
    document.querySelectorAll('.platform-btn').forEach(btn => {
        if (btn.dataset.platform === platformName) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    // Update placeholder based on platform type
    const platform = availablePlatforms.find(p => p.name === platformName);
    if (platform) {
        // For generators, use "Enter text" placeholder
        if (platform.name === 'brat' || platform.displayName.toLowerCase().includes('generator')) {
            document.getElementById('urlInput').placeholder = `Enter text for ${platform.displayName}...`;
        } else {
            document.getElementById('urlInput').placeholder = `Paste your ${platform.displayName} URL here...`;
        }
    }

    // Clear previous results/errors
    hideResults();
    hideError();
}

// Setup event listeners
function setupEventListeners() {
    const downloadBtn = document.getElementById('downloadBtn');
    const urlInput = document.getElementById('urlInput');

    downloadBtn.addEventListener('click', handleDownload);

    // Allow Enter key to trigger download
    urlInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            handleDownload();
        }
    });
}

// Handle download
async function handleDownload() {
    const url = document.getElementById('urlInput').value.trim();

    // Validation
    if (!selectedPlatform) {
        showError('Please select a platform first');
        return;
    }

    if (!url) {
        showError('Please enter a URL or text');
        return;
    }

    // Skip URL validation for generators (like Brat)
    const platform = availablePlatforms.find(p => p.name === selectedPlatform);
    const isGenerator = platform && (platform.name === 'brat' || platform.displayName.toLowerCase().includes('generator'));

    if (!isGenerator && !isValidUrl(url)) {
        showError('Please enter a valid URL');
        return;
    }

    // Clear previous results
    hideResults();
    hideError();

    // Show loading state
    setLoading(true);

    try {
        const response = await fetch(`${API_URL}/download`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                platform: selectedPlatform,
                url: url
            })
        });

        const data = await response.json();

        if (data.success) {
            showResults(data.data);
        } else {
            showError(data.error || 'Download failed. Please try again.');
        }
    } catch (error) {
        console.error('Download error:', error);
        showError('Network error. Please check if the server is running.');
    } finally {
        setLoading(false);
    }
}

// Validate URL
function isValidUrl(string) {
    try {
        new URL(string);
        return true;
    } catch (_) {
        return false;
    }
}

// Show loading state
function setLoading(loading) {
    const btn = document.getElementById('downloadBtn');
    const btnText = btn.querySelector('.btn-text');
    const btnLoader = btn.querySelector('.btn-loader');

    if (loading) {
        btn.disabled = true;
        btnText.classList.add('hidden');
        btnLoader.classList.remove('hidden');
    } else {
        btn.disabled = false;
        btnText.classList.remove('hidden');
        btnLoader.classList.add('hidden');
    }
}

// Show results
function showResults(data) {
    const resultSection = document.getElementById('resultSection');
    const resultContent = document.getElementById('resultContent');

    // Clear previous content
    resultContent.innerHTML = '';

    console.log('Response data:', data); // Debug log

    // Handle Instagram format with medias array
    if (data.medias && Array.isArray(data.medias) && data.medias.length > 0) {
        let html = '<div class="download-options" style="display: flex; flex-direction: column; gap: 10px;">';

        data.medias.forEach((media, index) => {
            if (media.type === 'video') {
                html += `
                    <a href="${media.url}" class="download-link" target="_blank" download style="text-decoration: none;">
                        📹 Download Video ${data.medias.length > 1 ? `${index + 1} ` : ''}${media.quality ? `(${media.quality})` : ''}
                    </a>
                `;
            } else if (media.type === 'photo' || media.type === 'image') {
                html += `
                    <a href="${media.url}" class="download-link" target="_blank" download style="text-decoration: none;">
                        📷 Download Photo ${data.medias.length > 1 ? index + 1 : ''}
                    </a>
                `;
            } else {
                html += `
                    <a href="${media.url}" class="download-link" target="_blank" download style="text-decoration: none;">
                        📥 Download Media ${index + 1}
                    </a>
                `;
            }
        });

        html += '</div>';
        resultContent.innerHTML = html;
    }
    // Handle ypnk.dpdns.org API format (nested result)
    else if (data.result && typeof data.result === 'object') {
        const result = data.result;
        let html = '';

        // Show title if available
        if (result.title) {
            html += `<h3 style="margin-bottom: 15px; color: var(--primary);">${result.title}</h3>`;
        }

        // DON'T show thumbnail/cover image anymore (user doesn't want webp files)

        // Handle image URL (for Brat Generator or other image generators)
        if (result.image || result.imageUrl || result.img || result.url) {
            const imageUrl = result.image || result.imageUrl || result.img || result.url;
            html += `
                <img src="${imageUrl}" style="width: 100%; max-width: 500px; border-radius: 8px; margin-bottom: 15px;" alt="Generated Image">
                <div class="download-options" style="display: flex; flex-direction: column; gap: 10px;">
                    <a href="${imageUrl}" class="download-link" target="_blank" download style="text-decoration: none;">
                        📥 Download Image
                    </a>
                </div>
            `;
        }
        // Handle formats array (YouTube/Spotify)
        else if (result.formats && Array.isArray(result.formats) && result.formats.length > 0) {
            html += '<div class="download-options" style="display: flex; flex-direction: column; gap: 10px;">';

            result.formats.forEach((format, index) => {
                const quality = format.quality || format.qualityLabel || format.format || `Quality ${index + 1}`;
                const url = format.url || format.download_url || format.link;

                if (url) {
                    html += `
                        <a href="${url}" class="download-link" target="_blank" style="text-decoration: none;">
                            📥 Download ${quality}
                        </a>
                    `;
                }
            });

            html += '</div>';
        }
        // Handle Instagram format with medias array (inside result)
        else if (result.medias && Array.isArray(result.medias) && result.medias.length > 0) {
            html += '<div class="download-options" style="display: flex; flex-direction: column; gap: 10px;">';

            result.medias.forEach((media, index) => {
                if (media.type === 'video') {
                    html += `
                        <a href="${media.url}" class="download-link" target="_blank" download style="text-decoration: none;">
                            📹 Download Video ${result.medias.length > 1 ? `${index + 1}` : ''}
                        </a>
                    `;
                } else if (media.type === 'image' || media.type === 'photo') {
                    html += `
                        <a href="${media.url}" class="download-link" target="_blank" download style="text-decoration: none;">
                            📷 Download Photo ${result.medias.length > 1 ? `${index + 1}` : ''}
                        </a>
                    `;
                } else {
                    html += `
                        <a href="${media.url}" class="download-link" target="_blank" download style="text-decoration: none;">
                            📥 Download Media ${index + 1}
                        </a>
                    `;
                }
            });

            html += '</div>';
        }
        // Handle YouTube format with video_url or video_hd/video_sd
        else if (result.video_url || result.video_hd || result.video_sd || result.play_url || result.play) {
            html += '<div class="download-options" style="display: flex; flex-direction: column; gap: 10px;">';

            // Check for HD quality
            if (result.video_hd || (result.play && result.play.hd)) {
                const hdUrl = result.video_hd || (result.play && result.play.hd);
                html += `
                    <a href="${hdUrl}" class="download-link" target="_blank" style="text-decoration: none;">
                        📹 Download HD Quality
                    </a>
                `;
            }

            // Check for SD quality
            if (result.video_sd || result.video_url || result.play_url || (result.play && result.play.sd)) {
                const sdUrl = result.video_sd || result.video_url || result.play_url || (result.play && result.play.sd);
                html += `
                    <a href="${sdUrl}" class="download-link" target="_blank" style="text-decoration: none;">
                        📹 Download ${result.video_hd || (result.play && result.play.hd) ? 'SD Quality' : 'Video'}
                    </a>
                `;
            }

            html += '</div>';
        }
        // Handle Instagram/TikTok photos/videos in data array
        else if (result.data && Array.isArray(result.data)) {
            html += '<div class="download-options" style="display: flex; flex-direction: column; gap: 10px;">';

            result.data.forEach((item, index) => {
                // Skip webp files (thumbnails/covers)
                if (item.url && item.url.toLowerCase().includes('.webp')) {
                    return; // Skip this item
                }

                if (item.type === 'photo' && item.url) {
                    html += `
                        <a href="${item.url}" class="download-link" target="_blank" download style="text-decoration: none;">
                            📷 Download Photo ${result.data.length > 1 ? index + 1 : ''}
                        </a>
                    `;
                } else if (item.type === 'video' && item.url) {
                    html += `
                        <a href="${item.url}" class="download-link" target="_blank" download style="text-decoration: none;">
                            📹 Download Video ${result.data.length > 1 ? index + 1 : ''}
                        </a>
                    `;
                } else if (item.url) {
                    html += `
                        <a href="${item.url}" class="download-link" target="_blank" download style="text-decoration: none;">
                            📥 Download Media ${index + 1}
                        </a>
                    `;
                }
            });

            html += '</div>';
        }
        // Handle Spotify or other music formats
        else if (result.download || result.download_url) {
            const downloadUrl = result.download || result.download_url;
            html += `
                <a href="${downloadUrl}" class="download-link" target="_blank" download style="text-decoration: none;">
                    🎵 Download Audio
                </a>
            `;
        }

        // Handle music if available (for TikTok) - show as separate section
        if (result.music_info && result.music_info.url) {
            html += `
                <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid var(--border);">
                    <p style="margin-bottom: 10px; color: var(--text-secondary);">🎵 Background Music:</p>
                    <a href="${result.music_info.url}" class="download-link" target="_blank" download style="text-decoration: none;">
                        Download Audio
                    </a>
                </div>
            `;
        }

        if (html) {
            resultContent.innerHTML = html;
        } else {
            // No recognizable format, show debug info
            resultContent.innerHTML = `
                <p>Response received but format not recognized. Raw data:</p>
                <pre style="background: var(--bg-dark); padding: 15px; border-radius: 8px; overflow-x: auto; margin-top: 10px; max-height: 300px; overflow-y: auto;">
                    ${JSON.stringify(result, null, 2)}
                </pre>
            `;
        }
    }
    // Handle direct download URL (including Spotify 'link' property)
    else if (data.download_url || data.url || data.downloadUrl || data.link || data.mp3DownloadLink) {
        const downloadUrl = data.download_url || data.url || data.downloadUrl || data.link || data.mp3DownloadLink;

        // Check if it's Spotify (has metadata or Spotify-specific fields)
        let html = '';
        if (data.metadata || data.songTitle || data.artist || data.title) {
            html = `
                <div style="margin-bottom: 15px;">
                    <h3 style="color: var(--primary); margin-bottom: 5px;">${data.metadata?.title || data.songTitle || data.title || 'Track'}</h3>
                    <p style="color: var(--text-secondary); margin: 0;">${data.metadata?.artists || data.artist || 'Unknown Artist'}</p>
                    ${data.metadata?.album || data.album ? `<p style="color: var(--text-secondary); margin: 5px 0 0 0; font-size: 0.9em;">Album: ${data.metadata.album || data.album}</p>` : ''}
                </div>
                <div class="download-options" style="display: flex; flex-direction: column; gap: 10px;">
                    <a href="${downloadUrl}" class="download-link" target="_blank" download style="text-decoration: none;">
                        🎵 Download Audio
                    </a>
                    ${data.coverDownloadLink ? `
                        <a href="${data.coverDownloadLink}" class="download-link" target="_blank" download style="text-decoration: none;">
                            📷 Download Cover Image
                        </a>
                    ` : ''}
                </div>
            `;
        } else {
            html = `
                <p>Your download is ready!</p>
                <a href="${downloadUrl}" class="download-link" target="_blank" download>
                    📥 Download Video
                </a>
            `;
        }
        resultContent.innerHTML = html;
    }
    // Handle nested video object
    else if (data.video) {
        const videoData = data.video;
        resultContent.innerHTML = `
            <p>Your download is ready!</p>
            <a href="${videoData.download_url || videoData.url}" class="download-link" target="_blank" download>
                📥 Download Video
            </a>
        `;
    }
    // Handle multiple quality options
    else if (data.links || data.formats) {
        const links = data.links || data.formats;
        let html = '<p>Choose quality:</p><div class="download-options">';

        links.forEach((link, index) => {
            const quality = link.quality || link.resolution || `Option ${index + 1}`;
            const url = link.url || link.download_url;
            html += `
                <a href="${url}" class="quality-btn" target="_blank" download>
                    ${quality}
                </a>
            `;
        });

        html += '</div>';
        resultContent.innerHTML = html;
    }
    // Fallback - show raw data
    else {
        resultContent.innerHTML = `
            <p>Download information received. Check console (F12) for details or try a different URL.</p>
            <pre style="background: var(--bg-dark); padding: 15px; border-radius: 8px; overflow-x: auto; margin-top: 10px; max-height: 300px; overflow-y: auto;">
                ${JSON.stringify(data, null, 2)}
            </pre>
        `;
    }

    resultSection.classList.remove('hidden');
}

// Hide results
function hideResults() {
    document.getElementById('resultSection').classList.add('hidden');
}

// Show error
function showError(message) {
    const errorSection = document.getElementById('errorSection');
    const errorMessage = document.getElementById('errorMessage');

    errorMessage.textContent = message;
    errorSection.classList.remove('hidden');
}

// Hide error
function hideError() {
    document.getElementById('errorSection').classList.add('hidden');
}
