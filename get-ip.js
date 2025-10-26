const { networkInterfaces } = require('os');

// Function to get local IP address
function getLocalIP() {
    const nets = networkInterfaces();
    const results = [];

    for (const name of Object.keys(nets)) {
        for (const net of nets[name]) {
            // Skip over internal (i.e. 127.0.0.1) and non-IPv4 addresses
            if (net.family === 'IPv4' && !net.internal) {
                results.push({
                    name: name,
                    address: net.address,
                    netmask: net.netmask
                });
            }
        }
    }

    return results;
}

// If this file is run directly, display the IP addresses
if (require.main === module) {
    console.log('🌐 Network Information:');
    console.log('========================');
    
    const ips = getLocalIP();
    
    if (ips.length === 0) {
        console.log('❌ No network interfaces found');
    } else {
        console.log('📱 Access your app from other devices using:');
        ips.forEach((ip, index) => {
            console.log(`   ${index + 1}. http://${ip.address}:3000 (${ip.name})`);
        });
        console.log('\n💡 Make sure your device is on the same WiFi network');
        console.log('🔥 Also ensure Windows Firewall allows Node.js connections');
    }
}

module.exports = { getLocalIP };