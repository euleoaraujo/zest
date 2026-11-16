import Constants from 'expo-constants';
import { NativeModules, Platform } from 'react-native';
import { Category, ExpenseWithCategory, User } from '../types';

/**
 * IP local da máquina (host) na rede Wi-Fi onde o XAMPP / Apache / MySQL estão rodando.
 * Atualizado para a interface Wi-Fi atual: 192.168.10.9
 */
export const LOCAL_SERVER_IP = '192.168.10.9';

const API_PATH = '/estacio-android/api';
const PROBE_TIMEOUT_MS = 6000;
const DEFAULT_TIMEOUT_MS = 9000;
const OFFLINE_COOLDOWN_MS = 5000;

interface ParsedHostInfo {
  hostname: string;
  isTunnel: boolean;
  tunnelOrigin?: string;
  lanHost?: string;
}

function parseHostInfo(raw: string | null | undefined): ParsedHostInfo | null {
  if (!raw || typeof raw !== 'string') return null;

  let cleaned = raw.trim();
  // Remove qualquer esquema (exp://, exps://, http://, https://)
  cleaned = cleaned.replace(/^[a-z0-9_-]+:\/\//i, '');
  // Isola host:porta (remove caminhos, parâmetros e fragmentos)
  cleaned = cleaned.split('/')[0].split('?')[0].split('#')[0].trim();

  if (!cleaned) return null;

  const [hostname] = cleaned.split(':');
  if (!hostname) return null;

  const isTunnel =
    hostname.includes('exp.direct') ||
    hostname.includes('ngrok') ||
    hostname.includes('trycloudflare') ||
    hostname.includes('loca.lt');

  if (isTunnel) {
    // Túneis expostos publicamente (ngrok, exp.direct, cloudflare) SEMPRE utilizam HTTPS no cliente móvel.
    // Especialmente no iOS onde o App Transport Security (ATS) proíbe HTTP puro em domínios externos.
    // O Expo insere ':80' no hostUri do túnel, mas portas externas HTTPS usam 443 padrão (sem porta explícita).
    return {
      hostname,
      isTunnel: true,
      tunnelOrigin: `https://${hostname}`,
    };
  }

  return {
    hostname,
    isTunnel: false,
    lanHost: hostname,
  };
}

/**
 * Retorna as URLs base candidatas em ordem de prioridade:
 * 1. Se estiver rodando via --tunnel, a origem do túnel via HTTPS é a prioridade ABSOLUTA
 * 2. IP detectado dinamicamente do host (Apache porta 80 direta)
 * 3. IP estático configurado no arquivo (Apache porta 80 direta)
 * 4. Metro LAN proxy na porta 8081 (caso a porta 80 do Apache esteja bloqueada no firewall)
 * 5. Fallbacks de emulador Android (10.0.2.2) e localhost
 */
export const getCandidateBaseUrls = (): string[] => {
  const urls: string[] = [];
  const addUrl = (url: string) => {
    if (url && !urls.includes(url)) {
      urls.push(url);
    }
  };

  const sources: (string | null | undefined)[] = [
    Constants.expoConfig?.hostUri,
    (Constants as any)?.manifest2?.extra?.expoGo?.debuggerHost,
    (Constants as any)?.manifest?.debuggerHost,
    Constants.experienceUrl,
    Constants.linkingUri,
    NativeModules.SourceCode?.scriptURL,
  ];

  let detectedTunnelOrigin: string | null = null;
  let detectedLanHost: string | null = null;

  for (const src of sources) {
    const parsed = parseHostInfo(src);
    if (!parsed) continue;

    if (parsed.isTunnel && parsed.tunnelOrigin) {
      if (!detectedTunnelOrigin) {
        detectedTunnelOrigin = parsed.tunnelOrigin;
      }
    } else if (!parsed.isTunnel && parsed.lanHost) {
      if (
        !detectedLanHost &&
        parsed.lanHost !== 'localhost' &&
        parsed.lanHost !== '127.0.0.1'
      ) {
        detectedLanHost = parsed.lanHost;
      }
    }
  }

  // 1. PRIORIDADE MÁXIMA PARA TÚNEL (--tunnel)
  // Se o app foi aberto através do túnel do Expo (ngrok / exp.direct), o celular DEVE
  // acessar o servidor por essa rota HTTPS proxiada pelo metro.config.js
  if (detectedTunnelOrigin) {
    addUrl(`${detectedTunnelOrigin}${API_PATH}`);
    // Se tiver o prefixo 'packager.', adiciona também a variante raiz do domínio
    if (detectedTunnelOrigin.includes('packager.')) {
      addUrl(`${detectedTunnelOrigin.replace('packager.', '')}${API_PATH}`);
    }
  }

  // 2. IP detectado dinamicamente do computador na rede local Wi-Fi (Apache porta 80)
  if (detectedLanHost) {
    addUrl(`http://${detectedLanHost}${API_PATH}`);
  }

  // 3. IP fixo da máquina na rede Wi-Fi (Apache porta 80)
  if (LOCAL_SERVER_IP) {
    addUrl(`http://${LOCAL_SERVER_IP}${API_PATH}`);
  }

  // 4. Metro LAN proxy na porta 8081 (salva conexões quando o firewall do Windows bloqueia a porta 80)
  if (detectedLanHost) {
    addUrl(`http://${detectedLanHost}:8081${API_PATH}`);
  }
  if (LOCAL_SERVER_IP) {
    addUrl(`http://${LOCAL_SERVER_IP}:8081${API_PATH}`);
  }

  // 5. Emulador Android tradicional (10.0.2.2)
  if (Platform.OS === 'android') {
    addUrl(`http://10.0.2.2${API_PATH}`);
    addUrl(`http://10.0.2.2:8081${API_PATH}`);
  }

  // 6. Localhost para simulador iOS ou Web
  addUrl(`http://localhost${API_PATH}`);
  addUrl(`http://127.0.0.1${API_PATH}`);

  return urls;
};

export const getCandidateHosts = (): string[] => {
  return getCandidateBaseUrls().map((u) => u.replace(/^https?:\/\//, '').split('/')[0]);
};

// Estado de conexão em memória para evitar timeouts repetidos
let activeBaseUrl = getCandidateBaseUrls()[0] || `http://${LOCAL_SERVER_IP}${API_PATH}`;
let hasVerifiedBaseUrl = false;
let lastUnreachableAt = 0;
let discoveryPromise: Promise<string | null> | null = null;

export const getApiBaseUrl = (host?: string): string => {
  if (!host) return activeBaseUrl;
  if (host.startsWith('http://') || host.startsWith('https://')) {
    return `${host.replace(/\/+$/, '')}${API_PATH}`;
  }
  return `http://${host}${API_PATH}`;
};

export const API_BASE_URL = getApiBaseUrl();

export const getDevServerIp = (): string => {
  return activeBaseUrl.replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
};

function buildRequestHeaders(extraHeaders?: HeadersInit): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'ngrok-skip-browser-warning': 'true',
    'bypass-tunnel-reminder': 'true',
  };

  if (extraHeaders && !Array.isArray(extraHeaders)) {
    Object.assign(headers, extraHeaders as Record<string, string>);
  }

  // Garante que o HistoryFallbackMiddleware do Expo não intercepte requisições da API via --tunnel
  if (Platform.OS === 'android' || Platform.OS === 'ios') {
    headers['expo-platform'] = Platform.OS;
  }

  return headers;
}

async function fetchJsonWithTimeout<T = any>(
  fullUrl: string,
  options: RequestInit = {},
  timeout = DEFAULT_TIMEOUT_MS
): Promise<T> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(fullUrl, {
      ...options,
      headers: buildRequestHeaders(options.headers),
      signal: controller.signal,
    });

    const text = await response.text();
    let parsed: any;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error(`Resposta não-JSON de ${fullUrl} (status ${response.status})`);
    }

    // Garante que a resposta veio dos scripts PHP da API (e não do manifesto do Expo ou outra página)
    if (!parsed || typeof parsed !== 'object' || typeof parsed.success !== 'boolean') {
      throw new Error(`Resposta inválida (não pertence à API PHP) em ${fullUrl}`);
    }

    return parsed as T;
  } finally {
    clearTimeout(id);
  }
}

