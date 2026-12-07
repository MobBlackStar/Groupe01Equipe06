// 💡 Concept & Analogie : Comme le guichet des inscriptions d'une université qui vérifie vos identifiants avant de vous remettre votre carte d'étudiant, ce module gère l'enregistrement et la configuration des profils.
// 🔄 Comparaison React / Flutter : Consommé par `RegisterPage` en React et `RegisterScreen` en Flutter lors de la première connexion.
// 🎯 À retenir pour la soutenance : "Ce routeur expose l'initialisation de profil et la liaison de rôle après l'authentification Firebase."
// Module : Architecture Backend

import { Router } from 'express';
import { authController } from './auth.controller.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { registerProfileSchema, checkAvailabilitySchema, mobileLoginSchema } from './auth.schemas.js';

export const authRouter = Router();

// Vérification publique de disponibilité email & téléphone avant création Firebase Auth
authRouter.post(
  '/check-availability',
  validate({ body: checkAvailabilitySchema }),
  authController.checkAvailability
);

// Connexion mobile de secours (synchronise Firebase Auth et délivre un jeton + profil)
authRouter.post(
  '/mobile-login',
  validate({ body: mobileLoginSchema }),
  authController.mobileLogin
);

// Inscription initiale et attribution de rôle
authRouter.post(
  '/register-profile',
  authenticate,
  validate({ body: registerProfileSchema }),
  authController.registerProfile
);
