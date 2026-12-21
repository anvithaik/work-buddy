import axios, { AxiosError } from "axios";
import { auth } from "./firebase";
import { browserApiUrl, env } from "./env";

// One Axios instance for every call to our NestJS backend.
export const api = axios.create({
  baseURL: env.NEXT_PUBLIC_API_URL,
  // 60 s, not less: the free Render server sleeps after 15 minutes without
  // visitors, and the first request then waits 20–60 s while it wakes up.
  // A shorter limit showed "Cannot reach the server" on that first visit.
  timeout: 60_000,
});

// REQUEST interceptor: runs before every request.
// If someone is logged in, attach their Firebase ID token so the backend's
// FirebaseAuthGuard knows who is calling. getIdToken() refreshes it automatically
// when it is about to expire (tokens live for 1 hour).
api.interceptors.request.use(async (config) => {
  config.baseURL = browserApiUrl(); // development: same address as the page (see env.ts)
  const user = auth.currentUser;
  if (user) {
    const token = await user.getIdToken();
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Every failed API call becomes an ApiError with the backend's message and code.
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number | null, // null = no response (network problem)
    public readonly code?: string, // e.g. "REGISTRATION_REQUIRED"
    public readonly errors?: string[], // field validation messages
  ) {
    super(message);
    this.name = "ApiError";
  }

  get isNetworkError(): boolean {
    return this.status === null;
  }
}

interface ApiErrorBody {
  message?: string;
  code?: string;
  errors?: string[];
}

// RESPONSE interceptor: turn Axios errors into our ApiError (see AllExceptionsFilter in the API).
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorBody>) => {
    if (!error.response) {
      return Promise.reject(new ApiError("Cannot reach the server.", null));
    }
    const body = error.response.data;
    return Promise.reject(
      new ApiError(
        body?.message ?? error.message,
        error.response.status,
        body?.code,
        body?.errors,
      ),
    );
  },
);
