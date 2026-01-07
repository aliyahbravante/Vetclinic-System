<?php
// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// CORS headers
header("Access-Control-Allow-Origin: *");
header("Content-Type: text/html; charset=UTF-8");

// Get the microchip number or ID from the URL
$microchip = isset($_GET['microchip']) ? $_GET['microchip'] : '';
$id = isset($_GET['id']) ? $_GET['id'] : '';

// Redirect URL (change this to your actual frontend URL)
$frontendUrl = "http://localhost:5174//pet-profile";

// Validate the input
if (empty($microchip) && empty($id)) {
    // If no parameters are provided, show an error
    echo "<html><head><title>Invalid QR Code</title>";
    echo "<meta name='viewport' content='width=device-width, initial-scale=1.0'>";
    echo "<style>body{font-family:Arial,sans-serif;margin:0;padding:20px;text-align:center;}
    .error{color:red;margin:20px 0;}</style></head>";
    echo "<body>";
    echo "<h1>Error</h1>";
    echo "<p class='error'>Invalid QR code. No pet identifier provided.</p>";
    echo "</body></html>";
    exit();
}

// Database connection
$servername = "localhost";
$username = "root";
$password = "";
$dbname = "animalandia";

$conn = new mysqli($servername, $username, $password, $dbname);

// Check the database connection
if ($conn->connect_error) {
    echo "<html><head><title>Server Error</title>";
    echo "<meta name='viewport' content='width=device-width, initial-scale=1.0'>";
    echo "<style>body{font-family:Arial,sans-serif;margin:0;padding:20px;text-align:center;}
    .error{color:red;margin:20px 0;}</style></head>";
    echo "<body>";
    echo "<h1>Error</h1>";
    echo "<p class='error'>Database connection failed. Please try again later.</p>";
    echo "</body></html>";
    exit();
}

// Prepare query based on provided parameters
$sql = "";
$param = "";
$paramType = "";

if (!empty($id)) {
    $sql = "SELECT id FROM petlist WHERE id = ?";
    $param = $id;
    $paramType = "i"; // integer
} else if (!empty($microchip)) {
    $sql = "SELECT id FROM petlist WHERE microchip_number = ?";
    $param = $microchip;
    $paramType = "s"; // string
}

// Prepare and execute the query
$stmt = $conn->prepare($sql);
$stmt->bind_param($paramType, $param);
$stmt->execute();
$result = $stmt->get_result();

// Check if pet exists
if ($result->num_rows > 0) {
    $pet = $result->fetch_assoc();
    $petId = $pet['id'];
    
    // Redirect to the frontend with the pet ID
    $redirectUrl = $frontendUrl . "?id=" . $petId;
    
    // Create a simple HTML page with redirection
    echo "<!DOCTYPE html>
<html>
<head>
    <title>Redirecting to Pet Profile</title>
    <meta name='viewport' content='width=device-width, initial-scale=1.0'>
    <style>
        body {
            font-family: Arial, sans-serif;
            margin: 0;
            padding: 20px;
            text-align: center;
            background-color: #f5f5f5;
        }
        .container {
            max-width: 500px;
            margin: 0 auto;
            background: white;
            padding: 20px;
            border-radius: 8px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .logo {
            margin-bottom: 20px;
        }
        h1 {
            color: #333;
        }
        .loading {
            margin: 20px 0;
        }
        .spinner {
            width: 40px;
            height: 40px;
            margin: 20px auto;
            border: 4px solid rgba(0,0,0,0.1);
            border-radius: 50%;
            border-top-color: #3498db;
            animation: spin 1s ease-in-out infinite;
        }
        @keyframes spin {
            to { transform: rotate(360deg); }
        }
        .button {
            display: inline-block;
            background-color: #4CAF50;
            color: white;
            padding: 10px 20px;
            text-decoration: none;
            border-radius: 4px;
            margin-top: 20px;
        }
    </style>
    <script>
        // Redirect to pet profile after a short delay
        setTimeout(function() {
            window.location.href = '$redirectUrl';
        }, 2000);
    </script>
</head>
<body>
    <div class='container'>
        <div class='logo'>
            <h2>Animalandia Pet Clinic</h2>
        </div>
        <h1>Pet Profile Found!</h1>
        <p>We've found your pet's information. Redirecting you to the pet profile...</p>
        <div class='loading'>
            <div class='spinner'></div>
        </div>
        <p>If you're not redirected automatically, please click the button below:</p>
        <a href='$redirectUrl' class='button'>View Pet Profile</a>
    </div>
</body>
</html>";
} else {
    // Pet not found
    echo "<!DOCTYPE html>
<html>
<head>
    <title>Pet Not Found</title>
    <meta name='viewport' content='width=device-width, initial-scale=1.0'>
    <style>
        body {
            font-family: Arial, sans-serif;
            margin: 0;
            padding: 20px;
            text-align: center;
            background-color: #f5f5f5;
        }
        .container {
            max-width: 500px;
            margin: 0 auto;
            background: white;
            padding: 20px;
            border-radius: 8px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .logo {
            margin-bottom: 20px;
        }
        h1 {
            color: #333;
        }
        .error {
            color: red;
            margin: 20px 0;
        }
        .button {
            display: inline-block;
            background-color: #3498db;
            color: white;
            padding: 10px 20px;
            text-decoration: none;
            border-radius: 4px;
            margin-top: 20px;
        }
    </style>
</head>
<body>
    <div class='container'>
        <div class='logo'>
            <h2>Animalandia Pet Clinic</h2>
        </div>
        <h1>Pet Not Found</h1>
        <p class='error'>We couldn't find a pet with the provided information.</p>
        <p>The QR code may be invalid or the pet record may have been removed from our system.</p>
        <a href='https://animalandia.com' class='button'>Go to Homepage</a>
    </div>
</body>
</html>";
}

// Close connection
$stmt->close();
$conn->close();