<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

$file = __DIR__ . '/requests.json';

// Ensure file exists
if (!file_exists($file)) {
    file_put_contents($file, json_encode([]));
}

function readRequests($file) {
    $content = file_get_contents($file);
    $data = json_decode($content, true);
    return is_array($data) ? $data : [];
}

function writeRequests($file, $data) {
    file_put_contents($file, json_encode($data, JSON_PRETTY_PRINT));
}

$method = $_SERVER['REQUEST_METHOD'];

// GET /requests.php — return all requests
if ($method === 'GET') {
    $action = $_GET['action'] ?? 'list';

    if ($action === 'list') {
        echo json_encode(readRequests($file));
        exit();
    }

    if ($action === 'clear') {
        writeRequests($file, []);
        echo json_encode(['success' => true]);
        exit();
    }
}

// POST /requests.php — add or update a request
if ($method === 'POST') {
    $body = json_decode(file_get_contents('php://input'), true);
    if (!$body) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid JSON body']);
        exit();
    }

    $action = $body['action'] ?? '';
    $requests = readRequests($file);

    // Add a new join request
    if ($action === 'add') {
        $request = $body['request'] ?? null;
        if (!$request || empty($request['id'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Missing request data']);
            exit();
        }
        // Avoid duplicates
        foreach ($requests as $r) {
            if ($r['id'] === $request['id']) {
                echo json_encode(['success' => true, 'duplicate' => true]);
                exit();
            }
        }
        $requests[] = $request;
        writeRequests($file, $requests);
        echo json_encode(['success' => true]);
        exit();
    }

    // Update status (approve or deny)
    if ($action === 'update') {
        $id     = $body['id']     ?? '';
        $status = $body['status'] ?? '';
        if (!$id || !in_array($status, ['approved', 'denied'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Missing id or invalid status']);
            exit();
        }
        $found = false;
        foreach ($requests as &$r) {
            if ($r['id'] === $id) {
                $r['status'] = $status;
                $found = true;
                break;
            }
        }
        unset($r);
        if ($found) {
            writeRequests($file, $requests);
            echo json_encode(['success' => true]);
        } else {
            http_response_code(404);
            echo json_encode(['error' => 'Request not found']);
        }
        exit();
    }

    // Clear all requests
    if ($action === 'clear') {
        writeRequests($file, []);
        echo json_encode(['success' => true]);
        exit();
    }

    http_response_code(400);
    echo json_encode(['error' => 'Unknown action']);
    exit();
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
