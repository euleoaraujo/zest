<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: text/html; charset=UTF-8");

$logFile = __DIR__ . '/api.log';
$action = $_GET['action'] ?? '';

if ($action === 'clear') {
    @file_put_contents($logFile, "=== LOG REINICIADO EM " . date('Y-m-d H:i:s') . " ===\n\n");
    header("Location: logs.php");
    exit;
}

if ($action === 'raw') {
    header("Content-Type: text/plain; charset=UTF-8");
    if (file_exists($logFile)) {
        readfile($logFile);
    } else {
        echo "Nenhum log registrado ainda.";
    }
    exit;
}

$content = file_exists($logFile) ? file_get_contents($logFile) : 'Nenhum log registrado ainda.';
$lines = explode("\n", $content);
$totalLines = count($lines);
$recentLines = array_slice($lines, max(0, $totalLines - 500));
$recentContent = implode("\n", $recentLines);
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Logs da API - Zest Financial</title>
  <style>
    body {
      background: #0D0F12;
      color: #E2E8F0;
      font-family: 'Consolas', 'Courier New', monospace;
      padding: 20px;
      margin: 0;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 15px;
      border-bottom: 1px solid #1E293B;
      margin-bottom: 20px;
    }
    h1 {
      font-size: 20px;
      margin: 0;
      color: #38BDF8;
    }
    .actions a {
      background: #1E293B;
      color: #F8FAFC;
      text-decoration: none;
      padding: 8px 14px;
      border-radius: 6px;
      font-size: 13px;
      margin-left: 8px;
    }
    .actions a:hover {
      background: #334155;
    }
    .btn-clear {
      background: #7F1D1D !important;
    }
    .btn-clear:hover {
      background: #991B1B !important;
    }
    pre {
      background: #080A0C;
      border: 1px solid #1E293B;
      border-radius: 8px;
      padding: 16px;
      font-size: 13px;
      line-height: 1.5;
      overflow-x: auto;
      white-space: pre-wrap;
      word-wrap: break-word;
    }
  </style>
</head>
<body>
  <header>
    <h1>📜 Logs da API Zest (MySQL & Respostas HTTP)</h1>
    <div class="actions">
      <a href="logs.php">🔄 Atualizar</a>
      <a href="logs.php?action=raw" target="_blank">📄 Texto Puro</a>
      <a href="logs.php?action=clear" class="btn-clear" onclick="return confirm('Deseja limpar os logs?')">🗑️ Limpar Logs</a>
    </div>
  </header>
  <pre><?php echo htmlspecialchars($recentContent); ?></pre>
</body>
</html>
