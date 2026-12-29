import 'package:flutter_test/flutter_test.dart';
import 'package:social_video_platform/main.dart';

void main() {
  testWidgets('shows the Social Video Platform home screen', (tester) async {
    await tester.pumpWidget(const SocialVideoPlatformApp());
    expect(find.text('Social Video Platform'), findsOneWidget);
    expect(find.text('Create. Share. Connect.'), findsOneWidget);
  });
}
