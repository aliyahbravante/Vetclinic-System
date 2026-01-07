<?php
// dashboard_api.php - Dashboard data API - HOSTED VERSION
error_reporting(E_ALL);
ini_set('display_errors', 1);
ini_set('log_errors', 1);
ini_set('memory_limit', '256M');
ini_set('max_execution_time', 300);

ob_start();

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// HOSTED DATABASE CREDENTIALS - Same as appointment_api.php
$host = "localhost";
$username = "u572625467_Animalandia_2";
$password = "AnimalandiaCapstone2";
$database = "u572625467_animalandia";

function sendResponse($success, $message, $data = null) {
    if (ob_get_level()) {
        ob_clean();
    }
    
    $response = [
        "success" => $success,
        "message" => $message,
        "timestamp" => date('Y-m-d H:i:s')
    ];
    
    if ($data !== null) {
        $response = array_merge($response, $data);
    }
    
    http_response_code($success ? 200 : 400);
    echo json_encode($response, JSON_UNESCAPED_UNICODE);
    exit();
}

function logError($message, $context = null) {
    $logMessage = date('[Y-m-d H:i:s] ') . $message;
    if ($context) {
        $logMessage .= ' - Context: ' . json_encode($context);
    }
    error_log($logMessage);
}

function createConnection() {
    global $host, $username, $password, $database;
    
    try {
        $conn = new mysqli($host, $username, $password);
        
        if ($conn->connect_error) {
            throw new Exception("Connection failed: " . $conn->connect_error);
        }
        
        if (!$conn->set_charset("utf8mb4")) {
            throw new Exception("Error setting charset: " . $conn->error);
        }
        
        $safeQueries = [
            "SET SESSION wait_timeout = 3600",
            "SET SESSION interactive_timeout = 3600",
            "SET SESSION sql_mode = ''",
            "SET SESSION time_zone = '+00:00'"
        ];
        
        foreach ($safeQueries as $query) {
            $result = $conn->query($query);
            if (!$result) {
                logError("Warning: Failed to set session variable", $query . " - " . $conn->error);
            }
        }
        
        if (!$conn->select_db($database)) {
            throw new Exception("Error selecting database: " . $conn->error);
        }
        
        logError("Dashboard API connection successful");
        return $conn;
        
    } catch (Exception $e) {
        logError("Connection failed", ["error" => $e->getMessage()]);
        throw new Exception("Database connection failed: " . $e->getMessage());
    }
}

// Test connection endpoint
if (isset($_GET['test'])) {
    try {
        $conn = createConnection();
        
        $result = $conn->query("SELECT DATABASE() as db_name");
        if (!$result) {
            throw new Exception("Test query failed: " . $conn->error);
        }
        $dbInfo = $result->fetch_assoc();
        
        $conn->close();
        
        sendResponse(true, "Dashboard API test successful", [
            "database" => $dbInfo['db_name'],
            "php_version" => phpversion()
        ]);
    } catch (Exception $e) {
        sendResponse(false, "Dashboard API test failed: " . $e->getMessage());
    }
}