function raceFirstSuccess<T>(promises: Promise<T>[]): Promise<T> {
  return new Promise((resolve, reject) => {
    if (promises.length === 0) {
      reject(new Error('Nenhuma URL candidata disponível'));
      return;
    }

    let remaining = promises.length;
    let lastError: unknown;
    let settled = false;

    promises.forEach((p) => {
      p.then((value) => {
        if (!settled) {
          settled = true;
          resolve(value);
        }
      }).catch((err) => {
        lastError = err;
        remaining -= 1;
        if (remaining === 0 && !settled) {
          settled = true;
          reject(lastError || new Error('Todos os hosts falharam'));
        }
      });
    });
  });
}

/**
 * Testa todas as URLs candidatas EM PARALELO para descobrir instantaneamente
 * qual caminho chega ao Apache/XAMPP (LAN porta 80 ou proxy --tunnel).
 */
async function discoverWorkingBaseUrl(force = false): Promise<string | null> {
  if (!force && Date.now() - lastUnreachableAt < OFFLINE_COOLDOWN_MS) {
    return null;
  }

  if (discoveryPromise) {
    return discoveryPromise;
  }

  discoveryPromise = (async () => {
    const candidates = getCandidateBaseUrls();
    try {
      const winner = await raceFirstSuccess(
        candidates.map(async (baseUrl) => {
          await fetchJsonWithTimeout(
            `${baseUrl}/auth.php?action=check_session`,
            { method: 'GET' },
            PROBE_TIMEOUT_MS
          );
          return baseUrl;
        })
      );

      activeBaseUrl = winner;
      hasVerifiedBaseUrl = true;
      lastUnreachableAt = 0;
      return winner;
    } catch {
      hasVerifiedBaseUrl = false;
      lastUnreachableAt = Date.now();
      return null;
    } finally {
      discoveryPromise = null;
    }
  })();

  return discoveryPromise;
}

