import 'package:flutter/material.dart';

void main() => runApp(const SocialVideoPlatformApp());

class SocialVideoPlatformApp extends StatelessWidget {
  const SocialVideoPlatformApp({super.key});
  @override
  Widget build(BuildContext context) {
    const brand = Color(0xFF1769FF);
    return MaterialApp(
      title: 'Social Video Platform',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: brand), useMaterial3: true),
      darkTheme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: brand, brightness: Brightness.dark), useMaterial3: true),
      home: const HomeScreen(),
    );
  }
}

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Social Video Platform')),
    body: Center(child: Padding(
      padding: const EdgeInsets.all(24),
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        const Icon(Icons.play_circle_fill, size: 72),
        const SizedBox(height: 16),
        Text('Create. Share. Connect.', style: Theme.of(context).textTheme.headlineSmall),
        const SizedBox(height: 8),
        const Text('Your creator-first video community starts here.'),
      ]),
    )),
  );
}
