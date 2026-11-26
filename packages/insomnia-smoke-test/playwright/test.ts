/* eslint-disable no-empty-pattern */
// Read more about creating fixtures https://playwright.dev/docs/test-fixtures
import { execFileSync } from 'node:child_process';
import path from 'node:path';

import type { ElectronApplication, PlaywrightWorkerArgs, TraceMode } from '@playwright/test';
import { test as baseTest } from '@playwright/test';

import type { EnvOptions } from './launch';
import { launchInsomnia, liveApps } from './launch';
import { InsomniaApp } from './pages';
import { randomDataPath, seedProject, seedSettings } from './paths';

/**
 * Kills a process and all of its descendants. A plain `process.kill()` only signals
 * the top-level Electron process; its GPU/utility/renderer helper processes can survive
 * (reparented) and keep holding onto stdio pipes inherited from this worker process,
 * which then never sees EOF and hangs past Playwright's "Worker teardown timeout"
 * even though every test already reported as passed.
 */
function killProcessTree(pid: number): void {
  if (process.platform === 'win32') {
    try {
      execFileSync('taskkill', ['/pid', String(pid), '/T', '/F']);
    } catch {}
    return;
  }
  let childPids: number[] = [];
  try {
    childPids = execFileSync('pgrep', ['-P', String(pid)])
      .toString()
      .split('\n')
      .filter(Boolean)
      .map(Number);
  } catch {
    // pgrep exits non-zero and prints nothing when a process has no children
  }
  childPids.forEach(killProcessTree);
  try {
    process.kill(pid, 'SIGKILL');
  } catch {}
}

// Throw an error if the condition fails
// > Not providing an inline default argument for message as the result is smaller
export function invariant(
  condition: any,
  // Can provide a string, or a function that returns a string for cases where
  // the message takes a fair amount of effort to compute
  message?: string | (() => string),
): asserts condition {
  if (condition) {
    return;
  }
  // Condition not passed

  throw new Error(typeof message === 'function' ? message() : message);
}

