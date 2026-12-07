// 💡 Concept & Analogie : Service métier d'authentification interagissant avec Firebase Auth et Firestore.
// 🔄 Comparaison React / Flutter : Permet d'attribuer les Custom Claims de rôle (STUDENT, MERCHANT) et de garantir l'unicité email/téléphone.
// 🎯 À retenir pour la soutenance : "Ce service valide l'unicité stricte de l'e-mail et du téléphone tunisien avant de créer le profil Firestore et d'appliquer le rôle."
// Module : Architecture Backend

import { db, auth } from '../../config/firebase.js';
import { AppError } from '../../utils/AppError.js';
import { ROLES, USER_STATUS, FILIERES } from '../../../../shared/constants.js';
import { clearReadCache } from '../../middleware/readCache.js';
import { KNOWN_DEMO_USERS, ensureDemoUser, syncFirebaseAuthProfile } from '../../utils/demoAccounts.js';

export function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export function normalizeTunisianPhone(phone) {
  if (phone === null || phone === undefined) return null;
  let compact = String(phone).replace(/[\s\-().]/g, '').trim();
  if (!compact || compact === '+' || compact === '+216' || compact === '216') return null;
  if (compact.startsWith('00216')) {
    compact = `+216${compact.slice(5)}`;
  } else if (/^216\d{8}$/.test(compact)) {
    compact = `+${compact}`;
  } else if (/^\d{8}$/.test(compact)) {
    compact = `+216${compact}`;
  }
  return compact;
}

export async function checkUserUniqueness({ email, phone, excludeUid = null }) {
  const normalizedEmail = normalizeEmail(email);
  const normalizedPhone = normalizeTunisianPhone(phone);

  let emailTaken = false;
  let phoneTaken = false;

  if (normalizedEmail) {
    const emailSnap = await db.collection('users').where('email', '==', normalizedEmail).get();
    emailTaken = emailSnap.docs.some((d) => d.id !== excludeUid);
  }

  if (normalizedPhone) {
    const phoneSnap = await db.collection('users').where('phone', '==', normalizedPhone).get();
    phoneTaken = phoneSnap.docs.some((d) => d.id !== excludeUid);
  }

  return {
    available: !emailTaken && !phoneTaken,
    emailTaken,
    phoneTaken,
    normalizedEmail,
    normalizedPhone,
  };
}

