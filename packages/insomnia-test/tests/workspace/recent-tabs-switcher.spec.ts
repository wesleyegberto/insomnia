import { faker } from "@faker-js/faker";
import { HttpMethod } from "@package/enums/http-method";
import { ProjectType } from "@package/enums/project-types";
import { DEFAULT_TIMEOUT } from "@package/misc/constants";
import { HTTP_SERVER, test } from "@package/misc/fixtures";
import { Collection } from "@package/models/collection";
import { Project } from "@package/models/project";
import { expect } from "@playwright/test";

test("Verify Ctrl+Tab lists open tabs by recency and releasing Ctrl switches to the previous tab", async ({
  user,
}) => {
  const { workspaceFlow, httpRequestFlow } = user.flowManager;

  const project = await workspaceFlow.createProject(
    new Project(faker.string.alphanumeric(10), ProjectType.Local),
  );
  const collection = await workspaceFlow.createCollection(
    project,
    new Collection(faker.string.alphanumeric(10)),
  );

  const requestA = await httpRequestFlow.create(collection, {
    name: faker.string.alphanumeric(10),
    method: HttpMethod.Get,
    url: `${HTTP_SERVER}/get`,
  });
  await workspaceFlow.keepTabOpen(requestA);
  const requestB = await httpRequestFlow.create(collection, {
    name: faker.string.alphanumeric(10),
    method: HttpMethod.Get,
    url: `${HTTP_SERVER}/get`,
  });
  await workspaceFlow.keepTabOpen(requestB);
  const requestC = await httpRequestFlow.create(collection, {
    name: faker.string.alphanumeric(10),
    method: HttpMethod.Get,
    url: `${HTTP_SERVER}/get`,
  });
  await workspaceFlow.keepTabOpen(requestC);

  await httpRequestFlow.get(requestA);
  await httpRequestFlow.get(requestB);
  await httpRequestFlow.get(requestC);

  const switcherOrder = await workspaceFlow.openTabSwitcher();
  await workspaceFlow.confirmTabSwitcher();
  await expect
    .poll(async () => workspaceFlow.getActiveTabId(), {
      timeout: DEFAULT_TIMEOUT,
    })
    .toBe(requestB.id);
  const isOpenAfterConfirm = await workspaceFlow.isTabSwitcherOpen();

  await workspaceFlow.openTabSwitcher();
  await workspaceFlow.cancelTabSwitcher();
  const isOpenAfterCancel = await workspaceFlow.isTabSwitcherOpen();
  const activeTabAfterCancel = await workspaceFlow.getActiveTabId();

  expect(switcherOrder).toEqual([requestC.id, requestB.id, requestA.id]);
  expect(isOpenAfterConfirm).toBe(false);
  expect(isOpenAfterCancel).toBe(false);
  expect(activeTabAfterCancel).toBe(requestB.id);
});
