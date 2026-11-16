# Guia de Configuração de IPs e Conexão de Rede (Zest / Mobile)

Este documento registra tudo o que é necessário para o aplicativo se comunicar perfeitamente com o servidor de desenvolvimento (**XAMPP - Apache e MySQL**) ao mudar de rede Wi-Fi, usar emuladores ou rodar em aparelhos físicos.

---

## 1. Arquitetura da Conexão

```
[Dispositivo Mobile / Emulador]
              │
              ▼ (Requisições HTTP REST via Wi-Fi ou Bridge)
   http://<IP_DA_MAQUINA>/estacio-android/api/
              │
              ▼
    [Apache (Porta 80) no XAMPP]
              │
              ▼ (Execução local dos scripts PHP)
       [api/auth.php & api/expenses.php]
              │
              ▼ (PDO MySQL local via 127.0.0.1 / localhost)
    [MySQL (Porta 3306) no XAMPP]
```

---

## 2. Sistema de Auto-Recuperação e Multi-IPs Resiliente

O arquivo [`src/services/api.ts`](./src/services/api.ts) possui um mecanismo inteligente de fallback e lista de candidatos a hosts:

1. **Host Dinâmico do Metro:** Tenta obter o IP do servidor diretamente de `NativeModules.SourceCode?.scriptURL`.
2. **IP Fixo da Máquina (`LOCAL_SERVER_IP`):** IP atual do computador na rede local Wi-Fi.
3. **Loopback do Emulador Android (`10.0.2.2`):** Rota padrão do emulador Android Studio para o localhost da máquina hospedeira.
4. **Localhost (`127.0.0.1` / `localhost`):** Para simuladores iOS ou execução Web.

Se uma chamada de rede falhar no host padrão, o app testa automaticamente os outros candidatos e fixa aquele que responder com sucesso, evitando erros de queda de conexão.

---

## 3. Passo a Passo: Quando Trocar de Rede Wi-Fi

Sempre que você mudar de rede Wi-Fi (ex: da faculdade para casa), o IP local da sua máquina pode mudar. Para atualizar:

### Passo 1: Descobrir o novo IP da sua máquina
Abra o PowerShell ou Terminal e execute:
```powershell
Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" } | Select-Object IPAddress, InterfaceAlias
```
*(ou simplesmente execute `ipconfig` e veja o "Endereço IPv4" do adaptador Wi-Fi).*

### Passo 2: Alterar no código do aplicativo
Abra o arquivo [`src/services/api.ts`](./src/services/api.ts) e atualize a constante no topo:
```typescript
export const LOCAL_SERVER_IP = 'SEU_NOVO_IP_AQUI'; // Ex: '172.16.5.91' ou '192.168.1.100'
```

### Passo 3: Reiniciar o Expo Metro Bundler
No terminal do projeto:
```bash
npx expo start -c
```
*(O parâmetro `-c` limpa o cache de bundling para garantir que o novo IP seja recarregado no dispositivo).*

---

## 4. Teste Rápido de Conectividade

Antes de abrir o app, você pode testar se o Apache e a API estão acessíveis abrindo no navegador do celular (ou via PowerShell):

```powershell
Invoke-RestMethod -Uri "http://SEU_IP/estacio-android/api/auth.php?action=check_session"
```
Resposta esperada:
```json
{"success":true,"authenticated":...}
```

---

## 5. Cuidados com Firewall e Redes

1. **Firewall do Windows:**
   - O Apache do XAMPP precisa ter permissão de entrada na porta 80.
   - Para verificar no PowerShell:
     ```powershell
     Get-NetFirewallRule -DisplayName "*Apache*" | Select-Object DisplayName, Enabled, Direction, Action
     ```
2. **Redes com Isolamento de Clientes (AP Isolation):**
   - Algumas redes Wi-Fi públicas ou de universidades impedem que dois dispositivos conectados no mesmo Wi-Fi conversem entre si.
   - Se o seu celular não conseguir pingar o IP do computador mesmo no mesmo Wi-Fi, inicie o Expo em modo túnel:
     ```bash
     npx expo start --tunnel
     ```

---

## 6. Sincronização Automática com o Banco de Dados

- As despesas criadas no app são salvas no **MySQL remoto** (`apiAddExpense`) e espelhadas no **SQLite local** (`insertExpense`).
- Ao abrir o app ou puxar para atualizar (pull-to-refresh), o app consulta `apiFetchExpenses(userId)` no MySQL e atualiza o SQLite local com `syncRemoteExpensesToLocal`, garantindo que múltiplos aparelhos vejam os dados sempre sincronizados.
