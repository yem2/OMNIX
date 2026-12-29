const TOKEN_KEY = 'omnix.access';

async function call(path: string, body: unknown) {
  const res = await fetch(`/api/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erreur de connexion au serveur.');
  return data as { accessToken: string; user: unknown };
}

export async function login(input: { email: string; password: string }) {
  const { accessToken, user } = await call('login', input);
  localStorage.setItem(TOKEN_KEY, accessToken);
  return user;
}

/** Inscription : connecte automatiquement en stockant le jeton reçu. */
export async function register(input: { email: string; password: string; username: string; phone: string }) {
  const { accessToken, user } = await call('register', input);
  localStorage.setItem(TOKEN_KEY, accessToken);
  return user;
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
}

export function getToken() {
  return typeof window === 'undefined' ? null : localStorage.getItem(TOKEN_KEY);
}
