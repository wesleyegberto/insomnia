import type { IconProp } from '@fortawesome/fontawesome-svg-core';
import type { GitCredentials } from 'insomnia-data';
import type { GitAuth } from 'isomorphic-git';

/**
 * Supported Git remote provider types
 */
export type GitRemoteProviderType = 'native';

/**
 * Base configuration for all providers
 */
export interface BaseProviderConfig {
  type: GitRemoteProviderType;
  displayName: string;
  description?: string;
  iconName?: IconProp; // For UI rendering
}

/**
 * Native system credential provider configuration
 * Delegates to the OS git credential manager
 */
export interface NativeProviderConfig extends BaseProviderConfig {
  type: 'native';
}

/**
 * Discriminated union of all provider configs
 */
export type GitRemoteProviderConfig = NativeProviderConfig;

/**
 * URL validation result
 */
export interface ValidationResult {
  valid: boolean;
  error?: string;
  suggestion?: string; // Suggested fix if invalid
}

/**
 * Git Remote Provider interface
 * All providers must implement this interface
 */
export interface GitRemoteProvider<TConfig extends BaseProviderConfig = BaseProviderConfig> {
  /** Provider configuration */
  readonly config: TConfig;

  /**
   * Validate if a Git URL is compatible with this provider
   */
  validateUrl(url: string): Promise<ValidationResult>;

  /**
   * Validate that a credential is currently accepted by the remote provider.
   * Should throw an error starting with `HTTP Error: 4xx` on auth failures so
   * the re-auth banner can detect it.  Falls back to `fetchRemoteBranches` for
   * providers that don't implement this method.
   */
  validateCredentials?(credential: GitCredentials): Promise<void>;

  /**
   * Prepare auth callback for isomorphic-git
   * Converts credential to format expected by isomorphic-git
   */
  authCallback(
    credential: GitCredentials,
    url?: string,
    repoPath?: string,
    options?: GitAuthOptions,
  ): Promise<GitAuth> | GitAuth;

  /**
   * Prepare auth failure callback for isomorphic-git
   * Handles token refresh on auth failures. `url` and `auth` are the remote URL
   * and the credentials the server just rejected.
   */
  authFailureCallback(
    credential: any,
    url?: string,
    auth?: GitAuth,
    repoPath?: string,
    options?: GitAuthOptions,
  ): Promise<GitAuth> | GitAuth | void | Promise<void>;

  /**
   * Called after the server accepted the credentials returned by authCallback
   * (or authFailureCallback). Optional — only providers that need to persist or
   * confirm credentials externally implement it.
   */
  authSuccessCallback?(credential: GitCredentials, url: string, auth: GitAuth, repoPath?: string): Promise<void> | void;
}

/** How a git operation may authenticate. */
export interface GitAuthOptions {
  /**
   * False for background operations (e.g. the periodic fetch): providers must not
   * start interactive sign-ins or show sign-in UI. Defaults to true.
   */
  interactive?: boolean;
}

export interface GitProviderOption {
  id: GitRemoteProviderType;
  type: GitRemoteProviderType;
  displayName: string;
  description?: string;
  iconName?: IconProp;
}
