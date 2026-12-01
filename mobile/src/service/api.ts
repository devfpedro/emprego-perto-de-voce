
import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL;

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function apiUrl(endpoint: string) {
  if (!BASE_URL) {
    throw new Error('A variável EXPO_PUBLIC_API_URL não foi configurada.');
  }

  if (/^https?:\/\//i.test(endpoint)) return endpoint;
  return (
    `${BASE_URL.replace(/\/$/, '')}` +
    `${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`
  );
}

async function getAuthHeaders(authenticated = true) {
  const token = authenticated
    ? await AsyncStorage.getItem('@emprego_token')
    : null;

  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function request(
  endpoint: string,
  method: string,
  body?: any,
  authenticated = true
) {
  const headers = await getAuthHeaders(authenticated);

  const response = await fetch(apiUrl(endpoint), {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      response.status,
      data.erro || `Erro na requisição ${method} para ${endpoint}.`
    );
  }

  return { data, status: response.status };
}

export const ApiService = {
  resolveUrl(endpoint: string) {
    return apiUrl(endpoint);
  },

  async get(endpoint: string) {
    return request(endpoint, 'GET');
  },

  async uploadFile(endpoint: string, file: { uri: string; name: string; mimeType?: string }) {
    const token = await AsyncStorage.getItem('@emprego_token');
    return new Promise<{ data: any; status: number }>((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open('POST', apiUrl(endpoint));
      request.timeout = 60_000;
      if (token) request.setRequestHeader('Authorization', `Bearer ${token}`);

      request.onload = () => {
        let data: any = {};
        try {
          data = JSON.parse(request.responseText || '{}');
        } catch {
          data = {};
        }

        if (request.status < 200 || request.status >= 300) {
          reject(
            new ApiError(
              request.status,
              data.erro || `Erro na requisição POST para ${endpoint}.`
            )
          );
          return;
        }

        resolve({ data, status: request.status });
      };

      request.onerror = () =>
        reject(
          new Error(
            'Não foi possível conectar ao servidor. Verifique a rede e tente novamente.'
          )
        );
      request.ontimeout = () =>
        reject(new Error('O envio do currículo excedeu o tempo limite. Tente novamente.'));

      const body = new FormData();
      body.append('arquivo', {
        uri: file.uri,
        name: file.name,
        type: file.mimeType || 'application/pdf',
      } as any);
      request.send(body);
    });
  },

  async post(endpoint: string, body: any) {
    return request(endpoint, 'POST', body);
  },

  async put(endpoint: string, body: any) {
    return request(endpoint, 'PUT', body);
  },

  async patch(endpoint: string, body: any) {
    return request(endpoint, 'PATCH', body);
  },

  async delete(endpoint: string) {
    return request(endpoint, 'DELETE');
  },
};

export const AuthService = {
  async login(email: string, senha: string) {
    return request('/auth/login', 'POST', { email, senha }, false);
  },
};
