import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Bootstrap the application.
/// Initializes all foundational dependencies, logging, and crashlytics.
Future<void> bootstrap(Widget Function() builder) async {
  WidgetsFlutterBinding.ensureInitialized();
  
  // TODO: Initialize local storage, analytics, crashlytics, etc.

  runApp(ProviderScope(child: builder()));
}
