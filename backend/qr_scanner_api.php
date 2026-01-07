<?php
// qr_scanner_api.php - Updated QR Code Scanner API without email references
// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Access-Control-Allow-Credentials: true");
header("Content-Type: application/json; charset=UTF-8");

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit(0);
}
// Database connection setup
$servername = "localhost";
$username = "root";
$password = "";
$dbname = "capstone_animalandia";

$conn = new mysqli($servername, $username, $password, $dbname);

// Check the database connection
if ($conn->connect_error) {
    echo json_encode(["success" => false, "message" => "Database connection failed: " . $conn->connect_error]);
    exit();
}

// Get the request method
$method = $_SERVER['REQUEST_METHOD'];

// Handle different endpoints
$requestUri = $_SERVER['REQUEST_URI'];

if (strpos($requestUri, '/scan-qr') !== false) {
    handleQRScan($conn);
} elseif (strpos($requestUri, '/get-pet-by-qr') !== false) {
    getPetByQRData($conn);
} else {
    echo json_encode(["success" => false, "message" => "Invalid endpoint"]);
}

$conn->close();

/**
 * Handle QR code scanning - validate QR data and return pet info - removed email references
 */
function handleQRScan($conn) {
    $jsonData = file_get_contents('php://input');
    $scanData = json_decode($jsonData, true);
    
    if (!$scanData || !isset($scanData['qrData'])) {
        echo json_encode(["success" => false, "message" => "QR data is required"]);
        exit();
    }
    
    $qrData = $scanData['qrData'];
    
    try {
        // Search for pet with matching QR code data - removed email_address
        $sql = "SELECT 
                    p.*,
                    po.first_name,
                    po.middle_name,
                    po.last_name,
                    po.phone_number,
                    CONCAT(po.first_name, ' ', 
                           CASE WHEN po.middle_name IS NOT NULL AND po.middle_name != '' 
                                THEN CONCAT(po.middle_name, ' ') 
                                ELSE '' END, 
                           po.last_name) as pet_owner_name
                FROM pets p
                LEFT JOIN pet_owners po ON p.owner_id = po.owner_id
                WHERE p.qr_code_data = ? OR p.product_id = ? OR p.microchip_number = ?";
        
        $stmt = $conn->prepare($sql);
        $stmt->bind_param("sss", $qrData, $qrData, $qrData);
        $stmt->execute();
        $result = $stmt->get_result();
        
        if ($result->num_rows > 0) {
            $pet = $result->fetch_assoc();
            
            // Log the scan activity
            logScanActivity($conn, $pet['pet_id'], $qrData);
            
            echo json_encode([
                "success" => true,
                "pet" => formatPetDataForScan($pet),
                "message" => "Pet found successfully"
            ]);
        } else {
            // Try to parse QR data and extract identifiers
            $extractedData = extractDataFromQR($qrData);
            if ($extractedData) {
                // Search by extracted product ID or microchip - removed email_address
                $searchSql = "SELECT 
                                p.*,
                                po.first_name,
                                po.middle_name,
                                po.last_name,
                                po.phone_number,
                                CONCAT(po.first_name, ' ', 
                                       CASE WHEN po.middle_name IS NOT NULL AND po.middle_name != '' 
                                            THEN CONCAT(po.middle_name, ' ') 
                                            ELSE '' END, 
                                       po.last_name) as pet_owner_name
                              FROM pets p
                              LEFT JOIN pet_owners po ON p.owner_id = po.owner_id
                              WHERE p.product_id = ? OR p.microchip_number = ?";
                
                $searchStmt = $conn->prepare($searchSql);
                $searchStmt->bind_param("ss", $extractedData['productId'], $extractedData['microchip']);
                $searchStmt->execute();
                $searchResult = $searchStmt->get_result();
                
                if ($searchResult->num_rows > 0) {
                    $pet = $searchResult->fetch_assoc();
                    
                    // Log the scan activity
                    logScanActivity($conn, $pet['pet_id'], $qrData);
                    
                    echo json_encode([
                        "success" => true,
                        "pet" => formatPetDataForScan($pet),
                        "message" => "Pet found via QR data parsing"
                    ]);
                } else {
                    echo json_encode([
                        "success" => false,
                        "message" => "Pet not found in database"
                    ]);
                }
                
                $searchStmt->close();
            } else {
                echo json_encode([
                    "success" => false,
                    "message" => "Pet not found in database"
                ]);
            }
        }
        
        $stmt->close();
        
    } catch (Exception $e) {
        echo json_encode([
            "success" => false,
            "message" => "Error processing QR scan: " . $e->getMessage()
        ]);
    }
}

