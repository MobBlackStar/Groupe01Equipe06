// 💡 Concept & Analogie : Écran d'accueil et d'authentification mobile offrant une saisie sécurisée et un accès démo immédiat.
// 🔄 Comparaison React / Flutter : Équivalent Flutter de `LoginPage.jsx` avec champs Material natifs et validation inline.
// 🎯 À retenir pour la soutenance : "Cet écran propose une validation inline autonome sans dépendances externes et deux boutons 1-clic pour tester instantanément les espaces Étudiant et Commerçant sur smartphone."
// Module : Authentification & Sécurité Mobile

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../services/auth_service.dart';

import '../../app/theme.dart';
import '../../widgets/griddle.dart';
class LoginScreen extends StatefulWidget {
  final AuthService authService;

  const LoginScreen({super.key, required this.authService});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();

  bool _obscurePassword = true;
  bool _isSubmitting = false;
  String? _errorMessage;

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  // Validation email inline
  String? _validateEmail(String? value) {
    if (value == null || value.trim().isEmpty) {
      return 'L adresse email est obligatoire';
    }
    final emailRegex = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');
    if (!emailRegex.hasMatch(value.trim())) {
      return 'Format d email invalide (ex: etudiant@essect.u-tunis.tn)';
    }
    return null;
  }

  // Validation mot de passe inline
  String? _validatePassword(String? value) {
    if (value == null || value.isEmpty) {
      return 'Le mot de passe est obligatoire';
    }
    if (value.length < 6 && _emailController.text.trim().toLowerCase() != 'hanene.chamakhi2022@gmail.com') {
      return 'Le mot de passe doit comporter au moins 6 caractères';
    }
    return null;
  }