interface RequestApiOptions {
  timeout?: number;
  bypassCooldown?: boolean;
}

async function requestApiJson<T = any>(
  endpointPath: string,
  options: RequestInit = {},
  { timeout = DEFAULT_TIMEOUT_MS, bypassCooldown = false }: RequestApiOptions = {}
): Promise<T> {
  const cleanEndpoint = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;

  if (!hasVerifiedBaseUrl) {
    if (!bypassCooldown && Date.now() - lastUnreachableAt < OFFLINE_COOLDOWN_MS) {
      throw new Error('Servidor MySQL temporariamente indisponível');
    }

    const discovered = await discoverWorkingBaseUrl(bypassCooldown);
    if (!discovered) {
      throw new Error(`Não foi possível conectar ao servidor MySQL (${activeBaseUrl})`);
    }
  }

  const targetUrl = activeBaseUrl;
  try {
    const result = await fetchJsonWithTimeout<T>(`${targetUrl}${cleanEndpoint}`, options, timeout);
    lastUnreachableAt = 0;
    return result;
  } catch (err) {
    // Se o host anterior falhou (ex: mudou de Wi-Fi), tenta redescobrir outro caminho funcional
    hasVerifiedBaseUrl = false;
    const redescovered = await discoverWorkingBaseUrl(true);
    if (redescovered && redescovered !== targetUrl) {
      return await fetchJsonWithTimeout<T>(`${redescovered}${cleanEndpoint}`, options, timeout);
    }
    throw err;
  }
}

// -------------------------------------------------------------
// ENDPOINTS DE AUTENTICAÇÃO (MySQL / Apache)
// -------------------------------------------------------------

export async function apiSignup(
  name: string,
  email: string,
  password: string
): Promise<{ success: boolean; user?: User; message?: string }> {
  try {
    return await requestApiJson(
      '/auth.php?action=signup',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      },
      { bypassCooldown: true }
    );
  } catch (err: any) {
    const detail = err?.message ? `\nDetalhe: ${err.message}` : '';
    return {
      success: false,
      message: `Não foi possível conectar ao servidor MySQL (${getApiBaseUrl()}). Verifique se o Apache e MySQL estão rodando no XAMPP.${detail}`,
    };
  }
}

export async function apiLogin(
  email: string,
  password: string
): Promise<{ success: boolean; user?: User; message?: string; notFound?: boolean }> {
  try {
    return await requestApiJson(
      '/auth.php?action=login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      },
      { bypassCooldown: true }
    );
  } catch (err: any) {
    const detail = err?.message ? `\nDetalhe: ${err.message}` : '';
    return {
      success: false,
      message: `Erro ao conectar com o banco de dados MySQL (${getApiBaseUrl()}).${detail}`,
    };
  }
}

