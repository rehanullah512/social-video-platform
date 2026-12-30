import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

void main() => runApp(const SocialVideoPlatformApp());

class SocialVideoPlatformApp extends StatefulWidget {
  const SocialVideoPlatformApp({super.key, this.initialLocale});

  final Locale? initialLocale;

  @override
  State<SocialVideoPlatformApp> createState() => _SocialVideoPlatformAppState();
}

class _SocialVideoPlatformAppState extends State<SocialVideoPlatformApp> {
  Locale? _locale;

  @override
  void initState() {
    super.initState();
    _locale = widget.initialLocale;
  }

  void _setLocale(Locale locale) => setState(() => _locale = locale);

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
      home: HomeScreen(onLocaleChanged: _setLocale),
    );
  }
}

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key, required this.onLocaleChanged});

  final ValueChanged<Locale> onLocaleChanged;

  @override
  Widget build(BuildContext context) {
    final isUrdu = Localizations.localeOf(context).languageCode == 'ur';
    final direction = Directionality.of(context);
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
              PopupMenuItem(value: 'en', child: const Text('English')),
              PopupMenuItem(value: 'ur', child: const Text('اردو')),
            ],
          ),
        ],
      ),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.play_circle_fill, size: 72),
              const SizedBox(height: 16),
              Text(
                tagline,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              const SizedBox(height: 8),
              Text(description, textAlign: TextAlign.center),
              const SizedBox(height: 12),
              Text(
                isUrdu ? 'زبان: اردو' : 'Language: English',
                textDirection: direction,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
