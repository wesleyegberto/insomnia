import contentDisposition from 'content-disposition';
import type {
  Environment,
  RequestMeta,
  ResponseInfo,
  RunnerResultPerRequestPerIteration,
  UserUploadEnvironment,
} from 'insomnia-data';
import { services } from 'insomnia-data';
import { href, redirect } from 'react-router';

import { getContentDispositionHeader } from '~/common/misc';
import { invariant } from '~/common/utils/invariant';
import type { ResponsePatch } from '~/main/network/libcurl-promise';
import { executeHttpRequest, type RunnerContextForRequest } from '~/network/execute-http-request';
import { fetchRequestData, type SendActionRuntime } from '~/network/network';
import { createFetcherSubmitHook } from '~/ui/utils/router';

import type { Route } from './+types/organization.$organizationId.project.$projectId.workspace.$workspaceId.debug.request.$requestId.send';

export interface SendActionParams {
  requestId: string;
  workspaceId: string;
  projectId: string;
  shouldPromptForPathAfterResponse?: boolean;
  ignoreUndefinedEnvVariable?: boolean;
}

export interface CollectionRunnerContext {
  source: 'runner';
  environmentId: string;
  iterationCount: number;
  iterationData: object;
  duration: number; // millisecond
  testCount: number;
  avgRespTime: number; // millisecond
  iterationResults: RunnerResultPerRequestPerIteration;
  done: boolean;
  responsesInfo: ResponseInfo[];
  transientVariables: Environment;
}

const writeToDownloadPath = async (
  downloadPathAndName: string,
  responsePatch: ResponsePatch,
  requestMeta: RequestMeta,
  maxHistoryResponses: number,
) => {
  invariant(downloadPathAndName, 'filename should be set by now');

  try {
    if (!responsePatch.bodyPath) {
      responsePatch.error = `Failed to save to ${downloadPathAndName}: unable to read response body`;
    } else {
      await window.main.writeResponseBodyToFile({
        sourcePath: responsePatch.bodyPath,
        destinationPath: downloadPathAndName,
        bodyCompression: responsePatch.bodyCompression,
      });
      responsePatch.error = `Saved to ${downloadPathAndName}`;
    }
  } catch (err) {
    responsePatch.error = `Failed to save to ${downloadPathAndName}`;
    console.warn('Failed to download request after sending', responsePatch.bodyPath, err);
  }

  const response = await services.response.create(responsePatch, maxHistoryResponses);
  await services.requestMeta.update(requestMeta, { activeResponseId: response._id });
  return null;
};