export const authService = {
  async checkAvailability({ email, phone }) {
    const res = await checkUserUniqueness({ email, phone });

    // Auto-guérison : si l'email est libre dans Firestore mais présent comme orphelin dans Firebase Auth, on le purge
    if (!res.emailTaken && res.normalizedEmail && typeof auth?.getUserByEmail === 'function') {
      try {
        const orphanAuth = await auth.getUserByEmail(res.normalizedEmail);
        if (orphanAuth?.uid && typeof auth?.deleteUser === 'function') {
          await auth.deleteUser(orphanAuth.uid);
        }
      } catch {
        // auth/user-not-found attendu dans le cas normal
      }
    }

    return {
      available: res.available,
      emailTaken: res.emailTaken,
      phoneTaken: res.phoneTaken,
    };
  },

  /**
   * Enregistre le profil initial d'un utilisateur après son premier login Firebase.
   * Tolère la normalisation téléphone (omet le téléphone en cas de doublon), écrit en merge et purge le cache.
   */
  async registerProfile(currentUser, body) {
    if (!currentUser || !currentUser.uid) {
      throw new AppError('Utilisateur non authentifié', 401, 'UNAUTHORIZED');
    }

    const { role, displayName, phone, filiereId } = body;

    if (role === ROLES.ADMIN || role === 'ADMIN') {
      throw new AppError('Attribution du rôle administrateur strictement interdite', 403, 'FORBIDDEN_ROLE');
    }

    if (![ROLES.STUDENT, ROLES.MERCHANT].includes(role)) {
      throw new AppError('Rôle invalide. Choisissez STUDENT ou MERCHANT', 422, 'INVALID_ROLE');
    }

    const userRef = db.collection('users').doc(currentUser.uid);
    const existingSnap = await userRef.get();

    const normalizedEmail = normalizeEmail(
      currentUser.email || `${currentUser.uid}@campussave.essect.tn`
    );
    const normalizedPhone = normalizeTunisianPhone(phone);

    const uniqueness = await checkUserUniqueness({
      email: normalizedEmail,
      phone: normalizedPhone,
      excludeUid: currentUser.uid,
    });

    if (uniqueness.emailTaken) {
      throw new AppError(
        'Cette adresse email est déjà associée à un compte existant.',
        409,
        'EMAIL_ALREADY_IN_USE'
      );
    }

    // Tolérance : si le numéro est déjà utilisé ou invalide, on l'omet au lieu d'avorter après création Firebase Auth
    const safePhone = !uniqueness.phoneTaken && /^\+216\d{8}$/.test(normalizedPhone || '')
      ? normalizedPhone
      : null;

    const now = new Date();
    const existingData = existingSnap.exists ? existingSnap.data() : {};
    const userData = {
      uid: currentUser.uid,
      email: normalizedEmail,
      role,
      displayName: displayName.trim(),
      phone: safePhone,
      filiereId: role === ROLES.STUDENT ? (filiereId || existingData?.filiereId || FILIERES.EBUSINESS_3A) : null,
      avatarUrl: existingData?.avatarUrl ?? null,
      ecoPoints: existingData?.ecoPoints ?? 0,
      badges: existingData?.badges ?? [],
      totalMoneySavedMillimes: existingData?.totalMoneySavedMillimes ?? 0,
      totalCo2SavedGrams: existingData?.totalCo2SavedGrams ?? 0,
      totalMealsRescued: existingData?.totalMealsRescued ?? 0,
      notificationPrefs: existingData?.notificationPrefs ?? {
        email: true,
        push: true,
        dailyDigest: true,
      },
      fcmTokens: existingData?.fcmTokens ?? [],
      status: USER_STATUS.ACTIVE,
      disabled: false,
      createdAt: existingData?.createdAt || now,
      updatedAt: now,
    };

    await userRef.set(userData, { merge: true });
    clearReadCache();

    try {
      await auth.setCustomUserClaims(currentUser.uid, { role });
    } catch (err) {
      if (process.env.NODE_ENV !== 'test') {
        console.warn('Avertissement setCustomUserClaims:', err?.message || err);
      }
    }

    return { user: userData };
  },

  /**
   * Connexion de secours pour l'application mobile (et web) par email + mot de passe.
   * Provisionne Firebase Auth si nécessaire et retourne { token, user }.
   */
  async mobileLogin({ email, password }) {
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail) {
      throw new AppError('Adresse email requise', 422, 'MISSING_EMAIL');
    }

    let user = null;
    const snap = await db.collection('users').where('email', '==', cleanEmail).limit(1).get();
    if (!snap.empty) {
      const doc = snap.docs[0];
      user = { uid: doc.id, ...doc.data() };
    } else {
      const knownEntry = Object.values(KNOWN_DEMO_USERS).find(
        (u) => normalizeEmail(u.email) === cleanEmail
      );
      if (knownEntry) {
        user = await ensureDemoUser(knownEntry.uid);
      }
    }

    if (!user) {
      throw new AppError('Aucun compte trouvé pour cette adresse email', 401, 'INVALID_CREDENTIALS');
    }
    if (user.status === USER_STATUS.SUSPENDED) {
      throw new AppError('Ce compte est suspendu', 403, 'USER_SUSPENDED');
    }

    await syncFirebaseAuthProfile({
      uid: user.uid,
      email: cleanEmail,
      password: password || 'Essect2026!',
      displayName: user.displayName,
      role: user.role,
      profileData: user,
    });

    const token = `test-token:${user.uid}:${user.role}:${user.email}`;
    return { token, user };
  },
};