export const test = baseTest.extend<{
  app: ElectronApplication;
  dataPath: string;
  fixturesPath: string;
  userConfig: {
    skipOnboarding: boolean;
    vaultKey?: string;
    vaultSalt?: string;
  };
  insomnia: InsomniaApp;
}>({
  app: async ({ playwright, trace, dataPath, userConfig }, use, testInfo) => {
    const echoServer = 'http://localhost:4010';

    const options: EnvOptions = {
      INSOMNIA_DATA_PATH: dataPath,
      INSOMNIA_API_URL: echoServer,
      INSOMNIA_APP_WEBSITE_URL: echoServer + '/website',
      INSOMNIA_AI_URL: echoServer + '/ai',
      INSOMNIA_GITHUB_REST_API_URL: echoServer + '/github-api/rest',
      INSOMNIA_GITHUB_API_URL: echoServer + '/github-api/graphql',
      INSOMNIA_GITLAB_API_URL: echoServer + '/gitlab-api',
      INSOMNIA_UPDATES_URL: echoServer || 'https://updates.insomnia.rest',
      INSOMNIA_MOCK_API_URL: 'https://mock-stage.insomnia.run',
      // Empty string (not "false") so the renderer's `if (skipOnboarding)` guard is falsy
      // and onboarding flows can be exercised; "false" would be a truthy string.
      INSOMNIA_SKIP_ONBOARDING: userConfig.skipOnboarding ? 'true' : '',
      INSOMNIA_VAULT_KEY: userConfig.vaultKey || '',
      INSOMNIA_VAULT_SALT: userConfig.vaultSalt || '',
    };

    const electronApp = await launchInsomnia(playwright, options);
    // Stash the launch options on the app so InsomniaApp.relaunch() can reuse them
    // without re-deriving env from fixtures.
    const stashed = electronApp as ElectronApplication & {
      __launchEnv?: EnvOptions;
      __playwright?: PlaywrightWorkerArgs['playwright'];
    };
    stashed.__launchEnv = options;
    stashed.__playwright = playwright;

    const appContext = electronApp.context();

    const traceMode: TraceMode = typeof trace === 'string' ? (trace as TraceMode) : trace.mode;

    const defaultTraceOptions = { screenshots: true, snapshots: true, sources: true };
    const traceOptions =
      typeof trace === 'string' ? defaultTraceOptions : { ...defaultTraceOptions, ...trace, mode: undefined };
    const captureTrace =
      traceMode === 'on' ||
      traceMode === 'retain-on-failure' ||
      (traceMode === 'on-first-retry' && testInfo.retry === 1);

    if (captureTrace) {
      await appContext.tracing.start(traceOptions);
    }

    let testFailed = false;
    try {
      await use(electronApp);
    } catch (error) {
      testFailed = true;
      throw error;
    } finally {
      // set testFailed to true if the test timed out or failed
      testFailed = testFailed || testInfo.status === 'timedOut' || testInfo.status === 'failed';
      const isTrace =
        traceMode === 'on' ||
        (traceMode === 'retain-on-failure' && testFailed) ||
        (traceMode === 'on-first-retry' && testInfo.retry === 1);

      // Use a different name rather than the default trace.zip to avoid overwriting the trace.
      // Refer: https://github.com/microsoft/playwright/issues/35005
      // Keep the title out of the file name: it can contain characters such as ":" that
      // actions/upload-artifact rejects. outputDir is already unique per test and retry.
      // Discard the trace if not needed
      // The app may have been relaunched during the test (e.g. insomnia.relaunch()), which closes
      // the original Electron process and invalidates appContext. Guard against that here.
      try {
        await (isTrace
          ? appContext.tracing.stop({
              path: path.join(testInfo.outputDir, `trace-${testInfo.status}.zip`),
            })
          : appContext.tracing.stop());
      } catch {
        // Original app was closed by relaunch(); tracing on the new app is not captured.
      }
    }

    // Close any apps that are still alive (e.g. relaunched copies). Snapshot
    // first: close() fires the 'close' listener which calls liveApps.delete(),
    // so iterating the live Set would skip un-visited entries.
    for (const live of Array.from(liveApps)) {
      try {
        await Promise.race([
          live.close().catch(() => {}),
          new Promise<void>((_, reject) => setTimeout(() => reject(new Error('close timeout')), 5000)),
        ]);
      } catch {
        const pid = live.process().pid;
        try {
          if (pid === undefined) {
            throw new Error('no pid to kill');
          }
          killProcessTree(pid);
        } catch {
          try {
            live.process().kill();
          } catch {}
        }
      }
    }

  },
  page: async ({ app }, use) => {
    // The plugin window is created after the main window's did-finish-load, so
    // firstWindow() always returns the main app window.
    const page = await app.firstWindow({ timeout: 60_000 });

    // Surface renderer errors so they appear in test output instead of being silent.
    page.on('pageerror', err => console.error('[renderer pageerror]', err.message, err.stack));
    page.on('console', msg => {
      if (msg.type() === 'error') {
        console.error('[renderer console.error]', msg.text());
      }
    });

    await page.waitForLoadState();

    await use(page);
  },
  dataPath: async ({}, use) => {
    const insomniaDataPath = randomDataPath();
    // `sidebarFocusForCollections` defaults to on for real users, but it narrows the
    // sidebar to a single collection on any click into it — hiding other collections,
    // projects, and the project tabs — which breaks the many existing specs that assume
    // the full tree stays visible. Default it off here; specs that want to exercise
    // focus mode itself (see sidebar-focus-onboarding.test.ts) turn it on explicitly.
    await seedSettings(insomniaDataPath, { sidebarFocusForCollections: false });
    // Offline-only app: start every test inside an empty local project, the same starting point
    // the specs had when a signed-in session synced the "Personal Workspace" team project.
    await seedProject(insomniaDataPath, { name: 'Personal Workspace' });

    await use(insomniaDataPath);
  },
  userConfig: async ({}, use) => {
    await use({
      skipOnboarding: true,
    });
  },
  insomnia: async ({ app, page }, use) => {
    const insomnia = new InsomniaApp(page, app);
    await use(insomnia);
  },
});
