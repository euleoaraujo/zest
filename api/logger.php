<?php
// Define fuso horário brasileiro para os registros de log
date_default_timezone_set('America/Sao_Paulo');

// Silencia exibição de avisos em HTML para nunca corromper as respostas JSON do React Native
ini_set('display_errors', '0');
error_reporting(E_ALL);

$GLOBALS['__api_start_time'] = microtime(true);
$GLOBALS['__api_sql_errors'] = [];

/**
 * Registra um erro de SQL / PDO para ser incluído no log desta requisição
 */
function logSqlError($message, $query = '', $params = []) {
    $GLOBALS['__api_sql_errors'][] = [
        'message' => $message,
        'query' => $query,
        'params' => $params,
        'time' => date('Y-m-d H:i:s')
    ];
}

/**
 * Mascara campos sensíveis (como senhas) no payload para segurança no log
 */
function sanitizePayloadForLog($data) {
    if (!is_array($data)) return $data;
    $clean = [];
    foreach ($data as $k => $v) {
        $lowerKey = strtolower($k);
        if (in_array($lowerKey, ['password', 'newpassword', 'confirmpassword', 'currentpassword', 'senha'])) {
            $len = is_string($v) ? strlen($v) : 0;
            $clean[$k] = "*** (tamanho: {$len} caracteres)";
        } elseif (is_array($v)) {
            $clean[$k] = sanitizePayloadForLog($v);
        } else {
            $clean[$k] = $v;
        }
    }
    return $clean;
}

/**
 * Função de shutdown que grava os logs de TODAS as requisições e respostas
 */
register_shutdown_function(function() {
    $endTime = microtime(true);
    $durationMs = round(($endTime - ($GLOBALS['__api_start_time'] ?? $endTime)) * 1000, 1);

    // Obtém o output gerado nesta requisição
    $output = ob_get_contents();
    
    // IP do cliente
    $ip = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
    if (strpos($ip, ',') !== false) {
        $ip = trim(explode(',', $ip)[0]);
    }

    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $uri = $_SERVER['REQUEST_URI'] ?? '';
    $statusCode = http_response_code() ?: 200;

    // Obtém o payload de entrada
    $rawInput = file_get_contents('php://input');
    $parsedInput = json_decode($rawInput, true);
    if ($parsedInput === null && !empty($_POST)) {
        $parsedInput = $_POST;
    }

    $sanitizedInput = sanitizePayloadForLog($parsedInput ?? $rawInput);
    $inputStr = is_array($sanitizedInput) ? json_encode($sanitizedInput, JSON_UNESCAPED_UNICODE) : (string)$sanitizedInput;
    if (empty($inputStr) || $inputStr === '""') {
        $inputStr = !empty($_GET) ? json_encode($_GET, JSON_UNESCAPED_UNICODE) : '[vazio]';
    }

    // Formata o output para o log
    $outputTrimmed = trim((string)$output);
    if (strlen($outputTrimmed) > 2000) {
        $outputForLog = substr($outputTrimmed, 0, 2000) . '... [truncado, total ' . strlen($outputTrimmed) . ' bytes]';
    } else {
        $outputForLog = $outputTrimmed ?: '[sem corpo de resposta]';
    }

    // Verifica erros de SQL ou PHP fatais
    $lastError = error_get_last();
    $sqlErrors = $GLOBALS['__api_sql_errors'] ?? [];

    $statusEmoji = ($statusCode >= 200 && $statusCode < 400 && empty($sqlErrors)) ? '✅' : '❌';
    $timestamp = date('Y-m-d H:i:s');

    $logEntry = "--------------------------------------------------------------------------------\n";
    $logEntry .= "{$statusEmoji} [{$timestamp}] IP: {$ip} | {$method} {$uri} | Status: {$statusCode} ({$durationMs}ms)\n";
    $logEntry .= "📥 INPUT:  {$inputStr}\n";
    $logEntry .= "📤 OUTPUT: {$outputForLog}\n";

    if (!empty($sqlErrors)) {
        $logEntry .= "⚠️ ERROS SQL DETECTADOS:\n";
        foreach ($sqlErrors as $err) {
            $logEntry .= "   - " . json_encode($err, JSON_UNESCAPED_UNICODE) . "\n";
        }
    }

    if ($lastError && in_array($lastError['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR])) {
        $logEntry .= "🚨 ERRO FATAL PHP: {$lastError['message']} no arquivo {$lastError['file']} (linha {$lastError['line']})\n";
    }

    $logEntry .= "--------------------------------------------------------------------------------\n\n";

    // Caminho do arquivo de log
    $logFile = __DIR__ . '/api.log';

    // Rotação se exceder 5MB
    if (file_exists($logFile) && filesize($logFile) > 5 * 1024 * 1024) {
        @rename($logFile, __DIR__ . '/api_' . date('Ymd_His') . '.log');
    }

    @file_put_contents($logFile, $logEntry, FILE_APPEND | LOCK_EX);
});

// Inicia buffer de saída para capturar a resposta
ob_start();
