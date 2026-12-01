// This is a basic Flutter widget test.
//
// To perform an interaction with a widget in your test, use the WidgetTester
// utility in the flutter_test package. For example, you can send tap and scroll
// gestures. You can also use WidgetTester to find child widgets in the widget
// tree, read text, and verify that the values of widget properties are correct.

import 'package:flutter_test/flutter_test.dart';

import 'package:doctorly_app/core/api_config.dart';
import 'package:doctorly_app/models/user_model.dart';

void main() {
  test('uses the Android emulator API URL by default', () {
    expect(ApiConfig.baseUrl, 'http://10.0.2.2:3000/api');
  });

  test('parses backend user JSON and serializes nullable fields', () {
    final user = UserModel.fromJson({
      'id': 7,
      'fullName': 'Nguyen Van A',
      'email': 'a@example.com',
      'role': 'user',
      'status': 'active',
    });

    expect(user.role, 'user');
    expect(user.toJson()['phone'], isNull);
  });
}
