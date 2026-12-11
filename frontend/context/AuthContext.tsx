
/**
 * FoodFit AI - Authentication and Family Context
 *
 * Supports:
 * - Existing email/password authentication
 * - Temporary guest sessions
 * - Temporary family profiles
 * - Selected family members
 * - Guest session cleanup
 *
 * Guest health information is stored in memory only.
 */

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
} from 'react';

import AsyncStorage from
  '@react-native-async-storage/async-storage';

import {
  api,
  clearToken,
  saveToken,
} from '@/services/api';

import type {
  FamilyMember,
} from '@/services/api';


// =====================================================
// 1. AUTHENTICATION AND FAMILY TYPES
// =====================================================

type AuthContextType = {
  token: string | null;
  ready: boolean;

  isGuest: boolean;
  isAuthenticated: boolean;

  login: (
    email: string,
    password: string
  ) => Promise<void>;

  register: (
    firstName: string,
    lastName: string,
    email: string,
    password: string,
    code?: string
  ) => Promise<void>;

  logout: () => Promise<void>;

  continueAsGuest: () => Promise<void>;
  endGuestSession: () => Promise<void>;

  familyMembers: FamilyMember[];

  selectedMemberIds: string[];
  selectedMembers: FamilyMember[];

  addFamilyMember: (
    member: FamilyMember
  ) => void;

  updateFamilyMember: (
    member: FamilyMember
  ) => void;

  removeFamilyMember: (
    memberId: string
  ) => void;

  toggleFamilyMember: (
    memberId: string
  ) => void;

  selectAllMembers: () => void;
  deselectAllMembers: () => void;

  clearFamilyProfiles: () => void;
};


// =====================================================
// 2. CREATE CONTEXT
// =====================================================

const Auth = createContext<AuthContextType | null>(
  null
);

const TOKEN_KEY = 'token';


// =====================================================
// 3. AUTHENTICATION PROVIDER
// =====================================================

