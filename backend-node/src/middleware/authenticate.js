// 💡 Concept & Analogie : Comme un vigile à l'entrée d'un club qui vérifie l'authenticité d'une pièce d'identité avec une lampe UV, ce middleware valide le jeton JWT Firebase Bearer et vérifie qu'il n'a pas été révoqué.
// 🔄 Comparaison React / Flutter : React stocke le token Firebase et l'injecte via un intercepteur Axios ; Flutter fait de même avec un intercepteur Dio `Bearer ${token}`.
// 🎯 À retenir pour la soutenance : "Nous vérifions systématiquement la validité et la non-révocation des jetons ID Firebase avec `verifyIdToken(token, true)` pour bloquer immédiatement tout utilisateur suspendu."
// Module : Architecture & Sécurité

import { auth, db } from '../config/firebase.js';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';
import { demoTokensAllowed, ensureDemoStudent, ensureDemoUser, KNOWN_DEMO_USERS, DEMO_STUDENT_UID, DEMO_HANENE_UID } from '../utils/demoAccounts.js';

export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentification requise', 401, 'UNAUTHORIZED'));
    }

    const token = authHeader.split('Bearer ')[1]?.trim();
    if (!token) {
      return next(new AppError('Authentification requise', 401, 'UNAUTHORIZED'));
    }

    // Support des jetons de test et de simulation d'émulateur / démo
    const isTestToken = demoTokensAllowed({ NODE_ENV: env.NODE_ENV, ALLOW_DEMO_TOKENS: env.ALLOW_DEMO_TOKENS }) &&
      (token.startsWith('test-token:') || token.startsWith('mock-token:') || token.startsWith('demo-'));
    if (isTestToken || ((env.NODE_ENV === 'test' || process.env.NODE_ENV === 'test') && (token.startsWith('test-') || token.startsWith('mock-')))) {
      const parts = token.split(':');
      let uid = 'test-uid';
      let role = 'STUDENT';
      let email = 'test@essect.u-tunis.tn';

      if (parts.length >= 3) {
        uid = parts[1];
        role = parts[2];
        email = parts[3] || `${uid}@essect.u-tunis.tn`;
      } else if (parts.length === 2) {
        uid = parts[1];
        role = parts[1].toUpperCase().includes('ADMIN') ? 'ADMIN' : (parts[1].toUpperCase().includes('MERCHANT') ? 'MERCHANT' : 'STUDENT');
        email = `${uid}@essect.u-tunis.tn`;
      } else {
        const lower = token.toLowerCase();
        if (lower.includes('admin')) {
          uid = 'admin-uid';
          role = 'ADMIN';
          email = 'admin@campussave.tn';
        } else if (lower.includes('merchant') || lower.includes('baguette')) {
          uid = 'm-baguette';
          role = 'MERCHANT';
          email = 'commercant@baguette.tn';
        } else if (lower.includes('hanene')) {
          uid = DEMO_HANENE_UID;
          role = 'STUDENT';
          email = 'hanene.chamakhi2022@gmail.com';
        } else {
          uid = 'student-yassine';
          role = 'STUDENT';
          email = 'etudiant@essect.u-tunis.tn';
        }
      }

      req.user = {
        uid,
        email: typeof email === 'string' ? email.trim().toLowerCase() : email,
        role: role === 'NONE' ? null : role,
        email_verified: true,
      };
      // Provisionner automatiquement les profils démo (Yassine & Hanene Chamakhi)
      if (uid === DEMO_STUDENT_UID) await ensureDemoStudent();
      else if (KNOWN_DEMO_USERS[uid]) await ensureDemoUser(uid);

      return next();
    }

    // Le second paramètre true force la vérification de révocation
    const decodedToken = await auth.verifyIdToken(token, true);

    let role = decodedToken.role;
    if (!role && db) {
      try {
        const userDoc = await db.collection('users').doc(decodedToken.uid).get();
        if (userDoc.exists) {
          role = userDoc.data()?.role;
        }
      } catch (err) {
        // Ignorer l'erreur de lecture Firestore
      }
    }

    if (!role) {
      role = 'STUDENT';
    }

    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      role,
      ...decodedToken,
    };

    next();
  } catch (error) {
    if (error.code === 'auth/id-token-revoked') {
      return next(new AppError('Session révoquée, veuillez vous reconnecter', 401, 'TOKEN_REVOKED'));
    }
    return next(new AppError('Jeton d authentification invalide ou expiré', 401, 'INVALID_TOKEN'));
  }
}
