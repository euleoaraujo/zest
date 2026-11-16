<?php
require_once __DIR__ . '/logger.php';

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, expo-platform, ngrok-skip-browser-warning, bypass-tunnel-reminder");
header("Content-Type: application/json; charset=UTF-8");

if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

$dbname = 'zest';
$username = 'root';
$password = '';

// Tenta conectar via 127.0.0.1 (evita overhead de resolução DNS) e fallback para localhost
$pdo = null;
$hosts = ['127.0.0.1', 'localhost'];
$lastException = null;

foreach ($hosts as $host) {
    try {
        $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $username, $password, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        break;
    } catch (PDOException $e) {
        $lastException = $e;
    }
}

if (!$pdo) {
    $errMsg = $lastException ? $lastException->getMessage() : 'Desconhecido';
    if (function_exists('logSqlError')) {
        logSqlError("Falha na conexão PDO com o MySQL: " . $errMsg);
    }
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "message" => "Erro de conexão MySQL: " . $errMsg
    ]);
    exit;
}
