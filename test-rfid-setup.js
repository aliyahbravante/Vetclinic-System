// test-rfid-setup.js - Test script to verify RFID setup
const fetch = require('node-fetch');

async function testRFIDSetup() {
  console.log('🔍 Testing RFID Setup...\n');
  
  // Test 1: Check if SSE server is running
  console.log('1. Testing SSE Server Connection...');
  try {
    const response = await fetch('http://localhost:5000/events');
    if (response.ok) {
      console.log('✅ SSE Server is running on port 5000');
    } else {
      console.log('❌ SSE Server returned status:', response.status);
    }
  } catch (error) {
    console.log('❌ SSE Server is not running or not accessible');
    console.log('   Error:', error.message);
    console.log('   Make sure to run: node nfc-reader.cjs');
  }
  
  // Test 2: Check if API server is running
  console.log('\n2. Testing API Server Connection...');
  try {
    const response = await fetch('http://localhost:8000/getPetByUid.php?uid=TEST123');
    const data = await response.json();
    if (response.ok) {
      console.log('✅ API Server is running on port 8000');
      console.log('   Response:', data.message);
    } else {
      console.log('❌ API Server returned status:', response.status);
    }
  } catch (error) {
    console.log('❌ API Server is not running or not accessible');
    console.log('   Error:', error.message);
    console.log('   Make sure your PHP server is running on port 8000');
  }
  
  // Test 3: Test with a sample UID
  console.log('\n3. Testing with sample UID...');
  try {
    const response = await fetch('http://localhost:8000/getPetByUid.php?uid=TEST123');
    const data = await response.json();
    console.log('   Response:', JSON.stringify(data, null, 2));
  } catch (error) {
    console.log('   Error testing UID:', error.message);
  }
  
  console.log('\n📋 Troubleshooting Steps:');
  console.log('1. Make sure ACR122U is connected via USB');
  console.log('2. Run: node nfc-reader.cjs (in the vetclinic directory)');
  console.log('3. Run your PHP server on port 8000');
  console.log('4. Check browser console for detailed logs');
  console.log('5. Try the "Test RFID Modal" button first');
}

testRFIDSetup().catch(console.error);
