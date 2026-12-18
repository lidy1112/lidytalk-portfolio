import { Injectable } from '@nestjs/common';
import { I18nService as NestI18nService } from 'nestjs-i18n';
import { I18nContext } from 'nestjs-i18n';

@Injectable()
export class I18nService {
  constructor(private readonly i18n: NestI18nService) {}

  // Fallback translations if nestjs-i18n fails
  private translations = {
    en: {
      common: {
        welcome: 'Welcome to LidyTalk'
      },
      auth: {
        verification: {
          success: 'Your email has been successfully verified.',
          failed: 'Email verification failed.',
          alreadyVerified: 'This email has already been verified.',
          invalidToken: 'Invalid or expired verification token.',
          missingToken: 'Missing verification token.'
        },
        login: {
          success: 'Login successful.',
          failed: 'Invalid email or password.'
        },
        registration: {
          success: 'Registration successful.',
          emailTaken: 'Email is already registered.',
          nicknameTaken: 'Nickname is already taken.',
          userIdTaken: 'This ID is already taken.',
          phoneTaken: 'Phone number is already registered.',
          alreadyRegistered: 'User already registered.',
          emailNotVerified: 'Email not verified. Please verify your email first.',
          userNotFound: 'User not found. Please verify email first.',
          genericError: 'Failed to register user. Please try again later.'
        },
        passwordReset: {
          emailSent: 'If your email exists in our system, you will receive a password reset link.',
          success: 'Your password has been successfully reset.',
          invalidToken: 'Invalid or expired password reset token.'
        }
      }
    },
    ko: {
      common: {
        welcome: 'LidyTalk에 오신 것을 환영합니다'
      },
      auth: {
        verification: {
          success: '이메일이 성공적으로 인증되었습니다.',
          failed: '이메일 인증에 실패했습니다.',
          alreadyVerified: '이 이메일은 이미 인증되었습니다.',
          invalidToken: '유효하지 않거나 만료된 인증 토큰입니다.',
          missingToken: '인증 토큰이 누락되었습니다.'
        },
        login: {
          success: '로그인에 성공했습니다.',
          failed: '이메일 또는 비밀번호가 잘못되었습니다.'
        },
        registration: {
          success: '회원가입에 성공했습니다.',
          emailTaken: '이미 등록된 이메일입니다.',
          nicknameTaken: '이미 사용 중인 닉네임입니다.',
          userIdTaken: '이미 사용 중인 ID입니다.',
          phoneTaken: '이미 등록된 전화번호입니다.',
          alreadyRegistered: '이미 등록된 사용자입니다.',
          emailNotVerified: '이메일이 인증되지 않았습니다. 먼저 이메일을 인증해 주세요.',
          userNotFound: '사용자를 찾을 수 없습니다. 먼저 이메일을 인증해 주세요.',
          genericError: '회원가입에 실패했습니다. 나중에 다시 시도해 주세요.'
        },
        passwordReset: {
          emailSent: '시스템에 이메일이 있는 경우 비밀번호 재설정 링크가 전송됩니다.',
          success: '비밀번호가 성공적으로 재설정되었습니다.',
          invalidToken: '유효하지 않거나 만료된 비밀번호 재설정 토큰입니다.'
        }
      }
    }
  };

  /**
   * Translate a key with optional arguments
   * @param key The translation key
   * @param args Optional arguments for the translation
   * @param lang Optional language override
   * @returns The translated string
   */
  translate(key: string, args?: Record<string, any>, lang?: string): string {
    try {
      // Try to use nestjs-i18n first
      return this.i18n.translate(key, {
        args: args,
        lang: lang
      });
    } catch (error) {
      // Fallback to local translations
      const language = lang || this.getCurrentLang();
      const path = key.split('.');
      let result = this.translations[language];

      if (!result) {
        result = this.translations['en']; // Default to English if language not found
      }

      for (const segment of path) {
        if (!result || !result[segment]) {
          return key; // Return the key itself if translation not found
        }
        result = result[segment];
      }

      if (typeof result !== 'string') {
        return key;
      }

      // Handle variable substitution
      if (args) {
        return result.replace(/{{(\w+)}}/g, (_, match) => {
          return args[match] || `{{${match}}}`;
        });
      }

      return result;
    }
  }

  /**
   * Alias method - same functionality as translate
   */
  t(key: string, args?: Record<string, any>, lang?: string): string {
    return this.translate(key, args, lang);
  }

  /**
   * Get the current language from the I18nContext
   * @returns The current language code
   */
  getCurrentLang(): string {
    return I18nContext.current()?.lang || 'en';
  }

  /**
   * Get all available languages
   * @returns Array of available language codes
   */
  getLanguages(): string[] {
    return ['en', 'ko'];
  }
}
