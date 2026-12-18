import 'package:dio/dio.dart';
import 'package:lidytalk/services/auth_service.dart';

class TranslationResult {
  final String translatedText;
  final String? model;
  final String? sourceLang;
  final String targetLang;
  final int? latencyMs;

  TranslationResult({
    required this.translatedText,
    this.model,
    this.sourceLang,
    required this.targetLang,
    this.latencyMs,
  });

  factory TranslationResult.fromJson(Map<String, dynamic> json) {
    return TranslationResult(
      translatedText: json['translatedText'] ?? '',
      model: json['model'] as String?,
      sourceLang: json['sourceLang'] as String?,
      targetLang: json['targetLang'] ?? '',
      latencyMs: json['latencyMs'] is int ? json['latencyMs'] as int : null,
    );
  }
}

class TranslationService {
  final Dio _dio = AuthService().dio;

  Future<TranslationResult> translate({
    required String text,
    required String targetLang,
    String sourceLang = 'auto',
  }) async {
    final response = await _dio.post(
      '/translator/translate',
      options: Options(receiveTimeout: const Duration(seconds: 90)),
      data: {
        'text': text,
        'targetLang': targetLang,
        'sourceLang': sourceLang,
      },
    );
    if ((response.statusCode == 200 || response.statusCode == 201) && response.data is Map<String, dynamic>) {
      return TranslationResult.fromJson(response.data as Map<String, dynamic>);
    }
    // If server returns non-200, throw DioException to be handled by caller
    throw DioException(
      requestOptions: response.requestOptions,
      response: response,
      error: 'Translation failed with status ${response.statusCode}',
      type: DioExceptionType.badResponse,
    );
  }
}