/**
 * Get pet information by QR data (alternative endpoint) - removed email references
 */
function getPetByQRData($conn) {
    $qrData = isset($_GET['qr']) ? $_GET['qr'] : '';
    
    if (empty($qrData)) {
        echo json_encode(["success" => false, "message" => "QR data parameter is required"]);
        exit();
    }
    
    try {
        // Removed email_address from query
        $sql = "SELECT 
                    p.*,
                    po.first_name,
                    po.middle_name,
                    po.last_name,
                    po.phone_number,
                    CONCAT(po.first_name, ' ', 
                           CASE WHEN po.middle_name IS NOT NULL AND po.middle_name != '' 
                                THEN CONCAT(po.middle_name, ' ') 
                                ELSE '' END, 
                           po.last_name) as pet_owner_name
                FROM pets p
                LEFT JOIN pet_owners po ON p.owner_id = po.owner_id
                WHERE p.qr_code_data = ? OR p.product_id = ? OR p.microchip_number = ?";
        
        $stmt = $conn->prepare($sql);
        $stmt->bind_param("sss", $qrData, $qrData, $qrData);
        $stmt->execute();
        $result = $stmt->get_result();
        
        if ($result->num_rows > 0) {
            $pet = $result->fetch_assoc();
            
            // Log the scan activity
            logScanActivity($conn, $pet['pet_id'], $qrData);
            
            echo json_encode([
                "success" => true,
                "pet" => formatPetDataForScan($pet)
            ]);
        } else {
            echo json_encode([
                "success" => false,
                "message" => "Pet not found"
            ]);
        }
        
        $stmt->close();
        
    } catch (Exception $e) {
        echo json_encode([
            "success" => false,
            "message" => "Error retrieving pet data: " . $e->getMessage()
        ]);
    }
}

/**
 * Log scan activity for analytics
 */
function logScanActivity($conn, $petId, $qrData) {
    try {
        $sql = "INSERT INTO scan_logs (pet_id, qr_data_scanned, scan_timestamp, ip_address) VALUES (?, ?, NOW(), ?)";
        $stmt = $conn->prepare($sql);
        $ipAddress = $_SERVER['REMOTE_ADDR'] ?? 'Unknown';
        $stmt->bind_param("iss", $petId, $qrData, $ipAddress);
        $stmt->execute();
        $stmt->close();
    } catch (Exception $e) {
        // Log error but don't fail the main operation
        error_log("Failed to log scan activity: " . $e->getMessage());
    }
}

/**
 * Extract product ID and microchip from QR data
 */
function extractDataFromQR($qrData) {
    $data = [];
    
    // Look for Product ID pattern
    if (preg_match('/Product ID:\s*([A-Z0-9-]+)/i', $qrData, $matches)) {
        $data['productId'] = $matches[1];
    }
    
    // Look for Microchip pattern
    if (preg_match('/Microchip:\s*([A-Z0-9]+)/i', $qrData, $matches)) {
        $data['microchip'] = $matches[1];
    }
    
    return !empty($data) ? $data : null;
}

/**
 * Format pet data for scan results - removed email references
 */
function formatPetDataForScan($row) {
    return [
        'petId' => $row['pet_id'],
        'petName' => $row['pet_name'],
        'species' => $row['species'],
        'breed' => $row['breed'],
        'gender' => $row['gender'],
        'dateOfBirth' => $row['date_of_birth'],
        'color' => $row['color'],
        'weight' => $row['weight'],
        'microchipNumber' => $row['microchip_number'],
        'productId' => $row['product_id'],
        'profileImage' => $row['profile_image'] ?: '/pet.png',
        'ownerName' => $row['pet_owner_name'],
        'ownerFirstName' => $row['first_name'],
        'ownerLastName' => $row['last_name'],
        'ownerPhone' => $row['phone_number'],
        'dateRegistered' => $row['date_registered'],
        'emergencyMessage' => "If this is a lost pet, please contact the owner using the phone number provided above."
    ];
}
?>