  Future<void> _handleLogin() async {
    setState(() => _errorMessage = null);

    if (!_formKey.currentState!.validate()) return;

    setState(() => _isSubmitting = true);

    try {
      await widget.authService.signInWithEmailAndPassword(
        _emailController.text.trim(),
        _passwordController.text,
      );

      if (mounted) {
        final role = widget.authService.role;
        if (role == 'MERCHANT') {
          context.go('/merchant');
        } else {
          context.go('/student');
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = 'Identifiants invalides ou compte inexistant';
        });
      }
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  Future<void> _handleDemoLogin(String roleType) async {
    setState(() {
      _errorMessage = null;
      _isSubmitting = true;
    });

    try {
      await widget.authService.signInDemo(roleType);
      if (mounted) {
        if (roleType.toUpperCase() == 'MERCHANT') {
          context.go('/merchant');
        } else {
          context.go('/student');
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = 'Échec de la connexion démo';
        });
      }
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    const campusLime = AppTheme.red;
    const campusDark = AppTheme.cream;
    const campusCard = AppTheme.cream;
    const campusBorder = AppTheme.ink;

    return Scaffold(
      backgroundColor: campusDark,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
          child: Align(
            alignment: Alignment.topCenter,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // En-tête Griddle : même accroche que la page de connexion du site
                  Align(
                    alignment: Alignment.centerLeft,
                    child: Image.asset(
                      'assets/brand/logo-full.png',
                      height: 84,
                      filterQuality: FilterQuality.medium,
                      errorBuilder: (_, __, ___) => Text('CAMPUSSAVE', style: AppTheme.display(40, AppTheme.red)),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: Text('PLATEFORME OFFICIELLE ESSECT MONTFLEURY', style: AppTheme.eyebrow()),
                  ),
                  const SizedBox(height: 8),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: RichText(
                      text: TextSpan(
                        style: AppTheme.display(58),
                        children: [
                          const TextSpan(text: 'FAIT POUR\nÊTRE '),
                          TextSpan(text: 'PARTAGÉ.', style: AppTheme.display(58, AppTheme.red)),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: Text(
                      'Connectez-vous pour sauver les invendus alimentaires chauds et frais des commerces de Montfleury à prix dégressif.',
                      style: AppTheme.body(16, AppTheme.ink),
                    ),
                  ),
                  const SizedBox(height: 22),

                  // Carte de Connexion
                  Container(
                    padding: const EdgeInsets.all(22),
                    decoration: BoxDecoration(
                      color: campusCard,
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: campusBorder),
                    ),
                    child: Form(
                      key: _formKey,
                      autovalidateMode: AutovalidateMode.onUserInteraction,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Row(
                            children: const [
                              Expanded(child: Text('Connexion', style: TextStyle(color: AppTheme.ink, fontSize: 18, fontWeight: FontWeight.bold))),
                              GPill('Compte réel', icon: Icons.verified_user_outlined, color: AppTheme.leaf),
                            ],
                          ),
                          const SizedBox(height: 16),

                          if (_errorMessage != null) ...[
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                              decoration: BoxDecoration(
                                color: AppTheme.red.withValues(alpha: 0.15),
                                borderRadius: BorderRadius.circular(10),
                                border: Border.all(color: AppTheme.red.withValues(alpha: 0.5)),
                              ),
                              child: Row(
                                children: [
                                  const Icon(Icons.error_outline, color: AppTheme.red, size: 18),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      _errorMessage!,
                                      style: const TextStyle(color: AppTheme.red, fontSize: 13),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 14),
                          ],

                          // Champ Email
                          const Text(
                            'EMAIL UNIVERSITAIRE',
                            style: TextStyle(
                              color: AppTheme.muted,
                              fontSize: 13,
                              fontWeight: FontWeight.w600,
                              letterSpacing: 0.5,
                            ),
                          ),
                          const SizedBox(height: 6),
                          TextFormField(
                            controller: _emailController,
                            validator: _validateEmail,
                            style: const TextStyle(color: AppTheme.ink, fontSize: 14),
                            keyboardType: TextInputType.emailAddress,
                            decoration: InputDecoration(
                              hintText: 'etudiant@essect.u-tunis.tn',
                              hintStyle: const TextStyle(color: AppTheme.muted, fontSize: 13),
                              errorMaxLines: 2,
                              filled: true,
                              fillColor: AppTheme.paper,
                              contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                                borderSide: const BorderSide(color: campusBorder),
                              ),
                              enabledBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                                borderSide: const BorderSide(color: campusBorder),
                              ),
                              focusedBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                                borderSide: const BorderSide(color: campusLime),
                              ),
                            ),
                          ),
                          const SizedBox(height: 16),

                          // Champ Mot de passe
                          const Text(
                            'MOT DE PASSE',
                            style: TextStyle(
                              color: AppTheme.muted,
                              fontSize: 13,
                              fontWeight: FontWeight.w600,
                              letterSpacing: 0.5,
                            ),
                          ),
                          const SizedBox(height: 6),
                          TextFormField(
                            controller: _passwordController,
                            validator: _validatePassword,
                            obscureText: _obscurePassword,
                            style: const TextStyle(color: AppTheme.ink, fontSize: 14),
                            decoration: InputDecoration(
                              hintText: '••••••••',
                              hintStyle: const TextStyle(color: AppTheme.muted, fontSize: 13),
                              errorMaxLines: 2,
                              filled: true,
                              fillColor: AppTheme.paper,
                              contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                              suffixIcon: IconButton(
                                icon: Icon(
                                  _obscurePassword ? Icons.visibility_outlined : Icons.visibility_off_outlined,
                                  color: AppTheme.muted,
                                  size: 18,
                                ),
                                onPressed: () {
                                  setState(() => _obscurePassword = !_obscurePassword);
                                },
                              ),
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                                borderSide: const BorderSide(color: campusBorder),
                              ),
                              enabledBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                                borderSide: const BorderSide(color: campusBorder),
                              ),
                              focusedBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                                borderSide: const BorderSide(color: campusLime),
                              ),
                            ),
                          ),
                          const SizedBox(height: 20),

                          // Bouton Se Connecter
                          ElevatedButton(
                            onPressed: _isSubmitting ? null : _handleLogin,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: campusLime,
                              foregroundColor: AppTheme.cream,
                              padding: const EdgeInsets.symmetric(vertical: 14),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                              elevation: 0,
                            ),
                            child: _isSubmitting
                                ? const SizedBox(
                                    height: 18,
                                    width: 18,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      color: AppTheme.cream,
                                    ),
                                  )
                                : const Text(
                                    'Se connecter',
                                    style: TextStyle(
                                      fontWeight: FontWeight.bold,
                                      fontSize: 14,
                                    ),
                                  ),
                          ),
                          const SizedBox(height: 12),

                          // Bouton Inscription bien visible
                          OutlinedButton(
                            onPressed: _isSubmitting ? null : () => context.push('/register'),
                            style: OutlinedButton.styleFrom(
                              backgroundColor: AppTheme.paper,
                              foregroundColor: AppTheme.ink,
                              side: const BorderSide(color: AppTheme.ink, width: 1.5),
                              padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 14),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                            child: const Text(
                              'Pas encore de compte ? Créer un compte →',
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 13.5,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),

                  const SizedBox(height: 20),

                  // Section Kit de Démonstration 1-Clic
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: campusCard.withValues(alpha: 0.7),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: campusBorder),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Row(
                          children: [
                            Text('⚡', style: TextStyle(fontSize: 14)),
                            SizedBox(width: 6),
                            Text(
                              'MODE DÉMO · 1 CLIC, SANS MOT DE PASSE',
                              style: TextStyle(
                                color: AppTheme.muted,
                                fontSize: 13,
                                fontWeight: FontWeight.bold,
                                letterSpacing: 0.5,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            Expanded(
                              child: OutlinedButton(
                                onPressed: _isSubmitting ? null : () => _handleDemoLogin('student'),
                                style: OutlinedButton.styleFrom(
                                  side: const BorderSide(color: campusBorder),
                                  backgroundColor: campusDark,
                                  padding: const EdgeInsets.symmetric(vertical: 10),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                ),
                                child: const Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text('🎓', style: TextStyle(fontSize: 16)),
                                    SizedBox(height: 2),
                                    Text(
                                      'Étudiant',
                                      style: TextStyle(color: campusLime, fontWeight: FontWeight.bold, fontSize: 13),
                                    ),
                                    Text(
                                      'Yassine (EBUS)',
                                      style: TextStyle(color: AppTheme.muted, fontSize: 13),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: OutlinedButton(
                                onPressed: _isSubmitting ? null : () => _handleDemoLogin('merchant'),
                                style: OutlinedButton.styleFrom(
                                  side: const BorderSide(color: campusBorder),
                                  backgroundColor: campusDark,
                                  padding: const EdgeInsets.symmetric(vertical: 10),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                ),
                                child: const Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text('🏪', style: TextStyle(fontSize: 16)),
                                    SizedBox(height: 2),
                                    Text(
                                      'Commerçant',
                                      style: TextStyle(color: campusLime, fontWeight: FontWeight.bold, fontSize: 13),
                                    ),
                                    Text(
                                      'Baguette & Bag.',
                                      style: TextStyle(color: AppTheme.muted, fontSize: 13),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
