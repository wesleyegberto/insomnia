/**
 * Git Remote Providers Module
 *
 * This module provides a unified system for handling Git authentication
 * across different Git hosting providers (only the native system git provider remains)
 *
 * Main exports:
 * - initializeGitRemoteProviders: Initialize built-in providers
 * - Provider classes: NativeProvider
 * - Types: All TypeScript interfaces and types
 */

// Export types
export type {
  GitRemoteProviderType,
  BaseProviderConfig,
  NativeProviderConfig,
  GitRemoteProviderConfig,
  GitRemoteProvider,
  ValidationResult,
} from './types';

// Export provider implementations
export { NativeProvider } from './native';

import { NativeProvider } from './native';
import { gitRemoteProviderRegistry } from './registry';

/**
 * Initialize the built-in Git remote providers.
 *
 * Only the native provider (credentials resolved by the system git credential manager) is
 * registered: the app never talks to GitHub/GitLab APIs or to Insomnia services for Git auth.
 */
export function initializeGitRemoteProviders(): void {
  gitRemoteProviderRegistry.register(
    new NativeProvider({
      type: 'native',
      displayName: 'System Git Credentials',
      description: 'Use the credentials configured in your system git credential manager',
      iconName: ['fab', 'git-alt'],
    }),
  );
}