// Can fail with errors from the execution pipeline (pre-request script, sending,
// after-response script); each error is persisted as a Response with the error
// message and set as the active response.
export const sendActionImplementation = async (options: {
  requestId: string;
  shouldPromptForPathAfterResponse: boolean | undefined;
  ignoreUndefinedEnvVariable: boolean | undefined;
  testResultCollector?: RunnerContextForRequest;
  iteration?: number;
  iterationCount?: number;
  userUploadEnvironment?: UserUploadEnvironment;
  transientVariables?: Environment;
  runtime?: SendActionRuntime;
}): Promise<{ nextRequestIdOrName: string | undefined; skipped?: boolean } | undefined> => {
  const {
    requestId,
    userUploadEnvironment,
    shouldPromptForPathAfterResponse,
    ignoreUndefinedEnvVariable,
    testResultCollector,
    iteration,
    iterationCount,
    transientVariables,
    runtime,
  } = options;

  const requestData = await fetchRequestData(requestId);
  const outcome = await executeHttpRequest(requestData, {
    transientVariables,
    runtime,
    ignoreUndefinedEnvVariable,
    userUploadEnvironment,
    iteration,
    iterationCount,
    testResultCollector,
  });

  const persistError = async (statusMessage: string, error: string) => {
    const createdResponse = await services.response.create(
      {
        _id: requestData.responseId,
        parentId: requestId,
        environmentId: requestData.environment._id,
        statusMessage,
        error,
        timelinePath: requestData.timelinePath,
      },
      requestData.settings.maxHistoryResponses,
    );
    await services.requestMeta.updateOrCreateByParentId(requestId, { activeResponseId: createdResponse._id });
    return { nextRequestIdOrName: outcome.nextRequestIdOrName };
  };

  if (outcome.kind === 'skipped') {
    return { ...(await persistError('Cancelled', outcome.error)), skipped: true };
  }
  if (outcome.kind === 'error') {
    return persistError('Error', outcome.error);
  }

  // Redacted by the executor so both write points below -- services.response.create
  // and, when the body is saved to a file, writeToDownloadPath -- persist the same patch.
  const responsePatch = outcome.responsePatch;
  const is2XXWithBodyPath =
    responsePatch.statusCode &&
    responsePatch.statusCode >= 200 &&
    responsePatch.statusCode < 300 &&
    responsePatch.bodyPath;
  const shouldWriteToFile = shouldPromptForPathAfterResponse && is2XXWithBodyPath;
  const requestMeta = await services.requestMeta.getOrCreateByParentId(requestId);

  if (!shouldWriteToFile) {
    const response = await services.response.create(responsePatch, requestData.settings.maxHistoryResponses);
    await services.requestMeta.update(requestMeta, { activeResponseId: response._id });
    return { nextRequestIdOrName: outcome.nextRequestIdOrName };
  }

  if (requestMeta.downloadPath) {
    const header = getContentDispositionHeader(responsePatch.headers || []);
    const name = header
      ? contentDisposition.parse(header.value).parameters.filename
      : `${requestData.request.name.replace(/\s/g, '-').toLowerCase()}.unknown`;
    await writeToDownloadPath(
      window.path.join(requestMeta.downloadPath, name),
      responsePatch,
      requestMeta,
      requestData.settings.maxHistoryResponses,
    );
    return { nextRequestIdOrName: outcome.nextRequestIdOrName };
  }
  const defaultPath = window.localStorage.getItem('insomnia.sendAndDownloadLocation');
  const { filePath } = await window.dialog.showSaveDialog({
    title: 'Select Download Location',
    buttonLabel: 'Save',
    // NOTE: An error will be thrown if defaultPath is supplied but not a String
    ...(defaultPath ? { defaultPath } : {}),
  });
  if (!filePath) {
    return { nextRequestIdOrName: outcome.nextRequestIdOrName };
  }
  window.localStorage.setItem('insomnia.sendAndDownloadLocation', filePath);
  await writeToDownloadPath(filePath, responsePatch, requestMeta, requestData.settings.maxHistoryResponses);
  return { nextRequestIdOrName: outcome.nextRequestIdOrName };
};

export async function clientAction({ request, params }: Route.ClientActionArgs) {
  const { requestId } = params;
  const { shouldPromptForPathAfterResponse, ignoreUndefinedEnvVariable } =
    (await request.json()) as SendActionParams;

  try {
    await sendActionImplementation({
      requestId,
      shouldPromptForPathAfterResponse,
      ignoreUndefinedEnvVariable,
    });

    return null;
  } catch (error) {
    console.error('[request] Failed to send request', error);
    // TODO: consider if interpolation errors should be handled in the send request catch block
    // idea: move missing env variable detection to tryToInterpolateRequest
    const url = new URL(request.url);

    // if the error is not from response, we need to set it to url param and show it in modal
    const e = error.error || error;
    url.searchParams.set('error', e);
    if (e?.extraInfo && e?.extraInfo?.subType === 'environmentVariable') {
      url.searchParams.set('envVariableMissing', '1');
      url.searchParams.set('undefinedEnvironmentVariables', e?.extraInfo?.undefinedEnvironmentVariables);
    }

    window.main.completeExecutionStep({ requestId });
    return redirect(`${url.pathname}?${url.searchParams}`);
  }
}

export const useDebugRequestSendActionFetcher = createFetcherSubmitHook(
  submit =>
    ({
      organizationId,
      projectId,
      workspaceId,
      requestId,
      params,
    }: {
      organizationId: string;
      projectId: string;
      workspaceId: string;
      requestId: string;
      params: { shouldPromptForPathAfterResponse?: boolean; ignoreUndefinedEnvVariable?: boolean };
    }) => {
      return submit(JSON.stringify(params), {
        method: 'POST',
        action: href(
          `/organization/:organizationId/project/:projectId/workspace/:workspaceId/debug/request/:requestId/send`,
          {
            organizationId,
            projectId,
            workspaceId,
            requestId,
          },
        ),
        encType: 'application/json',
      });
    },
  clientAction,
);