// Get dashboard statistics endpoint
if (isset($_GET['stats'])) {
    $conn = null;
    try {
        $conn = createConnection();
        
        $petCountQuery = "SELECT COUNT(*) as count FROM pets";
        $petResult = $conn->query($petCountQuery);
        $petCount = $petResult ? $petResult->fetch_assoc()['count'] : 0;
        
        $appointmentCountQuery = "SELECT COUNT(*) as count FROM appointments";
        $appointmentResult = $conn->query($appointmentCountQuery);
        $appointmentCount = $appointmentResult ? $appointmentResult->fetch_assoc()['count'] : 0;
        
        $statusCountQuery = "
            SELECT 
                status,
                COUNT(*) as count 
            FROM appointments 
            GROUP BY status
        ";
        $statusResult = $conn->query($statusCountQuery);
        $statusCounts = [];
        if ($statusResult) {
            while ($row = $statusResult->fetch_assoc()) {
                $statusCounts[$row['status']] = (int)$row['count'];
            }
        }
        
        $recentQuery = "
            SELECT COUNT(*) as count 
            FROM appointments 
            WHERE appointment_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
        ";
        $recentResult = $conn->query($recentQuery);
        $recentCount = $recentResult ? $recentResult->fetch_assoc()['count'] : 0;
        
        $conn->close();
        
        sendResponse(true, "Dashboard statistics retrieved successfully", [
            "stats" => [
                "total_pets" => (int)$petCount,
                "total_appointments" => (int)$appointmentCount,
                "recent_appointments" => (int)$recentCount,
                "appointment_status_counts" => $statusCounts
            ]
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET stats error", $e->getMessage());
        sendResponse(false, "Failed to retrieve dashboard statistics: " . $e->getMessage());
    }
}

// Get appointments for specific date or filter - WITH PET_ID AND VET INFO
if (isset($_GET['appointments'])) {
    $conn = null;
    try {
        $conn = createConnection();
        
        $whereClause = "";
        $params = [];
        $types = "";
        
        if (isset($_GET['date'])) {
            $date = $_GET['date'];
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
                sendResponse(false, "Invalid date format. Use YYYY-MM-DD");
            }
            $whereClause = "WHERE a.appointment_date = ?";
            $params[] = $date;
            $types = "s";
        } elseif (isset($_GET['today'])) {
            $whereClause = "WHERE a.appointment_date = CURDATE()";
        } elseif (isset($_GET['upcoming'])) {
            $whereClause = "WHERE a.appointment_date > CURDATE()";
        } elseif (isset($_GET['last_month'])) {
            $whereClause = "WHERE a.appointment_date >= DATE_SUB(CURDATE(), INTERVAL 1 MONTH) AND a.appointment_date < CURDATE()";
        } elseif (isset($_GET['last_year'])) {
            $whereClause = "WHERE a.appointment_date >= DATE_SUB(CURDATE(), INTERVAL 1 YEAR) AND a.appointment_date < CURDATE()";
        } else {
            sendResponse(false, "Please specify a filter: date, today, upcoming, last_month, or last_year");
        }
        
        // INCLUDES pet_id and vet_assigned information
        $sql = "
            SELECT 
                a.appointment_id,
                a.pet_id,
                a.pet_owner_id,
                a.appointment_date,
                a.appointment_time,
                a.total_price,
                a.total_duration,
                a.notes,
                a.status,
                a.created_at,
                a.updated_at,
                CONCAT(po.first_name, ' ', po.last_name) as pet_owner_name,
                p.pet_name,
                p.species,
                GROUP_CONCAT(DISTINCT COALESCE(aps.service_name, s.name) SEPARATOR ', ') as services,
                GROUP_CONCAT(DISTINCT CONCAT(cs.first_name, ' ', cs.last_name) SEPARATOR ', ') as vet_names
            FROM appointments a
            JOIN pet_owners po ON a.pet_owner_id = po.owner_id
            JOIN pets p ON a.pet_id = p.pet_id
            LEFT JOIN appointment_services aps ON a.appointment_id = aps.appointment_id
            LEFT JOIN services s ON aps.service_id = s.service_id
            LEFT JOIN clinic_staff_info cs ON s.vet_assigned_id = cs.staff_id
            $whereClause
            GROUP BY a.appointment_id
            ORDER BY a.appointment_date ASC, a.appointment_time ASC
        ";
        
        if (!empty($params)) {
            $stmt = $conn->prepare($sql);
            $stmt->bind_param($types, ...$params);
            $stmt->execute();
            $result = $stmt->get_result();
        } else {
            $result = $conn->query($sql);
        }
        
        if (!$result) {
            throw new Exception("Query failed: " . $conn->error);
        }
        
        $appointments = [];
        while ($row = $result->fetch_assoc()) {
            $appointments[] = [
                'appointment_id' => (int)$row['appointment_id'],
                'pet_id' => (int)$row['pet_id'],
                'pet_owner_id' => (int)$row['pet_owner_id'],
                'pet_name' => $row['pet_name'],
                'pet_owner_name' => $row['pet_owner_name'],
                'species' => $row['species'],
                'service' => $row['services'] ?: 'No services',
                'services' => $row['services'] ?: 'No services',
                'vet_assigned' => $row['vet_names'] ?: 'Not Assigned',
                'appointment_date' => $row['appointment_date'],
                'appointment_time' => $row['appointment_time'],
                'notes' => $row['notes'],
                'status' => $row['status'],
                'total_price' => (float)$row['total_price'],
                'total_duration' => (int)$row['total_duration'],
                'created_at' => $row['created_at'],
                'updated_at' => $row['updated_at'],
                'petName' => $row['pet_name'],
                'petOwnerName' => $row['pet_owner_name'],
                'vetAssigned' => $row['vet_names'] ?: 'Not Assigned',
                'appointmentDate' => $row['appointment_date'],
                'appointmentTime' => $row['appointment_time']
            ];
        }
        
        if (!empty($params)) {
            $stmt->close();
        }
        $conn->close();
        
        $message = "Appointments retrieved successfully";
        if (isset($_GET['today'])) {
            $message = "Today's appointments retrieved successfully";
        } elseif (isset($_GET['upcoming'])) {
            $message = "Upcoming appointments retrieved successfully";
        } elseif (isset($_GET['last_month'])) {
            $message = "Last month's appointments retrieved successfully";
        } elseif (isset($_GET['last_year'])) {
            $message = "Last year's appointments retrieved successfully";
        } elseif (isset($_GET['date'])) {
            $message = "Appointments for date retrieved successfully";
        }
        
        sendResponse(true, $message, [
            "appointments" => $appointments,
            "count" => count($appointments)
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET appointments error", $e->getMessage());
        sendResponse(false, "Failed to retrieve appointments: " . $e->getMessage());
    }
}

// Get service statistics by category
if (isset($_GET['services'])) {
    $conn = null;
    try {
        $conn = createConnection();
        
        $category = isset($_GET['category']) ? $_GET['category'] : 'Services Offered';
        
        $validCategories = ['Services Offered', 'Laboratory Services'];
        if (!in_array($category, $validCategories)) {
            sendResponse(false, "Invalid category. Must be 'Services Offered' or 'Laboratory Services'");
        }
        
        $sql = "
            SELECT 
                s.name,
                s.service_id,
                COUNT(aps.appointment_service_id) as count
            FROM services s
            LEFT JOIN appointment_services aps ON s.service_id = aps.service_id
            WHERE s.type = ? AND s.status = 'Available'
            GROUP BY s.service_id, s.name
            ORDER BY s.name ASC
        ";
        
        $stmt = $conn->prepare($sql);
        $stmt->bind_param("s", $category);
        $stmt->execute();
        $result = $stmt->get_result();
        
        if (!$result) {
            throw new Exception("Query failed: " . $conn->error);
        }
        
        $services = [];
        while ($row = $result->fetch_assoc()) {
            $services[] = [
                'id' => (int)$row['service_id'],
                'name' => $row['name'],
                'count' => (int)$row['count']
            ];
        }
        
        $stmt->close();
        $conn->close();
        
        sendResponse(true, "Service statistics retrieved successfully", [
            "services" => $services,
            "category" => $category,
            "count" => count($services)
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET services error", $e->getMessage());
        sendResponse(false, "Failed to retrieve service statistics: " . $e->getMessage());
    }
}

// Get holidays for a specific date
if (isset($_GET['holidays'])) {
    try {
        $date = isset($_GET['date']) ? $_GET['date'] : date('Y-m-d');
        
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            sendResponse(false, "Invalid date format. Use YYYY-MM-DD");
        }
        
        $holidays = getHolidaysForDate($date);
        
        sendResponse(true, "Holidays retrieved successfully", [
            "holidays" => $holidays,
            "date" => $date,
            "count" => count($holidays)
        ]);
        
    } catch (Exception $e) {
        logError("GET holidays error", $e->getMessage());
        sendResponse(false, "Failed to retrieve holidays: " . $e->getMessage());
    }
}

// Get monthly calendar data (appointments and holidays for the entire month)
if (isset($_GET['calendar'])) {
    $conn = null;
    try {
        $conn = createConnection();
        
        $year = isset($_GET['year']) ? intval($_GET['year']) : date('Y');
        $month = isset($_GET['month']) ? intval($_GET['month']) : date('m');
        
        if ($year < 1900 || $year > 2100 || $month < 1 || $month > 12) {
            sendResponse(false, "Invalid year or month");
        }
        
        $appointmentQuery = "
            SELECT 
                DAY(appointment_date) as day,
                COUNT(*) as appointment_count,
                GROUP_CONCAT(DISTINCT CONCAT(p.pet_name, ' (', a.appointment_time, ')') SEPARATOR '; ') as appointments_preview
            FROM appointments a
            JOIN pets p ON a.pet_id = p.pet_id
            WHERE YEAR(appointment_date) = ? AND MONTH(appointment_date) = ?
            GROUP BY appointment_date
            ORDER BY appointment_date
        ";
        
        $stmt = $conn->prepare($appointmentQuery);
        $stmt->bind_param("ii", $year, $month);
        $stmt->execute();
        $appointmentResult = $stmt->get_result();
        
        $appointmentDays = [];
        while ($row = $appointmentResult->fetch_assoc()) {
            $appointmentDays[(int)$row['day']] = [
                'count' => (int)$row['appointment_count'],
                'preview' => $row['appointments_preview']
            ];
        }
        $stmt->close();
        
        $daysInMonth = cal_days_in_month(CAL_GREGORIAN, $month, $year);
        $holidayDays = [];
        
        for ($day = 1; $day <= $daysInMonth; $day++) {
            $dateString = sprintf('%04d-%02d-%02d', $year, $month, $day);
            $holidays = getHolidaysForDate($dateString);
            
            if (!empty($holidays)) {
                $holidayDays[$day] = [
                    'holidays' => $holidays,
                    'count' => count($holidays)
                ];
            }
        }
        
        $conn->close();
        
        sendResponse(true, "Calendar data retrieved successfully", [
            "calendar_data" => [
                "year" => $year,
                "month" => $month,
                "appointment_days" => $appointmentDays,
                "holiday_days" => $holidayDays
            ]
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET calendar error", $e->getMessage());
        sendResponse(false, "Failed to retrieve calendar data: " . $e->getMessage());
    }
}

// Function to get holidays for a specific date
function getHolidaysForDate($dateString) {
    $date = new DateTime($dateString);
    $year = $date->format('Y');
    $month = (int)$date->format('m');
    $day = (int)$date->format('d');
    
    $holidays = [];
    
    $fixedHolidays = [
        '01-01' => 'New Year\'s Day',
        '02-14' => 'Valentine\'s Day',
        '04-09' => 'Araw ng Kagitingan (Day of Valor)',
        '05-01' => 'Labor Day',
        '06-12' => 'Independence Day',
        '08-21' => 'Ninoy Aquino Day',
        '08-30' => 'National Heroes Day',
        '11-01' => 'All Saints\' Day',
        '11-02' => 'All Souls\' Day',
        '11-30' => 'Bonifacio Day',
        '12-24' => 'Christmas Eve',
        '12-25' => 'Christmas Day',
        '12-30' => 'Rizal Day',
        '12-31' => 'New Year\'s Eve'
    ];
    
    $monthDay = $date->format('m-d');
    if (isset($fixedHolidays[$monthDay])) {
        $holidays[] = [
            'name' => $fixedHolidays[$monthDay],
            'type' => 'holiday',
            'note' => 'National Holiday - Clinic may have modified hours'
        ];
    }
    
    $easterDate = new DateTime();
    $easterDate->setTimestamp(easter_date($year));
    
    $maundyThursday = clone $easterDate;
    $maundyThursday->modify('-3 days');
    if ($date->format('Y-m-d') === $maundyThursday->format('Y-m-d')) {
        $holidays[] = [
            'name' => 'Maundy Thursday',
            'type' => 'holiday',
            'note' => 'National Holiday - Clinic may have modified hours'
        ];
    }
    
    $goodFriday = clone $easterDate;
    $goodFriday->modify('-2 days');
    if ($date->format('Y-m-d') === $goodFriday->format('Y-m-d')) {
        $holidays[] = [
            'name' => 'Good Friday',
            'type' => 'holiday',
            'note' => 'National Holiday - Clinic may have modified hours'
        ];
    }
    
    $blackSaturday = clone $easterDate;
    $blackSaturday->modify('-1 day');
    if ($date->format('Y-m-d') === $blackSaturday->format('Y-m-d')) {
        $holidays[] = [
            'name' => 'Black Saturday',
            'type' => 'holiday',
            'note' => 'National Holiday - Clinic may have modified hours'
        ];
    }
    
    if ($date->format('Y-m-d') === $easterDate->format('Y-m-d')) {
        $holidays[] = [
            'name' => 'Easter Sunday',
            'type' => 'holiday',
            'note' => 'National Holiday - Clinic may have modified hours'
        ];
    }
    
    return $holidays;
}

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET' && !isset($_GET['stats']) && !isset($_GET['appointments']) && !isset($_GET['services']) && !isset($_GET['holidays']) && !isset($_GET['calendar']) && !isset($_GET['test'])) {
    sendResponse(false, "Please specify an endpoint: ?stats, ?appointments, ?services, ?holidays, or ?calendar");
}

if ($method !== 'GET') {
    sendResponse(false, "Only GET method is allowed for dashboard API");
}

sendResponse(false, "Invalid endpoint specified");
?>