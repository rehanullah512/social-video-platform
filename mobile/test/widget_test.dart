import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:social_video_platform/auth_service.dart';
import 'package:social_video_platform/main.dart';
import 'package:social_video_platform/profile_screen.dart';
import 'package:social_video_platform/creator_discovery_screen.dart';
import 'package:social_video_platform/privacy_settings_screen.dart';
import 'package:social_video_platform/feed_screen.dart';

void main() {
  testWidgets('shows the English home screen and account entry points', (tester) async {
    await tester.pumpWidget(const SocialVideoPlatformApp());
    await tester.pumpAndSettle();

    expect(find.text('Social Video Platform'), findsOneWidget);
    expect(find.text('Create. Share. Connect.'), findsOneWidget);
    expect(find.text('Language: English'), findsOneWidget);
    expect(find.text('Log in'), findsOneWidget);
    expect(find.text('Create account'), findsOneWidget);
  });

  testWidgets('renders Urdu strings and right-to-left direction', (tester) async {
    await tester.pumpWidget(
      const SocialVideoPlatformApp(initialLocale: Locale('ur')),
    );
    await tester.pumpAndSettle();

    expect(find.text('سوشل ویڈیو پلیٹ فارم'), findsOneWidget);
    expect(find.text('بنائیں۔ شیئر کریں۔ جڑیں۔'), findsOneWidget);
    expect(find.text('زبان: اردو'), findsOneWidget);
    expect(
      Directionality.of(tester.element(find.text('زبان: اردو'))),
      TextDirection.rtl,
    );
  });

  testWidgets('allows switching from English to Urdu', (tester) async {
    await tester.pumpWidget(const SocialVideoPlatformApp());
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.language));
    await tester.pumpAndSettle();
    await tester.tap(find.text('اردو'));
    await tester.pumpAndSettle();
    expect(find.text('سوشل ویڈیو پلیٹ فارم'), findsOneWidget);
  });

  testWidgets('opens registration and validates required fields', (tester) async {
    await tester.pumpWidget(const SocialVideoPlatformApp());
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(OutlinedButton, 'Create account'));
    await tester.pumpAndSettle();

    expect(find.text('Create your account'), findsOneWidget);
    await tester.tap(find.widgetWithText(FilledButton, 'Create account'));
    await tester.pumpAndSettle();

    expect(find.text('This field is required.'), findsNWidgets(2));
    expect(find.text('Password must be 12–128 characters.'), findsNothing);
  });

  testWidgets('login form rejects invalid email and short password', (tester) async {
    await tester.pumpWidget(const SocialVideoPlatformApp());
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Log in'));
    await tester.pumpAndSettle();

    await tester.enterText(find.widgetWithText(TextFormField, 'Email address'), 'not-an-email');
    await tester.enterText(find.widgetWithText(TextFormField, 'Password'), 'short');
    await tester.tap(find.widgetWithText(FilledButton, 'Log in'));
    await tester.pumpAndSettle();

    expect(find.text('Enter a valid email address.'), findsOneWidget);
    expect(find.text('Password must be 12–128 characters.'), findsOneWidget);
  });

  testWidgets('creator discovery rejects invalid usernames before network access', (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: CreatorDiscoveryScreen(auth: AuthService()),
    ));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField), 'invalid username');
    await tester.tap(find.widgetWithText(FilledButton, 'Search'));
    await tester.pumpAndSettle();

    expect(
      find.text('Enter a valid username (3–30 letters, numbers, dots or underscores).'),
      findsOneWidget,
    );
  });

  testWidgets('feed screen explains when the API is not configured', (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: FeedScreen(auth: AuthService()),
    ));
    await tester.pumpAndSettle();

    expect(find.textContaining('API is not configured'), findsOneWidget);
    expect(find.text('Try again'), findsOneWidget);
  });

  testWidgets('privacy screen validates block and mute usernames', (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: PrivacySettingsScreen(auth: AuthService()),
    ));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField), 'bad username');
    await tester.tap(find.widgetWithText(OutlinedButton, 'Block'));
    await tester.pumpAndSettle();

    expect(
      find.text('Enter a valid username (3–30 letters, numbers, dots or underscores).'),
      findsOneWidget,
    );
  });

  testWidgets('profile editor validates username format', (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: ProfileScreen(
        auth: AuthService(),
        user: {
          'id': 'test-user',
          'email': 'creator@example.test',
          'display_name': 'Creator',
          'username': 'creator_01',
        },
        onUpdated: (_) {},
      ),
    ));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField).last, 'invalid username');
    await tester.tap(find.text('Save profile'));
    await tester.pumpAndSettle();

    expect(
      find.text('Username must be 3–30 letters, numbers, dots or underscores.'),
      findsOneWidget,
    );
  });
}
