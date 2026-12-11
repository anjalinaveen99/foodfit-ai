
import AsyncStorage from '@react-native-async-storage/async-storage';

// =====================================================
// 1. API CONFIGURATION
// =====================================================

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  'http://localhost:8000';

const TOKEN_KEY = 'token';


// =====================================================
// 2. TYPES
// =====================================================

type RequestOptions = RequestInit & {
  authenticated?: boolean;
};

type ApiError = Error & {
  status?: number;
};

export type FamilyMember = {
  id: string;
  name: string;
  relationship: string;

  conditions: string[];
  allergies: string[];
  medications: string[];
  dietary_preferences: string[];
  doctor_restrictions: string[];

  custom_limits: Record<string, unknown>[];

  consent_accepted: boolean;
};

export type GuestAssessmentRequest = {
  barcode: string;
  members: FamilyMember[];
};


// =====================================================
// 3. TOKEN HELPERS
// =====================================================

export async function getStoredToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function saveToken(
  token: string
): Promise<void> {
  await AsyncStorage.setItem(TOKEN_KEY, token);
}

export async function clearToken(): Promise<void> {
  await AsyncStorage.removeItem(TOKEN_KEY);
}


// =====================================================
// 4. API REQUEST HANDLER
// =====================================================

async function req(
  path: string,
  options: RequestOptions = {}
) {
  const {
    authenticated = true,
    headers: customHeaders,
    ...fetchOptions
  } = options;

  const token = authenticated
    ? await getStoredToken()
    : null;

  if (authenticated && !token) {
    throw new Error(
      'Your login session is missing. Please log in again.'
    );
  }

  const headers = new Headers(customHeaders);

  headers.set('Content-Type', 'application/json');

  if (authenticated && token) {
    headers.set(
      'Authorization',
      `Bearer ${token}`
    );
  }

  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      ...fetchOptions,
      headers,
    });
  } catch {
    throw new Error(
      'Unable to connect to FoodFit AI. ' +
      'Please check that the backend is running.'
    );
  }

  const data = await response.json().catch(() => ({}));

  // Handle expired registered-user sessions.

  if (response.status === 401 && authenticated) {
    await clearToken();

    const error: ApiError = new Error(
      'Your session is invalid or expired. ' +
      'Please log out and log in again.'
    );

    error.status = 401;

    throw error;
  }

  // Handle API errors.

  if (!response.ok) {
    let message =
      'Request failed. Please try again.';

    if (typeof data?.detail === 'string') {
      message = data.detail;
    } else if (Array.isArray(data?.detail)) {
      message = data.detail
        .map(
          (item: { msg?: string }) =>
            item.msg || 'Invalid information.'
        )
        .join('\n');
    }

    const error: ApiError = new Error(message);

    error.status = response.status;

    throw error;
  }

  return data;
}


// =====================================================
// 5. GUEST PROFILE VALIDATION
// =====================================================

function validateGuestMembers(
  members: FamilyMember[]
) {
  if (!members.length) {
    throw new Error(
      'Please select at least one family member.'
    );
  }

  if (members.length > 10) {
    throw new Error(
      'Please select no more than 10 family members.'
    );
  }

  if (
    members.some(
      (member) => !member.consent_accepted
    )
  ) {
    throw new Error(
      'Consent is required for every selected profile.'
    );
  }
}


// =====================================================
// 6. FOODFIT AI API FUNCTIONS
// =====================================================

export const api = {

  // ---------------------------------------------------
  // REGISTERED USER AUTHENTICATION
  // ---------------------------------------------------

  register: (
    firstName: string,
    lastName: string,
    email: string,
    password: string,
    code?: string
  ) =>
    req('/auth/register', {
      method: 'POST',
      authenticated: false,
      body: JSON.stringify({
        first_name: firstName,
        last_name: lastName,
        email,
        password,
        ...(code ? { code } : {}),
      }),
    }),

  login: (
    email: string,
    password: string
  ) =>
    req('/auth/login', {
      method: 'POST',
      authenticated: false,
      body: JSON.stringify({
        email,
        password,
      }),
    }),


  // ---------------------------------------------------
  // EMAIL OTP - RESERVED FOR FUTURE USE
  // ---------------------------------------------------

  requestOTP: (
    email: string,
    purpose: 'register' | 'login'
  ) =>
    req('/auth/otp/request', {
      method: 'POST',
      authenticated: false,
      body: JSON.stringify({
        email,
        purpose,
      }),
    }),

  loginWithOTP: (
    email: string,
    code: string
  ) =>
    req('/auth/otp/login', {
      method: 'POST',
      authenticated: false,
      body: JSON.stringify({
        email,
        code,
        purpose: 'login',
      }),
    }),


  // ---------------------------------------------------
  // REGISTERED USER HEALTH PROFILE
  // ---------------------------------------------------

  profile: () =>
    req('/profile'),

  saveProfile: (profile: any) =>
    req('/profile', {
      method: 'PUT',
      body: JSON.stringify(profile),
    }),


  // ---------------------------------------------------
  // PRODUCT LOOKUP
  // Available to registered and guest users.
  // ---------------------------------------------------

  product: (barcode: string) =>
    req(
      `/products/${encodeURIComponent(barcode)}`,
      {
        authenticated: false,
      }
    ),


  // ---------------------------------------------------
  // REGISTERED USER ASSESSMENT
  // ---------------------------------------------------

  assess: (barcode: string) =>
    req('/assess', {
      method: 'POST',
      body: JSON.stringify({
        barcode,
      }),
    }),


  // ---------------------------------------------------
  // GUEST AND FAMILY ASSESSMENT
  // Only selected members are submitted.
  // No registered-user token is required.
  // ---------------------------------------------------

  guestAssess: async (
    barcode: string,
    selectedMembers: FamilyMember[]
  ) => {
    validateGuestMembers(selectedMembers);

    return req('/guest/assess', {
      method: 'POST',
      authenticated: false,
      body: JSON.stringify({
        barcode,
        members: selectedMembers,
      }),
    });
  },


  // ---------------------------------------------------
  // REGISTERED USER SCAN HISTORY
  // ---------------------------------------------------

  history: () =>
    req('/history'),


  // ---------------------------------------------------
  // REGISTERED USER ALTERNATIVE PRODUCTS
  // ---------------------------------------------------

  alternatives: (barcode: string) =>
    req(
      `/products/${encodeURIComponent(barcode)}/alternatives`
    ),


  // ---------------------------------------------------
  // GUEST AND FAMILY ALTERNATIVE PRODUCTS
  // ---------------------------------------------------

  guestAlternatives: async (
    barcode: string,
    selectedMembers: FamilyMember[]
  ) => {
    validateGuestMembers(selectedMembers);

    return req('/guest/alternatives', {
      method: 'POST',
      authenticated: false,
      body: JSON.stringify({
        barcode,
        members: selectedMembers,
      }),
    });
  },


  // ---------------------------------------------------
  // REGISTERED USER FOODFIT AI CHATBOT
  // ---------------------------------------------------

  chatbot: (
    message: string,
    scanId: number
  ) =>
    req('/chatbot/ask', {
      method: 'POST',
      body: JSON.stringify({
        message,
        scan_id: scanId,
      }),
    }),

};