<!-- qr_scanner.html - Mobile QR Scanner Interface - Updated without email references -->
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Animalandia Pet QR Scanner</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            padding: 20px;
        }
        
        .scanner-container {
            max-width: 400px;
            margin: 0 auto;
            background: white;
            border-radius: 15px;
            padding: 20px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.2);
        }
        
        .header {
            text-align: center;
            margin-bottom: 30px;
        }
        
        .header h1 {
            color: #333;
            font-size: 24px;
            margin-bottom: 10px;
        }
        
        .header p {
            color: #666;
            font-size: 14px;
        }
        
        .scanner-section {
            margin-bottom: 30px;
        }
        
        #qr-reader {
            width: 100%;
            border-radius: 10px;
            overflow: hidden;
        }
        
        .manual-input {
            margin-top: 20px;
        }
        
        .manual-input input {
            width: 100%;
            padding: 12px;
            border: 2px solid #e1e5e9;
            border-radius: 8px;
            font-size: 16px;
            margin-bottom: 10px;
        }
        
        .manual-input button {
            width: 100%;
            padding: 12px;
            background: #667eea;
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 16px;
            font-weight: bold;
            cursor: pointer;
            transition: background 0.3s;
        }
        
        .manual-input button:hover {
            background: #5a6fd8;
        }
        
        .result-container {
            display: none;
            background: #f8f9fa;
            border-radius: 10px;
            padding: 20px;
            margin-top: 20px;
        }
        
        .pet-info {
            text-align: center;
        }
        
        .pet-photo {
            width: 120px;
            height: 120px;
            border-radius: 50%;
            object-fit: cover;
            margin: 0 auto 15px;
            display: block;
            border: 3px solid #667eea;
        }
        
        .pet-name {
            font-size: 24px;
            font-weight: bold;
            color: #333;
            margin-bottom: 5px;
        }
        
        .pet-details {
            color: #666;
            margin-bottom: 20px;
        }
        
        .owner-info {
            background: white;
            border-radius: 8px;
            padding: 15px;
            margin-top: 15px;
        }
        
        .owner-info h3 {
            color: #333;
            margin-bottom: 10px;
            font-size: 18px;
        }
        
        .contact-info {
            display: flex;
            flex-direction: column;
            gap: 10px;
        }
        
        .contact-item {
            display: flex;
            align-items: center;
            gap: 10px;
        }
        
        .contact-button {
            padding: 10px 20px;
            border-radius: 25px;
            text-decoration: none;
            font-weight: bold;
            text-align: center;
            transition: all 0.3s;
        }
        
        .phone-btn {
            background: #28a745;
            color: white;
        }
        
        .phone-btn:hover {
            background: #218838;
        }
        
        .emergency-message {
            background: #fff3cd;
            border: 1px solid #ffeaa7;
            border-radius: 8px;
            padding: 15px;
            margin-top: 15px;
            text-align: center;
            color: #856404;
            font-weight: bold;
        }
        
        .error-message {
            background: #f8d7da;
            color: #721c24;
            padding: 15px;
            border-radius: 8px;
            margin-top: 15px;
            text-align: center;
        }
        
        .scan-again {
            background: #6c757d;
            color: white;
            padding: 10px 20px;
            border: none;
            border-radius: 25px;
            cursor: pointer;
            margin-top: 15px;
            width: 100%;
            font-size: 16px;
            transition: background 0.3s;
        }
        
        .scan-again:hover {
            background: #5a6268;
        }
    </style>
