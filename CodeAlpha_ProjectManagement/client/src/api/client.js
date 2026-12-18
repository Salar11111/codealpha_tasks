import { createApiClient } from '../../../../shared/api-client.js';

export const { api, toQuery, hasSession, setSession, clearSession } = createApiClient();

export async function loadWorkspaceTasks(projects) {
  const boards = await Promise.all(projects.map((project) => api(`/projects/${project._id}`)));
  return boards.flatMap((board) =>
    (board.tasks || []).map((task) => ({
      ...task,
      projectName: board.project.name,
      projectId: board.project._id,
    }))
  );
}
