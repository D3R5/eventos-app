export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthSession {
  user: UserProfile;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput extends LoginInput {
  displayName: string;
}

export interface RegistrationResult {
  user: UserProfile;
  session: AuthSession | null;
}

export interface AuthService {
  register(input: RegisterInput): Promise<RegistrationResult>;
  login(input: LoginInput): Promise<AuthSession>;
  logout(): Promise<void>;
  getSession(): Promise<AuthSession | null>;
  subscribeToSession(listener: (session: AuthSession | null) => void): () => void;
}
