const axios = require('axios');
const { getLocalIP } = require('./get-ip.js');

async function testConnection(ip, port = 3000) {
    const url = `http://${ip}:${port}/api/platforms`;
    
    try {
        console.log(`Testing connection to: ${url}`);
        const response = await axios.get(url, { timeout: 5000 });
        console.log(`✅ SUCCESS: ${ip} - Status: ${response.status}`);
        console.log(`   Platforms: ${response.data.platforms?.length || 0} found`);
        return true;
    } catch (error) {
        console.log(`❌ FAILED: ${ip} - ${error.message}`);
        if (error.code === 'ECONNREFUSED') {
            console.log(`   Connection refused - server may not be running on this interface`);
        } else if (error.code === 'ETIMEDOUT') {
            console.log(`   Connection timeout - network or firewall issue`);
        }
        return false;
    }
}

async function testAllConnections() {
    console.log('🔍 Testing Network Connections');
    console.log('==============================\n');
    
    const ips = getLocalIP();
    const port = 3000;
    
    if (ips.length === 0) {
        console.log('❌ No network interfaces found');
        return;
    }
    
    let successCount = 0;
    
    for (const ipInfo of ips) {
        const success = await testConnection(ipInfo.address, port);
        if (success) successCount++;
        console.log(''); // Empty line for readability
    }
    
    console.log('📊 Summary:');
    console.log(`   Successful connections: ${successCount}/${ips.length}`);
    
    if (successCount > 0) {
        console.log('\n💡 Use one of the successful IP addresses to access from other devices:');
        const workingIPs = ips.filter(async (ip) => await testConnection(ip.address, port));
        for (const ip of ips) {
            console.log(`   http://${ip.address}:${port} (${ip.name})`);
        }
    } else {
        console.log('\n🚨 No connections worked. Possible issues:');
        console.log('   1. Server is not running (run: npm start)');
        console.log('   2. Windows Firewall is blocking Node.js');
        console.log('   3. Antivirus software is blocking connections');
        console.log('   4. Network configuration issues');
    }
}

// Run if this file is executed directly
if (require.main === module) {
    testAllConnections().catch(console.error);
}

module.exports = { testConnection, testAllConnections };