</head>
<body>
    <div class="scanner-container">
        <div class="header">
            <h1>🐾 Pet Finder</h1>
            <p>Scan a QR code to find pet information</p>
        </div>
        
        <div class="scanner-section">
            <div id="qr-reader"></div>
            
            <div class="manual-input">
                <input type="text" id="manual-qr-input" placeholder="Or enter QR code data manually...">
                <button onclick="processManualInput()">Search Pet</button>
            </div>
        </div>
        
        <div id="result-container" class="result-container">
            <!-- Pet information will be displayed here -->
        </div>
        
        <div id="error-container" class="error-message" style="display: none;">
            <!-- Error messages will be displayed here -->
        </div>
    </div>

    <!-- Include QR Scanner Library -->
    <script src="https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js"></script>
    
    <script>
        const API_BASE_URL = 'http://localhost/capstone_animalandia';
        
        let html5QrcodeScanner;
        
        // Initialize QR Scanner
        function initializeScanner() {
            html5QrcodeScanner = new Html5QrcodeScanner(
                "qr-reader", 
                { 
                    fps: 10, 
                    qrbox: { width: 250, height: 250 },
                    aspectRatio: 1.0
                },
                false
            );
            
            html5QrcodeScanner.render(onScanSuccess, onScanFailure);
        }
        
        // Handle successful QR scan
        function onScanSuccess(decodedText, decodedResult) {
            console.log(`QR Code scanned: ${decodedText}`);
            
            // Stop scanning
            html5QrcodeScanner.clear();
            
            // Process the scanned data
            processPetQR(decodedText);
        }
        
        // Handle scan failure
        function onScanFailure(error) {
            // Do nothing on scan failure to avoid spam
        }
        
        // Process QR code data
        async function processPetQR(qrData) {
            try {
                showLoading();
                
                const response = await fetch(`${API_BASE_URL}/qr_scanner_api.php/scan-qr`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ qrData: qrData })
                });
                
                const data = await response.json();
                
                hideLoading();
                
                if (data.success) {
                    displayPetInfo(data.pet);
                } else {
                    showError(data.message || 'Pet not found in database');
                }
                
            } catch (error) {
                hideLoading();
                console.error('Error processing QR code:', error);
                showError('Error connecting to server. Please try again.');
            }
        }
        
        // Process manual input
        function processManualInput() {
            const manualInput = document.getElementById('manual-qr-input').value.trim();
            if (manualInput) {
                processPetQR(manualInput);
            } else {
                showError('Please enter QR code data');
            }
        }
        
        // Display pet information - removed email button
        function displayPetInfo(pet) {
            const resultContainer = document.getElementById('result-container');
            const errorContainer = document.getElementById('error-container');
            
            errorContainer.style.display = 'none';
            
            resultContainer.innerHTML = `
                <div class="pet-info">
                    <img src="${pet.profileImage || '/pet.png'}" alt="${pet.petName}" class="pet-photo">
                    <div class="pet-name">${pet.petName}</div>
                    <div class="pet-details">
                        ${pet.species} • ${pet.breed} • ${pet.gender}<br>
                        ${pet.color} • ${pet.weight}
                    </div>
                </div>
                
                <div class="owner-info">
                    <h3>Owner Information</h3>
                    <div class="contact-info">
                        <div class="contact-item">
                            <strong>Name:</strong> ${pet.ownerName}
                        </div>
                        <div class="contact-item">
                            <a href="tel:${pet.ownerPhone}" class="contact-button phone-btn">
                                📞 Call: ${pet.ownerPhone}
                            </a>
                        </div>
                    </div>
                </div>
                
                <div class="emergency-message">
                    ${pet.emergencyMessage}
                </div>
                
                <button class="scan-again" onclick="resetScanner()">
                    Scan Another QR Code
                </button>
            `;
            
            resultContainer.style.display = 'block';
        }
        
        // Show error message
        function showError(message) {
            const errorContainer = document.getElementById('error-container');
            const resultContainer = document.getElementById('result-container');
            
            resultContainer.style.display = 'none';
            errorContainer.innerHTML = `
                <div>
                    <strong>Error:</strong> ${message}
                </div>
                <button class="scan-again" onclick="resetScanner()" style="margin-top: 10px;">
                    Try Again
                </button>
            `;
            errorContainer.style.display = 'block';
        }
        
        // Show loading state
        function showLoading() {
            const resultContainer = document.getElementById('result-container');
            const errorContainer = document.getElementById('error-container');
            
            errorContainer.style.display = 'none';
            resultContainer.innerHTML = `
                <div style="text-align: center; padding: 20px;">
                    <div>🔍 Searching for pet information...</div>
                </div>
            `;
            resultContainer.style.display = 'block';
        }
        
        // Hide loading state
        function hideLoading() {
            // Loading will be replaced by actual content
        }
        
        // Reset scanner
        function resetScanner() {
            const resultContainer = document.getElementById('result-container');
            const errorContainer = document.getElementById('error-container');
            const manualInput = document.getElementById('manual-qr-input');
            
            resultContainer.style.display = 'none';
            errorContainer.style.display = 'none';
            manualInput.value = '';
            
            // Restart scanner
            initializeScanner();
        }
        
        // Initialize on page load
        document.addEventListener('DOMContentLoaded', function() {
            initializeScanner();
        });
    </script>
</body>
</html>