export async function apiResetPassword(
  email: string,
  password: string
): Promise<{ success: boolean; message?: string }> {
  try {
    return await requestApiJson(
      '/auth.php?action=reset_password',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      },
      { bypassCooldown: true }
    );
  } catch {
    return { success: false, message: 'Erro ao conectar ao banco MySQL.' };
  }
}

export async function apiSocialLogin(
  provider: 'apple' | 'google'
): Promise<{ success: boolean; user?: User; message?: string }> {
  try {
    return await requestApiJson(
      '/auth.php?action=social_login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider }),
      },
      { bypassCooldown: true }
    );
  } catch {
    return { success: false, message: `Erro de conexão com o banco MySQL (${getApiBaseUrl()}).` };
  }
}

export async function apiUpdateProfile(
  id: number,
  name: string,
  email: string,
  password?: string
): Promise<{ success: boolean; user?: User; message?: string }> {
  try {
    return await requestApiJson(
      '/auth.php?action=update_profile',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, name, email, password: password || '' }),
      },
      { bypassCooldown: true }
    );
  } catch {
    return { success: false, message: 'Erro ao conectar ao banco MySQL.' };
  }
}

export async function apiCheckSession(): Promise<{ success: boolean; authenticated: boolean; user?: User | null }> {
  try {
    return await requestApiJson('/auth.php?action=check_session', { method: 'GET' }, { timeout: 3500 });
  } catch {
    return { success: false, authenticated: false, user: null };
  }
}

export async function apiLogout(): Promise<{ success: boolean }> {
  try {
    return await requestApiJson('/auth.php?action=logout', { method: 'POST' }, { timeout: 2500 });
  } catch {
    return { success: false };
  }
}

export async function apiDeleteAccount(userId?: number): Promise<{ success: boolean; message?: string }> {
  try {
    return await requestApiJson('/auth.php?action=delete_account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId }),
    });
  } catch {
    return { success: false, message: 'Erro ao conectar ao servidor MySQL.' };
  }
}

export async function apiUpdateSalary(
  userId: number,
  profession: string,
  salary: number
): Promise<{ success: boolean; message?: string }> {
  try {
    return await requestApiJson('/auth.php?action=update_salary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId, profession, salary }),
    });
  } catch {
    return { success: false, message: 'Erro ao conectar ao banco MySQL.' };
  }
}

export async function apiUpdateDailyGoal(
  userId: number,
  dailyGoal: number,
  goalType: 'month' | 'today' = 'month',
  goalDate?: string
): Promise<{ success: boolean; message?: string }> {
  try {
    return await requestApiJson('/auth.php?action=update_goal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: userId,
        daily_goal: dailyGoal,
        daily_goal_type: goalType,
        daily_goal_date: goalDate,
      }),
    });
  } catch {
    return { success: false, message: 'Erro ao conectar ao banco MySQL.' };
  }
}

// -------------------------------------------------------------
// ENDPOINTS DE DESPESAS (MySQL / Apache)
// -------------------------------------------------------------

export async function apiFetchExpenses(
  userId?: number,
  forceRefresh: boolean = false
): Promise<{ success: boolean; expenses?: ExpenseWithCategory[]; message?: string }> {
  try {
    const query = userId && userId > 0 ? `&user_id=${userId}` : '';
    return await requestApiJson(
      `/expenses.php?action=list${query}`,
      { method: 'GET' },
      { bypassCooldown: forceRefresh }
    );
  } catch {
    return { success: false, message: 'Erro ao buscar despesas do MySQL.' };
  }
}

export async function apiFetchCategories(): Promise<{ success: boolean; categories?: Category[]; message?: string }> {
  try {
    return await requestApiJson('/expenses.php?action=categories', { method: 'GET' });
  } catch {
    return { success: false, message: 'Erro ao buscar categorias do MySQL.' };
  }
}

export async function apiAddExpense(
  amount: number,
  categoryId: number,
  description?: string,
  userId?: number
): Promise<{ success: boolean; expense?: ExpenseWithCategory; message?: string }> {
  try {
    return await requestApiJson('/expenses.php?action=add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, category_id: categoryId, description, user_id: userId }),
    });
  } catch {
    return { success: false, message: 'Erro ao salvar no MySQL' };
  }
}

export async function apiDeleteExpense(id: number, userId?: number): Promise<{ success: boolean; message?: string }> {
  try {
    return await requestApiJson('/expenses.php?action=delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, user_id: userId }),
    });
  } catch {
    return { success: false };
  }
}
