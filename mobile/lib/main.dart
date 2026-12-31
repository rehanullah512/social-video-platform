import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import 'auth_service.dart';
import 'profile_screen.dart';
import 'creator_discovery_screen.dart';
import 'privacy_settings_screen.dart';
import 'feed_screen.dart';

void main() => runApp(const SocialVideoPlatformApp());

class SocialVideoPlatformApp extends StatefulWidget {
  const SocialVideoPlatformApp({super.key, this.initialLocale});

  final Locale? initialLocale;

  @override
  State<SocialVideoPlatformApp> createState() => _SocialVideoPlatformAppState();
}

class _SocialVideoPlatformAppState extends State<SocialVideoPlatformApp> {
  final AuthService _auth = AuthService();
  Locale? _locale;
  Map<String, dynamic>? _user;
  bool _loading = true;
  String? _startupError;

  @override
  void initState() {
    super.initState();
    _locale = widget.initialLocale;
    _restoreSession();
  }

  Future<void> _restoreSession() async {
    try {
      final user = await _auth.restoreSession();
      if (mounted) setState(() => _user = user);
    } catch (_) {
      if (mounted) {
        setState(() => _startupError =
            'Could not contact the server. Check your connection and try again.');
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _setLocale(Locale locale) => setState(() => _locale = locale);

  void _onAuthenticated(Map<String, dynamic> user) {
    setState(() {
      _user = user;
      _startupError = null;
    });
  }

  Future<void> _logout() async {
    await _auth.logout();
    if (mounted) setState(() => _user = null);
  }

  @override
  Widget build(BuildContext context) {
    const brand = Color(0xFF1769FF);
    return MaterialApp(
      title: 'Social Video Platform',
      debugShowCheckedModeBanner: false,
      locale: _locale,
      supportedLocales: const [Locale('en'), Locale('ur')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: brand),
        useMaterial3: true,
      ),
      darkTheme: ThemeData(
        colorScheme: ColorScheme.fromSeed(
          seedColor: brand,
          brightness: Brightness.dark,
        ),
        useMaterial3: true,
      ),
      home: _loading
          ? const Scaffold(body: Center(child: CircularProgressIndicator()))
          : HomeScreen(
              auth: _auth,
              user: _user,
              startupError: _startupError,
              onAuthenticated: _onAuthenticated,
              onLogout: _logout,
              onLocaleChanged: _setLocale,
            ),
    );
  }
}

class HomeScreen extends StatelessWidget {
  const HomeScreen({
    super.key,
    required this.auth,
    required this.user,
    required this.startupError,
    required this.onAuthenticated,
    required this.onLogout,
    required this.onLocaleChanged,
  });

  final AuthService auth;
  final Map<String, dynamic>? user;
  final String? startupError;
  final ValueChanged<Map<String, dynamic>> onAuthenticated;
  final VoidCallback onLogout;
  final ValueChanged<Locale> onLocaleChanged;

  @override
  Widget build(BuildContext context) {
    final isUrdu = Localizations.localeOf(context).languageCode == 'ur';
    final signedIn = user != null;
    final title = isUrdu ? 'سوشل ویڈیو پلیٹ فارم' : 'Social Video Platform';
    final tagline = isUrdu ? 'بنائیں۔ شیئر کریں۔ جڑیں۔' : 'Create. Share. Connect.';
    final description = isUrdu
        ? 'آپ کی تخلیق کاروں کی ویڈیو کمیونٹی یہاں سے شروع ہوتی ہے۔'
        : 'Your creator-first video community starts here.';

    return Scaffold(
      appBar: AppBar(
        title: Text(title),
        actions: [
          PopupMenuButton<String>(
            tooltip: isUrdu ? 'زبان منتخب کریں' : 'Choose language',
            icon: const Icon(Icons.language),
            onSelected: (value) => onLocaleChanged(Locale(value)),
            itemBuilder: (context) => [
              const PopupMenuItem(value: 'en', child: Text('English')),
              const PopupMenuItem(value: 'ur', child: Text('اردو')),
            ],
          ),
        ],
      ),
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 440),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.play_circle_fill, size: 76),
                const SizedBox(height: 18),
                Text(tagline,
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.headlineSmall),
                const SizedBox(height: 8),
                Text(description, textAlign: TextAlign.center),
                const SizedBox(height: 24),
                if (startupError != null) ...[
                  _Notice(message: startupError!, isError: true),
                  const SizedBox(height: 12),
                ],
                if (!auth.isConfigured && !signedIn) ...[
                  const _Notice(
                    message: 'Account services are not connected yet. The app must be built with the HTTPS API_BASE_URL setting before registration and login can be used.',
                  ),
                  const SizedBox(height: 16),
                ],
                if (signedIn) ...[
                  Card(
                    child: ListTile(
                      leading: const CircleAvatar(child: Icon(Icons.person)),
                      title: Text((user?['display_name'] as String?) ??
                          (user?['username'] as String?) ??
                          'Your account'),
                      subtitle: Text((user?['email'] as String?) ?? ''),
                    ),
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: () => _openProfile(context),
                    icon: const Icon(Icons.edit_outlined),
                    label: const Text('Edit profile'),
                  ),
                  const SizedBox(height: 8),
                  OutlinedButton.icon(
                    onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(
                      builder: (_) => FeedScreen(auth: auth),
                    )),
                    icon: const Icon(Icons.play_circle_outline),
                    label: const Text('Open video feed'),
                  ),
                  const SizedBox(height: 8),
                  OutlinedButton.icon(
                    onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(
                      builder: (_) => CreatorDiscoveryScreen(auth: auth),
                    )),
                    icon: const Icon(Icons.people_alt_outlined),
                    label: const Text('Discover creators'),
                  ),
                  const SizedBox(height: 8),
                  OutlinedButton.icon(
                    onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(
                      builder: (_) => PrivacySettingsScreen(auth: auth),
                    )),
                    icon: const Icon(Icons.shield_outlined),
                    label: const Text('Privacy and safety'),
                  ),
                  const SizedBox(height: 8),
                  FilledButton.tonalIcon(
                    onPressed: onLogout,
                    icon: const Icon(Icons.logout),
                    label: const Text('Log out'),
                  ),
                ] else ...[
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      onPressed: () => _openAuth(context, register: false),
                      child: const Text('Log in'),
                    ),
                  ),
                  const SizedBox(height: 10),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton(
                      onPressed: () => _openAuth(context, register: true),
                      child: const Text('Create account'),
                    ),
                  ),
                ],
                const SizedBox(height: 16),
                Text(
                  isUrdu ? 'زبان: اردو' : 'Language: English',
                  textDirection: isUrdu ? TextDirection.rtl : TextDirection.ltr,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _openProfile(BuildContext context) {
    Navigator.of(context).push(MaterialPageRoute<void>(
      builder: (_) => ProfileScreen(
        auth: auth,
        user: user!,
        onUpdated: onAuthenticated,
      ),
    ));
  }

  void _openAuth(BuildContext context, {required bool register}) {
    Navigator.of(context).push(MaterialPageRoute<void>(
      builder: (_) => AuthScreen(
        auth: auth,
        register: register,
        onAuthenticated: onAuthenticated,
      ),
    ));
  }
}

