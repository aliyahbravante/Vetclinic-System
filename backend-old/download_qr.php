<?php
// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// CORS headers
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Database connection setup
$servername = "localhost";
$username = "root";
$password = "";
$dbname = "animalandia";

$conn = new mysqli($servername, $username, $password, $dbname);

// Check the database connection
if ($conn->connect_error) {
    http_response_code(500);
    echo "Database connection failed: " . $conn->connect_error;
    exit();
}

// Validate the request
if ($_SERVER['REQUEST_METHOD'] == 'GET') {
    // Check if ID parameter is provided
    if (!isset($_GET['id']) || empty($_GET['id'])) {
        http_response_code(400);
        echo "Pet ID is required";
        exit();
    }
    
    $petId = $_GET['id'];
    
    // Sanitize input
    $petId = $conn->real_escape_string($petId);
    
    // Prepare SQL statement to get pet QR code and name
    $sql = "SELECT qr_code, pet_name, microchip_number FROM petlist WHERE id = ?";
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        http_response_code(500);
        echo "Failed to prepare query: " . $conn->error;
        exit();
    }
    
    // Bind parameters and execute
    $stmt->bind_param('s', $petId);
    $stmt->execute();
    $result = $stmt->get_result();
    
    if ($result->num_rows > 0) {
        $pet = $result->fetch_assoc();
        $qrData = $pet['qr_code'];
        $petName = $pet['pet_name'];
        $microchipNumber = $pet['microchip_number'];
        
        // Create a QR code image using PHP's GD library
        // First, extract data from the QR code JSON
        $qrDataObj = json_decode($qrData, true);
        
        // Ensure we have a valid QR data object
        if (!$qrDataObj) {
            // Fallback to using raw QR data if not valid JSON
            $qrValue = $qrData;
        } else {
            // If it's valid JSON, use the id and microchip for the URL parameters
            $qrValue = $qrDataObj['id'] ?? '';
            $microchip = $qrDataObj['microchipNumber'] ?? $microchipNumber;
        }
        
        // Create a QR code that links to your pet profile page
        $appUrl = "http://your-app-domain.com/pet-profile"; // Change this to your actual domain
        $qrCodeUrl = "$appUrl?id=$petId&microchip=$microchipNumber";
        
        // Load and use a QR code library
        // For this example, let's use a simple placeholder image
        // In a real implementation, you would use a proper QR code library
        
        // Simple QR code placeholder (25x25 grid)
        $size = 500; // Output image size
        $gridSize = 25; // Grid size (25x25)
        $cellSize = $size / $gridSize;
        
        // Create image
        $image = imagecreate($size, $size);
        $white = imagecolorallocate($image, 255, 255, 255);
        $black = imagecolorallocate($image, 0, 0, 0);
        
        // Generate a hash code from the QR value
        $hash = 0;
        for ($i = 0; $i < strlen($qrCodeUrl); $i++) {
            $char = ord($qrCodeUrl[$i]);
            $hash = (($hash << 5) - $hash) + $char;
            $hash = $hash & $hash; // Convert to 32bit integer
        }
        $hash = abs($hash);
        
        // Fill background
        imagefilledrectangle($image, 0, 0, $size, $size, $white);
        
        // Create QR code pattern
        for ($i = 0; $i < $gridSize; $i++) {
            for ($j = 0; $j < $gridSize; $j++) {
                // Top-left finder pattern
                if (($i < 7 && $j < 7) && 
                   !(($i > 1 && $i < 5) && ($j > 1 && $j < 5))) {
                    imagefilledrectangle(
                        $image, 
                        $j * $cellSize, 
                        $i * $cellSize, 
                        ($j + 1) * $cellSize, 
                        ($i + 1) * $cellSize, 
                        $black
                    );
                }
                // Top-right finder pattern
                else if (($i < 7 && $j >= $gridSize - 7) && 
                        !(($i > 1 && $i < 5) && ($j > $gridSize - 5 && $j < $gridSize - 2))) {
                    imagefilledrectangle(
                        $image, 
                        $j * $cellSize, 
                        $i * $cellSize, 
                        ($j + 1) * $cellSize, 
                        ($i + 1) * $cellSize, 
                        $black
                    );
                }
                // Bottom-left finder pattern
                else if (($i >= $gridSize - 7 && $j < 7) && 
                        !(($i > $gridSize - 5 && $i < $gridSize - 2) && ($j > 1 && $j < 5))) {
                    imagefilledrectangle(
                        $image, 
                        $j * $cellSize, 
                        $i * $cellSize, 
                        ($j + 1) * $cellSize, 
                        ($i + 1) * $cellSize, 
                        $black
                    );
                }
                // Timing patterns (the connecting lines)
                else if ($i === 6 || $j === 6) {
                    if (($i + $j) % 2 === 0) {
                        imagefilledrectangle(
                            $image, 
                            $j * $cellSize, 
                            $i * $cellSize, 
                            ($j + 1) * $cellSize, 
                            ($i + 1) * $cellSize, 
                            $black
                        );
                    }
                }
                // Use hash to determine other cells
                else {
                    // Use hash bits to determine if a cell is filled
                    $position = $i * $gridSize + $j;
                    $bit = ($hash >> ($position % 30)) & 1; // Use 30 bits from hash
                    
                    if ($bit) {
                        imagefilledrectangle(
                            $image, 
                            $j * $cellSize, 
                            $i * $cellSize, 
                            ($j + 1) * $cellSize, 
                            ($i + 1) * $cellSize, 
                            $black
                        );
                    }
                }
            }
        }
        
        // Output the image
        header('Content-Type: image/png');
        header('Content-Disposition: attachment; filename="' . $petName . '-qrcode.png"');
        imagepng($image);
        imagedestroy($image);
    } else {
        http_response_code(404);
        echo "Pet not found";
    }
    
    $stmt->close();
} else {
    http_response_code(405);
    echo "Invalid request method";
}

$conn->close();
?>