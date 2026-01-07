<?php
// payment_api.php - API for payment management

// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// CORS headers
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: POST, GET, PUT, DELETE, OPTIONS");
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
    echo json_encode(["success" => false, "message" => "Database connection failed: " . $conn->connect_error]);
    exit();
}

// Get the request method
$method = $_SERVER['REQUEST_METHOD'];

// Get request parameters
$requestUri = $_SERVER['REQUEST_URI'];
$uriParts = explode('/', $requestUri);
$paymentId = null;

// Extract payment ID if present in URL
foreach ($uriParts as $part) {
    if (is_numeric($part)) {
        $paymentId = $part;
        break;
    }
}

// Check for treatment_id parameter in GET request
$treatmentId = isset($_GET['treatment_id']) ? $_GET['treatment_id'] : null;

// Handle different request methods
switch ($method) {
    case 'GET':
        if ($paymentId) {
            // Get specific payment by payment ID
            getPaymentById($conn, $paymentId);
        } else if ($treatmentId) {
            // Get payment by treatment ID
            getPaymentByTreatmentId($conn, $treatmentId);
        } else {
            // Get all payments or filter by search
            $search = isset($_GET['search']) ? $_GET['search'] : '';
            getAllPayments($conn, $search);
        }
        break;
        
    case 'POST':
        // Add new payment
        addPayment($conn);
        break;
        
    case 'PUT':
        // Update payment
        if ($paymentId) {
            updatePayment($conn, $paymentId);
        } else {
            echo json_encode(["success" => false, "message" => "Payment ID is required for updates"]);
        }
        break;
        
    case 'DELETE':
        // Delete payment
        if ($paymentId) {
            deletePayment($conn, $paymentId);
        } else {
            echo json_encode(["success" => false, "message" => "Payment ID is required for deletion"]);
        }
        break;
        
    default:
        echo json_encode(["success" => false, "message" => "Invalid request method"]);
        break;
}

// Close the connection
$conn->close();

/**
 * Get all payments with optional filtering
 */
function getAllPayments($conn, $search = '') {
    $sql = "SELECT p.*, a.pet_id, a.pet_name, a.pet_owner_name, a.vet_assigned, a.service, a.appointment_date, a.appointment_time, a.reason_for_visit, a.status as appointment_status, a.notes as appointment_notes FROM payments p LEFT JOIN appointments a ON p.appointment_id = a.appointment_id WHERE 1=1";
    $params = [];
    $types = "";
    if (!empty($search)) {
        $sql .= " AND (a.pet_name LIKE ? OR a.pet_owner_name LIKE ? OR a.vet_assigned LIKE ? OR a.service LIKE ?)";
        $searchParam = "%$search%";
        $params[] = $searchParam;
        $params[] = $searchParam;
        $params[] = $searchParam;
        $params[] = $searchParam;
        $types .= "ssss";
    }
    $sql .= " ORDER BY p.payment_date DESC";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    if (!empty($params)) {
        $stmt->bind_param($types, ...$params);
    }
    $stmt->execute();
    $result = $stmt->get_result();
    $payments = [];
    while ($row = $result->fetch_assoc()) {
        $payments[] = $row;
    }
    echo json_encode(["success" => true, "payments" => $payments]);
    $stmt->close();
}

/**
 * Get payment by treatment ID
 */
function getPaymentByTreatmentId($conn, $treatmentId) {
    // Prepare query
    $sql = "SELECT * FROM payments WHERE treatment_id = ?";
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Bind parameter and execute
    $stmt->bind_param("i", $treatmentId);
    $stmt->execute();
    $result = $stmt->get_result();
    
    if ($result->num_rows > 0) {
        $payment = $result->fetch_assoc();
        echo json_encode(["success" => true, "payment" => $payment]);
    } else {
        echo json_encode(["success" => false, "message" => "Payment not found for this treatment"]);
    }
    
    $stmt->close();
}

/**
 * Get a specific payment by ID
 */
function getPaymentById($conn, $paymentId) {
    $sql = "SELECT p.*, a.pet_id, a.pet_name, a.pet_owner_name, a.vet_assigned, a.service, a.appointment_date, a.appointment_time, a.reason_for_visit, a.status as appointment_status, a.notes as appointment_notes FROM payments p LEFT JOIN appointments a ON p.appointment_id = a.appointment_id WHERE p.paymentID = ?";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    $stmt->bind_param("i", $paymentId);
    $stmt->execute();
    $result = $stmt->get_result();
    if ($result->num_rows > 0) {
        $payment = $result->fetch_assoc();
        echo json_encode(["success" => true, "payment" => $payment]);
    } else {
        echo json_encode(["success" => false, "message" => "Payment not found"]);
    }
    $stmt->close();
}