class AuthScreen extends StatefulWidget {
  const AuthScreen({
    super.key,
    required this.auth,
    required this.register,
    required this.onAuthenticated,
  });

  final AuthService auth;
  final bool register;
  final ValueChanged<Map<String, dynamic>> onAuthenticated;

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  final _formKey = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _username = TextEditingController();
  final _displayName = TextEditingController();
  bool _busy = false;
  bool _obscure = true;
  String? _error;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    _username.dispose();
    _displayName.dispose();
    super.dispose();
  }

  String? _required(String? value) =>
      value == null || value.trim().isEmpty ? 'This field is required.' : null;

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final user = widget.register
          ? await widget.auth.register(
              email: _email.text,
              password: _password.text,
              username: _username.text,
              displayName: _displayName.text,
            )
          : await widget.auth.login(
              email: _email.text,
              password: _password.text,
            );
      widget.onAuthenticated(user);
      if (mounted) Navigator.of(context).pop();
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final title = widget.register ? 'Create your account' : 'Welcome back';
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 440),
            child: Form(
              key: _formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (widget.register) ...[
                    TextFormField(
                      controller: _displayName,
                      decoration: const InputDecoration(
                        labelText: 'Display name',
                        prefixIcon: Icon(Icons.badge_outlined),
                        border: OutlineInputBorder(),
                      ),
                      validator: (value) {
                        if (value != null && value.length > 80) {
                          return 'Use 80 characters or fewer.';
                        }
                        return null;
                      },
                    ),
                    const SizedBox(height: 14),
                    TextFormField(
                      controller: _username,
                      decoration: const InputDecoration(
                        labelText: 'Username (optional)',
                        prefixIcon: Icon(Icons.alternate_email),
                        border: OutlineInputBorder(),
                      ),
                      validator: (value) {
                        if (value == null || value.trim().isEmpty) return null;
                        if (!RegExp(r'^[a-zA-Z0-9_.]{3,30}$').hasMatch(value.trim())) {
                          return 'Use 3–30 letters, numbers, dots or underscores.';
                        }
                        return null;
                      },
                    ),
                    const SizedBox(height: 14),
                  ],
                  TextFormField(
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    autofillHints: const [AutofillHints.username, AutofillHints.email],
                    decoration: const InputDecoration(
                      labelText: 'Email address',
                      prefixIcon: Icon(Icons.email_outlined),
                      border: OutlineInputBorder(),
                    ),
                    validator: (value) {
                      if (_required(value) != null) return _required(value);
                      if (!RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$')
                          .hasMatch(value!.trim())) {
                        return 'Enter a valid email address.';
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _password,
                    obscureText: _obscure,
                    autofillHints: [
                      widget.register
                          ? AutofillHints.newPassword
                          : AutofillHints.password,
                    ],
                    decoration: InputDecoration(
                      labelText: 'Password',
                      prefixIcon: const Icon(Icons.lock_outline),
                      border: const OutlineInputBorder(),
                      suffixIcon: IconButton(
                        tooltip: _obscure ? 'Show password' : 'Hide password',
                        onPressed: () => setState(() => _obscure = !_obscure),
                        icon: Icon(_obscure
                            ? Icons.visibility_outlined
                            : Icons.visibility_off_outlined),
                      ),
                    ),
                    validator: (value) {
                      if (_required(value) != null) return _required(value);
                      if (value!.length < 12 || value.length > 128) {
                        return 'Password must be 12–128 characters.';
                      }
                      return null;
                    },
                  ),
                  if (_error != null) ...[
                    const SizedBox(height: 14),
                    _Notice(message: _error!, isError: true),
                  ],
                  const SizedBox(height: 20),
                  FilledButton(
                    onPressed: _busy ? null : _submit,
                    child: _busy
                        ? const SizedBox(
                            height: 20,
                            width: 20,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : Text(widget.register ? 'Create account' : 'Log in'),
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

class _Notice extends StatelessWidget {
  const _Notice({required this.message, this.isError = false});

  final String message;
  final bool isError;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: isError ? scheme.errorContainer : scheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(
        message,
        style: TextStyle(
          color: isError ? scheme.onErrorContainer : scheme.onSurface,
        ),
      ),
    );
  }
}
