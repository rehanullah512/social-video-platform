import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:social_video_platform/main.dart';

void main() {
  testWidgets('shows the English home screen by default', (tester) async {
    await tester.pumpWidget(const SocialVideoPlatformApp());
    expect(find.text('Social Video Platform'), findsOneWidget);
    expect(find.text('Create. Share. Connect.'), findsOneWidget);
    expect(find.text('Language: English'), findsOneWidget);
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
    await tester.tap(find.byIcon(Icons.language));
    await tester.pumpAndSettle();
    await tester.tap(find.text('اردو'));
    await tester.pumpAndSettle();
    expect(find.text('سوشل ویڈیو پلیٹ فارم'), findsOneWidget);
  });
}