function parseServicesAndTotal($servicesString) {
    preg_match_all('/([^\(]+)\((\d+(\.\d+)?)\)/', $servicesString, $matches, PREG_SET_ORDER);
    $totalCost = 0;
    foreach ($matches as $match) {
        $totalCost += floatval($match[2]);
    }
    return $totalCost;
}

/**
 * Add a new payment
 */
function addPayment($conn) {
    $jsonData = file_get_contents('php://input');
    $paymentData = json_decode($jsonData, true);
    if (!$paymentData) {
        echo json_encode(["success" => false, "message" => "Invalid JSON data"]);
        exit();
    }
    $services = $paymentData['services'];
    $totalCost = parseServicesAndTotal($services);
    $amountPaid = floatval($paymentData['amount_paid']);
    if ($amountPaid < $totalCost) {
        echo json_encode([
            "success" => false,
            "message" => "Amount paid must be equal to or greater than the total cost."
        ]);
        exit();
    }
    $changeAmount = $amountPaid - $totalCost;
    $status = "Paid";
    // Check if payment already exists for this appointment
    $checkSql = "SELECT paymentID FROM payments WHERE appointment_id = ?";
    $checkStmt = $conn->prepare($checkSql);
    if (!$checkStmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare check query: " . $conn->error]);
        exit();
    }
    $checkStmt->bind_param("i", $paymentData['appointment_id']);
    $checkStmt->execute();
    $checkResult = $checkStmt->get_result();
    if ($checkResult->num_rows > 0) {
        $row = $checkResult->fetch_assoc();
        $paymentId = $row['paymentID'];
        $checkStmt->close();
        updatePayment($conn, $paymentId, $paymentData);
        return;
    }
    $checkStmt->close();
    $sql = "INSERT INTO payments (appointment_id, services, total_cost, amount_paid, change_amount, payment_date, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    $notes = !empty($paymentData['notes']) ? $paymentData['notes'] : '';
    $stmt->bind_param(
        "issddsss",
        $paymentData['appointment_id'],
        $services,
        $totalCost,
        $amountPaid,
        $changeAmount,
        $paymentData['payment_date'],
        $status,
        $notes
    );
    if ($stmt->execute()) {
        $paymentId = $conn->insert_id;
        echo json_encode([
            "success" => true,
            "message" => "Payment added successfully",
            "paymentId" => $paymentId
        ]);
    } else {
        echo json_encode([
            "success" => false,
            "message" => "Failed to add payment: " . $stmt->error
        ]);
    }
    $stmt->close();
}

/**
 * Update an existing payment
 */
function updatePayment($conn, $paymentId, $paymentData = null) {
    if ($paymentData === null) {
        $jsonData = file_get_contents('php://input');
        $paymentData = json_decode($jsonData, true);
        if (!$paymentData) {
            echo json_encode(["success" => false, "message" => "Invalid JSON data"]);
            exit();
        }
    }
    $services = $paymentData['services'];
    $totalCost = parseServicesAndTotal($services);
    $amountPaid = floatval($paymentData['amount_paid']);
    if ($amountPaid < $totalCost) {
        echo json_encode([
            "success" => false,
            "message" => "Amount paid must be equal to or greater than the total cost."
        ]);
        exit();
    }
    $changeAmount = $amountPaid - $totalCost;
    $status = "Paid";
    $sql = "UPDATE payments SET services = ?, total_cost = ?, amount_paid = ?, change_amount = ?, payment_date = ?, status = ?, notes = ? WHERE paymentID = ?";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    $notes = !empty($paymentData['notes']) ? $paymentData['notes'] : '';
    $stmt->bind_param(
        "sdddsssi",
        $services,
        $totalCost,
        $amountPaid,
        $changeAmount,
        $paymentData['payment_date'],
        $status,
        $notes,
        $paymentId
    );
    if ($stmt->execute()) {
        echo json_encode([
            "success" => true,
            "message" => "Payment updated successfully"
        ]);
    } else {
        echo json_encode([
            "success" => false,
            "message" => "Failed to update payment: " . $stmt->error
        ]);
    }
    $stmt->close();
}

/**
 * Delete a payment
 */
function deletePayment($conn, $paymentId) {
    // Prepare SQL statement
    $sql = "DELETE FROM payments WHERE paymentID = ?";
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Bind parameter
    $stmt->bind_param("i", $paymentId);
    
    // Execute the query
    if ($stmt->execute()) {
        echo json_encode([
            "success" => true, 
            "message" => "Payment deleted successfully"
        ]);
    } else {
        echo json_encode([
            "success" => false, 
            "message" => "Failed to delete payment: " . $stmt->error
        ]);
    }
    
    $stmt->close();
}
?>