export function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {

  const [token, setToken] =
    useState<string | null>(null);

  const [ready, setReady] =
    useState(false);

  const [isGuest, setIsGuest] =
    useState(false);

  // Temporary family profiles.
  // Never stored in AsyncStorage.

  const [familyMembers, setFamilyMembers] =
    useState<FamilyMember[]>([]);

  const [selectedMemberIds, setSelectedMemberIds] =
    useState<string[]>([]);


  // ===================================================
  // 4. RESTORE REGISTERED USER SESSION
  // ===================================================

  useEffect(() => {

    let active = true;

    async function restoreSession() {

      try {

        const storedToken =
          await AsyncStorage.getItem(TOKEN_KEY);

        if (!storedToken) {

          if (active) {
            setToken(null);
          }

          return;
        }

        try {

          await api.profile();

          if (active) {
            setToken(storedToken);
          }

        } catch (error: unknown) {

          const status = (
            error as Error & {
              status?: number;
            }
          )?.status;

          if (status === 401) {

            await clearToken();

            if (active) {
              setToken(null);
            }

          } else {

            if (active) {
              setToken(storedToken);
            }

          }
        }

      } catch {

        if (active) {
          setToken(null);
        }

      } finally {

        if (active) {
          setReady(true);
        }

      }
    }

    void restoreSession();

    return () => {
      active = false;
    };

  }, []);


  // ===================================================
  // 5. CLEAR TEMPORARY FAMILY INFORMATION
  // ===================================================

  const clearFamilyProfiles = useCallback(() => {

    setFamilyMembers([]);
    setSelectedMemberIds([]);

  }, []);


  // ===================================================
  // 6. SAVE REGISTERED USER SESSION
  // ===================================================

  const saveSession = useCallback(

    async (newToken: string) => {

      if (!newToken) {

        throw new Error(
          'Login did not return an access token.'
        );

      }

      await saveToken(newToken);

      // Do not transfer guest health information
      // into a registered account automatically.

      clearFamilyProfiles();

      setIsGuest(false);
      setToken(newToken);

    },

    [clearFamilyProfiles]

  );


  // ===================================================
  // 7. EXISTING EMAIL/PASSWORD LOGIN
  // ===================================================

  const login = useCallback(

    async (
      email: string,
      password: string
    ) => {

      const response = await api.login(
        email.trim().toLowerCase(),
        password
      );

      await saveSession(
        response.access_token
      );

    },

    [saveSession]

  );


  // ===================================================
  // 8. REGISTER ACCOUNT
  // ===================================================

  const register = useCallback(

    async (
      firstName: string,
      lastName: string,
      email: string,
      password: string,
      code?: string
    ) => {

      const response = await api.register(
        firstName.trim(),
        lastName.trim(),
        email.trim().toLowerCase(),
        password,
        code
      );

      await saveSession(
        response.access_token
      );

    },

    [saveSession]

  );


  // ===================================================
  // 9. CONTINUE AS GUEST
  // ===================================================

  const continueAsGuest = useCallback(

    async () => {

      // Remove any previous registered-user token.
      // Never use a fake JWT or shared account.

      await clearToken();

      clearFamilyProfiles();

      setToken(null);
      setIsGuest(true);

    },

    [clearFamilyProfiles]

  );


  // ===================================================
  // 10. ADD FAMILY MEMBER
  // ===================================================

  const addFamilyMember = useCallback(

    (member: FamilyMember) => {

      if (!member.id.trim()) {

        throw new Error(
          'A profile ID is required.'
        );

      }

      if (!member.name.trim()) {

        throw new Error(
          'Please enter a name or nickname.'
        );

      }

      if (!member.consent_accepted) {

        throw new Error(
          'Permission is required to add this profile.'
        );

      }

      if (familyMembers.length >= 10) {

        throw new Error(
          'You can add up to 10 family profiles.'
        );

      }

      if (
        familyMembers.some(
          (item) => item.id === member.id
        )
      ) {

        throw new Error(
          'This family profile already exists.'
        );

      }

      setFamilyMembers((previous) => [
        ...previous,
        member,
      ]);

      // Automatically select newly added members.

      setSelectedMemberIds((previous) => [
        ...new Set([
          ...previous,
          member.id,
        ]),
      ]);

    },

    [familyMembers]

  );


  // ===================================================
  // 11. UPDATE FAMILY MEMBER
  // ===================================================

  const updateFamilyMember = useCallback(

    (member: FamilyMember) => {

      if (!member.name.trim()) {

        throw new Error(
          'Please enter a name or nickname.'
        );

      }

      if (!member.consent_accepted) {

        throw new Error(
          'Permission is required to save this profile.'
        );

      }

      setFamilyMembers((previous) =>

        previous.map((item) =>

          item.id === member.id
            ? member
            : item

        )

      );

    },

    []

  );


  // ===================================================
  // 12. REMOVE FAMILY MEMBER
  // ===================================================

  const removeFamilyMember = useCallback(

    (memberId: string) => {

      setFamilyMembers((previous) =>

        previous.filter(
          (member) => member.id !== memberId
        )

      );

      setSelectedMemberIds((previous) =>

        previous.filter(
          (id) => id !== memberId
        )

      );

    },

    []

  );


  // ===================================================
  // 13. CHECK OR UNCHECK FAMILY MEMBERS
  // ===================================================

  const toggleFamilyMember = useCallback(

    (memberId: string) => {

      if (
        !familyMembers.some(
          (member) => member.id === memberId
        )
      ) {
        return;
      }

      setSelectedMemberIds((previous) =>

        previous.includes(memberId)

          ? previous.filter(
              (id) => id !== memberId
            )

          : [...previous, memberId]

      );

    },

    [familyMembers]

  );


  // ===================================================
  // 14. SELECT ENTIRE FAMILY
  // ===================================================

  const selectAllMembers = useCallback(() => {

    setSelectedMemberIds(

      familyMembers
        .filter(
          (member) => member.consent_accepted
        )
        .map((member) => member.id)

    );

  }, [familyMembers]);


  // ===================================================
  // 15. DESELECT ENTIRE FAMILY
  // ===================================================

  const deselectAllMembers = useCallback(() => {

    setSelectedMemberIds([]);

  }, []);


  // ===================================================
  // 16. GET SELECTED FAMILY PROFILES
  // ===================================================

  const selectedMembers = useMemo(() => {

    return familyMembers.filter(

      (member) =>

        member.consent_accepted &&

        selectedMemberIds.includes(
          member.id
        )

    );

  }, [
    familyMembers,
    selectedMemberIds,
  ]);


  // ===================================================
  // 17. END GUEST SESSION
  // ===================================================

  const endGuestSession = useCallback(

    async () => {

      clearFamilyProfiles();

      setIsGuest(false);
      setToken(null);

      await clearToken();

    },

    [clearFamilyProfiles]

  );


  // ===================================================
  // 18. LOGOUT
  // ===================================================

  const logout = useCallback(

    async () => {

      clearFamilyProfiles();

      setToken(null);
      setIsGuest(false);

      await clearToken();

    },

    [clearFamilyProfiles]

  );


  // ===================================================
  // 19. CONTEXT PROVIDER
  // ===================================================

  return (

    <Auth.Provider

      value={{

        token,
        ready,

        isGuest,

        isAuthenticated: Boolean(token),

        login,
        register,
        logout,

        continueAsGuest,
        endGuestSession,

        familyMembers,

        selectedMemberIds,
        selectedMembers,

        addFamilyMember,
        updateFamilyMember,
        removeFamilyMember,

        toggleFamilyMember,
        selectAllMembers,
        deselectAllMembers,

        clearFamilyProfiles,

      }}

    >

      {children}

    </Auth.Provider>

  );
}


// =====================================================
// 20. AUTHENTICATION HOOK
// =====================================================

export function useAuth(): AuthContextType {

  const context = useContext(Auth);

  if (!context) {

    throw new Error(
      'useAuth must be used inside AuthProvider.'
    );

  }

  return context;

}
